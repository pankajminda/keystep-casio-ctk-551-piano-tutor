import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Hand as HandIcon,
  Play,
  Repeat,
  Volume2,
  X,
} from 'lucide-react';

export interface HandsSeparateStepDef {
  step: 1 | 2 | 3 | 4 | 5;
  shortTitle: string;
  title: string;
  duration: string;
  handBadge: string;
  summary: string;
  liveCoachTip: string;
  checklist: string[];
  actionLabel: string;
}

export const HANDS_SEPARATE_STEPS: HandsSeparateStepDef[] = [
  {
    step: 1,
    shortTitle: 'Listen & Map',
    title: 'Listen Once & Spot Vertical Alignment',
    duration: '1 min',
    handBadge: 'Eyes & Ears First',
    summary:
      'Before pressing a key, listen to the piece at 75% and scan the grand staff vertically to see which beats strike together and which beats alternate.',
    liveCoachTip:
      'Teacher Tip: Watch the treble & bass staffs vertically—spot beats where both hands land together before playing.',
    checklist: [
      'Notice the steady pulse and phrase shape before touching the keyboard.',
      'Spot vertical stacks where Right Hand and Left Hand strike on the exact same beat.',
    ],
    actionLabel: 'Step 1: Listen at 75%',
  },
  {
    step: 2,
    shortTitle: 'Right Hand Solo',
    title: 'Isolate Right Hand (Treble Melody)',
    duration: '3 min',
    handBadge: 'RH Only · 75%',
    summary:
      'Decode the treble clef on its own until finger numbers and hand shifts feel natural—removing left-hand cognitive overload.',
    liveCoachTip:
      'Teacher Tip: Play Right Hand cleanly with exact finger numbers until your hand knows the melody without hunting.',
    checklist: [
      'Follow the printed finger numbers so thumb-under tucks stay consistent every pass.',
      'Aim for 2 clean passes in a row—optionally toggle "Hear LH" once confident.',
    ],
    actionLabel: 'Step 2: Practice RH Solo',
  },
  {
    step: 3,
    shortTitle: 'Left Hand Solo',
    title: 'Isolate Left Hand (Bass & Accompaniment)',
    duration: '3 min',
    handBadge: 'LH Only · 75%',
    summary:
      'Build a steady, relaxed left-hand foundation independently so your bass notes and chords run on calm autopilot beneath the melody.',
    liveCoachTip:
      'Teacher Tip: Lock in a steady, relaxed Left Hand pulse—toggle "Hear RH" once steady to hear the full duet!',
    checklist: [
      'Keep your wrist loose and fingers curved—especially fingers 4 and 5.',
      'Turn on "Hear RH" (Duet Mode) once steady so your ear hears how your bass supports the melody.',
    ],
    actionLabel: 'Step 3: Practice LH Solo',
  },
  {
    step: 4,
    shortTitle: 'Both Hands Slow',
    title: 'Micro-Section Bridge (Slow Motion · 50%–75%)',
    duration: '4 min',
    handBadge: 'Both Hands · Slow',
    summary:
      'Combine hands slowly—just 1 to 2 measures at a time. Ask at every beat: "When my right hand plays this note, what is my left hand doing directly underneath?"',
    liveCoachTip:
      'Teacher Tip: Slow down to 50%–75% and loop just 2 measures (A–B) if a beat trips you up—glue bars together brick by brick.',
    checklist: [
      'Separate simultaneous strikes (both hands together) from hold-and-move beats.',
      'If a bar feels bumpy, loop just those 2 measures 3 times cleanly before moving on.',
    ],
    actionLabel: 'Step 4: Combine Both (75%)',
  },
  {
    step: 5,
    shortTitle: 'Full Tempo',
    title: 'Full Tempo & Classical Hand Balance',
    duration: '3 min',
    handBadge: 'Both Hands · 100%',
    summary:
      'Bring the complete piece up to 100% tempo and voice both hands musically—keeping your left hand slightly softer (mp) so the right-hand melody sings clearly.',
    liveCoachTip:
      'Teacher Tip: Let your Left Hand stay gentle (mp) while your Right Hand melody sings clearly on top!',
    checklist: [
      'Keep left-hand chords warm and lighter than the singing treble line.',
      'Breathe between phrases and hold final sustained notes to their full value.',
    ],
    actionLabel: 'Step 5: Perform at 100%',
  },
];

interface StudioGuideModalProps {
  open: boolean;
  onClose: () => void;
  activeStep: null | 1 | 2 | 3 | 4 | 5;
  songTitle: string;
  maxMeasure: number;
  onJumpToStep: (step: 1 | 2 | 3 | 4 | 5) => void;
  onLoopFirstTwoMeasures: () => void;
  onStartDuetLeftHand: () => void;
}

export const HandsSeparateGuideModal: React.FC<StudioGuideModalProps> = ({
  open,
  onClose,
  activeStep,
  songTitle,
  maxMeasure,
  onJumpToStep,
  onLoopFirstTwoMeasures,
  onStartDuetLeftHand,
}) => {
  const [selectedStep, setSelectedStep] = useState<1 | 2 | 3 | 4 | 5>(activeStep ?? 2);

  useEffect(() => {
    if (open) {
      setSelectedStep(activeStep ?? 2);
    }
  }, [open, activeStep]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const current =
    HANDS_SEPARATE_STEPS.find((s) => s.step === selectedStep) ?? HANDS_SEPARATE_STEPS[1];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hands-separate-guide-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              Classical Hands One-by-One Tutorial
            </div>
            <h2
              id="hands-separate-guide-title"
              className="mt-1 font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white"
            >
              How to Master Both Hands on &ldquo;{songTitle}&rdquo;
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Trying both hands at full speed on pass 1 overloads your brain. Follow this 5-step teacher routine to make hand coordination feel effortless.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tutorial guide"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 5-Step Interactive Selector */}
        <div className="grid grid-cols-5 gap-1.5" role="tablist" aria-label="Hands one-by-one steps">
          {HANDS_SEPARATE_STEPS.map((st) => {
            const isSelected = st.step === selectedStep;
            const isDone = activeStep !== null && activeStep > st.step;
            return (
              <button
                key={st.step}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedStep(st.step)}
                className={`rounded-xl border px-2 py-2 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-sky-500 bg-sky-500/10 text-slate-900 dark:text-white'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px] font-mono">
                  <span className={isSelected ? 'font-bold text-sky-600 dark:text-sky-400' : ''}>
                    0{st.step}
                  </span>
                  {isDone && (
                    <CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" aria-hidden="true" />
                  )}
                </div>
                <div className="mt-0.5 text-[11px] font-semibold truncate">{st.shortTitle}</div>
              </button>
            );
          })}
        </div>

        {/* Active Step Coaching Card */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-sky-600 dark:text-sky-400">
              Step {current.step} of 5 · {current.handBadge}
            </span>
            <span className="font-mono text-slate-500 dark:text-slate-400">
              ~{current.duration}
            </span>
          </div>

          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {current.title}
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {current.summary}
            </p>
          </div>

          <ul className="space-y-1.5 pt-1">
            {current.checklist.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
              >
                <CheckCircle2
                  className="h-3.5 w-3.5 mt-0.5 text-emerald-500 shrink-0"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="pt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onJumpToStep(current.step);
                onClose();
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 px-4 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {current.actionLabel}
            </button>

            {current.step === 3 && (
              <button
                type="button"
                onClick={() => {
                  onStartDuetLeftHand();
                  onClose();
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
              >
                <Volume2 className="h-3.5 w-3.5" />
                LH + Auto-Play RH Duet
              </button>
            )}

            {current.step === 4 && maxMeasure >= 2 && (
              <button
                type="button"
                onClick={() => {
                  onLoopFirstTwoMeasures();
                  onClose();
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-500 cursor-pointer whitespace-nowrap"
              >
                <Repeat className="h-3.5 w-3.5 text-sky-500" />
                Loop Bars 1–2 at 50%
              </button>
            )}
          </div>
        </div>

        {/* Quick Footer Navigation */}
        <div className="flex items-center justify-between text-xs pt-1">
          <button
            type="button"
            disabled={selectedStep === 1}
            onClick={() => setSelectedStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4 | 5)}
            className="font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          >
            ← Previous Step
          </button>
          <button
            type="button"
            onClick={() => {
              if (selectedStep < 5) {
                setSelectedStep((s) => Math.min(5, s + 1) as 1 | 2 | 3 | 4 | 5);
              } else {
                onJumpToStep(2);
                onClose();
              }
            }}
            className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
          >
            {selectedStep < 5 ? 'Next Step' : 'Start Now (Step 2: RH)'}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

interface EmbeddedTutorialSectionProps {
  onTryOnStarterPiece: (hand: 'right' | 'left' | 'both', autoOther?: boolean) => void;
  starterPieceTitle: string;
}

/** Embedded collapsible classical pedagogy tutorial card for Studio -> Left Hand Gym */
export const HandsSeparateTutorialSection: React.FC<EmbeddedTutorialSectionProps> = ({
  onTryOnStarterPiece,
  starterPieceTitle,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const current = HANDS_SEPARATE_STEPS[activeIdx] ?? HANDS_SEPARATE_STEPS[0];

  return (
    <section
      aria-label="Hands one-by-one tutorial guide"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
      >
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Step-by-Step Classical Method · 5-Step Bridge
          </div>
          <h2 className="mt-0.5 font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            How to Practice Both Hands One by One (Without Overwhelm)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Isolate Right Hand, isolate Left Hand, then bridge both hands slowly measure-by-measure.
          </p>
        </div>
        {expanded ? (
          <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
          {/* 5 clickable step tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {HANDS_SEPARATE_STEPS.map((st, idx) => {
              const selected = idx === activeIdx;
              return (
                <button
                  key={st.step}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-sky-500 bg-sky-500/[0.08] text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-600 dark:text-slate-400 hover:border-sky-400'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className={selected ? 'font-bold text-sky-600 dark:text-sky-400' : ''}>
                      Step {st.step}
                    </span>
                    <span className="text-slate-400">{st.duration}</span>
                  </div>
                  <div className="mt-0.5 text-xs font-bold">{st.shortTitle}</div>
                </button>
              );
            })}
          </div>

          {/* Focused Step Detail + Direct Practice Launchers */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-600 dark:text-sky-400">
                <HandIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Step {current.step}: {current.title}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {current.summary}
              </p>
              <ul className="space-y-1 pt-0.5">
                {current.checklist.map((item, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400"
                  >
                    <CheckCircle2
                      className="h-3.5 w-3.5 mt-0.5 text-emerald-500 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col items-stretch gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onTryOnStarterPiece(
                    current.step === 2
                      ? 'right'
                      : current.step === 3
                        ? 'left'
                        : 'both',
                    current.step === 3
                  )
                }
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 px-4 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Try Step {current.step} on {starterPieceTitle}
              </button>
              <button
                type="button"
                onClick={() => setActiveIdx((i) => (i + 1) % HANDS_SEPARATE_STEPS.length)}
                className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                Next Tip ({((activeIdx + 1) % 5) + 1}/5)
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
