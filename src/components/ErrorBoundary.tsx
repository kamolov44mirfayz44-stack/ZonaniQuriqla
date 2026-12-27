import React from 'react';
import { ShieldAlert, PhoneCall } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected interface error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('SafeZone ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 dark:bg-[#070D19] text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
            <ShieldAlert className="w-10 h-10 text-red-600 mx-auto mb-4" />
            <h1 className="text-xl font-bold mb-2">SafeZone encountered a display issue</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
              If you are facing an immediate emergency, contact emergency services directly.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 mb-6">
              <a
                href="tel:112"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-red-600 text-white font-semibold text-sm hover:bg-red-700 transition-colors"
              >
                <PhoneCall className="w-4 h-4" />
                Call 112
              </a>
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Reload SafeZone
              </button>
            </div>
            <p className="text-xs font-mono text-slate-500 break-words">{this.state.message.slice(0, 180)}</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
