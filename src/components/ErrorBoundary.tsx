import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import i18n from '../i18n/config';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Intentionally silent in production to avoid leaking stack traces or PII
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex min-h-screen flex-col items-center justify-center bg-ivory px-6 py-16 text-center"
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-saffron/30 bg-saffron/10 text-saffron">
            <AlertTriangle className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="mt-6 font-serif text-3xl font-medium text-brand-deep">
            {i18n.t('errorBoundary.title', { defaultValue: 'Something went wrong' })}
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-muted">
            {i18n.t('errorBoundary.description', {
              defaultValue: 'An unexpected error interrupted this page. Please reload to continue.',
            })}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 rounded-full bg-brand px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-deep"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {i18n.t('errorBoundary.reload', { defaultValue: 'Reload Page' })}
            </button>
            <a
              href="/"
              className="inline-flex items-center rounded-full border border-hairline bg-white px-6 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-ivory-warm"
            >
              {i18n.t('errorBoundary.home', { defaultValue: 'Return Home' })}
            </a>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
