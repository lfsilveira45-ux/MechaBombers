import React from 'react';

export type MatchSetupStepKey = 'mode' | 'slots' | 'characters' | 'rules' | 'arena';

interface MatchSetupStepperProps {
  currentStep: MatchSetupStepKey;
  isPt: boolean;
  className?: string;
}

const STEPS: Array<{ key: MatchSetupStepKey; num: string; pt: string; en: string }> = [
  { key: 'mode', num: '01', pt: 'MODO', en: 'MODE' },
  { key: 'slots', num: '02', pt: 'EQUIPES', en: 'SQUADS' },
  { key: 'characters', num: '03', pt: 'MECHAS', en: 'MECHAS' },
  { key: 'rules', num: '04', pt: 'REGRAS', en: 'RULES' },
  { key: 'arena', num: '05', pt: 'ARENA', en: 'ARENA' },
];

export const MatchSetupStepper: React.FC<MatchSetupStepperProps> = ({
  currentStep,
  isPt,
  className = '',
}) => {
  const activeIdx = STEPS.findIndex((s) => s.key === currentStep);

  return (
    <nav
      aria-label={isPt ? 'Etapas da configuração' : 'Match setup steps'}
      className={`hidden md:flex items-center gap-1.5 select-none ${className}`}
    >
      {STEPS.map((step, idx) => {
        const isCurrent = idx === activeIdx;
        const isCompleted = idx < activeIdx;

        return (
          <React.Fragment key={step.key}>
            <div
              className={`flex items-center gap-1.5 px-2 py-1 rounded-md border text-[10px] font-ui font-black tracking-wider uppercase whitespace-nowrap transition-colors ${
                isCurrent
                  ? 'bg-[#FFD014] text-[#0A1D3B] border-[#0F2B5B] shadow-[0_2px_0_#0F2B5B]'
                  : isCompleted
                  ? 'bg-[#1668F0]/12 dark:bg-sky-500/15 text-[#1668F0] dark:text-sky-300 border-[#1668F0]/35 dark:border-sky-500/35'
                  : 'bg-transparent text-[#64748B] dark:text-slate-500 border-transparent'
              }`}
            >
              <span className="font-accent tabular-nums opacity-85">{step.num}</span>
              <span>{isPt ? step.pt : step.en}</span>
            </div>
            {idx < STEPS.length - 1 && (
              <span
                className={`w-3 h-[2px] rounded-full ${
                  idx < activeIdx
                    ? 'bg-[#1668F0] dark:bg-sky-400'
                    : 'bg-[#CBD5E1] dark:bg-slate-700'
                }`}
              />
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};
