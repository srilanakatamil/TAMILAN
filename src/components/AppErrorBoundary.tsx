import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Top-level React Error Boundary so older mobile browsers, WebViews, or corrupted
 * cache states NEVER display a blank screen — provides a 1-tap safe recovery reload.
 */
export class AppErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected display error',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('TAMILAN portal render error:', error, info.componentStack);
  }

  handleSafeReload = () => {
    try {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((regs) => {
          regs.forEach((r) => {
            void r.unregister();
          });
        });
      }
      if ('caches' in window) {
        caches.keys().then((names) => {
          names.forEach((n) => {
            void caches.delete(n);
          });
        });
      }
    } catch {
      // ignore cleanup failures
    }
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#08070a] px-4 py-8 text-zinc-100">
        <div className="w-full max-w-sm rounded-3xl border border-red-500/40 bg-[#141016] p-6 text-center shadow-2xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-600/20 text-xl font-extrabold text-red-400">
            !
          </div>
          <h1 className="mt-4 font-display text-lg font-extrabold text-white">
            TAMILAN PRO · Safe Recovery
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            Your browser hit a temporary display hiccup. Your saved login and keys are safe — tap
            below to refresh cleanly.
          </p>
          <button
            type="button"
            onClick={this.handleSafeReload}
            className="mt-5 w-full rounded-2xl bg-gradient-to-r from-orange-500 via-red-500 to-red-600 px-4 py-3 text-sm font-extrabold uppercase tracking-wide text-white shadow-lg cursor-pointer"
          >
            Reload Portal Now
          </button>
          <p className="mt-3 break-words font-mono text-[10px] text-zinc-500">
            {this.state.errorMessage}
          </p>
        </div>
      </div>
    );
  }
}
