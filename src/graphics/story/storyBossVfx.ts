/**
 * MechaBombers - Story Boss 3D Special Effects & Attack VFX Engine
 *
 * Pre-allocated, zero-GC, fully disposable 3D volumetric VFX system covering:
 * - Boss orbital drop-in arrival beam & touchdown shockwave
 * - Hit impact spark bursts
 * - Dedicated 3D effects for all 16 boss physical & elemental attacks:
 *   slam, meteor_stomp, dash_charge, sweep_slash, spectral_blink_reap,
 *   radial_shockwave, donut_nova, whirlwind_spin, cone_breath, piston_quake_line,
 *   trident_lances, solar_cross_beam, vine_snare, magma_eruption,
 *   acid_rain_pools, orbital_starfall.
 */

import * as THREE from 'three';
import type { StoryBossRuntime } from '../../game/story/storyTypes';
import { disposeObjectSafely } from '../outlineUtils';

interface BurstParticleSlot {
  active: boolean;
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
  baseScale: number;
  gravity: number;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

interface ZoneVfxSlot {
  outer: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  fill: THREE.Mesh;
  fillMat: THREE.MeshBasicMaterial;
  pillar: THREE.Mesh;
  pillarMat: THREE.MeshBasicMaterial;
  dome: THREE.Mesh;
  domeMat: THREE.MeshBasicMaterial;
  drop: THREE.Mesh;
  dropMat: THREE.MeshBasicMaterial;
  spikesGroup: THREE.Group;
  spikesMat: THREE.MeshStandardMaterial;
}

interface BeamVfxSlot {
  lane: THREE.Mesh;
  laneMat: THREE.MeshBasicMaterial;
  core: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  sheath: THREE.Mesh;
  sheathMat: THREE.MeshBasicMaterial;
  spear: THREE.Mesh;
  spearMat: THREE.MeshBasicMaterial;
  collar: THREE.Mesh;
  collarMat: THREE.MeshBasicMaterial;
}

function makeRadialGlowTex(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.68)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeChevronLaneTex(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 32; y < h + 64; y += 64) {
    ctx.beginPath();
    ctx.moveTo(22, y + 26);
    ctx.lineTo(w * 0.5, y);
    ctx.lineTo(w - 22, y + 26);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(0, 0, 8, h);
  ctx.fillRect(w - 8, 0, 8, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 3);
  t.anisotropy = 4;
  return t;
}

function makeRuneRingTex(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cx, 114, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cx, 86, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 86, cx + Math.sin(a) * 86);
    ctx.lineTo(cx + Math.cos(a) * 114, cx + Math.sin(a) * 114);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class StoryBossVfxManager {
  private readonly root: THREE.Group;
  private readonly glowTex: THREE.CanvasTexture;
  private readonly chevronTex: THREE.CanvasTexture;
  private readonly runeTex: THREE.CanvasTexture;
  private readonly vfxLight: THREE.PointLight;

  // Slam / Meteor / Drop-In Impact Meshes
  private readonly slamOuter: THREE.Mesh;
  private readonly slamOuterMat: THREE.MeshBasicMaterial;
  private readonly slamFill: THREE.Mesh;
  private readonly slamFillMat: THREE.MeshBasicMaterial;
  private readonly impactDome: THREE.Mesh;
  private readonly impactDomeMat: THREE.MeshBasicMaterial;
  private readonly meteorGroup: THREE.Group;
  private readonly meteorCoreMat: THREE.MeshStandardMaterial;
  private readonly meteorAuraMat: THREE.MeshBasicMaterial;
  private readonly orbitalBeam: THREE.Mesh;
  private readonly orbitalBeamMat: THREE.MeshBasicMaterial;

  // Dash Charge Lane + Ramming Shock Cone
  private readonly chargeLane: THREE.Mesh;
  private readonly chargeLaneMat: THREE.MeshBasicMaterial;
  private readonly ramConeGroup: THREE.Group;
  private readonly ramConeMat: THREE.MeshBasicMaterial;

  // Sweep Slash / Blink Reap Crescent Blade Wave + Portal Rings
  private readonly cleaveFloor: THREE.Mesh;
  private readonly cleaveFloorMat: THREE.MeshBasicMaterial;
  private readonly slashWaveGroup: THREE.Group;
  private readonly slashWaveOuterMat: THREE.MeshBasicMaterial;
  private readonly slashWaveInnerMat: THREE.MeshBasicMaterial;
  private readonly blinkOriginRing: THREE.Mesh;
  private readonly blinkOriginMat: THREE.MeshBasicMaterial;
  private readonly blinkDestRing: THREE.Mesh;
  private readonly blinkDestMat: THREE.MeshBasicMaterial;

  // Expanding Radial Shockwave (Dual Torus + Floor Ring)
  private readonly swRing: THREE.Mesh;
  private readonly swRingMat: THREE.MeshBasicMaterial;
  private readonly swTorus: THREE.Mesh;
  private readonly swTorusMat: THREE.MeshBasicMaterial;

  // Donut Nova (Safe Pocket + Outer Energy Wall Curtain)
  private readonly donutFloor: THREE.Mesh;
  private readonly donutFloorMat: THREE.MeshBasicMaterial;
  private readonly donutSafeRing: THREE.Mesh;
  private readonly donutWall: THREE.Mesh;
  private readonly donutWallMat: THREE.MeshBasicMaterial;

  // Whirlwind Cyclone Funnel Ribbons
  private readonly spinRing: THREE.Mesh;
  private readonly spinRingMat: THREE.MeshBasicMaterial;
  private readonly cycloneGroup: THREE.Group;
  private readonly cycloneMats: THREE.MeshBasicMaterial[] = [];

  // Cone Breath Sector + Volumetric Breath Stream Puffs
  private readonly coneFloor: THREE.Mesh;
  private readonly coneFloorMat: THREE.MeshBasicMaterial;
  private readonly breathPuffs: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];

  // Piston Quake Sequential Floor Fissure Spikes
  private readonly fissureSpikes: Array<{ mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }> = [];

  // Pooled 4 Beams & 6 Eruption Zones & 36 Burst Particles
  private readonly beams: BeamVfxSlot[] = [];
  private readonly zones: ZoneVfxSlot[] = [];
  private readonly particles: BurstParticleSlot[] = [];

  // State edge trackers for triggering crisp impact/cast bursts
  private wasSpawned = false;
  private spawnFxTimer = 0;
  private lastAttackState = 'idle';
  private lastHitDone = false;
  private wasHitFlash = false;
  private burstCooldown = 0;

  constructor(parentGroup: THREE.Group) {
    this.root = new THREE.Group();
    this.root.name = 'story_boss_vfx_root';
    parentGroup.add(this.root);

    this.glowTex = makeRadialGlowTex();
    this.chevronTex = makeChevronLaneTex();
    this.runeTex = makeRuneRingTex();

    this.vfxLight = new THREE.PointLight(0xffffff, 0, 16, 2);
    this.vfxLight.visible = false;
    this.root.add(this.vfxLight);

    // 1. Slam / Meteor / Drop-In
    this.slamOuterMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      map: this.runeTex,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.slamOuter = new THREE.Mesh(new THREE.RingGeometry(0.76, 1.04, 42), this.slamOuterMat);
    this.slamOuter.rotation.x = -Math.PI / 2;
    this.slamOuter.visible = false;
    this.root.add(this.slamOuter);

    this.slamFillMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.slamFill = new THREE.Mesh(new THREE.CircleGeometry(0.95, 36), this.slamFillMat);
    this.slamFill.rotation.x = -Math.PI / 2;
    this.slamFill.visible = false;
    this.root.add(this.slamFill);

    this.impactDomeMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.impactDome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
      this.impactDomeMat
    );
    this.impactDome.visible = false;
    this.root.add(this.impactDome);

    this.meteorGroup = new THREE.Group();
    this.meteorCoreMat = new THREE.MeshStandardMaterial({
      color: 0x451a03,
      emissive: 0xff5500,
      emissiveIntensity: 2.2,
      roughness: 0.65,
      metalness: 0.2,
    });
    const meteorCore = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), this.meteorCoreMat);
    this.meteorGroup.add(meteorCore);
    this.meteorAuraMat = new THREE.MeshBasicMaterial({
      color: 0xff9500,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const meteorTrail = new THREE.Mesh(new THREE.ConeGeometry(1.18, 3.8, 16, 1, true), this.meteorAuraMat);
    meteorTrail.position.y = 1.65;
    this.meteorGroup.add(meteorTrail);
    this.meteorGroup.visible = false;
    this.root.add(this.meteorGroup);

    this.orbitalBeamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.orbitalBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 1.35, 16, 20, 1, true),
      this.orbitalBeamMat
    );
    this.orbitalBeam.visible = false;
    this.root.add(this.orbitalBeam);

    // 2. Dash Charge Lane & Ramming Shock Cone
    this.chargeLaneMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      map: this.chevronTex,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const laneGeo = new THREE.PlaneGeometry(3.4, 11.4);
    laneGeo.rotateX(-Math.PI / 2);
    laneGeo.translate(0, 0.055, 5.7);
    this.chargeLane = new THREE.Mesh(laneGeo, this.chargeLaneMat);
    this.chargeLane.visible = false;
    this.root.add(this.chargeLane);

    this.ramConeGroup = new THREE.Group();
    this.ramConeMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ramConeGeo = new THREE.ConeGeometry(1.95, 3.2, 20, 1, true);
    ramConeGeo.rotateX(Math.PI / 2);
    const ramCone = new THREE.Mesh(ramConeGeo, this.ramConeMat);
    ramCone.position.set(0, 1.25, 1.9);
    this.ramConeGroup.add(ramCone);
    const ramRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.11, 8, 28), this.ramConeMat);
    ramRing.position.set(0, 1.25, 1.45);
    this.ramConeGroup.add(ramRing);
    this.ramConeGroup.visible = false;
    this.root.add(this.ramConeGroup);

    // 3. Sweep Slash & Spectral Blink Reap
    this.cleaveFloorMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const cleaveGeo = new THREE.RingGeometry(0.65, 4.65, 34, 1, -Math.PI * 0.46, Math.PI * 0.92);
    cleaveGeo.rotateX(-Math.PI / 2);
    cleaveGeo.rotateY(-Math.PI / 2);
    this.cleaveFloor = new THREE.Mesh(cleaveGeo, this.cleaveFloorMat);
    this.cleaveFloor.visible = false;
    this.root.add(this.cleaveFloor);

    this.slashWaveGroup = new THREE.Group();
    this.slashWaveOuterMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.slashWaveInnerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const waveOuterGeo = new THREE.RingGeometry(2.6, 4.65, 28, 1, -0.78, 1.56);
    waveOuterGeo.rotateX(-Math.PI / 2);
    waveOuterGeo.rotateY(-Math.PI / 2);
    const waveOuter = new THREE.Mesh(waveOuterGeo, this.slashWaveOuterMat);
    this.slashWaveGroup.add(waveOuter);
    const waveInnerGeo = new THREE.RingGeometry(3.45, 4.35, 28, 1, -0.62, 1.24);
    waveInnerGeo.rotateX(-Math.PI / 2);
    waveInnerGeo.rotateY(-Math.PI / 2);
    const waveInner = new THREE.Mesh(waveInnerGeo, this.slashWaveInnerMat);
    waveInner.position.y = 0.04;
    this.slashWaveGroup.add(waveInner);
    this.slashWaveGroup.visible = false;
    this.root.add(this.slashWaveGroup);

    this.blinkOriginMat = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      map: this.runeTex,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.blinkOriginRing = new THREE.Mesh(new THREE.RingGeometry(0.4, 1.85, 32), this.blinkOriginMat);
    this.blinkOriginRing.rotation.x = -Math.PI / 2;
    this.blinkOriginRing.visible = false;
    this.root.add(this.blinkOriginRing);

    this.blinkDestMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      map: this.runeTex,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.blinkDestRing = new THREE.Mesh(new THREE.RingGeometry(0.35, 1.8, 32), this.blinkDestMat);
    this.blinkDestRing.rotation.x = -Math.PI / 2;
    this.blinkDestRing.visible = false;
    this.root.add(this.blinkDestRing);

    // 4. Radial Shockwave Ring + Volumetric 3D Torus
    this.swRingMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.swRing = new THREE.Mesh(new THREE.RingGeometry(0.80, 1.0, 48), this.swRingMat);
    this.swRing.rotation.x = -Math.PI / 2;
    this.swRing.visible = false;
    this.root.add(this.swRing);

    this.swTorusMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.swTorus = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 10, 42), this.swTorusMat);
    this.swTorus.rotation.x = Math.PI / 2;
    this.swTorus.visible = false;
    this.root.add(this.swTorus);

    // 5. Donut Nova (Safe Inner Pocket + Outer Ring + Towering Energy Wall Curtain)
    this.donutFloorMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const donutGeo = new THREE.RingGeometry(0.302, 1.0, 48);
    donutGeo.rotateX(-Math.PI / 2);
    this.donutFloor = new THREE.Mesh(donutGeo, this.donutFloorMat);
    this.donutFloor.visible = false;
    this.root.add(this.donutFloor);

    const safeGeo = new THREE.RingGeometry(0.28, 0.312, 42);
    safeGeo.rotateX(-Math.PI / 2);
    this.donutSafeRing = new THREE.Mesh(
      safeGeo,
      new THREE.MeshBasicMaterial({
        color: 0x4ade80,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.donutSafeRing.visible = false;
    this.root.add(this.donutSafeRing);

    this.donutWallMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.donutWall = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 0.34, 3.2, 40, 1, true),
      this.donutWallMat
    );
    this.donutWall.visible = false;
    this.root.add(this.donutWall);

    // 6. Whirlwind Cyclone Ribbons
    this.spinRingMat = new THREE.MeshBasicMaterial({
      color: 0xf472b6,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const spinGeo = new THREE.RingGeometry(0.76, 1.0, 36);
    spinGeo.rotateX(-Math.PI / 2);
    this.spinRing = new THREE.Mesh(spinGeo, this.spinRingMat);
    this.spinRing.visible = false;
    this.root.add(this.spinRing);

    this.cycloneGroup = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const m = new THREE.MeshBasicMaterial({
        color: i === 1 ? 0xffffff : 0xf472b6,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const r = 1.85 + i * 0.52;
      const ribbon = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.11, 8, 32, Math.PI * 1.45),
        m
      );
      ribbon.position.y = 0.55 + i * 0.85;
      ribbon.rotation.x = Math.PI / 2 + (i % 2 === 0 ? 0.18 : -0.18);
      ribbon.rotation.z = i * 2.1;
      this.cycloneGroup.add(ribbon);
      this.cycloneMats.push(m);
    }
    this.cycloneGroup.visible = false;
    this.root.add(this.cycloneGroup);

    // 7. Cone Breath Sector + 18 Volumetric Breath Torrent Puffs
    this.coneFloorMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const coneFloorGeo = new THREE.RingGeometry(0.08, 1.0, 30, 1, -0.76, 1.52);
    coneFloorGeo.rotateX(-Math.PI / 2);
    coneFloorGeo.rotateY(-Math.PI / 2);
    this.coneFloor = new THREE.Mesh(coneFloorGeo, this.coneFloorMat);
    this.coneFloor.visible = false;
    this.root.add(this.coneFloor);

    const puffGeo = new THREE.DodecahedronGeometry(0.45, 1);
    for (let i = 0; i < 18; i++) {
      const m = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xfef08a : 0xf97316,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(puffGeo, m);
      mesh.visible = false;
      this.root.add(mesh);
      this.breathPuffs.push({ mesh, mat: m });
    }

    // 8. Piston Quake Sequential Fissure Spikes (6 jagged spikes)
    const fissureGeo = new THREE.ConeGeometry(0.55, 2.35, 5);
    fissureGeo.translate(0, 1.1, 0);
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        emissive: 0xf97316,
        emissiveIntensity: 1.5,
        roughness: 0.5,
        metalness: 0.45,
      });
      const mesh = new THREE.Mesh(fissureGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.fissureSpikes.push({ mesh, mat });
    }

    // 9. Pooled 4 Volumetric Beams (trident_lances, solar_cross_beam, piston_quake_line)
    const laneUnit = new THREE.PlaneGeometry(1, 1);
    laneUnit.rotateX(-Math.PI / 2);
    laneUnit.translate(0, 0.055, 0.5);

    const coreCylGeo = new THREE.CylinderGeometry(0.22, 0.22, 1, 12);
    coreCylGeo.rotateX(Math.PI / 2);
    coreCylGeo.translate(0, 1.05, 0.5);

    const sheathCylGeo = new THREE.CylinderGeometry(0.52, 0.52, 1, 14, 1, true);
    sheathCylGeo.rotateX(Math.PI / 2);
    sheathCylGeo.translate(0, 1.05, 0.5);

    const spearGeo = new THREE.ConeGeometry(0.52, 2.2, 6);
    spearGeo.rotateX(Math.PI / 2);

    const collarGeo = new THREE.TorusGeometry(0.66, 0.09, 8, 20);

    for (let i = 0; i < 4; i++) {
      const laneMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        map: this.chevronTex,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const lane = new THREE.Mesh(laneUnit, laneMat);
      lane.visible = false;

      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const core = new THREE.Mesh(coreCylGeo, coreMat);
      core.visible = false;

      const sheathMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.54,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const sheath = new THREE.Mesh(sheathCylGeo, sheathMat);
      sheath.visible = false;

      const spearMat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const spear = new THREE.Mesh(spearGeo, spearMat);
      spear.visible = false;

      const collarMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const collar = new THREE.Mesh(collarGeo, collarMat);
      collar.visible = false;

      this.root.add(lane, core, sheath, spear, collar);
      this.beams.push({ lane, laneMat, core, coreMat, sheath, sheathMat, spear, spearMat, collar, collarMat });
    }

    // 10. Pooled 6 Multi-Zone Eruption Slots
    const zOuterGeo = new THREE.RingGeometry(0.76, 1.02, 34);
    zOuterGeo.rotateX(-Math.PI / 2);
    const zFillGeo = new THREE.CircleGeometry(0.92, 30);
    zFillGeo.rotateX(-Math.PI / 2);
    const zPillarGeo = new THREE.CylinderGeometry(0.32, 0.72, 4.2, 14, 1, true);
    zPillarGeo.translate(0, 2.1, 0);
    const zDomeGeo = new THREE.SphereGeometry(0.92, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const zDropGeo = new THREE.OctahedronGeometry(0.62, 0);
    const thornGeo = new THREE.ConeGeometry(0.24, 1.9, 5);
    thornGeo.translate(0, 0.95, 0);

    for (let i = 0; i < 6; i++) {
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        map: this.runeTex,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const fillMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const pillarMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const domeMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const dropMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const spikesMat = new THREE.MeshStandardMaterial({
        color: 0x166534,
        emissive: 0x84cc16,
        emissiveIntensity: 0.9,
        roughness: 0.5,
      });

      const outer = new THREE.Mesh(zOuterGeo, outerMat);
      const fill = new THREE.Mesh(zFillGeo, fillMat);
      const pillar = new THREE.Mesh(zPillarGeo, pillarMat);
      const dome = new THREE.Mesh(zDomeGeo, domeMat);
      const drop = new THREE.Mesh(zDropGeo, dropMat);
      const spikesGroup = new THREE.Group();
      for (let s = 0; s < 4; s++) {
        const ang = (s / 4) * Math.PI * 2 + 0.4;
        const sp = new THREE.Mesh(thornGeo, spikesMat);
        sp.position.set(Math.cos(ang) * 0.45, 0, Math.sin(ang) * 0.45);
        sp.rotation.z = -Math.cos(ang) * 0.34;
        sp.rotation.x = Math.sin(ang) * 0.34;
        spikesGroup.add(sp);
      }

      outer.visible = false;
      fill.visible = false;
      pillar.visible = false;
      dome.visible = false;
      drop.visible = false;
      spikesGroup.visible = false;
      this.root.add(outer, fill, pillar, dome, drop, spikesGroup);
      this.zones.push({
        outer,
        outerMat,
        fill,
        fillMat,
        pillar,
        pillarMat,
        dome,
        domeMat,
        drop,
        dropMat,
        spikesGroup,
        spikesMat,
      });
    }

    // 11. Pooled 36 3D Spark / Ember / Debris Burst Particles
    const sparkGeo = new THREE.OctahedronGeometry(0.22, 0);
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        life: 0,
        maxLife: 0.6,
        baseScale: 1,
        gravity: 12,
        mesh,
        mat,
      });
    }
  }

  private spawnBurst(
    cx: number,
    cy: number,
    cz: number,
    count: number,
    colorHex: string | number,
    speed = 7.5,
    upBias = 5.5,
    baseScale = 1.0,
    maxLife = 0.58
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const slot = this.particles[i];
      if (slot.active) continue;
      const ang = (spawned / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.65;
      const spd = speed * (0.45 + Math.random() * 0.75);
      slot.active = true;
      slot.x = cx + (Math.random() - 0.5) * 0.5;
      slot.y = Math.max(0.15, cy);
      slot.z = cz + (Math.random() - 0.5) * 0.5;
      slot.vx = Math.cos(ang) * spd;
      slot.vy = upBias * (0.65 + Math.random() * 0.8);
      slot.vz = Math.sin(ang) * spd;
      slot.rx = Math.random() * Math.PI;
      slot.ry = Math.random() * Math.PI;
      slot.maxLife = maxLife * (0.75 + Math.random() * 0.5);
      slot.life = slot.maxLife;
      slot.baseScale = baseScale * (0.7 + Math.random() * 0.7);
      slot.gravity = 14.0;
      slot.mat.color.set(spawned % 3 === 0 ? '#ffffff' : colorHex);
      slot.mat.opacity = 1;
      slot.mesh.visible = true;
      spawned++;
    }
  }

  private hideAllAttackMeshes(): void {
    this.slamOuter.visible = false;
    this.slamFill.visible = false;
    this.impactDome.visible = false;
    this.meteorGroup.visible = false;
    this.orbitalBeam.visible = false;
    this.chargeLane.visible = false;
    this.ramConeGroup.visible = false;
    this.cleaveFloor.visible = false;
    this.slashWaveGroup.visible = false;
    this.blinkOriginRing.visible = false;
    this.blinkDestRing.visible = false;
    this.swRing.visible = false;
    this.swTorus.visible = false;
    this.donutFloor.visible = false;
    this.donutSafeRing.visible = false;
    this.donutWall.visible = false;
    this.spinRing.visible = false;
    this.cycloneGroup.visible = false;
    this.coneFloor.visible = false;
    for (let i = 0; i < this.breathPuffs.length; i++) this.breathPuffs[i].mesh.visible = false;
    for (let i = 0; i < this.fissureSpikes.length; i++) this.fissureSpikes[i].mesh.visible = false;
    for (let i = 0; i < this.beams.length; i++) {
      const b = this.beams[i];
      b.lane.visible = false;
      b.core.visible = false;
      b.sheath.visible = false;
      b.spear.visible = false;
      b.collar.visible = false;
    }
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      z.outer.visible = false;
      z.fill.visible = false;
      z.pillar.visible = false;
      z.dome.visible = false;
      z.drop.visible = false;
      z.spikesGroup.visible = false;
    }
    this.vfxLight.visible = false;
  }

  public sync(boss: StoryBossRuntime, timeSec: number, deltaTime: number): void {
    const dt = Math.min(0.05, Math.max(0.001, deltaTime));
    this.burstCooldown = Math.max(0, this.burstCooldown - dt);
    this.chevronTex.offset.y = -(timeSec * 2.2) % 1;

    // Step active 3D burst particles regardless of current boss state
    for (let i = 0; i < this.particles.length; i++) {
      const s = this.particles[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      s.vy -= s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      if (s.y < 0.12) {
        s.y = 0.12;
        s.vy = Math.abs(s.vy) * 0.42;
      }
      const ratio = s.life / s.maxLife;
      s.mesh.position.set(s.x, s.y, s.z);
      s.mesh.rotation.set(s.rx + timeSec * 8, s.ry + timeSec * 10, 0);
      s.mesh.scale.setScalar(s.baseScale * ratio);
      s.mat.opacity = Math.min(1, ratio * 1.4);
    }

    this.hideAllAttackMeshes();

    if (!boss.spawned) {
      this.wasSpawned = false;
      this.spawnFxTimer = 0;
      this.lastAttackState = 'idle';
      this.lastHitDone = false;
      this.wasHitFlash = false;
      return;
    }

    const glow = boss.glowColor || '#f97316';
    if (!this.wasSpawned) {
      this.wasSpawned = true;
      this.spawnFxTimer = 1.05;
      this.spawnBurst(boss.x, 0.5, boss.y, 18, glow, 9.0, 7.5, 1.35, 0.72);
    }
    if (this.spawnFxTimer > 0) {
      this.spawnFxTimer = Math.max(0, this.spawnFxTimer - dt);
    }

    // Trigger bright spark burst whenever the boss takes bomb damage!
    const isHitFlash = boss.hitFlashTimer > 0;
    if (isHitFlash && !this.wasHitFlash && !boss.defeated) {
      this.spawnBurst(boss.x, 1.9, boss.y, 14, '#fde047', 8.2, 6.2, 1.15, 0.5);
    }
    this.wasHitFlash = isHitFlash;

    if (boss.defeated || boss.defeating) {
      if (boss.defeating && this.burstCooldown <= 0) {
        this.burstCooldown = 0.14;
        this.spawnBurst(boss.x, 1.6, boss.y, 6, glow, 7.5, 8.0, 1.25, 0.55);
      }
      return;
    }

    // Orbital Drop-In Beam & Touchdown Shock Ring during first 1.05s of boss arrival
    if (this.spawnFxTimer > 0) {
      const sp = 1 - this.spawnFxTimer / 1.05;
      this.orbitalBeam.visible = true;
      this.orbitalBeam.position.set(boss.x, 8.0, boss.y);
      const beamScale = Math.max(0.15, 1 - sp * 0.85);
      this.orbitalBeam.scale.set(beamScale * 1.4, 1, beamScale * 1.4);
      this.orbitalBeamMat.color.set(glow);
      this.orbitalBeamMat.opacity = (1 - sp) * 0.78;

      if (sp >= 0.38) {
        const ringT = (sp - 0.38) / 0.62;
        this.swRing.visible = true;
        this.swRing.position.set(boss.x, 0.12, boss.y);
        this.swRing.scale.setScalar(1.2 + ringT * 5.2);
        this.swRingMat.color.set(glow);
        this.swRingMat.opacity = (1 - ringT) * 0.9;
      }
      this.vfxLight.visible = true;
      this.vfxLight.position.set(boss.x, 2.5, boss.y);
      this.vfxLight.color.set(glow);
      this.vfxLight.intensity = 6.0 * (1 - sp);
    }

    const isWindup = boss.attackState === 'windup';
    const isExec = boss.attackState === 'executing';
    const showAttack = isWindup || isExec;
    const progress =
      boss.attackDuration > 0
        ? Math.min(1, Math.max(0, 1 - boss.attackTimer / boss.attackDuration))
        : 0;
    const aimAngle = Math.atan2(boss.attackDirX, boss.attackDirY);
    const kind = boss.attackKind;

    // Edge-triggered burst particles on windup->executing and on attack hit!
    if (isExec && this.lastAttackState !== 'executing') {
      if (kind === 'dash_charge' || kind === 'radial_shockwave' || kind === 'donut_nova') {
        this.spawnBurst(boss.x, 1.3, boss.y, 16, glow, 9.5, 5.2, 1.25, 0.56);
      } else if (kind === 'spectral_blink_reap') {
        this.spawnBurst(boss.x, 1.5, boss.y, 16, '#a855f7', 8.5, 6.5, 1.25, 0.55);
      } else if (kind === 'sweep_slash') {
        this.spawnBurst(
          boss.x + boss.attackDirX * 2.4,
          1.2,
          boss.y + boss.attackDirY * 2.4,
          12,
          glow,
          7.0,
          4.5,
          1.1,
          0.45
        );
      }
    }
    if (isExec && boss.attackHitDone && !this.lastHitDone) {
      if (kind === 'slam' || kind === 'meteor_stomp') {
        this.spawnBurst(boss.x, 0.4, boss.y, 20, glow, 10.5, 8.0, 1.4, 0.65);
      } else if (
        kind === 'vine_snare' ||
        kind === 'magma_eruption' ||
        kind === 'acid_rain_pools' ||
        kind === 'orbital_starfall'
      ) {
        const zones = boss.attackZones ?? [];
        for (let z = 0; z < zones.length; z++) {
          this.spawnBurst(zones[z].x, 0.4, zones[z].y, 5, glow, 6.5, 7.0, 1.15, 0.55);
        }
      } else if (kind === 'piston_quake_line') {
        for (let k = 1; k <= 4; k++) {
          this.spawnBurst(
            boss.x + boss.attackDirX * k * 2.6,
            0.4,
            boss.y + boss.attackDirY * k * 2.6,
            4,
            glow,
            6.0,
            6.5,
            1.1,
            0.5
          );
        }
      }
    }
    this.lastAttackState = boss.attackState;
    this.lastHitDone = boss.attackHitDone;

    if (showAttack && (kind === 'slam' || kind === 'meteor_stomp')) {
      this.slamOuter.visible = true;
      this.slamFill.visible = true;
      this.slamOuter.position.set(boss.attackTargetX, 0.055, boss.attackTargetY);
      this.slamOuter.rotation.z = timeSec * (isExec ? 4.5 : 1.6);
      this.slamFill.position.set(boss.attackTargetX, 0.045, boss.attackTargetY);
      this.slamOuter.scale.setScalar(boss.attackRadius);
      this.slamFill.scale.setScalar(boss.attackRadius * (isWindup ? Math.max(0.12, progress) : 1));
      this.slamOuterMat.color.set(glow);
      this.slamFillMat.color.set(glow);
      this.slamOuterMat.opacity = 0.72 + Math.sin(timeSec * 20) * 0.22;
      this.slamFillMat.opacity = isWindup ? 0.22 + progress * 0.16 : 0.45;

      if (kind === 'meteor_stomp') {
        if (isWindup || progress < 0.76) {
          const totalT = isWindup ? progress * 0.55 : 0.55 + Math.min(1, progress / 0.76) * 0.45;
          this.meteorGroup.visible = true;
          this.meteorGroup.position.set(
            boss.attackTargetX,
            Math.max(0.6, (1 - totalT) * 14.5),
            boss.attackTargetY
          );
          this.meteorGroup.rotation.y = timeSec * 5.2;
          this.meteorGroup.scale.setScalar(0.85 + totalT * 0.75);
          this.meteorCoreMat.emissive.set(glow);
          this.meteorAuraMat.color.set(glow);

          this.orbitalBeam.visible = true;
          this.orbitalBeam.position.set(boss.attackTargetX, 7.5, boss.attackTargetY);
          this.orbitalBeam.scale.set(0.45, 1, 0.45);
          this.orbitalBeamMat.color.set(glow);
          this.orbitalBeamMat.opacity = 0.26 + Math.sin(timeSec * 22) * 0.1;
        }
      }

      if (isExec && progress >= 0.65) {
        const domeT = (progress - 0.65) / 0.35;
        this.impactDome.visible = true;
        this.impactDome.position.set(boss.x, 0.05, boss.y);
        this.impactDome.scale.setScalar(boss.attackRadius * (0.45 + domeT * 0.75));
        this.impactDomeMat.color.set(glow);
        this.impactDomeMat.opacity = (1 - domeT) * 0.72;
      }

      this.vfxLight.visible = true;
      this.vfxLight.position.set(boss.attackTargetX, 2.2, boss.attackTargetY);
      this.vfxLight.color.set(glow);
      this.vfxLight.intensity = isExec ? 7.0 : 3.2;
    } else if (showAttack && kind === 'dash_charge') {
      this.chargeLane.visible = true;
      this.chargeLane.position.set(boss.x, 0, boss.y);
      this.chargeLane.rotation.y = aimAngle;
      this.chargeLaneMat.color.set(glow);
      this.chargeLaneMat.opacity = isWindup ? 0.42 + Math.sin(timeSec * 20) * 0.16 : 0.74;

      if (isExec) {
        this.ramConeGroup.visible = true;
        this.ramConeGroup.position.set(boss.x, 0, boss.y);
        this.ramConeGroup.rotation.y = aimAngle;
        this.ramConeMat.color.set(glow);
        this.ramConeMat.opacity = 0.56 + Math.sin(timeSec * 30) * 0.18;
        if (this.burstCooldown <= 0) {
          this.burstCooldown = 0.07;
          this.spawnBurst(boss.x, 0.8, boss.y, 4, glow, 5.5, 4.0, 0.95, 0.38);
        }
      }
      this.vfxLight.visible = true;
      this.vfxLight.position.set(boss.x + boss.attackDirX * 2.2, 1.8, boss.y + boss.attackDirY * 2.2);
      this.vfxLight.color.set(glow);
      this.vfxLight.intensity = isExec ? 6.2 : 2.8;
    } else if (showAttack && (kind === 'sweep_slash' || kind === 'spectral_blink_reap')) {
      if (kind === 'spectral_blink_reap' && isWindup) {
        this.blinkOriginRing.visible = true;
        this.blinkOriginRing.position.set(boss.x, 0.08, boss.y);
        this.blinkOriginRing.rotation.z = timeSec * 5.2;
        this.blinkOriginRing.scale.setScalar(1.0 + Math.sin(timeSec * 20) * 0.14);
        this.blinkOriginMat.color.set('#a855f7');

        this.blinkDestRing.visible = true;
        this.blinkDestRing.position.set(boss.attackTargetX, 0.08, boss.attackTargetY);
        this.blinkDestRing.rotation.z = -timeSec * 7.2;
        this.blinkDestRing.scale.setScalar(1.05 + progress * 0.25);
        this.blinkDestMat.color.set(glow);
      } else {
        this.cleaveFloor.visible = true;
        this.cleaveFloor.position.set(boss.x, 0.06, boss.y);
        this.cleaveFloor.rotation.y = aimAngle;
        this.cleaveFloorMat.color.set(glow);
        this.cleaveFloorMat.opacity = isWindup ? 0.30 + Math.sin(timeSec * 18) * 0.14 : 0.68;

        if (isExec) {
          this.slashWaveGroup.visible = true;
          this.slashWaveGroup.position.set(boss.x, 1.25, boss.y);
          const sweepYaw = aimAngle + (-0.9 + progress * 1.8);
          this.slashWaveGroup.rotation.y = sweepYaw;
          this.slashWaveGroup.scale.setScalar(0.82 + progress * 0.36);
          this.slashWaveOuterMat.color.set(glow);
          this.slashWaveOuterMat.opacity = Math.sin(progress * Math.PI) * 0.95;
          this.slashWaveInnerMat.opacity = Math.sin(progress * Math.PI) * 0.95;
        }
      }
      this.vfxLight.visible = true;
      this.vfxLight.position.set(boss.x + boss.attackDirX * 1.8, 1.8, boss.y + boss.attackDirY * 1.8);
      this.vfxLight.color.set(glow);
      this.vfxLight.intensity = isExec ? 6.5 : 3.0;
    } else if (showAttack && kind === 'cone_breath') {
      this.coneFloor.visible = true;
      this.coneFloor.position.set(boss.x, 0.058, boss.y);
      this.coneFloor.rotation.y = aimAngle;
      this.coneFloor.scale.setScalar(boss.attackRadius);
      this.coneFloorMat.color.set(glow);
      this.coneFloorMat.opacity = isWindup
        ? 0.24 + progress * 0.24 + Math.sin(timeSec * 18) * 0.10
        : 0.64 + Math.sin(timeSec * 28) * 0.16;

      if (isExec) {
        const baseYaw = Math.atan2(boss.attackDirY, boss.attackDirX);
        for (let i = 0; i < this.breathPuffs.length; i++) {
          const bp = this.breathPuffs[i];
          const phase = ((timeSec * 2.4 + i / this.breathPuffs.length) % 1);
          const fan = ((i % 5) - 2) * 0.22 + Math.sin(timeSec * 12 + i) * 0.08;
          const ang = baseYaw + fan;
          const dist = 0.8 + phase * (boss.attackRadius - 0.6);
          bp.mesh.visible = true;
          bp.mesh.position.set(
            boss.x + Math.cos(ang) * dist,
            1.45 - phase * 0.72 + Math.sin(phase * Math.PI) * 0.45,
            boss.y + Math.sin(ang) * dist
          );
          bp.mesh.rotation.set(timeSec * 5 + i, timeSec * 4, 0);
          bp.mesh.scale.setScalar(0.55 + phase * 1.45);
          bp.mat.color.set(i % 3 === 0 ? '#ffffff' : glow);
          bp.mat.opacity = Math.sin(phase * Math.PI) * 0.86;
        }
      }
      this.vfxLight.visible = true;
      this.vfxLight.position.set(boss.x + boss.attackDirX * 3.2, 1.8, boss.y + boss.attackDirY * 3.2);
      this.vfxLight.color.set(glow);
      this.vfxLight.intensity = isExec ? 7.2 : 3.2;
    } else if (showAttack && kind === 'donut_nova') {
      this.donutFloor.visible = true;
      this.donutSafeRing.visible = true;
      this.donutFloor.position.set(boss.x, 0.052, boss.y);
      this.donutSafeRing.position.set(boss.x, 0.064, boss.y);
      this.donutFloor.scale.setScalar(boss.attackRadius);
      this.donutSafeRing.scale.setScalar(boss.attackRadius);
      this.donutFloorMat.color.set(glow);
      this.donutFloorMat.opacity = isWindup ? 0.28 + progress * 0.24 : 0.78;

      if (isExec) {
        this.donutWall.visible = true;
        this.donutWall.position.set(boss.x, 1.65, boss.y);
        const wallRadius = (boss.attackInnerRadius ?? 2.6) + progress * (boss.attackRadius - (boss.attackInnerRadius ?? 2.6));
        this.donutWall.scale.set(wallRadius, Math.sin(progress * Math.PI) * 1.3 + 0.3, wallRadius);
        this.donutWallMat.color.set(glow);
        this.donutWallMat.opacity = (1 - progress * 0.65) * 0.68;
      }
      this.vfxLight.visible = true;
      this.vfxLight.position.set(boss.x, 2.8, boss.y);
      this.vfxLight.color.set(glow);
      this.vfxLight.intensity = isExec ? 8.0 : 3.8;
    } else if (showAttack && kind === 'radial_shockwave') {
      this.slamOuter.visible = true;
      this.slamOuter.position.set(boss.x, 0.06, boss.y);
      this.slamOuter.rotation.z = -timeSec * 4.2;
      this.slamOuter.scale.setScalar(
        isWindup ? boss.attackRadius * (1.0 - progress * 0.68) : boss.attackRadius * 0.85
      );
      this.slamOuterMat.color.set(glow);
      this.slamOuterMat.opacity = isWindup ? 0.75 : 0.35;
      this.vfxLight.visible = true;
      this.vfxLight.position.set(boss.x, 2.2, boss.y);
      this.vfxLight.color.set(glow);
      this.vfxLight.intensity = isExec ? 7.5 : 3.8;
    } else if (showAttack && kind === 'whirlwind_spin') {
      this.spinRing.visible = true;
      this.spinRing.position.set(boss.x, 0.065, boss.y);
      this.spinRing.rotation.z = timeSec * 12;
      this.spinRing.scale.setScalar(boss.attackRadius);
      this.spinRingMat.color.set(glow);
      this.spinRingMat.opacity = isWindup ? 0.44 + Math.sin(timeSec * 18) * 0.14 : 0.78;

      if (isExec) {
        this.cycloneGroup.visible = true;
        this.cycloneGroup.position.set(boss.x, 0, boss.y);
        this.cycloneGroup.rotation.y = timeSec * 18.0;
        const scl = boss.attackRadius / 2.8;
        this.cycloneGroup.scale.set(scl, 1 + Math.sin(timeSec * 16) * 0.12, scl);
        for (let i = 0; i < this.cycloneMats.length; i++) {
          this.cycloneMats[i].color.set(i === 1 ? '#ffffff' : glow);
        }
        if (this.burstCooldown <= 0) {
          this.burstCooldown = 0.08;
          this.spawnBurst(boss.x, 1.3, boss.y, 4, glow, 7.2, 4.2, 0.9, 0.36);
        }
      }
      this.vfxLight.visible = true;
      this.vfxLight.position.set(boss.x, 2.2, boss.y);
      this.vfxLight.color.set(glow);
      this.vfxLight.intensity = isExec ? 6.2 : 2.8;
    } else if (showAttack && kind === 'piston_quake_line') {
      const b = this.beams[0];
      b.lane.visible = true;
      b.lane.position.set(boss.x, 0, boss.y);
      b.lane.rotation.y = aimAngle;
      b.lane.scale.set(2.2, 1, boss.attackRadius);
      b.laneMat.color.set(glow);
      b.laneMat.opacity = isWindup ? 0.38 + Math.sin(timeSec * 20) * 0.16 : 0.85;

      if (isExec) {
        b.core.visible = true;
        b.core.position.set(boss.x, -0.5, boss.y);
        b.core.rotation.y = aimAngle;
        b.core.scale.set(1.4, 1.0, boss.attackRadius * Math.min(1, progress * 2.2));
        b.coreMat.opacity = (1 - progress * 0.6) * 0.88;

        for (let i = 0; i < this.fissureSpikes.length; i++) {
          const triggerAt = i / this.fissureSpikes.length * 0.55;
          if (progress < triggerAt) continue;
          const sp = this.fissureSpikes[i];
          const localP = Math.min(1, (progress - triggerAt) / 0.45);
          const dist = 1.8 + (i / (this.fissureSpikes.length - 1)) * (boss.attackRadius - 2.4);
          sp.mesh.visible = true;
          sp.mesh.position.set(
            boss.x + boss.attackDirX * dist,
            0,
            boss.y + boss.attackDirY * dist
          );
          sp.mesh.rotation.y = aimAngle + i * 0.8;
          const hScale = Math.sin(localP * Math.PI);
          sp.mesh.scale.set(1.2, Math.max(0.1, hScale * 1.45), 1.2);
          sp.mat.emissive.set(glow);
        }
      }
      this.vfxLight.visible = true;
      this.vfxLight.position.set(boss.x + boss.attackDirX * 5.0, 1.6, boss.y + boss.attackDirY * 5.0);
      this.vfxLight.color.set(glow);
      this.vfxLight.intensity = isExec ? 7.0 : 3.2;
    } else if (showAttack && (kind === 'trident_lances' || kind === 'solar_cross_beam')) {
      const baseAng = Math.atan2(boss.attackDirY, boss.attackDirX);
      const count = kind === 'trident_lances' ? 3 : 4;
      for (let i = 0; i < count && i < this.beams.length; i++) {
        const ang =
          kind === 'trident_lances'
            ? baseAng + (i - 1) * 0.46
            : baseAng + i * (Math.PI * 0.5);
        const rotY = Math.atan2(Math.cos(ang), Math.sin(ang));
        const b = this.beams[i];
        b.lane.visible = true;
        b.lane.position.set(boss.x, 0, boss.y);
        b.lane.rotation.y = rotY;
        b.lane.scale.set(kind === 'trident_lances' ? 1.75 : 1.85, 1, boss.attackRadius);
        b.laneMat.color.set(glow);
        b.laneMat.opacity = isWindup ? 0.34 + Math.sin(timeSec * 18) * 0.16 : 0.84;

        if (isExec) {
          const beamFade = Math.sin(Math.min(1, progress) * Math.PI * 0.9);
          const lenScale = boss.attackRadius * Math.min(1, progress * 3.4);
          b.core.visible = true;
          b.core.position.set(boss.x, 0, boss.y);
          b.core.rotation.y = rotY;
          b.core.scale.set(1.2 + beamFade * 0.45, 1.2 + beamFade * 0.45, lenScale);
          b.coreMat.opacity = 0.92 * Math.max(0.3, beamFade);

          b.sheath.visible = true;
          b.sheath.position.set(boss.x, 0, boss.y);
          b.sheath.rotation.y = rotY;
          b.sheath.scale.set(1.3 + beamFade * 0.55, 1.3 + beamFade * 0.55, lenScale);
          b.sheathMat.color.set(glow);
          b.sheathMat.opacity = 0.62 * Math.max(0.25, beamFade);

          b.collar.visible = true;
          b.collar.position.set(
            boss.x + Math.cos(ang) * 1.4,
            1.05,
            boss.y + Math.sin(ang) * 1.4
          );
          b.collar.rotation.y = rotY;
          b.collar.scale.setScalar(1.0 + Math.sin(timeSec * 28) * 0.25);
          b.collarMat.color.set(glow);

          if (kind === 'trident_lances') {
            const spearDist = Math.min(boss.attackRadius, 1.2 + progress * boss.attackRadius * 1.15);
            b.spear.visible = true;
            b.spear.position.set(
              boss.x + Math.cos(ang) * spearDist,
              1.05,
              boss.y + Math.sin(ang) * spearDist
            );
            b.spear.rotation.y = rotY;
            b.spear.scale.setScalar(1.35);
            b.spearMat.color.set(glow);
          }
        }
      }
      this.vfxLight.visible = true;
      this.vfxLight.position.set(boss.x, 2.2, boss.y);
      this.vfxLight.color.set(glow);
      this.vfxLight.intensity = isExec ? 8.2 : 3.6;
    } else if (
      showAttack &&
      (kind === 'vine_snare' ||
        kind === 'magma_eruption' ||
        kind === 'acid_rain_pools' ||
        kind === 'orbital_starfall')
    ) {
      const zones = boss.attackZones ?? [];
      for (let i = 0; i < zones.length && i < this.zones.length; i++) {
        const zn = zones[i];
        const slot = this.zones[i];
        slot.outer.visible = true;
        slot.fill.visible = true;
        slot.outer.position.set(zn.x, 0.055, zn.y);
        slot.outer.rotation.z = timeSec * (isExec ? 4.2 : 1.8) + i;
        slot.fill.position.set(zn.x, 0.045, zn.y);
        slot.outer.scale.setScalar(zn.radius);
        slot.fill.scale.setScalar(zn.radius * (isWindup ? Math.max(0.14, progress) : 1));
        slot.outerMat.color.set(glow);
        slot.fillMat.color.set(glow);
        slot.outerMat.opacity = 0.72 + Math.sin(timeSec * 18 + i) * 0.22;
        slot.fillMat.opacity = isWindup ? 0.25 : 0.65;

        if (kind === 'orbital_starfall') {
          if (isWindup || progress < 0.35) {
            const fallT = isWindup ? progress * 0.65 : 0.65 + (progress / 0.35) * 0.35;
            slot.drop.visible = true;
            slot.drop.position.set(zn.x, Math.max(0.5, (1 - fallT) * 14.0), zn.y);
            slot.drop.rotation.y = timeSec * 8 + i;
            slot.drop.scale.setScalar(1.2);
            slot.dropMat.color.set(glow);
            slot.pillar.visible = true;
            slot.pillar.position.set(zn.x, 0, zn.y);
            slot.pillar.scale.set(0.32, 3.6, 0.32);
            slot.pillarMat.color.set(glow);
            slot.pillarMat.opacity = 0.24;
          } else {
            const domeT = (progress - 0.35) / 0.65;
            slot.dome.visible = true;
            slot.dome.position.set(zn.x, 0.05, zn.y);
            slot.dome.scale.setScalar(zn.radius * (0.4 + domeT * 0.72));
            slot.domeMat.color.set(glow);
            slot.domeMat.opacity = (1 - domeT) * 0.8;
          }
        } else if (kind === 'acid_rain_pools') {
          if (isWindup) {
            slot.drop.visible = true;
            const dropCycle = ((timeSec * 2.5 + i * 0.2) % 1);
            slot.drop.position.set(zn.x, (1 - dropCycle) * 10.5, zn.y);
            slot.drop.scale.set(0.45, 1.4, 0.45);
            slot.dropMat.color.set(glow);
          } else {
            slot.dome.visible = true;
            slot.dome.position.set(zn.x, 0.05, zn.y);
            slot.dome.scale.set(zn.radius * 0.9, 0.45 + Math.sin(timeSec * 24 + i) * 0.2, zn.radius * 0.9);
            slot.domeMat.color.set(glow);
            slot.domeMat.opacity = (1 - progress * 0.5) * 0.72;
          }
        } else if (kind === 'magma_eruption' && isExec) {
          const erupt = Math.sin(progress * Math.PI);
          slot.pillar.visible = true;
          slot.pillar.position.set(zn.x, 0, zn.y);
          slot.pillar.scale.set(zn.radius * 0.55, Math.max(0.2, erupt * 1.45), zn.radius * 0.55);
          slot.pillarMat.color.set(glow);
          slot.pillarMat.opacity = 0.78 * erupt;
          slot.dome.visible = true;
          slot.dome.position.set(zn.x, 0.05, zn.y);
          slot.dome.scale.setScalar(zn.radius * 0.95);
          slot.domeMat.color.set('#fbbf24');
          slot.domeMat.opacity = 0.65 * erupt;
        } else if (kind === 'vine_snare' && isExec) {
          const vineT = Math.sin(progress * Math.PI * 0.85);
          slot.spikesGroup.visible = true;
          slot.spikesGroup.position.set(zn.x, 0, zn.y);
          slot.spikesGroup.rotation.y = i * 1.1 + progress * 0.6;
          slot.spikesGroup.scale.set(zn.radius * 0.52, Math.max(0.15, vineT * 1.25), zn.radius * 0.52);
          slot.spikesMat.emissive.set(glow);
        }
      }
      this.vfxLight.visible = true;
      this.vfxLight.position.set(boss.attackTargetX, 2.2, boss.attackTargetY);
      this.vfxLight.color.set(glow);
      this.vfxLight.intensity = isExec ? 6.8 : 3.2;
    }

    // Expanding 3D Dual-Layer Radial Shockwave Ring
    if (boss.shockwaveProgress > 0 && boss.shockwaveProgress < 1) {
      const r = Math.max(0.35, boss.shockwaveProgress * boss.shockwaveMaxRadius);
      const fade = Math.max(0, 1 - boss.shockwaveProgress);
      this.swRing.visible = true;
      this.swRing.position.set(boss.shockwaveOriginX, 0.14, boss.shockwaveOriginY);
      this.swRing.scale.setScalar(r);
      this.swRingMat.color.set(glow);
      this.swRingMat.opacity = fade * 0.92;

      this.swTorus.visible = true;
      this.swTorus.position.set(boss.shockwaveOriginX, 0.24, boss.shockwaveOriginY);
      this.swTorus.scale.set(r, r, 1.0 + fade * 1.6);
      this.swTorusMat.color.set(glow);
      this.swTorusMat.opacity = fade * 0.82;
    }
  }

  public dispose(): void {
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
    disposeObjectSafely(this.root);
    this.glowTex.dispose();
    this.chevronTex.dispose();
    this.runeTex.dispose();
  }
}
