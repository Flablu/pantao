import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Terjadi kesalahan tidak terduga.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Pantau ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F0E8] dark:bg-[#111111] flex items-center justify-center p-6">
          <div className="nb-card bg-white dark:bg-[#202020] max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-[#FF5A36] border-[3px] border-[#111111] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6 text-[#111111]" strokeWidth={2.5} />
              </div>
              <div>
                <h1 className="font-display text-2xl uppercase text-[#111111] dark:text-white">
                  Gangguan Sistem
                </h1>
                <p className="text-xs font-mono text-[#111111]/70 dark:text-white/70">
                  PANTAU RECOVERY
                </p>
              </div>
            </div>
            <p className="text-sm font-mono bg-[#F5F0E8] dark:bg-[#111111] border-[3px] border-[#111111] dark:border-white p-3 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="nb-btn bg-[#DFFF00] text-[#111111] font-bold uppercase text-sm px-5 py-3 inline-flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" strokeWidth={2.5} />
              Muat Ulang Pantau
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
