/**
 * MechaBombers - Screen Transition Fade In / Fade Out
 * Smooth transition fades between screens and matches.
 */

import React, { useEffect } from 'react';

interface ScreenFadeProps {
  active: boolean;
  durationMs?: number;
  onFadeOutComplete?: () => void;
  onFadeInComplete?: () => void;
}

export const ScreenFade: React.FC<ScreenFadeProps> = ({
  active,
  durationMs = 450,
  onFadeOutComplete,
  onFadeInComplete,
}) => {
  useEffect(() => {
    if (active) {
      if (!onFadeOutComplete) return;
      const timer = window.setTimeout(onFadeOutComplete, durationMs);
      return () => window.clearTimeout(timer);
    } else {
      if (!onFadeInComplete) return;
      const timer = window.setTimeout(onFadeInComplete, durationMs);
      return () => window.clearTimeout(timer);
    }
  }, [active, durationMs, onFadeOutComplete, onFadeInComplete]);

  return (
    <div
      className="fixed inset-0 bg-black z-[70] transition-opacity ease-in-out"
      style={{
        opacity: active ? 1 : 0,
        pointerEvents: active ? 'auto' : 'none',
        transitionDuration: `${durationMs}ms`,
      }}
    />
  );
};
