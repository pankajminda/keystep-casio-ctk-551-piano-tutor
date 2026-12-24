import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('KeyStep ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while syncing or rendering the studio.';
      if (this.state.message.includes('Quota exceeded')) {
        friendly =
          'Daily cloud sync quota has been reached for today. Your local progress is still safely saved, and cloud sync will reset tomorrow.';
      } else if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly =
          'Cloud sync could not access your profile permissions. Please sign out and sign back in, or continue practicing locally.';
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
          <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 text-center">
            <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Studio Recovery
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">{friendly}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white hover:bg-sky-500 cursor-pointer"
            >
              Reload KeyStep
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
