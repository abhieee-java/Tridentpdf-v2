import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Home, RefreshCw } from 'lucide-react';
import { reportInternalError } from '../utils/internalErrorTracker';
import { isChunkLoadError, isBotOrCrawler } from '../utils/lazyWithRetry';

interface Props {
  children: ReactNode;
  toolName?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class InternalErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Suppress crash emails if triggered by search crawlers aborting in-flight chunk requests
    if (isBotOrCrawler() && isChunkLoadError(error)) {
      return;
    }

    // Automatically dispatch incident email report to owner for genuine application crashes
    reportInternalError(error, {
      tool: this.props.toolName || 'tool_boundary',
      action: 'react_component_render_crash',
      componentStack: errorInfo.componentStack || undefined,
    });
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  private handleHardReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  public render() {
    if (this.state.hasError) {
      const isChunkError = isChunkLoadError(this.state.error);

      return (
        <div className="min-h-[340px] flex items-center justify-center p-6">
          <div className="max-w-md w-full p-6 rounded-2xl bg-white dark:bg-[#12121c] border border-red-200 dark:border-red-950 shadow-xl text-center space-y-4">
            <div className={`w-12 h-12 rounded-full mx-auto flex items-center justify-center ${
              isChunkError
                ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                : 'bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400'
            }`}>
              {isChunkError ? <RefreshCw className="w-6 h-6 animate-spin" /> : <AlertTriangle className="w-6 h-6" />}
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-[#1F1F24] dark:text-white">
                {isChunkError ? 'New Version Available' : 'Unexpected Tool Engine Error'}
              </h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {isChunkError
                  ? 'A newer version of TridentPDF was recently deployed or your network connection was momentarily interrupted. Please refresh to load the latest engine.'
                  : 'An internal processing issue occurred in this tool. Our automated engineering monitoring has logged this incident and alerted the team.'}
              </p>
            </div>

            {this.state.error?.message && (
              <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-900/50 rounded-xl text-left">
                <p className="text-[11px] font-mono text-red-700 dark:text-red-300 break-words line-clamp-2">
                  {this.state.error.message}
                </p>
              </div>
            )}

            <div className="flex items-center justify-center gap-2 pt-2">
              {isChunkError ? (
                <button
                  type="button"
                  onClick={this.handleHardReload}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs rounded-xl transition-all cursor-pointer shadow-xs"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Update & Reload</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={this.handleReset}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs rounded-xl transition-all cursor-pointer shadow-xs"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reload Tool</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  this.handleReset();
                  if (typeof window !== 'undefined') {
                    if (window.location.pathname !== '/') {
                      window.history.pushState({}, '', '/');
                      window.dispatchEvent(new PopStateEvent('popstate'));
                    }
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 active:scale-95 text-[#1F1F24] dark:text-zinc-200 font-bold text-xs rounded-xl transition-all cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Return Home</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
