import React, { useEffect, useRef, useState } from 'react';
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

const BASE_STEP_PX = 94;
const MAX_CUE_GAP_PX = 208;
const LEFT_MARGIN = 100;
const RIGHT_MARGIN = 156;
const CUE_FONT_SIZE = 10.5;
const BARLINE_LEAD_PX = 30;
const CUE_LEFT_OFFSET = 12;

/**
 * Conservative width estimate (in SVG px at fontSize 10.5) for proportional sans-serif
 * cue text so adjacent cues never collide across OS fonts (Inter, SF Pro, Roboto, Segoe UI).
 */
function estimateCueWidth(text: string): number {
  let width = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (' ilI1.,·-–|!()\'/:'.includes(ch)) {
      width += 4.3;
    } else if ('WMmwGOQHD@'.includes(ch)) {
      width += 8.2;
    } else if ((ch >= 'A' && ch <= 'Z') || (ch >= '0' && ch <= '9')) {
      width += 6.9;
    } else {
      width += 6.1;
    }
  }
  return Math.ceil(width + 8);
}

/**
 * Truncates a cue string with an ellipsis if it would still exceed its allocated
 * horizontal budget (for example, a 34-char cue immediately before another cue).
 */
function fitCueText(text: string, maxWidthPx: number): string {
  if (maxWidthPx <= 24) return '';
  if (estimateCueWidth(text) <= maxWidthPx) return text;
  let end = text.length - 1;
  while (end > 1 && estimateCueWidth(`${text.slice(0, end).trimEnd()}…`) > maxWidthPx) {
    end -= 1;
  }
  return `${text.slice(0, end).trimEnd()}…`;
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
  const [stageHeight, setStageHeight] = useState<number>(0);

  const hasLeftHand = lesson.steps.some((s) => s.notes.some((n) => n.hand === 'left'));
  const hasRightHand = lesson.steps.some((s) => s.notes.some((n) => n.hand === 'right'));
  const showBass = hasLeftHand;
  const showTreble = hasRightHand || !hasLeftHand;
  const isGrandStaff = showTreble && showBass;

  // Use generous staff spacing on single-staff lessons so lines & notes read clearly from a music stand
  const lineGap = isGrandStaff ? 12.5 : 14.5;
  const halfGap = lineGap / 2;

  // Give measure numbers (y=15) and cues (y=32) crisp vertical separation above the top staff line
  // Treble staff lines: E4 (step 30) to F5 (step 38)
  const trebleTopY = isGrandStaff ? 46 : 50;
  // Bass staff lines: G2 (step 18) to A3 (step 26)
  const bassTopY = isGrandStaff ? 148 : 50;

  const svgHeight = isGrandStaff ? 244 : 164;

  // Compute collision-free horizontal positions for every step, barline, and cue
  const stepXs: number[] = [];
  const measureStarts = new Map<number, number>();
  const measureEnds = new Map<number, number>();
  const measureBarXs = new Map<number, number>();

  let lastCueRightX = 0;
  lesson.steps.forEach((step, idx) => {
    if (!measureStarts.has(step.measure)) {
      measureStarts.set(step.measure, idx);
    }
    measureEnds.set(step.measure, idx);

    if (idx === 0) {
      stepXs.push(LEFT_MARGIN);
    } else {
      const prevStep = lesson.steps[idx - 1];
      const isNewMeasure = step.measure !== prevStep.measure;
      const baseGap =
        prevStep.duration >= 4
          ? 114
          : prevStep.duration >= 2
            ? 102
            : BASE_STEP_PX;
      let nextX = stepXs[idx - 1] + baseGap + (isNewMeasure ? 16 : 0);

      // If this step introduces a new cue, ensure enough room after the previous cue
      if (step.cue && lastCueRightX > 0) {
        const minClearX = lastCueRightX + 16 + CUE_LEFT_OFFSET;
        const maxAllowedX = stepXs[idx - 1] + MAX_CUE_GAP_PX;
        if (minClearX > nextX) {
          nextX = Math.min(maxAllowedX, minClearX);
        }
      }

      // If starting a new measure and previous step had a cue, keep barline clear of it when possible
      if (isNewMeasure && prevStep.cue && lastCueRightX > 0) {
        const barClearX = lastCueRightX + 10 + BARLINE_LEAD_PX;
        const maxAllowedX = stepXs[idx - 1] + MAX_CUE_GAP_PX;
        if (barClearX > nextX) {
          nextX = Math.min(maxAllowedX, barClearX);
        }
      }

      stepXs.push(nextX);
      if (isNewMeasure) {
        const prevX = stepXs[idx - 1];
        const barX = Math.max(prevX + 26, nextX - BARLINE_LEAD_PX);
        measureBarXs.set(step.measure, barX);
      }
    }

    if (step.cue) {
      const cueStartX = stepXs[idx] - CUE_LEFT_OFFSET;
      lastCueRightX = cueStartX + estimateCueWidth(step.cue);
    }
  });

  // Compute exact cue display text & start X for every step with a guaranteed non-overlapping budget
  const cueIndices: number[] = [];
  lesson.steps.forEach((step, idx) => {
    if (step.cue) cueIndices.push(idx);
  });

  const lastStepX = stepXs.length > 0 ? stepXs[stepXs.length - 1] : LEFT_MARGIN;
  const totalWidth = Math.max(
    LEFT_MARGIN + RIGHT_MARGIN,
    lastStepX + RIGHT_MARGIN,
    lastCueRightX + 28
  );

  const renderedCues = new Map<number, { x: number; text: string; fullText: string }>();
  cueIndices.forEach((stepIdx, pos) => {
    const rawCue = lesson.steps[stepIdx].cue ?? '';
    const cueStartX = stepXs[stepIdx] - CUE_LEFT_OFFSET;
    const nextCueIdx = cueIndices[pos + 1];
    const hardRightLimit =
      nextCueIdx !== undefined
        ? stepXs[nextCueIdx] - CUE_LEFT_OFFSET - 14
        : totalWidth - 18;
    const maxWidthPx = Math.max(48, hardRightLimit - cueStartX);
    const displayText = fitCueText(rawCue, maxWidthPx);
    if (displayText) {
      renderedCues.set(stepIdx, {
        x: cueStartX,
        text: displayText,
        fullText: rawCue,
      });
    }
  });

  // Measure live stage container height so the musical staff expands proportionally to fill
  // mobile landscape and desktop stages instead of floating as a tiny strip or shrinking horizontally.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const updateHeight = () => {
      setStageHeight(el.clientHeight);
    };
    updateHeight();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => updateHeight());
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, []);

  // Scale up smoothly to fill available vertical stage height (up to 1.85x) while NEVER shrinking < 1.0x
  const scale =
    stageHeight > 60
      ? Math.max(1, Math.min(1.85, (stageHeight - 8) / svgHeight))
      : 1;

  const renderedWidth = Math.round(totalWidth * scale);
  const renderedHeight = Math.round(svgHeight * scale);

  const getNoteY = (midi: number, clef: 'treble' | 'bass', preferFlat = false): number => {
    const step = midiToDiatonicStep(midi, preferFlat);
    if (clef === 'treble') {
      return trebleTopY + (38 - step) * halfGap;
    }
    return bassTopY + (26 - step) * halfGap;
  };

  const getLedgerLines = (step: number, clef: 'treble' | 'bass'): number[] => {
    const ys: number[] = [];
    if (clef === 'treble') {
      for (let s = 28; s >= step; s -= 2) {
        ys.push(trebleTopY + (38 - s) * halfGap);
      }
      for (let s = 40; s <= step; s += 2) {
        ys.push(trebleTopY + (38 - s) * halfGap);
      }
    } else {
      for (let s = 28; s <= step; s += 2) {
        ys.push(bassTopY + (26 - s) * halfGap);
      }
      for (let s = 16; s >= step; s -= 2) {
        ys.push(bassTopY + (26 - s) * halfGap);
      }
    }
    return ys;
  };

  const activeX = stepXs[activeStepIndex] ?? LEFT_MARGIN;

  // Keep active step comfortably centered horizontally at current zoom scale
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const targetX = activeX * scale;
    const desiredScroll = Math.max(0, targetX - container.clientWidth * 0.34);
    container.scrollTo({ left: desiredScroll, behavior: 'smooth' });
  }, [activeX, scale]);

  const staffTopEdgeY = showTreble ? trebleTopY : bassTopY;
  const staffBottomEdgeY = (showBass ? bassTopY : trebleTopY) + 4 * lineGap;

  return (
    <div
      ref={scrollRef}
      className="studio-scroll relative w-full h-full flex-1 min-h-[168px] landscape-phone:min-h-0 overflow-x-auto overflow-y-hidden bg-slate-50 dark:bg-slate-900/95 border-y border-slate-200 dark:border-slate-800 landscape-phone:border-t-0 flex items-center px-safe"
    >
      <svg
        width={renderedWidth}
        height={renderedHeight}
        viewBox={`0 0 ${totalWidth} ${svgHeight}`}
        style={{ width: `${renderedWidth}px`, height: `${renderedHeight}px` }}
        className="block shrink-0 max-w-none"
        role="img"
        aria-label={`Sheet music for ${lesson.title}`}
      >
        {/* Loop A-B highlight band */}
        {loopRange && (() => {
          const startIdx = measureStarts.get(loopRange[0]);
          const endIdx = measureEnds.get(loopRange[1]);
          if (startIdx === undefined || endIdx === undefined) return null;
          const x1 =
            measureBarXs.get(loopRange[0]) ??
            Math.max(66, (stepXs[startIdx] ?? LEFT_MARGIN) - 34);
          const nextStepX = stepXs[endIdx + 1];
          const x2 =
            nextStepX !== undefined
              ? Math.max((stepXs[endIdx] ?? LEFT_MARGIN) + 28, nextStepX - BARLINE_LEAD_PX)
              : (stepXs[endIdx] ?? LEFT_MARGIN) + 46;
          return (
            <rect
              x={x1}
              y={8}
              width={Math.max(44, x2 - x1)}
              height={svgHeight - 16}
              rx={8}
              className="fill-sky-500/10 stroke-sky-500/35"
              strokeWidth={1.3}
              strokeDasharray="4 4"
            />
          );
        })()}

        {/* Active playhead band */}
        <rect
          x={activeX - 24}
          y={10}
          width={48}
          height={svgHeight - 20}
          rx={10}
          className="fill-sky-500/14 dark:fill-sky-400/18"
        />
        <line
          x1={activeX}
          y1={12}
          x2={activeX}
          y2={svgHeight - 12}
          className="stroke-sky-500"
          strokeWidth={2.2}
          strokeOpacity={0.8}
        />

        {/* Treble Staff 5 horizontal lines */}
        {showTreble &&
          [0, 1, 2, 3, 4].map((lineIdx) => {
            const y = trebleTopY + lineIdx * lineGap;
            return (
              <line
                key={`t-line-${lineIdx}`}
                x1={20}
                y1={y}
                x2={totalWidth - 20}
                y2={y}
                className="stroke-slate-300 dark:stroke-slate-500"
                strokeWidth={1.35}
              />
            );
          })}

        {/* Bass Staff 5 horizontal lines */}
        {showBass &&
          [0, 1, 2, 3, 4].map((lineIdx) => {
            const y = bassTopY + lineIdx * lineGap;
            return (
              <line
                key={`b-line-${lineIdx}`}
                x1={20}
                y1={y}
                x2={totalWidth - 20}
                y2={y}
                className="stroke-slate-300 dark:stroke-slate-500"
                strokeWidth={1.35}
              />
            );
          })}

        {/* Grand staff brace & opening barline */}
        <line
          x1={20}
          y1={staffTopEdgeY}
          x2={20}
          y2={staffBottomEdgeY}
          className="stroke-slate-500 dark:stroke-slate-300"
          strokeWidth={2.6}
        />

        {/* Clefs & Time Signature */}
        {showTreble && (
          <g transform={`translate(26, ${trebleTopY + lineGap * 3.1})`}>
            <text
              fontSize={isGrandStaff ? '48' : '54'}
              className="fill-slate-800 dark:fill-slate-100 select-none"
              style={{ fontFamily: 'Georgia, serif' }}
            >
              𝄞
            </text>
            <text
              x={34}
              y={-lineGap * 1.45}
              fontSize="15.5"
              fontWeight="700"
              className="fill-slate-700 dark:fill-slate-200 font-mono"
            >
              {lesson.timeSignature[0]}
            </text>
            <text
              x={34}
              y={lineGap * 0.15}
              fontSize="15.5"
              fontWeight="700"
              className="fill-slate-700 dark:fill-slate-200 font-mono"
            >
              {lesson.timeSignature[1]}
            </text>
          </g>
        )}

        {showBass && (
          <g transform={`translate(26, ${bassTopY + lineGap * 2.85})`}>
            <text
              fontSize={isGrandStaff ? '39' : '44'}
              className="fill-slate-800 dark:fill-slate-100 select-none"
              style={{ fontFamily: 'Georgia, serif' }}
            >
              𝄢
            </text>
            <text
              x={34}
              y={-lineGap * 1.3}
              fontSize="15.5"
              fontWeight="700"
              className="fill-slate-700 dark:fill-slate-200 font-mono"
            >
              {lesson.timeSignature[0]}
            </text>
            <text
              x={34}
              y={lineGap * 0.25}
              fontSize="15.5"
              fontWeight="700"
              className="fill-slate-700 dark:fill-slate-200 font-mono"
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
                x={LEFT_MARGIN - CUE_LEFT_OFFSET}
                y={15}
                fontSize="11"
                fontWeight="600"
                className="fill-slate-400 dark:fill-slate-400 font-mono tabular-nums"
              >
                M{measureNum}
              </text>
            );
          }
          const barX =
            measureBarXs.get(measureNum) ??
            (stepXs[startIdx] ?? LEFT_MARGIN) - BARLINE_LEAD_PX;
          return (
            <g key={`bar-${measureNum}`}>
              <line
                x1={barX}
                y1={staffTopEdgeY}
                x2={barX}
                y2={staffBottomEdgeY}
                className="stroke-slate-300 dark:stroke-slate-600"
                strokeWidth={1.45}
              />
              <text
                x={barX + 6}
                y={15}
                fontSize="11"
                fontWeight="600"
                className="fill-slate-400 dark:fill-slate-400 font-mono tabular-nums"
              >
                M{measureNum}
              </text>
            </g>
          );
        })}

        {/* Musical Steps */}
        {lesson.steps.map((step: LessonStep, stepIdx: number) => {
          const x = stepXs[stepIdx] ?? LEFT_MARGIN;
          const isActive = stepIdx === activeStepIndex;
          const isCompleted = completedStepIds.has(step.id);
          const isError = errorStepId === step.id;
          const cueEntry = renderedCues.get(stepIdx);

          // Group note labels per clef so multi-note chords never stack note letters on top of each other
          const clefLabelGroups: Record<
            'treble' | 'bass',
            { labels: string[]; lowestY: number; color: string; allDimmed: boolean } | null
          > = { treble: null, bass: null };

          return (
            <g
              key={step.id}
              onClick={() => onSelectStep?.(stepIdx)}
              className="cursor-pointer"
            >
              {/* Left-aligned engraving cue above measure/step — guaranteed non-overlapping */}
              {cueEntry && (
                <text
                  x={cueEntry.x}
                  y={32}
                  textAnchor="start"
                  fontSize={CUE_FONT_SIZE}
                  fontWeight={isActive ? '700' : '600'}
                  className={
                    isActive
                      ? 'fill-sky-600 dark:fill-sky-300 select-none'
                      : 'fill-slate-500 dark:fill-slate-400 select-none'
                  }
                >
                  <title>{cueEntry.fullText}</title>
                  {cueEntry.text}
                </text>
              )}

              {step.notes.map((note, nIdx) => {
                const clef: 'treble' | 'bass' =
                  note.hand === 'left' && showBass ? 'bass' : 'treble';
                const y = getNoteY(note.midi, clef, note.preferFlat);
                const diatonic = midiToDiatonicStep(note.midi, note.preferFlat);
                const ledgers = getLedgerLines(diatonic, clef);
                const accidental = getAccidental(note.midi, note.preferFlat);
                const isDimmed =
                  handFilter !== 'both' && note.hand !== handFilter;

                const isHollow = step.duration >= 2;
                const hasStem = step.duration < 4;
                const stemUp = clef === 'treble' ? diatonic < 34 : diatonic < 22;
                const stemLen = lineGap * 2.55;

                let strokeHex = note.hand === 'right' ? '#0EA5E9' : '#F59E0B';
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

                // Collect chord/single note letter for clean grouped label rendering below this clef
                const letter = midiToNoteLetter(note.midi, note.preferFlat);
                const existingGroup = clefLabelGroups[clef];
                if (!existingGroup) {
                  clefLabelGroups[clef] = {
                    labels: [letter],
                    lowestY: y,
                    color: strokeHex,
                    allDimmed: isDimmed,
                  };
                } else {
                  if (!existingGroup.labels.includes(letter)) {
                    existingGroup.labels.push(letter);
                  }
                  existingGroup.lowestY = Math.max(existingGroup.lowestY, y);
                  if (!isDimmed) {
                    existingGroup.color = strokeHex;
                    existingGroup.allDimmed = false;
                  }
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
                        x1={x - 14.5}
                        y1={ly}
                        x2={x + 14.5}
                        y2={ly}
                        className="stroke-slate-400 dark:stroke-slate-400"
                        strokeWidth={1.45}
                      />
                    ))}

                    {/* Sharp or Flat accidental */}
                    {accidental && (
                      <text
                        x={x - 18}
                        y={y + 4.5}
                        fontSize="15.5"
                        fontWeight="700"
                        fill={strokeHex}
                      >
                        {accidental === 'flat' ? '♭' : '♯'}
                      </text>
                    )}

                    {/* Stem */}
                    {hasStem && (
                      <line
                        x1={stemUp ? x + 7.4 : x - 7.4}
                        y1={y}
                        x2={stemUp ? x + 7.4 : x - 7.4}
                        y2={stemUp ? y - stemLen : y + stemLen}
                        stroke={strokeHex}
                        strokeWidth={2}
                      />
                    )}

                    {/* Eighth-note flag */}
                    {step.duration <= 0.5 && hasStem && (
                      <path
                        d={
                          stemUp
                            ? `M ${x + 7.4} ${y - stemLen} Q ${x + 17} ${y - stemLen + 7} ${x + 13.5} ${y - stemLen + 18}`
                            : `M ${x - 7.4} ${y + stemLen} Q ${x + 4} ${y + stemLen - 7} ${x} ${y + stemLen - 18}`
                        }
                        fill="none"
                        stroke={strokeHex}
                        strokeWidth={2}
                      />
                    )}

                    {/* Notehead */}
                    <ellipse
                      cx={x}
                      cy={y}
                      rx={8.5}
                      ry={6.3}
                      transform={`rotate(-16 ${x} ${y})`}
                      className={isHollow ? 'fill-slate-50 dark:fill-slate-900' : undefined}
                      fill={isHollow ? undefined : fillHex}
                      stroke={strokeHex}
                      strokeWidth={2.2}
                    />

                    {/* Finger number centered inside solid notehead or directly beside hollow notehead */}
                    <text
                      x={x}
                      y={y + 0.5}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="9.5"
                      fontWeight="700"
                      className="font-mono select-none"
                      fill={isHollow ? strokeHex : '#FFFFFF'}
                    >
                      {note.finger}
                    </text>

                    {/* Dotted note marker (e.g. 1.5 beats) */}
                    {step.duration === 1.5 && (
                      <circle cx={x + 13} cy={y - 1} r={2.2} fill={strokeHex} />
                    )}
                  </g>
                );
              })}

              {/* Optional grouped Note Letters below each clef (prevents chord letter stacking) */}
              {showNoteNames &&
                (['treble', 'bass'] as const).map((clef) => {
                  const group = clefLabelGroups[clef];
                  if (!group) return null;
                  const staffBottomForClef =
                    (clef === 'treble' ? trebleTopY : bassTopY) + 4 * lineGap;
                  const labelAnchorY = Math.max(
                    group.lowestY + 20,
                    staffBottomForClef + 16
                  );
                  const isChord = group.labels.length > 1;
                  return (
                    <text
                      key={`${step.id}-label-${clef}`}
                      x={x}
                      y={labelAnchorY}
                      textAnchor="middle"
                      fontSize={isChord ? '10' : '11.5'}
                      fontWeight="700"
                      opacity={group.allDimmed ? 0.35 : 1}
                      className="font-mono select-none"
                      fill={group.color}
                    >
                      {group.labels.join('·')}
                    </text>
                  );
                })}

              {/* Completed check mark at bottom of column */}
              {isCompleted && (
                <text
                  x={x}
                  y={svgHeight - 5}
                  textAnchor="middle"
                  fontSize="11"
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
