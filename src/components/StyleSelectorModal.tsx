import React, { useState } from 'react';
import { ArrowRight, Music2, Piano } from 'lucide-react';
import { LearningStyle } from '../types/music';
import { INDIAN_SA_OPTIONS } from '../utils/musicTheory';

interface StyleSelectorModalProps {
  open: boolean;
  defaultSaPitchClass: number;
  onSelectStyle: (style: LearningStyle, saPitchClass?: number) => void;
}

const POPULAR_SA_PITCHES = [10, 1, 0, 3, 8, 7]; // B♭ (Kali 5), C# (Kali 1), C (Safed 1), E♭ (Kali 2), A♭ (Kali 4), G (Safed 5)

export const StyleSelectorModal: React.FC<StyleSelectorModalProps> = ({
  open,
  defaultSaPitchClass,
  onSelectStyle,
}) => {
  const [selectedSa, setSelectedSa] = useState<number>(defaultSaPitchClass);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="style-selector-title"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-sky-600 dark:text-sky-400">
            Welcome to KeyStep Studio
          </p>
          <h2
            id="style-selector-title"
            className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance text-slate-900 dark:text-white"
          >
            Choose your learning style
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Every lesson, notation view, rhythm accompaniment, and daily drill adapts to your
            chosen tradition. You can switch anytime in Settings without losing progress.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
          {/* Option 1: Western Piano */}
          <button
            type="button"
            onClick={() => onSelectStyle('western')}
            className="group text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-5 flex flex-col justify-between gap-5 hover:border-sky-500 transition-colors cursor-pointer"
          >
            <div className="space-y-3">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
                <Piano className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                  Western Piano
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Treble &amp; Bass staff notation, chords, classical &amp; pop repertoire, Left
                  Hand Gym, and Trinity Grade exams.
                </p>
              </div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                C D E F G A B · Staff · Chords · Trinity
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-200/80 dark:border-slate-800/80 text-xs font-semibold text-sky-600 dark:text-sky-400">
              <span>Start Western Track</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>

          {/* Option 2: Indian Classical (Hindustani) */}
          <div className="rounded-2xl border border-amber-500/40 bg-amber-50/30 dark:bg-amber-950/15 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <Music2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Indian Classical (Hindustani)
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Bhatkhande Sargam notation, Alankars, 7 Thaats, Raag Bandishes, Bhajans, Tanpura
                  drone, and Tabla Taals.
                </p>
              </div>

              {/* Compact Movable Sa Picker */}
              <div className="space-y-1.5 pt-1">
                <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Your starting Sa (Scale):
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {POPULAR_SA_PITCHES.map((pc) => {
                    const opt = INDIAN_SA_OPTIONS[pc];
                    const active = selectedSa === pc;
                    return (
                      <button
                        key={pc}
                        type="button"
                        onClick={() => setSelectedSa(pc)}
                        className={`min-h-[32px] rounded-lg border px-2 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'border-amber-500 bg-amber-500 text-slate-950'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-amber-400'
                        }`}
                      >
                        {opt.shortLabel} · {opt.indianName.replace('Safed ', 'S').replace('Kali ', 'K')}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectStyle('indian', selectedSa)}
              className="w-full inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer"
            >
              <span>Start Indian Classical</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
