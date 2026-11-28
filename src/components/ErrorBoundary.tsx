import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  private readonly handleRecover = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 flex items-center justify-center bg-[#090C14] text-slate-100 p-6">
          <div className="w-full max-w-md rounded-2xl bg-[#0F1524] border border-white/10 p-6 sm:p-8 shadow-2xl">
            <h1 className="font-display text-2xl font-bold text-slate-50">
              Something went wrong
            </h1>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              The game encountered an unexpected error. Your local high scores and settings remain safely saved.
            </p>
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={this.handleRecover}
                className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#090C14] font-display font-bold text-sm transition-colors cursor-pointer"
              >
                Return to Game
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2.5 rounded-xl bg-[#161F33] hover:bg-[#1E2B45] text-slate-200 text-sm font-medium border border-white/10 transition-colors cursor-pointer"
              >
                Reload
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
