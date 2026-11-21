import * as THREE from 'three';
import { GameState } from '../../game/logic';
import { ArenaTheme, PlayerStats } from '../../game/types';
import {
  createBombMesh,
  createVolcanoBombMesh,
  createSproutMineMesh,
  createShockBombMesh,
  createRubberBombMesh,
  createFlameMesh,
  createPowerUpMesh,
  createLavaHazardMesh,
  createShockHazardMesh,
  createLaserHazardMesh,
  createMeteorMesh,
  createVolcanoLavaShotMesh,
  createPakupakuMissileMesh,
  createSolleonRoarMesh,
  createBorealisFrostMesh,
  createBazookaBeamMesh,
  createUmbraBlackHoleMesh,
} from '../models';
import { isDynamicEntityShadowTheme, setEntityShadows } from './lightingManager';

export interface EntitySyncGroups {
  itemsGroup: THREE.Group;
  bombsGroup: THREE.Group;
  flamesGroup: THREE.Group;
  lavaHazardsGroup: THREE.Group;
  shockHazardsGroup: THREE.Group;
  laserHazardsGroup: THREE.Group;
  meteorsGroup: THREE.Group;
  volcanoShotsGroup: THREE.Group;
  mountProjectilesGroup: THREE.Group;
  mountEffectsGroup: THREE.Group;
}

export class EntitySyncSystem {
  private groups: EntitySyncGroups;

  private bombMeshes = new Map<string, THREE.Group>();
  private flameMeshes = new Map<string, THREE.Group>();
  private itemMeshes = new Map<number, THREE.Group>();
  private lavaHazardMeshes = new Map<string, THREE.Group>();
  private shockHazardMeshes = new Map<string, THREE.Group>();
  private laserHazardMeshes = new Map<string, THREE.Group>();
  private meteorMeshes = new Map<string, THREE.Group>();
  private volcanoShotMeshes = new Map<string, THREE.Group>();
  private mountProjectileMeshes = new Map<string, THREE.Group>();
  private mountEffectMeshes = new Map<string, THREE.Group>();

  private bombPools = new Map<string, THREE.Group[]>();
  private flamePools = new Map<string, THREE.Group[]>();
  private itemPools = new Map<string, THREE.Group[]>();
  private lavaHazardPool: THREE.Group[] = [];
  private shockHazardPool: THREE.Group[] = [];
  private laserHazardPool: THREE.Group[] = [];
  private meteorHazardPool: THREE.Group[] = [];
  private volcanoShotPool: THREE.Group[] = [];
  private mountProjectilePool: THREE.Group[] = [];
  private mountEffectPools = new Map<string, THREE.Group[]>();

  private reusableActiveItems = new Set<number>();
  private reusableActiveBombs = new Set<string>();
  private reusableActiveFlames = new Set<string>();
  private reusableActiveLava = new Set<string>();
  private reusableActiveShocks = new Set<string>();
  private reusableActiveLasers = new Set<string>();
  private reusableActiveMeteors = new Set<string>();
  private reusableActiveVolcanoShots = new Set<string>();
  private reusableActiveMountProjectiles = new Set<string>();
  private reusableActiveMountEffects = new Set<string>();

  constructor(groups: EntitySyncGroups) {
    this.groups = groups;
  }

  private getPooledMesh(
    poolMap: Map<string, THREE.Group[]>,
    key: string,
    factory: () => THREE.Group
  ): THREE.Group {
    let pool = poolMap.get(key);
    if (!pool) {
      pool = [];
      poolMap.set(key, pool);
    }
    if (pool.length > 0) {
      const mesh = pool.pop()!;
      mesh.visible = true;
      return mesh;
    }
    return factory();
  }

  private releaseToPool(
    poolMap: Map<string, THREE.Group[]>,
    key: string,
    mesh: THREE.Group,
    parentGroup: THREE.Group
  ): void {
    mesh.visible = false;
    parentGroup.remove(mesh);
    let pool = poolMap.get(key);
    if (!pool) {
      pool = [];
      poolMap.set(key, pool);
    }
    pool.push(mesh);
  }

  public preWarmPrimaryShaders(
    bombsGroup: THREE.Group,
    flamesGroup: THREE.Group,
    arenaMidX: number,
    arenaMidZ: number
  ): Array<{ poolMap: Map<string, THREE.Group[]>; key: string; mesh: THREE.Group; parent: THREE.Group }> {
    const warmGroups: Array<{
      poolMap: Map<string, THREE.Group[]>;
      key: string;
      mesh: THREE.Group;
      parent: THREE.Group;
    }> = [];

    if ((this.bombPools.get('standard')?.length || 0) === 0) {
      const b = createBombMesh();
      b.position.set(arenaMidX, -50, arenaMidZ);
      bombsGroup.add(b);
      warmGroups.push({ poolMap: this.bombPools, key: 'standard', mesh: b, parent: bombsGroup });
    }
    for (const fType of ['center', 'trail', 'tip'] as const) {
      const fKey = `${fType}_up_default`;
      if ((this.flamePools.get(fKey)?.length || 0) === 0) {
        const f = createFlameMesh(fType, 'up');
        f.position.set(arenaMidX, -50, arenaMidZ);
        flamesGroup.add(f);
        warmGroups.push({ poolMap: this.flamePools, key: fKey, mesh: f, parent: flamesGroup });
      }
    }
    return warmGroups;
  }

  public finishWarmup(
    warmGroups: Array<{
      poolMap: Map<string, THREE.Group[]>;
      key: string;
      mesh: THREE.Group;
      parent: THREE.Group;
    }>
  ): void {
    for (let wi = 0; wi < warmGroups.length; wi++) {
      const wg = warmGroups[wi];
      this.releaseToPool(wg.poolMap, wg.key, wg.mesh, wg.parent);
    }
  }

  public resetForRebuild(): void {
    for (const [, mesh] of this.bombMeshes.entries()) {
      this.groups.bombsGroup.remove(mesh);
    }
    this.bombMeshes.clear();

    for (const [, mesh] of this.flameMeshes.entries()) {
      this.groups.flamesGroup.remove(mesh);
    }
    this.flameMeshes.clear();

    for (const [, mesh] of this.itemMeshes.entries()) {
      this.groups.itemsGroup.remove(mesh);
    }
    this.itemMeshes.clear();

    for (const [, mesh] of this.lavaHazardMeshes.entries()) {
      this.groups.lavaHazardsGroup.remove(mesh);
      if (this.lavaHazardPool.length < 32) this.lavaHazardPool.push(mesh);
    }
    this.lavaHazardMeshes.clear();

    for (const [, mesh] of this.shockHazardMeshes.entries()) {
      this.groups.shockHazardsGroup.remove(mesh);
      if (this.shockHazardPool.length < 32) this.shockHazardPool.push(mesh);
    }
    this.shockHazardMeshes.clear();

    for (const [, mesh] of this.laserHazardMeshes.entries()) {
      this.groups.laserHazardsGroup.remove(mesh);
      if (this.laserHazardPool.length < 32) this.laserHazardPool.push(mesh);
    }
    this.laserHazardMeshes.clear();

    for (const [, mesh] of this.meteorMeshes.entries()) {
      this.groups.meteorsGroup.remove(mesh);
      if (this.meteorHazardPool.length < 32) this.meteorHazardPool.push(mesh);
    }
    this.meteorMeshes.clear();

    for (const [, mesh] of this.volcanoShotMeshes.entries()) {
      this.groups.volcanoShotsGroup.remove(mesh);
      if (this.volcanoShotPool.length < 24) this.volcanoShotPool.push(mesh);
    }
    this.volcanoShotMeshes.clear();

    for (const [, mesh] of this.mountProjectileMeshes.entries()) {
      this.groups.mountProjectilesGroup.remove(mesh);
      if (this.mountProjectilePool.length < 16) this.mountProjectilePool.push(mesh);
    }
    this.mountProjectileMeshes.clear();

    for (const [, mesh] of this.mountEffectMeshes.entries()) {
      this.groups.mountEffectsGroup.remove(mesh);
    }
    this.mountEffectMeshes.clear();
  }

  public syncAll(state: GameState, theme: ArenaTheme, time: number): void {
    this.syncItems(state, time);
    this.syncBombs(state, theme, time);
    this.syncFlames(state, time);
    this.syncLavaHazards(state);
    this.syncShockHazards(state, time);
    this.syncLaserHazards(state, time);
    this.syncMeteors(state, time);
    this.syncVolcanoShots(state, time);
    this.syncMountProjectiles(state, time);
    this.syncMountEffects(state, time);
  }

  private syncItems(state: GameState, time: number): void {
    this.reusableActiveItems.clear();
    const gRows = state.grid.length;
    const gCols = state.grid[0]?.length || 0;
    for (let y = 0; y < gRows; y++) {
      const row = state.grid[y];
      for (let x = 0; x < gCols; x++) {
        const cell = row[x];
        if (cell?.item) {
          const key = y * 64 + x;
          this.reusableActiveItems.add(key);

          let itemMesh = this.itemMeshes.get(key);
          if (!itemMesh) {
            itemMesh = this.getPooledMesh(this.itemPools, cell.item, () =>
              createPowerUpMesh(cell.item!)
            );
            itemMesh.userData.itemTypeKey = cell.item;
            this.groups.itemsGroup.add(itemMesh);
            this.itemMeshes.set(key, itemMesh);
          }
          const hoverY = 0.05 + Math.sin(time * 2.8 + x * 0.7 + y * 0.7) * 0.035;
          const hoverX = Math.sin(time * 1.8 + x * 0.5 + y * 0.5) * 0.025;

          if (cell.item === 'egg') {
            const eggPhase = (time + x * 0.43 + y * 0.67) % 2.0;
            if (eggPhase < 1.0) {
              const envelope = Math.sin(eggPhase * Math.PI);
              const shakePitch = Math.sin(time * 48) * 0.22 * envelope;
              const shakeRoll = Math.cos(time * 54) * 0.2 * envelope;
              const shakeBob = Math.abs(Math.sin(time * 38)) * 0.045 * envelope;
              itemMesh.rotation.set(shakePitch, 0, shakeRoll);
              itemMesh.position.set(x + hoverX, hoverY + shakeBob, y);
            } else {
              itemMesh.rotation.set(0, 0, 0);
              itemMesh.position.set(x + hoverX, hoverY, y);
            }
          } else {
            itemMesh.rotation.set(0, 0, 0);
            itemMesh.position.set(x + hoverX, hoverY, y);
          }
        }
      }
    }
    for (const [key, mesh] of this.itemMeshes.entries()) {
      if (!this.reusableActiveItems.has(key)) {
        const itemTypeKey = (mesh.userData.itemTypeKey as string) || 'speed_up';
        this.releaseToPool(this.itemPools, itemTypeKey, mesh, this.groups.itemsGroup);
        this.itemMeshes.delete(key);
      }
    }
  }

  private syncBombs(state: GameState, theme: ArenaTheme, time: number): void {
    const castShadows = isDynamicEntityShadowTheme(theme);
    this.reusableActiveBombs.clear();
    for (const bomb of state.bombs) {
      this.reusableActiveBombs.add(bomb.id);
      let bombMesh = this.bombMeshes.get(bomb.id);
      const bombTypeKey = bomb.isVolcanoBomb
        ? 'volcano'
        : bomb.isSproutMine
        ? 'sprout'
        : bomb.isElectricShockBomb
        ? 'shock'
        : bomb.isRubber
        ? 'rubber'
        : bomb.colorHex
        ? `standard_${bomb.colorHex}`
        : 'standard';

      if (!bombMesh) {
        bombMesh = this.getPooledMesh(this.bombPools, bombTypeKey, () => {
          if (bomb.isVolcanoBomb) return createVolcanoBombMesh();
          if (bomb.isSproutMine) return createSproutMineMesh();
          if (bomb.isElectricShockBomb) return createShockBombMesh();
          if (bomb.isRubber) return createRubberBombMesh();
          return createBombMesh(bomb.colorHex);
        });
        bombMesh.userData.bombTypeKey = bombTypeKey;
        if (!bombMesh.userData.bombParts) {
          bombMesh.userData.bombParts = {
            spark: bombMesh.getObjectByName('spark'),
            bombSphere: bombMesh.getObjectByName('bombSphere'),
            caldera: bombMesh.getObjectByName('caldera'),
            leaf1: bombMesh.getObjectByName('leaf1'),
            leaf2: bombMesh.getObjectByName('leaf2'),
            mineSensor: bombMesh.getObjectByName('mineSensor'),
            electricSparks:
              bombMesh.getObjectByName('electricSparks') || bombMesh.getObjectByName('shockSparks'),
            shockLines:
              bombMesh.getObjectByName('shockLines') || bombMesh.getObjectByName('shockArcs'),
            colossalRing: bombMesh.getObjectByName('colossalRing'),
            lightningAura: bombMesh.getObjectByName('lightningAura'),
            prismaticGlow: bombMesh.getObjectByName('prismaticGlow'),
          };
        }
        this.groups.bombsGroup.add(bombMesh);
        this.bombMeshes.set(bomb.id, bombMesh);
      }
      setEntityShadows(bombMesh, castShadows);

      if (bomb.isFlying && bomb.flyTimer !== undefined && bomb.flyDuration) {
        const t = Math.min(1.0, bomb.flyTimer / bomb.flyDuration);
        const startX = bomb.flyStartX ?? bomb.x;
        const startY = bomb.flyStartY ?? bomb.y;
        const targetX = bomb.flyTargetX ?? bomb.x;
        const targetY = bomb.flyTargetY ?? bomb.y;

        const sx = Math.round(startX);
        const sy = Math.round(startY);
        const tx = Math.round(targetX);
        const ty = Math.round(targetY);
        const startCell = state.grid[sy]?.[sx];
        const targetCell = state.grid[ty]?.[tx];
        const h0 =
          (bomb.flyBounceHops ?? 0) > 0 &&
          startCell &&
          (startCell.type === 'hard_block' || startCell.type === 'soft_block')
            ? 0.94
            : 0;
        const h1 =
          targetCell && (targetCell.type === 'hard_block' || targetCell.type === 'soft_block')
            ? 0.94
            : 0;

        const curX = startX + (targetX - startX) * t;
        const curZ = startY + (targetY - startY) * t;
        const arcPeak = bomb.flyArcHeight ?? 2.5;
        const curHeight = h0 * (1 - t) + h1 * t + Math.sin(t * Math.PI) * arcPeak;
        bombMesh.position.set(curX, curHeight, curZ);
      } else if (bomb.isHeld) {
        let holder: PlayerStats | undefined;
        for (let hi = 0; hi < state.players.length; hi++) {
          if (state.players[hi].id === bomb.heldByPlayerId) {
            holder = state.players[hi];
            break;
          }
        }
        if (holder) {
          const holderMountElev = holder.mount ? 0.84 : 0;
          const walkBob =
            holder.isMoving && !holder.mount ? Math.abs(Math.sin(time * 18)) * 0.06 : 0;
          if (holder.character === 'clamp' && holder.clampHeldTarget?.id === bomb.id) {
            let fdx = 0;
            let fdy = 0;
            if (holder.direction.includes('up')) fdy = -1;
            else if (holder.direction.includes('down')) fdy = 1;
            if (holder.direction.includes('left')) fdx = -1;
            else if (holder.direction.includes('right')) fdx = 1;
            if (fdx === 0 && fdy === 0) fdy = 1;
            const flen = Math.hypot(fdx, fdy) || 1;
            bombMesh.position.set(
              holder.x + (fdx / flen) * 0.82,
              holderMountElev + 0.96 + walkBob,
              holder.y + (fdy / flen) * 0.82
            );
          } else {
            bombMesh.position.set(holder.x, holderMountElev + 1.4 + walkBob, holder.y);
          }
        }
      } else {
        bombMesh.position.set(bomb.x, 0, bomb.y);
      }

      const bParts = bombMesh.userData.bombParts;
      const spark = bParts.spark as THREE.Object3D | undefined;
      if (spark) {
        spark.visible = true;
        spark.rotation.y = time * 20;
        spark.rotation.z = time * 15;
        const sparkPulse = 0.85 + Math.sin(time * 35) * 0.25;
        spark.scale.set(sparkPulse, sparkPulse, sparkPulse);
      }

      const bombSphere = bParts.bombSphere as THREE.Object3D | undefined;
      if (bomb.isRubber) {
        if (bomb.isFlying && bomb.flyTimer !== undefined && bomb.flyDuration) {
          const ft = Math.min(1.0, bomb.flyTimer / bomb.flyDuration);
          const wobble = Math.sin(ft * Math.PI * 6) * 0.28 * Math.sin(ft * Math.PI);
          const stretchY = 0.38 * (1.0 + Math.sin(ft * Math.PI) * 0.45 + wobble);
          const squishXZ = 0.38 * (1.0 - Math.sin(ft * Math.PI) * 0.22 - wobble * 0.5);
          if (bombSphere) bombSphere.scale.set(squishXZ, stretchY, squishXZ);
        } else if (bombSphere && !bomb.isHeld) {
          const jPulse = 1.0 + Math.sin(time * 12 + bomb.x * 2 + bomb.y * 2) * 0.08;
          bombSphere.scale.set(0.38 * jPulse, 0.38 * (2 - jPulse), 0.38 * jPulse);
        }
      } else if (bombSphere && !bomb.isHeld) {
        const isUrgent = bomb.timer < 0.8;
        const pulseSpeed = isUrgent ? 36 : 18;
        const pulseAmp = isUrgent ? 0.14 : 0.08;
        const pulse = 1.0 + Math.sin(time * pulseSpeed) * pulseAmp;
        bombSphere.scale.set(0.38 * pulse, 0.38 * (2 - pulse), 0.38 * pulse);
      }

      const caldera = bParts.caldera as THREE.Object3D | undefined;
      if (caldera) {
        const cPulse = 0.45 + Math.sin(time * 12) * 0.08;
        caldera.scale.set(1.0, cPulse, 1.0);
      }

      const leaf1 = bParts.leaf1 as THREE.Object3D | undefined;
      if (leaf1) leaf1.rotation.z = 0.65 + Math.sin(time * 6) * 0.12;
      const leaf2 = bParts.leaf2 as THREE.Object3D | undefined;
      if (leaf2) leaf2.rotation.z = -0.65 - Math.sin(time * 6) * 0.12;
      const sensor = bParts.mineSensor as THREE.Object3D | undefined;
      if (sensor) sensor.visible = Math.floor(time * 8) % 2 === 0;

      const electricSparks = bParts.electricSparks as THREE.Group | undefined;
      if (electricSparks) {
        electricSparks.rotation.y = time * 10;
      }
      const shockLines = bParts.shockLines as THREE.Object3D | undefined;
      if (shockLines) {
        shockLines.rotation.y = time * 24;
        shockLines.rotation.x = time * 14;
        shockLines.visible = Math.floor(time * 28) % 2 === 0;
      }

      const colossalRing = bParts.colossalRing as THREE.Object3D | undefined;
      if (colossalRing) {
        colossalRing.visible = !!bomb.isColossal;
        if (bomb.isColossal) {
          const ringPulse = 1.0 + Math.sin(time * 16) * 0.18;
          colossalRing.scale.set(ringPulse, ringPulse, ringPulse);
        }
      }

      const lightningAura = bParts.lightningAura as THREE.Object3D | undefined;
      if (lightningAura) {
        lightningAura.visible = !!bomb.isLightning && Math.floor(time * 24) % 2 === 0;
      }

      const prismaticGlow = bParts.prismaticGlow as THREE.Object3D | undefined;
      if (prismaticGlow) {
        prismaticGlow.visible = !!bomb.isPrismatic;
        if (bomb.isPrismatic) {
          prismaticGlow.rotation.y = time * 4;
          prismaticGlow.rotation.x = time * 3;
        }
      }
    }
    for (const [id, mesh] of this.bombMeshes.entries()) {
      if (!this.reusableActiveBombs.has(id)) {
        const bombTypeKey = (mesh.userData.bombTypeKey as string) || 'standard';
        this.releaseToPool(this.bombPools, bombTypeKey, mesh, this.groups.bombsGroup);
        this.bombMeshes.delete(id);
      }
    }
  }

  private syncFlames(state: GameState, time: number): void {
    this.reusableActiveFlames.clear();

    for (let i = 0; i < state.flames.length; i++) {
      const flame = state.flames[i];
      const flameState = flame.flameType || (flame.isCenter ? 'center' : 'trail');
      const flameTypeKey = `${flameState}_${flame.direction}_${flame.colorTheme || 'default'}`;
      const key = `${flame.x},${flame.y}_${flameState}_${flame.direction}`;
      this.reusableActiveFlames.add(key);

      let fMesh = this.flameMeshes.get(key);
      if (!fMesh) {
        fMesh = this.getPooledMesh(this.flamePools, flameTypeKey, () =>
          createFlameMesh(flameState, flame.direction, flame.colorTheme)
        );
        fMesh.userData.flameTypeKey = flameTypeKey;

        if (!fMesh.userData.parts) {
          const matTwinMap = new Map<THREE.Material, THREE.Material>();
          const parts: Array<{
            mesh: THREE.Mesh;
            mat?: THREE.Material;
            opaqueMat?: THREE.Material;
            transMat?: THREE.Material;
            isCore: boolean;
            isSpark: boolean;
            isShell: boolean;
            isRing: boolean;
            isTooth: boolean;
            isInnerTube: boolean;
            isAura: boolean;
            isFloorGlow: boolean;
          }> = [];
          fMesh.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              const m = child as THREE.Mesh;
              const isAura = m.name === 'flameAura';
              const isFloorGlow = m.name === 'floorGlow';
              const baseMat = m.material as THREE.Material | undefined;
              let opaqueMat: THREE.Material | undefined;
              let transMat: THREE.Material | undefined;
              if (baseMat && !isAura && !isFloorGlow) {
                opaqueMat = baseMat;
                transMat = matTwinMap.get(baseMat);
                if (!transMat) {
                  transMat = baseMat.clone();
                  transMat.transparent = true;
                  transMat.depthWrite = false;
                  matTwinMap.set(baseMat, transMat);
                }
              }
              parts.push({
                mesh: m,
                mat: baseMat,
                opaqueMat,
                transMat,
                isCore: m.name === 'flameCore',
                isSpark: m.name === 'sparkNucleus',
                isShell: m.name === 'blastShell',
                isRing: m.name === 'energyRing',
                isTooth: m.name === 'tooth',
                isInnerTube: m.name === 'innerTube',
                isAura,
                isFloorGlow,
              });
            }
          });
          fMesh.userData.parts = parts;
        }

        this.groups.flamesGroup.add(fMesh);
        this.flameMeshes.set(key, fMesh);
      }
      fMesh.position.set(flame.x, 0, flame.y);
      fMesh.rotation.y = 0;

      const age = 0.7 - flame.timer;
      const dist = flame.distance || 0;
      const propDelay = flame.staggerDelay !== undefined ? flame.staggerDelay : dist * 0.036;

      if (age < propDelay) {
        fMesh.visible = false;
      } else {
        fMesh.visible = true;
        const activeDuration = Math.max(0.1, 0.7 - propDelay);
        const t = Math.min(1.0, (age - propDelay) / activeDuration);

        let scale = 0;
        let opacity = 0;
        if (t < 0.16) {
          scale = 0.65 + (t / 0.16) * 0.4;
          opacity = 1.0;
        } else if (t < 0.74) {
          const pulse = Math.sin(time * 22 + dist * 0.7) * 0.035;
          scale = 1.05 + pulse;
          opacity = 1.0;
        } else {
          const shrinkT = (t - 0.74) / 0.26;
          scale = 1.05 - shrinkT * 1.05;
          opacity = 1.0 - shrinkT;
        }

        fMesh.scale.set(scale, scale, scale);

        const parts = fMesh.userData.parts;
        if (parts) {
          const isFading = opacity < 0.995;
          for (let pIdx = 0; pIdx < parts.length; pIdx++) {
            const p = parts[pIdx];
            if (p.mat) {
              if (p.isAura) {
                p.mat.opacity = opacity * 0.42;
              } else if (p.isFloorGlow) {
                p.mat.opacity = opacity * 0.55;
              } else if (p.opaqueMat && p.transMat) {
                const desiredMat = isFading ? p.transMat : p.opaqueMat;
                if (p.mesh.material !== desiredMat) {
                  p.mesh.material = desiredMat;
                }
                if (isFading) {
                  p.transMat.opacity = opacity;
                }
              }
            }
            if (p.isCore) {
              p.mesh.rotation.y = time * 7.5;
              p.mesh.rotation.x = time * 5.0;
              const corePulse = 1.0 + Math.sin(time * 24) * 0.18;
              p.mesh.scale.set(corePulse, corePulse, corePulse);
            } else if (p.isSpark) {
              p.mesh.rotation.y = -time * 9.0;
              p.mesh.rotation.z = time * 6.5;
            } else if (p.isShell) {
              const shellPulse = 1.0 + Math.sin(time * 26) * 0.06;
              p.mesh.scale.set(shellPulse, shellPulse, shellPulse);
            } else if (p.isRing) {
              const ringPulse = 1.0 + Math.sin(time * 26 + p.mesh.position.x * 5) * 0.14;
              p.mesh.scale.set(ringPulse, ringPulse, ringPulse);
            } else if (p.isTooth) {
              p.mesh.rotation.z = -0.16 + Math.sin(time * 28 + p.mesh.position.x * 4) * 0.12;
            } else if (p.isInnerTube) {
              const tubePulse = 1.0 + Math.sin(time * 22) * 0.08;
              p.mesh.scale.set(tubePulse, 1.0, tubePulse);
            }
          }
        }
      }
    }
    for (const [key, mesh] of this.flameMeshes.entries()) {
      if (!this.reusableActiveFlames.has(key)) {
        const flameTypeKey = (mesh.userData.flameTypeKey as string) || 'center_up_default';
        this.releaseToPool(this.flamePools, flameTypeKey, mesh, this.groups.flamesGroup);
        this.flameMeshes.delete(key);
      }
    }
  }

  private syncLavaHazards(state: GameState): void {
    this.reusableActiveLava.clear();
    for (const lava of state.lavaHazards) {
      this.reusableActiveLava.add(lava.id);
      let mesh = this.lavaHazardMeshes.get(lava.id);
      if (!mesh) {
        mesh = this.lavaHazardPool.pop() || createLavaHazardMesh();
        if (!mesh.userData.lavaParts) {
          const fluidBed = mesh.getObjectByName('lavaFluidBed') as THREE.Mesh | undefined;
          const opaqueBedMat = fluidBed?.material as THREE.MeshStandardMaterial | undefined;
          let transBedMat: THREE.MeshStandardMaterial | undefined;
          if (opaqueBedMat) {
            transBedMat = opaqueBedMat.clone();
            transBedMat.transparent = true;
          }
          mesh.userData.lavaParts = {
            fluidBed,
            opaqueBedMat,
            transBedMat,
            heatRing: mesh.getObjectByName('lavaHeatRing') as THREE.Mesh | undefined,
            lavaCore: mesh.getObjectByName('lavaCore') as THREE.Mesh | undefined,
            blisterGroup: mesh.getObjectByName('blisterGroup'),
          };
        }
        this.groups.lavaHazardsGroup.add(mesh);
        this.lavaHazardMeshes.set(lava.id, mesh);
      }

      const totalLifetime = 7.0;
      const progress = Math.max(0, Math.min(1.0, (totalLifetime - lava.timer) / totalLifetime));

      let verticalOffset = 0;
      let lifecycleScale = 1.0;
      let globalOpacity = 1.0;

      if (progress >= 0.8) {
        const vanishT = (progress - 0.8) / 0.2;
        verticalOffset = -vanishT * 0.14;
        lifecycleScale = Math.max(0.01, 1.0 - vanishT);
        globalOpacity = Math.max(0, 1.0 - vanishT);
      }

      mesh.position.set(lava.x, verticalOffset, lava.y);
      mesh.scale.set(lifecycleScale, lifecycleScale, lifecycleScale);

      const lParts = mesh.userData.lavaParts;
      const fluidBed = lParts.fluidBed as THREE.Mesh | undefined;
      if (fluidBed && lParts.opaqueBedMat && lParts.transBedMat) {
        const needTrans = globalOpacity < 0.995;
        const mat = (needTrans ? lParts.transBedMat : lParts.opaqueBedMat) as THREE.MeshStandardMaterial;
        if (fluidBed.material !== mat) {
          fluidBed.material = mat;
        }
        mat.opacity = globalOpacity;

        if (progress < 0.45) {
          mat.color.setHex(0xffffff);
          mat.emissive.setHex(0xff6218);
          mat.emissiveIntensity = 1.95 * (1.0 - progress * 0.45);
        } else if (progress < 0.8) {
          const coolT = (progress - 0.45) / 0.35;
          const r = 1.0 - coolT * (1.0 - 0.38);
          const g = 1.0 - coolT * (1.0 - 0.24);
          const b = 1.0 - coolT * (1.0 - 0.18);
          mat.color.setRGB(r, g, b);
          mat.emissive.setRGB(1.0 - coolT * 0.85, 0.35 * (1.0 - coolT), 0.08 * (1.0 - coolT));
          mat.emissiveIntensity = Math.max(0.05, 1.45 * (1.0 - coolT));
        } else {
          mat.color.setHex(0x2e1c14);
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      }

      const heatRing = lParts.heatRing as THREE.Mesh | undefined;
      if (heatRing && heatRing.material) {
        const mat = heatRing.material as THREE.Material;
        mat.opacity = progress < 0.45 ? (1.0 - progress / 0.45) * 0.45 * globalOpacity : 0;
      }

      const lavaCore = lParts.lavaCore as THREE.Mesh | undefined;
      if (lavaCore && lavaCore.material) {
        const mat = lavaCore.material as THREE.Material;
        mat.opacity = progress < 0.45 ? (1.0 - progress / 0.45) * 0.34 * globalOpacity : 0;
      }

      const blisterGroup = lParts.blisterGroup as THREE.Group | undefined;
      if (blisterGroup) {
        const bChildren = blisterGroup.children;
        const bHeightScale =
          progress < 0.45
            ? 0.42
            : progress < 0.8
            ? 0.42 - ((progress - 0.45) / 0.35) * 0.28
            : 0.14;
        for (let idx = 0; idx < bChildren.length; idx++) {
          const bChild = bChildren[idx];
          bChild.scale.set(1.0, bHeightScale, 1.0);
          bChild.visible = progress < 0.8 || globalOpacity > 0.05;
        }
      }
    }
    for (const [id, mesh] of this.lavaHazardMeshes.entries()) {
      if (!this.reusableActiveLava.has(id)) {
        this.groups.lavaHazardsGroup.remove(mesh);
        this.lavaHazardMeshes.delete(id);
        if (this.lavaHazardPool.length < 32) {
          this.lavaHazardPool.push(mesh);
        }
      }
    }
  }

  private syncShockHazards(state: GameState, time: number): void {
    this.reusableActiveShocks.clear();
    for (const shock of state.shockHazards) {
      this.reusableActiveShocks.add(shock.id);
      let mesh = this.shockHazardMeshes.get(shock.id);
      if (!mesh) {
        mesh = this.shockHazardPool.pop() || createShockHazardMesh();
        if (!mesh.userData.shockParts) {
          mesh.userData.shockParts = {
            lightningGroup: mesh.getObjectByName('lightningGroup'),
            sparkGroup: mesh.getObjectByName('sparkGroup'),
            groundLines: mesh.getObjectByName('groundLines'),
            groundRing: mesh.getObjectByName('groundRing'),
          };
        }
        this.groups.shockHazardsGroup.add(mesh);
        this.shockHazardMeshes.set(shock.id, mesh);
      }
      mesh.position.set(shock.x, 0, shock.y);

      const sParts = mesh.userData.shockParts;
      const lightningGroup = sParts.lightningGroup as THREE.Group | undefined;
      if (lightningGroup) {
        const bolts = lightningGroup.children;
        for (let idx = 0; idx < bolts.length; idx++) {
          const bolt = bolts[idx];
          bolt.visible = Math.floor(time * 36 + idx * 5) % 3 !== 0;
          bolt.rotation.y = time * 8 + idx;
        }
      }

      const sparkGroup = sParts.sparkGroup as THREE.Group | undefined;
      if (sparkGroup) {
        const sparks = sparkGroup.children;
        for (let si = 0; si < sparks.length; si++) {
          const spk = sparks[si];
          const uData = spk.userData;
          const bx = uData.baseX ?? 0;
          const by = uData.baseY ?? 0.2;
          const bz = uData.baseZ ?? 0;
          const ph = (uData.phase ?? si * 1.73) + time * 44;

          spk.position.x = bx + Math.sin(ph * 1.9) * 0.22;
          spk.position.y = Math.max(0.04, by + Math.cos(ph * 2.7) * 0.16);
          spk.position.z = bz + Math.sin(ph * 3.1) * 0.22;

          const scaleSnap = 1.15 + Math.sin(ph * 4.2) * 0.95;
          spk.scale.set(scaleSnap, scaleSnap * 1.55, scaleSnap);

          spk.rotation.x = ph * 1.4;
          spk.rotation.y = ph * 1.9;
          spk.rotation.z = ph * 1.1;

          spk.visible = Math.sin(ph * 5.1) > -0.65;
        }
      }

      const groundLines = sParts.groundLines as THREE.Object3D | undefined;
      if (groundLines) {
        groundLines.visible = Math.floor(time * 28) % 2 === 0;
      }

      const groundRing = sParts.groundRing as THREE.Object3D | undefined;
      if (groundRing) {
        const ringPulse = 0.9 + Math.sin(time * 24) * 0.15;
        groundRing.scale.set(ringPulse, ringPulse, 1);
      }
    }
    for (const [id, mesh] of this.shockHazardMeshes.entries()) {
      if (!this.reusableActiveShocks.has(id)) {
        this.groups.shockHazardsGroup.remove(mesh);
        this.shockHazardMeshes.delete(id);
        if (this.shockHazardPool.length < 32) {
          this.shockHazardPool.push(mesh);
        }
      }
    }
  }

  private syncLaserHazards(state: GameState, time: number): void {
    this.reusableActiveLasers.clear();
    for (const laser of state.laserHazards) {
      this.reusableActiveLasers.add(laser.id);
      let mesh = this.laserHazardMeshes.get(laser.id);
      if (!mesh) {
        mesh = this.laserHazardPool.pop() || createLaserHazardMesh();
        if (!mesh.userData.laserBeam) {
          mesh.userData.laserBeam = mesh.getObjectByName('laserBeam');
        }
        this.groups.laserHazardsGroup.add(mesh);
        this.laserHazardMeshes.set(laser.id, mesh);
      }
      mesh.position.set(laser.x, 0, laser.y);
      const beam = mesh.userData.laserBeam as THREE.Mesh | undefined;
      if (beam && beam.material) {
        (beam.material as THREE.Material).opacity = 0.5 + Math.sin(time * 20) * 0.28;
      }
    }
    for (const [id, mesh] of this.laserHazardMeshes.entries()) {
      if (!this.reusableActiveLasers.has(id)) {
        this.groups.laserHazardsGroup.remove(mesh);
        this.laserHazardMeshes.delete(id);
        if (this.laserHazardPool.length < 32) {
          this.laserHazardPool.push(mesh);
        }
      }
    }
  }

  private syncMeteors(state: GameState, time: number): void {
    this.reusableActiveMeteors.clear();
    for (const m of state.meteorStrikes) {
      this.reusableActiveMeteors.add(m.id);
      let mesh = this.meteorMeshes.get(m.id);
      if (!mesh) {
        mesh = this.meteorHazardPool.pop() || createMeteorMesh();
        if (!mesh.userData.meteorRock) {
          mesh.userData.meteorRock = mesh.getObjectByName('meteorRock');
        }
        this.groups.meteorsGroup.add(mesh);
        this.meteorMeshes.set(m.id, mesh);
      }
      mesh.position.set(m.targetX, m.currentZ, m.targetY);
      const rock = mesh.userData.meteorRock as THREE.Object3D | undefined;
      if (rock) {
        rock.rotation.x = time * 12;
        rock.rotation.y = time * 15;
      }
    }
    for (const [id, mesh] of this.meteorMeshes.entries()) {
      if (!this.reusableActiveMeteors.has(id)) {
        this.groups.meteorsGroup.remove(mesh);
        this.meteorMeshes.delete(id);
        if (this.meteorHazardPool.length < 32) {
          this.meteorHazardPool.push(mesh);
        }
      }
    }
  }

  private syncVolcanoShots(state: GameState, time: number): void {
    this.reusableActiveVolcanoShots.clear();
    if (state.volcanoLavaShots) {
      for (const shot of state.volcanoLavaShots) {
        this.reusableActiveVolcanoShots.add(shot.id);
        let mesh = this.volcanoShotMeshes.get(shot.id);
        if (!mesh) {
          mesh = this.volcanoShotPool.pop() || createVolcanoLavaShotMesh();
          if (!mesh.userData.vShotParts) {
            const glob = mesh.getObjectByName('lavaGlob') as THREE.Group | undefined;
            mesh.userData.vShotParts = {
              glob,
              corona: glob?.getObjectByName('lavaCorona') as THREE.Object3D | undefined,
              warning: mesh.getObjectByName('targetWarning') as THREE.Group | undefined,
            };
          }
          this.groups.volcanoShotsGroup.add(mesh);
          this.volcanoShotMeshes.set(shot.id, mesh);
        }

        const parts = mesh.userData.vShotParts;
        const glob = parts.glob as THREE.Group | undefined;
        if (glob) {
          glob.position.set(shot.currentX, shot.currentY, shot.currentZ);
          glob.rotation.x = time * 8.5;
          glob.rotation.y = time * 11.0;
          glob.scale.set(1, 1, 1);
        }
        const warning = parts.warning as THREE.Group | undefined;
        if (warning) {
          warning.position.set(shot.targetX, 0.025, shot.targetZ);
          const prog = Math.min(1, Math.max(0, 1 - shot.timer / Math.max(0.01, shot.duration)));
          const ringScale = 0.78 + prog * 0.32;
          warning.scale.set(ringScale, 1, ringScale);
        }
      }
    }
    for (const [id, mesh] of this.volcanoShotMeshes.entries()) {
      if (!this.reusableActiveVolcanoShots.has(id)) {
        this.groups.volcanoShotsGroup.remove(mesh);
        this.volcanoShotMeshes.delete(id);
        if (this.volcanoShotPool.length < 24) {
          this.volcanoShotPool.push(mesh);
        }
      }
    }
  }

  private syncMountProjectiles(state: GameState, time: number): void {
    this.reusableActiveMountProjectiles.clear();
    if (state.mountProjectiles) {
      for (const proj of state.mountProjectiles) {
        this.reusableActiveMountProjectiles.add(proj.id);
        let mesh = this.mountProjectileMeshes.get(proj.id);
        if (!mesh) {
          mesh = this.mountProjectilePool.pop() || createPakupakuMissileMesh();
          if (!mesh.userData.missileParts) {
            mesh.userData.missileParts = {
              flameOuter: mesh.getObjectByName('flameOuter'),
              flameInner: mesh.getObjectByName('flameInner'),
              flameCorona: mesh.getObjectByName('flameCorona'),
            };
          }
          this.groups.mountProjectilesGroup.add(mesh);
          this.mountProjectileMeshes.set(proj.id, mesh);
        }
        mesh.position.set(proj.x, proj.flightHeight ?? 0.99, proj.y);
        mesh.rotation.y = Math.atan2(proj.dx, proj.dy);
        mesh.rotation.z = time * 10;

        const mParts = mesh.userData.missileParts;
        const flicker = 0.85 + Math.sin(time * 48) * 0.25;
        if (mParts.flameOuter) {
          mParts.flameOuter.scale.set(1, flicker, 1);
        }
        if (mParts.flameInner) {
          mParts.flameInner.scale.set(1, 0.9 + Math.cos(time * 58) * 0.22, 1);
        }
        if (mParts.flameCorona) {
          const cp = 0.85 + Math.sin(time * 42) * 0.2;
          mParts.flameCorona.scale.set(cp, cp, cp * 1.5);
        }
      }
    }
    for (const [id, mesh] of this.mountProjectileMeshes.entries()) {
      if (!this.reusableActiveMountProjectiles.has(id)) {
        this.groups.mountProjectilesGroup.remove(mesh);
        this.mountProjectileMeshes.delete(id);
        if (this.mountProjectilePool.length < 16) {
          this.mountProjectilePool.push(mesh);
        }
      }
    }
  }

  private syncMountEffects(state: GameState, time: number): void {
    this.reusableActiveMountEffects.clear();
    if (state.mountEffects) {
      for (const eff of state.mountEffects) {
        this.reusableActiveMountEffects.add(eff.id);
        let mesh = this.mountEffectMeshes.get(eff.id);
        const effTypeKey = eff.type;
        if (!mesh) {
          mesh = this.getPooledMesh(this.mountEffectPools, effTypeKey, () => {
            if (eff.type === 'solleon_roar') return createSolleonRoarMesh();
            if (eff.type === 'borealis_frost') return createBorealisFrostMesh();
            if (eff.type === 'bazooka_beam') return createBazookaBeamMesh();
            return createUmbraBlackHoleMesh();
          });
          mesh.userData.effTypeKey = effTypeKey;
          this.groups.mountEffectsGroup.add(mesh);
          this.mountEffectMeshes.set(eff.id, mesh);
        }

        const tNorm = Math.min(1.0, Math.max(0.0, eff.timer / Math.max(0.01, eff.duration)));
        const yaw = eff.dx !== undefined && eff.dy !== undefined ? Math.atan2(eff.dx, eff.dy) : 0;

        if (eff.type === 'solleon_roar') {
          mesh.position.set(eff.x, 0.78, eff.y);
          mesh.rotation.set(0, yaw, 0);
          const scaleWave = 0.65 + tNorm * 3.1;
          mesh.scale.set(scaleWave, 1.0 + tNorm * 0.65, scaleWave);
          const fade = Math.max(0, 1.0 - Math.pow(tNorm, 1.4));
          for (let ci = 0; ci < mesh.children.length; ci++) {
            const wave = mesh.children[ci] as THREE.Mesh;
            if (wave.material) {
              (wave.material as THREE.MeshBasicMaterial).opacity = fade * (0.92 - ci * 0.14);
            }
          }
        } else if (eff.type === 'borealis_frost') {
          mesh.position.set(eff.x, 0.94, eff.y);
          mesh.rotation.set(0, yaw, 0);
          const mistGroup = mesh.getObjectByName('frostMistGroup');
          const shardGroup = mesh.getObjectByName('frostShardGroup');
          const expand = Math.min(1.0, tNorm * 1.6);
          const fade = tNorm > 0.65 ? Math.max(0, 1.0 - (tNorm - 0.65) / 0.35) : 1.0;
          if (mistGroup) {
            for (let mi = 0; mi < mistGroup.children.length; mi++) {
              const puff = mistGroup.children[mi] as THREE.Mesh;
              const u = puff.userData;
              puff.position.z = (u.baseZ ?? 1.0) * expand;
              puff.position.x = (u.baseX ?? 0) * expand + Math.sin(time * 16 + mi) * 0.08;
              puff.position.y = (u.baseY ?? 0) + Math.cos(time * 14 + mi) * 0.06;
              const s = (u.baseScale ?? 1.0) * (0.55 + expand * 0.75);
              puff.scale.setScalar(s);
              if (puff.material) {
                (puff.material as THREE.MeshBasicMaterial).opacity = 0.68 * fade;
              }
            }
          }
          if (shardGroup) {
            shardGroup.scale.set(0.65 + expand * 0.55, 0.65 + expand * 0.55, Math.max(0.2, expand));
            for (let si = 0; si < shardGroup.children.length; si++) {
              const sh = shardGroup.children[si] as THREE.Mesh;
              if (sh.material) {
                (sh.material as THREE.MeshBasicMaterial).opacity = 0.88 * fade;
              }
            }
          }
        } else if (eff.type === 'bazooka_beam') {
          mesh.position.set(eff.x, 0.64, eff.y);
          mesh.rotation.set(0, yaw, 0);
          const beamLen = eff.length ?? 6.0;
          const widthEnv = Math.sin(Math.min(1.0, tNorm) * Math.PI);
          mesh.scale.set(0.45 + widthEnv * 0.85, 0.45 + widthEnv * 0.85, beamLen);
          const outerBeam = mesh.getObjectByName('outerBeam') as THREE.Mesh | undefined;
          const coreBeam = mesh.getObjectByName('coreBeam') as THREE.Mesh | undefined;
          const muzzleRing = mesh.getObjectByName('muzzleRing') as THREE.Mesh | undefined;
          if (outerBeam?.material) (outerBeam.material as THREE.MeshBasicMaterial).opacity = 0.78 * widthEnv;
          if (coreBeam?.material) (coreBeam.material as THREE.MeshBasicMaterial).opacity = 0.96 * widthEnv;
          if (muzzleRing?.material) (muzzleRing.material as THREE.MeshBasicMaterial).opacity = 0.92 * widthEnv;
        } else if (eff.type === 'umbra_blackhole') {
          mesh.position.set(eff.x, 0.56, eff.y);
          let bhScale = 1.0;
          if (eff.phase === 'emerge') {
            if (eff.timer < 1.0) {
              const grow = Math.min(1.0, eff.timer / 0.25);
              bhScale = 0.15 + grow * 0.95 + Math.sin(time * 18) * 0.06;
            } else {
              // Destination black hole shrinks cleanly down to zero with NO explosion!
              const shrink = Math.min(1.0, (eff.timer - 1.0) / Math.max(0.05, eff.duration - 1.0));
              bhScale = Math.max(0.01, (1.0 - shrink) * 1.1);
            }
          } else {
            const grow = Math.min(1.0, eff.timer / 0.2);
            bhScale = 0.2 + grow * 0.95 + Math.sin(time * 24) * 0.07;
          }
          mesh.scale.setScalar(bhScale);

          const bhHalo = mesh.getObjectByName('bhHalo');
          const bhDisc = mesh.getObjectByName('bhDisc');
          const bhSparks = mesh.getObjectByName('bhSparks');
          if (bhHalo) bhHalo.rotation.z = time * 8;
          if (bhDisc) bhDisc.rotation.z = -time * 6;
          if (bhSparks) {
            for (let si = 0; si < bhSparks.children.length; si++) {
              const sp = bhSparks.children[si];
              const u = sp.userData;
              const a = (u.angle ?? 0) + time * (u.speed ?? 5);
              const r = (u.orbitR ?? 0.65) * (0.75 + Math.sin(time * 12 + si) * 0.25);
              sp.position.set(Math.cos(a) * r, (u.height ?? 0) + Math.sin(time * 14 + si) * 0.14, Math.sin(a) * r);
              sp.rotation.x = time * 10 + si;
              sp.rotation.y = time * 12 + si;
            }
          }
        }
      }
    }
    for (const [id, mesh] of this.mountEffectMeshes.entries()) {
      if (!this.reusableActiveMountEffects.has(id)) {
        const effTypeKey = (mesh.userData.effTypeKey as string) || 'umbra_blackhole';
        this.releaseToPool(this.mountEffectPools, effTypeKey, mesh, this.groups.mountEffectsGroup);
        this.mountEffectMeshes.delete(id);
      }
    }
  }
}
