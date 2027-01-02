import { HandFilter, Lesson, LessonDifficulty, LessonStep } from '../types/music';
import { planBiomechanicalFingerings } from './fingeringPlanner';

type StepNote = LessonStep['notes'][number];

const IMPORTED_SONGS_STORAGE_KEY = 'keystep_imported_songs_v1';
const MAX_IMPORTED_SONGS = 20;
const MAX_IMPORT_FILE_BYTES = 2 * 1024 * 1024; // 2 MB strict safety limit
const MAX_STEPS = 320;

interface RawNoteEvent {
  startBeat: number;
  durationBeats: number;
  midi: number;
  trackIndex: number;
  staff?: number;
  finger?: 1 | 2 | 3 | 4 | 5;
  lyric?: string;
  lyricLineBreak?: boolean;
}

interface RawLyricEvent {
  beat: number;
  text: string;
  lineBreak: boolean;
}

export interface ImportedSongSummary {
  lesson: Lesson;
  sourceFormat: 'midi' | 'musicxml';
  totalSourceNotes: number;
  wasTrimmed: boolean;
  hasLyrics: boolean;
}

function clampToPlayableKeyboard(midi: number): number {
  let m = Math.round(midi);
  while (m < 36) m += 12;
  while (m > 96) m -= 12;
  return Math.max(36, Math.min(96, m));
}

function normalizeDuration(beats: number): number {
  const valid = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4];
  let best = 1;
  let bestDiff = Infinity;
  for (const d of valid) {
    const diff = Math.abs(beats - d);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = d;
    }
  }
  return best;
}

function cleanSongTitle(raw: string): string {
  return raw
    .replace(/\.(mid|midi|kar|musicxml|xml)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64) || 'Imported Song';
}

function keySigFromFifths(fifths: number): Lesson['keySignature'] {
  if (fifths === 1) return 'G Major (1♯)';
  if (fifths === -1) return 'F Major (1♭)';
  return 'C Major';
}

function buildLessonFromRawNotes(params: {
  notes: RawNoteEvent[];
  lyrics?: RawLyricEvent[];
  title: string;
  tempoBpm: number;
  timeSignature: [number, number];
  keySignature?: Lesson['keySignature'];
  sourceFormat: 'midi' | 'musicxml';
  handSplitMode?: 'auto' | 'right' | 'left';
}): ImportedSongSummary {
  const { notes, lyrics = [], tempoBpm, timeSignature, sourceFormat, handSplitMode = 'auto' } = params;
  if (notes.length === 0) {
    throw new Error('No playable piano notes were found in this file.');
  }

  const sorted = [...notes].sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
  const firstBeat = sorted[0].startBeat;

  // Determine track-based split if exactly 2 melodic tracks have clear pitch separation
  const trackPitches = new Map<number, number[]>();
  for (const n of sorted) {
    const arr = trackPitches.get(n.trackIndex) ?? [];
    arr.push(n.midi);
    trackPitches.set(n.trackIndex, arr);
  }
  let rhTrackId: number | null = null;
  let lhTrackId: number | null = null;
  if (trackPitches.size >= 2) {
    const ranked = Array.from(trackPitches.entries())
      .map(([trackIdx, mids]) => {
        const copy = [...mids].sort((a, b) => a - b);
        const median = copy[Math.floor(copy.length / 2)];
        return { trackIdx, median, count: mids.length };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 2)
      .sort((a, b) => b.median - a.median);

    if (ranked.length === 2 && ranked[0].median - ranked[1].median >= 7) {
      rhTrackId = ranked[0].trackIdx;
      lhTrackId = ranked[1].trackIdx;
    }
  }

  // Quantize start beats to 1/4 beat and group simultaneous chords
  interface QuantizedBucket {
    beat: number;
    duration: number;
    rh: Array<{ midi: number; finger?: 1 | 2 | 3 | 4 | 5 }>;
    lh: Array<{ midi: number; finger?: 1 | 2 | 3 | 4 | 5 }>;
    lyric?: string;
    lyricLineBreak?: boolean;
  }

  const buckets: QuantizedBucket[] = [];
  for (const raw of sorted) {
    const relBeat = Math.max(0, raw.startBeat - firstBeat);
    const qBeat = Math.round(relBeat * 4) / 4;
    const midi = clampToPlayableKeyboard(raw.midi);
    const dur = normalizeDuration(raw.durationBeats);

    let hand: 'right' | 'left';
    if (handSplitMode === 'right') {
      hand = 'right';
    } else if (handSplitMode === 'left') {
      hand = 'left';
    } else if (raw.staff === 1) {
      hand = 'right';
    } else if (raw.staff === 2) {
      hand = 'left';
    } else if (rhTrackId !== null && raw.trackIndex === rhTrackId) {
      hand = 'right';
    } else if (lhTrackId !== null && raw.trackIndex === lhTrackId) {
      hand = 'left';
    } else {
      hand = midi >= 60 ? 'right' : 'left';
    }

    const last = buckets[buckets.length - 1];
    if (last && Math.abs(last.beat - qBeat) <= 0.12) {
      const targetArr = hand === 'right' ? last.rh : last.lh;
      if (!targetArr.some((x) => x.midi === midi)) {
        targetArr.push({ midi, finger: raw.finger });
      }
      last.duration = Math.max(last.duration, dur);
      if (raw.lyric && !last.lyric) {
        last.lyric = raw.lyric;
      }
      if (raw.lyricLineBreak) {
        last.lyricLineBreak = true;
      }
    } else {
      buckets.push({
        beat: qBeat,
        duration: dur,
        rh: hand === 'right' ? [{ midi, finger: raw.finger }] : [],
        lh: hand === 'left' ? [{ midi, finger: raw.finger }] : [],
        lyric: raw.lyric,
        lyricLineBreak: raw.lyricLineBreak,
      });
    }
  }

  // Align standalone MIDI/KAR lyric events to the nearest quantized melody step
  if (lyrics.length > 0 && buckets.length > 0) {
    const sortedLyrics = [...lyrics].sort((a, b) => a.beat - b.beat);
    let searchStart = 0;
    for (const lyr of sortedLyrics) {
      const relBeat = Math.max(0, lyr.beat - firstBeat);
      while (searchStart < buckets.length - 1 && buckets[searchStart].beat < relBeat - 0.5) {
        searchStart++;
      }
      let bestIdx = -1;
      let bestDist = Infinity;
      const limit = Math.min(buckets.length - 1, searchStart + 6);
      for (let i = searchStart; i <= limit; i++) {
        const dist = Math.abs(buckets[i].beat - relBeat);
        // Slightly prefer buckets that don't yet have a lyric assigned
        const penalty = buckets[i].lyric ? 0.18 : 0;
        if (dist <= 0.55 && dist + penalty < bestDist) {
          bestDist = dist + penalty;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) {
        const target = buckets[bestIdx];
        if (!target.lyric) {
          target.lyric = lyr.text;
        } else if (target.lyric.length + lyr.text.length <= 28) {
          const glue = target.lyric.endsWith('-') ? '' : ' ';
          target.lyric = `${target.lyric}${glue}${lyr.text}`;
        }
        if (lyr.lineBreak) {
          target.lyricLineBreak = true;
        }
      }
    }
  }

  const wasTrimmed = buckets.length > MAX_STEPS;
  const trimmedBuckets = buckets.slice(0, MAX_STEPS);

  const beatsPerMeasure = Math.max(2, Math.min(6, timeSignature[0] || 4));

  // Run phrase-level dynamic-programming biomechanical fingering planner per hand
  const rhPlanned = planBiomechanicalFingerings(
    trimmedBuckets.map((b) => b.rh),
    'right'
  );
  const lhPlanned = planBiomechanicalFingerings(
    trimmedBuckets.map((b) => b.lh),
    'left'
  );

  let minMidi = 96;
  let maxMidi = 36;
  let hasRight = false;
  let hasLeft = false;
  let maxChordSize = 1;

  const steps: LessonStep[] = trimmedBuckets.map((bucket, idx) => {
    const notesOut: StepNote[] = [];
    const seen = new Set<number>();

    for (const nt of rhPlanned[idx] ?? []) {
      if (!seen.has(nt.midi)) {
        seen.add(nt.midi);
        notesOut.push(nt);
        minMidi = Math.min(minMidi, nt.midi);
        maxMidi = Math.max(maxMidi, nt.midi);
        hasRight = true;
      }
    }
    for (const nt of lhPlanned[idx] ?? []) {
      if (!seen.has(nt.midi)) {
        seen.add(nt.midi);
        notesOut.push(nt);
        minMidi = Math.min(minMidi, nt.midi);
        maxMidi = Math.max(maxMidi, nt.midi);
        hasLeft = true;
      }
    }

    maxChordSize = Math.max(maxChordSize, notesOut.length);
    const measure = Math.floor(bucket.beat / beatsPerMeasure) + 1;

    return {
      id: `imp-${idx + 1}`,
      beat: Number(bucket.beat.toFixed(3)),
      duration: bucket.duration,
      measure,
      notes: notesOut,
      ...(bucket.lyric ? { lyric: bucket.lyric } : {}),
      ...(bucket.lyricLineBreak ? { lyricLineBreak: true } : {}),
    };
  });

  const lyricStepCount = steps.filter((s) => Boolean(s.lyric)).length;
  const hasLyrics = lyricStepCount >= 3;

  const defaultHands: HandFilter =
    hasRight && hasLeft ? 'both' : hasLeft ? 'left' : 'right';
  const difficulty: LessonDifficulty =
    hasRight && hasLeft && maxChordSize >= 3
      ? 'Hard'
      : hasRight && hasLeft
        ? 'Medium'
        : 'Easy';

  const rangeMin = Math.max(36, minMidi - 2);
  const rangeMax = Math.min(96, Math.max(rangeMin + 12, maxMidi + 2));
  const cleanTitle = cleanSongTitle(params.title);

  const lesson: Lesson = {
    id: `imported-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    stageId: 5,
    orderInStage: 100,
    title: cleanTitle,
    subtitle: `Imported ${sourceFormat === 'midi' ? 'MIDI' : 'MusicXML'} · ${
      defaultHands === 'both' ? 'Both Hands' : defaultHands === 'left' ? 'Left Hand' : 'Right Hand'
    }${hasLyrics ? ' · With Lyrics' : ''}`,
    description: `Imported from ${sourceFormat.toUpperCase()} (${steps.length} playable steps${
      hasLyrics ? ', synchronized lyrics included' : ''
    }${wasTrimmed ? ', trimmed to first 320 steps' : ''}). Practice with Wait Mode, falling notes, hand isolation, and auto-accompaniment.`,
    tempoBpm: Math.max(45, Math.min(180, Math.round(tempoBpm))),
    timeSignature: [beatsPerMeasure, timeSignature[1] || 4],
    range: [rangeMin, rangeMax],
    defaultHands,
    tip:
      defaultHands === 'both'
        ? 'Try Right Hand first with Auto-Accompaniment enabled, then learn Left Hand before combining both.'
        : 'Start at 75% tempo in Wait Mode to lock in note accuracy before speeding up.',
    difficulty,
    keySignature: params.keySignature ?? 'C Major',
    steps,
  };

  return {
    lesson,
    sourceFormat,
    totalSourceNotes: notes.length,
    wasTrimmed,
    hasLyrics,
  };
}

/** Bounds-checked Standard MIDI File (.mid / .midi) parser */
export function parseMidiArrayBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  handSplitMode: 'auto' | 'right' | 'left' = 'auto'
): ImportedSongSummary {
  if (buffer.byteLength < 14) {
    throw new Error('This MIDI file is too small or corrupted.');
  }
  if (buffer.byteLength > MAX_IMPORT_FILE_BYTES) {
    throw new Error('File is too large (max 2 MB).');
  }

  const view = new DataView(buffer);
  const readStr = (offset: number, len: number): string => {
    let out = '';
    for (let i = 0; i < len && offset + i < view.byteLength; i++) {
      out += String.fromCharCode(view.getUint8(offset + i));
    }
    return out;
  };

  if (readStr(0, 4) !== 'MThd') {
    throw new Error('Invalid MIDI file header (missing MThd).');
  }

  const headerLength = view.getUint32(4);
  if (headerLength < 6 || 8 + headerLength > view.byteLength) {
    throw new Error('Malformed MIDI header length.');
  }

  const numTracks = Math.min(32, view.getUint16(10));
  const division = view.getUint16(12);
  if ((division & 0x8000) !== 0 || division === 0) {
    throw new Error('SMPTE timecode MIDI files are not supported. Use standard beat-based MIDI.');
  }
  const ticksPerQuarter = division;

  let offset = 8 + headerLength;
  let tempoBpm = 96;
  let timeSignature: [number, number] = [4, 4];
  let detectedTitle = '';
  const rawNotes: RawNoteEvent[] = [];
  const rawLyricMetaEvents: RawLyricEvent[] = []; // MIDI 0x05 Lyric
  const rawKarTextEvents: RawLyricEvent[] = []; // MIDI 0x01 Karaoke .kar Text fallback
  const utf8Decoder = typeof TextDecoder !== 'undefined' ? new TextDecoder('utf-8', { fatal: false }) : null;
  const decodeMidiText = (start: number, len: number): string => {
    const safeLen = Math.min(len, Math.max(0, view.byteLength - start));
    if (safeLen <= 0) return '';
    if (utf8Decoder) {
      return utf8Decoder.decode(new Uint8Array(buffer, start, safeLen));
    }
    return readStr(start, safeLen);
  };
  let totalEventsParsed = 0;
  const MAX_EVENTS = 25000;

  const readVarLen = (pos: number, endPos: number): { value: number; nextPos: number } => {
    let value = 0;
    let p = pos;
    for (let i = 0; i < 4 && p < endPos; i++) {
      const byte = view.getUint8(p++);
      value = (value << 7) | (byte & 0x7f);
      if ((byte & 0x80) === 0) break;
    }
    return { value, nextPos: p };
  };

  for (let t = 0; t < numTracks && offset + 8 <= view.byteLength; t++) {
    const chunkId = readStr(offset, 4);
    const chunkLen = view.getUint32(offset + 4);
    offset += 8;
    const trackEnd = Math.min(view.byteLength, offset + chunkLen);

    if (chunkId !== 'MTrk') {
      offset = trackEnd;
      continue;
    }

    let pos = offset;
    let absTick = 0;
    let runningStatus = 0;
    const activeNotes = new Map<string, { startTick: number; midi: number }>();

    while (pos < trackEnd && totalEventsParsed < MAX_EVENTS) {
      totalEventsParsed++;
      const delta = readVarLen(pos, trackEnd);
      absTick += delta.value;
      pos = delta.nextPos;
      if (pos >= trackEnd) break;

      let status = view.getUint8(pos);
      if (status < 0x80) {
        if (runningStatus === 0) break;
        status = runningStatus;
      } else {
        pos++;
        if (status < 0xf0) runningStatus = status;
      }

      if (status === 0xff) {
        // Meta event
        if (pos >= trackEnd) break;
        const metaType = view.getUint8(pos++);
        const metaLen = readVarLen(pos, trackEnd);
        pos = metaLen.nextPos;
        const dataEnd = Math.min(trackEnd, pos + metaLen.value);

        if (metaType === 0x51 && metaLen.value === 3 && pos + 3 <= trackEnd) {
          const microSecPerQuarter =
            (view.getUint8(pos) << 16) | (view.getUint8(pos + 1) << 8) | view.getUint8(pos + 2);
          if (microSecPerQuarter > 0) {
            tempoBpm = Math.round(60_000_000 / microSecPerQuarter);
          }
        } else if (metaType === 0x58 && metaLen.value >= 2 && pos + 2 <= trackEnd) {
          const num = view.getUint8(pos);
          const den = Math.pow(2, view.getUint8(pos + 1));
          if (num >= 2 && num <= 7 && (den === 4 || den === 8)) {
            timeSignature = [num, den];
          }
        } else if (metaType === 0x03 && !detectedTitle && metaLen.value > 0 && metaLen.value < 80) {
          const candidate = readStr(pos, metaLen.value).replace(/[^\x20-\x7E]/g, '').trim();
          if (candidate.length >= 2 && !/^(track|piano|untitled)/i.test(candidate)) {
            detectedTitle = candidate;
          }
        } else if ((metaType === 0x05 || metaType === 0x01) && metaLen.value > 0 && metaLen.value < 120) {
          const rawText = decodeMidiText(pos, metaLen.value).replace(/\0/g, '');
          const trimmed = rawText.trim();
          // Skip KAR header metadata (@KMIDI, @LENGL, @T..., @I...) and copyright banners
          const isKarHeader =
            trimmed.startsWith('@') ||
            /^(copyright|created by|karaoke|http|www\.|midi)/i.test(trimmed);
          if (trimmed.length > 0 && !isKarHeader) {
            const lineBreak = /^[/\\\r\n]/.test(rawText);
            const cleaned = rawText
              .replace(/^[/\\\r\n]+/, '')
              .replace(/[\r\n]+/g, ' ')
              .replace(/\s+/g, ' ')
              .trim();
            if (cleaned.length > 0) {
              const targetList = metaType === 0x05 ? rawLyricMetaEvents : rawKarTextEvents;
              targetList.push({
                beat: absTick / ticksPerQuarter,
                text: cleaned,
                lineBreak,
              });
            }
          }
        }
        pos = dataEnd;
        if (metaType === 0x2f) break; // End of track
      } else if (status === 0xf0 || status === 0xf7) {
        // SysEx
        const sysLen = readVarLen(pos, trackEnd);
        pos = Math.min(trackEnd, sysLen.nextPos + sysLen.value);
      } else {
        const eventType = status & 0xf0;
        const channel = status & 0x0f;

        if (eventType === 0xc0 || eventType === 0xd0) {
          pos += 1; // 1-byte channel events
        } else if (
          eventType === 0x80 ||
          eventType === 0x90 ||
          eventType === 0xa0 ||
          eventType === 0xb0 ||
          eventType === 0xe0
        ) {
          if (pos + 2 > trackEnd) break;
          const d1 = view.getUint8(pos++);
          const d2 = view.getUint8(pos++);

          // Ignore MIDI channel 9 (percussion/drums)
          if (channel !== 9 && (eventType === 0x90 || eventType === 0x80)) {
            const noteKey = `${channel}-${d1}`;
            const isNoteOn = eventType === 0x90 && d2 > 0;
            if (isNoteOn) {
              // Close any hanging note on same key
              const existing = activeNotes.get(noteKey);
              if (existing) {
                const durBeats = Math.max(0.25, (absTick - existing.startTick) / ticksPerQuarter);
                rawNotes.push({
                  startBeat: existing.startTick / ticksPerQuarter,
                  durationBeats: durBeats,
                  midi: existing.midi,
                  trackIndex: t,
                });
              }
              activeNotes.set(noteKey, { startTick: absTick, midi: d1 });
            } else {
              const existing = activeNotes.get(noteKey);
              if (existing) {
                const durBeats = Math.max(0.25, (absTick - existing.startTick) / ticksPerQuarter);
                rawNotes.push({
                  startBeat: existing.startTick / ticksPerQuarter,
                  durationBeats: durBeats,
                  midi: existing.midi,
                  trackIndex: t,
                });
                activeNotes.delete(noteKey);
              }
            }
          }
        } else {
          break;
        }
      }
    }

    // Flush any unclosed notes at track end
    for (const active of activeNotes.values()) {
      rawNotes.push({
        startBeat: active.startTick / ticksPerQuarter,
        durationBeats: 1,
        midi: active.midi,
        trackIndex: t,
      });
    }

    offset = trackEnd;
  }

  const chosenLyrics =
    rawLyricMetaEvents.length >= 3
      ? rawLyricMetaEvents
      : rawKarTextEvents.length >= 4
        ? rawKarTextEvents
        : [];

  return buildLessonFromRawNotes({
    notes: rawNotes,
    lyrics: chosenLyrics,
    title: detectedTitle || fileName,
    tempoBpm,
    timeSignature,
    sourceFormat: 'midi',
    handSplitMode,
  });
}

/** Safe MusicXML (.musicxml / .xml) parser using DOMParser */
export function parseMusicXmlText(
  xmlText: string,
  fileName: string,
  handSplitMode: 'auto' | 'right' | 'left' = 'auto'
): ImportedSongSummary {
  if (xmlText.length > MAX_IMPORT_FILE_BYTES) {
    throw new Error('MusicXML file is too large (max 2 MB).');
  }

  // Strip DOCTYPE declarations before XML parsing
  const sanitizedXml = xmlText.replace(/<!DOCTYPE[\s\S]*?>/gi, '');
  const parser = new DOMParser();
  const doc = parser.parseFromString(sanitizedXml, 'application/xml');

  if (doc.querySelector('parsererror')) {
    throw new Error('Could not read this MusicXML file. Please make sure it is an uncompressed .musicxml or .xml score.');
  }

  const titleNode =
    doc.querySelector('work > work-title') ??
    doc.querySelector('movement-title') ??
    doc.querySelector('credit-words');
  const title = titleNode?.textContent?.trim() || fileName;

  let tempoBpm = 90;
  const soundTempo = doc.querySelector('sound[tempo]')?.getAttribute('tempo');
  const perMinute = doc.querySelector('metronome > per-minute')?.textContent?.trim();
  if (soundTempo && Number.isFinite(Number(soundTempo))) {
    tempoBpm = Number(soundTempo);
  } else if (perMinute && Number.isFinite(Number(perMinute))) {
    tempoBpm = Number(perMinute);
  }

  let timeSignature: [number, number] = [4, 4];
  const beatsEl = doc.querySelector('attributes > time > beats');
  const beatTypeEl = doc.querySelector('attributes > time > beat-type');
  if (beatsEl && beatTypeEl) {
    const b = Number(beatsEl.textContent?.trim());
    const bt = Number(beatTypeEl.textContent?.trim());
    if (Number.isInteger(b) && b >= 2 && b <= 7 && (bt === 4 || bt === 8)) {
      timeSignature = [b, bt];
    }
  }

  const fifthsVal = Number(doc.querySelector('attributes > key > fifths')?.textContent?.trim() ?? 0);
  const keySignature = Number.isInteger(fifthsVal) ? keySigFromFifths(fifthsVal) : 'C Major';

  const stepSemitones: Record<string, number> = {
    C: 0,
    D: 2,
    E: 4,
    F: 5,
    G: 7,
    A: 9,
    B: 11,
  };

  const parts = Array.from(doc.querySelectorAll('part')).slice(0, 4);
  const rawNotes: RawNoteEvent[] = [];

  parts.forEach((partEl, partIdx) => {
    let divisions = 1;
    let measureStartBeat = 0;

    const measures = Array.from(partEl.querySelectorAll('measure')).slice(0, 120);
    for (const measureEl of measures) {
      const divText = measureEl.querySelector('attributes > divisions')?.textContent?.trim();
      if (divText && Number(divText) > 0) {
        divisions = Number(divText);
      }

      let cursorBeats = measureStartBeat;
      let lastNoteStartBeat = measureStartBeat;
      let maxMeasureEndBeat = measureStartBeat;

      for (const child of Array.from(measureEl.children)) {
        const tag = child.tagName.toLowerCase();
        if (tag === 'backup') {
          const dur = Number(child.querySelector('duration')?.textContent?.trim() ?? 0);
          cursorBeats = Math.max(measureStartBeat, cursorBeats - dur / divisions);
        } else if (tag === 'forward') {
          const dur = Number(child.querySelector('duration')?.textContent?.trim() ?? 0);
          cursorBeats += dur / divisions;
          maxMeasureEndBeat = Math.max(maxMeasureEndBeat, cursorBeats);
        } else if (tag === 'note') {
          const isGrace = Boolean(child.querySelector('grace'));
          if (isGrace) continue;

          const durVal = Number(child.querySelector('duration')?.textContent?.trim() ?? divisions);
          const durBeats = Math.max(0.25, durVal / divisions);
          const isChord = Boolean(child.querySelector('chord'));
          const isRest = Boolean(child.querySelector('rest'));

          const noteStart = isChord ? lastNoteStartBeat : cursorBeats;
          if (!isChord) {
            lastNoteStartBeat = cursorBeats;
            cursorBeats += durBeats;
            maxMeasureEndBeat = Math.max(maxMeasureEndBeat, cursorBeats);
          }

          if (isRest) continue;

          // Skip tied continuation notes so player doesn't double-trigger held notes
          const tieNodes = Array.from(child.querySelectorAll('tie'));
          const hasTieStop = tieNodes.some((t) => t.getAttribute('type') === 'stop');
          const hasTieStart = tieNodes.some((t) => t.getAttribute('type') === 'start');
          if (hasTieStop && !hasTieStart) continue;

          const pitchEl = child.querySelector('pitch');
          if (!pitchEl) continue;

          const stepLetter = pitchEl.querySelector('step')?.textContent?.trim().toUpperCase() ?? '';
          const octave = Number(pitchEl.querySelector('octave')?.textContent?.trim() ?? 4);
          const alter = Number(pitchEl.querySelector('alter')?.textContent?.trim() ?? 0);
          const baseSemi = stepSemitones[stepLetter];
          if (baseSemi === undefined || !Number.isFinite(octave)) continue;

          const midi = (octave + 1) * 12 + baseSemi + (Number.isFinite(alter) ? alter : 0);
          const staffNum = Number(child.querySelector('staff')?.textContent?.trim() ?? 0);
          const fingerNum = Number(
            child.querySelector('notations > technical > fingering')?.textContent?.trim() ?? 0
          );
          const lyricNode =
            child.querySelector('lyric[number="1"]') ?? child.querySelector('lyric');
          const rawLyricText = lyricNode?.querySelector('text')?.textContent?.trim() ?? '';
          const syllabic = lyricNode?.querySelector('syllabic')?.textContent?.trim().toLowerCase() ?? '';
          const formattedLyric =
            rawLyricText.length > 0
              ? (syllabic === 'begin' || syllabic === 'middle') && !rawLyricText.endsWith('-')
                ? `${rawLyricText}-`
                : rawLyricText
              : undefined;

          rawNotes.push({
            startBeat: noteStart,
            durationBeats: durBeats,
            midi,
            trackIndex: partIdx,
            staff: staffNum === 1 || staffNum === 2 ? staffNum : undefined,
            finger:
              fingerNum >= 1 && fingerNum <= 5
                ? (fingerNum as 1 | 2 | 3 | 4 | 5)
                : undefined,
            lyric: formattedLyric,
          });
        }
      }

      measureStartBeat = Math.max(maxMeasureEndBeat, measureStartBeat + timeSignature[0]);
    }
  });

  return buildLessonFromRawNotes({
    notes: rawNotes,
    title,
    tempoBpm,
    timeSignature,
    keySignature,
    sourceFormat: 'musicxml',
    handSplitMode,
  });
}

export async function parseSongFile(
  file: File,
  handSplitMode: 'auto' | 'right' | 'left' = 'auto'
): Promise<ImportedSongSummary> {
  if (file.size === 0) {
    throw new Error('The selected file is empty.');
  }
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    throw new Error('File exceeds the 2 MB limit. Please select a standard piano MIDI or MusicXML score.');
  }

  const lower = file.name.toLowerCase();
  if (lower.endsWith('.mid') || lower.endsWith('.midi') || lower.endsWith('.kar')) {
    const buf = await file.arrayBuffer();
    return parseMidiArrayBuffer(buf, file.name, handSplitMode);
  }
  if (lower.endsWith('.musicxml') || lower.endsWith('.xml')) {
    const text = await file.text();
    return parseMusicXmlText(text, file.name, handSplitMode);
  }
  if (lower.endsWith('.mxl')) {
    throw new Error('Compressed .mxl files are not supported directly—export as uncompressed .musicxml or .mid.');
  }
  throw new Error('Unsupported file type. Please choose a .mid, .midi, .kar, .musicxml, or .xml file.');
}

export function isSupportedSongFile(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return (
    lower.endsWith('.mid') ||
    lower.endsWith('.midi') ||
    lower.endsWith('.kar') ||
    lower.endsWith('.musicxml') ||
    lower.endsWith('.xml')
  );
}

export function loadImportedSongs(): Lesson[] {
  try {
    const raw = localStorage.getItem(IMPORTED_SONGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Lesson =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        Array.isArray(item.steps) &&
        item.steps.length > 0
    );
  } catch {
    return [];
  }
}

export function saveImportedSong(lesson: Lesson): Lesson[] {
  const existing = loadImportedSongs().filter((item) => item.id !== lesson.id);
  const next = [lesson, ...existing].slice(0, MAX_IMPORTED_SONGS);
  try {
    localStorage.setItem(IMPORTED_SONGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors cleanly
  }
  return next;
}

export function deleteImportedSong(lessonId: string): Lesson[] {
  const next = loadImportedSongs().filter((item) => item.id !== lessonId);
  try {
    localStorage.setItem(IMPORTED_SONGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}
