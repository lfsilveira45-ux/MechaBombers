/**
 * MechaBombers - Story Mode Themed Minion & Sector Boss AI Controller
 * - Minions patrol open-world arena zones until all players enter, then engage tactically.
 * - Sector Bosses NEVER drop bombs: they fight with colossal physical attacks using
 *   their own bodies and weapons (slam, dash_charge, radial_shockwave, sweep_slash, meteor_stomp).
 */

import { botBrain } from '../ai';
import { gameAudioEvents } from '../events/gameAudioEvents';
import type { GameState } from '../engine/types';
import { movePlayer } from '../engine/movementSystem';
import type { Direction, PlayerStats } from '../types';
import { getStorySectorDef } from './storyData';
import { handleStoryPlayerHit } from './storyCombatResolver';
import type { StoryBossArchetype, StoryBossAttackKind, StoryBossRuntime } from './storyTypes';

const BOSS_ATTACK_POOLS: Record<StoryBossArchetype, ReadonlyArray<StoryBossAttackKind>> = {
  flora_colossus: ['vine_snare', 'sweep_slash', 'slam'],
  magma_rex: ['magma_eruption', 'cone_breath', 'meteor_stomp'],
  scarab_pharaoh: ['solar_cross_beam', 'dash_charge', 'sweep_slash'],
  candy_titan: ['whirlwind_spin', 'meteor_stomp', 'slam'],
  press_juggernaut: ['piston_quake_line', 'dash_charge', 'slam'],
  sludge_drudge: ['acid_rain_pools', 'radial_shockwave', 'cone_breath'],
  cryo_emperor: ['donut_nova', 'trident_lances', 'radial_shockwave'],
  necro_specter: ['spectral_blink_reap', 'solar_cross_beam', 'sweep_slash'],
  nexus_overlord: ['trident_lances', 'dash_charge', 'whirlwind_spin'],
  baron_dronex: ['orbital_starfall', 'donut_nova', 'solar_cross_beam'],
};

const SHOCKWAVE_DURATION = 0.85;
const SHOCKWAVE_MAX_RADIUS = 6.5;

function dirFromVector(dx: number, dy: number): Direction {
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'right' : 'left';
  }
  return dy >= 0 ? 'down' : 'up';
}

function clampInsideArena(
  state: GameState,
  x: number,
  y: number,
  margin = 2.0
): { x: number; y: number } {
  const arena = state.story?.arenaBounds;
  if (!arena) return { x, y };
  return {
    x: Math.max(arena.minX + margin, Math.min(arena.maxX - margin, x)),
    y: Math.max(arena.minY + margin, Math.min(arena.maxY - margin, y)),
  };
}

function pointToSegmentDist(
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
  if (lenSq <= 0.0001) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
}

function findClosestAliveHuman(state: GameState, bx: number, by: number): PlayerStats | null {
  const story = state.story;
  let best: PlayerStats | null = null;
  let bestDistSq = Infinity;
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (p.isAi || !p.isAlive) continue;
    if (story?.boardedPlayerIds.includes(p.id)) continue;
    const dx = p.x - bx;
    const dy = p.y - by;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = p;
    }
  }
  return best;
}

export class StoryBotController {
  private readonly patrolDirs: Map<number, Direction> = new Map();
  private readonly patrolTimers: Map<number, number> = new Map();
  private readonly bossLastAttackIdx: Map<string, number> = new Map();

  public reset(): void {
    this.patrolDirs.clear();
    this.patrolTimers.clear();
    this.bossLastAttackIdx.clear();
  }

  private chooseNextBossAttack(boss: StoryBossRuntime, dist: number): StoryBossAttackKind {
    const pool = BOSS_ATTACK_POOLS[boss.archetype];
    const lastIdx = this.bossLastAttackIdx.get(boss.archetype) ?? -1;
    let nextIdx = (lastIdx + 1) % pool.length;

    const gapClosers: StoryBossAttackKind[] = [
      'dash_charge',
      'spectral_blink_reap',
      'trident_lances',
      'orbital_starfall',
      'piston_quake_line',
    ];
    const closeAttacks: StoryBossAttackKind[] = [
      'sweep_slash',
      'whirlwind_spin',
      'cone_breath',
      'radial_shockwave',
      'donut_nova',
    ];

    if (dist > 6.4 && Math.random() < 0.55) {
      const idx = pool.findIndex((k) => gapClosers.includes(k));
      if (idx >= 0 && idx !== lastIdx) nextIdx = idx;
    } else if (dist < 4.2 && Math.random() < 0.5) {
      const idx = pool.findIndex((k) => closeAttacks.includes(k));
      if (idx >= 0 && idx !== lastIdx) nextIdx = idx;
    } else if (Math.random() < 0.3) {
      nextIdx = (lastIdx + 2) % pool.length;
    }

    this.bossLastAttackIdx.set(boss.archetype, nextIdx);
    return pool[nextIdx];
  }

  private startBossWindup(
    state: GameState,
    boss: StoryBossRuntime,
    bossEntity: PlayerStats,
    target: PlayerStats
  ): void {
    const dx = target.x - bossEntity.x;
    const dy = target.y - bossEntity.y;
    const dist = Math.hypot(dx, dy);
    const kind = this.chooseNextBossAttack(boss, dist);

    const inv = dist > 0.001 ? 1 / dist : 1;
    const nx = dist > 0.001 ? dx * inv : -1;
    const ny = dist > 0.001 ? dy * inv : 0;

    boss.attackKind = kind;
    boss.attackState = 'windup';
    boss.attackDirX = nx;
    boss.attackDirY = ny;
    boss.attackInnerRadius = 0;
    boss.attackZones = [];
    boss.attackHitDone = false;
    bossEntity.isMoving = false;
    bossEntity.direction = dirFromVector(nx, ny);

    if (kind === 'slam' || kind === 'meteor_stomp') {
      const clampedTarget = clampInsideArena(state, target.x, target.y, 2.3);
      boss.attackTargetX = clampedTarget.x;
      boss.attackTargetY = clampedTarget.y;
      boss.attackRadius = kind === 'meteor_stomp' ? 4.3 : 3.65;
      boss.attackDuration = kind === 'meteor_stomp' ? 1.12 : 0.96;
    } else if (kind === 'dash_charge') {
      const clampedEnd = clampInsideArena(
        state,
        bossEntity.x + nx * 10.5,
        bossEntity.y + ny * 10.5,
        2.0
      );
      boss.attackTargetX = clampedEnd.x;
      boss.attackTargetY = clampedEnd.y;
      boss.attackRadius = 1.95;
      boss.attackDuration = 0.85;
    } else if (kind === 'radial_shockwave') {
      boss.attackTargetX = bossEntity.x;
      boss.attackTargetY = bossEntity.y;
      boss.attackRadius = SHOCKWAVE_MAX_RADIUS;
      boss.attackDuration = 0.9;
    } else if (kind === 'donut_nova') {
      boss.attackTargetX = bossEntity.x;
      boss.attackTargetY = bossEntity.y;
      boss.attackInnerRadius = 2.6;
      boss.attackRadius = 8.6;
      boss.attackDuration = 1.15;
    } else if (kind === 'whirlwind_spin') {
      boss.attackTargetX = target.x;
      boss.attackTargetY = target.y;
      boss.attackRadius = boss.archetype === 'candy_titan' ? 3.25 : 3.05;
      boss.attackDuration = 0.78;
    } else if (kind === 'cone_breath') {
      boss.attackTargetX = bossEntity.x + nx * 3.5;
      boss.attackTargetY = bossEntity.y + ny * 3.5;
      boss.attackRadius = boss.archetype === 'magma_rex' ? 7.4 : 6.8;
      boss.attackDuration = 0.94;
    } else if (kind === 'piston_quake_line') {
      const clampedEnd = clampInsideArena(
        state,
        bossEntity.x + nx * 13.5,
        bossEntity.y + ny * 13.5,
        1.5
      );
      boss.attackTargetX = clampedEnd.x;
      boss.attackTargetY = clampedEnd.y;
      boss.attackRadius = 13.0;
      boss.attackDuration = 0.95;
    } else if (kind === 'trident_lances') {
      boss.attackTargetX = bossEntity.x + nx * 12.0;
      boss.attackTargetY = bossEntity.y + ny * 12.0;
      boss.attackRadius = 12.0;
      boss.attackDuration = 0.96;
    } else if (kind === 'solar_cross_beam') {
      boss.attackTargetX = bossEntity.x;
      boss.attackTargetY = bossEntity.y;
      boss.attackRadius = 11.5;
      boss.attackDuration = 1.02;
    } else if (
      kind === 'vine_snare' ||
      kind === 'magma_eruption' ||
      kind === 'acid_rain_pools' ||
      kind === 'orbital_starfall'
    ) {
      const zoneRadius =
        kind === 'vine_snare' ? 2.35 : kind === 'magma_eruption' ? 2.55 : kind === 'acid_rain_pools' ? 2.45 : 2.6;
      const zoneCount = kind === 'orbital_starfall' ? 6 : kind === 'vine_snare' ? 4 : 5;
      const zones: Array<{ x: number; y: number; radius: number }> = [];
      // Place primary zone directly under target, plus staggered surrounding zones
      const baseClamped = clampInsideArena(state, target.x, target.y, 2.2);
      zones.push({ x: baseClamped.x, y: baseClamped.y, radius: zoneRadius });
      const baseAngle = Math.atan2(ny, nx);
      for (let i = 1; i < zoneCount; i++) {
        const ang = baseAngle + ((i - 1) / (zoneCount - 1)) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const spread = 3.2 + (i % 2) * 2.1;
        const p = clampInsideArena(
          state,
          target.x + Math.cos(ang) * spread,
          target.y + Math.sin(ang) * spread,
          2.1
        );
        zones.push({ x: p.x, y: p.y, radius: zoneRadius });
      }
      boss.attackZones = zones;
      boss.attackTargetX = baseClamped.x;
      boss.attackTargetY = baseClamped.y;
      boss.attackRadius = zoneRadius;
      boss.attackDuration = kind === 'orbital_starfall' ? 1.18 : 1.04;
    } else if (kind === 'spectral_blink_reap') {
      // Materialize directly behind target facing them, then scythe cleave
      const blinkDest = clampInsideArena(
        state,
        target.x + nx * 2.1,
        target.y + ny * 2.1,
        2.0
      );
      boss.attackTargetX = blinkDest.x;
      boss.attackTargetY = blinkDest.y;
      boss.attackRadius = 4.65;
      boss.attackDuration = 0.88;
    } else {
      // sweep_slash
      boss.attackTargetX = bossEntity.x + nx * 2.2;
      boss.attackTargetY = bossEntity.y + ny * 2.2;
      boss.attackRadius = 4.65;
      boss.attackDuration = 0.84;
    }

    boss.attackTimer = boss.attackDuration;
    boss.telegraphTimer = boss.attackDuration;
    gameAudioEvents.playClampGrab();
  }

  private damageHumansInRadius(
    state: GameState,
    cx: number,
    cy: number,
    radius: number,
    attackId: string,
    innerRadius = 0
  ): void {
    const story = state.story;
    const outerSq = radius * radius;
    const innerSq = innerRadius * innerRadius;
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.isAi || !p.isAlive || story?.boardedPlayerIds.includes(p.id)) continue;
      const dx = p.x - cx;
      const dy = p.y - cy;
      const dSq = dx * dx + dy * dy;
      if (dSq <= outerSq && dSq >= innerSq) {
        handleStoryPlayerHit(state, p, attackId);
      }
    }
  }

  private damageHumansAlongBeam(
    state: GameState,
    ax: number,
    ay: number,
    bx: number,
    by: number,
    halfWidth: number,
    attackId: string
  ): void {
    const story = state.story;
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.isAi || !p.isAlive || story?.boardedPlayerIds.includes(p.id)) continue;
      if (pointToSegmentDist(p.x, p.y, ax, ay, bx, by) <= halfWidth) {
        handleStoryPlayerHit(state, p, attackId);
      }
    }
  }

  private updateBossCombat(state: GameState, dt: number): void {
    const story = state.story;
    if (!story) return;
    const boss = story.boss;
    const sector = getStorySectorDef(story.sectorId);
    const bossEntity = state.players.find((p) => p.id === boss.playerId && p.isAlive);
    if (!bossEntity) return;

    // Advance expanding shockwave VFX + expanding ring hit check
    if (boss.shockwaveProgress > 0 && boss.shockwaveProgress < 1) {
      boss.shockwaveProgress = Math.min(1, boss.shockwaveProgress + dt / SHOCKWAVE_DURATION);
      const currentR = boss.shockwaveProgress * boss.shockwaveMaxRadius;
      const attackId = `boss_sw_${Math.floor((state.simTime ?? 0) * 0.8)}`;
      for (let i = 0; i < state.players.length; i++) {
        const p = state.players[i];
        if (p.isAi || !p.isAlive || story.boardedPlayerIds.includes(p.id)) continue;
        const dist = Math.hypot(p.x - boss.shockwaveOriginX, p.y - boss.shockwaveOriginY);
        if (Math.abs(dist - currentR) <= 0.78) {
          handleStoryPlayerHit(state, p, attackId);
        }
      }
      if (boss.shockwaveProgress >= 1) {
        boss.shockwaveProgress = 0;
      }
    }

    const target = findClosestAliveHuman(state, bossEntity.x, bossEntity.y);
    if (!target) {
      bossEntity.isMoving = false;
      boss.attackState = 'idle';
      return;
    }

    if (boss.attackState === 'idle') {
      boss.attackState = 'chase';
    }

    // CHASE: Heavy menacing march directly toward closest player (NO bombs!)
    if (boss.attackState === 'chase') {
      const dx = target.x - bossEntity.x;
      const dy = target.y - bossEntity.y;
      const dist = Math.hypot(dx, dy);
      const chaseSpeed = Math.max(2.3, sector.boss.speed * 0.86);

      if (dist > 1.35) {
        const inv = 1 / dist;
        const nx = dx * inv;
        const ny = dy * inv;
        const nextPos = clampInsideArena(
          state,
          bossEntity.x + nx * chaseSpeed * dt,
          bossEntity.y + ny * chaseSpeed * dt,
          2.0
        );
        bossEntity.x = nextPos.x;
        bossEntity.y = nextPos.y;
        bossEntity.direction = dirFromVector(nx, ny);
        bossEntity.isMoving = true;
        boss.attackDirX = nx;
        boss.attackDirY = ny;
      } else {
        bossEntity.isMoving = false;
      }

      boss.x = bossEntity.x;
      boss.y = bossEntity.y;
      boss.specialTimer -= dt;
      if (boss.specialTimer <= 0) {
        this.startBossWindup(state, boss, bossEntity, target);
      }
      return;
    }

    // WINDUP: Telegraph danger zone on ground while boss crouches / rears back!
    if (boss.attackState === 'windup') {
      bossEntity.isMoving = false;
      boss.attackTimer = Math.max(0, boss.attackTimer - dt);
      boss.telegraphTimer = boss.attackTimer;
      if (boss.attackTimer <= 0) {
        boss.attackState = 'executing';
        boss.telegraphTimer = 0;
        boss.attackHitDone = false;
        const kind = boss.attackKind;

        if (kind === 'slam' || kind === 'meteor_stomp') {
          boss.attackDuration = 0.56;
        } else if (kind === 'dash_charge') {
          boss.attackDuration = 0.62;
        } else if (kind === 'whirlwind_spin') {
          boss.attackDuration = 1.35;
          gameAudioEvents.playSpecialAbility('vektor');
        } else if (kind === 'cone_breath') {
          boss.attackDuration = 0.72;
          gameAudioEvents.playSpecialAbility('magma');
        } else if (kind === 'spectral_blink_reap') {
          // Teleport behind player & reverse aim toward player for lethal scythe sweep
          bossEntity.x = boss.attackTargetX;
          bossEntity.y = boss.attackTargetY;
          boss.x = bossEntity.x;
          boss.y = bossEntity.y;
          const rdx = target.x - bossEntity.x;
          const rdy = target.y - bossEntity.y;
          const rlen = Math.hypot(rdx, rdy);
          if (rlen > 0.001) {
            boss.attackDirX = rdx / rlen;
            boss.attackDirY = rdy / rlen;
            bossEntity.direction = dirFromVector(boss.attackDirX, boss.attackDirY);
          }
          boss.attackDuration = 0.50;
          gameAudioEvents.playSpecialAbility('vektor');
        } else if (
          kind === 'radial_shockwave' ||
          kind === 'donut_nova'
        ) {
          boss.attackDuration = 0.64;
          if (kind === 'radial_shockwave') {
            boss.shockwaveOriginX = bossEntity.x;
            boss.shockwaveOriginY = bossEntity.y;
            boss.shockwaveMaxRadius = SHOCKWAVE_MAX_RADIUS;
            boss.shockwaveProgress = 0.02;
          }
          gameAudioEvents.playTowerCrystalExplosion();
          gameAudioEvents.playExplosion();
        } else if (
          kind === 'piston_quake_line' ||
          kind === 'trident_lances' ||
          kind === 'solar_cross_beam' ||
          kind === 'vine_snare' ||
          kind === 'magma_eruption' ||
          kind === 'acid_rain_pools' ||
          kind === 'orbital_starfall'
        ) {
          boss.attackDuration = 0.62;
          gameAudioEvents.playExplosion();
        } else {
          // sweep_slash
          boss.attackDuration = 0.48;
          gameAudioEvents.playSpecialAbility('vektor');
        }
        boss.attackTimer = boss.attackDuration;
      }
      return;
    }

    // EXECUTING: Unleash colossal boss signature attack!
    if (boss.attackState === 'executing') {
      boss.attackTimer = Math.max(0, boss.attackTimer - dt);
      const progress =
        boss.attackDuration > 0 ? 1 - boss.attackTimer / boss.attackDuration : 1;
      const kind = boss.attackKind;

      if (kind === 'slam' || kind === 'meteor_stomp') {
        const moveRate = dt / Math.max(0.08, boss.attackDuration);
        const lerpX = bossEntity.x + (boss.attackTargetX - bossEntity.x) * Math.min(1, moveRate * 3.2);
        const lerpY = bossEntity.y + (boss.attackTargetY - bossEntity.y) * Math.min(1, moveRate * 3.2);
        const clamped = clampInsideArena(state, lerpX, lerpY, 2.0);
        bossEntity.x = clamped.x;
        bossEntity.y = clamped.y;
        bossEntity.isMoving = true;

        if (!boss.attackHitDone && progress >= 0.72) {
          boss.attackHitDone = true;
          boss.shockwaveOriginX = bossEntity.x;
          boss.shockwaveOriginY = bossEntity.y;
          boss.shockwaveMaxRadius = kind === 'meteor_stomp' ? 6.8 : 5.4;
          boss.shockwaveProgress = 0.04;
          this.damageHumansInRadius(
            state,
            bossEntity.x,
            bossEntity.y,
            boss.attackRadius,
            `boss_slam_${Math.floor((state.simTime ?? 0) * 10)}`
          );
          gameAudioEvents.playExplosion();
          gameAudioEvents.playTowerCrystalExplosion();
        }
      } else if (kind === 'dash_charge') {
        const dashSpeed = 17.5;
        const nextPos = clampInsideArena(
          state,
          bossEntity.x + boss.attackDirX * dashSpeed * dt,
          bossEntity.y + boss.attackDirY * dashSpeed * dt,
          2.0
        );
        bossEntity.x = nextPos.x;
        bossEntity.y = nextPos.y;
        bossEntity.isMoving = true;
        this.damageHumansInRadius(
          state,
          bossEntity.x,
          bossEntity.y,
          boss.attackRadius,
          `boss_charge_${Math.floor((state.simTime ?? 0) * 5)}`
        );
      } else if (kind === 'whirlwind_spin') {
        const wDx = target.x - bossEntity.x;
        const wDy = target.y - bossEntity.y;
        const wDist = Math.hypot(wDx, wDy);
        const spinSpeed = boss.archetype === 'nexus_overlord' ? 8.2 : 7.4;
        if (wDist > 0.4) {
          const nextPos = clampInsideArena(
            state,
            bossEntity.x + (wDx / wDist) * spinSpeed * dt,
            bossEntity.y + (wDy / wDist) * spinSpeed * dt,
            2.0
          );
          bossEntity.x = nextPos.x;
          bossEntity.y = nextPos.y;
        }
        bossEntity.isMoving = true;
        this.damageHumansInRadius(
          state,
          bossEntity.x,
          bossEntity.y,
          boss.attackRadius,
          `boss_whirl_${Math.floor((state.simTime ?? 0) * 4)}`
        );
      } else if (kind === 'sweep_slash' || kind === 'spectral_blink_reap') {
        bossEntity.isMoving = false;
        if (!boss.attackHitDone && progress >= 0.30 && progress <= 0.80) {
          boss.attackHitDone = true;
          const attackId = `boss_cleave_${Math.floor((state.simTime ?? 0) * 10)}`;
          for (let i = 0; i < state.players.length; i++) {
            const p = state.players[i];
            if (p.isAi || !p.isAlive || story.boardedPlayerIds.includes(p.id)) continue;
            const dx = p.x - bossEntity.x;
            const dy = p.y - bossEntity.y;
            const dist = Math.hypot(dx, dy);
            if (dist <= boss.attackRadius && dist > 0.001) {
              const dot = (dx * boss.attackDirX + dy * boss.attackDirY) / dist;
              if (dot >= 0.10) {
                handleStoryPlayerHit(state, p, attackId);
              }
            }
          }
          gameAudioEvents.playExplosion();
        }
      } else if (kind === 'cone_breath') {
        bossEntity.isMoving = false;
        if (progress >= 0.20 && progress <= 0.88) {
          const attackId = `boss_breath_${Math.floor((state.simTime ?? 0) * 4)}`;
          for (let i = 0; i < state.players.length; i++) {
            const p = state.players[i];
            if (p.isAi || !p.isAlive || story.boardedPlayerIds.includes(p.id)) continue;
            const dx = p.x - bossEntity.x;
            const dy = p.y - bossEntity.y;
            const dist = Math.hypot(dx, dy);
            if (dist <= boss.attackRadius && dist > 0.001) {
              const dot = (dx * boss.attackDirX + dy * boss.attackDirY) / dist;
              if (dot >= 0.72) {
                // ~44 deg half-angle dragon/corrosive breath cone
                handleStoryPlayerHit(state, p, attackId);
              }
            }
          }
        }
      } else if (kind === 'donut_nova') {
        bossEntity.isMoving = false;
        if (!boss.attackHitDone && progress >= 0.25) {
          boss.attackHitDone = true;
          this.damageHumansInRadius(
            state,
            bossEntity.x,
            bossEntity.y,
            boss.attackRadius,
            `boss_donut_${Math.floor((state.simTime ?? 0) * 8)}`,
            boss.attackInnerRadius ?? 2.6
          );
          gameAudioEvents.playTowerCrystalExplosion();
        }
      } else if (kind === 'piston_quake_line') {
        bossEntity.isMoving = false;
        if (!boss.attackHitDone && progress >= 0.22) {
          boss.attackHitDone = true;
          this.damageHumansAlongBeam(
            state,
            bossEntity.x,
            bossEntity.y,
            bossEntity.x + boss.attackDirX * boss.attackRadius,
            bossEntity.y + boss.attackDirY * boss.attackRadius,
            1.15,
            `boss_piston_${Math.floor((state.simTime ?? 0) * 10)}`
          );
          gameAudioEvents.playExplosion();
        }
      } else if (kind === 'trident_lances') {
        bossEntity.isMoving = false;
        if (!boss.attackHitDone && progress >= 0.25) {
          boss.attackHitDone = true;
          const baseAng = Math.atan2(boss.attackDirY, boss.attackDirX);
          const attackId = `boss_trident_${Math.floor((state.simTime ?? 0) * 10)}`;
          for (const offset of [-0.46, 0, 0.46]) {
            const ang = baseAng + offset;
            this.damageHumansAlongBeam(
              state,
              bossEntity.x,
              bossEntity.y,
              bossEntity.x + Math.cos(ang) * boss.attackRadius,
              bossEntity.y + Math.sin(ang) * boss.attackRadius,
              0.92,
              attackId
            );
          }
          gameAudioEvents.playSpecialAbility('vektor');
        }
      } else if (kind === 'solar_cross_beam') {
        bossEntity.isMoving = false;
        if (!boss.attackHitDone && progress >= 0.25) {
          boss.attackHitDone = true;
          const baseAng = Math.atan2(boss.attackDirY, boss.attackDirX);
          const attackId = `boss_cross_${Math.floor((state.simTime ?? 0) * 10)}`;
          for (let b = 0; b < 4; b++) {
            const ang = baseAng + b * (Math.PI * 0.5);
            this.damageHumansAlongBeam(
              state,
              bossEntity.x,
              bossEntity.y,
              bossEntity.x + Math.cos(ang) * boss.attackRadius,
              bossEntity.y + Math.sin(ang) * boss.attackRadius,
              0.95,
              attackId
            );
          }
          gameAudioEvents.playTowerCrystalExplosion();
        }
      } else if (
        kind === 'vine_snare' ||
        kind === 'magma_eruption' ||
        kind === 'acid_rain_pools' ||
        kind === 'orbital_starfall'
      ) {
        bossEntity.isMoving = false;
        if (!boss.attackHitDone && progress >= 0.26) {
          boss.attackHitDone = true;
          const zones = boss.attackZones ?? [];
          const attackId = `boss_zones_${Math.floor((state.simTime ?? 0) * 10)}`;
          for (let z = 0; z < zones.length; z++) {
            const zn = zones[z];
            this.damageHumansInRadius(state, zn.x, zn.y, zn.radius, attackId);
          }
          gameAudioEvents.playExplosion();
        }
      } else {
        bossEntity.isMoving = false;
      }

      boss.x = bossEntity.x;
      boss.y = bossEntity.y;

      if (boss.attackTimer <= 0) {
        boss.attackState = 'recover';
        boss.attackDuration = 0.85;
        boss.attackTimer = 0.85;
        boss.attackZones = [];
        boss.attackInnerRadius = 0;
        bossEntity.isMoving = false;
      }
      return;
    }

    // RECOVER: Brief vulnerable window so players can rush in and plant bombs around the boss!
    if (boss.attackState === 'recover') {
      bossEntity.isMoving = false;
      boss.attackTimer = Math.max(0, boss.attackTimer - dt);
      if (boss.attackTimer <= 0) {
        boss.attackState = 'chase';
        boss.attackKind = null;
        boss.specialTimer = Math.max(1.9, Math.min(3.8, sector.boss.specialInterval * 0.56));
      }
    }
  }

  public update(state: GameState, dt: number): void {
    const story = state.story;
    if (!story || story.isShipInterior) return;

    if (
      story.phase === 'landing' ||
      story.phase === 'boarding' ||
      story.phase === 'takeoff' ||
      story.phase === 'ready_for_bridge' ||
      story.phase === 'game_over' ||
      story.boss.defeating
    ) {
      for (let i = 0; i < state.players.length; i++) {
        if (state.players[i].isAi) state.players[i].isMoving = false;
      }
      return;
    }

    const hasAliveHuman = state.players.some((p) => !p.isAi && p.isAlive);
    if (!hasAliveHuman) return;

    // 1. Battle Arena Minion Phase (strictly contained inside the Battle Arena!)
    if (story.enemiesAlive > 0) {
      const arena = story.arenaBounds;
      if (story.playerInArena || story.arenaGateLocked) {
        botBrain.update(state, dt);
      } else {
        const minX = arena ? arena.minX + 2.5 : 134.5;
        const maxX = arena ? arena.maxX - 1.5 : 166.5;
        const minY = arena ? arena.minY + 1.5 : 37.5;
        const maxY = arena ? arena.maxY - 1.5 : 66.5;

        for (let i = 0; i < state.players.length; i++) {
          const bot = state.players[i];
          if (!bot.isAi || !bot.isAlive) continue;

          for (let pi = 0; pi < story.botPortals.length; pi++) {
            const portal = story.botPortals[pi];
            const pdx = bot.x - portal.x;
            const pdy = bot.y - portal.y;
            if (pdx * pdx + pdy * pdy < 4.5) {
              portal.openTimer = Math.max(portal.openTimer, 0.85);
            }
          }

          const homeX = bot.spawnX ?? (arena ? arena.centerX : 150);
          const homeY = bot.spawnY ?? (arena ? arena.centerY : 52);
          let dir = this.patrolDirs.get(bot.id) || 'left';
          let timer = (this.patrolTimers.get(bot.id) ?? 0) - dt;

          if (bot.x <= minX || bot.x < homeX - 4) {
            dir = 'right';
            timer = 1.0;
          } else if (bot.x >= maxX || bot.x > homeX + 4) {
            dir = 'left';
            timer = 1.0;
          } else if (bot.y <= minY || bot.y < homeY - 3) {
            dir = 'down';
            timer = 1.0;
          } else if (bot.y >= maxY || bot.y > homeY + 3) {
            dir = 'up';
            timer = 1.0;
          } else if (timer <= 0) {
            const dirs: Direction[] = ['up', 'down', 'left', 'right'];
            dir = dirs[Math.floor(Math.random() * dirs.length)];
            timer = 0.9 + Math.random() * 1.4;
          }

          this.patrolDirs.set(bot.id, dir);
          this.patrolTimers.set(bot.id, timer);
          movePlayer(state, bot, dir, dt, 0.5);

          if (arena) {
            if (bot.x < minX) bot.x = minX;
            if (bot.x > maxX) bot.x = maxX;
            if (bot.y < minY) bot.y = minY;
            if (bot.y > maxY) bot.y = maxY;
          }
        }
      }
      return;
    }

    // 2. Boss Fight Phase: Pure Physical Combat State Machine (Zero Bomb Drops!)
    if (story.phase === 'boss_fight' && story.boss.spawned && !story.boss.defeated) {
      this.updateBossCombat(state, dt);
    }
  }
}

export const storyBotBrain = new StoryBotController();
