import { getLavaVolcanoPositions, getCharacterBombColor } from '../constants';
import { BombEntity, PlayerStats } from '../types';
import { sound } from '../../audio/soundEngine';
import {
  GameState,
  CARDINAL_DIRS,
  getCols,
  getRows,
  getOverlappingPlayerIds,
  isPlayerOverlappingBombAABB,
} from './types';
import { getSpiralOrder } from './gridGenerator';
import { tryPlaceBomb, detonateBomb, resolveBombLandingTile } from './bombSystem';
import { scatterLostItems, checkCurseTransfers, killPlayer } from './movementSystem';
import { hurlClampTarget } from './abilitySystem';

/**
 * Main game simulation update step
 */
export function updateGame(state: GameState, deltaTime: number) {
  // READY... START countdown
  if (state.roundState === 'starting') {
    state.roundStateTimer -= deltaTime;
    if (state.roundStateTimer <= 0) {
      state.roundState = 'active';
      sound.playWhistleStart();
      sound.startMusic('battle');
    }
  }

  if (state.roundState === 'round_over' || state.roundState === 'match_over') {
    state.roundStateTimer -= deltaTime;
    return;
  }

  // 1. Update Match Clock & Sudden Death
  if (state.settings.roundDuration > 0 && state.roundState === 'active') {
    state.timeRemaining -= deltaTime;
    if (state.suddenDeathBannerTimer && state.suddenDeathBannerTimer > 0) {
      state.suddenDeathBannerTimer -= deltaTime;
      if (state.suddenDeathBannerTimer < 0) state.suddenDeathBannerTimer = 0;
    }

    if (
      state.timeRemaining <= 5 &&
      state.settings.suddenDeath &&
      !state.suddenDeathBannerShown
    ) {
      state.suddenDeathBannerShown = true;
      state.suddenDeathBannerTimer = 3.0;
      sound.playHurryUp();
    }

    if (state.timeRemaining <= 0) {
      state.timeRemaining = 0;
      if (state.settings.suddenDeath && !state.suddenDeathActive) {
        state.suddenDeathActive = true;
        state.suddenDeathTimer = 0.25;
      } else if (!state.settings.suddenDeath && !state.isTestRoom) {
        let aliveCount = 0;
        let survivor: PlayerStats | null = null;
        for (let i = 0; i < state.players.length; i++) {
          if (state.players[i].isAlive) {
            aliveCount++;
            survivor = state.players[i];
          }
        }
        state.roundState = 'round_over';
        state.roundStateTimer = 3.0;
        sound.stopMusic();
        if (aliveCount === 1 && survivor) {
          state.winnerPlayerId = survivor.id;
          survivor.wins++;
          sound.playVictoryFanfare();
          if (survivor.wins >= state.settings.roundsToWin) {
            state.roundState = 'match_over';
          }
        } else {
          state.winnerPlayerId = null;
          sound.playPlayerDie();
        }
        return;
      }
    }
  }

  // 2. Sudden Death Spiral Falling Pillars
  if (state.suddenDeathActive && state.roundState === 'active') {
    let aliveCount = 0;
    for (let i = 0; i < state.players.length; i++) {
      if (state.players[i].isAlive) aliveCount++;
    }

    if (aliveCount > 1) {
      state.suddenDeathTimer -= deltaTime;
      if (state.suddenDeathTimer <= 0) {
        state.suddenDeathTimer = state.timeRemaining <= 0 ? 0.22 : 0.42;
        const cCols = getCols(state);
        const cRows = getRows(state);
        const spiralTiles = getSpiralOrder(cCols, cRows);

        let nextTarget: { x: number; y: number } | null = null;
        while (state.suddenDeathIndex < spiralTiles.length) {
          const candidate = spiralTiles[state.suddenDeathIndex];
          state.suddenDeathIndex++;
          const cell = state.grid[candidate.y]?.[candidate.x];
          if (cell && cell.type !== 'hard_block') {
            nextTarget = candidate;
            break;
          }
        }

        if (nextTarget) {
          if (!state.fallingPillars) state.fallingPillars = [];
          state.fallingPillars.push({
            id: `sd_pillar_${state.suddenDeathIndex}_${nextTarget.x}_${nextTarget.y}`,
            x: nextTarget.x,
            y: nextTarget.y,
            timer: 0,
            duration: 0.40,
            landed: false,
          });
        }
      }

      if (state.fallingPillars && state.fallingPillars.length > 0) {
        for (let fi = 0; fi < state.fallingPillars.length; fi++) {
          const fp = state.fallingPillars[fi];
          if (fp.landed) continue;

          fp.timer += deltaTime;
          if (fp.timer >= fp.duration) {
            fp.landed = true;
            const cell = state.grid[fp.y]?.[fp.x];
            if (cell && cell.type !== 'hard_block') {
              if (cell.type === 'soft_block') {
                state.destroyedBlocks.push({ x: fp.x, y: fp.y, timer: 0.45 });
              }
              cell.type = 'hard_block';
              cell.item = null;
            }

            // Clear any non-flying bombs crushed on that tile
            for (let bi = state.bombs.length - 1; bi >= 0; bi--) {
              const b = state.bombs[bi];
              if (!b.isFlying && !b.isHeld && Math.round(b.x) === fp.x && Math.round(b.y) === fp.y) {
                const owner = state.players.find((pl) => pl.id === b.ownerId);
                if (owner) owner.activeBombs = Math.max(0, owner.activeBombs - 1);
                state.bombs.splice(bi, 1);
              }
            }

            sound.playFallingBlockImpact();

            for (let pi = 0; pi < state.players.length; pi++) {
              const p = state.players[pi];
              if (
                p.isAlive &&
                (Math.hypot(p.x - fp.x, p.y - fp.y) < 0.85 ||
                  (Math.round(p.x) === fp.x && Math.round(p.y) === fp.y))
              ) {
                p.isInvulnerable = false;
                p.isShieldedByAegis = false;
                p.stunTimer = 0;
                killPlayer(p);
              }
            }

            // Stop further pillar impacts immediately if <= 1 character remains alive
            let remainingAlive = 0;
            for (let pi = 0; pi < state.players.length; pi++) {
              if (state.players[pi].isAlive) remainingAlive++;
            }
            if (remainingAlive <= 1) {
              break;
            }
          }
        }
      }
    }
  }

  // 3. Update Bombs (Flying, Block-by-Block Bouncing, Sliding, Timers, Rubber Bouncing)
  for (let i = state.bombs.length - 1; i >= 0; i--) {
    const bomb = state.bombs[i];

    // Airborne / bouncing bomb: bomb.timer stays paused until it lands on an empty tile!
    if (bomb.isFlying && bomb.flyTimer !== undefined && bomb.flyDuration) {
      bomb.flyTimer += deltaTime;
      if (bomb.flyTimer >= bomb.flyDuration) {
        const bCols = getCols(state);
        const bRows = getRows(state);
        const rx = Math.max(1, Math.min(bCols - 2, Math.round(bomb.flyTargetX ?? bomb.x)));
        const ry = Math.max(1, Math.min(bRows - 2, Math.round(bomb.flyTargetY ?? bomb.y)));
        const hops = bomb.flyBounceHops ?? 0;

        // A. Check player head hit first -> 0.5s stun + scatter collected items + head ricochet nearby
        let headVictim: PlayerStats | null = null;
        for (let ti = 0; ti < state.players.length; ti++) {
          const target = state.players[ti];
          if (
            !target.isAlive ||
            target.isHeldByGlove != null ||
            target.isHeldByClamp != null ||
            target.id === bomb.flyLastHitPlayerId
          ) {
            continue;
          }
          if (
            hops === 0 &&
            target.id === bomb.flyThrowerId &&
            Math.hypot((bomb.flyStartX ?? rx) - rx, (bomb.flyStartY ?? ry) - ry) < 0.85
          ) {
            continue;
          }
          if (Math.hypot(target.x - rx, target.y - ry) < 0.72) {
            headVictim = target;
            break;
          }
        }

        if (headVictim && hops < (bCols + bRows) * 2) {
          headVictim.stunTimer = Math.max(headVictim.stunTimer, 0.5);
          if (headVictim.curseEffect !== 'none') {
            headVictim.curseEffect = 'none';
          }
          scatterLostItems(state, headVictim);
          sound.playMountHit();
          bomb.flyLastHitPlayerId = headVictim.id;

          const nearbyOffsets: Array<[number, number]> = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
            [1, 1],
            [-1, 1],
            [1, -1],
            [-1, -1],
          ];
          const candidates = nearbyOffsets
            .map(([ox, oy]) => ({
              tx: Math.max(1, Math.min(bCols - 2, rx + ox)),
              ty: Math.max(1, Math.min(bRows - 2, ry + oy)),
            }))
            .filter((c) => !(c.tx === rx && c.ty === ry));

          const openNearby = candidates.filter((c) => {
            const gc = state.grid[c.ty]?.[c.tx];
            const occupied = state.bombs.some(
              (b) =>
                b.id !== bomb.id &&
                !b.isFlying &&
                !b.isHeld &&
                Math.round(b.x) === c.tx &&
                Math.round(b.y) === c.ty
            );
            return gc && gc.type !== 'hard_block' && gc.type !== 'soft_block' && !occupied;
          });

          const chosen =
            openNearby.length > 0
              ? openNearby[Math.floor(Math.random() * openNearby.length)]
              : candidates[0] || { tx: rx, ty: ry };

          bomb.x = rx;
          bomb.y = ry;
          bomb.isFlying = true;
          bomb.flyStartX = headVictim.x;
          bomb.flyStartY = headVictim.y;
          bomb.flyTargetX = chosen.tx;
          bomb.flyTargetY = chosen.ty;
          bomb.flyDirX = Math.sign(chosen.tx - rx) || bomb.flyDirX || 0;
          bomb.flyDirY = Math.sign(chosen.ty - ry) || bomb.flyDirY || 1;
          bomb.flyArcHeight = 1.65;
          bomb.flyBounceHops = hops + 1;
          bomb.flyTimer = 0;
          bomb.flyDuration = 0.28;
          continue;
        }

        // B. If bomb landed on a pillar, soft block, or existing bomb -> bounce 1 block at a time in launch direction
        const cell = state.grid[ry]?.[rx];
        const isBlockedTile = !cell || cell.type === 'hard_block' || cell.type === 'soft_block';
        const hasOtherBomb = state.bombs.some(
          (b) =>
            b.id !== bomb.id &&
            !b.isFlying &&
            !b.isHeld &&
            Math.round(b.x) === rx &&
            Math.round(b.y) === ry
        );

        if ((isBlockedTile || hasOtherBomb) && hops < (bCols + bRows) * 2) {
          let bdx = bomb.flyDirX ?? 0;
          let bdy = bomb.flyDirY ?? 0;
          if (bdx === 0 && bdy === 0) {
            bdx = Math.sign(rx - (bomb.flyStartX ?? rx));
            bdy = Math.sign(ry - (bomb.flyStartY ?? ry));
            if (bdx === 0 && bdy === 0) bdy = 1;
          }

          let nextX = rx + bdx;
          let nextY = ry + bdy;
          if (nextX < 1 || nextX > bCols - 2) {
            bdx = -bdx;
            nextX = Math.max(1, Math.min(bCols - 2, rx + bdx));
          }
          if (nextY < 1 || nextY > bRows - 2) {
            bdy = -bdy;
            nextY = Math.max(1, Math.min(bRows - 2, ry + bdy));
          }

          bomb.x = rx;
          bomb.y = ry;
          bomb.isFlying = true;
          bomb.flyStartX = rx;
          bomb.flyStartY = ry;
          bomb.flyTargetX = nextX;
          bomb.flyTargetY = nextY;
          bomb.flyDirX = bdx;
          bomb.flyDirY = bdy;
          bomb.flyArcHeight = 1.25;
          bomb.flyBounceHops = hops + 1;
          bomb.flyTimer = 0;
          bomb.flyDuration = 0.20;
          sound.playBombKick();
          continue;
        }

        // C. Landed on an empty tile -> resume fuse countdown!
        bomb.isFlying = false;
        bomb.flyBounceHops = 0;
        bomb.flyLastHitPlayerId = null;
        const resolved =
          !isBlockedTile && !hasOtherBomb
            ? { x: rx, y: ry }
            : resolveBombLandingTile(
                state,
                bomb.flyStartX ?? rx,
                bomb.flyStartY ?? ry,
                rx,
                ry
              );
        bomb.x = resolved.x;
        bomb.y = resolved.y;
        bomb.overlappingPlayerIds = getOverlappingPlayerIds(state, bomb.x, bomb.y);

        sound.playBombKick();

        if (bomb.isRubber && (bomb.bounceRemaining === undefined || bomb.bounceRemaining > 0)) {
          bomb.bounceRemaining = (bomb.bounceRemaining ?? 3) - 1;
          const rDir = CARDINAL_DIRS[Math.floor(Math.random() * CARDINAL_DIRS.length)];
          const bDist = 2 + Math.floor(Math.random() * 3);

          let bx = bomb.x;
          let by = bomb.y;
          let rdx = 0;
          let rdy = 0;
          if (rDir === 'up') {
            by -= bDist;
            rdy = -1;
          } else if (rDir === 'down') {
            by += bDist;
            rdy = 1;
          } else if (rDir === 'left') {
            bx -= bDist;
            rdx = -1;
          } else if (rDir === 'right') {
            bx += bDist;
            rdx = 1;
          }

          bx = Math.max(1, Math.min(bCols - 2, bx));
          by = Math.max(1, Math.min(bRows - 2, by));

          bomb.isFlying = true;
          bomb.flyStartX = bomb.x;
          bomb.flyStartY = bomb.y;
          bomb.flyTargetX = bx;
          bomb.flyTargetY = by;
          bomb.flyDirX = rdx;
          bomb.flyDirY = rdy;
          bomb.flyArcHeight = 2.0;
          bomb.flyTimer = 0;
          bomb.flyDuration = 0.38;
        }
      }
      continue;
    }

    // Slide kicked bomb
    if (bomb.isMoving && bomb.moveDirection !== 'none') {
      const stepDist = bomb.moveSpeed * deltaTime;
      let nextX = bomb.x;
      let nextY = bomb.y;
      if (bomb.moveDirection === 'up') nextY -= stepDist;
      else if (bomb.moveDirection === 'down') nextY += stepDist;
      else if (bomb.moveDirection === 'left') nextX -= stepDist;
      else if (bomb.moveDirection === 'right') nextX += stepDist;

      const targetCellX = Math.round(nextX);
      const targetCellY = Math.round(nextY);

      const targetCell = state.grid[targetCellY]?.[targetCellX];
      let hasOtherBomb = false;
      for (let bi = 0; bi < state.bombs.length; bi++) {
        const b = state.bombs[bi];
        if (b.id !== bomb.id && !b.isFlying && !b.isHeld && Math.round(b.x) === targetCellX && Math.round(b.y) === targetCellY) {
          hasOtherBomb = true;
          break;
        }
      }

      if (
        !targetCell ||
        targetCell.type === 'hard_block' ||
        targetCell.type === 'soft_block' ||
        hasOtherBomb
      ) {
        bomb.isMoving = false;
        bomb.moveDirection = 'none';
        bomb.x = Math.round(bomb.x);
        bomb.y = Math.round(bomb.y);
        bomb.overlappingPlayerIds = getOverlappingPlayerIds(state, bomb.x, bomb.y);
      } else {
        bomb.x = nextX;
        bomb.y = nextY;
      }
    }

    // Sprout Landmine Proximity Trigger
    if (bomb.isSproutMine && bomb.sproutMineArmed) {
      for (const p of state.players) {
        if (!p.isAlive) continue;
        if (p.id === bomb.ownerId) continue;
        if (Math.hypot(p.x - bomb.x, p.y - bomb.y) < 0.65) {
          bomb.sproutMineArmed = false;
          bomb.timer = 0.05;
          sound.playWhistleStart();
          break;
        }
      }
    }

    // Bomb Fuse countdown
    if (!bomb.isHeld) {
      bomb.timer -= deltaTime;
      if (bomb.timer <= 0) {
        bomb.x = Math.round(bomb.x);
        bomb.y = Math.round(bomb.y);
        state.bombs.splice(i, 1);
        detonateBomb(state, bomb);
      }
    }
  }

  // 4. Update Flames & Flame Collisions with Players
  const playersArr = state.players;
  const playersCount = playersArr.length;
  for (let i = state.flames.length - 1; i >= 0; i--) {
    const flame = state.flames[i];
    flame.timer -= deltaTime;
    if (flame.timer <= 0) {
      state.flames.splice(i, 1);
      continue;
    }

    for (let pi = 0; pi < playersCount; pi++) {
      const player = playersArr[pi];
      if (!player.isAlive || player.isInvulnerable) continue;

      const dx = player.x - flame.x;
      const dy = player.y - flame.y;
      if (dx * dx + dy * dy < 0.4225) {
        if (player.umbraWarp && (player.umbraWarp.phase === 'suck' || player.umbraWarp.phase === 'emerge')) {
          continue;
        }
        if (flame.isSpecialAbilityFlame && flame.sourceOwnerId === player.id) {
          if (flame.isMountFlame || player.character !== 'echo') {
            continue;
          }
        }
        if (player.isShieldedByAegis) {
          continue;
        }

        if (player.mount) {
          player.mount = null;
          player.isInvulnerable = true;
          player.invulnerableTimer = 1.8;
          sound.playMountDeath();
        } else if (player.hasHeart) {
          player.hasHeart = false;
          player.isInvulnerable = true;
          player.invulnerableTimer = 3.0;
          player.heartSaved = true;
          player.heartEffectTimer = 3.0;
          sound.playMountHit();
        } else {
          killPlayer(player);
        }
      }
    }
  }

  // 4.0. Update Volcanic Foundry Ground Volcanoes (Spit Bastion's Lava every 20s)
  if (state.roundState === 'active' && state.settings.theme === 'lava') {
    if (typeof state.volcanoEruptionTimer !== 'number') {
      state.volcanoEruptionTimer = 20.0;
    }
    if (!state.volcanoLavaShots) {
      state.volcanoLavaShots = [];
    }

    state.volcanoEruptionTimer -= deltaTime;
    if (state.volcanoEruptionTimer <= 0) {
      state.volcanoEruptionTimer = 20.0;

      const vCols = getCols(state);
      const vRows = getRows(state);
      const volcanoes = getLavaVolcanoPositions(vCols, vRows);

      const shuffledVolcanoes = [...volcanoes];
      for (let i = shuffledVolcanoes.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = shuffledVolcanoes[i];
        shuffledVolcanoes[i] = shuffledVolcanoes[j];
        shuffledVolcanoes[j] = tmp;
      }

      const preferredTargets: Array<{ x: number; z: number }> = [];
      const fallbackTargets: Array<{ x: number; z: number }> = [];
      for (let gy = 1; gy < vRows - 1; gy++) {
        for (let gx = 1; gx < vCols - 1; gx++) {
          const cell = state.grid[gy]?.[gx];
          if (!cell || cell.type === 'hard_block') continue;
          const alreadyHot =
            state.lavaHazards.some((h) => h.x === gx && h.y === gy) ||
            state.volcanoLavaShots.some((s) => s.targetX === gx && s.targetZ === gy);
          if (alreadyHot) continue;
          if (cell.type === 'empty') {
            preferredTargets.push({ x: gx, z: gy });
          } else {
            fallbackTargets.push({ x: gx, z: gy });
          }
        }
      }

      const pool = preferredTargets.length >= 3 ? preferredTargets : [...preferredTargets, ...fallbackTargets];
      const shotCount = Math.min(pool.length, Math.random() < 0.5 ? 2 : 3);
      if (shotCount > 0) {
        sound.playExplosion();
        for (let k = 0; k < shotCount; k++) {
          const tIdx = Math.floor(Math.random() * pool.length);
          const target = pool.splice(tIdx, 1)[0];
          const v = shuffledVolcanoes[k % shuffledVolcanoes.length];
          const flightDuration = 1.05 + k * 0.08;
          state.volcanoLavaShots.push({
            id: `vshot_${Date.now()}_${k}_${Math.random().toString(36).slice(2, 6)}`,
            startX: v.x,
            startY: v.craterY,
            startZ: v.z,
            targetX: target.x,
            targetZ: target.z,
            currentX: v.x,
            currentY: v.craterY,
            currentZ: v.z,
            timer: flightDuration,
            duration: flightDuration,
          });
        }
      }
    }
  }

  // Advance airborne volcano lava projectiles and spawn Bastion's 7s LavaHazard on impact
  if (state.volcanoLavaShots && state.volcanoLavaShots.length > 0) {
    for (let i = state.volcanoLavaShots.length - 1; i >= 0; i--) {
      const shot = state.volcanoLavaShots[i];
      shot.timer -= deltaTime;
      const t = Math.min(1.0, Math.max(0.0, 1.0 - shot.timer / Math.max(0.01, shot.duration)));
      shot.currentX = shot.startX + (shot.targetX - shot.startX) * t;
      shot.currentZ = shot.startZ + (shot.targetZ - shot.startZ) * t;
      shot.currentY = shot.startY * (1.0 - t) + 0.06 * t + Math.sin(t * Math.PI) * 3.8;

      if (shot.timer <= 0) {
        state.volcanoLavaShots.splice(i, 1);
        state.lavaHazards.push({
          id: `volc_lava_${shot.id}`,
          x: shot.targetX,
          y: shot.targetZ,
          timer: 7.0,
          ownerId: -1,
        });
      }
    }
  }

  // Update mount projectiles (Pakupaku homing/straight rocket with force-5 impact explosion)
  if (state.mountProjectiles && state.mountProjectiles.length > 0) {
    const cols = getCols(state);
    const rows = getRows(state);
    for (let i = state.mountProjectiles.length - 1; i >= 0; i--) {
      const proj = state.mountProjectiles[i];
      const prevX = proj.x;
      const prevY = proj.y;
      const step = proj.speed * deltaTime;
      proj.x += proj.dx * step;
      proj.y += proj.dy * step;
      proj.traveledDistance += step;

      const tx = Math.round(proj.x);
      const ty = Math.round(proj.y);

      let hitPlayer = false;
      for (let pi = 0; pi < playersCount; pi++) {
        const other = playersArr[pi];
        if (!other.isAlive || other.id === proj.ownerId) continue;
        if (other.umbraWarp && (other.umbraWarp.phase === 'suck' || other.umbraWarp.phase === 'emerge')) continue;
        if (Math.hypot(other.x - proj.x, other.y - proj.y) < 0.72) {
          hitPlayer = true;
          break;
        }
      }

      let impact = hitPlayer;
      let impactX = Math.max(1, Math.min(cols - 2, tx));
      let impactY = Math.max(1, Math.min(rows - 2, ty));

      if (!impact) {
        if (tx < 1 || tx > cols - 2 || ty < 1 || ty > rows - 2 || proj.traveledDistance >= proj.maxDistance) {
          impact = true;
          impactX = Math.max(1, Math.min(cols - 2, Math.round(prevX)));
          impactY = Math.max(1, Math.min(rows - 2, Math.round(prevY)));
          const fallbackCell = state.grid[impactY]?.[impactX];
          if (fallbackCell?.type === 'hard_block') {
            impactX = Math.max(1, Math.min(cols - 2, impactX - Math.round(proj.dx)));
            impactY = Math.max(1, Math.min(rows - 2, impactY - Math.round(proj.dy)));
          }
        } else {
          const cell = state.grid[ty]?.[tx];
          if (cell && cell.type === 'soft_block') {
            impact = true;
            cell.type = 'empty';
            state.destroyedBlocks.push({ x: tx, y: ty, timer: 0.5 });
            impactX = tx;
            impactY = ty;
          } else if (cell && cell.type === 'hard_block') {
            impact = true;
            impactX = Math.max(1, Math.min(cols - 2, Math.round(prevX)));
            impactY = Math.max(1, Math.min(rows - 2, Math.round(prevY)));
            if (state.grid[impactY]?.[impactX]?.type === 'hard_block') {
              impactX = Math.max(1, Math.min(cols - 2, tx - Math.round(proj.dx)));
              impactY = Math.max(1, Math.min(rows - 2, ty - Math.round(proj.dy)));
            }
          }
        }
      }

      if (impact) {
        state.mountProjectiles.splice(i, 1);
        detonateBomb(state, {
          id: proj.id,
          x: impactX,
          y: impactY,
          ownerId: -1,
          fireRadius: proj.explodeRadius || 5,
          timer: 0,
          isMoving: false,
          moveDirection: 'none',
          moveSpeed: 0,
          pierce: false,
          colorHex: '#f97316',
          sourceAbilityOwnerId: proj.ownerId,
          sourceAbilityType: 'pakupaku_missile',
        });
      }
    }
  }

  // Update mount effects (Solleon sonic roar, Borealis frost breath, Bazooka beam, Umbra black holes)
  if (state.mountEffects && state.mountEffects.length > 0) {
    const cols = getCols(state);
    const rows = getRows(state);
    for (let i = state.mountEffects.length - 1; i >= 0; i--) {
      const eff = state.mountEffects[i];
      eff.timer += deltaTime;
      if (eff.timer >= eff.duration) {
        state.mountEffects.splice(i, 1);
        continue;
      }

      if (eff.type === 'solleon_roar') {
        eff.radius += deltaTime * 6.2;
        const fdx = eff.dx ?? 0;
        const fdy = eff.dy ?? 1;
        state.players.forEach((other) => {
          if (!other.isAlive || other.id === eff.ownerId) return;
          if (other.umbraWarp && (other.umbraWarp.phase === 'suck' || other.umbraWarp.phase === 'emerge')) return;
          const ox = other.x - eff.x;
          const oy = other.y - eff.y;
          const dist = Math.hypot(ox, oy);
          const forwardDot = dist > 0.01 ? (ox / dist) * fdx + (oy / dist) * fdy : 1;
          if ((forwardDot > 0.25 || dist < 1.1) && dist <= eff.radius && dist > eff.radius - 1.1) {
            const pushAngle = Math.atan2(oy || fdy, ox || fdx);
            const nextX = Math.max(1, Math.min(cols - 2, other.x + Math.cos(pushAngle) * 0.45));
            const nextY = Math.max(1, Math.min(rows - 2, other.y + Math.sin(pushAngle) * 0.45));
            const destCell = state.grid[Math.round(nextY)]?.[Math.round(nextX)];
            if (destCell && destCell.type !== 'hard_block' && destCell.type !== 'soft_block') {
              other.x = nextX;
              other.y = nextY;
            }
            other.stunTimer = Math.max(other.stunTimer, 0.8);
          }
        });
      } else if (eff.type === 'borealis_frost') {
        const fdx = eff.dx ?? 0;
        const fdy = eff.dy ?? 1;
        state.players.forEach((other) => {
          if (!other.isAlive || other.id === eff.ownerId) return;
          if (other.umbraWarp && (other.umbraWarp.phase === 'suck' || other.umbraWarp.phase === 'emerge')) return;
          const ox = other.x - eff.x;
          const oy = other.y - eff.y;
          const dist = Math.hypot(ox, oy);
          const forwardDot = dist > 0.01 ? (ox / dist) * fdx + (oy / dist) * fdy : 1;
          if (dist <= eff.radius && (forwardDot > 0.35 || dist <= 1.1)) {
            const wasFrozen = other.frozenTimer && other.frozenTimer > 0;
            other.frozenTimer = 4.0;
            other.isMoving = false;
            if (!wasFrozen) {
              sound.playMountHit();
            }
          }
        });
      }
    }
  }

  // 4a. Update Lava Hazards
  for (let i = state.lavaHazards.length - 1; i >= 0; i--) {
    const lava = state.lavaHazards[i];
    lava.timer -= deltaTime;
    if (lava.timer <= 0) {
      state.lavaHazards.splice(i, 1);
      continue;
    }

    for (let pi = 0; pi < playersCount; pi++) {
      const player = playersArr[pi];
      if (!player.isAlive || player.isInvulnerable || player.id === lava.ownerId) continue;
      const dx = player.x - lava.x;
      const dy = player.y - lava.y;
      if (dx * dx + dy * dy < 0.4225) {
        if (player.isShieldedByAegis) continue;
        if (player.mount) {
          player.mount = null;
          player.isInvulnerable = true;
          player.invulnerableTimer = 1.8;
          sound.playMountDeath();
        } else if (player.hasHeart) {
          player.hasHeart = false;
          player.isInvulnerable = true;
          player.invulnerableTimer = 3.0;
          player.heartSaved = true;
          player.heartEffectTimer = 3.0;
          sound.playMountHit();
        } else {
          killPlayer(player);
        }
      }
    }
  }

  // 4b. Update Shock Hazards
  for (let i = state.shockHazards.length - 1; i >= 0; i--) {
    const shock = state.shockHazards[i];
    shock.timer -= deltaTime;
    if (shock.timer <= 0) {
      state.shockHazards.splice(i, 1);
      continue;
    }

    for (let pi = 0; pi < playersCount; pi++) {
      const player = playersArr[pi];
      if (!player.isAlive || player.isInvulnerable || player.id === shock.ownerId) continue;
      const dx = player.x - shock.x;
      const dy = player.y - shock.y;
      if (dx * dx + dy * dy < 0.4225) {
        if (player.isShieldedByAegis) continue;
        if (player.mount) {
          player.mount = null;
          player.isInvulnerable = true;
          player.invulnerableTimer = 1.8;
          sound.playMountDeath();
        } else if (player.hasHeart) {
          player.hasHeart = false;
          player.isInvulnerable = true;
          player.invulnerableTimer = 3.0;
          player.heartSaved = true;
          player.heartEffectTimer = 3.0;
          sound.playMountHit();
        } else {
          killPlayer(player);
        }
      }
    }
  }

  // 4c. Update Laser Hazards
  for (let i = state.laserHazards.length - 1; i >= 0; i--) {
    const laser = state.laserHazards[i];
    laser.timer -= deltaTime;
    if (laser.timer <= 0) {
      state.laserHazards.splice(i, 1);
      continue;
    }

    for (let pi = 0; pi < playersCount; pi++) {
      const player = playersArr[pi];
      if (!player.isAlive || player.isInvulnerable || player.id === laser.ownerId) continue;
      const dx = player.x - laser.x;
      const dy = player.y - laser.y;
      if (dx * dx + dy * dy < 0.4225) {
        if (player.isShieldedByAegis) continue;
        if (player.mount) {
          player.mount = null;
          player.isInvulnerable = true;
          player.invulnerableTimer = 1.8;
          sound.playMountDeath();
        } else if (player.hasHeart) {
          player.hasHeart = false;
          player.isInvulnerable = true;
          player.invulnerableTimer = 3.0;
          player.heartSaved = true;
          player.heartEffectTimer = 3.0;
          sound.playMountHit();
        } else {
          killPlayer(player);
        }
      }
    }
  }

  // 4d. Update Meteor Strikes
  for (let i = state.meteorStrikes.length - 1; i >= 0; i--) {
    const m = state.meteorStrikes[i];
    m.timer -= deltaTime;
    m.currentZ = Math.max(0, (m.timer / m.duration) * 9.0);
    if (m.timer <= 0) {
      state.meteorStrikes.splice(i, 1);
      const meteorBomb: BombEntity = {
        id: m.id,
        x: m.targetX,
        y: m.targetY,
        ownerId: m.ownerId,
        fireRadius: 1,
        timer: 0,
        isMoving: false,
        moveDirection: 'none',
        moveSpeed: 0,
        pierce: false,
        colorHex: getCharacterBombColor('nova'),
        sourceAbilityOwnerId: m.ownerId,
        sourceAbilityType: 'nova_meteor_impact',
      };
      detonateBomb(state, meteorBomb);
    }
  }

  // 5. Update Destroyed Block Effects
  for (let i = state.destroyedBlocks.length - 1; i >= 0; i--) {
    state.destroyedBlocks[i].timer -= deltaTime;
    if (state.destroyedBlocks[i].timer <= 0) {
      state.destroyedBlocks.splice(i, 1);
    }
  }

  // 6. Update Players
  for (let pi = 0; pi < playersCount; pi++) {
    const player = playersArr[pi];
    if (player.isHopping && player.hopperJumpTimer !== undefined) {
      player.hopperJumpTimer -= deltaTime;
      if (player.hopperJumpTimer <= 0) {
        player.isHopping = false;
        player.x = player.hopperTargetX ?? player.x;
        player.y = player.hopperTargetY ?? player.y;
        sound.playBombKick();
      } else {
        const total = player.hopperDuration || 2.0;
        const elapsed = total - player.hopperJumpTimer;
        if (elapsed > 0.7) {
          const leapProgress = (elapsed - 0.7) / (total - 0.7);
          const startX = player.hopperStartX ?? player.x;
          const startY = player.hopperStartY ?? player.y;
          const targetX = player.hopperTargetX ?? player.x;
          const targetY = player.hopperTargetY ?? player.y;
          player.x = startX + (targetX - startX) * leapProgress;
          player.y = startY + (targetY - startY) * leapProgress;
        }
      }
    }

    if (player.clampHeldTarget) {
      if (!player.isAlive) {
        if (player.clampHeldTarget.type === 'player') {
          const hp = playersArr.find((p) => p.id === player.clampHeldTarget!.id);
          if (hp) hp.isHeldByClamp = null;
        } else {
          const hb = state.bombs.find((b) => b.id === player.clampHeldTarget!.id);
          if (hb) {
            hb.isHeld = false;
            hb.heldByPlayerId = null;
          }
        }
        player.clampHeldTarget = null;
        player.clampHoldTimer = 0;
      } else {
        player.clampHoldTimer = (player.clampHoldTimer ?? 5.0) - deltaTime;
        let fdx = 0;
        let fdy = 0;
        if (player.direction.includes('up')) fdy = -1;
        else if (player.direction.includes('down')) fdy = 1;
        if (player.direction.includes('left')) fdx = -1;
        else if (player.direction.includes('right')) fdx = 1;
        if (fdx === 0 && fdy === 0) fdy = 1;
        const flen = Math.hypot(fdx, fdy) || 1;
        const holdX = player.x + (fdx / flen) * 0.82;
        const holdY = player.y + (fdy / flen) * 0.82;

        const target = player.clampHeldTarget;
        if (target.type === 'player') {
          let heldPlayer: PlayerStats | undefined;
          for (let hi = 0; hi < playersCount; hi++) {
            if (playersArr[hi].id === target.id) {
              heldPlayer = playersArr[hi];
              break;
            }
          }
          if (heldPlayer && heldPlayer.isAlive) {
            heldPlayer.x = holdX;
            heldPlayer.y = holdY;
            heldPlayer.isMoving = false;
          } else {
            if (heldPlayer) heldPlayer.isHeldByClamp = null;
            player.clampHeldTarget = null;
          }
        } else if (target.type === 'bomb') {
          let heldBomb: BombEntity | undefined;
          for (let bi = 0; bi < state.bombs.length; bi++) {
            if (state.bombs[bi].id === target.id) {
              heldBomb = state.bombs[bi];
              break;
            }
          }
          if (heldBomb) {
            heldBomb.x = holdX;
            heldBomb.y = holdY;
            heldBomb.isHeld = true;
          } else {
            player.clampHeldTarget = null;
          }
        }

        if (player.clampHeldTarget && player.clampHoldTimer !== undefined && player.clampHoldTimer <= 0) {
          hurlClampTarget(state, player);
        }
      }
    }

    if (player.heldPlayerId != null) {
      const heldP = playersArr.find((p) => p.id === player.heldPlayerId);
      if (!player.isAlive || !heldP || !heldP.isAlive) {
        if (heldP) heldP.isHeldByGlove = null;
        player.heldPlayerId = null;
        player.heldPlayerTimer = 0;
      } else {
        player.heldPlayerTimer = (player.heldPlayerTimer ?? 1.0) - deltaTime;
        if (player.heldPlayerTimer <= 0) {
          player.heldPlayerId = null;
          player.heldPlayerTimer = 0;
          heldP.isHeldByGlove = null;
          heldP.x = Math.round(player.x);
          heldP.y = Math.round(player.y);
          heldP.isMoving = false;
          sound.playBombDrop();
        } else {
          heldP.x = player.x;
          heldP.y = player.y;
          heldP.isMoving = false;
        }
      }
    }

    if (player.clampGrabTimer && player.clampGrabTimer > 0) {
      player.clampGrabTimer -= deltaTime;
      if (player.clampGrabTimer < 0) player.clampGrabTimer = 0;
    }

    if (player.clampThrowTimer && player.clampThrowTimer > 0) {
      player.clampThrowTimer -= deltaTime;
      if (player.clampThrowTimer < 0) player.clampThrowTimer = 0;
    }

    if (player.clampThrownFlight) {
      player.clampThrownFlight.timer += deltaTime;
      const f = player.clampThrownFlight;
      const prog = Math.min(1.0, f.timer / f.duration);
      player.x = f.startX + (f.targetX - f.startX) * prog;
      player.y = f.startY + (f.targetY - f.startY) * prog;
      if (prog >= 1.0) {
        player.clampThrownFlight = null;
        player.x = f.targetX;
        player.y = f.targetY;
        sound.playBombKick();
      }
    }

    if (player.specialCooldown > 0) {
      player.specialCooldown -= deltaTime;
      if (player.specialCooldown < 0) player.specialCooldown = 0;
    }

    if (player.mountCooldown && player.mountCooldown > 0) {
      player.mountCooldown -= deltaTime;
      if (player.mountCooldown < 0) player.mountCooldown = 0;
    }

    if (player.mountAbilityAnimationTimer && player.mountAbilityAnimationTimer > 0) {
      player.mountAbilityAnimationTimer -= deltaTime;
      if (player.mountAbilityAnimationTimer < 0) player.mountAbilityAnimationTimer = 0;
    }

    if (player.mountJumpTimer && player.mountJumpTimer > 0) {
      player.mountJumpTimer -= deltaTime;
      if (player.mountJumpTimer < 0) player.mountJumpTimer = 0;
    }

    if (player.umbraWarp) {
      const warp = player.umbraWarp;
      warp.timer += deltaTime;
      if (warp.phase === 'suck') {
        player.x = warp.originX;
        player.y = warp.originY;
        player.isMoving = false;
        if (warp.timer >= warp.duration) {
          // Origin black hole vanishes in a level-3 explosion!
          detonateBomb(state, {
            id: `umbra_origin_blast_${Date.now()}_${player.id}`,
            x: warp.originX,
            y: warp.originY,
            ownerId: -1,
            fireRadius: 3,
            timer: 0,
            isMoving: false,
            moveDirection: 'none',
            moveSpeed: 0,
            pierce: false,
            colorHex: '#a855f7',
            sourceAbilityOwnerId: player.id,
            sourceAbilityType: 'umbra_blackhole',
          });
          player.x = warp.targetX;
          player.y = warp.targetY;
          warp.phase = 'emerge';
          warp.timer = 0;
          warp.duration = 1.0;
          if (!state.mountEffects) state.mountEffects = [];
          state.mountEffects.push({
            id: `umbra_bh_dest_${Date.now()}_${Math.random()}`,
            type: 'umbra_blackhole',
            ownerId: player.id,
            x: warp.targetX,
            y: warp.targetY,
            radius: 1.05,
            timer: 0,
            duration: 1.35,
            phase: 'emerge',
          });
        }
      } else if (warp.phase === 'emerge') {
        player.x = warp.targetX;
        player.y = warp.targetY;
        player.isMoving = false;
        if (warp.timer >= warp.duration) {
          warp.phase = 'fade';
          warp.timer = 0;
          warp.duration = 0.35;
        }
      } else if (warp.phase === 'fade') {
        if (warp.timer >= warp.duration) {
          player.umbraWarp = null;
        }
      }
    }

    if (player.frozenTimer && player.frozenTimer > 0) {
      player.frozenTimer -= deltaTime;
      if (player.frozenTimer < 0) player.frozenTimer = 0;
    }

    if (player.botBombCooldown > 0) {
      player.botBombCooldown -= deltaTime;
      if (player.botBombCooldown < 0) player.botBombCooldown = 0;
    }

    if (player.specialActiveTimer > 0) {
      player.specialActiveTimer -= deltaTime;
      if (player.specialActiveTimer <= 0) {
        player.hasTurboSpeed = false;
        player.isShieldedByAegis = false;
        player.echoCadenceActive = false;
        player.novaBuffActive = false;
      }
    }

    if (player.curseTransferCooldown && player.curseTransferCooldown > 0) {
      player.curseTransferCooldown -= deltaTime;
      if (player.curseTransferCooldown < 0) player.curseTransferCooldown = 0;
    }

    if (player.curseEffect !== 'none') {
      if (player.curseTimer > 0) {
        player.curseTimer -= deltaTime;
        if (player.curseTimer <= 0) {
          player.curseEffect = 'none';
          player.curseTimer = 0;
          player.diarrheaTimer = 0;
        }
      }

      if (player.curseEffect === 'diarrhea') {
        player.diarrheaTimer = (player.diarrheaTimer || 0) + deltaTime;
        if (player.diarrheaTimer >= 0.4) {
          player.diarrheaTimer = 0;
          tryPlaceBomb(state, player.id);
        }
      }
    }

    if (player.stunTimer > 0) {
      player.stunTimer -= deltaTime;
    }

    if (player.heartEffectTimer > 0) {
      player.heartEffectTimer -= deltaTime;
      if (player.heartEffectTimer <= 0) {
        player.heartSaved = false;
      }
    }

    if (player.isInvulnerable) {
      player.invulnerableTimer -= deltaTime;
      if (player.invulnerableTimer <= 0) {
        player.isInvulnerable = false;
      }
    }

    if (player.abilityCooldown > 0) {
      player.abilityCooldown -= deltaTime;
    }

    if (player.mountingTimer && player.mountingTimer > 0) {
      player.mountingTimer -= deltaTime;
      if (player.mountingTimer < 0) player.mountingTimer = 0;
    }

    if (player.punchAnimationTimer && player.punchAnimationTimer > 0) {
      player.punchAnimationTimer -= deltaTime;
      if (player.punchAnimationTimer < 0) player.punchAnimationTimer = 0;
    }

    if (player.punchedFlight) {
      player.punchedFlight.timer += deltaTime;
      const t = Math.min(1.0, player.punchedFlight.timer / player.punchedFlight.duration);
      player.x = player.punchedFlight.startX + (player.punchedFlight.targetX - player.punchedFlight.startX) * t;
      player.y = player.punchedFlight.startY + (player.punchedFlight.targetY - player.punchedFlight.startY) * t;
      if (t >= 1.0) {
        player.x = player.punchedFlight.targetX;
        player.y = player.punchedFlight.targetY;
        player.punchedFlight = null;
        sound.playBombDrop();
      }
    }

    if (!player.isAlive && player.deathTimer > 0) {
      player.deathTimer -= deltaTime;
    }

    if (state.isTestRoom && !player.isAlive && player.deathTimer <= 0) {
      player.isAlive = true;
      player.deathTimer = 0;
      player.isInvulnerable = true;
      player.invulnerableTimer = 1.5;
      player.stunTimer = 0;
      player.frozenTimer = 0;
      player.curseEffect = 'none';
      player.curseTimer = 0;
      player.diarrheaTimer = 0;
      player.mount = null;
      player.heldBomb = null;
      player.heldPlayerId = null;
      player.isHeldByGlove = null;
      player.clampHeldTarget = null;
      player.isHeldByClamp = null;
      player.clampThrownFlight = null;
      player.punchedFlight = null;
      player.isHopping = false;
      player.isElevatedOnBlock = false;
      player.umbraWarp = null;
      player.mountJumpTimer = 0;
      player.mountAbilityAnimationTimer = 0;
      player.clampGrabTimer = 0;
      player.clampThrowTimer = 0;
      player.x = player.spawnX ?? (player.isAi ? 7 : 2);
      player.y = player.spawnY ?? 7;
      player.direction = player.spawnDir ?? (player.isAi ? 'left' : 'right');
      player.isMoving = false;
    }
  }

  // 6a. Prune bomb overlappingPlayerIds in place
  for (let bi = 0; bi < state.bombs.length; bi++) {
    const b = state.bombs[bi];
    const overlap = b.overlappingPlayerIds;
    if (!overlap || overlap.length === 0) continue;
    for (let oi = overlap.length - 1; oi >= 0; oi--) {
      const pid = overlap[oi];
      let keep = false;
      for (let pi = 0; pi < playersArr.length; pi++) {
        const pl = playersArr[pi];
        if (pl.id === pid) {
          keep = pl.isAlive && isPlayerOverlappingBombAABB(pl.x, pl.y, b.x, b.y, 0.005);
          break;
        }
      }
      if (!keep) {
        overlap.splice(oi, 1);
      }
    }
  }

  // 6b. Check curse transfers between touching players
  checkCurseTransfers(state);

  // 8. Check Round Win Condition (disabled in endless Test Room)
  if (state.roundState === 'active' && !state.isTestRoom) {
    let aliveCount = 0;
    let soleSurvivor: PlayerStats | null = null;
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.isAlive) {
        aliveCount++;
        soleSurvivor = p;
        if (aliveCount > 1) break;
      }
    }
    if (aliveCount <= 1) {
      state.roundState = 'round_over';
      state.roundStateTimer = 3.0;
      sound.stopMusic();

      if (aliveCount === 1 && soleSurvivor) {
        state.winnerPlayerId = soleSurvivor.id;
        soleSurvivor.wins++;
        sound.playVictoryFanfare();

        if (soleSurvivor.wins >= state.settings.roundsToWin) {
          state.roundState = 'match_over';
        }
      } else {
        state.winnerPlayerId = null;
        sound.playPlayerDie();
      }
    }
  }
}
