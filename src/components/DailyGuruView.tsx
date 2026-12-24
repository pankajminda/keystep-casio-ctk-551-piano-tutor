import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Circle,
  Ear,
  Play,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { CURRICULUM_STAGES, LESSONS } from '../data/curriculum';
import {
  generateAlankarLesson,
  INDIAN_CURRICULUM_STAGES,
  INDIAN_LESSONS,
} from '../data/indianCurriculum';
import { HandFilter, LearnerStore, LearningStyle, Lesson } from '../types/music';
import { getLocalDateKey } from '../utils/storage';

export interface StageExamCertification {
  stageId: number;
  style: LearningStyle;
  band: 'Distinction' | 'Merit' | 'Pass';
  accuracy: number;
  passedAt: string;
}

const DAILY_BLOCKS_KEY = 'keystep_guru_daily_blocks_v1';
const EXAM_CERTS_KEY = 'keystep_guru_exam_certs_v1';

export function loadStageExamCerts(): Record<string, StageExamCertification> {
  try {
    const raw = localStorage.getItem(EXAM_CERTS_KEY);
    if (raw) return JSON.parse(raw) as Record<string, StageExamCertification>;
  } catch {
    // ignore storage errors
  }
  return {};
}

export function saveStageExamCert(cert: StageExamCertification): Record<string, StageExamCertification> {
  const existing = loadStageExamCerts();
  const key = `${cert.style}-s${cert.stageId}`;
  const prev = existing[key];
  if (!prev || cert.accuracy >= prev.accuracy) {
    existing[key] = cert;
    try {
      localStorage.setItem(EXAM_CERTS_KEY, JSON.stringify(existing));
    } catch {
      // ignore storage errors
    }
  }
  return existing;
}

function loadCompletedDailyBlocks(dateKey: string, style: LearningStyle): string[] {
  try {
    const raw = localStorage.getItem(DAILY_BLOCKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Record<string, string[]>;
    return parsed[`${dateKey}:${style}`] ?? [];
  } catch {
    return [];
  }
}

function toggleDailyBlock(dateKey: string, style: LearningStyle, blockId: string): string[] {
  let all: Record<string, string[]> = {};
  try {
    const raw = localStorage.getItem(DAILY_BLOCKS_KEY);
    if (raw) all = JSON.parse(raw) as Record<string, string[]>;
  } catch {
    all = {};
  }
  const key = `${dateKey}:${style}`;
  const cur = new Set(all[key] ?? []);
  if (cur.has(blockId)) cur.delete(blockId);
  else cur.add(blockId);
  const next = Array.from(cur);
  all[key] = next;
  try {
    localStorage.setItem(DAILY_BLOCKS_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
  return next;
}

interface DailyGuruViewProps {
  learningStyle: LearningStyle;
  store: LearnerStore;
  onStartLesson: (
    lesson: Lesson,
    options?: {
      initialHandFilter?: HandFilter;
      initialAutoPlayOtherHand?: boolean;
      examMode?: boolean;
    }
  ) => void;
  onOpenEarStudio: () => void;
  onOpenPostureClinic: () => void;
  onOpenTheoryLab: () => void;
}

export const DailyGuruView: React.FC<DailyGuruViewProps> = ({
  learningStyle,
  store,
  onStartLesson,
  onOpenEarStudio,
  onOpenPostureClinic,
  onOpenTheoryLab,
}) => {
  const isIndian = learningStyle === 'indian';
  const todayKey = getLocalDateKey();
  const [doneBlocks, setDoneBlocks] = useState<string[]>(() =>
    loadCompletedDailyBlocks(todayKey, learningStyle)
  );
  const certs = useMemo(() => loadStageExamCerts(), []);

  const lessonsPool = isIndian ? INDIAN_LESSONS : LESSONS;
  const stagesPool = isIndian ? INDIAN_CURRICULUM_STAGES : CURRICULUM_STAGES.slice(0, 7);

  // Pick personalized next incomplete lesson & weakest practiced lesson
  const nextRepertoire = useMemo(() => {
    return (
      lessonsPool.find((l) => !store.progress[l.id]?.completed) ??
      lessonsPool[lessonsPool.length - 1]
    );
  }, [lessonsPool, store.progress]);

  const weakSpotLesson = useMemo(() => {
    const practiced = lessonsPool
      .map((l) => ({ lesson: l, prog: store.progress[l.id] }))
      .filter((x) => x.prog && (x.prog.trickyMeasures.length > 0 || x.prog.bestAccuracy < 90))
      .sort((a, b) => (a.prog?.bestAccuracy ?? 100) - (b.prog?.bestAccuracy ?? 100));
    return practiced[0] ?? null;
  }, [lessonsPool, store.progress]);

  const warmupLesson = useMemo(() => {
    if (isIndian) {
      return (
        INDIAN_LESSONS.find((l) => l.id === 'ind-s1-kali1-black-key-fingering') ??
        INDIAN_LESSONS[0]
      );
    }
    return (
      LESSONS.find((l) => l.id === 'fingering-spider-and-shifts') ??
      LESSONS.find((l) => l.id === 'note-lengths-whole-to-eighth') ??
      LESSONS[0]
    );
  }, [isIndian]);

  const techniqueLesson = useMemo(() => {
    if (isIndian) {
      return generateAlankarLesson({
        thaatId: 'bilawal',
        pattern: new Date().getDate() % 2 === 0 ? 'triplets' : 'doubles',
        laya: 'madhya',
        taal: 'teentaal',
        withLeftDrone: false,
      });
    }
    return (
      LESSONS.find((l) => l.id === 'fingering-thumb-under-and-over') ??
      LESSONS.find((l) => l.id === 'dynamics-staccato-legato-clinic') ??
      LESSONS[1]
    );
  }, [isIndian]);

  const markBlock = (id: string) => {
    setDoneBlocks(toggleDailyBlock(todayKey, learningStyle, id));
  };

  const blocks = [
    {
      id: 'warmup',
      minutes: '3 min',
      title: isIndian
        ? '1. Posture, Kali 1 Hand Form & Swar Warmup'
        : '1. Posture, Curved Fingers & Agility Warmup',
      detail: isIndian
        ? 'Check wrist elevation for black keys, then wake up thumb-under crossings.'
        : 'Relax shoulders and wrists, then run a slow 5-finger spider & hold check.',
      primaryLabel: 'Start Warmup',
      onPrimary: () => {
        if (!doneBlocks.includes('warmup')) markBlock('warmup');
        onStartLesson(warmupLesson);
      },
      secondaryLabel: 'Posture Clinic',
      onSecondary: onOpenPostureClinic,
    },
    {
      id: 'technique',
      minutes: '5 min',
      title: isIndian
        ? `2. Daily Alankar Palta (${techniqueLesson.indianMeta?.thaat ?? 'Bilawal'} Thaat)`
        : '2. Scale Crossings, Touch & Dynamics Drill',
      detail: isIndian
        ? 'Play evenly in Madhya Laya on Loop Mode with Tabla & Tanpura.'
        : 'Practice clean thumb-under pivots and balanced LH/RH dynamics.',
      primaryLabel: isIndian ? 'Launch Alankar' : 'Launch Technique',
      onPrimary: () => {
        if (!doneBlocks.includes('technique')) markBlock('technique');
        onStartLesson(techniqueLesson);
      },
      secondaryLabel: isIndian ? '10 Thaats & Alap' : 'Theory & Chords',
      onSecondary: onOpenTheoryLab,
    },
    {
      id: 'ear',
      minutes: '4 min',
      title: isIndian
        ? '3. Shruti Gyan · Swar Pehchan & Raag Pakad'
        : '3. Ear Training · Melodic Echo & Intervals',
      detail: isIndian
        ? 'Train your ear to recognize Komal/Shuddha swaras and Raag Pakads over Tanpura.'
        : 'Echo 3-note phrases and spot intervals by ear directly on your keyboard.',
      primaryLabel: 'Open Ear Studio',
      onPrimary: () => {
        if (!doneBlocks.includes('ear')) markBlock('ear');
        onOpenEarStudio();
      },
    },
    {
      id: 'repertoire',
      minutes: '8 min',
      title: `4. ${isIndian ? 'Bandish & Repertoire' : 'Main Song'}: ${nextRepertoire.title}`,
      detail: weakSpotLesson
        ? `Weak-spot focus: "${weakSpotLesson.lesson.title}" (${weakSpotLesson.prog?.bestAccuracy ?? 0}% best — bars ${weakSpotLesson.prog?.trickyMeasures.slice(0, 3).join(', ') || 'review'}).`
        : 'Use 3-Step Mastery: Listen first → Slow Note Wait → Full Tempo.',
      primaryLabel: 'Practice Song',
      onPrimary: () => {
        if (!doneBlocks.includes('repertoire')) markBlock('repertoire');
        onStartLesson(nextRepertoire);
      },
      secondaryLabel: weakSpotLesson ? 'Fix Weak Spot' : undefined,
      onSecondary: weakSpotLesson
        ? () => onStartLesson(weakSpotLesson.lesson)
        : undefined,
    },
  ];

  // Capstone lesson per stage for Stage Graduation Exams
  const stageCapstones = useMemo(() => {
    return stagesPool
      .map((stage) => {
        const inStage = lessonsPool.filter((l) => l.stageId === stage.id);
        const capstone = inStage[inStage.length - 1];
        if (!capstone) return null;
        const completedCount = inStage.filter((l) => store.progress[l.id]?.completed).length;
        const cert = certs[`${learningStyle}-s${stage.id}`];
        return { stage, capstone, completedCount, totalCount: inStage.length, cert };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [certs, learningStyle, lessonsPool, stagesPool, store.progress]);

  return (
    <div className="space-y-8">
      {/* Daily 20-Min Guru Session */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isIndian ? "Today's 20-Minute Guru Riyaz" : "Today's 20-Minute Guru Piano Class"}
            </h2>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
              Follow these four balanced blocks every day — structured exactly like a private in-person lesson.
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            Completed today:{' '}
            <strong className="text-emerald-600 dark:text-emerald-400">
              {doneBlocks.length} / {blocks.length}
            </strong>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {blocks.map((block) => {
            const isDone = doneBlocks.includes(block.id);
            return (
              <div
                key={block.id}
                className={`rounded-xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isDone
                    ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-300/70 dark:border-emerald-800/70'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => markBlock(block.id)}
                      className="flex items-start gap-2.5 text-left cursor-pointer"
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="h-5 w-5 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {block.title}
                        </h3>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                          {block.detail}
                        </p>
                      </div>
                    </button>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                      {block.minutes}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={block.onPrimary}
                    className="inline-flex min-h-[38px] items-center gap-1.5 px-4 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {block.id === 'ear' ? (
                      <Ear className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    {block.primaryLabel}
                  </button>
                  {block.secondaryLabel && block.onSecondary && (
                    <button
                      type="button"
                      onClick={block.onSecondary}
                      className="inline-flex min-h-[38px] items-center gap-1.5 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-sky-400 text-slate-800 dark:text-slate-100 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Target className="h-3.5 w-3.5 text-amber-500" />
                      {block.secondaryLabel}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Stage Graduation Tests (No-Hints Exam Mode) */}
      <section className="space-y-4">
        <div>
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-amber-500" aria-hidden="true" />
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Stage Graduation Exams (No-Hints Mode)
            </h2>
          </div>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Prove true mastery without training wheels: key labels hide, tempo locks in, and scoring ≥ 80% earns your Stage Certificate (Pass / Merit / Distinction).
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {stageCapstones.map(({ stage, capstone, completedCount, totalCount, cert }) => (
            <div
              key={stage.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono">
                    Stage {stage.id} · {completedCount}/{totalCount} done
                  </span>
                  {cert && (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {cert.band} ({cert.accuracy}%)
                    </span>
                  )}
                </div>
                <h3 className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                  {stage.title}
                </h3>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  Capstone: <strong className="text-slate-800 dark:text-slate-200">{capstone.title}</strong>
                </p>
              </div>

              <button
                type="button"
                onClick={() => onStartLesson(capstone, { examMode: true })}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 px-3.5 rounded-lg border border-amber-500/60 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer transition-colors"
              >
                <Award className="h-3.5 w-3.5" />
                {cert ? 'Retake Exam for Distinction' : 'Take No-Hints Exam'}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
