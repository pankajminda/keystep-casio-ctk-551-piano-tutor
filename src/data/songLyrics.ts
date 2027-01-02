import { Lesson, LessonStep } from '../types/music';

export interface LyricToken {
  stepIdx: number;
  text: string;
  /** True when the displayed syllable joins onto the next token without a space (e.g. "Twin-" + "kle") */
  joinNext: boolean;
  /** True for non-sung placeholders like an instrumental piano intro */
  isInstrumental?: boolean;
}

export interface LyricLine {
  lineIndex: number;
  startStepIdx: number;
  endStepIdx: number;
  startMeasure: number;
  endMeasure: number;
  tokens: LyricToken[];
}

export interface LessonLyricTrack {
  source: 'embedded' | 'curated' | 'cue-expanded';
  lines: LyricLine[];
  stepToLine: Map<number, number>;
  stepToToken: Map<number, LyricToken>;
}

/**
 * Curated syllable-aligned lyric tracks keyed by canonical lesson ID (`lesson.baseLessonId ?? lesson.id`).
 * - `|` starts a new visual phrase line.
 * - A trailing hyphen `-` joins cleanly to the next syllable without a space.
 * - Leading `♪` marks a brief instrumental intro/outro bar.
 */
const CURATED_SONG_LYRICS: Record<string, string[]> = {
  'ode-to-joy-rh': [
    'Joy-', 'ful,', 'joy-', 'ful,', 'we', 'a-', 'dore', 'Thee,',
    '|',
    'God', 'of', 'glo-', 'ry,', 'Lord', 'of', 'love',
    '|',
    'Hearts', 'un-', 'fold', 'like', 'flow’rs', 'be-', 'fore', 'Thee,',
    '|',
    'o-', 'p’ning', 'to', 'the', 'sun', 'a-', 'bove',
  ],
  'ode-to-joy-two-hands': [
    'Joy-', 'ful,', 'joy-', 'ful,', 'we', 'a-', 'dore', 'Thee,',
    '|',
    'God', 'of', 'glo-', 'ry,', 'Lord', 'of', 'love',
    '|',
    'Hearts', 'un-', 'fold', 'like', 'flow’rs', 'be-', 'fore', 'Thee,',
    '|',
    'o-', 'p’ning', 'to', 'the', 'sun', 'a-', 'bove',
  ],
  'twinkle-twinkle-rh': [
    'Twin-', 'kle', 'twin-', 'kle', 'lit-', 'tle', 'star,',
    '|',
    'How', 'I', 'won-', 'der', 'what', 'you', 'are',
    '|',
    'Up', 'a-', 'bove', 'the', 'world', 'so', 'high,',
    '|',
    'Twin-', 'kle', 'twin-', 'kle', 'lit-', 'tle', 'star,',
    '|',
    'How', 'I', 'won-', 'der', 'what', 'you', 'are',
  ],
  'twinkle-two-hand': [
    'Twin-', 'kle', 'twin-', 'kle', 'lit-', 'tle', 'star,',
    '|',
    'How', 'I', 'won-', 'der', 'what', 'you', 'are',
  ],
  'happy-birthday-black-keys': [
    'Hap-', 'py', 'birth-', 'day', 'to', 'you,',
    '|',
    'Hap-', 'py', 'birth-', 'day', 'to', 'you,',
    '|',
    'Hap-', 'py', 'birth-', 'day', 'dear', 'best', 'friend,',
    '|',
    'Hap-', 'py', 'birth-', 'day', 'to', 'you!',
  ],
  'happy-birthday-family': [
    'Hap-', 'py', 'birth-', 'day', 'to', 'you,',
    '|',
    'Hap-', 'py', 'birth-', 'day', 'to', 'you,',
    '|',
    'Hap-', 'py', 'birth-', 'day', 'dear', 'best', 'friend,',
    '|',
    'Hap-', 'py', 'birth-', 'day', 'to', 'you!',
  ],
  'tujhe-dekha-to-ddlj': [
    'Tu-', 'jhe', 'de-', 'kha', 'toh', 'yeh', 'jaa-', 'na', 'sa-', 'nam,',
    '|',
    'Pyaar', 'ho-', 'ta', 'hai', 'dee-', 'waa-', 'na', 'sa-', 'nam,',
    '|',
    'Ab', 'ya-', 'han', 'se', 'ka-', 'han', 'jaa-', 'yein', 'hum,',
    '|',
    'Te-', 'ri', 'baa-', 'hon', 'mein', 'mar', 'jaa-yein',
  ],
  'tum-hi-ho-aashiqui-2': [
    '♪', 'Intro', '·', '·', '·', '·', '·',
    '|',
    'Hum', 'te-', 're', 'bin', 'ab', 'reh', 'na-', 'hi', 'sak-', 'te,',
    '|',
    'Te-', 're', 'bi-', 'na', 'kya', 'wa-', 'jood', 'me-ra,',
    '|',
    'Kyun-', 'ki', 'tum', 'hi', 'ho,', 'ab', 'tum', 'hi', 'ho,',
    '|',
    'Zin-', 'da-', 'gi', 'ab', 'tum', 'hi', 'ho', '♪',
  ],
};

/**
 * Built-in vocal lesson IDs whose step `cue` fields hold singable lyrics/phrases.
 * Non-vocal exercises/drills are deliberately excluded so technical cues never masquerade as lyrics.
 */
const VOCAL_CUE_LESSON_IDS = new Set<string>([
  'mary-had-a-little-lamb',
  'jingle-bells-hook',
  'frere-jacques',
  'when-the-saints',
  'aura-lee-legato-flow',
  'amazing-grace-g-major',
  'scarborough-fair-am',
  'greensleeves-simplified',
  'brahms-lullaby-two-hands',
  'auld-lang-syne-two-hands',
  'row-row-row-your-boat',
  'old-macdonald-farm',
  'lakdi-ki-kaathi-kids',
  'pardesi-pardesi-jana-nahi',
  'ek-pyar-ka-nagma-hai',
  'kuch-kuch-hota-hai',
  'tujh-mein-rab-dikhta-hai',
  'channa-mereya-easy',
  'gulabi-aankhen-easy',
  'kesariya-chorus-easy',
  'ajeeb-dastan-hai-yeh',
  'chura-liya-hai-tumne',
  'kal-ho-naa-ho-theme',
  'kal-ho-naa-ho-family-easy',
  'jana-gana-mana-easy',
  'jana-gana-mana-medium',
  'jana-gana-mana-hard',
  'ind-s5-om-jai-jagdish',
  'ind-s5-raghupati-raghav',
  'ind-s5-achyutam-keshavam',
  'ind-s5-vande-mataram',
  'ind-s6-ajeeb-dastan',
  'ind-s6-lag-jaa-gale',
  'ind-s6-chura-liya',
  'ind-s6-tujhe-dekha-toh',
]);

const TECHNICAL_CUE_PATTERN =
  /\b(resolve|cadence|thumb|pinky|ring finger|leap to|jump to|black key|hold pa|hold sa|piano intro|both together|second half|final phrase|finish together|octave|alberti|chord|scale|aaroh|avroh|vibhag|beat \d)\b/i;

function sanitizeVocalCue(raw: string): string {
  // Strip parenthetical technical hints like "(F♯4)", "(D5)", "(B♭2 + D5)", "(G♯ cadence)"
  const stripped = raw
    .replace(/\([^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stripped || TECHNICAL_CUE_PATTERN.test(stripped)) {
    return '';
  }
  return stripped;
}

/** Splits a vocal phrase cue like "Ma-ry had a" into ["Ma-", "ry", "had", "a"]. */
function splitCueIntoSyllables(cueText: string): string[] {
  const words = cueText.split(/\s+/).filter(Boolean);
  const syllables: string[] = [];
  for (const word of words) {
    if (word === '-' || word === '—') continue;
    const parts = word.split('-').filter(Boolean);
    if (parts.length <= 1) {
      syllables.push(word);
    } else {
      const endsWithHyphen = word.endsWith('-');
      parts.forEach((p, idx) => {
        const isLast = idx === parts.length - 1;
        syllables.push(!isLast || endsWithHyphen ? `${p}-` : p);
      });
    }
  }
  return syllables;
}

function buildLinesFromStepTokens(
  steps: LessonStep[],
  rawTokens: Array<{ stepIdx: number; text: string; lineBreak?: boolean; isInstrumental?: boolean }>
): LessonLyricTrack | null {
  if (rawTokens.length < 2) return null;

  const lines: LyricLine[] = [];
  let current: LyricToken[] = [];
  let currentStartMeasure = steps[rawTokens[0].stepIdx]?.measure ?? 1;

  const flush = () => {
    if (current.length === 0) return;
    const startStepIdx = current[0].stepIdx;
    const endStepIdx = current[current.length - 1].stepIdx;
    lines.push({
      lineIndex: lines.length,
      startStepIdx,
      endStepIdx,
      startMeasure: steps[startStepIdx]?.measure ?? currentStartMeasure,
      endMeasure: steps[endStepIdx]?.measure ?? currentStartMeasure,
      tokens: current,
    });
    current = [];
  };

  for (let i = 0; i < rawTokens.length; i++) {
    const item = rawTokens[i];
    const step = steps[item.stepIdx];
    const prev = current[current.length - 1];
    const prevStep = prev ? steps[prev.stepIdx] : null;

    const startsNewLine =
      current.length > 0 &&
      (Boolean(item.lineBreak) ||
        // Break softly after strong punctuation when line already has a phrase
        (current.length >= 4 && prev && /[.!?]$/.test(prev.text)) ||
        // Cap single line length for crisp single-row studio legibility
        current.length >= 10 ||
        // Break across 2-measure musical phrase boundaries when not mid-word
        (current.length >= 5 &&
          prev &&
          !prev.joinNext &&
          step &&
          prevStep &&
          step.measure - currentStartMeasure >= 2 &&
          step.measure !== prevStep.measure));

    if (startsNewLine) {
      flush();
      currentStartMeasure = step?.measure ?? currentStartMeasure;
    }

    if (current.length === 0) {
      currentStartMeasure = step?.measure ?? 1;
    }

    const joinNext = item.text.endsWith('-') && item.text.length > 1;
    current.push({
      stepIdx: item.stepIdx,
      text: item.text,
      joinNext,
      isInstrumental: item.isInstrumental,
    });
  }
  flush();

  const stepToLine = new Map<number, number>();
  const stepToToken = new Map<number, LyricToken>();

  for (const line of lines) {
    for (const tok of line.tokens) {
      stepToToken.set(tok.stepIdx, tok);
    }
    // Map every step inside this line's step span (including accompaniment steps between syllables)
    for (let s = line.startStepIdx; s <= line.endStepIdx; s++) {
      stepToLine.set(s, line.lineIndex);
    }
  }

  // Fill any tiny gaps between lines so activeStepIdx always highlights the current/upcoming line
  let lastSeenLine = 0;
  for (let s = 0; s < steps.length; s++) {
    const existing = stepToLine.get(s);
    if (existing !== undefined) {
      lastSeenLine = existing;
    } else {
      stepToLine.set(s, lastSeenLine);
    }
  }

  return {
    source: 'curated',
    lines,
    stepToLine,
    stepToToken,
  };
}

/**
 * Resolves a synchronized karaoke lyric track for any lesson:
 * 1. Embedded `step.lyric` tags (from imported .kar / .mid / .musicxml files).
 * 2. Curated syllable-aligned tracks for iconic songs.
 * 3. Smart expansion of existing vocal phrase `step.cue` annotations on built-in vocal songs.
 */
export function resolveLessonLyrics(lesson: Lesson): LessonLyricTrack | null {
  const steps = lesson.steps;
  if (!steps || steps.length === 0) return null;

  // 1. Embedded lyrics (imported .kar / .mid / .musicxml)
  const embeddedTokens: Array<{ stepIdx: number; text: string; lineBreak?: boolean }> = [];
  steps.forEach((step, idx) => {
    if (step.lyric && step.lyric.trim().length > 0) {
      embeddedTokens.push({
        stepIdx: idx,
        text: step.lyric.trim(),
        lineBreak: step.lyricLineBreak,
      });
    }
  });
  if (embeddedTokens.length >= 3) {
    const track = buildLinesFromStepTokens(steps, embeddedTokens);
    if (track) {
      return { ...track, source: 'embedded' };
    }
  }

  // 2. Curated syllable dictionary (works across Easy/Medium/Hard variants via baseLessonId)
  const canonicalId = lesson.baseLessonId ?? lesson.id;
  const curatedSpec = CURATED_SONG_LYRICS[lesson.id] ?? CURATED_SONG_LYRICS[canonicalId];
  if (curatedSpec) {
    const tokens: Array<{
      stepIdx: number;
      text: string;
      lineBreak?: boolean;
      isInstrumental?: boolean;
    }> = [];
    let stepCursor = 0;
    let pendingLineBreak = false;

    for (const raw of curatedSpec) {
      if (raw === '|') {
        pendingLineBreak = true;
        continue;
      }
      if (stepCursor >= steps.length) break;
      tokens.push({
        stepIdx: stepCursor,
        text: raw,
        lineBreak: pendingLineBreak,
        isInstrumental: raw === '♪' || raw === '·' || raw === 'Intro',
      });
      pendingLineBreak = false;
      stepCursor++;
    }

    const track = buildLinesFromStepTokens(steps, tokens);
    if (track) {
      return { ...track, source: 'curated' };
    }
  }

  // 3. Built-in vocal song cue-to-syllable expansion
  if (VOCAL_CUE_LESSON_IDS.has(lesson.id) || VOCAL_CUE_LESSON_IDS.has(canonicalId)) {
    const cueAnchors: Array<{ stepIdx: number; syllables: string[] }> = [];
    steps.forEach((step, idx) => {
      if (!step.cue) return;
      const cleaned = sanitizeVocalCue(step.cue);
      if (!cleaned) return;
      const syllables = splitCueIntoSyllables(cleaned);
      if (syllables.length > 0) {
        cueAnchors.push({ stepIdx: idx, syllables });
      }
    });

    if (cueAnchors.length >= 2) {
      const expanded: Array<{ stepIdx: number; text: string; lineBreak?: boolean }> = [];
      for (let a = 0; a < cueAnchors.length; a++) {
        const anchor = cueAnchors[a];
        const nextAnchorIdx = a + 1 < cueAnchors.length ? cueAnchors[a + 1].stepIdx : steps.length;
        const spanCount = Math.max(1, nextAnchorIdx - anchor.stepIdx);
        const syls = anchor.syllables;

        // If cue already matches step-by-step (1 syllable per step) or fits inside the span
        if (syls.length <= spanCount) {
          for (let j = 0; j < syls.length; j++) {
            expanded.push({
              stepIdx: anchor.stepIdx + j,
              text: syls[j],
              lineBreak:
                j === 0 &&
                a > 0 &&
                (steps[anchor.stepIdx]?.measure ?? 1) - (steps[cueAnchors[a - 1].stepIdx]?.measure ?? 1) >= 2,
            });
          }
        } else {
          // More syllables than steps in this cue span: pair excess cleanly onto the final step
          for (let j = 0; j < spanCount; j++) {
            const text =
              j < spanCount - 1 ? syls[j] : syls.slice(j).join(' ').replace(/-\s+/g, '-');
            expanded.push({
              stepIdx: anchor.stepIdx + j,
              text,
              lineBreak:
                j === 0 &&
                a > 0 &&
                (steps[anchor.stepIdx]?.measure ?? 1) - (steps[cueAnchors[a - 1].stepIdx]?.measure ?? 1) >= 2,
            });
          }
        }
      }

      const track = buildLinesFromStepTokens(steps, expanded);
      if (track) {
        return { ...track, source: 'cue-expanded' };
      }
    }
  }

  return null;
}

/**
 * Computes the musical phrase window (`[startStepIdx, endStepIdx]`) containing `activeStepIdx`
 * for Call-and-Response "Hear Phrase First" playback in Wait Mode.
 * Uses the active karaoke lyric line when available, or clean 2-measure musical phrases otherwise.
 */
export function getPhraseWindowForStep(
  lesson: Lesson,
  activeStepIdx: number,
  lyricTrack: LessonLyricTrack | null
): {
  startStepIdx: number;
  endStepIdx: number;
  startMeasure: number;
  endMeasure: number;
  label: string;
} {
  const steps = lesson.steps;
  if (steps.length === 0) {
    return { startStepIdx: 0, endStepIdx: 0, startMeasure: 1, endMeasure: 1, label: 'Phrase' };
  }

  const clampedIdx = Math.max(0, Math.min(steps.length - 1, activeStepIdx));

  if (lyricTrack && lyricTrack.lines.length > 0) {
    const lineIdx = lyricTrack.stepToLine.get(clampedIdx) ?? 0;
    const line = lyricTrack.lines[lineIdx];
    if (line) {
      // Extend endStepIdx to include any trailing un-lyric'd notes before the next lyric line starts
      const nextLine = lyricTrack.lines[lineIdx + 1];
      const extendedEnd = nextLine
        ? Math.max(line.endStepIdx, nextLine.startStepIdx - 1)
        : steps.length - 1;
      const startMeasure = steps[line.startStepIdx]?.measure ?? line.startMeasure;
      const endMeasure = steps[extendedEnd]?.measure ?? line.endMeasure;
      return {
        startStepIdx: line.startStepIdx,
        endStepIdx: extendedEnd,
        startMeasure,
        endMeasure,
        label: `Line ${lineIdx + 1}`,
      };
    }
  }

  // Fallback for instrumental pieces: clean 2-measure phrases (Bars 1–2, 3–4, 5–6...)
  const currentMeasure = steps[clampedIdx]?.measure ?? 1;
  const phraseStartMeasure = Math.floor((currentMeasure - 1) / 2) * 2 + 1;
  const phraseEndMeasure = phraseStartMeasure + 1;

  let startStepIdx = clampedIdx;
  while (startStepIdx > 0 && steps[startStepIdx - 1].measure >= phraseStartMeasure) {
    startStepIdx--;
  }
  let endStepIdx = clampedIdx;
  while (endStepIdx < steps.length - 1 && steps[endStepIdx + 1].measure <= phraseEndMeasure) {
    endStepIdx++;
  }

  const actualStartMeasure = steps[startStepIdx]?.measure ?? phraseStartMeasure;
  const actualEndMeasure = steps[endStepIdx]?.measure ?? phraseEndMeasure;

  return {
    startStepIdx,
    endStepIdx,
    startMeasure: actualStartMeasure,
    endMeasure: actualEndMeasure,
    label:
      actualStartMeasure === actualEndMeasure
        ? `Bar ${actualStartMeasure}`
        : `Bars ${actualStartMeasure}–${actualEndMeasure}`,
  };
}
