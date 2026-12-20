import * as THREE from 'three';
import { AntiAliasingMode, GameScreen, GameSettings, GraphicsQualityPreset } from '../game/types';
import { resolveGraphicsPresetSettings } from '../hooks/useGameSettings';
import { sessionCoordinator } from '../core/sessionCoordinator';

export interface ViewerGraphicsPrefs {
  preset: GraphicsQualityPreset;
  antiAliasing: AntiAliasingMode;
  targetFps: 30 | 60 | 120;
  shadowsEnabled: boolean;
  resolutionScale: number;
  isMobile: boolean;
  isSoftwareGl: boolean;
  isLowEndDevice: boolean;
}

let cachedSoftwareGl: boolean | null = null;
let cachedLowEndDevice: boolean | null = null;
let cachedRendererString: string | null = null;

function probeGlRendererString(): string {
  if (cachedRendererString !== null) return cachedRendererString;
  if (typeof document === 'undefined') {
    cachedRendererString = '';
    return '';
  }
  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      probeCanvas.getContext('webgl2') ||
      probeCanvas.getContext('webgl') ||
      probeCanvas.getContext('experimental-webgl');
    if (gl && 'getParameter' in gl) {
      const wgl = gl as WebGLRenderingContext;
      const dbg = wgl.getExtension('WEBGL_debug_renderer_info');
      cachedRendererString = dbg
        ? String(wgl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
        : String(wgl.getParameter(wgl.RENDERER) || '');
      const loseExt = wgl.getExtension('WEBGL_lose_context');
      loseExt?.loseContext();
    } else {
      cachedRendererString = '';
    }
  } catch {
    cachedRendererString = '';
  }
  return cachedRendererString;
}

export function detectViewerSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  const rStr = probeGlRendererString();
  cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render|ANGLE.*Google/i.test(
    rStr
  );
  return cachedSoftwareGl;
}

export function detectViewerLowEndDevice(): boolean {
  if (cachedLowEndDevice !== null) return cachedLowEndDevice;
  if (detectViewerSoftwareGl()) {
    cachedLowEndDevice = true;
    return true;
  }
  if (typeof navigator === 'undefined') {
    cachedLowEndDevice = false;
    return false;
  }
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 8;
  const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 8;
  const rStr = probeGlRendererString();
  const weakGpu =
    /Mali-4|Mali-T|Mali-G3|Mali-G5|Adreno.*(3|4|50|51|53|61)|PowerVR|Intel.*UHD|Intel.*HD Graphics|Microsoft Basic/i.test(
      rStr
    );
  cachedLowEndDevice = cores <= 4 || mem <= 4 || weakGpu;
  return cachedLowEndDevice;
}

export function detectViewerIsMobile(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const ua = navigator.userAgent || '';
  const hasTouch =
    (typeof window !== 'undefined' && 'ontouchstart' in window) ||
    (typeof nav.maxTouchPoints === 'number' && nav.maxTouchPoints > 0);
  const coarsePointer =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const minDim =
    typeof window !== 'undefined'
      ? Math.min(window.innerWidth || 1280, window.innerHeight || 720)
      : 1280;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (coarsePointer && hasTouch && minDim <= 1024);
}

export function readViewerGraphicsPrefs(settings?: Partial<GameSettings>): ViewerGraphicsPrefs {
  let preset: GraphicsQualityPreset = settings?.graphicsPreset || 'balanced';
  if (!settings?.graphicsPreset) {
    try {
      const gp = localStorage.getItem('mb_graphics_preset');
      if (gp === 'performance' || gp === 'balanced' || gp === 'ultra' || gp === 'custom') {
        preset = gp;
      }
    } catch {}
  }

  const defaults = resolveGraphicsPresetSettings(preset);
  let antiAliasing: AntiAliasingMode = settings?.antiAliasing || defaults.antiAliasing;
  let targetFps: 30 | 60 | 120 = settings?.targetFps || defaults.targetFps;
  let shadowsEnabled =
    settings?.shadowsEnabled !== undefined ? settings.shadowsEnabled : defaults.shadowsEnabled;
  let resolutionScale =
    settings?.resolutionScale !== undefined ? settings.resolutionScale : defaults.resolutionScale;

  if (!settings) {
    try {
      const aa = localStorage.getItem('mb_anti_aliasing');
      if (aa === 'off' || aa === 'fxaa' || aa === 'msaa_ultra') {
        antiAliasing = aa;
      }
      const fps = localStorage.getItem('mb_target_fps');
      if (fps !== null) {
        const parsed = parseInt(fps, 10);
        if (parsed === 30 || parsed === 60 || parsed === 120) targetFps = parsed;
      }
      const sh = localStorage.getItem('mb_shadows');
      if (sh === 'true' || sh === 'false') shadowsEnabled = sh === 'true';
      const rs = localStorage.getItem('mb_res_scale');
      if (rs !== null) {
        const parsed = parseFloat(rs);
        if (!isNaN(parsed) && parsed >= 0.5 && parsed <= 2.0) resolutionScale = parsed;
      }
    } catch {}
  }

  return {
    preset,
    antiAliasing,
    targetFps,
    shadowsEnabled,
    resolutionScale,
    isMobile: detectViewerIsMobile(),
    isSoftwareGl: detectViewerSoftwareGl(),
    isLowEndDevice: detectViewerLowEndDevice(),
  };
}

export function getUiViewerDpr(prefs: ViewerGraphicsPrefs, maxDesktopDpr = 1.5): number {
  const nativeDpr =
    typeof window !== 'undefined' ? Math.max(1.0, Math.min(3.0, window.devicePixelRatio || 1)) : 1.0;

  if (prefs.isSoftwareGl || prefs.preset === 'performance') {
    return Math.min(nativeDpr, 1.0);
  }
  if (prefs.isLowEndDevice && prefs.preset !== 'custom') {
    return Math.min(nativeDpr, prefs.preset === 'ultra' ? 1.15 : 1.0);
  }
  if (prefs.preset === 'custom') {
    const scaled = Math.max(0.65, Math.min(maxDesktopDpr, prefs.resolutionScale));
    return Math.min(nativeDpr, scaled);
  }
  if (prefs.preset === 'ultra') {
    const cap = prefs.isMobile ? 1.45 : Math.min(1.75, maxDesktopDpr);
    return Math.min(nativeDpr, cap);
  }
  // balanced
  const balancedCap = prefs.isMobile ? 1.15 : Math.min(1.25, maxDesktopDpr);
  return Math.min(nativeDpr, balancedCap);
}

export function shouldUseUiViewerAntialias(prefs: ViewerGraphicsPrefs): boolean {
  if (prefs.isSoftwareGl || prefs.preset === 'performance') return false;
  if (prefs.isLowEndDevice && prefs.preset !== 'ultra') return false;
  return prefs.antiAliasing !== 'off';
}

export function resolveUiViewerTargetFps(
  preferredFps: number,
  prefs: ViewerGraphicsPrefs
): number {
  const userCap = prefs.targetFps || 60;
  if (prefs.isSoftwareGl || prefs.preset === 'performance' || prefs.isLowEndDevice) {
    return Math.min(preferredFps, userCap, 30);
  }
  if (prefs.isMobile && prefs.preset !== 'ultra') {
    return Math.min(preferredFps, userCap, 45);
  }
  return Math.min(preferredFps, userCap);
}

export function isRendererContextLost(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    return !!gl && gl.isContextLost();
  } catch {
    return true;
  }
}

export interface ViewerRenderLoopOptions {
  element: HTMLElement;
  targetFps: number;
  onFrame: (dt: number, elapsed: number) => void;
  mode?: 'continuous' | 'on-demand';
  screenGroup?: GameScreen | GameScreen[];
  pauseOnModal?: boolean;
}

export interface ViewerRenderLoopHandle {
  stop: () => void;
  wake: () => void;
  requestRender: () => void;
}

interface SharedLoopEntry {
  disposed: boolean;
  mode: 'continuous' | 'on-demand';
  clampedFps: number;
  minIntervalMs: number;
  lastRenderTime: number;
  elapsed: number;
  isElementVisible: boolean;
  isTabVisible: boolean;
  dirtyRequests: number;
  screenList: GameScreen[] | null;
  pauseOnModal: boolean;
  onFrame: (dt: number, elapsed: number) => void;
  matchesContext: () => boolean;
  canRunContinuous: () => boolean;
}

const registeredLoops = new Set<SharedLoopEntry>();
let masterRafId = 0;
let globalListenersAttached = false;

function matchesEntryScreen(entry: SharedLoopEntry): boolean {
  if (entry.screenList && entry.screenList.length > 0) {
    const cur = sessionCoordinator.getCurrentScreen();
    if (!entry.screenList.includes(cur)) return false;
  }
  if (entry.pauseOnModal && sessionCoordinator.hasBlockingModal()) {
    return false;
  }
  return true;
}

sessionCoordinator.registerViewerStatsProvider(() => {
  let activeLoops = 0;
  registeredLoops.forEach((entry) => {
    if (entry.canRunContinuous() || entry.dirtyRequests > 0) {
      activeLoops++;
    }
  });
  return {
    totalViewers: registeredLoops.size,
    activeLoops,
  };
});

function ensureMasterTickerScheduled(): void {
  if (masterRafId !== 0 || typeof requestAnimationFrame === 'undefined') return;
  let needsTick = false;
  registeredLoops.forEach((entry) => {
    if (entry.canRunContinuous() || (entry.dirtyRequests > 0 && !entry.disposed && entry.isTabVisible)) {
      needsTick = true;
    }
  });
  if (needsTick) {
    masterRafId = requestAnimationFrame(masterTick);
  }
}

function handleGlobalVisibilityChange(): void {
  const visible = typeof document === 'undefined' ? true : !document.hidden;
  registeredLoops.forEach((entry) => {
    entry.isTabVisible = visible;
    if (visible) {
      entry.lastRenderTime = 0;
    }
  });
  if (visible) {
    ensureMasterTickerScheduled();
  } else if (masterRafId !== 0) {
    cancelAnimationFrame(masterRafId);
    masterRafId = 0;
  }
}

function ensureGlobalListeners(): void {
  if (globalListenersAttached) return;
  globalListenersAttached = true;
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleGlobalVisibilityChange);
  }
  sessionCoordinator.subscribeScreenState(() => {
    registeredLoops.forEach((entry) => {
      if (entry.canRunContinuous()) {
        entry.lastRenderTime = 0;
      }
    });
    ensureMasterTickerScheduled();
  });
}

function masterTick(now: number): void {
  masterRafId = 0;
  let keepRunning = false;

  registeredLoops.forEach((entry) => {
    if (entry.disposed || !entry.isTabVisible || !entry.isElementVisible) {
      return;
    }

    const screenAllowed = entry.matchesContext();

    if (entry.dirtyRequests > 0) {
      entry.dirtyRequests = 0;
      const dt = 1 / entry.clampedFps;
      entry.elapsed += dt;
      entry.lastRenderTime = now;
      entry.onFrame(dt, entry.elapsed);
      if (entry.mode === 'continuous' && screenAllowed) {
        keepRunning = true;
      }
      return;
    }

    if (entry.mode !== 'continuous' || !screenAllowed) {
      return;
    }

    keepRunning = true;

    if (entry.minIntervalMs > 0 && entry.lastRenderTime > 0) {
      const sinceLast = now - entry.lastRenderTime;
      if (sinceLast < entry.minIntervalMs - 0.8) {
        return;
      }
    }

    const rawDtSec =
      entry.lastRenderTime > 0 ? (now - entry.lastRenderTime) / 1000 : 1 / entry.clampedFps;
    const dt = Math.min(0.05, Math.max(0.001, rawDtSec));
    entry.elapsed += dt;
    entry.lastRenderTime = now;
    entry.onFrame(dt, entry.elapsed);
  });

  if (keepRunning && masterRafId === 0) {
    masterRafId = requestAnimationFrame(masterTick);
  }
}

export function startViewerRenderLoop({
  element,
  targetFps,
  onFrame,
  mode = 'continuous',
  screenGroup,
  pauseOnModal = false,
}: ViewerRenderLoopOptions): ViewerRenderLoopHandle {
  ensureGlobalListeners();

  const clampedFps = Math.max(15, Math.min(120, targetFps));
  const screenList = screenGroup
    ? Array.isArray(screenGroup)
      ? screenGroup
      : [screenGroup]
    : null;

  const entry: SharedLoopEntry = {
    disposed: false,
    mode,
    clampedFps,
    minIntervalMs: clampedFps >= 120 ? 0 : 1000 / clampedFps,
    lastRenderTime: 0,
    elapsed: 0,
    isElementVisible: true,
    isTabVisible: typeof document === 'undefined' ? true : !document.hidden,
    dirtyRequests: 0,
    screenList,
    pauseOnModal,
    onFrame,
    matchesContext: () => matchesEntryScreen(entry),
    canRunContinuous: () =>
      !entry.disposed &&
      entry.mode === 'continuous' &&
      entry.isElementVisible &&
      entry.isTabVisible &&
      matchesEntryScreen(entry),
  };

  let observer: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver(
      (entries) => {
        if (entry.disposed || entries.length === 0) return;
        entry.isElementVisible = entries[entries.length - 1].isIntersecting;
        if (entry.isElementVisible) {
          entry.lastRenderTime = 0;
          ensureMasterTickerScheduled();
        }
      },
      { threshold: 0.01 }
    );
    observer.observe(element);
  }

  registeredLoops.add(entry);

  // Render first frame synchronously so newly mounted viewers show immediately with zero flash
  entry.lastRenderTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  onFrame(1 / clampedFps, 0);
  ensureMasterTickerScheduled();

  return {
    wake: () => {
      if (entry.disposed) return;
      entry.lastRenderTime = 0;
      entry.dirtyRequests = 1;
      ensureMasterTickerScheduled();
    },
    requestRender: () => {
      if (entry.disposed) return;
      entry.dirtyRequests = 1;
      ensureMasterTickerScheduled();
    },
    stop: () => {
      entry.disposed = true;
      registeredLoops.delete(entry);
      observer?.disconnect();
      if (registeredLoops.size === 0 && masterRafId !== 0) {
        cancelAnimationFrame(masterRafId);
        masterRafId = 0;
      }
    },
  };
}
