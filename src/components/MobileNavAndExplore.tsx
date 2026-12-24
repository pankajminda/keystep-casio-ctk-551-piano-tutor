import React, { useEffect } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Award,
  BookOpen,
  ChevronRight,
  Compass,
  Dices,
  Drum,
  Ear,
  FileMusic,
  GraduationCap,
  Hand as HandIcon,
  Keyboard,
  LayoutGrid,
  Music,
  Piano,
  Upload,
  X,
} from 'lucide-react';
import { LearningStyle } from '../types/music';
import { RiyazSubTab } from './IndianRiyazHub';

export type WesternDrillsSubTab =
  | 'guru'
  | 'ear'
  | 'theory'
  | 'posture'
  | 'rhythm'
  | 'leftHand'
  | 'drills';

interface MobileBottomNavProps {
  activeTab: 'curriculum' | 'notation' | 'trinity' | 'drills' | 'ctk551' | 'tuner';
  isIndianStyle: boolean;
  indianRaagsOnly: boolean;
  exploreOpen: boolean;
  onSelectLearn: () => void;
  onSelectPractice: () => void;
  onSelectFreePlay: () => void;
  onToggleExplore: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  isIndianStyle,
  indianRaagsOnly,
  exploreOpen,
  onSelectLearn,
  onSelectPractice,
  onSelectFreePlay,
  onToggleExplore,
}) => {
  const accentText = isIndianStyle
    ? 'text-amber-600 dark:text-amber-400'
    : 'text-sky-600 dark:text-sky-400';
  const accentBar = isIndianStyle ? 'bg-amber-500' : 'bg-sky-500';

  const isLearnActive = !exploreOpen && activeTab === 'curriculum' && !indianRaagsOnly;
  const isPracticeActive = !exploreOpen && activeTab === 'drills';
  const isFreePlayActive = !exploreOpen && activeTab === 'tuner';
  const isExploreActive =
    exploreOpen ||
    activeTab === 'notation' ||
    activeTab === 'trinity' ||
    activeTab === 'ctk551' ||
    (isIndianStyle && activeTab === 'curriculum' && indianRaagsOnly);

  const items = [
    {
      id: 'learn',
      label: 'Learn',
      icon: BookOpen,
      active: isLearnActive,
      onClick: onSelectLearn,
    },
    {
      id: 'practice',
      label: isIndianStyle ? 'Riyaz' : 'Practice',
      icon: Activity,
      active: isPracticeActive,
      onClick: onSelectPractice,
    },
    {
      id: 'freeplay',
      label: 'Free Play',
      icon: Piano,
      active: isFreePlayActive,
      onClick: onSelectFreePlay,
    },
    {
      id: 'explore',
      label: 'Explore',
      icon: LayoutGrid,
      active: isExploreActive,
      onClick: onToggleExplore,
    },
  ] as const;

  return (
    <nav
      aria-label="Mobile primary navigation"
      className="md:hidden landscape-phone:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md pb-safe"
    >
      <div className="grid grid-cols-4 h-16">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[48px] transition-colors cursor-pointer ${
                item.active
                  ? accentText
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {item.active && (
                <span
                  aria-hidden="true"
                  className={`absolute top-0 inset-x-5 h-0.5 rounded-full ${accentBar}`}
                />
              )}
              <Icon className="h-5 w-5" strokeWidth={item.active ? 2.25 : 1.85} aria-hidden="true" />
              <span className="text-[11px] font-semibold tracking-tight leading-none whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

interface MobileExploreSheetProps {
  open: boolean;
  onClose: () => void;
  learningStyle: LearningStyle;
  onSelectNotation: () => void;
  onSelectTrinity: () => void;
  onSelectIndianRaags: () => void;
  onSelectCtk551: () => void;
  onOpenSongImport: () => void;
  onSwitchStyle: (next: LearningStyle) => void;
  onSelectWesternTool: (tool: WesternDrillsSubTab) => void;
  onSelectIndianTool: (tool: RiyazSubTab) => void;
}

export const MobileExploreSheet: React.FC<MobileExploreSheetProps> = ({
  open,
  onClose,
  learningStyle,
  onSelectNotation,
  onSelectTrinity,
  onSelectIndianRaags,
  onSelectCtk551,
  onOpenSongImport,
  onSwitchStyle,
  onSelectWesternTool,
  onSelectIndianTool,
}) => {
  const isIndian = learningStyle === 'indian';

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const runAndClose = (fn: () => void) => {
    fn();
    onClose();
  };

  const primaryDestinations = isIndian
    ? [
        {
          id: 'lipi',
          title: 'Bhatkhande Lipi Academy',
          subtitle: 'Read & practice Hindustani swar notation',
          icon: FileMusic,
          tint: 'text-amber-600 dark:text-amber-400 bg-amber-500/12',
          action: onSelectNotation,
        },
        {
          id: 'raags',
          title: 'Raags & Film Classics',
          subtitle: 'Yaman, Bhupali, Bhairav, Bhajans & more',
          icon: Music,
          tint: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/12',
          action: onSelectIndianRaags,
        },
        {
          id: 'import',
          title: 'Import MIDI / MusicXML Song',
          subtitle: 'Load any .mid or .musicxml score into Studio',
          icon: Upload,
          tint: 'text-sky-600 dark:text-sky-400 bg-sky-500/12',
          action: onOpenSongImport,
        },
        {
          id: 'ctk551',
          title: 'Casio CTK-551 Setup Hub',
          subtitle: 'Keyboard tones, USB-MIDI & mic calibration',
          icon: Keyboard,
          tint: 'text-slate-700 dark:text-slate-300 bg-slate-500/12',
          action: onSelectCtk551,
        },
      ]
    : [
        {
          id: 'notation',
          title: 'Sheet Music & Sight Reading',
          subtitle: 'Interactive staff reading & note recognition',
          icon: FileMusic,
          tint: 'text-sky-600 dark:text-sky-400 bg-sky-500/12',
          action: onSelectNotation,
        },
        {
          id: 'trinity',
          title: 'Trinity Grade Exams',
          subtitle: 'Initial to Grade 3 pieces, technicals & mocks',
          icon: GraduationCap,
          tint: 'text-amber-600 dark:text-amber-400 bg-amber-500/12',
          action: onSelectTrinity,
        },
        {
          id: 'import',
          title: 'Import MIDI / MusicXML Song',
          subtitle: 'Turn your own .mid or .musicxml into a lesson',
          icon: Upload,
          tint: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/12',
          action: onOpenSongImport,
        },
        {
          id: 'ctk551',
          title: 'Casio CTK-551 Setup Hub',
          subtitle: 'Keyboard tones, USB-MIDI & mic calibration',
          icon: Keyboard,
          tint: 'text-slate-700 dark:text-slate-300 bg-slate-500/12',
          action: onSelectCtk551,
        },
      ];

  const practiceTools = isIndian
    ? [
        { id: 'daily' as const, label: 'Daily Guru', icon: Award, action: () => onSelectIndianTool('daily') },
        { id: 'alankar' as const, label: 'Alankar & AI Lab', icon: Dices, action: () => onSelectIndianTool('alankar') },
        { id: 'ear' as const, label: 'Swar & Raag Ear', icon: Ear, action: () => onSelectIndianTool('ear') },
        { id: 'theory' as const, label: '10 Thaats & Alap', icon: Compass, action: () => onSelectIndianTool('theory') },
        { id: 'taal' as const, label: 'Taal Tapper', icon: Drum, action: () => onSelectIndianTool('taal') },
        { id: 'lhDrone' as const, label: 'LH Drone Gym', icon: HandIcon, action: () => onSelectIndianTool('lhDrone') },
        { id: 'posture' as const, label: 'Posture & Touch', icon: Activity, action: () => onSelectIndianTool('posture') },
      ]
    : [
        { id: 'guru' as const, label: 'Daily Guru', icon: Award, action: () => onSelectWesternTool('guru') },
        { id: 'drills' as const, label: 'Speed & AI Drills', icon: Dices, action: () => onSelectWesternTool('drills') },
        { id: 'ear' as const, label: 'Ear Training', icon: Ear, action: () => onSelectWesternTool('ear') },
        { id: 'theory' as const, label: 'Theory & Chords', icon: Compass, action: () => onSelectWesternTool('theory') },
        { id: 'rhythm' as const, label: 'Rhythm Tapper', icon: Drum, action: () => onSelectWesternTool('rhythm') },
        { id: 'leftHand' as const, label: 'Left Hand Gym', icon: HandIcon, action: () => onSelectWesternTool('leftHand') },
        { id: 'posture' as const, label: 'Posture & Touch', icon: Activity, action: () => onSelectWesternTool('posture') },
      ];

  return (
    <div
      className="md:hidden landscape-phone:hidden fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-explore-title"
      onClick={onClose}
    >
      <div
        className="w-full max-h-[84vh] rounded-t-3xl border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle */}
        <div className="pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
        </div>

        {/* Sheet Header */}
        <div className="px-5 py-2.5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div>
            <h2
              id="mobile-explore-title"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              Explore KeyStep
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isIndian ? 'Hindustani Classical & Harmonium' : 'Western Piano & Keyboard'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close explore menu"
            className="h-10 w-10 inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="overflow-y-auto px-5 py-4 space-y-5">
          {/* Primary Destinations List (56px tappable rows) */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 overflow-hidden">
            {primaryDestinations.map((dest) => {
              const Icon = dest.icon;
              return (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => runAndClose(dest.action)}
                  className="w-full min-h-[58px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${dest.tint}`}
                    >
                      <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {dest.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {dest.subtitle}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          {/* Direct Jump to All 7 Training Tools */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
              {isIndian ? 'Riyaz & Practice Tools' : 'Training Studio Tools'}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {practiceTools.map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => runAndClose(tool.action)}
                    className="min-h-[48px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex items-center gap-2.5 text-left hover:border-sky-500 transition-colors cursor-pointer"
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isIndian
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-sky-600 dark:text-sky-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {tool.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 1-Tap Style Switcher */}
          <button
            type="button"
            onClick={() => runAndClose(() => onSwitchStyle(isIndian ? 'western' : 'indian'))}
            className="w-full min-h-[50px] px-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-800/70 flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <ArrowLeftRight className="h-4 w-4 text-slate-600 dark:text-slate-300 shrink-0" />
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                Switch to {isIndian ? 'Western Piano' : 'Hindustani Classical'}
              </span>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
};
