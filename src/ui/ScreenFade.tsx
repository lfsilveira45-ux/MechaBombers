/**
 * MechaBombers - Screen Transition Fade In / Fade Out
 * Smooth transition fades between screens and matches.
 */

import React, { useEffect, useState } from 'react';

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
  const [opacity, setOpacity] = useState(0);

  useEffect(() => {
    if (active) {
      setOpacity(1);
      const timer = setTimeout(() => {
        if (onFadeOutComplete) onFadeOutComplete();
      }, durationMs);
      return () => clearTimeout(timer);
    } else {
      setOpacity(0);
      const timer = setTimeout(() => {
        if (onFadeInComplete) onFadeInComplete();
      }, durationMs);
      return () => clearTimeout(timer);
    }
  }, [active, durationMs, onFadeOutComplete, onFadeInComplete]);

  return (
    <div
      className="fixed inset-0 bg-[#0B0E14] pointer-events-none z-50 transition-opacity ease-in-out"
      style={{
        opacity,
        transitionDuration: `${durationMs}ms`,
      }}
    />
  );
};
