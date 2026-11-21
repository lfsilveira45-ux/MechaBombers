import { GameState, getSpiralOrder } from '../logic';
import { BombEntity, PlayerStats } from '../types';
import {
  GRID_STRIDE,
  MAX_GRID_CELLS,
  SAFE_TIME,
  MAX_TRACKED_BOMBS,
  SUBTILE_DANGER_RADIUS_SQ,
  CARDINAL_DIRS,
  DIAG_DIRS,
} from './types';

export class HazardMapSystem {
  public baseDangerGrid = new Float32Array(MAX_GRID_CELLS);
  public botDangerGrid = new Float32Array(MAX_GRID_CELLS);
  public shieldedDangerGrid = new Float32Array(MAX_GRID_CELLS);
  public simDangerGrid = new Float32Array(MAX_GRID_CELLS);

  public solidBombGrid = new Uint8Array(MAX_GRID_CELLS);
  public activeBombGrid = new Uint8Array(MAX_GRID_CELLS);
  public passableBombGrid = new Uint8Array(MAX_GRID_CELLS);
  public otherPlayerGrid = new Uint8Array(MAX_GRID_CELLS);
  public enemyTileGrid = new Uint8Array(MAX_GRID_CELLS);

  private scratchBombs: BombEntity[] = [];
  private bombEffTimers = new Float32Array(MAX_TRACKED_BOMBS);
  private bombPredX = new Int16Array(MAX_TRACKED_BOMBS);
  private bombPredY = new Int16Array(MAX_TRACKED_BOMBS);

  private cachedStateRef: GameState | null = null;

  constructor() {
    this.shieldedDangerGrid.fill(SAFE_TIME);
  }

  public reset() {
    this.cachedStateRef = null;
  }

  public invalidateStateCache() {
    this.cachedStateRef = null;
  }

  public ensureFrameOccupancyAndBaseDanger(state: GameState, cols: number, rows: number) {
    if (this.cachedStateRef === state) return;
    this.cachedStateRef = state;

    this.solidBombGrid.fill(0);
    this.activeBombGrid.fill(0);
    for (let i = 0; i < state.bombs.length; i++) {
      const b = state.bombs[i];
      if (!b.isFlying) {
        const bx = Math.round(b.x);
        const by = Math.round(b.y);
        if (bx >= 0 && bx < cols && by >= 0 && by < rows) {
          const idx = by * GRID_STRIDE + bx;
          this.activeBombGrid[idx] = 1;
          if (!b.isHeld && !b.isSproutMine) {
            this.solidBombGrid[idx] = 1;
          }
        }
      }
    }

    this.stampDangerGrid(state, this.baseDangerGrid, cols, rows, undefined);
  }

  public getDangerGrid(state: GameState, bot: PlayerStats, cols: number, rows: number): Float32Array {
    if (bot.isShieldedByAegis) {
      return this.shieldedDangerGrid;
    }

    this.ensureFrameOccupancyAndBaseDanger(state, cols, rows);

    let needsCustomDanger =
      bot.character === 'bastion' ||
      bot.character === 'fuse' ||
      bot.character === 'vektor' ||
      bot.character === 'nova' ||
      bot.character === 'sprout';

    if (!needsCustomDanger) {
      for (let i = 0; i < state.flames.length; i++) {
        const f = state.flames[i];
        if (f.isSpecialAbilityFlame && f.sourceOwnerId === bot.id) {
          needsCustomDanger = true;
          break;
        }
      }
    }
    if (!needsCustomDanger) {
      for (let i = 0; i < state.bombs.length; i++) {
        if (state.bombs[i].sourceAbilityOwnerId === bot.id) {
          needsCustomDanger = true;
          break;
        }
      }
    }

    if (needsCustomDanger) {
      this.stampDangerGrid(state, this.botDangerGrid, cols, rows, bot);
      return this.botDangerGrid;
    }

    return this.baseDangerGrid;
  }

  public stampBotPerFrameGrids(state: GameState, bot: PlayerStats, cols: number, rows: number) {
    this.otherPlayerGrid.fill(0);
    this.enemyTileGrid.fill(0);
    this.passableBombGrid.fill(0);

    for (let i = 0; i < state.bombs.length; i++) {
      const b = state.bombs[i];
      if (!b.isFlying && !b.isHeld && !b.isSproutMine && b.overlappingPlayerIds?.includes(bot.id)) {
        const bx = Math.round(b.x);
        const by = Math.round(b.y);
        if (bx >= 0 && bx < cols && by >= 0 && by < rows) {
          this.passableBombGrid[by * GRID_STRIDE + bx] = 1;
        }
      }
    }

    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.id === bot.id || !p.isAlive) continue;

      const rx = Math.round(p.x);
      const ry = Math.round(p.y);
      if (rx >= 0 && rx < cols && ry >= 0 && ry < rows) {
        this.enemyTileGrid[ry * GRID_STRIDE + rx] = 1;
      }

      for (let dy = -1; dy <= 1; dy++) {
        const ty = ry + dy;
        if (ty <= 0 || ty >= rows - 1) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const tx = rx + dx;
          if (tx <= 0 || tx >= cols - 1) continue;
          const ddx = p.x - tx;
          const ddy = p.y - ty;
          if (ddx * ddx + ddy * ddy < 0.65 * 0.65) {
            this.otherPlayerGrid[ty * GRID_STRIDE + tx] = 1;
          }
        }
      }
    }
  }

  public getBotSubtileDangerTime(
    bot: PlayerStats,
    dangerGrid: Float32Array,
    cols: number,
    rows: number
  ): number {
    const botCellX = Math.max(0, Math.min(cols - 1, Math.round(bot.x)));
    const botCellY = Math.max(0, Math.min(rows - 1, Math.round(bot.y)));
    let minTime = dangerGrid[botCellY * GRID_STRIDE + botCellX];

    const minGX = Math.max(0, Math.floor(bot.x - 0.75));
    const maxGX = Math.min(cols - 1, Math.ceil(bot.x + 0.75));
    const minGY = Math.max(0, Math.floor(bot.y - 0.75));
    const maxGY = Math.min(rows - 1, Math.ceil(bot.y + 0.75));

    for (let gy = minGY; gy <= maxGY; gy++) {
      for (let gx = minGX; gx <= maxGX; gx++) {
        const dx = bot.x - gx;
        const dy = bot.y - gy;
        if (dx * dx + dy * dy < SUBTILE_DANGER_RADIUS_SQ) {
          const t = dangerGrid[gy * GRID_STRIDE + gx];
          if (t < minTime) {
            minTime = t;
          }
        }
      }
    }

    return minTime;
  }

  public hasNearbyDanger(
    dangerGrid: Float32Array,
    cx: number,
    cy: number,
    cols: number,
    rows: number
  ): boolean {
    if (dangerGrid[cy * GRID_STRIDE + cx] < SAFE_TIME) return true;
    for (let i = 0; i < 4; i++) {
      const nx = cx + CARDINAL_DIRS[i].dx;
      const ny = cy + CARDINAL_DIRS[i].dy;
      if (nx >= 0 && nx < cols && ny >= 0 && ny < rows) {
        if (dangerGrid[ny * GRID_STRIDE + nx] < SAFE_TIME) return true;
      }
    }
    return false;
  }

  public isWalkableTile(
    state: GameState,
    x: number,
    y: number,
    _bot: PlayerStats,
    ignoreOtherPlayers: boolean,
    cols: number,
    rows: number
  ): boolean {
    if (x <= 0 || x >= cols - 1 || y <= 0 || y >= rows - 1) return false;
    const cell = state.grid[y]?.[x];
    if (!cell || cell.type === 'hard_block' || cell.type === 'soft_block') return false;

    const idx = y * GRID_STRIDE + x;
    if (this.solidBombGrid[idx] === 1) {
      if (this.passableBombGrid[idx] === 1) return true;
      return false;
    }

    if (!ignoreOtherPlayers && this.otherPlayerGrid[idx] === 1) {
      return false;
    }

    return true;
  }

  public simulateProspectiveBombDanger(
    state: GameState,
    bot: PlayerStats,
    bx: number,
    by: number,
    radius: number,
    fuseTime: number,
    isEchoSpecial: boolean,
    dangerGrid: Float32Array,
    cols: number,
    rows: number
  ): number {
    this.simDangerGrid.set(dangerGrid);
    const cIdx = by * GRID_STRIDE + bx;

    const existingDanger = dangerGrid[cIdx];
    const effectiveBlastTime =
      existingDanger < SAFE_TIME ? Math.min(fuseTime, existingDanger + 0.05) : fuseTime;

    if (effectiveBlastTime < this.simDangerGrid[cIdx]) {
      this.simDangerGrid[cIdx] = effectiveBlastTime;
    }

    const stampRay = (ox: number, oy: number, rad: number, time: number, pierce: boolean) => {
      const oIdx = oy * GRID_STRIDE + ox;
      if (time < this.simDangerGrid[oIdx]) this.simDangerGrid[oIdx] = time;

      for (let i = 0; i < 4; i++) {
        const d = CARDINAL_DIRS[i];
        for (let r = 1; r <= rad; r++) {
          const fx = ox + d.dx * r;
          const fy = oy + d.dy * r;
          if (fx < 0 || fx >= cols || fy < 0 || fy >= rows) break;
          const cell = state.grid[fy]?.[fx];
          if (!cell || cell.type === 'hard_block') break;

          const fIdx = fy * GRID_STRIDE + fx;
          if (time < this.simDangerGrid[fIdx]) {
            this.simDangerGrid[fIdx] = time;
          }

          if (cell.type === 'soft_block' && !pierce) break;
        }
      }
    };

    stampRay(bx, by, radius, effectiveBlastTime, bot.hasPierce);

    if (isEchoSpecial) {
      const edgeCoords = [
        { x: Math.max(1, Math.min(cols - 2, bx)), y: 1 },
        { x: Math.max(1, Math.min(cols - 2, bx)), y: rows - 2 },
        { x: 1, y: Math.max(1, Math.min(rows - 2, by)) },
        { x: cols - 2, y: Math.max(1, Math.min(rows - 2, by)) },
      ];
      for (let e = 0; e < edgeCoords.length; e++) {
        stampRay(edgeCoords[e].x, edgeCoords[e].y, radius, effectiveBlastTime, false);
      }
    }

    return effectiveBlastTime;
  }

  public stampDangerGrid(
    state: GameState,
    target: Float32Array,
    cols: number,
    rows: number,
    forBot?: PlayerStats
  ) {
    target.fill(SAFE_TIME);

    if (forBot?.isShieldedByAegis) {
      return;
    }

    const stampMin = (gx: number, gy: number, time: number) => {
      if (gx >= 0 && gx < cols && gy >= 0 && gy < rows) {
        const idx = gy * GRID_STRIDE + gx;
        if (time < target[idx]) target[idx] = time;
      }
    };

    const stampCross = (ox: number, oy: number, radius: number, time: number, pierce: boolean) => {
      stampMin(ox, oy, time);
      for (let dIdx = 0; dIdx < 4; dIdx++) {
        const d = CARDINAL_DIRS[dIdx];
        for (let r = 1; r <= radius; r++) {
          const fx = ox + d.dx * r;
          const fy = oy + d.dy * r;
          if (fx < 0 || fx >= cols || fy < 0 || fy >= rows) break;
          const cell = state.grid[fy]?.[fx];
          if (!cell || cell.type === 'hard_block') break;
          stampMin(fx, fy, time);
          if (cell.type === 'soft_block' && !pierce) break;
        }
      }
    };

    // 1. Active flames
    for (let i = 0; i < state.flames.length; i++) {
      const flame = state.flames[i];
      if (forBot && flame.isSpecialAbilityFlame && flame.sourceOwnerId === forBot.id && forBot.character !== 'echo') {
        continue;
      }
      stampMin(flame.x, flame.y, 0);
    }

    // 2. Persistent lava hazards
    for (let i = 0; i < state.lavaHazards.length; i++) {
      const lava = state.lavaHazards[i];
      if (forBot && forBot.id === lava.ownerId) continue;
      stampMin(lava.x, lava.y, 0);
    }

    // 3. Airborne volcano projectiles
    if (state.volcanoLavaShots) {
      for (let i = 0; i < state.volcanoLavaShots.length; i++) {
        const shot = state.volcanoLavaShots[i];
        stampMin(shot.targetX, shot.targetZ, Math.max(0, shot.timer));
      }
    }

    // 4. Electric shock hazards
    for (let i = 0; i < state.shockHazards.length; i++) {
      const shock = state.shockHazards[i];
      if (forBot && forBot.id === shock.ownerId) continue;
      stampMin(shock.x, shock.y, 0);
    }

    // 5. Laser rails
    for (let i = 0; i < state.laserHazards.length; i++) {
      const laser = state.laserHazards[i];
      if (forBot && forBot.id === laser.ownerId) continue;
      stampMin(laser.x, laser.y, 0);
    }

    // 6. Meteor strikes
    for (let i = 0; i < state.meteorStrikes.length; i++) {
      const m = state.meteorStrikes[i];
      if (forBot && forBot.id === m.ownerId) continue;
      stampCross(m.targetX, m.targetY, 1, Math.max(0, m.timer), false);
    }

    // 7. Sudden death falling blocks
    if (state.suddenDeathActive) {
      const spiral = getSpiralOrder(cols, rows);
      for (let k = 0; k < 5; k++) {
        const sIdx = state.suddenDeathIndex + k;
        if (sIdx >= spiral.length) break;
        const st = spiral[sIdx];
        stampMin(st.x, st.y, Math.max(0.05, state.suddenDeathTimer + k * 1.6));
      }
    }

    // 8. Bombs (flying, sliding, chain reactions)
    const bombs = this.scratchBombs;
    bombs.length = 0;
    for (let i = 0; i < state.bombs.length && bombs.length < MAX_TRACKED_BOMBS; i++) {
      const b = state.bombs[i];
      if (b.isHeld) continue;
      const idx = bombs.length;
      bombs.push(b);

      if (b.isFlying) {
        const remFly = Math.max(0, (b.flyDuration ?? 0.52) - (b.flyTimer ?? 0));
        this.bombPredX[idx] = Math.max(1, Math.min(cols - 2, Math.round(b.flyTargetX ?? b.x)));
        this.bombPredY[idx] = Math.max(1, Math.min(rows - 2, Math.round(b.flyTargetY ?? b.y)));
        this.bombEffTimers[idx] = Math.max(0, b.timer) + remFly;
        continue;
      }

      let bx = Math.max(1, Math.min(cols - 2, Math.round(b.x)));
      let by = Math.max(1, Math.min(rows - 2, Math.round(b.y)));
      const bTimer = Math.max(0, b.timer);

      if (b.isMoving && b.moveDirection !== 'none') {
        let mdx = 0;
        let mdy = 0;
        if (b.moveDirection === 'up') mdy = -1;
        else if (b.moveDirection === 'down') mdy = 1;
        else if (b.moveDirection === 'left') mdx = -1;
        else if (b.moveDirection === 'right') mdx = 1;

        const maxDistAtFuse = Math.max(1, Math.round(bTimer * Math.max(1, b.moveSpeed)));
        let sx = bx;
        let sy = by;
        for (let step = 1; step <= Math.max(cols, rows); step++) {
          const nx = bx + mdx * step;
          const ny = by + mdy * step;
          if (nx <= 0 || nx >= cols - 1 || ny <= 0 || ny >= rows - 1) break;
          const cell = state.grid[ny]?.[nx];
          if (!cell || cell.type === 'hard_block' || cell.type === 'soft_block') break;
          const hitBomb = state.bombs.some(
            (other) =>
              other.id !== b.id &&
              !other.isFlying &&
              !other.isHeld &&
              Math.round(other.x) === nx &&
              Math.round(other.y) === ny
          );
          if (hitBomb) break;

          stampMin(nx, ny, Math.min(bTimer, step / Math.max(1, b.moveSpeed)));
          if (step <= maxDistAtFuse) {
            sx = nx;
            sy = ny;
          }
        }
        bx = sx;
        by = sy;
      }

      this.bombPredX[idx] = bx;
      this.bombPredY[idx] = by;
      this.bombEffTimers[idx] = bTimer;
    }

    // Chain-reaction relaxation
    const bCount = bombs.length;
    for (let pass = 0; pass < bCount; pass++) {
      let changed = false;
      for (let i = 0; i < bCount; i++) {
        const b = bombs[i];
        if (b.isSproutMine && this.bombEffTimers[i] > 5.0) continue;

        const ox = this.bombPredX[i];
        const oy = this.bombPredY[i];
        const chainTime = this.bombEffTimers[i] + 0.05;

        for (let dIdx = 0; dIdx < 4; dIdx++) {
          const d = CARDINAL_DIRS[dIdx];
          for (let r = 1; r <= b.fireRadius; r++) {
            const fx = ox + d.dx * r;
            const fy = oy + d.dy * r;
            if (fx < 0 || fx >= cols || fy < 0 || fy >= rows) break;
            const cell = state.grid[fy]?.[fx];
            if (!cell || cell.type === 'hard_block') break;

            for (let j = 0; j < bCount; j++) {
              if (i === j || bombs[j].isFlying) continue;
              if (this.bombPredX[j] === fx && this.bombPredY[j] === fy && chainTime < this.bombEffTimers[j]) {
                this.bombEffTimers[j] = chainTime;
                changed = true;
              }
            }

            if (cell.type === 'soft_block' && !b.pierce) break;
          }
        }

        if (b.isPrismatic) {
          const diagRadius = Math.min(2, Math.max(1, Math.floor(b.fireRadius * 0.75)));
          for (let dIdx = 0; dIdx < 4; dIdx++) {
            const d = DIAG_DIRS[dIdx];
            for (let r = 1; r <= diagRadius; r++) {
              const fx = ox + d.dx * r;
              const fy = oy + d.dy * r;
              if (fx < 0 || fx >= cols || fy < 0 || fy >= rows) break;
              const cell = state.grid[fy]?.[fx];
              if (!cell || cell.type === 'hard_block') break;

              for (let j = 0; j < bCount; j++) {
                if (i === j || bombs[j].isFlying) continue;
                if (this.bombPredX[j] === fx && this.bombPredY[j] === fy && chainTime < this.bombEffTimers[j]) {
                  this.bombEffTimers[j] = chainTime;
                  changed = true;
                }
              }

              if (cell.type === 'soft_block') break;
            }
          }
        }
      }
      if (!changed) break;
    }

    // Stamp final danger radii
    for (let i = 0; i < bCount; i++) {
      const bomb = bombs[i];
      if (forBot && bomb.sourceAbilityOwnerId === forBot.id && forBot.character !== 'echo') {
        continue;
      }

      const bx = this.bombPredX[i];
      const by = this.bombPredY[i];
      const effTime = this.bombEffTimers[i];

      if (bomb.isSproutMine) {
        if (forBot && (forBot.id === bomb.ownerId || forBot.character === 'sprout')) {
          continue;
        }
        stampMin(bx, by, Math.min(effTime, 0.05));
        if (effTime < 5.0) {
          stampCross(bx, by, bomb.fireRadius, effTime, bomb.pierce);
        }
        continue;
      }

      stampCross(bx, by, bomb.fireRadius, effTime, bomb.pierce);

      if (bomb.isPrismatic) {
        const diagRadius = Math.min(2, Math.max(1, Math.floor(bomb.fireRadius * 0.75)));
        for (let dIdx = 0; dIdx < 4; dIdx++) {
          const d = DIAG_DIRS[dIdx];
          for (let r = 1; r <= diagRadius; r++) {
            const fx = bx + d.dx * r;
            const fy = by + d.dy * r;
            if (fx < 0 || fx >= cols || fy < 0 || fy >= rows) break;
            const cell = state.grid[fy]?.[fx];
            if (!cell || cell.type === 'hard_block') break;
            stampMin(fx, fy, effTime);
            if (cell.type === 'soft_block') break;
          }
        }
      }

      if (bomb.isEchoBomb) {
        const edgeCoords = [
          { x: Math.max(1, Math.min(cols - 2, bx)), y: 1 },
          { x: Math.max(1, Math.min(cols - 2, bx)), y: rows - 2 },
          { x: 1, y: Math.max(1, Math.min(rows - 2, by)) },
          { x: cols - 2, y: Math.max(1, Math.min(rows - 2, by)) },
        ];
        for (let e = 0; e < edgeCoords.length; e++) {
          stampCross(edgeCoords[e].x, edgeCoords[e].y, bomb.fireRadius, effTime, false);
        }
      }
    }
  }
}
