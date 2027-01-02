import { Lesson, LessonDifficulty, LessonStep, NoteSpec } from '../types/music';
import { getLessonById } from '../data/curriculum';

export const LESSON_DIFFICULTIES: LessonDifficulty[] = ['Easy', 'Medium', 'Hard'];

export interface LessonVariantResult {
  lesson: Lesson;
  tier: LessonDifficulty;
  isNativeTier: boolean;
  summaryLabel: string;
  recommendedShowNotes: boolean;
  recommendedShowFingers: boolean;
}

export function getDifficultyBadgeClasses(difficulty: LessonDifficulty): string {
  if (difficulty === 'Easy') {
    return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
  }
  if (difficulty === 'Medium') {
    return 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300';
  }
  return 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300';
}

export function getNextDifficultyTier(current: LessonDifficulty): LessonDifficulty | null {
  if (current === 'Easy') return 'Medium';
  if (current === 'Medium') return 'Hard';
  return null;
}

function pickConsonantBassRoot(
  melodyMidi: number,
  keySignature: Lesson['keySignature'],
  isFinalStep: boolean,
  minRhMidi: number
): NoteSpec {
  const pc = ((melodyMidi % 12) + 12) % 12;
  let midi = 48; // C3 default
  let finger: 1 | 2 | 3 | 4 | 5 = 5;
  let preferFlat = false;

  if (keySignature === 'G Major (1♯)') {
    if (isFinalStep || pc === 7 || pc === 11) {
      midi = 55; // G3
      finger = 1;
    } else if (pc === 0 || pc === 4) {
      midi = 48; // C3
      finger = 4;
    } else {
      midi = 50; // D3
      finger = 3;
    }
  } else if (keySignature === 'F Major (1♭)') {
    preferFlat = true;
    if (isFinalStep || pc === 5 || pc === 9) {
      midi = 53; // F3
      finger = 1;
    } else if (pc === 10 || pc === 2) {
      midi = 46; // Bb2
      finger = 4;
    } else {
      midi = 48; // C3
      finger = 3;
    }
  } else if (keySignature === 'A Minor') {
    if (isFinalStep || pc === 9 || pc === 0) {
      midi = 45; // A2
      finger = 5;
    } else if (pc === 2 || pc === 5) {
      midi = 50; // D3
      finger = 2;
    } else if (pc === 7) {
      midi = 43; // G2
      finger = 5;
    } else {
      midi = 52; // E3
      finger = 1;
    }
  } else {
    // C Major
    if (isFinalStep || pc === 0 || pc === 4) {
      midi = 48; // C3
      finger = 5;
    } else if (pc === 5 || pc === 9) {
      midi = 53; // F3
      finger = 2;
    } else {
      midi = 55; // G3
      finger = 1;
    }
  }

  // Guarantee clean register separation below the right hand within CTK-551 range (C2 = 36)
  while (midi >= minRhMidi - 3 && midi - 12 >= 36) {
    midi -= 12;
    finger = 5;
  }

  return {
    midi,
    hand: 'left',
    finger,
    preferFlat,
  };
}

function rebuildStepsAndRange(
  lessonId: string,
  beatsPerMeasure: number,
  rawSteps: {
    duration: number;
    notes: NoteSpec[];
    cue?: string;
    lyric?: string;
    lyricLineBreak?: boolean;
  }[]
): { steps: LessonStep[]; range: [number, number] } {
  let beat = 0;
  let minMidi = 96;
  let maxMidi = 36;

  const steps: LessonStep[] = rawSteps.map((item, idx) => {
    item.notes.forEach((n) => {
      minMidi = Math.min(minMidi, n.midi);
      maxMidi = Math.max(maxMidi, n.midi);
    });
    const step: LessonStep = {
      id: `${lessonId}-s${idx}`,
      beat,
      duration: item.duration,
      measure: Math.floor((beat + 0.001) / beatsPerMeasure) + 1,
      notes: item.notes,
      cue: item.cue,
      ...(item.lyric ? { lyric: item.lyric } : {}),
      ...(item.lyricLineBreak ? { lyricLineBreak: true } : {}),
    };
    beat += item.duration;
    return step;
  });

  if (minMidi > maxMidi) {
    minMidi = 58;
    maxMidi = 72;
  }

  return {
    steps,
    range: [Math.max(36, minMidi - 2), Math.min(96, maxMidi + 2)],
  };
}

/**
 * Generates an authentic Easy, Medium, or Hard playable arrangement for any of the 28 curriculum lessons.
 * - Native tier returns the lesson's authored arrangement directly.
 * - Scaling down simplifies two-hand / multi-note chords to 1-note melody/roots (Easy) or simplified downbeat duets (Medium).
 * - Scaling up adds consonant diatonic two-hand bass anchors (Medium) or rich open-fifth harmony & sight-reading mode (Hard).
 */
export function buildLessonForDifficulty(
  baseLesson: Lesson,
  targetTier: LessonDifficulty
): LessonVariantResult {
  const canonicalId = baseLesson.baseLessonId ?? baseLesson.id;

  // Prefer handcrafted sibling Easy/Medium/Hard arrangements when authored in curriculum
  const linkedVariantId = baseLesson.difficultyVariants?.[targetTier];
  if (linkedVariantId && linkedVariantId !== baseLesson.id) {
    const authored = getLessonById(linkedVariantId);
    if (authored) {
      const summaryLabel =
        targetTier === 'Easy'
          ? 'Easy · Handcrafted Single-Hand'
          : targetTier === 'Medium'
            ? 'Medium · Handcrafted Two-Hand'
            : 'Hard · Handcrafted Concert Arrangement';
      return {
        lesson: {
          ...authored,
          baseLessonId: canonicalId,
          difficulty: targetTier,
        },
        tier: targetTier,
        isNativeTier: true,
        summaryLabel,
        recommendedShowNotes: targetTier !== 'Hard',
        recommendedShowFingers: true,
      };
    }
  }

  if (baseLesson.isDrill || targetTier === baseLesson.difficulty) {
    const summaryLabel =
      targetTier === 'Easy'
        ? 'Easy · Guided Single-Hand'
        : targetTier === 'Medium'
          ? 'Medium · Standard Score'
          : 'Hard · Full Two-Hand Arrangement';
    return {
      lesson: {
        ...baseLesson,
        baseLessonId: canonicalId,
        difficulty: targetTier,
      },
      tier: targetTier,
      isNativeTier: true,
      summaryLabel,
      recommendedShowNotes: targetTier !== 'Hard',
      recommendedShowFingers: true,
    };
  }

  const beatsPerMeasure = baseLesson.timeSignature[0] || 4;
  const hasRh = baseLesson.steps.some((s) => s.notes.some((n) => n.hand === 'right'));

  // ==================== 1. SCALE DOWN TO EASY ====================
  if (targetTier === 'Easy') {
    const raw: {
      duration: number;
      notes: NoteSpec[];
      cue?: string;
      lyric?: string;
      lyricLineBreak?: boolean;
    }[] = [];

    if (hasRh) {
      baseLesson.steps.forEach((step) => {
        const rhNotes = step.notes.filter((n) => n.hand === 'right');
        if (rhNotes.length > 0) {
          const topMelody = [...rhNotes].sort((a, b) => b.midi - a.midi)[0];
          raw.push({
            duration: step.duration,
            notes: [topMelody],
            cue: step.cue,
            lyric: step.lyric,
            lyricLineBreak: step.lyricLineBreak,
          });
        } else if (raw.length > 0) {
          // Absorb pure left-hand accompaniment filler subdivisions into the preceding melody note
          raw[raw.length - 1].duration += step.duration;
        } else if (step.notes.length > 0) {
          const fallback = [...step.notes].sort((a, b) => b.midi - a.midi)[0];
          raw.push({
            duration: step.duration,
            notes: [{ ...fallback, hand: 'right', finger: 1 }],
            cue: step.cue,
            lyric: step.lyric,
            lyricLineBreak: step.lyricLineBreak,
          });
        }
      });

      const variantId = `${canonicalId}--easy`;
      const { steps, range } = rebuildStepsAndRange(variantId, beatsPerMeasure, raw);
      return {
        lesson: {
          ...baseLesson,
          id: variantId,
          baseLessonId: canonicalId,
          difficulty: 'Easy',
          defaultHands: 'right',
          tempoBpm: Math.max(60, Math.round(baseLesson.tempoBpm * 0.85)),
          range,
          steps,
        },
        tier: 'Easy',
        isNativeTier: false,
        summaryLabel: 'Easy · 1-Note Right-Hand Melody',
        recommendedShowNotes: true,
        recommendedShowFingers: true,
      };
    }

    // Left-hand chord/arpeggio lesson -> 1-finger Bass Roots
    baseLesson.steps.forEach((step) => {
      const sortedLh = [...step.notes].sort((a, b) => a.midi - b.midi);
      const rootNote = sortedLh[0];
      if (rootNote) {
        raw.push({
          duration: step.duration,
          notes: [
            {
              ...rootNote,
              hand: 'left',
              finger: step.notes.length > 1 ? 3 : rootNote.finger,
            },
          ],
          cue: step.cue,
          lyric: step.lyric,
          lyricLineBreak: step.lyricLineBreak,
        });
      }
    });

    const variantId = `${canonicalId}--easy`;
    const { steps, range } = rebuildStepsAndRange(variantId, beatsPerMeasure, raw);
    return {
      lesson: {
        ...baseLesson,
        id: variantId,
        baseLessonId: canonicalId,
        difficulty: 'Easy',
        defaultHands: 'left',
        tempoBpm: Math.max(60, Math.round(baseLesson.tempoBpm * 0.85)),
        range,
        steps,
      },
      tier: 'Easy',
      isNativeTier: false,
      summaryLabel: 'Easy · 1-Finger Bass Roots',
      recommendedShowNotes: true,
      recommendedShowFingers: true,
    };
  }

  // ==================== 2. SCALE HARD DOWN TO MEDIUM ====================
  if (targetTier === 'Medium' && baseLesson.difficulty === 'Hard') {
    const raw: {
      duration: number;
      notes: NoteSpec[];
      cue?: string;
      lyric?: string;
      lyricLineBreak?: boolean;
    }[] = [];

    baseLesson.steps.forEach((step, idx) => {
      const isDownbeat = Math.abs(step.beat % beatsPerMeasure) < 0.02;
      const isLast = idx === baseLesson.steps.length - 1;
      const rhNotes = step.notes.filter((n) => n.hand === 'right');
      const lhNotes = step.notes.filter((n) => n.hand === 'left');

      const keptNotes: NoteSpec[] = [];
      if (rhNotes.length > 0) {
        // Keep single primary melody voice in right hand
        keptNotes.push([...rhNotes].sort((a, b) => b.midi - a.midi)[0]);
      }
      if (lhNotes.length > 0 && (isDownbeat || isLast)) {
        // Keep single bass anchor on measure downbeats and final cadence
        keptNotes.push([...lhNotes].sort((a, b) => a.midi - b.midi)[0]);
      }

      if (keptNotes.length > 0) {
        raw.push({
          duration: step.duration,
          notes: keptNotes,
          cue: step.cue,
          lyric: step.lyric,
          lyricLineBreak: step.lyricLineBreak,
        });
      } else if (raw.length > 0) {
        raw[raw.length - 1].duration += step.duration;
      }
    });

    const variantId = `${canonicalId}--medium`;
    const { steps, range } = rebuildStepsAndRange(variantId, beatsPerMeasure, raw);
    return {
      lesson: {
        ...baseLesson,
        id: variantId,
        baseLessonId: canonicalId,
        difficulty: 'Medium',
        defaultHands: 'both',
        tempoBpm: Math.max(64, Math.round(baseLesson.tempoBpm * 0.92)),
        range,
        steps,
      },
      tier: 'Medium',
      isNativeTier: false,
      summaryLabel: 'Medium · Simplified Two-Hand Duet',
      recommendedShowNotes: true,
      recommendedShowFingers: true,
    };
  }

  // ==================== 3. SCALE EASY UP TO MEDIUM ====================
  if (targetTier === 'Medium' && baseLesson.difficulty === 'Easy') {
    const raw: {
      duration: number;
      notes: NoteSpec[];
      cue?: string;
      lyric?: string;
      lyricLineBreak?: boolean;
    }[] = [];

    baseLesson.steps.forEach((step, idx) => {
      const isDownbeat = Math.abs(step.beat % beatsPerMeasure) < 0.02;
      const isLast = idx === baseLesson.steps.length - 1;
      const notes = [...step.notes];

      if (isDownbeat || isLast) {
        if (hasRh) {
          const rhNotes = notes.filter((n) => n.hand === 'right');
          const minRh = Math.min(...rhNotes.map((n) => n.midi));
          const topRh = Math.max(...rhNotes.map((n) => n.midi));
          const bass = pickConsonantBassRoot(topRh, baseLesson.keySignature, isLast, minRh);
          notes.unshift(bass);
        } else {
          // Left-hand Easy lesson -> add consonant Right-Hand octave treble anchor
          const lhMin = Math.min(...notes.map((n) => n.midi));
          const trebleMidi = Math.min(84, lhMin + 12);
          notes.push({
            midi: trebleMidi,
            hand: 'right',
            finger: trebleMidi >= 65 ? 5 : 1,
          });
        }
      }

      raw.push({
        duration: step.duration,
        notes,
        cue: step.cue,
        lyric: step.lyric,
        lyricLineBreak: step.lyricLineBreak,
      });
    });

    const variantId = `${canonicalId}--medium`;
    const { steps, range } = rebuildStepsAndRange(variantId, beatsPerMeasure, raw);
    return {
      lesson: {
        ...baseLesson,
        id: variantId,
        baseLessonId: canonicalId,
        difficulty: 'Medium',
        defaultHands: 'both',
        tempoBpm: Math.min(104, Math.round(baseLesson.tempoBpm * 1.04)),
        range,
        steps,
      },
      tier: 'Medium',
      isNativeTier: false,
      summaryLabel: 'Medium · Two-Hand Bass Anchors',
      recommendedShowNotes: true,
      recommendedShowFingers: true,
    };
  }

  // ==================== 4. SCALE EASY OR MEDIUM UP TO HARD ====================
  const raw: {
    duration: number;
    notes: NoteSpec[];
    cue?: string;
    lyric?: string;
    lyricLineBreak?: boolean;
  }[] = [];

  baseLesson.steps.forEach((step, idx) => {
    const beatInBar = step.beat % beatsPerMeasure;
    const isDownbeat = Math.abs(beatInBar) < 0.02;
    const isHalfBar = beatsPerMeasure === 4 && Math.abs(beatInBar - 2) < 0.02;
    const isLast = idx === baseLesson.steps.length - 1;

    const rhNotes = step.notes.filter((n) => n.hand === 'right');
    const lhNotes = step.notes.filter((n) => n.hand === 'left');
    const nextNotes: NoteSpec[] = [...step.notes];

    if (baseLesson.defaultHands === 'right') {
      // Single-hand RH song -> add rich 2-note LH open-fifth chords on downbeats + bass pulse on beat 3
      const minRh = rhNotes.length > 0 ? Math.min(...rhNotes.map((n) => n.midi)) : 60;
      const topRh = rhNotes.length > 0 ? Math.max(...rhNotes.map((n) => n.midi)) : 60;

      if (isDownbeat || isLast) {
        const bassRoot = pickConsonantBassRoot(topRh, baseLesson.keySignature, isLast, minRh);
        let rootMidi = bassRoot.midi;
        // Shift down an octave if needed so Root + Fifth sits comfortably below Right Hand
        if (rootMidi + 7 >= minRh - 2 && rootMidi - 12 >= 36) {
          rootMidi -= 12;
        }
        const fifthMidi = rootMidi + 7;
        if (fifthMidi <= minRh - 3) {
          nextNotes.unshift(
            { midi: rootMidi, hand: 'left', finger: 5, preferFlat: bassRoot.preferFlat },
            { midi: fifthMidi, hand: 'left', finger: 1, preferFlat: bassRoot.preferFlat }
          );
        } else {
          nextNotes.unshift({ ...bassRoot, midi: rootMidi });
        }
      } else if (isHalfBar && baseLesson.steps.length >= 16) {
        const bassRoot = pickConsonantBassRoot(topRh, baseLesson.keySignature, false, minRh);
        nextNotes.unshift(bassRoot);
      }
    } else if (baseLesson.defaultHands === 'left') {
      // Left-hand chord/arpeggio lesson -> add Right-Hand treble chord/melody accompaniment
      if ((isDownbeat || isLast) && lhNotes.length > 0) {
        const sortedLh = [...lhNotes].sort((a, b) => a.midi - b.midi);
        const lowMidi = sortedLh[0].midi;
        const highMidi = sortedLh[sortedLh.length - 1].midi;
        const rh1 = Math.min(84, Math.max(60, lowMidi + 12));
        nextNotes.push({
          midi: rh1,
          hand: 'right',
          finger: 1,
          preferFlat: sortedLh[0].preferFlat,
        });
        if (sortedLh.length > 1 && highMidi + 12 <= 88 && highMidi + 12 > rh1 + 2) {
          nextNotes.push({
            midi: highMidi + 12,
            hand: 'right',
            finger: 5,
            preferFlat: sortedLh[0].preferFlat,
          });
        }
      }
    } else {
      // Medium Two-Hand lesson -> enrich single-note LH bass anchors into resonant LH Open Fifths
      if ((isDownbeat || isLast) && lhNotes.length === 1) {
        const minRh = rhNotes.length > 0 ? Math.min(...rhNotes.map((n) => n.midi)) : 60;
        const existingLh = lhNotes[0];
        let rootMidi = existingLh.midi;
        if (rootMidi + 7 >= minRh - 2 && rootMidi - 12 >= 36) {
          rootMidi -= 12;
        }
        const fifthMidi = rootMidi + 7;
        if (fifthMidi <= minRh - 3) {
          const withoutOldLh = nextNotes.filter((n) => n.hand !== 'left');
          nextNotes.length = 0;
          nextNotes.push(
            { midi: rootMidi, hand: 'left', finger: 5, preferFlat: existingLh.preferFlat },
            { midi: fifthMidi, hand: 'left', finger: 1, preferFlat: existingLh.preferFlat },
            ...withoutOldLh
          );
        }
      }
    }

    raw.push({
      duration: step.duration,
      notes: nextNotes,
      cue: step.cue,
      lyric: step.lyric,
      lyricLineBreak: step.lyricLineBreak,
    });
  });

  const variantId = `${canonicalId}--hard`;
  const { steps, range } = rebuildStepsAndRange(variantId, beatsPerMeasure, raw);

  return {
    lesson: {
      ...baseLesson,
      id: variantId,
      baseLessonId: canonicalId,
      difficulty: 'Hard',
      defaultHands: 'both',
      tempoBpm: Math.min(112, Math.round(baseLesson.tempoBpm * 1.08)),
      range,
      steps,
    },
    tier: 'Hard',
    isNativeTier: false,
    summaryLabel: 'Hard · Two-Hand Harmony & Sight-Read',
    recommendedShowNotes: false,
    recommendedShowFingers: true,
  };
}
