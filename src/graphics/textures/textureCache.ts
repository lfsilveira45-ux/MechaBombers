import * as THREE from 'three';
import { createSobelNormalMapCanvas } from './normalMapHelper';

interface TextureCacheEntry {
  texture: THREE.CanvasTexture;
  bytes: number;
  lastUsed: number;
  category: string;
}

// Cache generated textures with LRU metadata for bounded memory footprint
const textureCache = new Map<string, TextureCacheEntry>();
const linearTextureCache = new Map<string, TextureCacheEntry>();
let cacheAccessClock = 1;

function estimateCanvasTextureBytes(width: number, height: number, mipmaps = true): number {
  const base = Math.max(1, width) * Math.max(1, height) * 4;
  return mipmaps ? Math.round(base * 1.334) : base;
}

function inferTextureCategory(key: string): string {
  if (key.startsWith('char_') || key.includes('visor')) return 'character';
  if (key.startsWith('mount_')) return 'mount';
  if (
    key === 'pillar_shared_norm_v2' ||
    key === 'pillar_shared_rough_v2' ||
    key === 'soft_block_shared_norm_v2' ||
    key === 'soft_block_shared_rough_v2' ||
    key === 'conveyor_rough_v2'
  ) {
    return 'core';
  }
  if (
    key.startsWith('floor_') ||
    key.startsWith('curb_') ||
    key.startsWith('stadium_curb_') ||
    key.startsWith('pillar_') ||
    key.startsWith('soft_block_') ||
    key.startsWith('conveyor_') ||
    key.startsWith('grass_tile_') ||
    key.startsWith('meadow_') ||
    key.startsWith('lava_') ||
    key.startsWith('factory_') ||
    key.startsWith('desert_') ||
    key.startsWith('cyberpunk_') ||
    key.startsWith('ice_') ||
    key.startsWith('space_') ||
    key.startsWith('toxic_') ||
    key.startsWith('candy_') ||
    key.startsWith('haunted_') ||
    key.startsWith('urban_pavement_') ||
    key.startsWith('test_room_')
  ) {
    return 'arena';
  }
  if (key.startsWith('item_') || key.startsWith('bomb_') || key.startsWith('egg') || key.startsWith('powerup_')) {
    return 'item';
  }
  return 'core';
}

export function getCoreTextureCacheStats(): { count: number; totalBytes: number } {
  let count = 0;
  let totalBytes = 0;
  textureCache.forEach((entry) => {
    count++;
    totalBytes += entry.bytes;
  });
  linearTextureCache.forEach((entry) => {
    count++;
    totalBytes += entry.bytes;
  });
  return { count, totalBytes };
}

const THEME_KEEP_ALIASES: Record<string, string[]> = {
  ice_castle: ['ice_', 'glacial'],
  haunted_graveyard: ['haunted', 'graveyard'],
  toxic_sewer: ['toxic', 'biotoxic'],
  candy_park: ['candy'],
  space_station: ['space'],
};

export function evictCoreTextureCache(
  maxTotalBytes = 48 * 1024 * 1024,
  keepSubstrings: string[] = []
): number {
  const { totalBytes } = getCoreTextureCacheStats();
  if (totalBytes <= maxTotalBytes) return 0;

  const expandedKeeps: string[] = [];
  for (let i = 0; i < keepSubstrings.length; i++) {
    const token = keepSubstrings[i];
    if (!token) continue;
    expandedKeeps.push(token);
    const aliases = THEME_KEEP_ALIASES[token];
    if (aliases) {
      for (let j = 0; j < aliases.length; j++) {
        expandedKeeps.push(aliases[j]);
      }
    }
  }

  const candidates: Array<{
    map: Map<string, TextureCacheEntry>;
    key: string;
    entry: TextureCacheEntry;
  }> = [];

  const collect = (map: Map<string, TextureCacheEntry>) => {
    map.forEach((entry, key) => {
      if (entry.category === 'core') return;
      for (let i = 0; i < expandedKeeps.length; i++) {
        if (expandedKeeps[i] && key.includes(expandedKeeps[i])) return;
      }
      candidates.push({ map, key, entry });
    });
  };

  collect(textureCache);
  collect(linearTextureCache);
  candidates.sort((a, b) => a.entry.lastUsed - b.entry.lastUsed);

  let currentBytes = totalBytes;
  let evicted = 0;
  for (let i = 0; i < candidates.length && currentBytes > maxTotalBytes; i++) {
    const c = candidates[i];
    c.map.delete(c.key);
    c.entry.texture.userData.isEvicted = true;
    c.entry.texture.dispose();
    currentBytes -= c.entry.bytes;
    evicted++;
  }
  return evicted;
}

/**
 * Creates a lightweight CanvasTexture wrapper sharing the same backing canvas
 * so each scene/mesh can configure independent wrap/repeat UVs without mutating
 * cached singleton textures used by other active canvases.
 */
export function cloneTextureWithRepeat(
  source: THREE.CanvasTexture,
  repeatX: number,
  repeatY: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(source.image);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = source.magFilter;
  tex.minFilter = source.minFilter;
  tex.generateMipmaps = source.generateMipmaps;
  tex.anisotropy = source.anisotropy;
  tex.colorSpace = source.colorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralPBRMaps {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

/**
 * Deterministic PRNG (Mulberry32) so cached procedural textures render identically across devices & sessions.
 */
export function makeTexRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Helper to create and cache an sRGB CanvasTexture
 */
export function createCachedTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  wrapRepeat: boolean = false
): THREE.CanvasTexture {
  const existing = textureCache.get(key);
  if (existing) {
    existing.lastUsed = ++cacheAccessClock;
    return existing.texture;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  draw(ctx, width, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = wrapRepeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.wrapT = wrapRepeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  texture.userData.isSharedCache = true;

  textureCache.set(key, {
    texture,
    bytes: estimateCanvasTextureBytes(width, height, true),
    lastUsed: ++cacheAccessClock,
    category: inferTextureCategory(key),
  });
  return texture;
}

/**
 * Helper to create and cache a linear-space data CanvasTexture (roughnessMap / emissive data)
 */
export function createCachedLinearTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  wrapRepeat: boolean = true
): THREE.CanvasTexture {
  const existing = linearTextureCache.get(key);
  if (existing) {
    existing.lastUsed = ++cacheAccessClock;
    return existing.texture;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  draw(ctx, width, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = wrapRepeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.wrapT = wrapRepeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  texture.userData.isSharedCache = true;

  linearTextureCache.set(key, {
    texture,
    bytes: estimateCanvasTextureBytes(width, height, true),
    lastUsed: ++cacheAccessClock,
    category: inferTextureCategory(key),
  });
  return texture;
}

/**
 * Converts a grayscale height canvas into a tileable Sobel tangent-space Normal Map (THREE.NoColorSpace).
 */
export function createCachedNormalTexture(
  key: string,
  width: number,
  height: number,
  drawHeight: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  strength: number = 2.2,
  wrapRepeat: boolean = true
): THREE.CanvasTexture {
  const existing = linearTextureCache.get(key);
  if (existing) {
    existing.lastUsed = ++cacheAccessClock;
    return existing.texture;
  }

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = width;
  srcCanvas.height = height;
  const srcCtx = srcCanvas.getContext('2d')!;
  drawHeight(srcCtx, width, height);
  const srcData = srcCtx.getImageData(0, 0, width, height).data;

  let outCanvas: HTMLCanvasElement;
  if (wrapRepeat) {
    outCanvas = createSobelNormalMapCanvas(srcData, width, height, strength);
  } else {
    outCanvas = document.createElement('canvas');
    outCanvas.width = width;
    outCanvas.height = height;
    const outCtx = outCanvas.getContext('2d')!;
    const outImg = outCtx.createImageData(width, height);
    const dst = outImg.data;
    const inv255 = 1 / 255;

    for (let y = 0; y < height; y++) {
      const yPrev = Math.max(0, y - 1) * width;
      const yCurr = y * width;
      const yNext = Math.min(height - 1, y + 1) * width;
      for (let x = 0; x < width; x++) {
        const xPrev = Math.max(0, x - 1);
        const xNext = Math.min(width - 1, x + 1);

        const tl = srcData[(yPrev + xPrev) * 4] * inv255;
        const t = srcData[(yPrev + x) * 4] * inv255;
        const tr = srcData[(yPrev + xNext) * 4] * inv255;
        const l = srcData[(yCurr + xPrev) * 4] * inv255;
        const r = srcData[(yCurr + xNext) * 4] * inv255;
        const bl = srcData[(yNext + xPrev) * 4] * inv255;
        const b = srcData[(yNext + x) * 4] * inv255;
        const br = srcData[(yNext + xNext) * 4] * inv255;

        const dX = tr + 2 * r + br - (tl + 2 * l + bl);
        const dY = bl + 2 * b + br - (tl + 2 * t + tr);
        const nx = -dX * strength;
        const ny = -dY * strength;
        const nz = 1.0;
        const invLen = 1 / Math.hypot(nx, ny, nz);

        const idx = (yCurr + x) * 4;
        dst[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
        dst[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
        dst[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
        dst[idx + 3] = 255;
      }
    }
    outCtx.putImageData(outImg, 0, 0);
  }

  const texture = new THREE.CanvasTexture(outCanvas);
  texture.wrapS = wrapRepeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.wrapT = wrapRepeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  texture.userData.isSharedCache = true;

  linearTextureCache.set(key, {
    texture,
    bytes: estimateCanvasTextureBytes(width, height, true),
    lastUsed: ++cacheAccessClock,
    category: inferTextureCategory(key),
  });
  return texture;
}

export function drawGeometricSnowflake(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  strokeColor: string,
  lineWidth: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = strokeColor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = lineWidth;

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius);
    ctx.stroke();

    const c1 = radius * 0.66;
    const w1 = radius * 0.24;
    ctx.beginPath();
    ctx.moveTo(-w1, -c1 + w1 * 0.65);
    ctx.lineTo(0, -c1);
    ctx.lineTo(w1, -c1 + w1 * 0.65);
    ctx.stroke();

    const c2 = radius * 0.36;
    const w2 = radius * 0.16;
    ctx.beginPath();
    ctx.moveTo(-w2, -c2 + w2 * 0.65);
    ctx.lineTo(0, -c2);
    ctx.lineTo(w2, -c2 + w2 * 0.65);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -radius, lineWidth * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const r = radius * 0.16;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawGoldenEmblemStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fillColor = '#fde047',
  strokeColor = '#854d0e'
) {
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const outerA = (i * Math.PI * 2) / 5 - Math.PI / 2;
    const innerA = outerA + Math.PI / 5;
    const ox = cx + Math.cos(outerA) * outerR;
    const oy = cy + Math.sin(outerA) * outerR;
    const ix = cx + Math.cos(innerA) * innerR;
    const iy = cy + Math.sin(innerA) * innerR;
    if (i === 0) ctx.moveTo(ox, oy);
    else ctx.lineTo(ox, oy);
    ctx.lineTo(ix, iy);
  }
  ctx.closePath();
  ctx.fillStyle = fillColor;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = strokeColor;
  ctx.stroke();
}

