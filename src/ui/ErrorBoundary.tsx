/**
 * MechaBombers - React Error Boundary
 * Prevents White Screen of Death (tela em branco) on any uncaught UI error.
 * Provides instant recovery button to return to title screen.
 */

import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  private handleRecover = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="w-screen h-screen flex flex-col items-center justify-center mb-bg-ice text-[#0A1D3B] p-6 select-none text-center">
          <div className="mb-panel p-8 max-w-lg flex flex-col items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-red-100 border-2 border-[#0F2B5B] flex items-center justify-center text-2xl text-red-600 font-bold shadow-[0_3px_0_#0F2B5B]">
              !
            </div>
            <h2 className="font-ui font-black text-base sm:text-lg text-red-700">ERRO DE EXECUÇÃO DETECTADO</h2>
            <p className="text-sm text-[#475569] leading-relaxed font-ui">
              Ocorreu uma instabilidade visual ou de contexto. Clique abaixo para recarregar com segurança.
            </p>
            {this.state.error && (
              <pre className="text-xs text-red-800 bg-red-50 border-2 border-red-300 p-3 rounded-lg max-w-full overflow-x-auto text-left font-mono">
                {this.state.error.message}
              </pre>
            )}
            <button
              onClick={this.handleRecover}
              className="mt-2 px-6 py-3 mb-btn-gold font-ui font-black text-xs whitespace-nowrap cursor-pointer"
            >
              REINICIAR JOGO
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
