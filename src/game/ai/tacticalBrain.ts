import {
  GameState,
  tryPlaceBomb,
  triggerSpecialAbility,
  triggerMountAbility,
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

  public faceBestClampThrowDirection(state: GameState, bot: PlayerStats, cols: number, rows: number) {
    const bx = Math.round(bot.x);
    const by = Math.round(bot.y);
    const isThrowingBomb = bot.clampHeldTarget?.type === 'bomb';

    let bestScore = -Infinity;
    let bestDir: Direction = bot.direction === 'none' ? 'down' : bot.direction;

    for (let i = 0; i < 4; i++) {
      const d = CARDINAL_DIRS[i];
      let openDist = 0;
      for (let step = 1; step <= 10; step++) {
        const tx = bx + d.dx * step;
        const ty = by + d.dy * step;
        if (tx < 1 || tx > cols - 2 || ty < 1 || ty > rows - 2) break;
        if (!isThrowingBomb) {
          const cell = state.grid[ty]?.[tx];
          if (!cell || cell.type === 'hard_block' || cell.type === 'soft_block') break;
        }
        openDist = step;
      }

      if (openDist === 0) continue;

      let dirScore = openDist * 0.4;
      for (let pi = 0; pi < state.players.length; pi++) {
        const p = state.players[pi];
        if (p.id === bot.id || !p.isAlive) continue;
        const pdx = p.x - bx;
        const pdy = p.y - by;
        const dist = Math.hypot(pdx, pdy);
        if (dist < 0.1) continue;
        const align = (pdx / dist) * d.dx + (pdy / dist) * d.dy;
        if (align > 0.55) {
          if (isThrowingBomb && dist >= 1.8 && dist <= 10.5) {
            dirScore += 22 + align * 8 - Math.abs(dist - 5) * 0.6;
          } else if (!isThrowingBomb && openDist >= 2) {
            dirScore += 16 + align * 6;
          }
        }
      }

      if (dirScore > bestScore) {
        bestScore = dirScore;
        bestDir = d.dir;
      }
    }

    bot.direction = bestDir;
  }

  public findBestHopperJumpDirection(
    state: GameState,
    bot: PlayerStats,
    dangerGrid: Float32Array,
    cols: number,
    rows: number,
    preferOffensive: boolean
  ): Direction | null {
    if (bot.character !== 'hopper' || bot.specialCooldown > 0 || bot.isHopping) return null;

    const bx = Math.round(bot.x);
    const by = Math.round(bot.y);
    let bestDir: Direction | null = null;
    let bestScore = -Infinity;

    for (let i = 0; i < 4; i++) {
      const d = CARDINAL_DIRS[i];
      let landX = -1;
      let landY = -1;

      for (let dist = 10; dist >= 1; dist--) {
        const tx = Math.round(bot.x + d.dx * dist);
        const ty = Math.round(bot.y + d.dy * dist);
        if (tx >= 1 && tx <= cols - 2 && ty >= 1 && ty <= rows - 2) {
          const c = state.grid[ty]?.[tx];
          if (c && c.type === 'empty') {
            let hasBomb = false;
            for (let bi = 0; bi < state.bombs.length; bi++) {
              const b = state.bombs[bi];
              if (!b.isSproutMine && Math.round(b.x) === tx && Math.round(b.y) === ty) {
                hasBomb = true;
                break;
              }
            }
            if (!hasBomb) {
              landX = tx;
              landY = ty;
              break;
            }
          }
        }
      }

      if (landX === -1 || (landX === bx && landY === by)) continue;
      if (dangerGrid[landY * GRID_STRIDE + landX] < SAFE_TIME) continue;

      const jumpDist = Math.abs(landX - bx) + Math.abs(landY - by);
      let crossedObstacle = false;
      for (let s = 1; s < jumpDist; s++) {
        const mx = bx + d.dx * s;
        const my = by + d.dy * s;
        const mc = state.grid[my]?.[mx];
        if (mc && mc.type === 'soft_block') {
          crossedObstacle = true;
          break;
        }
        for (let bi = 0; bi < state.bombs.length; bi++) {
          const b = state.bombs[bi];
          if (!b.isFlying && !b.isHeld && !b.isSproutMine && Math.round(b.x) === mx && Math.round(b.y) === my) {
            crossedObstacle = true;
            break;
          }
        }
        if (crossedObstacle) break;
      }

      let score = jumpDist * 0.5 + (crossedObstacle ? 4.0 : 0);

      if (preferOffensive) {
        if (!crossedObstacle && jumpDist < 4) continue;
        let landsNearValue = false;
        const landCell = state.grid[landY]?.[landX];
        if (landCell?.item && landCell.item !== 'skull' && !(landCell.item === 'egg' && bot.mount !== null)) {
          score += 12;
          landsNearValue = true;
        }
        for (let pi = 0; pi < state.players.length; pi++) {
          const p = state.players[pi];
          if (p.id === bot.id || !p.isAlive) continue;
          const dBefore = Math.hypot(p.x - bx, p.y - by);
          const dAfter = Math.hypot(p.x - landX, p.y - landY);
          if (dAfter < dBefore - 2.0 && dAfter <= 4.5) {
            score += 10;
            landsNearValue = true;
          }
        }
        if (!landsNearValue) continue;
      }

      if (score > bestScore) {
        bestScore = score;
        bestDir = d.dir;
      }
    }

    return bestDir;
  }

  public canHopperJumpSafely(
    state: GameState,
    bot: PlayerStats,
    dangerGrid: Float32Array,
    cols: number,
    rows: number
  ): boolean {
    return this.findBestHopperJumpDirection(state, bot, dangerGrid, cols, rows, false) !== null;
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
    for (let bi = 0; bi < state.bombs.length; bi++) {
      const b = state.bombs[bi];
      if (!b.isFlying && !b.isHeld && !b.isSproutMine && Math.round(b.x) === fx && Math.round(b.y) === fy) {
        return true;
      }
    }
    return false;
  }

  public findAdjacentBombDirection(state: GameState, bot: PlayerStats): Direction | null {
    const bx = Math.round(bot.x);
    const by = Math.round(bot.y);
    for (let i = 0; i < 4; i++) {
      const d = CARDINAL_DIRS[i];
      const fx = bx + d.dx;
      const fy = by + d.dy;
      for (let bi = 0; bi < state.bombs.length; bi++) {
        const b = state.bombs[bi];
        if (!b.isFlying && !b.isHeld && !b.isSproutMine && Math.round(b.x) === fx && Math.round(b.y) === fy) {
          return d.dir;
        }
      }
    }
    return null;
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

  private hasGroundedBombAt(state: GameState, x: number, y: number): boolean {
    for (let bi = 0; bi < state.bombs.length; bi++) {
      const b = state.bombs[bi];
      if (!b.isFlying && !b.isHeld && !b.isSproutMine && Math.round(b.x) === x && Math.round(b.y) === y) {
        return true;
      }
    }
    return false;
  }

  private isEnemyNear(state: GameState, bot: PlayerStats, maxDist: number): boolean {
    const maxSq = maxDist * maxDist;
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.id === bot.id || !p.isAlive) continue;
      const dx = p.x - bot.x;
      const dy = p.y - bot.y;
      if (dx * dx + dy * dy <= maxSq) return true;
    }
    return false;
  }

  private countOpenNeighbors(
    state: GameState,
    cx: number,
    cy: number,
    cols: number,
    rows: number
  ): number {
    let open = 0;
    for (let i = 0; i < 4; i++) {
      const d = CARDINAL_DIRS[i];
      const nx = cx + d.dx;
      const ny = cy + d.dy;
      if (nx <= 0 || nx >= cols - 1 || ny <= 0 || ny >= rows - 1) continue;
      const cell = state.grid[ny]?.[nx];
      if (cell && cell.type === 'empty') open++;
    }
    return open;
  }

  /**
   * Evaluates and triggers mount abilities strictly when viable & effective.
   * Low-cooldown mounts (blue_raptor, pink_digger) ALWAYS wait until adjacent soft blocks exist
   * and an actual tactical benefit applies—never jumping or drilling empty air.
   */
  public trySmartMountAbility(
    state: GameState,
    bot: PlayerStats,
    plan: BotPlan,
    dangerGrid: Float32Array,
    hazardMap: HazardMapSystem,
    botCellX: number,
    botCellY: number,
    subtileDangerTime: number,
    isCurrentlyInDanger: boolean,
    cols: number,
    rows: number
  ): boolean {
    if (
      !bot.mount ||
      bot.mountCooldown > 0 ||
      bot.pendingMountAttack ||
      bot.stunTimer > 0 ||
      (bot.frozenTimer && bot.frozenTimer > 0) ||
      bot.isHeldByClamp != null ||
      (bot.umbraWarp && bot.umbraWarp.phase !== 'fade')
    ) {
      return false;
    }

    const mount = bot.mount;
    const alignDx = bot.x - botCellX;
    const alignDy = bot.y - botCellY;
    const isAlignedToCenter = alignDx * alignDx + alignDy * alignDy < 0.1156;

    if (mount === 'pink_digger') {
      // Mogumogu (1s cooldown): NEVER dig unless directly adjacent to a soft_block!
      if (!isAlignedToCenter) return false;
      if (isCurrentlyInDanger && subtileDangerTime < 0.85) return false;

      let chosenDir: Direction | null = null;
      let bestScore = -Infinity;
      const nextStep = plan.pathQueue[0];

      for (let i = 0; i < 4; i++) {
        const d = CARDINAL_DIRS[i];
        const nx = botCellX + d.dx;
        const ny = botCellY + d.dy;
        if (nx <= 0 || nx >= cols - 1 || ny <= 0 || ny >= rows - 1) continue;
        const cell = state.grid[ny]?.[nx];
        if (!cell || cell.type !== 'soft_block') continue;
        if (dangerGrid[ny * GRID_STRIDE + nx] < SAFE_TIME && !isCurrentlyInDanger) continue;

        let score = 1;
        if (bot.direction === d.dir) score += 3;
        if (nextStep && nextStep.x === nx && nextStep.y === ny) score += 8;
        if (plan.mode === 'hunting_block') score += 4;
        // Prefer drilling toward nearest enemy or item
        for (let pi = 0; pi < state.players.length; pi++) {
          const p = state.players[pi];
          if (p.id !== bot.id && p.isAlive) {
            const dNowX = p.x - botCellX;
            const dNowY = p.y - botCellY;
            const dAfterX = p.x - nx;
            const dAfterY = p.y - ny;
            if (dAfterX * dAfterX + dAfterY * dAfterY < dNowX * dNowX + dNowY * dNowY) {
              score += 2.5;
            }
          }
        }

        if (score > bestScore) {
          bestScore = score;
          chosenDir = d.dir;
        }
      }

      if (!chosenDir) return false;
      bot.direction = chosenDir;
      if (triggerMountAbility(state, bot.id)) {
        hazardMap.invalidateStateCache();
        if (plan.mode === 'hunting_block' || plan.mode === 'wandering') {
          plan.pathQueue.length = 0;
          plan.thinkCooldown = 0;
        }
        return true;
      }
      return false;
    }

    if (mount === 'blue_raptor') {
      // Aoba (1s cooldown): Wait until actually next to a soft block (to climb) or elevated and needing to step/leap down.
      if (!isAlignedToCenter) return false;

      if (!bot.isElevatedOnBlock) {
        if (!isCurrentlyInDanger && plan.mountActionCooldown > 0) return false;

        let bestDir: Direction | null = null;
        let bestScore = -Infinity;

        for (let i = 0; i < 4; i++) {
          const d = CARDINAL_DIRS[i];
          const nx = botCellX + d.dx;
          const ny = botCellY + d.dy;
          if (nx <= 0 || nx >= cols - 1 || ny <= 0 || ny >= rows - 1) continue;
          const cell = state.grid[ny]?.[nx];
          if (!cell || cell.type !== 'soft_block') continue;

          const blockDanger = dangerGrid[ny * GRID_STRIDE + nx];
          if (isCurrentlyInDanger) {
            if (blockDanger < SAFE_TIME && blockDanger <= subtileDangerTime + 0.45) continue;
            const score = blockDanger >= SAFE_TIME ? 20 : blockDanger;
            if (score > bestScore) {
              bestScore = score;
              bestDir = d.dir;
            }
          } else {
            if (blockDanger < SAFE_TIME) continue;
            // Only climb onto a soft block when not in danger if there is a useful safe exit/item/enemy beyond it
            let hasSafeBridgeExit = false;
            for (let j = 0; j < 4; j++) {
              const ex = nx + CARDINAL_DIRS[j].dx;
              const ey = ny + CARDINAL_DIRS[j].dy;
              if (ex === botCellX && ey === botCellY) continue;
              if (ex <= 0 || ex >= cols - 1 || ey <= 0 || ey >= rows - 1) continue;
              const exitCell = state.grid[ey]?.[ex];
              if (
                exitCell &&
                (exitCell.type === 'empty' || exitCell.type === 'soft_block') &&
                dangerGrid[ey * GRID_STRIDE + ex] >= SAFE_TIME
              ) {
                hasSafeBridgeExit = true;
                break;
              }
            }
            if (!hasSafeBridgeExit) continue;

            let usefulTowardGoal = plan.stuckTimer > 0.08;
            if (!usefulTowardGoal) {
              for (let pi = 0; pi < state.players.length; pi++) {
                const p = state.players[pi];
                if (p.id !== bot.id && p.isAlive) {
                  const dNowX = p.x - botCellX;
                  const dNowY = p.y - botCellY;
                  const dNowSq = dNowX * dNowX + dNowY * dNowY;
                  if (dNowSq < 72.25) {
                    const dNow = Math.sqrt(dNowSq);
                    const dBlkX = p.x - nx;
                    const dBlkY = p.y - ny;
                    const dBlock = Math.sqrt(dBlkX * dBlkX + dBlkY * dBlkY);
                    if (dBlock < dNow - 0.3) {
                      usefulTowardGoal = true;
                      break;
                    }
                  }
                }
              }
            }
            if (!usefulTowardGoal) continue;

            const score = bot.direction === d.dir ? 8 : 5;
            if (score > bestScore) {
              bestScore = score;
              bestDir = d.dir;
            }
          }
        }

        if (!bestDir) return false;
        bot.direction = bestDir;
        if (triggerMountAbility(state, bot.id)) {
          plan.pathQueue.length = 0;
          plan.thinkCooldown = 0;
          plan.mountActionCooldown = 1.6;
          return true;
        }
        return false;
      } else {
        // Elevated on a soft block: only leap off if urgently in danger OR stuck trying to descend to a safe empty tile
        if (!isCurrentlyInDanger && plan.stuckTimer <= 0.08) return false;

        let bestDir: Direction | null = null;
        let bestScore = -Infinity;
        for (let i = 0; i < 4; i++) {
          const d = CARDINAL_DIRS[i];
          const nx = botCellX + d.dx;
          const ny = botCellY + d.dy;
          if (nx <= 0 || nx >= cols - 1 || ny <= 0 || ny >= rows - 1) continue;
          const cell = state.grid[ny]?.[nx];
          if (!cell || cell.type === 'hard_block') continue;
          if (cell.type === 'empty' && this.hasGroundedBombAt(state, nx, ny)) continue;

          const tileDanger = dangerGrid[ny * GRID_STRIDE + nx];
          if (tileDanger < SAFE_TIME && (!isCurrentlyInDanger || tileDanger <= subtileDangerTime + 0.35)) continue;

          const score = (cell.type === 'empty' ? 10 : 4) + (tileDanger >= SAFE_TIME ? 20 : tileDanger);
          if (score > bestScore) {
            bestScore = score;
            bestDir = d.dir;
          }
        }

        if (!bestDir) return false;
        bot.direction = bestDir;
        if (triggerMountAbility(state, bot.id)) {
          plan.pathQueue.length = 0;
          plan.thinkCooldown = 0;
          plan.mountActionCooldown = 2.0;
          return true;
        }
        return false;
      }
    }

    if (mount === 'green_turtle') {
      // Pakupaku (30s cooldown): fires straight missile up to 12 tiles, radius-5 blast on hit (rider immune)
      let bestDir: Direction | null = null;
      let bestScore = -Infinity;

      for (let i = 0; i < 4; i++) {
        const d = CARDINAL_DIRS[i];
        let impactX = botCellX;
        let impactY = botCellY;
        let directEnemyHit = false;
        let hitSomething = false;

        for (let step = 1; step <= 12; step++) {
          const tx = botCellX + d.dx * step;
          const ty = botCellY + d.dy * step;
          if (tx < 1 || tx > cols - 2 || ty < 1 || ty > rows - 2) {
            hitSomething = true;
            break;
          }
          const cell = state.grid[ty]?.[tx];
          if (!cell || cell.type === 'hard_block') {
            hitSomething = true;
            break;
          }

          for (let pi = 0; pi < state.players.length; pi++) {
            const p = state.players[pi];
            if (p.id === bot.id || !p.isAlive) continue;
            const pdx = p.x - tx;
            const pdy = p.y - ty;
            if (pdx * pdx + pdy * pdy < 0.7225) {
              directEnemyHit = true;
              impactX = tx;
              impactY = ty;
              hitSomething = true;
              break;
            }
          }
          if (hitSomething) break;

          impactX = tx;
          impactY = ty;

          if (cell.type === 'soft_block') {
            hitSomething = true;
            break;
          }
        }

        // Check if radius-5 explosion at (impactX, impactY) hits an enemy
        let hitsEnemyInBlast = directEnemyHit;
        if (!hitsEnemyInBlast) {
          for (let ray = 0; ray < 4; ray++) {
            const rd = CARDINAL_DIRS[ray];
            for (let r = 0; r <= 5; r++) {
              const fx = impactX + rd.dx * r;
              const fy = impactY + rd.dy * r;
              if (fx < 1 || fx > cols - 2 || fy < 1 || fy > rows - 2) break;
              const fc = state.grid[fy]?.[fx];
              if (!fc || fc.type === 'hard_block') break;
              for (let pi = 0; pi < state.players.length; pi++) {
                const p = state.players[pi];
                if (p.id !== bot.id && p.isAlive) {
                  const pdx = p.x - fx;
                  const pdy = p.y - fy;
                  if (pdx * pdx + pdy * pdy < 0.5184) {
                    hitsEnemyInBlast = true;
                    break;
                  }
                }
              }
              if (hitsEnemyInBlast) break;
              if (fc.type === 'soft_block') break;
            }
            if (hitsEnemyInBlast) break;
          }
        }

        if (!hitsEnemyInBlast) continue;
        const score = (directEnemyHit ? 12 : 7) + (bot.direction === d.dir ? 1 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestDir = d.dir;
        }
      }

      if (!bestDir) return false;
      bot.direction = bestDir;
      return triggerMountAbility(state, bot.id);
    }

    if (mount === 'red_flyer') {
      // Bazooka (30s cooldown): instant 10-tile plasma beam, stops on hard_block or first soft_block (rider immune)
      let bestDir: Direction | null = null;
      let bestScore = -Infinity;

      for (let i = 0; i < 4; i++) {
        const d = CARDINAL_DIRS[i];
        let enemyClearHit = false;
        let enemyDist = 99;

        for (let step = 1; step <= 10; step++) {
          const tx = botCellX + d.dx * step;
          const ty = botCellY + d.dy * step;
          if (tx < 1 || tx > cols - 2 || ty < 1 || ty > rows - 2) break;
          const cell = state.grid[ty]?.[tx];
          if (!cell || cell.type === 'hard_block' || cell.type === 'soft_block') break;

          for (let pi = 0; pi < state.players.length; pi++) {
            const p = state.players[pi];
            if (p.id === bot.id || !p.isAlive || p.isInvulnerable) continue;
            const pdx = p.x - tx;
            const pdy = p.y - ty;
            if (pdx * pdx + pdy * pdy < 0.5625) {
              enemyClearHit = true;
              enemyDist = step;
              break;
            }
          }
          if (enemyClearHit) break;
        }

        if (!enemyClearHit) continue;
        const score = 20 - enemyDist + (bot.direction === d.dir ? 1 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestDir = d.dir;
        }
      }

      if (!bestDir) return false;
      bot.direction = bestDir;
      return triggerMountAbility(state, bot.id);
    }

    if (mount === 'golden_lion') {
      // Solleon (30s cooldown): forward/close shockwave (~4.2 tiles) pushing & stunning enemies 0.8s
      let target: PlayerStats | null = null;
      let bestDistSq = 14.44; // 3.8^2

      for (let i = 0; i < state.players.length; i++) {
        const p = state.players[i];
        if (p.id === bot.id || !p.isAlive || p.stunTimer > 0.25) continue;
        if (p.umbraWarp && (p.umbraWarp.phase === 'suck' || p.umbraWarp.phase === 'emerge')) continue;
        const dx = p.x - bot.x;
        const dy = p.y - bot.y;
        const dSq = dx * dx + dy * dy;
        if (dSq <= bestDistSq) {
          bestDistSq = dSq;
          target = p;
        }
      }

      if (!target) return false;
      const tdx = target.x - bot.x;
      const tdy = target.y - bot.y;
      bot.direction =
        Math.abs(tdx) > Math.abs(tdy) ? (tdx > 0 ? 'right' : 'left') : tdy > 0 ? 'down' : 'up';
      return triggerMountAbility(state, bot.id);
    }

    if (mount === 'frost_dragon') {
      // Borealis (30s cooldown): forward cone radius 4.5 freezes unfrozen enemies solid for 4s
      let target: PlayerStats | null = null;
      let bestDistSq = 17.64; // 4.2^2

      for (let i = 0; i < state.players.length; i++) {
        const p = state.players[i];
        if (p.id === bot.id || !p.isAlive || (p.frozenTimer && p.frozenTimer > 0.5)) continue;
        if (p.umbraWarp && (p.umbraWarp.phase === 'suck' || p.umbraWarp.phase === 'emerge')) continue;
        const dx = p.x - bot.x;
        const dy = p.y - bot.y;
        const dSq = dx * dx + dy * dy;
        if (dSq <= bestDistSq) {
          bestDistSq = dSq;
          target = p;
        }
      }

      if (!target) return false;
      const tdx = target.x - bot.x;
      const tdy = target.y - bot.y;
      bot.direction =
        Math.abs(tdx) > Math.abs(tdy) ? (tdx > 0 ? 'right' : 'left') : tdy > 0 ? 'down' : 'up';
      return triggerMountAbility(state, bot.id);
    }

    if (mount === 'shadow_panther') {
      // Umbra (30s cooldown): teleports 3 tiles forward to empty bomb-free cell, leaves radius-3 explosion at origin
      let bestEscapeDir: Direction | null = null;
      for (let i = 0; i < 4; i++) {
        const d = CARDINAL_DIRS[i];
        const tx = botCellX + d.dx * 3;
        const ty = botCellY + d.dy * 3;
        if (tx < 1 || tx > cols - 2 || ty < 1 || ty > rows - 2) continue;
        const cell = state.grid[ty]?.[tx];
        if (!cell || cell.type !== 'empty') continue;
        if (this.hasGroundedBombAt(state, tx, ty)) continue;
        if (dangerGrid[ty * GRID_STRIDE + tx] < SAFE_TIME) continue;
        bestEscapeDir = d.dir;
        if (bot.direction === d.dir) break;
      }

      if (!bestEscapeDir) return false;

      if (isCurrentlyInDanger && subtileDangerTime < 1.35) {
        bot.direction = bestEscapeDir;
        return triggerMountAbility(state, bot.id);
      }

      // Offensive black-hole trap if an enemy is within radius-3 blast cross of origin
      let enemyInOriginBlast = false;
      for (let ray = 0; ray < 4; ray++) {
        const rd = CARDINAL_DIRS[ray];
        for (let r = 0; r <= 3; r++) {
          const fx = botCellX + rd.dx * r;
          const fy = botCellY + rd.dy * r;
          if (fx < 1 || fx > cols - 2 || fy < 1 || fy > rows - 2) break;
          const fc = state.grid[fy]?.[fx];
          if (!fc || fc.type === 'hard_block') break;
          for (let pi = 0; pi < state.players.length; pi++) {
            const p = state.players[pi];
            if (p.id === bot.id || !p.isAlive || p.isInvulnerable) continue;
            const pdx = p.x - fx;
            const pdy = p.y - fy;
            if (pdx * pdx + pdy * pdy < 0.6084) {
              enemyInOriginBlast = true;
              break;
            }
          }
          if (enemyInOriginBlast) break;
          if (fc.type === 'soft_block') break;
        }
        if (enemyInOriginBlast) break;
      }

      if (enemyInOriginBlast) {
        bot.direction = bestEscapeDir;
        return triggerMountAbility(state, bot.id);
      }
    }

    return false;
  }

  /**
   * Evaluates and triggers non-bomb character exclusive abilities (Vektor, Aegis, Hopper, Clamp, Sprout)
   * when biomechanically & tactically viable.
   */
  public trySmartCharacterSpecialAbility(
    state: GameState,
    bot: PlayerStats,
    plan: BotPlan,
    dangerGrid: Float32Array,
    hazardMap: HazardMapSystem,
    botCellX: number,
    botCellY: number,
    subtileDangerTime: number,
    isCurrentlyInDanger: boolean,
    cols: number,
    rows: number
  ): boolean {
    if (
      bot.stunTimer > 0 ||
      (bot.frozenTimer && bot.frozenTimer > 0) ||
      (bot.vektorPrepTimer && bot.vektorPrepTimer > 0) ||
      bot.isHeldByClamp != null ||
      (bot.umbraWarp && bot.umbraWarp.phase !== 'fade')
    ) {
      return false;
    }

    if (bot.specialCooldown > 0) return false;

    const charId = bot.character;

    if (charId === 'vektor') {
      // Vektor (120s cooldown): dashes up to 10 open tiles forward, 3s lethal laser trail, Vektor 100% immune
      let bestDir: Direction | null = null;
      let bestScore = -Infinity;

      for (let i = 0; i < 4; i++) {
        const d = CARDINAL_DIRS[i];
        let finalX = botCellX;
        let finalY = botCellY;
        let steps = 0;
        let hitsEnemy = false;

        for (let step = 1; step <= 10; step++) {
          const tx = botCellX + d.dx * step;
          const ty = botCellY + d.dy * step;
          if (tx < 1 || tx > cols - 2 || ty < 1 || ty > rows - 2) break;
          const cell = state.grid[ty]?.[tx];
          if (!cell || cell.type === 'hard_block' || cell.type === 'soft_block') break;
          finalX = tx;
          finalY = ty;
          steps = step;

          for (let pi = 0; pi < state.players.length; pi++) {
            const p = state.players[pi];
            if (p.id === bot.id || !p.isAlive || p.isInvulnerable) continue;
            const pdx = p.x - tx;
            const pdy = p.y - ty;
            if (pdx * pdx + pdy * pdy < 0.5184) {
              hitsEnemy = true;
            }
          }
        }

        if (steps === 0) continue;
        if (dangerGrid[finalY * GRID_STRIDE + finalX] < SAFE_TIME) continue;

        if (isCurrentlyInDanger && subtileDangerTime < 1.25 && steps >= 2) {
          const score = 20 + (hitsEnemy ? 15 : 0) + steps * 0.5;
          if (score > bestScore) {
            bestScore = score;
            bestDir = d.dir;
          }
        } else if (!isCurrentlyInDanger && hitsEnemy) {
          const score = 30 + steps * 0.4;
          if (score > bestScore) {
            bestScore = score;
            bestDir = d.dir;
          }
        }
      }

      if (!bestDir) return false;
      bot.direction = bestDir;
      if (triggerSpecialAbility(state, bot.id)) {
        plan.pathQueue.length = 0;
        plan.mode = 'wandering';
        plan.thinkCooldown = 0;
        return true;
      }
      return false;
    }

    if (charId === 'aegis') {
      if (
        (isCurrentlyInDanger && subtileDangerTime < 1.35) ||
        (!isCurrentlyInDanger && subtileDangerTime < 1.8 && this.isEnemyNear(state, bot, 2.2))
      ) {
        return triggerSpecialAbility(state, bot.id);
      }
      return false;
    }

    if (charId === 'hopper') {
      if (bot.isHopping) return false;
      if (isCurrentlyInDanger && subtileDangerTime >= 0.85) {
        const escapeDir = this.findBestHopperJumpDirection(state, bot, dangerGrid, cols, rows, false);
        if (escapeDir) {
          bot.direction = escapeDir;
          if (triggerSpecialAbility(state, bot.id)) {
            plan.pathQueue.length = 0;
            return true;
          }
        }
      } else if (!isCurrentlyInDanger && subtileDangerTime >= 1.15 && bot.aiDifficulty !== 'easy') {
        const leapDir = this.findBestHopperJumpDirection(state, bot, dangerGrid, cols, rows, true);
        if (leapDir) {
          bot.direction = leapDir;
          if (triggerSpecialAbility(state, bot.id)) {
            plan.pathQueue.length = 0;
            return true;
          }
        }
      }
      return false;
    }

    if (charId === 'clamp') {
      // Grab nearby bomb to throw (especially when in danger or combat) or grab nearby enemy!
      let nearbyBomb = false;
      for (let bi = 0; bi < state.bombs.length; bi++) {
        const b = state.bombs[bi];
        if (!b.isFlying && !b.isHeld && !b.isSproutMine) {
          const dx = b.x - botCellX;
          const dy = b.y - botCellY;
          if (dx * dx + dy * dy <= 1.8225) {
            nearbyBomb = true;
            break;
          }
        }
      }

      if (nearbyBomb && (isCurrentlyInDanger || this.isEnemyNear(state, bot, 9.5))) {
        if (triggerSpecialAbility(state, bot.id)) {
          hazardMap.invalidateStateCache();
          return true;
        }
      }

      if (!isCurrentlyInDanger && this.isEnemyNear(state, bot, 1.35)) {
        return triggerSpecialAbility(state, bot.id);
      }

      // Offensive claw bomb throw if enemy is 2.5..9 tiles away in combat and Clamp is safe
      if (
        !isCurrentlyInDanger &&
        bot.aiDifficulty !== 'easy' &&
        dangerGrid[botCellY * GRID_STRIDE + botCellX] >= SAFE_TIME
      ) {
        for (let pi = 0; pi < state.players.length; pi++) {
          const p = state.players[pi];
          if (p.id === bot.id || !p.isAlive) continue;
          const dx = p.x - botCellX;
          const dy = p.y - botCellY;
          const distSq = dx * dx + dy * dy;
          if (distSq >= 6.25 && distSq <= 81.0 && (Math.abs(dx) < 1.2 || Math.abs(dy) < 1.2)) {
            return triggerSpecialAbility(state, bot.id);
          }
        }
      }
      return false;
    }

    if (charId === 'sprout') {
      // Sprout (60s cooldown): 30s hidden landmine triggered by enemy proximity.
      // Plant at crossroads or near items/enemies — NEVER as a soft-block breaker!
      if (isCurrentlyInDanger || bot.curseEffect === 'bomb_block') return false;
      const effectiveMaxBombs = bot.novaBuffActive ? bot.maxBombs + 1 : bot.maxBombs;
      if (bot.activeBombs >= effectiveMaxBombs) return false;
      if (hazardMap.activeBombGrid[botCellY * GRID_STRIDE + botCellX] === 1) return false;

      const cell = state.grid[botCellY]?.[botCellX];
      if (!cell || cell.type !== 'empty') return false;

      const openDirs = this.countOpenNeighbors(state, botCellX, botCellY, cols, rows);
      const enemyNearby = this.isEnemyNear(state, bot, 6.5);
      const enemyClose = this.isEnemyNear(state, bot, 4.0);
      if (enemyClose || (enemyNearby && openDirs >= 2)) {
        if (triggerSpecialAbility(state, bot.id)) {
          hazardMap.invalidateStateCache();
          return true;
        }
      }
      return false;
    }

    return false;
  }

  /**
   * Determines whether a bomb-enhancing special (Bastion, Fuse, Prism, Echo, Nova)
   * is tactically worthwhile at (bx, by) instead of wasting a 60s–120s cooldown on a random block.
   */
  public shouldUseBombSpecialAt(
    state: GameState,
    bot: PlayerStats,
    bx: number,
    by: number,
    context: 'combat' | 'block',
    cols: number,
    rows: number
  ): boolean {
    if (bot.specialCooldown > 0) return false;

    const charId = bot.character;
    if (
      charId !== 'bastion' &&
      charId !== 'fuse' &&
      charId !== 'prism' &&
      charId !== 'echo' &&
      charId !== 'nova'
    ) {
      return false;
    }

    if (charId === 'bastion' || charId === 'fuse') {
      if (context === 'combat' || this.isEnemyNear(state, bot, bot.fireRadius + 3.0)) {
        return true;
      }
      return this.countAdjacentSoftBlocks(state, bx, by) >= 2 && this.isEnemyNear(state, bot, 8.5);
    }

    if (charId === 'prism') {
      if (context === 'combat') return true;
      // Check if an enemy is within diagonal X blast rays
      const diagRadius = Math.min(2, Math.max(1, Math.floor(bot.fireRadius * 0.75)));
      for (let pi = 0; pi < state.players.length; pi++) {
        const p = state.players[pi];
        if (p.id === bot.id || !p.isAlive) continue;
        const adx = Math.abs(Math.round(p.x) - bx);
        const ady = Math.abs(Math.round(p.y) - by);
        if (adx === ady && adx >= 1 && adx <= diagRadius) return true;
      }
      return this.countAdjacentSoftBlocks(state, bx, by) >= 2 && this.isEnemyNear(state, bot, 8.0);
    }

    if (charId === 'echo') {
      // Echo has 120s cooldown & is NOT self-immune: only fire when an enemy sits near perimeter echoes!
      const rad = bot.fireRadius;
      const cx = Math.max(1, Math.min(cols - 2, bx));
      const cy = Math.max(1, Math.min(rows - 2, by));
      for (let pi = 0; pi < state.players.length; pi++) {
        const p = state.players[pi];
        if (p.id === bot.id || !p.isAlive) continue;
        const px = Math.round(p.x);
        const py = Math.round(p.y);
        const nearHorizBorder =
          (py <= 1 || py >= rows - 2) && Math.abs(px - cx) <= rad;
        const nearVertBorder =
          (px <= 1 || px >= cols - 2) && Math.abs(py - cy) <= rad;
        const alignedWithBorderCross =
          (Math.abs(px - cx) <= 1 && (py <= 1 + rad || py >= rows - 2 - rad)) ||
          (Math.abs(py - cy) <= 1 && (px <= 1 + rad || px >= cols - 2 - rad));
        if (nearHorizBorder || nearVertBorder || alignedWithBorderCross) {
          return true;
        }
      }
      return false;
    }

    if (charId === 'nova') {
      // Nova Meteor Bombardment (120s cooldown): save for combat or multi-target pressure
      return context === 'combat' || this.isEnemyNear(state, bot, 7.5);
    }

    return false;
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
    rows: number,
    context: 'combat' | 'block' = 'block'
  ): { safe: boolean; escape: { path: Array<{ x: number; y: number }>; safeTile: { x: number; y: number }; escapeTime: number } | null } {
    const currentCellDanger = dangerGrid[by * GRID_STRIDE + bx];
    if (currentCellDanger < 1.8) {
      return { safe: false, escape: null };
    }

    const willUseSpecial = this.shouldUseBombSpecialAt(state, bot, bx, by, context, cols, rows);
    const isEchoSpecial = bot.character === 'echo' && willUseSpecial;
    const isSelfImmuneSpecial =
      willUseSpecial &&
      (bot.character === 'bastion' ||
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

    // 1. Collect unobstructed items (mounted bots automatically ignore eggs in pathfinder)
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

    // Roll B: Soft block destruction (Mogumogu can drill directly instead of wasting a bomb!)
    if (rollAction < 0.85) {
      const adjacentSoftBlocks = this.countAdjacentSoftBlocks(state, botCellX, botCellY);
      if (bot.mount === 'pink_digger' && adjacentSoftBlocks > 0) {
        if (bot.mountCooldown <= 0) {
          // Will be drilled immediately in botController.trySmartMountAbility; return cleanly if aligned
          const adx = bot.x - botCellX;
          const ady = bot.y - botCellY;
          if (adx * adx + ady * ady < 0.1156) {
            return;
          }
        } else if (bot.mountCooldown <= 0.45) {
          // Wait briefly for Mogumogu's 1s drill cooldown instead of self-trapping with a bomb
          plan.waitTimer = Math.min(0.22, bot.mountCooldown);
          plan.mode = 'hunting_block';
          plan.pathQueue.length = 0;
          bot.isMoving = false;
          return;
        }
      }

      const effectiveMaxBombs = bot.novaBuffActive ? bot.maxBombs + 1 : bot.maxBombs;
      const hasAvailableBomb = bot.activeBombs < effectiveMaxBombs;
      const tileHasBomb = hazardMap.activeBombGrid[botCellY * GRID_STRIDE + botCellX] === 1;

      if (adjacentSoftBlocks > 0 && hasAvailableBomb && !tileHasBomb && bot.curseEffect !== 'bomb_block') {
        if (!this.wouldBombBurnItem(state, bot, botCellX, botCellY, bot.fireRadius, cols, rows)) {
          const check = this.canSafelyPlaceBombAt(
            state,
            bot,
            botCellX,
            botCellY,
            dangerGrid,
            hazardMap,
            pathfinder,
            cols,
            rows,
            'block'
          );
          if (check.safe && check.escape) {
            const placement = this.tryPlaceBombOrSpecial(state, bot, botCellX, botCellY, 'block', cols, rows);
            if (placement.placed) {
              hazardMap.invalidateStateCache();
              if (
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
      plan.pathQueue.length = 0;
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

    // Final fallback: 1 safe unoccupied step (avoid immediate 180-degree back-and-forth oscillation)
    const oppDir: Direction =
      plan.lastMoveDir === 'up'
        ? 'down'
        : plan.lastMoveDir === 'down'
        ? 'up'
        : plan.lastMoveDir === 'left'
        ? 'right'
        : plan.lastMoveDir === 'right'
        ? 'left'
        : 'none';

    let fallbackReverse: { x: number; y: number } | null = null;
    for (let i = 0; i < 4; i++) {
      const d = dirs[i];
      const nx = botCellX + d.dx;
      const ny = botCellY + d.dy;
      if (
        hazardMap.isWalkableTile(state, nx, ny, bot, false, cols, rows) &&
        dangerGrid[ny * GRID_STRIDE + nx] >= SAFE_TIME
      ) {
        if (d.dir !== oppDir) {
          plan.pathQueue = [{ x: nx, y: ny }];
          plan.claimedTargetKey = CLAIM_TILE | (ny * GRID_STRIDE + nx);
          return;
        }
        fallbackReverse = { x: nx, y: ny };
      }
    }

    if (fallbackReverse) {
      if (subtileSafe && Math.random() < 0.55) {
        plan.waitTimer = 0.35 + Math.random() * 0.45;
        plan.pathQueue.length = 0;
        bot.isMoving = false;
        return;
      }
      plan.pathQueue = [fallbackReverse];
      plan.claimedTargetKey = CLAIM_TILE | (fallbackReverse.y * GRID_STRIDE + fallbackReverse.x);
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

    const dbx = bot.x - bx;
    const dby = bot.y - by;
    if (dbx * dbx + dby * dby < 0.5184) return false;

    let hitsEnemy = false;
    for (let i = 0; i < 4; i++) {
      const d = CARDINAL_DIRS[i];
      for (let r = 1; r <= bomb.fireRadius; r++) {
        const fx = bx + d.dx * r;
        const fy = by + d.dy * r;
        if (fx < 0 || fx >= cols || fy < 0 || fy >= rows) break;
        const cell = state.grid[fy]?.[fx];
        if (!cell || cell.type === 'hard_block') break;

        const bfx = bot.x - fx;
        const bfy = bot.y - fy;
        if (bfx * bfx + bfy * bfy < 0.5184) {
          return false;
        }

        for (let pi = 0; pi < state.players.length; pi++) {
          const p = state.players[pi];
          if (p.id !== bot.id && p.isAlive) {
            const pfx = p.x - fx;
            const pfy = p.y - fy;
            if (pfx * pfx + pfy * pfy < 0.4225) {
              hitsEnemy = true;
            }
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
    dirs: ReadonlyArray<{ dx: number; dy: number; dir: Direction }>,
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

    let enemyFaceDir: Direction | null = null;
    if (Math.abs(dx) > Math.abs(dy)) {
      enemyFaceDir = dx > 0 ? 'right' : 'left';
    } else if (Math.abs(dy) > 0) {
      enemyFaceDir = dy > 0 ? 'down' : 'up';
    }

    const tdx = targetEnemy.x - bot.x;
    const tdy = targetEnemy.y - bot.y;
    const distSqToTarget = tdx * tdx + tdy * tdy;

    if (
      bot.hasPunch &&
      bot.abilityCooldown <= 0 &&
      bot.curseEffect !== 'block_abilities' &&
      (distSqToTarget <= 1.8225 || this.hasBombInFront(state, bot))
    ) {
      if (enemyFaceDir) bot.direction = enemyFaceDir;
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

    if (hasAvailableBomb && !tileHasBomb && distSqToTarget <= 5.76 && bot.curseEffect !== 'bomb_block') {
      if (!this.wouldBombBurnItem(state, bot, botCellX, botCellY, bot.fireRadius, cols, rows)) {
        const check = this.canSafelyPlaceBombAt(
          state,
          bot,
          botCellX,
          botCellY,
          dangerGrid,
          hazardMap,
          pathfinder,
          cols,
          rows,
          'combat'
        );
        if (check.safe && check.escape) {
          const placement = this.tryPlaceBombOrSpecial(state, bot, botCellX, botCellY, 'combat', cols, rows);
          if (placement.placed) {
            hazardMap.invalidateStateCache();
            if (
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
    bot: PlayerStats,
    bx: number,
    by: number,
    radius: number,
    cols: number,
    rows: number
  ): boolean {
    const isValuableItem = (item: string | null) =>
      !!item && item !== 'skull' && !(item === 'egg' && bot.mount !== null);

    const centerCell = state.grid[by]?.[bx];
    if (centerCell && centerCell.type === 'empty' && isValuableItem(centerCell.item)) return true;

    for (let i = 0; i < 4; i++) {
      const d = CARDINAL_DIRS[i];
      for (let r = 1; r <= radius; r++) {
        const fx = bx + d.dx * r;
        const fy = by + d.dy * r;
        if (fx < 0 || fx >= cols || fy < 0 || fy >= rows) break;
        const cell = state.grid[fy]?.[fx];
        if (!cell || cell.type === 'hard_block' || cell.type === 'soft_block') break;
        if (isValuableItem(cell.item)) return true;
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

  private tryPlaceBombOrSpecial(
    state: GameState,
    bot: PlayerStats,
    bx: number,
    by: number,
    context: 'combat' | 'block',
    cols: number,
    rows: number
  ): { placed: boolean; type?: string } {
    if (this.shouldUseBombSpecialAt(state, bot, bx, by, context, cols, rows)) {
      const char = bot.character;
      const specialWorked = triggerSpecialAbility(state, bot.id);
      if (specialWorked) return { placed: true, type: `${char}_special` };
    }

    const placed = tryPlaceBomb(state, bot.id);
    return { placed, type: placed ? 'normal_bomb' : undefined };
  }
}
