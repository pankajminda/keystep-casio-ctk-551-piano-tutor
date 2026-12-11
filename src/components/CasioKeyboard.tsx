import React from 'react';
import { NoteSpec } from '../types/music';
import {
  CTK551_KEYS,
  CTK551_WHITE_KEY_COUNT,
  MIDDLE_C_MIDI,
} from '../utils/musicTheory';

interface CasioKeyboardProps {
  /** Visible white-key unit range [startUnit, endUnit] within 0..36 */
  viewRange: [number, number];
  /** Target notes for the current lesson step */
  targetNotes: NoteSpec[];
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
  /** Interactive callback when user taps/clicks a key */
  onKeyPress: (midi: number) => void;
  onKeyRelease?: (midi: number) => void;
  /** Highlight Casio CTK-551 C2–F#3 Auto-Accompaniment split zone */
  accompanimentSplit?: boolean;
}

export const CasioKeyboard: React.FC<CasioKeyboardProps> = ({
  viewRange,
  targetNotes,
  matchedMidis,
  detectedMidi,
  isWrongPitch,
  pressedMidis,
  showNoteNames,
  onKeyPress,
  onKeyRelease,
  accompanimentSplit = false,
}) => {
  const [startUnit, endUnit] = viewRange;
  const visibleUnits = Math.max(1, endUnit - startUnit);
  const splitUnit = 11; // Boundary between F3/F#3 (Accompaniment Zone C2–F#3) and G3 (Melody Zone G3–C7)
  const showSplitMarker = accompanimentSplit && splitUnit > startUnit && splitUnit < endUnit;
  const splitLeftPct = ((splitUnit - startUnit) / visibleUnits) * 100;

  const targetByMidi = new Map<number, NoteSpec>();
  targetNotes.forEach((n) => targetByMidi.set(n.midi, n));
  const matchedSet = new Set(matchedMidis);
  const pressedSet = new Set(pressedMidis);

  const visibleWhiteKeys = CTK551_KEYS.filter(
    (k) => !k.isBlack && k.whiteUnitX >= startUnit && k.whiteUnitX < endUnit
  );

  const visibleBlackKeys = CTK551_KEYS.filter(
    (k) => k.isBlack && k.whiteUnitX + 0.62 > startUnit && k.whiteUnitX < endUnit
  );

  const isCompact = visibleUnits > 24;

  return (
    <div className="relative w-full select-none bg-slate-950 px-safe">
      {/* Subtle Casio CTK-551 octave rail (hidden in compact mobile landscape to maximize stage height) */}
      <div className="flex landscape-phone:hidden items-center justify-between px-3 py-1.5 bg-slate-900 dark:bg-slate-950 border-t border-slate-800 text-[11px] text-slate-400">
        <div className="flex items-center gap-3">
          <span className="font-medium text-slate-300">Casio CTK-551 · 61-Key Guide</span>
          <span className="hidden sm:inline text-slate-500">·</span>
          <span className="hidden sm:inline font-mono tabular-nums text-slate-400">
            {visibleUnits === CTK551_WHITE_KEY_COUNT ? 'Full Range (C2–C7)' : 'Smart Focus View'}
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

      {/* Keyboard bed */}
      <div
        className="relative w-full h-36 sm:h-44 md:h-48 landscape-phone:h-28 bg-slate-950 overflow-hidden touch-none"
        role="group"
        aria-label="Interactive 61-key Casio CTK-551 keyboard"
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
          const isDetected = detectedMidi === key.midi;
          const isPressed = pressedSet.has(key.midi);
          const isMiddleC = key.midi === MIDDLE_C_MIDI;

          let bgClass = 'bg-slate-50 hover:bg-white';
          let borderClass = 'border-slate-300';

          if (isMatched) {
            bgClass = 'bg-emerald-400';
            borderClass = 'border-emerald-600';
          } else if (isDetected && isWrongPitch) {
            bgClass = 'bg-rose-300';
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
                onKeyPress(key.midi);
              }}
              onPointerUp={() => onKeyRelease?.(key.midi)}
              onPointerLeave={() => onKeyRelease?.(key.midi)}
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

              {/* Middle C marker or key label */}
              {(showNoteNames || key.letter === 'C' || target) && (
                <span
                  className={`font-mono leading-none tabular-nums ${
                    isCompact ? 'text-[8px]' : 'text-[10px] sm:text-xs'
                  } ${
                    isMiddleC
                      ? 'font-bold text-sky-700'
                      : target
                        ? 'font-semibold text-slate-900'
                        : 'text-slate-500'
                  }`}
                >
                  {key.letter === 'C' ? key.noteName : isCompact ? '' : key.letter}
                </span>
              )}

              {isMiddleC && !isCompact && (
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
          const isDetected = detectedMidi === key.midi;
          const isPressed = pressedSet.has(key.midi);

          let bgClass = 'bg-slate-900 hover:bg-slate-800 border-slate-950';
          if (isMatched) {
            bgClass = 'bg-emerald-500 border-emerald-700';
          } else if (isDetected && isWrongPitch) {
            bgClass = 'bg-rose-500 border-rose-700';
          } else if (target) {
            bgClass =
              target.hand === 'right'
                ? 'bg-sky-600 border-sky-800'
                : 'bg-amber-600 border-amber-800';
          } else if (isPressed || isDetected) {
            bgClass = 'bg-slate-700 border-slate-900';
          }

          return (
            <button
              key={key.midi}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onKeyPress(key.midi);
              }}
              onPointerUp={() => onKeyRelease?.(key.midi)}
              onPointerLeave={() => onKeyRelease?.(key.midi)}
              aria-label={`Piano key ${key.noteName}${target ? `, target finger ${target.finger}` : ''}`}
              style={{
                left: `${leftPct}%`,
                width: `${widthPct}%`,
              }}
              className={`absolute top-0 h-[60%] z-10 border-x border-b rounded-b-md shadow-md transition-colors duration-75 flex flex-col justify-end items-center pb-1.5 cursor-pointer ${bgClass}`}
            >
              {target && (
                <span
                  className={`flex items-center justify-center rounded-full bg-white text-slate-900 font-mono font-bold shadow ${
                    isCompact ? 'h-3.5 w-3.5 text-[8px]' : 'h-5 w-5 text-[10px]'
                  }`}
                >
                  {target.finger}
                </span>
              )}
              {showNoteNames && !isCompact && !target && (
                <span className="text-[8px] font-mono text-slate-400 leading-none">
                  {key.letter}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
