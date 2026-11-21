/**
 * MechaBombers - HUD Layout & Persistence Manager
 * Normalized coordinate system (0..1 within safe playable viewport),
 * resolution/safe-area clamping, and localStorage persistence.
 */

export type HUDElementId =
  | 'playerPanel'
  | 'timer'
  | 'cameraButton'
  | 'controlsButton'
  | 'pauseButton'
  | 'joystick'
  | 'bombButton'
  | 'gloveButton'
  | 'punchButton'
  | 'specialButton'
  | 'mountButton';

export interface HUDElementConfig {
  x: number; // Normalized center X (0..1 within safe viewport)
  y: number; // Normalized center Y (0..1 within safe viewport)
  scale: number; // Uniform scale multiplier (0.55..1.85)
  visible: boolean;
}

export interface HUDLayoutConfig {
  version: number;
  joystickSensitivity: number; // 0.5..1.5
  elements: Record<HUDElementId, HUDElementConfig>;
}

export interface SafeViewportRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface HUDElementMeta {
  id: HUDElementId;
  labelPt: string;
  labelEn: string;
  baseWidth: number;
  baseHeight: number;
  category: 'panel' | 'topBar' | 'movement' | 'action';
}

export const HUD_LAYOUT_STORAGE_KEY = 'mb_hud_layout_v1';
export const HUD_LAYOUT_VERSION = 1;
export const HUD_MIN_SCALE = 0.55;
export const HUD_MAX_SCALE = 1.85;

export const HUD_ELEMENT_ORDER: HUDElementId[] = [
  'playerPanel',
  'timer',
  'cameraButton',
  'controlsButton',
  'pauseButton',
  'joystick',
  'bombButton',
  'gloveButton',
  'punchButton',
  'specialButton',
  'mountButton',
];

export const HUD_ELEMENT_META: Record<HUDElementId, HUDElementMeta> = {
  playerPanel: {
    id: 'playerPanel',
    labelPt: 'Painel de Jogadores',
    labelEn: 'Players Panel',
    baseWidth: 224,
    baseHeight: 228,
    category: 'panel',
  },
  timer: {
    id: 'timer',
    labelPt: 'Cronômetro',
    labelEn: 'Match Timer',
    baseWidth: 136,
    baseHeight: 54,
    category: 'topBar',
  },
  cameraButton: {
    id: 'cameraButton',
    labelPt: 'Botão de Câmera',
    labelEn: 'Camera Button',
    baseWidth: 50,
    baseHeight: 50,
    category: 'topBar',
  },
  controlsButton: {
    id: 'controlsButton',
    labelPt: 'Botão de Controles',
    labelEn: 'Controls Button',
    baseWidth: 50,
    baseHeight: 50,
    category: 'topBar',
  },
  pauseButton: {
    id: 'pauseButton',
    labelPt: 'Botão de Pausa',
    labelEn: 'Pause Button',
    baseWidth: 50,
    baseHeight: 50,
    category: 'topBar',
  },
  joystick: {
    id: 'joystick',
    labelPt: 'Joystick Virtual',
    labelEn: 'Virtual Joystick',
    baseWidth: 162,
    baseHeight: 162,
    category: 'movement',
  },
  bombButton: {
    id: 'bombButton',
    labelPt: 'Botão de Bomba',
    labelEn: 'Bomb Button',
    baseWidth: 84,
    baseHeight: 84,
    category: 'action',
  },
  gloveButton: {
    id: 'gloveButton',
    labelPt: 'Botão de Luva',
    labelEn: 'Glove Button',
    baseWidth: 74,
    baseHeight: 74,
    category: 'action',
  },
  punchButton: {
    id: 'punchButton',
    labelPt: 'Botão de Soco',
    labelEn: 'Punch Button',
    baseWidth: 84,
    baseHeight: 84,
    category: 'action',
  },
  specialButton: {
    id: 'specialButton',
    labelPt: 'Habilidade Especial',
    labelEn: 'Special Ability',
    baseWidth: 74,
    baseHeight: 74,
    category: 'action',
  },
  mountButton: {
    id: 'mountButton',
    labelPt: 'Habilidade da Montaria',
    labelEn: 'Mount Ability',
    baseWidth: 74,
    baseHeight: 74,
    category: 'action',
  },
};

export function createDefaultHUDLayout(): HUDLayoutConfig {
  return {
    version: HUD_LAYOUT_VERSION,
    joystickSensitivity: 1.0,
    elements: {
      playerPanel: { x: 0.105, y: 0.215, scale: 1.0, visible: true },
      timer: { x: 0.785, y: 0.068, scale: 1.0, visible: true },
      cameraButton: { x: 0.865, y: 0.068, scale: 1.0, visible: true },
      controlsButton: { x: 0.912, y: 0.068, scale: 1.0, visible: true },
      pauseButton: { x: 0.959, y: 0.068, scale: 1.0, visible: true },
      joystick: { x: 0.12, y: 0.79, scale: 1.0, visible: true },
      gloveButton: { x: 0.822, y: 0.665, scale: 1.0, visible: true },
      punchButton: { x: 0.922, y: 0.595, scale: 1.0, visible: true },
      specialButton: { x: 0.808, y: 0.848, scale: 1.0, visible: true },
      bombButton: { x: 0.912, y: 0.825, scale: 1.0, visible: true },
      mountButton: { x: 0.718, y: 0.735, scale: 1.0, visible: true },
    },
  };
}

export function cloneHUDLayout(layout: HUDLayoutConfig): HUDLayoutConfig {
  const elements = {} as Record<HUDElementId, HUDElementConfig>;
  for (const id of HUD_ELEMENT_ORDER) {
    const src = layout.elements[id];
    elements[id] = {
      x: src.x,
      y: src.y,
      scale: src.scale,
      visible: src.visible !== false,
    };
  }
  return {
    version: layout.version,
    joystickSensitivity: layout.joystickSensitivity,
    elements,
  };
}

export function clampScale(scale: number): number {
  if (!Number.isFinite(scale)) return 1.0;
  return Math.max(HUD_MIN_SCALE, Math.min(HUD_MAX_SCALE, Math.round(scale * 100) / 100));
}

export function clampSensitivity(value: number): number {
  if (!Number.isFinite(value)) return 1.0;
  return Math.max(0.5, Math.min(1.5, Math.round(value * 20) / 20));
}

/**
 * Computes responsive UI density factor based on viewport dimensions so buttons remain
 * comfortable on phones, tablets, and 1440p monitors without covering the arena center.
 */
export function computeHudDensity(safeWidth: number, safeHeight: number): number {
  const ratioW = safeWidth / 1280;
  const ratioH = safeHeight / 720;
  const raw = Math.min(ratioW, ratioH);
  return Math.max(0.68, Math.min(1.16, raw));
}

/**
 * Reads device safe area insets (camera cutouts / notches / system bars) + base padding.
 */
export function readSafeViewportRect(viewportWidth: number, viewportHeight: number): SafeViewportRect {
  const w = Math.max(320, viewportWidth || 1280);
  const h = Math.max(240, viewportHeight || 720);

  let insetTop = 0;
  let insetRight = 0;
  let insetBottom = 0;
  let insetLeft = 0;

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const rootStyle = getComputedStyle(document.documentElement);
    insetTop = parseFloat(rootStyle.getPropertyValue('--sat') || '0') || 0;
    insetRight = parseFloat(rootStyle.getPropertyValue('--sar') || '0') || 0;
    insetBottom = parseFloat(rootStyle.getPropertyValue('--sab') || '0') || 0;
    insetLeft = parseFloat(rootStyle.getPropertyValue('--sal') || '0') || 0;
  }

  const edgePadX = w < 700 ? 8 : 14;
  const edgePadY = h < 480 ? 8 : 14;

  const left = Math.max(edgePadX, insetLeft + 8);
  const top = Math.max(edgePadY, insetTop + 8);
  const right = Math.max(edgePadX, insetRight + 8);
  const bottom = Math.max(edgePadY, insetBottom + 8);

  return {
    left,
    top,
    right,
    bottom,
    width: Math.max(200, w - left - right),
    height: Math.max(160, h - top - bottom),
  };
}

/**
 * Computes rendered pixel width & height of an element for a given layout config and viewport.
 */
export function getElementPixelSize(
  id: HUDElementId,
  scale: number,
  density: number,
  playerCount = 6
): { width: number; height: number } {
  const meta = HUD_ELEMENT_META[id];
  const effectiveScale = clampScale(scale) * density;
  let baseW = meta.baseWidth;
  let baseH = meta.baseHeight;
  if (id === 'playerPanel') {
    const rows = Math.max(1, Math.min(6, playerCount));
    baseH = rows * 34 + 18;
  }
  return {
    width: baseW * effectiveScale,
    height: baseH * effectiveScale,
  };
}

/**
 * Clamps normalized (x, y) center coordinates so the entire widget stays strictly inside SafeViewportRect.
 */
export function clampNormalizedPosition(
  id: HUDElementId,
  normX: number,
  normY: number,
  scale: number,
  safeRect: SafeViewportRect,
  playerCount = 6
): { x: number; y: number } {
  const density = computeHudDensity(safeRect.width, safeRect.height);
  const { width, height } = getElementPixelSize(id, scale, density, playerCount);

  const halfNormW = Math.min(0.48, (width * 0.5) / Math.max(1, safeRect.width));
  const halfNormH = Math.min(0.48, (height * 0.5) / Math.max(1, safeRect.height));

  const minX = halfNormW;
  const maxX = 1 - halfNormW;
  const minY = halfNormH;
  const maxY = 1 - halfNormH;

  const clampedX = Math.max(minX, Math.min(maxX, Number.isFinite(normX) ? normX : 0.5));
  const clampedY = Math.max(minY, Math.min(maxY, Number.isFinite(normY) ? normY : 0.5));

  return {
    x: Math.round(clampedX * 10000) / 10000,
    y: Math.round(clampedY * 10000) / 10000,
  };
}

/**
 * Resolves exact center pixel coordinates inside the full viewport for a HUD element,
 * ensuring top-right bar widgets never overlap each other on narrow mobile viewports unless moved apart.
 */
export interface ResolvedHUDPosition {
  centerX: number;
  centerY: number;
  normX: number;
  normY: number;
  width: number;
  height: number;
  effectiveScale: number;
}

export function resolveHUDElementScreenPosition(
  id: HUDElementId,
  layout: HUDLayoutConfig,
  safeRect: SafeViewportRect,
  playerCount = 6
): ResolvedHUDPosition {
  const cfg = layout.elements[id];
  const density = computeHudDensity(safeRect.width, safeRect.height);
  const scale = clampScale(cfg.scale);
  const { width, height } = getElementPixelSize(id, scale, density, playerCount);
  const clamped = clampNormalizedPosition(id, cfg.x, cfg.y, scale, safeRect, playerCount);

  return {
    centerX: safeRect.left + clamped.x * safeRect.width,
    centerY: safeRect.top + clamped.y * safeRect.height,
    normX: clamped.x,
    normY: clamped.y,
    width,
    height,
    effectiveScale: scale * density,
  };
}

/**
 * Checks whether the four top-right bar widgets form an aligned horizontal capsule group.
 */
export function areTopBarItemsGrouped(
  layout: HUDLayoutConfig,
  safeRect: SafeViewportRect
): boolean {
  const topIds: HUDElementId[] = ['timer', 'cameraButton', 'controlsButton', 'pauseButton'];
  const timerCfg = layout.elements.timer;
  const timerPos = resolveHUDElementScreenPosition('timer', layout, safeRect);

  // If user scaled or moved one widget far vertically or changed scale noticeably, treat as separate
  for (let i = 1; i < topIds.length; i++) {
    const id = topIds[i];
    const cfg = layout.elements[id];
    const pos = resolveHUDElementScreenPosition(id, layout, safeRect);
    if (Math.abs(pos.centerY - timerPos.centerY) > 22) return false;
    if (Math.abs(cfg.scale - timerCfg.scale) > 0.25) return false;
    if (pos.centerX <= timerPos.centerX) return false;
    // Check normalized horizontal distance wasn't dragged across the screen
    const prevCfg = layout.elements[topIds[i - 1]];
    if (cfg.x < prevCfg.x - 0.01 || cfg.x - prevCfg.x > 0.16) return false;
  }
  return true;
}

/**
 * Resolves all 10 HUD widget positions, packing grouped top-bar widgets without overlap on narrow viewports.
 */
export function resolveAllHUDPositions(
  layout: HUDLayoutConfig,
  safeRect: SafeViewportRect,
  playerCount = 6
): Record<HUDElementId, ResolvedHUDPosition> {
  const result = {} as Record<HUDElementId, ResolvedHUDPosition>;
  for (const id of HUD_ELEMENT_ORDER) {
    result[id] = resolveHUDElementScreenPosition(id, layout, safeRect, playerCount);
  }

  if (areTopBarItemsGrouped(layout, safeRect)) {
    const topIds: HUDElementId[] = ['timer', 'cameraButton', 'controlsButton', 'pauseButton'];
    const gap = Math.max(6, Math.round(8 * result.timer.effectiveScale));
    const avgY =
      topIds.reduce((sum, id) => sum + result[id].centerY, 0) / topIds.length;

    // Anchor right edge to pauseButton's resolved right edge (clamped inside safe area)
    const rightEdge = Math.min(
      safeRect.left + safeRect.width,
      result.pauseButton.centerX + result.pauseButton.width * 0.5
    );

    let cursorRight = rightEdge;
    for (let i = topIds.length - 1; i >= 0; i--) {
      const id = topIds[i];
      const item = result[id];
      const minCenterX = safeRect.left + item.width * 0.5;
      const targetCenterX = Math.max(minCenterX, cursorRight - item.width * 0.5);
      item.centerX = targetCenterX;
      item.centerY = avgY;
      item.normX = Math.round(((targetCenterX - safeRect.left) / Math.max(1, safeRect.width)) * 10000) / 10000;
      item.normY = Math.round(((avgY - safeRect.top) / Math.max(1, safeRect.height)) * 10000) / 10000;
      cursorRight = targetCenterX - item.width * 0.5 - gap;
    }
  }

  return result;
}

/**
 * Loads persisted HUD layout from localStorage with strict validation and defaults fallback.
 */
export function loadHUDLayout(): HUDLayoutConfig {
  const defaults = createDefaultHUDLayout();
  if (typeof window === 'undefined' || !window.localStorage) {
    return defaults;
  }

  try {
    const raw = window.localStorage.getItem(HUD_LAYOUT_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;

    const merged = cloneHUDLayout(defaults);
    if (typeof parsed.joystickSensitivity === 'number') {
      merged.joystickSensitivity = clampSensitivity(parsed.joystickSensitivity);
    }

    if (parsed.elements && typeof parsed.elements === 'object') {
      for (const id of HUD_ELEMENT_ORDER) {
        const entry = parsed.elements[id];
        if (entry && typeof entry === 'object') {
          merged.elements[id] = {
            x: typeof entry.x === 'number' && Number.isFinite(entry.x)
              ? Math.max(0, Math.min(1, entry.x))
              : defaults.elements[id].x,
            y: typeof entry.y === 'number' && Number.isFinite(entry.y)
              ? Math.max(0, Math.min(1, entry.y))
              : defaults.elements[id].y,
            scale: typeof entry.scale === 'number'
              ? clampScale(entry.scale)
              : defaults.elements[id].scale,
            visible: typeof entry.visible === 'boolean' ? entry.visible : true,
          };
        }
      }
    }

    return merged;
  } catch {
    return defaults;
  }
}

export function saveHUDLayout(layout: HUDLayoutConfig): HUDLayoutConfig {
  const sanitized = cloneHUDLayout(layout);
  sanitized.version = HUD_LAYOUT_VERSION;
  sanitized.joystickSensitivity = clampSensitivity(sanitized.joystickSensitivity);
  for (const id of HUD_ELEMENT_ORDER) {
    const el = sanitized.elements[id];
    el.x = Math.max(0, Math.min(1, el.x));
    el.y = Math.max(0, Math.min(1, el.y));
    el.scale = clampScale(el.scale);
  }

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(HUD_LAYOUT_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // Ignore storage quota errors
    }
  }
  return sanitized;
}

export function resetHUDLayoutStorage(): HUDLayoutConfig {
  const defaults = createDefaultHUDLayout();
  return saveHUDLayout(defaults);
}
