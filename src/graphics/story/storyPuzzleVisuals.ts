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
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.set((ax + bx) * 0.5, 0.03, (az + bz) * 0.5);
  mesh.rotation.y = -Math.atan2(dz, dx);

  const beadMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const beadMesh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), beadMat);
  beadMesh.position.set(ax, 0.08, az);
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
    const glowMap = this.ensureGlowTex();

    // Single reusable PointLight illuminating the active target puzzle node
    this.activeLight = new THREE.PointLight(0xfacc15, 3.2, 8.5, 2);
    this.activeLight.position.set(0, 1.8, 0);
    this.activeLight.visible = false;
    this.root.add(this.activeLight);

    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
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
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      });
      const poolMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), poolMat);
      poolMesh.rotation.x = -Math.PI / 2;
      poolMesh.position.y = 0.032;
      g.add(poolMesh);

      const ringMat = new THREE.MeshBasicMaterial({
        color: baseColor.clone(),
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      });
      const haloMat = new THREE.MeshBasicMaterial({
        color: baseColor.clone(),
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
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
      ring.position.y = 0.048;
      g.add(ring);

      const halo = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.18, 28), haloMat);
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.042;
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

      if (node.kind === 'generator_core') {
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

    // 3. Laser Sub-Gates with Ground Glow Pools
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
      });
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.4, span + 1.8), poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.032;
      g.add(pool);

      const beaconMat = new THREE.MeshBasicMaterial({ color: gateColor.clone() });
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

      g.add(barrierGroup);
      this.root.add(g);
      this.subGates.push({ id: gate.id, barrierGroup, barrierMat, beamMat, beaconMat, poolMat });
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
      });
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 4.0), poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.068;
      g.add(pool);

      const ringMat = new THREE.MeshBasicMaterial({
        color: col.clone(),
        transparent: true,
        opacity: 0.56,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(new THREE.RingGeometry(1.12, 1.46, 28), ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.075;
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

      if (nv.kind === 'generator_core') {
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
      } else if (nv.kind === 'light_node') {
        nv.coreMesh.rotation.y = timeSec * (data.active ? 2.8 : 0.8);
        nv.coreMat.color.copy(data.active ? nv.baseColor : this.inactiveColor);
        nv.coreMat.emissive.copy(data.active ? nv.baseColor : this.inactiveColor);
        nv.coreMat.emissiveIntensity = data.active ? 2.3 : 0.18;
        nv.ringMat.opacity = data.active ? 0.92 : 0.38;
        nv.poolMat.opacity = data.active ? 0.48 + pulse * 0.18 : 0.12;
        nv.beamMat.opacity = data.active ? 0.18 + pulse * 0.08 : 0.04;
        nv.haloMat.opacity = data.active ? 0.48 + pulse * 0.22 : 0.10;
      } else {
        nv.coreMat.color.copy(isActive ? this.activeColor : nv.baseColor);
        nv.coreMat.emissive.copy(isActive ? this.activeColor : nv.baseColor);
        nv.coreMat.emissiveIntensity = isActive ? 2.0 : isTarget ? 0.85 + pulse * 0.75 : 0.45 + pulse * 0.35;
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
        nv.badgeMesh.position.y = (nv.kind === 'generator_core' ? 1.62 : 1.32) + Math.sin(timeSec * 3.0) * 0.08;
      }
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
        0.09,
        cv.az + (cv.bz - cv.az) * t
      );
      cv.beadMat.opacity = lit ? 0.95 : 0.45;
      cv.beadMesh.scale.setScalar(lit ? 1.25 : 0.78);
    }

    // Laser sub-gates
    for (const sgv of this.subGates) {
      const g = puzzle.subGates.find((sg) => sg.id === sgv.id);
      if (!g) continue;
      if (g.isOpen) {
        sgv.barrierGroup.visible = false;
        sgv.beaconMat.color.copy(this.activeColor);
        sgv.poolMat.color.copy(this.activeColor);
        sgv.poolMat.opacity = 0.22;
      } else {
        sgv.barrierGroup.visible = true;
        sgv.barrierMat.opacity = 0.30 + Math.sin(timeSec * 12) * 0.12;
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
