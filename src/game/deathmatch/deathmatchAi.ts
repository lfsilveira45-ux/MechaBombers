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

function getMoveDirVec(dir: string): { vx: number; vy: number } {
  let vx = 0;
  let vy = 0;
  if (dir.includes('up')) vy = -1;
  else if (dir.includes('down')) vy = 1;
  if (dir.includes('left')) vx = -1;
  else if (dir.includes('right')) vx = 1;
  const len = Math.hypot(vx, vy) || 1;
  return { vx: vx / len, vy: vy / len };
}

function isInsideSolidDefenseTower(state: GameState, x: number, y: number, pad = 0.36): boolean {
  const towers = state.deathmatch?.defense?.towers;
  if (!towers) return false;
  const r = DEFENSE_TOWER_COLLIDER_RADIUS + pad;
  if (Math.hypot(x - towers.blue.x, y - towers.blue.y) < r) return true;
  if (Math.hypot(x - towers.red.x, y - towers.red.y) < r) return true;
  return false;
}

function isPointThreatened(
  state: GameState,
  x: number,
  y: number,
  ignoreOwnerId?: number,
  ignoreTeam?: 'blue' | 'red'
): number {
  let threat = 0;
  const ffDisabled = state.deathmatch?.modeVariant === 'defense';

  for (let i = 0; i < state.flames.length; i++) {
    const f = state.flames[i];
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < 1.2) threat += (1.2 - d) * 14;
  }
  for (let i = 0; i < state.lavaHazards.length; i++) {
    const h = state.lavaHazards[i];
    if (h.ownerId === ignoreOwnerId) continue;
    const d = Math.hypot(h.x - x, h.y - y);
    if (d < 1.15) threat += (1.15 - d) * 11;
  }
  for (let i = 0; i < state.shockHazards.length; i++) {
    const h = state.shockHazards[i];
    if (h.ownerId === ignoreOwnerId) continue;
    const d = Math.hypot(h.x - x, h.y - y);
    if (d < 1.15) threat += (1.15 - d) * 11;
  }
  for (let i = 0; i < state.laserHazards.length; i++) {
    const h = state.laserHazards[i];
    if (h.ownerId === ignoreOwnerId) continue;
    const d = Math.hypot(h.x - x, h.y - y);
    if (d < 1.05) threat += (1.05 - d) * 11;
  }
  for (let i = 0; i < state.meteorStrikes.length; i++) {
    const m = state.meteorStrikes[i];
    if (m.ownerId === ignoreOwnerId) continue;
    const d = Math.hypot(m.targetX - x, m.targetY - y);
    if (d < 1.85) threat += (1.85 - d) * 9;
  }
  for (let i = 0; i < state.volcanoLavaShots.length; i++) {
    const v = state.volcanoLavaShots[i];
    const d = Math.hypot(v.targetX - x, v.targetZ - y);
    if (d < 1.55) threat += (1.55 - d) * 7.5;
  }

  if (state.mountProjectiles) {
    for (let i = 0; i < state.mountProjectiles.length; i++) {
      const p = state.mountProjectiles[i];
      if (p.ownerId === ignoreOwnerId) continue;
      if (ffDisabled && ignoreTeam) {
        const owner = state.players.find((pl) => pl.id === p.ownerId);
        if (owner?.team === ignoreTeam) continue;
      }
      const dSq = distToSegmentSq(x, y, p.x, p.y, p.x + p.dx * 3.8, p.y + p.dy * 3.8);
      if (dSq < 1.35 * 1.35) {
        threat += (1.35 - Math.sqrt(dSq)) * 9.5;
      }
    }
  }

  if (state.mountEffects) {
    for (let i = 0; i < state.mountEffects.length; i++) {
      const e = state.mountEffects[i];
      if (e.ownerId === ignoreOwnerId) continue;
      if (ffDisabled && ignoreTeam) {
        const owner = state.players.find((pl) => pl.id === e.ownerId);
        if (owner?.team === ignoreTeam) continue;
      }
      if (e.type === 'bazooka_beam' && e.dx !== undefined && e.dy !== undefined) {
        const len = e.length ?? 8.0;
        const dSq = distToSegmentSq(x, y, e.x, e.y, e.x + e.dx * len, e.y + e.dy * len);
        if (dSq < 1.15 * 1.15) threat += (1.15 - Math.sqrt(dSq)) * 11;
      } else {
        const effRad = Math.max(2.1, (e.radius || 1.2) + 0.9);
        const d = Math.hypot(e.x - x, e.y - y);
        if (d < effRad) threat += (effRad - d) * 8;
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
      const dFly = Math.hypot(tx - x, ty - y);
      if (dFly < 1.45) threat += (1.45 - dFly) * 7.0;
      continue;
    }

    const urgency = Math.max(0.5, 3.2 - b.timer);
    const rad = b.fireRadius + 0.75;

    // Predict sliding path if bomb is moving
    if (b.isMoving && b.moveDirection !== 'none') {
      const mv = getMoveDirVec(b.moveDirection);
      const dPathSq = distToSegmentSq(x, y, b.x, b.y, b.x + mv.vx * 3.4, b.y + mv.vy * 3.4);
      if (dPathSq < 1.15 * 1.15) {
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
  bounds: { minX: number; minY: number; maxX: number; maxY: number }
): { vx: number; vy: number; score: number } {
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

    const edgePenalty = Math.hypot(sx - bot.x, sy - bot.y) < 0.75 ? 16 : 0;
    const towerPenalty =
      isInsideSolidDefenseTower(state, sx, sy, 0.35) || isInsideSolidDefenseTower(state, mx, my, 0.35)
        ? 20
        : 0;
    const sc =
      isPointThreatened(state, sx, sy, bot.id, bot.team) +
      isPointThreatened(state, mx, my, bot.id, bot.team) * 0.65 +
      edgePenalty +
      towerPenalty;
    if (sc < bestScore) {
      bestScore = sc;
      bestAngle = ang;
    }
  }
  return { vx: Math.cos(bestAngle), vy: Math.sin(bestAngle), score: bestScore };
}

function hasSafeEscapeAfterBombDrop(
  state: GameState,
  bot: PlayerStats,
  bounds: { minX: number; minY: number; maxX: number; maxY: number }
): boolean {
  const rad = bot.fireRadius + 0.75;
  for (let k = 0; k < 8; k++) {
    const ang = (k / 8) * Math.PI * 2;
    const sx = Math.max(bounds.minX + 0.45, Math.min(bounds.maxX - 0.45, bot.x + Math.cos(ang) * 2.0));
    const sy = Math.max(bounds.minY + 0.45, Math.min(bounds.maxY - 0.45, bot.y + Math.sin(ang) * 2.0));
    if (Math.hypot(sx - bot.x, sy - bot.y) < 1.1) continue;
    if (isInsideSolidDefenseTower(state, sx, sy, 0.35)) continue;
    const dx = Math.abs(sx - bot.x);
    const dy = Math.abs(sy - bot.y);
    const hitByNewBomb = (dx < 0.85 && dy <= rad) || (dy < 0.85 && dx <= rad);
    if (!hitByNewBomb && isPointThreatened(state, sx, sy, bot.id, bot.team) < 1.4) {
      return true;
    }
  }
  return false;
}

function findNearestDesiredItem(
  state: GameState,
  bot: PlayerStats
): { x: number; y: number; dist: number; item: string } | null {
  const keys = state.activeItemKeys;
  if (!keys || keys.length === 0) return null;

  let best: { x: number; y: number; dist: number; item: string } | null = null;
  for (let i = 0; i < keys.length; i++) {
    const gx = keys[i] & 63;
    const gy = keys[i] >> 6;
    const item = state.grid[gy]?.[gx]?.item;
    if (!item) continue;
    if (item === 'egg' && bot.mount !== null) continue;
    if (item === 'skull') continue;
    if (isPointThreatened(state, gx, gy, bot.id, bot.team) > 1.5) continue;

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
  let bestDist = Infinity;
  for (let i = 0; i < state.players.length; i++) {
    const other = state.players[i];
    if (!other.isAlive || other.id === bot.id) continue;
    if (other.team && bot.team && other.team === bot.team) continue;
    const d = Math.hypot(other.x - bot.x, other.y - bot.y);
    if (d < bestDist) {
      bestDist = d;
      best = other;
    }
  }
  return best;
}

function hasAllyVeryClose(state: GameState, bot: PlayerStats, radius: number): boolean {
  for (let i = 0; i < state.players.length; i++) {
    const other = state.players[i];
    if (!other.isAlive || other.id === bot.id) continue;
    if (other.team && bot.team && other.team === bot.team) {
      if (Math.hypot(other.x - bot.x, other.y - bot.y) <= radius) return true;
    }
  }
  return false;
}

function findRobustWanderWaypoint(
  state: GameState,
  bot: PlayerStats,
  bounds: { minX: number; minY: number; maxX: number; maxY: number }
): { x: number; y: number } {
  const candidates: Array<{ x: number; y: number; score: number }> = [];

  const midX = (bounds.minX + bounds.maxX) * 0.5;
  const midY = (bounds.minY + bounds.maxY) * 0.5;

  const rawSectors = [
    { x: bounds.minX + 2.5 + Math.random() * (midX - bounds.minX - 3.0), y: bounds.minY + 2.5 + Math.random() * (midY - bounds.minY - 3.0) },
    { x: midX + Math.random() * (bounds.maxX - midX - 3.0), y: bounds.minY + 2.5 + Math.random() * (midY - bounds.minY - 3.0) },
    { x: bounds.minX + 2.5 + Math.random() * (midX - bounds.minX - 3.0), y: midY + Math.random() * (bounds.maxY - midY - 3.0) },
    { x: midX + Math.random() * (bounds.maxX - midX - 3.0), y: midY + Math.random() * (bounds.maxY - midY - 3.0) },
    { x: midX + (Math.random() - 0.5) * 4.0, y: midY + (Math.random() - 0.5) * 4.0 },
    { x: bounds.minX + 2.0 + Math.random() * (bounds.maxX - bounds.minX - 4.0), y: bounds.minY + 2.0 + Math.random() * (bounds.maxY - bounds.minY - 4.0) },
  ];

  for (let i = 0; i < rawSectors.length; i++) {
    const cx = Math.max(bounds.minX + 1.5, Math.min(bounds.maxX - 1.5, rawSectors[i].x));
    const cy = Math.max(bounds.minY + 1.5, Math.min(bounds.maxY - 1.5, rawSectors[i].y));

    const distFromBot = Math.hypot(cx - bot.x, cy - bot.y);
    const distScore = -Math.abs(distFromBot - 7.0);

    let crowdingPenalty = 0;
    for (let p = 0; p < state.players.length; p++) {
      const other = state.players[p];
      if (!other.isAlive) continue;
      const dOther = Math.hypot(other.x - cx, other.y - cy);
      if (dOther < 4.0) {
        crowdingPenalty += (4.0 - dOther) * 6.0;
      }
    }

    const threatScore = isPointThreatened(state, cx, cy, bot.id, bot.team) * 8.0;
    const totalScore = distScore * 1.5 - crowdingPenalty - threatScore + Math.random() * 4.0;
    candidates.push({ x: cx, y: cy, score: totalScore });
  }

  candidates.sort((a, b) => b.score - a.score);
  return { x: candidates[0].x, y: candidates[0].y };
}

export class DeathmatchBotBrain {
  private decisionCooldown = new Map<number, number>();
  private wanderTarget = new Map<number, { x: number; y: number }>();
  private wanderTimer = new Map<number, number>();

  public reset(): void {
    this.decisionCooldown.clear();
    this.wanderTarget.clear();
    this.wanderTimer.clear();
  }

  public update(state: GameState, dt: number): void {
    if (state.roundState !== 'active' || !state.deathmatch) return;
    const cols = getCols(state);
    const rows = getRows(state);
    const bounds = getDeathmatchArenaDefinition(state.deathmatch.arenaId).getBounds(cols, rows);

    for (let i = 0; i < state.players.length; i++) {
      const bot = state.players[i];
      if (!bot.isAi || !bot.isAlive || bot.stunTimer > 0 || (bot.frozenTimer && bot.frozenTimer > 0)) {
        continue;
      }

      if (bot.botBombCooldown > 0) {
        bot.botBombCooldown = Math.max(0, bot.botBombCooldown - dt);
      }

      const curThreat = isPointThreatened(state, bot.x, bot.y, bot.id, bot.team);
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
          const esc = sampleSafestEscapeVector(state, bot, bounds);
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
        if (Math.hypot(aimVx, aimVy) > 0.05) {
          moveDeathmatchPlayer(state, bot, 'none', dt, 1.0, aimVx, aimVy);
        } else {
          bot.isMoving = false;
        }
        continue;
      }

      let desiredVx = 0;
      let desiredVy = 0;

      if (curThreat > 0.5) {
        const escape = sampleSafestEscapeVector(state, bot, bounds);
        desiredVx = escape.vx;
        desiredVy = escape.vy;

        if (bot.character === 'aegis' && bot.specialCooldown <= 0 && curThreat > 5.5) {
          triggerDeathmatchSpecialAbility(state, bot.id);
        } else if (bot.character === 'hopper' && bot.specialCooldown <= 0 && curThreat > 5.8) {
          bot.direction = getDeathmatchDirectionFromAngle(Math.atan2(desiredVx, desiredVy));
          triggerDeathmatchSpecialAbility(state, bot.id);
        }
      } else {
        const nearestItem = findNearestDesiredItem(state, bot);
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
            hasSafeEscapeAfterBombDrop(state, bot, bounds);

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
          // Approach or strafe at optimal bomb range
          if (dist > 2.4) {
            desiredVx = dx / dist;
            desiredVy = dy / dist;
          } else {
            const strafeSign = bot.id % 2 === 0 ? 1 : -1;
            desiredVx = (-dy / dist) * strafeSign;
            desiredVy = (dx / dist) * strafeSign;
          }

          // Check tactical bomb drop
          const canDropBomb =
            bot.botBombCooldown <= 0 &&
            bot.activeBombs < bot.maxBombs &&
            (isDefense || !hasAllyVeryClose(state, bot, 1.8)) &&
            (Math.abs(dx) < 0.9 || Math.abs(dy) < 0.9 || dist < 2.2) &&
            dist < bot.fireRadius + 2.2 &&
            hasSafeEscapeAfterBombDrop(state, bot, bounds);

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
          const distToTarget = target ? Math.hypot(target.x - bot.x, target.y - bot.y) : 999;

          if (!target || wTimer <= 0 || distToTarget < 1.2) {
            target = findRobustWanderWaypoint(state, bot, bounds);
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

        // Steer away if walking directly into dangerous tiles ahead
        const probe1X = bot.x + desiredVx * 0.85;
        const probe1Y = bot.y + desiredVy * 0.85;
        const probe2X = bot.x + desiredVx * 1.55;
        const probe2Y = bot.y + desiredVy * 1.55;
        if (
          isPointThreatened(state, probe1X, probe1Y, bot.id, bot.team) > 1.35 ||
          isPointThreatened(state, probe2X, probe2Y, bot.id, bot.team) > 2.2
        ) {
          const rotLeftX = -desiredVy;
          const rotLeftY = desiredVx;
          const rotRightX = desiredVy;
          const rotRightY = -desiredVx;
          const leftThreat = isPointThreatened(state, bot.x + rotLeftX * 0.95, bot.y + rotLeftY * 0.95, bot.id, bot.team);
          const rightThreat = isPointThreatened(state, bot.x + rotRightX * 0.95, bot.y + rotRightY * 0.95, bot.id, bot.team);
          if (leftThreat < rightThreat && leftThreat < 1.4) {
            desiredVx = rotLeftX;
            desiredVy = rotLeftY;
          } else if (rightThreat < 1.4) {
            desiredVx = rotRightX;
            desiredVy = rotRightY;
          } else {
            const esc = sampleSafestEscapeVector(state, bot, bounds);
            desiredVx = esc.vx;
            desiredVy = esc.vy;
          }
        }
      }

      // Tangential avoidance around solid towers and characters/mounts in the immediate forward cone
      if (Math.hypot(desiredVx, desiredVy) > 0.05) {
        const dirLen = Math.hypot(desiredVx, desiredVy) || 1;
        const ndx = desiredVx / dirLen;
        const ndy = desiredVy / dirLen;
        let steered = false;
        const def = state.deathmatch.defense;
        if (def) {
          const tws = [def.towers.blue, def.towers.red];
          for (let ti = 0; ti < tws.length; ti++) {
            const tw = tws[ti];
            const ox = tw.x - bot.x;
            const oy = tw.y - bot.y;
            const dist = Math.hypot(ox, oy);
            if (dist > 0.05 && dist < DEFENSE_TOWER_COLLIDER_RADIUS + 0.95) {
              const forwardDot = (ox / dist) * ndx + (oy / dist) * ndy;
              if (forwardDot > 0.5) {
                const sideSign = bot.id % 2 === 0 ? 1 : -1;
                desiredVx = -ndy * sideSign;
                desiredVy = ndx * sideSign;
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
            const dist = Math.hypot(ox, oy);
            if (dist > 0.05 && dist < 1.05) {
              const forwardDot = (ox / dist) * ndx + (oy / dist) * ndy;
              if (forwardDot > 0.65) {
                const sideSign = bot.id % 2 === 0 ? 1 : -1;
                desiredVx = -ndy * sideSign;
                desiredVy = ndx * sideSign;
                break;
              }
            }
          }
        }
        moveDeathmatchPlayer(state, bot, 'none', dt, 1.0, desiredVx, desiredVy);
      } else {
        bot.isMoving = false;
      }
    }
  }
}

export const deathmatchBotBrain = new DeathmatchBotBrain();
