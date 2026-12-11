import React, { useEffect, useRef } from 'react';
import { HandFilter, Lesson, LessonStep } from '../types/music';
import {
  getAccidental,
  midiToDiatonicStep,
  midiToNoteLetter,
} from '../utils/musicTheory';

interface SheetMusicViewProps {
  lesson: Lesson;
  activeStepIndex: number;
  handFilter: HandFilter;
  completedStepIds: Set<string>;
  errorStepId: string | null;
  showNoteNames: boolean;
  loopRange: [number, number] | null; // [startMeasure, endMeasure]
  onSelectStep?: (stepIndex: number) => void;
}

const STEP_PX = 86;
const LEFT_MARGIN = 84;
const RIGHT_MARGIN = 120;
const LINE_GAP = 11; // pixels between adjacent staff lines (half-step = 5.5px)
const HALF_GAP = LINE_GAP / 2;

// Treble staff lines: E4 (step 30) to F5 (step 38)
const TREBLE_TOP_Y = 48; // F5 = step 38
// Bass staff lines: G2 (step 18) to A3 (step 26)
const BASS_TOP_Y = 148; // A3 = step 26

function getNoteY(midi: number, clef: 'treble' | 'bass', preferFlat = false): number {
  const step = midiToDiatonicStep(midi, preferFlat);
  if (clef === 'treble') {
    // F5 (38) -> TREBLE_TOP_Y, E4 (30) -> TREBLE_TOP_Y + 4 * LINE_GAP
    return TREBLE_TOP_Y + (38 - step) * HALF_GAP;
  }
  // A3 (26) -> BASS_TOP_Y, G2 (18) -> BASS_TOP_Y + 4 * LINE_GAP
  return BASS_TOP_Y + (26 - step) * HALF_GAP;
}

function getLedgerLines(step: number, clef: 'treble' | 'bass'): number[] {
  const ys: number[] = [];
  if (clef === 'treble') {
    // Below E4 (30): C4 (28), A3 (26), ...
    for (let s = 28; s >= step; s -= 2) {
      ys.push(TREBLE_TOP_Y + (38 - s) * HALF_GAP);
    }
    // Above F5 (38): A5 (40), C6 (42), ...
    for (let s = 40; s <= step; s += 2) {
      ys.push(TREBLE_TOP_Y + (38 - s) * HALF_GAP);
    }
  } else {
    // Above A3 (26): C4 (28), E4 (30), ...
    for (let s = 28; s <= step; s += 2) {
      ys.push(BASS_TOP_Y + (26 - s) * HALF_GAP);
    }
    // Below G2 (18): E2 (16), C2 (14)
    for (let s = 16; s >= step; s -= 2) {
      ys.push(BASS_TOP_Y + (26 - s) * HALF_GAP);
    }
  }
  return ys;
}

export const SheetMusicView: React.FC<SheetMusicViewProps> = ({
  lesson,
  activeStepIndex,
  handFilter,
  completedStepIds,
  errorStepId,
  showNoteNames,
  loopRange,
  onSelectStep,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const hasLeftHand = lesson.steps.some((s) => s.notes.some((n) => n.hand === 'left'));
  const hasRightHand = lesson.steps.some((s) => s.notes.some((n) => n.hand === 'right'));
  const showBass = hasLeftHand;
  const showTreble = hasRightHand || !hasLeftHand;

  const svgHeight = showTreble && showBass ? 228 : 138;
  const trebleOffsetY = 0;
  const bassOffsetY = showTreble ? 0 : -100;

  const totalWidth = LEFT_MARGIN + lesson.steps.length * STEP_PX + RIGHT_MARGIN;

  // Keep active step comfortably centered horizontally
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const targetX = LEFT_MARGIN + activeStepIndex * STEP_PX;
    const desiredScroll = Math.max(0, targetX - container.clientWidth * 0.32);
    container.scrollTo({ left: desiredScroll, behavior: 'smooth' });
  }, [activeStepIndex]);

  // Precompute measure boundaries for barlines and loop highlight
  const measureStarts = new Map<number, number>();
  const measureEnds = new Map<number, number>();
  lesson.steps.forEach((step, idx) => {
    if (!measureStarts.has(step.measure)) {
      measureStarts.set(step.measure, idx);
    }
    measureEnds.set(step.measure, idx);
  });

  const activeX = LEFT_MARGIN + activeStepIndex * STEP_PX;

  return (
    <div
      ref={scrollRef}
      className="studio-scroll relative w-full overflow-x-auto bg-slate-50 dark:bg-slate-900/95 border-y border-slate-200 dark:border-slate-800 landscape-phone:flex-1 landscape-phone:flex landscape-phone:items-center landscape-phone:border-t-0 px-safe"
    >
      <svg
        width={totalWidth}
        height={svgHeight}
        viewBox={`0 0 ${totalWidth} ${svgHeight}`}
        className="block min-w-full landscape-phone:max-h-[205px] landscape-phone:w-auto"
        role="img"
        aria-label={`Sheet music for ${lesson.title}`}
      >
        {/* Loop A-B highlight band */}
        {loopRange && (() => {
          const startIdx = measureStarts.get(loopRange[0]);
          const endIdx = measureEnds.get(loopRange[1]);
          if (startIdx === undefined || endIdx === undefined) return null;
          const x1 = LEFT_MARGIN + startIdx * STEP_PX - STEP_PX * 0.45;
          const x2 = LEFT_MARGIN + endIdx * STEP_PX + STEP_PX * 0.48;
          return (
            <rect
              x={x1}
              y={10}
              width={Math.max(40, x2 - x1)}
              height={svgHeight - 20}
              rx={8}
              className="fill-sky-500/10 stroke-sky-500/35"
              strokeWidth={1.25}
              strokeDasharray="4 4"
            />
          );
        })()}

        {/* Active playhead band */}
        <rect
          x={activeX - 24}
          y={12}
          width={48}
          height={svgHeight - 24}
          rx={10}
          className="fill-sky-500/12 dark:fill-sky-400/15"
        />
        <line
          x1={activeX}
          y1={14}
          x2={activeX}
          y2={svgHeight - 14}
          className="stroke-sky-500"
          strokeWidth={2}
          strokeOpacity={0.75}
        />

        {/* Treble Staff 5 horizontal lines */}
        {showTreble &&
          [0, 1, 2, 3, 4].map((lineIdx) => {
            const y = TREBLE_TOP_Y + trebleOffsetY + lineIdx * LINE_GAP;
            return (
              <line
                key={`t-line-${lineIdx}`}
                x1={20}
                y1={y}
                x2={totalWidth - 24}
                y2={y}
                className="stroke-slate-300 dark:stroke-slate-600"
                strokeWidth={1.2}
              />
            );
          })}

        {/* Bass Staff 5 horizontal lines */}
        {showBass &&
          [0, 1, 2, 3, 4].map((lineIdx) => {
            const y = BASS_TOP_Y + bassOffsetY + lineIdx * LINE_GAP;
            return (
              <line
                key={`b-line-${lineIdx}`}
                x1={20}
                y1={y}
                x2={totalWidth - 24}
                y2={y}
                className="stroke-slate-300 dark:stroke-slate-600"
                strokeWidth={1.2}
              />
            );
          })}

        {/* Grand staff brace & opening barline */}
        <line
          x1={20}
          y1={showTreble ? TREBLE_TOP_Y + trebleOffsetY : BASS_TOP_Y + bassOffsetY}
          x2={20}
          y2={(showBass ? BASS_TOP_Y + bassOffsetY : TREBLE_TOP_Y + trebleOffsetY) + 4 * LINE_GAP}
          className="stroke-slate-500 dark:stroke-slate-400"
          strokeWidth={2.5}
        />

        {/* Clefs & Time Signature */}
        {showTreble && (
          <g transform={`translate(28, ${TREBLE_TOP_Y + trebleOffsetY + 34})`}>
            <text
              fontSize="44"
              className="fill-slate-800 dark:fill-slate-200 select-none"
              style={{ fontFamily: 'Georgia, serif' }}
            >
              𝄞
            </text>
            <text
              x={30}
              y={-18}
              fontSize="14"
              fontWeight="700"
              className="fill-slate-700 dark:fill-slate-300 font-mono"
            >
              {lesson.timeSignature[0]}
            </text>
            <text
              x={30}
              y={-2}
              fontSize="14"
              fontWeight="700"
              className="fill-slate-700 dark:fill-slate-300 font-mono"
            >
              {lesson.timeSignature[1]}
            </text>
          </g>
        )}

        {showBass && (
          <g transform={`translate(28, ${BASS_TOP_Y + bassOffsetY + 32})`}>
            <text
              fontSize="36"
              className="fill-slate-800 dark:fill-slate-200 select-none"
              style={{ fontFamily: 'Georgia, serif' }}
            >
              𝄢
            </text>
            <text
              x={30}
              y={-16}
              fontSize="14"
              fontWeight="700"
              className="fill-slate-700 dark:fill-slate-300 font-mono"
            >
              {lesson.timeSignature[0]}
            </text>
            <text
              x={30}
              y={0}
              fontSize="14"
              fontWeight="700"
              className="fill-slate-700 dark:fill-slate-300 font-mono"
            >
              {lesson.timeSignature[1]}
            </text>
          </g>
        )}

        {/* Measure Barlines & Measure Numbers */}
        {Array.from(measureStarts.entries()).map(([measureNum, startIdx]) => {
          if (startIdx === 0) {
            return (
              <text
                key={`mnum-${measureNum}`}
                x={LEFT_MARGIN - 8}
                y={22}
                fontSize="11"
                className="fill-slate-400 dark:fill-slate-500 font-mono tabular-nums"
              >
                M{measureNum}
              </text>
            );
          }
          const barX = LEFT_MARGIN + startIdx * STEP_PX - STEP_PX * 0.48;
          const topY = showTreble ? TREBLE_TOP_Y + trebleOffsetY : BASS_TOP_Y + bassOffsetY;
          const botY =
            (showBass ? BASS_TOP_Y + bassOffsetY : TREBLE_TOP_Y + trebleOffsetY) + 4 * LINE_GAP;
          return (
            <g key={`bar-${measureNum}`}>
              <line
                x1={barX}
                y1={topY}
                x2={barX}
                y2={botY}
                className="stroke-slate-300 dark:stroke-slate-700"
                strokeWidth={1.3}
              />
              <text
                x={barX + 6}
                y={22}
                fontSize="11"
                className="fill-slate-400 dark:fill-slate-500 font-mono tabular-nums"
              >
                M{measureNum}
              </text>
            </g>
          );
        })}

        {/* Musical Steps */}
        {lesson.steps.map((step: LessonStep, stepIdx: number) => {
          const x = LEFT_MARGIN + stepIdx * STEP_PX;
          const isActive = stepIdx === activeStepIndex;
          const isCompleted = completedStepIds.has(step.id);
          const isError = errorStepId === step.id;

          return (
            <g
              key={step.id}
              onClick={() => onSelectStep?.(stepIdx)}
              className="cursor-pointer"
            >
              {/* Cue text above measure/step */}
              {step.cue && (
                <text
                  x={x}
                  y={33}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight={isActive ? '700' : '500'}
                  className={
                    isActive
                      ? 'fill-sky-600 dark:fill-sky-400'
                      : 'fill-slate-500 dark:fill-slate-400'
                  }
                >
                  {step.cue}
                </text>
              )}

              {step.notes.map((note, nIdx) => {
                const clef: 'treble' | 'bass' =
                  note.hand === 'left' && showBass ? 'bass' : 'treble';
                const offsetY = clef === 'treble' ? trebleOffsetY : bassOffsetY;
                const y = getNoteY(note.midi, clef, note.preferFlat) + offsetY;
                const diatonic = midiToDiatonicStep(note.midi, note.preferFlat);
                const ledgers = getLedgerLines(diatonic, clef).map((ly) => ly + offsetY);
                const accidental = getAccidental(note.midi, note.preferFlat);
                const isDimmed =
                  handFilter !== 'both' && note.hand !== handFilter;

                const isHollow = step.duration >= 2;
                const hasStem = step.duration < 4;
                const stemUp = clef === 'treble' ? diatonic < 34 : diatonic < 22;

                let strokeHex = note.hand === 'right' ? '#0284C7' : '#D97706';
                let fillHex = isHollow ? 'transparent' : strokeHex;

                if (isCompleted && !isDimmed) {
                  strokeHex = '#10B981';
                  fillHex = isHollow ? 'transparent' : '#10B981';
                } else if (isActive && isError && !isDimmed) {
                  strokeHex = '#F43F5E';
                  fillHex = isHollow ? 'transparent' : '#F43F5E';
                } else if (isDimmed) {
                  strokeHex = '#94A3B8';
                  fillHex = isHollow ? 'transparent' : '#94A3B8';
                }

                return (
                  <g
                    key={`${step.id}-${nIdx}`}
                    opacity={isDimmed ? 0.35 : 1}
                  >
                    {/* Ledger lines */}
                    {ledgers.map((ly, lIdx) => (
                      <line
                        key={lIdx}
                        x1={x - 13}
                        y1={ly}
                        x2={x + 13}
                        y2={ly}
                        className="stroke-slate-400 dark:stroke-slate-500"
                        strokeWidth={1.3}
                      />
                    ))}

                    {/* Sharp or Flat accidental */}
                    {accidental && (
                      <text
                        x={x - 16}
                        y={y + 4}
                        fontSize="14"
                        fontWeight="700"
                        fill={strokeHex}
                      >
                        {accidental === 'flat' ? '♭' : '♯'}
                      </text>
                    )}

                    {/* Stem */}
                    {hasStem && (
                      <line
                        x1={stemUp ? x + 6.5 : x - 6.5}
                        y1={y}
                        x2={stemUp ? x + 6.5 : x - 6.5}
                        y2={stemUp ? y - 30 : y + 30}
                        stroke={strokeHex}
                        strokeWidth={1.8}
                      />
                    )}

                    {/* Eighth-note flag */}
                    {step.duration <= 0.5 && hasStem && (
                      <path
                        d={
                          stemUp
                            ? `M ${x + 6.5} ${y - 30} Q ${x + 15} ${y - 24} ${x + 12} ${y - 14}`
                            : `M ${x - 6.5} ${y + 30} Q ${x + 3} ${y + 24} ${x} ${y + 14}`
                        }
                        fill="none"
                        stroke={strokeHex}
                        strokeWidth={1.8}
                      />
                    )}

                    {/* Notehead */}
                    <ellipse
                      cx={x}
                      cy={y}
                      rx={7.5}
                      ry={5.5}
                      transform={`rotate(-16 ${x} ${y})`}
                      fill={isHollow ? '#F8FAFC' : fillHex}
                      stroke={strokeHex}
                      strokeWidth={2}
                    />

                    {/* Dotted note marker (e.g. 1.5 beats) */}
                    {step.duration === 1.5 && (
                      <circle cx={x + 12} cy={y - 1} r={2} fill={strokeHex} />
                    )}

                    {/* Optional Note Letter & Finger Number */}
                    {showNoteNames && (
                      <text
                        x={x}
                        y={clef === 'treble' ? y + 18 : y + 18}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="700"
                        className="font-mono"
                        fill={strokeHex}
                      >
                        {midiToNoteLetter(note.midi, note.preferFlat)}
                      </text>
                    )}

                    {/* Finger number badge */}
                    <text
                      x={x}
                      y={clef === 'treble' ? TREBLE_TOP_Y + trebleOffsetY + 56 : BASS_TOP_Y + bassOffsetY + 56}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="600"
                      className="fill-slate-500 dark:fill-slate-400 font-mono"
                    >
                      {note.finger}
                    </text>
                  </g>
                );
              })}

              {/* Completed check mark at bottom of column */}
              {isCompleted && (
                <text
                  x={x}
                  y={svgHeight - 6}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  className="fill-emerald-500"
                >
                  ✓
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
