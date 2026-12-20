import { GameState, getCols, getRows } from '../engine/types';
import { PlayerStats } from '../types';
import { getDeathmatchArenaDefinition } from './arenaRegistry';
import { DEFENSE_TOWER_COLLIDER_RADIUS } from './types';
import {
  moveDeathmatchPlayer,
  tryPlaceDeathmatchBomb,
  triggerDeathmatchMountAbility,
  triggerDeathmatchSpecialAbility,
  triggerDeathmatchPunchAction,
  getDeathmatchDirectionFromAngle,
} from './deathmatchEngine';

function distToSegmentSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 0.0001) {
    const dx = px - ax;
    const dy = py - ay;
    return dx * dx + dy * dy;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy;
}

let _tmpMoveVx = 0;
let _tmpMoveVy = 0;

function computeMoveDirVec(dir: string): void {
  let vx = 0;
  let vy = 0;
  if (dir.includes('up')) vy = -1;
  else if (dir.includes('down')) vy = 1;
  if (dir.includes('left')) vx = -1;
  else if (dir.includes('right')) vx = 1;
  if (vx !== 0 && vy !== 0) {
    const inv = Math.SQRT1_2;
    _tmpMoveVx = vx * inv;
    _tmpMoveVy = vy * inv;
  } else {
    _tmpMoveVx = vx;
    _tmpMoveVy = vy;
  }
}

function isInsideSolidDefenseTower(state: GameState, x: number, y: number, pad = 0.36): boolean {
  const towers = state.deathmatch?.defense?.towers;
  if (!towers) return false;
  const r = DEFENSE_TOWER_COLLIDER_RADIUS + pad;
  const rSq = r * r;
  const bdx = x - towers.blue.x;
  const bdy = y - towers.blue.y;
  if (bdx * bdx + bdy * bdy < rSq) return true;
  const rdx = x - towers.red.x;
  const rdy = y - towers.red.y;
  if (rdx * rdx + rdy * rdy < rSq) return true;
  return false;
}

const FLAME_RADIUS_SQ = 1.2 * 1.2;
const HAZARD_RADIUS_SQ = 1.15 * 1.15;
const LASER_RADIUS_SQ = 1.05 * 1.05;
const METEOR_RADIUS_SQ = 1.85 * 1.85;
const VOLCANO_RADIUS_SQ = 1.55 * 1.55;
const PROJ_RADIUS_SQ = 1.35 * 1.35;
const BAZOOKA_RADIUS_SQ = 1.15 * 1.15;
const FLYING_BOMB_RADIUS_SQ = 1.45 * 1.45;
const SLIDING_BOMB_RADIUS_SQ = 1.15 * 1.15;

function isPointThreatened(
  state: GameState,
  x: number,
  y: number,
  ignoreOwnerId?: number,
  ignoreTeam?: 'blue' | 'red',
  playerTeamMap?: Map<number, 'blue' | 'red' | undefined>
): number {
  let threat = 0;
  const ffDisabled = state.deathmatch?.modeVariant === 'defense';

  for (let i = 0; i < state.flames.length; i++) {
    const f = state.flames[i];
    const dx = f.x - x;
    const dy = f.y - y;
    const dSq = dx * dx + dy * dy;
    if (dSq < FLAME_RADIUS_SQ) threat += (1.2 - Math.sqrt(dSq)) * 14;
  }
  for (let i = 0; i < state.lavaHazards.length; i++) {
    const h = state.lavaHazards[i];
    if (h.ownerId === ignoreOwnerId) continue;
    const dx = h.x - x;
    const dy = h.y - y;
    const dSq = dx * dx + dy * dy;
    if (dSq < HAZARD_RADIUS_SQ) threat += (1.15 - Math.sqrt(dSq)) * 11;
  }
  for (let i = 0; i < state.shockHazards.length; i++) {
    const h = state.shockHazards[i];
    if (h.ownerId === ignoreOwnerId) continue;
    const dx = h.x - x;
    const dy = h.y - y;
    const dSq = dx * dx + dy * dy;
    if (dSq < HAZARD_RADIUS_SQ) threat += (1.15 - Math.sqrt(dSq)) * 11;
  }
  for (let i = 0; i < state.laserHazards.length; i++) {
    const h = state.laserHazards[i];
    if (h.ownerId === ignoreOwnerId) continue;
    const dx = h.x - x;
    const dy = h.y - y;
    const dSq = dx * dx + dy * dy;
    if (dSq < LASER_RADIUS_SQ) threat += (1.05 - Math.sqrt(dSq)) * 11;
  }
  for (let i = 0; i < state.meteorStrikes.length; i++) {
    const m = state.meteorStrikes[i];
    if (m.ownerId === ignoreOwnerId) continue;
    const dx = m.targetX - x;
    const dy = m.targetY - y;
    const dSq = dx * dx + dy * dy;
    if (dSq < METEOR_RADIUS_SQ) threat += (1.85 - Math.sqrt(dSq)) * 9;
  }
  for (let i = 0; i < state.volcanoLavaShots.length; i++) {
    const v = state.volcanoLavaShots[i];
    const dx = v.targetX - x;
    const dy = v.targetZ - y;
    const dSq = dx * dx + dy * dy;
    if (dSq < VOLCANO_RADIUS_SQ) threat += (1.55 - Math.sqrt(dSq)) * 7.5;
  }

  if (state.mountProjectiles) {
    for (let i = 0; i < state.mountProjectiles.length; i++) {
      const p = state.mountProjectiles[i];
      if (p.ownerId === ignoreOwnerId) continue;
      if (ffDisabled && ignoreTeam && playerTeamMap?.get(p.ownerId) === ignoreTeam) {
        continue;
      }
      const dSq = distToSegmentSq(x, y, p.x, p.y, p.x + p.dx * 3.8, p.y + p.dy * 3.8);
      if (dSq < PROJ_RADIUS_SQ) {
        threat += (1.35 - Math.sqrt(dSq)) * 9.5;
      }
    }
  }

  if (state.mountEffects) {
    for (let i = 0; i < state.mountEffects.length; i++) {
      const e = state.mountEffects[i];
      if (e.ownerId === ignoreOwnerId) continue;
      if (ffDisabled && ignoreTeam && playerTeamMap?.get(e.ownerId) === ignoreTeam) {
        continue;
      }
      if (e.type === 'bazooka_beam' && e.dx !== undefined && e.dy !== undefined) {
        const len = e.length ?? 8.0;
        const dSq = distToSegmentSq(x, y, e.x, e.y, e.x + e.dx * len, e.y + e.dy * len);
        if (dSq < BAZOOKA_RADIUS_SQ) threat += (1.15 - Math.sqrt(dSq)) * 11;
      } else {
        const effRad = Math.max(2.1, (e.radius || 1.2) + 0.9);
        const dx = e.x - x;
        const dy = e.y - y;
        const dSq = dx * dx + dy * dy;
        if (dSq < effRad * effRad) threat += (effRad - Math.sqrt(dSq)) * 8;
      }
    }
  }

  for (let i = 0; i < state.bombs.length; i++) {
    const b = state.bombs[i];
    // Sprout mines are buried & undetectable by bots
    if (b.isSproutMine) continue;
    if (b.isHeld) continue;
    if (b.isFlying) {
      const tx = b.flyTargetX ?? b.x;
      const ty = b.flyTargetY ?? b.y;
      const dxFly = tx - x;
      const dyFly = ty - y;
      const dFlySq = dxFly * dxFly + dyFly * dyFly;
      if (dFlySq < FLYING_BOMB_RADIUS_SQ) threat += (1.45 - Math.sqrt(dFlySq)) * 7.0;
      continue;
    }

    const urgency = Math.max(0.5, 3.2 - b.timer);
    const rad = b.fireRadius + 0.75;

    // Predict sliding path if bomb is moving
    if (b.isMoving && b.moveDirection !== 'none') {
      computeMoveDirVec(b.moveDirection);
      const dPathSq = distToSegmentSq(x, y, b.x, b.y, b.x + _tmpMoveVx * 3.4, b.y + _tmpMoveVy * 3.4);
      if (dPathSq < SLIDING_BOMB_RADIUS_SQ) {
        threat += (1.15 - Math.sqrt(dPathSq)) * urgency * 4.0;
      }
    }

    const dx = Math.abs(x - b.x);
    const dy = Math.abs(y - b.y);

    if (dx < 0.9 && dy <= rad) {
      threat += (1.15 - Math.min(1, dx)) * urgency * 4.8;
    } else if (dy < 0.9 && dx <= rad) {
      threat += (1.15 - Math.min(1, dy)) * urgency * 4.8;
    }
    if (b.isPrismatic && Math.abs(dx - dy) < 0.9 && Math.max(dx, dy) <= rad) {
      threat += urgency * 3.8;
    }
  }

  return threat;
}

function sampleSafestEscapeVector(
  state: GameState,
  bot: PlayerStats,
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  prevAngle: number | null = null,
  playerTeamMap?: Map<number, 'blue' | 'red' | undefined>
): { vx: number; vy: number; score: number; angle: number } {
  let bestAngle = 0;
  let bestScore = Infinity;
  for (let k = 0; k < 12; k++) {
    const ang = (k / 12) * Math.PI * 2;
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);
    const sx = Math.max(bounds.minX + 0.45, Math.min(bounds.maxX - 0.45, bot.x + ux * 2.3));
    const sy = Math.max(bounds.minY + 0.45, Math.min(bounds.maxY - 0.45, bot.y + uy * 2.3));
    const mx = (bot.x + sx) * 0.5;
    const my = (bot.y + sy) * 0.5;

    const edx = sx - bot.x;
    const edy = sy - bot.y;
    const edgePenalty = edx * edx + edy * edy < 0.5625 ? 16 : 0;
    const towerPenalty =
      isInsideSolidDefenseTower(state, sx, sy, 0.35) || isInsideSolidDefenseTower(state, mx, my, 0.35)
        ? 20
        : 0;
    // Slight angular continuity preference stops bots oscillating between symmetric escape headings
    let continuityPenalty = 0;
    if (prevAngle !== null) {
      const angleDiff = Math.abs(Math.atan2(Math.sin(ang - prevAngle), Math.cos(ang - prevAngle)));
      continuityPenalty = (angleDiff / Math.PI) * 0.45;
    }
    const sc =
      isPointThreatened(state, sx, sy, bot.id, bot.team, playerTeamMap) +
      isPointThreatened(state, mx, my, bot.id, bot.team, playerTeamMap) * 0.65 +
      edgePenalty +
      towerPenalty +
      continuityPenalty;
    if (sc < bestScore) {
      bestScore = sc;
      bestAngle = ang;
    }
  }
  return { vx: Math.cos(bestAngle), vy: Math.sin(bestAngle), score: bestScore, angle: bestAngle };
}

function hasSafeEscapeAfterBombDrop(
  state: GameState,
  bot: PlayerStats,
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  playerTeamMap?: Map<number, 'blue' | 'red' | undefined>
): boolean {
  const rad = bot.fireRadius + 0.75;
  for (let k = 0; k < 8; k++) {
    const ang = (k / 8) * Math.PI * 2;
    const sx = Math.max(bounds.minX + 0.45, Math.min(bounds.maxX - 0.45, bot.x + Math.cos(ang) * 2.0));
    const sy = Math.max(bounds.minY + 0.45, Math.min(bounds.maxY - 0.45, bot.y + Math.sin(ang) * 2.0));
    const sdx = sx - bot.x;
    const sdy = sy - bot.y;
    if (sdx * sdx + sdy * sdy < 1.21) continue;
    if (isInsideSolidDefenseTower(state, sx, sy, 0.35)) continue;
    const dx = Math.abs(sdx);
    const dy = Math.abs(sdy);
    const hitByNewBomb = (dx < 0.85 && dy <= rad) || (dy < 0.85 && dx <= rad);
    if (!hitByNewBomb && isPointThreatened(state, sx, sy, bot.id, bot.team, playerTeamMap) < 1.4) {
      return true;
    }
  }
  return false;
}

function findNearestDesiredItem(
  state: GameState,
  bot: PlayerStats,
  playerTeamMap?: Map<number, 'blue' | 'red' | undefined>
): { x: number; y: number; dist: number; item: string } | null {
  const keys = state.activeItemKeys;
  if (!keys || keys.length === 0) return null;

  let best: { x: number; y: number; dist: number; item: string } | null = null;
  for (let i = 0; i < keys.length; i++) {
    const gx = keys[i] & 255;
    const gy = keys[i] >> 8;
    const item = state.grid[gy]?.[gx]?.item;
    if (!item) continue;
    if (item === 'egg' && bot.mount !== null) continue;
    if (item === 'skull') continue;
    if (isPointThreatened(state, gx, gy, bot.id, bot.team, playerTeamMap) > 1.5) continue;

    const d = Math.hypot(gx - bot.x, gy - bot.y);
    const weight = item === 'egg' ? 0.72 : item === 'full_fire' || item === 'heart' ? 0.78 : 1.0;
    const scoreDist = d * weight;
    if (!best || scoreDist < best.dist) {
      best = { x: gx, y: gy, dist: scoreDist, item };
    }
  }
  return best;
}

function findNearestEnemy(state: GameState, bot: PlayerStats): PlayerStats | null {
  let best: PlayerStats | null = null;
  let bestDistSq = Infinity;
  for (let i = 0; i < state.players.length; i++) {
    const other = state.players[i];
    if (!other.isAlive || other.id === bot.id) continue;
    if (other.team && bot.team && other.team === bot.team) continue;
    const dx = other.x - bot.x;
    const dy = other.y - bot.y;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = other;
    }
  }
  return best;
}

function hasAllyVeryClose(state: GameState, bot: PlayerStats, radius: number): boolean {
  const rSq = radius * radius;
  for (let i = 0; i < state.players.length; i++) {
    const other = state.players[i];
    if (!other.isAlive || other.id === bot.id) continue;
    if (other.team && bot.team && other.team === bot.team) {
      const dx = other.x - bot.x;
      const dy = other.y - bot.y;
      if (dx * dx + dy * dy <= rSq) return true;
    }
  }
  return false;
}

function findRobustWanderWaypoint(
  state: GameState,
  bot: PlayerStats,
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  playerTeamMap?: Map<number, 'blue' | 'red' | undefined>
): { x: number; y: number } {
  const midX = (bounds.minX + bounds.maxX) * 0.5;
  const midY = (bounds.minY + bounds.maxY) * 0.5;

  let bestX = midX;
  let bestY = midY;
  let bestScore = -Infinity;

  for (let i = 0; i < 6; i++) {
    let rawX: number;
    let rawY: number;
    if (i === 0) {
      rawX = bounds.minX + 2.5 + Math.random() * (midX - bounds.minX - 3.0);
      rawY = bounds.minY + 2.5 + Math.random() * (midY - bounds.minY - 3.0);
    } else if (i === 1) {
      rawX = midX + Math.random() * (bounds.maxX - midX - 3.0);
      rawY = bounds.minY + 2.5 + Math.random() * (midY - bounds.minY - 3.0);
    } else if (i === 2) {
      rawX = bounds.minX + 2.5 + Math.random() * (midX - bounds.minX - 3.0);
      rawY = midY + Math.random() * (bounds.maxY - midY - 3.0);
    } else if (i === 3) {
      rawX = midX + Math.random() * (bounds.maxX - midX - 3.0);
      rawY = midY + Math.random() * (bounds.maxY - midY - 3.0);
    } else if (i === 4) {
      rawX = midX + (Math.random() - 0.5) * 4.0;
      rawY = midY + (Math.random() - 0.5) * 4.0;
    } else {
      rawX = bounds.minX + 2.0 + Math.random() * (bounds.maxX - bounds.minX - 4.0);
      rawY = bounds.minY + 2.0 + Math.random() * (bounds.maxY - bounds.minY - 4.0);
    }

    const cx = Math.max(bounds.minX + 1.5, Math.min(bounds.maxX - 1.5, rawX));
    const cy = Math.max(bounds.minY + 1.5, Math.min(bounds.maxY - 1.5, rawY));

    const distFromBot = Math.hypot(cx - bot.x, cy - bot.y);
    const distScore = -Math.abs(distFromBot - 7.0);

    let crowdingPenalty = 0;
    for (let p = 0; p < state.players.length; p++) {
      const other = state.players[p];
      if (!other.isAlive) continue;
      const dx = other.x - cx;
      const dy = other.y - cy;
      const dSq = dx * dx + dy * dy;
      if (dSq < 16.0) {
        crowdingPenalty += (4.0 - Math.sqrt(dSq)) * 6.0;
      }
    }

    const threatScore = isPointThreatened(state, cx, cy, bot.id, bot.team, playerTeamMap) * 8.0;
    const totalScore = distScore * 1.5 - crowdingPenalty - threatScore + Math.random() * 4.0;
    if (totalScore > bestScore) {
      bestScore = totalScore;
      bestX = cx;
      bestY = cy;
    }
  }

  return { x: bestX, y: bestY };
}

interface BotMotionMemory {
  smoothVx: number;
  smoothVy: number;
  isEvading: boolean;
  isStrafing: boolean;
  strafeSign: number;
  strafeTimer: number;
  avoidSign: number;
  avoidHoldTimer: number;
  lastEscapeAngle: number | null;
}

export class DeathmatchBotBrain {
  private decisionCooldown = new Map<number, number>();
  private wanderTarget = new Map<number, { x: number; y: number }>();
  private wanderTimer = new Map<number, number>();
  private motionMemory = new Map<number, BotMotionMemory>();
  private playerTeamMap = new Map<number, 'blue' | 'red' | undefined>();

  public reset(): void {
    this.decisionCooldown.clear();
    this.wanderTarget.clear();
    this.wanderTimer.clear();
    this.motionMemory.clear();
    this.playerTeamMap.clear();
  }

  private getMotionMemory(bot: PlayerStats): BotMotionMemory {
    let mem = this.motionMemory.get(bot.id);
    if (!mem) {
      mem = {
        smoothVx: 0,
        smoothVy: 0,
        isEvading: false,
        isStrafing: false,
        strafeSign: bot.id % 2 === 0 ? 1 : -1,
        strafeTimer: 2.5 + Math.random() * 2.0,
        avoidSign: bot.id % 2 === 0 ? 1 : -1,
        avoidHoldTimer: 0,
        lastEscapeAngle: null,
      };
      this.motionMemory.set(bot.id, mem);
    }
    return mem;
  }

  public update(state: GameState, dt: number): void {
    if (state.roundState !== 'active' || !state.deathmatch) return;
    const cols = getCols(state);
    const rows = getRows(state);
    const bounds = getDeathmatchArenaDefinition(state.deathmatch.arenaId).getBounds(cols, rows);

    this.playerTeamMap.clear();
    for (let i = 0; i < state.players.length; i++) {
      this.playerTeamMap.set(state.players[i].id, state.players[i].team);
    }

    for (let i = 0; i < state.players.length; i++) {
      const bot = state.players[i];
      if (!bot.isAi || !bot.isAlive || bot.stunTimer > 0 || (bot.frozenTimer && bot.frozenTimer > 0)) {
        continue;
      }

      if (bot.botBombCooldown > 0) {
        bot.botBombCooldown = Math.max(0, bot.botBombCooldown - dt);
      }

      const mem = this.getMotionMemory(bot);
      mem.avoidHoldTimer = Math.max(0, mem.avoidHoldTimer - dt);
      mem.strafeTimer -= dt;
      if (mem.strafeTimer <= 0) {
        mem.strafeSign *= -1;
        mem.strafeTimer = 3.0 + Math.random() * 2.2;
      }

      const curThreat = isPointThreatened(state, bot.x, bot.y, bot.id, bot.team, this.playerTeamMap);
      const isVektorPrep = Boolean(bot.vektorPrepTimer && bot.vektorPrepTimer > 0);
      const isHopperGroundPrep = Boolean(
        bot.character === 'hopper' &&
          bot.isHopping &&
          bot.hopperJumpTimer !== undefined &&
          (bot.hopperDuration || 1.85) - bot.hopperJumpTimer <= 0.7
      );

      // Dynamic steering during Vektor or Hopper prep
      if (isVektorPrep || isHopperGroundPrep) {
        let aimVx = 0;
        let aimVy = 0;
        if (curThreat > 0.9) {
          const esc = sampleSafestEscapeVector(state, bot, bounds, mem.lastEscapeAngle, this.playerTeamMap);
          mem.lastEscapeAngle = esc.angle;
          aimVx = esc.vx;
          aimVy = esc.vy;
        } else {
          const botTeam = bot.team || 'blue';
          const enemyTeam = botTeam === 'blue' ? 'red' : 'blue';
          const enemyTower = state.deathmatch.defense?.towers[enemyTeam];
          if (
            state.deathmatch.modeVariant === 'defense' &&
            enemyTower &&
            enemyTower.shieldOpen &&
            enemyTower.hp > 0
          ) {
            const dx = enemyTower.x - bot.x;
            const dy = enemyTower.y - bot.y;
            const d = Math.hypot(dx, dy) || 1;
            aimVx = dx / d;
            aimVy = dy / d;
          } else {
            const enemy = findNearestEnemy(state, bot);
            if (enemy) {
              const dx = enemy.x - bot.x;
              const dy = enemy.y - bot.y;
              const d = Math.hypot(dx, dy) || 1;
              aimVx = dx / d;
              aimVy = dy / d;
            }
          }
        }
        if (aimVx * aimVx + aimVy * aimVy > 0.0025) {
          const blend = 1 - Math.exp(-12 * dt);
          mem.smoothVx += (aimVx - mem.smoothVx) * blend;
          mem.smoothVy += (aimVy - mem.smoothVy) * blend;
          const mLenSq = mem.smoothVx * mem.smoothVx + mem.smoothVy * mem.smoothVy;
          if (mLenSq > 0.0025) {
            const mLen = Math.sqrt(mLenSq);
            moveDeathmatchPlayer(state, bot, 'none', dt, 1.0, mem.smoothVx / mLen, mem.smoothVy / mLen);
          }
        } else {
          bot.isMoving = false;
        }
        continue;
      }

      // Threat hysteresis prevents flickering in and out of evasion at hazard edges
      if (mem.isEvading) {
        if (curThreat < 0.25) {
          mem.isEvading = false;
          mem.lastEscapeAngle = null;
        }
      } else if (curThreat > 0.65) {
        mem.isEvading = true;
      }

      let desiredVx = 0;
      let desiredVy = 0;

      if (mem.isEvading) {
        const escape = sampleSafestEscapeVector(state, bot, bounds, mem.lastEscapeAngle, this.playerTeamMap);
        mem.lastEscapeAngle = escape.angle;
        desiredVx = escape.vx;
        desiredVy = escape.vy;

        if (bot.character === 'aegis' && bot.specialCooldown <= 0 && curThreat > 5.5) {
          triggerDeathmatchSpecialAbility(state, bot.id);
        } else if (bot.character === 'hopper' && bot.specialCooldown <= 0 && curThreat > 5.8) {
          bot.direction = getDeathmatchDirectionFromAngle(Math.atan2(desiredVx, desiredVy));
          triggerDeathmatchSpecialAbility(state, bot.id);
        }
      } else {
        const nearestItem = findNearestDesiredItem(state, bot, this.playerTeamMap);
        const enemy = findNearestEnemy(state, bot);
        const isDefense = state.deathmatch.modeVariant === 'defense';
        const defense = state.deathmatch.defense;
        const botTeam = bot.team || 'blue';
        const enemyTeam = botTeam === 'blue' ? 'red' : 'blue';
        const enemyTower = defense?.towers[enemyTeam];
        const enemyTowerAlive = Boolean(enemyTower && enemyTower.hp > 0);
        const enemyTowerVulnerable = Boolean(enemyTowerAlive && enemyTower?.shieldOpen);

        const wantItemPickup = Boolean(
          nearestItem &&
            (isDefense
              ? !enemyTowerVulnerable &&
                (!enemy
                  ? nearestItem.dist < 5.5
                  : nearestItem.dist < 2.2 ||
                    ((nearestItem.item === 'egg' || nearestItem.item === 'full_fire' || nearestItem.item === 'heart') &&
                      nearestItem.dist < 3.2))
              : (!enemy || nearestItem.dist < 6.5))
        );

        if (wantItemPickup && nearestItem) {
          const dx = nearestItem.x - bot.x;
          const dy = nearestItem.y - bot.y;
          const d = Math.hypot(dx, dy) || 1;
          desiredVx = dx / d;
          desiredVy = dy / d;
        } else if (isDefense && enemyTowerVulnerable && enemyTower) {
          // Focus siege directly on vulnerable enemy tower ONLY while its shield is deactivated
          const dx = enemyTower.x - bot.x;
          const dy = enemyTower.y - bot.y;
          const dist = Math.hypot(dx, dy) || 1;
          const siegeDist = DEFENSE_TOWER_COLLIDER_RADIUS + 1.05;
          if (dist > siegeDist + 0.45) {
            desiredVx = dx / dist;
            desiredVy = dy / dist;
          } else {
            const strafeSign = bot.id % 2 === 0 ? 1 : -1;
            desiredVx = (-dy / dist) * strafeSign;
            desiredVy = (dx / dist) * strafeSign;
          }

          const canBombTower =
            bot.botBombCooldown <= 0 &&
            bot.activeBombs < bot.maxBombs &&
            dist <= DEFENSE_TOWER_COLLIDER_RADIUS + Math.max(1.6, bot.fireRadius + 0.45) &&
            hasSafeEscapeAfterBombDrop(state, bot, bounds, this.playerTeamMap);

          if (canBombTower) {
            const placed = tryPlaceDeathmatchBomb(state, bot.id);
            if (placed) {
              const cd = bot.aiDifficulty === 'hard' ? 0.95 : bot.aiDifficulty === 'medium' ? 1.45 : 2.0;
              bot.botBombCooldown = cd + Math.random() * 0.35;
            }
          }

          if (bot.mount && bot.mountCooldown <= 0 && dist < 8.8) {
            if (
              bot.mount === 'green_turtle' ||
              bot.mount === 'red_flyer' ||
              bot.mount === 'pink_digger' ||
              bot.mount === 'golden_lion' ||
              bot.mount === 'frost_dragon'
            ) {
              bot.direction = getDeathmatchDirectionFromAngle(Math.atan2(dx, dy));
              triggerDeathmatchMountAbility(state, bot.id);
            }
          }
          if (bot.specialCooldown <= 0 && !bot.mount) {
            if (
              ((bot.character === 'bastion' ||
                bot.character === 'fuse' ||
                bot.character === 'prism' ||
                bot.character === 'nova' ||
                bot.character === 'echo' ||
                bot.character === 'aegis') &&
                dist < 3.6) ||
              (bot.character === 'vektor' && dist < 8.0 && dist > 2.4)
            ) {
              bot.direction = getDeathmatchDirectionFromAngle(Math.atan2(dx, dy));
              triggerDeathmatchSpecialAbility(state, bot.id);
            }
          }
        } else if (enemy) {
          const dx = enemy.x - bot.x;
          const dy = enemy.y - bot.y;
          const dist = Math.hypot(dx, dy) || 1;
          // Approach or strafe at optimal bomb range with smooth hysteresis
          if (mem.isStrafing) {
            if (dist > 2.95) mem.isStrafing = false;
          } else if (dist < 2.2) {
            mem.isStrafing = true;
          }
          if (!mem.isStrafing) {
            desiredVx = dx / dist;
            desiredVy = dy / dist;
          } else {
            // Smooth orbit: tangentially strafe while gently holding spacing
            const radialErr = (dist - 2.3) * 0.35;
            desiredVx = (-dy / dist) * mem.strafeSign + (dx / dist) * radialErr;
            desiredVy = (dx / dist) * mem.strafeSign + (dy / dist) * radialErr;
            const dLen = Math.hypot(desiredVx, desiredVy) || 1;
            desiredVx /= dLen;
            desiredVy /= dLen;
          }

          // Check tactical bomb drop
          const canDropBomb =
            bot.botBombCooldown <= 0 &&
            bot.activeBombs < bot.maxBombs &&
            (isDefense || !hasAllyVeryClose(state, bot, 1.8)) &&
            (Math.abs(dx) < 0.9 || Math.abs(dy) < 0.9 || dist < 2.2) &&
            dist < bot.fireRadius + 2.2 &&
            hasSafeEscapeAfterBombDrop(state, bot, bounds, this.playerTeamMap);

          if (canDropBomb) {
            const placed = tryPlaceDeathmatchBomb(state, bot.id);
            if (placed) {
              const cd = bot.aiDifficulty === 'hard' ? 1.1 : bot.aiDifficulty === 'medium' ? 1.65 : 2.3;
              bot.botBombCooldown = cd + Math.random() * 0.45;
            }
          }

          if (bot.hasPunch && bot.abilityCooldown <= 0 && dist < 1.55) {
            bot.direction = getDeathmatchDirectionFromAngle(Math.atan2(dx, dy));
            triggerDeathmatchPunchAction(state, bot.id);
          }

          if (bot.mount && bot.mountCooldown <= 0) {
            const aligned = Math.abs(dx * desiredVy - dy * desiredVx) < 1.1 || dist < 4.5;
            if (
              (bot.mount === 'golden_lion' && dist < 3.0) ||
              (bot.mount === 'frost_dragon' && dist < 4.4) ||
              (bot.mount === 'green_turtle' && dist < 9.0 && dist > 1.8) ||
              (bot.mount === 'red_flyer' && dist < 8.5) ||
              (bot.mount === 'shadow_panther' && dist < 2.2) ||
              (bot.mount === 'blue_raptor' && aligned && dist > 4.0)
            ) {
              bot.direction = getDeathmatchDirectionFromAngle(Math.atan2(dx, dy));
              triggerDeathmatchMountAbility(state, bot.id);
            }
          }

          if (bot.specialCooldown <= 0 && !bot.mount) {
            if (
              (bot.character === 'vektor' && dist < 7.5 && dist > 2.0) ||
              (bot.character === 'bastion' && dist < 3.0) ||
              (bot.character === 'fuse' && dist < 2.6) ||
              (bot.character === 'prism' && dist < 4.2) ||
              (bot.character === 'nova' && dist < 8.0) ||
              (bot.character === 'sprout' && dist < 4.0) ||
              (bot.character === 'echo' && dist < 6.0) ||
              (bot.character === 'clamp' && dist < 1.9)
            ) {
              bot.direction = getDeathmatchDirectionFromAngle(Math.atan2(dx, dy));
              triggerDeathmatchSpecialAbility(state, bot.id);
            }
          }
        } else {
          // Robust pseudo-random anti-congestion arena waypoint patrol
          let target = this.wanderTarget.get(bot.id);
          let wTimer = (this.wanderTimer.get(bot.id) ?? 0) - dt;
          let arrived = false;
          if (target) {
            const tdx = target.x - bot.x;
            const tdy = target.y - bot.y;
            arrived = tdx * tdx + tdy * tdy < 1.44;
          }

          if (!target || wTimer <= 0 || arrived) {
            target = findRobustWanderWaypoint(state, bot, bounds, this.playerTeamMap);
            this.wanderTarget.set(bot.id, target);
            wTimer = 4.5 + Math.random() * 4.5;
            this.wanderTimer.set(bot.id, wTimer);
          } else {
            this.wanderTimer.set(bot.id, wTimer);
          }

          const dx = target.x - bot.x;
          const dy = target.y - bot.y;
          const d = Math.hypot(dx, dy) || 1;
          desiredVx = dx / d;
          desiredVy = dy / d;
        }

        // Steer smoothly around dangerous tiles ahead without sudden 90-degree twitching
        const probe1X = bot.x + desiredVx * 0.9;
        const probe1Y = bot.y + desiredVy * 0.9;
        const probe2X = bot.x + desiredVx * 1.65;
        const probe2Y = bot.y + desiredVy * 1.65;
        if (
          isPointThreatened(state, probe1X, probe1Y, bot.id, bot.team, this.playerTeamMap) > 1.35 ||
          isPointThreatened(state, probe2X, probe2Y, bot.id, bot.team, this.playerTeamMap) > 2.2
        ) {
          const rotLeftX = -desiredVy;
          const rotLeftY = desiredVx;
          const rotRightX = desiredVy;
          const rotRightY = -desiredVx;
          const leftThreat = isPointThreatened(state, bot.x + rotLeftX * 1.05, bot.y + rotLeftY * 1.05, bot.id, bot.team, this.playerTeamMap);
          const rightThreat = isPointThreatened(state, bot.x + rotRightX * 1.05, bot.y + rotRightY * 1.05, bot.id, bot.team, this.playerTeamMap);
          if (mem.avoidHoldTimer <= 0) {
            mem.avoidSign = leftThreat <= rightThreat ? 1 : -1;
            mem.avoidHoldTimer = 0.45;
          }
          const chosenX = mem.avoidSign > 0 ? rotLeftX : rotRightX;
          const chosenY = mem.avoidSign > 0 ? rotLeftY : rotRightY;
          const chosenThreat = mem.avoidSign > 0 ? leftThreat : rightThreat;
          if (chosenThreat < 1.4) {
            desiredVx = desiredVx * 0.35 + chosenX * 0.94;
            desiredVy = desiredVy * 0.35 + chosenY * 0.94;
          } else {
            const esc = sampleSafestEscapeVector(state, bot, bounds, mem.lastEscapeAngle, this.playerTeamMap);
            mem.lastEscapeAngle = esc.angle;
            desiredVx = esc.vx;
            desiredVy = esc.vy;
          }
        }
      }

      // Smooth tangential avoidance around solid towers and characters/mounts in forward cone
      const dirLenSq = desiredVx * desiredVx + desiredVy * desiredVy;
      if (dirLenSq > 0.0025) {
        const dirLen = Math.sqrt(dirLenSq);
        const ndx = desiredVx / dirLen;
        const ndy = desiredVy / dirLen;
        let steered = false;
        const def = state.deathmatch.defense;
        if (def) {
          const towerAvoidR = DEFENSE_TOWER_COLLIDER_RADIUS + 1.05;
          const towerAvoidRSq = towerAvoidR * towerAvoidR;
          for (let ti = 0; ti < 2; ti++) {
            const tw = ti === 0 ? def.towers.blue : def.towers.red;
            const ox = tw.x - bot.x;
            const oy = tw.y - bot.y;
            const dSq = ox * ox + oy * oy;
            if (dSq > 0.0025 && dSq < towerAvoidRSq) {
              const dist = Math.sqrt(dSq);
              const forwardDot = (ox / dist) * ndx + (oy / dist) * ndy;
              if (forwardDot > 0.45) {
                const cross = ndx * oy - ndy * ox;
                if (mem.avoidHoldTimer <= 0) {
                  mem.avoidSign = cross >= 0 ? -1 : 1;
                  mem.avoidHoldTimer = 0.5;
                }
                desiredVx = ndx * 0.45 + -ndy * mem.avoidSign * 0.89;
                desiredVy = ndy * 0.45 + ndx * mem.avoidSign * 0.89;
                steered = true;
                break;
              }
            }
          }
        }
        if (!steered) {
          for (let oi = 0; oi < state.players.length; oi++) {
            const other = state.players[oi];
            if (other.id === bot.id || !other.isAlive) continue;
            const ox = other.x - bot.x;
            const oy = other.y - bot.y;
            const dSq = ox * ox + oy * oy;
            if (dSq > 0.0025 && dSq < 1.21) {
              const dist = Math.sqrt(dSq);
              const forwardDot = (ox / dist) * ndx + (oy / dist) * ndy;
              if (forwardDot > 0.62) {
                const cross = ndx * oy - ndy * ox;
                if (mem.avoidHoldTimer <= 0) {
                  mem.avoidSign = cross >= 0 ? -1 : 1;
                  mem.avoidHoldTimer = 0.4;
                }
                desiredVx = ndx * 0.55 + -ndy * mem.avoidSign * 0.83;
                desiredVy = ndy * 0.55 + ndx * mem.avoidSign * 0.83;
                break;
              }
            }
          }
        }

        const outLen = Math.hypot(desiredVx, desiredVy) || 1;
        const targetVx = desiredVx / outLen;
        const targetVy = desiredVy / outLen;

        // Frame-rate-independent velocity smoothing eliminates angular snaps & shaking
        const smoothRate = mem.isEvading ? 16.0 : 9.5;
        const alpha = 1 - Math.exp(-smoothRate * Math.min(0.05, dt));
        mem.smoothVx += (targetVx - mem.smoothVx) * alpha;
        mem.smoothVy += (targetVy - mem.smoothVy) * alpha;

        const smLenSq = mem.smoothVx * mem.smoothVx + mem.smoothVy * mem.smoothVy;
        if (smLenSq > 0.0064) {
          const smLen = Math.sqrt(smLenSq);
          moveDeathmatchPlayer(state, bot, 'none', dt, 1.0, mem.smoothVx / smLen, mem.smoothVy / smLen);
        } else {
          moveDeathmatchPlayer(state, bot, 'none', dt, 1.0, targetVx, targetVy);
        }
      } else {
        const decay = Math.exp(-10 * dt);
        mem.smoothVx *= decay;
        mem.smoothVy *= decay;
        bot.isMoving = false;
      }
    }
  }
}

export const deathmatchBotBrain = new DeathmatchBotBrain();
