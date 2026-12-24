import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Loader2,
  MessageCircle,
  Send,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  requestStudioCoachChat,
  StudioChatActionType,
  StudioCoachChatTurn,
} from '../services/gemmaService';
import { HandFilter, LearningStyle } from '../types/music';

interface ChatMessage extends StudioCoachChatTurn {
  id: string;
  suggestedAction?: {
    type: StudioChatActionType;
    label: string;
  };
}

interface StudioLiveCoachDrawerProps {
  open: boolean;
  onClose: () => void;
  lessonTitle: string;
  learningStyle: LearningStyle;
  keyOrScale: string;
  currentMeasure: number;
  totalMeasures: number;
  upcomingSummary: string;
  handFilter: HandFilter;
  speed: number;
  tempoBpm: number;
  isTwoHandLesson: boolean;
  trickyMeasures: number[];
  onExecuteStudioAction: (action: StudioChatActionType) => void;
  isLaunchingMicroDrill?: boolean;
}

export const StudioLiveCoachDrawer: React.FC<StudioLiveCoachDrawerProps> = ({
  open,
  onClose,
  lessonTitle,
  learningStyle,
  keyOrScale,
  currentMeasure,
  totalMeasures,
  upcomingSummary,
  handFilter,
  speed,
  tempoBpm,
  isTwoHandLesson,
  trickyMeasures,
  onExecuteStudioAction,
  isLaunchingMicroDrill = false,
}) => {
  const isIndian = learningStyle === 'indian';
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  // Reset conversation cleanly when switching lessons
  useEffect(() => {
    setMessages([]);
    setDraft('');
    setError(null);
  }, [lessonTitle]);

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, open, loading]);

  const quickQuestions = useMemo(() => {
    if (isIndian) {
      return [
        `Break down Bar ${currentMeasure} swaras & fingering`,
        'Where should my thumb cross cleanly here?',
        'How do I keep my wrist and tempo steady on this phrase?',
        `How can I drill Bar ${currentMeasure} before playing full speed?`,
      ];
    }
    return [
      `Explain Bar ${currentMeasure} notes & fingerings`,
      isTwoHandLesson
        ? `How do I coordinate both hands in Bar ${currentMeasure}?`
        : 'Why does this finger transition feel awkward?',
      'How should I count the rhythm here?',
      `Give me a quick trick to master Bar ${currentMeasure}`,
    ];
  }, [isIndian, currentMeasure, isTwoHandLesson]);

  if (!open) return null;

  const handleSend = async (overrideQuestion?: string) => {
    const q = (overrideQuestion ?? draft).trim();
    if (!q || loading) return;
    setDraft('');
    setError(null);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'student',
      text: q,
    };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setLoading(true);

    try {
      const history: StudioCoachChatTurn[] = nextMessages.slice(-6).map((m) => ({
        role: m.role,
        text: m.text,
      }));
      const res = await requestStudioCoachChat({
        lessonTitle,
        learningStyle,
        keyOrScale,
        currentMeasure,
        totalMeasures,
        upcomingSummary,
        handFilter,
        speed,
        tempoBpm,
        isTwoHandLesson,
        trickyMeasures,
        question: q,
        history: history.slice(0, -1),
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `c-${Date.now()}`,
          role: 'coach',
          text: res.reply,
          suggestedAction:
            res.suggestedAction.type !== 'none' ? res.suggestedAction : undefined,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reach Live Practice Coach right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const accentBg = isIndian
    ? 'bg-amber-600 hover:bg-amber-500 text-white'
    : 'bg-sky-600 hover:bg-sky-500 text-white';
  const accentText = isIndian
    ? 'text-amber-600 dark:text-amber-400'
    : 'text-sky-600 dark:text-sky-400';

  return (
    <aside
      aria-label="Live practice coach"
      className="fixed inset-y-0 right-0 z-50 w-full max-w-sm border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col"
    >
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${accentText}`}>
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Live Practice Coach
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {lessonTitle} · Bar {currentMeasure} of {totalMeasures}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close live coach"
          className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Live Bar Context Ribbon */}
      <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
        <div className="min-w-0 text-slate-600 dark:text-slate-300 truncate">
          <span className="font-semibold text-slate-800 dark:text-slate-100">
            Bar {currentMeasure}:
          </span>{' '}
          {upcomingSummary}
        </div>
        <button
          type="button"
          disabled={isLaunchingMicroDrill}
          onClick={() => onExecuteStudioAction('micro-drill')}
          title="Build an adaptive micro-drill around the current bar"
          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${accentBg}`}
        >
          {isLaunchingMicroDrill ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Wrench className="h-3 w-3" />
          )}
          Micro-Drill
        </button>
      </div>

      {/* Conversation Body */}
      <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3">
        {messages.length === 0 && (
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-3.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white mb-1">
                <MessageCircle className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
                Ask anything without leaving your keyboard
              </div>
              I can see you are on <strong className="text-slate-900 dark:text-white">Bar {currentMeasure}</strong> of{' '}
              <strong className="text-slate-900 dark:text-white">{lessonTitle}</strong> ({Math.round(speed * 100)}% tempo). Tap a question below or ask your own.
            </div>

            <div className="space-y-1.5">
              {quickQuestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={loading}
                  onClick={() => void handleSend(q)}
                  className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.role === 'student' ? 'items-end' : 'items-start'
            }`}
          >
            <div
              className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                msg.role === 'student'
                  ? isIndian
                    ? 'bg-amber-600 text-white rounded-br-sm'
                    : 'bg-sky-600 text-white rounded-br-sm'
                  : 'bg-slate-100 dark:bg-slate-800/90 text-slate-800 dark:text-slate-100 rounded-bl-sm'
              }`}
            >
              {msg.text}
            </div>
            {msg.role === 'coach' &&
              msg.suggestedAction &&
              msg.suggestedAction.type !== 'none' && (
                <button
                  type="button"
                  disabled={isLaunchingMicroDrill}
                  onClick={() => onExecuteStudioAction(msg.suggestedAction!.type)}
                  className={`mt-1.5 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                    isIndian
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
                      : 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20'
                  }`}
                >
                  <span>{msg.suggestedAction.label}</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
          </div>
        ))}

        {loading && (
          <div className="inline-flex items-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-500" aria-hidden="true" />
            Thinking about Bar {currentMeasure}…
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div ref={scrollEndRef} />
      </div>

      {/* Input Footer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={280}
          placeholder={`Ask about Bar ${currentMeasure}, fingering, rhythm…`}
          aria-label="Ask your practice coach a question"
          className="flex-1 min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || draft.trim().length < 2}
          aria-label="Send question to practice coach"
          className={`h-10 w-10 inline-flex items-center justify-center rounded-xl transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0 ${accentBg}`}
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
    </aside>
  );
};
