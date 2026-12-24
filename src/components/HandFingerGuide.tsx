import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { Hand, HandFilter, NoteSpec } from '../types/music';
import { midiToNoteName } from '../utils/musicTheory';

interface HandFingerGuideProps {
  targetNotes: NoteSpec[];
  nextNotes: NoteSpec[];
  matchedMidis: number[];
  justMatched: boolean;
  handFilter: HandFilter;
  lessonHasLeft: boolean;
  lessonHasRight: boolean;
  /** Compact floating variant used on mobile landscape screens */
  compact?: boolean;
}

interface FingerGeom {
  finger: 1 | 2 | 3 | 4 | 5;
  x: number;
  y: number;
  w: number;
  h: number;
  rx: number;
  rotate?: { angle: number; cx: number; cy: number };
  numX: number;
  numY: number;
  noteX: number;
  noteY: number;
}

// Left hand coordinates inside 160x114 viewBox: 5 (Pinky) left -> 1 (Thumb) right
const LEFT_FINGERS: FingerGeom[] = [
  { finger: 5, x: 18, y: 34, w: 18, h: 42, rx: 9, numX: 27, numY: 49, noteX: 27, noteY: 26 },
  { finger: 4, x: 40, y: 22, w: 19, h: 52, rx: 9.5, numX: 49.5, numY: 37, noteX: 49.5, noteY: 14 },
  { finger: 3, x: 63, y: 17, w: 20, h: 57, rx: 10, numX: 73, numY: 32, noteX: 73, noteY: 10 },
  { finger: 2, x: 87, y: 24, w: 19, h: 50, rx: 9.5, numX: 96.5, numY: 39, noteX: 96.5, noteY: 16 },
  {
    finger: 1,
    x: 112,
    y: 48,
    w: 19,
    h: 40,
    rx: 9.5,
    rotate: { angle: 28, cx: 121.5, cy: 70 },
    numX: 125,
    numY: 63,
    noteX: 136,
    noteY: 42,
  },
];

// Right hand mirrored horizontally around x = 80: 1 (Thumb) left -> 5 (Pinky) right
const RIGHT_FINGERS: FingerGeom[] = LEFT_FINGERS.map((f) => {
  const mirroredX = 160 - (f.x + f.w);
  return {
    ...f,
    x: mirroredX,
    rotate: f.rotate
      ? { angle: -f.rotate.angle, cx: 160 - f.rotate.cx, cy: f.rotate.cy }
      : undefined,
    numX: 160 - f.numX,
    noteX: 160 - f.noteX,
  };
});

function detectTransitionCue(currentNotes: NoteSpec[], nextNotes: NoteSpec[]): string | null {
  if (currentNotes.length === 0 || nextNotes.length === 0) return null;

  for (const hand of ['right', 'left'] as Hand[]) {
    const curHand = currentNotes.filter((n) => n.hand === hand);
    const nxtHand = nextNotes.filter((n) => n.hand === hand);
    if (curHand.length !== 1 || nxtHand.length !== 1) continue;

    const cur = curHand[0];
    const nxt = nxtHand[0];
    const handLabel = hand === 'right' ? 'RH' : 'LH';
    const midiDiff = nxt.midi - cur.midi;

    // Right hand ascending thumb-under (e.g. 3 -> 1 or 4 -> 1)
    if (hand === 'right' && midiDiff > 0 && cur.finger >= 3 && nxt.finger === 1) {
      return `Next: Tuck ${handLabel} thumb under (${cur.finger} → 1)`;
    }
    // Right hand descending cross-over (e.g. 1 -> 3 or 1 -> 4)
    if (hand === 'right' && midiDiff < 0 && cur.finger === 1 && nxt.finger >= 3) {
      return `Next: Cross ${handLabel} finger ${nxt.finger} over thumb`;
    }
    // Left hand descending thumb-under (e.g. 3 -> 1 or 4 -> 1)
    if (hand === 'left' && midiDiff < 0 && cur.finger >= 3 && nxt.finger === 1) {
      return `Next: Tuck ${handLabel} thumb under (${cur.finger} → 1)`;
    }
    // Left hand ascending cross-over (e.g. 1 -> 3 or 1 -> 4)
    if (hand === 'left' && midiDiff > 0 && cur.finger === 1 && nxt.finger >= 3) {
      return `Next: Cross ${handLabel} finger ${nxt.finger} over thumb`;
    }
    // Notable hand position jump
    if (Math.abs(midiDiff) >= 6 && cur.finger === nxt.finger) {
      return `Next: Shift ${handLabel} ${midiDiff > 0 ? 'up' : 'down'} to ${midiToNoteName(nxt.midi, nxt.preferFlat)}`;
    }
  }
  return null;
}

const SingleHandSVG: React.FC<{
  side: Hand;
  activeNotes: NoteSpec[];
  nextNotes: NoteSpec[];
  matchedSet: Set<number>;
  justMatched: boolean;
  compact: boolean;
}> = ({ side, activeNotes, nextNotes, matchedSet, justMatched, compact }) => {
  const fingers = side === 'left' ? LEFT_FINGERS : RIGHT_FINGERS;
  const activeByFinger = new Map<number, NoteSpec>();
  activeNotes.forEach((n) => activeByFinger.set(n.finger, n));

  const nextFingerSet = new Set<number>();
  nextNotes.forEach((n) => nextFingerSet.add(n.finger));

  const isRight = side === 'right';
  const activeFill = isRight ? '#0284c7' : '#d97706'; // sky-600 / amber-600
  const activeStroke = isRight ? '#38bdf8' : '#fbbf24'; // sky-400 / amber-400
  const matchedFill = '#10b981'; // emerald-500

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 160 114"
        className={compact ? 'h-11 w-auto' : 'h-[76px] sm:h-[86px] w-auto'}
        role="img"
        aria-label={`${isRight ? 'Right' : 'Left'} hand finger guide: ${
          activeNotes.length > 0
            ? activeNotes
                .map((n) => `finger ${n.finger} on ${midiToNoteName(n.midi, n.preferFlat)}`)
                .join(', ')
            : 'resting'
        }`}
      >
        {/* Palm silhouette */}
        <path
          d={
            isRight
              ? 'M52 64 C52 58 60 56 80 56 C108 56 142 60 142 74 L140 94 C139 102 131 106 118 106 L74 106 C60 106 50 99 46 88 L42 78 C40 72 46 66 52 64 Z'
              : 'M108 64 C108 58 100 56 80 56 C52 56 18 60 18 74 L20 94 C21 102 29 106 42 106 L86 106 C100 106 110 99 114 88 L118 78 C120 72 114 66 108 64 Z'
          }
          className="fill-slate-200/90 dark:fill-slate-800/90 stroke-slate-300 dark:stroke-slate-700"
          strokeWidth="1.5"
        />

        {/* Hand label on palm */}
        <text
          x={isRight ? 96 : 64}
          y={91}
          textAnchor="middle"
          className="fill-slate-500 dark:fill-slate-400 font-mono font-semibold"
          fontSize="11"
        >
          {isRight ? 'RH' : 'LH'}
        </text>

        {/* Five fingers */}
        {fingers.map((fg) => {
          const activeNote = activeByFinger.get(fg.finger);
          const isActive = Boolean(activeNote);
          const isMatched = Boolean(activeNote && (matchedSet.has(activeNote.midi) || justMatched));
          const isNextOnly = !isActive && nextFingerSet.has(fg.finger);

          const transformAttr = fg.rotate
            ? `rotate(${fg.rotate.angle} ${fg.rotate.cx} ${fg.rotate.cy})`
            : undefined;

          return (
            <g key={fg.finger}>
              <rect
                x={fg.x}
                y={fg.y}
                width={fg.w}
                height={fg.h}
                rx={fg.rx}
                transform={transformAttr}
                fill={isActive ? (isMatched ? matchedFill : activeFill) : undefined}
                stroke={
                  isActive
                    ? isMatched
                      ? '#34d399'
                      : activeStroke
                    : isNextOnly
                      ? activeStroke
                      : undefined
                }
                strokeWidth={isActive ? 2 : isNextOnly ? 1.8 : 1.3}
                strokeDasharray={isNextOnly ? '3 2' : undefined}
                className={
                  isActive
                    ? 'transition-colors duration-100'
                    : isNextOnly
                      ? 'fill-slate-100 dark:fill-slate-900 transition-colors duration-100'
                      : 'fill-slate-200 dark:fill-slate-800 stroke-slate-300 dark:stroke-slate-700 transition-colors duration-100'
                }
              />

              {/* Finger number centered near fingertip */}
              <text
                x={fg.numX}
                y={fg.numY}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="11"
                className={`font-mono font-bold select-none ${
                  isActive
                    ? 'fill-white'
                    : isNextOnly
                      ? isRight
                        ? 'fill-sky-600 dark:fill-sky-400'
                        : 'fill-amber-600 dark:fill-amber-400'
                      : 'fill-slate-500 dark:fill-slate-400'
                }`}
              >
                {fg.finger}
              </text>

              {/* Active note name floating cleanly above lit fingertip (non-compact mode) */}
              {!compact && activeNote && (
                <text
                  x={fg.noteX}
                  y={fg.noteY}
                  textAnchor="middle"
                  fontSize="10.5"
                  className={`font-mono font-bold select-none ${
                    isMatched
                      ? 'fill-emerald-600 dark:fill-emerald-400'
                      : isRight
                        ? 'fill-sky-700 dark:fill-sky-300'
                        : 'fill-amber-700 dark:fill-amber-300'
                  }`}
                >
                  {midiToNoteName(activeNote.midi, activeNote.preferFlat)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export const HandFingerGuide: React.FC<HandFingerGuideProps> = ({
  targetNotes,
  nextNotes,
  matchedMidis,
  justMatched,
  handFilter,
  lessonHasLeft,
  lessonHasRight,
  compact = false,
}) => {
  const showLeft =
    handFilter === 'left' || (handFilter === 'both' && lessonHasLeft);
  const showRight =
    handFilter === 'right' || (handFilter === 'both' && lessonHasRight) || (!showLeft && !lessonHasRight);

  const matchedSet = useMemo(() => new Set(matchedMidis), [matchedMidis]);
  const lhActive = useMemo(() => targetNotes.filter((n) => n.hand === 'left'), [targetNotes]);
  const rhActive = useMemo(() => targetNotes.filter((n) => n.hand === 'right'), [targetNotes]);
  const lhNext = useMemo(() => nextNotes.filter((n) => n.hand === 'left'), [nextNotes]);
  const rhNext = useMemo(() => nextNotes.filter((n) => n.hand === 'right'), [nextNotes]);

  const transitionCue = useMemo(
    () => detectTransitionCue(targetNotes, nextNotes),
    [targetNotes, nextNotes]
  );

  // Ultra-compact floating corner diagram for mobile landscape (zero vertical height stolen)
  if (compact) {
    return (
      <div
        className="pointer-events-none flex items-center gap-1 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/85 dark:bg-slate-900/85 backdrop-blur-sm px-2 py-1 shadow-sm"
        aria-label="Compact CTK-551 hand finger guide"
      >
        {showLeft && (
          <SingleHandSVG
            side="left"
            activeNotes={lhActive}
            nextNotes={lhNext}
            matchedSet={matchedSet}
            justMatched={justMatched}
            compact={true}
          />
        )}
        {showRight && (
          <SingleHandSVG
            side="right"
            activeNotes={rhActive}
            nextNotes={rhNext}
            matchedSet={matchedSet}
            justMatched={justMatched}
            compact={true}
          />
        )}
      </div>
    );
  }

  return (
    <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/70 px-4 py-2 flex flex-col sm:flex-row items-center justify-between gap-2.5">
      {/* Left context label */}
      <div className="flex flex-col items-center sm:items-start text-center sm:text-left min-w-0">
        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
          CTK-551 Finger Guide
        </span>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Solid = play now · Dashed = next finger
        </span>
      </div>

      {/* Synchronized Left & Right Hand Silhouettes */}
      <div className="flex items-center justify-center gap-4 sm:gap-7">
        {showLeft && (
          <SingleHandSVG
            side="left"
            activeNotes={lhActive}
            nextNotes={lhNext}
            matchedSet={matchedSet}
            justMatched={justMatched}
            compact={false}
          />
        )}
        {showRight && (
          <SingleHandSVG
            side="right"
            activeNotes={rhActive}
            nextNotes={rhNext}
            matchedSet={matchedSet}
            justMatched={justMatched}
            compact={false}
          />
        )}
      </div>

      {/* Transition / Thumb-Tuck Cue or Active Finger Summary */}
      <div className="text-center sm:text-right text-xs min-w-[140px]">
        {transitionCue ? (
          <div className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300">
            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            <span>{transitionCue}</span>
          </div>
        ) : (
          <div className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
            {targetNotes.length > 0
              ? targetNotes
                  .map(
                    (n) =>
                      `${n.hand === 'right' ? 'RH' : 'LH'} F${n.finger} · ${midiToNoteName(n.midi, n.preferFlat)}`
                  )
                  .join(' / ')
              : 'Rest'}
          </div>
        )}
      </div>
    </div>
  );
};
