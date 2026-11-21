import * as THREE from 'three';
import { buildNormalTextureFromHeightDraw } from '../textures/normalMapHelper';

const backgroundTextureCache = new Map<string, THREE.CanvasTexture>();
const linearDataTextureCache = new Map<string, THREE.CanvasTexture>();

export function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  cacheKey?: string
): THREE.CanvasTexture {
  if (cacheKey && backgroundTextureCache.has(cacheKey)) {
    return backgroundTextureCache.get(cacheKey)!;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;

  if (cacheKey) {
    tex.userData.isSharedCache = true;
    backgroundTextureCache.set(cacheKey, tex);
  }
  return tex;
}

export function createLinearDataTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  cacheKey?: string
): THREE.CanvasTexture {
  if (cacheKey && linearDataTextureCache.has(cacheKey)) {
    return linearDataTextureCache.get(cacheKey)!;
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;

  if (cacheKey) {
    tex.userData.isSharedCache = true;
    linearDataTextureCache.set(cacheKey, tex);
  }
  return tex;
}

export function createNormalMapTexture(
  width: number,
  height: number,
  drawHeight: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  strength: number = 2.2,
  cacheKey?: string
): THREE.CanvasTexture {
  if (cacheKey && linearDataTextureCache.has(cacheKey)) {
    return linearDataTextureCache.get(cacheKey)!;
  }

  const tex = buildNormalTextureFromHeightDraw(width, height, drawHeight, strength, true);

  if (cacheKey) {
    tex.userData.isSharedCache = true;
    linearDataTextureCache.set(cacheKey, tex);
  }
  return tex;
}
