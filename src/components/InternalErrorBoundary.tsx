import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Home, RefreshCw } from 'lucide-react';
import { GlassButton } from '@/components/liquid-glass';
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
          <div className="max-w-md w-full p-6 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] text-center space-y-4">
            <div className={`w-12 h-12 rounded-full mx-auto flex items-center justify-center ${
              isChunkError
                ? 'bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF]'
                : 'bg-rose-500/10 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400'
            }`}>
              {isChunkError ? <RefreshCw className="w-6 h-6 animate-spin" /> : <AlertTriangle className="w-6 h-6" />}
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {isChunkError ? 'New Version Available' : 'Unexpected Tool Engine Error'}
              </h3>
              <p className="text-xs text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                {isChunkError
                  ? 'A newer version of TridentPDF was recently deployed or your network connection was momentarily interrupted. Please refresh to load the latest engine.'
                  : 'An internal processing issue occurred in this tool. Our automated engineering monitoring has logged this incident and alerted the team.'}
              </p>
            </div>

            {this.state.error?.message && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/25 rounded-xl text-left">
                <p className="text-[11px] font-mono text-rose-700 dark:text-rose-300 break-words line-clamp-2">
                  {this.state.error.message}
                </p>
              </div>
            )}

            <div className="flex items-center justify-center gap-2 pt-2">
              {isChunkError ? (
                <GlassButton
                  type="button"
                  material="tinted"
                  size="md"
                  pull={false}
                  icon={<RefreshCw />}
                  iconPosition="start"
                  onClick={this.handleHardReload}
                  className="rounded-xl bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white text-xs font-semibold"
                >
                  Update &amp; Reload
                </GlassButton>
              ) : (
                <GlassButton
                  type="button"
                  material="tinted"
                  size="md"
                  pull={false}
                  icon={<RotateCcw />}
                  iconPosition="start"
                  onClick={this.handleReset}
                  className="rounded-xl bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF] text-white text-xs font-semibold"
                >
                  Reload Tool
                </GlassButton>
              )}

              <GlassButton
                type="button"
                material="tinted"
                size="md"
                pull={false}
                icon={<Home />}
                iconPosition="start"
                onClick={() => {
                  this.handleReset();
                  if (typeof window !== 'undefined') {
                    if (window.location.pathname !== '/') {
                      window.history.pushState({}, '', '/');
                      window.dispatchEvent(new PopStateEvent('popstate'));
                    }
                  }
                }}
                className="rounded-xl bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.09] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-[#F5F5F7] text-xs font-semibold"
              >
                Return Home
              </GlassButton>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
