import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileMusic,
  Play,
  Square,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { pianoSynth } from '../audio/pianoSynth';
import { Lesson } from '../types/music';
import { ImportedSongSummary, parseSongFile } from '../utils/songImporter';

interface SongImportModalProps {
  open: boolean;
  onClose: () => void;
  onImportComplete: (lesson: Lesson, launchImmediately: boolean) => void;
}

export const SongImportModal: React.FC<SongImportModalProps> = ({
  open,
  onClose,
  onImportComplete,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewTimersRef = useRef<number[]>([]);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [handSplitMode, setHandSplitMode] = useState<'auto' | 'right' | 'left'>('auto');
  const [customTitle, setCustomTitle] = useState('');
  const [parsed, setParsed] = useState<ImportedSongSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);

  const stopPreview = () => {
    previewTimersRef.current.forEach((id) => window.clearTimeout(id));
    previewTimersRef.current = [];
    setIsPreviewing(false);
  };

  useEffect(() => {
    if (!open) {
      stopPreview();
    }
    return () => stopPreview();
  }, [open]);

  // Re-parse cleanly whenever hand split override changes on an already-loaded file
  useEffect(() => {
    if (!selectedFile) return;
    let cancelled = false;
    setIsParsing(true);
    setError(null);
    stopPreview();

    parseSongFile(selectedFile, handSplitMode)
      .then((summary) => {
        if (cancelled) return;
        setParsed(summary);
        setCustomTitle((prev) => prev || summary.lesson.title);
      })
      .catch((err) => {
        if (cancelled) return;
        setParsed(null);
        setError(err instanceof Error ? err.message : 'Unable to parse this music file.');
      })
      .finally(() => {
        if (!cancelled) setIsParsing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedFile, handSplitMode]);

  if (!open) return null;

  const handleChooseFile = (file: File | null | undefined) => {
    if (!file) return;
    setCustomTitle('');
    setSelectedFile(file);
  };

  const handleTogglePreview = () => {
    if (isPreviewing) {
      stopPreview();
      return;
    }
    if (!parsed) return;
    setIsPreviewing(true);
    const msPerBeat = (60 / Math.max(45, parsed.lesson.tempoBpm)) * 1000;
    const previewSteps = parsed.lesson.steps.slice(0, 20);
    const firstBeat = previewSteps[0]?.beat ?? 0;

    previewSteps.forEach((step, idx) => {
      const delayMs = Math.round((step.beat - firstBeat) * msPerBeat);
      const timerId = window.setTimeout(() => {
        const durSec = Math.max(0.2, ((step.duration * msPerBeat) / 1000) * 0.85);
        for (const n of step.notes) {
          void pianoSynth.playNote(n.midi, durSec, n.hand === 'left' ? 0.55 : 0.72);
        }
        if (idx === previewSteps.length - 1) {
          const endTimer = window.setTimeout(
            () => setIsPreviewing(false),
            Math.round(durSec * 1000) + 120
          );
          previewTimersRef.current.push(endTimer);
        }
      }, delayMs);
      previewTimersRef.current.push(timerId);
    });
  };

  const handleConfirm = (launchImmediately: boolean) => {
    if (!parsed) return;
    stopPreview();
    const finalTitle = customTitle.trim().slice(0, 64) || parsed.lesson.title;
    const finalLesson: Lesson = {
      ...parsed.lesson,
      title: finalTitle,
    };
    onImportComplete(finalLesson, launchImmediately);
    setSelectedFile(null);
    setParsed(null);
    setCustomTitle('');
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="song-import-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <FileMusic className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="song-import-title"
                className="font-display text-base font-bold text-slate-900 dark:text-white"
              >
                Import Your Own Song
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Standard MIDI (.mid / .midi / .kar) or MusicXML (.musicxml / .xml) — parsed locally
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopPreview();
              onClose();
            }}
            aria-label="Close import modal"
            className="h-9 w-9 inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* File Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleChooseFile(e.dataTransfer.files?.[0]);
            }}
            className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
              isDragging
                ? 'border-sky-500 bg-sky-500/10'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".mid,.midi,.kar,.musicxml,.xml"
              className="hidden"
              onChange={(e) => {
                handleChooseFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <Upload
              className="h-6 w-6 mx-auto text-sky-500 mb-2"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {selectedFile ? selectedFile.name : 'Drop a MIDI (.mid / .kar) or MusicXML file here'}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Auto-computes ergonomic fingerings, crossovers, hand isolation &amp; Wait Mode
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-sky-500 cursor-pointer"
            >
              {selectedFile ? 'Choose Another File' : 'Browse Files'}
            </button>
          </div>

          {/* Hand Split Override */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-300">Hand Assignment:</span>
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 p-1">
              {(
                [
                  { id: 'auto', label: 'Auto RH / LH Split' },
                  { id: 'right', label: 'Right Hand Only' },
                  { id: 'left', label: 'Left Hand Only' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setHandSplitMode(opt.id)}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                    handSplitMode === opt.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {isParsing && (
            <p className="text-xs text-slate-500 dark:text-slate-400">Reading score…</p>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Parsed Preview */}
          {parsed && !isParsing && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/[0.06] dark:bg-emerald-950/20 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Ready for Practice Studio
                </div>
                <button
                  type="button"
                  onClick={handleTogglePreview}
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-sky-500 cursor-pointer"
                >
                  {isPreviewing ? (
                    <>
                      <Square className="h-3 w-3 fill-current text-rose-500" />
                      Stop
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5 text-sky-500" />
                      Preview Opening
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Song Title
                </label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  maxLength={64}
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-semibold text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono text-slate-600 dark:text-slate-300">
                <span>{parsed.lesson.steps.length} steps</span>
                <span aria-hidden="true">·</span>
                <span>{parsed.lesson.tempoBpm} BPM</span>
                <span aria-hidden="true">·</span>
                <span>
                  {parsed.lesson.timeSignature[0]}/{parsed.lesson.timeSignature[1]}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {parsed.lesson.defaultHands === 'both'
                    ? 'Both Hands'
                    : parsed.lesson.defaultHands === 'left'
                      ? 'Left Hand'
                      : 'Right Hand'}
                </span>
                {parsed.hasLyrics && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-sky-600 dark:text-sky-400">Synced Lyrics</span>
                  </>
                )}
                {parsed.wasTrimmed && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-600 dark:text-amber-400">First 320 steps</span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleConfirm(false)}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Save to Library
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirm(true)}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 text-xs font-semibold text-white cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Save &amp; Play in Studio
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
