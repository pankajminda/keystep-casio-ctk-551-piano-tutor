import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  ChevronRight,
  Eye,
  GraduationCap,
  Headphones,
  HelpCircle,
  Layers,
  Music2,
  Play,
  Sliders,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  getTrinityPiecesByGrade,
  getTrinityTechnicalByGrade,
  TRINITY_GRADES,
} from '../../data/trinitySyllabus';
import {
  CalibrationProfile,
  LearnerStore,
  Lesson,
  TrinityGradeId,
  TrinityMockResult,
} from '../../types/music';
import { TrinityAuralTrainer } from './TrinityAuralTrainer';
import { TrinityChordFlashDrill } from './TrinityChordFlashDrill';
import { TrinityImprovisationStudio } from './TrinityImprovisationStudio';
import { TrinityKnowledgeQuiz } from './TrinityKnowledgeQuiz';
import { TrinityMockExam } from './TrinityMockExam';
import { TrinitySightReadingSim } from './TrinitySightReadingSim';

export interface TrinityHubFocus {
  grade?: TrinityGradeId;
  section?: 'repertoire' | 'technical' | 'supporting' | 'mock';
  supportingTab?: 'sight-reading' | 'aural' | 'improvisation' | 'knowledge';
  openChordDrill?: boolean;
  nonce: number;
}

interface TrinityExamHubProps {
  store: LearnerStore;
  calibration: CalibrationProfile;
  initialFocus?: TrinityHubFocus | null;
  onStartLesson: (lesson: Lesson) => void;
  onRecordTrinityScore: (
    grade: TrinityGradeId,
    category: 'chordDrillBest' | 'sightReadingBest' | 'auralBest' | 'knowledgeBest',
    score: number
  ) => void;
  onRecordMockExam: (result: TrinityMockResult) => void;
}

type HubSection = 'repertoire' | 'technical' | 'supporting' | 'mock';
type SupportingTab = 'sight-reading' | 'aural' | 'improvisation' | 'knowledge';

export const TrinityExamHub: React.FC<TrinityExamHubProps> = ({
  store,
  calibration,
  initialFocus,
  onStartLesson,
  onRecordTrinityScore,
  onRecordMockExam,
}) => {
  const [selectedGrade, setSelectedGrade] = useState<TrinityGradeId>(
    initialFocus?.grade ?? 'initial'
  );
  const [section, setSection] = useState<HubSection>(initialFocus?.section ?? 'repertoire');
  const [supportingTab, setSupportingTab] = useState<SupportingTab>(
    initialFocus?.supportingTab ?? 'sight-reading'
  );
  const [showChordDrill, setShowChordDrill] = useState<boolean>(
    Boolean(initialFocus?.openChordDrill)
  );

  useEffect(() => {
    if (!initialFocus) return;
    if (initialFocus.grade) setSelectedGrade(initialFocus.grade);
    if (initialFocus.section) setSection(initialFocus.section);
    if (initialFocus.supportingTab) setSupportingTab(initialFocus.supportingTab);
    setShowChordDrill(Boolean(initialFocus.openChordDrill));
  }, [initialFocus?.nonce]);

  const gradeMeta = useMemo(
    () => TRINITY_GRADES.find((g) => g.id === selectedGrade) ?? TRINITY_GRADES[0],
    [selectedGrade]
  );
  const pieces = useMemo(() => getTrinityPiecesByGrade(selectedGrade), [selectedGrade]);
  const technicals = useMemo(() => getTrinityTechnicalByGrade(selectedGrade), [selectedGrade]);

  const completedPiecesCount = pieces.filter((p) => store.progress[p.id]?.completed).length;
  const trin = store.trinity;
  const bestChord = trin?.chordDrillBest[selectedGrade];
  const bestSight = trin?.sightReadingBest[selectedGrade];
  const bestAural = trin?.auralBest[selectedGrade];
  const bestKnowledge = trin?.knowledgeBest[selectedGrade];
  const bestMock = trin?.mockExamBest[selectedGrade];

  return (
    <div className="space-y-6">
      {/* Focused Grade Header & Selector */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-medium text-sky-600 dark:text-sky-400">
                <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                Trinity College London Style
              </span>
              <span aria-hidden="true">·</span>
              <span>Electronic Keyboard Syllabus</span>
              <span aria-hidden="true">·</span>
              <span>Casio CTK-551 Mapped</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance text-slate-900 dark:text-white">
              {gradeMeta.title} Exam Studio
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              {gradeMeta.subtitle}
            </p>
          </div>

          {/* Quiet Exam Readiness Summary (zero pills, clean tabular text) */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 dark:text-slate-400 lg:border-l lg:border-slate-200 dark:lg:border-slate-800 lg:pl-6">
            <div>
              <div className="text-slate-500 dark:text-slate-400">Pieces</div>
              <div className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white">
                {completedPiecesCount} / {pieces.length}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Chords</div>
              <div className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white">
                {bestChord !== undefined ? `${bestChord}%` : '—'}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Mock Exam</div>
              <div className="font-mono tabular-nums text-base font-bold text-emerald-600 dark:text-emerald-400">
                {bestMock ? `${bestMock.totalScore}/100` : '—'}
              </div>
            </div>
          </div>
        </div>

        {/* Grade Segmented Switcher (Initial -> Grade 5) */}
        <div
          className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-xl bg-slate-100 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 p-1"
          role="tablist"
          aria-label="Trinity Keyboard Grade"
        >
          {TRINITY_GRADES.map((g) => {
            const active = selectedGrade === g.id;
            return (
              <button
                key={g.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedGrade(g.id)}
                className={`flex-1 min-w-[82px] min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {g.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Grade Syllabus Quick Facts */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span>
            <strong className="text-slate-700 dark:text-slate-300">Keys:</strong>{' '}
            {gradeMeta.keySignatures.join(', ')}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-slate-700 dark:text-slate-300">Chords:</strong>{' '}
            {gradeMeta.chordFocus}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            <strong className="font-sans text-slate-700 dark:text-slate-300">Tempo:</strong>{' '}
            {gradeMeta.tempoRange}
          </span>
        </div>
      </section>

      {/* 4 Primary Exam Section Tabs */}
      <nav
        aria-label="Trinity exam sections"
        className="flex items-center gap-6 overflow-x-auto no-scrollbar border-b border-slate-200 dark:border-slate-800"
      >
        {(
          [
            { id: 'repertoire', label: 'Pieces & Panel Setup', icon: Music2 },
            { id: 'technical', label: 'Technical Work', icon: Sliders },
            { id: 'supporting', label: 'Supporting Tests', icon: BookOpen },
            { id: 'mock', label: 'Mock Exam (100 Marks)', icon: Award },
          ] as { id: HubSection; label: string; icon: typeof Music2 }[]
        ).map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`inline-flex items-center gap-2 pb-3 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'border-sky-500 text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 text-sky-500" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* SECTION 1: REPERTOIRE PIECES & CASIO CTK-551 PANEL REGISTRATION */}
      {section === 'repertoire' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {gradeMeta.title} Practice Programme (3 Pieces · 66 Marks)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Original Trinity-style pieces with Casio CTK-551 voice, rhythm, and live Intro / Fill-In / Ending cues.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {pieces.map((piece) => {
              const prog = store.progress[piece.id];
              const setup = piece.trinitySetup;
              return (
                <article
                  key={piece.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{piece.keySignature ?? 'C Major'}</span>
                        <span className="font-mono tabular-nums">
                          {piece.timeSignature[0]}/{piece.timeSignature[1]} · {piece.tempoBpm} BPM
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
                        {piece.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {piece.description}
                      </p>
                    </div>

                    {/* Casio CTK-551 Registration Pre-Flight Checklist */}
                    {setup && (
                      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          Keyboard Setup (CTK-551)
                        </div>
                        <div className="text-slate-600 dark:text-slate-400">
                          Voice: <span className="text-slate-900 dark:text-slate-100">{setup.voice}</span>{' '}
                          <span className="font-mono text-sky-600 dark:text-sky-400">({setup.ctkToneCode})</span>
                        </div>
                        <div className="text-slate-600 dark:text-slate-400">
                          Style: <span className="text-slate-900 dark:text-slate-100">{setup.rhythmStyle}</span>{' '}
                          <span className="font-mono text-sky-600 dark:text-sky-400">({setup.ctkRhythmCode})</span>
                        </div>
                        <div className="text-slate-600 dark:text-slate-400">
                          Accomp: <span className="text-slate-900 dark:text-slate-100">{setup.accompMode}</span>
                        </div>
                        {setup.panelCues && setup.panelCues.length > 0 && (
                          <div className="pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                            Cues: {setup.panelCues.join(' · ')}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {prog?.completed ? (
                        <>
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`h-3.5 w-3.5 ${
                                s <= prog.stars
                                  ? 'text-amber-400 fill-amber-400'
                                  : 'text-slate-300 dark:text-slate-700'
                              }`}
                              aria-hidden="true"
                            />
                          ))}
                          <span className="ml-1">{prog.bestAccuracy}%</span>
                        </>
                      ) : (
                        <span>Not practiced yet</span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onStartLesson(piece)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      Practice Piece
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 2: TECHNICAL WORK (Keyboard Exercise + Scales + Live Chord Flash Drill) */}
      {section === 'technical' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {technicals.map((item) => {
              const prog = store.progress[item.id];
              const isExercise = item.trinitySetup?.category === 'keyboard-exercise';
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-sky-600 dark:text-sky-400">
                      {isExercise
                        ? 'Keyboard Exercise · Accompaniment OFF · Piano Voice'
                        : 'Graded Scale Trainer · Thumb-Under Fingering'}
                    </div>
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {item.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {prog?.completed
                        ? `Best: ${prog.bestAccuracy}%`
                        : `${item.tempoBpm} BPM · Ready`}
                    </span>
                    <button
                      type="button"
                      onClick={() => onStartLesson(item)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      Launch in Studio
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive Chord Knowledge Flash Drill */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Chord Knowledge Flash Drill ({gradeMeta.shortLabel})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Play each required chord cleanly in the left-hand accompaniment zone using Touch, Mic, or MIDI.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowChordDrill((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
                {showChordDrill ? 'Hide Flash Drill' : 'Open Live Chord Drill'}
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {showChordDrill && (
              <TrinityChordFlashDrill
                grade={selectedGrade}
                calibration={calibration}
                onScoreRecorded={(pct) =>
                  onRecordTrinityScore(selectedGrade, 'chordDrillBest', pct)
                }
              />
            )}
          </div>
        </div>
      )}

      {/* SECTION 3: SUPPORTING TESTS (Sight Reading, Aural, Improvisation, Musical Knowledge) */}
      {section === 'supporting' && (
        <div className="space-y-5">
          <div
            className="flex flex-wrap items-center gap-2"
            role="tablist"
            aria-label="Trinity Supporting Test Modules"
          >
            {(
              [
                {
                  id: 'sight-reading',
                  label: 'Sight Reading (30s)',
                  icon: Eye,
                  best: bestSight !== undefined ? `${bestSight}/10` : null,
                },
                {
                  id: 'aural',
                  label: 'Aural Ear Training',
                  icon: Headphones,
                  best: bestAural !== undefined ? `${bestAural}/10` : null,
                },
                {
                  id: 'improvisation',
                  label: 'Improvisation Studio',
                  icon: Sparkles,
                  best: null,
                },
                {
                  id: 'knowledge',
                  label: 'Musical Knowledge',
                  icon: HelpCircle,
                  best: bestKnowledge !== undefined ? `${bestKnowledge}/10` : null,
                },
              ] as { id: SupportingTab; label: string; icon: typeof Eye; best: string | null }[]
            ).map((t) => {
              const Icon = t.icon;
              const active = supportingTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSupportingTab(t.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'border-sky-500 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.label}</span>
                  {t.best && (
                    <span className="font-mono tabular-nums opacity-75">· {t.best}</span>
                  )}
                </button>
              );
            })}
          </div>

          {supportingTab === 'sight-reading' && (
            <TrinitySightReadingSim
              grade={selectedGrade}
              calibration={calibration}
              onScoreRecorded={(score) =>
                onRecordTrinityScore(selectedGrade, 'sightReadingBest', score)
              }
            />
          )}

          {supportingTab === 'aural' && (
            <TrinityAuralTrainer
              grade={selectedGrade}
              onScoreRecorded={(score) =>
                onRecordTrinityScore(selectedGrade, 'auralBest', score)
              }
            />
          )}

          {supportingTab === 'improvisation' && (
            <TrinityImprovisationStudio grade={selectedGrade} />
          )}

          {supportingTab === 'knowledge' && (
            <TrinityKnowledgeQuiz
              grade={selectedGrade}
              onScoreRecorded={(score) =>
                onRecordTrinityScore(selectedGrade, 'knowledgeBest', score)
              }
            />
          )}
        </div>
      )}

      {/* SECTION 4: 100-MARK MOCK EXAM SIMULATOR */}
      {section === 'mock' && (
        <TrinityMockExam
          grade={selectedGrade}
          store={store}
          calibration={calibration}
          onLaunchExamLesson={onStartLesson}
          onSaveMockResult={onRecordMockExam}
        />
      )}
    </div>
  );
};
