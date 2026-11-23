import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Ocorreu um erro inesperado na aplicação.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0C0E] text-[#F4F2EC] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#14161B] border border-white/10 rounded-2xl p-6 space-y-4">
            <h1 className="font-display text-2xl font-bold text-[#D4AF37]">
              Não foi possível concluir a operação
            </h1>
            <p className="text-sm text-[#A3A6AE] leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-sm font-semibold hover:bg-[#E5C158] transition-colors"
            >
              Recarregar Aplicação
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
