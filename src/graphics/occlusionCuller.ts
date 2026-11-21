import * as THREE from 'three';

export interface OccluderBox {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
}

/**
 * Conservative Low-Resolution CPU Software Occlusion Culler (Zero-GC)
 *
 * Rasterizes front-facing quads of opaque world-space AABBs onto a cache-resident
 * 64x36 NDC depth buffer using projective-invariant affine plane interpolation and
 * strict full-tile half-space coverage. Tested bounding boxes are culled ONLY when
 * every covered screen tile already holds a strictly closer occluder depth.
 */
export class OcclusionCuller {
  public static readonly GRID_W = 64;
  public static readonly GRID_H = 36;
  private static readonly TOTAL_CELLS = OcclusionCuller.GRID_W * OcclusionCuller.GRID_H;

  private readonly depthBuffer = new Float32Array(OcclusionCuller.TOTAL_CELLS);
  private readonly cachedStaticDepth = new Float32Array(OcclusionCuller.TOTAL_CELLS);
  private readonly viewProj = new THREE.Matrix4();
  private readonly projElements = new Float32Array(16);
  private readonly cachedViewProj = new Float32Array(16);
  private cachedLayoutVersion = -1;
  private hasStaticSnapshot = false;

  private camX = 0;
  private camY = 0;
  private camZ = 0;

  // Scratch buffers for 4 quad vertices (avoid per-call allocations)
  private readonly qx = new Float64Array(4);
  private readonly qy = new Float64Array(4);
  private readonly qz = new Float64Array(4);
  private readonly sx = new Float64Array(4);
  private readonly sy = new Float64Array(4);
  private readonly sz = new Float64Array(4);

  public begin(camera: THREE.Camera): void {
    camera.updateMatrixWorld();
    this.viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const e = this.viewProj.elements;
    for (let i = 0; i < 16; i++) {
      this.projElements[i] = e[i];
    }

    const cw = camera.matrixWorld.elements;
    this.camX = cw[12];
    this.camY = cw[13];
    this.camZ = cw[14];

    this.depthBuffer.fill(1.0);
  }

  /**
   * Prepares frame state and returns true if the cached static+soft-block depth grid
   * is still valid for this exact camera transform and soft-block layout version.
   */
  public beginWithStaticCache(camera: THREE.Camera, layoutVersion: number): boolean {
    camera.updateMatrixWorld();
    this.viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const e = this.viewProj.elements;
    let matrixMatch = this.hasStaticSnapshot && this.cachedLayoutVersion === layoutVersion;
    for (let i = 0; i < 16; i++) {
      const val = e[i];
      this.projElements[i] = val;
      if (matrixMatch && Math.abs(val - this.cachedViewProj[i]) > 1e-6) {
        matrixMatch = false;
      }
    }

    const cw = camera.matrixWorld.elements;
    this.camX = cw[12];
    this.camY = cw[13];
    this.camZ = cw[14];

    if (matrixMatch) {
      this.depthBuffer.set(this.cachedStaticDepth);
      return true;
    }

    this.depthBuffer.fill(1.0);
    return false;
  }

  public commitStaticCache(layoutVersion: number): void {
    this.cachedStaticDepth.set(this.depthBuffer);
    this.cachedViewProj.set(this.projElements);
    this.cachedLayoutVersion = layoutVersion;
    this.hasStaticSnapshot = true;
  }

  public invalidateStaticCache(): void {
    this.hasStaticSnapshot = false;
    this.cachedLayoutVersion = -1;
  }

  /**
   * Rasterizes an opaque world-space AABB conservatively into the depth grid.
   * Uses a tiny inward inset so edges/outlines never experience false occlusion.
   */
  public rasterizeBox(
    minX: number,
    minY: number,
    minZ: number,
    maxX: number,
    maxY: number,
    maxZ: number,
    insetXZ = 0.04,
    insetY = 0.03
  ): void {
    const x0 = minX + insetXZ;
    const x1 = maxX - insetXZ;
    const y0 = minY + insetY;
    const y1 = maxY - insetY;
    const z0 = minZ + insetXZ;
    const z1 = maxZ - insetXZ;

    if (x1 <= x0 || y1 <= y0 || z1 <= z0) return;

    // 1. Y front face (+Y or -Y)
    if (this.camY > y1) {
      this.qx[0] = x0; this.qy[0] = y1; this.qz[0] = z0;
      this.qx[1] = x0; this.qy[1] = y1; this.qz[1] = z1;
      this.qx[2] = x1; this.qy[2] = y1; this.qz[2] = z1;
      this.qx[3] = x1; this.qy[3] = y1; this.qz[3] = z0;
      this.rasterizeQuad();
    } else if (this.camY < y0) {
      this.qx[0] = x0; this.qy[0] = y0; this.qz[0] = z1;
      this.qx[1] = x0; this.qy[1] = y0; this.qz[1] = z0;
      this.qx[2] = x1; this.qy[2] = y0; this.qz[2] = z0;
      this.qx[3] = x1; this.qy[3] = y0; this.qz[3] = z1;
      this.rasterizeQuad();
    }

    // 2. Z front face (+Z or -Z)
    if (this.camZ > z1) {
      this.qx[0] = x0; this.qy[0] = y0; this.qz[0] = z1;
      this.qx[1] = x1; this.qy[1] = y0; this.qz[1] = z1;
      this.qx[2] = x1; this.qy[2] = y1; this.qz[2] = z1;
      this.qx[3] = x0; this.qy[3] = y1; this.qz[3] = z1;
      this.rasterizeQuad();
    } else if (this.camZ < z0) {
      this.qx[0] = x1; this.qy[0] = y0; this.qz[0] = z0;
      this.qx[1] = x0; this.qy[1] = y0; this.qz[1] = z0;
      this.qx[2] = x0; this.qy[2] = y1; this.qz[2] = z0;
      this.qx[3] = x1; this.qy[3] = y1; this.qz[3] = z0;
      this.rasterizeQuad();
    }

    // 3. X front face (+X or -X)
    if (this.camX > x1) {
      this.qx[0] = x1; this.qy[0] = y0; this.qz[0] = z1;
      this.qx[1] = x1; this.qy[1] = y0; this.qz[1] = z0;
      this.qx[2] = x1; this.qy[2] = y1; this.qz[2] = z0;
      this.qx[3] = x1; this.qy[3] = y1; this.qz[3] = z1;
      this.rasterizeQuad();
    } else if (this.camX < x0) {
      this.qx[0] = x0; this.qy[0] = y0; this.qz[0] = z0;
      this.qx[1] = x0; this.qy[1] = y0; this.qz[1] = z1;
      this.qx[2] = x0; this.qy[2] = y1; this.qz[2] = z1;
      this.qx[3] = x0; this.qy[3] = y1; this.qz[3] = z0;
      this.rasterizeQuad();
    }
  }

  private rasterizeQuad(): void {
    const m = this.projElements;
    const W = OcclusionCuller.GRID_W;
    const H = OcclusionCuller.GRID_H;

    let minSX = W;
    let maxSX = -1;
    let minSY = H;
    let maxSY = -1;
    let faceMaxZ = -1;

    for (let i = 0; i < 4; i++) {
      const x = this.qx[i];
      const y = this.qy[i];
      const z = this.qz[i];

      const w = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (w <= 0.2) return; // Near-plane intersection -> skip conservatively

      const invW = 1.0 / w;
      const ndcX = (m[0] * x + m[4] * y + m[8] * z + m[12]) * invW;
      const ndcY = (m[1] * x + m[5] * y + m[9] * z + m[13]) * invW;
      const ndcZ = (m[2] * x + m[6] * y + m[10] * z + m[14]) * invW;

      const px = (ndcX * 0.5 + 0.5) * W;
      const py = (ndcY * 0.5 + 0.5) * H;

      this.sx[i] = px;
      this.sy[i] = py;
      this.sz[i] = ndcZ;

      if (px < minSX) minSX = px;
      if (px > maxSX) maxSX = px;
      if (py < minSY) minSY = py;
      if (py > maxSY) maxSY = py;
      if (ndcZ > faceMaxZ) faceMaxZ = ndcZ;
    }

    if (maxSX < 0 || minSX >= W || maxSY < 0 || minSY >= H || faceMaxZ <= -1.0) return;

    // Ensure CCW winding on screen for (0, 1, 2, 3)
    const area2 =
      (this.sx[1] - this.sx[0]) * (this.sy[2] - this.sy[0]) -
      (this.sy[1] - this.sy[0]) * (this.sx[2] - this.sx[0]);

    if (Math.abs(area2) < 1e-4) return;
    if (area2 < 0) {
      const tx = this.sx[1]; const ty = this.sy[1]; const tz = this.sz[1];
      this.sx[1] = this.sx[3]; this.sy[1] = this.sy[3]; this.sz[1] = this.sz[3];
      this.sx[3] = tx; this.sy[3] = ty; this.sz[3] = tz;
    }

    const sx0 = this.sx[0]; const sy0 = this.sy[0]; const sz0 = this.sz[0];
    const sx1 = this.sx[1]; const sy1 = this.sy[1]; const sz1 = this.sz[1];
    const sx2 = this.sx[2]; const sy2 = this.sy[2]; const sz2 = this.sz[2];
    const sx3 = this.sx[3]; const sy3 = this.sy[3];

    // Affine depth gradient across projected plane (exact in perspective NDC!)
    const dx1 = sx1 - sx0; const dy1 = sy1 - sy0; const dz1 = sz1 - sz0;
    const dx2 = sx2 - sx0; const dy2 = sy2 - sy0; const dz2 = sz2 - sz0;
    const det = dx1 * dy2 - dy1 * dx2;
    if (Math.abs(det) < 1e-4) return;
    const invDet = 1.0 / det;
    const dzdx = (dz1 * dy2 - dy1 * dz2) * invDet;
    const dzdy = (dx1 * dz2 - dz1 * dx2) * invDet;
    const maxCornerZ = (dzdx > 0 ? dzdx : 0) + (dzdy > 0 ? dzdy : 0);

    // 4 CCW edge functions: E(x, y) = A*x + B*y + C >= 0
    // Conservative min over tile [tx..tx+1, ty..ty+1]: add min(A, 0) + min(B, 0)
    const a0 = -(sy1 - sy0); const b0 = sx1 - sx0;
    const c0 = -(a0 * sx0 + b0 * sy0) + (a0 < 0 ? a0 : 0) + (b0 < 0 ? b0 : 0);

    const a1 = -(sy2 - sy1); const b1 = sx2 - sx1;
    const c1 = -(a1 * sx1 + b1 * sy1) + (a1 < 0 ? a1 : 0) + (b1 < 0 ? b1 : 0);

    const a2 = -(sy3 - sy2); const b2 = sx3 - sx2;
    const c2 = -(a2 * sx2 + b2 * sy2) + (a2 < 0 ? a2 : 0) + (b2 < 0 ? b2 : 0);

    const a3 = -(sy0 - sy3); const b3 = sx0 - sx3;
    const c3 = -(a3 * sx3 + b3 * sy3) + (a3 < 0 ? a3 : 0) + (b3 < 0 ? b3 : 0);

    const tx0 = Math.max(0, Math.floor(minSX));
    const tx1 = Math.min(W - 1, Math.floor(maxSX));
    const ty0 = Math.max(0, Math.floor(minSY));
    const ty1 = Math.min(H - 1, Math.floor(maxSY));

    const db = this.depthBuffer;

    for (let ty = ty0; ty <= ty1; ty++) {
      const rowOffset = ty * W;
      const e0y = b0 * ty + c0;
      const e1y = b1 * ty + c1;
      const e2y = b2 * ty + c2;
      const e3y = b3 * ty + c3;
      const zy = sz0 + dzdy * (ty - sy0) + maxCornerZ;

      for (let tx = tx0; tx <= tx1; tx++) {
        if (
          a0 * tx + e0y >= 0 &&
          a1 * tx + e1y >= 0 &&
          a2 * tx + e2y >= 0 &&
          a3 * tx + e3y >= 0
        ) {
          let tileZ = zy + dzdx * (tx - sx0);
          if (tileZ > faceMaxZ) tileZ = faceMaxZ;
          const idx = rowOffset + tx;
          if (tileZ < db[idx]) {
            db[idx] = tileZ;
          }
        }
      }
    }
  }

  /**
   * Returns true if any screen tile overlapping the world-space AABB may be visible.
   * Returns false ONLY when the AABB is strictly off-screen or 100% behind closer occluders.
   */
  public isBoxVisible(
    minX: number,
    minY: number,
    minZ: number,
    maxX: number,
    maxY: number,
    maxZ: number
  ): boolean {
    const m = this.projElements;
    const W = OcclusionCuller.GRID_W;
    const H = OcclusionCuller.GRID_H;

    let minSX = 1e9;
    let maxSX = -1e9;
    let minSY = 1e9;
    let maxSY = -1e9;
    let minDepth = 1e9;

    for (let i = 0; i < 8; i++) {
      const x = (i & 1) !== 0 ? maxX : minX;
      const y = (i & 2) !== 0 ? maxY : minY;
      const z = (i & 4) !== 0 ? maxZ : minZ;

      const w = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (w <= 0.15) return true; // Crosses near plane -> conservatively visible

      const invW = 1.0 / w;
      const sx = ((m[0] * x + m[4] * y + m[8] * z + m[12]) * invW * 0.5 + 0.5) * W;
      const sy = ((m[1] * x + m[5] * y + m[9] * z + m[13]) * invW * 0.5 + 0.5) * H;
      const sz = (m[2] * x + m[6] * y + m[10] * z + m[14]) * invW;

      if (sx < minSX) minSX = sx;
      if (sx > maxSX) maxSX = sx;
      if (sy < minSY) minSY = sy;
      if (sy > maxSY) maxSY = sy;
      if (sz < minDepth) minDepth = sz;
    }

    if (maxSX < 0 || minSX >= W || maxSY < 0 || minSY >= H || minDepth > 1.0) {
      return false;
    }

    const tx0 = Math.max(0, Math.floor(minSX));
    const tx1 = Math.min(W - 1, Math.floor(maxSX));
    const ty0 = Math.max(0, Math.floor(minSY));
    const ty1 = Math.min(H - 1, Math.floor(maxSY));

    if (tx0 > tx1 || ty0 > ty1) return false;

    const db = this.depthBuffer;
    const depthWithBias = minDepth - 0.0025;

    for (let ty = ty0; ty <= ty1; ty++) {
      const rowOffset = ty * W;
      for (let tx = tx0; tx <= tx1; tx++) {
        if (depthWithBias <= db[rowOffset + tx]) {
          return true;
        }
      }
    }

    return false;
  }
}
