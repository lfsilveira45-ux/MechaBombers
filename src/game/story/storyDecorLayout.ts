/**
 * MechaBombers - Pure Deterministic Story Mode Scenery Layout & Collision Footprint Generator
 *
 * Shared 1:1 by both the game collision engine (`storyEngine.ts` / `storyWorldGenerator.ts`)
 * and the 3D instanced scenery renderer (`storyWorldDecor*.ts`), guaranteeing that every
 * solid 3D prop (tree, boulder, basalt column, monument, boiler, cargo pod, etc.) blocks
 * movement, bombs, and flames accurately while flat ground decals remain walkable.
 */

import type { ArenaTheme } from '../types';
import type { GameState } from '../engine/types';
import { createSectorPuzzleBlueprint } from './storyPuzzles';
import {
  buildStoryWorldLayout,
  isLavaWalkableTile,
  isToxicCanalTile,
  type OrganizedPlotRect,
  type StoryWorldInfrastructureLayout,
} from './storyWorldLayout';

export interface DecorPlacement {
  x: number;
  z: number;
  rotY: number;
  scale: number;
  tintIndex?: number;
  yOffset?: number;
}

export interface StoryDecorPlan {
  slots: Record<string, DecorPlacement[]>;
  solidTileKeys: number[];
  layout: StoryWorldInfrastructureLayout;
}

export function decorMulberry32(seed: number): () => number {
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
 * Spatial keep-clear & occupancy tracker for the 185x105 Story Mode map.
 * Uses a fast BFS/Chebyshev distance field from every forbidden cell so clearance
 * checks run in O(1) while strictly protecting every gameplay element.
 */
export class StoryDecorPlacerCore {
  public readonly cols: number;
  public readonly rows: number;
  public readonly rng: () => number;
  private readonly clearanceField: Uint8Array;
  private readonly groundBlocked: Uint8Array;
  private readonly gameplayProtected: Uint8Array;
  private readonly occupied: Array<{ x: number; z: number; r: number }> = [];

  constructor(
    state: GameState,
    cols: number,
    rows: number,
    seed: number,
    layout?: StoryWorldInfrastructureLayout
  ) {
    this.cols = cols;
    this.rows = rows;
    this.rng = decorMulberry32(seed);
    const total = cols * rows;
    const hardBlocked = new Uint8Array(total);
    this.groundBlocked = new Uint8Array(total);
    this.gameplayProtected = new Uint8Array(total);
    this.clearanceField = new Uint8Array(total);
    this.clearanceField.fill(255);

    const markRect = (
      target: Uint8Array,
      x0: number,
      y0: number,
      x1: number,
      y1: number
    ) => {
      const sx = Math.max(0, Math.floor(x0));
      const sy = Math.max(0, Math.floor(y0));
      const ex = Math.min(cols - 1, Math.ceil(x1));
      const ey = Math.min(rows - 1, Math.ceil(y1));
      for (let y = sy; y <= ey; y++) {
        const rowOff = y * cols;
        for (let x = sx; x <= ex; x++) {
          target[rowOff + x] = 1;
        }
      }
    };

    // 1. Every hard_block, soft_block (destructible), and item cell
    for (let y = 0; y < rows; y++) {
      const row = state.grid[y];
      if (!row) continue;
      for (let x = 0; x < cols; x++) {
        const cell = row[x];
        if (!cell) continue;
        if (cell.type !== 'empty' || cell.item !== null) {
          hardBlocked[y * cols + x] = 1;
          this.groundBlocked[y * cols + x] = 1;
          if (cell.item !== null) {
            markRect(hardBlocked, x - 1, y - 1, x + 1, y + 1);
            markRect(this.groundBlocked, x - 1, y - 1, x + 1, y + 1);
          }
        }
      }
    }

    // 2. Map outer perimeter border margin
    markRect(hardBlocked, 0, 0, cols - 1, 1);
    markRect(hardBlocked, 0, rows - 2, cols - 1, rows - 1);
    markRect(hardBlocked, 0, 0, 1, rows - 1);
    markRect(hardBlocked, cols - 2, 0, cols - 1, rows - 1);

    // 3. Bomber-One Spaceship landing strip, hull & ramp apron
    markRect(hardBlocked, 2, 43, 27, 61);
    markRect(this.groundBlocked, 3, 44, 26, 60);
    const story = state.story;
    if (story) {
      for (const h of story.shipHullTiles) {
        markRect(hardBlocked, h.x - 3, h.y - 3, h.x + 3, h.y + 3);
        markRect(this.groundBlocked, h.x - 2, h.y - 2, h.x + 2, h.y + 2);
      }

      // 4. Fallback main West->East & North->South boulevard only when no bespoke biome layout is supplied
      if (!layout) {
        markRect(hardBlocked, 15, 48, 135, 56);
        markRect(hardBlocked, 80, 15, 88, 89);
        markRect(this.groundBlocked, 16, 49, 134, 55);
        markRect(this.groundBlocked, 81, 16, 87, 88);
      }

      // 5. Battle Arena interior + surrounding walkway ring
      const ab = story.arenaBounds ?? {
        minX: 132,
        maxX: 168,
        minY: 36,
        maxY: 68,
        gateX: 132,
        gateMinY: 50,
        gateMaxY: 54,
        centerX: 150,
        centerY: 52,
      };
      markRect(hardBlocked, ab.minX - 4, ab.minY - 4, ab.maxX + 4, ab.maxY + 4);
      markRect(this.groundBlocked, ab.minX - 2, ab.minY - 2, ab.maxX + 2, ab.maxY + 2);

      // 6. Puzzle nodes, conduits & sub-gates
      if (story.puzzle) {
        for (const node of story.puzzle.nodes) {
          markRect(hardBlocked, node.x - 4, node.y - 4, node.x + 4, node.y + 4);
          markRect(this.groundBlocked, node.x - 2, node.y - 2, node.x + 2, node.y + 2);
        }
        for (const sg of story.puzzle.subGates) {
          markRect(hardBlocked, sg.x - 3, sg.y - 4, sg.x + 3, sg.y + 4);
          markRect(this.groundBlocked, sg.x - 2, sg.y - 3, sg.x + 2, sg.y + 3);
        }
      }

      // 7. Carved puzzle relay bays (`relayRooms`)
      const bp = createSectorPuzzleBlueprint(story.sectorId);
      if (bp.relayRooms) {
        for (const room of bp.relayRooms) {
          markRect(hardBlocked, room.minX - 3, room.minY - 3, room.maxX + 3, room.maxY + 3);
          markRect(this.groundBlocked, room.minX - 1, room.minY - 1, room.maxX + 1, room.maxY + 1);
        }
      }

      // 8. Secret Vaults (both runtime array & blueprint fallback)
      for (const sec of story.secrets) {
        markRect(hardBlocked, sec.centerX - 7, sec.centerY - 6, sec.centerX + 7, sec.centerY + 6);
        markRect(this.groundBlocked, sec.centerX - 5, sec.centerY - 4, sec.centerX + 5, sec.centerY + 4);
      }
      const bpSec = bp.secret;
      markRect(hardBlocked, bpSec.centerX - 7, bpSec.centerY - 6, bpSec.centerX + 7, bpSec.centerY + 6);
      markRect(this.groundBlocked, bpSec.centerX - 5, bpSec.centerY - 4, bpSec.centerX + 5, bpSec.centerY + 4);
    }

    // Snapshot gameplay keep-out before marking walkways/corridors (wagons/carts/cars sit on corridors!)
    this.gameplayProtected.set(this.groundBlocked);
    if (layout) {
      for (let i = 0; i < total; i++) {
        if (layout.gameplayKeepClearMask[i]) {
          this.gameplayProtected[i] = 1;
          hardBlocked[i] = 1;
        }
        if (layout.keepClearMask[i]) {
          hardBlocked[i] = 1;
          this.groundBlocked[i] = 1;
        }
      }
    }

    // Fast two-pass Chebyshev distance transform from every `hardBlocked` tile
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const idx = y * cols + x;
        if (hardBlocked[idx]) {
          this.clearanceField[idx] = 0;
        } else {
          let best = 255;
          if (x > 0) best = Math.min(best, this.clearanceField[idx - 1] + 1);
          if (y > 0) best = Math.min(best, this.clearanceField[idx - cols] + 1);
          if (x > 0 && y > 0) best = Math.min(best, this.clearanceField[idx - cols - 1] + 1);
          if (x < cols - 1 && y > 0) best = Math.min(best, this.clearanceField[idx - cols + 1] + 1);
          this.clearanceField[idx] = best;
        }
      }
    }
    for (let y = rows - 1; y >= 0; y--) {
      for (let x = cols - 1; x >= 0; x--) {
        const idx = y * cols + x;
        let best = this.clearanceField[idx];
        if (x < cols - 1) best = Math.min(best, this.clearanceField[idx + 1] + 1);
        if (y < rows - 1) best = Math.min(best, this.clearanceField[idx + cols] + 1);
        if (x < cols - 1 && y < rows - 1) best = Math.min(best, this.clearanceField[idx + cols + 1] + 1);
        if (x > 0 && y < rows - 1) best = Math.min(best, this.clearanceField[idx + cols - 1] + 1);
        this.clearanceField[idx] = best;
      }
    }
  }

  public isTileProtected(gx: number, gy: number): boolean {
    if (gx < 2 || gx >= this.cols - 2 || gy < 2 || gy >= this.rows - 2) return true;
    return this.gameplayProtected[gy * this.cols + gx] === 1;
  }

  public isClear(
    x: number,
    z: number,
    minClearance: number,
    selfRadius: number,
    isGroundDecal = false
  ): boolean {
    const gx = Math.round(x);
    const gz = Math.round(z);
    if (gx < 2 || gx >= this.cols - 2 || gz < 2 || gz >= this.rows - 2) return false;
    const idx = gz * this.cols + gx;

    if (isGroundDecal) {
      if (this.groundBlocked[idx]) return false;
      if (minClearance > 0 && this.clearanceField[idx] < minClearance) return false;
    } else {
      if (this.clearanceField[idx] < minClearance) return false;
    }

    if (selfRadius > 0) {
      for (let i = 0; i < this.occupied.length; i++) {
        const o = this.occupied[i];
        const minDist = o.r + selfRadius;
        const dx = x - o.x;
        const dz = z - o.z;
        if (dx * dx + dz * dz < minDist * minDist) return false;
      }
    }
    return true;
  }

  public occupy(x: number, z: number, radius: number): void {
    if (radius > 0) {
      this.occupied.push({ x, z, r: radius });
    }
  }

  public tryPlaceExact(params: {
    x: number;
    z: number;
    minClearance: number;
    selfRadius: number;
    scale: number;
    rotY?: number;
    tintIndex?: number;
    isGroundDecal?: boolean;
  }): DecorPlacement | null {
    const { x, z, minClearance, selfRadius, scale, rotY = 0, tintIndex = 0, isGroundDecal = false } = params;
    if (!this.isClear(x, z, minClearance, selfRadius, isGroundDecal)) return null;
    this.occupy(x, z, selfRadius);
    return { x, z, rotY, scale, tintIndex, yOffset: 0 };
  }

  public scatter(params: {
    count: number;
    maxAttempts?: number;
    minClearance: number;
    selfRadius: number;
    scaleMin: number;
    scaleMax: number;
    isGroundDecal?: boolean;
    yOffset?: number;
    paletteLen?: number;
    avoidOverlapOnlyWithRadius?: boolean;
  }): DecorPlacement[] {
    const {
      count,
      maxAttempts = count * 28,
      minClearance,
      selfRadius,
      scaleMin,
      scaleMax,
      isGroundDecal = false,
      yOffset = 0,
      paletteLen = 4,
      avoidOverlapOnlyWithRadius = false,
    } = params;
    const out: DecorPlacement[] = [];
    for (let attempt = 0; attempt < maxAttempts && out.length < count; attempt++) {
      const x = 2.5 + this.rng() * (this.cols - 5);
      const z = 2.5 + this.rng() * (this.rows - 5);
      if (!this.isClear(x, z, minClearance, avoidOverlapOnlyWithRadius ? 0 : selfRadius, isGroundDecal)) {
        continue;
      }
      if (!avoidOverlapOnlyWithRadius) {
        this.occupy(x, z, selfRadius);
      }
      out.push({
        x,
        z,
        rotY: this.rng() * Math.PI * 2,
        scale: scaleMin + this.rng() * (scaleMax - scaleMin),
        tintIndex: Math.floor(this.rng() * paletteLen),
        yOffset,
      });
    }
    return out;
  }

  public scatterAroundAnchors(params: {
    anchors: DecorPlacement[];
    perAnchorMin: number;
    perAnchorMax: number;
    radiusMin: number;
    radiusMax: number;
    minClearance: number;
    selfRadius: number;
    scaleMin: number;
    scaleMax: number;
    isGroundDecal?: boolean;
    yOffset?: number;
    paletteLen?: number;
    maxTotal?: number;
  }): DecorPlacement[] {
    const {
      anchors,
      perAnchorMin,
      perAnchorMax,
      radiusMin,
      radiusMax,
      minClearance,
      selfRadius,
      scaleMin,
      scaleMax,
      isGroundDecal = false,
      yOffset = 0,
      paletteLen = 4,
      maxTotal = 9999,
    } = params;
    const out: DecorPlacement[] = [];
    for (const a of anchors) {
      const target = perAnchorMin + Math.floor(this.rng() * (perAnchorMax - perAnchorMin + 1));
      for (let k = 0; k < target && out.length < maxTotal; k++) {
        const ang = this.rng() * Math.PI * 2;
        const dist = radiusMin + this.rng() * (radiusMax - radiusMin);
        const x = a.x + Math.cos(ang) * dist;
        const z = a.z + Math.sin(ang) * dist;
        if (!this.isClear(x, z, minClearance, selfRadius, isGroundDecal)) continue;
        this.occupy(x, z, selfRadius);
        out.push({
          x,
          z,
          rotY: this.rng() * Math.PI * 2,
          scale: scaleMin + this.rng() * (scaleMax - scaleMin),
          tintIndex: Math.floor(this.rng() * paletteLen),
          yOffset,
        });
      }
    }
    return out;
  }

  public scatterInRects(params: {
    rects: OrganizedPlotRect[];
    kind?: OrganizedPlotRect['kind'];
    count: number;
    maxAttempts?: number;
    minClearance: number;
    selfRadius: number;
    scaleMin: number;
    scaleMax: number;
    isGroundDecal?: boolean;
    yOffset?: number;
    paletteLen?: number;
    avoidOverlapOnlyWithRadius?: boolean;
  }): DecorPlacement[] {
    const {
      rects,
      kind,
      count,
      maxAttempts = count * 30,
      minClearance,
      selfRadius,
      scaleMin,
      scaleMax,
      isGroundDecal = false,
      yOffset = 0,
      paletteLen = 4,
      avoidOverlapOnlyWithRadius = false,
    } = params;
    const filtered = kind ? rects.filter((r) => r.kind === kind) : rects;
    if (filtered.length === 0) return [];
    const out: DecorPlacement[] = [];
    for (let attempt = 0; attempt < maxAttempts && out.length < count; attempt++) {
      const r = filtered[Math.floor(this.rng() * filtered.length)];
      const x = r.x0 + this.rng() * Math.max(0.5, r.x1 - r.x0);
      const z = r.z0 + this.rng() * Math.max(0.5, r.z1 - r.z0);
      if (!this.isClear(x, z, minClearance, avoidOverlapOnlyWithRadius ? 0 : selfRadius, isGroundDecal)) {
        continue;
      }
      if (!avoidOverlapOnlyWithRadius) {
        this.occupy(x, z, selfRadius);
      }
      out.push({
        x,
        z,
        rotY: this.rng() * Math.PI * 2,
        scale: scaleMin + this.rng() * (scaleMax - scaleMin),
        tintIndex: Math.floor(this.rng() * paletteLen),
        yOffset,
      });
    }
    return out;
  }
}

function registerSolidCollision(
  placer: StoryDecorPlacerCore,
  placements: DecorPlacement[],
  baseRadius: number,
  tileKeySet: Set<number>
): void {
  if (baseRadius <= 0) return;
  const cols = placer.cols;
  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    const effR = Math.min(1.18, Math.max(0.45, baseRadius * (0.76 + p.scale * 0.24)));
    const minGx = Math.floor(p.x - effR);
    const maxGx = Math.ceil(p.x + effR);
    const minGz = Math.floor(p.z - effR);
    const maxGz = Math.ceil(p.z + effR);

    const cx = Math.round(p.x);
    const cz = Math.round(p.z);
    if (!placer.isTileProtected(cx, cz)) {
      tileKeySet.add(cz * cols + cx);
    }

    for (let gz = minGz; gz <= maxGz; gz++) {
      for (let gx = minGx; gx <= maxGx; gx++) {
        if (placer.isTileProtected(gx, gz)) continue;
        const dx = gx - p.x;
        const dz = gz - p.z;
        if (dx * dx + dz * dz <= effR * effR) {
          tileKeySet.add(gz * cols + gx);
        }
      }
    }
  }
}

/**
 * Computes exact deterministic placements + solid collision tile keys for every biome.
 */
export function computeStoryDecorPlan(
  theme: ArenaTheme,
  state: GameState,
  cols: number,
  rows: number
): StoryDecorPlan {
  const sectorId = state.story?.sectorId ?? 'meadow';
  const sectorOrder = state.story?.sectorOrder ?? 1;
  const seed = sectorOrder * 31337 + theme.length * 7919 + 4242;
  const layout = buildStoryWorldLayout(sectorId, theme, cols, rows);
  const placer = new StoryDecorPlacerCore(state, cols, rows, seed, layout);
  const slots: Record<string, DecorPlacement[]> = {};
  const solidKeys = new Set<number>();

  // 1:1 collision coverage for ALL structured layout geometry:
  // partitionWalls, buildings, landmarks (ribs/skulls/volcanoes/obelisks/sphinxes/robots/presses/crates/vats/turrets/gargoyles),
  // curbLights, signals, avenueTrees, grave rows, fence posts & parked vehicles
  for (let gz = 0; gz < rows; gz++) {
    const off = gz * cols;
    for (let gx = 0; gx < cols; gx++) {
      if (layout.solidLayoutMask[off + gx] && !placer.isTileProtected(gx, gz)) {
        solidKeys.add(off + gx);
      }
    }
  }

  // Explicitly ensure buildings & multi-tile vehicles also populate solidKeys safely
  for (let i = 0; i < layout.buildings.length; i++) {
    const b = layout.buildings[i];
    for (let gz = b.bz0; gz <= b.bz1; gz++) {
      for (let gx = b.bx0; gx <= b.bx1; gx++) {
        if (!placer.isTileProtected(gx, gz)) {
          solidKeys.add(gz * cols + gx);
        }
      }
    }
  }

  const record = (name: string, list: DecorPlacement[], collisionRadius: number) => {
    slots[name] = list;
    if (collisionRadius > 0) {
      registerSolidCollision(placer, list, collisionRadius, solidKeys);
    }
  };

  switch (theme) {
    case 'meadow': {
      // Prehistoric Wilderness: Dense multi-species forest groves (`forest_grove`) + outer perimeter treeline (`forest_border`)
      const groveTrees = placer.scatterInRects({
        rects: layout.organizedPlots,
        kind: 'forest_grove',
        count: 162,
        minClearance: 1,
        selfRadius: 1.64,
        scaleMin: 0.84,
        scaleMax: 1.52,
        paletteLen: 6,
      });
      const borderTrees = placer.scatterInRects({
        rects: layout.organizedPlots,
        kind: 'forest_border',
        count: 72,
        minClearance: 1,
        selfRadius: 1.78,
        scaleMin: 0.88,
        scaleMax: 1.54,
        paletteLen: 6,
      });
      const trees = [...groveTrees, ...borderTrees];
      record('trees', trees, 0.72);

      const cycads = [
        ...placer.scatterAroundAnchors({
          anchors: trees,
          perAnchorMin: 1,
          perAnchorMax: 2,
          radiusMin: 1.8,
          radiusMax: 3.4,
          minClearance: 1,
          selfRadius: 1.08,
          scaleMin: 0.74,
          scaleMax: 1.28,
          paletteLen: 4,
          maxTotal: 68,
        }),
        ...placer.scatterInRects({
          rects: layout.organizedPlots,
          kind: 'forest_grove',
          count: 26,
          minClearance: 1,
          selfRadius: 1.15,
          scaleMin: 0.78,
          scaleMax: 1.24,
          paletteLen: 4,
        }),
      ];
      record('cycads', cycads, 0.56);

      // Multi-lobed leafy prehistoric bushes softening grove edges & natural clearings (non-solid visual volume near trees)
      record(
        'bushes',
        [
          ...placer.scatterAroundAnchors({
            anchors: trees,
            perAnchorMin: 1,
            perAnchorMax: 2,
            radiusMin: 1.25,
            radiusMax: 2.8,
            minClearance: 1,
            selfRadius: 0.85,
            scaleMin: 0.78,
            scaleMax: 1.38,
            isGroundDecal: true,
            paletteLen: 4,
            maxTotal: 88,
          }),
          ...placer.scatterInRects({
            rects: layout.organizedPlots,
            kind: 'forest_grove',
            count: 34,
            minClearance: 1,
            selfRadius: 0.9,
            scaleMin: 0.72,
            scaleMax: 1.28,
            isGroundDecal: true,
            paletteLen: 4,
          }),
        ],
        0
      );

      // Mossy stratified fossil rock outcrops tucked along forest groves & border clearings
      record(
        'fossils',
        [
          ...placer.scatterInRects({
            rects: layout.organizedPlots,
            kind: 'forest_grove',
            count: 16,
            minClearance: 2,
            selfRadius: 1.9,
            scaleMin: 0.84,
            scaleMax: 1.28,
            paletteLen: 3,
          }),
          ...placer.scatterInRects({
            rects: layout.organizedPlots,
            kind: 'forest_border',
            count: 8,
            minClearance: 1,
            selfRadius: 1.9,
            scaleMin: 0.86,
            scaleMax: 1.26,
            paletteLen: 3,
          }),
        ],
        0.88
      );

      // Fractured mossy boulders clustered around trees & meadow flanks (preserving wide trail clearance)
      record(
        'boulders',
        [
          ...placer.scatterAroundAnchors({
            anchors: trees,
            perAnchorMin: 0,
            perAnchorMax: 1,
            radiusMin: 1.5,
            radiusMax: 3.1,
            minClearance: 1,
            selfRadius: 1.45,
            scaleMin: 0.65,
            scaleMax: 1.22,
            paletteLen: 3,
            maxTotal: 32,
          }),
          ...placer.scatterInRects({
            rects: layout.organizedPlots,
            kind: 'forest_border',
            count: 14,
            minClearance: 1,
            selfRadius: 1.45,
            scaleMin: 0.72,
            scaleMax: 1.32,
            paletteLen: 3,
          }),
        ],
        0.58
      );

      record(
        'ferns',
        [
          ...placer.scatterAroundAnchors({
            anchors: trees,
            perAnchorMin: 1,
            perAnchorMax: 3,
            radiusMin: 1.0,
            radiusMax: 2.8,
            minClearance: 1,
            selfRadius: 0.38,
            scaleMin: 0.68,
            scaleMax: 1.38,
            isGroundDecal: true,
            paletteLen: 4,
            maxTotal: 165,
          }),
          ...placer.scatterInRects({
            rects: layout.organizedPlots,
            kind: 'forest_grove',
            count: 96,
            minClearance: 1,
            selfRadius: 0.42,
            scaleMin: 0.68,
            scaleMax: 1.32,
            isGroundDecal: true,
            paletteLen: 4,
          }),
          ...placer.scatterInRects({
            rects: layout.organizedPlots,
            kind: 'forest_border',
            count: 48,
            minClearance: 1,
            selfRadius: 0.42,
            scaleMin: 0.7,
            scaleMax: 1.28,
            isGroundDecal: true,
            paletteLen: 4,
          }),
        ],
        0
      );

      // Tall sunlit prehistoric grass tufts framing clearings, boulders & trails
      record(
        'grass',
        [
          ...placer.scatterAroundAnchors({
            anchors: trees,
            perAnchorMin: 1,
            perAnchorMax: 2,
            radiusMin: 1.15,
            radiusMax: 3.6,
            minClearance: 1,
            selfRadius: 0.32,
            scaleMin: 0.72,
            scaleMax: 1.42,
            isGroundDecal: true,
            paletteLen: 4,
            maxTotal: 160,
          }),
          ...placer.scatter({
            count: 130,
            minClearance: 1,
            selfRadius: 0.36,
            scaleMin: 0.7,
            scaleMax: 1.32,
            isGroundDecal: true,
            paletteLen: 4,
          }),
        ],
        0
      );

      record(
        'flowers',
        placer.scatter({
          count: 165,
          minClearance: 1,
          selfRadius: 0.3,
          scaleMin: 0.72,
          scaleMax: 1.28,
          isGroundDecal: true,
          paletteLen: 4,
        }),
        0
      );
      break;
    }

    case 'lava': {
      // Pure natural volcanic archipelago: basalt outcrops & glowing magma fissures stay on island shelves,
      // ZERO industrial pipes/arches/vents! Open magma ocean straits outside islands/bridges are sealed solid.
      slots.vents = [];
      slots.arches = [];

      for (let z = 0; z < rows; z++) {
        for (let x = 0; x < cols; x++) {
          if (!isLavaWalkableTile(x, z)) {
            solidKeys.add(z * cols + x);
          }
        }
      }

      const basalts = placer.scatterInRects({
        rects: layout.organizedPlots,
        kind: 'caldera_field',
        count: 52,
        minClearance: 2,
        selfRadius: 1.75,
        scaleMin: 0.72,
        scaleMax: 1.38,
        paletteLen: 3,
      });
      record('basalts', basalts, 0.78);
      record(
        'fissures',
        placer.scatterInRects({
          rects: layout.organizedPlots,
          kind: 'caldera_field',
          count: 86,
          minClearance: 1,
          selfRadius: 0.85,
          scaleMin: 0.75,
          scaleMax: 1.45,
          isGroundDecal: true,
          paletteLen: 3,
        }),
        0
      );
      break;
    }

    case 'desert': {
      // ID 11 — 4 Cohesive Desert Oasis Sanctuaries inside `oasis_ward` without blocking sandstone avenues
      const oasisAnchors: Array<[number, number, number, number]> = [
        [44.0, 38.0, 1.36, 0.25], // NW Oasis (40-58, 31-45) west of X:48-52
        [44.0, 66.0, 1.36, 1.95], // SW Oasis (40-58, 59-73) west of X:48-52
        [117.5, 21.5, 1.3, 0.9], // NE Oasis North lobe (110-125, 16-44)
        [117.5, 37.5, 1.36, 2.7], // NE Oasis South lobe (110-125, 16-44)
        [117.5, 67.5, 1.36, 1.1], // SE Oasis North lobe (110-125, 60-88)
        [117.5, 83.5, 1.3, 3.2], // SE Oasis South lobe (110-125, 60-88)
      ];
      const oases: DecorPlacement[] = [];
      for (let i = 0; i < oasisAnchors.length; i++) {
        const [ox, oz, scale, rotY] = oasisAnchors[i];
        const placed = placer.tryPlaceExact({
          x: ox,
          z: oz,
          minClearance: 1,
          selfRadius: 2.2,
          scale,
          rotY,
          tintIndex: i % 3,
        });
        if (placed) oases.push(placed);
      }
      record('oases', oases, 1.15);

      // Ring of tall curved Date Palms surrounding every Oasis lagoon and East oasis banks
      const palmFixedSpots: Array<[number, number, number]> = [
        // NW Oasis palms (West & East banks)
        [41.0, 33.2, 1.08], [45.6, 33.0, 0.96], [41.2, 42.8, 1.04], [45.8, 42.6, 1.1], [55.2, 34.0, 1.12], [55.4, 41.8, 1.0],
        // SW Oasis palms (West & East banks)
        [41.0, 61.2, 1.06], [45.6, 61.0, 1.12], [41.2, 70.8, 0.98], [45.8, 70.6, 1.06], [55.2, 62.2, 1.04], [55.4, 69.8, 1.12],
        // NE Oasis perimeter palms
        [112.4, 18.2, 1.08], [122.4, 18.4, 1.02], [112.6, 24.4, 0.96], [122.2, 24.2, 1.12],
        [112.4, 33.2, 1.1], [122.4, 33.6, 1.04], [112.6, 41.8, 1.06], [122.2, 41.6, 0.98],
        // SE Oasis perimeter palms
        [112.4, 63.2, 1.06], [122.4, 63.4, 1.12], [112.6, 71.4, 0.98], [122.2, 71.2, 1.04],
        [112.4, 80.2, 1.1], [122.4, 80.4, 1.0], [112.6, 86.2, 1.04], [122.2, 86.0, 1.08],
      ];
      const palmTrees: DecorPlacement[] = [];
      for (let i = 0; i < palmFixedSpots.length; i++) {
        const [px, pz, scale] = palmFixedSpots[i];
        const placed = placer.tryPlaceExact({
          x: px,
          z: pz,
          minClearance: 1,
          selfRadius: 0.95,
          scale,
          rotY: i * 1.17,
          tintIndex: i % 3,
        });
        if (placed) palmTrees.push(placed);
      }
      record('palm_trees', palmTrees, 0.65);

      // Broken columns & amphora relics strictly grouped in outer `desert_margin` dune bands
      const columns = placer.scatterInRects({
        rects: layout.organizedPlots,
        kind: 'desert_margin',
        count: 18,
        minClearance: 2,
        selfRadius: 1.9,
        scaleMin: 0.9,
        scaleMax: 1.24,
        paletteLen: 3,
      });
      record('columns', columns, 0.72);
      const relics = placer.scatterAroundAnchors({
        anchors: columns,
        perAnchorMin: 1,
        perAnchorMax: 2,
        radiusMin: 2.75,
        radiusMax: 4.1,
        minClearance: 1,
        selfRadius: 0.75,
        scaleMin: 0.82,
        scaleMax: 1.15,
        maxTotal: 24,
      });
      record('relics', relics, 0.56);
      // Eroded sandstone boulders & wind-carved rock outcrops in outer `desert_margin` dune bands
      const boulders = placer.scatterInRects({
        rects: layout.organizedPlots,
        kind: 'desert_margin',
        count: 28,
        minClearance: 2,
        selfRadius: 1.45,
        scaleMin: 0.78,
        scaleMax: 1.55,
        paletteLen: 3,
      });
      record('boulders', boulders, 0.72);

      // Oasis shoreline reeds & papyrus clumps framing every water basin
      const oasisReeds = placer.scatterAroundAnchors({
        anchors: oases,
        perAnchorMin: 5,
        perAnchorMax: 7,
        radiusMin: 2.0,
        radiusMax: 3.1,
        minClearance: 1,
        selfRadius: 0.35,
        scaleMin: 0.85,
        scaleMax: 1.38,
        isGroundDecal: true,
        paletteLen: 3,
        maxTotal: 44,
      });
      record('oasis_reeds', oasisReeds, 0);

      // Dry desert scrub shrubs & hardy grass tufts across margins, rock bases, and outer dunes
      const desertShrubs = [
        ...placer.scatterAroundAnchors({
          anchors: [...boulders, ...columns],
          perAnchorMin: 1,
          perAnchorMax: 2,
          radiusMin: 1.1,
          radiusMax: 2.4,
          minClearance: 1,
          selfRadius: 0.38,
          scaleMin: 0.7,
          scaleMax: 1.3,
          isGroundDecal: true,
          paletteLen: 3,
          maxTotal: 72,
        }),
        ...placer.scatterInRects({
          rects: layout.organizedPlots,
          kind: 'desert_margin',
          count: 54,
          minClearance: 1,
          selfRadius: 0.4,
          scaleMin: 0.65,
          scaleMax: 1.25,
          isGroundDecal: true,
          paletteLen: 3,
        }),
      ];
      record('desert_shrubs', desertShrubs, 0);

      record(
        'agaves',
        [
          ...placer.scatterAroundAnchors({
            anchors: [...oases, ...palmTrees],
            perAnchorMin: 2,
            perAnchorMax: 3,
            radiusMin: 1.3,
            radiusMax: 2.8,
            minClearance: 1,
            selfRadius: 0.4,
            scaleMin: 0.75,
            scaleMax: 1.32,
            isGroundDecal: true,
            paletteLen: 3,
            maxTotal: 68,
          }),
          ...placer.scatterInRects({
            rects: layout.organizedPlots,
            kind: 'desert_margin',
            count: 42,
            minClearance: 1,
            selfRadius: 0.45,
            scaleMin: 0.68,
            scaleMax: 1.22,
            isGroundDecal: true,
            paletteLen: 3,
          }),
        ],
        0
      );
      break;
    }

    case 'ice_castle': {
      // Alpine pines & crystalline barriers cleanly grouped inside `glacier_shelf` garden beds & perimeter snow belts
      const pines = placer.scatterInRects({
        rects: layout.organizedPlots,
        kind: 'glacier_shelf',
        count: 86,
        minClearance: 2,
        selfRadius: 1.9,
        scaleMin: 0.85,
        scaleMax: 1.42,
        paletteLen: 3,
      });
      record('pines', pines, 0.72);
      const crystals = placer.scatterInRects({
        rects: layout.organizedPlots,
        kind: 'glacier_shelf',
        count: 42,
        minClearance: 2,
        selfRadius: 1.5,
        scaleMin: 0.82,
        scaleMax: 1.38,
        paletteLen: 4,
      });
      record('crystals', crystals, 0.72);
      record(
        'runes',
        placer.scatterInRects({
          rects: layout.organizedPlots,
          kind: 'glacier_shelf',
          count: 14,
          minClearance: 2,
          selfRadius: 1.85,
          scaleMin: 0.88,
          scaleMax: 1.18,
        }),
        0.74
      );
      record(
        'snowShards',
        placer.scatter({
          count: 84,
          minClearance: 1,
          selfRadius: 0.65,
          scaleMin: 0.65,
          scaleMax: 1.28,
          isGroundDecal: true,
        }),
        0
      );
      break;
    }

    case 'haunted_graveyard': {
      // Gnarled dead oaks frame perimeter, mausoleums & SE hidden crypt; varied sepulture monuments inside plots
      record(
        'trees',
        placer.scatter({
          count: 44,
          minClearance: 2,
          selfRadius: 2.35,
          scaleMin: 0.90,
          scaleMax: 1.52,
          paletteLen: 4,
        }),
        0.74
      );
      record(
        'lanterns',
        placer.scatter({
          count: 18,
          minClearance: 2,
          selfRadius: 2.2,
          scaleMin: 0.92,
          scaleMax: 1.15,
        }),
        0.52
      );
      record(
        'monuments',
        placer.scatterInRects({
          rects: layout.organizedPlots,
          kind: 'cemetery_rows',
          count: 12,
          minClearance: 1,
          selfRadius: 1.85,
          scaleMin: 0.88,
          scaleMax: 1.18,
          paletteLen: 3,
        }),
        0.82
      );
      record(
        'scatter',
        placer.scatter({
          count: 126,
          minClearance: 1,
          selfRadius: 0.55,
          scaleMin: 0.72,
          scaleMax: 1.38,
          isGroundDecal: true,
          paletteLen: 4,
        }),
        0
      );
      break;
    }

    case 'candy_park': {
      // City grid houses 100% custom daylight candy buildings (`layout.buildings`);
      // fill open `park_plaza` gardens with multi-species cotton-candy trees, lollipops, cupcakes, marshmallow mushrooms, candy flowers, rock-candy outcrops & gumdrops!
      slots.houses = [];
      const cottonTrees = placer.scatterInRects({
        rects: layout.organizedPlots,
        kind: 'park_plaza',
        count: 60,
        minClearance: 1,
        selfRadius: 1.45,
        scaleMin: 0.9,
        scaleMax: 1.32,
        paletteLen: 5,
      });
      record('cotton_trees', cottonTrees, 0.84);

      const cupcakes = placer.scatterInRects({
        rects: layout.organizedPlots,
        kind: 'park_plaza',
        count: 12,
        minClearance: 1,
        selfRadius: 1.9,
        scaleMin: 0.9,
        scaleMax: 1.24,
        paletteLen: 4,
      });
      record('cupcakes', cupcakes, 0.88);

      const lollies = placer.scatterInRects({
        rects: layout.organizedPlots,
        kind: 'park_plaza',
        count: 34,
        minClearance: 1,
        selfRadius: 1.15,
        scaleMin: 0.88,
        scaleMax: 1.3,
        paletteLen: 5,
      });
      record('lollies', lollies, 0.54);

      const candyRocks = placer.scatterInRects({
        rects: layout.organizedPlots,
        kind: 'park_plaza',
        count: 20,
        minClearance: 1,
        selfRadius: 1.15,
        scaleMin: 0.82,
        scaleMax: 1.32,
        paletteLen: 4,
      });
      record('candy_rocks', candyRocks, 0.68);

      const marshmallowShrooms = [
        ...placer.scatterAroundAnchors({
          anchors: [...cottonTrees, ...candyRocks],
          perAnchorMin: 1,
          perAnchorMax: 2,
          radiusMin: 1.95,
          radiusMax: 3.1,
          minClearance: 1,
          selfRadius: 0.35,
          scaleMin: 0.78,
          scaleMax: 1.25,
          isGroundDecal: true,
          paletteLen: 4,
          maxTotal: 42,
        }),
        ...placer.scatterInRects({
          rects: layout.organizedPlots,
          kind: 'park_plaza',
          count: 28,
          minClearance: 1,
          selfRadius: 0.4,
          scaleMin: 0.76,
          scaleMax: 1.22,
          isGroundDecal: true,
          paletteLen: 4,
        }),
      ];
      record('marshmallow_shrooms', marshmallowShrooms, 0);

      const candyFlowers = [
        ...placer.scatterAroundAnchors({
          anchors: [...cottonTrees, ...cupcakes, ...lollies],
          perAnchorMin: 2,
          perAnchorMax: 3,
          radiusMin: 1.65,
          radiusMax: 3.2,
          minClearance: 1,
          selfRadius: 0,
          scaleMin: 0.78,
          scaleMax: 1.28,
          isGroundDecal: true,
          paletteLen: 5,
          maxTotal: 78,
        }),
        ...placer.scatterInRects({
          rects: layout.organizedPlots,
          kind: 'park_plaza',
          count: 68,
          minClearance: 1,
          selfRadius: 0.32,
          scaleMin: 0.75,
          scaleMax: 1.25,
          isGroundDecal: true,
          paletteLen: 5,
        }),
      ];
      record('candy_flowers', candyFlowers, 0);

      record(
        'gumdrops',
        [
          ...placer.scatterAroundAnchors({
            anchors: [...cottonTrees, ...lollies],
            perAnchorMin: 1,
            perAnchorMax: 2,
            radiusMin: 1.9,
            radiusMax: 3.1,
            minClearance: 1,
            selfRadius: 0.35,
            scaleMin: 0.72,
            scaleMax: 1.22,
            isGroundDecal: true,
            paletteLen: 5,
            maxTotal: 72,
          }),
          ...placer.scatterInRects({
            rects: layout.organizedPlots,
            kind: 'park_plaza',
            count: 54,
            minClearance: 1,
            selfRadius: 0.38,
            scaleMin: 0.68,
            scaleMax: 1.2,
            isGroundDecal: true,
            paletteLen: 5,
          }),
        ],
        0
      );
      break;
    }

    case 'factory': {
      // Dedicated sector landmarks (robot arms, reactors, recycling vats, consoles, prototype capsule,
      // terminals & racks) populate every room cleanly; tuck compact boilers, cogs & conduits inside bays!
      record(
        'boilers',
        placer.scatterInRects({
          rects: layout.organizedPlots,
          kind: 'industrial_yard',
          count: 8,
          minClearance: 2,
          selfRadius: 2.3,
          scaleMin: 0.85,
          scaleMax: 1.12,
        }),
        0.92
      );
      record(
        'cogs',
        placer.scatterInRects({
          rects: layout.organizedPlots,
          kind: 'industrial_yard',
          count: 10,
          minClearance: 2,
          selfRadius: 1.85,
          scaleMin: 0.82,
          scaleMax: 1.15,
        }),
        0.8
      );
      record(
        'pipes',
        placer.scatterInRects({
          rects: layout.organizedPlots,
          kind: 'industrial_yard',
          count: 10,
          minClearance: 2,
          selfRadius: 1.65,
          scaleMin: 0.84,
          scaleMax: 1.14,
        }),
        0.72
      );
      record(
        'bollards',
        placer.scatter({
          count: 42,
          minClearance: 1,
          selfRadius: 0.85,
          scaleMin: 0.78,
          scaleMax: 1.05,
          isGroundDecal: true,
        }),
        0
      );
      break;
    }

    case 'toxic_sewer': {
      // Seal exposed open toxic sludge canal tiles OUTSIDE bridges & plazas so players physically
      // cross via elevated grated bridges (`Passarela gradeada`) over the recessed glowing sludge!
      const isBridgeOrDeck = (gx: number, gz: number): boolean => {
        for (let i = 0; i < layout.corridors.length; i++) {
          const c = layout.corridors[i];
          if (gx >= c.x0 && gx <= c.x1 && gz >= c.z0 && gz <= c.z1) return true;
        }
        for (let i = 0; i < layout.plazas.length; i++) {
          const p = layout.plazas[i];
          if (gx >= p.x0 && gx <= p.x1 && gz >= p.z0 && gz <= p.z1) return true;
        }
        return false;
      };
      for (let gz = 0; gz < rows; gz++) {
        for (let gx = 0; gx < cols; gx++) {
          if (isToxicCanalTile(gx, gz) && !isBridgeOrDeck(gx, gz)) {
            solidKeys.add(gz * cols + gx);
          }
        }
      }

      // Containment vat chambers are cleanly aligned via `layout.landmarks` (`bio_vat_unit`);
      // tuck hazmat drums inside `industrial_yard` alcoves and restrain toxic fungi decals along containment edges!
      slots.vats = [];
      record(
        'drums',
        placer.scatterInRects({
          rects: layout.organizedPlots,
          kind: 'industrial_yard',
          count: 24,
          minClearance: 2,
          selfRadius: 1.5,
          scaleMin: 0.85,
          scaleMax: 1.18,
          paletteLen: 3,
        }),
        0.64
      );
      record(
        'fungi',
        placer.scatter({
          count: 72,
          minClearance: 1,
          selfRadius: 0.55,
          scaleMin: 0.65,
          scaleMax: 1.25,
          isGroundDecal: true,
          paletteLen: 3,
        }),
        0
      );
      break;
    }

    case 'cyberpunk': {
      // Lush urban cherry blossom sakuras frame the totem plazas, outer perimeter & pocket parks!
      slots.toriis = [];
      const sakuras = [
        ...placer.scatterInRects({
          rects: layout.organizedPlots,
          kind: 'park_plaza',
          count: 34,
          minClearance: 1,
          selfRadius: 2.3,
          scaleMin: 0.95,
          scaleMax: 1.38,
          paletteLen: 3,
        }),
        ...placer.scatter({
          count: 14,
          minClearance: 2,
          selfRadius: 2.8,
          scaleMin: 0.95,
          scaleMax: 1.35,
          paletteLen: 3,
        }),
      ];
      record('sakuras', sakuras, 0.84);
      record(
        'bollards',
        placer.scatter({
          count: 16,
          minClearance: 2,
          selfRadius: 1.4,
          scaleMin: 0.85,
          scaleMax: 1.15,
          paletteLen: 2,
        }),
        0.5
      );
      record(
        'petals',
        placer.scatter({
          count: 130,
          minClearance: 1,
          selfRadius: 0.5,
          scaleMin: 0.72,
          scaleMax: 1.42,
          isGroundDecal: true,
          paletteLen: 3,
        }),
        0
      );
      break;
    }

    case 'space_station': {
      // Reactor pylons, comms dishes & cargo pods cleanly framing orbital deck wings
      record(
        'pylons',
        placer.scatterInRects({
          rects: layout.organizedPlots,
          kind: 'industrial_yard',
          count: 14,
          minClearance: 2,
          selfRadius: 2.3,
          scaleMin: 0.9,
          scaleMax: 1.24,
        }),
        0.9
      );
      record(
        'dishes',
        placer.scatterInRects({
          rects: layout.organizedPlots,
          kind: 'industrial_yard',
          count: 10,
          minClearance: 2,
          selfRadius: 2.2,
          scaleMin: 0.88,
          scaleMax: 1.2,
        }),
        0.86
      );
      record(
        'pods',
        placer.scatter({
          count: 16,
          minClearance: 3,
          selfRadius: 1.85,
          scaleMin: 0.86,
          scaleMax: 1.18,
          paletteLen: 3,
        }),
        0.78
      );
      record(
        'strips',
        placer.scatter({
          count: 76,
          minClearance: 1,
          selfRadius: 0.8,
          scaleMin: 0.78,
          scaleMax: 1.3,
          isGroundDecal: true,
          paletteLen: 2,
        }),
        0
      );
      break;
    }

    default:
      break;
  }

  return {
    slots,
    solidTileKeys: Array.from(solidKeys),
    layout,
  };
}
