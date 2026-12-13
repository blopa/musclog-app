import { Component, type ErrorInfo, type ReactNode } from 'react';

import { ErrorFallbackScreen } from '@/components/ErrorFallbackScreen';
import { reloadApp } from '@/utils/app';
import { captureException } from '@/utils/sentry';

type AppErrorBoundaryProps = { children: ReactNode };

type AppErrorBoundaryState = { error: unknown; hasError: boolean };

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { error: null, hasError: false };

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    return { error, hasError: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    try {
      captureException(error, {
        captureContext: {
          level: 'fatal',
          tags: { context: 'app.errorBoundary' },
          extra: { componentStack: info.componentStack ?? null },
        },
      }).catch(() => {});
    } catch {}
  }

  private restart = (): void => {
    reloadApp().catch(() => this.setState({ error: null, hasError: false }));
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return <ErrorFallbackScreen error={this.state.error} resetError={this.restart} />;
    }

    return this.props.children;
  }
}
