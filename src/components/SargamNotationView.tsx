import React, { useEffect, useMemo, useRef } from 'react';
import { TAAL_DEFINITIONS } from '../audio/pianoSynth';
import { HandFilter, IndianTaalId, Lesson, LessonStep, NoteSpec } from '../types/music';
import { getIndianSaOption, getSwarDetails, midiToNoteName } from '../utils/musicTheory';

interface SargamNotationViewProps {
  lesson: Lesson;
  activeStepIdx: number;
  completedStepIds: Set<string>;
  errorStepId: string | null;
  handFilter: HandFilter;
  saPitchClass: number;
  activeTaal?: IndianTaalId;
  showNoteNames: boolean;
  showFingerNumbers: boolean;
  onJumpToStep?: (stepIdx: number) => void;
}

/**
 * Renders a single Bhatkhande-style swar glyph:
 * - Komal swaras (re, ga, dha, ni): clean horizontal underline (authentic Bhatkhande notation)
 * - Tivra Ma: subtle vertical tick above Ma (Ma')
 * - Mandra Saptak: centered dot below
 * - Taar Saptak: centered dot above
 */
const BhatkhandeSwar: React.FC<{
  midi: number;
  saPitchClass: number;
  isActive: boolean;
  isLH?: boolean;
}> = ({ midi, saPitchClass, isActive, isLH = false }) => {
  const swar = getSwarDetails(midi, saPitchClass);
  const displayName = swar.isKomal ? swar.base.toLowerCase() : swar.base;

  return (
    <span className="inline-flex flex-col items-center justify-center leading-none select-none">
      {/* Top indicator: Taar Saptak dot or Tivra Ma vertical stroke */}
      <span className="h-2.5 flex items-center justify-center text-[10px] font-bold leading-none">
        {swar.saptak === 'taar' ? (
          <span aria-label="Taar Saptak">•</span>
        ) : swar.isTivra ? (
          <span aria-label="Tivra Ma" className="text-amber-500 dark:text-amber-400">
            │
          </span>
        ) : (
          <span className="opacity-0">·</span>
        )}
      </span>

      {/* Primary Swar text (with Bhatkhande Komal underline if Komal) */}
      <span
        className={`font-display tracking-tight ${
          isLH ? 'text-xs font-semibold' : 'text-base sm:text-lg font-bold'
        } ${
          swar.isKomal
            ? 'underline decoration-2 underline-offset-4 decoration-amber-500 dark:decoration-amber-400'
            : ''
        } ${
          isActive
            ? 'text-white'
            : isLH
              ? 'text-amber-700 dark:text-amber-300'
              : 'text-slate-900 dark:text-white'
        }`}
      >
        {displayName}
        {swar.isTivra && !isLH ? (
          <sup className="ml-0.5 text-[9px] font-mono opacity-80">♯</sup>
        ) : null}
      </span>

      {/* Bottom indicator: Mandra Saptak dot */}
      <span className="h-2.5 flex items-center justify-center text-[10px] font-bold leading-none">
        {swar.saptak === 'mandra' ? (
          <span aria-label="Mandra Saptak">•</span>
        ) : (
          <span className="opacity-0">·</span>
        )}
      </span>
    </span>
  );
};

export const SargamNotationView: React.FC<SargamNotationViewProps> = ({
  lesson,
  activeStepIdx,
  completedStepIds,
  errorStepId,
  handFilter,
  saPitchClass,
  activeTaal,
  showNoteNames,
  showFingerNumbers,
  onJumpToStep,
}) => {
  const activeCardRef = useRef<HTMLButtonElement | null>(null);
  const saOption = getIndianSaOption(saPitchClass);
  const taalId: IndianTaalId = activeTaal ?? lesson.indianMeta?.taal ?? 'teentaal';
  const taalDef = TAAL_DEFINITIONS[taalId];

  // Auto-scroll active swar cell smoothly into view
  useEffect(() => {
    activeCardRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'center',
    });
  }, [activeStepIdx]);

  // Group steps into measures (Vibhags)
  const vibhagGroups = useMemo(() => {
    const map = new Map<number, { step: LessonStep; index: number }[]>();
    lesson.steps.forEach((step, index) => {
      const list = map.get(step.measure) ?? [];
      list.push({ step, index });
      map.set(step.measure, list);
    });
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [lesson.steps]);

  // Compute Bhatkhande Taal marker ('×', '2', '0', '3') for each Vibhag index
  const getVibhagMarker = (vibhagZeroIdx: number): { symbol: string; bol: string } => {
    let beatStart = 0;
    const count = taalDef.vibhags.length;
    const vIdx = vibhagZeroIdx % count;
    for (let i = 0; i < vIdx; i++) {
      beatStart += taalDef.vibhags[i];
    }
    const beatDef = taalDef.beats[beatStart % taalDef.matras];
    return {
      symbol: beatDef?.marker || `${vIdx + 1}`,
      bol: beatDef?.bol ?? '',
    };
  };

  return (
    <div className="w-full h-full flex flex-col bg-white dark:bg-slate-950/90 overflow-hidden">
      {/* Compact Bhatkhande Header Strip (unboxed clean metadata separated by middots) */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 border-b border-slate-200 dark:border-slate-800/90 text-xs text-slate-500 dark:text-slate-400 shrink-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-semibold text-slate-900 dark:text-white">
            {lesson.indianMeta?.raag ?? lesson.indianMeta?.thaat ?? 'Sargam Notation'}
          </span>
          {lesson.indianMeta?.thaat && lesson.indianMeta?.raag && (
            <>
              <span aria-hidden="true">·</span>
              <span>{lesson.indianMeta.thaat} Thaat</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-amber-600 dark:text-amber-400">
            Sa = {saOption.fullLabel}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {taalDef.name} ({taalDef.matras})
          </span>
          {lesson.indianMeta?.vadi && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                Vadi {lesson.indianMeta.vadi}
                {lesson.indianMeta.samvadi ? ` / Samvadi ${lesson.indianMeta.samvadi}` : ''}
              </span>
            </>
          )}
        </div>

        <div className="hidden md:flex items-center gap-3 text-[11px] font-mono text-slate-400 dark:text-slate-500">
          <span>
            <span className="underline decoration-amber-500 underline-offset-2">re</span> Komal
          </span>
          <span>Ma♯ Tivra</span>
          <span>• below = Mandra</span>
          <span>• above = Taar</span>
        </div>
      </div>

      {/* Scrollable Bhatkhande Vibhag Grid */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-3.5">
        <div className="flex flex-wrap gap-3 items-stretch">
          {vibhagGroups.map(([measureNum, items], vIdx) => {
            const { symbol, bol } = getVibhagMarker(vIdx);
            const isSam = symbol === '×';
            const isKhali = symbol === '0';

            return (
              <div
                key={measureNum}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 p-2.5 flex flex-col gap-2 min-w-[210px] flex-1 basis-[240px]"
              >
                {/* Vibhag top bar: Sam / Taali / Khali marker + opening Tabla bol */}
                <div className="flex items-center justify-between gap-2 px-1 text-[11px] font-mono tabular-nums">
                  <span
                    className={`font-bold ${
                      isSam
                        ? 'text-amber-600 dark:text-amber-400'
                        : isKhali
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {isSam
                      ? '× Sam'
                      : isKhali
                        ? '0 Khali'
                        : `Taali ${symbol}`}
                    {bol ? ` · ${bol}` : ''}
                  </span>
                  <span className="text-slate-400 dark:text-slate-500">V{measureNum}</span>
                </div>

                {/* Swar Cells inside this Vibhag */}
                <div className="grid grid-cols-4 gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(4, Math.max(items.length, 2))}, minmax(0, 1fr))` }}>
                  {items.map(({ step, index }) => {
                    const isActive = index === activeStepIdx;
                    const isCompleted = completedStepIds.has(step.id);
                    const isError = errorStepId === step.id;

                    const rhNotes: NoteSpec[] = step.notes.filter((n) => n.hand === 'right');
                    const lhNotes: NoteSpec[] = step.notes.filter((n) => n.hand === 'left');
                    const primaryNotes =
                      handFilter === 'left'
                        ? lhNotes.length > 0
                          ? lhNotes
                          : rhNotes
                        : rhNotes.length > 0
                          ? rhNotes
                          : lhNotes;
                    const secondaryNotes =
                      handFilter === 'left' ? rhNotes : handFilter === 'both' ? lhNotes : [];
                    const isMutedForHand =
                      handFilter !== 'both' && !step.notes.some((n) => n.hand === handFilter);

                    return (
                      <button
                        key={step.id}
                        ref={isActive ? activeCardRef : undefined}
                        type="button"
                        onClick={() => onJumpToStep?.(index)}
                        className={`rounded-lg px-1.5 py-2 flex flex-col items-center justify-between gap-1 transition-all cursor-pointer border text-center min-h-[76px] ${
                          isActive
                            ? 'bg-sky-600 border-sky-400 text-white shadow-sm scale-[1.02]'
                            : isError
                              ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-400 dark:border-rose-500'
                              : isCompleted
                                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300/70 dark:border-emerald-800/70'
                                : isMutedForHand
                                  ? 'bg-slate-100/60 dark:bg-slate-950/40 border-slate-200/70 dark:border-slate-800/60 opacity-50'
                                  : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-600'
                        }`}
                      >
                        {/* Primary Swar(s) */}
                        <div className="flex flex-col items-center justify-center">
                          <div className="flex items-center justify-center gap-1 flex-wrap">
                            {primaryNotes.map((n, ni) => (
                              <BhatkhandeSwar
                                key={`${n.midi}-${ni}`}
                                midi={n.midi}
                                saPitchClass={saPitchClass}
                                isActive={isActive}
                                isLH={handFilter === 'left'}
                              />
                            ))}
                            {step.duration >= 2 && (
                              <span
                                aria-label={`Avagrah hold ${step.duration} matras`}
                                className={`text-xs font-mono font-bold ${
                                  isActive ? 'text-sky-100' : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {'–'.repeat(Math.min(3, Math.round(step.duration) - 1))}
                              </span>
                            )}
                          </div>
                          {/* Bhatkhande Dugun crescent under half-matra swaras */}
                          {step.duration <= 0.55 && (
                            <span
                              aria-label="Dugun half matra"
                              className={`mt-0.5 block h-1.5 w-6 rounded-b-full border-b-2 ${
                                isActive
                                  ? 'border-sky-100'
                                  : 'border-amber-500 dark:border-amber-400'
                              }`}
                            />
                          )}
                        </div>

                        {/* Secondary hand (LH drone/chord or RH melody cue) */}
                        {secondaryNotes.length > 0 && (
                          <div
                            className={`flex items-center justify-center gap-1 pt-0.5 border-t w-full ${
                              isActive
                                ? 'border-sky-400/50 text-sky-100'
                                : 'border-slate-100 dark:border-slate-800/80'
                            }`}
                          >
                            {secondaryNotes.slice(0, 2).map((n, ni) => (
                              <span
                                key={`sec-${n.midi}-${ni}`}
                                className={`font-mono text-[10px] font-semibold ${
                                  isActive
                                    ? 'text-amber-200'
                                    : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {getSwarDetails(n.midi, saPitchClass).compact}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Finger number, duration tag & optional Western key hint */}
                        <div
                          className={`flex items-center justify-center gap-1.5 text-[10px] font-mono tabular-nums ${
                            isActive ? 'text-sky-100' : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {showFingerNumbers && primaryNotes[0] && (
                            <span>F{primaryNotes[0].finger}</span>
                          )}
                          {step.duration <= 0.55 ? (
                            <span className={isActive ? 'text-amber-200 font-semibold' : 'text-amber-600 dark:text-amber-400 font-semibold'}>
                              ½m
                            </span>
                          ) : step.duration >= 1.5 ? (
                            <span className={isActive ? 'text-sky-100 font-semibold' : 'text-sky-600 dark:text-sky-400 font-semibold'}>
                              {step.duration}m
                            </span>
                          ) : null}
                          {showNoteNames && primaryNotes[0] && (
                            <span>{midiToNoteName(primaryNotes[0].midi)}</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
