import {
  GameState,
  tryPlaceBomb,
  triggerSpecialAbility,
  punchForward,
} from '../logic';
import { PlayerStats, Direction, BombEntity } from '../types';
import { BOMB_FUSE_TIME } from '../constants';
import {
  GRID_STRIDE,
  SAFE_TIME,
  CLAIM_ITEM,
  CLAIM_BLOCK,
  CLAIM_ENEMY,
  CLAIM_BOMB,
  CLAIM_WANDER,
  CLAIM_TILE,
  CARDINAL_DIRS,
  BotPlan,
  getShuffledCardinalDirs,
} from './types';
import { HazardMapSystem } from './hazardMap';
import { BotPathfinder, ClaimPenaltyFn } from './pathfinder';

export class BotTacticalBrain {
  private scratchEnemies: PlayerStats[] = [];

  public faceNearestEnemy(state: GameState, bot: PlayerStats) {
    let bestDistSq = Infinity;
    let bestDx = 0;
    let bestDy = 0;
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.id === bot.id || !p.isAlive) continue;
      const dx = p.x - bot.x;
      const dy = p.y - bot.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestDx = dx;
        bestDy = dy;
      }
    }
    if (bestDistSq < Infinity) {
      if (Math.abs(bestDx) > Math.abs(bestDy)) {
        bot.direction = bestDx > 0 ? 'right' : 'left';
      } else {
        bot.direction = bestDy > 0 ? 'down' : 'up';
      }
    }
  }

  public canHopperJumpSafely(
    state: GameState,
    bot: PlayerStats,
    dangerGrid: Float32Array,
    cols: number,
    rows: number
  ): boolean {
    if (bot.character !== 'hopper' || bot.specialCooldown > 0 || bot.isHopping) return false;
    let dx = 0;
    let dy = 0;
    if (bot.direction === 'up') dy = -1;
    else if (bot.direction === 'down') dy = 1;
    else if (bot.direction === 'left') dx = -1;
    else if (bot.direction === 'right') dx = 1;
    else dy = 1;

    for (let dist = 10; dist >= 1; dist--) {
      const tx = Math.round(bot.x + dx * dist);
      const ty = Math.round(bot.y + dy * dist);
      if (tx >= 1 && tx <= cols - 2 && ty >= 1 && ty <= rows - 2) {
        const c = state.grid[ty]?.[tx];
        const hasBomb = state.bombs.some((b) => Math.round(b.x) === tx && Math.round(b.y) === ty);
        if (c && c.type === 'empty' && !hasBomb) {
          return dangerGrid[ty * GRID_STRIDE + tx] >= SAFE_TIME;
        }
      }
    }
    return false;
  }

  public hasBombInFront(state: GameState, bot: PlayerStats): boolean {
    let dx = 0;
    let dy = 0;
    if (bot.direction === 'up') dy = -1;
    else if (bot.direction === 'down') dy = 1;
    else if (bot.direction === 'left') dx = -1;
    else if (bot.direction === 'right') dx = 1;
    else return false;

    const fx = Math.round(bot.x + dx);
    const fy = Math.round(bot.y + dy);
    return state.bombs.some((b) => !b.isFlying && !b.isHeld && Math.round(b.x) === fx && Math.round(b.y) === fy);
  }

  public hasSoftBlockInFront(state: GameState, bot: PlayerStats): boolean {
    let dx = 0;
    let dy = 0;
    if (bot.direction === 'up') dy = -1;
    else if (bot.direction === 'down') dy = 1;
    else if (bot.direction === 'left') dx = -1;
    else if (bot.direction === 'right') dx = 1;
    else return false;

    const fx = Math.round(bot.x + dx);
    const fy = Math.round(bot.y + dy);
    const cell = state.grid[fy]?.[fx];
    return !!cell && cell.type === 'soft_block';
  }

  public hasBlockOrEnemyInFront(state: GameState, bot: PlayerStats): boolean {
    let dx = 0;
    let dy = 0;
    if (bot.direction === 'up') dy = -1;
    else if (bot.direction === 'down') dy = 1;
    else if (bot.direction === 'left') dx = -1;
    else if (bot.direction === 'right') dx = 1;
    else return false;

    const fx = Math.round(bot.x + dx);
    const fy = Math.round(bot.y + dy);
    const cell = state.grid[fy]?.[fx];
    const hasBlock = !!cell && (cell.type === 'soft_block' || cell.type === 'hard_block');
    const hasEnemy = state.players.some((p) => p.id !== bot.id && p.isAlive && Math.round(p.x) === fx && Math.round(p.y) === fy);
    return hasBlock || hasEnemy;
  }


  public canSafelyPlaceBombAt(
    state: GameState,
    bot: PlayerStats,
    bx: number,
    by: number,
    dangerGrid: Float32Array,
    hazardMap: HazardMapSystem,
    pathfinder: BotPathfinder,
    cols: number,
    rows: number
  ): { safe: boolean; escape: { path: Array<{ x: number; y: number }>; safeTile: { x: number; y: number }; escapeTime: number } | null } {
    const currentCellDanger = dangerGrid[by * GRID_STRIDE + bx];
    if (currentCellDanger < 1.8) {
      return { safe: false, escape: null };
    }

    const willUseSpecial = bot.specialCooldown <= 0;
    const isEchoSpecial = bot.character === 'echo' && willUseSpecial;
    const isSelfImmuneSpecial =
      willUseSpecial &&
      (bot.character === 'bastion' ||
        bot.character === 'sprout' ||
        bot.character === 'fuse' ||
        bot.character === 'prism' ||
        bot.character === 'nova');

    if (isSelfImmuneSpecial && currentCellDanger >= SAFE_TIME) {
      return {
        safe: true,
        escape: { path: [{ x: bx, y: by }], safeTile: { x: bx, y: by }, escapeTime: 0 },
      };
    }

    const fuseTime = BOMB_FUSE_TIME;
    const blastTime = hazardMap.simulateProspectiveBombDanger(
      state,
      bot,
      bx,
      by,
      bot.fireRadius,
      fuseTime,
      isEchoSpecial,
      dangerGrid,
      cols,
      rows
    );

    const escape = pathfinder.calculateEscapePlanFrom(state, bot, bx, by, hazardMap.simDangerGrid, hazardMap, cols, rows);
    if (!escape || escape.path.length === 0) {
      return { safe: false, escape: null };
    }

    if (escape.escapeTime + 0.85 >= blastTime) {
      return { safe: false, escape: null };
    }

    return { safe: true, escape };
  }

  public decideNextAction(
    state: GameState,
    bot: PlayerStats,
    plan: BotPlan,
    dangerGrid: Float32Array,
    hazardMap: HazardMapSystem,
    pathfinder: BotPathfinder,
    countClaimPenalty: ClaimPenaltyFn,
    botCellX: number,
    botCellY: number,
    cols: number,
    rows: number
  ) {
    const dirs = getShuffledCardinalDirs();

    // 1. Collect unobstructed items
    if (Math.random() < 0.88) {
      const pathToItem = pathfinder.findPathToNearestItem(
        state,
        bot,
        dangerGrid,
        hazardMap,
        countClaimPenalty,
        botCellX,
        botCellY,
        dirs,
        cols,
        rows
      );
      if (pathToItem && pathToItem.length > 0) {
        plan.mode = 'collecting_item';
        plan.pathQueue = pathToItem;
        const target = pathToItem[pathToItem.length - 1];
        plan.claimedTargetKey = CLAIM_ITEM | (target.y * GRID_STRIDE + target.x);
        return;
      }
    }

    const rollAction = Math.random();

    // Roll A: Combat engagement
    if (rollAction < 0.45) {
      if (
        this.handleRandomCombatEngagement(
          state,
          bot,
          plan,
          dangerGrid,
          hazardMap,
          pathfinder,
          countClaimPenalty,
          botCellX,
          botCellY,
          dirs,
          cols,
          rows
        )
      ) {
        return;
      }
    }

    // Roll B: Soft block destruction
    if (rollAction < 0.85) {
      const adjacentSoftBlocks = this.countAdjacentSoftBlocks(state, botCellX, botCellY);
      const effectiveMaxBombs = bot.novaBuffActive ? bot.maxBombs + 1 : bot.maxBombs;
      const hasAvailableBomb = bot.activeBombs < effectiveMaxBombs;
      const tileHasBomb = hazardMap.activeBombGrid[botCellY * GRID_STRIDE + botCellX] === 1;

      if (adjacentSoftBlocks > 0 && hasAvailableBomb && !tileHasBomb && bot.curseEffect !== 'bomb_block') {
        if (!this.wouldBombBurnItem(state, botCellX, botCellY, bot.fireRadius, cols, rows)) {
          const check = this.canSafelyPlaceBombAt(
            state,
            bot,
            botCellX,
            botCellY,
            dangerGrid,
            hazardMap,
            pathfinder,
            cols,
            rows
          );
          if (check.safe && check.escape) {
            const placement = this.tryPlaceBombOrSpecial(state, bot);
            if (placement.placed) {
              hazardMap.invalidateStateCache();
              if (
                placement.type === 'sprout_special' ||
                placement.type === 'bastion_special' ||
                placement.type === 'fuse_special' ||
                placement.type === 'prism_special' ||
                placement.type === 'nova_special'
              ) {
                plan.mode = 'wandering';
                plan.stationaryTimer = 0;
                return;
              }
              plan.claimedTargetKey = CLAIM_BOMB | (botCellY * GRID_STRIDE + botCellX);
              plan.mode = 'evading';
              plan.pathQueue = check.escape.path;
              plan.safeTile = check.escape.safeTile;
              plan.waitingForDetonation = false;
              plan.stuckTimer = 0;
              return;
            }
          }
        }
      }

      const pathToBlock = pathfinder.findPathToNearestSoftBlock(
        state,
        bot,
        dangerGrid,
        hazardMap,
        countClaimPenalty,
        botCellX,
        botCellY,
        dirs,
        cols,
        rows
      );
      if (pathToBlock && pathToBlock.length > 0) {
        plan.mode = 'hunting_block';
        plan.pathQueue = pathToBlock;
        const target = pathToBlock[pathToBlock.length - 1];
        plan.claimedTargetKey = CLAIM_BLOCK | (target.y * GRID_STRIDE + target.x);
        return;
      }
    }

    // Roll C: Organic wander / safe pause
    const subtileSafe = hazardMap.getBotSubtileDangerTime(bot, dangerGrid, cols, rows) >= SAFE_TIME;
    if (Math.random() < 0.2 && subtileSafe && !hazardMap.hasNearbyDanger(dangerGrid, botCellX, botCellY, cols, rows)) {
      plan.waitTimer = 0.6 + Math.random() * 1.4;
      plan.mode = 'wandering';
      plan.pathQueue = [];
      bot.isMoving = false;
      return;
    }

    const randomWanderStep = pathfinder.findRandomSafeWanderStep(
      state,
      bot,
      dangerGrid,
      hazardMap,
      botCellX,
      botCellY,
      cols,
      rows
    );
    if (randomWanderStep) {
      plan.mode = 'wandering';
      plan.pathQueue = randomWanderStep;
      plan.claimedTargetKey = CLAIM_WANDER | (randomWanderStep[0].y * GRID_STRIDE + randomWanderStep[0].x);
      return;
    }

    // Final fallback: 1 safe unoccupied step
    for (let i = 0; i < 4; i++) {
      const d = dirs[i];
      const nx = botCellX + d.dx;
      const ny = botCellY + d.dy;
      if (
        hazardMap.isWalkableTile(state, nx, ny, bot, false, cols, rows) &&
        dangerGrid[ny * GRID_STRIDE + nx] >= SAFE_TIME
      ) {
        plan.pathQueue = [{ x: nx, y: ny }];
        plan.claimedTargetKey = CLAIM_TILE | (ny * GRID_STRIDE + nx);
        return;
      }
    }
  }

  private doesRemoteBombHitEnemySafely(
    state: GameState,
    bot: PlayerStats,
    bomb: BombEntity,
    cols: number,
    rows: number
  ): boolean {
    const bx = Math.round(bomb.x);
    const by = Math.round(bomb.y);

    if (Math.hypot(bot.x - bx, bot.y - by) < 0.72) return false;

    let hitsEnemy = false;
    for (let i = 0; i < 4; i++) {
      const d = CARDINAL_DIRS[i];
      for (let r = 1; r <= bomb.fireRadius; r++) {
        const fx = bx + d.dx * r;
        const fy = by + d.dy * r;
        if (fx < 0 || fx >= cols || fy < 0 || fy >= rows) break;
        const cell = state.grid[fy]?.[fx];
        if (!cell || cell.type === 'hard_block') break;

        if (Math.hypot(bot.x - fx, bot.y - fy) < 0.72) {
          return false;
        }

        for (let pi = 0; pi < state.players.length; pi++) {
          const p = state.players[pi];
          if (p.id !== bot.id && p.isAlive && Math.hypot(p.x - fx, p.y - fy) < 0.65) {
            hitsEnemy = true;
          }
        }

        if (cell.type === 'soft_block' && !bomb.pierce) break;
      }
    }

    return hitsEnemy;
  }

  private handleRandomCombatEngagement(
    state: GameState,
    bot: PlayerStats,
    plan: BotPlan,
    dangerGrid: Float32Array,
    hazardMap: HazardMapSystem,
    pathfinder: BotPathfinder,
    countClaimPenalty: ClaimPenaltyFn,
    botCellX: number,
    botCellY: number,
    dirs: Array<{ dx: number; dy: number; dir: Direction }>,
    cols: number,
    rows: number
  ): boolean {
    const maxEngagementDist = bot.aiDifficulty === 'hard' ? 8.0 : bot.aiDifficulty === 'medium' ? 5.5 : 4.0;
    const maxDistSq = maxEngagementDist * maxEngagementDist;

    this.scratchEnemies.length = 0;
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.id !== bot.id && p.isAlive) {
        const dx = p.x - bot.x;
        const dy = p.y - bot.y;
        if (dx * dx + dy * dy <= maxDistSq) {
          this.scratchEnemies.push(p);
        }
      }
    }

    if (this.scratchEnemies.length === 0) return false;

    const targetEnemy = this.scratchEnemies[Math.floor(Math.random() * this.scratchEnemies.length)];
    const dx = Math.round(targetEnemy.x) - botCellX;
    const dy = Math.round(targetEnemy.y) - botCellY;

    if (Math.abs(dx) > Math.abs(dy)) {
      bot.direction = dx > 0 ? 'right' : 'left';
    } else if (Math.abs(dy) > 0) {
      bot.direction = dy > 0 ? 'down' : 'up';
    }

    const distToTarget = Math.hypot(targetEnemy.x - bot.x, targetEnemy.y - bot.y);

    if (
      bot.hasPunch &&
      bot.abilityCooldown <= 0 &&
      bot.curseEffect !== 'block_abilities' &&
      (distToTarget <= 1.35 || this.hasBombInFront(state, bot))
    ) {
      if (punchForward(state, bot.id)) {
        bot.abilityCooldown = 0.4;
        return true;
      }
    }

    if (bot.hasRemote && bot.activeBombs > 0) {
      for (let i = 0; i < state.bombs.length; i++) {
        const b = state.bombs[i];
        if (b.ownerId === bot.id && !b.isFlying && !b.isHeld && !b.isSproutMine) {
          if (this.doesRemoteBombHitEnemySafely(state, bot, b, cols, rows)) {
            b.timer = 0.05;
            return true;
          }
        }
      }
    }

    const effectiveMaxBombs = bot.novaBuffActive ? bot.maxBombs + 1 : bot.maxBombs;
    const hasAvailableBomb = bot.activeBombs < effectiveMaxBombs;
    const tileHasBomb = hazardMap.activeBombGrid[botCellY * GRID_STRIDE + botCellX] === 1;

    if (hasAvailableBomb && !tileHasBomb && distToTarget <= 2.4 && bot.curseEffect !== 'bomb_block') {
      if (!this.wouldBombBurnItem(state, botCellX, botCellY, bot.fireRadius, cols, rows)) {
        const check = this.canSafelyPlaceBombAt(
          state,
          bot,
          botCellX,
          botCellY,
          dangerGrid,
          hazardMap,
          pathfinder,
          cols,
          rows
        );
        if (check.safe && check.escape) {
          const placement = this.tryPlaceBombOrSpecial(state, bot);
          if (placement.placed) {
            hazardMap.invalidateStateCache();
            if (
              placement.type === 'sprout_special' ||
              placement.type === 'bastion_special' ||
              placement.type === 'fuse_special' ||
              placement.type === 'prism_special' ||
              placement.type === 'nova_special'
            ) {
              plan.mode = 'wandering';
              plan.stationaryTimer = 0;
              return true;
            }
            plan.claimedTargetKey = CLAIM_BOMB | (botCellY * GRID_STRIDE + botCellX);
            plan.mode = 'evading';
            plan.pathQueue = check.escape.path;
            plan.safeTile = check.escape.safeTile;
            plan.waitingForDetonation = false;
            plan.stuckTimer = 0;
            return true;
          }
        }
      }
    }

    const pathToEnemy = pathfinder.findPathToNearestEnemy(
      state,
      bot,
      dangerGrid,
      hazardMap,
      countClaimPenalty,
      botCellX,
      botCellY,
      dirs,
      cols,
      rows
    );
    if (pathToEnemy && pathToEnemy.length > 0) {
      plan.mode = 'hunting_enemy';
      plan.pathQueue = pathToEnemy;
      const target = pathToEnemy[pathToEnemy.length - 1];
      plan.claimedTargetKey = CLAIM_ENEMY | (target.y * GRID_STRIDE + target.x);
      return true;
    }

    return false;
  }

  private wouldBombBurnItem(
    state: GameState,
    bx: number,
    by: number,
    radius: number,
    cols: number,
    rows: number
  ): boolean {
    const centerCell = state.grid[by]?.[bx];
    if (centerCell && centerCell.type === 'empty' && centerCell.item) return true;

    for (let i = 0; i < 4; i++) {
      const d = CARDINAL_DIRS[i];
      for (let r = 1; r <= radius; r++) {
        const fx = bx + d.dx * r;
        const fy = by + d.dy * r;
        if (fx < 0 || fx >= cols || fy < 0 || fy >= rows) break;
        const cell = state.grid[fy]?.[fx];
        if (!cell || cell.type === 'hard_block' || cell.type === 'soft_block') break;
        if (cell.item) return true;
      }
    }
    return false;
  }

  private countAdjacentSoftBlocks(state: GameState, x: number, y: number): number {
    let count = 0;
    for (let i = 0; i < 4; i++) {
      const o = CARDINAL_DIRS[i];
      const cell = state.grid[y + o.dy]?.[x + o.dx];
      if (cell && cell.type === 'soft_block') count++;
    }
    return count;
  }

  private tryPlaceBombOrSpecial(state: GameState, bot: PlayerStats): { placed: boolean; type?: string } {
    if (bot.specialCooldown <= 0) {
      if (
        bot.character === 'bastion' ||
        bot.character === 'sprout' ||
        bot.character === 'prism' ||
        bot.character === 'fuse' ||
        bot.character === 'echo' ||
        bot.character === 'nova'
      ) {
        const char = bot.character;
        const specialWorked = triggerSpecialAbility(state, bot.id);
        if (specialWorked) return { placed: true, type: `${char}_special` };
      }
    }

    const placed = tryPlaceBomb(state, bot.id);
    return { placed, type: placed ? 'normal_bomb' : undefined };
  }
}
