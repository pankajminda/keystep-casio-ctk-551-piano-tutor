import React, { useCallback, useRef } from 'react';
import { NoteSpec } from '../types/music';
import {
  CTK551_KEYS,
  CTK551_WHITE_KEY_COUNT,
  getIndianSaOption,
  KEY_BY_MIDI,
  MIDDLE_C_MIDI,
  midiToSargam,
  NoteLabelMode,
} from '../utils/musicTheory';

export interface KeyboardHitBurst {
  id: number;
  midis: number[];
  label?: string;
}

interface HandFrameInfo {
  hand: 'left' | 'right';
  leftPct: number;
  widthPct: number;
  cue: string | null;
  cueKind: 'crossover' | 'shift' | null;
}

function inferHandSpanUnits(hand: 'left' | 'right', notes: NoteSpec[]): {
  left: number;
  right: number;
  anchor: number;
} | null {
  let minNoteLeft = Infinity;
  let maxNoteRight = -Infinity;
  const anchorEstimates: number[] = [];

  for (const note of notes) {
    const key = KEY_BY_MIDI[note.midi];
    if (!key) continue;
    const noteLeft = key.isBlack ? key.centerWhiteUnitX - 0.35 : key.whiteUnitX;
    const noteRight = key.isBlack ? key.centerWhiteUnitX + 0.35 : key.whiteUnitX + 1;
    const noteUnit = key.isBlack ? key.centerWhiteUnitX - 0.5 : key.whiteUnitX;

    if (noteLeft < minNoteLeft) minNoteLeft = noteLeft;
    if (noteRight > maxNoteRight) maxNoteRight = noteRight;

    const finger = Math.max(1, Math.min(5, Math.round(note.finger || (hand === 'right' ? 1 : 5))));
    // Anchor = leftmost white-key unit of the natural 5-finger hand position
    const anchor = hand === 'right' ? noteUnit - (finger - 1) : noteUnit - (5 - finger);
    anchorEstimates.push(anchor);
  }

  if (anchorEstimates.length === 0 || !Number.isFinite(minNoteLeft)) return null;

  const avgAnchor = anchorEstimates.reduce((sum, v) => sum + v, 0) / anchorEstimates.length;
  const left = Math.min(avgAnchor, minNoteLeft);
  const right = Math.max(avgAnchor + 5, maxNoteRight);
  return { left, right, anchor: avgAnchor };
}

function detectHandCue(
  hand: 'left' | 'right',
  currentNotes: NoteSpec[],
  nextNotes: NoteSpec[],
  currentAnchor: number
): { cue: string | null; cueKind: 'crossover' | 'shift' | null } {
  if (currentNotes.length === 0 || nextNotes.length === 0) {
    return { cue: null, cueKind: null };
  }

  // Direct single-note crossover / thumb-under detection
  if (currentNotes.length === 1 && nextNotes.length === 1) {
    const cur = currentNotes[0];
    const nxt = nextNotes[0];
    if (hand === 'right') {
      if (cur.finger >= 2 && cur.finger <= 4 && nxt.finger === 1 && nxt.midi > cur.midi) {
        return { cue: '↪ Thumb under', cueKind: 'crossover' };
      }
      if (cur.finger === 1 && nxt.finger >= 2 && nxt.finger <= 4 && nxt.midi < cur.midi) {
        return { cue: '↩ Cross over', cueKind: 'crossover' };
      }
    } else {
      if (cur.finger >= 2 && cur.finger <= 4 && nxt.finger === 1 && nxt.midi < cur.midi) {
        return { cue: '↩ Thumb under', cueKind: 'crossover' };
      }
      if (cur.finger === 1 && nxt.finger >= 2 && nxt.finger <= 4 && nxt.midi > cur.midi) {
        return { cue: '↪ Cross over', cueKind: 'crossover' };
      }
    }
  }

  // Hand-position shift detection (anchor jumps >= 3 white keys)
  const nextSpan = inferHandSpanUnits(hand, nextNotes);
  if (nextSpan) {
    const delta = nextSpan.anchor - currentAnchor;
    if (delta >= 3) {
      return { cue: '→ Shift up', cueKind: 'shift' };
    }
    if (delta <= -3) {
      return { cue: '← Shift down', cueKind: 'shift' };
    }
  }

  return { cue: null, cueKind: null };
}

const SPARKLE_SPECS = [
  { dx: '-24px', dy: '-38px', rot: '-120deg', color: '#34d399', size: 7 },
  { dx: '-10px', dy: '-54px', rot: '95deg', color: '#38bdf8', size: 8 },
  { dx: '12px', dy: '-52px', rot: '-140deg', color: '#fbbf24', size: 8 },
  { dx: '26px', dy: '-36px', rot: '130deg', color: '#a78bfa', size: 7 },
  { dx: '-30px', dy: '-18px', rot: '160deg', color: '#f472b6', size: 6 },
  { dx: '30px', dy: '-16px', rot: '-150deg', color: '#2dd4bf', size: 6 },
] as const;

interface CasioKeyboardProps {
  /** Visible white-key unit range [startUnit, endUnit] within 0..36 */
  viewRange: [number, number];
  /** Target notes for the current lesson step */
  targetNotes: NoteSpec[];
  /** Optional upcoming step notes used to preview thumb-under, cross-over, and hand-shift cues */
  nextTargetNotes?: NoteSpec[];
  /** Show 2D left/right 5-finger hand-frame brackets above the active keys */
  showHandFrames?: boolean;
  /** Currently matched MIDI notes inside a chord/step */
  matchedMidis: number[];
  /** Live MIDI pitch currently heard from microphone (if any) */
  detectedMidi: number | null;
  /** Whether the user pressed a wrong note */
  isWrongPitch: boolean;
  /** Currently pressed touch/mouse key */
  pressedMidis: number[];
  /** Show note labels on white keys */
  showNoteNames: boolean;
  /** Optional Western / Indian Sargam / Both key label style */
  noteLabelMode?: NoteLabelMode;
  /** Movable Sa pitch class (0=C .. 11=B) used when noteLabelMode includes Sargam */
  saPitchClass?: number;
  /** Interactive callback when user taps/clicks a key */
  onKeyPress: (midi: number) => void;
  onKeyRelease?: (midi: number) => void;
  /** Highlight Casio CTK-551 C2–F#3 Auto-Accompaniment split zone */
  accompanimentSplit?: boolean;
  /** Hide top info rail so falling note runways connect directly to the top edge of the keys */
  hideTopBar?: boolean;
  /** Short-lived celebratory bursts triggered whenever a target note or chord is hit */
  hitBursts?: KeyboardHitBurst[];
}

export const CasioKeyboard: React.FC<CasioKeyboardProps> = ({
  viewRange,
  targetNotes,
  nextTargetNotes = [],
  showHandFrames = true,
  matchedMidis,
  detectedMidi,
  isWrongPitch,
  pressedMidis,
  showNoteNames,
  noteLabelMode = 'western',
  saPitchClass = 0,
  onKeyPress,
  onKeyRelease,
  accompanimentSplit = false,
  hideTopBar = false,
  hitBursts = [],
}) => {
  const activePointersRef = useRef<Map<number, Set<number>>>(new Map());
  const keyboardHeldRef = useRef<Set<number>>(new Set());

  const handlePointerDownKey = useCallback(
    (midi: number, pointerId: number) => {
      const set = activePointersRef.current.get(midi) ?? new Set<number>();
      const wasIdle = set.size === 0 && !keyboardHeldRef.current.has(midi);
      set.add(pointerId);
      activePointersRef.current.set(midi, set);
      if (wasIdle) {
        onKeyPress(midi);
      }
    },
    [onKeyPress]
  );

  const handlePointerUpKey = useCallback(
    (midi: number, pointerId: number) => {
      const set = activePointersRef.current.get(midi);
      if (!set || !set.has(pointerId)) return;
      set.delete(pointerId);
      if (set.size === 0) {
        activePointersRef.current.delete(midi);
        if (!keyboardHeldRef.current.has(midi)) {
          onKeyRelease?.(midi);
        }
      }
    },
    [onKeyRelease]
  );

  const handleButtonKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, midi: number) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (e.repeat || keyboardHeldRef.current.has(midi)) return;
        const activeSet = activePointersRef.current.get(midi);
        const wasIdle = !activeSet || activeSet.size === 0;
        keyboardHeldRef.current.add(midi);
        if (wasIdle) {
          onKeyPress(midi);
        }
      }
    },
    [onKeyPress]
  );

  const handleButtonKeyUp = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, midi: number) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!keyboardHeldRef.current.has(midi)) return;
        keyboardHeldRef.current.delete(midi);
        const activeSet = activePointersRef.current.get(midi);
        if (!activeSet || activeSet.size === 0) {
          onKeyRelease?.(midi);
        }
      }
    },
    [onKeyRelease]
  );

  const [startUnit, endUnit] = viewRange;
  const visibleUnits = Math.max(1, endUnit - startUnit);
  const splitUnit = 11; // Boundary between F3/F#3 (Accompaniment Zone C2–F#3) and G3 (Melody Zone G3–C7)
  const showSplitMarker = accompanimentSplit && splitUnit > startUnit && splitUnit < endUnit;
  const splitLeftPct = ((splitUnit - startUnit) / visibleUnits) * 100;

  const targetByMidi = new Map<number, NoteSpec>();
  targetNotes.forEach((n) => targetByMidi.set(n.midi, n));
  const matchedSet = new Set(matchedMidis);
  const pressedSet = new Set(pressedMidis);
  const activeBurstMidis = new Set<number>();
  hitBursts.forEach((b) => b.midis.forEach((m) => activeBurstMidis.add(m)));

  const visibleWhiteKeys = CTK551_KEYS.filter(
    (k) => !k.isBlack && k.whiteUnitX >= startUnit && k.whiteUnitX < endUnit
  );

  const visibleBlackKeys = CTK551_KEYS.filter(
    (k) => k.isBlack && k.centerWhiteUnitX > startUnit && k.centerWhiteUnitX < endUnit
  );

  const isCompact = visibleUnits > 24;
  const isA3ToD5 = startUnit === 12 && endUnit === 23;

  // Compute 2D Left & Right 5-finger hand-frame brackets aligned to the exact visible key units
  const handFrames: HandFrameInfo[] = [];
  if (showHandFrames && !accompanimentSplit && targetNotes.length > 0) {
    (['left', 'right'] as const).forEach((hand) => {
      const currentHandNotes = targetNotes.filter((n) => n.hand === hand);
      if (currentHandNotes.length === 0) return;
      const span = inferHandSpanUnits(hand, currentHandNotes);
      if (!span) return;

      const clampedLeft = Math.max(startUnit, span.left);
      const clampedRight = Math.min(endUnit, span.right);
      if (clampedRight - clampedLeft < 0.25) return;

      const nextHandNotes = nextTargetNotes.filter((n) => n.hand === hand);
      const { cue, cueKind } = detectHandCue(hand, currentHandNotes, nextHandNotes, span.anchor);

      handFrames.push({
        hand,
        leftPct: ((clampedLeft - startUnit) / visibleUnits) * 100,
        widthPct: ((clampedRight - clampedLeft) / visibleUnits) * 100,
        cue,
        cueKind,
      });
    });
  }

  return (
    <div className="relative w-full select-none bg-slate-950 px-safe">
      {/* Subtle Casio CTK-551 octave rail (hidden in compact mobile landscape or when connected directly to falling notes) */}
      {!hideTopBar && (
        <div className="flex landscape-phone:hidden items-center justify-between px-3 py-1.5 bg-slate-900 dark:bg-slate-950 border-t border-slate-800 text-[11px] text-slate-400">
          <div className="flex items-center gap-3">
            <span className="font-medium text-slate-300">Casio CTK-551 · 61-Key Guide</span>
            <span className="hidden sm:inline text-slate-500">·</span>
            <span className="hidden sm:inline font-mono tabular-nums text-slate-400">
              {visibleUnits === CTK551_WHITE_KEY_COUNT
                ? 'Full Range (C2–C7)'
                : isA3ToD5
                  ? 'Wide View (A3–D5)'
                  : 'Smart Focus View'}
            </span>
          </div>
          <div className="flex items-center gap-3 text-[11px]">
            {accompanimentSplit ? (
              <>
                <span className="inline-flex items-center gap-1.5 text-amber-400">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-500 inline-block" aria-hidden="true" />
                  Accomp Zone (C2–F♯3)
                </span>
                <span className="inline-flex items-center gap-1.5 text-sky-400">
                  <span className="h-2.5 w-2.5 rounded-sm bg-sky-500 inline-block" aria-hidden="true" />
                  Melody Zone (G3–C7)
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 text-sky-400">
                  <span className="h-2.5 w-2.5 rounded-sm bg-sky-500 inline-block" aria-hidden="true" />
                  Right Hand
                </span>
                <span className="inline-flex items-center gap-1.5 text-amber-400">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-500 inline-block" aria-hidden="true" />
                  Left Hand
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* 2D Hand-Frame & Crossover Guidance Rail — aligned 1:1 with the keys below */}
      {handFrames.length > 0 && (
        <div
          className="relative w-full h-6 bg-slate-900/95 border-t border-slate-800/90 overflow-hidden pointer-events-none"
          aria-hidden="true"
        >
          {handFrames.map((frame) => {
            const isRight = frame.hand === 'right';
            const bracketTone = isRight
              ? 'border-sky-400/80 bg-sky-500/12 text-sky-200'
              : 'border-amber-400/80 bg-amber-500/12 text-amber-200';
            const cueTone =
              frame.cueKind === 'crossover'
                ? 'text-emerald-300'
                : isRight
                  ? 'text-sky-300'
                  : 'text-amber-300';

            return (
              <div
                key={frame.hand}
                style={{
                  left: `${frame.leftPct}%`,
                  width: `${frame.widthPct}%`,
                }}
                className={`absolute bottom-0 top-1 border-t-2 border-x rounded-t-[3px] transition-all duration-200 ease-out flex items-center justify-center px-1 ${bracketTone}`}
              >
                <span className="text-[10px] leading-none font-semibold tracking-wide whitespace-nowrap truncate">
                  <span>{isRight ? 'RH' : 'LH'}</span>
                  {frame.cue && (
                    <span className={`ml-1.5 font-medium ${cueTone}`}>{frame.cue}</span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Keyboard bed — taller touch targets across mobile landscape, portrait & desktop */}
      <div
        className="relative w-full h-44 sm:h-52 md:h-56 landscape-phone:h-[118px] bg-slate-950 overflow-hidden touch-none"
        role="group"
        aria-label="Interactive Casio CTK-551 keyboard"
      >
        {/* CTK-551 Accompaniment Split Zone overlay (C2–F#3) */}
        {showSplitMarker && (
          <>
            <div
              style={{ left: 0, width: `${splitLeftPct}%` }}
              className="pointer-events-none absolute top-0 h-1.5 z-20 bg-amber-500/90"
              aria-hidden="true"
            />
            <div
              style={{ left: `${splitLeftPct}%`, width: `${100 - splitLeftPct}%` }}
              className="pointer-events-none absolute top-0 h-1.5 z-20 bg-sky-500/75"
              aria-hidden="true"
            />
            <div
              style={{ left: `${splitLeftPct}%` }}
              className="pointer-events-none absolute top-0 bottom-0 w-0.5 z-20 bg-amber-500"
              title="CTK-551 Accompaniment Split Point (F#3 | G3)"
              aria-hidden="true"
            />
          </>
        )}
        {/* White Keys */}
        {visibleWhiteKeys.map((key) => {
          const leftPct = ((key.whiteUnitX - startUnit) / visibleUnits) * 100;
          const widthPct = (1 / visibleUnits) * 100;

          const target = targetByMidi.get(key.midi);
          const isMatched = matchedSet.has(key.midi);
          const isFreshlyHit = activeBurstMidis.has(key.midi);
          const isDetected = detectedMidi === key.midi;
          const isPressed = pressedSet.has(key.midi);
          const isMiddleC = key.midi === MIDDLE_C_MIDI;
          const madhyaSaMidi = getIndianSaOption(saPitchClass).madhyaSaMidi;
          const isMadhyaSa = key.midi === madhyaSaMidi;
          const isSaPitchClass = ((key.midi % 12) + 12) % 12 === (((saPitchClass % 12) + 12) % 12);

          let bgClass = 'bg-slate-50 hover:bg-white';
          let borderClass = 'border-slate-300';

          if (isMatched || isFreshlyHit) {
            bgClass = 'bg-emerald-300 shadow-[inset_0_0_18px_rgba(16,185,129,0.55)]';
            borderClass = 'border-emerald-500';
          } else if (isDetected && isWrongPitch) {
            bgClass = 'bg-rose-300 animate-gentle-wiggle';
            borderClass = 'border-rose-500';
          } else if (target) {
            bgClass =
              target.hand === 'right'
                ? 'bg-sky-200 hover:bg-sky-100'
                : 'bg-amber-200 hover:bg-amber-100';
            borderClass = target.hand === 'right' ? 'border-sky-400' : 'border-amber-400';
          } else if (isPressed || isDetected) {
            bgClass = 'bg-sky-100';
          }

          return (
            <button
              key={key.midi}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                try {
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                } catch {
                  // Ignore synthetic pointer capture errors on mobile browsers
                }
                handlePointerDownKey(key.midi, e.pointerId);
              }}
              onPointerUp={(e) => handlePointerUpKey(key.midi, e.pointerId)}
              onPointerCancel={(e) => handlePointerUpKey(key.midi, e.pointerId)}
              onLostPointerCapture={(e) => handlePointerUpKey(key.midi, e.pointerId)}
              onContextMenu={(e) => e.preventDefault()}
              onKeyDown={(e) => handleButtonKeyDown(e, key.midi)}
              onKeyUp={(e) => handleButtonKeyUp(e, key.midi)}
              aria-label={`Piano key ${key.noteName}${target ? `, target finger ${target.finger}` : ''}`}
              style={{
                left: `${leftPct}%`,
                width: `${widthPct}%`,
              }}
              className={`absolute top-0 bottom-0 border-r border-b rounded-b-md transition-colors duration-75 flex flex-col justify-end items-center pb-1.5 cursor-pointer ${bgClass} ${borderClass} ${
                isPressed ? 'translate-y-[1px]' : ''
              }`}
            >
              {/* Finger number badge for active target */}
              {target && (
                <span
                  className={`mb-1 landscape-phone:mb-0.5 flex items-center justify-center rounded-full font-mono font-bold text-white shadow-sm ${
                    !isMatched && !isCompact ? 'animate-target-bob' : ''
                  } ${
                    isCompact
                      ? 'h-4 w-4 text-[9px]'
                      : 'h-6 w-6 sm:h-7 sm:w-7 landscape-phone:h-5 landscape-phone:w-5 text-xs landscape-phone:text-[10px]'
                  } ${
                    isMatched
                      ? 'bg-emerald-600'
                      : target.hand === 'right'
                        ? 'bg-sky-600'
                        : 'bg-amber-600'
                  }`}
                >
                  {target.finger}
                </span>
              )}

              {/* Middle C / Madhya Sa marker or key label (supports Western, movable-Sa Sargam, or Both) */}
              {(showNoteNames ||
                key.letter === 'C' ||
                (noteLabelMode !== 'western' && isSaPitchClass) ||
                key.whiteUnitX === startUnit ||
                key.whiteUnitX === endUnit - 1 ||
                target) && (
                <span
                  className={`font-mono leading-none tabular-nums ${
                    isCompact ? 'text-[8px]' : 'text-[11px] sm:text-xs'
                  } ${
                    (noteLabelMode === 'sargam' ? isMadhyaSa : isMiddleC)
                      ? 'font-bold text-sky-700'
                      : target
                        ? 'font-semibold text-slate-900'
                        : 'text-slate-500'
                  }`}
                >
                  {noteLabelMode === 'sargam'
                    ? isCompact
                      ? isSaPitchClass
                        ? 'Sa'
                        : ''
                      : midiToSargam(key.midi, saPitchClass, true)
                    : key.letter === 'C' ||
                        (!isCompact &&
                          (key.whiteUnitX === startUnit || key.whiteUnitX === endUnit - 1))
                      ? key.noteName
                      : isCompact
                        ? ''
                        : key.letter}
                </span>
              )}

              {noteLabelMode === 'both' && !isCompact && (showNoteNames || target || isSaPitchClass) && (
                <span className="mt-0.5 text-[9px] font-semibold leading-none text-indigo-600">
                  {midiToSargam(key.midi, saPitchClass, false)}
                </span>
              )}

              {noteLabelMode === 'sargam' && isMadhyaSa && !isCompact && (
                <span className="mt-0.5 landscape-phone:hidden text-[8px] font-semibold uppercase tracking-tight text-sky-700">
                  Madhya Sa
                </span>
              )}

              {noteLabelMode === 'western' && isMiddleC && !isCompact && (
                <span className="mt-0.5 landscape-phone:hidden text-[8px] font-semibold uppercase tracking-tight text-sky-700">
                  Mid C
                </span>
              )}
            </button>
          );
        })}

        {/* Black Keys */}
        {visibleBlackKeys.map((key) => {
          const leftPct = ((key.whiteUnitX - startUnit) / visibleUnits) * 100;
          const widthPct = (0.62 / visibleUnits) * 100;

          const target = targetByMidi.get(key.midi);
          const isMatched = matchedSet.has(key.midi);
          const isFreshlyHit = activeBurstMidis.has(key.midi);
          const isDetected = detectedMidi === key.midi;
          const isPressed = pressedSet.has(key.midi);
          const madhyaSaMidi = getIndianSaOption(saPitchClass).madhyaSaMidi;
          const isMadhyaSa = key.midi === madhyaSaMidi;
          const isSaPitchClass = ((key.midi % 12) + 12) % 12 === (((saPitchClass % 12) + 12) % 12);

          let bgClass = 'bg-slate-900 hover:bg-slate-800 border-slate-950';
          if (isMatched || isFreshlyHit) {
            bgClass = 'bg-emerald-400 border-emerald-600 shadow-[0_0_16px_rgba(52,211,153,0.7)]';
          } else if (isDetected && isWrongPitch) {
            bgClass = 'bg-rose-500 border-rose-700 animate-gentle-wiggle';
          } else if (target) {
            bgClass =
              target.hand === 'right'
                ? 'bg-sky-600 border-sky-800'
                : 'bg-amber-600 border-amber-800';
          } else if (isPressed || isDetected) {
            bgClass = 'bg-slate-700 border-slate-900';
          } else if (noteLabelMode !== 'western' && isMadhyaSa) {
            bgClass = 'bg-slate-800 hover:bg-slate-700 border-amber-400/80 ring-1 ring-inset ring-amber-400/60';
          }

          return (
            <button
              key={key.midi}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                try {
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                } catch {
                  // Ignore synthetic pointer capture errors on mobile browsers
                }
                handlePointerDownKey(key.midi, e.pointerId);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                handlePointerUpKey(key.midi, e.pointerId);
              }}
              onPointerCancel={(e) => {
                e.stopPropagation();
                handlePointerUpKey(key.midi, e.pointerId);
              }}
              onLostPointerCapture={(e) => handlePointerUpKey(key.midi, e.pointerId)}
              onContextMenu={(e) => e.preventDefault()}
              onKeyDown={(e) => handleButtonKeyDown(e, key.midi)}
              onKeyUp={(e) => handleButtonKeyUp(e, key.midi)}
              aria-label={`Piano key ${key.noteName}${noteLabelMode !== 'western' ? `, ${midiToSargam(key.midi, saPitchClass, true)}` : ''}${target ? `, target finger ${target.finger}` : ''}`}
              style={{
                left: `${leftPct}%`,
                width: `${widthPct}%`,
              }}
              className={`absolute top-0 h-[60%] z-10 border-x border-b rounded-b-md shadow-md transition-colors duration-75 flex flex-col justify-end items-center pb-1.5 gap-0.5 cursor-pointer ${bgClass}`}
            >
              {target && (
                <span
                  className={`flex items-center justify-center rounded-full bg-white text-slate-900 font-mono font-bold shadow ${
                    !isMatched && !isCompact ? 'animate-target-bob' : ''
                  } ${
                    isCompact ? 'h-3.5 w-3.5 text-[8px]' : 'h-5 w-5 text-[10px]'
                  }`}
                >
                  {target.finger}
                </span>
              )}
              {!isCompact &&
                (showNoteNames || (noteLabelMode !== 'western' && isSaPitchClass) || Boolean(target)) && (
                  <span
                    className={`font-mono leading-none ${
                      noteLabelMode !== 'western' && isMadhyaSa
                        ? 'text-[10px] font-bold text-amber-300'
                        : target
                          ? 'text-[8px] font-bold text-white'
                          : 'text-[8px] text-slate-300'
                    }`}
                  >
                    {noteLabelMode === 'sargam'
                      ? midiToSargam(key.midi, saPitchClass, true)
                      : noteLabelMode === 'both'
                        ? midiToSargam(key.midi, saPitchClass, false)
                        : key.letter}
                  </span>
                )}
              {noteLabelMode !== 'western' && isMadhyaSa && !isCompact && !target && (
                <span className="landscape-phone:hidden text-[7px] font-bold uppercase tracking-tight text-amber-400 leading-none">
                  MID
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Joyful Sparkle & Music Note Burst Overlay aligned directly over each hit key */}
      {hitBursts.length > 0 && (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-30 px-safe overflow-visible"
          aria-hidden="true"
        >
          <div className="relative w-full h-0 overflow-visible">
            {hitBursts.map((burst) =>
              burst.midis.map((midi, idx) => {
                const keyDesc = KEY_BY_MIDI[midi];
                if (
                  !keyDesc ||
                  keyDesc.centerWhiteUnitX <= startUnit ||
                  keyDesc.centerWhiteUnitX >= endUnit
                ) {
                  return null;
                }
                const centerPct = ((keyDesc.centerWhiteUnitX - startUnit) / visibleUnits) * 100;
                const yAnchor = hideTopBar ? 4 : 34;

                return (
                  <div
                    key={`${burst.id}-${midi}`}
                    style={{ left: `${centerPct}%`, top: `${yAnchor}px` }}
                    className="absolute"
                  >
                    {/* Luminous emerald ripple ring */}
                    <span className="animate-key-ring absolute left-0 top-0 h-7 w-7 rounded-full border-2 border-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.85)]" />

                    {/* 6 colorful radial star sparkles */}
                    {SPARKLE_SPECS.map((sp, sIdx) => (
                      <span
                        key={sIdx}
                        style={
                          {
                            '--dx': sp.dx,
                            '--dy': sp.dy,
                            '--rot': sp.rot,
                            width: `${sp.size}px`,
                            height: `${sp.size}px`,
                            backgroundColor: sp.color,
                          } as React.CSSProperties
                        }
                        className="animate-key-sparkle absolute left-0 top-0 rounded-full shadow-sm"
                      />
                    ))}

                    {/* Floating cheerful music note / praise pop (only on primary note of a chord so it stays clean) */}
                    {idx === 0 && (
                      <span className="animate-float-up-pop absolute left-0 top-0 whitespace-nowrap font-display text-xs sm:text-sm font-extrabold text-emerald-300 drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
                        {burst.label ?? '♪'}
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
