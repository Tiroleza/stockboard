import { Component, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { STRINGS } from '@/lib/constants/strings';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      return (
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-8 text-center">
          <h2 className="font-manrope text-xl font-bold text-foreground">
            {STRINGS.errors.boundaryTitle}
          </h2>
          <p className="text-sm text-muted-foreground">
            {STRINGS.errors.boundaryDescription}
          </p>
          <Button variant="outline" onClick={this.handleRetry}>
            {STRINGS.errors.retry}
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}
