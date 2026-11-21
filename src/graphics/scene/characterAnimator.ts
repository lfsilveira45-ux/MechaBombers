import * as THREE from 'three';
import { GameState } from '../../game/logic';
import { CHARACTERS } from '../../game/constants';
import { ArenaTheme, PlayerStats } from '../../game/types';
import {
  createBombermanMesh,
  setRobotVisorExpression,
  createMountMesh,
  animateMountMesh,
  getMountSeatConfig,
  createIceEncaseMesh,
} from '../models';
import { VisorExpression } from '../textureGenerator';
import { isDynamicEntityShadowTheme, setEntityShadows } from './lightingManager';
import { ParticleSystem } from './particleSystem';
import { VictorySystem } from './victorySystem';
import { disposeObjectSafely } from '../outlineUtils';

export function determinePlayerExpression(
  player: PlayerStats,
  state: GameState,
  time: number
): VisorExpression {
  if (!player.isAlive) {
    return 'defeated';
  }

  if (state.roundState === 'round_over' || state.roundState === 'match_over') {
    return player.id === state.winnerPlayerId ? 'victory' : 'crying';
  }

  if (player.stunTimer > 0) {
    return 'stunned';
  }

  if (player.curseEffect && player.curseEffect !== 'none' && player.curseEffect !== 'super_buff') {
    return 'cursed';
  }

  if (
    player.isShieldedByAegis ||
    player.hasTurboSpeed ||
    player.novaBuffActive ||
    player.specialActiveTimer > 0 ||
    player.specialPrepared ||
    player.isInvulnerable ||
    player.curseEffect === 'super_buff'
  ) {
    return 'special';
  }

  let isThreatenedByBomb = false;
  for (let bi = 0; bi < state.bombs.length; bi++) {
    const b = state.bombs[bi];
    const dx = Math.abs(b.x - player.x);
    const dy = Math.abs(b.y - player.y);
    if (dx <= 1.35 && dy <= 1.35 && b.timer <= 2.2) {
      isThreatenedByBomb = true;
      break;
    }
    if (dx < 0.65 && dy <= b.fireRadius && b.timer <= 1.8) {
      isThreatenedByBomb = true;
      break;
    }
    if (dy < 0.65 && dx <= b.fireRadius && b.timer <= 1.8) {
      isThreatenedByBomb = true;
      break;
    }
  }

  let isNearFlames = false;
  if (!isThreatenedByBomb) {
    for (let fi = 0; fi < state.flames.length; fi++) {
      const f = state.flames[fi];
      if (Math.hypot(f.x - player.x, f.y - player.y) <= 1.25) {
        isNearFlames = true;
        break;
      }
    }
  }

  if (isThreatenedByBomb || isNearFlames) {
    return 'danger';
  }

  const justPlantedBomb = time - player.lastBombPlacedTime < 0.85;
  if (player.heldBomb || justPlantedBomb) {
    return 'attacking';
  }

  if (player.mount) {
    return 'riding';
  }

  if (player.isMoving) {
    return 'moving';
  }

  const blinkCycle = (time + player.id * 1.37) % 3.8;
  if (blinkCycle < 0.16) {
    return 'blink';
  }

  return 'idle';
}

export class CharacterAnimator {
  private playersGroup: THREE.Group;
  private playerMeshes = new Map<number, THREE.Group>();
  private mountMeshes = new Map<number, THREE.Group>();
  private iceMeshes = new Map<number, THREE.Group>();
  private blockElevMap = new Map<number, number>();
  private mountedSmokeTriggered = new Set<number>();
  private deathFragmentsTriggered = new Set<number>();

  constructor(playersGroup: THREE.Group) {
    this.playersGroup = playersGroup;
  }

  public resetForRebuild(): void {
    for (const [, mesh] of this.playerMeshes.entries()) {
      this.playersGroup.remove(mesh);
    }
    this.playerMeshes.clear();

    for (const [, mesh] of this.mountMeshes.entries()) {
      this.playersGroup.remove(mesh);
    }
    this.mountMeshes.clear();

    for (const [, mesh] of this.iceMeshes.entries()) {
      this.playersGroup.remove(mesh);
      disposeObjectSafely(mesh);
    }
    this.iceMeshes.clear();
    this.blockElevMap.clear();

    this.mountedSmokeTriggered.clear();
    this.deathFragmentsTriggered.clear();
  }

  public sync(
    state: GameState,
    theme: ArenaTheme,
    isRoundFinished: boolean,
    deltaTime: number,
    time: number,
    particles: ParticleSystem,
    victory: VictorySystem
  ): void {
    const castShadows = isDynamicEntityShadowTheme(theme);

    for (const player of state.players) {
      let pMesh = this.playerMeshes.get(player.id);
      if (pMesh && pMesh.userData.charId !== player.character) {
        this.playersGroup.remove(pMesh);
        disposeObjectSafely(pMesh);
        this.playerMeshes.delete(player.id);
        pMesh = undefined;
      }
      if (!pMesh) {
        const charDef = CHARACTERS[player.character];
        pMesh = createBombermanMesh(charDef);
        pMesh.userData.charId = player.character;
        this.playersGroup.add(pMesh);
        this.playerMeshes.set(player.id, pMesh);
      }
      setEntityShadows(pMesh, castShadows);

      if (!pMesh.userData.cachedParts) {
        pMesh.userData.cachedParts = {
          head: pMesh.getObjectByName('head'),
          leftArm: pMesh.getObjectByName('leftArm'),
          rightArm: pMesh.getObjectByName('rightArm'),
          leftLeg: pMesh.getObjectByName('leftLeg'),
          rightLeg: pMesh.getObjectByName('rightLeg'),
          heartOutline: pMesh.getObjectByName('heartOutline'),
          floating2DHeart: pMesh.getObjectByName('floating2DHeart'),
          stunStars: pMesh.getObjectByName('stunStars'),
          aegisShield: pMesh.getObjectByName('aegisShield'),
          turboAura: pMesh.getObjectByName('turboAura'),
          novaRing: pMesh.getObjectByName('novaRing'),
          clampCrane: pMesh.getObjectByName('clamp_scorpion_crane'),
          clampClaw: pMesh.getObjectByName('clamp_claw'),
        };
        const meshList: THREE.Mesh[] = [];
        pMesh.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            meshList.push(child as THREE.Mesh);
          }
        });
        pMesh.userData.cachedMeshList = meshList;
      }

      const parts = pMesh.userData.cachedParts;
      const head = parts.head;
      const leftArm = parts.leftArm;
      const rightArm = parts.rightArm;
      const leftLeg = parts.leftLeg;
      const rightLeg = parts.rightLeg;
      const heartOutline = parts.heartOutline;
      const floating2DHeart = parts.floating2DHeart;
      const stunStars = parts.stunStars;
      const aegisShield = parts.aegisShield;
      const turboAura = parts.turboAura;
      const novaRing = parts.novaRing;
      const clampCrane = parts.clampCrane;
      const clampClaw = parts.clampClaw;

      let mMesh = this.mountMeshes.get(player.id);
      if (mMesh && player.mount && mMesh.userData.mountType !== player.mount) {
        this.playersGroup.remove(mMesh);
        disposeObjectSafely(mMesh);
        this.mountMeshes.delete(player.id);
        mMesh = undefined;
      }
      if (player.mount && !mMesh) {
        mMesh = createMountMesh(player.mount);
        mMesh.userData.mountType = player.mount;
        this.playersGroup.add(mMesh);
        this.mountMeshes.set(player.id, mMesh);
      } else if (!player.mount && mMesh) {
        this.playersGroup.remove(mMesh);
        disposeObjectSafely(mMesh);
        this.mountMeshes.delete(player.id);
        mMesh = undefined;
      }
      if (mMesh) {
        setEntityShadows(mMesh, castShadows);
      }

      if (!player.isAlive) {
        setRobotVisorExpression(pMesh, 'defeated');
        if (mMesh) mMesh.visible = false;
        const deadIce = this.iceMeshes.get(player.id);
        if (deadIce) deadIce.visible = false;
        this.blockElevMap.delete(player.id);

        if (player.deathTimer > 0) {
          pMesh.visible = true;

          if (!this.deathFragmentsTriggered.has(player.id)) {
            this.deathFragmentsTriggered.add(player.id);
            particles.spawnDeathFragments(player.x, player.y, player.character);
          }

          const deathProgress = Math.min(1.0, Math.max(0, (1.6 - player.deathTimer) / 1.6));
          pMesh.rotation.set(0, 0, 0);

          const elevation = 0.5 * Math.sin(Math.min(1.0, deathProgress * 1.5) * Math.PI * 0.5);
          pMesh.position.set(player.x, elevation, player.y);

          if (head) {
            head.position.y = 0.84 + deathProgress * 0.55;
            head.rotation.x = -deathProgress * 0.85;
          }
          if (leftArm) {
            leftArm.position.x = -0.32 - deathProgress * 0.48;
            leftArm.position.y = 0.56 + deathProgress * 0.28;
            leftArm.rotation.z = deathProgress * 1.25;
          }
          if (rightArm) {
            rightArm.position.x = 0.32 + deathProgress * 0.48;
            rightArm.position.y = 0.56 + deathProgress * 0.28;
            rightArm.rotation.z = -deathProgress * 1.25;
          }
          if (leftLeg) {
            leftLeg.position.x = -0.16 - deathProgress * 0.32;
            leftLeg.position.y = 0.34 - deathProgress * 0.28;
            leftLeg.rotation.z = deathProgress * 0.8;
          }
          if (rightLeg) {
            rightLeg.position.x = 0.16 + deathProgress * 0.32;
            rightLeg.position.y = 0.34 - deathProgress * 0.28;
            rightLeg.rotation.z = -deathProgress * 0.8;
          }

          const fade = Math.max(0, 1.0 - deathProgress * 1.25);
          const dissolveScale = Math.max(0.01, 1.0 - Math.pow(deathProgress, 1.8) * 0.9);
          pMesh.scale.set(dissolveScale, dissolveScale, dissolveScale);
          pMesh.userData.wasDissolving = true;

          const meshList: THREE.Mesh[] = pMesh.userData.cachedMeshList;
          if (meshList) {
            for (let mi = 0; mi < meshList.length; mi++) {
              const mesh = meshList[mi];
              const mat = mesh.material as THREE.Material & { userData?: Record<string, any> };
              if (!mat) continue;
              if (mesh.userData?.isOutline || mat.userData?.isSharedCache) {
                mesh.visible = false;
                continue;
              }
              if (mat.userData.origTransparent === undefined) {
                mat.userData.origTransparent = mat.transparent;
                mat.userData.origOpacity = mat.opacity;
              }
              mat.transparent = true;
              mat.opacity = fade * (mat.userData.origOpacity ?? 1.0);
            }
          }
        } else {
          pMesh.visible = false;
        }
        continue;
      } else {
        this.deathFragmentsTriggered.delete(player.id);
        pMesh.scale.set(1, 1, 1);
        if (head) {
          head.position.y = 0.84;
          head.rotation.x = 0;
        }
        if (leftArm) {
          leftArm.position.set(-0.32, 0.56, 0);
        }
        if (rightArm) {
          rightArm.position.set(0.32, 0.56, 0);
        }
        if (leftLeg) {
          leftLeg.position.set(-0.16, 0.34, 0);
        }
        if (rightLeg) {
          rightLeg.position.set(0.16, 0.34, 0);
        }
        if (pMesh.userData.wasDissolving) {
          pMesh.userData.wasDissolving = false;
          const meshList: THREE.Mesh[] = pMesh.userData.cachedMeshList;
          if (meshList) {
            for (let mi = 0; mi < meshList.length; mi++) {
              const mesh = meshList[mi];
              mesh.visible = true;
              const mat = mesh.material as THREE.Material & { userData?: Record<string, any> };
              if (!mat) continue;
              if (mesh.userData?.isOutline || mat.userData?.isSharedCache) continue;
              if (mat.userData.origTransparent !== undefined) {
                mat.transparent = mat.userData.origTransparent;
                mat.opacity = mat.userData.origOpacity ?? 1.0;
                mat.needsUpdate = true;
                delete mat.userData.origTransparent;
                delete mat.userData.origOpacity;
              } else {
                mat.opacity = 1.0;
              }
            }
          }
        }
      }

      if (isRoundFinished && state.winnerPlayerId === player.id) {
        if (mMesh) mMesh.visible = false;
        victory.updateCelebration(player, pMesh, state, deltaTime, time);
        continue;
      }

      pMesh.visible = true;

      const currentExpr = determinePlayerExpression(player, state, time);
      setRobotVisorExpression(pMesh, currentExpr);

      if (player.curseEffect && player.curseEffect !== 'none') {
        pMesh.userData.hasCurseGlow = true;
        const purpleIntensity = (Math.sin(time * 4) * 0.5 + 0.5) * 0.75;
        const meshList: THREE.Mesh[] = pMesh.userData.cachedMeshList;
        if (meshList) {
          for (let mi = 0; mi < meshList.length; mi++) {
            const mesh = meshList[mi];
            const mat = mesh.material as any;
            if (!mat || mesh.userData?.isOutline || mat.userData?.isSharedCache) continue;
            if (mat.emissive) {
              if (mat.userData.origEmissive === undefined) {
                mat.userData.origEmissive = mat.emissive.getHex();
              }
              mat.emissive.setHex(0xa855f7);
              mat.emissiveIntensity = purpleIntensity;
            }
          }
        }
      } else if (pMesh.userData.hasCurseGlow) {
        pMesh.userData.hasCurseGlow = false;
        const meshList: THREE.Mesh[] = pMesh.userData.cachedMeshList;
        if (meshList) {
          for (let mi = 0; mi < meshList.length; mi++) {
            const mesh = meshList[mi];
            const mat = mesh.material as any;
            if (!mat || mesh.userData?.isOutline || mat.userData?.isSharedCache) continue;
            if (mat.userData && mat.userData.origEmissive !== undefined) {
              mat.emissive.setHex(mat.userData.origEmissive);
              mat.emissiveIntensity = 1.0;
              delete mat.userData.origEmissive;
            }
          }
        }
      }

      if (player.isInvulnerable) {
        pMesh.visible = Math.floor(time * 16) % 2 === 0;
      } else if (player.curseEffect === 'blinking_invisible') {
        pMesh.visible = Math.floor(time * 10) % 3 === 0;
      }

      const isMounting = !!(player.mountingTimer && player.mountingTimer > 0);
      if (isMounting) {
        if (!this.mountedSmokeTriggered.has(player.id)) {
          this.mountedSmokeTriggered.add(player.id);
          particles.spawnMountSmokePoof(player.x, player.y);
        }
      } else {
        this.mountedSmokeTriggered.delete(player.id);
      }

      const targetBlockElev = player.mount === 'blue_raptor' && player.isElevatedOnBlock ? 0.92 : 0;
      const prevBlockElev = this.blockElevMap.get(player.id) ?? targetBlockElev;
      const curBlockElev = prevBlockElev + (targetBlockElev - prevBlockElev) * Math.min(1.0, deltaTime * 16);
      this.blockElevMap.set(player.id, curBlockElev);

      const jumpProgress =
        player.mount === 'blue_raptor' && player.mountJumpTimer && player.mountJumpTimer > 0
          ? Math.min(1.0, Math.max(0, 1.0 - player.mountJumpTimer / (player.mountJumpDuration || 0.46)))
          : undefined;
      const aobaJumpArc = jumpProgress !== undefined ? Math.sin(jumpProgress * Math.PI) * 1.15 : 0;
      const extraY = curBlockElev + aobaJumpArc;
      const heldLift = player.isHeldByClamp != null || player.isHeldByGlove != null ? 0.94 : 0;

      const seatCfg = player.mount ? getMountSeatConfig(player.mount) : null;
      const baseMountElev = seatCfg ? Math.max(0.18, seatCfg.pelvisWorldY - 0.29) : 0;
      let mountElev = baseMountElev + extraY + heldLift;

      if (isMounting) {
        const mountProgress = Math.min(1.0, (0.55 - player.mountingTimer!) / 0.55);
        const jumpArc = Math.sin(mountProgress * Math.PI) * 1.25;
        mountElev = baseMountElev * mountProgress + jumpArc + extraY + heldLift;
        pMesh.rotation.x = -Math.sin(mountProgress * Math.PI) * 0.45;
      } else if (player.isHopping && player.hopperJumpTimer !== undefined) {
        const elapsed = (player.hopperDuration || 2.0) - player.hopperJumpTimer;
        if (elapsed <= 0.7) {
          const bob = Math.sin(elapsed * 24);
          mountElev -= Math.abs(bob) * 0.16;
          pMesh.rotation.x = 0;
        } else {
          const t = (elapsed - 0.7) / 1.3;
          const leapArc = Math.sin(t * Math.PI) * 2.8;
          mountElev += leapArc;
          pMesh.rotation.x = -Math.sin(t * Math.PI) * 0.4;
        }
      } else if (player.clampThrownFlight) {
        const t = Math.min(
          1.0,
          player.clampThrownFlight.timer / player.clampThrownFlight.duration
        );
        const arc = Math.sin(t * Math.PI) * 2.4;
        mountElev += arc;
        pMesh.rotation.x = -t * Math.PI * 2;
      } else if (player.punchedFlight) {
        const t = Math.min(1.0, player.punchedFlight.timer / player.punchedFlight.duration);
        const arc = Math.sin(t * Math.PI) * 2.8;
        mountElev += arc;
        pMesh.rotation.x = -t * Math.PI * 2.4;
        pMesh.rotation.z = Math.sin(t * Math.PI * 2) * 0.45;
      } else {
        pMesh.rotation.x = 0;
        pMesh.rotation.z = 0;
      }

      let targetRot = 0;
      if (player.direction === 'down') targetRot = 0;
      else if (player.direction === 'up') targetRot = Math.PI;
      else if (player.direction === 'left') targetRot = -Math.PI / 2;
      else if (player.direction === 'right') targetRot = Math.PI / 2;
      else if (player.direction === 'down_right') targetRot = Math.PI / 4;
      else if (player.direction === 'down_left') targetRot = -Math.PI / 4;
      else if (player.direction === 'up_right') targetRot = (Math.PI * 3) / 4;
      else if (player.direction === 'up_left') targetRot = (-Math.PI * 3) / 4;

      const riderHoriz = seatCfg
        ? isMounting
          ? seatCfg.seatWorldZ * Math.min(1.0, (0.55 - player.mountingTimer!) / 0.55)
          : seatCfg.seatWorldZ
        : 0;
      pMesh.position.set(
        player.x + Math.sin(targetRot) * riderHoriz,
        mountElev,
        player.y + Math.cos(targetRot) * riderHoriz
      );
      pMesh.rotation.y = targetRot;

      if (player.heartEffectTimer > 0) {
        if (heartOutline) {
          heartOutline.visible = Math.floor(time * 14) % 2 === 0;
        }
        if (floating2DHeart) {
          floating2DHeart.visible = true;
          const rise = (3.0 - player.heartEffectTimer) * 0.45;
          floating2DHeart.position.set(0, 1.32 + rise, 0);
          const pulse = 0.9 + Math.sin(time * 12) * 0.15;
          floating2DHeart.scale.set(pulse, pulse, 1);
        }
      } else {
        if (heartOutline) heartOutline.visible = false;
        if (floating2DHeart) floating2DHeart.visible = false;
      }

      if (player.stunTimer > 0) {
        if (stunStars) {
          stunStars.visible = true;
          stunStars.rotation.y = time * 8;
        }
      } else if (stunStars) {
        stunStars.visible = false;
      }

      if (aegisShield) {
        aegisShield.visible = !!player.isShieldedByAegis;
        if (player.isShieldedByAegis) {
          aegisShield.rotation.y = time * 3.2;
          const sPulse = 1.0 + Math.sin(time * 12) * 0.08;
          aegisShield.scale.set(sPulse, sPulse, sPulse);
        }
      }

      if (turboAura) {
        turboAura.visible = !!player.hasTurboSpeed;
        if (player.hasTurboSpeed) {
          turboAura.rotation.z = time * 8;
          const tScale = 0.9 + Math.sin(time * 24) * 0.16;
          turboAura.scale.set(tScale, tScale, tScale);
        }
      }

      if (novaRing) {
        novaRing.visible = !!player.novaBuffActive;
        if (player.novaBuffActive) {
          novaRing.rotation.z = time * 5;
          const nScale = 1.0 + Math.sin(time * 15) * 0.22;
          novaRing.scale.set(nScale, nScale, nScale);
        }
      }

      if (leftArm) {
        leftArm.position.set(-0.32, 0.56, 0);
      }
      if (rightArm) {
        rightArm.position.set(0.32, 0.56, 0);
      }

      const walkCycle = Math.sin(time * 18);
      const walkBounce = Math.abs(Math.sin(time * 18)) * 0.06;

      // 1. LEGS (always walk when moving without mount, even while Clamp holds/grabs/throws or punching)
      if (player.punchedFlight) {
        if (leftLeg) {
          leftLeg.scale.set(1, 1, 1);
          leftLeg.rotation.set(0.65, 0, -0.35);
        }
        if (rightLeg) {
          rightLeg.scale.set(1, 1, 1);
          rightLeg.rotation.set(0.65, 0, 0.35);
        }
      } else if (player.isHopping && player.hopperJumpTimer !== undefined) {
        const elapsed = (player.hopperDuration || 2.0) - player.hopperJumpTimer;
        if (elapsed <= 0.7) {
          const bob = Math.sin(elapsed * 24);
          const squish = Math.max(0.45, 1.0 - Math.abs(bob) * 0.5);
          if (leftLeg) {
            leftLeg.scale.set(1, squish, 1);
            leftLeg.rotation.set(0, 0, 0);
          }
          if (rightLeg) {
            rightLeg.scale.set(1, squish, 1);
            rightLeg.rotation.set(0, 0, 0);
          }
        } else {
          const t = (elapsed - 0.7) / 1.3;
          const stretch = 1.0 + Math.sin(t * Math.PI) * 0.45;
          if (leftLeg) {
            leftLeg.scale.set(1, stretch, 1);
            leftLeg.rotation.set(0.35, 0, -0.1);
          }
          if (rightLeg) {
            rightLeg.scale.set(1, stretch, 1);
            rightLeg.rotation.set(0.35, 0, 0.1);
          }
        }
      } else if (isMounting) {
        if (leftLeg) {
          leftLeg.scale.set(1, 1, 1);
          leftLeg.rotation.set(0.45, 0, -0.15);
        }
        if (rightLeg) {
          rightLeg.scale.set(1, 1, 1);
          rightLeg.rotation.set(0.45, 0, 0.15);
        }
      } else if (player.isMoving && !player.mount) {
        pMesh.position.y = mountElev + walkBounce;
        if (leftLeg) {
          leftLeg.scale.set(1, 1, 1);
          leftLeg.rotation.set(walkCycle * 0.65, 0, 0);
        }
        if (rightLeg) {
          rightLeg.scale.set(1, 1, 1);
          rightLeg.rotation.set(-walkCycle * 0.65, 0, 0);
        }
      } else if (seatCfg) {
        if (leftLeg) {
          leftLeg.scale.set(1, 1, 1);
          leftLeg.rotation.set(-seatCfg.legPitch, 0, -seatCfg.legSplay);
        }
        if (rightLeg) {
          rightLeg.scale.set(1, 1, 1);
          rightLeg.rotation.set(-seatCfg.legPitch, 0, seatCfg.legSplay);
        }
      } else {
        if (leftLeg) {
          leftLeg.scale.set(1, 1, 1);
          leftLeg.rotation.set(0, 0, 0);
        }
        if (rightLeg) {
          rightLeg.scale.set(1, 1, 1);
          rightLeg.rotation.set(0, 0, 0);
        }
      }

      // 2. ARMS
      if (player.punchedFlight) {
        if (leftArm) leftArm.rotation.set(-1.85, 0, -0.4);
        if (rightArm) rightArm.rotation.set(-1.85, 0, 0.4);
      } else if (player.punchAnimationTimer && player.punchAnimationTimer > 0) {
        const pProgress = 1.0 - player.punchAnimationTimer / 0.35;
        const punchThrust = Math.sin(pProgress * Math.PI);
        if (rightArm) {
          rightArm.position.set(0.24, 0.56, punchThrust * 0.48);
          rightArm.rotation.set(-Math.PI * 0.5 - punchThrust * 0.15, 0, 0.1);
        }
        if (leftArm) {
          leftArm.rotation.set(0.35, 0, -0.3);
        }
        pMesh.rotation.y = targetRot + punchThrust * 0.28;
      } else if (player.heldBomb || player.heldPlayerId != null) {
        if (leftArm) {
          leftArm.position.set(-0.24, 0.66, 0.04);
          leftArm.rotation.set(-Math.PI * 0.9, 0.16, -0.24);
        }
        if (rightArm) {
          rightArm.position.set(0.24, 0.66, 0.04);
          rightArm.rotation.set(-Math.PI * 0.9, -0.16, 0.24);
        }
      } else if (player.isHopping && player.hopperJumpTimer !== undefined) {
        const elapsed = (player.hopperDuration || 2.0) - player.hopperJumpTimer;
        if (elapsed <= 0.7) {
          if (leftArm) leftArm.rotation.set(0.35, 0, -0.2);
          if (rightArm) rightArm.rotation.set(0.35, 0, 0.2);
        } else {
          if (leftArm) leftArm.rotation.set(-1.2, 0, -0.2);
          if (rightArm) rightArm.rotation.set(-1.2, 0, 0.2);
        }
      } else if (isMounting) {
        if (leftArm) leftArm.rotation.set(-0.75, 0, -0.2);
        if (rightArm) rightArm.rotation.set(-0.75, 0, 0.2);
      } else if (
        player.character === 'clamp' &&
        ((player.clampThrowTimer && player.clampThrowTimer > 0) ||
          (player.clampGrabTimer && player.clampGrabTimer > 0) ||
          player.clampHeldTarget)
      ) {
        if (player.clampThrowTimer && player.clampThrowTimer > 0) {
          const tProg = 1.0 - Math.min(1.0, player.clampThrowTimer / 0.42);
          const lunge = Math.sin(tProg * Math.PI);
          if (rightArm) rightArm.rotation.set(-0.95 - lunge * 0.55, 0, 0.28);
          if (leftArm) leftArm.rotation.set(0.35 * lunge, 0, -0.22);
        } else {
          if (rightArm) rightArm.rotation.set(-0.75, 0, 0.22);
          if (leftArm) leftArm.rotation.set(-0.42, 0, -0.18);
        }
      } else if (player.isMoving && !player.mount) {
        if (leftArm) leftArm.rotation.set(-walkCycle * 0.65, 0, 0);
        if (rightArm) rightArm.rotation.set(walkCycle * 0.65, 0, 0);
      } else if (seatCfg) {
        if (leftArm) leftArm.rotation.set(-0.6, 0, 0.16);
        if (rightArm) rightArm.rotation.set(-0.6, 0, -0.16);
      } else {
        if (leftArm) leftArm.rotation.set(0, 0, 0);
        if (rightArm) rightArm.rotation.set(0, 0, 0);
      }

      // 3. CLAMP SCORPION BACK CRANE & PINCER CLAW
      if (player.character === 'clamp') {
        if (!pMesh.userData.clampClaws) {
          pMesh.userData.clampClaws = [
            pMesh.getObjectByName('clawProng_0'),
            pMesh.getObjectByName('clawProng_1'),
            pMesh.getObjectByName('clawProng_2'),
          ];
        }
        const prongs = pMesh.userData.clampClaws as Array<THREE.Object3D | undefined>;
        let craneRotX = 0;
        let craneRotY = 0;
        let clawRotX = 0.55;
        let prongRotZ = 0.25 + Math.sin(time * 3.5) * 0.08;

        if (player.clampThrowTimer && player.clampThrowTimer > 0) {
          const tProg = 1.0 - Math.min(1.0, player.clampThrowTimer / 0.42);
          if (tProg < 0.28) {
            const wind = tProg / 0.28;
            craneRotX = 0.88 - wind * 1.22; // wind back to -0.34
            craneRotY = -0.18 * (1 - wind);
            clawRotX = 0.9 - wind * 0.5;
            prongRotZ = -0.16;
          } else if (tProg < 0.62) {
            const whip = (tProg - 0.28) / 0.34;
            craneRotX = -0.34 + whip * 1.62; // whip-slam forward to +1.28
            craneRotY = -0.22 * whip;
            clawRotX = 0.4 + whip * 0.65;
            prongRotZ = -0.16 + whip * 0.62; // release wide open
          } else {
            const rec = (tProg - 0.62) / 0.38;
            craneRotX = 1.28 * (1 - rec); // return smoothly to rest
            craneRotY = -0.22 * (1 - rec);
            clawRotX = 1.05 - rec * 0.5;
            prongRotZ = 0.46 - rec * 0.21;
          }
        } else if (player.clampGrabTimer && player.clampGrabTimer > 0) {
          const gProg = 1.0 - Math.min(1.0, player.clampGrabTimer / 0.32);
          const strike = Math.sin(Math.min(1, gProg * 1.45) * Math.PI * 0.5);
          const overshoot = Math.sin(gProg * Math.PI) * 0.22;
          craneRotX = strike * 0.88 + overshoot;
          craneRotY = -0.18 * strike;
          clawRotX = 0.55 + strike * 0.35;
          prongRotZ = gProg < 0.5 ? 0.42 : 0.42 - ((gProg - 0.5) / 0.5) * 0.58;
        } else if (player.clampHeldTarget) {
          craneRotX = 0.88 + Math.sin(time * 5.0) * 0.03;
          craneRotY = -0.18;
          clawRotX = 0.90;
          prongRotZ = -0.16;
        } else {
          craneRotX = Math.sin(time * (player.isMoving ? 10 : 2.8)) * 0.06;
          craneRotY = Math.sin(time * 2.2) * 0.04;
          clawRotX = 0.55;
        }

        if (clampCrane) {
          clampCrane.rotation.set(craneRotX, craneRotY, 0);
        }
        if (clampClaw) {
          clampClaw.rotation.set(clawRotX, -0.15, 0.10);
        }
        for (let p = 0; p < 3; p++) {
          const prong = prongs[p];
          if (prong) {
            prong.rotation.z =
              player.clampHeldTarget ||
              (player.clampGrabTimer && player.clampGrabTimer > 0) ||
              (player.clampThrowTimer && player.clampThrowTimer > 0)
                ? prongRotZ
                : 0.25 + Math.sin(time * 3.5 + p * 1.5) * 0.1;
          }
        }
      }

      // 4. MOUNT MESH POSITION & DEDICATED ABILITY ANIMATION
      if (mMesh) {
        mMesh.visible = player.isAlive;
        mMesh.position.set(player.x, extraY + heldLift, player.y);
        mMesh.rotation.y = targetRot;

        if (isMounting) {
          const mountProgress = Math.min(1.0, (0.55 - player.mountingTimer!) / 0.55);
          const popScale = Math.min(1.0, 0.2 + mountProgress * 1.8);
          mMesh.scale.setScalar(1.06 * popScale);
        } else {
          mMesh.scale.setScalar(1.06);
        }

        if (player.isMoving && !isMounting) {
          const mountBounce = Math.abs(Math.sin(time * 16)) * 0.1;
          mMesh.position.y = extraY + heldLift + mountBounce;
          pMesh.position.y = mountElev + mountBounce;
        } else if (!isMounting) {
          const idleBob = Math.sin(time * 3) * 0.02;
          mMesh.position.y = extraY + heldLift + idleBob;
          pMesh.position.y = mountElev + idleBob;
        }

        if (player.mount) {
          const attackActive = (player.mountAbilityAnimationTimer ?? 0) > 0;
          animateMountMesh(mMesh, player.mount, player.isMoving, time, {
            inGame: true,
            attackActive,
            jumpProgress,
          });
        }
      }

      // 5. UMBRA BLACK HOLE SUCK -> EMERGE -> FADE PORTAL ANIMATION
      if (player.umbraWarp) {
        const warp = player.umbraWarp;
        if (warp.phase === 'suck') {
          const suckP = Math.min(1.0, warp.timer / Math.max(0.01, warp.duration));
          const warpScale = Math.max(0.02, 1.0 - Math.pow(suckP, 1.35) * 0.98);
          const spin = suckP * Math.PI * 5.5;
          const lift = Math.sin(suckP * Math.PI * 0.5) * 0.42;
          pMesh.scale.setScalar(warpScale);
          pMesh.rotation.y = targetRot + spin;
          pMesh.position.y += lift;
          if (mMesh) {
            mMesh.scale.setScalar(1.06 * warpScale);
            mMesh.rotation.y = targetRot + spin;
            mMesh.position.y += lift;
          }
        } else if (warp.phase === 'emerge') {
          pMesh.visible = false;
          if (mMesh) mMesh.visible = false;
        } else if (warp.phase === 'fade') {
          const fadeP = Math.min(1.0, warp.timer / Math.max(0.01, warp.duration));
          const emergeScale = 0.35 + Math.sin(fadeP * Math.PI * 0.5) * 0.65;
          pMesh.scale.setScalar(emergeScale);
          if (mMesh) mMesh.scale.setScalar(1.06 * emergeScale);
        }
      }

      // 6. BOREALIS ICE CRYSTAL ENCASEMENT (WITH MELT ON EXPIRY)
      let iceMesh = this.iceMeshes.get(player.id);
      if (player.frozenTimer && player.frozenTimer > 0) {
        if (!iceMesh) {
          iceMesh = createIceEncaseMesh();
          this.playersGroup.add(iceMesh);
          this.iceMeshes.set(player.id, iceMesh);
        }
        iceMesh.visible = true;
        iceMesh.position.set(player.x, extraY + heldLift, player.y);
        const baseIceScale = player.mount ? 1.28 : 1.0;
        const meltRatio = player.frozenTimer < 0.85 ? Math.max(0.05, player.frozenTimer / 0.85) : 1.0;
        iceMesh.scale.set(
          baseIceScale * (0.65 + 0.35 * meltRatio),
          baseIceScale * meltRatio,
          baseIceScale * (0.65 + 0.35 * meltRatio)
        );
        iceMesh.traverse((child) => {
          const mat = (child as THREE.Mesh).material as THREE.MeshPhysicalMaterial | undefined;
          if (mat && typeof mat.opacity === 'number') {
            mat.opacity = 0.62 * meltRatio;
          }
        });
      } else if (iceMesh) {
        iceMesh.visible = false;
      }
    }
  }
}
