/**
 * MechaBombers - Story Mode 3D Props Coordinator
 * Owns:
 * - Enlarged Bomber-One Cruiser & Pad (Planetary Worlds)
 * - 5-Second Boss Drop-Zone Radar Warning Ring + Boss Defeat Explosion FX
 * - Explorable 3D Bomber-One Interior Deck (Ship Interior Mode)
 * - Floating Waypoint Objective Diamond
 */

import * as THREE from 'three';
import type { GameState } from '../../game/logic';
import { DefenseTowerDestructionManager } from '../models/defenseTowerDestruction';
import { setEntityShadows } from '../scene/lightingManager';
import { disposeObjectSafely } from '../outlineUtils';
import { createBomberOneSpaceshipGroup, updateBomberOneVisuals } from './spaceshipModel';
import { createShipInteriorGroup, updateShipInteriorVisuals } from './shipInteriorModel';
import { StoryPuzzleVisualsManager } from './storyPuzzleVisuals';
import { StoryBossVfxManager } from './storyBossVfx';
import { getSculptTextures, type SculptSurfaceKind } from './storySculptKit';

function makeGateMat(
  kind: SculptSurfaceKind,
  params: THREE.MeshStandardMaterialParameters,
  bumpScale = 0.028
): THREE.MeshStandardMaterial {
  const tex = getSculptTextures(kind);
  return new THREE.MeshStandardMaterial({
    map: tex.map,
    bumpMap: tex.bumpMap,
    bumpScale,
    ...params,
  });
}

export class StoryPropsController {
  private readonly group: THREE.Group;
  private shipGroup: THREE.Group | null = null;
  private shipHasExternalPad: boolean | null = null;
  private interiorGroup: THREE.Group | null = null;
  private bossZoneGroup: THREE.Group | null = null;
  private bossZoneRing: THREE.Mesh | null = null;
  private bossZoneMat: THREE.MeshBasicMaterial | null = null;
  private beaconGroup: THREE.Group | null = null;
  private beaconDiamond: THREE.Mesh | null = null;
  private beaconMat: THREE.MeshBasicMaterial | null = null;
  private arenaGateGroup: THREE.Group | null = null;
  private arenaGateTheme = '';
  private arenaGateBarrierGroup: THREE.Group | null = null;
  private arenaGateBarrierMat: THREE.MeshBasicMaterial | null = null;
  private arenaGateBeamMat: THREE.MeshBasicMaterial | null = null;
  private arenaGateBeaconMat: THREE.MeshBasicMaterial | null = null;
  private botPortalsGroup: THREE.Group | null = null;
  private portalEntries: Array<{
    id: string;
    ring: THREE.Mesh;
    core: THREE.Mesh;
    coreMat: THREE.MeshBasicMaterial;
    halo: THREE.Mesh;
    haloMat: THREE.MeshBasicMaterial;
  }> = [];
  private fragmentGroup: THREE.Group | null = null;
  private fragmentCrystal: THREE.Mesh | null = null;
  private fragmentHalo: THREE.Mesh | null = null;
  private fragmentBeam: THREE.Mesh | null = null;
  private bossExplosionTriggered = false;
  private bossVfx: StoryBossVfxManager | null = null;
  private readonly bossDestruction = new DefenseTowerDestructionManager();
  private readonly puzzleVisuals: StoryPuzzleVisualsManager;
  private glowPoolTex: THREE.CanvasTexture | null = null;
  private objectiveLight: THREE.PointLight | null = null;

  constructor(parentScene: THREE.Scene) {
    this.group = new THREE.Group();
    this.group.name = 'story_props_group';
    parentScene.add(this.group);
    this.puzzleVisuals = new StoryPuzzleVisualsManager(this.group);
  }

  private ensureGlowPoolTex(): THREE.CanvasTexture {
    if (!this.glowPoolTex) {
      const size = 128;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(0.4, 'rgba(255,255,255,0.38)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      this.glowPoolTex = new THREE.CanvasTexture(canvas);
      this.glowPoolTex.colorSpace = THREE.SRGBColorSpace;
    }
    return this.glowPoolTex;
  }

  private ensureObjectiveLight(): THREE.PointLight {
    if (!this.objectiveLight) {
      this.objectiveLight = new THREE.PointLight(0x38bdf8, 3.6, 10, 2);
      this.objectiveLight.visible = false;
      this.group.add(this.objectiveLight);
    }
    return this.objectiveLight;
  }

  private removeAndDispose(obj: THREE.Object3D | null): void {
    if (!obj) return;
    this.group.remove(obj);
    disposeObjectSafely(obj);
  }

  private ensureBeacon(): void {
    if (this.beaconGroup) return;
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
    });
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), mat);
    diamond.scale.set(0.85, 1.38, 0.85);
    g.add(diamond);

    // Outer orbiting halo ring framing the objective beacon
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.04, 8, 24), mat);
    orbit.rotation.x = Math.PI * 0.42;
    g.add(orbit);

    this.group.add(g);
    this.beaconGroup = g;
    this.beaconDiamond = diamond;
    this.beaconMat = mat;
  }

  private ensureBossZone(): void {
    if (this.bossZoneGroup) return;
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -11,
      polygonOffsetUnits: -11,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.42, 36), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.098;
    g.add(ring);

    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 4.2),
      new THREE.MeshBasicMaterial({
        map: this.ensureGlowPoolTex(),
        color: 0xef4444,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -10,
        polygonOffsetUnits: -10,
      })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.09;
    g.add(glow);

    this.group.add(g);
    this.bossZoneGroup = g;
    this.bossZoneRing = ring;
    this.bossZoneMat = mat;
  }

  private ensureBossAttackVfx(): StoryBossVfxManager {
    if (!this.bossVfx) {
      this.bossVfx = new StoryBossVfxManager(this.group);
    }
    return this.bossVfx;
  }

  private ensureArenaGate(gateX: number, gateMinY: number, gateMaxY: number, sectorId: string): void {
    const gateTheme =
      sectorId === 'lava'
        ? 'lava'
        : sectorId === 'toxic_sewer'
        ? 'toxic_sewer'
        : sectorId === 'ice_castle'
        ? 'ice_castle'
        : sectorId === 'haunted_graveyard'
        ? 'haunted_graveyard'
        : sectorId === 'factory'
        ? 'factory'
        : sectorId === 'space_station'
        ? 'space_station'
        : 'default';
    if (this.arenaGateGroup && this.arenaGateTheme === gateTheme) return;
    if (this.arenaGateGroup) {
      this.removeAndDispose(this.arenaGateGroup);
      this.arenaGateGroup = null;
      this.arenaGateBarrierGroup = null;
      this.arenaGateBarrierMat = null;
      this.arenaGateBeamMat = null;
      this.arenaGateBeaconMat = null;
    }
    this.arenaGateTheme = gateTheme;
    const isLava = gateTheme === 'lava';
    const isToxic = gateTheme === 'toxic_sewer';
    const isIce = gateTheme === 'ice_castle';
    const isGraveyard = gateTheme === 'haunted_graveyard';
    const isFactory = gateTheme === 'factory';
    const isSpace = gateTheme === 'space_station';
    const gateSpan = gateMaxY - gateMinY + 1;
    const centerY = (gateMinY + gateMaxY) / 2;

    const g = new THREE.Group();
    g.name = 'story_arena_gate_group';
    g.position.set(gateX, 0, centerY);

    const beaconMat = new THREE.MeshBasicMaterial({
      color: isLava ? 0xff7722 : isToxic ? 0x4ade80 : isGraveyard ? 0xc084fc : isSpace ? 0x22d3ee : 0x38bdf8,
    });

    const halfOffset = gateSpan / 2 + 0.18;
    if (isLava) {
      // Natural Volcanic Basalt Monolith Gatehouse & Obsidian Crystal Archway
      const basaltMat = makeGateMat('volcanic_scoria', {
        color: 0x3b2d2e,
        roughness: 0.88,
        metalness: 0.12,
      }, 0.04);
      const darkObsidianMat = makeGateMat('dark_slate', {
        color: 0x261d1f,
        roughness: 0.56,
        metalness: 0.22,
      }, 0.028);

      const plinthGeo = new THREE.CylinderGeometry(0.56, 0.72, 0.42, 7);
      const monolithGeo = new THREE.CylinderGeometry(0.36, 0.52, 2.18, 7);
      const crownCrystalGeo = new THREE.ConeGeometry(0.24, 0.72, 5);
      const sideCrystalGeo = new THREE.ConeGeometry(0.14, 0.44, 5);

      for (const sign of [-1, 1]) {
        const plinth = new THREE.Mesh(plinthGeo, basaltMat);
        plinth.position.set(0, 0.21, sign * halfOffset);
        plinth.rotation.y = sign * 0.4;
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        g.add(plinth);

        const monolith = new THREE.Mesh(monolithGeo, basaltMat);
        monolith.position.set(0, 1.38, sign * halfOffset);
        monolith.rotation.y = sign * 0.25;
        monolith.castShadow = true;
        monolith.receiveShadow = true;
        g.add(monolith);

        const capRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), darkObsidianMat);
        capRock.position.set(0, 2.48, sign * halfOffset);
        capRock.scale.set(1.15, 0.68, 1.15);
        g.add(capRock);

        const beaconMain = new THREE.Mesh(crownCrystalGeo, beaconMat);
        beaconMain.position.set(0, 2.86, sign * halfOffset);
        g.add(beaconMain);

        const beaconSide = new THREE.Mesh(sideCrystalGeo, beaconMat);
        beaconSide.position.set(0.12, 2.66, sign * (halfOffset + 0.14));
        beaconSide.rotation.z = -0.35;
        beaconSide.rotation.x = sign * 0.28;
        g.add(beaconSide);
      }

      // Rugged volcanic stone arch spans bridging across the overhead gateway
      const archCount = 5;
      for (let i = 0; i < archCount; i++) {
        const t = i / (archCount - 1) - 0.5;
        const zOff = t * (gateSpan + 0.15);
        const yOff = 2.42 + (1 - Math.pow(t * 2, 2)) * 0.42;
        const rockBlock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), i % 2 === 0 ? basaltMat : darkObsidianMat);
        rockBlock.position.set(0, yOff, zOff);
        rockBlock.scale.set(0.95, 0.65, 1.35);
        rockBlock.rotation.set(t * 0.25, i * 0.7, t * 0.15);
        rockBlock.castShadow = true;
        g.add(rockBlock);
      }

      const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), beaconMat);
      keystone.position.set(0, 2.82, 0);
      keystone.scale.set(0.85, 1.45, 0.85);
      g.add(keystone);

      const threshold = new THREE.Mesh(
        new THREE.PlaneGeometry(1.04, gateSpan + 0.14),
        new THREE.MeshBasicMaterial({
          color: 0xff6a00,
          transparent: true,
          opacity: 0.26,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -9,
          polygonOffsetUnits: -9,
        })
      );
      threshold.rotation.x = -Math.PI / 2;
      threshold.position.set(0, 0.086, 0);
      g.add(threshold);
    } else if (isToxic) {
      // Heavy Industrial Bio-Containment Gatehouse with twin pressure cylinders, overhead manifold pipes & hazard lintel
      const concreteTowerMat = makeGateMat('rock_stratified', {
        color: 0x344439,
        metalness: 0.24,
        roughness: 0.78,
      }, 0.032);
      const armoredSteelMat = makeGateMat('riveted_iron', {
        color: 0x455a4d,
        metalness: 0.82,
        roughness: 0.28,
      }, 0.026);
      const hazardAmberMat = makeGateMat('riveted_iron', {
        color: 0xeab308,
        metalness: 0.35,
        roughness: 0.42,
      }, 0.018);
      const bronzePipeMat = makeGateMat('gold_carved', {
        color: 0xc2650e,
        metalness: 0.86,
        roughness: 0.24,
      }, 0.022);

      const baseGeo = new THREE.BoxGeometry(0.92, 0.34, 0.84);
      const hazardCollarGeo = new THREE.BoxGeometry(0.84, 0.14, 0.78);
      const towerGeo = new THREE.BoxGeometry(0.68, 2.28, 0.62);
      const capGeo = new THREE.BoxGeometry(0.88, 0.24, 0.82);
      const vatGeo = new THREE.CylinderGeometry(0.16, 0.16, 1.32, 10);
      const beaconGeo = new THREE.CylinderGeometry(0.20, 0.24, 0.30, 12);

      for (const sign of [-1, 1]) {
        const base = new THREE.Mesh(baseGeo, concreteTowerMat);
        base.position.set(0, 0.17, sign * halfOffset);
        base.castShadow = true;
        base.receiveShadow = true;
        g.add(base);

        const collar = new THREE.Mesh(hazardCollarGeo, hazardAmberMat);
        collar.position.set(0, 0.41, sign * halfOffset);
        g.add(collar);

        const tower = new THREE.Mesh(towerGeo, armoredSteelMat);
        tower.position.set(0, 1.56, sign * halfOffset);
        tower.castShadow = true;
        tower.receiveShadow = true;
        g.add(tower);

        // External glowing bio-pressure sight gauge on front face of each gate tower
        const vat = new THREE.Mesh(vatGeo, beaconMat);
        vat.position.set(-0.34, 1.35, sign * halfOffset);
        g.add(vat);

        const cap = new THREE.Mesh(capGeo, armoredSteelMat);
        cap.position.set(0, 2.74, sign * halfOffset);
        g.add(cap);

        const beacon = new THREE.Mesh(beaconGeo, beaconMat);
        beacon.position.set(0, 2.98, sign * halfOffset);
        g.add(beacon);
      }

      // Twin industrial overhead header beam + pressure conduit pipes bridging the entrance
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.38, gateSpan + 1.05), concreteTowerMat);
      lintel.position.set(0, 2.52, 0);
      lintel.castShadow = true;
      g.add(lintel);

      const hazardStrip = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.11, gateSpan + 0.42), hazardAmberMat);
      hazardStrip.position.set(0, 2.34, 0);
      g.add(hazardStrip);

      for (const px of [-0.18, 0.18]) {
        const pipe = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, gateSpan + 1.15, 10),
          bronzePipeMat
        );
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(px, 2.80, 0);
        g.add(pipe);
      }

      const centerGauge = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), beaconMat);
      centerGauge.position.set(0, 2.84, 0);
      g.add(centerGauge);

      const threshold = new THREE.Mesh(
        new THREE.PlaneGeometry(1.12, gateSpan + 0.16),
        new THREE.MeshBasicMaterial({
          color: 0x4ade80,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -9,
          polygonOffsetUnits: -9,
        })
      );
      threshold.rotation.x = -Math.PI / 2;
      threshold.position.set(0, 0.086, 0);
      g.add(threshold);
    } else if (isIce) {
      // Setor 06 — Monumental Glacial Fortress Arena Gatehouse with twin frost turrets, sculpted ice arch, icicles & snowflake emblem
      const iceSlateMat = makeGateMat('dark_slate', {
        color: 0x2d4261,
        roughness: 0.65,
        metalness: 0.18,
      }, 0.032);
      const iceBlockMat = makeGateMat('ice_crystal', {
        color: 0x84bff5,
        roughness: 0.22,
        metalness: 0.10,
      }, 0.028);
      const snowCapMat = makeGateMat('snow_drift', {
        color: 0xeaf6ff,
        roughness: 0.56,
        metalness: 0.02,
      }, 0.022);
      const heraldicBlueMat = makeGateMat('fabric_tatter', {
        color: 0x2563eb,
        roughness: 0.58,
        metalness: 0.12,
      }, 0.018);

      const baseGeo = new THREE.CylinderGeometry(0.56, 0.68, 0.34, 8);
      const pierGeo = new THREE.CylinderGeometry(0.40, 0.48, 2.26, 8);
      const spireRoofGeo = new THREE.ConeGeometry(0.58, 1.04, 8);
      const spireCrystalGeo = new THREE.ConeGeometry(0.18, 0.52, 5);

      for (const sign of [-1, 1]) {
        const plinth = new THREE.Mesh(baseGeo, iceSlateMat);
        plinth.position.set(0, 0.17, sign * halfOffset);
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        g.add(plinth);

        const pier = new THREE.Mesh(pierGeo, iceBlockMat);
        pier.position.set(0, 1.44, sign * halfOffset);
        pier.castShadow = true;
        pier.receiveShadow = true;
        g.add(pier);

        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.14, 8), snowCapMat);
        collar.position.set(0, 2.52, sign * halfOffset);
        g.add(collar);

        const roof = new THREE.Mesh(spireRoofGeo, iceSlateMat);
        roof.position.set(0, 3.08, sign * halfOffset);
        roof.castShadow = true;
        g.add(roof);

        const banner = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.02, 0.36), heraldicBlueMat);
        banner.position.set(-0.44, 1.56, sign * halfOffset);
        g.add(banner);

        const beacon = new THREE.Mesh(spireCrystalGeo, beaconMat);
        beacon.position.set(0, 3.74, sign * halfOffset);
        g.add(beacon);
      }

      // Sculpted multi-voussoir stone-ice arch & hanging icicles spanning entrance
      const archCount = 7;
      for (let i = 0; i < archCount; i++) {
        const t = i / (archCount - 1) - 0.5;
        const zOff = t * (gateSpan + 0.18);
        const yOff = 2.38 + (1 - Math.pow(t * 2, 2)) * 0.46;
        const stone = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.38, 0.72),
          i % 2 === 0 ? iceBlockMat : snowCapMat
        );
        stone.position.set(0, yOff, zOff);
        stone.rotation.x = t * 0.55;
        stone.castShadow = true;
        g.add(stone);

        if (i > 0 && i < archCount - 1 && i % 2 === 1) {
          const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.36, 5), iceBlockMat);
          icicle.position.set(0, yOff - 0.32, zOff);
          icicle.rotation.x = Math.PI;
          g.add(icicle);
        }
      }

      // Glowing 3D 6-Arm Snowflake Crest Keystone above Arena Gate
      const emblemRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 6, 16), snowCapMat);
      emblemRing.rotation.y = Math.PI / 2;
      emblemRing.position.set(-0.36, 2.86, 0);
      g.add(emblemRing);
      for (let a = 0; a < 3; a++) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.08), beaconMat);
        arm.position.set(-0.38, 2.86, 0);
        arm.rotation.x = (a / 3) * Math.PI;
        g.add(arm);
      }

      const threshold = new THREE.Mesh(
        new THREE.PlaneGeometry(1.10, gateSpan + 0.14),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -9,
          polygonOffsetUnits: -9,
        })
      );
      threshold.rotation.x = -Math.PI / 2;
      threshold.position.set(0, 0.086, 0);
      g.add(threshold);
    } else if (isGraveyard) {
      // Setor 08 — Gothic Cemetery Arena Gatehouse: weathered ashlar piers, wrought-iron lancet arch, skull keystone & violet beacons
      const ashlarMat = makeGateMat('rock_stratified', {
        color: 0x4b566a,
        roughness: 0.80,
        metalness: 0.10,
      }, 0.036);
      const darkSlateMat = makeGateMat('dark_slate', {
        color: 0x32394a,
        roughness: 0.84,
        metalness: 0.12,
      }, 0.03);
      const wroughtIronMat = makeGateMat('riveted_iron', {
        color: 0x262c3b,
        roughness: 0.42,
        metalness: 0.82,
      }, 0.024);

      const baseGeo = new THREE.BoxGeometry(0.96, 0.36, 0.92);
      const pierGeo = new THREE.BoxGeometry(0.72, 2.28, 0.68);
      const capGeo = new THREE.BoxGeometry(0.90, 0.22, 0.86);
      const roofSpireGeo = new THREE.ConeGeometry(0.56, 0.98, 4);

      for (const sign of [-1, 1]) {
        const plinth = new THREE.Mesh(baseGeo, darkSlateMat);
        plinth.position.set(0, 0.18, sign * halfOffset);
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        g.add(plinth);

        const pier = new THREE.Mesh(pierGeo, ashlarMat);
        pier.position.set(0, 1.48, sign * halfOffset);
        pier.castShadow = true;
        pier.receiveShadow = true;
        g.add(pier);

        const cap = new THREE.Mesh(capGeo, darkSlateMat);
        cap.position.set(0, 2.68, sign * halfOffset);
        g.add(cap);

        const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.32), beaconMat);
        lantern.position.set(0, 2.98, sign * halfOffset);
        g.add(lantern);

        const spire = new THREE.Mesh(roofSpireGeo, wroughtIronMat);
        spire.rotation.y = Math.PI / 4;
        spire.position.set(0, 3.62, sign * halfOffset);
        g.add(spire);
      }

      // Pointed gothic stone arch voussoirs + spiked iron finials bridging entrance
      const archCount = 7;
      for (let i = 0; i < archCount; i++) {
        const t = i / (archCount - 1) - 0.5;
        const zOff = t * (gateSpan + 0.14);
        const yOff = 2.38 + (1 - Math.abs(t * 2)) * 0.58;
        const stone = new THREE.Mesh(
          new THREE.BoxGeometry(0.62, 0.36, 0.72),
          i % 2 === 0 ? ashlarMat : darkSlateMat
        );
        stone.position.set(0, yOff, zOff);
        stone.rotation.x = t * 0.42;
        stone.castShadow = true;
        g.add(stone);

        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 4), wroughtIronMat);
        spike.position.set(0, yOff + 0.30, zOff);
        g.add(spike);
      }

      // Central gothic cross & violet crystal keystone
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), beaconMat);
      crest.position.set(-0.34, 2.96, 0);
      g.add(crest);

      const threshold = new THREE.Mesh(
        new THREE.PlaneGeometry(1.08, gateSpan + 0.14),
        new THREE.MeshBasicMaterial({
          color: 0xa855f7,
          transparent: true,
          opacity: 0.26,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -9,
          polygonOffsetUnits: -9,
        })
      );
      threshold.rotation.x = -Math.PI / 2;
      threshold.position.set(0, 0.086, 0);
      g.add(threshold);
    } else if (isFactory) {
      // Heavy Steel Industrial Blast Gatehouse (Setor 05 Fábrica Mecanizada)
      const steelTowerMat = makeGateMat('imperial_alloy', {
        color: 0x384961,
        metalness: 0.84,
        roughness: 0.28,
      }, 0.024);
      const darkChassisMat = makeGateMat('riveted_iron', {
        color: 0x253247,
        metalness: 0.78,
        roughness: 0.38,
      }, 0.024);
      const amberCuffMat = makeGateMat('riveted_iron', {
        color: 0xf59e0b,
        metalness: 0.45,
        roughness: 0.36,
      }, 0.018);
      const cyanStripMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: new THREE.Color(0x0284c7),
        emissiveIntensity: 0.9,
        roughness: 0.22,
      });

      for (const sign of [-1, 1]) {
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.28, 0.92), darkChassisMat);
        plinth.position.set(0, 0.14, sign * halfOffset);
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        g.add(plinth);

        const collar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.80), amberCuffMat);
        collar.position.set(0, 0.34, sign * halfOffset);
        g.add(collar);

        const tower = new THREE.Mesh(new THREE.BoxGeometry(0.72, 2.28, 0.68), steelTowerMat);
        tower.position.set(0, 1.48, sign * halfOffset);
        tower.castShadow = true;
        tower.receiveShadow = true;
        g.add(tower);

        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.72, 0.14), cyanStripMat);
        fin.position.set(0, 1.42, sign * halfOffset);
        g.add(fin);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.24, 0.84), darkChassisMat);
        cap.position.set(0, 2.68, sign * halfOffset);
        g.add(cap);

        const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.26, 12), beaconMat);
        beacon.position.set(0, 2.90, sign * halfOffset);
        g.add(beacon);
      }

      const mainBeam = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.38, gateSpan + 1.12), steelTowerMat);
      mainBeam.position.set(0, 2.52, 0);
      mainBeam.castShadow = true;
      g.add(mainBeam);

      const ledBar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.10, gateSpan + 0.32), cyanStripMat);
      ledBar.position.set(0, 2.34, 0);
      g.add(ledBar);

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, gateSpan + 0.84), amberCuffMat);
      topRail.position.set(0, 2.78, 0);
      g.add(topRail);

      const threshold = new THREE.Mesh(
        new THREE.PlaneGeometry(1.12, gateSpan + 0.16),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -9,
          polygonOffsetUnits: -9,
        })
      );
      threshold.rotation.x = -Math.PI / 2;
      threshold.position.set(0, 0.086, 0);
      g.add(threshold);
    } else if (isSpace) {
      const titaniumMat = makeGateMat('imperial_alloy', {
        color: 0x475569,
        metalness: 0.85,
        roughness: 0.24,
      }, 0.024);
      const darkAlloyMat = makeGateMat('cyber_carbon', {
        color: 0x243044,
        metalness: 0.82,
        roughness: 0.34,
      }, 0.022);
      const cyanTrimMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: new THREE.Color(0x0ea5e9),
        emissiveIntensity: 1.4,
        roughness: 0.16,
      });
      const violetTrimMat = new THREE.MeshStandardMaterial({
        color: 0xd8b4fe,
        emissive: new THREE.Color(0x9333ea),
        emissiveIntensity: 1.35,
        roughness: 0.18,
      });

      for (const sign of [-1, 1]) {
        const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 0.36, 8), darkAlloyMat);
        plinth.position.set(0, 0.18, sign * halfOffset);
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        g.add(plinth);

        const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 2.38, 8), titaniumMat);
        pylon.position.set(0, 1.5, sign * halfOffset);
        pylon.castShadow = true;
        g.add(pylon);

        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.065, 6, 16), cyanTrimMat);
        collar.rotation.x = Math.PI / 2;
        collar.position.set(0, 2.0, sign * halfOffset);
        g.add(collar);

        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), beaconMat);
        orb.position.set(0, 2.86, sign * halfOffset);
        g.add(orb);
      }

      const archRing = new THREE.Mesh(
        new THREE.TorusGeometry(halfOffset, 0.28, 8, 28, Math.PI),
        titaniumMat
      );
      archRing.rotation.y = Math.PI / 2;
      archRing.position.set(0, 1.15, 0);
      archRing.scale.set(1, 0.65, 1);
      archRing.castShadow = true;
      g.add(archRing);

      const archGlow = new THREE.Mesh(
        new THREE.TorusGeometry(halfOffset - 0.16, 0.075, 6, 28, Math.PI),
        violetTrimMat
      );
      archGlow.rotation.y = Math.PI / 2;
      archGlow.position.set(0, 1.15, 0);
      archGlow.scale.set(1, 0.65, 1);
      g.add(archGlow);

      const threshold = new THREE.Mesh(
        new THREE.PlaneGeometry(1.18, gateSpan + 0.18),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.3,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -9,
          polygonOffsetUnits: -9,
        })
      );
      threshold.rotation.x = -Math.PI / 2;
      threshold.position.set(0, 0.086, 0);
      g.add(threshold);
    } else {
      const pylonMat = makeGateMat('imperial_alloy', {
        color: 0x334155,
        metalness: 0.78,
        roughness: 0.28,
      }, 0.026);
      const trimMat = makeGateMat('riveted_iron', {
        color: 0x475569,
        metalness: 0.85,
        roughness: 0.22,
      }, 0.024);

      const pylonGeo = new THREE.BoxGeometry(0.62, 2.35, 0.56);
      const capGeo = new THREE.BoxGeometry(0.76, 0.22, 0.72);
      const beaconGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.24, 12);

      for (const sign of [-1, 1]) {
        const pylon = new THREE.Mesh(pylonGeo, pylonMat);
        pylon.position.set(0, 1.175, sign * halfOffset);
        pylon.castShadow = true;
        pylon.receiveShadow = true;
        g.add(pylon);

        const cap = new THREE.Mesh(capGeo, trimMat);
        cap.position.set(0, 2.42, sign * halfOffset);
        g.add(cap);

        const beacon = new THREE.Mesh(beaconGeo, beaconMat);
        beacon.position.set(0, 2.62, sign * halfOffset);
        g.add(beacon);
      }

      // Overhead lintel crossbar spanning the Battle Arena entrance
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, gateSpan + 0.86), trimMat);
      lintel.position.set(0, 2.32, 0);
      g.add(lintel);

      // Subtle threshold floor strip so the entrance reads cleanly from afar
      const threshold = new THREE.Mesh(
        new THREE.PlaneGeometry(0.92, gateSpan + 0.1),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -9,
          polygonOffsetUnits: -9,
        })
      );
      threshold.rotation.x = -Math.PI / 2;
      threshold.position.set(0, 0.086, 0);
      g.add(threshold);
    }

    // Energy Laser Barrier Group (visible ONLY when arenaGateLocked = true)
    const barrierGroup = new THREE.Group();
    const barrierMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xff9e7d,
      transparent: true,
      opacity: 0.92,
    });

    const fieldWall = new THREE.Mesh(
      new THREE.PlaneGeometry(gateSpan + 0.08, 2.18),
      barrierMat
    );
    fieldWall.rotation.y = Math.PI / 2;
    fieldWall.position.set(0, 1.09, 0);
    barrierGroup.add(fieldWall);

    const beamGeo = new THREE.CylinderGeometry(0.055, 0.055, gateSpan + 0.12, 8);
    beamGeo.rotateX(Math.PI / 2);
    for (const h of [0.38, 0.86, 1.34, 1.82]) {
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(0, h, 0);
      barrierGroup.add(beam);
    }

    barrierGroup.visible = false;
    g.add(barrierGroup);

    this.group.add(g);
    this.arenaGateGroup = g;
    this.arenaGateBarrierGroup = barrierGroup;
    this.arenaGateBarrierMat = barrierMat;
    this.arenaGateBeamMat = beamMat;
    this.arenaGateBeaconMat = beaconMat;
  }

  private ensureBotPortals(state: GameState): void {
    const story = state.story;
    if (!story || !story.arenaBounds || story.botPortals.length === 0) return;
    if (this.botPortalsGroup) return;

    const group = new THREE.Group();
    group.name = 'story_bot_portals_group';
    const arena = story.arenaBounds;
    const frameMat = makeGateMat('cyber_carbon', {
      color: 0x243044,
      metalness: 0.85,
      roughness: 0.25,
    }, 0.022);
    const ringGeo = new THREE.TorusGeometry(0.72, 0.11, 12, 24);
    const coreGeo = new THREE.CircleGeometry(0.64, 24);
    const haloGeo = new THREE.RingGeometry(0.45, 0.96, 24);

    this.portalEntries = [];
    for (const bp of story.botPortals) {
      const pGroup = new THREE.Group();
      let rotY = 0;
      let px = bp.x;
      let pz = bp.y;
      if (Math.abs(bp.y - (arena.minY + 1)) <= 0.6) {
        pz = arena.minY + 0.56;
        rotY = 0;
      } else if (Math.abs(bp.y - (arena.maxY - 1)) <= 0.6) {
        pz = arena.maxY - 0.56;
        rotY = Math.PI;
      } else if (Math.abs(bp.x - (arena.maxX - 1)) <= 0.6) {
        px = arena.maxX - 0.56;
        rotY = -Math.PI / 2;
      }

      pGroup.position.set(px, 0.95, pz);
      pGroup.rotation.y = rotY;

      const frame = new THREE.Mesh(ringGeo, frameMat);
      pGroup.add(frame);

      const coreColor = new THREE.Color(bp.color || '#38bdf8');
      const coreMat = new THREE.MeshBasicMaterial({
        color: coreColor,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.z = 0.02;
      pGroup.add(core);

      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.z = 0.04;
      pGroup.add(halo);

      group.add(pGroup);
      this.portalEntries.push({ id: bp.id, ring: frame, core, coreMat, halo, haloMat });
    }

    this.group.add(group);
    this.botPortalsGroup = group;
  }

  private ensureFragmentMesh(): void {
    if (this.fragmentGroup) return;
    const g = new THREE.Group();
    g.name = 'story_prism_fragment';

    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.15,
      metalness: 0.2,
      roughness: 0.1,
    });
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), crystalMat);
    crystal.scale.set(0.85, 1.45, 0.85);
    g.add(crystal);

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.48, 0.88, 28), haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -0.62;
    g.add(halo);

    const glowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshBasicMaterial({
        map: this.ensureGlowPoolTex(),
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glowDisc.rotation.x = -Math.PI / 2;
    glowDisc.position.y = -0.68;
    g.add(glowDisc);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.62, 6.2, 14, 1, true), beamMat);
    beam.position.y = 2.6;
    g.add(beam);

    g.visible = false;
    this.group.add(g);
    this.fragmentGroup = g;
    this.fragmentCrystal = crystal;
    this.fragmentHalo = halo;
    this.fragmentBeam = beam;
  }

  public sync(
    state: GameState,
    timeSec: number,
    deltaTime: number,
    shadowsEnabled: boolean,
    camera?: THREE.Camera
  ): void {
    const story = state.story;
    if (!story) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;

    // MODE A: Explorable Orbital Space Station Hangar (Bomber-One lands & docks here!)
    if (story.isShipInterior) {
      if (this.bossZoneGroup) this.bossZoneGroup.visible = false;
      if (this.beaconGroup) this.beaconGroup.visible = false;
      if (this.arenaGateGroup) this.arenaGateGroup.visible = false;
      if (this.botPortalsGroup) this.botPortalsGroup.visible = false;
      if (this.fragmentGroup) this.fragmentGroup.visible = false;
      if (this.bossVfx) {
        this.bossVfx.dispose();
        this.bossVfx = null;
      }
      this.puzzleVisuals.sync(state, timeSec, camera);

      if (!this.interiorGroup) {
        this.interiorGroup = createShipInteriorGroup(story.interiorStations, story.crewMembers);
        setEntityShadows(this.interiorGroup, shadowsEnabled);
        this.group.add(this.interiorGroup);
      }
      this.interiorGroup.visible = true;
      updateShipInteriorVisuals(this.interiorGroup, story.nearbyStationId, timeSec);

      if (this.shipGroup && this.shipHasExternalPad !== false) {
        this.removeAndDispose(this.shipGroup);
        this.shipGroup = null;
      }
      if (!this.shipGroup) {
        this.shipGroup = createBomberOneSpaceshipGroup({ showExternalPad: false });
        this.shipHasExternalPad = false;
        setEntityShadows(this.shipGroup, shadowsEnabled);
        this.group.add(this.shipGroup);
      }
      this.shipGroup.visible = true;
      this.shipGroup.position.set(story.ship.x, 0, story.ship.y);
      updateBomberOneVisuals(
        this.shipGroup,
        story.ship.altitude,
        story.ship.pitch,
        story.ship.forwardOffset,
        story.ship.thrust,
        story.ship.rampOpen,
        story.nearbyStationId === 'ship_launch' && story.phase === 'ship_interior',
        timeSec
      );
      return;
    }

    // MODE B: Open-World Planetary Sector — ensure interior deck is fully removed
    if (this.interiorGroup) {
      this.removeAndDispose(this.interiorGroup);
      this.interiorGroup = null;
    }

    // 1. Enlarged Bomber-One Cruiser & Pad
    if (this.shipGroup && this.shipHasExternalPad !== true) {
      this.removeAndDispose(this.shipGroup);
      this.shipGroup = null;
    }
    if (!this.shipGroup) {
      this.shipGroup = createBomberOneSpaceshipGroup({ showExternalPad: true });
      this.shipHasExternalPad = true;
      setEntityShadows(this.shipGroup, shadowsEnabled);
      this.group.add(this.shipGroup);
    }
    this.shipGroup.visible = true;
    this.shipGroup.position.set(story.ship.x, 0, story.ship.y);
    updateBomberOneVisuals(
      this.shipGroup,
      story.ship.altitude,
      story.ship.pitch,
      story.ship.forwardOffset,
      story.ship.thrust,
      story.ship.rampOpen,
      story.playerNearShip &&
        story.phase !== 'landing' &&
        story.phase !== 'boarding' &&
        story.phase !== 'takeoff',
      timeSec
    );

    // 2. Enclosed Battle Arena Entrance Arch & Laser Energy Barrier
    const arena = story.arenaBounds;
    if (arena) {
      this.ensureArenaGate(arena.gateX, arena.gateMinY, arena.gateMaxY, story.sectorId);
      if (this.arenaGateGroup && this.arenaGateBarrierGroup && this.arenaGateBeaconMat) {
        this.arenaGateGroup.visible = true;
        this.arenaGateGroup.position.set(arena.gateX, 0, (arena.gateMinY + arena.gateMaxY) / 2);

        const sealedByPuzzle = Boolean(story.puzzle && !story.puzzle.solved && !story.sectorCleared);

        if (story.arenaGateLocked && !story.sectorCleared) {
          this.arenaGateBarrierGroup.visible = true;
          const pulse = 0.28 + Math.sin(timeSec * 14) * 0.1;
          if (this.arenaGateBarrierMat) {
            this.arenaGateBarrierMat.color.setHex(0xef4444);
            this.arenaGateBarrierMat.opacity = pulse;
          }
          if (this.arenaGateBeamMat) {
            this.arenaGateBeamMat.color.setHex(0xff9e7d);
            this.arenaGateBeamMat.opacity = 0.78 + Math.sin(timeSec * 20) * 0.2;
          }
          this.arenaGateBeaconMat.color.setHex(0xef4444);
        } else if (sealedByPuzzle) {
          this.arenaGateBarrierGroup.visible = true;
          const pulse = 0.24 + Math.sin(timeSec * 6.5) * 0.08;
          if (this.arenaGateBarrierMat) {
            this.arenaGateBarrierMat.color.setHex(0xf59e0b);
            this.arenaGateBarrierMat.opacity = pulse;
          }
          if (this.arenaGateBeamMat) {
            this.arenaGateBeamMat.color.setHex(0xfde047);
            this.arenaGateBeamMat.opacity = 0.68 + Math.sin(timeSec * 8) * 0.2;
          }
          this.arenaGateBeaconMat.color.setHex(0xfacc15);
        } else if (story.sectorCleared) {
          this.arenaGateBarrierGroup.visible = false;
          this.arenaGateBeaconMat.color.setHex(0x10b981);
        } else {
          this.arenaGateBarrierGroup.visible = false;
          this.arenaGateBeaconMat.color.setHex(0x38bdf8);
        }
      }
    } else if (this.arenaGateGroup) {
      this.arenaGateGroup.visible = false;
    }

    // 2b. Sync Logical Puzzle Nodes, Floor Conduits, Laser Sub-Gates & Secret Beacons
    this.puzzleVisuals.sync(state, timeSec, camera);

    // 3. Boss 5s Summon Landing Warning Ring
    this.ensureBossZone();
    if (this.bossZoneGroup && this.bossZoneRing && this.bossZoneMat) {
      if (story.phase === 'boss_warning' && !story.boss.spawned) {
        this.bossZoneGroup.visible = true;
        this.bossZoneGroup.position.set(story.boss.x, 0, story.boss.y);
        const pulse = 0.85 + Math.sin(timeSec * 14) * 0.25;
        this.bossZoneRing.scale.setScalar(pulse);
        this.bossZoneMat.color.set(story.boss.glowColor);
        this.bossZoneMat.opacity = 0.58 + Math.sin(timeSec * 16) * 0.28;
      } else {
        this.bossZoneGroup.visible = false;
      }
    }

    // 4. Boss Collapse Shatter Burst
    if (story.boss.defeating && !this.bossExplosionTriggered && story.boss.defeatTimer >= 0.45) {
      this.bossExplosionTriggered = true;
      const cols = state.grid[0]?.length || 185;
      const rows = state.grid.length || 105;
      this.bossDestruction.spawnExplosion(
        this.group,
        story.boss.x,
        story.boss.y,
        'red',
        cols,
        rows
      );
    }
    if (this.bossDestruction.hasActiveBursts()) {
      this.bossDestruction.update(deltaTime);
    }

    // 4b. Boss 3D Attack Special Effects, Volumetric Beams, Particles & Shockwaves
    this.ensureBossAttackVfx().sync(story.boss, timeSec, deltaTime);

    // 5. Bot-Only Portals inside the Battle Arena
    this.ensureBotPortals(state);
    if (this.botPortalsGroup) {
      this.botPortalsGroup.visible = true;
      for (const entry of this.portalEntries) {
        const bp = story.botPortals.find((p) => p.id === entry.id);
        const isOpen = Boolean(bp && bp.openTimer > 0);
        const pulse = isOpen ? 0.92 + Math.sin(timeSec * 12) * 0.14 : 0.72 + Math.sin(timeSec * 3.5) * 0.06;
        entry.core.scale.setScalar(pulse);
        entry.coreMat.opacity = isOpen ? 0.88 : 0.36;
        entry.halo.rotation.z = timeSec * (isOpen ? 4.2 : 1.0);
        entry.haloMat.opacity = isOpen ? 0.72 : 0.18;
      }
    }

    // 6. Collectible Prism Fragment (dropped on floor OR orbiting above carrier's head!)
    this.ensureFragmentMesh();
    if (this.fragmentGroup && this.fragmentCrystal && this.fragmentHalo && this.fragmentBeam) {
      const frag = story.fragment;
      if (frag.dropped && !frag.collected) {
        this.fragmentGroup.visible = true;
        this.fragmentGroup.position.set(frag.x, 0.85 + Math.sin(timeSec * 4.2) * 0.2, frag.y);
        this.fragmentCrystal.rotation.y = timeSec * 2.8;
        this.fragmentCrystal.scale.set(0.85, 1.45, 0.85);
        this.fragmentHalo.visible = true;
        this.fragmentHalo.scale.setScalar(0.95 + Math.sin(timeSec * 5.0) * 0.15);
        this.fragmentBeam.visible = true;
      } else if (frag.collected && frag.carriedByPlayerId !== null) {
        this.fragmentGroup.visible = true;
        this.fragmentGroup.position.set(frag.x, 2.25 + Math.sin(timeSec * 5.0) * 0.12, frag.y);
        this.fragmentCrystal.rotation.y = timeSec * 4.2;
        this.fragmentCrystal.scale.set(0.55, 0.95, 0.55);
        this.fragmentHalo.visible = false;
        this.fragmentBeam.visible = false;
      } else {
        this.fragmentGroup.visible = false;
      }
    }

    // 7. Objective Waypoint Beacon + Dynamic Local Objective PointLight
    this.ensureBeacon();
    const objLight = this.ensureObjectiveLight();
    objLight.visible = false;
    if (this.beaconGroup && this.beaconDiamond && this.beaconMat) {
      if (story.phase === 'boss_warning') {
        this.beaconGroup.visible = true;
        this.beaconGroup.position.set(
          story.boss.x,
          2.6 + Math.sin(timeSec * 4.5) * 0.24,
          story.boss.y
        );
        this.beaconDiamond.rotation.y = timeSec * 4.0;
        this.beaconMat.color.setHex(0xef4444);
        objLight.visible = true;
        objLight.position.set(story.boss.x, 2.1, story.boss.y);
        objLight.color.setHex(0xef4444);
        objLight.intensity = 4.2 + Math.sin(timeSec * 12) * 1.4;
      } else if (story.fragment.dropped && !story.fragment.collected) {
        this.beaconGroup.visible = true;
        this.beaconGroup.position.set(
          story.fragment.x,
          2.5 + Math.sin(timeSec * 4.8) * 0.24,
          story.fragment.y
        );
        this.beaconDiamond.rotation.y = timeSec * 4.2;
        this.beaconMat.color.setHex(0x38bdf8);
        objLight.visible = true;
        objLight.position.set(story.fragment.x, 1.8, story.fragment.y);
        objLight.color.setHex(0x38bdf8);
        objLight.intensity = 4.0 + Math.sin(timeSec * 5) * 0.9;
      } else if (story.sectorCleared && story.phase === 'exploring') {
        this.beaconGroup.visible = true;
        this.beaconGroup.position.set(
          story.ship.rampX,
          2.35 + Math.sin(timeSec * 3.8) * 0.22,
          story.ship.rampY
        );
        this.beaconDiamond.rotation.y = timeSec * 2.8;
        this.beaconMat.color.setHex(0xfacc15);
        objLight.visible = true;
        objLight.position.set(story.ship.rampX, 2.2, story.ship.rampY);
        objLight.color.setHex(0xfacc15);
        objLight.intensity = 3.2 + Math.sin(timeSec * 4) * 0.7;
      } else if (
        story.puzzle &&
        !story.puzzle.solved &&
        !story.sectorCleared &&
        story.phase === 'exploring'
      ) {
        const nextNode =
          story.puzzle.nodes.find((n) => n.kind === 'sequence_pad' && n.order === story.puzzle!.sequenceStep) ||
          story.puzzle.nodes.find((n) => !n.active && n.kind !== 'gate_switch') ||
          story.puzzle.nodes.find((n) => !n.active) ||
          story.puzzle.nodes[0];
        if (nextNode) {
          this.beaconGroup.visible = true;
          this.beaconGroup.position.set(
            nextNode.x,
            2.45 + Math.sin(timeSec * 4.2) * 0.24,
            nextNode.y
          );
          this.beaconDiamond.rotation.y = timeSec * 3.5;
          this.beaconMat.color.set(nextNode.color);
        } else {
          this.beaconGroup.visible = false;
        }
      } else if (arena && !story.playerInArena && !story.sectorCleared && story.phase === 'exploring') {
        this.beaconGroup.visible = true;
        const gx = arena.gateX - 1.1;
        const gz = (arena.gateMinY + arena.gateMaxY) / 2;
        this.beaconGroup.position.set(gx, 2.75 + Math.sin(timeSec * 3.8) * 0.22, gz);
        this.beaconDiamond.rotation.y = timeSec * 2.8;
        this.beaconMat.color.setHex(0x38bdf8);
        objLight.visible = true;
        objLight.position.set(gx, 2.2, gz);
        objLight.color.setHex(0x38bdf8);
        objLight.intensity = 3.4 + Math.sin(timeSec * 4) * 0.7;
      } else {
        this.beaconGroup.visible = false;
      }
    }
  }

  public resetForRebuild(): void {
    this.bossExplosionTriggered = false;
    this.bossDestruction.reset();
    this.removeAndDispose(this.interiorGroup);
    this.interiorGroup = null;
    this.removeAndDispose(this.shipGroup);
    this.shipGroup = null;
    this.shipHasExternalPad = null;
    this.removeAndDispose(this.bossZoneGroup);
    this.bossZoneGroup = null;
    this.bossZoneRing = null;
    this.bossZoneMat = null;
    this.removeAndDispose(this.beaconGroup);
    this.beaconGroup = null;
    this.beaconDiamond = null;
    this.beaconMat = null;
    this.removeAndDispose(this.arenaGateGroup);
    this.arenaGateGroup = null;
    this.arenaGateTheme = '';
    this.arenaGateBarrierGroup = null;
    this.arenaGateBarrierMat = null;
    this.arenaGateBeamMat = null;
    this.arenaGateBeaconMat = null;
    this.removeAndDispose(this.botPortalsGroup);
    this.botPortalsGroup = null;
    this.portalEntries = [];
    this.removeAndDispose(this.fragmentGroup);
    this.fragmentGroup = null;
    this.fragmentCrystal = null;
    this.fragmentHalo = null;
    this.fragmentBeam = null;
    if (this.bossVfx) {
      this.bossVfx.dispose();
      this.bossVfx = null;
    }
    if (this.objectiveLight) {
      this.group.remove(this.objectiveLight);
      this.objectiveLight = null;
    }
    this.puzzleVisuals.clear();
  }

  public dispose(): void {
    this.puzzleVisuals.dispose();
    this.bossDestruction.dispose();
    this.resetForRebuild();
    if (this.glowPoolTex) {
      this.glowPoolTex.dispose();
      this.glowPoolTex = null;
    }
    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }
  }
}
