/**
 * MechaBombers - Story Mode 3D Puzzle Props, Floor Conduits, Laser Sub-Gates & Secret Vault Beacons
 *
 * Upgraded high-clarity procedural FX (zero external assets):
 * - Soft additive radial ground light pools beneath every puzzle node, sub-gate & secret vault
 * - Animated traveling energy beads pulsing along floor energy conduits toward sub-gates & arena gate
 * - Rotating outer rune rings & volumetric light cones marking active/target puzzle nodes
 * - Floating rotating relic octahedrons inside shimmering secret vault pillars
 * - Single reused dynamic PointLight highlighting the active next puzzle objective
 */

import * as THREE from 'three';
import type { GameState } from '../../game/engine/types';
import type { StoryPuzzleGate, StoryPuzzleNode, StorySecretVault } from '../../game/story/storyTypes';
import { disposeObjectSafely } from '../outlineUtils';
import { StorySecretRooms3DManager } from './storySecretRooms3D';
import { getSculptTextures, type SculptSurfaceKind } from './storySculptKit';

function makeTexturedMat(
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

interface NodeVisual {
  id: string;
  kind: StoryPuzzleNode['kind'];
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  haloMesh: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
  poolMat: THREE.MeshBasicMaterial;
  beamMesh: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  badgeMesh: THREE.Mesh | null;
  baseColor: THREE.Color;
}

interface SubGateVisual {
  id: string;
  barrierGroup: THREE.Group;
  barrierMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial;
  beaconMat: THREE.MeshBasicMaterial;
  poolMat: THREE.MeshBasicMaterial;
  slidingPanels?: Array<{ mesh: THREE.Mesh; closedZ: number; openZ: number }>;
}

interface ConduitVisual {
  nodeAId: string;
  nodeBId?: string;
  gateId?: string;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  mat: THREE.MeshBasicMaterial;
  beadMesh: THREE.Mesh;
  beadMat: THREE.MeshBasicMaterial;
  phaseOffset: number;
}

interface SecretVisual {
  id: string;
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  pillarMesh: THREE.Mesh;
  pillarMat: THREE.MeshBasicMaterial;
  relicMesh: THREE.Mesh;
  poolMat: THREE.MeshBasicMaterial;
}

function romanLabel(n: number): string {
  if (n === 1) return 'I';
  if (n === 2) return 'II';
  if (n === 3) return 'III';
  if (n === 4) return 'IV';
  return String(n);
}

function symbolGlyph(sym?: string): string {
  if (sym === 'sun') return '☀';
  if (sym === 'oasis') return '◈';
  if (sym === 'frost') return '❄';
  if (sym === 'aurora') return '✦';
  return '◆';
}

function createRadialGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.45)');
  grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.10)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBadgeTexture(label: string, colorHex: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 48, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, size / 2, size / 2 + 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHazardStripeTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#18181b';
  for (let i = -size; i < size * 2; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 16, 0);
    ctx.lineTo(i - 48, size);
    ctx.lineTo(i - 64, size);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, size - 6, size - 6);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildConduitStrip(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  colorHex: string
): { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; beadMesh: THREE.Mesh; beadMat: THREE.MeshBasicMaterial } {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  const geom = new THREE.BoxGeometry(len, 0.036, 0.16);
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(colorHex),
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -9,
    polygonOffsetUnits: -9,
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.set((ax + bx) * 0.5, 0.088, (az + bz) * 0.5);
  mesh.rotation.y = -Math.atan2(dz, dx);

  const beadMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const beadMesh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), beadMat);
  beadMesh.position.set(ax, 0.14, az);
  return { mesh, mat, beadMesh, beadMat };
}

export class StoryPuzzleVisualsManager {
  private readonly root: THREE.Group;
  private builtSectorKey = '';
  private nodes: NodeVisual[] = [];
  private subGates: SubGateVisual[] = [];
  private conduits: ConduitVisual[] = [];
  private secrets: SecretVisual[] = [];
  private ownedTextures: THREE.Texture[] = [];
  private glowTex: THREE.CanvasTexture | null = null;
  private activeLight: THREE.PointLight | null = null;
  private activeColor = new THREE.Color(0x10b981);
  private inactiveColor = new THREE.Color(0x475569);
  private readonly secretRooms3D: StorySecretRooms3DManager;
  private pollenPoints: THREE.Points | null = null;
  private pollenBasePos: Float32Array | null = null;

  constructor(parent: THREE.Group) {
    this.root = new THREE.Group();
    this.root.name = 'story_puzzle_visuals';
    parent.add(this.root);
    this.secretRooms3D = new StorySecretRooms3DManager(this.root);
  }

  private ensureGlowTex(): THREE.CanvasTexture {
    if (!this.glowTex) {
      this.glowTex = createRadialGlowTexture();
    }
    return this.glowTex;
  }

  private buildForSector(
    sectorKey: string,
    nodes: StoryPuzzleNode[],
    subGates: StoryPuzzleGate[],
    secrets: StorySecretVault[],
    conduitTarget: { x: number; y: number }
  ): void {
    this.clear();
    this.builtSectorKey = sectorKey;
    const isMeadow = sectorKey.startsWith('meadow_');
    const isDesert = sectorKey.startsWith('desert_');
    const isCandy = sectorKey.startsWith('candy_park_');
    const isLava = sectorKey.startsWith('lava_');
    const isToxic = sectorKey.startsWith('toxic_sewer_');
    const isIce = sectorKey.startsWith('ice_castle_');
    const isGraveyard = sectorKey.startsWith('haunted_graveyard_');
    const isFactory = sectorKey.startsWith('factory_');
    const isSpace = sectorKey.startsWith('space_station_');
    const glowMap = this.ensureGlowTex();

    // Subtle sunlit pollen (meadow), desert dust (desert), sugar sparkles (candy_park), frost motes (ice_castle),
    // spectral ash wisps (haunted_graveyard), or drifting cosmic energy motes (space_station)
    if (isMeadow || isDesert || isCandy || isIce || isGraveyard || isSpace) {
      const pCount = isDesert ? 130 : isIce ? 110 : isGraveyard ? 115 : isSpace ? 120 : isCandy ? 95 : 110;
      const pos = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i++) {
        pos[i * 3] = 12 + ((i * 53.7) % 164);
        pos[i * 3 + 1] = isDesert ? 0.45 + ((i * 1.37) % 2.8) : 0.8 + ((i * 1.91) % 3.6);
        pos[i * 3 + 2] = 8 + ((i * 37.3) % 88);
      }
      this.pollenBasePos = new Float32Array(pos);
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pMat = new THREE.PointsMaterial({
        map: glowMap,
        color: isDesert ? 0xf3d494 : isIce ? 0xbaf0ff : isGraveyard ? 0xd8b4fe : isSpace ? 0x7dd3fc : isCandy ? 0xfbcfe8 : 0xfef3c7,
        size: isDesert ? 0.36 : isIce ? 0.32 : isGraveyard ? 0.35 : isSpace ? 0.34 : isCandy ? 0.34 : 0.42,
        transparent: true,
        opacity: isDesert ? 0.42 : isIce ? 0.44 : isGraveyard ? 0.48 : isSpace ? 0.52 : isCandy ? 0.45 : 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this.pollenPoints = new THREE.Points(pGeo, pMat);
      this.pollenPoints.frustumCulled = false;
      this.root.add(this.pollenPoints);
    } else {
      this.pollenPoints = null;
      this.pollenBasePos = null;
    }

    // Single reusable PointLight illuminating the active target puzzle node
    this.activeLight = new THREE.PointLight(0xfacc15, 3.2, 8.5, 2);
    this.activeLight.position.set(0, 1.8, 0);
    this.activeLight.visible = false;
    this.root.add(this.activeLight);

    const plinthMat = makeTexturedMat('imperial_alloy', {
      color: 0x334155,
      roughness: 0.42,
      metalness: 0.72,
    });

    // 1. Floor Energy Conduits + Traveling Energy Pulse Beads
    const addedEdges = new Set<string>();
    let edgeIdx = 0;
    for (const node of nodes) {
      if (node.kind === 'light_node' && node.links) {
        for (const targetId of node.links) {
          const other = nodes.find((n) => n.id === targetId);
          if (!other) continue;
          const edgeKey = [node.id, other.id].sort().join('::');
          if (addedEdges.has(edgeKey)) continue;
          addedEdges.add(edgeKey);
          const { mesh, mat, beadMesh, beadMat } = buildConduitStrip(node.x, node.y, other.x, other.y, node.color);
          this.root.add(mesh);
          this.root.add(beadMesh);
          this.conduits.push({
            nodeAId: node.id,
            nodeBId: other.id,
            ax: node.x,
            az: node.y,
            bx: other.x,
            bz: other.y,
            mat,
            beadMesh,
            beadMat,
            phaseOffset: edgeIdx++ * 0.27,
          });
        }
      }
      if (node.kind === 'gate_switch' && node.unlocksGateId) {
        const g = subGates.find((sg) => sg.id === node.unlocksGateId);
        if (g) {
          const { mesh, mat, beadMesh, beadMat } = buildConduitStrip(node.x, node.y, g.x, g.y, node.color);
          this.root.add(mesh);
          this.root.add(beadMesh);
          this.conduits.push({
            nodeAId: node.id,
            gateId: g.id,
            ax: node.x,
            az: node.y,
            bx: g.x,
            bz: g.y,
            mat,
            beadMesh,
            beadMat,
            phaseOffset: edgeIdx++ * 0.31,
          });
        }
      }
    }

    const hub = nodes[nodes.length - 1];
    if (hub) {
      const { mesh, mat, beadMesh, beadMat } = buildConduitStrip(
        hub.x,
        hub.y,
        conduitTarget.x - 0.5,
        conduitTarget.y,
        hub.color
      );
      mat.opacity = 0.28;
      this.root.add(mesh);
      this.root.add(beadMesh);
      this.conduits.push({
        nodeAId: hub.id,
        ax: hub.x,
        az: hub.y,
        bx: conduitTarget.x - 0.5,
        bz: conduitTarget.y,
        mat,
        beadMesh,
        beadMat,
        phaseOffset: 0.12,
      });
    }

    // 2. Interactive Puzzle Nodes with Ground Light Pools & Volumetric Cones
    for (const node of nodes) {
      const g = new THREE.Group();
      g.position.set(node.x, 0, node.y);
      const baseColor = new THREE.Color(node.color);

      const poolMat = new THREE.MeshBasicMaterial({
        map: glowMap,
        color: baseColor.clone(),
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -10,
        polygonOffsetUnits: -10,
      });
      const poolMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), poolMat);
      poolMesh.rotation.x = -Math.PI / 2;
      poolMesh.position.y = 0.092;
      g.add(poolMesh);

      const ringMat = new THREE.MeshBasicMaterial({
        color: baseColor.clone(),
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -12,
        polygonOffsetUnits: -12,
      });
      const haloMat = new THREE.MeshBasicMaterial({
        color: baseColor.clone(),
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -11,
        polygonOffsetUnits: -11,
      });
      const coreMat = new THREE.MeshStandardMaterial({
        color: baseColor.clone(),
        emissive: baseColor.clone(),
        emissiveIntensity: node.active ? 1.9 : 0.65,
        roughness: 0.24,
        metalness: 0.28,
      });

      const ring = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.78, 8), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.102;
      g.add(ring);

      const halo = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.18, 28), haloMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.096;
      g.add(halo);

      // Soft tapered volumetric upward glow beam
      const beamMat = new THREE.MeshBasicMaterial({
        color: baseColor.clone(),
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.68, 2.2, 12, 1, true), beamMat);
      beamMesh.position.y = 1.1;
      g.add(beamMesh);

      let coreMesh: THREE.Mesh;
      let badgeMesh: THREE.Mesh | null = null;

      if (isToxic && node.kind === 'generator_core') {
        // Setor 05 Bio-Filtro Reactor Unit: octagonal steel plinth, caution rim, armored glass containment vat & spinning mutagen impeller
        const vatSteelMat = makeTexturedMat('riveted_iron', {
          color: 0x3b4d43,
          roughness: 0.36,
          metalness: 0.78,
        });
        const vatBronzeMat = makeTexturedMat('gold_carved', {
          color: 0xc2650e,
          roughness: 0.28,
          metalness: 0.84,
        });
        const vatCautionMat = makeTexturedMat('riveted_iron', {
          color: 0xeab308,
          roughness: 0.42,
          metalness: 0.34,
        }, 0.018);
        const vatGlassMat = new THREE.MeshStandardMaterial({
          color: 0xbbf7d0,
          transparent: true,
          opacity: 0.26,
          roughness: 0.12,
          metalness: 0.12,
          depthWrite: false,
        });

        const lowerPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.98, 0.20, 8), vatSteelMat);
        lowerPlinth.position.y = 0.10;
        lowerPlinth.receiveShadow = true;
        g.add(lowerPlinth);

        const cautionRing = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.80, 0.08, 8), vatCautionMat);
        cautionRing.position.y = 0.24;
        g.add(cautionRing);

        const vatGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.02, 16), vatGlassMat);
        vatGlass.position.y = 0.79;
        g.add(vatGlass);

        const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.64, 0.20, 8), vatSteelMat);
        topCap.position.y = 1.38;
        g.add(topCap);

        const topManifold = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 6, 14), vatBronzeMat);
        topManifold.rotation.x = Math.PI / 2;
        topManifold.position.y = 1.50;
        g.add(topManifold);

        // 4 Armored external vertical containment ribs
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2 + Math.PI / 4;
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.08, 0.14), vatSteelMat);
          rib.position.set(Math.sin(ang) * 0.60, 0.80, Math.cos(ang) * 0.60);
          rib.rotation.y = ang;
          g.add(rib);
        }

        coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.76, 8), coreMat);
        coreMesh.position.y = 0.79;
        // Turbine impeller blades attached directly onto spinning core
        for (let b = 0; b < 3; b++) {
          const vane = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.56, 0.08), coreMat);
          vane.rotation.y = (b / 3) * Math.PI;
          coreMesh.add(vane);
        }
        g.add(coreMesh);

        const tex = createBadgeTexture('💣', node.color);
        this.ownedTextures.push(tex);
        badgeMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.76, 0.76),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
        );
        badgeMesh.position.set(0, 1.98, 0);
        g.add(badgeMesh);
      } else if (isToxic && node.kind === 'gate_switch') {
        // Setor 05 Placa de Ativação (Norte Ciano / Sul Esmeralda): Industrial telemetry floor pad with corner safety bollards
        const padSteelMat = makeTexturedMat('riveted_iron', {
          color: 0x2d3d34,
          roughness: 0.38,
          metalness: 0.78,
        });
        const padTrimMat = makeTexturedMat('riveted_iron', {
          color: 0xeab308,
          roughness: 0.42,
          metalness: 0.34,
        }, 0.018);

        const baseDeck = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.12, 1.52), padSteelMat);
        baseDeck.position.y = 0.06;
        baseDeck.receiveShadow = true;
        g.add(baseDeck);

        const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.04, 1.32), padTrimMat);
        bezel.position.y = 0.13;
        g.add(bezel);

        for (const bx of [-0.66, 0.66]) {
          for (const bz of [-0.66, 0.66]) {
            const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 0.34, 8), padSteelMat);
            bollard.position.set(bx, 0.24, bz);
            g.add(bollard);
            const tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), coreMat);
            tip.position.set(bx, 0.43, bz);
            g.add(tip);
          }
        }

        coreMesh = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.08, 1.04), coreMat);
        coreMesh.position.y = 0.15;
        g.add(coreMesh);

        const badgeLabel = node.id.includes('_n') ? 'N' : 'S';
        const tex = createBadgeTexture(badgeLabel, node.color);
        this.ownedTextures.push(tex);
        badgeMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.72, 0.72),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
        );
        badgeMesh.position.set(0, 1.32, 0);
        g.add(badgeMesh);
      } else if (isFactory && node.kind === 'generator_core') {
        // Setor 05 Fábrica Mecanizada: Heavy Armored Omega Dynamo Core (destroy with bomb)
        const hullSteelMat = makeTexturedMat('imperial_alloy', {
          color: 0x3b4b63,
          roughness: 0.34,
          metalness: 0.84,
        });
        const collarMat = makeTexturedMat('riveted_iron', {
          color: 0xf59e0b,
          roughness: 0.38,
          metalness: 0.42,
        }, 0.018);
        const domeGlassMat = new THREE.MeshPhysicalMaterial({
          color: 0x38bdf8,
          roughness: 0.14,
          metalness: 0.08,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
        });

        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.24, 12), hullSteelMat);
        base.position.y = 0.12;
        base.castShadow = true;
        base.receiveShadow = true;
        g.add(base);

        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.65, 0.10, 12), collarMat);
        collar.position.y = 0.28;
        g.add(collar);

        const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 1.06, 18), domeGlassMat);
        chamber.position.y = 0.84;
        g.add(chamber);

        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.60, 0.22, 12), hullSteelMat);
        crown.position.y = 1.44;
        crown.castShadow = true;
        g.add(crown);

        const topCoil = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.055, 8, 18), collarMat);
        topCoil.rotation.x = Math.PI / 2;
        topCoil.position.y = 1.56;
        g.add(topCoil);

        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2 + Math.PI / 4;
          const strut = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.12, 0.14), hullSteelMat);
          strut.position.set(Math.sin(ang) * 0.58, 0.84, Math.cos(ang) * 0.58);
          strut.rotation.y = ang;
          g.add(strut);
        }

        coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.84, 10), coreMat);
        coreMesh.position.y = 0.84;
        for (let b = 0; b < 3; b++) {
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.62, 0.07), coreMat);
          fin.rotation.y = (b / 3) * Math.PI;
          coreMesh.add(fin);
        }
        g.add(coreMesh);

        const tex = createBadgeTexture('💣', node.color);
        this.ownedTextures.push(tex);
        badgeMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.76, 0.76),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
        );
        badgeMesh.position.set(0, 2.04, 0);
        g.add(badgeMesh);
      } else if (isFactory && node.kind === 'gate_switch') {
        // Setor 05 Fábrica Mecanizada: Steel Telemetry Floor Switch Pad (Norte / Sul)
        const deckMat = makeTexturedMat('imperial_alloy', {
          color: 0x334155,
          roughness: 0.34,
          metalness: 0.82,
        });
        const amberTrimMat = makeTexturedMat('riveted_iron', {
          color: 0xf59e0b,
          roughness: 0.38,
          metalness: 0.44,
        }, 0.018);

        const baseDeck = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.12, 1.56), deckMat);
        baseDeck.position.y = 0.06;
        baseDeck.receiveShadow = true;
        g.add(baseDeck);

        const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.04, 1.36), amberTrimMat);
        bezel.position.y = 0.13;
        g.add(bezel);

        for (const bx of [-0.68, 0.68]) {
          for (const bz of [-0.68, 0.68]) {
            const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 0.34, 8), deckMat);
            bollard.position.set(bx, 0.24, bz);
            g.add(bollard);
            const tip = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), coreMat);
            tip.position.set(bx, 0.43, bz);
            g.add(tip);
          }
        }

        coreMesh = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 1.06), coreMat);
        coreMesh.position.y = 0.15;
        g.add(coreMesh);

        const badgeLabel = node.id.includes('_n') ? 'N' : 'S';
        const tex = createBadgeTexture(badgeLabel, node.color);
        this.ownedTextures.push(tex);
        badgeMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.72, 0.72),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
        );
        badgeMesh.position.set(0, 1.34, 0);
        g.add(badgeMesh);
      } else if (node.kind === 'generator_core') {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.22, 8), plinthMat);
        base.position.y = 0.11;
        g.add(base);
        const cage = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 6, 12), plinthMat);
        cage.position.y = 0.68;
        g.add(cage);
        coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.30, 1), coreMat);
        coreMesh.position.y = 0.68;
        g.add(coreMesh);

        const tex = createBadgeTexture('💣', node.color);
        this.ownedTextures.push(tex);
        badgeMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.72, 0.72),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
        );
        badgeMesh.position.set(0, 1.62, 0);
        g.add(badgeMesh);
      } else if (node.kind === 'gate_switch') {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.12, 1.18), plinthMat);
        frame.position.y = 0.06;
        g.add(frame);
        coreMesh = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.84), coreMat);
        coreMesh.position.y = 0.13;
        g.add(coreMesh);
      } else if (isMeadow && node.kind === 'sequence_pad') {
        // Prehistoric carved standing stone & fossil-wood Totem (unique silhouette per order I/II/III)
        const order = node.order ?? 1;
        const stoneMat = makeTexturedMat('rock_stratified', {
          color: order === 1 ? 0x808578 : order === 2 ? 0x8d8170 : 0x74848a,
          roughness: 0.88,
          metalness: 0.04,
        }, 0.036);
        const mossBaseMat = makeTexturedMat('moss_turf', {
          color: 0x4f9130,
          roughness: 0.94,
          metalness: 0.0,
        }, 0.032);
        const woodTrimMat = makeTexturedMat('bark', {
          color: 0x735134,
          roughness: 0.86,
          metalness: 0.02,
        }, 0.03);

        // Stepped weathered stone plinth & mossy ring skirt
        const plinth1 = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.92, 0.18, 7), stoneMat);
        plinth1.position.y = 0.09;
        plinth1.receiveShadow = true;
        g.add(plinth1);
        const plinth2 = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.68, 0.16, 6), mossBaseMat);
        plinth2.position.y = 0.24;
        g.add(plinth2);

        // Distinct carved standing monolith body per Totem
        const pillarH = order === 1 ? 1.55 : order === 2 ? 1.72 : 1.62;
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.58, pillarH, 0.44), stoneMat);
        shaft.position.y = 0.32 + pillarH * 0.5;
        shaft.castShadow = true;
        shaft.receiveShadow = true;
        g.add(shaft);

        // Carved wood/stone horizontal relief bands
        for (const by of [0.68, 1.24]) {
          const band = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.52), woodTrimMat);
          band.position.y = by;
          g.add(band);
        }

        // Unique crowning prehistoric totem finials
        if (order === 1) {
          // Totem I (Green) — Twin curved leaf/antler horns framing top gem
          for (const sx of [-1, 1]) {
            const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.58, 5), woodTrimMat);
            horn.position.set(sx * 0.34, pillarH + 0.52, 0);
            horn.rotation.z = -sx * 0.42;
            g.add(horn);
          }
        } else if (order === 2) {
          // Totem II (Yellow) — Stepped solar crown slab & side sun wings
          const crown = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.22, 0.48), stoneMat);
          crown.position.y = pillarH + 0.42;
          g.add(crown);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 0.24, 6), woodTrimMat);
          cap.position.y = pillarH + 0.64;
          g.add(cap);
        } else {
          // Totem III (Cyan) — Carved crescent ring halo crest
          const arch = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.08, 6, 12, Math.PI), stoneMat);
          arch.position.y = pillarH + 0.38;
          g.add(arch);
        }

        // Glowing inlaid rune crystal core (reuses coreMesh / coreMat for full puzzle state pulsing!)
        coreMesh = new THREE.Mesh(
          order === 1
            ? new THREE.OctahedronGeometry(0.26, 0)
            : order === 2
            ? new THREE.DodecahedronGeometry(0.24, 0)
            : new THREE.CylinderGeometry(0.18, 0.18, 0.46, 6),
          coreMat
        );
        coreMesh.position.set(0, 1.05, 0.26);
        g.add(coreMesh);

        // Second rear rune crystal so totem glows cleanly from any camera angle
        const backGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.20, 0), coreMat);
        backGem.position.set(0, 1.05, -0.26);
        g.add(backGem);

        const tex = createBadgeTexture(romanLabel(order), node.color);
        this.ownedTextures.push(tex);
        badgeMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.76, 0.76),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
        );
        badgeMesh.position.set(0, pillarH + 1.08, 0);
        g.add(badgeMesh);
      } else if (isDesert && node.kind === 'symbol_pad') {
        // Sculpted Egyptian Solar & Oasis Seal Altars (preserves match_symbols mechanics identically)
        const isSun = node.symbol === 'sun';
        const altarMat = makeTexturedMat('sandstone_carved', {
          color: isSun ? 0xdcb478 : 0xe0d6b8,
          roughness: 0.78,
          metalness: 0.05,
        }, 0.032);
        const trimMat = makeTexturedMat(isSun ? 'gold_carved' : 'sandstone_carved', {
          color: isSun ? 0xe5a823 : 0x0e7490,
          roughness: 0.34,
          metalness: isSun ? 0.82 : 0.35,
        }, 0.028);

        // Stepped carved sandstone/limestone circular altar dais
        const step1 = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.98, 0.14, 12), altarMat);
        step1.position.y = 0.07;
        step1.receiveShadow = true;
        g.add(step1);
        const step2 = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.76, 0.12, 12), trimMat);
        step2.position.y = 0.18;
        g.add(step2);

        if (isSun) {
          // 8 sculpted golden sun rays fanning flush around the solar seal rim
          for (let r = 0; r < 8; r++) {
            const ang = (r / 8) * Math.PI * 2;
            const ray = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 4), trimMat);
            ray.position.set(Math.sin(ang) * 0.88, 0.14, Math.cos(ang) * 0.88);
            ray.rotation.set(Math.PI / 2, 0, -ang);
            g.add(ray);
          }
          coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 16), coreMat);
          coreMesh.position.y = 0.28;
          g.add(coreMesh);
        } else {
          // Carved limestone water-basin collar with 6 lotus petals framing the oasis crystal core
          const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.08, 6, 16), altarMat);
          rim.rotation.x = Math.PI / 2;
          rim.position.y = 0.25;
          g.add(rim);
          for (let p = 0; p < 6; p++) {
            const ang = (p / 6) * Math.PI * 2;
            const petal = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.26), trimMat);
            petal.position.set(Math.sin(ang) * 0.72, 0.19, Math.cos(ang) * 0.72);
            petal.rotation.y = ang;
            g.add(petal);
          }
          coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), coreMat);
          coreMesh.position.y = 0.48;
          g.add(coreMesh);
        }

        const tex = createBadgeTexture(symbolGlyph(node.symbol), node.color);
        this.ownedTextures.push(tex);
        badgeMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.76, 0.76),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
        );
        badgeMesh.position.set(0, 1.38, 0);
        g.add(badgeMesh);
      } else if (isCandy && node.kind === 'sequence_pad') {
        // Confectionery Sinfonia Acucarada Biscuit & Macaron Sequence Pad
        const biscuitPadMat = makeTexturedMat('candy_sugar', {
          color: 0xe6b87d,
          roughness: 0.68,
          metalness: 0.04,
        }, 0.022);
        const icingCollarMat = makeTexturedMat('candy_sugar', {
          color: 0xfff1f2,
          roughness: 0.34,
          metalness: 0.04,
        }, 0.014);
        const pearlMat = makeTexturedMat('candy_sugar', {
          color: 0xfef08a,
          roughness: 0.22,
          metalness: 0.14,
        }, 0.012);

        const biscuitBase = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.94, 0.14, 12), biscuitPadMat);
        biscuitBase.position.y = 0.07;
        biscuitBase.receiveShadow = true;
        g.add(biscuitBase);

        const icingRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.10, 7, 16), icingCollarMat);
        icingRing.rotation.x = Math.PI / 2;
        icingRing.position.y = 0.18;
        g.add(icingRing);

        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2;
          const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.065, 7, 6), pearlMat);
          pearl.position.set(Math.sin(ang) * 0.72, 0.24, Math.cos(ang) * 0.72);
          g.add(pearl);
        }

        // Glossy macaron / sugar-crystal button dome center
        const macaronRim = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.52, 0.08, 16), icingCollarMat);
        macaronRim.position.y = 0.18;
        g.add(macaronRim);

        coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.50, 0.14, 16), coreMat);
        coreMesh.position.y = 0.26;
        g.add(coreMesh);

        const topSwirl = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 6, 16), icingCollarMat);
        topSwirl.rotation.x = Math.PI / 2;
        topSwirl.position.y = 0.34;
        g.add(topSwirl);

        if (node.order !== undefined) {
          const tex = createBadgeTexture(romanLabel(node.order), node.color);
          this.ownedTextures.push(tex);
          badgeMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(0.76, 0.76),
            new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
          );
          badgeMesh.position.set(0, 1.48, 0);
          g.add(badgeMesh);
        }
      } else if (isLava && node.kind === 'sequence_pad') {
        // Volcanic Containment Mechanism (3A, 3B, 3C) — basalt stone caldera shrine & suspended magma core
        const basaltMechMat = makeTexturedMat('volcanic_scoria', {
          color: 0x3a2b2d,
          roughness: 0.86,
          metalness: 0.14,
        }, 0.042);
        const obsidianMechMat = makeTexturedMat('dark_slate', {
          color: 0x261c20,
          roughness: 0.48,
          metalness: 0.24,
        }, 0.03);
        const runeMagmaMat = new THREE.MeshStandardMaterial({
          color: 0xff9a3c,
          emissive: 0xea580c,
          emissiveIntensity: 1.5,
          roughness: 0.24,
        });

        const lowerPlinth = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.24, 0.20, 8), basaltMechMat);
        lowerPlinth.position.y = 0.10;
        lowerPlinth.receiveShadow = true;
        lowerPlinth.castShadow = true;
        g.add(lowerPlinth);

        const upperPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.94, 0.16, 8), obsidianMechMat);
        upperPlinth.position.y = 0.28;
        upperPlinth.receiveShadow = true;
        g.add(upperPlinth);

        const emberCollar = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.055, 6, 16), runeMagmaMat);
        emberCollar.rotation.x = Math.PI / 2;
        emberCollar.position.y = 0.36;
        g.add(emberCollar);

        // 4 angled jagged basalt containment prongs cradling the molten core
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2 + Math.PI / 4;
          const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.17, 0.82, 5), basaltMechMat);
          prong.position.set(Math.sin(ang) * 0.66, 0.66, Math.cos(ang) * 0.66);
          prong.rotation.order = 'YXZ';
          prong.rotation.y = ang;
          prong.rotation.x = -0.34;
          prong.castShadow = true;
          g.add(prong);

          const tipShard = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 4), runeMagmaMat);
          tipShard.position.set(Math.sin(ang) * 0.50, 1.04, Math.cos(ang) * 0.50);
          tipShard.rotation.y = ang;
          g.add(tipShard);
        }

        // Suspended volcanic containment crystal/magma core
        coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 1), coreMat);
        coreMesh.position.y = 0.78;
        coreMesh.castShadow = true;
        g.add(coreMesh);

        if (node.order !== undefined) {
          const tex = createBadgeTexture(romanLabel(node.order), node.color);
          this.ownedTextures.push(tex);
          badgeMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(0.84, 0.84),
            new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
          );
          badgeMesh.position.set(0, 1.72, 0);
          g.add(badgeMesh);
        }
      } else if (isIce && node.kind === 'symbol_pad') {
        // Setor 06 — Cidadela Glacial Mirror Altars: FROST (cyan snowflake prism) & AURORA (violet twin spire)
        const isFrost = node.symbol === 'frost';
        const iceSlateMat = makeTexturedMat('dark_slate', {
          color: 0x354d69,
          roughness: 0.62,
          metalness: 0.16,
        }, 0.03);
        const iceTrimMat = makeTexturedMat('ice_crystal', {
          color: isFrost ? 0xbbe6fd : 0xe9d5ff,
          roughness: 0.18,
          metalness: 0.12,
        }, 0.025);

        const step1 = new THREE.Mesh(new THREE.CylinderGeometry(0.94, 1.08, 0.16, 8), iceSlateMat);
        step1.position.y = 0.08;
        step1.receiveShadow = true;
        g.add(step1);

        const step2 = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 0.12, 8), iceTrimMat);
        step2.position.y = 0.21;
        g.add(step2);

        const mirrorRim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.06, 6, 16), iceTrimMat);
        mirrorRim.rotation.x = Math.PI / 2;
        mirrorRim.position.y = 0.29;
        g.add(mirrorRim);

        // 4 corner rune crystal sconces framing the Glacial Mirror plinth
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2 + Math.PI / 4;
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.36, 6), iceSlateMat);
          post.position.set(Math.sin(ang) * 0.78, 0.30, Math.cos(ang) * 0.78);
          g.add(post);
          const sconceGem = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 5), coreMat);
          sconceGem.position.set(Math.sin(ang) * 0.78, 0.56, Math.cos(ang) * 0.78);
          g.add(sconceGem);
        }

        if (isFrost) {
          // 6 radial snowflake ribs around mirror focus + hovering hexagonal frost prism
          for (let s = 0; s < 3; s++) {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.05, 0.10), iceTrimMat);
            bar.position.y = 0.29;
            bar.rotation.y = (s / 3) * Math.PI;
            g.add(bar);
          }
          coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), coreMat);
          coreMesh.scale.set(0.92, 1.38, 0.92);
          coreMesh.position.y = 0.72;
          g.add(coreMesh);
        } else {
          // Aurora twin curved crystal cradle + hovering faceted aurora crystal spire
          for (const sx of [-0.28, 0.28]) {
            const wing = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.58, 5), iceTrimMat);
            wing.position.set(sx, 0.54, 0);
            wing.rotation.z = sx > 0 ? -0.26 : 0.26;
            g.add(wing);
          }
          coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.68, 6), coreMat);
          coreMesh.position.y = 0.74;
          g.add(coreMesh);
        }

        const tex = createBadgeTexture(symbolGlyph(node.symbol), node.color);
        this.ownedTextures.push(tex);
        badgeMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.80, 0.80),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
        );
        badgeMesh.position.set(0, 1.66, 0);
        g.add(badgeMesh);
      } else if (isGraveyard && node.kind === 'sequence_pad') {
        // Setor 08 — Ritual das 3 Lápides: Braseiros I, II, III com esculturas góticas e chamas espectrais distintas
        const order = node.order ?? 1;
        const tombStoneMat = makeTexturedMat('rock_stratified', {
          color: 0x4b5568,
          roughness: 0.82,
          metalness: 0.12,
        }, 0.035);
        const forgedIronMat = makeTexturedMat('riveted_iron', {
          color: 0x2b3140,
          roughness: 0.42,
          metalness: 0.78,
        }, 0.026);
        const trimStoneMat = makeTexturedMat('dark_slate', {
          color: 0x738299,
          roughness: 0.74,
          metalness: 0.14,
        }, 0.028);

        const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.08, 0.18, 8), tombStoneMat);
        basePlinth.position.y = 0.09;
        basePlinth.receiveShadow = true;
        basePlinth.castShadow = true;
        g.add(basePlinth);

        const secondTier = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.80, 0.16, 8), trimStoneMat);
        secondTier.position.y = 0.25;
        g.add(secondTier);

        if (order === 1) {
          // Braseiro I (Violeta): Pedestal oitavado com 4 garras de ferro forjado e caldeirão estriado
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.56, 8), tombStoneMat);
          stem.position.y = 0.60;
          g.add(stem);
          const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.24, 0.30, 8), forgedIronMat);
          bowl.position.y = 0.98;
          g.add(bowl);
          for (let k = 0; k < 4; k++) {
            const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
            const claw = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.12), forgedIronMat);
            claw.position.set(Math.sin(a) * 0.46, 0.82, Math.cos(a) * 0.46);
            claw.rotation.y = a;
            claw.rotation.x = -0.28;
            g.add(claw);
          }
        } else if (order === 2) {
          // Braseiro II (Magenta): Altar gótico alto com pontas curvas em chifre e bacia ritual
          const altar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.64, 0.76), tombStoneMat);
          altar.position.y = 0.62;
          g.add(altar);
          const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.28, 0.28, 8), forgedIronMat);
          bowl.position.y = 1.06;
          g.add(bowl);
          for (const sx of [-0.52, 0.52]) {
            const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.48, 5), forgedIronMat);
            horn.position.set(sx, 1.12, 0);
            horn.rotation.z = sx > 0 ? -0.35 : 0.35;
            g.add(horn);
          }
        } else {
          // Braseiro III (Ciano-Espectral): Urna ossuária com coroa pontiaguda de ferro e anéis rúnicos
          const column = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.62, 6), tombStoneMat);
          column.position.y = 0.62;
          g.add(column);
          const ironRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 6, 12), forgedIronMat);
          ironRing.rotation.x = Math.PI / 2;
          ironRing.position.y = 0.96;
          g.add(ironRing);
          const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.26, 0.32, 6), forgedIronMat);
          bowl.position.y = 1.06;
          g.add(bowl);
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.26, 4), forgedIronMat);
            spike.position.set(Math.sin(a) * 0.46, 1.24, Math.cos(a) * 0.46);
            g.add(spike);
          }
        }

        // Chamas espectrais multi-línguas como núcleo principal do braseiro
        coreMesh = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.68, 6), coreMat);
        coreMesh.position.y = 1.38;
        for (let t = 0; t < 3; t++) {
          const ta = (t / 3) * Math.PI * 2;
          const tongue = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.46, 5), coreMat);
          tongue.position.set(Math.sin(ta) * 0.16, -0.06, Math.cos(ta) * 0.16);
          tongue.rotation.set(Math.cos(ta) * 0.24, ta, -Math.sin(ta) * 0.24);
          coreMesh.add(tongue);
        }
        g.add(coreMesh);

        if (node.order !== undefined) {
          const tex = createBadgeTexture(romanLabel(node.order), node.color);
          this.ownedTextures.push(tex);
          badgeMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(0.82, 0.82),
            new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
          );
          badgeMesh.position.set(0, 1.92, 0);
          g.add(badgeMesh);
        }
      } else if (isSpace && node.kind === 'sequence_pad') {
        // Setor 10 — Estação Orbital Cosmos: Totens Orbitais I (Verde), II (Amarelo), III (Ciano)
        const alloyPedMat = makeTexturedMat('imperial_alloy', {
          color: 0x475569,
          roughness: 0.32,
          metalness: 0.82,
        }, 0.024);
        const darkTrimMat = makeTexturedMat('cyber_carbon', {
          color: 0x273142,
          roughness: 0.4,
          metalness: 0.78,
        }, 0.022);
        const nodeColorNum = new THREE.Color(node.color).getHex();
        const accentRingMat = new THREE.MeshStandardMaterial({
          color: nodeColorNum,
          emissive: nodeColorNum,
          emissiveIntensity: 1.8,
          roughness: 0.18,
          metalness: 0.3,
        });

        const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.22, 0.2, 8), darkTrimMat);
        baseDisc.position.y = 0.1;
        baseDisc.receiveShadow = true;
        baseDisc.castShadow = true;
        g.add(baseDisc);

        const midDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.9, 0.16, 8), alloyPedMat);
        midDisc.position.y = 0.28;
        g.add(midDisc);

        const baseCollar = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.055, 6, 20), accentRingMat);
        baseCollar.rotation.x = Math.PI / 2;
        baseCollar.position.y = 0.38;
        g.add(baseCollar);

        for (let k = 0; k < 3; k++) {
          const ang = (k / 3) * Math.PI * 2;
          const strut = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.12, 0.16), alloyPedMat);
          strut.position.set(Math.sin(ang) * 0.62, 0.82, Math.cos(ang) * 0.62);
          strut.rotation.order = 'YXZ';
          strut.rotation.y = ang;
          strut.rotation.x = -0.26;
          strut.castShadow = true;
          g.add(strut);

          const finTip = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), accentRingMat);
          finTip.position.set(Math.sin(ang) * 0.48, 1.36, Math.cos(ang) * 0.48);
          g.add(finTip);
        }

        const orbitCollar = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.045, 6, 20), accentRingMat);
        orbitCollar.rotation.x = Math.PI * 0.42;
        orbitCollar.rotation.y = 0.35;
        orbitCollar.position.y = 0.96;
        g.add(orbitCollar);

        coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.88, 10), coreMat);
        coreMesh.position.y = 0.94;
        g.add(coreMesh);

        if (node.order !== undefined) {
          const tex = createBadgeTexture(romanLabel(node.order), node.color);
          this.ownedTextures.push(tex);
          badgeMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(0.88, 0.88),
            new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
          );
          badgeMesh.position.set(0, 1.98, 0);
          g.add(badgeMesh);
        }
      } else {
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.60, 0.14, 8), plinthMat);
        pad.position.y = 0.07;
        g.add(pad);
        coreMesh = new THREE.Mesh(
          node.kind === 'light_node'
            ? new THREE.OctahedronGeometry(0.26, 0)
            : new THREE.CylinderGeometry(0.38, 0.42, 0.12, 8),
          coreMat
        );
        coreMesh.position.y = node.kind === 'light_node' ? 0.58 : 0.16;
        g.add(coreMesh);

        let badgeText = '';
        if (node.kind === 'sequence_pad' && node.order !== undefined) {
          badgeText = romanLabel(node.order);
        } else if (node.kind === 'symbol_pad') {
          badgeText = symbolGlyph(node.symbol);
        }
        if (badgeText) {
          const tex = createBadgeTexture(badgeText, node.color);
          this.ownedTextures.push(tex);
          badgeMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(0.76, 0.76),
            new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
          );
          badgeMesh.position.set(0, 1.32, 0);
          g.add(badgeMesh);
        }
      }

      this.root.add(g);
      this.nodes.push({
        id: node.id,
        kind: node.kind,
        group: g,
        ringMesh: ring,
        ringMat,
        coreMesh,
        coreMat,
        haloMesh: halo,
        haloMat,
        poolMat,
        beamMesh,
        beamMat,
        badgeMesh,
        baseColor,
      });
    }

    // 3. Sub-Gates (Laser Barriers OR Heavy Industrial Sliding Blast Doors in toxic_sewer / factory)
    const toxicHazardTex = (isToxic || isFactory) && subGates.length > 0 ? createHazardStripeTexture() : null;
    if (toxicHazardTex) this.ownedTextures.push(toxicHazardTex);

    for (const gate of subGates) {
      const span = gate.height;
      const g = new THREE.Group();
      g.position.set(gate.x, 0, gate.y);
      const gateColor = new THREE.Color(gate.color);

      const poolMat = new THREE.MeshBasicMaterial({
        map: glowMap,
        color: gateColor.clone(),
        transparent: true,
        opacity: 0.38,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -10,
        polygonOffsetUnits: -10,
      });
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.4, span + 1.8), poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.092;
      g.add(pool);

      const beaconMat = new THREE.MeshBasicMaterial({ color: gateColor.clone() });
      const barrierGroup = new THREE.Group();
      const barrierMat = new THREE.MeshBasicMaterial({
        color: gateColor.clone(),
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
      });

      const slidingPanels: Array<{ mesh: THREE.Mesh; closedZ: number; openZ: number }> = [];

      if (isToxic || isFactory) {
        const gateSteelMat = makeTexturedMat('riveted_iron', {
          color: isFactory ? 0x36475f : 0x34463b,
          metalness: 0.80,
          roughness: 0.32,
        }, 0.026);
        const gateBronzeMat = makeTexturedMat('gold_carved', {
          color: isFactory ? 0xf59e0b : 0xc2650e,
          metalness: 0.84,
          roughness: 0.26,
        }, 0.022);
        const doorLeafMat = new THREE.MeshStandardMaterial({
          map: toxicHazardTex,
          metalness: 0.50,
          roughness: 0.40,
        });

        const halfOffset = span * 0.5 + 0.22;
        for (const sign of [-1, 1]) {
          const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.62), gateSteelMat);
          base.position.set(0, 0.12, sign * halfOffset);
          g.add(base);

          const stanchion = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.26, 0.48), gateSteelMat);
          stanchion.position.set(0, 1.13, sign * halfOffset);
          g.add(stanchion);

          const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.24, 10), beaconMat);
          beacon.position.set(0, 2.48, sign * halfOffset);
          g.add(beacon);

          // Sliding blast door leaf retracting smoothly into the stanchion flank when unlocked
          const leafSpan = span * 0.5 + 0.04;
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.92, leafSpan), doorLeafMat);
          const closedZ = sign * (span * 0.25);
          const openZ = sign * (span * 0.5 + leafSpan * 0.48);
          leaf.position.set(0, 0.96, gate.isOpen ? openZ : closedZ);
          g.add(leaf);
          slidingPanels.push({ mesh: leaf, closedZ, openZ });
        }

        // Overhead hydraulic gantry beam + bronze/amber actuator pipe
        const gantry = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.30, span + 0.98), gateSteelMat);
        gantry.position.set(0, 2.24, 0);
        g.add(gantry);

        const ramPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, span + 0.72, 10), gateBronzeMat);
        ramPipe.rotation.x = Math.PI / 2;
        ramPipe.position.set(0, 2.44, 0);
        g.add(ramPipe);

        // Glowing containment force seam visible while gate is locked
        const curtain = new THREE.Mesh(new THREE.PlaneGeometry(span + 0.06, 1.88), barrierMat);
        curtain.rotation.y = Math.PI / 2;
        curtain.position.set(0, 0.96, 0);
        barrierGroup.add(curtain);
      } else {
        const pylonGeo = new THREE.BoxGeometry(0.46, 2.05, 0.42);
        const capGeo = new THREE.SphereGeometry(0.18, 10, 8);
        const halfOffset = span * 0.5 + 0.14;
        for (const sign of [-1, 1]) {
          const pylon = new THREE.Mesh(pylonGeo, plinthMat);
          pylon.position.set(0, 1.025, sign * halfOffset);
          g.add(pylon);
          const beacon = new THREE.Mesh(capGeo, beaconMat);
          beacon.position.set(0, 2.15, sign * halfOffset);
          g.add(beacon);
        }

        const curtain = new THREE.Mesh(new THREE.PlaneGeometry(span + 0.1, 1.92), barrierMat);
        curtain.rotation.y = Math.PI / 2;
        curtain.position.set(0, 0.96, 0);
        barrierGroup.add(curtain);

        const barGeo = new THREE.CylinderGeometry(0.045, 0.045, span + 0.1, 6);
        barGeo.rotateX(Math.PI / 2);
        for (const h of [0.35, 0.82, 1.29, 1.72]) {
          const bar = new THREE.Mesh(barGeo, beamMat);
          bar.position.set(0, h, 0);
          barrierGroup.add(bar);
        }
      }

      g.add(barrierGroup);
      this.root.add(g);
      this.subGates.push({
        id: gate.id,
        barrierGroup,
        barrierMat,
        beamMat,
        beaconMat,
        poolMat,
        slidingPanels: slidingPanels.length > 0 ? slidingPanels : undefined,
      });
    }

    // 4. Hidden Secret Vault Shimmering Floor Aura & Floating Relic (fits cleanly inside roofed room!)
    for (const sec of secrets) {
      const g = new THREE.Group();
      g.position.set(sec.centerX, 0, sec.centerY);
      const col = new THREE.Color(sec.hintColor);

      const poolMat = new THREE.MeshBasicMaterial({
        map: glowMap,
        color: col.clone(),
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -11,
        polygonOffsetUnits: -11,
      });
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 4.0), poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.096;
      g.add(pool);

      const ringMat = new THREE.MeshBasicMaterial({
        color: col.clone(),
        transparent: true,
        opacity: 0.56,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -12,
        polygonOffsetUnits: -12,
      });
      const ringMesh = new THREE.Mesh(new THREE.RingGeometry(1.12, 1.46, 28), ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.102;
      g.add(ringMesh);

      const pillarMat = new THREE.MeshBasicMaterial({
        color: col.clone(),
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const pillarMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.56, 1.85, 14, 1, true), pillarMat);
      pillarMesh.position.y = 0.96;
      g.add(pillarMesh);

      const relicMesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshBasicMaterial({ color: col.clone(), wireframe: false, transparent: true, opacity: 0.85 })
      );
      relicMesh.position.y = 1.42;
      g.add(relicMesh);

      this.root.add(g);
      this.secrets.push({ id: sec.id, group: g, ringMesh, ringMat, pillarMesh, pillarMat, relicMesh, poolMat });
    }
  }

  public sync(state: GameState, timeSec: number, camera?: THREE.Camera): void {
    const story = state.story;
    if (!story || story.isShipInterior || !story.puzzle) {
      this.root.visible = false;
      return;
    }
    this.root.visible = true;

    const sectorKey = `${story.sectorId}_${story.puzzle.kind}`;
    if (this.builtSectorKey !== sectorKey) {
      this.buildForSector(
        sectorKey,
        story.puzzle.nodes,
        story.puzzle.subGates,
        story.secrets,
        story.puzzle.conduitTarget
      );
    }
    this.secretRooms3D.sync(state, timeSec);

    const puzzle = story.puzzle;
    const nodeMap = new Map<string, StoryPuzzleNode>();
    for (const n of puzzle.nodes) nodeMap.set(n.id, n);

    const nextTargetNode = !puzzle.solved
      ? puzzle.nodes.find((n) => n.kind === 'sequence_pad' && n.order === puzzle.sequenceStep) ||
        puzzle.nodes.find((n) => !n.active && n.kind !== 'gate_switch') ||
        puzzle.nodes.find((n) => !n.active)
      : undefined;

    if (this.activeLight) {
      if (nextTargetNode && !story.sectorCleared) {
        this.activeLight.visible = true;
        this.activeLight.position.set(nextTargetNode.x, 1.9, nextTargetNode.y);
        this.activeLight.color.set(nextTargetNode.color);
        this.activeLight.intensity = 2.8 + Math.sin(timeSec * 4.5) * 0.9;
      } else {
        this.activeLight.visible = false;
      }
    }

    for (const nv of this.nodes) {
      const data = nodeMap.get(nv.id);
      if (!data) continue;
      const pulse = Math.sin(timeSec * 4.0 + nv.group.position.x * 0.2) * 0.5 + 0.5;
      const isActive = data.active || puzzle.solved;
      const isTarget = nextTargetNode?.id === data.id && !puzzle.solved;

      nv.ringMesh.rotation.z = timeSec * (isTarget ? 1.8 : 0.45);

      const isCandyKey = this.builtSectorKey.startsWith('candy_park_');
      const isToxicKey = this.builtSectorKey.startsWith('toxic_sewer_');
      const isIceKey = this.builtSectorKey.startsWith('ice_castle_');
      const isGraveyardKey = this.builtSectorKey.startsWith('haunted_graveyard_');
      if (nv.kind === 'generator_core') {
        if (isToxicKey) {
          // Toxic Bio-Filtro: Intact = vibrant spinning mutagen core; Destroyed (isActive) = dark neutralized cyan stasis
          nv.coreMesh.rotation.y = isActive ? nv.coreMesh.rotation.y : timeSec * 4.2;
          nv.coreMesh.rotation.x = 0;
          nv.coreMat.color.setHex(isActive ? 0x164e63 : 0x84cc16);
          nv.coreMat.emissive.setHex(isActive ? 0x0ea5e9 : 0x4ade80);
          nv.coreMat.emissiveIntensity = isActive ? 0.28 : 1.45 + pulse * 0.65;
          nv.ringMat.color.setHex(isActive ? 0x0ea5e9 : 0x84cc16);
          nv.poolMat.color.setHex(isActive ? 0x0ea5e9 : 0x4ade80);
          nv.poolMat.opacity = isActive ? 0.16 : isTarget ? 0.42 + pulse * 0.24 : 0.28 + pulse * 0.16;
          nv.beamMat.color.setHex(isActive ? 0x0ea5e9 : 0x4ade80);
          nv.beamMat.opacity = isActive ? 0.04 : isTarget ? 0.18 + pulse * 0.12 : 0.09;
          nv.haloMat.opacity = isActive ? 0.18 : 0.28 + pulse * 0.24;
        } else {
          nv.coreMesh.rotation.y = timeSec * (isActive ? 1.2 : 3.2);
          nv.coreMesh.rotation.x = Math.sin(timeSec * 2.1) * 0.25;
          nv.coreMat.color.copy(isActive ? this.activeColor : nv.baseColor);
          nv.coreMat.emissive.copy(isActive ? this.activeColor : nv.baseColor);
          nv.coreMat.emissiveIntensity = isActive ? 2.2 : 0.85 + pulse * 0.95;
          nv.ringMat.color.copy(isActive ? this.activeColor : nv.baseColor);
          nv.poolMat.color.copy(isActive ? this.activeColor : nv.baseColor);
          nv.poolMat.opacity = isActive ? 0.52 : 0.28 + pulse * 0.22;
          nv.beamMat.color.copy(isActive ? this.activeColor : nv.baseColor);
          nv.beamMat.opacity = isActive ? 0.20 : isTarget ? 0.16 + pulse * 0.14 : 0.08;
          nv.haloMat.opacity = isActive ? 0.54 : 0.22 + pulse * 0.26;
        }
      } else if (nv.kind === 'light_node') {
        nv.coreMesh.rotation.y = timeSec * (data.active ? 2.8 : 0.8);
        nv.coreMat.color.copy(data.active ? nv.baseColor : this.inactiveColor);
        nv.coreMat.emissive.copy(data.active ? nv.baseColor : this.inactiveColor);
        nv.coreMat.emissiveIntensity = data.active ? 2.3 : 0.18;
        nv.ringMat.opacity = data.active ? 0.92 : 0.38;
        nv.poolMat.opacity = data.active ? 0.48 + pulse * 0.18 : 0.12;
        nv.beamMat.opacity = data.active ? 0.18 + pulse * 0.08 : 0.04;
        nv.haloMat.opacity = data.active ? 0.48 + pulse * 0.22 : 0.10;
      } else if (isCandyKey) {
        // Sunny daytime sugar shine (no neon laser glare)
        nv.coreMat.color.copy(isActive ? this.activeColor : nv.baseColor);
        nv.coreMat.emissive.copy(isActive ? this.activeColor : nv.baseColor);
        nv.coreMat.emissiveIntensity = isActive ? 0.78 : isTarget ? 0.42 + pulse * 0.26 : 0.14;
        nv.ringMat.color.copy(isActive ? this.activeColor : nv.baseColor);
        nv.ringMat.opacity = isActive ? 0.72 : isTarget ? 0.58 : 0.34;
        nv.poolMat.color.copy(isActive ? this.activeColor : nv.baseColor);
        nv.poolMat.opacity = isActive ? 0.26 : isTarget ? 0.22 + pulse * 0.12 : 0.09;
        nv.beamMat.color.copy(isActive ? this.activeColor : nv.baseColor);
        nv.beamMat.opacity = isTarget ? 0.09 + pulse * 0.06 : isActive ? 0.08 : 0.02;
        nv.haloMat.opacity = isActive ? 0.34 : isTarget ? 0.26 + pulse * 0.16 : 0.10;
      } else {
        if (isIceKey && nv.kind === 'symbol_pad') {
          nv.coreMesh.rotation.y = timeSec * (isActive ? 2.4 : 0.95);
          nv.coreMesh.position.y = 0.73 + Math.sin(timeSec * 2.8 + nv.group.position.x) * 0.05;
        } else if (isGraveyardKey && nv.kind === 'sequence_pad') {
          // Flickering multi-tongue spectral brazier flame animation
          const flick = Math.sin(timeSec * 9.5 + nv.group.position.x) * 0.08 + Math.cos(timeSec * 14.0) * 0.05;
          nv.coreMesh.rotation.y = timeSec * (isActive ? 2.6 : 1.1);
          nv.coreMesh.scale.set(1.0 + flick * 0.6, (isActive ? 1.24 : isTarget ? 1.08 : 0.92) + flick, 1.0 + flick * 0.6);
        }
        nv.coreMat.color.copy(isActive ? this.activeColor : nv.baseColor);
        nv.coreMat.emissive.copy(isActive ? this.activeColor : nv.baseColor);
        nv.coreMat.emissiveIntensity = isActive ? 2.15 : isTarget ? 0.95 + pulse * 0.75 : 0.55 + pulse * 0.35;
        nv.ringMat.color.copy(isActive ? this.activeColor : nv.baseColor);
        nv.poolMat.color.copy(isActive ? this.activeColor : nv.baseColor);
        nv.poolMat.opacity = isActive ? 0.50 : isTarget ? 0.36 + pulse * 0.26 : 0.18 + pulse * 0.12;
        nv.beamMat.color.copy(isActive ? this.activeColor : nv.baseColor);
        nv.beamMat.opacity = isActive ? 0.18 : isTarget ? 0.18 + pulse * 0.16 : 0.06;
        nv.haloMat.opacity = isActive ? 0.54 : isTarget ? 0.34 + pulse * 0.26 : 0.16 + pulse * 0.16;
      }

      if (data.pulse > 0) {
        nv.haloMesh.scale.setScalar(1.0 + data.pulse * 0.5);
      } else {
        nv.haloMesh.scale.setScalar(1.0 + pulse * (isTarget ? 0.16 : 0.08));
      }

      if (nv.badgeMesh && camera) {
        nv.badgeMesh.quaternion.copy(camera.quaternion);
        const baseY =
          this.builtSectorKey.startsWith('meadow_') && nv.kind === 'sequence_pad'
            ? 2.72
            : isIceKey && nv.kind === 'symbol_pad'
            ? 1.66
            : isGraveyardKey && nv.kind === 'sequence_pad'
            ? 1.92
            : isCandyKey && nv.kind === 'sequence_pad'
            ? 1.48
            : isToxicKey && nv.kind === 'generator_core'
            ? 1.98
            : nv.kind === 'generator_core'
            ? 1.62
            : 1.32;
        nv.badgeMesh.position.y = baseY + Math.sin(timeSec * 3.0) * 0.08;
      }
    }

    // Gentle sunlit pollen (meadow), wind dust (desert), sugar/frost sparkles, or haunted spectral ash
    if (this.pollenPoints && this.pollenBasePos) {
      const attr = this.pollenPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const base = this.pollenBasePos;
      const isDesertKey = this.builtSectorKey.startsWith('desert_');
      const isIceParticle = this.builtSectorKey.startsWith('ice_castle_');
      for (let i = 0; i < arr.length; i += 3) {
        const ph = i * 0.13;
        if (isDesertKey) {
          arr[i] = base[i] + Math.sin(timeSec * 0.55 + ph) * 1.45;
          arr[i + 1] = base[i + 1] + Math.sin(timeSec * 0.7 + ph * 1.2) * 0.22;
          arr[i + 2] = base[i + 2] + Math.cos(timeSec * 0.35 + ph) * 0.65;
        } else if (isIceParticle) {
          arr[i] = base[i] + Math.sin(timeSec * 0.45 + ph) * 0.85;
          arr[i + 1] = base[i + 1] + Math.sin(timeSec * 0.85 + ph * 1.5) * 0.24;
          arr[i + 2] = base[i + 2] + Math.cos(timeSec * 0.4 + ph) * 0.75;
        } else {
          arr[i] = base[i] + Math.sin(timeSec * 0.35 + ph) * 0.65;
          arr[i + 1] = base[i + 1] + Math.sin(timeSec * 0.55 + ph * 1.4) * 0.28;
          arr[i + 2] = base[i + 2] + Math.cos(timeSec * 0.3 + ph) * 0.55;
        }
      }
      attr.needsUpdate = true;
    }

    // Traveling glowing pulse beads along conduits
    for (const cv of this.conduits) {
      const a = nodeMap.get(cv.nodeAId);
      const b = cv.nodeBId ? nodeMap.get(cv.nodeBId) : undefined;
      const g = cv.gateId ? puzzle.subGates.find((sg) => sg.id === cv.gateId) : undefined;
      const lit = Boolean((a && a.active) || (b && b.active) || (g && g.isOpen) || puzzle.solved);
      cv.mat.opacity = lit ? 0.88 : 0.26 + Math.sin(timeSec * 2.5 + cv.phaseOffset * 6) * 0.08;
      if (puzzle.solved) {
        cv.mat.color.copy(this.activeColor);
        cv.beadMat.color.copy(this.activeColor);
      }
      const speed = lit ? 0.72 : 0.28;
      const t = (timeSec * speed + cv.phaseOffset) % 1;
      cv.beadMesh.position.set(
        cv.ax + (cv.bx - cv.ax) * t,
        0.14,
        cv.az + (cv.bz - cv.az) * t
      );
      cv.beadMat.opacity = lit ? 0.95 : 0.45;
      cv.beadMesh.scale.setScalar(lit ? 1.25 : 0.78);
    }

    // Laser sub-gates & sliding industrial blast doors
    for (const sgv of this.subGates) {
      const g = puzzle.subGates.find((sg) => sg.id === sgv.id);
      if (!g) continue;
      if (sgv.slidingPanels) {
        for (const panel of sgv.slidingPanels) {
          const targetZ = g.isOpen ? panel.openZ : panel.closedZ;
          panel.mesh.position.z = THREE.MathUtils.lerp(panel.mesh.position.z, targetZ, 0.16);
        }
      }
      if (g.isOpen) {
        sgv.barrierGroup.visible = false;
        sgv.beaconMat.color.copy(this.activeColor);
        sgv.poolMat.color.copy(this.activeColor);
        sgv.poolMat.opacity = 0.22;
      } else {
        sgv.barrierGroup.visible = true;
        sgv.barrierMat.opacity = 0.26 + Math.sin(timeSec * 12) * 0.10;
        sgv.beamMat.opacity = 0.76 + Math.sin(timeSec * 18) * 0.2;
        sgv.poolMat.opacity = 0.34 + Math.sin(timeSec * 6) * 0.12;
      }
    }

    // Secret vault beacons + floating rotating relic octahedron
    for (const sv of this.secrets) {
      const sec = story.secrets.find((s) => s.id === sv.id);
      if (!sec) continue;
      const pulse = Math.sin(timeSec * 2.8) * 0.5 + 0.5;
      if (sec.discovered) {
        sv.pillarMesh.visible = false;
        sv.relicMesh.visible = false;
        sv.ringMat.color.copy(this.activeColor);
        sv.ringMat.opacity = 0.22;
        sv.poolMat.color.copy(this.activeColor);
        sv.poolMat.opacity = 0.14;
      } else {
        sv.pillarMesh.visible = true;
        sv.relicMesh.visible = true;
        sv.relicMesh.rotation.y = timeSec * 2.2;
        sv.relicMesh.position.y = 1.42 + Math.sin(timeSec * 3.1) * 0.14;
        sv.pillarMat.opacity = 0.16 + pulse * 0.16;
        sv.ringMat.opacity = 0.42 + pulse * 0.30;
        sv.poolMat.opacity = 0.34 + pulse * 0.20;
        sv.ringMesh.scale.setScalar(0.95 + pulse * 0.14);
      }
    }
  }

  public clear(): void {
    this.builtSectorKey = '';
    const toRemove = this.root.children.filter((c) => c.name !== 'story_secret_rooms_3d');
    for (const child of toRemove) {
      this.root.remove(child);
      disposeObjectSafely(child);
    }
    this.secretRooms3D.clear();
    this.activeLight = null;
    for (const tex of this.ownedTextures) {
      tex.dispose();
    }
    this.ownedTextures = [];
    this.nodes = [];
    this.subGates = [];
    this.conduits = [];
    this.secrets = [];
  }

  public dispose(): void {
    this.secretRooms3D.dispose();
    this.clear();
    if (this.glowTex) {
      this.glowTex.dispose();
      this.glowTex = null;
    }
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
  }
}
