import React from 'react';
import { Eye, EyeOff, Volume2, Square } from 'lucide-react';
import { LessonLyricTrack } from '../data/songLyrics';

interface KaraokeLyricBarProps {
  lyricTrack: LessonLyricTrack | null;
  activeStepIdx: number;
  visible: boolean;
  onToggleVisible: () => void;
  onSelectStep: (stepIdx: number) => void;
  /** True while "Hear Phrase First" preview audio is currently playing */
  isPhrasePreviewing: boolean;
  /** Label for the current phrase (e.g. "Line 2" or "Bars 1–2") */
  phraseLabel: string;
  /** Play (or stop) just the current phrase aloud, then snap back to Wait Mode */
  onToggleHearPhrase: () => void;
  /** Auto-preview each new phrase before Wait Mode asks you to echo it back */
  autoHearPhrase: boolean;
  onToggleAutoHearPhrase: () => void;
  /** Only show call-and-response phrase helpers when in Wait Mode */
  showPhraseControls: boolean;
  /** Brief prompt shown right after a phrase preview finishes ("Your turn") */
  yourTurnPrompt: boolean;
}

export const KaraokeLyricBar: React.FC<KaraokeLyricBarProps> = ({
  lyricTrack,
  activeStepIdx,
  visible,
  onToggleVisible,
  onSelectStep,
  isPhrasePreviewing,
  phraseLabel,
  onToggleHearPhrase,
  autoHearPhrase,
  onToggleAutoHearPhrase,
  showPhraseControls,
  yourTurnPrompt,
}) => {
  const hasLyrics = Boolean(lyricTrack && lyricTrack.lines.length > 0);

  // If song has no lyrics and we're not in Wait Mode (so phrase controls aren't relevant), hide cleanly
  if (!hasLyrics && !showPhraseControls) {
    return null;
  }

  const activeLineIdx = hasLyrics ? (lyricTrack!.stepToLine.get(activeStepIdx) ?? 0) : 0;
  const activeLine = hasLyrics ? lyricTrack!.lines[activeLineIdx] : null;
  const nextLine = hasLyrics ? lyricTrack!.lines[activeLineIdx + 1] ?? null : null;

  // Resolve the active token within this line (exact step, or most recent prior token if on a tied/accompaniment step)
  let highlightedTokenStepIdx: number | null = null;
  if (activeLine) {
    for (const tok of activeLine.tokens) {
      if (tok.stepIdx === activeStepIdx) {
        highlightedTokenStepIdx = tok.stepIdx;
        break;
      }
      if (tok.stepIdx < activeStepIdx) {
        highlightedTokenStepIdx = tok.stepIdx;
      }
    }
    if (highlightedTokenStepIdx === null && activeLine.tokens.length > 0) {
      highlightedTokenStepIdx = activeLine.tokens[0].stepIdx;
    }
  }

  const nextLinePreview = nextLine
    ? nextLine.tokens
        .map((t, i) => {
          const clean = t.joinNext ? t.text.slice(0, -1) : t.text;
          const sep = t.joinNext || i === nextLine.tokens.length - 1 ? '' : ' ';
          return clean + sep;
        })
        .join('')
        .trim()
    : '';

  return (
    <div
      className="w-full border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 px-3 sm:px-4 py-1.5 landscape-phone:py-1 flex items-center justify-between gap-3"
      aria-live="polite"
    >
      {/* Left + Center: Synchronized Karaoke Lyric Line (or Call-and-Response status when instrumental) */}
      <div className="min-w-0 flex-1 flex items-center gap-3 overflow-x-auto no-scrollbar">
        {hasLyrics && visible && activeLine ? (
          <div className="flex items-baseline gap-3 min-w-0">
            <span className="hidden sm:inline font-mono tabular-nums text-[11px] font-medium text-slate-400 dark:text-slate-500 shrink-0">
              {activeLineIdx + 1}/{lyricTrack!.lines.length}
            </span>
            <div className="flex items-baseline flex-wrap sm:flex-nowrap gap-y-0.5 text-sm sm:text-[15px] landscape-phone:text-xs leading-snug tracking-[0.005em]">
              {activeLine.tokens.map((tok, idx) => {
                const isCurrent = tok.stepIdx === highlightedTokenStepIdx;
                const isPast = tok.stepIdx < activeStepIdx && !isCurrent;
                const display = tok.joinNext ? tok.text.slice(0, -1) : tok.text;
                const showHyphen = tok.joinNext && isCurrent;

                return (
                  <React.Fragment key={`${tok.stepIdx}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => onSelectStep(tok.stepIdx)}
                      title={`Jump to "${display}"`}
                      className={`cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-sm ${
                        isCurrent
                          ? isPhrasePreviewing
                            ? 'text-amber-700 dark:text-amber-300 font-bold bg-amber-500/15 px-1 underline decoration-2 decoration-amber-500 underline-offset-4'
                            : 'text-sky-700 dark:text-sky-300 font-bold bg-sky-500/12 px-1 underline decoration-2 decoration-sky-500 underline-offset-4'
                          : isPast
                            ? 'text-slate-400 dark:text-slate-500 font-normal hover:text-slate-700 dark:hover:text-slate-300'
                            : tok.isInstrumental
                              ? 'text-slate-400 dark:text-slate-500 italic'
                              : 'text-slate-800 dark:text-slate-100 font-medium hover:text-sky-600 dark:hover:text-sky-400'
                      }`}
                    >
                      {display}
                      {showHyphen ? '·' : ''}
                    </button>
                    {!tok.joinNext && idx < activeLine.tokens.length - 1 && (
                      <span className="inline-block w-1.5" aria-hidden="true" />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
            {nextLinePreview && (
              <span className="hidden lg:inline text-xs text-slate-400 dark:text-slate-500 truncate max-w-[220px] shrink-0">
                <span aria-hidden="true">·</span> Next: {nextLinePreview}
              </span>
            )}
          </div>
        ) : hasLyrics && !visible ? (
          <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
            Song words hidden
          </span>
        ) : (
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 truncate">
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
              {phraseLabel}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span className="truncate">
              {isPhrasePreviewing
                ? 'Listen to this phrase — Wait Mode starts automatically next'
                : yourTurnPrompt
                  ? 'Your turn — play that phrase back on the keys'
                  : 'Hear this phrase aloud first to lock the melody into your ear'}
            </span>
          </div>
        )}
      </div>

      {/* Right: Call-and-Response "Hear Phrase" + Auto-Hear + Words visibility controls */}
      <div className="flex items-center gap-2 shrink-0">
        {showPhraseControls && (
          <>
            {yourTurnPrompt && hasLyrics && visible && !isPhrasePreviewing && (
              <span className="hidden md:inline text-xs font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                Your turn
              </span>
            )}
            <button
              type="button"
              onClick={onToggleHearPhrase}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isPhrasePreviewing
                  ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:border-sky-500 hover:text-sky-700 dark:hover:text-sky-300'
              }`}
              title={
                isPhrasePreviewing
                  ? 'Stop phrase preview and return to Wait Mode'
                  : `Play ${phraseLabel} aloud once, then pause in Wait Mode for you to echo it back`
              }
            >
              {isPhrasePreviewing ? (
                <>
                  <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                  <span>Stop Preview</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Hear {phraseLabel}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleAutoHearPhrase}
              aria-pressed={autoHearPhrase}
              className={`hidden sm:inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                autoHearPhrase
                  ? 'border-sky-500 bg-sky-500/12 text-sky-700 dark:text-sky-300 font-semibold'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
              title="Automatically play each new phrase aloud before Wait Mode pauses for your turn"
            >
              Auto-Hear: {autoHearPhrase ? 'On' : 'Off'}
            </button>
          </>
        )}

        {hasLyrics && (
          <button
            type="button"
            onClick={onToggleVisible}
            aria-pressed={visible}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            title={visible ? 'Hide song words' : 'Show synchronized song words'}
          >
            {visible ? (
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{visible ? 'Hide Words' : 'Show Words'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
