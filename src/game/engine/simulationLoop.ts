import { getLavaVolcanoPositions, getCharacterBombColor } from '../constants';
import { BombEntity, PlayerStats } from '../types';
import { gameAudioEvents } from '../events/gameAudioEvents';
import {
  GameState,
  CARDINAL_DIRS,
  getCols,
  getRows,
  getOverlappingPlayerIds,
  isPlayerOverlappingBombAABB,
  setGridCellItem,
} from './types';
import { nextEngineId } from './engineHelpers';
import { getSpiralOrder } from './gridGenerator';
import { tryPlaceBomb, detonateBomb, resolveBombLandingTile } from './bombSystem';
import { scatterLostItems, checkCurseTransfers, dismountPlayer, killPlayer } from './movementSystem';
import {
  hurlClampTarget,
  executeVektorDash,
  firePakupakuMissile,
  fireBazookaBlast,
  fireSolleonRoar,
  fireBorealisFrost,
  fireMogumoguDrill,
} from './abilitySystem';
import { isStoryTileBlocked } from '../story/storyWorldGenerator';
import { dispatchStoryDamageToEntity } from '../story/storyCombatResolver';

const HEAD_RICOCHET_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
];

const _vulnerablePlayers: PlayerStats[] = [];
const _playerByIdMap = new Map<number, PlayerStats>();

function swapRemoveAt<T>(arr: T[], idx: number): void {
  const last = arr.length - 1;
  if (idx !== last) {
    arr[idx] = arr[last];
  }
  arr.pop();
}

function triggerAegisShieldBurst(state: GameState, player: PlayerStats) {
  const burstRadius = 2.25;
  const burstRadiusSq = burstRadius * burstRadius;

  for (let i = 0; i < state.players.length; i++) {
    const other = state.players[i];
    if (!other.isAlive || other.id === player.id) continue;
    if (other.umbraWarp && (other.umbraWarp.phase === 'suck' || other.umbraWarp.phase === 'emerge')) continue;
    if (other.isInvulnerable || other.isShieldedByAegis || (other.vektorDashTimer && other.vektorDashTimer > 0)) continue;

    const dx = other.x - player.x;
    const dy = other.y - player.y;
    if (dx * dx + dy * dy <= burstRadiusSq) {
      if (state.story) {
        dispatchStoryDamageToEntity(state, other, player.id, `aegis_${player.id}_${Math.floor((state.simTime ?? 0) * 10)}`);
      } else if (other.mount) {
        dismountPlayer(other);
        other.isInvulnerable = true;
        other.invulnerableTimer = 1.8;
        gameAudioEvents.playMountDeath();
      } else if (other.hasHeart) {
        other.hasHeart = false;
        other.isInvulnerable = true;
        other.invulnerableTimer = 3.0;
        other.heartSaved = true;
        other.heartEffectTimer = 3.0;
        gameAudioEvents.playMountHit();
      } else {
        killPlayer(other);
      }
    }
  }

  if (!state.mountEffects) state.mountEffects = [];
  state.mountEffects.push({
    id: nextEngineId('aegis_burst'),
    type: 'aegis_burst',
    ownerId: player.id,
    x: player.x,
    y: player.y,
    radius: burstRadius,
    timer: 0,
    duration: 0.58,
  });

  gameAudioEvents.playSpecialAbility('aegis');
  gameAudioEvents.playExplosion();
}

function findPlayerById(players: PlayerStats[], id: number): PlayerStats | undefined {
  const cached = _playerByIdMap.get(id);
  if (cached) return cached;
  for (let i = 0; i < players.length; i++) {
    if (players[i].id === id) return players[i];
  }
  return undefined;
}

function hasOtherGroundedBombAt(bombs: BombEntity[], excludeId: string, x: number, y: number): boolean {
  for (let i = 0; i < bombs.length; i++) {
    const b = bombs[i];
    if (
      !b.isFlying &&
      !b.isHeld &&
      b.id !== excludeId &&
      Math.round(b.x) === x &&
      Math.round(b.y) === y
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Main game simulation update step
 */
export function updateGame(state: GameState, deltaTime: number) {
  state.simTime = (state.simTime ?? 0) + deltaTime;
  _playerByIdMap.clear();
  for (let i = 0; i < state.players.length; i++) {
    _playerByIdMap.set(state.players[i].id, state.players[i]);
  }
  // READY... START countdown
  if (state.roundState === 'starting') {
    state.roundStateTimer -= deltaTime;
    if (state.roundStateTimer <= 0) {
      state.roundState = 'active';
      gameAudioEvents.playWhistleStart();
      gameAudioEvents.startMusic('battle');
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
      gameAudioEvents.playHurryUp();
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
        gameAudioEvents.stopMusic();
        if (aliveCount === 1 && survivor) {
          state.winnerPlayerId = survivor.id;
          survivor.wins++;
          gameAudioEvents.playVictoryFanfare();
          if (survivor.wins >= state.settings.roundsToWin) {
            state.roundState = 'match_over';
          }
        } else {
          state.winnerPlayerId = null;
          gameAudioEvents.playPlayerDie();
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
              setGridCellItem(state, fp.x, fp.y, null);
            }

            // Clear any non-flying bombs crushed on that tile
            for (let bi = state.bombs.length - 1; bi >= 0; bi--) {
              const b = state.bombs[bi];
              if (!b.isFlying && !b.isHeld && Math.round(b.x) === fp.x && Math.round(b.y) === fp.y) {
                const owner = findPlayerById(state.players, b.ownerId);
                if (owner) owner.activeBombs = Math.max(0, owner.activeBombs - 1);
                swapRemoveAt(state.bombs, bi);
              }
            }

            gameAudioEvents.playFallingBlockImpact();

            for (let pi = 0; pi < state.players.length; pi++) {
              const p = state.players[pi];
              if (p.isAlive) {
                const pdx = p.x - fp.x;
                const pdy = p.y - fp.y;
                if (pdx * pdx + pdy * pdy < 0.7225 || (Math.round(p.x) === fp.x && Math.round(p.y) === fp.y)) {
                  p.isInvulnerable = false;
                  p.isShieldedByAegis = false;
                  p.stunTimer = 0;
                  killPlayer(p);
                }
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
          if (hops === 0 && target.id === bomb.flyThrowerId) {
            const sdx = (bomb.flyStartX ?? rx) - rx;
            const sdy = (bomb.flyStartY ?? ry) - ry;
            if (sdx * sdx + sdy * sdy < 0.7225) {
              continue;
            }
          }
          const tdx = target.x - rx;
          const tdy = target.y - ry;
          if (tdx * tdx + tdy * tdy < 0.5184) {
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
          gameAudioEvents.playMountHit();
          bomb.flyLastHitPlayerId = headVictim.id;

          let fallbackX = rx;
          let fallbackY = ry;
          let hasFallback = false;
          let openCount = 0;
          let chosenX = rx;
          let chosenY = ry;

          for (let oi = 0; oi < HEAD_RICOCHET_OFFSETS.length; oi++) {
            const off = HEAD_RICOCHET_OFFSETS[oi];
            const tx = Math.max(1, Math.min(bCols - 2, rx + off[0]));
            const ty = Math.max(1, Math.min(bRows - 2, ry + off[1]));
            if (tx === rx && ty === ry) continue;
            if (!hasFallback) {
              fallbackX = tx;
              fallbackY = ty;
              hasFallback = true;
            }
            const gc = state.grid[ty]?.[tx];
            if (
              gc &&
              gc.type !== 'hard_block' &&
              gc.type !== 'soft_block' &&
              !hasOtherGroundedBombAt(state.bombs, bomb.id, tx, ty)
            ) {
              openCount++;
              // Reservoir sampling picks uniformly from valid open neighbors with zero allocation
              if (Math.floor(Math.random() * openCount) === 0) {
                chosenX = tx;
                chosenY = ty;
              }
            }
          }
          if (openCount === 0 && hasFallback) {
            chosenX = fallbackX;
            chosenY = fallbackY;
          }

          bomb.x = rx;
          bomb.y = ry;
          bomb.isFlying = true;
          bomb.flyStartX = headVictim.x;
          bomb.flyStartY = headVictim.y;
          bomb.flyTargetX = chosenX;
          bomb.flyTargetY = chosenY;
          bomb.flyDirX = Math.sign(chosenX - rx) || bomb.flyDirX || 0;
          bomb.flyDirY = Math.sign(chosenY - ry) || bomb.flyDirY || 1;
          bomb.flyArcHeight = 1.65;
          bomb.flyBounceHops = hops + 1;
          bomb.flyTimer = 0;
          bomb.flyDuration = 0.28;
          continue;
        }

        // B. If bomb landed on a pillar, soft block, or existing bomb -> bounce 1 block at a time in launch direction
        const cell = state.grid[ry]?.[rx];
        const isBlockedTile =
          !cell ||
          cell.type === 'hard_block' ||
          cell.type === 'soft_block' ||
          (state.story ? isStoryTileBlocked(state, rx, ry) : false);
        const hasOtherBomb = hasOtherGroundedBombAt(state.bombs, bomb.id, rx, ry);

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
          gameAudioEvents.playBombKick();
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

        gameAudioEvents.playBombKick();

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
        (state.story && isStoryTileBlocked(state, targetCellX, targetCellY)) ||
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
      for (let pi = 0; pi < state.players.length; pi++) {
        const p = state.players[pi];
        if (!p.isAlive || p.id === bomb.ownerId) continue;
        const dx = p.x - bomb.x;
        const dy = p.y - bomb.y;
        if (dx * dx + dy * dy < 0.4225) {
          bomb.sproutMineArmed = false;
          bomb.timer = 0.05;
          gameAudioEvents.playWhistleStart();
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
        swapRemoveAt(state.bombs, i);
        detonateBomb(state, bomb);
      }
    }
  }

  // 4. Update Flames & Flame Collisions with Players
  const playersArr = state.players;
  const playersCount = playersArr.length;
  const vulnPlayers = _vulnerablePlayers;
  vulnPlayers.length = 0;
  for (let pi = 0; pi < playersCount; pi++) {
    const p = playersArr[pi];
    if (p.isAlive && !p.isInvulnerable) {
      vulnPlayers.push(p);
    }
  }
  const vulnCount = vulnPlayers.length;

  for (let i = state.flames.length - 1; i >= 0; i--) {
    const flame = state.flames[i];
    flame.timer -= deltaTime;
    if (flame.timer <= 0) {
      swapRemoveAt(state.flames, i);
      continue;
    }

    for (let pi = 0; pi < vulnCount; pi++) {
      const player = vulnPlayers[pi];
      if (!player.isAlive || player.isInvulnerable) continue;

      const dx = player.x - flame.x;
      const dxSq = dx * dx;
      if (dxSq >= 0.4225) continue;
      const dy = player.y - flame.y;
      if (dxSq + dy * dy < 0.4225) {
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

        if (state.story) {
          dispatchStoryDamageToEntity(
            state,
            player,
            flame.bombOwnerId ?? flame.sourceOwnerId,
            flame.attackId
          );
        } else if (player.mount) {
          dismountPlayer(player);
          player.isInvulnerable = true;
          player.invulnerableTimer = 1.8;
          gameAudioEvents.playMountDeath();
        } else if (player.hasHeart) {
          player.hasHeart = false;
          player.isInvulnerable = true;
          player.invulnerableTimer = 3.0;
          player.heartSaved = true;
          player.heartEffectTimer = 3.0;
          gameAudioEvents.playMountHit();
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
          let alreadyHot = false;
          for (let hi = 0; hi < state.lavaHazards.length; hi++) {
            const h = state.lavaHazards[hi];
            if (h.x === gx && h.y === gy) {
              alreadyHot = true;
              break;
            }
          }
          if (!alreadyHot) {
            for (let si = 0; si < state.volcanoLavaShots.length; si++) {
              const s = state.volcanoLavaShots[si];
              if (s.targetX === gx && s.targetZ === gy) {
                alreadyHot = true;
                break;
              }
            }
          }
          if (alreadyHot) continue;
          if (cell.type === 'empty') {
            preferredTargets.push({ x: gx, z: gy });
          } else {
            fallbackTargets.push({ x: gx, z: gy });
          }
        }
      }

      const pool = preferredTargets;
      if (pool.length < 3) {
        for (let fi = 0; fi < fallbackTargets.length; fi++) {
          pool.push(fallbackTargets[fi]);
        }
      }
      const shotCount = Math.min(pool.length, Math.random() < 0.5 ? 2 : 3);
      if (shotCount > 0) {
        gameAudioEvents.playExplosion();
        for (let k = 0; k < shotCount; k++) {
          const tIdx = Math.floor(Math.random() * pool.length);
          const target = pool[tIdx];
          swapRemoveAt(pool, tIdx);
          const v = shuffledVolcanoes[k % shuffledVolcanoes.length];
          const flightDuration = 1.05 + k * 0.08;
          state.volcanoLavaShots.push({
            id: nextEngineId('vshot'),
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
        swapRemoveAt(state.volcanoLavaShots, i);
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
        const pdx = other.x - proj.x;
        const pdy = other.y - proj.y;
        if (pdx * pdx + pdy * pdy < 0.5184) {
          hitPlayer = true;
          break;
        }
      }

      let impact = hitPlayer;
      let impactX = Math.max(1, Math.min(cols - 2, tx));
      let impactY = Math.max(1, Math.min(rows - 2, ty));

      if (!impact) {
        const isOpenStory = Boolean(state.story && !state.story.isShipInterior);
        const minEdge = isOpenStory ? 0 : 1;
        const maxColEdge = isOpenStory ? cols - 1 : cols - 2;
        const maxRowEdge = isOpenStory ? rows - 1 : rows - 2;

        if (tx < minEdge || tx > maxColEdge || ty < minEdge || ty > maxRowEdge || proj.traveledDistance >= proj.maxDistance) {
          impact = true;
          impactX = Math.max(minEdge, Math.min(maxColEdge, Math.round(prevX)));
          impactY = Math.max(minEdge, Math.min(maxRowEdge, Math.round(prevY)));
          const fallbackCell = state.grid[impactY]?.[impactX];
          if (fallbackCell?.type === 'hard_block') {
            impactX = Math.max(minEdge, Math.min(maxColEdge, impactX - Math.round(proj.dx)));
            impactY = Math.max(minEdge, Math.min(maxRowEdge, impactY - Math.round(proj.dy)));
          }
        } else {
          const cell = state.grid[ty]?.[tx];
          if (cell && cell.type === 'soft_block') {
            impact = true;
            cell.type = 'empty';
            state.destroyedBlocks.push({ x: tx, y: ty, timer: 0.5 });
            impactX = tx;
            impactY = ty;
          } else if (
            (cell && cell.type === 'hard_block') ||
            (state.story && isStoryTileBlocked(state, tx, ty))
          ) {
            impact = true;
            impactX = Math.max(minEdge, Math.min(maxColEdge, Math.round(prevX)));
            impactY = Math.max(minEdge, Math.min(maxRowEdge, Math.round(prevY)));
            if (state.grid[impactY]?.[impactX]?.type === 'hard_block') {
              impactX = Math.max(minEdge, Math.min(maxColEdge, tx - Math.round(proj.dx)));
              impactY = Math.max(minEdge, Math.min(maxRowEdge, ty - Math.round(proj.dy)));
            }
          }
        }
      }

      if (impact) {
        swapRemoveAt(state.mountProjectiles, i);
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
        swapRemoveAt(state.mountEffects, i);
        continue;
      }

      if (eff.type === 'solleon_roar') {
        eff.radius += deltaTime * 6.2;
        const fdx = eff.dx ?? 0;
        const fdy = eff.dy ?? 1;
        const maxRSq = eff.radius * eff.radius;
        for (let pi = 0; pi < playersCount; pi++) {
          const other = playersArr[pi];
          if (!other.isAlive || other.id === eff.ownerId) continue;
          if (other.umbraWarp && (other.umbraWarp.phase === 'suck' || other.umbraWarp.phase === 'emerge')) continue;
          const ox = other.x - eff.x;
          const oy = other.y - eff.y;
          const distSq = ox * ox + oy * oy;
          if (distSq > maxRSq) continue;
          const dist = Math.sqrt(distSq);
          const forwardDot = dist > 0.01 ? (ox / dist) * fdx + (oy / dist) * fdy : 1;
          if ((forwardDot > 0.25 || dist < 1.1) && dist > eff.radius - 1.1) {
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
        }
      } else if (eff.type === 'borealis_frost') {
        const fdx = eff.dx ?? 0;
        const fdy = eff.dy ?? 1;
        const maxRSq = eff.radius * eff.radius;
        for (let pi = 0; pi < playersCount; pi++) {
          const other = playersArr[pi];
          if (!other.isAlive || other.id === eff.ownerId) continue;
          if (other.umbraWarp && (other.umbraWarp.phase === 'suck' || other.umbraWarp.phase === 'emerge')) continue;
          const ox = other.x - eff.x;
          const oy = other.y - eff.y;
          const distSq = ox * ox + oy * oy;
          if (distSq > maxRSq) continue;
          const dist = Math.sqrt(distSq);
          const forwardDot = dist > 0.01 ? (ox / dist) * fdx + (oy / dist) * fdy : 1;
          if (forwardDot > 0.35 || dist <= 1.1) {
            const wasFrozen = other.frozenTimer && other.frozenTimer > 0;
            other.frozenTimer = 4.0;
            other.isMoving = false;
            if (!wasFrozen) {
              gameAudioEvents.playFrostFreeze();
            }
          }
        }
      }
    }
  }

  // 4a. Update Lava Hazards
  for (let i = state.lavaHazards.length - 1; i >= 0; i--) {
    const lava = state.lavaHazards[i];
    lava.timer -= deltaTime;
    if (lava.timer <= 0) {
      swapRemoveAt(state.lavaHazards, i);
      continue;
    }

    for (let pi = 0; pi < vulnCount; pi++) {
      const player = vulnPlayers[pi];
      if (!player.isAlive || player.isInvulnerable || player.id === lava.ownerId) continue;
      const dx = player.x - lava.x;
      const dxSq = dx * dx;
      if (dxSq >= 0.4225) continue;
      const dy = player.y - lava.y;
      if (dxSq + dy * dy < 0.4225) {
        if (player.isShieldedByAegis) continue;
        if (state.story) {
          dispatchStoryDamageToEntity(state, player, lava.ownerId === -1 ? undefined : lava.ownerId, lava.id);
        } else if (player.mount) {
          dismountPlayer(player);
          player.isInvulnerable = true;
          player.invulnerableTimer = 1.8;
          gameAudioEvents.playMountDeath();
        } else if (player.hasHeart) {
          player.hasHeart = false;
          player.isInvulnerable = true;
          player.invulnerableTimer = 3.0;
          player.heartSaved = true;
          player.heartEffectTimer = 3.0;
          gameAudioEvents.playMountHit();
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
      swapRemoveAt(state.shockHazards, i);
      continue;
    }

    for (let pi = 0; pi < vulnCount; pi++) {
      const player = vulnPlayers[pi];
      if (!player.isAlive || player.isInvulnerable || player.id === shock.ownerId) continue;
      const dx = player.x - shock.x;
      const dxSq = dx * dx;
      if (dxSq >= 0.4225) continue;
      const dy = player.y - shock.y;
      if (dxSq + dy * dy < 0.4225) {
        if (player.isShieldedByAegis) continue;
        if (state.story) {
          dispatchStoryDamageToEntity(state, player, shock.ownerId, shock.id);
        } else if (player.mount) {
          dismountPlayer(player);
          player.isInvulnerable = true;
          player.invulnerableTimer = 1.8;
          gameAudioEvents.playMountDeath();
        } else if (player.hasHeart) {
          player.hasHeart = false;
          player.isInvulnerable = true;
          player.invulnerableTimer = 3.0;
          player.heartSaved = true;
          player.heartEffectTimer = 3.0;
          gameAudioEvents.playMountHit();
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
      swapRemoveAt(state.laserHazards, i);
      continue;
    }

    for (let pi = 0; pi < vulnCount; pi++) {
      const player = vulnPlayers[pi];
      if (!player.isAlive || player.isInvulnerable || player.id === laser.ownerId) continue;
      const dx = player.x - laser.x;
      const dxSq = dx * dx;
      if (dxSq >= 0.4225) continue;
      const dy = player.y - laser.y;
      if (dxSq + dy * dy < 0.4225) {
        if (player.isShieldedByAegis) continue;
        if (state.story) {
          dispatchStoryDamageToEntity(state, player, laser.ownerId, laser.id);
        } else if (player.mount) {
          dismountPlayer(player);
          player.isInvulnerable = true;
          player.invulnerableTimer = 1.8;
          gameAudioEvents.playMountDeath();
        } else if (player.hasHeart) {
          player.hasHeart = false;
          player.isInvulnerable = true;
          player.invulnerableTimer = 3.0;
          player.heartSaved = true;
          player.heartEffectTimer = 3.0;
          gameAudioEvents.playMountHit();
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
      swapRemoveAt(state.meteorStrikes, i);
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
      swapRemoveAt(state.destroyedBlocks, i);
    }
  }

  // 6. Update Players
  for (let pi = 0; pi < playersCount; pi++) {
    const player = playersArr[pi];
    if (player.isHopping && player.hopperJumpTimer !== undefined) {
      player.hopperJumpTimer -= deltaTime;
      if (player.hopperJumpTimer <= 0) {
        player.isHopping = false;
        player.specialAimAngle = undefined;
        player.x = player.hopperTargetX ?? player.x;
        player.y = player.hopperTargetY ?? player.y;
        gameAudioEvents.playHopperLand();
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
          const hp = findPlayerById(playersArr, player.clampHeldTarget.id as number);
          if (hp) hp.isHeldByClamp = null;
        } else {
          for (let bi = 0; bi < state.bombs.length; bi++) {
            const hb = state.bombs[bi];
            if (hb.id === player.clampHeldTarget.id) {
              hb.isHeld = false;
              hb.heldByPlayerId = null;
              break;
            }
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
        const flen = fdx !== 0 && fdy !== 0 ? Math.SQRT2 : 1;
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
      const heldP = findPlayerById(playersArr, player.heldPlayerId);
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
          gameAudioEvents.playBombDrop();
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
        gameAudioEvents.playBombKick();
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

    if (player.pendingMountAttack) {
      const pa = player.pendingMountAttack;
      pa.timer += deltaTime;
      if (
        !player.isAlive ||
        player.stunTimer > 0 ||
        (player.frozenTimer && player.frozenTimer > 0) ||
        !player.mount ||
        player.isHeldByClamp != null ||
        player.isHeldByGlove != null ||
        player.umbraWarp
      ) {
        player.pendingMountAttack = null;
        player.mountAbilityAnimationTimer = 0;
      } else {
        player.isMoving = false;
        if (pa.timer >= pa.duration) {
          if (pa.mount === 'green_turtle') {
            firePakupakuMissile(state, player);
          } else if (pa.mount === 'red_flyer') {
            fireBazookaBlast(state, player);
          } else if (pa.mount === 'golden_lion') {
            fireSolleonRoar(state, player);
          } else if (pa.mount === 'frost_dragon') {
            fireBorealisFrost(state, player);
          } else if (pa.mount === 'pink_digger') {
            fireMogumoguDrill(state, player, pa.targetX, pa.targetY);
          }
          player.pendingMountAttack = null;
        }
      }
    }

    if (player.mountJumpTimer && player.mountJumpTimer > 0) {
      player.mountJumpTimer -= deltaTime;
      const dur = player.mountJumpDuration || 0.46;
      const prog = Math.min(1.0, Math.max(0, 1.0 - Math.max(0, player.mountJumpTimer) / dur));
      const moveProg = prog <= 0.24 ? 0 : Math.min(1.0, (prog - 0.24) / 0.66);
      if (player.mountJumpStartX !== undefined && player.mountJumpTargetX !== undefined) {
        player.x = player.mountJumpStartX + (player.mountJumpTargetX - player.mountJumpStartX) * moveProg;
      }
      if (player.mountJumpStartY !== undefined && player.mountJumpTargetY !== undefined) {
        player.y = player.mountJumpStartY + (player.mountJumpTargetY - player.mountJumpStartY) * moveProg;
      }
      if (moveProg >= 0.45 && player.mountJumpTargetElevated !== undefined) {
        player.isElevatedOnBlock = player.mountJumpTargetElevated;
      }
      player.isMoving = false;
      if (player.mountJumpTimer <= 0) {
        player.mountJumpTimer = 0;
        if (player.mountJumpTargetX !== undefined) player.x = player.mountJumpTargetX;
        if (player.mountJumpTargetY !== undefined) player.y = player.mountJumpTargetY;
        if (player.mountJumpTargetElevated !== undefined) {
          player.isElevatedOnBlock = player.mountJumpTargetElevated;
        }
        player.mountJumpStartX = undefined;
        player.mountJumpStartY = undefined;
        player.mountJumpTargetX = undefined;
        player.mountJumpTargetY = undefined;
        player.mountJumpTargetElevated = undefined;
      }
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
            id: nextEngineId('umbra_origin_blast'),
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
          gameAudioEvents.playExplosion();
          player.x = warp.targetX;
          player.y = warp.targetY;
          warp.phase = 'emerge';
          warp.timer = 0;
          warp.duration = 1.0;
          if (!state.mountEffects) state.mountEffects = [];
          state.mountEffects.push({
            id: nextEngineId('umbra_bh_dest'),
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

    if (player.vektorDashTimer && player.vektorDashTimer > 0) {
      player.vektorDashTimer -= deltaTime;
      if (player.vektorDashTimer < 0) player.vektorDashTimer = 0;
    }

    if (player.vektorPrepTimer && player.vektorPrepTimer > 0) {
      if (!player.isAlive) {
        player.vektorPrepTimer = 0;
      } else {
        player.vektorPrepTimer -= deltaTime;
        player.isMoving = false;
        if (player.vektorPrepTimer <= 0) {
          player.vektorPrepTimer = 0;
          if (state.roundState === 'active') {
            executeVektorDash(state, player);
          }
        }
      }
    }

    if (player.specialActiveTimer > 0) {
      const wasShieldedByAegis = player.isShieldedByAegis;
      player.specialActiveTimer -= deltaTime;
      if (player.specialActiveTimer <= 0) {
        player.specialActiveTimer = 0;
        player.hasTurboSpeed = false;
        player.isShieldedByAegis = false;
        player.echoCadenceActive = false;
        player.novaBuffActive = false;
        if (wasShieldedByAegis && player.isAlive && state.roundState === 'active') {
          triggerAegisShieldBurst(state, player);
        }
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
        gameAudioEvents.playBombDrop();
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
      dismountPlayer(player);
      player.heldBomb = null;
      player.heldPlayerId = null;
      player.isHeldByGlove = null;
      player.clampHeldTarget = null;
      player.isHeldByClamp = null;
      player.clampThrownFlight = null;
      player.punchedFlight = null;
      player.isHopping = false;
      player.clampGrabTimer = 0;
      player.clampThrowTimer = 0;
      player.isShieldedByAegis = false;
      player.specialActiveTimer = 0;
      player.vektorPrepTimer = 0;
      player.vektorDashTimer = 0;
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
      const pl = _playerByIdMap.get(overlap[oi]);
      const keep = pl ? pl.isAlive && isPlayerOverlappingBombAABB(pl.x, pl.y, b.x, b.y, 0.005) : false;
      if (!keep) {
        overlap.splice(oi, 1);
      }
    }
  }

  // 6b. Check curse transfers between touching players
  checkCurseTransfers(state);

  // 8. Check Round Win Condition (disabled in endless Test Room and open-world Story Mode)
  if (state.roundState === 'active' && !state.isTestRoom && !state.story) {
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
      gameAudioEvents.stopMusic();

      if (aliveCount === 1 && soleSurvivor) {
        state.winnerPlayerId = soleSurvivor.id;
        soleSurvivor.wins++;
        gameAudioEvents.playVictoryFanfare();

        if (soleSurvivor.wins >= state.settings.roundsToWin) {
          state.roundState = 'match_over';
        }
      } else {
        state.winnerPlayerId = null;
        gameAudioEvents.playPlayerDie();
      }
    }
  }
}
