import React from 'react';
import { AlertTriangle, RotateCcw, ArrowLeft } from 'lucide-react';

interface LoadingOverlayProps {
  visible: boolean;
  error: string | null;
  language: 'pt' | 'en';
  onRetry?: () => void;
  onCancel?: () => void;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
  visible,
  error,
  language,
  onRetry,
  onCancel,
}) => {
  // Never render progress bar loading windows — transitions use pure black fade-out/fade-in.
  // This overlay is reserved strictly for fatal resource load recovery.
  if (!visible || !error) return null;

  const isPt = language === 'pt';

  return (
    <div className="fixed inset-0 z-50 bg-black/92 flex items-center justify-center p-4 select-none">
      <div className="mb-panel max-w-md w-full p-5 sm:p-6">
        <div className="flex flex-col gap-4 text-center">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#FEE2E2] dark:bg-red-950/70 border-2 border-[#991B1B] dark:border-red-500/60 flex items-center justify-center text-[#DC2626] dark:text-red-400">
            <AlertTriangle className="w-6 h-6" />
          </div>

          <div className="space-y-1">
            <h3 className="font-ui font-black text-base text-[#0A1D3B] dark:text-slate-100 uppercase">
              {isPt ? 'FALHA AO CARREGAR RECURSOS' : 'RESOURCE LOAD FAILED'}
            </h3>
            <p className="text-xs font-semibold text-[#475569] dark:text-slate-300 break-words">
              {error}
            </p>
          </div>

          <div className="flex items-center justify-center gap-2.5 pt-1">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 rounded-xl mb-btn-ice font-ui font-black text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isPt ? 'VOLTAR' : 'BACK'}</span>
              </button>
            )}
            {onRetry && (
              <button
                type="button"
                data-autofocus="true"
                onClick={onRetry}
                className="px-5 py-2 rounded-xl mb-btn-gold font-ui font-black text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isPt ? 'TENTAR NOVAMENTE' : 'RETRY'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
