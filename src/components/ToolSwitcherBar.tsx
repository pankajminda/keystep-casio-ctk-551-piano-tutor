import React, { useEffect, useState } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';

export interface ToolSwitcherOption<T extends string> {
  id: T;
  label: string;
  description: string;
  icon: React.ReactNode;
}

interface ToolSwitcherBarProps<T extends string> {
  options: readonly ToolSwitcherOption<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  ariaLabel: string;
  sheetTitle: string;
  accent?: 'sky' | 'amber';
}

export function ToolSwitcherBar<T extends string>({
  options,
  activeId,
  onSelect,
  ariaLabel,
  sheetTitle,
  accent = 'sky',
}: ToolSwitcherBarProps<T>) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const activeOption = options.find((o) => o.id === activeId) ?? options[0];

  useEffect(() => {
    if (!sheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSheetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sheetOpen]);

  const activeAccentBorder =
    accent === 'amber'
      ? 'border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300'
      : 'border-sky-500/50 bg-sky-500/10 text-sky-700 dark:text-sky-300';

  return (
    <>
      {/* Mobile Compact 1-Row Tool Picker (eliminates 3-row wrapped pill clouds) */}
      <div className="md:hidden">
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-expanded={sheetOpen}
          aria-label={`${sheetTitle}: ${activeOption.label}. Tap to switch tool.`}
          className="w-full min-h-[52px] px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="h-8 w-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
              {activeOption.icon}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {activeOption.label}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {activeOption.description}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
            <span>Switch</span>
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          </span>
        </button>
      </div>

      {/* Desktop / Tablet Clean Single-Row Scrollable Tab Bar */}
      <div
        className="hidden md:flex items-center gap-1 overflow-x-auto no-scrollbar rounded-xl bg-slate-200/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1"
        role="tablist"
        aria-label={ariaLabel}
      >
        {options.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeId === tab.id}
            onClick={() => onSelect(tab.id)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeId === tab.id
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Mobile Slide-Up Tool Picker Bottom Sheet */}
      {sheetOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={sheetTitle}
          onClick={() => setSheetOpen(false)}
        >
          <div
            className="w-full max-h-[80vh] rounded-t-3xl border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pt-3 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
            </div>
            <div className="px-5 py-2.5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 shrink-0">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {sheetTitle}
              </h2>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Close tool picker"
                className="h-10 w-10 inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-y-auto p-4 space-y-2">
              {options.map((tab) => {
                const isActive = tab.id === activeId;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      onSelect(tab.id);
                      setSheetOpen(false);
                    }}
                    className={`w-full min-h-[56px] px-4 py-3 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      isActive
                        ? activeAccentBorder
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-900 dark:text-white hover:border-slate-400'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="h-9 w-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center justify-center shrink-0">
                        {tab.icon}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{tab.label}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {tab.description}
                        </p>
                      </div>
                    </div>
                    {isActive && <Check className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
