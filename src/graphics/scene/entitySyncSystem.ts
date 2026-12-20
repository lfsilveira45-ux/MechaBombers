import * as THREE from 'three';
import { GameState } from '../../game/logic';
import { getCharacterBombColor } from '../../game/constants';
import { ArenaTheme, CharacterId, PlayerStats, PowerUpType } from '../../game/types';
import {
  createBombMesh,
  createVolcanoBombMesh,
  createSproutMineMesh,
  createShockBombMesh,
  createRubberBombMesh,
  createNovaMissileBombMesh,
  createFlameMesh,
  getSharedFlameFadeMaterial,
  createPowerUpMesh,
  createLavaHazardMesh,
  getSharedLavaStepMaterials,
  createShockHazardMesh,
  createLaserHazardMesh,
  createConnectedLaserTrailMesh,
  getSharedLaserBeamMaterial,
  createMeteorMesh,
  getSharedMeteorOuterReticleMats,
  createVolcanoLavaShotMesh,
  createPakupakuMissileMesh,
  createSolleonRoarMesh,
  createBorealisFrostMesh,
  createBazookaBeamMesh,
  createUmbraBlackHoleMesh,
  createAegisBurstMesh,
  createDefenseTowerMesh,
  updateDefenseTowerVisuals,
} from '../models';
import { DefenseTowerDestructionManager } from '../models/defenseTowerDestruction';
import { isDynamicEntityShadowTheme, setEntityShadows } from './lightingManager';
import { disposeObjectSafely } from '../outlineUtils';

const ALL_POWERUP_TYPES: readonly PowerUpType[] = [
  'bomb_up',
  'fire_up',
  'speed_up',
  'full_fire',
  'bomb_kick',
  'bomb_throw',
  'punch',
  'heart',
  'egg',
  'remote_bomb',
  'pierce_bomb',
  'rubber_bomb',
  'vest',
  'skull',
];

const SPECIAL_FLAME_THEMES: readonly string[] = [
  'colossal_red',
  'prismatic',
  'electric_shock',
  'lightning_orange',
  'nova_core',
  '#e879f9',
];

interface FlamePartEntry {
  mesh: THREE.Mesh;
  opaqueMat?: THREE.Material;
  baseOpacity: number;
  isCore: boolean;
  isSpark: boolean;
  isShell: boolean;
  isRing: boolean;
  isTooth: boolean;
  isInnerTube: boolean;
}

interface WarmupToken {
  mapWarmsup: Array<{
    poolMap: Map<string, THREE.Group[]>;
    key: string;
    mesh: THREE.Group;
  }>;
  listWarmup: Array<{
    pool: THREE.Group[];
    mesh: THREE.Group;
    maxPool: number;
  }>;
  transWarmedFlameParts: FlamePartEntry[] | null;
  transWarmedLavaParts: { fluidBed?: THREE.Mesh; opaqueBedMat?: THREE.MeshStandardMaterial } | null;
}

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
  defenseTowersGroup?: THREE.Group;
}

const DEFENSE_TEAMS: readonly ('blue' | 'red')[] = ['blue', 'red'];

export class EntitySyncSystem {
  private groups: EntitySyncGroups;

  private bombMeshes = new Map<string, THREE.Group>();
  private flameMeshes = new Map<number, THREE.Group>();
  private itemMeshes = new Map<number, THREE.Group>();
  private blockedItemKeys = new Set<number>();
  private itemRevealReadyAt = new Map<number, number>();
  private itemRevealPopStart = new Map<number, number>();
  private lavaHazardMeshes = new Map<string, THREE.Group>();
  private shockHazardMeshes = new Map<string, THREE.Group>();
  private laserHazardMeshes = new Map<string, THREE.Group>();
  private connectedLaserTrailMeshes = new Map<string, THREE.Group>();
  private meteorMeshes = new Map<string, THREE.Group>();
  private volcanoShotMeshes = new Map<string, THREE.Group>();
  private mountProjectileMeshes = new Map<string, THREE.Group>();
  private mountEffectMeshes = new Map<string, THREE.Group>();
  private spawnWarningMeshes = new Map<string, THREE.Group>();
  private defenseTowerMeshes = new Map<string, THREE.Group>();
  private towerDestruction = new DefenseTowerDestructionManager();
  private triggeredTowerExplosions = new Set<string>();

  private bombPools = new Map<string, THREE.Group[]>();
  private flamePools = new Map<string, THREE.Group[]>();
  private itemPools = new Map<string, THREE.Group[]>();
  private lavaHazardPool: THREE.Group[] = [];
  private shockHazardPool: THREE.Group[] = [];
  private laserHazardPool: THREE.Group[] = [];
  private connectedLaserTrailPool: THREE.Group[] = [];
  private meteorHazardPool: THREE.Group[] = [];
  private volcanoShotPool: THREE.Group[] = [];
  private mountProjectilePool: THREE.Group[] = [];
  private mountEffectPools = new Map<string, THREE.Group[]>();
  private spawnWarningPool: THREE.Group[] = [];

  private playerByIdMap = new Map<number, PlayerStats>();
  private reusableActiveItems = new Set<number>();
  private reusableActiveBombs = new Set<string>();
  private reusableActiveFlames = new Set<number>();
  private reusableActiveLava = new Set<string>();
  private reusableActiveShocks = new Set<string>();
  private reusableActiveLasers = new Set<string>();
  private reusableActiveConnectedTrails = new Set<string>();
  private reusableActiveMeteors = new Set<string>();
  private reusableActiveVolcanoShots = new Set<string>();
  private reusableActiveMountProjectiles = new Set<string>();
  private reusableActiveMountEffects = new Set<string>();
  private reusableActiveSpawnWarnings = new Set<string>();

  private trailGroupMap = new Map<
    string,
    { startX: number; startY: number; endX: number; endY: number; maxTimer: number }
  >();
  private trailGroupEntryPool: Array<{
    startX: number;
    startY: number;
    endX: number;
    endY: number;
    maxTimer: number;
  }> = [];

  private readonly _instPos = new THREE.Vector3();
  private readonly _instEuler = new THREE.Euler();
  private readonly _instQuat = new THREE.Quaternion();
  private readonly _instScale = new THREE.Vector3();
  private readonly _instMat4 = new THREE.Matrix4();

  private lastItemCamX = NaN;
  private lastItemCamY = NaN;
  private lastItemCamZ = NaN;
  private itemCameraMoved = true;

  private readonly flameTypeKeyCache = new Map<string, string[]>();

  constructor(groups: EntitySyncGroups) {
    this.groups = groups;
  }

  private getFlameTypeKey(
    stateCode: number,
    dirCode: number,
    flameState: string,
    direction: string,
    colorTheme?: string
  ): string {
    const themeKey = colorTheme || 'default';
    let table = this.flameTypeKeyCache.get(themeKey);
    if (!table) {
      table = new Array<string>(12);
      this.flameTypeKeyCache.set(themeKey, table);
    }
    const idx = (stateCode << 2) | dirCode;
    let key = table[idx];
    if (!key) {
      key = `${flameState}_${direction}_${themeKey}`;
      table[idx] = key;
    }
    return key;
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
    maxPool = 36
  ): void {
    mesh.visible = false;
    mesh.parent?.remove(mesh);
    let pool = poolMap.get(key);
    if (!pool) {
      pool = [];
      poolMap.set(key, pool);
    }
    if (pool.length < maxPool) {
      pool.push(mesh);
    } else {
      disposeObjectSafely(mesh);
    }
  }

  private ensureFlameParts(fMesh: THREE.Group): FlamePartEntry[] {
    if (fMesh.userData.parts) {
      return fMesh.userData.parts as FlamePartEntry[];
    }
    const parts: FlamePartEntry[] = [];
    fMesh.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        const isAura = m.name === 'flameAura';
        const isFloorGlow = m.name === 'floorGlow';
        const opaqueMat = m.material as THREE.Material | undefined;
        const baseOpacity = isAura ? 0.42 : isFloorGlow ? 0.55 : 1.0;
        parts.push({
          mesh: m,
          opaqueMat,
          baseOpacity,
          isCore: m.name === 'flameCore',
          isSpark: m.name === 'sparkNucleus',
          isShell: m.name === 'blastShell',
          isRing: m.name === 'energyRing',
          isTooth: m.name === 'tooth',
          isInnerTube: m.name === 'innerTube',
        });
      }
    });
    fMesh.userData.parts = parts;
    return parts;
  }

  private ensureLavaParts(mesh: THREE.Group) {
    if (mesh.userData.lavaParts) return mesh.userData.lavaParts;
    const fluidBed = mesh.getObjectByName('lavaFluidBed') as THREE.Mesh | undefined;
    const blisterGroup = mesh.getObjectByName('blisterGroup');
    const blisterMeshes: THREE.Mesh[] = [];
    if (blisterGroup) {
      for (let i = 0; i < blisterGroup.children.length; i++) {
        const c = blisterGroup.children[i] as THREE.Mesh;
        if (c.isMesh) blisterMeshes.push(c);
      }
    }
    const parts = {
      fluidBed,
      heatRing: mesh.getObjectByName('lavaHeatRing') as THREE.Mesh | undefined,
      lavaCore: mesh.getObjectByName('lavaCore') as THREE.Mesh | undefined,
      blisterGroup,
      blisterMeshes,
    };
    mesh.userData.lavaParts = parts;
    return parts;
  }

  public preWarmPrimaryShaders(
    state: GameState,
    arenaMidX: number,
    arenaMidZ: number
  ): WarmupToken {
    const mapWarmsup: WarmupToken['mapWarmsup'] = [];
    const listWarmup: WarmupToken['listWarmup'] = [];
    let transWarmedFlameParts: FlamePartEntry[] | null = null;
    let transWarmedLavaParts: WarmupToken['transWarmedLavaParts'] = null;

    // 1. Bombs: standard + active players' color hexes + special bombs
    const warmBomb = (key: string, factory: () => THREE.Group) => {
      if ((this.bombPools.get(key)?.length || 0) === 0) {
        const b = factory();
        b.position.set(arenaMidX, -50, arenaMidZ);
        this.groups.bombsGroup.add(b);
        mapWarmsup.push({ poolMap: this.bombPools, key, mesh: b });
      }
    };
    warmBomb('standard', () => createBombMesh());
    warmBomb('volcano', () => createVolcanoBombMesh());
    warmBomb('sprout', () => createSproutMineMesh());
    warmBomb('shock', () => createShockBombMesh());
    warmBomb('rubber', () => createRubberBombMesh());
    warmBomb('nova_missile', () => createNovaMissileBombMesh());

    const playerColorSet = new Set<string>();
    const playerBombSet = new Map<CharacterId, string>();
    for (let i = 0; i < state.players.length; i++) {
      const charId = state.players[i].character;
      const colorHex = getCharacterBombColor(charId);
      playerColorSet.add(colorHex);
      if (!playerBombSet.has(charId)) {
        playerBombSet.set(charId, colorHex);
      }
    }
    for (const [charId, colorHex] of playerBombSet) {
      warmBomb(`standard_${charId}`, () => createBombMesh(colorHex, charId));
    }

    // 2. Flames: deduplicate shader warmup across active player colors & special archetypes
    const flameArchetypes: string[] = ['default', 'prismatic', 'nova_core'];
    for (const pc of playerColorSet) {
      flameArchetypes.push(pc);
    }
    for (let fi = 0; fi < flameArchetypes.length; fi++) {
      const fTheme = flameArchetypes[fi];
      const themeArg = fTheme === 'default' ? undefined : fTheme;
      const warmFlameKey = (fType: 'center' | 'trail' | 'tip', dir: 'up' | 'down' | 'left' | 'right') => {
        const fKey = `${fType}_${dir}_${fTheme}`;
        if ((this.flamePools.get(fKey)?.length || 0) === 0) {
          const f = createFlameMesh(fType, dir, themeArg);
          const parts = this.ensureFlameParts(f);
          if (!transWarmedFlameParts && fType === 'center') {
            for (let pi = 0; pi < parts.length; pi++) {
              if (parts[pi].opaqueMat) {
                parts[pi].mesh.material = getSharedFlameFadeMaterial(
                  parts[pi].opaqueMat!,
                  parts[pi].baseOpacity,
                  0.5
                );
              }
            }
            transWarmedFlameParts = parts;
          }
          f.position.set(arenaMidX, -50, arenaMidZ);
          this.groups.flamesGroup.add(f);
          mapWarmsup.push({ poolMap: this.flamePools, key: fKey, mesh: f });
        }
      };

      warmFlameKey('center', 'up');
      warmFlameKey('trail', 'up');
      warmFlameKey('tip', 'up');
    }

    // 3. All 14 power-ups
    for (let i = 0; i < ALL_POWERUP_TYPES.length; i++) {
      const pType = ALL_POWERUP_TYPES[i];
      if ((this.itemPools.get(pType)?.length || 0) === 0) {
        const itemMesh = createPowerUpMesh(pType);
        itemMesh.userData.itemTypeKey = pType;
        itemMesh.position.set(arenaMidX, -50, arenaMidZ);
        this.groups.itemsGroup.add(itemMesh);
        mapWarmsup.push({ poolMap: this.itemPools, key: pType, mesh: itemMesh });
      }
    }

    // 4. Hazards & Mount Projectiles / Effects
    if (this.lavaHazardPool.length === 0) {
      const lava = createLavaHazardMesh();
      const lParts = this.ensureLavaParts(lava);
      if (lParts.fluidBed) {
        lParts.fluidBed.material = getSharedLavaStepMaterials(0.9).bedMat;
        transWarmedLavaParts = {
          fluidBed: lParts.fluidBed,
          opaqueBedMat: getSharedLavaStepMaterials(0).bedMat,
        };
      }
      lava.position.set(arenaMidX, -50, arenaMidZ);
      this.groups.lavaHazardsGroup.add(lava);
      listWarmup.push({ pool: this.lavaHazardPool, mesh: lava, maxPool: 32 });
    }
    if (this.shockHazardPool.length === 0) {
      const shock = createShockHazardMesh();
      shock.position.set(arenaMidX, -50, arenaMidZ);
      this.groups.shockHazardsGroup.add(shock);
      listWarmup.push({ pool: this.shockHazardPool, mesh: shock, maxPool: 32 });
    }
    if (this.laserHazardPool.length === 0) {
      const laser = createLaserHazardMesh();
      laser.position.set(arenaMidX, -50, arenaMidZ);
      this.groups.laserHazardsGroup.add(laser);
      listWarmup.push({ pool: this.laserHazardPool, mesh: laser, maxPool: 32 });
    }
    if (this.connectedLaserTrailPool.length === 0) {
      const cTrail = createConnectedLaserTrailMesh();
      cTrail.position.set(arenaMidX, -50, arenaMidZ);
      this.groups.laserHazardsGroup.add(cTrail);
      listWarmup.push({ pool: this.connectedLaserTrailPool, mesh: cTrail, maxPool: 16 });
    }
    if (this.meteorHazardPool.length === 0) {
      const meteor = createMeteorMesh();
      meteor.position.set(arenaMidX, -50, arenaMidZ);
      this.groups.meteorsGroup.add(meteor);
      listWarmup.push({ pool: this.meteorHazardPool, mesh: meteor, maxPool: 32 });
    }
    if (this.volcanoShotPool.length === 0) {
      const vShot = createVolcanoLavaShotMesh();
      vShot.position.set(arenaMidX, -50, arenaMidZ);
      this.groups.volcanoShotsGroup.add(vShot);
      listWarmup.push({ pool: this.volcanoShotPool, mesh: vShot, maxPool: 24 });
    }
    if (this.mountProjectilePool.length === 0) {
      const mProj = createPakupakuMissileMesh();
      mProj.position.set(arenaMidX, -50, arenaMidZ);
      this.groups.mountProjectilesGroup.add(mProj);
      listWarmup.push({ pool: this.mountProjectilePool, mesh: mProj, maxPool: 16 });
    }

    const warmMountEff = (effKey: string, factory: () => THREE.Group) => {
      if ((this.mountEffectPools.get(effKey)?.length || 0) === 0) {
        const eff = factory();
        eff.userData.effTypeKey = effKey;
        eff.position.set(arenaMidX, -50, arenaMidZ);
        this.groups.mountEffectsGroup.add(eff);
        mapWarmsup.push({ poolMap: this.mountEffectPools, key: effKey, mesh: eff });
      }
    };
    warmMountEff('solleon_roar', createSolleonRoarMesh);
    warmMountEff('borealis_frost', createBorealisFrostMesh);
    warmMountEff('bazooka_beam', createBazookaBeamMesh);
    warmMountEff('umbra_blackhole', createUmbraBlackHoleMesh);
    warmMountEff('aegis_burst', createAegisBurstMesh);

    return { mapWarmsup, listWarmup, transWarmedFlameParts, transWarmedLavaParts };
  }

  public finishWarmup(token: WarmupToken): void {
    if (token.transWarmedFlameParts) {
      for (let pi = 0; pi < token.transWarmedFlameParts.length; pi++) {
        const p = token.transWarmedFlameParts[pi];
        if (p.opaqueMat) {
          p.mesh.material = p.opaqueMat;
        }
      }
    }
    if (token.transWarmedLavaParts?.fluidBed && token.transWarmedLavaParts.opaqueBedMat) {
      token.transWarmedLavaParts.fluidBed.material = token.transWarmedLavaParts.opaqueBedMat;
    }

    for (let i = 0; i < token.mapWarmsup.length; i++) {
      const wm = token.mapWarmsup[i];
      this.releaseToPool(wm.poolMap, wm.key, wm.mesh);
    }
    for (let i = 0; i < token.listWarmup.length; i++) {
      const lw = token.listWarmup[i];
      lw.mesh.visible = false;
      lw.mesh.parent?.remove(lw.mesh);
      if (lw.pool.length < lw.maxPool) {
        lw.pool.push(lw.mesh);
      } else {
        disposeObjectSafely(lw.mesh);
      }
    }
  }

  public resetForRebuild(): void {
    const detachAll = (group: THREE.Group) => {
      while (group.children.length > 0) {
        group.remove(group.children[0]);
      }
    };
    detachAll(this.groups.bombsGroup);
    detachAll(this.groups.flamesGroup);
    detachAll(this.groups.itemsGroup);
    detachAll(this.groups.lavaHazardsGroup);
    detachAll(this.groups.shockHazardsGroup);
    detachAll(this.groups.laserHazardsGroup);
    detachAll(this.groups.meteorsGroup);
    detachAll(this.groups.volcanoShotsGroup);
    detachAll(this.groups.mountProjectilesGroup);
    detachAll(this.groups.mountEffectsGroup);

    for (const [, mesh] of this.bombMeshes) {
      const key = (mesh.userData.bombTypeKey as string) || 'standard';
      this.releaseToPool(this.bombPools, key, mesh);
    }
    this.bombMeshes.clear();

    for (const [, mesh] of this.flameMeshes) {
      const key = (mesh.userData.flameTypeKey as string) || 'center_up_default';
      this.releaseToPool(this.flamePools, key, mesh);
    }
    this.flameMeshes.clear();

    for (const [, mesh] of this.itemMeshes) {
      const key = (mesh.userData.itemTypeKey as string) || 'speed_up';
      this.releaseToPool(this.itemPools, key, mesh);
    }
    this.itemMeshes.clear();
    this.blockedItemKeys.clear();
    this.itemRevealReadyAt.clear();
    this.itemRevealPopStart.clear();

    for (const [, mesh] of this.lavaHazardMeshes) {
      mesh.visible = false;
      if (this.lavaHazardPool.length < 32) this.lavaHazardPool.push(mesh);
    }
    this.lavaHazardMeshes.clear();

    for (const [, mesh] of this.shockHazardMeshes) {
      mesh.visible = false;
      if (this.shockHazardPool.length < 32) this.shockHazardPool.push(mesh);
    }
    this.shockHazardMeshes.clear();

    for (const [, mesh] of this.laserHazardMeshes) {
      mesh.visible = false;
      if (this.laserHazardPool.length < 32) this.laserHazardPool.push(mesh);
    }
    this.laserHazardMeshes.clear();

    for (const [, mesh] of this.connectedLaserTrailMeshes) {
      mesh.visible = false;
      if (this.connectedLaserTrailPool.length < 16) this.connectedLaserTrailPool.push(mesh);
    }
    this.connectedLaserTrailMeshes.clear();

    for (const [, mesh] of this.meteorMeshes) {
      mesh.visible = false;
      if (this.meteorHazardPool.length < 32) this.meteorHazardPool.push(mesh);
    }
    this.meteorMeshes.clear();

    for (const [, mesh] of this.volcanoShotMeshes) {
      mesh.visible = false;
      if (this.volcanoShotPool.length < 24) this.volcanoShotPool.push(mesh);
    }
    this.volcanoShotMeshes.clear();

    for (const [, mesh] of this.mountProjectileMeshes) {
      mesh.visible = false;
      if (this.mountProjectilePool.length < 16) this.mountProjectilePool.push(mesh);
    }
    this.mountProjectileMeshes.clear();

    for (const [, mesh] of this.mountEffectMeshes) {
      const effKey = (mesh.userData.effTypeKey as string) || 'umbra_blackhole';
      this.releaseToPool(this.mountEffectPools, effKey, mesh);
    }
    this.mountEffectMeshes.clear();

    for (const [, mesh] of this.spawnWarningMeshes) {
      mesh.visible = false;
      mesh.parent?.remove(mesh);
      if (this.spawnWarningPool.length < 24) this.spawnWarningPool.push(mesh);
      else disposeObjectSafely(mesh);
    }
    this.spawnWarningMeshes.clear();

    for (const [, mesh] of this.defenseTowerMeshes) {
      mesh.visible = false;
      mesh.parent?.remove(mesh);
      disposeObjectSafely(mesh);
    }
    this.defenseTowerMeshes.clear();
    this.towerDestruction.reset();
    this.triggeredTowerExplosions.clear();
  }

  public trimIdlePools(retainRatio = 0.25): void {
    const ratio = Math.max(0, Math.min(1, retainRatio));
    const trimArrayPool = (pool: THREE.Group[], minKeep: number) => {
      const target = Math.max(minKeep, Math.ceil(pool.length * ratio));
      while (pool.length > target) {
        const mesh = pool.pop();
        if (mesh) disposeObjectSafely(mesh);
      }
    };
    const trimMapPools = (map: Map<string, THREE.Group[]>, minKeepPerKey: number) => {
      for (const pool of map.values()) {
        trimArrayPool(pool, minKeepPerKey);
      }
    };

    trimMapPools(this.bombPools, 1);
    trimMapPools(this.flamePools, 2);
    trimMapPools(this.itemPools, 1);
    trimMapPools(this.mountEffectPools, 1);
    trimArrayPool(this.lavaHazardPool, 2);
    trimArrayPool(this.shockHazardPool, 2);
    trimArrayPool(this.laserHazardPool, 2);
    trimArrayPool(this.connectedLaserTrailPool, 1);
    trimArrayPool(this.meteorHazardPool, 2);
    trimArrayPool(this.volcanoShotPool, 1);
    trimArrayPool(this.mountProjectilePool, 1);
  }

  public getDiagnostics(): { activeEntities: number; pooledEntities: number } {
    const activeEntities =
      this.itemMeshes.size +
      this.bombMeshes.size +
      this.flameMeshes.size +
      this.lavaHazardMeshes.size +
      this.shockHazardMeshes.size +
      this.laserHazardMeshes.size +
      this.connectedLaserTrailMeshes.size +
      this.meteorMeshes.size +
      this.volcanoShotMeshes.size +
      this.mountProjectileMeshes.size +
      this.mountEffectMeshes.size;

    let pooledEntities =
      this.lavaHazardPool.length +
      this.shockHazardPool.length +
      this.laserHazardPool.length +
      this.connectedLaserTrailPool.length +
      this.meteorHazardPool.length +
      this.volcanoShotPool.length +
      this.mountProjectilePool.length;
    for (const pool of this.bombPools.values()) pooledEntities += pool.length;
    for (const pool of this.flamePools.values()) pooledEntities += pool.length;
    for (const pool of this.itemPools.values()) pooledEntities += pool.length;
    for (const pool of this.mountEffectPools.values()) pooledEntities += pool.length;

    return { activeEntities, pooledEntities };
  }

  public dispose(): void {
    const disposeActiveMap = <K>(map: Map<K, THREE.Group>) => {
      for (const mesh of map.values()) {
        mesh.parent?.remove(mesh);
        disposeObjectSafely(mesh);
      }
      map.clear();
    };
    const disposePoolArray = (pool: THREE.Group[]) => {
      for (let i = 0; i < pool.length; i++) {
        pool[i].parent?.remove(pool[i]);
        disposeObjectSafely(pool[i]);
      }
      pool.length = 0;
    };
    const disposePoolMap = (map: Map<string, THREE.Group[]>) => {
      for (const pool of map.values()) {
        disposePoolArray(pool);
      }
      map.clear();
    };

    disposeActiveMap(this.bombMeshes);
    disposeActiveMap(this.flameMeshes);
    disposeActiveMap(this.itemMeshes);
    disposeActiveMap(this.lavaHazardMeshes);
    disposeActiveMap(this.shockHazardMeshes);
    disposeActiveMap(this.laserHazardMeshes);
    disposeActiveMap(this.connectedLaserTrailMeshes);
    disposeActiveMap(this.meteorMeshes);
    disposeActiveMap(this.volcanoShotMeshes);
    disposeActiveMap(this.mountProjectileMeshes);
    disposeActiveMap(this.mountEffectMeshes);
    disposeActiveMap(this.spawnWarningMeshes);
    disposeActiveMap(this.defenseTowerMeshes);

    disposePoolMap(this.bombPools);
    disposePoolMap(this.flamePools);
    disposePoolMap(this.itemPools);
    disposePoolMap(this.mountEffectPools);
    disposePoolArray(this.lavaHazardPool);
    disposePoolArray(this.shockHazardPool);
    disposePoolArray(this.laserHazardPool);
    disposePoolArray(this.connectedLaserTrailPool);
    disposePoolArray(this.meteorHazardPool);
    disposePoolArray(this.volcanoShotPool);
    disposePoolArray(this.mountProjectilePool);
    disposePoolArray(this.spawnWarningPool);

    this.trailGroupMap.clear();
    this.trailGroupEntryPool.length = 0;
    this.playerByIdMap.clear();
    this.towerDestruction.dispose();
    this.triggeredTowerExplosions.clear();
  }

  public syncAll(
    state: GameState,
    theme: ArenaTheme,
    time: number,
    shadowsEnabled = true,
    cameraPos?: THREE.Vector3,
    deltaTime = 0.016
  ): void {
    this.playerByIdMap.clear();
    for (let i = 0; i < state.players.length; i++) {
      this.playerByIdMap.set(state.players[i].id, state.players[i]);
    }
    this.syncDefenseTowers(state, time, deltaTime, shadowsEnabled);
    this.syncItems(state, time, cameraPos);
    this.syncSpawnWarnings(state, time);
    this.syncBombs(state, theme, time, shadowsEnabled);
    this.syncFlames(state, time);
    this.syncLavaHazards(state);
    this.syncShockHazards(state, time);
    this.syncLaserHazards(state, time);
    this.syncMeteors(state, time);
    this.syncVolcanoShots(state, time);
    this.syncMountProjectiles(state, time);
    this.syncMountEffects(state, time);
  }

  private createSpawnWarningMesh(): THREE.Group {
    const g = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.44, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    g.add(ring);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 1.8, 16, 1, true), beamMat);
    beam.position.y = 0.92;
    g.add(beam);

    g.userData.ringMat = ringMat;
    g.userData.beamMat = beamMat;
    g.userData.ring = ring;
    g.userData.beam = beam;
    return g;
  }

  private syncSpawnWarnings(state: GameState, time: number): void {
    const pending = state.deathmatch?.pendingSpawns;
    if ((!pending || pending.length === 0) && this.spawnWarningMeshes.size === 0) return;

    this.reusableActiveSpawnWarnings.clear();
    if (pending) {
      for (let i = 0; i < pending.length; i++) {
        const sp = pending[i];
        this.reusableActiveSpawnWarnings.add(sp.id);
        let mesh = this.spawnWarningMeshes.get(sp.id);
        if (!mesh) {
          mesh = this.spawnWarningPool.pop() || this.createSpawnWarningMesh();
          mesh.visible = true;
          this.groups.itemsGroup.add(mesh);
          this.spawnWarningMeshes.set(sp.id, mesh);
        }

        const isEgg = sp.kind === 'egg';
        const colorHex = isEgg ? 0x22c55e : 0x38bdf8;
        const ringMat = mesh.userData.ringMat as THREE.MeshBasicMaterial | undefined;
        const beamMat = mesh.userData.beamMat as THREE.MeshBasicMaterial | undefined;
        const ring = mesh.userData.ring as THREE.Mesh | undefined;
        const beam = mesh.userData.beam as THREE.Mesh | undefined;

        const progress = Math.min(1, Math.max(0, 1 - sp.timer / Math.max(0.01, sp.duration)));
        const pulse = 0.85 + Math.sin(time * 14 + sp.x) * 0.18;

        if (ringMat) {
          ringMat.color.setHex(colorHex);
          ringMat.opacity = 0.55 + progress * 0.4;
        }
        if (beamMat) {
          beamMat.color.setHex(colorHex);
          beamMat.opacity = 0.16 + progress * 0.28;
        }
        if (ring) {
          const rScale = pulse * (1.25 - progress * 0.35);
          ring.scale.set(rScale, rScale, 1);
        }
        if (beam) {
          beam.scale.set(1.1 - progress * 0.35, 0.7 + progress * 0.6, 1.1 - progress * 0.35);
        }
        mesh.position.set(sp.x, 0, sp.y);
      }
    }

    if (this.spawnWarningMeshes.size > this.reusableActiveSpawnWarnings.size) {
      for (const [id, mesh] of this.spawnWarningMeshes) {
        if (!this.reusableActiveSpawnWarnings.has(id)) {
          mesh.visible = false;
          mesh.parent?.remove(mesh);
          this.spawnWarningMeshes.delete(id);
          if (this.spawnWarningPool.length < 24) {
            this.spawnWarningPool.push(mesh);
          } else {
            disposeObjectSafely(mesh);
          }
        }
      }
    }
  }

  private syncItemInstance(
    key: number,
    x: number,
    y: number,
    itemType: PowerUpType,
    time: number,
    cameraPos?: THREE.Vector3,
    revealScaleMul = 1.0
  ): void {
    this.reusableActiveItems.add(key);

    let itemMesh = this.itemMeshes.get(key);
    if (itemMesh && itemMesh.userData.itemTypeKey !== itemType) {
      const oldTypeKey = (itemMesh.userData.itemTypeKey as string) || 'speed_up';
      this.releaseToPool(this.itemPools, oldTypeKey, itemMesh);
      this.itemMeshes.delete(key);
      itemMesh = undefined;
    }
    if (!itemMesh) {
      itemMesh = this.getPooledMesh(this.itemPools, itemType, () => createPowerUpMesh(itemType));
      itemMesh.userData.itemTypeKey = itemType;
      itemMesh.userData.visualPivot = itemMesh.getObjectByName('itemVisualPivot') || null;
      if (itemMesh.parent !== this.groups.itemsGroup) {
        this.groups.itemsGroup.add(itemMesh);
      }
      this.itemMeshes.set(key, itemMesh);
    } else if (itemMesh.userData.visualPivot === undefined) {
      itemMesh.userData.visualPivot = itemMesh.getObjectByName('itemVisualPivot') || null;
    }

    const hoverBob = 0.045 + Math.sin(time * 2.8 + x * 0.7 + y * 0.7) * 0.040;
    const hoverX = Math.sin(time * 1.8 + x * 0.5 + y * 0.5) * 0.022;
    itemMesh.scale.setScalar(1.14 * revealScaleMul);
    // Keep floor ring flat & grounded at Y = 0 while floating & tilting visualPivot toward camera
    itemMesh.position.set(x, 0, y);
    itemMesh.rotation.set(0, 0, 0);

    const visualPivot = itemMesh.userData.visualPivot as THREE.Object3D | null;
    let camPitch = (itemMesh.userData.camPitch as number | undefined) ?? 0.96;
    let camYaw = (itemMesh.userData.camYaw as number | undefined) ?? 0;
    if (cameraPos && (this.itemCameraMoved || itemMesh.userData.camYaw === undefined)) {
      const dx = cameraPos.x - x;
      const dy = cameraPos.y - 0.365 * 1.14;
      const dz = cameraPos.z - y;
      const horizDist = Math.hypot(dx, dz) || 0.001;
      camPitch = Math.atan2(dy, horizDist);
      camYaw = Math.atan2(dx, dz);
      itemMesh.userData.camPitch = camPitch;
      itemMesh.userData.camYaw = camYaw;
    }

    if (visualPivot) {
      visualPivot.rotation.order = 'YXZ';
      if (itemType === 'egg') {
        const tiltPitch = -THREE.MathUtils.clamp(camPitch * 0.42, 0.16, 0.48);
        const eggPhase = (time + x * 0.43 + y * 0.67) % 2.0;
        if (eggPhase < 1.0) {
          const envelope = Math.sin(eggPhase * Math.PI);
          const shakePitch = Math.sin(time * 48) * 0.20 * envelope;
          const shakeRoll = Math.cos(time * 54) * 0.18 * envelope;
          const shakeBob = Math.abs(Math.sin(time * 38)) * 0.045 * envelope;
          visualPivot.rotation.set(tiltPitch + shakePitch, camYaw * 0.72, shakeRoll);
          visualPivot.position.set(hoverX, 0.32 + hoverBob + shakeBob, 0);
        } else {
          visualPivot.rotation.set(tiltPitch, camYaw * 0.72, 0);
          visualPivot.position.set(hoverX, 0.32 + hoverBob, 0);
        }
      } else {
        const tiltPitch = -THREE.MathUtils.clamp(camPitch * 0.62, 0.24, 0.68);
        const swayYaw = Math.sin(time * 2.0 + x * 0.6 + y * 0.8) * 0.26;
        visualPivot.rotation.set(tiltPitch, camYaw * 0.85 + swayYaw, 0);
        visualPivot.position.set(hoverX, 0.32 + hoverBob, 0);
      }
    } else {
      itemMesh.position.set(x + hoverX, hoverBob, y);
    }
  }

  private syncItems(state: GameState, time: number, cameraPos?: THREE.Vector3): void {
    this.reusableActiveItems.clear();
    if (cameraPos) {
      const moved =
        Math.abs(cameraPos.x - this.lastItemCamX) > 1e-3 ||
        Math.abs(cameraPos.y - this.lastItemCamY) > 1e-3 ||
        Math.abs(cameraPos.z - this.lastItemCamZ) > 1e-3;
      this.itemCameraMoved = moved;
      if (moved) {
        this.lastItemCamX = cameraPos.x;
        this.lastItemCamY = cameraPos.y;
        this.lastItemCamZ = cameraPos.z;
      }
    } else {
      this.itemCameraMoved = false;
    }
    const processCellItem = (
      key: number,
      x: number,
      y: number,
      cell: { type: string; item: PowerUpType | null } | undefined
    ): void => {
      if (!cell?.item) {
        this.blockedItemKeys.delete(key);
        this.itemRevealReadyAt.delete(key);
        this.itemRevealPopStart.delete(key);
        return;
      }
      // Strictly hide items trapped inside intact soft/hard blocks across ALL modes
      if (cell.type === 'soft_block' || cell.type === 'hard_block') {
        this.blockedItemKeys.add(key);
        this.itemRevealReadyAt.delete(key);
        this.itemRevealPopStart.delete(key);
        return;
      }

      // If this item was just uncovered by block destruction, wait briefly so debris scatters first
      if (this.blockedItemKeys.has(key)) {
        this.blockedItemKeys.delete(key);
        this.itemRevealReadyAt.set(key, time + 0.26);
        return;
      }

      const readyAt = this.itemRevealReadyAt.get(key);
      if (readyAt !== undefined) {
        if (time < readyAt) {
          return;
        }
        this.itemRevealReadyAt.delete(key);
        this.itemRevealPopStart.set(key, time);
      }

      // Elastic pop-in bounce as the newly uncovered item emerges from the debris
      let revealScaleMul = 1.0;
      const popStart = this.itemRevealPopStart.get(key);
      if (popStart !== undefined) {
        const p = Math.min(1, Math.max(0, (time - popStart) / 0.28));
        if (p >= 1) {
          this.itemRevealPopStart.delete(key);
          revealScaleMul = 1.0;
        } else {
          // Overshoot spring curve: 0.15 -> ~1.22 -> 1.0
          const c = 1.9;
          const u = p - 1;
          revealScaleMul = Math.max(0.12, 1 + (c + 1) * u * u * u + c * u * u);
        }
      }

      this.syncItemInstance(key, x, y, cell.item, time, cameraPos, revealScaleMul);
    };

    if (state.itemRegistryInitialized && state.activeItemKeys) {
      const keys = state.activeItemKeys;
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        const x = key & 255;
        const y = key >> 8;
        processCellItem(key, x, y, state.grid[y]?.[x]);
      }
    } else {
      const gRows = state.grid.length;
      const gCols = state.grid[0]?.length || 0;
      for (let y = 0; y < gRows; y++) {
        const row = state.grid[y];
        for (let x = 0; x < gCols; x++) {
          processCellItem((y << 8) | (x & 255), x, y, row[x]);
        }
      }
    }
    if (this.itemMeshes.size > this.reusableActiveItems.size) {
      for (const [key, mesh] of this.itemMeshes) {
        if (!this.reusableActiveItems.has(key)) {
          const itemTypeKey = (mesh.userData.itemTypeKey as string) || 'speed_up';
          this.releaseToPool(this.itemPools, itemTypeKey, mesh);
          this.itemMeshes.delete(key);
        }
      }
    }
  }

  private syncBombs(state: GameState, theme: ArenaTheme, time: number, shadowsEnabled = true): void {
    if (state.bombs.length === 0 && this.bombMeshes.size === 0) return;
    const castShadows = shadowsEnabled && isDynamicEntityShadowTheme(theme);
    this.reusableActiveBombs.clear();
    for (const bomb of state.bombs) {
      this.reusableActiveBombs.add(bomb.id);
      let bombMesh = this.bombMeshes.get(bomb.id);
      if (!bombMesh) {
        const ownerChar = this.playerByIdMap.get(bomb.ownerId)?.character;
        const bombTypeKey = bomb.isVolcanoBomb
          ? 'volcano'
          : bomb.isSproutMine
          ? 'sprout'
          : bomb.isElectricShockBomb
          ? 'shock'
          : bomb.isNovaSolarBomb
          ? 'nova_missile'
          : bomb.isRubber
          ? 'rubber'
          : ownerChar
          ? `standard_${ownerChar}`
          : bomb.colorHex
          ? `standard_${bomb.colorHex}`
          : 'standard';

        bombMesh = this.getPooledMesh(this.bombPools, bombTypeKey, () => {
          if (bomb.isVolcanoBomb) return createVolcanoBombMesh();
          if (bomb.isSproutMine) return createSproutMineMesh();
          if (bomb.isElectricShockBomb) return createShockBombMesh();
          if (bomb.isNovaSolarBomb) return createNovaMissileBombMesh();
          if (bomb.isRubber) return createRubberBombMesh();
          return createBombMesh(bomb.colorHex, ownerChar);
        });
        bombMesh.userData.bombTypeKey = bombTypeKey;
        if (!bombMesh.userData.bombParts) {
          bombMesh.userData.bombParts = {
            spark: bombMesh.getObjectByName('spark'),
            bombSphere: bombMesh.getObjectByName('bombSphere'),
            novaMissileBody: bombMesh.getObjectByName('novaMissileBody'),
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
        if (bombMesh.parent !== this.groups.bombsGroup) {
          this.groups.bombsGroup.add(bombMesh);
        }
        this.bombMeshes.set(bomb.id, bombMesh);
      }
      if (bombMesh.userData.lastCastShadows !== castShadows) {
        setEntityShadows(bombMesh, castShadows);
        bombMesh.userData.lastCastShadows = castShadows;
      }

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
        const holder =
          bomb.heldByPlayerId != null ? this.playerByIdMap.get(bomb.heldByPlayerId) : undefined;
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
            const flen = Math.sqrt(fdx * fdx + fdy * fdy) || 1;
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

      const novaMissileBody = bParts.novaMissileBody as THREE.Object3D | undefined;
      if (novaMissileBody && !bomb.isHeld) {
        const isUrgent = bomb.timer < 0.8;
        const mPulse = 1.0 + Math.sin(time * (isUrgent ? 34 : 14)) * (isUrgent ? 0.07 : 0.03);
        novaMissileBody.scale.set(mPulse, 2.0 - mPulse, mPulse);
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
        if (prismaticGlow.visible) {
          prismaticGlow.rotation.y = time * 4;
          prismaticGlow.rotation.x = time * 3;
        }
      }
    }
    if (this.bombMeshes.size > this.reusableActiveBombs.size) {
      for (const [id, mesh] of this.bombMeshes) {
        if (!this.reusableActiveBombs.has(id)) {
          const bombTypeKey = (mesh.userData.bombTypeKey as string) || 'standard';
          this.releaseToPool(this.bombPools, bombTypeKey, mesh);
          this.bombMeshes.delete(id);
        }
      }
    }
  }

  private syncFlames(state: GameState, time: number): void {
    if (state.flames.length === 0 && this.flameMeshes.size === 0) return;
    this.reusableActiveFlames.clear();

    for (let i = 0; i < state.flames.length; i++) {
      const flame = state.flames[i];
      const flameState = flame.flameType || (flame.isCenter ? 'center' : 'trail');
      const stateCode = flameState === 'center' ? 0 : flameState === 'trail' ? 1 : 2;
      const dirCode =
        flame.direction === 'up'
          ? 0
          : flame.direction === 'down'
          ? 1
          : flame.direction === 'left'
          ? 2
          : 3;
      const key =
        flame.renderKey !== undefined
          ? -flame.renderKey
          : ((flame.y & 255) << 12) | ((flame.x & 255) << 4) | (stateCode << 2) | dirCode;
      this.reusableActiveFlames.add(key);

      const flameTypeKey = this.getFlameTypeKey(
        stateCode,
        dirCode,
        flameState,
        flame.direction,
        flame.colorTheme
      );
      let fMesh = this.flameMeshes.get(key);
      if (fMesh && fMesh.userData.flameTypeKey !== flameTypeKey) {
        const prevTypeKey = (fMesh.userData.flameTypeKey as string) || 'center_up_default';
        this.releaseToPool(this.flamePools, prevTypeKey, fMesh);
        this.flameMeshes.delete(key);
        fMesh = undefined;
      }
      if (!fMesh) {
        fMesh = this.getPooledMesh(this.flamePools, flameTypeKey, () =>
          createFlameMesh(flameState, flame.direction, flame.colorTheme)
        );
        fMesh.userData.flameTypeKey = flameTypeKey;
        this.ensureFlameParts(fMesh);
        if (fMesh.parent !== this.groups.flamesGroup) {
          this.groups.flamesGroup.add(fMesh);
        }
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

        const parts = fMesh.userData.parts as FlamePartEntry[] | undefined;
        if (parts) {
          const isFading = opacity < 0.995;
          for (let pIdx = 0; pIdx < parts.length; pIdx++) {
            const p = parts[pIdx];
            if (p.opaqueMat) {
              const desiredMat = isFading
                ? getSharedFlameFadeMaterial(p.opaqueMat, p.baseOpacity, opacity)
                : p.opaqueMat;
              if (p.mesh.material !== desiredMat) {
                p.mesh.material = desiredMat;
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
    if (this.flameMeshes.size > this.reusableActiveFlames.size) {
      for (const [key, mesh] of this.flameMeshes) {
        if (!this.reusableActiveFlames.has(key)) {
          const flameTypeKey = (mesh.userData.flameTypeKey as string) || 'center_up_default';
          this.releaseToPool(this.flamePools, flameTypeKey, mesh);
          this.flameMeshes.delete(key);
        }
      }
    }
  }

  private syncLavaHazards(state: GameState): void {
    if (state.lavaHazards.length === 0 && this.lavaHazardMeshes.size === 0) return;
    this.reusableActiveLava.clear();
    for (const lava of state.lavaHazards) {
      this.reusableActiveLava.add(lava.id);
      let mesh = this.lavaHazardMeshes.get(lava.id);
      if (!mesh) {
        mesh = this.lavaHazardPool.pop() || createLavaHazardMesh();
        mesh.visible = true;
        this.ensureLavaParts(mesh);
        if (mesh.parent !== this.groups.lavaHazardsGroup) {
          this.groups.lavaHazardsGroup.add(mesh);
        }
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
      const stepMats = getSharedLavaStepMaterials(progress);
      const fluidBed = lParts.fluidBed as THREE.Mesh | undefined;
      if (fluidBed && fluidBed.material !== stepMats.bedMat) {
        fluidBed.material = stepMats.bedMat;
      }

      const heatRing = lParts.heatRing as THREE.Mesh | undefined;
      if (heatRing) {
        if (stepMats.heatMat) {
          heatRing.visible = true;
          if (heatRing.material !== stepMats.heatMat) heatRing.material = stepMats.heatMat;
        } else {
          heatRing.visible = false;
        }
      }

      const lavaCore = lParts.lavaCore as THREE.Mesh | undefined;
      if (lavaCore) {
        if (stepMats.coreMat) {
          lavaCore.visible = true;
          if (lavaCore.material !== stepMats.coreMat) lavaCore.material = stepMats.coreMat;
        } else {
          lavaCore.visible = false;
        }
      }

      const blisterGroup = lParts.blisterGroup as THREE.Group | undefined;
      if (blisterGroup) {
        const blisterMeshes = lParts.blisterMeshes as THREE.Mesh[];
        const bHeightScale =
          progress < 0.45
            ? 0.42
            : progress < 0.8
            ? 0.42 - ((progress - 0.45) / 0.35) * 0.28
            : 0.14;
        const bVisible = progress < 0.8 || globalOpacity > 0.05;
        for (let idx = 0; idx < blisterMeshes.length; idx++) {
          const bChild = blisterMeshes[idx];
          bChild.scale.set(1.0, bHeightScale, 1.0);
          bChild.visible = bVisible;
          if (bChild.material !== stepMats.bedMat) {
            bChild.material = stepMats.bedMat;
          }
        }
      }
    }
    if (this.lavaHazardMeshes.size > this.reusableActiveLava.size) {
      for (const [id, mesh] of this.lavaHazardMeshes) {
        if (!this.reusableActiveLava.has(id)) {
          mesh.visible = false;
          mesh.parent?.remove(mesh);
          this.lavaHazardMeshes.delete(id);
          if (this.lavaHazardPool.length < 32) {
            this.lavaHazardPool.push(mesh);
          } else {
            disposeObjectSafely(mesh);
          }
        }
      }
    }
  }

  private updateShockSparkInstances(
    inst: THREE.InstancedMesh | undefined,
    meta: Float32Array | undefined,
    time: number,
    stretchY: number
  ): void {
    if (!inst || !meta) return;
    const count = Math.min(inst.count, meta.length >> 2);
    for (let s = 0; s < count; s++) {
      const idx = s << 2;
      const bx = meta[idx];
      const by = meta[idx + 1];
      const bz = meta[idx + 2];
      const ph = meta[idx + 3] + time * 44;

      if (Math.sin(ph * 5.1) <= -0.65) {
        this._instMat4.makeScale(0, 0, 0);
      } else {
        this._instPos.set(
          bx + Math.sin(ph * 1.9) * 0.24,
          Math.max(0.04, by + Math.cos(ph * 2.7) * 0.18),
          bz + Math.sin(ph * 3.1) * 0.24
        );
        this._instEuler.set(ph * 1.4, ph * 1.9, ph * 1.1);
        this._instQuat.setFromEuler(this._instEuler);
        const scaleSnap = 1.05 + Math.sin(ph * 4.2) * 0.78;
        this._instScale.set(scaleSnap, scaleSnap * stretchY, scaleSnap);
        this._instMat4.compose(this._instPos, this._instQuat, this._instScale);
      }
      inst.setMatrixAt(s, this._instMat4);
    }
    inst.instanceMatrix.needsUpdate = true;
  }

  private syncShockHazards(state: GameState, time: number): void {
    if (state.shockHazards.length === 0 && this.shockHazardMeshes.size === 0) return;
    this.reusableActiveShocks.clear();
    for (const shock of state.shockHazards) {
      this.reusableActiveShocks.add(shock.id);
      let mesh = this.shockHazardMeshes.get(shock.id);
      if (!mesh) {
        mesh = this.shockHazardPool.pop() || createShockHazardMesh();
        mesh.visible = true;
        if (!mesh.userData.shockParts) {
          const sparkGroup = mesh.getObjectByName('sparkGroup') as THREE.Group | undefined;
          mesh.userData.shockParts = {
            lightningGroup: mesh.getObjectByName('lightningGroup'),
            sparkDiamonds: sparkGroup?.getObjectByName('sparkDiamonds') as THREE.InstancedMesh | undefined,
            sparkNeedles: sparkGroup?.getObjectByName('sparkNeedles') as THREE.InstancedMesh | undefined,
            diamondsMeta: sparkGroup?.userData.diamondsMeta as Float32Array | undefined,
            needlesMeta: sparkGroup?.userData.needlesMeta as Float32Array | undefined,
            groundLines: mesh.getObjectByName('groundLines'),
          };
        }
        if (mesh.parent !== this.groups.shockHazardsGroup) {
          this.groups.shockHazardsGroup.add(mesh);
        }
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

      this.updateShockSparkInstances(sParts.sparkDiamonds, sParts.diamondsMeta, time, 1.45);
      this.updateShockSparkInstances(sParts.sparkNeedles, sParts.needlesMeta, time, 1.35);

      const groundLines = sParts.groundLines as THREE.Object3D | undefined;
      if (groundLines) {
        groundLines.visible = Math.floor(time * 28) % 2 === 0;
      }
    }
    if (this.shockHazardMeshes.size > this.reusableActiveShocks.size) {
      for (const [id, mesh] of this.shockHazardMeshes) {
        if (!this.reusableActiveShocks.has(id)) {
          mesh.visible = false;
          mesh.parent?.remove(mesh);
          this.shockHazardMeshes.delete(id);
          if (this.shockHazardPool.length < 32) {
            this.shockHazardPool.push(mesh);
          } else {
            disposeObjectSafely(mesh);
          }
        }
      }
    }
  }

  private syncLaserHazards(state: GameState, time: number): void {
    if (
      state.laserHazards.length === 0 &&
      this.laserHazardMeshes.size === 0 &&
      this.connectedLaserTrailMeshes.size === 0
    ) {
      return;
    }
    this.reusableActiveLasers.clear();
    this.reusableActiveConnectedTrails.clear();
    for (const entry of this.trailGroupMap.values()) {
      this.trailGroupEntryPool.push(entry);
    }
    this.trailGroupMap.clear();

    if (state.laserHazards.length > 0) {
      getSharedLaserBeamMaterial().opacity = 0.5 + Math.sin(time * 20) * 0.28;
    }

    for (let i = 0; i < state.laserHazards.length; i++) {
      const laser = state.laserHazards[i];
      if (
        laser.trailId &&
        laser.startX !== undefined &&
        laser.startY !== undefined &&
        laser.endX !== undefined &&
        laser.endY !== undefined
      ) {
        let tGroup = this.trailGroupMap.get(laser.trailId);
        if (!tGroup) {
          tGroup = this.trailGroupEntryPool.pop() || {
            startX: 0,
            startY: 0,
            endX: 0,
            endY: 0,
            maxTimer: 0,
          };
          tGroup.startX = laser.startX;
          tGroup.startY = laser.startY;
          tGroup.endX = laser.endX;
          tGroup.endY = laser.endY;
          tGroup.maxTimer = laser.timer;
          this.trailGroupMap.set(laser.trailId, tGroup);
        } else if (laser.timer > tGroup.maxTimer) {
          tGroup.maxTimer = laser.timer;
        }
      } else {
        this.reusableActiveLasers.add(laser.id);
        let mesh = this.laserHazardMeshes.get(laser.id);
        if (!mesh) {
          mesh = this.laserHazardPool.pop() || createLaserHazardMesh();
          mesh.visible = true;
          if (mesh.parent !== this.groups.laserHazardsGroup) {
            this.groups.laserHazardsGroup.add(mesh);
          }
          this.laserHazardMeshes.set(laser.id, mesh);
        }
        mesh.position.set(laser.x, 0, laser.y);
      }
    }

    for (const [trailId, t] of this.trailGroupMap) {
      this.reusableActiveConnectedTrails.add(trailId);
      let mesh = this.connectedLaserTrailMeshes.get(trailId);
      if (!mesh) {
        mesh = this.connectedLaserTrailPool.pop() || createConnectedLaserTrailMesh();
        mesh.visible = true;
        if (mesh.parent !== this.groups.laserHazardsGroup) {
          this.groups.laserHazardsGroup.add(mesh);
        }
        this.connectedLaserTrailMeshes.set(trailId, mesh);
      }

      const dx = t.endX - t.startX;
      const dy = t.endY - t.startY;
      const beamLen = Math.hypot(dx, dy);
      const effectiveLen = Math.max(0.25, beamLen);
      const halfLen = effectiveLen * 0.5;

      mesh.position.set((t.startX + t.endX) * 0.5, 0, (t.startY + t.endY) * 0.5);
      mesh.rotation.y = beamLen > 0.001 ? Math.atan2(dx, dy) : 0;

      const tParts = mesh.userData.trailParts;
      if (tParts) {
        tParts.beamBody.scale.set(1, 1, effectiveLen);
        tParts.floorRibbon.scale.set(1, effectiveLen + 0.08, 1);
        tParts.startCap.position.z = -halfLen;
        tParts.endCap.position.z = halfLen;

        const fade = t.maxTimer < 0.45 ? Math.max(0, t.maxTimer / 0.45) : 1.0;
        const shimmer = 0.85 + Math.sin(time * 16) * 0.15;
        tParts.outerMat.opacity = 0.28 * fade * shimmer;
        tParts.midMat.opacity = 0.44 * fade * shimmer;
        tParts.coreMat.opacity = 0.72 * fade * (0.9 + Math.sin(time * 22) * 0.1);
        tParts.floorMat.opacity = 0.30 * fade;
        tParts.orbMat.opacity = 0.78 * fade;

        const orbInst = tParts.orbInst as THREE.InstancedMesh | undefined;
        const orbMeta = tParts.orbMeta as Float32Array | undefined;
        if (orbInst && orbMeta) {
          const orbCount = Math.min(orbInst.count, orbMeta.length >> 2);
          const arr = orbInst.instanceMatrix.array as Float32Array;
          for (let oi = 0; oi < orbCount; oi++) {
            const idx = oi << 2;
            const baseT = orbMeta[idx];
            const rad = orbMeta[idx + 1];
            const ang = orbMeta[idx + 2];
            const spd = orbMeta[idx + 3];
            const tWrap = ((baseT + 0.5 + time * spd) % 1.0) - 0.5;
            const lz = tWrap * effectiveLen;
            const lx = Math.cos(ang + time * 3.4) * rad;
            const ly = 0.56 + Math.sin(ang + time * 4.1) * (rad * 0.85) + Math.sin(time * 7 + oi) * 0.05;
            const orbScale = (0.65 + (oi % 3) * 0.25) * (0.85 + 0.2 * Math.sin(time * 12 + oi));
            const off = oi * 16;
            arr[off] = orbScale;
            arr[off + 1] = 0;
            arr[off + 2] = 0;
            arr[off + 3] = 0;
            arr[off + 4] = 0;
            arr[off + 5] = orbScale;
            arr[off + 6] = 0;
            arr[off + 7] = 0;
            arr[off + 8] = 0;
            arr[off + 9] = 0;
            arr[off + 10] = orbScale;
            arr[off + 11] = 0;
            arr[off + 12] = lx;
            arr[off + 13] = ly;
            arr[off + 14] = lz;
            arr[off + 15] = 1;
          }
          orbInst.instanceMatrix.needsUpdate = true;
        }
      }
    }

    if (this.connectedLaserTrailMeshes.size > this.reusableActiveConnectedTrails.size) {
      for (const [trailId, mesh] of this.connectedLaserTrailMeshes) {
        if (!this.reusableActiveConnectedTrails.has(trailId)) {
          mesh.visible = false;
          mesh.parent?.remove(mesh);
          this.connectedLaserTrailMeshes.delete(trailId);
          if (this.connectedLaserTrailPool.length < 16) {
            this.connectedLaserTrailPool.push(mesh);
          } else {
            disposeObjectSafely(mesh);
          }
        }
      }
    }

    if (this.laserHazardMeshes.size > this.reusableActiveLasers.size) {
      for (const [id, mesh] of this.laserHazardMeshes) {
        if (!this.reusableActiveLasers.has(id)) {
          mesh.visible = false;
          mesh.parent?.remove(mesh);
          this.laserHazardMeshes.delete(id);
          if (this.laserHazardPool.length < 32) {
            this.laserHazardPool.push(mesh);
          } else {
            disposeObjectSafely(mesh);
          }
        }
      }
    }
  }

  private syncMeteors(state: GameState, time: number): void {
    if (state.meteorStrikes.length === 0 && this.meteorMeshes.size === 0) return;
    this.reusableActiveMeteors.clear();
    for (const m of state.meteorStrikes) {
      this.reusableActiveMeteors.add(m.id);
      let mesh = this.meteorMeshes.get(m.id);
      if (!mesh) {
        mesh = this.meteorHazardPool.pop() || createMeteorMesh();
        mesh.visible = true;
        if (!mesh.userData.meteorRock) {
          mesh.userData.meteorRock = mesh.getObjectByName('meteorRock');
          mesh.userData.missilePlume = mesh.getObjectByName('missilePlume');
          mesh.userData.meteorTargetReticle = mesh.getObjectByName('meteorTargetReticle');
        }
        if (mesh.parent !== this.groups.meteorsGroup) {
          this.groups.meteorsGroup.add(mesh);
        }
        this.meteorMeshes.set(m.id, mesh);
      }
      mesh.position.set(m.targetX, m.currentZ, m.targetY);
      const missileBody = mesh.userData.meteorRock as THREE.Object3D | undefined;
      if (missileBody) {
        missileBody.rotation.set(0, time * 10, 0);
      }
      const plume = mesh.userData.missilePlume as THREE.Object3D | undefined;
      if (plume) {
        const flicker = 0.86 + Math.sin(time * 36) * 0.22;
        plume.scale.set(1.0, flicker, 1.0);
      }
      const reticle = mesh.userData.meteorTargetReticle as THREE.Object3D | undefined;
      if (reticle) {
        reticle.position.y = -m.currentZ + 0.032;
        const progress = Math.min(1, Math.max(0, 1 - m.currentZ / 9.0));
        const flashWave = Math.sin(time * 28 + (m.timer || 0) * 16);
        const flashOn = flashWave > -0.1;
        const retScale = 0.92 + progress * 0.24 + (flashOn ? 0.08 : -0.04);
        reticle.scale.setScalar(retScale);
        reticle.rotation.y = -time * 5.2;

        const outerMeshes = reticle.userData.outerMeshes as THREE.Mesh[] | undefined;
        const innerMat = reticle.userData.innerMat as THREE.MeshBasicMaterial | undefined;
        if (outerMeshes && reticle.userData.lastFlashOn !== flashOn) {
          reticle.userData.lastFlashOn = flashOn;
          const mats = getSharedMeteorOuterReticleMats();
          const targetOuterMat = flashOn ? mats.on : mats.off;
          for (let om = 0; om < outerMeshes.length; om++) {
            outerMeshes[om].material = targetOuterMat;
          }
        }
        if (innerMat) {
          innerMat.opacity = flashOn ? 0.56 + progress * 0.24 : 0.08;
          innerMat.color.setHex(flashOn ? 0xff453a : 0x7f1d1d);
        }
      }
    }
    if (this.meteorMeshes.size > this.reusableActiveMeteors.size) {
      for (const [id, mesh] of this.meteorMeshes) {
        if (!this.reusableActiveMeteors.has(id)) {
          mesh.visible = false;
          mesh.parent?.remove(mesh);
          this.meteorMeshes.delete(id);
          if (this.meteorHazardPool.length < 32) {
            this.meteorHazardPool.push(mesh);
          } else {
            disposeObjectSafely(mesh);
          }
        }
      }
    }
  }

  private syncVolcanoShots(state: GameState, time: number): void {
    if ((!state.volcanoLavaShots || state.volcanoLavaShots.length === 0) && this.volcanoShotMeshes.size === 0) return;
    this.reusableActiveVolcanoShots.clear();
    if (state.volcanoLavaShots) {
      for (const shot of state.volcanoLavaShots) {
        this.reusableActiveVolcanoShots.add(shot.id);
        let mesh = this.volcanoShotMeshes.get(shot.id);
        if (!mesh) {
          mesh = this.volcanoShotPool.pop() || createVolcanoLavaShotMesh();
          mesh.visible = true;
          if (!mesh.userData.vShotParts) {
            const glob = mesh.getObjectByName('lavaGlob') as THREE.Group | undefined;
            mesh.userData.vShotParts = {
              glob,
              corona: glob?.getObjectByName('lavaCorona') as THREE.Object3D | undefined,
              warning: mesh.getObjectByName('targetWarning') as THREE.Group | undefined,
            };
          }
          if (mesh.parent !== this.groups.volcanoShotsGroup) {
            this.groups.volcanoShotsGroup.add(mesh);
          }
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
    if (this.volcanoShotMeshes.size > this.reusableActiveVolcanoShots.size) {
      for (const [id, mesh] of this.volcanoShotMeshes) {
        if (!this.reusableActiveVolcanoShots.has(id)) {
          mesh.visible = false;
          mesh.parent?.remove(mesh);
          this.volcanoShotMeshes.delete(id);
          if (this.volcanoShotPool.length < 24) {
            this.volcanoShotPool.push(mesh);
          } else {
            disposeObjectSafely(mesh);
          }
        }
      }
    }
  }

  private syncMountProjectiles(state: GameState, time: number): void {
    if ((!state.mountProjectiles || state.mountProjectiles.length === 0) && this.mountProjectileMeshes.size === 0) return;
    this.reusableActiveMountProjectiles.clear();
    if (state.mountProjectiles) {
      for (const proj of state.mountProjectiles) {
        this.reusableActiveMountProjectiles.add(proj.id);
        let mesh = this.mountProjectileMeshes.get(proj.id);
        if (!mesh) {
          mesh = this.mountProjectilePool.pop() || createPakupakuMissileMesh();
          mesh.visible = true;
          if (!mesh.userData.missileParts) {
            mesh.userData.missileParts = {
              flameOuter: mesh.getObjectByName('flameOuter'),
              flameInner: mesh.getObjectByName('flameInner'),
              flameCorona: mesh.getObjectByName('flameCorona'),
            };
          }
          if (mesh.parent !== this.groups.mountProjectilesGroup) {
            this.groups.mountProjectilesGroup.add(mesh);
          }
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
    if (this.mountProjectileMeshes.size > this.reusableActiveMountProjectiles.size) {
      for (const [id, mesh] of this.mountProjectileMeshes) {
        if (!this.reusableActiveMountProjectiles.has(id)) {
          mesh.visible = false;
          mesh.parent?.remove(mesh);
          this.mountProjectileMeshes.delete(id);
          if (this.mountProjectilePool.length < 16) {
            this.mountProjectilePool.push(mesh);
          } else {
            disposeObjectSafely(mesh);
          }
        }
      }
    }
  }

  private syncMountEffects(state: GameState, time: number): void {
    if ((!state.mountEffects || state.mountEffects.length === 0) && this.mountEffectMeshes.size === 0) return;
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
            if (eff.type === 'aegis_burst') return createAegisBurstMesh();
            return createUmbraBlackHoleMesh();
          });
          mesh.userData.effTypeKey = effTypeKey;
          if (!mesh.userData.effParts) {
            if (eff.type === 'solleon_roar') {
              mesh.userData.effParts = {
                roarFloorRing: mesh.getObjectByName('roarFloorRing'),
                roarSparks: mesh.getObjectByName('roarSparks'),
                mats: (mesh.userData.roarMats as THREE.MeshBasicMaterial[]) || [],
              };
            } else if (eff.type === 'borealis_frost') {
              mesh.userData.effParts = {
                frostBeamCore: mesh.getObjectByName('frostBeamCore'),
                frostBeamOuter: mesh.getObjectByName('frostBeamOuter'),
                mistGroup: mesh.getObjectByName('frostMistGroup'),
                shardGroup: mesh.getObjectByName('frostShardGroup'),
                mistMats: (mesh.userData.mistMats as THREE.MeshBasicMaterial[]) || [],
                shardMats: (mesh.userData.shardMats as THREE.MeshBasicMaterial[]) || [],
                beamMats: (mesh.userData.beamMats as THREE.MeshBasicMaterial[]) || [],
              };
            } else if (eff.type === 'bazooka_beam') {
              mesh.userData.effParts = {
                outerMat: (mesh.getObjectByName('outerBeam') as THREE.Mesh | undefined)?.material as
                  | THREE.MeshBasicMaterial
                  | undefined,
                coreMat: (mesh.getObjectByName('coreBeam') as THREE.Mesh | undefined)?.material as
                  | THREE.MeshBasicMaterial
                  | undefined,
                muzzleMat: (mesh.getObjectByName('muzzleRing') as THREE.Mesh | undefined)?.material as
                  | THREE.MeshBasicMaterial
                  | undefined,
              };
            } else if (eff.type === 'aegis_burst') {
              mesh.userData.effParts = {
                burstDome: mesh.getObjectByName('burstDome'),
                burstCore: mesh.getObjectByName('burstCore'),
                burstShockRing: mesh.getObjectByName('burstShockRing'),
                burstFloorRing: mesh.getObjectByName('burstFloorRing'),
                burstShards: mesh.getObjectByName('burstShards'),
                burstMats: (mesh.userData.burstMats as THREE.MeshBasicMaterial[]) || [],
              };
            } else {
              mesh.userData.effParts = {
                bhHalo: mesh.getObjectByName('bhHalo'),
                bhDisc: mesh.getObjectByName('bhDisc'),
                bhSparks: mesh.getObjectByName('bhSparks'),
              };
            }
          }
          if (mesh.parent !== this.groups.mountEffectsGroup) {
            this.groups.mountEffectsGroup.add(mesh);
          }
          this.mountEffectMeshes.set(eff.id, mesh);
        }

        const tNorm = Math.min(1.0, Math.max(0.0, eff.timer / Math.max(0.01, eff.duration)));
        const yaw = eff.dx !== undefined && eff.dy !== undefined ? Math.atan2(eff.dx, eff.dy) : 0;
        const effParts = mesh.userData.effParts;

        if (eff.type === 'solleon_roar') {
          mesh.position.set(eff.x, 0.78, eff.y);
          mesh.rotation.set(0, yaw, 0);
          const scaleWave = 0.65 + tNorm * 3.1;
          mesh.scale.set(scaleWave, 1.0 + tNorm * 0.55, scaleWave);
          const fade = Math.max(0, 1.0 - Math.pow(tNorm, 1.35));
          const roarFloorRing = effParts.roarFloorRing as THREE.Object3D | undefined;
          if (roarFloorRing) {
            const floorScale = 0.95 + tNorm * 0.32;
            roarFloorRing.scale.setScalar(floorScale);
          }
          const roarSparks = effParts.roarSparks as THREE.Group | undefined;
          if (roarSparks) {
            const shardDist = 0.45 + tNorm * 0.92;
            const shardScale = Math.max(0.25, 1.0 - tNorm * 0.55);
            for (let si = 0; si < roarSparks.children.length; si++) {
              const sMesh = roarSparks.children[si];
              const su = sMesh.userData;
              sMesh.position.set(
                (su.dirX ?? 0) * shardDist,
                (su.baseY ?? 0) * (1.0 - tNorm * 0.4),
                (su.dirZ ?? 1) * shardDist
              );
              sMesh.scale.set(shardScale, shardScale, shardScale * 1.25);
            }
          }
          const mats = effParts.mats as THREE.MeshBasicMaterial[];
          const baseOpacities = [0.95, 0.86, 0.74, 0.62, 0.92];
          for (let ci = 0; ci < mats.length; ci++) {
            if (mats[ci]) {
              mats[ci].opacity = fade * (baseOpacities[ci] ?? 0.8);
            }
          }
        } else if (eff.type === 'borealis_frost') {
          mesh.position.set(eff.x, 1.04, eff.y);
          mesh.rotation.set(0, yaw, 0);
          const frostBeamCore = effParts.frostBeamCore as THREE.Object3D | undefined;
          const frostBeamOuter = effParts.frostBeamOuter as THREE.Object3D | undefined;
          const mistGroup = effParts.mistGroup as THREE.Group | undefined;
          const shardGroup = effParts.shardGroup as THREE.Group | undefined;
          const mistMats = effParts.mistMats as THREE.MeshBasicMaterial[];
          const shardMats = effParts.shardMats as THREE.MeshBasicMaterial[];
          const beamMats = (effParts.beamMats as THREE.MeshBasicMaterial[] | undefined) || [];
          const expand = Math.min(1.0, tNorm * 1.7);
          const fade = tNorm > 0.62 ? Math.max(0, 1.0 - (tNorm - 0.62) / 0.38) : 1.0;

          if (frostBeamCore) {
            const wScale = 0.72 + expand * 0.42;
            frostBeamCore.scale.set(wScale, expand, wScale);
            frostBeamCore.position.z = 1.65 * expand;
          }
          if (frostBeamOuter) {
            const wScale = 0.70 + expand * 0.48;
            frostBeamOuter.scale.set(wScale, expand, wScale);
            frostBeamOuter.position.z = 1.82 * expand;
          }
          if (beamMats[0]) beamMats[0].opacity = 0.78 * fade;
          if (beamMats[1]) beamMats[1].opacity = 0.44 * fade;

          if (mistGroup) {
            for (let mi = 0; mi < mistGroup.children.length; mi++) {
              const puff = mistGroup.children[mi];
              const u = puff.userData;
              puff.position.z = (u.baseZ ?? 1.0) * expand;
              puff.position.x = (u.baseX ?? 0) * expand + Math.sin(time * 16 + mi) * 0.08;
              puff.position.y = (u.baseY ?? 0) + Math.cos(time * 14 + mi) * 0.06;
              const s = (u.baseScale ?? 1.0) * (0.55 + expand * 0.75);
              puff.scale.setScalar(s);
            }
          }
          const mistOpacity = 0.65 * fade;
          for (let mi = 0; mi < mistMats.length; mi++) {
            mistMats[mi].opacity = mistOpacity;
          }
          if (shardGroup) {
            shardGroup.scale.set(0.65 + expand * 0.55, 0.65 + expand * 0.55, Math.max(0.2, expand));
          }
          const shardOpacity = 0.90 * fade;
          for (let si = 0; si < shardMats.length; si++) {
            shardMats[si].opacity = shardOpacity;
          }
        } else if (eff.type === 'bazooka_beam') {
          mesh.position.set(eff.x, 0.64, eff.y);
          mesh.rotation.set(0, yaw, 0);
          const beamLen = eff.length ?? 6.0;
          const widthEnv = Math.sin(Math.min(1.0, tNorm) * Math.PI);
          mesh.scale.set(0.45 + widthEnv * 0.85, 0.45 + widthEnv * 0.85, beamLen);
          if (effParts.outerMat) effParts.outerMat.opacity = 0.78 * widthEnv;
          if (effParts.coreMat) effParts.coreMat.opacity = 0.96 * widthEnv;
          if (effParts.muzzleMat) effParts.muzzleMat.opacity = 0.92 * widthEnv;
        } else if (eff.type === 'aegis_burst') {
          mesh.position.set(eff.x, 0, eff.y);
          mesh.rotation.set(0, 0, 0);
          mesh.scale.setScalar(1);
          const targetRadius = eff.radius ?? 2.25;
          const easeOut = 1.0 - Math.pow(1.0 - tNorm, 2.6);
          const curRadius = 0.65 + (targetRadius - 0.65) * easeOut;
          const fade = tNorm < 0.2 ? 1.0 : Math.max(0, 1.0 - (tNorm - 0.2) / 0.8);

          const burstDome = effParts.burstDome as THREE.Object3D | undefined;
          const burstCore = effParts.burstCore as THREE.Object3D | undefined;
          const burstShockRing = effParts.burstShockRing as THREE.Object3D | undefined;
          const burstFloorRing = effParts.burstFloorRing as THREE.Object3D | undefined;
          const burstShards = effParts.burstShards as THREE.Group | undefined;
          const burstMats = effParts.burstMats as THREE.MeshBasicMaterial[];

          if (burstDome) {
            burstDome.scale.set(curRadius, 0.56 * curRadius, curRadius);
          }
          if (burstCore) {
            const coreScale = (0.4 + easeOut * 0.65) * curRadius * 0.52;
            burstCore.scale.setScalar(coreScale);
          }
          if (burstShockRing) {
            burstShockRing.scale.set(curRadius * 0.98, curRadius * 0.98, 1);
            burstShockRing.position.y = 0.36 + easeOut * 0.24;
          }
          if (burstFloorRing) {
            burstFloorRing.scale.set(curRadius, curRadius, 1);
          }
          if (burstShards) {
            const shardDist = 0.45 + easeOut * (targetRadius - 0.35);
            for (let si = 0; si < burstShards.children.length; si++) {
              const sh = burstShards.children[si];
              const u = sh.userData;
              sh.position.set(
                (u.dirX ?? 1) * shardDist,
                (u.baseY ?? 0.35) + Math.sin(tNorm * Math.PI) * 0.45,
                (u.dirZ ?? 0) * shardDist
              );
              sh.rotation.x = time * 12 + si;
              sh.rotation.y = time * 10 + si;
              sh.scale.setScalar(Math.max(0.1, (1.15 - tNorm * 0.8)));
            }
          }

          if (burstMats[0]) burstMats[0].opacity = 0.46 * fade;
          if (burstMats[1]) burstMats[1].opacity = 0.85 * Math.max(0, 1 - tNorm * 1.35);
          if (burstMats[2]) burstMats[2].opacity = 0.92 * fade;
          if (burstMats[3]) burstMats[3].opacity = 0.65 * fade;
          if (burstMats[4]) burstMats[4].opacity = 0.95 * fade;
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

          const bhHalo = effParts.bhHalo as THREE.Object3D | undefined;
          const bhDisc = effParts.bhDisc as THREE.Object3D | undefined;
          const bhSparks = effParts.bhSparks as THREE.Group | undefined;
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
    if (this.mountEffectMeshes.size > this.reusableActiveMountEffects.size) {
      for (const [id, mesh] of this.mountEffectMeshes) {
        if (!this.reusableActiveMountEffects.has(id)) {
          const effTypeKey = (mesh.userData.effTypeKey as string) || 'umbra_blackhole';
          this.releaseToPool(this.mountEffectPools, effTypeKey, mesh);
          this.mountEffectMeshes.delete(id);
        }
      }
    }
  }

  private syncDefenseTowers(
    state: GameState,
    time: number,
    deltaTime: number,
    shadowsEnabled: boolean
  ): void {
    const defense = state.deathmatch?.defense;
    if (!defense) {
      if (this.defenseTowerMeshes.size > 0) {
        for (const mesh of this.defenseTowerMeshes.values()) {
          mesh.visible = false;
        }
      }
      return;
    }

    const parentGroup = this.groups.defenseTowersGroup || this.groups.itemsGroup;
    const cols = state.grid[0]?.length || 30;
    const rows = state.grid.length || 15;
    for (let i = 0; i < DEFENSE_TEAMS.length; i++) {
      const team = DEFENSE_TEAMS[i];
      const tower = defense.towers[team];
      if (!tower) continue;

      let mesh = this.defenseTowerMeshes.get(team);
      if (!mesh) {
        mesh = createDefenseTowerMesh(team);
        setEntityShadows(mesh, shadowsEnabled);
        parentGroup.add(mesh);
        this.defenseTowerMeshes.set(team, mesh);
      } else if (mesh.parent !== parentGroup) {
        parentGroup.add(mesh);
      }

      const isDestroyedTarget = defense.destroyedTowerTeam === team;
      const destElapsed = isDestroyedTarget ? defense.destructionElapsed : 0;

      mesh.visible = true;
      mesh.position.set(tower.x, 0, tower.y);
      mesh.rotation.y = team === 'blue' ? Math.PI * 0.5 : -Math.PI * 0.5;
      updateDefenseTowerVisuals(mesh, {
        hp: tower.hp,
        maxHp: tower.maxHp,
        shieldOpen: tower.shieldOpen,
        hitFlashTimer: tower.lastHitFlashTimer,
        timeSec: time,
        deltaTime,
        destructionElapsed: destElapsed,
      });

      if (isDestroyedTarget && destElapsed >= 1.1 && !this.triggeredTowerExplosions.has(team)) {
        this.triggeredTowerExplosions.add(team);
        this.towerDestruction.spawnExplosion(parentGroup, tower.x, tower.y, team, cols, rows);
      }
    }

    if (this.towerDestruction.hasActiveBursts()) {
      this.towerDestruction.update(deltaTime);
    }
  }
}
