import { useState, useEffect, useRef, useCallback, MutableRefObject } from 'react';
import {
  GameSettings,
  DEFAULT_CUSTOM_ITEMS,
  GraphicsQualityPreset,
  PostProcessingQuality,
} from '../game/types';
import { uiAudio } from '../audio/gameAudioBridge';
import type { SceneManager } from '../graphics/sceneManager';
import { appResourceManager } from '../graphics/appResourceManager';

export type PresetGraphicsSlice = Pick<
  GameSettings,
  | 'antiAliasing'
  | 'particleQuality'
  | 'targetFps'
  | 'dynamicResolution'
  | 'resolutionScale'
  | 'shadowsEnabled'
  | 'postProcessingQuality'
>;

export const PRESET_GRAPHICS_DEFAULTS: Record<
  Exclude<GraphicsQualityPreset, 'custom'>,
  PresetGraphicsSlice
> = {
  performance: {
    antiAliasing: 'off',
    particleQuality: 'low',
    targetFps: 60,
    dynamicResolution: true,
    resolutionScale: 1.0,
    shadowsEnabled: false,
    postProcessingQuality: 'off',
  },
  balanced: {
    antiAliasing: 'fxaa',
    particleQuality: 'high',
    targetFps: 60,
    dynamicResolution: true,
    resolutionScale: 1.0,
    shadowsEnabled: true,
    postProcessingQuality: 'balanced',
  },
  ultra: {
    antiAliasing: 'msaa_ultra',
    particleQuality: 'high',
    targetFps: 120,
    dynamicResolution: false,
    resolutionScale: 1.75,
    shadowsEnabled: true,
    postProcessingQuality: 'high',
  },
};

export function resolveGraphicsPresetSettings(
  preset: GraphicsQualityPreset
): PresetGraphicsSlice {
  if (preset === 'performance' || preset === 'ultra') {
    return { ...PRESET_GRAPHICS_DEFAULTS[preset] };
  }
  return { ...PRESET_GRAPHICS_DEFAULTS.balanced };
}

function loadInitialSettings(): GameSettings {
  let savedMusic = 0.45;
  let savedSfx = 0.8;
  let savedPreset: GameSettings['graphicsPreset'] = 'balanced';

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
  } catch {
    // Ignore storage errors in restricted contexts
  }

  const defaults = resolveGraphicsPresetSettings(savedPreset);
  let savedAA = defaults.antiAliasing;
  let savedFps = defaults.targetFps;
  let savedParticles = defaults.particleQuality;
  let savedDynamicRes = defaults.dynamicResolution;
  let savedResScale = defaults.resolutionScale;
  let savedShadows = defaults.shadowsEnabled;
  let savedPostFx: PostProcessingQuality = defaults.postProcessingQuality;
  let savedPerfMonitor = false;

  try {
    const aa = localStorage.getItem('mb_anti_aliasing');
    if (aa === 'off' || aa === 'fxaa' || aa === 'msaa_ultra') {
      savedAA = aa;
    }
    const fps = localStorage.getItem('mb_target_fps');
    if (fps !== null) {
      const fVal = parseInt(fps, 10);
      if (fVal === 30 || fVal === 60 || fVal === 120) savedFps = fVal;
    }
    const pq = localStorage.getItem('mb_particle_quality');
    if (pq === 'low' || pq === 'high') savedParticles = pq;

    const dyn = localStorage.getItem('mb_dynamic_res');
    if (dyn === 'true' || dyn === 'false') savedDynamicRes = dyn === 'true';

    const rs = localStorage.getItem('mb_res_scale');
    if (rs !== null) {
      const parsed = parseFloat(rs);
      if (!isNaN(parsed) && parsed >= 0.5 && parsed <= 2.0) {
        savedResScale = parsed;
      }
    }

    const sh = localStorage.getItem('mb_shadows');
    if (sh === 'true' || sh === 'false') savedShadows = sh === 'true';

    const pfx = localStorage.getItem('mb_postfx');
    if (pfx === 'off' || pfx === 'balanced' || pfx === 'high') savedPostFx = pfx;

    const pm = localStorage.getItem('mb_perf_monitor');
    if (pm === 'true' || pm === 'false') savedPerfMonitor = pm === 'true';
  } catch {
    // Ignore storage errors in restricted contexts
  }

  let savedUiTheme: 'light' | 'dark' = 'light';
  try {
    const ut = localStorage.getItem('mb_ui_theme');
    if (ut === 'light' || ut === 'dark') {
      savedUiTheme = ut;
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', savedUiTheme === 'dark');
  }

  let savedBombsDestroyItems = true;
  try {
    const bdi = localStorage.getItem('mb_bombs_destroy_items');
    if (bdi === 'true' || bdi === 'false') {
      savedBombsDestroyItems = bdi === 'true';
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }

  let savedStoryAutoFitArenaCamera = true;
  try {
    const saf = localStorage.getItem('mb_story_autofit_arena_cam');
    if (saf === 'true' || saf === 'false') {
      savedStoryAutoFitArenaCamera = saf === 'true';
    }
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
    dynamicResolution: savedDynamicRes,
    resolutionScale: savedResScale,
    shadowsEnabled: savedShadows,
    postProcessingQuality: savedPostFx,
    showPerformanceMonitor: savedPerfMonitor,
    uiTheme: savedUiTheme,
    bombsDestroyItems: savedBombsDestroyItems,
    storyAutoFitArenaCamera: savedStoryAutoFitArenaCamera,
  };
}

export function useGameSettings(sceneManagerRef: MutableRefObject<SceneManager | null>) {
  const [settings, setSettings] = useState<GameSettings>(loadInitialSettings);
  const settingsRef = useRef<GameSettings>(settings);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // Sync initial volumes, theme class, and graphics context on mount
  useEffect(() => {
    uiAudio.setMusicVolume(settings.musicVolume);
    uiAudio.setSfxVolume(settings.sfxVolume);
    document.documentElement.classList.toggle('dark', settings.uiTheme === 'dark');
    appResourceManager.configureGraphicsContext({
      graphicsPreset: settings.graphicsPreset,
    });
  }, []);

  const handleUpdateSettings = useCallback(
    (newSettings: Partial<GameSettings>) => {
      setSettings((prev) => {
        const updated = { ...prev, ...newSettings };
        if (newSettings.musicVolume !== undefined) {
          uiAudio.setMusicVolume(newSettings.musicVolume);
          try {
            localStorage.setItem('mb_music_volume', String(newSettings.musicVolume));
          } catch {}
        }
        if (newSettings.sfxVolume !== undefined) {
          uiAudio.setSfxVolume(newSettings.sfxVolume);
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
        if (newSettings.dynamicResolution !== undefined) {
          try {
            localStorage.setItem('mb_dynamic_res', String(newSettings.dynamicResolution));
          } catch {}
        }
        if (newSettings.resolutionScale !== undefined) {
          try {
            localStorage.setItem('mb_res_scale', String(newSettings.resolutionScale));
          } catch {}
        }
        if (newSettings.shadowsEnabled !== undefined) {
          try {
            localStorage.setItem('mb_shadows', String(newSettings.shadowsEnabled));
          } catch {}
        }
        if (newSettings.postProcessingQuality !== undefined) {
          try {
            localStorage.setItem('mb_postfx', newSettings.postProcessingQuality);
          } catch {}
        }
        if (newSettings.showPerformanceMonitor !== undefined) {
          try {
            localStorage.setItem('mb_perf_monitor', String(newSettings.showPerformanceMonitor));
          } catch {}
        }
        if (newSettings.uiTheme !== undefined) {
          if (typeof document !== 'undefined') {
            document.documentElement.classList.toggle('dark', newSettings.uiTheme === 'dark');
          }
          try {
            localStorage.setItem('mb_ui_theme', newSettings.uiTheme);
          } catch {}
        }
        if (newSettings.bombsDestroyItems !== undefined) {
          try {
            localStorage.setItem('mb_bombs_destroy_items', String(newSettings.bombsDestroyItems));
          } catch {}
        }
        if (newSettings.storyAutoFitArenaCamera !== undefined) {
          try {
            localStorage.setItem(
              'mb_story_autofit_arena_cam',
              String(newSettings.storyAutoFitArenaCamera)
            );
          } catch {}
        }

        if (sceneManagerRef.current) {
          sceneManagerRef.current.applyGraphicsSettings(updated);
        } else if (newSettings.graphicsPreset !== undefined) {
          appResourceManager.configureGraphicsContext({
            graphicsPreset: updated.graphicsPreset,
          });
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
