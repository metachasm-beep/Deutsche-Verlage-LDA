import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ObservatoryErrorBoundaryProps {
  children: React.ReactNode;
  sectionLabel?: string;
}

interface ObservatoryErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Panel- and application-level React ErrorBoundary preventing any single
 * visualization or malformed API payload from white-screening the observatory.
 */
export class ObservatoryErrorBoundary extends React.Component<
  ObservatoryErrorBoundaryProps,
  ObservatoryErrorBoundaryState
> {
  constructor(props: ObservatoryErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ObservatoryErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected visualization rendering error.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(`[ObservatoryErrorBoundary:${this.props.sectionLabel || 'Root'}]`, error, info);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="archival-panel rounded-xl p-5 border border-rose-500/40 bg-obsidian-950/90 text-parchment-100"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-serif text-base font-bold text-rose-300">
                  {this.props.sectionLabel
                    ? `${this.props.sectionLabel} failed to render`
                    : 'Observatory Panel Render Error'}
                </h3>
                <p className="font-mono text-xs text-parchment-300 mt-1 break-words">
                  {this.state.errorMessage}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 font-mono text-xs text-rose-200 transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry Panel
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
