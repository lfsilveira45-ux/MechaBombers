import * as THREE from 'three';
import { ArenaTheme, CharacterId } from '../../game/types';
import { CHARACTERS } from '../../game/constants';
import { getSmokePuffSoftTexture, getDeathFlashStarTexture } from '../textureGenerator';

const sharedDebrisGeom = new THREE.BoxGeometry(0.18, 0.18, 0.18);
const sharedPuffGeom = new THREE.DodecahedronGeometry(0.22, 0);
const sharedFlashGeom = new THREE.SphereGeometry(0.38, 12, 12);
const sharedRespawnAuraGeom = new THREE.OctahedronGeometry(0.105, 0);
const sharedShardGeoms = [
  new THREE.BoxGeometry(0.14, 0.14, 0.14),
  new THREE.BoxGeometry(0.18, 0.10, 0.10),
  new THREE.TetrahedronGeometry(0.13),
  new THREE.CylinderGeometry(0.06, 0.08, 0.14, 6),
];

for (const item of [
  sharedDebrisGeom,
  sharedPuffGeom,
  sharedFlashGeom,
  sharedRespawnAuraGeom,
  ...sharedShardGeoms,
] as Array<{ userData: Record<string, any> }>) {
  item.userData.isSharedCache = true;
}

const charDeathColorsCache = new Map<CharacterId, number[]>();

function getCharDeathColors(charId: CharacterId): number[] {
  let colors = charDeathColorsCache.get(charId);
  if (!colors) {
    const charDef = CHARACTERS[charId] || CHARACTERS.vektor;
    colors = [
      parseInt(charDef.bodyColor.slice(1), 16),
      parseInt(charDef.suitColor.slice(1), 16),
      parseInt(charDef.visorColor.slice(1), 16),
      0xffffff,
      0xff9900,
      0x475569,
    ];
    charDeathColorsCache.set(charId, colors);
  }
  return colors;
}

const MAX_DEBRIS = 48;
const MAX_PUFFS = 72;
const MAX_FLASHES = 8;
const MAX_SHARDS_PER_SHAPE = 32;
const MAX_RESPAWN_AURA = 140;

interface DebrisSlot {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  colorHex: number;
}

interface PuffSlot {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  initialScale: number;
}

interface FlashSlot {
  x: number;
  y: number;
  z: number;
  vy: number;
  life: number;
  maxLife: number;
  initialScale: number;
}

interface ShardSlot {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  avx: number;
  avy: number;
  avz: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  initialScale: number;
  colorHex: number;
}

interface RespawnAuraSlot {
  ownerId: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  life: number;
  maxLife: number;
  initialScale: number;
  colorHex: number;
}

function createInstanceOpacityMaterial(
  transparent: boolean,
  options?: {
    map?: THREE.Texture;
    blending?: THREE.Blending;
    depthWrite?: boolean;
    tag?: string;
  }
): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: options?.map ?? null,
    transparent,
    opacity: 1.0,
    blending: options?.blending ?? THREE.NormalBlending,
    depthWrite: options?.depthWrite ?? !transparent,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aInstanceOpacity;\nvarying float vInstanceOpacity;\n'
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvInstanceOpacity = aInstanceOpacity;\n'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vInstanceOpacity;\n'
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.a *= vInstanceOpacity;\n'
      );
  };
  mat.customProgramCacheKey = () =>
    `instanced_opacity_${transparent ? 't' : 'o'}_${options?.tag ?? 'plain'}`;
  return mat;
}

export class ParticleSystem {
  private debrisGroup: THREE.Group;

  private debrisMat: THREE.MeshBasicMaterial;
  private debrisInstMesh: THREE.InstancedMesh;
  private activeDebris: DebrisSlot[] = [];
  private debrisStructPool: DebrisSlot[] = [];

  private puffMat: THREE.MeshBasicMaterial;
  private puffOpacityAttr: THREE.InstancedBufferAttribute;
  private puffInstMesh: THREE.InstancedMesh;
  private activePuffs: PuffSlot[] = [];
  private puffStructPool: PuffSlot[] = [];

  private flashMat: THREE.MeshBasicMaterial;
  private flashOpacityAttr: THREE.InstancedBufferAttribute;
  private flashInstMesh: THREE.InstancedMesh;
  private activeFlashes: FlashSlot[] = [];
  private flashStructPool: FlashSlot[] = [];

  private shardMat: THREE.MeshBasicMaterial;
  private shardOpacityAttrs: THREE.InstancedBufferAttribute[] = [];
  private shardInstMeshes: THREE.InstancedMesh[] = [];
  private activeShardsByShape: ShardSlot[][] = [[], [], [], []];
  private shardStructPool: ShardSlot[] = [];

  private respawnAuraMat: THREE.MeshBasicMaterial;
  private respawnAuraOpacityAttr: THREE.InstancedBufferAttribute;
  private respawnAuraInstMesh: THREE.InstancedMesh;
  private activeRespawnAura: RespawnAuraSlot[] = [];
  private respawnAuraStructPool: RespawnAuraSlot[] = [];
  private respawnEmitAccum = new Map<number, number>();

  private quality: 'low' | 'high' = 'high';
  private densityScale = 1.0;

  private readonly tempPos = new THREE.Vector3();
  private readonly tempEuler = new THREE.Euler();
  private readonly tempQuat = new THREE.Quaternion();
  private readonly tempScale = new THREE.Vector3();
  private readonly tempMat = new THREE.Matrix4();
  private readonly tempColor = new THREE.Color();

  constructor(debrisGroup: THREE.Group) {
    this.debrisGroup = debrisGroup;

    // 1. Block debris InstancedMesh
    this.debrisMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.debrisInstMesh = new THREE.InstancedMesh(
      sharedDebrisGeom,
      this.debrisMat,
      MAX_DEBRIS
    );
    this.debrisInstMesh.setColorAt(0, this.tempColor.setHex(0xffffff));
    this.debrisInstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.debrisInstMesh.frustumCulled = false;
    this.debrisInstMesh.castShadow = false;
    this.debrisInstMesh.receiveShadow = false;
    this.debrisInstMesh.matrixAutoUpdate = false;
    this.debrisInstMesh.count = 0;

    // 2. Mount smoke puffs InstancedMesh (per-instance opacity shader + soft puff texture)
    this.puffMat = createInstanceOpacityMaterial(true, {
      map: getSmokePuffSoftTexture(),
      depthWrite: false,
      tag: 'puff',
    });
    const puffGeom = sharedPuffGeom.clone();
    const puffOpArr = new Float32Array(MAX_PUFFS);
    puffOpArr.fill(1.0);
    this.puffOpacityAttr = new THREE.InstancedBufferAttribute(puffOpArr, 1);
    this.puffOpacityAttr.setUsage(THREE.DynamicDrawUsage);
    puffGeom.setAttribute('aInstanceOpacity', this.puffOpacityAttr);
    this.puffInstMesh = new THREE.InstancedMesh(puffGeom, this.puffMat, MAX_PUFFS);
    this.puffInstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.puffInstMesh.frustumCulled = false;
    this.puffInstMesh.castShadow = false;
    this.puffInstMesh.receiveShadow = false;
    this.puffInstMesh.matrixAutoUpdate = false;
    this.puffInstMesh.count = 0;

    // 3. Death flash InstancedMesh (additive radiant burst texture)
    this.flashMat = createInstanceOpacityMaterial(true, {
      map: getDeathFlashStarTexture(),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      tag: 'flash',
    });
    const flashGeom = sharedFlashGeom.clone();
    const flashOpArr = new Float32Array(MAX_FLASHES);
    flashOpArr.fill(1.0);
    this.flashOpacityAttr = new THREE.InstancedBufferAttribute(flashOpArr, 1);
    this.flashOpacityAttr.setUsage(THREE.DynamicDrawUsage);
    flashGeom.setAttribute('aInstanceOpacity', this.flashOpacityAttr);
    this.flashInstMesh = new THREE.InstancedMesh(flashGeom, this.flashMat, MAX_FLASHES);
    this.flashInstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.flashInstMesh.frustumCulled = false;
    this.flashInstMesh.castShadow = false;
    this.flashInstMesh.receiveShadow = false;
    this.flashInstMesh.matrixAutoUpdate = false;
    this.flashInstMesh.count = 0;

    // 4. Death shards (4 shapes x InstancedMesh with per-instance color & opacity)
    this.shardMat = createInstanceOpacityMaterial(true);
    for (let s = 0; s < sharedShardGeoms.length; s++) {
      const sGeom = sharedShardGeoms[s].clone();
      const sOpArr = new Float32Array(MAX_SHARDS_PER_SHAPE);
      sOpArr.fill(1.0);
      const sOpAttr = new THREE.InstancedBufferAttribute(sOpArr, 1);
      sOpAttr.setUsage(THREE.DynamicDrawUsage);
      sGeom.setAttribute('aInstanceOpacity', sOpAttr);
      this.shardOpacityAttrs.push(sOpAttr);

      const inst = new THREE.InstancedMesh(sGeom, this.shardMat, MAX_SHARDS_PER_SHAPE);
      inst.setColorAt(0, this.tempColor.setHex(0xffffff));
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      inst.frustumCulled = false;
      inst.castShadow = false;
      inst.receiveShadow = false;
      inst.matrixAutoUpdate = false;
      inst.count = 0;
      this.shardInstMeshes.push(inst);
    }

    // 5. Post-respawn body-color aura particles (per-instance color + opacity)
    this.respawnAuraMat = createInstanceOpacityMaterial(true, {
      depthWrite: false,
      tag: 'respawn_aura',
    });
    const auraGeom = sharedRespawnAuraGeom.clone();
    const auraOpArr = new Float32Array(MAX_RESPAWN_AURA);
    auraOpArr.fill(1.0);
    this.respawnAuraOpacityAttr = new THREE.InstancedBufferAttribute(auraOpArr, 1);
    this.respawnAuraOpacityAttr.setUsage(THREE.DynamicDrawUsage);
    auraGeom.setAttribute('aInstanceOpacity', this.respawnAuraOpacityAttr);
    this.respawnAuraInstMesh = new THREE.InstancedMesh(auraGeom, this.respawnAuraMat, MAX_RESPAWN_AURA);
    this.respawnAuraInstMesh.setColorAt(0, this.tempColor.setHex(0xffffff));
    this.respawnAuraInstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.respawnAuraInstMesh.frustumCulled = false;
    this.respawnAuraInstMesh.castShadow = false;
    this.respawnAuraInstMesh.receiveShadow = false;
    this.respawnAuraInstMesh.matrixAutoUpdate = false;
    this.respawnAuraInstMesh.count = 0;

    this.ensureAttached();
  }

  private ensureAttached(): void {
    if (this.debrisInstMesh.parent !== this.debrisGroup) this.debrisGroup.add(this.debrisInstMesh);
    if (this.puffInstMesh.parent !== this.debrisGroup) this.debrisGroup.add(this.puffInstMesh);
    if (this.flashInstMesh.parent !== this.debrisGroup) this.debrisGroup.add(this.flashInstMesh);
    if (this.respawnAuraInstMesh.parent !== this.debrisGroup) {
      this.debrisGroup.add(this.respawnAuraInstMesh);
    }
    for (let s = 0; s < this.shardInstMeshes.length; s++) {
      if (this.shardInstMeshes[s].parent !== this.debrisGroup) {
        this.debrisGroup.add(this.shardInstMeshes[s]);
      }
    }
  }

  public preWarm(arenaMidX: number, arenaMidZ: number): void {
    this.ensureAttached();
    this.tempPos.set(arenaMidX, -50, arenaMidZ);
    this.tempQuat.identity();
    this.tempScale.setScalar(0.001);
    this.tempMat.compose(this.tempPos, this.tempQuat, this.tempScale);
    this.tempColor.setHex(0xffffff);

    this.debrisInstMesh.setMatrixAt(0, this.tempMat);
    this.debrisInstMesh.setColorAt(0, this.tempColor);
    this.debrisInstMesh.count = 1;
    this.debrisInstMesh.instanceMatrix.needsUpdate = true;
    if (this.debrisInstMesh.instanceColor) this.debrisInstMesh.instanceColor.needsUpdate = true;

    this.puffInstMesh.setMatrixAt(0, this.tempMat);
    this.puffOpacityAttr.setX(0, 1.0);
    this.puffInstMesh.count = 1;
    this.puffInstMesh.instanceMatrix.needsUpdate = true;
    this.puffOpacityAttr.needsUpdate = true;

    this.flashInstMesh.setMatrixAt(0, this.tempMat);
    this.flashOpacityAttr.setX(0, 1.0);
    this.flashInstMesh.count = 1;
    this.flashInstMesh.instanceMatrix.needsUpdate = true;
    this.flashOpacityAttr.needsUpdate = true;

    for (let s = 0; s < this.shardInstMeshes.length; s++) {
      const inst = this.shardInstMeshes[s];
      inst.setMatrixAt(0, this.tempMat);
      inst.setColorAt(0, this.tempColor);
      this.shardOpacityAttrs[s].setX(0, 1.0);
      inst.count = 1;
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      this.shardOpacityAttrs[s].needsUpdate = true;
    }

    this.respawnAuraInstMesh.setMatrixAt(0, this.tempMat);
    this.respawnAuraInstMesh.setColorAt(0, this.tempColor);
    this.respawnAuraOpacityAttr.setX(0, 1.0);
    this.respawnAuraInstMesh.count = 1;
    this.respawnAuraInstMesh.instanceMatrix.needsUpdate = true;
    if (this.respawnAuraInstMesh.instanceColor) this.respawnAuraInstMesh.instanceColor.needsUpdate = true;
    this.respawnAuraOpacityAttr.needsUpdate = true;
  }

  public finishPreWarm(): void {
    this.debrisInstMesh.count = this.activeDebris.length;
    this.puffInstMesh.count = this.activePuffs.length;
    this.flashInstMesh.count = this.activeFlashes.length;
    this.respawnAuraInstMesh.count = this.activeRespawnAura.length;
    for (let s = 0; s < this.shardInstMeshes.length; s++) {
      this.shardInstMeshes[s].count = this.activeShardsByShape[s].length;
    }
  }

  public resetForRebuild(): void {
    for (let i = 0; i < this.activeDebris.length; i++) {
      if (this.debrisStructPool.length < MAX_DEBRIS) this.debrisStructPool.push(this.activeDebris[i]);
    }
    this.activeDebris.length = 0;

    for (let i = 0; i < this.activePuffs.length; i++) {
      if (this.puffStructPool.length < MAX_PUFFS) this.puffStructPool.push(this.activePuffs[i]);
    }
    this.activePuffs.length = 0;

    for (let i = 0; i < this.activeFlashes.length; i++) {
      if (this.flashStructPool.length < MAX_FLASHES) this.flashStructPool.push(this.activeFlashes[i]);
    }
    this.activeFlashes.length = 0;

    for (let i = 0; i < this.activeRespawnAura.length; i++) {
      if (this.respawnAuraStructPool.length < MAX_RESPAWN_AURA) {
        this.respawnAuraStructPool.push(this.activeRespawnAura[i]);
      }
    }
    this.activeRespawnAura.length = 0;
    this.respawnEmitAccum.clear();

    for (let s = 0; s < this.activeShardsByShape.length; s++) {
      const list = this.activeShardsByShape[s];
      for (let i = 0; i < list.length; i++) {
        if (this.shardStructPool.length < 128) this.shardStructPool.push(list[i]);
      }
      list.length = 0;
    }

    this.ensureAttached();
    this.finishPreWarm();
  }

  public setQuality(quality: 'low' | 'high'): void {
    this.quality = quality;
  }

  public getQuality(): 'low' | 'high' {
    return this.quality;
  }

  public setDensityScale(scale: number): void {
    this.densityScale = Math.max(0.25, Math.min(1.0, scale));
  }

  public getDensityScale(): number {
    return this.densityScale;
  }

  public getActiveParticleCount(): number {
    let shards = 0;
    for (let s = 0; s < this.activeShardsByShape.length; s++) {
      shards += this.activeShardsByShape[s].length;
    }
    return (
      this.activeDebris.length +
      this.activePuffs.length +
      this.activeFlashes.length +
      shards
    );
  }

  public getPoolStats(): { activeParticles: number; pooledParticles: number } {
    return {
      activeParticles: this.getActiveParticleCount(),
      pooledParticles:
        this.debrisStructPool.length +
        this.puffStructPool.length +
        this.flashStructPool.length +
        this.shardStructPool.length,
    };
  }

  public trimIdlePools(retainRatio = 0.25): void {
    const ratio = Math.max(0, Math.min(1, retainRatio));
    const trimArr = <T>(arr: T[], maxKeep: number) => {
      const target = Math.min(arr.length, Math.max(4, Math.ceil(maxKeep * ratio)));
      if (arr.length > target) arr.length = target;
    };
    trimArr(this.debrisStructPool, MAX_DEBRIS);
    trimArr(this.puffStructPool, MAX_PUFFS);
    trimArr(this.flashStructPool, MAX_FLASHES);
    trimArr(this.shardStructPool, 128);
  }

  public spawnBlockDebris(x: number, y: number, theme: ArenaTheme): void {
    const cap = Math.max(6, Math.round((this.quality === 'low' ? 16 : 28) * this.densityScale));
    if (this.activeDebris.length > cap) return;

    const colorHex = theme === 'lava' ? 0xea580c : theme === 'factory' ? 0x0284c7 : 0xa16207;
    const baseDebris = this.quality === 'low' ? 2 : 4;
    const debrisCount = Math.max(1, Math.round(baseDebris * this.densityScale));

    for (let i = 0; i < debrisCount; i++) {
      if (this.activeDebris.length >= MAX_DEBRIS) break;
      const px = x + (Math.random() - 0.5) * 0.5;
      const py = 0.4;
      const pz = y + (Math.random() - 0.5) * 0.5;
      const vx = (Math.random() - 0.5) * 4.0;
      const vy = 2.2 + Math.random() * 2.5;
      const vz = (Math.random() - 0.5) * 4.0;

      const slot = this.debrisStructPool.pop();
      if (slot) {
        slot.x = px;
        slot.y = py;
        slot.z = pz;
        slot.rx = 0;
        slot.ry = 0;
        slot.vx = vx;
        slot.vy = vy;
        slot.vz = vz;
        slot.life = 0.5;
        slot.colorHex = colorHex;
        this.activeDebris.push(slot);
      } else {
        this.activeDebris.push({
          x: px,
          y: py,
          z: pz,
          rx: 0,
          ry: 0,
          vx,
          vy,
          vz,
          life: 0.5,
          colorHex,
        });
      }
    }
  }

  public spawnMountSmokePoof(x: number, y: number): void {
    const baseCount = this.quality === 'low' ? 10 : 18;
    const count = Math.max(4, Math.round(baseCount * this.densityScale));
    for (let i = 0; i < count; i++) {
      if (this.activePuffs.length >= MAX_PUFFS) break;
      const angle = (i * Math.PI * 2) / count + (Math.random() - 0.5) * 0.3;
      const speed = 1.4 + Math.random() * 2.2;
      const px = x + (Math.random() - 0.5) * 0.25;
      const py = 0.35 + Math.random() * 0.35;
      const pz = y + (Math.random() - 0.5) * 0.25;
      const initScale = 0.85 + Math.random() * 0.55;
      const vx = Math.cos(angle) * speed;
      const vy = 1.2 + Math.random() * 2.5;
      const vz = Math.sin(angle) * speed;
      const rx = Math.random() * 6;
      const ry = Math.random() * 6;

      const slot = this.puffStructPool.pop();
      if (slot) {
        slot.x = px;
        slot.y = py;
        slot.z = pz;
        slot.rx = rx;
        slot.ry = ry;
        slot.vx = vx;
        slot.vy = vy;
        slot.vz = vz;
        slot.life = 0.42;
        slot.maxLife = 0.42;
        slot.initialScale = initScale;
        this.activePuffs.push(slot);
      } else {
        this.activePuffs.push({
          x: px,
          y: py,
          z: pz,
          rx,
          ry,
          vx,
          vy,
          vz,
          life: 0.42,
          maxLife: 0.42,
          initialScale: initScale,
        });
      }
    }
  }

  public spawnAobaBioShieldBurst(x: number, y: number, mountType?: string): void {
    const cyanColors =
      mountType === 'green_turtle'
        ? [0x76ff03, 0x4ade80, 0xa3e635, 0xffffff]
        : mountType === 'pink_digger'
        ? [0xff8c00, 0xffb703, 0xf97316, 0xffffff]
        : mountType === 'red_flyer'
        ? [0xd946ef, 0xe879f9, 0xa855f7, 0xffffff]
        : mountType === 'golden_lion'
        ? [0xfacc15, 0xfde047, 0xf59e0b, 0xffffff]
        : mountType === 'frost_dragon'
        ? [0x00dfff, 0x79e9ff, 0x12bfff, 0xe9ffff]
        : [0x00e5ff, 0x38bdf8, 0x67e8f9, 0xffffff];
    const baseCount = this.quality === 'low' ? 12 : 22;
    const count = Math.max(6, Math.round(baseCount * this.densityScale));

    for (let i = 0; i < count; i++) {
      const shapeIdx = i % sharedShardGeoms.length;
      const shapeList = this.activeShardsByShape[shapeIdx];
      if (shapeList.length >= MAX_SHARDS_PER_SHAPE) continue;

      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const speed = 2.6 + Math.random() * 3.2;
      const colorHex = cyanColors[i % cyanColors.length];
      const px = x + Math.cos(angle) * 0.25;
      const py = 0.48 + Math.random() * 0.45;
      const pz = y + Math.sin(angle) * 0.25;
      const vx = Math.cos(angle) * speed;
      const vy = 1.6 + Math.random() * 2.4;
      const vz = Math.sin(angle) * speed;

      const slot = this.shardStructPool.pop();
      if (slot) {
        slot.x = px;
        slot.y = py;
        slot.z = pz;
        slot.rx = 0;
        slot.ry = 0;
        slot.rz = 0;
        slot.avx = (Math.random() - 0.5) * 18;
        slot.avy = (Math.random() - 0.5) * 18;
        slot.avz = (Math.random() - 0.5) * 18;
        slot.vx = vx;
        slot.vy = vy;
        slot.vz = vz;
        slot.life = 0.48;
        slot.maxLife = 0.48;
        slot.initialScale = 0.72 + Math.random() * 0.35;
        slot.colorHex = colorHex;
        shapeList.push(slot);
      } else {
        shapeList.push({
          x: px,
          y: py,
          z: pz,
          rx: 0,
          ry: 0,
          rz: 0,
          avx: (Math.random() - 0.5) * 18,
          avy: (Math.random() - 0.5) * 18,
          avz: (Math.random() - 0.5) * 18,
          vx,
          vy,
          vz,
          life: 0.48,
          maxLife: 0.48,
          initialScale: 0.72 + Math.random() * 0.35,
          colorHex,
        });
      }
    }
  }

  public spawnDeathExplosion(posX: number, posY: number, posZ: number, charId: CharacterId): void {
    const colors = getCharDeathColors(charId);

    if (this.activeFlashes.length < MAX_FLASHES) {
      const fSlot = this.flashStructPool.pop();
      if (fSlot) {
        fSlot.x = posX;
        fSlot.y = posY;
        fSlot.z = posZ;
        fSlot.vy = 0.4;
        fSlot.life = 0.22;
        fSlot.maxLife = 0.22;
        fSlot.initialScale = 2.2;
        this.activeFlashes.push(fSlot);
      } else {
        this.activeFlashes.push({
          x: posX,
          y: posY,
          z: posZ,
          vy: 0.4,
          life: 0.22,
          maxLife: 0.22,
          initialScale: 2.2,
        });
      }
    }

    const baseShards = this.quality === 'low' ? 22 : 45;
    const count = Math.max(8, Math.round(baseShards * this.densityScale));
    for (let i = 0; i < count; i++) {
      const shapeIdx = i % sharedShardGeoms.length;
      const shapeList = this.activeShardsByShape[shapeIdx];
      if (shapeList.length >= MAX_SHARDS_PER_SHAPE) continue;

      const colorHex = colors[i % colors.length];
      const px = posX + (Math.random() - 0.5) * 0.25;
      const py = posY + (Math.random() - 0.5) * 0.25;
      const pz = posZ + (Math.random() - 0.5) * 0.25;
      const initScale = 0.85 + Math.random() * 0.5;

      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI;
      const speed = 4.0 + Math.random() * 4.6;
      const vx = Math.cos(theta) * Math.cos(phi) * speed;
      const vy = Math.sin(phi) * speed + 3.2;
      const vz = Math.sin(theta) * Math.cos(phi) * speed;
      const avx = (Math.random() - 0.5) * 26;
      const avy = (Math.random() - 0.5) * 26;
      const avz = (Math.random() - 0.5) * 26;

      const slot = this.shardStructPool.pop();
      if (slot) {
        slot.x = px;
        slot.y = py;
        slot.z = pz;
        slot.rx = 0;
        slot.ry = 0;
        slot.rz = 0;
        slot.avx = avx;
        slot.avy = avy;
        slot.avz = avz;
        slot.vx = vx;
        slot.vy = vy;
        slot.vz = vz;
        slot.life = 0.55;
        slot.maxLife = 0.55;
        slot.initialScale = initScale;
        slot.colorHex = colorHex;
        shapeList.push(slot);
      } else {
        shapeList.push({
          x: px,
          y: py,
          z: pz,
          rx: 0,
          ry: 0,
          rz: 0,
          avx,
          avy,
          avz,
          vx,
          vy,
          vz,
          life: 0.55,
          maxLife: 0.55,
          initialScale: initScale,
          colorHex,
        });
      }
    }
  }

  public spawnDeathFragments(x: number, y: number, charId: CharacterId): void {
    this.spawnDeathExplosion(x, 0.45, y, charId);
  }

  private spawnRespawnAuraParticle(
    ownerId: number,
    x: number,
    y: number,
    colorHex: number,
    isBurst: boolean
  ): void {
    if (this.activeRespawnAura.length >= MAX_RESPAWN_AURA) {
      const recycled = this.activeRespawnAura.shift();
      if (recycled && this.respawnAuraStructPool.length < MAX_RESPAWN_AURA) {
        this.respawnAuraStructPool.push(recycled);
      }
    }
    const ang = Math.random() * Math.PI * 2;
    const rad = isBurst ? 0.12 + Math.random() * 0.28 : 0.24 + Math.random() * 0.28;
    const radialSpeed = isBurst ? 0.9 + Math.random() * 1.1 : 0.18 + Math.random() * 0.25;
    const life = isBurst ? 0.55 + Math.random() * 0.25 : 0.45 + Math.random() * 0.30;
    const slot = this.respawnAuraStructPool.pop();
    const px = x + Math.cos(ang) * rad;
    const pz = y + Math.sin(ang) * rad;
    const py = isBurst ? 0.22 + Math.random() * 0.85 : 0.12 + Math.random() * 0.55;
    const vx = Math.cos(ang) * radialSpeed;
    const vz = Math.sin(ang) * radialSpeed;
    const vy = isBurst ? 1.1 + Math.random() * 1.1 : 0.95 + Math.random() * 0.65;
    const initScale = isBurst ? 1.05 + Math.random() * 0.4 : 0.72 + Math.random() * 0.4;
    if (slot) {
      slot.ownerId = ownerId;
      slot.x = px;
      slot.y = py;
      slot.z = pz;
      slot.vx = vx;
      slot.vy = vy;
      slot.vz = vz;
      slot.rx = Math.random() * Math.PI;
      slot.ry = Math.random() * Math.PI;
      slot.life = life;
      slot.maxLife = life;
      slot.initialScale = initScale;
      slot.colorHex = colorHex;
      this.activeRespawnAura.push(slot);
    } else {
      this.activeRespawnAura.push({
        ownerId,
        x: px,
        y: py,
        z: pz,
        vx,
        vy,
        vz,
        rx: Math.random() * Math.PI,
        ry: Math.random() * Math.PI,
        life,
        maxLife: life,
        initialScale: initScale,
        colorHex,
      });
    }
  }

  public emitRespawnAura(
    ownerId: number,
    x: number,
    y: number,
    charId: CharacterId,
    deltaTime: number,
    triggerBurst = false
  ): void {
    const charDef = CHARACTERS[charId] || CHARACTERS.vektor;
    const colorHex = parseInt(charDef.bodyColor.slice(1), 16);

    if (triggerBurst) {
      const burstCount = Math.max(6, Math.round(12 * this.densityScale));
      for (let i = 0; i < burstCount; i++) {
        this.spawnRespawnAuraParticle(ownerId, x, y, colorHex, true);
      }
      this.respawnEmitAccum.set(ownerId, 0);
    }

    const rate = 18 * this.densityScale;
    const acc = (this.respawnEmitAccum.get(ownerId) || 0) + Math.max(0, deltaTime) * rate;
    const emitCount = Math.min(4, Math.floor(acc));
    this.respawnEmitAccum.set(ownerId, acc - emitCount);
    for (let i = 0; i < emitCount; i++) {
      this.spawnRespawnAuraParticle(ownerId, x, y, colorHex, false);
    }
  }

  public clearRespawnAura(ownerId: number): void {
    this.respawnEmitAccum.delete(ownerId);
    for (let i = this.activeRespawnAura.length - 1; i >= 0; i--) {
      if (this.activeRespawnAura[i].ownerId === ownerId) {
        const removed = this.activeRespawnAura[i];
        const last = this.activeRespawnAura.pop()!;
        if (i < this.activeRespawnAura.length) {
          this.activeRespawnAura[i] = last;
        }
        if (this.respawnAuraStructPool.length < MAX_RESPAWN_AURA) {
          this.respawnAuraStructPool.push(removed);
        }
      }
    }
  }

  public update(deltaTime: number): void {
    // 1. Update Block Debris Instances
    if (this.activeDebris.length > 0 || this.debrisInstMesh.count > 0) {
      this.tempScale.set(1, 1, 1);
      for (let i = this.activeDebris.length - 1; i >= 0; i--) {
        const d = this.activeDebris[i];
        d.life -= deltaTime;
        if (d.life <= 0) {
          const last = this.activeDebris.pop()!;
          if (i < this.activeDebris.length) {
            this.activeDebris[i] = last;
          }
          if (this.debrisStructPool.length < MAX_DEBRIS) {
            this.debrisStructPool.push(d);
          }
          continue;
        }
        d.vy -= 9.8 * deltaTime;
        d.x += d.vx * deltaTime;
        d.y += d.vy * deltaTime;
        d.z += d.vz * deltaTime;
        d.rx += 4 * deltaTime;
        d.ry += 5 * deltaTime;
        if (d.y < 0.1) {
          d.y = 0.1;
          d.vy = -d.vy * 0.35;
        }
      }
      for (let i = 0; i < this.activeDebris.length; i++) {
        const d = this.activeDebris[i];
        this.tempPos.set(d.x, d.y, d.z);
        this.tempEuler.set(d.rx, d.ry, 0);
        this.tempQuat.setFromEuler(this.tempEuler);
        this.tempMat.compose(this.tempPos, this.tempQuat, this.tempScale);
        this.debrisInstMesh.setMatrixAt(i, this.tempMat);
        this.tempColor.setHex(d.colorHex);
        this.debrisInstMesh.setColorAt(i, this.tempColor);
      }
      this.debrisInstMesh.count = this.activeDebris.length;
      if (this.activeDebris.length > 0) {
        this.debrisInstMesh.instanceMatrix.needsUpdate = true;
        if (this.debrisInstMesh.instanceColor) this.debrisInstMesh.instanceColor.needsUpdate = true;
      }
    }

    // 2. Update Mount Smoke Puff Instances
    if (this.activePuffs.length > 0 || this.puffInstMesh.count > 0) {
      for (let i = this.activePuffs.length - 1; i >= 0; i--) {
        const p = this.activePuffs[i];
        p.life -= deltaTime;
        if (p.life <= 0) {
          const last = this.activePuffs.pop()!;
          if (i < this.activePuffs.length) {
            this.activePuffs[i] = last;
          }
          if (this.puffStructPool.length < MAX_PUFFS) {
            this.puffStructPool.push(p);
          }
          continue;
        }
        p.x += p.vx * deltaTime;
        p.y += p.vy * deltaTime;
        p.z += p.vz * deltaTime;
        p.rx += 3 * deltaTime;
        p.ry += 3 * deltaTime;
      }
      for (let i = 0; i < this.activePuffs.length; i++) {
        const p = this.activePuffs[i];
        const progress = 1 - p.life / p.maxLife;
        const scale = p.initialScale * (1.0 + progress * 1.6);
        this.tempPos.set(p.x, p.y, p.z);
        this.tempEuler.set(p.rx, p.ry, 0);
        this.tempQuat.setFromEuler(this.tempEuler);
        this.tempScale.set(scale, scale, scale);
        this.tempMat.compose(this.tempPos, this.tempQuat, this.tempScale);
        this.puffInstMesh.setMatrixAt(i, this.tempMat);
        this.puffOpacityAttr.setX(i, Math.max(0, (1 - progress) * 0.9));
      }
      this.puffInstMesh.count = this.activePuffs.length;
      if (this.activePuffs.length > 0) {
        this.puffInstMesh.instanceMatrix.needsUpdate = true;
        this.puffOpacityAttr.needsUpdate = true;
      }
    }

    // 3. Update Death Flash Instances
    if (this.activeFlashes.length > 0 || this.flashInstMesh.count > 0) {
      this.tempQuat.identity();
      for (let i = this.activeFlashes.length - 1; i >= 0; i--) {
        const f = this.activeFlashes[i];
        f.life -= deltaTime;
        if (f.life <= 0) {
          const last = this.activeFlashes.pop()!;
          if (i < this.activeFlashes.length) {
            this.activeFlashes[i] = last;
          }
          if (this.flashStructPool.length < MAX_FLASHES) {
            this.flashStructPool.push(f);
          }
          continue;
        }
        f.vy -= 11.5 * deltaTime;
        f.vy *= 0.95;
        f.y += f.vy * deltaTime;
      }
      for (let i = 0; i < this.activeFlashes.length; i++) {
        const f = this.activeFlashes[i];
        const progress = Math.max(0, 1 - f.life / f.maxLife);
        const pSqrt = Math.sqrt(progress);
        const p15 = progress * pSqrt;
        const p125 = progress * Math.sqrt(pSqrt);
        const scale = Math.max(0, (1 - p15) * f.initialScale);
        this.tempPos.set(f.x, f.y, f.z);
        this.tempScale.set(scale, scale, scale);
        this.tempMat.compose(this.tempPos, this.tempQuat, this.tempScale);
        this.flashInstMesh.setMatrixAt(i, this.tempMat);
        this.flashOpacityAttr.setX(i, Math.max(0, 1.0 - p125));
      }
      this.flashInstMesh.count = this.activeFlashes.length;
      if (this.activeFlashes.length > 0) {
        this.flashInstMesh.instanceMatrix.needsUpdate = true;
        this.flashOpacityAttr.needsUpdate = true;
      }
    }

    // 4. Update Death Shard Instances across 4 shapes
    for (let s = 0; s < this.shardInstMeshes.length; s++) {
      const list = this.activeShardsByShape[s];
      const inst = this.shardInstMeshes[s];
      const opAttr = this.shardOpacityAttrs[s];
      if (list.length === 0 && inst.count === 0) continue;

      for (let i = list.length - 1; i >= 0; i--) {
        const f = list[i];
        f.life -= deltaTime;
        if (f.life <= 0) {
          const last = list.pop()!;
          if (i < list.length) {
            list[i] = last;
          }
          if (this.shardStructPool.length < 128) {
            this.shardStructPool.push(f);
          }
          continue;
        }
        f.vy -= 11.5 * deltaTime;
        f.vx *= 0.95;
        f.vy *= 0.95;
        f.vz *= 0.95;
        f.x += f.vx * deltaTime;
        f.y += f.vy * deltaTime;
        f.z += f.vz * deltaTime;
        f.rx += f.avx * deltaTime;
        f.ry += f.avy * deltaTime;
        f.rz += f.avz * deltaTime;
      }

      for (let i = 0; i < list.length; i++) {
        const f = list[i];
        const progress = Math.max(0, 1 - f.life / f.maxLife);
        const pSqrt = Math.sqrt(progress);
        const p15 = progress * pSqrt;
        const p125 = progress * Math.sqrt(pSqrt);
        const scale = Math.max(0, (1 - p15) * f.initialScale);
        this.tempPos.set(f.x, f.y, f.z);
        this.tempEuler.set(f.rx, f.ry, f.rz);
        this.tempQuat.setFromEuler(this.tempEuler);
        this.tempScale.set(scale, scale, scale);
        this.tempMat.compose(this.tempPos, this.tempQuat, this.tempScale);
        inst.setMatrixAt(i, this.tempMat);
        this.tempColor.setHex(f.colorHex);
        inst.setColorAt(i, this.tempColor);
        opAttr.setX(i, Math.max(0, 1.0 - p125));
      }
      inst.count = list.length;
      if (list.length > 0) {
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        opAttr.needsUpdate = true;
      }
    }

    // 5. Update Post-Respawn Body-Color Aura Particles
    if (this.activeRespawnAura.length > 0 || this.respawnAuraInstMesh.count > 0) {
      for (let i = this.activeRespawnAura.length - 1; i >= 0; i--) {
        const a = this.activeRespawnAura[i];
        a.life -= deltaTime;
        if (a.life <= 0) {
          const last = this.activeRespawnAura.pop()!;
          if (i < this.activeRespawnAura.length) {
            this.activeRespawnAura[i] = last;
          }
          if (this.respawnAuraStructPool.length < MAX_RESPAWN_AURA) {
            this.respawnAuraStructPool.push(a);
          }
          continue;
        }
        a.x += a.vx * deltaTime;
        a.y += a.vy * deltaTime;
        a.z += a.vz * deltaTime;
        a.vx *= 0.96;
        a.vz *= 0.96;
        a.rx += 5 * deltaTime;
        a.ry += 6 * deltaTime;
      }
      for (let i = 0; i < this.activeRespawnAura.length; i++) {
        const a = this.activeRespawnAura[i];
        const progress = Math.max(0, 1 - a.life / a.maxLife);
        const scale = a.initialScale * (1 - progress * 0.65);
        this.tempPos.set(a.x, a.y, a.z);
        this.tempEuler.set(a.rx, a.ry, 0);
        this.tempQuat.setFromEuler(this.tempEuler);
        this.tempScale.set(scale, scale, scale);
        this.tempMat.compose(this.tempPos, this.tempQuat, this.tempScale);
        this.respawnAuraInstMesh.setMatrixAt(i, this.tempMat);
        this.tempColor.setHex(a.colorHex);
        this.respawnAuraInstMesh.setColorAt(i, this.tempColor);
        this.respawnAuraOpacityAttr.setX(i, Math.max(0, (1 - progress) * 0.92));
      }
      this.respawnAuraInstMesh.count = this.activeRespawnAura.length;
      if (this.activeRespawnAura.length > 0) {
        this.respawnAuraInstMesh.instanceMatrix.needsUpdate = true;
        if (this.respawnAuraInstMesh.instanceColor) this.respawnAuraInstMesh.instanceColor.needsUpdate = true;
        this.respawnAuraOpacityAttr.needsUpdate = true;
      }
    }
  }

  public dispose(): void {
    if (!this.debrisInstMesh.geometry.userData?.isSharedCache) {
      this.debrisInstMesh.geometry.dispose();
    }
    this.debrisMat.dispose();
    this.debrisInstMesh.dispose();

    this.puffInstMesh.geometry.dispose();
    this.puffMat.dispose();
    this.puffInstMesh.dispose();

    this.flashInstMesh.geometry.dispose();
    this.flashMat.dispose();
    this.flashInstMesh.dispose();

    this.respawnAuraInstMesh.geometry.dispose();
    this.respawnAuraMat.dispose();
    this.respawnAuraInstMesh.dispose();

    for (let s = 0; s < this.shardInstMeshes.length; s++) {
      this.shardInstMeshes[s].geometry.dispose();
      this.shardInstMeshes[s].dispose();
    }
    this.shardMat.dispose();

    this.activeDebris.length = 0;
    this.debrisStructPool.length = 0;
    this.activePuffs.length = 0;
    this.puffStructPool.length = 0;
    this.activeFlashes.length = 0;
    this.flashStructPool.length = 0;
    this.activeRespawnAura.length = 0;
    this.respawnAuraStructPool.length = 0;
    this.respawnEmitAccum.clear();
    for (let s = 0; s < this.activeShardsByShape.length; s++) {
      this.activeShardsByShape[s].length = 0;
    }
    this.shardStructPool.length = 0;
  }
}
