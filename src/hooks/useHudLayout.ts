import { useState, useEffect, useCallback } from 'react';
import {
  HUDLayoutConfig,
  SafeViewportRect,
  loadHUDLayout,
  saveHUDLayout,
  resetHUDLayoutStorage,
  readSafeViewportRect,
} from '../game/hudLayout';

export function useHudLayout() {
  const [hudLayout, setHudLayout] = useState<HUDLayoutConfig>(() => loadHUDLayout());
  const [safeRect, setSafeRect] = useState<SafeViewportRect>(() =>
    readSafeViewportRect(
      typeof window !== 'undefined' ? window.innerWidth : 1280,
      typeof window !== 'undefined' ? window.innerHeight : 720
    )
  );

  useEffect(() => {
    const updateSafeViewport = () => {
      const vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
      const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      setSafeRect(readSafeViewportRect(vw, vh));
    };

    updateSafeViewport();
    window.addEventListener('resize', updateSafeViewport);
    window.addEventListener('orientationchange', updateSafeViewport);
    window.visualViewport?.addEventListener('resize', updateSafeViewport);

    return () => {
      window.removeEventListener('resize', updateSafeViewport);
      window.removeEventListener('orientationchange', updateSafeViewport);
      window.visualViewport?.removeEventListener('resize', updateSafeViewport);
    };
  }, []);

  const updateHudLayout = useCallback((nextLayout: HUDLayoutConfig) => {
    const persisted = saveHUDLayout(nextLayout);
    setHudLayout(persisted);
  }, []);

  const resetHudLayout = useCallback(() => {
    const defaults = resetHUDLayoutStorage();
    setHudLayout(defaults);
    return defaults;
  }, []);

  return {
    hudLayout,
    safeRect,
    updateHudLayout,
    resetHudLayout,
  };
}
