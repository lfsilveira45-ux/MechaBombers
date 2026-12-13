import * as THREE from 'three';
import { createSobelNormalMapCanvas } from '../textures/normalMapHelper';

export type SecondaryTextureCompressionMode = 'rgba8' | 'rgba4444_5551';

export interface SecondaryTextureProfile {
  resolutionScale: number;
  minDimension: number;
  maxDimension: number;
  compressionMode: SecondaryTextureCompressionMode;
  enableMipmaps: boolean;
  maxAnisotropy: number;
  maxCacheBytes: number;
  profileKey: string;
}

export interface SecondaryTextureOptions {
  repeatX?: number;
  repeatY?: number;
  wrapS?: THREE.Wrapping;
  wrapT?: THREE.Wrapping;
  pixelSpaceDraw?: boolean;
  allowCompression?: boolean;
}

interface BgTexCacheEntry {
  texture: THREE.Texture;
  bytes: number;
  lastUsed: number;
  themeGroup: string;
  profileKey: string;
}

const backgroundTextureCache = new Map<string, BgTexCacheEntry>();
const linearDataTextureCache = new Map<string, BgTexCacheEntry>();
let bgCacheClock = 1;
let currentBgThemeScope = 'shared';

let activeSecondaryProfile: SecondaryTextureProfile = {
  resolutionScale: 0.625,
  minDimension: 48,
  maxDimension: 512,
  compressionMode: 'rgba4444_5551',
  enableMipmaps: true,
  maxAnisotropy: 2,
  maxCacheBytes: 16 * 1024 * 1024,
  profileKey: 'balanced_0.625_c_m1',
};

// Precomputed sRGB byte -> Linear [0..1] lookup table (zero per-pixel pow overhead)
const SRGB_TO_LINEAR_LUT = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const s = i / 255;
  SRGB_TO_LINEAR_LUT[i] =
    s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

// 4x4 Bayer ordered dither matrix normalized to [0..1)
const BAYER_4X4 = new Float32Array([
  0 / 16, 8 / 16, 2 / 16, 10 / 16,
  12 / 16, 4 / 16, 14 / 16, 6 / 16,
  3 / 16, 11 / 16, 1 / 16, 9 / 16,
  15 / 16, 7 / 16, 13 / 16, 5 / 16,
]);

export function setSecondaryTextureProfile(profile: SecondaryTextureProfile): boolean {
  const changed = activeSecondaryProfile.profileKey !== profile.profileKey;
  activeSecondaryProfile = { ...profile };
  return changed;
}

export function getSecondaryTextureProfile(): SecondaryTextureProfile {
  return activeSecondaryProfile;
}

export function setBackgroundTextureScope(theme: string): void {
  currentBgThemeScope = theme || 'shared';
}

function estimateBgTexBytes(
  width: number,
  height: number,
  bytesPerPixel: number,
  withMipmaps: boolean
): number {
  const base = Math.max(1, width) * Math.max(1, height) * bytesPerPixel;
  return withMipmaps ? Math.round(base * 1.334) : base;
}

function resolveEntryTheme(key: string): string {
  if (key.startsWith('meadow_') || key.startsWith('grass_')) return 'meadow';
  if (key.startsWith('lava_')) return 'lava';
  if (key.startsWith('factory_')) return 'factory';
  if (key.startsWith('desert_') || key.startsWith('ruins_')) return 'desert';
  if (key.startsWith('cyber_') || key.startsWith('neo_')) return 'cyberpunk';
  if (key.startsWith('glacial_') || key.startsWith('ice_')) return 'ice_castle';
  if (key.startsWith('space_') || key.startsWith('cosmos_')) return 'space_station';
  if (key.startsWith('bio_') || key.startsWith('toxic_')) return 'toxic_sewer';
  if (key.startsWith('candy_')) return 'candy_park';
  if (key.startsWith('grave_') || key.startsWith('gy_')) return 'haunted_graveyard';
  return currentBgThemeScope;
}

function resolveScaledDimensions(width: number, height: number): { w: number; h: number } {
  if (width <= 2 && height <= 2) {
    return { w: Math.max(1, width), h: Math.max(1, height) };
  }
  const scale = activeSecondaryProfile.resolutionScale;
  const minFloorW = Math.min(width, activeSecondaryProfile.minDimension);
  const minFloorH = Math.min(height, activeSecondaryProfile.minDimension);

  let sw = Math.max(minFloorW, Math.round(width * scale));
  let sh = Math.max(minFloorH, Math.round(height * scale));

  const maxSide = Math.max(sw, sh);
  if (maxSide > activeSecondaryProfile.maxDimension) {
    const capScale = activeSecondaryProfile.maxDimension / maxSide;
    sw = Math.max(4, Math.round(sw * capScale));
    sh = Math.max(4, Math.round(sh * capScale));
  }

  if (width >= 4) sw = Math.max(4, (sw + 2) & ~3);
  if (height >= 4) sh = Math.max(4, (sh + 2) & ~3);

  return { w: Math.min(width, sw), h: Math.min(height, sh) };
}

function buildScopedCacheKey(cacheKey: string): string {
  return `${cacheKey}@${activeSecondaryProfile.profileKey}`;
}

export function getBackgroundTextureCacheStats(): { count: number; totalBytes: number } {
  let count = 0;
  let totalBytes = 0;
  backgroundTextureCache.forEach((entry) => {
    count++;
    totalBytes += entry.bytes;
  });
  linearDataTextureCache.forEach((entry) => {
    count++;
    totalBytes += entry.bytes;
  });
  return { count, totalBytes };
}

export function evictInactiveBackgroundTextures(
  activeTheme: string,
  maxBytes = activeSecondaryProfile.maxCacheBytes
): number {
  const { totalBytes } = getBackgroundTextureCacheStats();
  if (totalBytes <= maxBytes) return 0;

  const entries: Array<{
    map: Map<string, BgTexCacheEntry>;
    key: string;
    entry: BgTexCacheEntry;
    isStaleProfile: boolean;
  }> = [];

  const collect = (map: Map<string, BgTexCacheEntry>) => {
    map.forEach((entry, key) => {
      if (entry.themeGroup === activeTheme || entry.themeGroup === 'shared') return;
      entries.push({
        map,
        key,
        entry,
        isStaleProfile: entry.profileKey !== activeSecondaryProfile.profileKey,
      });
    });
  };
  collect(backgroundTextureCache);
  collect(linearDataTextureCache);

  // Evict inactive textures with outdated resolution/compression profiles first, then LRU
  entries.sort((a, b) => {
    if (a.isStaleProfile !== b.isStaleProfile) return a.isStaleProfile ? -1 : 1;
    return a.entry.lastUsed - b.entry.lastUsed;
  });

  let remaining = totalBytes;
  let evicted = 0;
  for (let i = 0; i < entries.length && remaining > maxBytes; i++) {
    const item = entries[i];
    item.map.delete(item.key);
    item.entry.texture.userData.isEvicted = true;
    item.entry.texture.dispose();
    remaining -= item.entry.bytes;
    evicted++;
  }
  return evicted;
}

export function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function applyCommonTextureParams(
  tex: THREE.Texture,
  options?: SecondaryTextureOptions,
  withMipmaps = activeSecondaryProfile.enableMipmaps
): void {
  tex.wrapS = options?.wrapS ?? THREE.RepeatWrapping;
  tex.wrapT = options?.wrapT ?? THREE.RepeatWrapping;
  if (
    options?.repeatX !== undefined ||
    options?.repeatY !== undefined
  ) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.generateMipmaps = withMipmaps;
  tex.minFilter = withMipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = withMipmaps ? activeSecondaryProfile.maxAnisotropy : 1;
  tex.needsUpdate = true;
}

/**
 * Compresses RGBA8 image data into a 16-bit WebGL2 DataTexture (RGB5_A1, 2 bytes/px)
 * when safe for visual fidelity, avoiding dark-tone linear quantization crush or alpha banding.
 */
function tryPackRGB5A1DataTexture(
  srcData: Uint8ClampedArray,
  w: number,
  h: number,
  isSrgb: boolean,
  options?: SecondaryTextureOptions
): { texture: THREE.DataTexture; bytes: number } | null {
  if (activeSecondaryProfile.compressionMode !== 'rgba4444_5551') return null;
  if (options?.allowCompression === false) return null;

  const pixelCount = w * h;
  let hasTranslucentAlpha = false;
  let darkVisiblePixels = 0;
  let visiblePixels = 0;

  for (let i = 0; i < srcData.length; i += 4) {
    const a = srcData[i + 3];
    if (a > 6 && a < 249) {
      hasTranslucentAlpha = true;
      break;
    }
    if (a >= 128) {
      visiblePixels++;
      if (isSrgb) {
        const r = srcData[i];
        const g = srcData[i + 1];
        const b = srcData[i + 2];
        if (r < 54 && g < 54 && b < 54) {
          darkVisiblePixels++;
        }
      }
    }
  }

  // Keep smooth alpha gradients or deep nocturnal textures in downscaled RGBA8 sRGB
  // so soft glows/fogs and dark stone/space shadows stay artifact-free.
  if (hasTranslucentAlpha) return null;
  if (isSrgb && visiblePixels > 0 && darkVisiblePixels / visiblePixels > 0.42) {
    return null;
  }

  const packed = new Uint16Array(pixelCount);
  const inv255 = 1 / 255;

  // Flip rows vertically at pack time so flipY = false matches CanvasTexture orientation everywhere
  for (let y = 0; y < h; y++) {
    const srcRow = (h - 1 - y) * w;
    const dstRow = y * w;
    const bayerRow = (y & 3) << 2;

    for (let x = 0; x < w; x++) {
      const sIdx = (srcRow + x) * 4;
      const dither = (BAYER_4X4[bayerRow + (x & 3)] - 0.46875) * (1 / 31);

      let lr: number;
      let lg: number;
      let lb: number;
      if (isSrgb) {
        lr = SRGB_TO_LINEAR_LUT[srcData[sIdx]];
        lg = SRGB_TO_LINEAR_LUT[srcData[sIdx + 1]];
        lb = SRGB_TO_LINEAR_LUT[srcData[sIdx + 2]];
      } else {
        lr = srcData[sIdx] * inv255;
        lg = srcData[sIdx + 1] * inv255;
        lb = srcData[sIdx + 2] * inv255;
      }

      const r5 = Math.max(0, Math.min(31, Math.round((lr + dither) * 31)));
      const g5 = Math.max(0, Math.min(31, Math.round((lg + dither) * 31)));
      const b5 = Math.max(0, Math.min(31, Math.round((lb + dither) * 31)));
      const a1 = srcData[sIdx + 3] >= 128 ? 1 : 0;

      packed[dstRow + x] = (r5 << 11) | (g5 << 6) | (b5 << 1) | a1;
    }
  }

  const tex = new THREE.DataTexture(
    packed,
    w,
    h,
    THREE.RGBAFormat,
    THREE.UnsignedShort5551Type
  );
  tex.colorSpace = THREE.NoColorSpace;
  tex.flipY = false;
  applyCommonTextureParams(tex, options, activeSecondaryProfile.enableMipmaps);

  return {
    texture: tex,
    bytes: estimateBgTexBytes(w, h, 2, activeSecondaryProfile.enableMipmaps),
  };
}

function renderScaledCanvas(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  pixelSpaceDraw = false
): { canvas: HTMLCanvasElement; w: number; h: number } {
  const { w, h } = resolveScaledDimensions(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (pixelSpaceDraw || (w === width && h === height)) {
    draw(ctx, w, h);
  } else {
    ctx.save();
    ctx.scale(w / width, h / height);
    draw(ctx, width, height);
    ctx.restore();
  }

  return { canvas, w, h };
}

export function createTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  cacheKey?: string,
  options?: SecondaryTextureOptions
): THREE.Texture {
  const scopedKey = cacheKey ? buildScopedCacheKey(cacheKey) : undefined;
  if (scopedKey) {
    const existing = backgroundTextureCache.get(scopedKey);
    if (existing) {
      existing.lastUsed = ++bgCacheClock;
      return existing.texture;
    }
  }

  const { canvas, w, h } = renderScaledCanvas(
    width,
    height,
    draw,
    Boolean(options?.pixelSpaceDraw)
  );

  let tex: THREE.Texture;
  let bytes: number;

  if (
    activeSecondaryProfile.compressionMode === 'rgba4444_5551' &&
    options?.allowCompression !== false
  ) {
    const ctx = canvas.getContext('2d')!;
    const imgData = ctx.getImageData(0, 0, w, h).data;
    const packed = tryPackRGB5A1DataTexture(imgData, w, h, true, options);
    if (packed) {
      tex = packed.texture;
      bytes = packed.bytes;
    } else {
      const cTex = new THREE.CanvasTexture(canvas);
      cTex.colorSpace = THREE.SRGBColorSpace;
      applyCommonTextureParams(cTex, options, activeSecondaryProfile.enableMipmaps);
      tex = cTex;
      bytes = estimateBgTexBytes(w, h, 4, activeSecondaryProfile.enableMipmaps);
    }
  } else {
    const cTex = new THREE.CanvasTexture(canvas);
    cTex.colorSpace = THREE.SRGBColorSpace;
    applyCommonTextureParams(cTex, options, activeSecondaryProfile.enableMipmaps);
    tex = cTex;
    bytes = estimateBgTexBytes(w, h, 4, activeSecondaryProfile.enableMipmaps);
  }

  if (scopedKey && cacheKey) {
    tex.userData.isSharedCache = true;
    tex.userData.bgProfileKey = activeSecondaryProfile.profileKey;
    backgroundTextureCache.set(scopedKey, {
      texture: tex,
      bytes,
      lastUsed: ++bgCacheClock,
      themeGroup: resolveEntryTheme(cacheKey),
      profileKey: activeSecondaryProfile.profileKey,
    });
  }
  return tex;
}

export function createLinearDataTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  cacheKey?: string,
  options?: SecondaryTextureOptions
): THREE.Texture {
  const scopedKey = cacheKey ? buildScopedCacheKey(cacheKey) : undefined;
  if (scopedKey) {
    const existing = linearDataTextureCache.get(scopedKey);
    if (existing) {
      existing.lastUsed = ++bgCacheClock;
      return existing.texture;
    }
  }

  const { canvas, w, h } = renderScaledCanvas(
    width,
    height,
    draw,
    Boolean(options?.pixelSpaceDraw)
  );

  let tex: THREE.Texture;
  let bytes: number;

  if (
    activeSecondaryProfile.compressionMode === 'rgba4444_5551' &&
    options?.allowCompression !== false
  ) {
    const ctx = canvas.getContext('2d')!;
    const imgData = ctx.getImageData(0, 0, w, h).data;
    const packed = tryPackRGB5A1DataTexture(imgData, w, h, false, options);
    if (packed) {
      tex = packed.texture;
      bytes = packed.bytes;
    } else {
      const cTex = new THREE.CanvasTexture(canvas);
      cTex.colorSpace = THREE.NoColorSpace;
      applyCommonTextureParams(cTex, options, activeSecondaryProfile.enableMipmaps);
      tex = cTex;
      bytes = estimateBgTexBytes(w, h, 4, activeSecondaryProfile.enableMipmaps);
    }
  } else {
    const cTex = new THREE.CanvasTexture(canvas);
    cTex.colorSpace = THREE.NoColorSpace;
    applyCommonTextureParams(cTex, options, activeSecondaryProfile.enableMipmaps);
    tex = cTex;
    bytes = estimateBgTexBytes(w, h, 4, activeSecondaryProfile.enableMipmaps);
  }

  if (scopedKey && cacheKey) {
    tex.userData.isSharedCache = true;
    tex.userData.bgProfileKey = activeSecondaryProfile.profileKey;
    linearDataTextureCache.set(scopedKey, {
      texture: tex,
      bytes,
      lastUsed: ++bgCacheClock,
      themeGroup: resolveEntryTheme(cacheKey),
      profileKey: activeSecondaryProfile.profileKey,
    });
  }
  return tex;
}

export function createNormalMapTexture(
  width: number,
  height: number,
  drawHeight: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  strength: number = 2.2,
  cacheKey?: string,
  options?: SecondaryTextureOptions
): THREE.Texture {
  const scopedKey = cacheKey ? buildScopedCacheKey(cacheKey) : undefined;
  if (scopedKey) {
    const existing = linearDataTextureCache.get(scopedKey);
    if (existing) {
      existing.lastUsed = ++bgCacheClock;
      return existing.texture;
    }
  }

  const { canvas: heightCanvas, w, h } = renderScaledCanvas(
    width,
    height,
    drawHeight,
    Boolean(options?.pixelSpaceDraw)
  );
  const hCtx = heightCanvas.getContext('2d')!;
  const srcData = hCtx.getImageData(0, 0, w, h).data;
  const normalCanvas = createSobelNormalMapCanvas(srcData, w, h, strength);

  let tex: THREE.Texture;
  let bytes: number;

  if (
    activeSecondaryProfile.compressionMode === 'rgba4444_5551' &&
    options?.allowCompression !== false
  ) {
    const nCtx = normalCanvas.getContext('2d')!;
    const nData = nCtx.getImageData(0, 0, w, h).data;
    const packed = tryPackRGB5A1DataTexture(nData, w, h, false, options);
    if (packed) {
      tex = packed.texture;
      bytes = packed.bytes;
    } else {
      const cTex = new THREE.CanvasTexture(normalCanvas);
      cTex.colorSpace = THREE.NoColorSpace;
      applyCommonTextureParams(cTex, options, activeSecondaryProfile.enableMipmaps);
      tex = cTex;
      bytes = estimateBgTexBytes(w, h, 4, activeSecondaryProfile.enableMipmaps);
    }
  } else {
    const cTex = new THREE.CanvasTexture(normalCanvas);
    cTex.colorSpace = THREE.NoColorSpace;
    applyCommonTextureParams(cTex, options, activeSecondaryProfile.enableMipmaps);
    tex = cTex;
    bytes = estimateBgTexBytes(w, h, 4, activeSecondaryProfile.enableMipmaps);
  }

  if (scopedKey && cacheKey) {
    tex.userData.isSharedCache = true;
    tex.userData.bgProfileKey = activeSecondaryProfile.profileKey;
    linearDataTextureCache.set(scopedKey, {
      texture: tex,
      bytes,
      lastUsed: ++bgCacheClock,
      themeGroup: resolveEntryTheme(cacheKey),
      profileKey: activeSecondaryProfile.profileKey,
    });
  }
  return tex;
}
