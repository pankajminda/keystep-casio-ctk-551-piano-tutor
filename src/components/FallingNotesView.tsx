import React from 'react';
import { HandFilter, Lesson } from '../types/music';
import { KEY_BY_MIDI, midiToNoteLetter } from '../utils/musicTheory';

interface FallingNotesViewProps {
  lesson: Lesson;
  /** Visible white-key range [startUnit, endUnit] synchronized identically with CasioKeyboard */
  viewRange: [number, number];
  /** Current playhead position in beats */
  currentBeat: number;
  activeStepIndex: number;
  handFilter: HandFilter;
  completedStepIds: Set<string>;
  showNoteNames: boolean;
}

const VISIBLE_BEATS_AHEAD = 6.5;
const VISIBLE_BEATS_BEHIND = 0.6;
const TOTAL_BEAT_SPAN = VISIBLE_BEATS_AHEAD + VISIBLE_BEATS_BEHIND;

export const FallingNotesView: React.FC<FallingNotesViewProps> = ({
  lesson,
  viewRange,
  currentBeat,
  activeStepIndex,
  handFilter,
  completedStepIds,
  showNoteNames,
}) => {
  const [startUnit, endUnit] = viewRange;
  const visibleUnits = Math.max(1, endUnit - startUnit);

  // Hit-line sits near bottom of lane right above the Casio keys
  const hitLinePct = (VISIBLE_BEATS_AHEAD / TOTAL_BEAT_SPAN) * 100;

  // Vertical octave guide rails (C keys)
  const octaveGuides: { unit: number; label: string }[] = [];
  for (let oct = 2; oct <= 7; oct++) {
    const cMidi = (oct + 1) * 12;
    const key = KEY_BY_MIDI[cMidi];
    if (key && key.whiteUnitX >= startUnit && key.whiteUnitX <= endUnit) {
      octaveGuides.push({ unit: key.whiteUnitX, label: `C${oct}` });
    }
  }

  // Horizontal beat grid lines
  const minGridBeat = Math.floor(currentBeat - VISIBLE_BEATS_BEHIND);
  const maxGridBeat = Math.ceil(currentBeat + VISIBLE_BEATS_AHEAD);
  const beatLines: number[] = [];
  for (let b = minGridBeat; b <= maxGridBeat; b++) {
    if (b >= 0) beatLines.push(b);
  }

  const beatsPerMeasure = lesson.timeSignature[0];

  return (
    <div
      className="relative w-full h-56 sm:h-64 md:h-72 landscape-phone:h-auto landscape-phone:flex-1 landscape-phone:min-h-[140px] bg-slate-950 overflow-hidden select-none border-t border-slate-800 px-safe"
      aria-label={`Falling notes lane for ${lesson.title}`}
    >
      {/* Subtle lane backdrop guides aligned with white keys */}
      {Array.from({ length: Math.ceil(visibleUnits) }).map((_, i) => {
        const unit = startUnit + i;
        const leftPct = ((unit - startUnit) / visibleUnits) * 100;
        const widthPct = (1 / visibleUnits) * 100;
        return (
          <div
            key={`lane-${unit}`}
            style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
            className="absolute top-0 bottom-0 border-r border-slate-800/50"
          />
        );
      })}

      {/* Octave markers (C2..C7) */}
      {octaveGuides.map((g) => {
        const leftPct = ((g.unit - startUnit) / visibleUnits) * 100;
        return (
          <div
            key={g.label}
            style={{ left: `${leftPct}%` }}
            className="absolute top-0 bottom-0 border-l border-slate-700/80 pointer-events-none"
          >
            <span className="ml-1 mt-1 inline-block font-mono text-[10px] text-slate-500">
              {g.label}
            </span>
          </div>
        );
      })}

      {/* Horizontal Beat & Measure Grid Lines */}
      {beatLines.map((b) => {
        const delta = b - currentBeat; // 0 = at hitLine, positive = above hitLine
        const topPct = hitLinePct - (delta / TOTAL_BEAT_SPAN) * 100;
        if (topPct < -5 || topPct > 105) return null;
        const isMeasureStart = b % beatsPerMeasure === 0;
        return (
          <div
            key={`beat-${b}`}
            style={{ top: `${topPct}%` }}
            className={`absolute left-0 right-0 pointer-events-none ${
              isMeasureStart
                ? 'border-t border-slate-700/90'
                : 'border-t border-slate-800/50 border-dashed'
            }`}
          >
            {isMeasureStart && (
              <span className="ml-2 -mt-4 inline-block font-mono text-[10px] tabular-nums text-slate-500">
                M{Math.floor(b / beatsPerMeasure) + 1}
              </span>
            )}
          </div>
        );
      })}

      {/* Falling Note Bars */}
      {lesson.steps.map((step, stepIdx) => {
        const startDelta = step.beat - currentBeat;
        const endDelta = step.beat + step.duration - currentBeat;

        // Cull off-screen bars
        if (endDelta < -VISIBLE_BEATS_BEHIND - 0.5 || startDelta > VISIBLE_BEATS_AHEAD + 0.5) {
          return null;
        }

        const bottomY = hitLinePct - (startDelta / TOTAL_BEAT_SPAN) * 100;
        const topY = hitLinePct - (endDelta / TOTAL_BEAT_SPAN) * 100;
        const heightPct = Math.max(4.5, bottomY - topY - 0.7);
        const isActive = stepIdx === activeStepIndex;
        const isCompleted = completedStepIds.has(step.id);

        return (
          <React.Fragment key={step.id}>
            {step.notes.map((note, nIdx) => {
              const keyDesc = KEY_BY_MIDI[note.midi];
              if (!keyDesc) return null;
              if (keyDesc.whiteUnitX + 1 < startUnit || keyDesc.whiteUnitX > endUnit) {
                return null;
              }

              const barWidthUnits = keyDesc.isBlack ? 0.62 : 0.86;
              const barLeftUnits = keyDesc.isBlack
                ? keyDesc.whiteUnitX
                : keyDesc.whiteUnitX + 0.07;

              const leftPct = ((barLeftUnits - startUnit) / visibleUnits) * 100;
              const widthPct = (barWidthUnits / visibleUnits) * 100;
              const isDimmed = handFilter !== 'both' && note.hand !== handFilter;

              let colorClass =
                note.hand === 'right'
                  ? 'bg-sky-500 border-sky-300/60 text-white'
                  : 'bg-amber-500 border-amber-300/60 text-slate-950';

              if (isCompleted && !isDimmed) {
                colorClass = 'bg-emerald-500/85 border-emerald-300/60 text-white';
              } else if (isActive && !isDimmed) {
                colorClass =
                  note.hand === 'right'
                    ? 'bg-sky-400 border-white text-slate-950 shadow-[0_0_16px_rgba(56,189,248,0.55)]'
                    : 'bg-amber-400 border-white text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.55)]';
              }

              return (
                <div
                  key={`${step.id}-${nIdx}`}
                  style={{
                    left: `${leftPct}%`,
                    width: `${widthPct}%`,
                    top: `${topY + 0.35}%`,
                    height: `${heightPct}%`,
                    opacity: isDimmed ? 0.25 : 1,
                  }}
                  className={`absolute rounded-md border flex flex-col items-center justify-end pb-1 overflow-hidden transition-opacity ${colorClass}`}
                >
                  <span className="font-mono text-[10px] font-bold leading-none">
                    {showNoteNames
                      ? `${midiToNoteLetter(note.midi, note.preferFlat)}·${note.finger}`
                      : note.finger}
                  </span>
                </div>
              );
            })}
          </React.Fragment>
        );
      })}

      {/* Luminous Hit Line at keyboard threshold */}
      <div
        style={{ top: `${hitLinePct}%` }}
        className="absolute left-0 right-0 h-[2px] bg-sky-400/90 shadow-[0_0_10px_rgba(56,189,248,0.8)] pointer-events-none"
      />
    </div>
  );
};
