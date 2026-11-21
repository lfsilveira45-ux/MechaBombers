import { useState, useEffect, useRef, useCallback, MutableRefObject } from 'react';
import { GameSettings, DEFAULT_CUSTOM_ITEMS } from '../game/types';
import { sound } from '../audio/soundEngine';
import type { SceneManager } from '../graphics/sceneManager';

function loadInitialSettings(): GameSettings {
  let savedMusic = 0.45;
  let savedSfx = 0.8;
  let savedPreset: GameSettings['graphicsPreset'] = 'balanced';
  let savedAA: GameSettings['antiAliasing'] = 'msaa_ultra';
  let savedFps: GameSettings['targetFps'] = 60;
  let savedParticles: GameSettings['particleQuality'] = 'high';

  try {
    const m = localStorage.getItem('mb_music_volume');
    if (m !== null) {
      const val = parseFloat(m);
      if (!isNaN(val)) savedMusic = Math.max(0, Math.min(1, val));
    }
    const s = localStorage.getItem('mb_sfx_volume');
    if (s !== null) {
      const val = parseFloat(s);
      if (!isNaN(val)) savedSfx = Math.max(0, Math.min(1, val));
    }
    const gp = localStorage.getItem('mb_graphics_preset');
    if (gp === 'performance' || gp === 'balanced' || gp === 'ultra' || gp === 'custom') {
      savedPreset = gp;
    }
    const aa = localStorage.getItem('mb_anti_aliasing');
    if (aa === 'off' || aa === 'fxaa' || aa === 'msaa_ultra') {
      savedAA = aa;
    }
    try {
      localStorage.removeItem('mb_resolution_scale');
    } catch {}
    const fps = localStorage.getItem('mb_target_fps');
    if (fps !== null) {
      const fVal = parseInt(fps, 10);
      if (fVal === 30 || fVal === 60 || fVal === 120) savedFps = fVal;
    }
    const pq = localStorage.getItem('mb_particle_quality');
    if (pq === 'low' || pq === 'high') savedParticles = pq;
  } catch {
    // Ignore storage errors in restricted contexts
  }

  return {
    roundDuration: 180,
    roundsToWin: 3,
    suddenDeath: true,
    eggSpawnRate: 'normal',
    theme: 'meadow',
    arenaSize: 17,
    arenaMode: 'standard',
    customItems: DEFAULT_CUSTOM_ITEMS,
    sfxVolume: savedSfx,
    musicVolume: savedMusic,
    showScanlines: false,
    language: 'pt',
    graphicsPreset: savedPreset,
    antiAliasing: savedAA,
    targetFps: savedFps,
    particleQuality: savedParticles,
  };
}

export function useGameSettings(sceneManagerRef: MutableRefObject<SceneManager | null>) {
  const [settings, setSettings] = useState<GameSettings>(loadInitialSettings);
  const settingsRef = useRef<GameSettings>(settings);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // Sync initial volumes with sound engine on mount
  useEffect(() => {
    sound.setMusicVolume(settings.musicVolume);
    sound.setSfxVolume(settings.sfxVolume);
  }, []);

  const handleUpdateSettings = useCallback(
    (newSettings: Partial<GameSettings>) => {
      setSettings((prev) => {
        const updated = { ...prev, ...newSettings };
        if (newSettings.musicVolume !== undefined) {
          sound.setMusicVolume(newSettings.musicVolume);
          try {
            localStorage.setItem('mb_music_volume', String(newSettings.musicVolume));
          } catch {}
        }
        if (newSettings.sfxVolume !== undefined) {
          sound.setSfxVolume(newSettings.sfxVolume);
          try {
            localStorage.setItem('mb_sfx_volume', String(newSettings.sfxVolume));
          } catch {}
        }
        if (newSettings.graphicsPreset !== undefined) {
          try {
            localStorage.setItem('mb_graphics_preset', newSettings.graphicsPreset);
          } catch {}
        }
        if (newSettings.antiAliasing !== undefined) {
          try {
            localStorage.setItem('mb_anti_aliasing', newSettings.antiAliasing);
          } catch {}
        }
        if (newSettings.targetFps !== undefined) {
          try {
            localStorage.setItem('mb_target_fps', String(newSettings.targetFps));
          } catch {}
        }
        if (newSettings.particleQuality !== undefined) {
          try {
            localStorage.setItem('mb_particle_quality', newSettings.particleQuality);
          } catch {}
        }

        if (sceneManagerRef.current) {
          sceneManagerRef.current.applyGraphicsSettings(updated);
        }

        return updated;
      });
    },
    [sceneManagerRef]
  );

  return {
    settings,
    settingsRef,
    handleUpdateSettings,
  };
}
