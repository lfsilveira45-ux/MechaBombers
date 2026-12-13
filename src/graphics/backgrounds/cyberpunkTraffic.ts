import * as THREE from 'three';
import { mergeStaticGroupMeshes } from '../outlineUtils';
import {
  cleanupMergedVertexClones,
  consolidateSolidMaterialsForBatching,
  createStylizedMaterial,
} from '../stylizedLighting';
import { createTexture } from './backgroundTextureUtils';

export interface NeoTokyoRoadMetrics {
  cols: number;
  rows: number;
  centerX: number;
  centerZ: number;
  roadW: number;
  westRoadX: number;
  eastRoadX: number;
  northRoadZ: number;
  southRoadZ: number;
  roadY: number;
  sidewalkY: number;
}

export interface NeoTokyoTrafficController {
  group: THREE.Group;
  update: (deltaTime: number, time: number) => void;
  dispose: () => void;
}

type Axis = 'NS' | 'EW';
type SignalColor = 'green' | 'yellow' | 'red';
type IntersectionId = 'NW' | 'NE' | 'SW' | 'SE';
type TurnKind = 'straight' | 'left' | 'right';

interface RoadNode {
  id: string;
  x: number;
  z: number;
  intersection?: IntersectionId;
}

interface LaneSegment {
  id: string;
  from: string;
  to: string;
  axis: Axis;
  isExit: boolean;
  isEntry: boolean;
  isIntersectionStop: boolean;
  targetIntersection?: IntersectionId;
  nextIds: string[];
  length: number;
  dx: number;
  dz: number;
}

interface IntersectionSignalState {
  id: IntersectionId;
  ix: number;
  iz: number;
  axis: Axis;
  phase: 'green' | 'yellow' | 'allred';
  timer: number;
  nsRedMat: THREE.MeshStandardMaterial;
  nsYellowMat: THREE.MeshStandardMaterial;
  nsGreenMat: THREE.MeshStandardMaterial;
  ewRedMat: THREE.MeshStandardMaterial;
  ewYellowMat: THREE.MeshStandardMaterial;
  ewGreenMat: THREE.MeshStandardMaterial;
}

interface VehicleSlot {
  id: number;
  group: THREE.Group;
  hoverPodMeshes: THREE.Object3D[];
  isHover: boolean;
  active: boolean;
  respawnTimer: number;
  speed: number;
  maxSpeed: number;
  segId: string;
  distOnSeg: number;
  plannedNextId: string;
  inTurn: boolean;
  turnIntersection?: IntersectionId;
  turnKind: TurnKind;
  turnDuration: number;
  turnT: number;
  p0x: number;
  p0z: number;
  p1x: number;
  p1z: number;
  p2x: number;
  p2z: number;
  nextSegAfterTurn: string;
  x: number;
  z: number;
  yaw: number;
  fwdX: number;
  fwdZ: number;
  hoverPhase: number;
  stuckTimer: number;
}

function getTrafficTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  key: string
): THREE.Texture {
  return createTexture(w, h, draw, `cyber_traffic_${key}`);
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeExtrudeBody(pts: Array<[number, number]>, width: number, bevel = 0.035): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  });
  g.translate(0, 0, -width / 2);
  return g;
}

function classifyTurn(seg: LaneSegment, nextSeg: LaneSegment): TurnKind {
  const dot = seg.dx * nextSeg.dx + seg.dz * nextSeg.dz;
  if (dot > 0.85) return 'straight';
  // In XZ plane (+X right, +Z south): cross = seg.dx * nextSeg.dz - seg.dz * nextSeg.dx
  // Positive cross => clockwise = RIGHT turn; Negative cross => counter-clockwise = LEFT turn
  const cross = seg.dx * nextSeg.dz - seg.dz * nextSeg.dx;
  return cross >= 0 ? 'right' : 'left';
}

export function createNeoTokyoTrafficSystem(metrics: NeoTokyoRoadMetrics): NeoTokyoTrafficController {
  const {
    cols,
    rows,
    centerX,
    centerZ,
    roadW,
    westRoadX,
    eastRoadX,
    northRoadZ,
    southRoadZ,
    roadY,
    sidewalkY,
  } = metrics;

  const group = new THREE.Group();
  group.name = 'neotokyo_traffic_system';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeom = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // ============================================================================
  // 1. PROCEDURAL STREET SIGN & VEHICLE TEXTURES
  // ============================================================================
  const stopSignTex = getTrafficTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    const cx = w / 2;
    const cy = h / 2;
    const r = 56;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('止まれ', cx, cy - 12);
    ctx.font = 'bold 18px monospace';
    ctx.fillText('STOP', cx, cy + 16);
  }, 'nt_sign_stop_v1');

  const speedSignTex = getTrafficTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 46px monospace';
    ctx.fillText('60', w / 2, h / 2 + 2);
  }, 'nt_sign_speed60_v1');

  const turnSignTex = getTrafficTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('⇄', w / 2, h / 2 - 4);
    ctx.font = 'bold 16px monospace';
    ctx.fillText('LANE', w / 2, h - 22);
  }, 'nt_sign_turn_v1');

  const cautionSignTex = getTrafficTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(w / 2, 10);
    ctx.lineTo(w - 10, h / 2);
    ctx.lineTo(w / 2, h - 10);
    ctx.lineTo(10, h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('!', w / 2, h / 2 + 2);
  }, 'nt_sign_caution_v1');

  const avenueSignTex = getTrafficTex(256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('新東京大通り', w / 2, 22);
    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = '#a7f3d0';
    ctx.fillText('NEO-TOKYO BLVD', w / 2, 46);
  }, 'nt_sign_ave_v1');

  const glowPoolTex = getTrafficTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.78)');
    g.addColorStop(0.38, 'rgba(255,255,255,0.30)');
    g.addColorStop(0.78, 'rgba(255,255,255,0.05)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, 'nt_traffic_glowPool_v1');

  const carShadowTex = getTrafficTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(1, 2, 5, 0.92)');
    g.addColorStop(0.65, 'rgba(1, 2, 5, 0.50)');
    g.addColorStop(1, 'rgba(1, 2, 5, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, 'nt_traffic_carShadow_v1');

  // ============================================================================
  // 2. SHARED MATERIALS + PER-INTERSECTION ADAPTIVE SIGNAL LENSES
  // ============================================================================
  const poleSteelMat = trackMat(createStylizedMaterial('metal', { color: 0x1e2636, roughness: 0.34, metalness: 0.78 }));
  const housingIronMat = trackMat(createStylizedMaterial('metal', { color: 0x0d111a, roughness: 0.38, metalness: 0.80 }));
  const cyanAccentMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x00e5ff }));
  const magentaAccentMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff1493 }));

  const stopSignMat = trackMat(createStylizedMaterial('painted_armor', { map: stopSignTex, emissiveMap: stopSignTex, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.35 }));
  const speedSignMat = trackMat(createStylizedMaterial('painted_armor', { map: speedSignTex, emissiveMap: speedSignTex, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.35 }));
  const turnSignMat = trackMat(createStylizedMaterial('painted_armor', { map: turnSignTex, emissiveMap: turnSignTex, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.35 }));
  const cautionSignMat = trackMat(createStylizedMaterial('painted_armor', { map: cautionSignTex, emissiveMap: cautionSignTex, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.35 }));
  const avenueSignMat = trackMat(createStylizedMaterial('painted_armor', { map: avenueSignTex, emissiveMap: avenueSignTex, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.32 }));

  const makeLensMat = (baseHex: number) =>
    trackMat(
      createStylizedMaterial('gloss_candy', {
        color: baseHex,
        emissive: baseHex,
        emissiveIntensity: 0.08,
        roughness: 0.22,
        metalness: 0.15,
      })
    );

  const createIntersectionSignal = (
    id: IntersectionId,
    ix: number,
    iz: number,
    initialAxis: Axis,
    initialTimer: number
  ): IntersectionSignalState => ({
    id,
    ix,
    iz,
    axis: initialAxis,
    phase: 'green',
    timer: initialTimer,
    nsRedMat: makeLensMat(0xff1e38),
    nsYellowMat: makeLensMat(0xffb703),
    nsGreenMat: makeLensMat(0x10ff88),
    ewRedMat: makeLensMat(0xff1e38),
    ewYellowMat: makeLensMat(0xffb703),
    ewGreenMat: makeLensMat(0x10ff88),
  });

  const intersections: Record<IntersectionId, IntersectionSignalState> = {
    NW: createIntersectionSignal('NW', westRoadX, northRoadZ, 'EW', 0.0),
    NE: createIntersectionSignal('NE', eastRoadX, northRoadZ, 'NS', 1.2),
    SW: createIntersectionSignal('SW', westRoadX, southRoadZ, 'NS', 0.6),
    SE: createIntersectionSignal('SE', eastRoadX, southRoadZ, 'EW', 1.8),
  };

  // Vehicle materials
  const carGlassMat = trackMat(createStylizedMaterial('crystal', { color: 0x050b14, roughness: 0.06, metalness: 0.92 }));
  const tireMat = trackMat(createStylizedMaterial('matte', { color: 0x0b0e14 }));
  const alloyMat = trackMat(createStylizedMaterial('chrome_gold', { color: 0xdbeafe, roughness: 0.18, metalness: 0.90 }));
  const headlightMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
  const taillightMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff1f4b }));
  const taxiAmberMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  const carShadowMat = trackMat(new THREE.MeshBasicMaterial({ map: carShadowTex, transparent: true, opacity: 0.92, depthWrite: false }));
  const headlightPoolMat = trackMat(new THREE.MeshBasicMaterial({ map: glowPoolTex, color: 0x7dd3fc, transparent: true, opacity: 0.40, blending: THREE.AdditiveBlending, depthWrite: false }));
  const magentaPoolMat = trackMat(new THREE.MeshBasicMaterial({ map: glowPoolTex, color: 0xff1a8c, transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending, depthWrite: false }));
  const amberPoolMat = trackMat(new THREE.MeshBasicMaterial({ map: glowPoolTex, color: 0xf59e0b, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false }));

  const bodyTealMat = trackMat(createStylizedMaterial('gloss_candy', { color: 0x0e7490, roughness: 0.16, metalness: 0.80 }));
  const bodyCrimsonMat = trackMat(createStylizedMaterial('gloss_candy', { color: 0x9d174d, roughness: 0.14, metalness: 0.84 }));
  const bodyObsidianMat = trackMat(createStylizedMaterial('painted_armor', { color: 0x18181b, roughness: 0.24, metalness: 0.72 }));
  const bodyTaxiGoldMat = trackMat(createStylizedMaterial('gloss_candy', { color: 0xd97706, roughness: 0.22, metalness: 0.68 }));
  const bodyVioletMat = trackMat(createStylizedMaterial('gloss_candy', { color: 0x4338ca, roughness: 0.16, metalness: 0.84 }));
  const bodyCobaltMat = trackMat(createStylizedMaterial('painted_armor', { color: 0x1e3a8a, roughness: 0.26, metalness: 0.74 }));

  // ============================================================================
  // 3. TRAFFIC SIGNAL POLES (SINALEIRAS) & STREET SIGNS (PLACAS)
  // ============================================================================
  const staticInfraGroup = new THREE.Group();
  staticInfraGroup.name = 'neotokyo_traffic_infrastructure';
  group.add(staticInfraGroup);

  const signalHeadGeom = trackGeom(new THREE.BoxGeometry(0.30, 0.76, 0.26));
  const lensGeom = trackGeom(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 12));
  lensGeom.rotateX(Math.PI / 2);
  const visorGeom = trackGeom(new THREE.BoxGeometry(0.20, 0.04, 0.10));

  const addSignalHead = (
    parent: THREE.Object3D,
    px: number,
    py: number,
    pz: number,
    rotY: number,
    axis: Axis,
    interId: IntersectionId
  ) => {
    const head = new THREE.Group();
    head.position.set(px, py, pz);
    head.rotation.y = rotY;

    const box = new THREE.Mesh(signalHeadGeom, housingIronMat);
    head.add(box);

    const sig = intersections[interId];
    const redMat = axis === 'NS' ? sig.nsRedMat : sig.ewRedMat;
    const yellowMat = axis === 'NS' ? sig.nsYellowMat : sig.ewYellowMat;
    const greenMat = axis === 'NS' ? sig.nsGreenMat : sig.ewGreenMat;

    const specs: Array<[number, THREE.Material]> = [
      [0.23, redMat],
      [0.0, yellowMat],
      [-0.23, greenMat],
    ];
    for (const [ly, lMat] of specs) {
      const lens = new THREE.Mesh(lensGeom, lMat);
      lens.position.set(0, ly, 0.125);
      head.add(lens);

      const visor = new THREE.Mesh(visorGeom, housingIronMat);
      visor.position.set(0, ly + 0.085, 0.16);
      head.add(visor);
    }
    parent.add(head);
  };

  const mastPoleGeom = trackGeom(new THREE.CylinderGeometry(0.09, 0.13, 3.25, 10));
  const mastBaseGeom = trackGeom(new THREE.CylinderGeometry(0.22, 0.26, 0.24, 12));
  const boomArmGeom = trackGeom(new THREE.BoxGeometry(2.6, 0.12, 0.12));
  const pedBoxGeom = trackGeom(new THREE.BoxGeometry(0.24, 0.34, 0.18));
  const aveBoardGeom = trackGeom(new THREE.BoxGeometry(1.42, 0.36, 0.08));

  const addCantileverTrafficMast = (
    mx: number,
    mz: number,
    armDirX: number,
    armDirZ: number,
    showAveSign: boolean,
    interId: IntersectionId
  ) => {
    const mast = new THREE.Group();
    mast.position.set(mx, sidewalkY, mz);

    const base = new THREE.Mesh(mastBaseGeom, housingIronMat);
    base.position.y = 0.12;
    mast.add(base);

    const pole = new THREE.Mesh(mastPoleGeom, poleSteelMat);
    pole.position.y = 1.62;
    mast.add(pole);

    const ring = new THREE.Mesh(trackGeom(new THREE.CylinderGeometry(0.115, 0.115, 0.10, 10)), cyanAccentMat);
    ring.position.y = 2.0;
    mast.add(ring);

    const yaw = Math.atan2(-armDirZ, armDirX);
    const armGroup = new THREE.Group();
    armGroup.position.y = 3.05;
    armGroup.rotation.y = yaw;

    const arm = new THREE.Mesh(boomArmGeom, poleSteelMat);
    arm.position.x = 1.25;
    armGroup.add(arm);

    addSignalHead(armGroup, 1.85, -0.32, 0.16, 0, 'EW', interId);
    addSignalHead(armGroup, 1.85, -0.32, -0.16, Math.PI, 'EW', interId);
    addSignalHead(armGroup, 1.15, -0.32, 0.16, Math.PI / 2, 'NS', interId);
    addSignalHead(armGroup, 1.15, -0.32, -0.16, -Math.PI / 2, 'NS', interId);

    if (showAveSign) {
      const ave = new THREE.Mesh(aveBoardGeom, avenueSignMat);
      ave.position.set(0.75, 0.24, 0);
      ave.rotation.x = 0.24;
      armGroup.add(ave);
    }

    mast.add(armGroup);

    const ped = new THREE.Mesh(pedBoxGeom, housingIronMat);
    ped.position.set(0, 1.35, 0.16);
    mast.add(ped);

    staticInfraGroup.add(mast);
  };

  // NW & NE overhead cantilevers linked to NW & NE controllers
  addCantileverTrafficMast(-6.65, -6.65, 1, 0.68, true, 'NW');
  addCantileverTrafficMast(cols + 5.65, -6.65, -1, 0.68, true, 'NE');

  // Auxiliary intersection signal posts linked to each intersection's own controller
  const shortPostGeom = trackGeom(new THREE.CylinderGeometry(0.065, 0.085, 2.05, 8));
  const addCornerSignalPost = (px: number, pz: number, yBase: number, interId: IntersectionId, yawOffset = 0) => {
    const post = new THREE.Group();
    post.position.set(px, yBase, pz);

    const col = new THREE.Mesh(shortPostGeom, poleSteelMat);
    col.position.y = 1.02;
    post.add(col);

    addSignalHead(post, 0.0, 2.15, 0.14, yawOffset, 'EW', interId);
    addSignalHead(post, 0.14, 2.15, 0.0, yawOffset + Math.PI / 2, 'NS', interId);
    staticInfraGroup.add(post);
  };

  addCornerSignalPost(-1.75, -6.65, sidewalkY, 'NW', 0);
  addCornerSignalPost(cols + 0.75, -6.65, sidewalkY, 'NE', 0);
  addCornerSignalPost(-6.65, rows + 0.45, sidewalkY, 'SW', 0.25);
  addCornerSignalPost(cols + 5.65, rows + 0.45, sidewalkY, 'SE', -0.25);

  // Street Signs (Placas de Trânsito) along intersections & avenues
  const signPostGeom = trackGeom(new THREE.CylinderGeometry(0.045, 0.055, 1.95, 8));
  const signPlateGeom = trackGeom(new THREE.BoxGeometry(0.68, 0.68, 0.05));
  const signBackGeom = trackGeom(new THREE.BoxGeometry(0.72, 0.72, 0.03));

  const addStreetSign = (sx: number, sz: number, faceRotY: number, mat: THREE.Material) => {
    const sg = new THREE.Group();
    sg.position.set(sx, sidewalkY, sz);
    sg.rotation.y = faceRotY;

    const post = new THREE.Mesh(signPostGeom, poleSteelMat);
    post.position.y = 0.98;
    sg.add(post);

    const backing = new THREE.Mesh(signBackGeom, housingIronMat);
    backing.position.set(0, 1.92, -0.02);
    backing.rotation.x = -0.22;
    sg.add(backing);

    const plate = new THREE.Mesh(signPlateGeom, mat);
    plate.position.set(0, 1.92, 0.015);
    plate.rotation.x = -0.22;
    sg.add(plate);

    staticInfraGroup.add(sg);
  };

  addStreetSign(-7.05, -1.55, 0.35, stopSignMat);
  addStreetSign(cols + 6.05, -1.55, -0.35, stopSignMat);
  addStreetSign(centerX - 4.2, -7.05, 0.0, speedSignMat);
  addStreetSign(centerX + 4.4, -7.05, 0.0, turnSignMat);
  addStreetSign(-7.05, centerZ - 3.6, 0.52, speedSignMat);
  addStreetSign(cols + 6.05, centerZ - 3.6, -0.52, cautionSignMat);
  addStreetSign(-7.05, rows - 0.35, 0.45, stopSignMat);
  addStreetSign(cols + 6.05, rows - 0.35, -0.45, turnSignMat);

  const infraClones = consolidateSolidMaterialsForBatching(staticInfraGroup);
  mergeStaticGroupMeshes(staticInfraGroup, undefined, geometries);
  cleanupMergedVertexClones(infraClones, geometries);
  staticInfraGroup.updateMatrixWorld(true);
  staticInfraGroup.traverse((obj) => {
    if (obj !== staticInfraGroup) obj.matrixAutoUpdate = false;
  });

  // ============================================================================
  // 4. FIVE DISTINCT COMPOSITE FUTURISTIC VEHICLE ARCHETYPES (PROPORTIONAL SCALE)
  // ============================================================================
  const createFuturisticVehicle = (variant: 0 | 1 | 2 | 3 | 4): { group: THREE.Group; hoverPods: THREE.Object3D[]; isHover: boolean } => {
    const car = new THREE.Group();
    car.matrixAutoUpdate = true;
    car.scale.setScalar(0.84);
    const hoverPods: THREE.Object3D[] = [];
    const isHover = variant === 3;

    const sh = new THREE.Mesh(trackGeom(new THREE.PlaneGeometry(3.9, 2.0)), carShadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.012;
    car.add(sh);

    const hlPool = new THREE.Mesh(trackGeom(new THREE.PlaneGeometry(3.2, 1.75)), headlightPoolMat);
    hlPool.rotation.x = -Math.PI / 2;
    hlPool.position.set(2.8, 0.014, 0);
    car.add(hlPool);

    const tlPool = new THREE.Mesh(
      trackGeom(new THREE.PlaneGeometry(2.2, 1.65)),
      variant === 2 ? amberPoolMat : magentaPoolMat
    );
    tlPool.rotation.x = -Math.PI / 2;
    tlPool.position.set(-2.2, 0.014, 0);
    car.add(tlPool);

    if (variant === 0) {
      const splitter = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(3.42, 0.13, 1.52)), housingIronMat);
      splitter.position.y = 0.21;
      car.add(splitter);

      const hull = new THREE.Mesh(
        trackGeom(
          makeExtrudeBody(
            [
              [-1.64, 0.24],
              [1.64, 0.24],
              [1.68, 0.43],
              [0.90, 0.62],
              [0.32, 0.66],
              [-0.92, 0.66],
              [-1.60, 0.62],
              [-1.66, 0.44],
            ],
            1.44
          )
        ),
        bodyTealMat
      );
      car.add(hull);

      const cabin = new THREE.Mesh(
        trackGeom(
          makeExtrudeBody(
            [
              [-0.84, 0.62],
              [0.70, 0.60],
              [0.22, 1.02],
              [-0.54, 1.02],
            ],
            1.22
          )
        ),
        carGlassMat
      );
      car.add(cabin);

      const roof = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.80, 0.06, 1.20)), bodyTealMat);
      roof.position.set(-0.16, 1.03, 0);
      car.add(roof);

      const spoiler = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.22, 0.06, 1.44)), housingIronMat);
      spoiler.position.set(-1.52, 0.69, 0);
      car.add(spoiler);
    } else if (variant === 1) {
      const skirt = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(3.54, 0.11, 1.62)), housingIronMat);
      skirt.position.y = 0.18;
      car.add(skirt);

      const body = new THREE.Mesh(
        trackGeom(
          makeExtrudeBody(
            [
              [-1.72, 0.20],
              [1.72, 0.20],
              [1.76, 0.34],
              [0.98, 0.56],
              [-1.58, 0.60],
              [-1.74, 0.42],
            ],
            1.50
          )
        ),
        bodyCrimsonMat
      );
      car.add(body);

      const canopy = new THREE.Mesh(
        trackGeom(
          makeExtrudeBody(
            [
              [-0.92, 0.56],
              [0.78, 0.52],
              [0.14, 0.90],
              [-0.64, 0.90],
            ],
            1.16
          )
        ),
        carGlassMat
      );
      car.add(canopy);

      for (const sz of [-0.62, 0.62]) {
        const fin = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.54, 0.24, 0.07)), magentaAccentMat);
        fin.position.set(-1.42, 0.72, sz);
        car.add(fin);
      }
      const wing = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.28, 0.05, 1.54)), housingIronMat);
      wing.position.set(-1.54, 0.82, 0);
      car.add(wing);
    } else if (variant === 2) {
      const chassis = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(3.26, 0.14, 1.50)), housingIronMat);
      chassis.position.y = 0.20;
      car.add(chassis);

      const body = new THREE.Mesh(
        trackGeom(
          makeExtrudeBody(
            [
              [-1.56, 0.24],
              [1.56, 0.24],
              [1.62, 0.46],
              [0.92, 0.68],
              [-1.44, 0.70],
              [-1.60, 0.48],
            ],
            1.44
          )
        ),
        bodyObsidianMat
      );
      car.add(body);

      const belt = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(2.86, 0.14, 1.52)), bodyTaxiGoldMat);
      belt.position.set(0, 0.46, 0);
      car.add(belt);

      const cabin = new THREE.Mesh(
        trackGeom(
          makeExtrudeBody(
            [
              [-0.95, 0.68],
              [0.78, 0.66],
              [0.34, 1.12],
              [-0.68, 1.12],
            ],
            1.26
          )
        ),
        carGlassMat
      );
      car.add(cabin);

      const beacon = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.36, 0.16, 0.56)), taxiAmberMat);
      beacon.position.set(-0.15, 1.22, 0);
      car.add(beacon);
    } else if (variant === 3) {
      const coreGroup = new THREE.Group();
      coreGroup.position.y = 0.14;
      car.add(coreGroup);
      hoverPods.push(coreGroup);

      const hull = new THREE.Mesh(
        trackGeom(
          makeExtrudeBody(
            [
              [-1.65, 0.22],
              [1.75, 0.24],
              [1.82, 0.40],
              [0.72, 0.66],
              [-1.42, 0.68],
              [-1.68, 0.44],
            ],
            1.42
          )
        ),
        bodyVioletMat
      );
      coreGroup.add(hull);

      const canopy = new THREE.Mesh(
        trackGeom(
          makeExtrudeBody(
            [
              [-0.78, 0.64],
              [0.86, 0.60],
              [0.24, 0.98],
              [-0.58, 0.98],
            ],
            1.14
          )
        ),
        carGlassMat
      );
      coreGroup.add(canopy);

      const podGeom = trackGeom(new THREE.CylinderGeometry(0.24, 0.30, 0.18, 12));
      const podGlowGeom = trackGeom(new THREE.CylinderGeometry(0.20, 0.22, 0.06, 12));
      for (const ax of [-1.02, 1.04]) {
        for (const az of [-0.76, 0.76]) {
          const pod = new THREE.Mesh(podGeom, housingIronMat);
          pod.position.set(ax, 0.22, az);
          coreGroup.add(pod);

          const glow = new THREE.Mesh(podGlowGeom, cyanAccentMat);
          glow.position.set(ax, 0.12, az);
          coreGroup.add(glow);
        }
      }
    } else {
      const chassis = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(3.48, 0.14, 1.62)), housingIronMat);
      chassis.position.y = 0.22;
      car.add(chassis);

      const vanBody = new THREE.Mesh(
        trackGeom(
          makeExtrudeBody(
            [
              [-1.68, 0.26],
              [1.62, 0.26],
              [1.72, 0.62],
              [1.22, 1.24],
              [-1.58, 1.24],
              [-1.70, 0.68],
            ],
            1.54
          )
        ),
        bodyCobaltMat
      );
      car.add(vanBody);

      const visor = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.76, 0.42, 1.48)), carGlassMat);
      visor.position.set(1.12, 0.96, 0);
      visor.rotation.z = -0.35;
      car.add(visor);

      const rack = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(1.55, 0.10, 1.12)), housingIronMat);
      rack.position.set(-0.42, 1.32, 0);
      car.add(rack);

      const lightStrip = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(2.85, 0.07, 1.62)), cyanAccentMat);
      lightStrip.position.set(-0.04, 0.56, 0);
      car.add(lightStrip);
    }

    if (!isHover) {
      const wR = 0.26;
      const wW = 0.19;
      const wheelGeom = trackGeom(new THREE.CylinderGeometry(wR, wR, wW, 14));
      wheelGeom.rotateX(Math.PI / 2);
      const rimGeom = trackGeom(new THREE.CylinderGeometry(wR * 0.66, wR * 0.66, wW + 0.02, 12));
      rimGeom.rotateX(Math.PI / 2);

      for (const ax of [-1.04, 1.06]) {
        for (const az of [-0.75, 0.75]) {
          const tire = new THREE.Mesh(wheelGeom, tireMat);
          tire.position.set(ax, wR, az);
          car.add(tire);

          const rim = new THREE.Mesh(rimGeom, alloyMat);
          rim.position.set(ax, wR, az);
          car.add(rim);
        }
      }
    }

    const hlGeom = trackGeom(new THREE.BoxGeometry(0.08, 0.09, 0.24));
    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(hlGeom, headlightMat);
      hl.position.set(isHover ? 1.80 : 1.69, isHover ? 0.48 : 0.42, side * 0.48);
      car.add(hl);
    }
    const tl = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.07, 0.09, 1.32)), taillightMat);
    tl.position.set(-1.68, isHover ? 0.62 : 0.56, 0);
    car.add(tl);

    group.add(car);
    const hoverCore = hoverPods[0];
    if (hoverCore instanceof THREE.Group) {
      const hClones = consolidateSolidMaterialsForBatching(hoverCore);
      mergeStaticGroupMeshes(hoverCore, undefined, geometries);
      cleanupMergedVertexClones(hClones, geometries);
    }
    const carExcl = hoverPods.length > 0 ? new Set(hoverPods) : undefined;
    const cClones = consolidateSolidMaterialsForBatching(car, carExcl);
    mergeStaticGroupMeshes(car, carExcl, geometries);
    cleanupMergedVertexClones(cClones, geometries);
    car.updateMatrixWorld(true);
    car.traverse((obj) => {
      if (obj !== car && obj !== hoverCore) {
        obj.matrixAutoUpdate = false;
        obj.updateMatrix();
      }
    });
    return { group: car, hoverPods, isHover };
  };

  // ============================================================================
  // 5. DIRECTED LANE & 4-WAY INTERSECTION GRAPH (ROOMY RIGHT-HAND LANES)
  // ============================================================================
  const laneOff = 1.08;
  const stopDist = roadW * 0.5 + 0.72; // 2.82 from intersection center
  const extDist = 34.0;

  const nodes: Record<string, RoadNode> = {
    // NW Intersection (-4.2, -4.2)
    NW_W_IN: { id: 'NW_W_IN', x: westRoadX - stopDist, z: northRoadZ + laneOff, intersection: 'NW' },
    NW_W_OUT: { id: 'NW_W_OUT', x: westRoadX - stopDist, z: northRoadZ - laneOff },
    NW_E_IN: { id: 'NW_E_IN', x: westRoadX + stopDist, z: northRoadZ - laneOff, intersection: 'NW' },
    NW_E_OUT: { id: 'NW_E_OUT', x: westRoadX + stopDist, z: northRoadZ + laneOff },
    NW_N_IN: { id: 'NW_N_IN', x: westRoadX - laneOff, z: northRoadZ - stopDist, intersection: 'NW' },
    NW_N_OUT: { id: 'NW_N_OUT', x: westRoadX + laneOff, z: northRoadZ - stopDist },
    NW_S_IN: { id: 'NW_S_IN', x: westRoadX + laneOff, z: northRoadZ + stopDist, intersection: 'NW' },
    NW_S_OUT: { id: 'NW_S_OUT', x: westRoadX - laneOff, z: northRoadZ + stopDist },

    // NE Intersection (eastRoadX, -4.2)
    NE_W_IN: { id: 'NE_W_IN', x: eastRoadX - stopDist, z: northRoadZ + laneOff, intersection: 'NE' },
    NE_W_OUT: { id: 'NE_W_OUT', x: eastRoadX - stopDist, z: northRoadZ - laneOff },
    NE_E_IN: { id: 'NE_E_IN', x: eastRoadX + stopDist, z: northRoadZ - laneOff, intersection: 'NE' },
    NE_E_OUT: { id: 'NE_E_OUT', x: eastRoadX + stopDist, z: northRoadZ + laneOff },
    NE_N_IN: { id: 'NE_N_IN', x: eastRoadX - laneOff, z: northRoadZ - stopDist, intersection: 'NE' },
    NE_N_OUT: { id: 'NE_N_OUT', x: eastRoadX + laneOff, z: northRoadZ - stopDist },
    NE_S_IN: { id: 'NE_S_IN', x: eastRoadX + laneOff, z: northRoadZ + stopDist, intersection: 'NE' },
    NE_S_OUT: { id: 'NE_S_OUT', x: eastRoadX - laneOff, z: northRoadZ + stopDist },

    // SW Intersection (-4.2, southRoadZ)
    SW_W_IN: { id: 'SW_W_IN', x: westRoadX - stopDist, z: southRoadZ + laneOff, intersection: 'SW' },
    SW_W_OUT: { id: 'SW_W_OUT', x: westRoadX - stopDist, z: southRoadZ - laneOff },
    SW_E_IN: { id: 'SW_E_IN', x: westRoadX + stopDist, z: southRoadZ - laneOff, intersection: 'SW' },
    SW_E_OUT: { id: 'SW_E_OUT', x: westRoadX + stopDist, z: southRoadZ + laneOff },
    SW_N_IN: { id: 'SW_N_IN', x: westRoadX - laneOff, z: southRoadZ - stopDist, intersection: 'SW' },
    SW_N_OUT: { id: 'SW_N_OUT', x: westRoadX + laneOff, z: southRoadZ - stopDist },
    SW_S_IN: { id: 'SW_S_IN', x: westRoadX + laneOff, z: southRoadZ + stopDist, intersection: 'SW' },
    SW_S_OUT: { id: 'SW_S_OUT', x: westRoadX - laneOff, z: southRoadZ + stopDist },

    // SE Intersection (eastRoadX, southRoadZ)
    SE_W_IN: { id: 'SE_W_IN', x: eastRoadX - stopDist, z: southRoadZ + laneOff, intersection: 'SE' },
    SE_W_OUT: { id: 'SE_W_OUT', x: eastRoadX - stopDist, z: southRoadZ - laneOff },
    SE_E_IN: { id: 'SE_E_IN', x: eastRoadX + stopDist, z: southRoadZ - laneOff, intersection: 'SE' },
    SE_E_OUT: { id: 'SE_E_OUT', x: eastRoadX + stopDist, z: southRoadZ + laneOff },
    SE_N_IN: { id: 'SE_N_IN', x: eastRoadX - laneOff, z: southRoadZ - stopDist, intersection: 'SE' },
    SE_N_OUT: { id: 'SE_N_OUT', x: eastRoadX + laneOff, z: southRoadZ - stopDist },
    SE_S_IN: { id: 'SE_S_IN', x: eastRoadX + laneOff, z: southRoadZ + stopDist, intersection: 'SE' },
    SE_S_OUT: { id: 'SE_S_OUT', x: eastRoadX - laneOff, z: southRoadZ + stopDist },

    // Off-Screen Portals
    P_WN_START: { id: 'P_WN_START', x: westRoadX - extDist, z: northRoadZ + laneOff },
    P_WN_END: { id: 'P_WN_END', x: westRoadX - extDist, z: northRoadZ - laneOff },
    P_EN_START: { id: 'P_EN_START', x: eastRoadX + extDist, z: northRoadZ - laneOff },
    P_EN_END: { id: 'P_EN_END', x: eastRoadX + extDist, z: northRoadZ + laneOff },

    P_WS_START: { id: 'P_WS_START', x: westRoadX - extDist, z: southRoadZ + laneOff },
    P_WS_END: { id: 'P_WS_END', x: westRoadX - extDist, z: southRoadZ - laneOff },
    P_ES_START: { id: 'P_ES_START', x: eastRoadX + extDist, z: southRoadZ - laneOff },
    P_ES_END: { id: 'P_ES_END', x: eastRoadX + extDist, z: southRoadZ + laneOff },

    P_NW_START: { id: 'P_NW_START', x: westRoadX - laneOff, z: northRoadZ - extDist },
    P_NW_END: { id: 'P_NW_END', x: westRoadX + laneOff, z: northRoadZ - extDist },
    P_NE_START: { id: 'P_NE_START', x: eastRoadX - laneOff, z: northRoadZ - extDist },
    P_NE_END: { id: 'P_NE_END', x: eastRoadX + laneOff, z: northRoadZ - extDist },

    P_SW_START: { id: 'P_SW_START', x: westRoadX + laneOff, z: southRoadZ + extDist },
    P_SW_END: { id: 'P_SW_END', x: westRoadX - laneOff, z: southRoadZ + extDist },
    P_SE_START: { id: 'P_SE_START', x: eastRoadX + laneOff, z: southRoadZ + extDist },
    P_SE_END: { id: 'P_SE_END', x: eastRoadX - laneOff, z: southRoadZ + extDist },
  };

  const segments: Record<string, LaneSegment> = {};
  const addSeg = (
    id: string,
    fromId: string,
    toId: string,
    axis: Axis,
    isEntry: boolean,
    isExit: boolean,
    nextIds: string[]
  ) => {
    const a = nodes[fromId];
    const b = nodes[toId];
    const vx = b.x - a.x;
    const vz = b.z - a.z;
    const len = Math.hypot(vx, vz);
    segments[id] = {
      id,
      from: fromId,
      to: toId,
      axis,
      isEntry,
      isExit,
      isIntersectionStop: !isExit,
      targetIntersection: b.intersection,
      nextIds,
      length: len,
      dx: vx / len,
      dz: vz / len,
    };
  };

  addSeg('IN_WN', 'P_WN_START', 'NW_W_IN', 'EW', true, false, ['LOOP_N_EB', 'LOOP_W_SB', 'EXIT_NW_N']);
  addSeg('IN_EN', 'P_EN_START', 'NE_E_IN', 'EW', true, false, ['LOOP_N_WB', 'LOOP_E_SB', 'EXIT_NE_N']);
  addSeg('IN_WS', 'P_WS_START', 'SW_W_IN', 'EW', true, false, ['LOOP_S_EB', 'LOOP_W_NB', 'EXIT_SW_S']);
  addSeg('IN_ES', 'P_ES_START', 'SE_E_IN', 'EW', true, false, ['LOOP_S_WB', 'LOOP_E_NB', 'EXIT_SE_S']);
  addSeg('IN_NW', 'P_NW_START', 'NW_N_IN', 'NS', true, false, ['LOOP_W_SB', 'LOOP_N_EB', 'EXIT_NW_W']);
  addSeg('IN_NE', 'P_NE_START', 'NE_N_IN', 'NS', true, false, ['LOOP_E_SB', 'LOOP_N_WB', 'EXIT_NE_E']);
  addSeg('IN_SW', 'P_SW_START', 'SW_S_IN', 'NS', true, false, ['LOOP_W_NB', 'LOOP_S_EB', 'EXIT_SW_W']);
  addSeg('IN_SE', 'P_SE_START', 'SE_S_IN', 'NS', true, false, ['LOOP_E_NB', 'LOOP_S_WB', 'EXIT_SE_E']);

  addSeg('LOOP_N_EB', 'NW_E_OUT', 'NE_W_IN', 'EW', false, false, ['EXIT_NE_E', 'LOOP_E_SB', 'EXIT_NE_N']);
  addSeg('LOOP_N_WB', 'NE_W_OUT', 'NW_E_IN', 'EW', false, false, ['EXIT_NW_W', 'LOOP_W_SB', 'EXIT_NW_N']);
  addSeg('LOOP_S_EB', 'SW_E_OUT', 'SE_W_IN', 'EW', false, false, ['EXIT_SE_E', 'LOOP_E_NB', 'EXIT_SE_S']);
  addSeg('LOOP_S_WB', 'SE_W_OUT', 'SW_E_IN', 'EW', false, false, ['EXIT_SW_W', 'LOOP_W_NB', 'EXIT_SW_S']);
  addSeg('LOOP_W_SB', 'NW_S_OUT', 'SW_N_IN', 'NS', false, false, ['EXIT_SW_S', 'LOOP_S_EB', 'EXIT_SW_W']);
  addSeg('LOOP_W_NB', 'SW_N_OUT', 'NW_S_IN', 'NS', false, false, ['EXIT_NW_N', 'LOOP_N_EB', 'EXIT_NW_W']);
  addSeg('LOOP_E_SB', 'NE_S_OUT', 'SE_N_IN', 'NS', false, false, ['EXIT_SE_S', 'LOOP_S_WB', 'EXIT_SE_E']);
  addSeg('LOOP_E_NB', 'SE_N_OUT', 'NE_S_IN', 'NS', false, false, ['EXIT_NE_N', 'LOOP_N_WB', 'EXIT_NE_E']);

  addSeg('EXIT_NW_W', 'NW_W_OUT', 'P_WN_END', 'EW', false, true, []);
  addSeg('EXIT_NE_E', 'NE_E_OUT', 'P_EN_END', 'EW', false, true, []);
  addSeg('EXIT_SW_W', 'SW_W_OUT', 'P_WS_END', 'EW', false, true, []);
  addSeg('EXIT_SE_E', 'SE_E_OUT', 'P_ES_END', 'EW', false, true, []);
  addSeg('EXIT_NW_N', 'NW_N_OUT', 'P_NW_END', 'NS', false, true, []);
  addSeg('EXIT_NE_N', 'NE_N_OUT', 'P_NE_END', 'NS', false, true, []);
  addSeg('EXIT_SW_S', 'SW_S_OUT', 'P_SW_END', 'NS', false, true, []);
  addSeg('EXIT_SE_S', 'SE_S_OUT', 'P_SE_END', 'NS', false, true, []);

  const entryIds = ['IN_WN', 'IN_EN', 'IN_WS', 'IN_ES', 'IN_NW', 'IN_NE', 'IN_SW', 'IN_SE'];
  const interList: IntersectionSignalState[] = [
    intersections.NW,
    intersections.NE,
    intersections.SW,
    intersections.SE,
  ];

  // ============================================================================
  // 6. FLEET POOL & INTELLIGENT ANTI-CONGESTION TRAFFIC STATE MACHINE
  // ============================================================================
  const rng = makeRng(2099);
  const archetypes: Array<0 | 1 | 2 | 3 | 4> = [0, 1, 2, 3, 4, 0];
  const fleet: VehicleSlot[] = [];

  for (let i = 0; i < archetypes.length; i++) {
    const built = createFuturisticVehicle(archetypes[i]);
    built.group.visible = false;
    fleet.push({
      id: i,
      group: built.group,
      hoverPodMeshes: built.hoverPods,
      isHover: built.isHover,
      active: false,
      respawnTimer: 0.8 + i * 1.4,
      speed: 0,
      maxSpeed: archetypes[i] === 1 || archetypes[i] === 3 ? 6.2 : archetypes[i] === 4 ? 5.0 : 5.6,
      segId: 'LOOP_N_WB',
      distOnSeg: 0,
      plannedNextId: '',
      inTurn: false,
      turnIntersection: undefined,
      turnKind: 'straight',
      turnDuration: 1,
      turnT: 0,
      p0x: 0,
      p0z: 0,
      p1x: 0,
      p1z: 0,
      p2x: 0,
      p2z: 0,
      nextSegAfterTurn: 'EXIT_NW_W',
      x: 0,
      z: 0,
      yaw: 0,
      fwdX: 1,
      fwdZ: 0,
      hoverPhase: i * 1.3,
      stuckTimer: 0,
    });
  }

  const pickPlanForSegment = (seg: LaneSegment): string => {
    if (seg.nextIds.length === 0) return '';
    return seg.nextIds[Math.floor(rng() * seg.nextIds.length)];
  };

  const placeOnSegment = (slot: VehicleSlot, segId: string, initialDist: number, preserveSpeed = false) => {
    const seg = segments[segId];
    const startNode = nodes[seg.from];
    slot.segId = segId;
    slot.distOnSeg = initialDist;
    slot.plannedNextId = pickPlanForSegment(seg);
    slot.inTurn = false;
    slot.turnIntersection = undefined;
    slot.turnKind = 'straight';
    slot.stuckTimer = 0;
    if (!preserveSpeed) {
      slot.speed = slot.maxSpeed * 0.82;
    }
    slot.x = startNode.x + seg.dx * initialDist;
    slot.z = startNode.z + seg.dz * initialDist;
    slot.fwdX = seg.dx;
    slot.fwdZ = seg.dz;
    slot.yaw = Math.atan2(-seg.dz, seg.dx);
    slot.active = true;
    slot.group.visible = true;
    slot.group.position.set(slot.x, roadY, slot.z);
    slot.group.rotation.y = slot.yaw;
  };

  // Seed initial traffic cleanly across separate corridors
  placeOnSegment(fleet[0], 'LOOP_N_WB', segments.LOOP_N_WB.length * 0.48);
  placeOnSegment(fleet[1], 'LOOP_W_SB', segments.LOOP_W_SB.length * 0.35);
  placeOnSegment(fleet[2], 'LOOP_E_NB', segments.LOOP_E_NB.length * 0.42);
  fleet[3].respawnTimer = 1.4;
  fleet[4].respawnTimer = 3.2;
  fleet[5].respawnTimer = 5.0;

  const isSpawnClear = (segId: string): boolean => {
    const seg = segments[segId];
    const startNode = nodes[seg.from];
    for (let i = 0; i < fleet.length; i++) {
      const other = fleet[i];
      if (!other.active) continue;
      if (other.segId === segId && other.distOnSeg < 9.5) return false;
      const d = Math.hypot(other.x - startNode.x, other.z - startNode.z);
      if (d < 8.0) return false;
    }
    return true;
  };

  // Check whether destination segment entrance has room (never block the box!)
  const hasEntryRoom = (nextId: string): boolean => {
    const nextSeg = segments[nextId];
    if (!nextSeg) return false;
    let countOnNext = 0;
    for (let i = 0; i < fleet.length; i++) {
      const other = fleet[i];
      if (!other.active) continue;
      if (other.inTurn && other.nextSegAfterTurn === nextId) return false;
      if (other.segId === nextId) {
        countOnNext++;
        if (other.distOnSeg < 5.0) return false;
      }
    }
    if (!nextSeg.isExit && countOnNext >= 2) return false;
    return true;
  };

  const selectBestNextSegment = (slot: VehicleSlot, seg: LaneSegment): string => {
    if (seg.nextIds.length === 0) return '';
    // Keep vehicle's planned turn if it has open capacity
    if (slot.plannedNextId && hasEntryRoom(slot.plannedNextId)) {
      return slot.plannedNextId;
    }
    // Otherwise smartly re-route to an uncongested lane (preferring exits if loops are busy)
    let fallbackExit = '';
    for (let i = 0; i < seg.nextIds.length; i++) {
      const cid = seg.nextIds[i];
      if (hasEntryRoom(cid)) {
        slot.plannedNextId = cid;
        return cid;
      }
      if (segments[cid].isExit) fallbackExit = cid;
    }
    return fallbackExit && hasEntryRoom(fallbackExit) ? fallbackExit : '';
  };

  // Check if entering an intersection is safe and conflict-free
  const canEnterIntersection = (slot: VehicleSlot, seg: LaneSegment, nextId: string): boolean => {
    const interId = seg.targetIntersection;
    if (!interId) return true;
    const nextSeg = segments[nextId];
    if (!nextSeg) return false;
    const myTurnKind = classifyTurn(seg, nextSeg);

    // 1) Inspect vehicles currently crossing inside this intersection
    for (let i = 0; i < fleet.length; i++) {
      const other = fleet[i];
      if (other === slot || !other.active) continue;
      if (other.inTurn && other.turnIntersection === interId) {
        // Any turning vehicle holds the box exclusively until it exits
        if (other.turnKind !== 'straight' || myTurnKind !== 'straight') {
          return false;
        }
        // Two perpendicular straight vehicles cannot share the box
        if (Math.abs(other.fwdX * seg.dx + other.fwdZ * seg.dz) < 0.7) {
          return false;
        }
      }
    }

    // 2) Left-turn yield + same-frame deterministic priority tie-breaker
    for (let i = 0; i < fleet.length; i++) {
      const other = fleet[i];
      if (other === slot || !other.active || other.inTurn) continue;
      const oSeg = segments[other.segId];
      if (oSeg.targetIntersection !== interId) continue;
      const oRemaining = oSeg.length - other.distOnSeg;
      if (oRemaining > 3.2) continue;

      const isOppositeSameAxis = oSeg.axis === seg.axis && oSeg.dx * seg.dx + oSeg.dz * seg.dz < -0.5;
      if (isOppositeSameAxis) {
        const oNextId = other.plannedNextId || oSeg.nextIds[0];
        const oTurnKind = oNextId ? classifyTurn(oSeg, segments[oNextId]) : 'straight';
        // Left-turning car yields to oncoming straight/right traffic
        if (myTurnKind === 'left' && oTurnKind !== 'left') {
          return false;
        }
        // Same-frame symmetric tie-breaker: lower slot.id enters first if conflict possible
        if (myTurnKind !== 'straight' && oTurnKind !== 'straight' && other.id < slot.id && oRemaining <= 2.3) {
          return false;
        }
      } else if (oSeg.axis !== seg.axis) {
        // Cross-axis car close to stop line while all-red clearing -> deterministic lock
        if (other.id < slot.id && oRemaining <= 1.95 && intersections[interId].axis === oSeg.axis) {
          return false;
        }
      }
    }

    return true;
  };

  // Same-lane vehicle following (NEVER triggers on opposite-direction lanes!)
  const computeSameLaneAheadGap = (slot: VehicleSlot): number => {
    let minGap = 999;
    const fx = slot.fwdX;
    const fz = slot.fwdZ;
    for (let i = 0; i < fleet.length; i++) {
      const other = fleet[i];
      if (other === slot || !other.active) continue;

      if (!slot.inTurn && !other.inTurn && other.segId === slot.segId) {
        const diff = other.distOnSeg - slot.distOnSeg;
        if (diff > 0 && diff < minGap) {
          minGap = diff;
        }
        continue;
      }

      // Check aligned vehicles directly in front in our lane (e.g. exiting turn onto our segment)
      const dotFwd = fx * other.fwdX + fz * other.fwdZ;
      if (dotFwd < 0.55) continue;
      const dx = other.x - slot.x;
      const dz = other.z - slot.z;
      const along = dx * fx + dz * fz;
      if (along <= 0 || along > 8.5) continue;
      const perp = Math.abs(dx * -fz + dz * fx);
      if (perp < 1.05 && along < minGap) {
        minGap = along;
      }
    }
    return minGap;
  };

  // Update each of the 4 intersections independently based on real traffic demand
  const updateIntersections = (dt: number) => {
    for (let k = 0; k < interList.length; k++) {
      const sig = interList[k];
      sig.timer += dt;

      let nsDemand = 0;
      let ewDemand = 0;
      let boxOccupied = false;

      for (let i = 0; i < fleet.length; i++) {
        const c = fleet[i];
        if (!c.active) continue;
        if (c.inTurn && c.turnIntersection === sig.id) {
          boxOccupied = true;
        } else if (!c.inTurn) {
          const seg = segments[c.segId];
          if (seg.targetIntersection === sig.id && seg.length - c.distOnSeg < 9.5) {
            if (seg.axis === 'NS') nsDemand++;
            else ewDemand++;
          }
        }
      }

      const activeDemand = sig.axis === 'NS' ? nsDemand : ewDemand;
      const waitingDemand = sig.axis === 'NS' ? ewDemand : nsDemand;

      if (sig.phase === 'green') {
        const shouldSwitchEmpty = sig.timer >= 2.2 && activeDemand === 0 && waitingDemand > 0;
        const shouldSwitchMax = sig.timer >= 6.4 && waitingDemand > 0;
        if (shouldSwitchEmpty || shouldSwitchMax) {
          sig.phase = 'yellow';
          sig.timer = 0;
        }
      } else if (sig.phase === 'yellow') {
        if (sig.timer >= 1.05) {
          sig.phase = 'allred';
          sig.timer = 0;
        }
      } else {
        // Hold all-red until minimum clearance time AND box is completely clear
        if (sig.timer >= 0.55 && !boxOccupied) {
          sig.axis = sig.axis === 'NS' ? 'EW' : 'NS';
          sig.phase = 'green';
          sig.timer = 0;
        }
      }

      const nsColor: SignalColor =
        sig.axis === 'NS' ? (sig.phase === 'green' ? 'green' : sig.phase === 'yellow' ? 'yellow' : 'red') : 'red';
      const ewColor: SignalColor =
        sig.axis === 'EW' ? (sig.phase === 'green' ? 'green' : sig.phase === 'yellow' ? 'yellow' : 'red') : 'red';

      sig.nsRedMat.emissiveIntensity = nsColor === 'red' ? 2.6 : 0.06;
      sig.nsYellowMat.emissiveIntensity = nsColor === 'yellow' ? 2.6 : 0.06;
      sig.nsGreenMat.emissiveIntensity = nsColor === 'green' ? 2.6 : 0.06;
      sig.ewRedMat.emissiveIntensity = ewColor === 'red' ? 2.6 : 0.06;
      sig.ewYellowMat.emissiveIntensity = ewColor === 'yellow' ? 2.6 : 0.06;
      sig.ewGreenMat.emissiveIntensity = ewColor === 'green' ? 2.6 : 0.06;
    }
  };

  const getAxisSignalColor = (interId: IntersectionId | undefined, axis: Axis): SignalColor => {
    if (!interId) return 'green';
    const sig = intersections[interId];
    if (sig.axis !== axis) return 'red';
    return sig.phase === 'green' ? 'green' : sig.phase === 'yellow' ? 'yellow' : 'red';
  };

  updateIntersections(0);

  return {
    group,
    update: (deltaTime: number, time: number) => {
      const dt = Math.min(0.05, Math.max(0.001, deltaTime || 0.016));
      updateIntersections(dt);

      for (let i = 0; i < fleet.length; i++) {
        const slot = fleet[i];

        if (!slot.active) {
          slot.respawnTimer -= dt;
          if (slot.respawnTimer <= 0) {
            const pick = entryIds[Math.floor(rng() * entryIds.length)];
            if (isSpawnClear(pick)) {
              placeOnSegment(slot, pick, 2.0);
              slot.speed = slot.maxSpeed * 0.85;
            } else {
              slot.respawnTimer = 1.0;
            }
          }
          continue;
        }

        if (slot.inTurn) {
          // Inside an exclusive / conflict-free intersection crossing: follow smoothly to exit
          let turnTargetSpeed = slot.maxSpeed * 0.90;
          const aheadGap = computeSameLaneAheadGap(slot);
          if (aheadGap < 4.6) {
            if (aheadGap <= 3.35) turnTargetSpeed = 0;
            else turnTargetSpeed = Math.min(turnTargetSpeed, ((aheadGap - 3.35) / 1.25) * slot.maxSpeed * 0.90);
          }

          const accelRate = turnTargetSpeed < slot.speed ? 7.0 : 4.2;
          slot.speed += (turnTargetSpeed - slot.speed) * Math.min(1, dt * accelRate);
          if (slot.speed < 0.03 && turnTargetSpeed === 0) slot.speed = 0;

          // Safety watchdog: never stall permanently mid-intersection
          if (slot.speed < 0.15) slot.stuckTimer += dt;
          else slot.stuckTimer = 0;
          if (slot.stuckTimer > 2.2) {
            slot.speed = slot.maxSpeed * 0.75;
          }

          slot.turnT += (dt * slot.speed) / Math.max(1.2, slot.turnDuration);
          if (slot.turnT >= 1.0) {
            placeOnSegment(slot, slot.nextSegAfterTurn, 0, true);
            continue;
          }
          const u = slot.turnT;
          const inv = 1 - u;
          slot.x = inv * inv * slot.p0x + 2 * inv * u * slot.p1x + u * u * slot.p2x;
          slot.z = inv * inv * slot.p0z + 2 * inv * u * slot.p1z + u * u * slot.p2z;
          const tx = 2 * inv * (slot.p1x - slot.p0x) + 2 * u * (slot.p2x - slot.p1x);
          const tz = 2 * inv * (slot.p1z - slot.p0z) + 2 * u * (slot.p2z - slot.p1z);
          const tLen = Math.hypot(tx, tz);
          if (tLen > 1e-4) {
            slot.fwdX = tx / tLen;
            slot.fwdZ = tz / tLen;
            slot.yaw = Math.atan2(-slot.fwdZ, slot.fwdX);
          }
          slot.group.position.set(slot.x, roadY, slot.z);
          slot.group.rotation.y = slot.yaw;
        } else {
          const seg = segments[slot.segId];
          const remaining = seg.length - slot.distOnSeg;
          const axisSignal = getAxisSignalColor(seg.targetIntersection, seg.axis);
          const endNode = nodes[seg.to];

          let chosenNextId = '';
          let mustWaitSignal = seg.isIntersectionStop && axisSignal !== 'green';
          let mustYieldIntersection = false;

          if (seg.isIntersectionStop && !mustWaitSignal && remaining < 4.8) {
            chosenNextId = selectBestNextSegment(slot, seg);
            if (!chosenNextId || !canEnterIntersection(slot, seg, chosenNextId)) {
              mustYieldIntersection = true;
            }
          }

          let targetSpeed = slot.maxSpeed;
          const stopMargin = 1.65;

          if ((mustWaitSignal || mustYieldIntersection) && remaining < 7.5) {
            if (remaining <= stopMargin) {
              targetSpeed = 0;
            } else {
              targetSpeed = Math.min(targetSpeed, ((remaining - stopMargin) / 5.85) * slot.maxSpeed);
            }
          }

          const aheadGap = computeSameLaneAheadGap(slot);
          if (aheadGap < 5.0) {
            if (aheadGap <= 3.65) targetSpeed = 0;
            else targetSpeed = Math.min(targetSpeed, ((aheadGap - 3.65) / 1.35) * slot.maxSpeed);
          }

          const accelRate = targetSpeed < slot.speed ? 6.8 : 3.5;
          slot.speed += (targetSpeed - slot.speed) * Math.min(1, dt * accelRate);
          if (slot.speed < 0.03 && targetSpeed === 0) slot.speed = 0;

          slot.distOnSeg += slot.speed * dt;

          if ((mustWaitSignal || mustYieldIntersection) && slot.distOnSeg > seg.length - stopMargin && remaining > 0.15) {
            slot.distOnSeg = Math.min(slot.distOnSeg, seg.length - stopMargin);
          }

          if (slot.distOnSeg >= seg.length) {
            if (seg.isExit || seg.nextIds.length === 0) {
              slot.active = false;
              slot.group.visible = false;
              slot.respawnTimer = 2.2 + rng() * 3.8;
              continue;
            }
            const nextId = chosenNextId || selectBestNextSegment(slot, seg) || seg.nextIds[0];
            const nextSeg = segments[nextId];
            const nextStart = nodes[nextSeg.from];
            slot.inTurn = true;
            slot.turnIntersection = seg.targetIntersection;
            slot.turnKind = classifyTurn(seg, nextSeg);
            slot.turnT = 0;
            slot.stuckTimer = 0;
            slot.nextSegAfterTurn = nextId;
            slot.p0x = endNode.x;
            slot.p0z = endNode.z;
            slot.p2x = nextStart.x;
            slot.p2z = nextStart.z;

            if (slot.turnKind === 'straight') {
              slot.p1x = (endNode.x + nextStart.x) * 0.5;
              slot.p1z = (endNode.z + nextStart.z) * 0.5;
              slot.turnDuration = Math.hypot(nextStart.x - endNode.x, nextStart.z - endNode.z);
            } else {
              slot.p1x = Math.abs(seg.dx) > 0.5 ? nextStart.x : endNode.x;
              slot.p1z = Math.abs(seg.dz) > 0.5 ? nextStart.z : endNode.z;
              slot.turnDuration = Math.hypot(nextStart.x - endNode.x, nextStart.z - endNode.z) * 1.15;
            }
            continue;
          }

          const startNode = nodes[seg.from];
          slot.x = startNode.x + seg.dx * slot.distOnSeg;
          slot.z = startNode.z + seg.dz * slot.distOnSeg;
          slot.fwdX = seg.dx;
          slot.fwdZ = seg.dz;
          slot.yaw = Math.atan2(-seg.dz, seg.dx);
          slot.group.position.set(slot.x, roadY, slot.z);
          slot.group.rotation.y = slot.yaw;
        }

        if (slot.isHover && slot.hoverPodMeshes.length > 0) {
          slot.hoverPodMeshes[0].position.y = 0.14 + Math.sin(time * 4.2 + slot.hoverPhase) * 0.035;
        }
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
