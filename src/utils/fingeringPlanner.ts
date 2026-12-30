import { NoteSpec } from '../types/music';

export type FingerNum = 1 | 2 | 3 | 4 | 5;

export interface FingeringInputNote {
  midi: number;
  finger?: FingerNum;
}

const BLACK_KEY_PITCH_CLASSES = new Set([1, 3, 6, 8, 10]);

function isBlackKey(midi: number): boolean {
  return BLACK_KEY_PITCH_CLASSES.has(((midi % 12) + 12) % 12);
}

/**
 * Physical horizontal keyboard coordinate in white-key widths (approx 23.5 mm per unit),
 * matching standard piano key spacing so biomechanical reach is measured accurately.
 */
function midiToKeyX(midi: number): number {
  const octave = Math.floor(midi / 12);
  const pc = ((midi % 12) + 12) % 12;
  const offsets: Record<number, number> = {
    0: 0.0,   // C
    1: 0.62,  // C#
    2: 1.0,   // D
    3: 1.72,  // D#
    4: 2.0,   // E
    5: 3.0,   // F
    6: 3.58,  // F#
    7: 4.0,   // G
    8: 4.65,  // G#
    9: 5.0,   // A
    10: 5.74, // A#
    11: 6.0,  // B
  };
  return octave * 7 + (offsets[pc] ?? 0);
}

/**
 * Anatomical comfortable and maximum reach between finger pairs (in white-key widths, low finger -> high finger).
 * Based on Parncutt / Hart biomechanical piano fingering tables for an adult/intermediate hand.
 */
const PAIR_REACH: Record<string, { min: number; ideal: number; max: number }> = {
  '1-2': { min: 0.5, ideal: 1.4, max: 3.6 },
  '1-3': { min: 1.2, ideal: 2.5, max: 5.2 },
  '1-4': { min: 2.0, ideal: 3.6, max: 6.3 },
  '1-5': { min: 2.8, ideal: 4.7, max: 7.6 },
  '2-3': { min: 0.5, ideal: 1.1, max: 2.5 },
  '2-4': { min: 1.2, ideal: 2.2, max: 3.8 },
  '2-5': { min: 2.0, ideal: 3.3, max: 5.3 },
  '3-4': { min: 0.45, ideal: 1.0, max: 2.1 },
  '3-5': { min: 1.2, ideal: 2.1, max: 3.7 },
  '4-5': { min: 0.45, ideal: 1.0, max: 2.2 },
};

function getReachSpec(fLow: FingerNum, fHigh: FingerNum) {
  const a = Math.min(fLow, fHigh);
  const b = Math.max(fLow, fHigh);
  return PAIR_REACH[`${a}-${b}`] ?? { min: 0.5, ideal: 2.0, max: 4.5 };
}

/**
 * Generates candidate fingerings for a single hand's simultaneous note(s) sorted low -> high.
 * Right hand assigns ascending fingers (e.g. [1, 3, 5]); Left hand assigns descending fingers (e.g. [5, 3, 1]).
 */
function generateChordCandidates(
  sortedNotes: FingeringInputNote[],
  hand: 'right' | 'left'
): FingerNum[][] {
  const count = sortedNotes.length;
  if (count === 0) return [];

  const allFingers: FingerNum[] = [1, 2, 3, 4, 5];

  if (count === 1) {
    const fixed = sortedNotes[0].finger;
    if (fixed) return [[fixed]];
    return allFingers.map((f) => [f]);
  }

  const results: FingerNum[][] = [];

  const backtrack = (idx: number, chosen: FingerNum[]) => {
    if (idx === count) {
      results.push([...chosen]);
      return;
    }
    const fixed = sortedNotes[idx].finger;
    const pool = fixed ? [fixed] : allFingers;

    for (const f of pool) {
      if (idx > 0) {
        const prevF = chosen[idx - 1];
        // Enforce anatomical ordering across simultaneous chord notes
        if (hand === 'right' && f <= prevF) continue;
        if (hand === 'left' && f >= prevF) continue;
      }
      chosen.push(f);
      backtrack(idx + 1, chosen);
      chosen.pop();
    }
  };

  backtrack(0, []);

  // Fallback if an input file had unusual explicit chord fingerings
  if (results.length === 0) {
    const fallback: FingerNum[] =
      hand === 'right'
        ? ([1, 2, 3, 5].slice(0, count) as FingerNum[])
        : ([5, 3, 2, 1].slice(0, count) as FingerNum[]);
    return [fallback];
  }
  return results;
}

/**
 * Static biomechanical cost of playing a single note or chord with a candidate fingering.
 */
function computeStaticCost(
  sortedNotes: FingeringInputNote[],
  fingers: FingerNum[],
  hand: 'right' | 'left'
): number {
  let cost = 0;
  const xs = sortedNotes.map((n) => midiToKeyX(n.midi));

  // 1. Black-key preference: thumb (1) and pinky (5) are shorter and avoid black keys when avoidable
  for (let i = 0; i < sortedNotes.length; i++) {
    const black = isBlackKey(sortedNotes[i].midi);
    const f = fingers[i];
    if (black) {
      if (f === 1) cost += 2.6;
      else if (f === 5) cost += 1.6;
      else if (f === 2 || f === 3 || f === 4) cost -= 0.15;
    } else {
      // Weak finger 4 on isolated single notes has slight natural effort compared to 2/3
      if (sortedNotes.length === 1 && f === 4) cost += 0.25;
      if (sortedNotes.length === 1 && f === 5) cost += 0.35;
    }
  }

  // 2. Chord inter-finger stretch & ergonomic voicing cost
  if (sortedNotes.length >= 2) {
    for (let i = 0; i < sortedNotes.length - 1; i++) {
      const span = xs[i + 1] - xs[i];
      const fA = fingers[i];
      const fB = fingers[i + 1];
      const spec = getReachSpec(fA, fB);

      if (span > spec.max) {
        cost += 12 + (span - spec.max) * 6;
      } else if (span > spec.ideal) {
        cost += (span - spec.ideal) * 1.4;
      } else if (span < spec.min) {
        cost += (spec.min - span) * 4.0;
      }
    }

    // Check total outer span too (e.g., 1-5 octave is comfortable; 2-5 octave is strained)
    const totalSpan = xs[xs.length - 1] - xs[0];
    const outerSpec = getReachSpec(fingers[0], fingers[fingers.length - 1]);
    if (totalSpan > outerSpec.max) {
      cost += 14 + (totalSpan - outerSpec.max) * 5;
    } else if (totalSpan > outerSpec.ideal + 0.5) {
      cost += (totalSpan - outerSpec.ideal) * 0.9;
    }

    // Slight reward for classic triad/chord anchors (1-3-5 RH, 5-3-1 LH)
    if (sortedNotes.length === 3) {
      const isClassic =
        (hand === 'right' && fingers[0] === 1 && fingers[1] === 3 && fingers[2] === 5) ||
        (hand === 'left' && fingers[0] === 5 && fingers[1] === 3 && fingers[2] === 1);
      if (isClassic) cost -= 0.6;
    }
  }

  return cost;
}

/**
 * Estimates the natural thumb-anchor X position of the hand frame for a given note+finger pair.
 * Allows tracking smooth 5-finger position continuity and penalizing unnecessary hand jumps.
 */
function estimateHandAnchorX(midi: number, finger: FingerNum, hand: 'right' | 'left'): number {
  const x = midiToKeyX(midi);
  // Ideal offset from thumb (finger 1) in white-key widths
  const fingerOffsets: Record<FingerNum, number> = {
    1: 0,
    2: 1.3,
    3: 2.35,
    4: 3.35,
    5: 4.35,
  };
  return hand === 'right' ? x - fingerOffsets[finger] : x + fingerOffsets[finger];
}

/**
 * Biomechanical transition cost between two consecutive playable events for one hand.
 * Models natural 5-finger movement, smooth thumb-under / finger-over crossovers,
 * black-key crossing avoidance, repeated-note comfort, and hand-reposition leaps.
 */
function computeTransitionCost(
  prevNotes: FingeringInputNote[],
  prevFingers: FingerNum[],
  currNotes: FingeringInputNote[],
  currFingers: FingerNum[],
  hand: 'right' | 'left'
): number {
  // Compare representative anchor (single note, or closest edge of chords)
  const prevIdx = hand === 'right' ? prevNotes.length - 1 : 0;
  const currIdx = hand === 'right' ? currNotes.length - 1 : 0;
  const prevNote = prevNotes[prevIdx];
  const currNote = currNotes[currIdx];
  const prevF = prevFingers[prevIdx];
  const currF = currFingers[currIdx];

  const prevX = midiToKeyX(prevNote.midi);
  const currX = midiToKeyX(currNote.midi);
  const dx = currX - prevX; // positive = moving right (higher pitch)
  const absDx = Math.abs(dx);
  const semiDiff = currNote.midi - prevNote.midi;

  let cost = 0;

  // Measure implied hand-frame shift
  const prevAnchor = estimateHandAnchorX(prevNote.midi, prevF, hand);
  const currAnchor = estimateHandAnchorX(currNote.midi, currF, hand);
  const handShift = Math.abs(currAnchor - prevAnchor);

  // Case 1: Repeated exact same pitch
  if (semiDiff === 0 && prevNotes.length === 1 && currNotes.length === 1) {
    return prevF === currF ? 0.15 : 1.35;
  }

  // Case 2: Using the exact same finger on a different pitch (hop)
  if (prevF === currF && prevNotes.length === 1 && currNotes.length === 1) {
    // Small hop is clunky (forces lifting hand on adjacent keys); huge leap (> octave) is fine
    return absDx <= 4.5 ? 4.8 + absDx * 0.4 : 2.6 + absDx * 0.15;
  }

  // Directional finger order: positive when moving toward pinky in RH or toward thumb in LH
  // Normalized so `outwardDir > 0` means moving higher on keyboard in natural finger order
  const naturalFingerDelta = hand === 'right' ? currF - prevF : prevF - currF;

  // Case 3: Natural same-direction finger travel (no crossover)
  if ((dx > 0 && naturalFingerDelta > 0) || (dx < 0 && naturalFingerDelta < 0)) {
    const spec = getReachSpec(prevF, currF);
    if (absDx > spec.max) {
      // Beyond reach -> requires a hand shift
      cost += 3.2 + (absDx - spec.max) * 1.4;
    } else if (absDx > spec.ideal) {
      cost += (absDx - spec.ideal) * 0.9;
    } else if (absDx < spec.min) {
      cost += (spec.min - absDx) * 2.2;
    } else {
      // Right inside comfortable anatomical reach!
      cost += Math.abs(absDx - spec.ideal) * 0.35;
    }
    cost += handShift * 0.32;
    return cost;
  }

  // Case 4: Crossover / Thumb-under (finger order opposes pitch direction)
  const isThumbUnder = currF === 1 && prevF !== 1;
  const isFingerOverThumb = prevF === 1 && currF !== 1;

  if (isThumbUnder || isFingerOverThumb) {
    const otherFinger = isThumbUnder ? prevF : currF;
    const prevBlack = isBlackKey(prevNote.midi);
    const currBlack = isBlackKey(currNote.midi);

    // Classic piano scale crossovers: 3<->1 and 4<->1 across 1-2 white-key steps
    if (absDx <= 2.4) {
      if (otherFinger === 3) cost += 1.05;
      else if (otherFinger === 4) cost += 1.35;
      else if (otherFinger === 2) cost += 2.2;
      else cost += 5.5; // 5<->1 crossover is very awkward
    } else if (absDx <= 4.5) {
      cost += 3.4 + (absDx - 2.4) * 0.9;
    } else {
      // Wide leap: simply lift and reposition hand
      cost += 2.4 + absDx * 0.25;
    }

    // Strongly penalize crossing thumb onto a black key from white, or white-over-black thumb
    if (isThumbUnder && currBlack && !prevBlack) cost += 4.5;
    if (isFingerOverThumb && prevBlack && !currBlack) cost += 3.8;

    return cost;
  }

  // Case 5: Non-thumb finger crossover (e.g. 4 over 3 or 3 over 5) -> very awkward unless wide leap
  if (absDx <= 4.0) {
    cost += 7.2 + (4.0 - absDx) * 0.8;
  } else {
    // Wide leap where hand lifts cleanly
    cost += 3.0 + absDx * 0.28;
  }

  return cost;
}

/**
 * Phrase-level Dynamic Programming (Viterbi) Biomechanical Fingering Planner.
 * Solves optimal natural fingerings for an entire hand's sequence of single notes & chords
 * in O(N * C^2) time (~1-2ms for 320 steps).
 */
export function planBiomechanicalFingerings(
  events: FingeringInputNote[][],
  hand: 'right' | 'left'
): NoteSpec[][] {
  // Track indices of non-empty events for this hand
  const activeIndices: number[] = [];
  const sortedByActive: FingeringInputNote[][] = [];
  const candidatesByActive: FingerNum[][][] = [];

  for (let i = 0; i < events.length; i++) {
    const raw = events[i];
    if (!raw || raw.length === 0) continue;
    const sorted = [...raw].sort((a, b) => a.midi - b.midi).slice(0, 4);
    activeIndices.push(i);
    sortedByActive.push(sorted);
    candidatesByActive.push(generateChordCandidates(sorted, hand));
  }

  const output: NoteSpec[][] = events.map(() => []);
  const m = activeIndices.length;
  if (m === 0) return output;

  // Viterbi DP tables
  const dpCost: number[][] = [];
  const backPtr: number[][] = [];

  // Initialize t = 0
  const firstCands = candidatesByActive[0];
  const firstNotes = sortedByActive[0];
  dpCost.push(
    firstCands.map((cand) => {
      let c = computeStaticCost(firstNotes, cand, hand);
      // Gently prefer starting single notes near thumb/middle fingers rather than pinky/thumb extreme
      if (firstNotes.length === 1) {
        if (cand[0] === 4) c += 0.35;
        if (cand[0] === 5 && hand === 'right') c += 0.6;
        if (cand[0] === 1 && hand === 'left') c += 0.4;
      }
      return c;
    })
  );
  backPtr.push(firstCands.map(() => -1));

  // Forward pass t = 1 .. m-1
  for (let t = 1; t < m; t++) {
    const prevNotes = sortedByActive[t - 1];
    const prevCands = candidatesByActive[t - 1];
    const currNotes = sortedByActive[t];
    const currCands = candidatesByActive[t];

    const stepCosts = new Array<number>(currCands.length).fill(Infinity);
    const stepPrev = new Array<number>(currCands.length).fill(0);

    for (let j = 0; j < currCands.length; j++) {
      const currFingers = currCands[j];
      const staticC = computeStaticCost(currNotes, currFingers, hand);

      let bestTotal = Infinity;
      let bestPrevIdx = 0;

      for (let k = 0; k < prevCands.length; k++) {
        const transC = computeTransitionCost(
          prevNotes,
          prevCands[k],
          currNotes,
          currFingers,
          hand
        );
        const total = dpCost[t - 1][k] + transC + staticC;
        if (total < bestTotal) {
          bestTotal = total;
          bestPrevIdx = k;
        }
      }

      stepCosts[j] = bestTotal;
      stepPrev[j] = bestPrevIdx;
    }

    dpCost.push(stepCosts);
    backPtr.push(stepPrev);
  }

  // Backtrack optimal path
  let bestEndIdx = 0;
  let bestEndCost = Infinity;
  const lastRow = dpCost[m - 1];
  for (let j = 0; j < lastRow.length; j++) {
    if (lastRow[j] < bestEndCost) {
      bestEndCost = lastRow[j];
      bestEndIdx = j;
    }
  }

  const chosenPath = new Array<number>(m);
  let cur = bestEndIdx;
  for (let t = m - 1; t >= 0; t--) {
    chosenPath[t] = cur;
    cur = backPtr[t][cur];
  }

  // Populate final NoteSpec arrays
  for (let t = 0; t < m; t++) {
    const origIdx = activeIndices[t];
    const notes = sortedByActive[t];
    const fingers = candidatesByActive[t][chosenPath[t]];
    output[origIdx] = notes.map((n, idx) => ({
      midi: n.midi,
      hand,
      finger: fingers[idx] ?? (hand === 'right' ? 1 : 5),
    }));
  }

  return output;
}
