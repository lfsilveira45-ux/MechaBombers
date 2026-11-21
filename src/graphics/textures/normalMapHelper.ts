import * as THREE from 'three';

/**
 * Generates a tileable Sobel normal map CanvasTexture from a procedural height canvas
 * using flat wrapping arithmetic with zero per-pixel closure allocations.
 */
export function createSobelNormalMapCanvas(
  srcData: Uint8ClampedArray,
  width: number,
  height: number,
  strength: number
): HTMLCanvasElement {
  const outCanvas = document.createElement('canvas');
  outCanvas.width = width;
  outCanvas.height = height;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(width, height);
  const dst = outImg.data;
  const inv255 = 1 / 255;

  for (let y = 0; y < height; y++) {
    const yPrev = (y === 0 ? height - 1 : y - 1) * width;
    const yCurr = y * width;
    const yNext = (y === height - 1 ? 0 : y + 1) * width;

    for (let x = 0; x < width; x++) {
      const xPrev = x === 0 ? width - 1 : x - 1;
      const xNext = x === width - 1 ? 0 : x + 1;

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
      const inv = 1 / Math.hypot(nx, ny, nz);

      const idx = (yCurr + x) * 4;
      dst[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

export function buildNormalTextureFromHeightDraw(
  width: number,
  height: number,
  drawHeight: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  strength: number,
  withMipmaps = true
): THREE.CanvasTexture {
  const src = document.createElement('canvas');
  src.width = width;
  src.height = height;
  const sCtx = src.getContext('2d')!;
  drawHeight(sCtx, width, height);
  const srcData = sCtx.getImageData(0, 0, width, height).data;

  const outCanvas = createSobelNormalMapCanvas(srcData, width, height, strength);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (withMipmaps) {
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 4;
  }
  tex.needsUpdate = true;
  tex.userData.isSharedCache = true;
  return tex;
}
