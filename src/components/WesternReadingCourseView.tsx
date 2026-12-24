import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Cable,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { pianoSynth } from '../audio/pianoSynth';
import {
  StaffClef,
  WESTERN_READING_COURSE,
  WesternCourseStaffNote,
} from '../data/sheetMusicPrimer';
import { useMidi } from '../hooks/useMidi';
import { MidiNoteOnEvent } from '../types/music';
import {
  getAccidental,
  getWhiteUnitRange,
  midiToDiatonicStep,
  midiToNoteName,
} from '../utils/musicTheory';
import { CasioKeyboard } from './CasioKeyboard';

const COMPLETED_WESTERN_KEY = 'keystep_western_reading_course_v1';

function loadCompletedWestern(): string[] {
  try {
    const raw = localStorage.getItem(COMPLETED_WESTERN_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string');
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

function saveCompletedWestern(ids: string[]): void {
  try {
    localStorage.setItem(COMPLETED_WESTERN_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

const LINE_GAP = 12;
const HALF_GAP = LINE_GAP / 2;

function getY(midi: number, clef: StaffClef, topY: number, preferFlat = false): number {
  const step = midiToDiatonicStep(midi, preferFlat);
  return clef === 'treble' ? topY + (38 - step) * HALF_GAP : topY + (26 - step) * HALF_GAP;
}

function getLedgers(midi: number, clef: StaffClef, topY: number, preferFlat = false): number[] {
  const step = midiToDiatonicStep(midi, preferFlat);
  const ys: number[] = [];
  if (clef === 'treble') {
    for (let s = 28; s >= step; s -= 2) ys.push(topY + (38 - s) * HALF_GAP);
    for (let s = 40; s <= step; s += 2) ys.push(topY + (38 - s) * HALF_GAP);
  } else {
    for (let s = 28; s <= step; s += 2) ys.push(topY + (26 - s) * HALF_GAP);
    for (let s = 16; s >= step; s -= 2) ys.push(topY + (26 - s) * HALF_GAP);
  }
  return ys;
}

interface WesternReadingCourseViewProps {
  onOpenPhraseTrainer?: () => void;
}

export const WesternReadingCourseView: React.FC<WesternReadingCourseViewProps> = ({
  onOpenPhraseTrainer,
}) => {
  const [completedIds, setCompletedIds] = useState<string[]>(() => loadCompletedWestern());
  const [lessonIdx, setLessonIdx] = useState(0);
  const [stepPos, setStepPos] = useState(0);
  const [showKeyLabels, setShowKeyLabels] = useState(true);
  const [pressedMidis, setPressedMidis] = useState<number[]>([]);
  const [mobileSyllabusOpen, setMobileSyllabusOpen] = useState(false);
  const [stageHighlight, setStageHighlight] = useState(false);
  const [feedback, setFeedback] = useState<string>(
    'Play each highlighted note (or chord) on USB-MIDI or the keyboard below to master this lesson.'
  );
  const hitInStepRef = useRef<Set<number>>(new Set());
  const timersRef = useRef<number[]>([]);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const lesson = WESTERN_READING_COURSE[lessonIdx] ?? WESTERN_READING_COURSE[0];
  const isLessonComplete = stepPos >= lesson.checkpointSequence.length;

  const stopAudio = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => () => stopAudio(), [stopAudio]);

  const selectLesson = (idx: number) => {
    stopAudio();
    setLessonIdx(idx);
    setStepPos(0);
    setMobileSyllabusOpen(false);
    setStageHighlight(true);
    window.setTimeout(() => setStageHighlight(false), 650);
    hitInStepRef.current.clear();
    setFeedback(
      `Lesson ${WESTERN_READING_COURSE[idx].number}: Play the checkpoint notes in order to unlock mastery.`
    );
    window.requestAnimationFrame(() => {
      stageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const playExampleSequence = () => {
    stopAudio();
    let delay = 0;
    lesson.exampleNotes.forEach((item: WesternCourseStaffNote) => {
      const durBeats = item.durationBeats ?? 1;
      const stepMs = Math.max(220, durBeats * 460);
      const t = window.setTimeout(() => {
        const notes = item.chordMidis ?? [item.midi];
        notes.forEach((m) => pianoSynth.playNote(m, (stepMs / 1000) * 0.92, 0.78));
      }, delay);
      timersRef.current.push(t);
      delay += stepMs;
    });
  };

  const stateRef = useRef({ lesson, stepPos, completedIds });
  stateRef.current = { lesson, stepPos, completedIds };

  const evaluatePlayedMidi = useCallback((midi: number, fromMidi = false) => {
    if (!fromMidi) pianoSynth.playNote(midi, 0.58, 0.8);
    const st = stateRef.current;
    const targetStep = st.lesson.checkpointSequence[st.stepPos];
    if (!targetStep) return;

    if (targetStep.midis.includes(midi)) {
      hitInStepRef.current.add(midi);
      const allHit = targetStep.midis.every((m) => hitInStepRef.current.has(m));
      if (allHit) {
        hitInStepRef.current.clear();
        const nextPos = st.stepPos + 1;
        setStepPos(nextPos);
        if (nextPos >= st.lesson.checkpointSequence.length) {
          setFeedback(`Lesson ${st.lesson.number} Mastered! Move to the next reading skill.`);
          if (!st.completedIds.includes(st.lesson.id)) {
            const updated = [...st.completedIds, st.lesson.id];
            setCompletedIds(updated);
            saveCompletedWestern(updated);
          }
        } else {
          const nxt = st.lesson.checkpointSequence[nextPos];
          setFeedback(`Clean! Next → ${nxt.hint}`);
        }
      } else {
        const missing = targetStep.midis
          .filter((m) => !hitInStepRef.current.has(m))
          .map((m) => midiToNoteName(m, targetStep.preferFlat))
          .join(' + ');
        setFeedback(`Locked ${midiToNoteName(midi)} — add ${missing} to complete the chord!`);
      }
    } else {
      const primary = targetStep.midis[0];
      const dir = primary > midi ? 'higher (right)' : 'lower (left)';
      setFeedback(
        `Played ${midiToNoteName(midi)} — target is ${dir}. Hint: ${targetStep.hint}`
      );
    }
  }, []);

  const handleMidiOn = useCallback(
    (ev: MidiNoteOnEvent) => evaluatePlayedMidi(ev.midi, true),
    [evaluatePlayedMidi]
  );
  const midiSub = useMemo(() => ({ onNoteOn: handleMidiOn }), [handleMidiOn]);
  const { midiState, connectMidi } = useMidi(midiSub);

  const keyboardRange = useMemo<[number, number]>(() => {
    const allMidis: number[] = [];
    lesson.checkpointSequence.forEach((s) => allMidis.push(...s.midis));
    lesson.exampleNotes.forEach((n) => allMidis.push(...(n.chordMidis ?? [n.midi])));
    return getWhiteUnitRange(Math.min(...allMidis), Math.max(...allMidis));
  }, [lesson]);

  // Render clean SVG staff showing this lesson's visual musical example
  const renderExampleStaff = () => {
    const hasBass = lesson.exampleNotes.some((n) => n.clef === 'bass');
    const hasTreble = lesson.exampleNotes.some((n) => n.clef === 'treble');
    const isGrand = hasBass && hasTreble;
    const trebleTop = 44;
    const bassTop = isGrand ? 148 : 44;
    const svgW = Math.max(520, 110 + lesson.exampleNotes.length * 76);
    const svgH = isGrand ? 240 : 146;

    return (
      <div className="w-full overflow-x-auto studio-scroll">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[460px] h-auto select-none">
          {isGrand && (
            <path
              d={`M 18 ${trebleTop} C 8 ${trebleTop + 24}, 8 ${(trebleTop + bassTop + 48) / 2 - 10}, 15 ${(trebleTop + bassTop + 48) / 2} C 8 ${(trebleTop + bassTop + 48) / 2 + 10}, 8 ${bassTop + 24}, 18 ${bassTop + 48}`}
              fill="none"
              className="stroke-slate-500 dark:stroke-slate-400"
              strokeWidth="2.2"
            />
          )}
          {(hasTreble || !hasBass) && (
            <g>
              {[0, 1, 2, 3, 4].map((i) => (
                <line
                  key={`et-${i}`}
                  x1="24"
                  y1={trebleTop + i * LINE_GAP}
                  x2={svgW - 18}
                  y2={trebleTop + i * LINE_GAP}
                  className="stroke-slate-300 dark:stroke-slate-700"
                  strokeWidth="1.2"
                />
              ))}
              <text x="32" y={trebleTop + 42} fontSize="58" fontFamily="serif" className="fill-slate-800 dark:fill-slate-100">
                𝄞
              </text>
            </g>
          )}
          {hasBass && (
            <g>
              {[0, 1, 2, 3, 4].map((i) => (
                <line
                  key={`eb-${i}`}
                  x1="24"
                  y1={bassTop + i * LINE_GAP}
                  x2={svgW - 18}
                  y2={bassTop + i * LINE_GAP}
                  className="stroke-slate-300 dark:stroke-slate-700"
                  strokeWidth="1.2"
                />
              ))}
              <text x="34" y={bassTop + 40} fontSize="46" fontFamily="serif" className="fill-slate-800 dark:fill-slate-100">
                𝄢
              </text>
            </g>
          )}

          {lesson.exampleNotes.map((item, idx) => {
            const x = 104 + idx * 72;
            const topY = item.clef === 'treble' ? trebleTop : bassTop;
            const notes = item.chordMidis ?? [item.midi];
            const isHollow = (item.durationBeats ?? 1) >= 2;
            const isWhole = (item.durationBeats ?? 1) >= 4;

            return (
              <g
                key={`${lesson.id}-ex-${idx}`}
                onClick={() => notes.forEach((m) => pianoSynth.playNote(m, 0.7, 0.8))}
                className="cursor-pointer"
              >
                {notes.map((m) => {
                  const y = getY(m, item.clef, topY, item.preferFlat);
                  const lgs = getLedgers(m, item.clef, topY, item.preferFlat);
                  const acc = getAccidental(m, item.preferFlat);
                  return (
                    <g key={m}>
                      {lgs.map((ly) => (
                        <line
                          key={ly}
                          x1={x - 13}
                          y1={ly}
                          x2={x + 13}
                          y2={ly}
                          className="stroke-slate-500 dark:stroke-slate-400"
                          strokeWidth="1.5"
                        />
                      ))}
                      {acc && (
                        <text x={x - 19} y={y + 5} fontSize="16" className="fill-sky-600 dark:fill-sky-400 font-bold">
                          {acc === 'sharp' ? '♯' : '♭'}
                        </text>
                      )}
                      {!isWhole && (
                        <line
                          x1={x + 6.5}
                          y1={y}
                          x2={x + 6.5}
                          y2={y - 28}
                          className="stroke-slate-800 dark:stroke-slate-200"
                          strokeWidth="1.6"
                        />
                      )}
                      <ellipse
                        cx={x}
                        cy={y}
                        rx="7"
                        ry="5.2"
                        transform={`rotate(-18 ${x} ${y})`}
                        className={
                          isHollow
                            ? 'fill-none stroke-sky-600 dark:stroke-sky-400'
                            : 'fill-sky-600 dark:fill-sky-400'
                        }
                        strokeWidth={isHollow ? '2.2' : '0'}
                      />
                    </g>
                  );
                })}
                {item.label && (
                  <text
                    x={x}
                    y={(item.clef === 'bass' ? bassTop : trebleTop) + 74}
                    textAnchor="middle"
                    className="font-mono text-[10px] font-semibold fill-slate-600 dark:fill-slate-400"
                  >
                    {item.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 12-Lesson Syllabus Sidebar (Collapsible on Mobile so Active Lesson is immediately visible) */}
      <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <button
          type="button"
          onClick={() => setMobileSyllabusOpen((v) => !v)}
          className="w-full px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-left lg:cursor-default cursor-pointer"
          aria-expanded={mobileSyllabusOpen}
        >
          <div>
            <span className="text-xs font-bold text-slate-900 dark:text-white block">
              Zero-to-Fluent Syllabus
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 lg:hidden">
              Active: {lesson.number < 10 ? `0${lesson.number}` : lesson.number}. {lesson.title}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono text-xs tabular-nums text-sky-600 dark:text-sky-400">
              {completedIds.length}/{WESTERN_READING_COURSE.length} Mastered
            </span>
            <ChevronDown
              className={`h-4 w-4 text-slate-500 transition-transform lg:hidden ${
                mobileSyllabusOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </div>
        </button>
        <div
          className={`${
            mobileSyllabusOpen ? 'block' : 'hidden'
          } lg:block divide-y divide-slate-200 dark:divide-slate-800 max-h-[620px] overflow-y-auto studio-scroll`}
        >
          {WESTERN_READING_COURSE.map((l, idx) => {
            const active = idx === lessonIdx;
            const done = completedIds.includes(l.id);
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => selectLesson(idx)}
                className={`w-full text-left px-4 py-3 flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-500/10 border-l-2 border-l-sky-500 text-slate-900 dark:text-white'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                      {l.number < 10 ? `0${l.number}` : l.number}.
                    </span>
                    <span>{l.tier}</span>
                  </div>
                  <div className="text-xs sm:text-sm font-semibold leading-snug mt-0.5">
                    {l.title}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {done && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-label="Completed" />
                  )}
                  <ChevronRight
                    className={`h-4 w-4 ${
                      active ? 'text-sky-500' : 'text-slate-400 dark:text-slate-600'
                    }`}
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Active Lesson Stage */}
      <div
        ref={stageRef}
        className={`lg:col-span-8 rounded-2xl border bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5 transition-all scroll-mt-4 ${
          stageHighlight
            ? 'border-sky-500 ring-2 ring-sky-500/30'
            : 'border-slate-200 dark:border-slate-800'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono font-semibold text-sky-600 dark:text-sky-400">
                Lesson {lesson.number} of {WESTERN_READING_COURSE.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>{lesson.tier}</span>
            </div>
            <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
              {lesson.title}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{lesson.subtitle}</p>
          </div>

          <button
            type="button"
            onClick={playExampleSequence}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer shrink-0"
          >
            <Volume2 className="h-4 w-4" />
            Hear Visual Example
          </button>
        </div>

        {/* Concept + Pro Reading Rule */}
        <div className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <p>{lesson.coreInsight}</p>
          <p className="text-xs text-sky-800 dark:text-sky-200 bg-sky-500/10 rounded-xl px-3.5 py-2.5">
            <strong>Sight-Reader’s Rule:</strong> {lesson.proRule}
          </p>
        </div>

        {/* Interactive Clickable Staff Example */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-3 space-y-1">
          <div className="text-[11px] text-slate-500 dark:text-slate-400 px-1">
            Tap any note or chord on the staff to hear it
          </div>
          {renderExampleStaff()}
        </div>

        {/* Live Playable Checkpoint */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              Live Checkpoint · {lesson.checkpointPrompt}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {!midiState.hasHardwareDevice && midiState.supported && (
                <button
                  type="button"
                  onClick={() => void connectMidi()}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  <Cable className="h-3.5 w-3.5" />
                  Connect MIDI
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setStepPos(0);
                  hitInStepRef.current.clear();
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={() => setShowKeyLabels((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400 cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" />
                {showKeyLabels ? 'Hide Keys' : 'Show Keys'}
              </button>
            </div>
          </div>

          {/* Step-by-Step Checkpoint Chips */}
          <div className="flex flex-wrap items-center gap-2">
            {lesson.checkpointSequence.map((s, idx) => {
              const done = idx < stepPos;
              const current = idx === stepPos;
              const label = s.midis.map((m) => midiToNoteName(m, s.preferFlat)).join('+');
              return (
                <button
                  key={`${lesson.id}-step-${idx}`}
                  type="button"
                  onClick={() => s.midis.forEach((m) => pianoSynth.playNote(m, 0.55, 0.78))}
                  className={`min-h-[34px] px-3 rounded-lg border font-mono text-xs font-bold transition-colors cursor-pointer ${
                    done
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : current
                        ? 'border-sky-500 bg-sky-600 text-white shadow-xs'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div
            className={`text-xs font-medium flex flex-wrap items-center justify-between gap-3 ${
              isLessonComplete
                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            <span>{feedback}</span>
            {isLessonComplete && (
              <div className="flex items-center gap-2">
                {lessonIdx + 1 < WESTERN_READING_COURSE.length ? (
                  <button
                    type="button"
                    onClick={() => selectLesson(lessonIdx + 1)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                  >
                    Next Lesson
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  onOpenPhraseTrainer && (
                    <button
                      type="button"
                      onClick={onOpenPhraseTrainer}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
                    >
                      Try 4-Bar Sight-Reading
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )
                )}
              </div>
            )}
          </div>

          <div className="h-32 sm:h-36">
            <CasioKeyboard
              viewRange={keyboardRange}
              targetNotes={[]}
              matchedMidis={midiState.heldMidis}
              detectedMidi={null}
              isWrongPitch={false}
              pressedMidis={pressedMidis}
              showNoteNames={showKeyLabels}
              onKeyPress={(midi) => {
                setPressedMidis([midi]);
                evaluatePlayedMidi(midi, false);
              }}
              onKeyRelease={() => setPressedMidis([])}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
