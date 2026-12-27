import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Neočekávaná chyba aplikace.',
    };
  }

  override componentDidCatch(error: Error): void {
    if (typeof console !== 'undefined') {
      console.error('[ErrorBoundary]', error);
    }
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  override render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen w-screen items-center justify-center bg-[#11100e] p-6 font-mono text-[#eee8dc]">
          <div className="nc-window max-w-md p-6 text-center">
            <h1 className="text-base font-bold tracking-wider text-[#ef6350]">
              Došlo k chybě zobrazení
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#a69f92]">
              {this.state.errorMessage}
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <button
                type="button"
                onClick={this.handleRetry}
                className="keycap-amber px-4 py-2 text-xs"
              >
                Zkusit znovu
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="keycap px-4 py-2 text-xs"
              >
                Obnovit stránku
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
