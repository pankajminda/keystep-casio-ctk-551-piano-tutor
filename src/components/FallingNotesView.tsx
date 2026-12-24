import React from 'react';
import { HandFilter, Lesson, NoteSpec } from '../types/music';
import {
  CTK551_KEYS,
  KEY_BY_MIDI,
  midiToNoteLetter,
  midiToSargam,
  NoteLabelMode,
} from '../utils/musicTheory';

interface FallingNotesViewProps {
  lesson: Lesson;
  /** 'waterfall' = continuous hold-duration bars; 'fallen' = Perfect Piano discrete falling note tokens + hit receptors */
  mode?: 'waterfall' | 'fallen';
  /** Visible white-key range [startUnit, endUnit] synchronized identically with CasioKeyboard */
  viewRange: [number, number];
  /** Current playhead position in beats */
  currentBeat: number;
  activeStepIndex: number;
  handFilter: HandFilter;
  completedStepIds: Set<string>;
  showNoteNames: boolean;
  /** Optional Western / Sargam / Both label style */
  noteLabelMode?: NoteLabelMode;
  /** Movable Sa pitch class (0=C .. 11=B) */
  saPitchClass?: number;
  /** Latest matched note pulse for hit-line glow & lane splash animation */
  hitPulse?: { id: number; midis: number[] } | null;
}

const VISIBLE_BEATS_AHEAD = 6.5;
const VISIBLE_BEATS_BEHIND = 0.08;
const TOTAL_BEAT_SPAN = VISIBLE_BEATS_AHEAD + VISIBLE_BEATS_BEHIND;

export const FallingNotesView: React.FC<FallingNotesViewProps> = ({
  lesson,
  mode = 'waterfall',
  viewRange,
  currentBeat,
  activeStepIndex,
  handFilter,
  completedStepIds,
  showNoteNames,
  noteLabelMode = 'western',
  saPitchClass = 0,
  hitPulse = null,
}) => {
  const [startUnit, endUnit] = viewRange;
  const visibleUnits = Math.max(1, endUnit - startUnit);

  // Hit-line sits flush at the bottom threshold touching the top edge of the Casio keys
  const hitLinePct = (VISIBLE_BEATS_AHEAD / TOTAL_BEAT_SPAN) * 100;

  // Exact same visible white & black key predicates as CasioKeyboard so every lane aligns 1:1
  const visibleWhiteKeys = CTK551_KEYS.filter(
    (k) => !k.isBlack && k.whiteUnitX >= startUnit && k.whiteUnitX < endUnit
  );
  const visibleBlackKeys = CTK551_KEYS.filter(
    (k) => k.isBlack && k.centerWhiteUnitX > startUnit && k.centerWhiteUnitX < endUnit
  );

  // Active target notes for highlighting vertical lanes down to their keys
  const activeStep = lesson.steps[activeStepIndex];
  const activeTargetByMidi = new Map<number, NoteSpec>();
  if (activeStep) {
    activeStep.notes.forEach((n) => {
      if (handFilter === 'both' || n.hand === handFilter) {
        activeTargetByMidi.set(n.midi, n);
      }
    });
  }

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
  const isCompact = visibleUnits > 24;

  return (
    /* Outer px-safe wrapper mirrors CasioKeyboard identically so inner relative % coordinates align pixel-for-pixel even on notched landscape phones */
    <div
      className="w-full h-56 sm:h-64 md:h-72 landscape-phone:h-auto landscape-phone:flex-1 landscape-phone:min-h-[140px] bg-slate-950 select-none border-t border-slate-800 px-safe"
      aria-label={`${mode === 'fallen' ? 'Fallen note' : 'Waterfall'} guide for ${lesson.title}`}
    >
      <div className="relative w-full h-full overflow-hidden">
        {/* White-key vertical lane strips aligned 1:1 with CasioKeyboard white keys */}
        {visibleWhiteKeys.map((key) => {
          const leftPct = ((key.whiteUnitX - startUnit) / visibleUnits) * 100;
          const widthPct = (1 / visibleUnits) * 100;
          const activeTarget = activeTargetByMidi.get(key.midi);
          const laneTint = activeTarget
            ? activeTarget.hand === 'right'
              ? 'bg-sky-400/[0.09]'
              : 'bg-amber-400/[0.09]'
            : '';

          return (
            <div
              key={`wlane-${key.midi}`}
              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
              className={`absolute top-0 bottom-0 border-r border-slate-800/55 pointer-events-none transition-colors duration-100 ${laneTint}`}
            />
          );
        })}

        {/* Black-key vertical guide rails aligned 1:1 with CasioKeyboard black keys (exact 0.62 width & realistic C#/F#/G#/D#/A# offsets) */}
        {visibleBlackKeys.map((key) => {
          const leftPct = ((key.whiteUnitX - startUnit) / visibleUnits) * 100;
          const widthPct = (0.62 / visibleUnits) * 100;
          const activeTarget = activeTargetByMidi.get(key.midi);
          const railClass = activeTarget
            ? activeTarget.hand === 'right'
              ? 'bg-sky-500/20 border-sky-400/40'
              : 'bg-amber-500/20 border-amber-400/40'
            : 'bg-black/45 border-slate-800/50';

          return (
            <div
              key={`blane-${key.midi}`}
              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
              className={`absolute top-0 bottom-0 z-[2] border-x pointer-events-none transition-colors duration-100 ${railClass}`}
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
              className="absolute top-0 bottom-0 z-[3] border-l border-slate-700/80 pointer-events-none"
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
              className={`absolute left-0 right-0 z-[3] pointer-events-none ${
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

        {/* Subtle Hand Legend & Mode Watermark in Top-Right Corner */}
        <div className="pointer-events-none absolute top-2 right-3 z-20 flex items-center gap-2.5 font-mono text-[10px] text-slate-400 bg-slate-950/75 px-2 py-0.5 rounded">
          <span className="inline-flex items-center gap-1 text-sky-400">
            <span className="h-2 w-2 rounded-xs bg-sky-500 inline-block" aria-hidden="true" />
            RH
          </span>
          <span className="inline-flex items-center gap-1 text-amber-400">
            <span className="h-2 w-2 rounded-xs bg-amber-500 inline-block" aria-hidden="true" />
            LH
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-slate-400">
            {mode === 'fallen' ? 'Fallen Notes' : 'Waterfall'}
          </span>
        </div>

        {/* Target Key Receptor Docks flush on Hit Line in Fallen Note Mode */}
        {mode === 'fallen' &&
          activeStep &&
          activeStep.notes.map((note, idx) => {
            if (handFilter !== 'both' && note.hand !== handFilter) return null;
            const keyDesc = KEY_BY_MIDI[note.midi];
            if (!keyDesc) return null;
            if (keyDesc.centerWhiteUnitX <= startUnit || keyDesc.centerWhiteUnitX >= endUnit) return null;

            const barWidthUnits = keyDesc.isBlack ? 0.62 : 0.88;
            const barLeftUnits = keyDesc.isBlack ? keyDesc.whiteUnitX : keyDesc.whiteUnitX + 0.06;
            const leftPct = ((barLeftUnits - startUnit) / visibleUnits) * 100;
            const widthPct = (barWidthUnits / visibleUnits) * 100;

            return (
              <div
                key={`receptor-${note.midi}-${idx}`}
                style={{
                  left: `${leftPct}%`,
                  width: `${widthPct}%`,
                  top: `${hitLinePct}%`,
                }}
                className={`pointer-events-none absolute -translate-y-full h-6 sm:h-7 rounded-full border-2 ${
                  keyDesc.isBlack ? 'z-[12]' : 'z-[8]'
                } ${
                  note.hand === 'right'
                    ? 'border-sky-400/90 bg-sky-400/15 shadow-[0_0_8px_rgba(56,189,248,0.35)]'
                    : 'border-amber-400/90 bg-amber-400/15 shadow-[0_0_8px_rgba(251,191,36,0.35)]'
                }`}
              />
            );
          })}

        {/* Waterfall Ribbons OR Fallen Note Tokens */}
        {lesson.steps.map((step, stepIdx) => {
          const startDelta = step.beat - currentBeat;
          const endDelta = step.beat + step.duration - currentBeat;

          // Cull off-screen items
          if (endDelta < -VISIBLE_BEATS_BEHIND - 0.5 || startDelta > VISIBLE_BEATS_AHEAD + 0.5) {
            return null;
          }

          const bottomY = hitLinePct - (startDelta / TOTAL_BEAT_SPAN) * 100;
          const topY = hitLinePct - (endDelta / TOTAL_BEAT_SPAN) * 100;
          const rawSpanPct = Math.max(0, bottomY - topY);
          const spanPct = Math.max(5.2, rawSpanPct);
          // Anchor upward from bottomY so even short sixteenth/eighth notes arrive at hitLinePct on the exact beat
          const effectiveTopY = bottomY - spanPct;

          const isActive = stepIdx === activeStepIndex;
          const isCompleted = completedStepIds.has(step.id);

          return (
            <React.Fragment key={step.id}>
              {step.notes.map((note, nIdx) => {
                const keyDesc = KEY_BY_MIDI[note.midi];
                if (!keyDesc) return null;
                if (keyDesc.centerWhiteUnitX <= startUnit || keyDesc.centerWhiteUnitX >= endUnit) {
                  return null;
                }

                // Black-key notes match black key width (0.62) & sit on z-11 above white-key notes (0.88 centered on white key, z-6)
                const barWidthUnits = keyDesc.isBlack ? 0.62 : 0.88;
                const barLeftUnits = keyDesc.isBlack
                  ? keyDesc.whiteUnitX
                  : keyDesc.whiteUnitX + 0.06;

                const leftPct = ((barLeftUnits - startUnit) / visibleUnits) * 100;
                const widthPct = (barWidthUnits / visibleUnits) * 100;
                const centerPct =
                  ((barLeftUnits + barWidthUnits / 2 - startUnit) / visibleUnits) * 100;
                const isDimmed = handFilter !== 'both' && note.hand !== handFilter;

                let colorClass =
                  note.hand === 'right'
                    ? keyDesc.isBlack
                      ? 'bg-sky-600 border-sky-200/80 text-white'
                      : 'bg-sky-500 border-sky-200/70 text-white'
                    : keyDesc.isBlack
                      ? 'bg-amber-600 border-amber-200/80 text-white'
                      : 'bg-amber-500 border-amber-200/70 text-slate-950';

                if (isCompleted && !isDimmed) {
                  colorClass = 'bg-emerald-500/90 border-emerald-200/80 text-white';
                } else if (isActive && !isDimmed) {
                  colorClass =
                    note.hand === 'right'
                      ? 'bg-sky-400 border-white text-slate-950 shadow-[0_0_12px_rgba(56,189,248,0.55)]'
                      : 'bg-amber-400 border-white text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.55)]';
                }

                const noteShort =
                  noteLabelMode === 'sargam'
                    ? midiToSargam(note.midi, saPitchClass, false)
                    : midiToNoteLetter(note.midi, note.preferFlat);

                const labelText = isCompact
                  ? String(note.finger)
                  : showNoteNames
                    ? `${noteShort}·${note.finger}`
                    : String(note.finger);

                if (mode === 'fallen') {
                  const showHoldTail = step.duration >= 1.25 && bottomY - topY > 7;
                  const tailColor = isCompleted
                    ? 'bg-emerald-400/55'
                    : note.hand === 'right'
                      ? 'bg-sky-400/55'
                      : 'bg-amber-400/55';

                  return (
                    <React.Fragment key={`${step.id}-${nIdx}`}>
                      {/* Slim hold-duration comet stem centered dead-on the key */}
                      {showHoldTail && (
                        <div
                          style={{
                            left: `${centerPct}%`,
                            top: `calc(${topY}% + 4px)`,
                            height: `calc(${Math.max(0, bottomY - topY)}% - 14px)`,
                            opacity: isDimmed ? 0.2 : 0.85,
                          }}
                          className={`pointer-events-none absolute -translate-x-1/2 w-1.5 rounded-full ${
                            keyDesc.isBlack ? 'z-[10]' : 'z-[5]'
                          } ${tailColor}`}
                        />
                      )}

                      {/* Discrete Fallen Note Token aligned strictly to its piano key */}
                      <div
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          top: `${bottomY}%`,
                          opacity: isDimmed ? 0.25 : 1,
                        }}
                        className={`absolute -translate-y-full h-6 sm:h-7 rounded-full border-2 flex items-center justify-center px-0.5 overflow-hidden transition-opacity ${
                          keyDesc.isBlack ? 'z-[13]' : 'z-[9]'
                        } ${colorClass}`}
                      >
                        <span className="font-mono text-[10px] font-bold leading-none whitespace-nowrap">
                          {labelText}
                        </span>
                      </div>
                    </React.Fragment>
                  );
                }

                // Default 'waterfall' continuous duration bar aligned strictly to its piano key
                return (
                  <div
                    key={`${step.id}-${nIdx}`}
                    style={{
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                      top: `calc(${effectiveTopY}% + 1px)`,
                      height: `calc(${spanPct}% - 2px)`,
                      opacity: isDimmed ? 0.25 : 1,
                    }}
                    className={`absolute rounded-t-md rounded-b-sm border flex flex-col items-center justify-end pb-1 overflow-hidden transition-opacity ${
                      keyDesc.isBlack ? 'z-[11]' : 'z-[6]'
                    } ${colorClass}`}
                  >
                    <span className="font-mono text-[10px] font-bold leading-none whitespace-nowrap">
                      {labelText}
                    </span>
                  </div>
                );
              })}
            </React.Fragment>
          );
        })}

        {/* Celebratory Emerald Lane Splash at the Hit Threshold */}
        {hitPulse &&
          hitPulse.midis.map((midi) => {
            const keyDesc = KEY_BY_MIDI[midi];
            if (
              !keyDesc ||
              keyDesc.centerWhiteUnitX <= startUnit ||
              keyDesc.centerWhiteUnitX >= endUnit
            ) {
              return null;
            }
            const barWidthUnits = keyDesc.isBlack ? 0.62 : 0.92;
            const barLeftUnits = keyDesc.isBlack ? keyDesc.whiteUnitX : keyDesc.whiteUnitX + 0.04;
            const leftPct = ((barLeftUnits - startUnit) / visibleUnits) * 100;
            const widthPct = (barWidthUnits / visibleUnits) * 100;

            return (
              <div
                key={`splash-${hitPulse.id}-${midi}`}
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                className="animate-lane-hit-splash pointer-events-none absolute bottom-0 h-20 z-[14] origin-bottom bg-gradient-to-t from-emerald-400/75 via-sky-400/30 to-transparent"
              />
            );
          })}

        {/* Luminous Hit Line flush along the top of the keyboard */}
        <div
          key={hitPulse ? `hitline-${hitPulse.id}` : 'hitline-idle'}
          style={{ top: `${hitLinePct}%` }}
          className={`absolute left-0 right-0 z-[15] h-[2px] bg-sky-400/90 shadow-[0_0_10px_rgba(56,189,248,0.85)] pointer-events-none ${
            hitPulse ? 'animate-hitline-flash' : ''
          }`}
        />
      </div>
    </div>
  );
};
