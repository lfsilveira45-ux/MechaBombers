import { GameState } from '../logic';
import { PlayerStats, Direction } from '../types';
import {
  GRID_STRIDE,
  MAX_GRID_CELLS,
  SAFE_TIME,
  CLAIM_ITEM,
  CLAIM_BLOCK,
  CLAIM_ENEMY,
  BotPlan,
  getShuffledCardinalDirs,
  getEffectiveBotSpeed,
} from './types';
import { HazardMapSystem } from './hazardMap';

export type ClaimPenaltyFn = (claimKey: number, penaltyAmount: number) => number;

export class BotPathfinder {
  private bfsVisited = new Int32Array(MAX_GRID_CELLS);
  private bfsVisitStamp = 1;
  private bfsQueueIdx = new Int32Array(MAX_GRID_CELLS);
  private bfsParentPos = new Int32Array(MAX_GRID_CELLS);
  private bfsDepth = new Uint8Array(MAX_GRID_CELLS);

  public reset() {
    this.bfsVisited.fill(0);
    this.bfsVisitStamp = 1;
  }

  private nextVisitStamp(): number {
    this.bfsVisitStamp++;
    if (this.bfsVisitStamp >= 0x7fffffff) {
      this.bfsVisited.fill(0);
      this.bfsVisitStamp = 1;
    }
    return this.bfsVisitStamp;
  }

  private reconstructPath(goalQueuePos: number): Array<{ x: number; y: number }> {
    const len = this.bfsDepth[goalQueuePos];
    if (len === 0) return [];
    const path = new Array<{ x: number; y: number }>(len);
    let pos = goalQueuePos;
    for (let i = len - 1; i >= 0; i--) {
      const idx = this.bfsQueueIdx[pos];
      path[i] = { x: idx & 255, y: idx >> 8 };
      pos = this.bfsParentPos[pos];
    }
    return path;
  }

  public isPathValidAndSafe(
    state: GameState,
    bot: PlayerStats,
    plan: BotPlan,
    dangerGrid: Float32Array,
    hazardMap: HazardMapSystem,
    cols: number,
    rows: number
  ): boolean {
    const queue = plan.pathQueue;
    if (queue.length === 0) return false;

    const isEvading = plan.mode === 'evading';
    if (isEvading) {
      if (!plan.safeTile) return false;
      if (dangerGrid[plan.safeTile.y * GRID_STRIDE + plan.safeTile.x] < SAFE_TIME) {
        return false;
      }
    }

    const timePerStep = 1.0 / Math.max(1.0, getEffectiveBotSpeed(bot));
    let elapsed = 0;
    let prevX = bot.x;
    let prevY = bot.y;

    for (let i = 0; i < queue.length; i++) {
      const step = queue[i];
      if (!hazardMap.isWalkableTile(state, step.x, step.y, bot, isEvading, cols, rows)) {
        return false;
      }

      elapsed += (i === 0 ? Math.hypot(step.x - prevX, step.y - prevY) : 1.0) * timePerStep;
      prevX = step.x;
      prevY = step.y;

      const dTime = dangerGrid[step.y * GRID_STRIDE + step.x];
      if (isEvading) {
        if (dTime < SAFE_TIME && dTime <= elapsed + 0.35) {
          return false;
        }
      } else {
        if (dTime < SAFE_TIME) {
          return false;
        }
      }
    }

    return true;
  }

  public calculateEscapePlan(
    state: GameState,
    bot: PlayerStats,
    dangerGrid: Float32Array,
    hazardMap: HazardMapSystem,
    cols: number,
    rows: number
  ): { path: Array<{ x: number; y: number }>; safeTile: { x: number; y: number }; escapeTime: number } | null {
    const startX = Math.max(1, Math.min(cols - 2, Math.round(bot.x)));
    const startY = Math.max(1, Math.min(rows - 2, Math.round(bot.y)));
    return this.calculateEscapePlanFrom(state, bot, startX, startY, dangerGrid, hazardMap, cols, rows);
  }

  public calculateEscapePlanFrom(
    state: GameState,
    bot: PlayerStats,
    startX: number,
    startY: number,
    dangerGrid: Float32Array,
    hazardMap: HazardMapSystem,
    cols: number,
    rows: number
  ): { path: Array<{ x: number; y: number }>; safeTile: { x: number; y: number }; escapeTime: number } | null {
    const startIdx = startY * GRID_STRIDE + startX;
    const timePerStep = 1.0 / Math.max(1.0, getEffectiveBotSpeed(bot));
    const alignDist =
      startX === Math.round(bot.x) && startY === Math.round(bot.y) && (bot.x !== startX || bot.y !== startY)
        ? Math.hypot(bot.x - startX, bot.y - startY)
        : 0;
    const initialTimeOffset = alignDist * timePerStep;

    if (dangerGrid[startIdx] >= SAFE_TIME) {
      return {
        path: [{ x: startX, y: startY }],
        safeTile: { x: startX, y: startY },
        escapeTime: initialTimeOffset,
      };
    }

    const stamp = this.nextVisitStamp();
    this.bfsVisited[startIdx] = stamp;

    let qHead = 0;
    let qTail = 1;
    this.bfsQueueIdx[0] = startIdx;
    this.bfsParentPos[0] = -1;
    this.bfsDepth[0] = 0;

    const dirs = getShuffledCardinalDirs();

    while (qHead < qTail) {
      const curIdx = this.bfsQueueIdx[qHead];
      const curDepth = this.bfsDepth[qHead];
      const cx = curIdx & 255;
      const cy = curIdx >> 8;

      if (curDepth > 0 && dangerGrid[curIdx] >= SAFE_TIME) {
        return {
          path: this.reconstructPath(qHead),
          safeTile: { x: cx, y: cy },
          escapeTime: initialTimeOffset + curDepth * timePerStep,
        };
      }

      if (curDepth < 11) {
        const nextArrivalTime = initialTimeOffset + (curDepth + 1) * timePerStep;
        for (let i = 0; i < 4; i++) {
          const d = dirs[i];
          const nx = cx + d.dx;
          const ny = cy + d.dy;
          const nIdx = ny * GRID_STRIDE + nx;
          if (
            nx > 0 &&
            nx < cols - 1 &&
            ny > 0 &&
            ny < rows - 1 &&
            this.bfsVisited[nIdx] !== stamp &&
            hazardMap.isWalkableTile(state, nx, ny, bot, true, cols, rows)
          ) {
            const dangerTime = dangerGrid[nIdx];
            if (dangerTime < SAFE_TIME && dangerTime <= nextArrivalTime + 0.48) {
              continue;
            }
            this.bfsVisited[nIdx] = stamp;
            this.bfsQueueIdx[qTail] = nIdx;
            this.bfsParentPos[qTail] = qHead;
            this.bfsDepth[qTail] = curDepth + 1;
            qTail++;
          }
        }
      }

      qHead++;
    }

    return null;
  }

  public followPathQueue(
    state: GameState,
    bot: PlayerStats,
    queue: Array<{ x: number; y: number }>,
    dangerGrid: Float32Array,
    hazardMap: HazardMapSystem,
    cols: number,
    rows: number,
    isEvading: boolean,
    lastMoveDir: Direction = bot.direction
  ): Direction {
    const qLen = queue.length;
    let head = 0;
    let resultDir: Direction = 'none';

    while (head < qLen) {
      const target = queue[head];
      const dx = target.x - bot.x;
      const dy = target.y - bot.y;
      const distSq = dx * dx + dy * dy;
      const remaining = qLen - head;
      const arrivalThreshold = isEvading && remaining === 1 ? 0.10 : 0.18;

      if (distSq < arrivalThreshold * arrivalThreshold) {
        head++;
        continue;
      }

      // Skip already-occupied intermediate waypoint if already progressing cleanly toward the next node
      if (remaining > 1) {
        const next = queue[head + 1];
        const rx = Math.round(bot.x);
        const ry = Math.round(bot.y);
        if (target.x === rx && target.y === ry && distSq < 0.28 * 0.28) {
          const stepDx = next.x - target.x;
          const stepDy = next.y - target.y;
          const alignErr = stepDx !== 0 ? Math.abs(dy) : Math.abs(dx);
          if (alignErr < 0.24) {
            head++;
            continue;
          }
        }
      }

      const hDir: Direction = dx > 0 ? 'right' : 'left';
      const vDir: Direction = dy > 0 ? 'down' : 'up';

      if (Math.abs(dx) > 0.12 && Math.abs(dy) > 0.12) {
        const rx = Math.round(bot.x);
        const ry = Math.round(bot.y);
        const hStepX = Math.max(1, Math.min(cols - 2, rx + Math.sign(dx)));
        const vStepY = Math.max(1, Math.min(rows - 2, ry + Math.sign(dy)));

        const hWalkable = hazardMap.isWalkableTile(state, hStepX, ry, bot, isEvading, cols, rows);
        const vWalkable = hazardMap.isWalkableTile(state, rx, vStepY, bot, isEvading, cols, rows);

        if (hWalkable && !vWalkable) {
          resultDir = hDir;
          break;
        }
        if (vWalkable && !hWalkable) {
          resultDir = vDir;
          break;
        }

        if (hWalkable && vWalkable) {
          const hDanger = dangerGrid[ry * GRID_STRIDE + hStepX];
          const vDanger = dangerGrid[vStepY * GRID_STRIDE + rx];
          if (hDanger !== vDanger) {
            resultDir = hDanger > vDanger ? hDir : vDir;
            break;
          }
        }
      }

      // Direction hysteresis: stick to current axis while it still makes meaningful progress
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      if (lastMoveDir === hDir && absX > 0.12 && absY < absX + 0.18) {
        resultDir = hDir;
        break;
      }
      if (lastMoveDir === vDir && absY > 0.12 && absX < absY + 0.18) {
        resultDir = vDir;
        break;
      }

      resultDir = absX > absY ? hDir : vDir;
      break;
    }

    if (head > 0) {
      const rem = qLen - head;
      for (let i = 0; i < rem; i++) {
        queue[i] = queue[i + head];
      }
      queue.length = rem;
    }

    return resultDir;
  }

  public findLeastDangerousStep(
    state: GameState,
    bot: PlayerStats,
    dangerGrid: Float32Array,
    hazardMap: HazardMapSystem,
    cols: number,
    rows: number
  ): Direction {
    const startX = Math.max(1, Math.min(cols - 2, Math.round(bot.x)));
    const startY = Math.max(1, Math.min(rows - 2, Math.round(bot.y)));
    let bestDir: Direction = 'none';
    let maxScore = -1;
    const dirs = getShuffledCardinalDirs();

    for (let i = 0; i < 4; i++) {
      const d = dirs[i];
      const nx = startX + d.dx;
      const ny = startY + d.dy;
      if (hazardMap.isWalkableTile(state, nx, ny, bot, true, cols, rows)) {
        const dTime = dangerGrid[ny * GRID_STRIDE + nx];
        const score = dTime < SAFE_TIME ? dTime : 9999;
        if (score > maxScore) {
          maxScore = score;
          bestDir = d.dir;
        }
      }
    }

    if (bestDir === 'none') {
      const dx = startX - bot.x;
      const dy = startY - bot.y;
      if (dx * dx + dy * dy > 0.01) {
        return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      }
    }

    return bestDir;
  }

  public findRandomSafeWanderStep(
    state: GameState,
    bot: PlayerStats,
    dangerGrid: Float32Array,
    hazardMap: HazardMapSystem,
    startX: number,
    startY: number,
    cols: number,
    rows: number
  ): Array<{ x: number; y: number }> | null {
    const targetLength = 3 + Math.floor(Math.random() * 4);
    const path: Array<{ x: number; y: number }> = [];
    let curX = startX;
    let curY = startY;
    let prevDx = bot.direction === 'right' ? 1 : bot.direction === 'left' ? -1 : 0;
    let prevDy = bot.direction === 'down' ? 1 : bot.direction === 'up' ? -1 : 0;
    const stamp = this.nextVisitStamp();
    this.bfsVisited[curY * GRID_STRIDE + curX] = stamp;

    for (let i = 0; i < targetLength; i++) {
      const stepDirs = getShuffledCardinalDirs();
      let bestDir: { dx: number; dy: number; dir: Direction } | null = null;
      let bestScore = -Infinity;

      for (let j = 0; j < 4; j++) {
        const d = stepDirs[j];
        const nx = curX + d.dx;
        const ny = curY + d.dy;
        const nIdx = ny * GRID_STRIDE + nx;
        if (
          nx >= 0 &&
          nx < cols &&
          ny >= 0 &&
          ny < rows &&
          this.bfsVisited[nIdx] !== stamp &&
          hazardMap.isWalkableTile(state, nx, ny, bot, false, cols, rows) &&
          dangerGrid[nIdx] >= SAFE_TIME
        ) {
          // Prefer forward corridor momentum over sharp zig-zags or immediate reversals
          const dot = d.dx * prevDx + d.dy * prevDy;
          const momentumBonus = dot > 0 ? (Math.random() < 0.72 ? 4.0 : 0.8) : dot < 0 ? -3.0 : 1.0;
          const sc = momentumBonus + Math.random() * 1.1;
          if (sc > bestScore) {
            bestScore = sc;
            bestDir = d;
          }
        }
      }
      if (!bestDir) break;
      const nx = curX + bestDir.dx;
      const ny = curY + bestDir.dy;
      this.bfsVisited[ny * GRID_STRIDE + nx] = stamp;
      path.push({ x: nx, y: ny });
      curX = nx;
      curY = ny;
      prevDx = bestDir.dx;
      prevDy = bestDir.dy;
    }

    return path.length > 0 ? path : null;
  }

  public findPathToNearestItem(
    state: GameState,
    bot: PlayerStats,
    dangerGrid: Float32Array,
    hazardMap: HazardMapSystem,
    countClaimPenalty: ClaimPenaltyFn,
    startX: number,
    startY: number,
    dirs: ReadonlyArray<{ dx: number; dy: number; dir: Direction }>,
    cols: number,
    rows: number
  ): Array<{ x: number; y: number }> | null {
    const stamp = this.nextVisitStamp();
    const startIdx = startY * GRID_STRIDE + startX;
    this.bfsVisited[startIdx] = stamp;

    let qHead = 0;
    let qTail = 1;
    this.bfsQueueIdx[0] = startIdx;
    this.bfsParentPos[0] = -1;
    this.bfsDepth[0] = 0;

    let candidateCount = 0;
    let bestScore = Infinity;
    let bestQueuePos = -1;

    while (qHead < qTail && candidateCount < 8) {
      const curIdx = this.bfsQueueIdx[qHead];
      const curDepth = this.bfsDepth[qHead];
      const cx = curIdx & 255;
      const cy = curIdx >> 8;
      const cell = state.grid[cy]?.[cx];

      if (
        curDepth > 0 &&
        cell &&
        cell.type === 'empty' &&
        cell.item &&
        cell.item !== 'skull' &&
        !(cell.item === 'egg' && bot.mount !== null)
      ) {
        if (dangerGrid[curIdx] >= SAFE_TIME) {
          const itemKey = CLAIM_ITEM | curIdx;
          const penalty = countClaimPenalty(itemKey, 25);
          const eggPriorityBonus = cell.item === 'egg' && bot.mount === null ? -3.0 : 0;
          const score = curDepth + penalty + eggPriorityBonus + Math.random() * 1.4;
          if (score < bestScore) {
            bestScore = score;
            bestQueuePos = qHead;
          }
          candidateCount++;
        }
      }

      if (curDepth < 20) {
        for (let i = 0; i < 4; i++) {
          const d = dirs[i];
          const nx = cx + d.dx;
          const ny = cy + d.dy;
          const nIdx = ny * GRID_STRIDE + nx;
          if (
            nx > 0 &&
            nx < cols - 1 &&
            ny > 0 &&
            ny < rows - 1 &&
            this.bfsVisited[nIdx] !== stamp &&
            hazardMap.isWalkableTile(state, nx, ny, bot, false, cols, rows) &&
            dangerGrid[nIdx] >= SAFE_TIME
          ) {
            this.bfsVisited[nIdx] = stamp;
            this.bfsQueueIdx[qTail] = nIdx;
            this.bfsParentPos[qTail] = qHead;
            this.bfsDepth[qTail] = curDepth + 1;
            qTail++;
          }
        }
      }

      qHead++;
    }

    return bestQueuePos !== -1 ? this.reconstructPath(bestQueuePos) : null;
  }

  public findPathToNearestSoftBlock(
    state: GameState,
    bot: PlayerStats,
    dangerGrid: Float32Array,
    hazardMap: HazardMapSystem,
    countClaimPenalty: ClaimPenaltyFn,
    startX: number,
    startY: number,
    dirs: ReadonlyArray<{ dx: number; dy: number; dir: Direction }>,
    cols: number,
    rows: number
  ): Array<{ x: number; y: number }> | null {
    const stamp = this.nextVisitStamp();
    const startIdx = startY * GRID_STRIDE + startX;
    this.bfsVisited[startIdx] = stamp;

    let qHead = 0;
    let qTail = 1;
    this.bfsQueueIdx[0] = startIdx;
    this.bfsParentPos[0] = -1;
    this.bfsDepth[0] = 0;

    let candidateCount = 0;
    let bestScore = Infinity;
    let bestQueuePos = -1;

    while (qHead < qTail && candidateCount < 8) {
      const curIdx = this.bfsQueueIdx[qHead];
      const curDepth = this.bfsDepth[qHead];
      const cx = curIdx & 255;
      const cy = curIdx >> 8;

      if (dangerGrid[curIdx] >= SAFE_TIME) {
        for (let i = 0; i < 4; i++) {
          const d = dirs[i];
          const nx = cx + d.dx;
          const ny = cy + d.dy;
          const cell = state.grid[ny]?.[nx];
          if (cell && cell.type === 'soft_block') {
            const blockKey = CLAIM_BLOCK | curIdx;
            const penalty = countClaimPenalty(blockKey, 25);
            const score = curDepth + penalty + Math.random() * 1.4;
            if (score < bestScore) {
              bestScore = score;
              bestQueuePos = qHead;
            }
            candidateCount++;
          }
        }
      }

      if (curDepth < 22) {
        for (let i = 0; i < 4; i++) {
          const d = dirs[i];
          const nx = cx + d.dx;
          const ny = cy + d.dy;
          const nIdx = ny * GRID_STRIDE + nx;
          if (
            nx > 0 &&
            nx < cols - 1 &&
            ny > 0 &&
            ny < rows - 1 &&
            this.bfsVisited[nIdx] !== stamp &&
            hazardMap.isWalkableTile(state, nx, ny, bot, false, cols, rows) &&
            dangerGrid[nIdx] >= SAFE_TIME
          ) {
            this.bfsVisited[nIdx] = stamp;
            this.bfsQueueIdx[qTail] = nIdx;
            this.bfsParentPos[qTail] = qHead;
            this.bfsDepth[qTail] = curDepth + 1;
            qTail++;
          }
        }
      }

      qHead++;
    }

    return bestQueuePos !== -1 ? this.reconstructPath(bestQueuePos) : null;
  }

  public findPathToNearestEnemy(
    state: GameState,
    bot: PlayerStats,
    dangerGrid: Float32Array,
    hazardMap: HazardMapSystem,
    countClaimPenalty: ClaimPenaltyFn,
    startX: number,
    startY: number,
    dirs: ReadonlyArray<{ dx: number; dy: number; dir: Direction }>,
    cols: number,
    rows: number
  ): Array<{ x: number; y: number }> | null {
    let hasAliveEnemy = false;
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.id !== bot.id && p.isAlive) {
        hasAliveEnemy = true;
        break;
      }
    }
    if (!hasAliveEnemy) return null;

    const stamp = this.nextVisitStamp();
    const startIdx = startY * GRID_STRIDE + startX;
    this.bfsVisited[startIdx] = stamp;

    let qHead = 0;
    let qTail = 1;
    this.bfsQueueIdx[0] = startIdx;
    this.bfsParentPos[0] = -1;
    this.bfsDepth[0] = 0;

    let candidateCount = 0;
    let bestScore = Infinity;
    let bestQueuePos = -1;

    while (qHead < qTail && candidateCount < 8) {
      const curIdx = this.bfsQueueIdx[qHead];
      const curDepth = this.bfsDepth[qHead];
      const cx = curIdx & 255;
      const cy = curIdx >> 8;

      if (hazardMap.enemyTileGrid[curIdx] === 1 && dangerGrid[curIdx] >= SAFE_TIME) {
        const enemyKey = CLAIM_ENEMY | curIdx;
        const penalty = countClaimPenalty(enemyKey, 20);
        const score = curDepth + penalty + Math.random() * 1.4;
        if (score < bestScore) {
          bestScore = score;
          bestQueuePos = qHead;
        }
        candidateCount++;
      }

      if (curDepth < 22) {
        for (let i = 0; i < 4; i++) {
          const d = dirs[i];
          const nx = cx + d.dx;
          const ny = cy + d.dy;
          if (nx <= 0 || nx >= cols - 1 || ny <= 0 || ny >= rows - 1) continue;
          const nIdx = ny * GRID_STRIDE + nx;
          if (this.bfsVisited[nIdx] !== stamp) {
            if (
              (hazardMap.enemyTileGrid[nIdx] === 1 && dangerGrid[nIdx] >= SAFE_TIME) ||
              (hazardMap.isWalkableTile(state, nx, ny, bot, false, cols, rows) && dangerGrid[nIdx] >= SAFE_TIME)
            ) {
              this.bfsVisited[nIdx] = stamp;
              this.bfsQueueIdx[qTail] = nIdx;
              this.bfsParentPos[qTail] = qHead;
              this.bfsDepth[qTail] = curDepth + 1;
              qTail++;
            }
          }
        }
      }

      qHead++;
    }

    return bestQueuePos !== -1 ? this.reconstructPath(bestQueuePos) : null;
  }
}
