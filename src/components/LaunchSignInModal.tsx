import React, { useEffect } from 'react';
import { Cloud, X } from 'lucide-react';

interface LaunchSignInModalProps {
  open: boolean;
  signingIn: boolean;
  error: string | null;
  onSignInGoogle: () => void;
  onContinueOffline: () => void;
}

export const LaunchSignInModal: React.FC<LaunchSignInModalProps> = ({
  open,
  signingIn,
  error,
  onSignInGoogle,
  onContinueOffline,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !signingIn) {
        onContinueOffline();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, signingIn, onContinueOffline]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="launch-signin-title"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7 shadow-2xl">
        <button
          type="button"
          onClick={onContinueOffline}
          disabled={signingIn}
          aria-label="Continue without signing in"
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="space-y-5">
          <div className="space-y-2.5 pr-8">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <Cloud className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2
              id="launch-signin-title"
              className="font-display text-xl font-bold tracking-tight text-balance text-slate-900 dark:text-white"
            >
              Sign in to sync your progress
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Keep your stars, daily streaks, mic calibration, and Trinity scores automatically
              synced across your tablet, phone, and laptop.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={onSignInGoogle}
              disabled={signingIn}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2.5 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer disabled:opacity-60"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.46-1.71 4.28-5.27 4.28-3.17 0-5.76-2.62-5.76-5.86s2.59-5.86 5.76-5.86c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.12 14.69 3.2 12.17 3.2 7.21 3.2 3.2 7.21 3.2 12.5s4.01 9.3 8.97 9.3c5.18 0 8.61-3.64 8.61-8.77 0-.59-.07-1.04-.15-1.48z"
                />
              </svg>
              {signingIn ? 'Signing in…' : 'Continue with Google'}
            </button>

            <button
              type="button"
              onClick={onContinueOffline}
              disabled={signingIn}
              className="w-full min-h-[42px] inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent px-4 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer disabled:opacity-50"
            >
              Continue without signing in
            </button>
          </div>

          <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
            Offline mode still saves locally on this device. You can sign in anytime in Settings.
          </p>
        </div>
      </div>
    </div>
  );
};
