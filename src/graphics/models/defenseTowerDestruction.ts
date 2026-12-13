/**
 * MechaBombers - Defense Tower Crystal Explosion & Arena Debris Scattering FX
 * Orchestrates a dramatic multi-stage explosion (fast blinding white flash, vertical arcane
 * plasma pillar, multi-layered expanding fireball dome, ground scorch crater & shock rings,
 * volumetric smoke plumes, 110+ luminous crystal/ember sparks) and 52 sculpted 3D tower
 * fragments (beveled bastion wedges, basalt rubble, curved chalice staves, scroll handles,
 * riveted bomb armor hemispheres, and cut crystal prisms) with bounce physics & smoke trails.
 */

import * as THREE from 'three';
import { TeamId } from '../../game/deathmatch/types';

// ---------------------------------------------------------------------------
// Shared Cached Geometries (userData.isSharedCache = true)
// ---------------------------------------------------------------------------
const shardOctGeom = new THREE.OctahedronGeometry(1, 0);
shardOctGeom.userData.isSharedCache = true;
const crystalShardPrismGeom = new THREE.CylinderGeometry(0.02, 0.72, 1.9, 5);
crystalShardPrismGeom.userData.isSharedCache = true;
const rubblePolyGeom = new THREE.DodecahedronGeometry(1, 0);
rubblePolyGeom.userData.isSharedCache = true;
const domeFragGeom = new THREE.SphereGeometry(1, 12, 9, 0, Math.PI, 0, Math.PI * 0.65);
domeFragGeom.userData.isSharedCache = true;
const ringShockGeom = new THREE.TorusGeometry(1, 0.085, 10, 48);
ringShockGeom.userData.isSharedCache = true;
const flashSphereGeom = new THREE.SphereGeometry(1, 24, 18);
flashSphereGeom.userData.isSharedCache = true;
const smokeSphereGeom = new THREE.SphereGeometry(1, 10, 8);
smokeSphereGeom.userData.isSharedCache = true;
const plasmaPillarGeom = new THREE.CylinderGeometry(0.22, 0.68, 5.4, 18, 1, true);
plasmaPillarGeom.translate(0, 2.7, 0);
plasmaPillarGeom.userData.isSharedCache = true;
const groundScorchGeom = new THREE.PlaneGeometry(2.3, 2.3);
groundScorchGeom.rotateX(-Math.PI / 2);
groundScorchGeom.userData.isSharedCache = true;
const finialConeGeom = new THREE.ConeGeometry(0.45, 1.15, 6);
finialConeGeom.userData.isSharedCache = true;

let cachedScorchTex: THREE.CanvasTexture | null = null;
function getScorchBlastTexture(): THREE.CanvasTexture | null {
  if (cachedScorchTex) return cachedScorchTex;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, 256, 256);
  const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 118);
  grad.addColorStop(0.0, 'rgba(10, 7, 6, 0.92)');
  grad.addColorStop(0.28, 'rgba(18, 12, 10, 0.72)');
  grad.addColorStop(0.52, 'rgba(34, 18, 11, 0.36)');
  grad.addColorStop(0.74, 'rgba(16, 12, 10, 0.10)');
  grad.addColorStop(0.92, 'rgba(0, 0, 0, 0.0)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle radial soot rays fading smoothly inside radius
  ctx.save();
  ctx.translate(128, 128);
  for (let i = 0; i < 18; i++) {
    ctx.rotate((Math.PI * 2) / 18 + (i % 3) * 0.06);
    const rayLen = 84 + (i % 4) * 8;
    const rayGrad = ctx.createLinearGradient(0, 0, rayLen, 0);
    rayGrad.addColorStop(0.15, 'rgba(12, 8, 6, 0.34)');
    rayGrad.addColorStop(0.65, 'rgba(20, 12, 8, 0.1)');
    rayGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(14, -3);
    ctx.lineTo(rayLen, -9);
    ctx.lineTo(rayLen, 9);
    ctx.lineTo(14, 3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  cachedScorchTex = new THREE.CanvasTexture(canvas);
  cachedScorchTex.needsUpdate = true;
  return cachedScorchTex;
}

// Sculpted Beveled Bastion Stone/Wood Wedge
const wedgeShape = new THREE.Shape();
wedgeShape.moveTo(-0.5, -0.35);
wedgeShape.lineTo(0.5, -0.35);
wedgeShape.lineTo(0.32, 0.35);
wedgeShape.lineTo(-0.38, 0.3);
wedgeShape.closePath();
const beveledWedgeGeom = new THREE.ExtrudeGeometry(wedgeShape, {
  depth: 0.42,
  bevelEnabled: true,
  bevelSegments: 2,
  steps: 1,
  bevelSize: 0.06,
  bevelThickness: 0.06,
});
beveledWedgeGeom.center();
beveledWedgeGeom.userData.isSharedCache = true;

// Sculpted Curved Chalice Rib / Stave
const staveShape = new THREE.Shape();
staveShape.moveTo(0, 0);
staveShape.lineTo(0.26, 0);
staveShape.quadraticCurveTo(0.38, 0.55, 0.22, 1.0);
staveShape.lineTo(0.05, 0.92);
staveShape.quadraticCurveTo(0.16, 0.5, 0, 0.06);
staveShape.closePath();
const curvedStaveGeom = new THREE.ExtrudeGeometry(staveShape, {
  depth: 0.2,
  bevelEnabled: true,
  bevelSegments: 1,
  steps: 1,
  bevelSize: 0.04,
  bevelThickness: 0.04,
});
curvedStaveGeom.center();
curvedStaveGeom.userData.isSharedCache = true;

// Sculpted Forged Scroll Handle Fragment
const scrollHandleCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.0, 0.0, 0.0),
  new THREE.Vector3(0.16, -0.02, 0.0),
  new THREE.Vector3(0.27, 0.11, 0.0),
  new THREE.Vector3(0.26, 0.28, 0.0),
  new THREE.Vector3(0.11, 0.36, 0.0),
]);
const scrollHandleFragGeom = new THREE.TubeGeometry(scrollHandleCurve, 16, 0.044, 8, false);
scrollHandleFragGeom.center();
scrollHandleFragGeom.userData.isSharedCache = true;

interface DebrisPiece {
  mesh: THREE.Mesh;
  velX: number;
  velY: number;
  velZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  halfH: number;
  bounces: number;
  trailAccum: number;
  emitsTrail: boolean;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  velX: number;
  velY: number;
  velZ: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface SmokePuff {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  velX: number;
  velY: number;
  velZ: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  initialOpacity: number;
}

interface ShockWaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  maxScale: number;
  life: number;
  maxLife: number;
}

interface ActiveTowerBurst {
  group: THREE.Group;
  elapsed: number;
  arenaCols: number;
  arenaRows: number;
  light: THREE.PointLight | null;
  flashLight: THREE.PointLight | null;
  flashMesh: THREE.Mesh;
  flashMat: THREE.MeshBasicMaterial;
  coreSphereMesh: THREE.Mesh;
  coreSphereMat: THREE.MeshBasicMaterial;
  innerFireMesh: THREE.Mesh;
  innerFireMat: THREE.MeshBasicMaterial;
  pillarMesh: THREE.Mesh;
  pillarMat: THREE.MeshBasicMaterial;
  scorchMesh: THREE.Mesh;
  scorchMat: THREE.MeshBasicMaterial;
  rings: ShockWaveRing[];
  sparks: SparkParticle[];
  smokePuffs: SmokePuff[];
  debris: DebrisPiece[];
  materialsToDispose: THREE.Material[];
}

export class DefenseTowerDestructionManager {
  private bursts: ActiveTowerBurst[] = [];

  public spawnExplosion(
    parentGroup: THREE.Group,
    originX: number,
    originZ: number,
    team: TeamId,
    arenaCols: number,
    arenaRows: number
  ): void {
    const burstGroup = new THREE.Group();
    burstGroup.name = `defense_tower_explosion_${team}`;
    burstGroup.position.set(0, 0, 0);
    parentGroup.add(burstGroup);

    const materialsToDispose: THREE.Material[] = [];

    // 1. Ultra-Fast Blinding White Flash + Dynamic Lights + Dual Plasma Fireball + Vertical Pillar
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    materialsToDispose.push(flashMat);
    const flashMesh = new THREE.Mesh(flashSphereGeom, flashMat);
    flashMesh.position.set(originX, 1.45, originZ);
    flashMesh.scale.setScalar(1.0);
    flashMesh.renderOrder = 25;
    burstGroup.add(flashMesh);

    const flashLight = new THREE.PointLight(0xffffff, 56, 34, 1.1);
    flashLight.position.set(originX, 1.75, originZ);
    burstGroup.add(flashLight);

    const innerFireMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.78,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    materialsToDispose.push(innerFireMat);
    const innerFireMesh = new THREE.Mesh(flashSphereGeom, innerFireMat);
    innerFireMesh.position.set(originX, 1.45, originZ);
    innerFireMesh.scale.setScalar(0.5);
    innerFireMesh.renderOrder = 23;
    burstGroup.add(innerFireMesh);

    const coreSphereMat = new THREE.MeshBasicMaterial({
      color: 0xea580c,
      transparent: true,
      opacity: 0.62,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    materialsToDispose.push(coreSphereMat);
    const coreSphereMesh = new THREE.Mesh(flashSphereGeom, coreSphereMat);
    coreSphereMesh.position.set(originX, 1.45, originZ);
    coreSphereMesh.scale.setScalar(0.6);
    coreSphereMesh.renderOrder = 22;
    burstGroup.add(coreSphereMesh);

    const pillarMat = new THREE.MeshBasicMaterial({
      color: team === 'blue' ? 0x38bdf8 : 0xf97316,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    materialsToDispose.push(pillarMat);
    const pillarMesh = new THREE.Mesh(plasmaPillarGeom, pillarMat);
    pillarMesh.position.set(originX, 0.15, originZ);
    pillarMesh.scale.set(1.0, 0.3, 1.0);
    pillarMesh.renderOrder = 21;
    burstGroup.add(pillarMesh);

    const light = new THREE.PointLight(0xff7b39, 14, 22, 1.35);
    light.position.set(originX, 2.0, originZ);
    burstGroup.add(light);

    // Ground scorched blast zone decal (feathered radial soot texture + polygonOffset)
    const scorchTex = getScorchBlastTexture();
    const scorchMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: scorchTex,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    materialsToDispose.push(scorchMat);
    const scorchMesh = new THREE.Mesh(groundScorchGeom, scorchMat);
    scorchMesh.position.set(originX, 0.024, originZ);
    scorchMesh.scale.setScalar(0.65);
    scorchMesh.renderOrder = 2;
    burstGroup.add(scorchMesh);

    // 2. Five Multi-Tilted Expanding Arcane Shockwave Rings
    const ringSpecs = [
      { color: 0xffffff, rx: Math.PI / 2, ry: 0, maxScale: 7.4, maxLife: 0.56, y: 0.22 },
      { color: 0x38bdf8, rx: Math.PI / 2 + 0.36, ry: 0.42, maxScale: 6.2, maxLife: 0.78, y: 1.45 },
      { color: 0xfacc15, rx: Math.PI / 2 - 0.38, ry: -0.35, maxScale: 6.6, maxLife: 0.82, y: 1.45 },
      { color: 0xef4444, rx: Math.PI / 2 + 0.18, ry: -0.5, maxScale: 7.0, maxLife: 0.86, y: 1.35 },
      { color: 0xf97316, rx: Math.PI / 2, ry: 0, maxScale: 9.2, maxLife: 0.72, y: 0.32 },
    ];
    const rings: ShockWaveRing[] = [];
    for (let i = 0; i < ringSpecs.length; i++) {
      const spec = ringSpecs[i];
      const mat = new THREE.MeshBasicMaterial({
        color: spec.color,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      materialsToDispose.push(mat);
      const rMesh = new THREE.Mesh(ringShockGeom, mat);
      rMesh.position.set(originX, spec.y, originZ);
      rMesh.rotation.set(spec.rx, spec.ry, 0);
      rMesh.scale.setScalar(0.35);
      rMesh.renderOrder = 20;
      burstGroup.add(rMesh);
      rings.push({
        mesh: rMesh,
        mat,
        maxScale: spec.maxScale,
        life: spec.maxLife,
        maxLife: spec.maxLife,
      });
    }

    // 3. Volumetric Billowing Smoke Plumes (24 initial blast clouds)
    const smokePuffs: SmokePuff[] = [];
    const spawnSmokePuff = (
      x: number,
      y: number,
      z: number,
      vx: number,
      vy: number,
      vz: number,
      startScale: number,
      endScale: number,
      maxLife: number,
      initialOpacity: number,
      warmTint = false
    ) => {
      const sMat = new THREE.MeshStandardMaterial({
        color: warmTint ? 0x4b3f39 : 0x262629,
        emissive: warmTint ? 0x7c2d12 : 0x000000,
        emissiveIntensity: warmTint ? 0.38 : 0.0,
        roughness: 0.96,
        metalness: 0.0,
        transparent: true,
        opacity: initialOpacity,
        depthWrite: false,
      });
      materialsToDispose.push(sMat);
      const sMesh = new THREE.Mesh(smokeSphereGeom, sMat);
      sMesh.position.set(x, y, z);
      sMesh.scale.setScalar(startScale);
      sMesh.renderOrder = 14;
      burstGroup.add(sMesh);
      smokePuffs.push({
        mesh: sMesh,
        mat: sMat,
        velX: vx,
        velY: vy,
        velZ: vz,
        life: maxLife,
        maxLife,
        startScale,
        endScale,
        initialOpacity,
      });
    };

    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const spd = 1.2 + Math.random() * 4.4;
      spawnSmokePuff(
        originX + (Math.random() - 0.5) * 0.65,
        0.9 + Math.random() * 1.1,
        originZ + (Math.random() - 0.5) * 0.65,
        Math.cos(a) * spd,
        1.6 + Math.random() * 3.8,
        Math.sin(a) * spd,
        0.28 + Math.random() * 0.25,
        1.15 + Math.random() * 0.9,
        1.35 + Math.random() * 1.15,
        0.65,
        i % 3 === 0
      );
    }

    // 4. Luminous Arcane Crystal & Ember Sparks (110 particles)
    const sparkColors = [0xef4444, 0xf97316, 0xfacc15, 0x38bdf8, 0xfef08a, 0xffffff];
    const sparkMats = sparkColors.map((col) => {
      const m = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      materialsToDispose.push(m);
      return m;
    });

    const sparks: SparkParticle[] = [];
    const sparkCount = 110;
    for (let i = 0; i < sparkCount; i++) {
      const mat = sparkMats[i % sparkMats.length];
      const geom = i % 2 === 0 ? crystalShardPrismGeom : shardOctGeom;
      const sMesh = new THREE.Mesh(geom, mat);
      const baseScale = 0.075 + Math.random() * 0.14;
      sMesh.scale.set(baseScale * 0.65, baseScale * 1.45, baseScale * 0.65);
      sMesh.position.set(
        originX + (Math.random() - 0.5) * 0.6,
        1.25 + (Math.random() - 0.5) * 0.75,
        originZ + (Math.random() - 0.5) * 0.6
      );
      sMesh.renderOrder = 19;
      burstGroup.add(sMesh);

      const angle = Math.random() * Math.PI * 2;
      const horizSpeed = 3.5 + Math.random() * 10.5;
      const upSpeed = 3.2 + Math.random() * 10.5;
      const maxLife = 0.85 + Math.random() * 1.1;
      sparks.push({
        mesh: sMesh,
        velX: Math.cos(angle) * horizSpeed,
        velY: upSpeed,
        velZ: Math.sin(angle) * horizSpeed,
        life: maxLife,
        maxLife,
        baseScale,
      });
    }

    // 5. Physical Sculpted 3D Tower Debris Scattered Across the Arena (52 chunks)
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x252b3b,
      roughness: 0.86,
      metalness: 0.14,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x5c3419,
      roughness: 0.74,
      metalness: 0.08,
    });
    const gunmetalMat = new THREE.MeshStandardMaterial({
      color: 0x3b4456,
      roughness: 0.44,
      metalness: 0.78,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      metalness: 0.9,
      roughness: 0.18,
      emissive: 0x92400e,
      emissiveIntensity: 0.24,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0xa15516,
      metalness: 0.84,
      roughness: 0.28,
    });
    const crystalShardMat = new THREE.MeshPhysicalMaterial({
      color: team === 'blue' ? 0x38bdf8 : 0xef4444,
      emissive: team === 'blue' ? 0x0284c7 : 0xf97316,
      emissiveIntensity: 1.05,
      roughness: 0.12,
      metalness: 0.2,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.92,
    });
    materialsToDispose.push(stoneMat, woodMat, gunmetalMat, goldMat, bronzeMat, crystalShardMat);

    const debris: DebrisPiece[] = [];
    const pushPiece = (
      geom: THREE.BufferGeometry,
      mat: THREE.Material,
      sx: number,
      sy: number,
      sz: number,
      startY: number,
      speedMin: number,
      speedMax: number,
      upMin: number,
      upMax: number,
      halfH: number,
      emitsTrail: boolean,
      angleHint?: number
    ) => {
      const m = new THREE.Mesh(geom, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(
        originX + (Math.random() - 0.5) * 0.55,
        startY,
        originZ + (Math.random() - 0.5) * 0.55
      );
      m.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      m.castShadow = true;
      m.receiveShadow = true;
      burstGroup.add(m);

      const angle = angleHint !== undefined ? angleHint : Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      debris.push({
        mesh: m,
        velX: Math.cos(angle) * spd,
        velY: upMin + Math.random() * (upMax - upMin),
        velZ: Math.sin(angle) * spd,
        rotX: (Math.random() - 0.5) * 15,
        rotY: (Math.random() - 0.5) * 15,
        rotZ: (Math.random() - 0.5) * 15,
        halfH,
        bounces: 0,
        trailAccum: Math.random() * 0.08,
        emitsTrail,
      });
    };

    // 10 Beveled Bastion Stone & Walnut Armor Wedges
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      pushPiece(
        beveledWedgeGeom,
        i % 2 === 0 ? stoneMat : woodMat,
        0.34 + Math.random() * 0.14,
        0.24 + Math.random() * 0.12,
        0.3 + Math.random() * 0.12,
        0.38 + Math.random() * 0.26,
        2.6,
        7.0,
        4.6,
        8.8,
        0.1,
        i < 5,
        a
      );
    }

    // 8 Jagged Basalt Masonry Rubble Chunks
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.25;
      pushPiece(
        rubblePolyGeom,
        i % 3 === 0 ? gunmetalMat : stoneMat,
        0.14 + Math.random() * 0.08,
        0.11 + Math.random() * 0.06,
        0.14 + Math.random() * 0.08,
        0.35 + Math.random() * 0.35,
        2.2,
        7.8,
        4.0,
        9.4,
        0.08,
        false,
        a
      );
    }

    // 12 Curved Golden Chalice Staves & Brushed Bronze Ribs
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      pushPiece(
        curvedStaveGeom,
        i % 3 === 0 ? bronzeMat : goldMat,
        0.38 + Math.random() * 0.16,
        0.38 + Math.random() * 0.16,
        0.38 + Math.random() * 0.16,
        0.92 + Math.random() * 0.4,
        3.2,
        8.6,
        5.5,
        11.2,
        0.09,
        i < 5,
        a
      );
    }

    // 4 Forged Scroll Handles & Bastion Corner Finial Spires
    for (let i = 0; i < 2; i++) {
      pushPiece(
        scrollHandleFragGeom,
        goldMat,
        1.15,
        1.15,
        1.15,
        1.08,
        4.2,
        8.0,
        6.5,
        10.2,
        0.08,
        true,
        i === 0 ? Math.PI * 0.45 : -Math.PI * 0.45
      );
    }
    for (let i = 0; i < 2; i++) {
      pushPiece(
        finialConeGeom,
        goldMat,
        0.28,
        0.28,
        0.28,
        0.55,
        3.4,
        7.5,
        5.2,
        9.2,
        0.08,
        false,
        i === 0 ? Math.PI * 0.8 : -Math.PI * 0.2
      );
    }

    // 6 Golden Bomb Crown Armor Hemispheres + Gunmetal Collar
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI * 0.18;
      pushPiece(
        domeFragGeom,
        i % 3 === 0 ? gunmetalMat : goldMat,
        0.26,
        0.25,
        0.26,
        1.98,
        3.8,
        9.4,
        6.2,
        12.0,
        0.11,
        i < 3,
        a
      );
    }

    // 14 Shattered Faceted Cut Crystal Prisms
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
      pushPiece(
        i % 2 === 0 ? crystalShardPrismGeom : shardOctGeom,
        crystalShardMat,
        0.11 + Math.random() * 0.08,
        0.18 + Math.random() * 0.14,
        0.11 + Math.random() * 0.08,
        1.42 + Math.random() * 0.4,
        3.4,
        10.4,
        5.8,
        13.0,
        0.09,
        false,
        a
      );
    }

    this.bursts.push({
      group: burstGroup,
      elapsed: 0,
      arenaCols,
      arenaRows,
      light,
      flashLight,
      flashMesh,
      flashMat,
      coreSphereMesh,
      coreSphereMat,
      innerFireMesh,
      innerFireMat,
      pillarMesh,
      pillarMat,
      scorchMesh,
      scorchMat,
      rings,
      sparks,
      smokePuffs,
      debris,
      materialsToDispose,
    });
  }

  public update(deltaTime: number): void {
    if (this.bursts.length === 0) return;
    const dt = Math.min(0.05, Math.max(0.001, deltaTime));
    const gravity = 24.5;

    for (let b = 0; b < this.bursts.length; b++) {
      const burst = this.bursts[b];
      burst.elapsed += dt;
      const t = burst.elapsed;

      // 1. Ultra-Fast Blinding White Flash
      if (t < 0.14) {
        const expandP = Math.min(1, t / 0.04);
        const flashScale = 1.0 + expandP * 8.4;
        const fade = t < 0.03 ? 1.0 : Math.max(0, 1 - (t - 0.03) / 0.11);
        const intensityFrac = fade * fade;
        burst.flashMesh.scale.setScalar(flashScale);
        burst.flashMat.opacity = intensityFrac;
        burst.flashMesh.visible = true;
        if (burst.flashLight) {
          burst.flashLight.intensity = 56 * intensityFrac;
        }
      } else {
        burst.flashMesh.visible = false;
        if (burst.flashLight) {
          burst.flashLight.intensity = 0;
        }
      }

      // Inner Gold Fireball + Outer Plasma Dome (punchy fiery color without white clipping)
      if (t < 0.48) {
        const ip = t / 0.48;
        const innerScale = 0.55 + Math.sin(Math.min(1, ip * 1.4) * Math.PI * 0.5) * 1.95;
        burst.innerFireMesh.scale.setScalar(innerScale);
        burst.innerFireMat.opacity = Math.max(0, 0.72 * (1 - ip * ip));
        burst.innerFireMesh.visible = true;
      } else {
        burst.innerFireMesh.visible = false;
      }

      if (t < 0.88) {
        const p = t / 0.88;
        const sphereScale = 0.65 + Math.sin(Math.min(1, p * 1.35) * Math.PI * 0.5) * 2.85;
        burst.coreSphereMesh.scale.setScalar(sphereScale);
        burst.coreSphereMat.opacity = Math.max(0, 0.56 * (1 - p));
        burst.coreSphereMesh.visible = true;
      } else {
        burst.coreSphereMesh.visible = false;
      }

      // Vertical Plasma Column
      if (t < 0.75) {
        const pp = t / 0.75;
        const widthEnv = Math.sin(Math.min(1, pp * 1.3) * Math.PI) * 1.2 + 0.28;
        burst.pillarMesh.scale.set(widthEnv, 0.4 + Math.min(1, pp * 2.4) * 1.15, widthEnv);
        burst.pillarMat.opacity = Math.max(0, 0.62 * (1 - pp));
        burst.pillarMesh.visible = true;
      } else {
        burst.pillarMesh.visible = false;
      }

      // Ground Scorch Crater Expansion
      const scorchP = Math.min(1, t / 0.28);
      burst.scorchMesh.scale.setScalar(0.65 + scorchP * 2.45);

      if (burst.light) {
        burst.light.intensity = t < 1.25 ? Math.max(0, 16 * (1 - t / 1.25)) : 0;
      }

      // 2. Shockwave Rings
      for (let i = 0; i < burst.rings.length; i++) {
        const ring = burst.rings[i];
        if (ring.life > 0) {
          ring.life -= dt;
          const p = 1 - Math.max(0, ring.life / ring.maxLife);
          const easeP = 1 - Math.pow(1 - p, 2);
          const sc = 0.4 + easeP * ring.maxScale;
          ring.mesh.scale.setScalar(sc);
          ring.mat.opacity = Math.max(0, 0.95 * (1 - p));
          ring.mesh.visible = ring.life > 0;
        } else {
          ring.mesh.visible = false;
        }
      }

      // 3. Billowing Smoke Plumes
      for (let i = burst.smokePuffs.length - 1; i >= 0; i--) {
        const sp = burst.smokePuffs[i];
        sp.life -= dt;
        if (sp.life <= 0) {
          sp.mesh.visible = false;
          continue;
        }
        const p = 1 - sp.life / sp.maxLife;
        const drag = Math.max(0, 1 - 1.4 * dt);
        sp.velX *= drag;
        sp.velZ *= drag;
        sp.velY = Math.max(0.45, sp.velY * (1 - 0.55 * dt));
        sp.mesh.position.x += sp.velX * dt;
        sp.mesh.position.y += sp.velY * dt;
        sp.mesh.position.z += sp.velZ * dt;
        const sc = sp.startScale + (sp.endScale - sp.startScale) * (1 - Math.pow(1 - p, 2));
        sp.mesh.scale.setScalar(sc);
        sp.mat.opacity = Math.max(0, sp.initialOpacity * (1 - p * p));
      }

      // 4. Crystal & Ember Sparks
      for (let i = 0; i < burst.sparks.length; i++) {
        const sp = burst.sparks[i];
        if (sp.life <= 0) {
          sp.mesh.visible = false;
          continue;
        }
        sp.life -= dt;
        sp.velY -= 12.5 * dt;
        sp.velX *= Math.max(0, 1 - 1.05 * dt);
        sp.velZ *= Math.max(0, 1 - 1.05 * dt);
        sp.mesh.position.x += sp.velX * dt;
        sp.mesh.position.y += sp.velY * dt;
        sp.mesh.position.z += sp.velZ * dt;
        if (sp.mesh.position.y < 0.06) {
          sp.mesh.position.y = 0.06;
          sp.velY = Math.abs(sp.velY) * 0.45;
        }
        sp.mesh.rotation.x += 9.5 * dt;
        sp.mesh.rotation.y += 11.5 * dt;
        const lifeFrac = Math.max(0, sp.life / sp.maxLife);
        sp.mesh.scale.set(
          sp.baseScale * 0.65 * lifeFrac,
          sp.baseScale * 1.45 * lifeFrac,
          sp.baseScale * 0.65 * lifeFrac
        );
      }

      // 5. Physical Sculpted Tower Debris Scattering & Bouncing
      const minX = 0.65;
      const maxX = Math.max(2, burst.arenaCols - 1.65);
      const minZ = 0.65;
      const maxZ = Math.max(2, burst.arenaRows - 1.65);

      for (let i = 0; i < burst.debris.length; i++) {
        const d = burst.debris[i];
        const m = d.mesh;

        const onFloor = m.position.y <= d.halfH + 0.005 && Math.abs(d.velY) < 0.25;
        if (onFloor && Math.abs(d.velX) < 0.04 && Math.abs(d.velZ) < 0.04) {
          continue;
        }

        // Emit subtle trailing smoke wisp behind airborne heavy chunks during initial 0.7s
        if (d.emitsTrail && t < 0.72 && burst.smokePuffs.length < 72) {
          d.trailAccum += dt;
          if (d.trailAccum >= 0.085) {
            d.trailAccum = 0;
            const sMat = new THREE.MeshStandardMaterial({
              color: 0x302e32,
              roughness: 0.96,
              metalness: 0.0,
              transparent: true,
              opacity: 0.36,
              depthWrite: false,
            });
            burst.materialsToDispose.push(sMat);
            const sMesh = new THREE.Mesh(smokeSphereGeom, sMat);
            sMesh.position.copy(m.position);
            sMesh.scale.setScalar(0.14);
            sMesh.renderOrder = 13;
            burst.group.add(sMesh);
            burst.smokePuffs.push({
              mesh: sMesh,
              mat: sMat,
              velX: (Math.random() - 0.5) * 0.3,
              velY: 0.55 + Math.random() * 0.4,
              velZ: (Math.random() - 0.5) * 0.3,
              life: 0.65,
              maxLife: 0.65,
              startScale: 0.14,
              endScale: 0.42,
              initialOpacity: 0.36,
            });
          }
        }

        d.velY -= gravity * dt;
        m.position.x += d.velX * dt;
        m.position.y += d.velY * dt;
        m.position.z += d.velZ * dt;

        // Arena border bounce
        if (m.position.x < minX) {
          m.position.x = minX;
          d.velX = Math.abs(d.velX) * 0.56;
        } else if (m.position.x > maxX) {
          m.position.x = maxX;
          d.velX = -Math.abs(d.velX) * 0.56;
        }
        if (m.position.z < minZ) {
          m.position.z = minZ;
          d.velZ = Math.abs(d.velZ) * 0.56;
        } else if (m.position.z > maxZ) {
          m.position.z = maxZ;
          d.velZ = -Math.abs(d.velZ) * 0.56;
        }

        // Floor bounce & slide friction
        if (m.position.y <= d.halfH) {
          m.position.y = d.halfH;
          if (Math.abs(d.velY) > 0.9 && d.bounces < 4) {
            d.velY = -d.velY * 0.42;
            d.velX *= 0.74;
            d.velZ *= 0.74;
            d.rotX *= 0.65;
            d.rotY *= 0.65;
            d.rotZ *= 0.65;
            d.bounces++;
          } else {
            d.velY = 0;
            const skid = Math.max(0, 1 - 6.6 * dt);
            d.velX *= skid;
            d.velZ *= skid;
            d.rotX *= skid;
            d.rotY *= skid;
            d.rotZ *= skid;
          }
        } else {
          const airDrag = Math.max(0, 1 - 0.34 * dt);
          d.velX *= airDrag;
          d.velZ *= airDrag;
        }

        m.rotation.x += d.rotX * dt;
        m.rotation.y += d.rotY * dt;
        m.rotation.z += d.rotZ * dt;
      }
    }
  }

  public hasActiveBursts(): boolean {
    return this.bursts.length > 0;
  }

  public reset(): void {
    for (let i = 0; i < this.bursts.length; i++) {
      const b = this.bursts[i];
      b.group.parent?.remove(b.group);
      for (let m = 0; m < b.materialsToDispose.length; m++) {
        b.materialsToDispose[m].dispose();
      }
    }
    this.bursts.length = 0;
  }

  public dispose(): void {
    this.reset();
  }
}
