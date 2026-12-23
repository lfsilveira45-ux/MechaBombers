import * as THREE from 'three';
import { GameState, setGridCellItem } from '../../game/logic';
import { PowerUpType } from '../../game/types';
import { attachInvertedHullOutline, mergeStaticGroupMeshes, disposeObjectSafely } from '../outlineUtils';
import { createSoftBlockMesh, createPowerUpMesh } from '../models';
import type { ArenaBackgroundController, BackgroundBuildOptions } from './types';
import {
  createTexture as bgCreateTexture,
  createNormalMapTexture as bgCreateNormalMapTexture,
} from './backgroundTextureUtils';
import {
  bakeFakeLightsIntoGroup,
  cleanupMergedVertexClones,
  consolidateSolidMaterialsForBatching,
  createStylizedMaterial,
  type FakeColoredLight,
} from '../stylizedLighting';

// Reusable scratch math helpers to avoid GC in render loop
const _tempVecA = new THREE.Vector3();
const _tempVecB = new THREE.Vector3();
const _tempQuatA = new THREE.Quaternion();
const _tempSphere = new THREE.Sphere();
const _hoverTargetPos = new THREE.Vector3();
const _descendTargetPos = new THREE.Vector3();
const _liftTargetPos = new THREE.Vector3();
const _boxRestPos = new THREE.Vector3();

function createTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  cacheKey?: string
): THREE.Texture {
  return bgCreateTexture(width, height, draw, cacheKey ? `factory_${cacheKey}` : undefined);
}

function createFactoryNormalMap(
  width: number,
  height: number,
  drawHeight: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  strength: number,
  cacheKey: string
): THREE.Texture {
  return bgCreateNormalMapTexture(width, height, drawHeight, strength, `factory_${cacheKey}`);
}

/**
 * Analytical 2-bone Inverse Kinematics solver in ELBOW-UP configuration.
 * Keeps the elbow high in the air (Y ~ 2.8m), arching up and outward so the robot arm
 * NEVER dips into or touches the floor ("curvado para fora no eixo central").
 * Guarantees that the claw palm and pincer jaws point straight DOWN (angle Math.PI from vertical +Y)
 * and the claw grip anchor reaches the exact target 3D world position (X, Y, Z).
 */
function solveRobotArmIK(
  robotBase: THREE.Vector3,
  targetPos: THREE.Vector3,
  l1: number,
  l2: number,
  clawLength: number
): { turntableY: number; shoulderX: number; elbowX: number; wristX: number } {
  const dx = targetPos.x - robotBase.x;
  const dz = targetPos.z - robotBase.z;
  const turntableY = Math.atan2(dx, dz);
  const dr = Math.hypot(dx, dz);

  // When claw points straight down, wrist joint is at targetPos.y + clawLength
  const shoulderHeight = 0.8;
  const dy = targetPos.y + clawLength - shoulderHeight;

  const D = Math.hypot(dr, dy);
  const clampedD = Math.max(0.2, Math.min(D, l1 + l2 - 0.03));

  // Angle of the shoulder-to-wrist vector from vertical UP (+Y)
  const gamma = Math.atan2(dr, dy);

  // Law of cosines for shoulder interior angle
  const cosThetaS = (l1 * l1 + clampedD * clampedD - l2 * l2) / (2 * l1 * clampedD);
  const thetaS = Math.acos(Math.max(-1, Math.min(1, cosThetaS)));

  // Elbow-up: upper arm points upward and forward, keeping elbow high above ground
  const shoulderX = gamma - thetaS;

  // Exact elbow position in the vertical plane
  const rElbow = l1 * Math.sin(shoulderX);
  const yElbow = l1 * Math.cos(shoulderX);

  // Vector from elbow to wrist
  const rEW = dr - rElbow;
  const yEW = dy - yElbow;

  // Forearm angle from vertical UP (+Y) pointing down towards the wrist
  const forearmAngle = Math.atan2(rEW, yEW);

  // Elbow relative angle bending forward/down
  const elbowX = forearmAngle - shoulderX;

  // Wrist pitch compensates so claw points straight down (angle PI from vertical UP)
  const wristX = Math.PI - forearmAngle;

  return { turntableY, shoulderX, elbowX, wristX };
}

/**
 * Pincer claw aperture constants:
 * - Box width: 0.95m (half-width = 0.475m).
 * - CLAW_CLOSED_PINCH = 0.0: when closed, the internal gap between inner grip pads is
 *   EXACTLY 0.95m (perfect, flush physical contact with zero gap).
 * - CLAW_OPEN_PINCH = 0.55: when open, the jaws swing outward to give an aperture of ~1.95m
 *   (more than double the box width!), providing huge, dramatic visible clearance.
 * - When releasing the throw, claw snaps open to CLAW_OPEN_PINCH and MAINTAINS this open
 *   standby position until the next box arrives.
 */
const CLAW_CLOSED_PINCH = 0.0;
const CLAW_OPEN_PINCH = 0.55;

function createStoryFactoryComplexBackground(
  group: THREE.Group,
  cols: number,
  rows: number,
  centerX: number,
  centerZ: number
): ArenaBackgroundController {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackTex = (tex: THREE.Texture) => {
    textures.push(tex);
    return tex;
  };

  // 1. Deep Planet Ômega Industrial Abyss Sub-Deck beneath the factory complex (Y = -4.2)
  const subDeckTex = trackTex(
    createTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#070b12';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#111a28';
        ctx.lineWidth = 4;
        for (let i = 0; i <= w; i += 64) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i, h);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, i);
          ctx.lineTo(w, i);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(56, 189, 248, 0.05)';
        for (let y = 16; y < h; y += 64) {
          for (let x = 16; x < w; x += 64) {
            ctx.fillRect(x, y, 8, 8);
          }
        }
      },
      'story_subdeck_v1'
    )
  );
  subDeckTex.repeat.set(42, 28);

  const subDeckGeo = new THREE.PlaneGeometry(cols + 160, rows + 160);
  const subDeckMat = createStylizedMaterial('matte', {
    map: subDeckTex,
    roughness: 0.9,
    metalness: 0.25,
  });
  geometries.push(subDeckGeo);
  materials.push(subDeckMat);

  const subDeck = new THREE.Mesh(subDeckGeo, subDeckMat);
  subDeck.rotation.x = -Math.PI / 2;
  subDeck.position.set(centerX, -4.2, centerZ);
  group.add(subDeck);

  // Foundation Steel Skirt & Glowing Planetary Chasm Rim under the 185x105 Factory Complex
  const skirtMat = createStylizedMaterial('metal', {
    color: 0x162030,
    metalness: 0.78,
    roughness: 0.36,
  });
  const chasmGlowMat = new THREE.MeshBasicMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.42,
  });
  const amberVentMat = createStylizedMaterial('gloss_candy', {
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.8,
    roughness: 0.25,
  });
  materials.push(skirtMat, chasmGlowMat, amberVentMat);

  const skirtGeo = new THREE.BoxGeometry(182, 4.18, 102);
  geometries.push(skirtGeo);
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.position.set(92, -2.14, 52);
  skirtMesh.receiveShadow = true;
  group.add(skirtMesh);

  const rimGlowGeo = new THREE.PlaneGeometry(190, 110);
  geometries.push(rimGlowGeo);
  const rimGlow = new THREE.Mesh(rimGlowGeo, chasmGlowMat);
  rimGlow.rotation.x = -Math.PI / 2;
  rimGlow.position.set(92, -4.16, 52);
  group.add(rimGlow);

  // Exterior support buttress pylons descending into the Planet Ômega chasm
  const buttressGeo = new THREE.BoxGeometry(1.8, 4.2, 1.8);
  geometries.push(buttressGeo);
  for (let bx = 8; bx <= 176; bx += 24) {
    for (const bz of [1.5, 102.5]) {
      const b = new THREE.Mesh(buttressGeo, skirtMat);
      b.position.set(bx, -2.15, bz);
      group.add(b);
    }
  }
  for (let bz = 10; bz <= 94; bz += 21) {
    for (const bx of [1.5, 182.5]) {
      const b = new THREE.Mesh(buttressGeo, skirtMat);
      b.position.set(bx, -2.15, bz);
      group.add(b);
    }
  }

  // 2. Continuous Metallic Industrial Complex Floor (Brushed Slate-Steel Panels w/ Bolts)
  const mainFloorTex = trackTex(
    createTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#475569';
        ctx.fillRect(0, 0, w, h);

        const panelTones = ['#4b5a6e', '#404e61', '#445266', '#4f5e73'];
        for (let py = 0; py < 2; py++) {
          for (let px = 0; px < 2; px++) {
            const bx = px * 256;
            const by = py * 256;
            const grad = ctx.createLinearGradient(bx, by, bx + 256, by + 256);
            grad.addColorStop(0, panelTones[py * 2 + px]);
            grad.addColorStop(1, '#364354');
            ctx.fillStyle = grad;
            ctx.fillRect(bx + 3, by + 3, 250, 250);

            ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
            ctx.fillRect(bx + 4, by + 4, 248, 3);
            ctx.fillRect(bx + 4, by + 4, 3, 248);

            ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
            ctx.lineWidth = 2;
            ctx.strokeRect(bx + 24, by + 24, 208, 208);
          }
        }

        ctx.strokeStyle = '#182230';
        ctx.lineWidth = 5;
        ctx.strokeRect(2, 2, w - 4, h - 4);
        ctx.beginPath();
        ctx.moveTo(w / 2, 0);
        ctx.lineTo(w / 2, h);
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();

        const drawBolt = (bx: number, by: number) => {
          ctx.fillStyle = '#1e293b';
          ctx.beginPath();
          ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath();
          ctx.arc(bx - 0.7, by - 0.7, 1.6, 0, Math.PI * 2);
          ctx.fill();
        };
        for (const qx of [0, 256]) {
          for (const qy of [0, 256]) {
            drawBolt(qx + 14, qy + 14);
            drawBolt(qx + 242, qy + 14);
            drawBolt(qx + 14, qy + 242);
            drawBolt(qx + 242, qy + 242);
          }
        }
      },
      'story_main_floor_v1'
    )
  );
  mainFloorTex.repeat.set(36, 20);

  const mainFloorNorm = trackTex(
    createFactoryNormalMap(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#929292';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#242424';
        ctx.lineWidth = 4;
        ctx.strokeRect(2, 2, w - 4, h - 4);
        ctx.beginPath();
        ctx.moveTo(w / 2, 0);
        ctx.lineTo(w / 2, h);
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();
      },
      2.2,
      'story_main_floor_norm_v1'
    )
  );
  mainFloorNorm.repeat.set(36, 20);

  const mainFloorGeo = new THREE.PlaneGeometry(182, 102);
  const mainFloorMat = createStylizedMaterial('metal', {
    map: mainFloorTex,
    normalMap: mainFloorNorm,
    normalScale: new THREE.Vector2(0.7, 0.7),
    color: 0xaab8ca,
    metalness: 0.34,
    roughness: 0.44,
  });
  geometries.push(mainFloorGeo);
  materials.push(mainFloorMat);

  const mainFloor = new THREE.Mesh(mainFloorGeo, mainFloorMat);
  mainFloor.rotation.x = -Math.PI / 2;
  mainFloor.position.set(92, -0.045, 52);
  mainFloor.receiveShadow = true;
  group.add(mainFloor);

  // 3. Sector-Specific Flush Metallic Floor Plating & Markings (Y = -0.036 .. -0.028)
  const addSectorPlate = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    colorHex: number,
    yLevel = -0.038,
    opacity = 0.45
  ) => {
    const w = x1 - x0;
    const d = z1 - z0;
    const geo = new THREE.PlaneGeometry(w, d);
    const mat = createStylizedMaterial('metal', {
      map: mainFloorTex,
      color: colorHex,
      metalness: 0.38,
      roughness: 0.42,
      transparent: opacity < 1,
      opacity,
    });
    geometries.push(geo);
    materials.push(mat);
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) * 0.5, yLevel, (z0 + z1) * 0.5);
    m.receiveShadow = true;
    group.add(m);
  };

  // Sector 1: Doca de Chegada hazard slate + landing stripes
  addSectorPlate(3.5, 3.5, 24.5, 100.5, 0x3b4859, -0.037, 0.52);
  // Sector 2: Setor de Montagem warm steel floor
  addSectorPlate(25.5, 3.5, 61.5, 32.5, 0x525d70, -0.037, 0.46);
  // Sector 3: Setor de Produção slate
  addSectorPlate(62.5, 3.5, 100.5, 32.5, 0x455366, -0.037, 0.48);
  // Sector 4: Setor de Energia cobalt-tinted deck
  addSectorPlate(101.5, 3.5, 136.5, 32.5, 0x264b73, -0.037, 0.5);
  // Sector 5: Setor de Reciclagem olive-green containment steel
  addSectorPlate(137.5, 3.5, 180.5, 34.5, 0x2a4f46, -0.037, 0.5);
  // Sector 6: Sala de Controle deep blue tech floor
  addSectorPlate(25.5, 33.5, 61.5, 70.5, 0x243b5c, -0.037, 0.52);
  // Sector 7: Laboratório de Protótipos clinical slate-violet deck
  addSectorPlate(101.5, 33.5, 131.5, 70.5, 0x3b335c, -0.037, 0.5);
  // Sector 9: Depósito de Peças ochre-steel floor
  addSectorPlate(25.5, 71.5, 61.5, 100.5, 0x4f463a, -0.037, 0.46);
  // Terminais I / II / III diagnostic bay floor
  addSectorPlate(62.5, 71.5, 131.5, 100.5, 0x2e2b4f, -0.037, 0.52);
  // Sector 10: Armazém Automatizado slate-amber
  addSectorPlate(132.5, 71.5, 180.5, 100.5, 0x484d59, -0.037, 0.48);

  // Hazard Stripe Texture for Dock Apron & Sector Thresholds
  const hazardTex = trackTex(
    createTexture(
      512,
      64,
      (ctx, w, h) => {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#f59e0b';
        for (let x = -h; x < w + h; x += 32) {
          ctx.beginPath();
          ctx.moveTo(x, h);
          ctx.lineTo(x + 16, h);
          ctx.lineTo(x + 16 + h, 0);
          ctx.lineTo(x + h, 0);
          ctx.closePath();
          ctx.fill();
        }
      },
      'story_hazard_strip_v1'
    )
  );
  hazardTex.repeat.set(6, 1);
  const hazardMat = createStylizedMaterial('matte', {
    map: hazardTex,
    roughness: 0.46,
    metalness: 0.25,
  });
  materials.push(hazardMat);

  const addHazardBand = (cx: number, cz: number, w: number, d: number) => {
    const geo = new THREE.PlaneGeometry(w, d);
    geometries.push(geo);
    const m = new THREE.Mesh(geo, hazardMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(cx, -0.031, cz);
    m.receiveShadow = true;
    group.add(m);
  };
  // Doca de Chegada landing apron border + dock spine
  addHazardBand(13.5, 44.2, 18, 0.72);
  addHazardBand(13.5, 59.8, 18, 0.72);
  addHazardBand(19, 19, 0.72, 24);
  addHazardBand(19, 85, 0.72, 24);
  // Threshold strips at main sector gates
  addHazardBand(25, 52, 1.4, 4.2);
  addHazardBand(62, 52, 1.4, 4.2);
  addHazardBand(101, 52, 1.4, 4.2);

  // Scrolling Floor Conveyor Track Decal in Setor de Produção
  const rollingConvTex = trackTex(
    createTexture(
      512,
      128,
      (ctx, w, h) => {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#1e293b';
        for (let x = 0; x < w; x += 32) {
          ctx.fillRect(x, 8, 16, h - 16);
        }
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(0, 0, w, 10);
        ctx.fillRect(0, h - 10, w, 10);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 4;
        for (let x = 24; x < w; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x - 10, h / 2 - 16);
          ctx.lineTo(x + 12, h / 2);
          ctx.lineTo(x - 10, h / 2 + 16);
          ctx.stroke();
        }
      },
      'story_floor_conv_v1'
    )
  );
  rollingConvTex.repeat.set(4, 1);
  const rollingConvMat = createStylizedMaterial('matte', {
    map: rollingConvTex,
    roughness: 0.55,
    metalness: 0.3,
  });
  materials.push(rollingConvMat);
  const convFloorGeo = new THREE.PlaneGeometry(16, 1.5);
  geometries.push(convFloorGeo);
  const convFloorStrip = new THREE.Mesh(convFloorGeo, rollingConvMat);
  convFloorStrip.rotation.x = -Math.PI / 2;
  convFloorStrip.position.set(72, -0.029, 17);
  group.add(convFloorStrip);

  // 4. Glowing Energy & Diagnostic Floor Conduits connecting sectors -> puzzle -> Arena
  const cyanConduitMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.68,
  });
  const violetConduitMat = new THREE.MeshBasicMaterial({
    color: 0xc084fc,
    transparent: true,
    opacity: 0.72,
  });
  materials.push(cyanConduitMat, violetConduitMat);

  const addFloorConduit = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    mat: THREE.MeshBasicMaterial,
    thickness = 0.24
  ) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.2) return;
    const geo = new THREE.PlaneGeometry(len, thickness);
    geometries.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -Math.atan2(dz, dx);
    m.position.set((x0 + x1) * 0.5, -0.026, (z0 + z1) * 0.5);
    group.add(m);
  };

  // Control Room -> Switches -> Subestação -> Dynamo III -> Arena Gate
  addFloorConduit(41, 41, 56, 38, cyanConduitMat, 0.2);
  addFloorConduit(41, 63, 56, 66, cyanConduitMat, 0.2);
  addFloorConduit(25, 52, 132, 52, cyanConduitMat, 0.28);
  // Energy Reactors -> Laboratório
  addFloorConduit(110, 13, 112, 52, cyanConduitMat, 0.24);
  addFloorConduit(129, 13, 121, 42, violetConduitMat, 0.22);
  // Terminais I -> II -> III -> Laboratório
  addFloorConduit(69, 94, 91, 91, violetConduitMat, 0.26);
  addFloorConduit(91, 91, 117, 94, violetConduitMat, 0.26);
  addFloorConduit(117, 94, 112, 52, violetConduitMat, 0.26);

  // 5. High Outer-Perimeter Exhaust Fans & Structural Roof Framing (Zero gameplay blocking)
  const fanRotors: THREE.Group[] = [];
  const fanHubGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.28, 12);
  const fanBladeGeo = new THREE.BoxGeometry(1.45, 0.08, 0.34);
  const fanRimGeo = new THREE.TorusGeometry(1.72, 0.14, 8, 24);
  geometries.push(fanHubGeo, fanBladeGeo, fanRimGeo);

  for (const [fx, fz, ry] of [
    [43, 2.2, 0],
    [82, 2.2, 0],
    [119, 2.2, 0],
    [159, 2.2, 0],
    [43, 101.8, Math.PI],
    [82, 101.8, Math.PI],
    [119, 101.8, Math.PI],
    [159, 101.8, Math.PI],
  ] as Array<[number, number, number]>) {
    const casing = new THREE.Mesh(fanRimGeo, skirtMat);
    casing.position.set(fx, 5.2, fz);
    casing.rotation.y = ry;
    group.add(casing);

    const rotor = new THREE.Group();
    rotor.position.set(fx, 5.2, fz);
    rotor.rotation.y = ry;
    const hub = new THREE.Mesh(fanHubGeo, amberVentMat);
    hub.rotation.x = Math.PI / 2;
    rotor.add(hub);
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(fanBladeGeo, skirtMat);
      blade.rotation.z = (b * Math.PI) / 4;
      rotor.add(blade);
    }
    group.add(rotor);
    fanRotors.push(rotor);
  }

  return {
    group,
    update: (deltaTime, time) => {
      rollingConvTex.offset.x = (rollingConvTex.offset.x - deltaTime * 0.65) % 1;
      cyanConduitMat.opacity = 0.56 + Math.sin(time * 2.8) * 0.16;
      violetConduitMat.opacity = 0.58 + Math.cos(time * 2.4) * 0.18;
      for (let i = 0; i < fanRotors.length; i++) {
        fanRotors[i].rotation.z += deltaTime * (i % 2 === 0 ? 3.2 : -2.8);
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

/**
 * FÁBRICA MECANIZADA (CYBER FACTORY)
 * Expansive industrial hall with steel walls, clean straight conveyor delivery lines from
 * wall doors directly to dedicated resting platforms with bumpers and beacon lights,
 * grounded support legs, realistic rolling vulcanized belt treads, and 4 corner robotic arms.
 */
export function createEnclosedFactoryBackground(
  group: THREE.Group,
  cols: number,
  rows: number,
  centerX: number,
  centerZ: number,
  options?: BackgroundBuildOptions
): ArenaBackgroundController {
  if (options?.isStoryOpenWorld) {
    return createStoryFactoryComplexBackground(group, cols, rows, centerX, centerZ);
  }

  const shadowsEnabled = options?.shadowsEnabled ?? true;
  const isDeathmatch = Boolean(options?.isDeathmatch);
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const halfW = cols / 2;
  const halfH = rows / 2;

  // ============================================================================
  // 1. EXPANDED FACTORY ROOM BOUNDARIES (12 METERS BEHIND ROBOTIC ARMS)
  // ============================================================================
  const wallDistX = halfW + 12.0;
  const wallDistZ = halfH + 12.0;
  const roomW = wallDistX * 2;
  const roomD = wallDistZ * 2;
  const wallH = 11.5;

  // Floor: Brushed slate-steel modular industrial floor panels matching a83946e4.png
  const floorTex = createTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#5a6678';
    ctx.fillRect(0, 0, w, h);

    // Subtle brushed steel panel tonal variation (2x2 slab grid per repeat)
    const panelTones = ['#5e6b7e', '#525e70', '#556274', '#616e82'];
    for (let py = 0; py < 2; py++) {
      for (let px = 0; px < 2; px++) {
        const bx = px * 256;
        const by = py * 256;
        const grad = ctx.createLinearGradient(bx, by, bx + 256, by + 256);
        grad.addColorStop(0, panelTones[py * 2 + px]);
        grad.addColorStop(1, '#485466');
        ctx.fillStyle = grad;
        ctx.fillRect(bx + 3, by + 3, 250, 250);

        // Bevel highlights on panel edges
        ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
        ctx.fillRect(bx + 4, by + 4, 248, 3);
        ctx.fillRect(bx + 4, by + 4, 3, 248);

        // Inner technical panel line
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx + 26, by + 26, 204, 204);
      }
    }

    // Crisp recessed expansion joints
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 5;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    // Fine brushed aluminum grain
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    for (let i = 0; i < 420; i++) {
      const rx = (i * 41) % w;
      const ry = (i * 79) % h;
      ctx.fillRect(rx, ry, 3, 1.5);
    }

    // Stainless anchor bolts at slab corners
    const drawBolt = (bx: number, by: number) => {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(bx, by, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(bx - 0.8, by - 0.8, 1.8, 0, Math.PI * 2);
      ctx.fill();
    };
    for (const qx of [0, 256]) {
      for (const qy of [0, 256]) {
        drawBolt(qx + 15, qy + 15);
        drawBolt(qx + 241, qy + 15);
        drawBolt(qx + 15, qy + 241);
        drawBolt(qx + 241, qy + 241);
      }
    }
  }, 'factory_floor_tex_v3');
  const floorRepX = Math.max(1, Math.round(roomW / 5.5));
  const floorRepY = Math.max(1, Math.round(roomD / 5.5));
  floorTex.repeat.set(floorRepX, floorRepY);

  const floorNormTex = createFactoryNormalMap(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#929292';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#242424';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
  }, 2.4, 'factory_floor_norm_v3');
  floorNormTex.repeat.set(floorRepX, floorRepY);

  const floorGeom = new THREE.PlaneGeometry(roomW + 8, roomD + 8);
  geometries.push(floorGeom);
  const floorMat = createStylizedMaterial('metal', {
    map: floorTex,
    normalMap: floorNormTex,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: 0xb6c5d8,
    metalness: 0.36,
    roughness: 0.38,
  });
  materials.push(floorMat);

  const floor = new THREE.Mesh(floorGeom, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(centerX, -0.05, centerZ);
  floor.receiveShadow = true;
  group.add(floor);

  // ============================================================================
  // 2. INDUSTRIAL MATERIALS & PERFORATED GUNMETAL FACTORY WALLS
  // ============================================================================
  const wallTex = createTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#131b27';
    ctx.fillRect(0, 0, w, h);

    // Subtle vertical structural ribs
    const ribWidth = 32;
    for (let x = 0; x < w; x += ribWidth) {
      ctx.fillStyle = '#1b2535';
      ctx.fillRect(x, 0, ribWidth * 0.42, h);
      ctx.fillStyle = '#0e1520';
      ctx.fillRect(x + ribWidth * 0.48, 0, ribWidth * 0.52, h);
    }

    // Fine perforated acoustic mesh holes across wall panels (matching a83946e4.png)
    ctx.fillStyle = '#05080d';
    for (let y = 10; y < h; y += 14) {
      for (let x = 8; x < w; x += 14) {
        ctx.beginPath();
        ctx.arc(x + ((y / 14) % 2) * 7, y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Horizontal & vertical recessed plate seams
    ctx.strokeStyle = '#080d16';
    ctx.lineWidth = 6;
    for (const sy of [128, 256, 384]) {
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
      ctx.stroke();
    }
    for (const sx of [128, 256, 384]) {
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
      ctx.stroke();
    }
  }, 'factory_wall_tex_v3');
  wallTex.repeat.set(4, 2);

  const wallNormTex = createFactoryNormalMap(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#888888';
    ctx.fillRect(0, 0, w, h);
    const ribWidth = 16;
    for (let x = 0; x < w; x += ribWidth) {
      ctx.fillStyle = '#bcbcbc';
      ctx.fillRect(x, 0, ribWidth * 0.42, h);
      ctx.fillStyle = '#505050';
      ctx.fillRect(x + ribWidth * 0.48, 0, ribWidth * 0.52, h);
    }
    ctx.fillStyle = '#181818';
    for (let y = 5; y < h; y += 7) {
      for (let x = 4; x < w; x += 7) {
        ctx.beginPath();
        ctx.arc(x + ((y / 7) % 2) * 3.5, y, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, 2.5, 'factory_wall_norm_v3');
  wallNormTex.repeat.set(4, 2);

  const wallSteelMat = createStylizedMaterial('metal', {
    map: wallTex,
    normalMap: wallNormTex,
    normalScale: new THREE.Vector2(0.88, 0.88),
    color: 0x3b4a5e,
    metalness: 0.68,
    roughness: 0.40,
  });
  materials.push(wallSteelMat);

  const girderSteelMat = createStylizedMaterial('metal', {
    color: 0x162030,
    metalness: 0.82,
    roughness: 0.30,
  });
  materials.push(girderSteelMat);

  const columnSteelMat = createStylizedMaterial('metal', {
    color: 0x222f42,
    metalness: 0.78,
    roughness: 0.32,
  });
  materials.push(columnSteelMat);

  const robotChassisMat = createStylizedMaterial('painted_armor', {
    color: 0xf7a400, // Rich industrial safety yellow-amber
    metalness: 0.42,
    roughness: 0.28,
  });
  materials.push(robotChassisMat);

  const robotJointMat = createStylizedMaterial('metal', {
    color: 0x273446,
    metalness: 0.86,
    roughness: 0.26,
  });
  materials.push(robotJointMat);

  const chromeRodMat = createStylizedMaterial('chrome_gold', {
    color: 0xdbe4ef,
    metalness: 0.92,
    roughness: 0.16,
  });
  materials.push(chromeRodMat);

  const rollerSteelMat = createStylizedMaterial('metal', {
    color: 0x9aa8ba,
    metalness: 0.86,
    roughness: 0.22,
  });
  materials.push(rollerSteelMat);

  const clawPincerMat = createStylizedMaterial('metal', {
    color: 0x141b26,
    metalness: 0.88,
    roughness: 0.24,
  });
  materials.push(clawPincerMat);

  const clawGripPadMat = createStylizedMaterial('matte', {
    color: 0xe59000,
    roughness: 0.72,
    metalness: 0.18,
  });
  materials.push(clawGripPadMat);

  const conveyorFrameMat = createStylizedMaterial('metal', {
    color: 0x182334,
    metalness: 0.84,
    roughness: 0.32,
  });
  materials.push(conveyorFrameMat);

  const legSteelMat = createStylizedMaterial('metal', {
    color: 0x101826,
    metalness: 0.86,
    roughness: 0.28,
  });
  materials.push(legSteelMat);

  const platformMat = createStylizedMaterial('metal', {
    color: 0x1b2638,
    metalness: 0.82,
    roughness: 0.32,
  });
  materials.push(platformMat);

  const platformTopMat = createStylizedMaterial('metal', {
    color: 0x2c3b4f,
    metalness: 0.68,
    roughness: 0.38,
  });
  materials.push(platformTopMat);

  const bumperRubberMat = createStylizedMaterial('matte', {
    color: 0x0b1018,
    roughness: 0.88,
    metalness: 0.12,
  });
  materials.push(bumperRubberMat);

  const beaconGreenMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  materials.push(beaconGreenMat);

  const doorShutterMat = createStylizedMaterial('metal', {
    color: 0x3b495e,
    metalness: 0.76,
    roughness: 0.36,
  });
  materials.push(doorShutterMat);

  const doorLightMat = createStylizedMaterial('gloss_candy', {
    color: 0xa5f3fc,
    emissive: 0x22d3ee,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });
  materials.push(doorLightMat);

  // CRATE CONVEYOR WARNING LIGHT MATERIALS (RED: Idle/Grabbed | GREEN: Upcoming/In-transit)
  const crateLightRedMat = createStylizedMaterial('gloss_candy', {
    color: 0xff2a3c,
    emissive: 0xff2a3c,
    emissiveIntensity: 2.8,
    roughness: 0.15,
    metalness: 0.1,
  });
  materials.push(crateLightRedMat);

  const crateLightCyanMat = createStylizedMaterial('gloss_candy', {
    color: 0x67e8f9,
    emissive: 0x22d3ee,
    emissiveIntensity: 2.4,
    roughness: 0.15,
    metalness: 0.1,
  });
  materials.push(crateLightCyanMat);

  const crateLightGreenMat = createStylizedMaterial('gloss_candy', {
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 2.8,
    roughness: 0.15,
    metalness: 0.1,
  });
  materials.push(crateLightGreenMat);

  const crateLightOffMat = createStylizedMaterial('matte', {
    color: 0x0f172a,
    roughness: 0.8,
    metalness: 0.2,
  });
  materials.push(crateLightOffMat);

  interface CrateConveyorIndicator {
    doorLight: THREE.Mesh | null;
    singleBeaconLens: THREE.Mesh | null;
  }
  const crateIndicators: CrateConveyorIndicator[] = [
    { doorLight: null, singleBeaconLens: null },
    { doorLight: null, singleBeaconLens: null },
    { doorLight: null, singleBeaconLens: null },
    { doorLight: null, singleBeaconLens: null },
  ];

  const setCrateConveyorLightState = (track: number, isGreen: boolean) => {
    const ind = crateIndicators[track];
    if (!ind) return;

    const idleBeaconMat = (track === 1 || track === 3) ? crateLightCyanMat : crateLightRedMat;
    const activeMat = isGreen ? crateLightGreenMat : crateLightRedMat;
    if (ind.doorLight) ind.doorLight.material = activeMat;
    if (ind.singleBeaconLens) ind.singleBeaconLens.material = isGreen ? crateLightGreenMat : idleBeaconMat;
  };

  // REALISTIC ROLLING CONVEYOR BELT TEXTURES (512x512 with distinct steel hinges, ribs & safety chevrons)
  // Each conveyor has its own texture so arrows and rolling motion move 100% towards its platform!
  const drawConveyorBeltPattern = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    direction: 'north' | 'south' | 'east' | 'west'
  ) => {
    // Heavy vulcanized industrial matte black rubber
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, w, h);

    const isVertical = direction === 'north' || direction === 'south';

    if (isVertical) {
      // 1. Regular corrugated rubber traction slats
      ctx.fillStyle = '#1e293b';
      for (let y = 0; y < h; y += 32) {
        ctx.fillRect(0, y, w, 16);
      }

      // 2. Heavy mechanical steel belt splice lacing hinges every 128px
      for (let y = 32; y < h; y += 128) {
        ctx.fillStyle = '#64748b';
        ctx.fillRect(0, y - 6, w, 12);
        // Steel rivets
        ctx.fillStyle = '#e2e8f0';
        for (let x = 16; x < w; x += 32) {
          ctx.beginPath();
          ctx.arc(x, y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. High-vis safety hash border stripes
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(0, 0, 16, h);
      ctx.fillRect(w - 16, 0, 16, h);
      ctx.fillStyle = '#090d16';
      for (let y = 0; y < h; y += 24) {
        ctx.fillRect(0, y, 16, 12);
        ctx.fillRect(w - 16, y, 16, 12);
      }

      // 4. Directional white center guidance arrows pointing strictly TOWARDS the resting platform
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 4;
      for (let y = 16; y < h; y += 64) {
        ctx.beginPath();
        if (direction === 'north') {
          // North belt runs from -Z to +Z (towards platform): arrow points down in canvas (+Z)
          ctx.moveTo(w / 2 - 16, y - 10);
          ctx.lineTo(w / 2, y + 10);
          ctx.lineTo(w / 2 + 16, y - 10);
        } else {
          // South belt runs from +Z to -Z (towards platform): arrow points up in canvas (-Z)
          ctx.moveTo(w / 2 - 16, y + 10);
          ctx.lineTo(w / 2, y - 10);
          ctx.lineTo(w / 2 + 16, y + 10);
        }
        ctx.stroke();
      }
    } else {
      // Horizontal belt
      ctx.fillStyle = '#1e293b';
      for (let x = 0; x < w; x += 32) {
        ctx.fillRect(x, 0, 16, h);
      }

      // Steel splice lacing hinges every 128px
      for (let x = 32; x < w; x += 128) {
        ctx.fillStyle = '#64748b';
        ctx.fillRect(x - 6, 0, 12, h);
        ctx.fillStyle = '#e2e8f0';
        for (let y = 16; y < h; y += 32) {
          ctx.beginPath();
          ctx.arc(x, y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // High-vis safety hash border stripes
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(0, 0, w, 16);
      ctx.fillRect(0, h - 16, w, 16);
      ctx.fillStyle = '#090d16';
      for (let x = 0; x < w; x += 24) {
        ctx.fillRect(x, 0, 12, 16);
        ctx.fillRect(x, h - 16, 12, 16);
      }

      // Directional white center guidance arrows pointing strictly TOWARDS the resting platform
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 4;
      for (let x = 16; x < w; x += 64) {
        ctx.beginPath();
        if (direction === 'west') {
          // West belt runs from -X to +X (towards platform): arrow points right in canvas (+X)
          ctx.moveTo(x - 10, h / 2 - 16);
          ctx.lineTo(x + 10, h / 2);
          ctx.lineTo(x - 10, h / 2 + 16);
        } else {
          // East belt runs from +X to -X (towards platform): arrow points left in canvas (-X)
          ctx.moveTo(x + 10, h / 2 - 16);
          ctx.lineTo(x - 10, h / 2);
          ctx.lineTo(x + 10, h / 2 + 16);
        }
        ctx.stroke();
      }
    }
  };

  const createBeltTexture = (direction: 'north' | 'south' | 'west' | 'east', repX = 1, repY = 1): THREE.Texture => {
    return bgCreateTexture(
      512,
      512,
      (ctx, w, h) => drawConveyorBeltPattern(ctx, w, h, direction),
      `factory_belt_${direction}_${repX}_${repY}`,
      { repeatX: repX, repeatY: repY }
    );
  };

  const rollingBeltTexNorth = createBeltTexture('north');
  const rollingBeltTexSouth = createBeltTexture('south');
  const rollingBeltTexWest = createBeltTexture('west');
  const rollingBeltTexEast = createBeltTexture('east');

  const beltMatNorth = createStylizedMaterial('matte', {
    map: rollingBeltTexNorth,
    roughness: 0.65,
    metalness: 0.3,
  });
  materials.push(beltMatNorth);

  const beltMatSouth = createStylizedMaterial('matte', {
    map: rollingBeltTexSouth,
    roughness: 0.65,
    metalness: 0.3,
  });
  materials.push(beltMatSouth);

  const beltMatWest = createStylizedMaterial('matte', {
    map: rollingBeltTexWest,
    roughness: 0.65,
    metalness: 0.3,
  });
  materials.push(beltMatWest);

  const beltMatEast = createStylizedMaterial('matte', {
    map: rollingBeltTexEast,
    roughness: 0.65,
    metalness: 0.3,
  });
  materials.push(beltMatEast);

  // DIRECTIONAL ITEM CONVEYOR BELT TEXTURES (cached 512x512 canvas with independent repeat/scroll)
  // Short segments (3.6m) and Long segments (11.7m)
  const texItemShortPlusZ = createBeltTexture('north', 1, 3.6 * 1.5);
  const matItemShortPlusZ = createStylizedMaterial('matte', { map: texItemShortPlusZ, roughness: 0.65, metalness: 0.3 });
  materials.push(matItemShortPlusZ);

  const texItemShortMinusZ = createBeltTexture('south', 1, 3.6 * 1.5);
  const matItemShortMinusZ = createStylizedMaterial('matte', { map: texItemShortMinusZ, roughness: 0.65, metalness: 0.3 });
  materials.push(matItemShortMinusZ);

  const texItemShortPlusX = createBeltTexture('east', 3.6 * 1.5, 1);
  const matItemShortPlusX = createStylizedMaterial('matte', { map: texItemShortPlusX, roughness: 0.65, metalness: 0.3 });
  materials.push(matItemShortPlusX);

  const texItemShortMinusX = createBeltTexture('west', 3.6 * 1.5, 1);
  const matItemShortMinusX = createStylizedMaterial('matte', { map: texItemShortMinusX, roughness: 0.65, metalness: 0.3 });
  materials.push(matItemShortMinusX);

  const texItemLongPlusZ = createBeltTexture('north', 1, 11.7 * 1.5);
  const matItemLongPlusZ = createStylizedMaterial('matte', { map: texItemLongPlusZ, roughness: 0.65, metalness: 0.3 });
  materials.push(matItemLongPlusZ);

  const texItemLongMinusZ = createBeltTexture('south', 1, 11.7 * 1.5);
  const matItemLongMinusZ = createStylizedMaterial('matte', { map: texItemLongMinusZ, roughness: 0.65, metalness: 0.3 });
  materials.push(matItemLongMinusZ);

  const texItemLongPlusX = createBeltTexture('east', 11.7 * 1.5, 1);
  const matItemLongPlusX = createStylizedMaterial('matte', { map: texItemLongPlusX, roughness: 0.65, metalness: 0.3 });
  materials.push(matItemLongPlusX);

  const texItemLongMinusX = createBeltTexture('west', 11.7 * 1.5, 1);
  const matItemLongMinusX = createStylizedMaterial('matte', { map: texItemLongMinusX, roughness: 0.65, metalness: 0.3 });
  materials.push(matItemLongMinusX);

  // Group for models that receive toon outlines
  const outlineGroup = new THREE.Group();

  // ============================================================================
  // 3. ENCLOSED FACTORY WALLS WITH DOORS 100% ALIGNED WITH FEEDER CONVEYORS
  // ============================================================================
  const wallGroup = new THREE.Group();

  interface DoubleDoor {
    leftPanel: THREE.Mesh;
    rightPanel: THREE.Mesh;
    halfWidth: number;
    openSpan: number;
    centerOffset: number;
  }

  const doorShutters: (DoubleDoor | undefined)[] = [];
  const itemDoorShutters: (DoubleDoor | undefined)[] = [];

  interface WallDoorSpec {
    offset: number;
    width: number;
    height: number;
    shutterType: 'crate' | 'item';
    shutterIdx: number;
  }

  const buildWallWithDoors = (
    w: number,
    x: number,
    z: number,
    rotY: number,
    doors: WallDoorSpec[]
  ) => {
    const wallPart = new THREE.Group();
    wallPart.position.set(x, 0, z);
    wallPart.rotation.y = rotY;

    // Sort doors from left to right along local X
    const sortedDoors = [...doors].sort((a, b) => a.offset - b.offset);

    let currentX = -w / 2;

    sortedDoors.forEach((door) => {
      const doorLeft = door.offset - door.width / 2;
      const doorRight = door.offset + door.width / 2;

      // 1. Solid wall segment up to this door
      const segWidth = doorLeft - currentX;
      if (segWidth > 0.05) {
        const segG = new THREE.BoxGeometry(segWidth, wallH, 0.8);
        geometries.push(segG);
        const segM = new THREE.Mesh(segG, wallSteelMat);
        segM.position.set(currentX + segWidth / 2, wallH / 2, 0);
        segM.castShadow = true;
        segM.receiveShadow = true;
        wallPart.add(segM);
      }

      // 2. Lintel above door (from door.height up to wallH)
      const lintelH = wallH - door.height;
      if (lintelH > 0.1) {
        const lintG = new THREE.BoxGeometry(door.width + 0.3, lintelH, 0.85);
        geometries.push(lintG);
        const lintM = new THREE.Mesh(lintG, wallSteelMat);
        lintM.position.set(door.offset, door.height + lintelH / 2, 0);
        lintM.castShadow = true;
        lintM.receiveShadow = true;
        wallPart.add(lintM);
      }

      // 3. Structural steel portal frame around door opening
      const postG = new THREE.BoxGeometry(0.28, door.height, 1.05);
      geometries.push(postG);
      const postL = new THREE.Mesh(postG, girderSteelMat);
      postL.position.set(door.offset - door.width / 2 + 0.14, door.height / 2, 0);
      postL.castShadow = true;
      postL.receiveShadow = true;
      wallPart.add(postL);

      const postR = new THREE.Mesh(postG, girderSteelMat);
      postR.position.set(door.offset + door.width / 2 - 0.14, door.height / 2, 0);
      postR.castShadow = true;
      postR.receiveShadow = true;
      wallPart.add(postR);

      // Top portal header trim
      const frameG = new THREE.BoxGeometry(door.width + 0.5, 0.38, 1.15);
      geometries.push(frameG);
      const frameM = new THREE.Mesh(frameG, girderSteelMat);
      frameM.position.set(door.offset, door.height - 0.1, 0);
      frameM.castShadow = true;
      wallPart.add(frameM);

      // 4. Horizontal Double Sliding Doors ("porta dupla que se abre na horizontal")
      const panelW = (door.width - 0.1) / 2;
      const panelH = door.height - 0.15;
      const panelG = new THREE.BoxGeometry(panelW, panelH, 0.16);
      geometries.push(panelG);

      const panelL = new THREE.Mesh(panelG, doorShutterMat);
      const closedPosL = door.offset - panelW / 2;
      panelL.position.set(closedPosL, panelH / 2, 0.05);
      panelL.receiveShadow = true;
      wallPart.add(panelL);

      const panelR = new THREE.Mesh(panelG, doorShutterMat);
      const closedPosR = door.offset + panelW / 2;
      panelR.position.set(closedPosR, panelH / 2, 0.05);
      panelR.receiveShadow = true;
      wallPart.add(panelR);

      const doubleDoorObj: DoubleDoor = {
        leftPanel: panelL,
        rightPanel: panelR,
        halfWidth: panelW / 2,
        openSpan: panelW + 0.1,
        centerOffset: door.offset,
      };

      if (door.shutterType === 'crate') {
        doorShutters[door.shutterIdx] = doubleDoorObj;
      } else {
        itemDoorShutters[door.shutterIdx] = doubleDoorObj;
      }

      // 5. Sleek beveled status indicator light fixture above door (facing into room)
      const isCrate = door.shutterType === 'crate';
      if (isCrate) {
        const housingG = new THREE.BoxGeometry(2.4, 0.72, 0.32);
        geometries.push(housingG);
        const housingM = new THREE.Mesh(housingG, girderSteelMat);
        housingM.position.set(door.offset, door.height + 0.52, 0.48);
        housingM.castShadow = true;
        wallPart.add(housingM);

        const borderG = new THREE.BoxGeometry(2.54, 0.84, 0.14);
        geometries.push(borderG);
        const borderM = new THREE.Mesh(borderG, robotChassisMat);
        borderM.position.set(door.offset, door.height + 0.52, 0.36);
        wallPart.add(borderM);

        const lightG = new THREE.BoxGeometry(2.18, 0.52, 0.12);
        geometries.push(lightG);
        const lightM = new THREE.Mesh(lightG, crateLightRedMat);
        lightM.position.set(door.offset, door.height + 0.52, 0.64);
        wallPart.add(lightM);

        crateIndicators[door.shutterIdx].doorLight = lightM;
      } else {
        const bezelG = new THREE.BoxGeometry(1.02, 0.28, 0.18);
        geometries.push(bezelG);
        const bezelM = new THREE.Mesh(bezelG, girderSteelMat);
        bezelM.position.set(door.offset, door.height + 0.22, 0.45);
        wallPart.add(bezelM);

        const lightG = new THREE.BoxGeometry(0.84, 0.15, 0.14);
        geometries.push(lightG);
        const lightM = new THREE.Mesh(lightG, doorLightMat);
        lightM.position.set(door.offset, door.height + 0.22, 0.50);
        wallPart.add(lightM);
      }

      // 6. Dark recessed tunnel backing inside the wall aperture
      const darkBackG = new THREE.BoxGeometry(door.width - 0.2, door.height, 1.8);
      geometries.push(darkBackG);
      const darkBackM = new THREE.Mesh(darkBackG, legSteelMat);
      darkBackM.position.set(door.offset, door.height / 2, -1.0);
      wallPart.add(darkBackM);

      currentX = doorRight;
    });

    // Final wall segment to the end
    const lastSegWidth = w / 2 - currentX;
    if (lastSegWidth > 0.05) {
      const segG = new THREE.BoxGeometry(lastSegWidth, wallH, 0.8);
      geometries.push(segG);
      const segM = new THREE.Mesh(segG, wallSteelMat);
      segM.position.set(currentX + lastSegWidth / 2, wallH / 2, 0);
      segM.castShadow = true;
      segM.receiveShadow = true;
      wallPart.add(segM);
    }

    // Top continuous reinforcement girder + industrial molding along the whole wall
    const topGirderG = new THREE.BoxGeometry(w, 0.72, 1.18);
    geometries.push(topGirderG);
    const topGirder = new THREE.Mesh(topGirderG, girderSteelMat);
    topGirder.position.set(0, wallH - 0.35, 0);
    topGirder.castShadow = true;
    wallPart.add(topGirder);

    const midTrimG = new THREE.BoxGeometry(w, 0.18, 0.92);
    geometries.push(midTrimG);
    const midTrim = new THREE.Mesh(midTrimG, girderSteelMat);
    midTrim.position.set(0, wallH * 0.52, 0);
    wallPart.add(midTrim);

    wallGroup.add(wallPart);
  };

  // Shared column geometries across all 24 columns for crisp architectural depth
  const colBaseG = new THREE.BoxGeometry(1.42, 0.45, 1.42);
  const colShaftG = new THREE.BoxGeometry(0.96, wallH - 0.7, 0.96);
  const colFlangeG = new THREE.BoxGeometry(0.76, wallH - 1.2, 0.16);
  const colCapG = new THREE.BoxGeometry(1.52, 0.65, 1.52);
  const colBraceG = new THREE.BoxGeometry(0.24, 1.35, 0.96);
  const colStripeG = new THREE.BoxGeometry(1.02, 0.38, 1.02);
  const colLedHousingG = new THREE.BoxGeometry(0.32, 2.48, 0.16);
  const colLedBarG = new THREE.BoxGeometry(0.18, 2.22, 0.14);
  const colLedMat = createStylizedMaterial('gloss_candy', {
    color: 0xdcfaff,
    emissive: 0x00e5ff,
    emissiveIntensity: 2.6,
    roughness: 0.15,
  });
  const colAmberFixtureG = new THREE.BoxGeometry(0.22, 0.85, 0.12);
  const colAmberMat = createStylizedMaterial('gloss_candy', {
    color: 0xffedd5,
    emissive: 0xff8c00,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  materials.push(colLedMat, colAmberMat);
  geometries.push(colBaseG, colShaftG, colFlangeG, colCapG, colBraceG, colStripeG, colLedHousingG, colLedBarG, colAmberFixtureG);

  // Helper to build sculpted 3D industrial buttress columns + glowing cyan/amber fixtures
  const buildWallColumn = (x: number, z: number, rotY: number = 0, isCorner = false) => {
    const colGroup = new THREE.Group();
    colGroup.position.set(x, 0, z);
    colGroup.rotation.y = rotY;

    const baseM = new THREE.Mesh(colBaseG, girderSteelMat);
    baseM.position.y = 0.225;
    baseM.castShadow = true;
    baseM.receiveShadow = true;
    colGroup.add(baseM);

    const shaftM = new THREE.Mesh(colShaftG, columnSteelMat);
    shaftM.position.y = 0.4 + (wallH - 0.7) / 2;
    shaftM.castShadow = true;
    shaftM.receiveShadow = true;
    colGroup.add(shaftM);

    const flangeM = new THREE.Mesh(colFlangeG, girderSteelMat);
    flangeM.position.set(0, wallH / 2, 0.44);
    colGroup.add(flangeM);

    const ledHousingM = new THREE.Mesh(colLedHousingG, girderSteelMat);
    ledHousingM.position.set(0, 4.4, 0.50);
    colGroup.add(ledHousingM);

    // Crisp vertical glowing cyan LED wall fixture matching a83946e4.png
    const ledM = new THREE.Mesh(colLedBarG, colLedMat);
    ledM.position.set(0, 4.4, 0.56);
    colGroup.add(ledM);

    if (isCorner) {
      // Warm amber lower industrial corner light accent matching a83946e4.png corners
      const ambM = new THREE.Mesh(colAmberFixtureG, colAmberMat);
      ambM.position.set(0, 1.45, 0.56);
      colGroup.add(ambM);
    }

    const capM = new THREE.Mesh(colCapG, girderSteelMat);
    capM.position.y = wallH - 0.32;
    colGroup.add(capM);

    const braceM = new THREE.Mesh(colBraceG, girderSteelMat);
    braceM.position.set(0, wallH - 1.05, 0.48);
    braceM.rotation.x = Math.PI / 4;
    colGroup.add(braceM);

    const stripeM = new THREE.Mesh(colStripeG, robotChassisMat);
    stripeM.position.y = 0.64;
    colGroup.add(stripeM);

    colGroup.matrixAutoUpdate = false;
    colGroup.updateMatrix();
    wallGroup.add(colGroup);
  };

  // Positioning conveyor lines straight toward the corner platforms
  const feederNorthX = centerX - halfW + 0.6;
  const feederSouthX = centerX + halfW - 0.6;
  const feederWestZ = centerZ + halfH - 0.6;
  const feederEastZ = centerZ - halfH + 0.6;

  // 1. North Wall (rotY = 0): Crate Door + 2 Item Doors
  buildWallWithDoors(roomW, centerX, centerZ - wallDistZ, 0, [
    { offset: feederNorthX - centerX, width: 2.4, height: 3.4, shutterType: 'crate', shutterIdx: 0 },
    { offset: 1.0, width: 2.0, height: 3.0, shutterType: 'item', shutterIdx: 0 },
    { offset: 11.5, width: 2.0, height: 3.0, shutterType: 'item', shutterIdx: 1 },
  ]);

  // 2. South Wall (rotY = PI): Crate Door + 2 Item Doors
  buildWallWithDoors(roomW, centerX, centerZ + wallDistZ, Math.PI, [
    { offset: -(feederSouthX - centerX), width: 2.4, height: 3.4, shutterType: 'crate', shutterIdx: 2 },
    { offset: 1.0, width: 2.0, height: 3.0, shutterType: 'item', shutterIdx: 6 },
    { offset: 11.5, width: 2.0, height: 3.0, shutterType: 'item', shutterIdx: 7 },
  ]);

  // 3. West Wall (rotY = PI/2): Crate Door + 2 Item Doors
  buildWallWithDoors(roomD, centerX - wallDistX, centerZ, Math.PI / 2, [
    { offset: centerZ - feederWestZ, width: 2.4, height: 3.4, shutterType: 'crate', shutterIdx: 3 },
    { offset: 1.0, width: 2.0, height: 3.0, shutterType: 'item', shutterIdx: 3 },
    { offset: 11.5, width: 2.0, height: 3.0, shutterType: 'item', shutterIdx: 2 },
  ]);

  // 4. East Wall (rotY = -PI/2): Crate Door + 2 Item Doors
  buildWallWithDoors(roomD, centerX + wallDistX, centerZ, -Math.PI / 2, [
    { offset: feederEastZ - centerZ, width: 2.4, height: 3.4, shutterType: 'crate', shutterIdx: 1 },
    { offset: 1.0, width: 2.0, height: 3.0, shutterType: 'item', shutterIdx: 4 },
    { offset: 11.5, width: 2.0, height: 3.0, shutterType: 'item', shutterIdx: 5 },
  ]);

  // 5. 3D STRUCTURAL COLUMNS HOLDING THE CEILING ALONG WALLS & CORNERS
  const colDistX = wallDistX - 0.45;
  const colDistZ = wallDistZ - 0.45;

  buildWallColumn(centerX - colDistX, centerZ - colDistZ, Math.PI / 4, true);
  buildWallColumn(centerX + colDistX, centerZ - colDistZ, -Math.PI / 4, true);
  buildWallColumn(centerX - colDistX, centerZ + colDistZ, (3 * Math.PI) / 4, true);
  buildWallColumn(centerX + colDistX, centerZ + colDistZ, -(3 * Math.PI) / 4, true);

  buildWallColumn(centerX - (wallDistX - 3.5), centerZ - colDistZ, 0);
  buildWallColumn(centerX - (wallDistX - 9.5), centerZ - colDistZ, 0);
  buildWallColumn(centerX - 2.2, centerZ - colDistZ, 0);
  buildWallColumn(centerX + 6.2, centerZ - colDistZ, 0);
  buildWallColumn(centerX + (wallDistX - 3.5), centerZ - colDistZ, 0);

  buildWallColumn(centerX + (wallDistX - 3.5), centerZ + colDistZ, Math.PI);
  buildWallColumn(centerX + (wallDistX - 9.5), centerZ + colDistZ, Math.PI);
  buildWallColumn(centerX + 2.2, centerZ + colDistZ, Math.PI);
  buildWallColumn(centerX - 6.2, centerZ + colDistZ, Math.PI);
  buildWallColumn(centerX - (wallDistX - 3.5), centerZ + colDistZ, Math.PI);

  buildWallColumn(centerX - colDistX, centerZ - (wallDistZ - 3.5), Math.PI / 2);
  buildWallColumn(centerX - colDistX, centerZ - (wallDistZ - 9.5), Math.PI / 2);
  buildWallColumn(centerX - colDistX, centerZ - 2.2, Math.PI / 2);
  buildWallColumn(centerX - colDistX, centerZ + 6.2, Math.PI / 2);
  buildWallColumn(centerX - colDistX, centerZ + (wallDistZ - 3.5), Math.PI / 2);

  buildWallColumn(centerX + colDistX, centerZ + (wallDistZ - 3.5), -Math.PI / 2);
  buildWallColumn(centerX + colDistX, centerZ + (wallDistZ - 9.5), -Math.PI / 2);
  buildWallColumn(centerX + colDistX, centerZ + 2.2, -Math.PI / 2);
  buildWallColumn(centerX + colDistX, centerZ - 6.2, -Math.PI / 2);
  buildWallColumn(centerX + colDistX, centerZ - (wallDistZ - 3.5), -Math.PI / 2);

  // 5B. FLOOR DETAILS FROM a83946e4.png:
  // PBR diagonal hazard borders, beveled recessed cyan floor light strips with radial light pools,
  // warm amber corner floor reflections, and 3D recessed slatted steel drainage grates
  const hazardTex = createTexture(512, 64, (ctx, w, h) => {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f59e0b';
    for (let x = -h; x < w + h; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + 16, h);
      ctx.lineTo(x + 16 + h, 0);
      ctx.lineTo(x + h, 0);
      ctx.closePath();
      ctx.fill();
    }
  }, 'factory_hazard_strip_v3');
  hazardTex.repeat.set(8, 1);
  const hazardMat = createStylizedMaterial('matte', {
    map: hazardTex,
    roughness: 0.46,
    metalness: 0.25,
  });
  const floorLedGlowMat = createStylizedMaterial('gloss_candy', {
    color: 0xecfeff,
    emissive: 0x38e8ff,
    emissiveIntensity: 2.8,
    roughness: 0.15,
  });

  // Soft additive radial glow halo textures for cyan floor pools & warm amber corner glows
  const cyanFloorHaloTex = createTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w * 0.48);
    g.addColorStop(0, 'rgba(103, 232, 249, 0.55)');
    g.addColorStop(0.45, 'rgba(6, 182, 212, 0.24)');
    g.addColorStop(1, 'rgba(6, 182, 212, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, 'factory_cyan_halo_v1');

  const amberFloorHaloTex = createTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w * 0.48);
    g.addColorStop(0, 'rgba(251, 146, 60, 0.48)');
    g.addColorStop(0.5, 'rgba(245, 158, 11, 0.20)');
    g.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, 'factory_amber_halo_v1');

  const cyanHaloMat = new THREE.MeshBasicMaterial({
    map: cyanFloorHaloTex,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const amberHaloMat = new THREE.MeshBasicMaterial({
    map: amberFloorHaloTex,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  materials.push(hazardMat, floorLedGlowMat, cyanHaloMat, amberHaloMat);

  const hazNorth = new THREE.Mesh(new THREE.PlaneGeometry(roomW - 3.5, 0.72), hazardMat);
  geometries.push(hazNorth.geometry);
  hazNorth.rotation.x = -Math.PI / 2;
  hazNorth.position.set(centerX, -0.042, centerZ - wallDistZ + 1.15);
  hazNorth.receiveShadow = true;
  wallGroup.add(hazNorth);

  const hazSouth = new THREE.Mesh(hazNorth.geometry, hazardMat);
  hazSouth.rotation.x = -Math.PI / 2;
  hazSouth.position.set(centerX, -0.042, centerZ + wallDistZ - 1.15);
  hazSouth.receiveShadow = true;
  wallGroup.add(hazSouth);

  const hazWest = new THREE.Mesh(new THREE.PlaneGeometry(0.72, roomD - 3.5), hazardMat);
  geometries.push(hazWest.geometry);
  hazWest.rotation.x = -Math.PI / 2;
  hazWest.position.set(centerX - wallDistX + 1.15, -0.042, centerZ);
  hazWest.receiveShadow = true;
  wallGroup.add(hazWest);

  const hazEast = new THREE.Mesh(hazWest.geometry, hazardMat);
  hazEast.rotation.x = -Math.PI / 2;
  hazEast.position.set(centerX + wallDistX - 1.15, -0.042, centerZ);
  hazEast.receiveShadow = true;
  wallGroup.add(hazEast);

  // Warm amber corner bay floor glow pools (matching a83946e4.png perimeter corners)
  const cornerGlowGeom = new THREE.PlaneGeometry(6.5, 6.5);
  geometries.push(cornerGlowGeom);
  for (const [cxOff, czOff] of [
    [-colDistX + 1.4, -colDistZ + 1.4],
    [colDistX - 1.4, -colDistZ + 1.4],
    [-colDistX + 1.4, colDistZ - 1.4],
    [colDistX - 1.4, colDistZ - 1.4],
  ]) {
    const cg = new THREE.Mesh(cornerGlowGeom, amberHaloMat);
    cg.rotation.x = -Math.PI / 2;
    cg.position.set(centerX + cxOff, -0.036, centerZ + czOff);
    wallGroup.add(cg);
  }

  // Flush linear cyan/white LED floor light strips inside beveled dark steel bezels + cyan halos
  const floorLightBezelG = new THREE.BoxGeometry(1.92, 0.03, 0.36);
  const floorLightStripG = new THREE.BoxGeometry(1.68, 0.038, 0.20);
  const floorHaloGeom = new THREE.PlaneGeometry(4.2, 2.5);
  geometries.push(floorLightBezelG, floorLightStripG, floorHaloGeom);
  const floorLightSpots: Array<[number, number, number]> = [
    [centerX - 3.2, centerZ + halfH + 2.4, 0],
    [centerX + 3.2, centerZ + halfH + 2.4, 0],
    [centerX - halfW - 6.8, centerZ + 1.8, Math.PI / 2],
    [centerX - halfW - 6.8, centerZ - 4.2, Math.PI / 2],
    [centerX + halfW + 6.8, centerZ - 2.4, Math.PI / 2],
    [centerX + halfW + 6.8, centerZ + 4.4, Math.PI / 2],
  ];
  for (const [fx, fz, fyaw] of floorLightSpots) {
    const fBez = new THREE.Mesh(floorLightBezelG, girderSteelMat);
    fBez.position.set(fx, -0.042, fz);
    fBez.rotation.y = fyaw;
    wallGroup.add(fBez);

    const fl = new THREE.Mesh(floorLightStripG, floorLedGlowMat);
    fl.position.set(fx, -0.038, fz);
    fl.rotation.y = fyaw;
    wallGroup.add(fl);

    const halo = new THREE.Mesh(floorHaloGeom, cyanHaloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.rotation.z = fyaw;
    halo.position.set(fx, -0.034, fz);
    wallGroup.add(halo);
  }

  // 3D Recessed square drainage grates on open factory floor tiles (matching a83946e4.png)
  const gratePitG = new THREE.BoxGeometry(1.48, 0.022, 1.48);
  const grateFrameSideG = new THREE.BoxGeometry(1.68, 0.046, 0.14);
  const grateSlotG = new THREE.BoxGeometry(1.42, 0.038, 0.11);
  const grateCrossG = new THREE.BoxGeometry(0.10, 0.036, 1.42);
  geometries.push(gratePitG, grateFrameSideG, grateSlotG, grateCrossG);
  const grateCoords: Array<[number, number]> = [
    [centerX - halfW - 4.6, centerZ - 2.6],
    [centerX - halfW - 4.6, centerZ + 4.8],
    [centerX + halfW + 4.6, centerZ - 3.8],
    [centerX + halfW + 4.6, centerZ + 3.4],
  ];
  for (const [gx, gz] of grateCoords) {
    const gGrp = new THREE.Group();
    gGrp.position.set(gx, -0.042, gz);
    const pit = new THREE.Mesh(gratePitG, bumperRubberMat);
    pit.receiveShadow = true;
    gGrp.add(pit);

    for (const s of [-1, 1]) {
      const fH = new THREE.Mesh(grateFrameSideG, girderSteelMat);
      fH.position.set(0, 0.008, s * 0.77);
      fH.receiveShadow = true;
      gGrp.add(fH);

      const fV = new THREE.Mesh(grateFrameSideG, girderSteelMat);
      fV.rotation.y = Math.PI / 2;
      fV.position.set(s * 0.77, 0.008, 0);
      fV.receiveShadow = true;
      gGrp.add(fV);
    }

    for (let s = -2; s <= 2; s++) {
      const bar = new THREE.Mesh(grateSlotG, columnSteelMat);
      bar.position.set(0, 0.010, s * 0.24);
      bar.receiveShadow = true;
      gGrp.add(bar);
    }
    for (const cx of [-0.36, 0.36]) {
      const cbar = new THREE.Mesh(grateCrossG, columnSteelMat);
      cbar.position.set(cx, 0.009, 0);
      cbar.receiveShadow = true;
      gGrp.add(cbar);
    }
    wallGroup.add(gGrp);
  }

  wallGroup.matrixAutoUpdate = false;
  wallGroup.updateMatrix();
  group.add(wallGroup);

  // ============================================================================
  // 4. CLEAN CONVEYOR DELIVERY LINES WITH GROUNDED LEGS (NO FAN ROLLERS)
  // Each conveyor runs straight from a wall door directly to a Resting Platform!
  // ============================================================================
  const convHeight = 0.55;
  const convWidth = 1.4;

  const platformNorthZ = centerZ - halfH - 1.8;
  const platformSouthZ = centerZ + halfH + 1.8;
  const platformWestX = centerX - halfW - 1.8;
  const platformEastX = centerX + halfW + 1.8;

  // Shared geometry cache for conveyor legs to minimize WebGL allocations
  const legGeomCache = new Map<string, THREE.BoxGeometry>();
  const getLegGeom = (w: number, h: number, d: number) => {
    const key = `${w.toFixed(2)}_${h.toFixed(2)}_${d.toFixed(2)}`;
    let g = legGeomCache.get(key);
    if (!g) {
      g = new THREE.BoxGeometry(w, h, d);
      geometries.push(g);
      legGeomCache.set(key, g);
    }
    return g;
  };

  // Helper to build industrial structural support legs/feet
  const addConveyorLegs = (parent: THREE.Group, length: number, isHorizontal: boolean, totalHeight: number = convHeight) => {
    const spacing = 2.4;
    const count = Math.max(2, Math.floor(length / spacing));
    const step = length / count;

    const postG = getLegGeom(0.12, totalHeight, 0.12);
    const footG = getLegGeom(0.28, 0.05, 0.28);
    const braceW = isHorizontal ? 0.08 : convWidth - 0.16;
    const braceD = isHorizontal ? convWidth - 0.16 : 0.08;
    const braceG = getLegGeom(braceW, 0.08, braceD);

    for (let i = 0; i <= count; i++) {
      const posAlong = -length / 2 + i * step;

      for (let side = -1; side <= 1; side += 2) {
        const sideOffset = side * (convWidth / 2 - 0.08);

        const post = new THREE.Mesh(postG, legSteelMat);
        if (isHorizontal) {
          post.position.set(posAlong, totalHeight / 2, sideOffset);
        } else {
          post.position.set(sideOffset, totalHeight / 2, posAlong);
        }
        post.castShadow = true;
        post.receiveShadow = true;
        post.matrixAutoUpdate = false;
        post.updateMatrix();
        parent.add(post);

        const foot = new THREE.Mesh(footG, robotJointMat);
        if (isHorizontal) {
          foot.position.set(posAlong, 0.025, sideOffset);
        } else {
          foot.position.set(sideOffset, 0.025, posAlong);
        }
        foot.castShadow = false;
        foot.receiveShadow = true;
        foot.matrixAutoUpdate = false;
        foot.updateMatrix();
        parent.add(foot);
      }

      const brace = new THREE.Mesh(braceG, legSteelMat);
      if (isHorizontal) {
        brace.position.set(posAlong, totalHeight * 0.45, 0);
      } else {
        brace.position.set(0, totalHeight * 0.45, posAlong);
      }
      brace.castShadow = true;
      brace.receiveShadow = true;
      brace.matrixAutoUpdate = false;
      brace.updateMatrix();
      parent.add(brace);
    }
  };

  // Helper to populate 3D metallic cylindrical rollers along a conveyor bed
  const rollerGeomCache = new Map<string, THREE.CylinderGeometry>();
  const getRollerGeom = (rollerLen: number, radius = 0.052) => {
    const key = `${rollerLen.toFixed(2)}_${radius.toFixed(3)}`;
    let g = rollerGeomCache.get(key);
    if (!g) {
      g = new THREE.CylinderGeometry(radius, radius, rollerLen, 10);
      geometries.push(g);
      rollerGeomCache.set(key, g);
    }
    return g;
  };

  const addConveyorRollers = (
    parent: THREE.Group,
    length: number,
    width: number,
    isAlongX: boolean,
    surfaceY: number
  ) => {
    const rollerSpan = Math.max(0.4, width - 0.22);
    const rollerG = getRollerGeom(rollerSpan, 0.048);
    const spacing = 0.34;
    const count = Math.max(2, Math.floor((length - 0.3) / spacing));
    const startOffset = -((count - 1) * spacing) / 2;

    for (let i = 0; i < count; i++) {
      const along = startOffset + i * spacing;
      const roller = new THREE.Mesh(rollerG, rollerSteelMat);
      if (isAlongX) {
        roller.rotation.x = Math.PI / 2;
        roller.position.set(along, surfaceY, 0);
      } else {
        roller.rotation.z = Math.PI / 2;
        roller.position.set(0, surfaceY, along);
      }
      roller.castShadow = false;
      roller.receiveShadow = true;
      roller.matrixAutoUpdate = false;
      roller.updateMatrix();
      parent.add(roller);
    }
  };

  // Helper to build sleek golden-yellow safety guard rail with dark lower skirt
  const addContouredGuardRail = (
    parent: THREE.Group,
    len: number,
    isAlongX: boolean,
    offsetSign: number,
    offsetDist: number,
    baseH: number
  ) => {
    const skirtG = new THREE.BoxGeometry(isAlongX ? len : 0.11, 0.14, isAlongX ? 0.11 : len);
    const railTopG = new THREE.BoxGeometry(isAlongX ? len : 0.095, 0.11, isAlongX ? 0.095 : len);
    geometries.push(skirtG, railTopG);

    const skirt = new THREE.Mesh(skirtG, conveyorFrameMat);
    const topRail = new THREE.Mesh(railTopG, robotChassisMat);
    if (isAlongX) {
      skirt.position.set(0, baseH - 0.02, offsetSign * offsetDist);
      topRail.position.set(0, baseH + 0.10, offsetSign * offsetDist);
    } else {
      skirt.position.set(offsetSign * offsetDist, baseH - 0.02, 0);
      topRail.position.set(offsetSign * offsetDist, baseH + 0.10, 0);
    }
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    topRail.castShadow = true;
    topRail.receiveShadow = true;
    parent.add(skirt, topRail);
  };

  const buildStraightConveyor = (
    length: number,
    direction: 'north' | 'south' | 'east' | 'west'
  ) => {
    const isHorizontal = direction === 'east' || direction === 'west';
    const cGroup = new THREE.Group();

    // 1. Heavy steel under-bed chassis
    const bedW = isHorizontal ? length : convWidth;
    const bedD = isHorizontal ? convWidth : length;
    const bedG = new THREE.BoxGeometry(bedW, 0.16, bedD);
    geometries.push(bedG);
    const bed = new THREE.Mesh(bedG, conveyorFrameMat);
    bed.position.y = convHeight - 0.09;
    bed.castShadow = true;
    bed.receiveShadow = true;
    cGroup.add(bed);

    // 2. Continuous moving dark belt runner slightly recessed beneath 3D metallic rollers
    const beltG = new THREE.BoxGeometry(
      isHorizontal ? length : convWidth - 0.22,
      0.036,
      isHorizontal ? convWidth - 0.22 : length
    );
    geometries.push(beltG);

    let mat = beltMatNorth;
    if (direction === 'south') {
      mat = beltMatSouth;
      rollingBeltTexSouth.repeat.set(1, length * 1.5);
    } else if (direction === 'west') {
      mat = beltMatWest;
      rollingBeltTexWest.repeat.set(length * 1.5, 1);
    } else if (direction === 'east') {
      mat = beltMatEast;
      rollingBeltTexEast.repeat.set(length * 1.5, 1);
    } else {
      rollingBeltTexNorth.repeat.set(1, length * 1.5);
    }

    const belt = new THREE.Mesh(beltG, mat);
    belt.position.y = convHeight - 0.002;
    belt.receiveShadow = true;
    cGroup.add(belt);

    // 3. 3D cylindrical steel rollers resting neatly inside the conveyor track
    addConveyorRollers(cGroup, length, convWidth, isHorizontal, convHeight + 0.034);

    // 4. Contoured golden-yellow safety guard rails + dark structural skirts
    for (let side = -1; side <= 1; side += 2) {
      addContouredGuardRail(cGroup, length, isHorizontal, side, convWidth / 2 - 0.045, convHeight);
    }

    // 5. Grounded support legs bolted to the floor
    addConveyorLegs(cGroup, length, isHorizontal);

    return cGroup;
  };

  // Build the 4 straight delivery conveyors running from wall doors to platforms
  const feederNorthLen = Math.abs(platformNorthZ - (centerZ - wallDistZ)) - 0.8;
  const convNorth = buildStraightConveyor(feederNorthLen, 'north');
  convNorth.position.set(feederNorthX, 0, centerZ - wallDistZ + feederNorthLen / 2);
  outlineGroup.add(convNorth);

  const feederSouthLen = Math.abs(centerZ + wallDistZ - platformSouthZ) - 0.8;
  const convSouth = buildStraightConveyor(feederSouthLen, 'south');
  convSouth.position.set(feederSouthX, 0, centerZ + wallDistZ - feederSouthLen / 2);
  outlineGroup.add(convSouth);

  const feederWestLen = Math.abs(platformWestX - (centerX - wallDistX)) - 0.8;
  const convWest = buildStraightConveyor(feederWestLen, 'west');
  convWest.position.set(centerX - wallDistX + feederWestLen / 2, 0, feederWestZ);
  outlineGroup.add(convWest);

  const feederEastLen = Math.abs(centerX + wallDistX - platformEastX) - 0.8;
  const convEast = buildStraightConveyor(feederEastLen, 'east');
  convEast.position.set(centerX + wallDistX - feederEastLen / 2, 0, feederEastZ);
  outlineGroup.add(convEast);

  // ============================================================================
  // 4B. 3-TIER CASCADING ITEM FEEDER CONVEYORS (YELLOW LINES & RED MARKS)
  // Schema:
  // 1. Saída da esteira da parede (Door 1 on wall -> Upper Conveyor Segment 1)
  // 2. Queda do item em outra esteira (Parabolic drop at Gap 1 -> Middle Conveyor Segment 2)
  // 3. Queda do item para a esteira que entra na parede (Parabolic drop at Gap 2 -> Lower Conveyor Segment 3 -> Door 2 on wall)
  // "Ajuste para que a esteira maior (a da frente) esteja perfeitamente na frente e com as pontas alinhadas com as extremidades das esteiras menores."
  // ============================================================================
  const buildItemConveyor = (
    length: number,
    isAlongX: boolean,
    mat: THREE.Material,
    yElevation = 0,
    isFrontLong = false
  ) => {
    const cGroup = new THREE.Group();
    const itemConvWidth = 1.2;
    const baseH = convHeight + yElevation;

    // 1. Bed frame
    const bedW = isAlongX ? length : itemConvWidth;
    const bedD = isAlongX ? itemConvWidth : length;
    const bedG = new THREE.BoxGeometry(bedW, 0.16, bedD);
    geometries.push(bedG);
    const bed = new THREE.Mesh(bedG, conveyorFrameMat);
    bed.position.y = baseH - 0.09;
    bed.castShadow = true;
    bed.receiveShadow = true;
    cGroup.add(bed);

    // 2. Dark belt runner beneath 3D steel rollers
    const beltG = new THREE.BoxGeometry(
      isAlongX ? length : itemConvWidth - 0.20,
      0.036,
      isAlongX ? itemConvWidth - 0.20 : length
    );
    geometries.push(beltG);
    const belt = new THREE.Mesh(beltG, mat);
    belt.position.y = baseH - 0.002;
    belt.receiveShadow = true;
    cGroup.add(belt);

    // 3. 3D cylindrical steel rollers
    addConveyorRollers(cGroup, length, itemConvWidth, isAlongX, baseH + 0.034);

    // 4. Side guide safety rails
    if (isFrontLong) {
      addContouredGuardRail(cGroup, length, isAlongX, 1, itemConvWidth / 2 - 0.045, baseH);

      const midRailLen = Math.max(1.0, length - 2.4);
      addContouredGuardRail(cGroup, midRailLen, isAlongX, -1, itemConvWidth / 2 - 0.045, baseH);

      // Outer end caps forming flush rectangular corners
      const capG = new THREE.BoxGeometry(isAlongX ? 0.095 : itemConvWidth, 0.18, isAlongX ? itemConvWidth : 0.095);
      geometries.push(capG);

      const capL = new THREE.Mesh(capG, robotChassisMat);
      if (isAlongX) {
        capL.position.set(-length / 2 + 0.045, baseH + 0.07, 0);
      } else {
        capL.position.set(0, baseH + 0.07, -length / 2 + 0.045);
      }
      capL.castShadow = true;
      capL.receiveShadow = true;
      cGroup.add(capL);

      const capR = new THREE.Mesh(capG, robotChassisMat);
      if (isAlongX) {
        capR.position.set(length / 2 - 0.045, baseH + 0.07, 0);
      } else {
        capR.position.set(0, baseH + 0.07, length / 2 - 0.045);
      }
      capR.castShadow = true;
      capR.receiveShadow = true;
      cGroup.add(capR);
    } else {
      for (let side = -1; side <= 1; side += 2) {
        addContouredGuardRail(cGroup, length, isAlongX, side, itemConvWidth / 2 - 0.045, baseH);
      }
    }

    // 5. Grounded support legs bolted to floor
    addConveyorLegs(cGroup, length, isAlongX, baseH);

    return cGroup;
  };

  // 1. NORTH WALL CASCADING ITEM CONVEYORS (Facing North: Right = +X, Left = -X)
  // Segment 1 (Upper, elevation 0.5m, Exit Door 1 on the RIGHT)
  const itemNorthSeg1 = buildItemConveyor(3.6, false, matItemShortPlusZ, 0.5);
  itemNorthSeg1.position.set(centerX + 11.5, 0, centerZ - wallDistZ + 1.8);
  outlineGroup.add(itemNorthSeg1);

  // Segment 2 (Middle, elevation 0.25m, length 11.7m, rolls RIGHT to LEFT)
  const itemNorthSeg2 = buildItemConveyor(11.7, true, matItemLongMinusX, 0.25, true);
  itemNorthSeg2.position.set(centerX + 6.25, 0, centerZ - wallDistZ + 4.2);
  outlineGroup.add(itemNorthSeg2);

  // Segment 3 (Lower, elevation 0.0m, Intake Door 2 on the LEFT)
  const itemNorthSeg3 = buildItemConveyor(3.6, false, matItemShortMinusZ, 0.0);
  itemNorthSeg3.position.set(centerX + 1.0, 0, centerZ - wallDistZ + 1.8);
  outlineGroup.add(itemNorthSeg3);

  // 2. WEST WALL CASCADING ITEM CONVEYORS (Facing West: Right = -Z, Left = +Z)
  // Segment 1 (Upper, elevation 0.5m, Exit Door 1 on the RIGHT)
  const itemWestSeg1 = buildItemConveyor(3.6, true, matItemShortPlusX, 0.5);
  itemWestSeg1.position.set(centerX - wallDistX + 1.8, 0, centerZ - 11.5);
  outlineGroup.add(itemWestSeg1);

  // Segment 2 (Middle, elevation 0.25m, length 11.7m, rolls RIGHT to LEFT)
  const itemWestSeg2 = buildItemConveyor(11.7, false, matItemLongPlusZ, 0.25, true);
  itemWestSeg2.position.set(centerX - wallDistX + 4.2, 0, centerZ - 6.25);
  outlineGroup.add(itemWestSeg2);

  // Segment 3 (Lower, elevation 0.0m, Intake Door 2 on the LEFT)
  const itemWestSeg3 = buildItemConveyor(3.6, true, matItemShortMinusX, 0.0);
  itemWestSeg3.position.set(centerX - wallDistX + 1.8, 0, centerZ - 1.0);
  outlineGroup.add(itemWestSeg3);

  // 3. EAST WALL CASCADING ITEM CONVEYORS (Facing East: Right = +Z, Left = -Z)
  // Segment 1 (Upper, elevation 0.5m, Exit Door 1 on the RIGHT)
  const itemEastSeg1 = buildItemConveyor(3.6, true, matItemShortMinusX, 0.5);
  itemEastSeg1.position.set(centerX + wallDistX - 1.8, 0, centerZ + 11.5);
  outlineGroup.add(itemEastSeg1);

  // Segment 2 (Middle, elevation 0.25m, length 11.7m, rolls RIGHT to LEFT)
  const itemEastSeg2 = buildItemConveyor(11.7, false, matItemLongMinusZ, 0.25, true);
  itemEastSeg2.position.set(centerX + wallDistX - 4.2, 0, centerZ + 6.25);
  outlineGroup.add(itemEastSeg2);

  // Segment 3 (Lower, elevation 0.0m, Intake Door 2 on the LEFT)
  const itemEastSeg3 = buildItemConveyor(3.6, true, matItemShortPlusX, 0.0);
  itemEastSeg3.position.set(centerX + wallDistX - 1.8, 0, centerZ + 1.0);
  outlineGroup.add(itemEastSeg3);

  // 4. SOUTH WALL CASCADING ITEM CONVEYORS (Facing South: Right = -X, Left = +X)
  // Segment 1 (Upper, elevation 0.5m, Exit Door 1 on the RIGHT)
  const itemSouthSeg1 = buildItemConveyor(3.6, false, matItemShortMinusZ, 0.5);
  itemSouthSeg1.position.set(centerX - 11.5, 0, centerZ + wallDistZ - 1.8);
  outlineGroup.add(itemSouthSeg1);

  // Segment 2 (Middle, elevation 0.25m, length 11.7m, rolls RIGHT to LEFT)
  const itemSouthSeg2 = buildItemConveyor(11.7, true, matItemLongPlusX, 0.25, true);
  itemSouthSeg2.position.set(centerX - 6.25, 0, centerZ + wallDistZ - 4.2);
  outlineGroup.add(itemSouthSeg2);

  // Segment 3 (Lower, elevation 0.0m, Intake Door 2 on the LEFT)
  const itemSouthSeg3 = buildItemConveyor(3.6, false, matItemShortPlusZ, 0.0);
  itemSouthSeg3.position.set(centerX - 1.0, 0, centerZ + wallDistZ - 1.8);
  outlineGroup.add(itemSouthSeg3);

  // ============================================================================
  // 5. DEDICATED RESTING PLATFORMS (WHERE THE CRATE RESTS BEFORE ROBOT GRABS IT)
  // "criando uma 'plataforma' onde a caixa repousa antes do robô pegar"
  // ============================================================================
  const buildRestingPlatform = (
    x: number,
    z: number,
    bumperDirection: 'north' | 'south' | 'east' | 'west'
  ) => {
    const pGroup = new THREE.Group();
    pGroup.position.set(x, 0, z);

    const platW = 1.6;
    const platD = 1.6;

    // Heavy steel platform deck
    const deckG = new THREE.BoxGeometry(platW, convHeight, platD);
    geometries.push(deckG);
    const deck = new THREE.Mesh(deckG, platformMat);
    deck.position.y = convHeight / 2;
    deck.castShadow = true;
    deck.receiveShadow = true;
    pGroup.add(deck);

    // Dark machined landing pad top plate
    const topPlateG = new THREE.BoxGeometry(platW - 0.12, 0.025, platD - 0.12);
    geometries.push(topPlateG);
    const topPlate = new THREE.Mesh(topPlateG, platformTopMat);
    topPlate.position.y = convHeight + 0.0125;
    topPlate.receiveShadow = true;
    pGroup.add(topPlate);

    // Yellow corner trim bumpers around resting pad
    const cornerTrimG = new THREE.BoxGeometry(0.28, 0.05, 0.28);
    geometries.push(cornerTrimG);
    for (let cx = -1; cx <= 1; cx += 2) {
      for (let cz = -1; cz <= 1; cz += 2) {
        const trim = new THREE.Mesh(cornerTrimG, robotChassisMat);
        trim.position.set(cx * (platW / 2 - 0.14), convHeight + 0.02, cz * (platD / 2 - 0.14));
        trim.castShadow = true;
        trim.receiveShadow = true;
        pGroup.add(trim);
      }
    }

    // End Stopper Bumper Block (where the crate comes to a halt)
    const bumpG = new THREE.BoxGeometry(
      bumperDirection === 'north' || bumperDirection === 'south' ? platW : 0.28,
      0.35,
      bumperDirection === 'east' || bumperDirection === 'west' ? platD : 0.28
    );
    geometries.push(bumpG);
    const bumper = new THREE.Mesh(bumpG, bumperRubberMat);
    if (bumperDirection === 'north') bumper.position.set(0, convHeight + 0.175, platD / 2 - 0.14);
    else if (bumperDirection === 'south') bumper.position.set(0, convHeight + 0.175, -platD / 2 + 0.14);
    else if (bumperDirection === 'east') bumper.position.set(-platW / 2 + 0.14, convHeight + 0.175, 0);
    else bumper.position.set(platW / 2 - 0.14, convHeight + 0.175, 0);
    bumper.castShadow = true;
    bumper.receiveShadow = true;
    pGroup.add(bumper);

    // 4 Bolted steel floor support legs
    const footG = new THREE.BoxGeometry(0.26, 0.05, 0.26);
    geometries.push(footG);
    for (let lx = -1; lx <= 1; lx += 2) {
      for (let lz = -1; lz <= 1; lz += 2) {
        const foot = new THREE.Mesh(footG, robotJointMat);
        foot.position.set(lx * (platW / 2 - 0.14), 0.025, lz * (platD / 2 - 0.14));
        foot.castShadow = true;
        foot.receiveShadow = true;
        pGroup.add(foot);
      }
    }

    return pGroup;
  };

  const platN = buildRestingPlatform(feederNorthX, platformNorthZ, 'north');
  outlineGroup.add(platN);

  const platE = buildRestingPlatform(platformEastX, feederEastZ, 'east');
  outlineGroup.add(platE);

  const platS = buildRestingPlatform(feederSouthX, platformSouthZ, 'south');
  outlineGroup.add(platS);

  const platW = buildRestingPlatform(platformWestX, feederWestZ, 'west');
  outlineGroup.add(platW);

  // ============================================================================
  // 5B. INDUSTRIAL WARNING SIGNAL BEACONS BESIDE ARENA WALLS
  // ============================================================================
  const buildLargeClawBeacon = (
    trackIdx: number,
    posX: number,
    posZ: number
  ) => {
    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(posX, 0, posZ);

    // Stepped bolted base flange + heavy dark steel pedestal column
    const plinthG = new THREE.CylinderGeometry(0.42, 0.48, 0.18, 12);
    const baseG = new THREE.CylinderGeometry(0.34, 0.38, 0.90, 16);
    const collarG = new THREE.CylinderGeometry(0.38, 0.36, 0.12, 16);
    const barG = new THREE.BoxGeometry(0.05, 0.62, 0.05);
    const capG = new THREE.CylinderGeometry(0.38, 0.38, 0.14, 16);
    const finialG = new THREE.CylinderGeometry(0.16, 0.24, 0.08, 12);
    const haloPoolG = new THREE.PlaneGeometry(2.6, 2.6);
    geometries.push(plinthG, baseG, collarG, barG, capG, finialG, haloPoolG);

    const plinth = new THREE.Mesh(plinthG, legSteelMat);
    plinth.position.y = 0.09;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    beaconGroup.add(plinth);

    const base = new THREE.Mesh(baseG, girderSteelMat);
    base.position.y = 0.63;
    base.castShadow = true;
    base.receiveShadow = true;
    beaconGroup.add(base);

    const collar = new THREE.Mesh(collarG, robotJointMat);
    collar.position.y = 1.06;
    collar.castShadow = true;
    beaconGroup.add(collar);

    const isCyanTrack = trackIdx === 1 || trackIdx === 3;
    const idleLensMat = isCyanTrack ? crateLightCyanMat : crateLightRedMat;
    const lensG = new THREE.CylinderGeometry(0.28, 0.28, 0.56, 18);
    geometries.push(lensG);
    const beaconLens = new THREE.Mesh(lensG, idleLensMat);
    beaconLens.position.y = 1.38;
    beaconGroup.add(beaconLens);

    // 4 protective cage ribs around lens
    for (let r = 0; r < 4; r++) {
      const ang = (r * Math.PI) / 2 + Math.PI / 4;
      const bar = new THREE.Mesh(barG, robotJointMat);
      bar.position.set(Math.cos(ang) * 0.31, 1.38, Math.sin(ang) * 0.31);
      bar.castShadow = false;
      beaconGroup.add(bar);
    }

    const cap = new THREE.Mesh(capG, robotJointMat);
    cap.position.y = 1.72;
    cap.castShadow = false;
    beaconGroup.add(cap);

    const finial = new THREE.Mesh(finialG, columnSteelMat);
    finial.position.y = 1.83;
    beaconGroup.add(finial);

    // Soft radial light pool beneath the cyan beacons
    if (isCyanTrack) {
      const bHalo = new THREE.Mesh(haloPoolG, cyanHaloMat);
      bHalo.rotation.x = -Math.PI / 2;
      bHalo.position.y = -0.035;
      beaconGroup.add(bHalo);
    }

    outlineGroup.add(beaconGroup);

    crateIndicators[trackIdx].singleBeaconLens = beaconLens;

    return beaconGroup;
  };

  // Sleek cylindrical beacons outside perimeter walls matching a83946e4.png positions
  buildLargeClawBeacon(0, centerX, centerZ - halfH - 1.55);
  buildLargeClawBeacon(1, centerX + halfW + 1.55, centerZ - 2.0);
  buildLargeClawBeacon(2, centerX, centerZ + halfH + 1.55);
  buildLargeClawBeacon(3, centerX - halfW - 1.55, centerZ + 2.0);

  // ============================================================================
  // 6. HIGH-PRECISION ROBOTIC ARMS WITH EXACT BOX-WIDTH PINCER CLAWS
  // Upper Arm: 2.2m | Forearm: 2.0m | Claw Length: 0.68m
  // ============================================================================
  const ARM_L1 = 2.2;
  const ARM_L2 = 2.0;
  const CLAW_LEN = 0.68;

  interface RobotArmController {
    group: THREE.Group;
    turntable: THREE.Group;
    shoulder: THREE.Group;
    elbow: THREE.Group;
    wrist: THREE.Group;
    clawBase: THREE.Group;
    clawGripAnchor: THREE.Group;
    leftPincer: THREE.Group;
    rightPincer: THREE.Group;
    targetPose: {
      turntableY: number;
      shoulderX: number;
      elbowX: number;
      wristX: number;
      clawPinch: number;
    };
    currentPose: {
      turntableY: number;
      shoulderX: number;
      elbowX: number;
      wristX: number;
      clawPinch: number;
    };
  }

  const robotArms: RobotArmController[] = [];

  const cornerPositions = [
    { x: centerX - halfW - 1.8, z: centerZ - halfH - 1.8, defaultRotY: 0.8 }, // 0: North-West
    { x: centerX + halfW + 1.8, z: centerZ - halfH - 1.8, defaultRotY: -0.8 }, // 1: North-East
    { x: centerX + halfW + 1.8, z: centerZ + halfH + 1.8, defaultRotY: -2.3 }, // 2: South-East
    { x: centerX - halfW - 1.8, z: centerZ + halfH + 1.8, defaultRotY: 2.3 }, // 3: South-West
  ];

  // Shared sculpted ExtrudeGeometry housings for the 4 industrial articulated robot arms
  const upperArmShape = new THREE.Shape();
  upperArmShape.moveTo(-0.24, 0.0);
  upperArmShape.lineTo(0.24, 0.0);
  upperArmShape.lineTo(0.28, 0.38);
  upperArmShape.lineTo(0.22, ARM_L1 - 0.18);
  upperArmShape.lineTo(0.16, ARM_L1);
  upperArmShape.lineTo(-0.16, ARM_L1);
  upperArmShape.lineTo(-0.22, ARM_L1 - 0.18);
  upperArmShape.lineTo(-0.28, 0.38);
  upperArmShape.closePath();
  const sharedUpperArmGeom = new THREE.ExtrudeGeometry(upperArmShape, {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  sharedUpperArmGeom.translate(0, 0, -0.22);
  sharedUpperArmGeom.rotateY(Math.PI / 2);

  const forearmShape = new THREE.Shape();
  forearmShape.moveTo(-0.21, 0.0);
  forearmShape.lineTo(0.21, 0.0);
  forearmShape.lineTo(0.19, 0.45);
  forearmShape.lineTo(0.14, ARM_L2);
  forearmShape.lineTo(-0.14, ARM_L2);
  forearmShape.lineTo(-0.19, 0.45);
  forearmShape.closePath();
  const sharedForearmGeom = new THREE.ExtrudeGeometry(forearmShape, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  sharedForearmGeom.translate(0, 0, -0.18);
  sharedForearmGeom.rotateY(Math.PI / 2);

  // Curved armored pincer jaw profile (left jaw; mirrored for right jaw)
  const leftJawShape = new THREE.Shape();
  leftJawShape.moveTo(-0.07, 0.04);
  leftJawShape.lineTo(0.045, 0.04);
  leftJawShape.lineTo(0.055, 0.44);
  leftJawShape.lineTo(0.055, 0.72);
  leftJawShape.lineTo(0.09, 0.88);
  leftJawShape.lineTo(0.03, 0.92);
  leftJawShape.lineTo(-0.08, 0.74);
  leftJawShape.lineTo(-0.11, 0.40);
  leftJawShape.closePath();
  const sharedLeftJawGeom = new THREE.ExtrudeGeometry(leftJawShape, {
    depth: 0.20,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  sharedLeftJawGeom.translate(0, 0, -0.10);

  // Explicit clockwise-safe mirror profile for right jaw (avoids negative scale winding flip)
  const rightJawShape = new THREE.Shape();
  rightJawShape.moveTo(-0.045, 0.04);
  rightJawShape.lineTo(0.07, 0.04);
  rightJawShape.lineTo(0.11, 0.40);
  rightJawShape.lineTo(0.08, 0.74);
  rightJawShape.lineTo(-0.03, 0.92);
  rightJawShape.lineTo(-0.09, 0.88);
  rightJawShape.lineTo(-0.055, 0.72);
  rightJawShape.lineTo(-0.055, 0.44);
  rightJawShape.closePath();
  const sharedRightJawGeom = new THREE.ExtrudeGeometry(rightJawShape, {
    depth: 0.20,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  sharedRightJawGeom.translate(0, 0, -0.10);

  const pedBaseGeom = new THREE.CylinderGeometry(1.06, 1.24, 0.20, 20);
  const pedUpperGeom = new THREE.CylinderGeometry(0.88, 1.02, 0.26, 20);
  const safetyRingGeom = new THREE.TorusGeometry(1.16, 0.045, 8, 24);
  safetyRingGeom.rotateX(Math.PI / 2);
  const pedBoltGeom = new THREE.CylinderGeometry(0.045, 0.045, 0.08, 8);
  const ttBaseGeom = new THREE.CylinderGeometry(0.76, 0.84, 0.36, 18);
  const counterweightGeom = new THREE.BoxGeometry(0.82, 0.56, 0.54);
  const counterFinGeom = new THREE.BoxGeometry(0.72, 0.38, 0.14);
  const forkGeom = new THREE.BoxGeometry(0.20, 0.86, 0.54);
  const shoulderCapGeom = new THREE.CylinderGeometry(0.28, 0.28, 0.10, 14);
  const upperSpineGeom = new THREE.BoxGeometry(0.56, 1.45, 0.22);
  const cylBarrelGeom = new THREE.CylinderGeometry(0.11, 0.11, 1.05, 10);
  const pistonGeom = new THREE.CylinderGeometry(0.065, 0.065, 1.35, 10);
  const elbowDrumGeom = new THREE.CylinderGeometry(0.35, 0.35, 0.78, 16);
  const elbowCapGeom = new THREE.CylinderGeometry(0.22, 0.22, 0.86, 14);
  const forearmBandGeom = new THREE.BoxGeometry(0.46, 0.36, 0.44);
  const wristSphereGeom = new THREE.SphereGeometry(0.29, 14, 12);
  const palmCrossbarGeom = new THREE.BoxGeometry(1.42, 0.24, 0.48);
  const palmPlateGeom = new THREE.BoxGeometry(0.96, 0.12, 0.52);
  const clawCylGeom = new THREE.CylinderGeometry(0.065, 0.065, 0.32, 10);
  const knuckleGeom = new THREE.CylinderGeometry(0.115, 0.115, 0.24, 14);
  const toothGeom = new THREE.ConeGeometry(0.07, 0.18, 4);
  const gripPadGeom = new THREE.BoxGeometry(0.05, 0.64, 0.22);

  geometries.push(
    sharedUpperArmGeom,
    sharedForearmGeom,
    sharedLeftJawGeom,
    sharedRightJawGeom,
    pedBaseGeom,
    pedUpperGeom,
    safetyRingGeom,
    pedBoltGeom,
    ttBaseGeom,
    counterweightGeom,
    counterFinGeom,
    forkGeom,
    shoulderCapGeom,
    upperSpineGeom,
    cylBarrelGeom,
    pistonGeom,
    elbowDrumGeom,
    elbowCapGeom,
    forearmBandGeom,
    wristSphereGeom,
    palmCrossbarGeom,
    palmPlateGeom,
    clawCylGeom,
    knuckleGeom,
    toothGeom,
    gripPadGeom
  );

  cornerPositions.forEach((pos) => {
    const rRoot = new THREE.Group();
    rRoot.position.set(pos.x, 0, pos.z);

    // Stepped bolted circular pedestal with safety amber ring & 8 anchor bolts
    const pedBase = new THREE.Mesh(pedBaseGeom, legSteelMat);
    pedBase.position.y = 0.10;
    pedBase.castShadow = true;
    pedBase.receiveShadow = true;
    rRoot.add(pedBase);

    const pedUpper = new THREE.Mesh(pedUpperGeom, robotJointMat);
    pedUpper.position.y = 0.32;
    pedUpper.castShadow = false;
    pedUpper.receiveShadow = true;
    rRoot.add(pedUpper);

    const safetyRing = new THREE.Mesh(safetyRingGeom, robotChassisMat);
    safetyRing.position.y = 0.04;
    rRoot.add(safetyRing);

    for (let b = 0; b < 8; b++) {
      const ang = (b * Math.PI * 2) / 8;
      const bolt = new THREE.Mesh(pedBoltGeom, chromeRodMat);
      bolt.position.set(Math.cos(ang) * 1.06, 0.20, Math.sin(ang) * 1.06);
      rRoot.add(bolt);
    }

    // Rotating turntable + heavy rear counterweight housing
    const turntable = new THREE.Group();
    turntable.position.y = 0.45;
    turntable.rotation.y = pos.defaultRotY;
    rRoot.add(turntable);

    const ttMesh = new THREE.Mesh(ttBaseGeom, robotChassisMat);
    ttMesh.position.y = 0.18;
    ttMesh.castShadow = true;
    ttMesh.receiveShadow = true;
    turntable.add(ttMesh);

    const counterweight = new THREE.Mesh(counterweightGeom, robotChassisMat);
    counterweight.position.set(0, 0.44, -0.52);
    counterweight.castShadow = true;
    counterweight.receiveShadow = true;
    turntable.add(counterweight);

    const counterFin = new THREE.Mesh(counterFinGeom, robotJointMat);
    counterFin.position.set(0, 0.44, -0.78);
    counterFin.castShadow = false;
    turntable.add(counterFin);

    // Shoulder fork brackets & servo caps
    const shoulder = new THREE.Group();
    shoulder.position.set(0, 0.35, 0); // y = 0.80 from ground
    turntable.add(shoulder);

    for (let side = -1; side <= 1; side += 2) {
      const fork = new THREE.Mesh(forkGeom, robotJointMat);
      fork.position.set(side * 0.44, 0.42, 0);
      fork.castShadow = true;
      fork.receiveShadow = true;
      shoulder.add(fork);

      const cap = new THREE.Mesh(shoulderCapGeom, robotChassisMat);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(side * 0.56, 0.0, 0);
      cap.castShadow = false;
      shoulder.add(cap);
    }

    // Sculpted tapered Upper Arm beam (length ARM_L1 = 2.2)
    const upperArm = new THREE.Mesh(sharedUpperArmGeom, robotChassisMat);
    upperArm.castShadow = true;
    upperArm.receiveShadow = true;
    shoulder.add(upperArm);

    const upperSpine = new THREE.Mesh(upperSpineGeom, robotJointMat);
    upperSpine.position.set(0, 1.05, 0);
    upperSpine.castShadow = false;
    shoulder.add(upperSpine);

    // Hydraulic cylinder barrel + chrome piston along upper arm
    const cylBarrel = new THREE.Mesh(cylBarrelGeom, robotJointMat);
    cylBarrel.position.set(0.28, 0.72, 0.25);
    cylBarrel.castShadow = false;
    shoulder.add(cylBarrel);

    const piston = new THREE.Mesh(pistonGeom, chromeRodMat);
    piston.position.set(0.28, 1.24, 0.25);
    piston.castShadow = false;
    shoulder.add(piston);

    // Elbow hinge joint drum
    const elbow = new THREE.Group();
    elbow.position.set(0, ARM_L1, 0);
    shoulder.add(elbow);

    const elbowMesh = new THREE.Mesh(elbowDrumGeom, robotJointMat);
    elbowMesh.rotation.z = Math.PI / 2;
    elbowMesh.castShadow = true;
    elbowMesh.receiveShadow = true;
    elbow.add(elbowMesh);

    const elbowCap = new THREE.Mesh(elbowCapGeom, robotChassisMat);
    elbowCap.rotation.z = Math.PI / 2;
    elbowCap.castShadow = false;
    elbow.add(elbowCap);

    // Sculpted tapered Forearm beam (length ARM_L2 = 2.0)
    const forearm = new THREE.Mesh(sharedForearmGeom, robotChassisMat);
    forearm.castShadow = true;
    forearm.receiveShadow = true;
    elbow.add(forearm);

    const forearmBand = new THREE.Mesh(forearmBandGeom, robotJointMat);
    forearmBand.position.set(0, ARM_L2 * 0.52, 0);
    forearmBand.castShadow = false;
    elbow.add(forearmBand);

    // Wrist gimbal
    const wrist = new THREE.Group();
    wrist.position.set(0, ARM_L2, 0);
    elbow.add(wrist);

    const wristMesh = new THREE.Mesh(wristSphereGeom, robotJointMat);
    wristMesh.castShadow = false;
    wristMesh.receiveShadow = true;
    wrist.add(wristMesh);

    // Claw Base Assembly mounted to wrist
    const clawBase = new THREE.Group();
    wrist.add(clawBase);

    // Claw Palm crossbar (spanning 1.42m for wide, stable pincer mounting)
    const palmMesh = new THREE.Mesh(palmCrossbarGeom, robotJointMat);
    palmMesh.position.y = 0.20;
    palmMesh.castShadow = true;
    palmMesh.receiveShadow = true;
    clawBase.add(palmMesh);

    const palmCap = new THREE.Mesh(palmPlateGeom, robotChassisMat);
    palmCap.position.y = 0.14;
    palmCap.castShadow = false;
    clawBase.add(palmCap);

    // Hydraulic actuator cylinders on top of palm
    const clawCylL = new THREE.Mesh(clawCylGeom, chromeRodMat);
    clawCylL.position.set(-0.40, 0.30, 0);
    clawBase.add(clawCylL);
    const clawCylR = new THREE.Mesh(clawCylGeom, chromeRodMat);
    clawCylR.position.set(0.40, 0.30, 0);
    clawBase.add(clawCylR);

    // Claw Grip Anchor - exact attachment point where the center of the crate sits when gripped
    const clawGripAnchor = new THREE.Group();
    clawGripAnchor.position.set(0, CLAW_LEN, 0);
    clawBase.add(clawGripAnchor);

    // Rigid Hinge Pincer Claw Geometry (exact ±0.475m inner pad faces when closed)
    const pivotOffsetX = 0.55;

    // LEFT PINCER
    const leftPincer = new THREE.Group();
    leftPincer.position.set(-pivotOffsetX, 0.22, 0);
    clawBase.add(leftPincer);

    const knuckleL = new THREE.Mesh(knuckleGeom, robotJointMat);
    knuckleL.rotation.x = Math.PI / 2;
    knuckleL.castShadow = false;
    leftPincer.add(knuckleL);

    const jawBodyL = new THREE.Mesh(sharedLeftJawGeom, clawPincerMat);
    jawBodyL.castShadow = true;
    jawBodyL.receiveShadow = true;
    leftPincer.add(jawBodyL);

    const toothL = new THREE.Mesh(toothGeom, chromeRodMat);
    toothL.position.set(0.055, 0.92, 0);
    toothL.rotation.z = -Math.PI / 4;
    leftPincer.add(toothL);

    // Inner high-friction amber rubber grip pad (inner face at x = +0.075 => -0.55 + 0.075 = -0.475)
    const padL = new THREE.Mesh(gripPadGeom, clawGripPadMat);
    padL.position.set(0.05, 0.48, 0);
    leftPincer.add(padL);

    // RIGHT PINCER (mirrored along X for exact +0.475 inner grip face)
    const rightPincer = new THREE.Group();
    rightPincer.position.set(pivotOffsetX, 0.22, 0);
    clawBase.add(rightPincer);

    const knuckleR = new THREE.Mesh(knuckleGeom, robotJointMat);
    knuckleR.rotation.x = Math.PI / 2;
    knuckleR.castShadow = false;
    rightPincer.add(knuckleR);

    const jawBodyR = new THREE.Mesh(sharedRightJawGeom, clawPincerMat);
    jawBodyR.castShadow = true;
    jawBodyR.receiveShadow = true;
    rightPincer.add(jawBodyR);

    const toothR = new THREE.Mesh(toothGeom, chromeRodMat);
    toothR.position.set(-0.055, 0.92, 0);
    toothR.rotation.z = Math.PI / 4;
    rightPincer.add(toothR);

    const padR = new THREE.Mesh(gripPadGeom, clawGripPadMat);
    padR.position.set(-0.05, 0.48, 0);
    rightPincer.add(padR);

    // Consolidate solid materials & merge static meshes inside each articulated robot bone while preserving every joint transform
    const consolidateBone = (bone: THREE.Group, ex?: Set<THREE.Object3D>) => {
      const clones = consolidateSolidMaterialsForBatching(bone, ex);
      mergeStaticGroupMeshes(bone, ex, geometries);
      cleanupMergedVertexClones(clones, geometries);
    };
    consolidateBone(leftPincer);
    consolidateBone(rightPincer);
    consolidateBone(clawBase, new Set([clawGripAnchor, leftPincer, rightPincer]));
    consolidateBone(elbow, new Set([wrist]));
    consolidateBone(shoulder, new Set([elbow]));
    consolidateBone(turntable, new Set([shoulder]));
    consolidateBone(rRoot, new Set([turntable]));

    outlineGroup.add(rRoot);

    robotArms.push({
      group: rRoot,
      turntable,
      shoulder,
      elbow,
      wrist,
      clawBase,
      clawGripAnchor,
      leftPincer,
      rightPincer,
      targetPose: {
        turntableY: pos.defaultRotY,
        shoulderX: 0.35,
        elbowX: 0.8,
        wristX: 0.3,
        clawPinch: CLAW_OPEN_PINCH, // stays open in standby
      },
      currentPose: {
        turntableY: pos.defaultRotY,
        shoulderX: 0.35,
        elbowX: 0.8,
        wristX: 0.3,
        clawPinch: CLAW_OPEN_PINCH, // starts open
      },
    });
  });

  // Factory industrial models use pristine PBR shaders; bypassing inverted hull eliminates aliasing artifacts & draw-call overhead
  group.add(outlineGroup);

  // Group hosting landed destructible soft blocks placed in the arena
  const landedBlocksGroup = new THREE.Group();
  group.add(landedBlocksGroup);

  // Active moving box for the throw animation cycle
  const activeBoxGroup = new THREE.Group();
  activeBoxGroup.visible = false;
  group.add(activeBoxGroup);

  const activeBoxMesh = createSoftBlockMesh('factory');
  activeBoxGroup.add(activeBoxMesh);

  // Active moving power-up item traveling on the item conveyor
  const activeItemOnBeltGroup = new THREE.Group();
  activeItemOnBeltGroup.visible = false;
  group.add(activeItemOnBeltGroup);

  // Floating power-up item badge attached to the crate when an item was infused
  const carriedItemBadgeGroup = new THREE.Group();
  carriedItemBadgeGroup.position.set(0, 0.85, 0);
  carriedItemBadgeGroup.visible = false;
  activeBoxGroup.add(carriedItemBadgeGroup);

  let currentCarriedItem: PowerUpType | null = null;
  let activeItemType: PowerUpType | null = null;

  const FACTORY_POWERUP_TYPES: PowerUpType[] = [
    'fire_up',     // Buff de fogo (exemplo do usuário!)
    'bomb_up',     // Bomba extra
    'speed_up',    // Patins de velocidade
    'bomb_kick',   // Chute de bomba
    'bomb_throw',  // Luva de arremesso
    'punch',       // Soco de luva
    'heart',       // Coração / vida extra
    'remote_bomb', // Bomba remota
    'pierce_bomb', // Bomba de espinhos
  ];

  // Pre-build pooled power-up meshes once at initialization to eliminate mid-match geometry/group allocations
  const beltItemPool = new Map<PowerUpType, THREE.Group>();
  const badgeItemPool = new Map<PowerUpType, THREE.Group>();
  for (let i = 0; i < FACTORY_POWERUP_TYPES.length; i++) {
    const pType = FACTORY_POWERUP_TYPES[i];
    const beltMesh = createPowerUpMesh(pType);
    beltMesh.visible = false;
    activeItemOnBeltGroup.add(beltMesh);
    beltItemPool.set(pType, beltMesh);

    const badgeMesh = createPowerUpMesh(pType);
    badgeMesh.scale.set(0.65, 0.65, 0.65);
    badgeMesh.visible = false;
    carriedItemBadgeGroup.add(badgeMesh);
    badgeItemPool.set(pType, badgeMesh);
  }
  let activeBeltItemChild: THREE.Group | null = null;
  let activeBadgeItemChild: THREE.Group | null = null;

  const itemElevationOffset = 0.32;

  // Precomputed waypoints to eliminate per-frame Vector3 allocations and GC pressure
  const STATIC_ITEM_WAYPOINTS = [
    // Track 0: North Wall Item Conveyors (Facing North: Right = +X, Left = -X)
    {
      start: new THREE.Vector3(centerX + 11.5, convHeight + 0.5 + itemElevationOffset, centerZ - wallDistZ - 0.7),
      gap1: new THREE.Vector3(centerX + 11.5, convHeight + 0.5 + itemElevationOffset, centerZ - wallDistZ + 3.6),
      seg2Start: new THREE.Vector3(centerX + 11.5, convHeight + 0.25 + itemElevationOffset, centerZ - wallDistZ + 4.2),
      gap2: new THREE.Vector3(centerX + 1.0, convHeight + 0.25 + itemElevationOffset, centerZ - wallDistZ + 4.2),
      seg3Start: new THREE.Vector3(centerX + 1.0, convHeight + itemElevationOffset, centerZ - wallDistZ + 3.6),
      end: new THREE.Vector3(centerX + 1.0, convHeight + itemElevationOffset, centerZ - wallDistZ - 0.7),
      exitShutterIdx: 1, // Door 1 on the RIGHT
      intakeShutterIdx: 0, // Door 2 on the LEFT
    },
    // Track 1: East Wall Item Conveyors (Facing East: Right = +Z, Left = -Z)
    {
      start: new THREE.Vector3(centerX + wallDistX + 0.7, convHeight + 0.5 + itemElevationOffset, centerZ + 11.5),
      gap1: new THREE.Vector3(centerX + wallDistX - 3.6, convHeight + 0.5 + itemElevationOffset, centerZ + 11.5),
      seg2Start: new THREE.Vector3(centerX + wallDistX - 4.2, convHeight + 0.25 + itemElevationOffset, centerZ + 11.5),
      gap2: new THREE.Vector3(centerX + wallDistX - 4.2, convHeight + 0.25 + itemElevationOffset, centerZ + 1.0),
      seg3Start: new THREE.Vector3(centerX + wallDistX - 3.6, convHeight + itemElevationOffset, centerZ + 1.0),
      end: new THREE.Vector3(centerX + wallDistX + 0.7, convHeight + itemElevationOffset, centerZ + 1.0),
      exitShutterIdx: 5, // Door 1 on the RIGHT
      intakeShutterIdx: 4, // Door 2 on the LEFT
    },
    // Track 2: South Wall Item Conveyors (Facing South: Right = -X, Left = +X)
    {
      start: new THREE.Vector3(centerX - 11.5, convHeight + 0.5 + itemElevationOffset, centerZ + wallDistZ + 0.7),
      gap1: new THREE.Vector3(centerX - 11.5, convHeight + 0.5 + itemElevationOffset, centerZ + wallDistZ - 3.6),
      seg2Start: new THREE.Vector3(centerX - 11.5, convHeight + 0.25 + itemElevationOffset, centerZ + wallDistZ - 4.2),
      gap2: new THREE.Vector3(centerX - 1.0, convHeight + 0.25 + itemElevationOffset, centerZ + wallDistZ - 4.2),
      seg3Start: new THREE.Vector3(centerX - 1.0, convHeight + itemElevationOffset, centerZ + wallDistZ - 3.6),
      end: new THREE.Vector3(centerX - 1.0, convHeight + itemElevationOffset, centerZ + wallDistZ + 0.7),
      exitShutterIdx: 7, // Door 1 on the RIGHT
      intakeShutterIdx: 6, // Door 2 on the LEFT
    },
    // Track 3: West Wall Item Conveyors (Facing West: Right = -Z, Left = +Z)
    {
      start: new THREE.Vector3(centerX - wallDistX - 0.7, convHeight + 0.5 + itemElevationOffset, centerZ - 11.5),
      gap1: new THREE.Vector3(centerX - wallDistX + 3.6, convHeight + 0.5 + itemElevationOffset, centerZ - 11.5),
      seg2Start: new THREE.Vector3(centerX - wallDistX + 4.2, convHeight + 0.25 + itemElevationOffset, centerZ - 11.5),
      gap2: new THREE.Vector3(centerX - wallDistX + 4.2, convHeight + 0.25 + itemElevationOffset, centerZ - 1.0),
      seg3Start: new THREE.Vector3(centerX - wallDistX + 3.6, convHeight + itemElevationOffset, centerZ - 1.0),
      end: new THREE.Vector3(centerX - wallDistX - 0.7, convHeight + itemElevationOffset, centerZ - 1.0),
      exitShutterIdx: 2, // Door 1 on the RIGHT
      intakeShutterIdx: 3, // Door 2 on the LEFT
    },
  ];

  const getItemWaypoints = (track: number) => {
    return STATIC_ITEM_WAYPOINTS[track % 4];
  };

  // Map of dynamically landed blocks to their coordinates for destruction tracking
  const landedBlockMap = new Map<string, THREE.Group>();

  // Ground impact shockwave ring helper
  const impactRingGeom = new THREE.RingGeometry(0.2, 0.65, 24);
  geometries.push(impactRingGeom);
  const impactRingMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  materials.push(impactRingMat);

  const impactRing = new THREE.Mesh(impactRingGeom, impactRingMat);
  impactRing.rotation.x = -Math.PI / 2;
  impactRing.position.set(0, 0.05, 0);
  impactRing.visible = false;
  group.add(impactRing);
  let impactAnimTimer = 0.0;

  // ============================================================================
  // 7. 10-SECOND RANDOM CONVEYOR CRATE THROW CHOREOGRAPHY
  // ============================================================================
  const SPAWN_INTERVAL = 10.0;
  // Initialize at 7.0s so the user sees the first delivery and throw after just 3s!
  let cycleTimer = 7.0;

  let isThrowingActive = false;
  let throwAnimTimer = 0.0;
  const THROW_TOTAL_DURATION = 9.2;

  let activeTrack = 0; // 0: North, 1: East, 2: South, 3: West
  let upcomingTrack = Math.floor(Math.random() * 4); // Pre-selected track for advance warning
  let upcomingHasItem = Math.random() < 0.5;
  let upcomingItemType: PowerUpType | null = upcomingHasItem
    ? FACTORY_POWERUP_TYPES[Math.floor(Math.random() * FACTORY_POWERUP_TYPES.length)]
    : null;
  let targetArenaCell: { x: number; y: number } | null = null;
  const releaseWorldPos = new THREE.Vector3();

  // Helper to open/close double doors horizontally (0 = fully closed, 1 = fully open)
  const setDoubleDoorOpen = (door: DoubleDoor | undefined, openFraction: number) => {
    if (!door) return;
    const clamped = Math.max(0, Math.min(1, openFraction));
    const slideOffset = clamped * door.openSpan;
    // Left panel slides to the left (-X in local space), right panel slides to the right (+X)
    door.leftPanel.position.x = (door.centerOffset - door.halfWidth) - slideOffset;
    door.rightPanel.position.x = (door.centerOffset + door.halfWidth) + slideOffset;
  };

  // Initialize all conveyor warning lights to RED
  for (let t = 0; t < 4; t++) {
    setCrateConveyorLightState(t, false);
  }

  // Precomputed crate track waypoints to eliminate per-frame allocations
  const STATIC_TRACK_WAYPOINTS = [
    {
      door: new THREE.Vector3(feederNorthX, convHeight, centerZ - wallDistZ - 0.7),
      platformPos: new THREE.Vector3(feederNorthX, convHeight, platformNorthZ),
      robotIndex: 0,
    },
    {
      door: new THREE.Vector3(centerX + wallDistX + 0.7, convHeight, feederEastZ),
      platformPos: new THREE.Vector3(platformEastX, convHeight, feederEastZ),
      robotIndex: 1,
    },
    {
      door: new THREE.Vector3(feederSouthX, convHeight, centerZ + wallDistZ + 0.7),
      platformPos: new THREE.Vector3(feederSouthX, convHeight, platformSouthZ),
      robotIndex: 2,
    },
    {
      door: new THREE.Vector3(centerX - wallDistX - 0.7, convHeight, feederWestZ),
      platformPos: new THREE.Vector3(platformWestX, convHeight, feederWestZ),
      robotIndex: 3,
    },
  ];

  const getTrackWaypoints = (track: number) => {
    return STATIC_TRACK_WAYPOINTS[track % 4];
  };

  /**
   * CRITICAL REQUIREMENT:
   * "As caixas devem cair em lugares aleatórios na arena mas NUNCA em cima
   * ou atravessando os pilares sólidos da arena de batalha."
   */
  const _cellCandidates: Array<{ x: number; y: number }> = [];

  const findAvailableArenaCell = (state?: GameState | null): { x: number; y: number } => {
    _cellCandidates.length = 0;

    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        // 1. NEVER on outer perimeter walls
        if (x === 0 || x === cols - 1 || y === 0 || y === rows - 1) continue;

        // 2. CRITICAL: NEVER on solid interior pillars!
        if (x % 2 === 0 && y % 2 === 0) continue;

        // 3. NEVER on an already dynamically placed soft block
        if (landedBlockMap.has(`${x},${y}`)) continue;

        // 4. Must be empty in game grid
        if (state?.grid && state.grid[y] && state.grid[y][x]) {
          const cell = state.grid[y][x];
          if (cell.type !== 'empty') continue;
          if (cell.hasBomb) continue;
          if (cell.item) continue;
        }

        // 5. Must not hit a living player directly
        if (state?.players) {
          const playerNear = state.players.some(
            (p) => p.isAlive && Math.hypot(p.x - x, p.y - y) < 0.85
          );
          if (playerNear) continue;
        }

        _cellCandidates.push({ x, y });
      }
    }

    if (_cellCandidates.length > 0) {
      return _cellCandidates[Math.floor(Math.random() * _cellCandidates.length)];
    }

    // Fallback: any non-pillar cell not in landedBlockMap
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        if (!(x % 2 === 0 && y % 2 === 0) && !landedBlockMap.has(`${x},${y}`)) {
          return { x, y };
        }
      }
    }

    // Safe non-pillar default
    const safeX = Math.floor(cols / 2) % 2 === 0 ? Math.floor(cols / 2) + 1 : Math.floor(cols / 2);
    const safeY = Math.floor(rows / 2) % 2 === 0 ? Math.floor(rows / 2) + 1 : Math.floor(rows / 2);
    return { x: safeX, y: safeY };
  };

  // Overhead cool industrial fill light (balanced to preserve primary shadow map contrast)
  const factoryLight = new THREE.DirectionalLight(0xd6eeff, 0.52);
  factoryLight.position.set(centerX, 28, centerZ + 12);
  group.add(factoryLight);

  // Batch static walls, columns, conveyor frames, legs, rails, platforms & beacon stands
  // while keeping dynamic doors, light-swapping lenses, robot arms, crates & impact rings intact
  const factoryExclude = new Set<THREE.Object3D>([
    landedBlocksGroup,
    activeBoxGroup,
    activeItemOnBeltGroup,
    impactRing,
  ]);
  for (let i = 0; i < robotArms.length; i++) {
    factoryExclude.add(robotArms[i].group);
  }
  for (let i = 0; i < doorShutters.length; i++) {
    const d = doorShutters[i];
    if (d) {
      factoryExclude.add(d.leftPanel);
      factoryExclude.add(d.rightPanel);
    }
  }
  for (let i = 0; i < itemDoorShutters.length; i++) {
    const d = itemDoorShutters[i];
    if (d) {
      factoryExclude.add(d.leftPanel);
      factoryExclude.add(d.rightPanel);
    }
  }
  for (let i = 0; i < crateIndicators.length; i++) {
    const ind = crateIndicators[i];
    if (ind.doorLight) factoryExclude.add(ind.doorLight);
    if (ind.singleBeaconLens) factoryExclude.add(ind.singleBeaconLens);
  }
  if (!shadowsEnabled) {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.InstancedMesh).isInstancedMesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
      }
    });
  }
  const factoryFakeLights: FakeColoredLight[] = [
    { x: centerX, y: 1.4, z: centerZ - halfH - 1.55, color: 0xff2a3c, radius: 10, intensity: 0.50 },
    { x: centerX + halfW + 1.55, y: 1.4, z: centerZ - 2.0, color: 0x38bdf8, radius: 10, intensity: 0.55 },
    { x: centerX, y: 1.4, z: centerZ + halfH + 1.55, color: 0xff2a3c, radius: 10, intensity: 0.50 },
    { x: centerX - halfW - 1.55, y: 1.4, z: centerZ + 2.0, color: 0x38bdf8, radius: 10, intensity: 0.55 },
    { x: centerX - colDistX + 1.4, y: 1.5, z: centerZ - colDistZ + 1.4, color: 0xff8c00, radius: 12, intensity: 0.45 },
    { x: centerX + colDistX - 1.4, y: 1.5, z: centerZ - colDistZ + 1.4, color: 0xff8c00, radius: 12, intensity: 0.45 },
    { x: centerX - colDistX + 1.4, y: 1.5, z: centerZ + colDistZ - 1.4, color: 0xff8c00, radius: 12, intensity: 0.45 },
    { x: centerX + colDistX - 1.4, y: 1.5, z: centerZ + colDistZ - 1.4, color: 0xff8c00, radius: 12, intensity: 0.45 },
  ];
  const factoryClones = consolidateSolidMaterialsForBatching(group, factoryExclude);
  bakeFakeLightsIntoGroup(group, factoryFakeLights, factoryExclude);
  mergeStaticGroupMeshes(group, factoryExclude, geometries);
  cleanupMergedVertexClones(factoryClones, geometries);
  group.updateMatrixWorld(true);
  for (let ci = 0; ci < group.children.length; ci++) {
    const child = group.children[ci];
    if (!factoryExclude.has(child)) {
      child.matrixAutoUpdate = false;
      child.updateMatrix();
    }
  }

  // Freeze static sub-meshes inside robot arm joints so updateMatrixWorld skips composing stationary children
  const dynamicJointSet = new Set<THREE.Object3D>();
  for (let i = 0; i < robotArms.length; i++) {
    const r = robotArms[i];
    dynamicJointSet.add(r.turntable);
    dynamicJointSet.add(r.shoulder);
    dynamicJointSet.add(r.elbow);
    dynamicJointSet.add(r.wrist);
    dynamicJointSet.add(r.leftPincer);
    dynamicJointSet.add(r.rightPincer);
    dynamicJointSet.add(r.clawGripAnchor);
    r.group.updateMatrixWorld(true);
    r.group.traverse((obj) => {
      if (!dynamicJointSet.has(obj)) {
        obj.matrixAutoUpdate = false;
        obj.updateMatrix();
      }
    });
  }

  // ============================================================================
  // HIGH-PERFORMANCE DYNAMIC LOD (LEVEL OF DETAIL) & FRUSTUM CULLING ENGINE
  // Optimizes conveyor belt scrolling, robot arm kinematics, point lights, and mesh matrix
  // updates based on camera frustum and distance, drastically improving FPS while
  // preserving 100% of underlying game logic, timers, claws, and conveyor functionality.
  // ============================================================================
  const lodFrustum = new THREE.Frustum();
  const lodProjMatrix = new THREE.Matrix4();
  let factoryFrameCount = 0;

  const _northConvCenter = new THREE.Vector3(feederNorthX, convHeight, (centerZ - wallDistZ + platformNorthZ) / 2);
  const _southConvCenter = new THREE.Vector3(feederSouthX, convHeight, (centerZ + wallDistZ + platformSouthZ) / 2);
  const _westConvCenter = new THREE.Vector3((centerX - wallDistX + platformWestX) / 2, convHeight, feederWestZ);
  const _eastConvCenter = new THREE.Vector3((centerX + wallDistX + platformEastX) / 2, convHeight, feederEastZ);

  const isSphereVisibleInCamera = (pos: THREE.Vector3, radius: number, camera?: THREE.Camera | null): boolean => {
    if (!camera) return true;
    _tempSphere.center.copy(pos);
    _tempSphere.radius = radius;
    return lodFrustum.intersectsSphere(_tempSphere);
  };

  const getRobotLOD = (pos: THREE.Vector3, camera?: THREE.Camera | null): { isVisible: boolean; isFar: boolean } => {
    if (!camera) return { isVisible: true, isFar: false };
    const visible = isSphereVisibleInCamera(pos, 5.5, camera);
    if (!visible) return { isVisible: false, isFar: true };
    const distSq = camera.position.distanceToSquared(pos);
    return { isVisible: true, isFar: distSq > 1100 }; // >33m distance
  };

  return {
    group,
    update: (deltaTime: number, time: number, state?: GameState | null, camera?: THREE.Camera | null) => {
      factoryFrameCount++;

      // Compute camera frustum once per frame for LOD & culling
      if (camera) {
        lodProjMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        lodFrustum.setFromProjectionMatrix(lodProjMatrix);
      }

      // 1. Animate conveyor belts with frustum-aware LOD
      const beltSyncSpeed = 7.275;
      const isNorthVisible = isSphereVisibleInCamera(_northConvCenter, 7.0, camera);
      const isSouthVisible = isSphereVisibleInCamera(_southConvCenter, 7.0, camera);
      const isWestVisible = isSphereVisibleInCamera(_westConvCenter, 7.0, camera);
      const isEastVisible = isSphereVisibleInCamera(_eastConvCenter, 7.0, camera);

      if (isNorthVisible || (isThrowingActive && activeTrack === 0)) {
        rollingBeltTexNorth.offset.y = (rollingBeltTexNorth.offset.y + deltaTime * beltSyncSpeed) % 1;
      }
      if (isSouthVisible || (isThrowingActive && activeTrack === 2)) {
        rollingBeltTexSouth.offset.y = (rollingBeltTexSouth.offset.y - deltaTime * beltSyncSpeed) % 1;
      }
      if (isWestVisible || (isThrowingActive && activeTrack === 3)) {
        rollingBeltTexWest.offset.x = (rollingBeltTexWest.offset.x - deltaTime * beltSyncSpeed) % 1;
      }
      if (isEastVisible || (isThrowingActive && activeTrack === 1)) {
        rollingBeltTexEast.offset.x = (rollingBeltTexEast.offset.x + deltaTime * beltSyncSpeed) % 1;
      }

      // Item conveyor belts roll smoothly every frame with wrapped UV precision
      const itemBeltStep = deltaTime * 3.6;
      texItemShortPlusZ.offset.y = (texItemShortPlusZ.offset.y + itemBeltStep) % 1;
      texItemShortMinusZ.offset.y = (texItemShortMinusZ.offset.y - itemBeltStep) % 1;
      texItemShortPlusX.offset.x = (texItemShortPlusX.offset.x - itemBeltStep) % 1;
      texItemShortMinusX.offset.x = (texItemShortMinusX.offset.x + itemBeltStep) % 1;
      texItemLongPlusZ.offset.y = (texItemLongPlusZ.offset.y + itemBeltStep) % 1;
      texItemLongMinusZ.offset.y = (texItemLongMinusZ.offset.y - itemBeltStep) % 1;
      texItemLongPlusX.offset.x = (texItemLongPlusX.offset.x - itemBeltStep) % 1;
      texItemLongMinusX.offset.x = (texItemLongMinusX.offset.x + itemBeltStep) % 1;

      if (isDeathmatch || Boolean(state?.deathmatch)) {
        isThrowingActive = false;
        activeBoxGroup.visible = false;
        carriedItemBadgeGroup.visible = false;
        activeItemOnBeltGroup.visible = false;
        impactRing.visible = false;
        for (let t = 0; t < 4; t++) {
          setCrateConveyorLightState(t, false);
          setDoubleDoorOpen(doorShutters[t], 0);
          const itemWp = getItemWaypoints(t);
          setDoubleDoorOpen(itemDoorShutters[itemWp.exitShutterIdx], 0);
          setDoubleDoorOpen(itemDoorShutters[itemWp.intakeShutterIdx], 0);
        }
      } else {
      // 2. Advance 10-second frequency cycle timer
      cycleTimer += deltaTime;

      // Update warning lights for each crate conveyor
      // "Adicione luzes para cada esteira de caixa que avisa antes que uma caixa chegará.
      // A luz deve ser vermelha, ficando verde quando a está prestes a sair pela porta,
      // ficando vermelha quando a caixa for pega pela garra."
      const WARNING_LEAD_TIME = 2.0;
      let greenTrack = -1;
      if (!isThrowingActive) {
        if (cycleTimer >= (SPAWN_INTERVAL - WARNING_LEAD_TIME)) {
          greenTrack = upcomingTrack;
        }
      } else {
        // Active delivery: stays green until the claw physically clamps onto the box at 3.6s
        if (throwAnimTimer < 3.6) {
          greenTrack = activeTrack;
        }
      }

      for (let t = 0; t < 4; t++) {
        setCrateConveyorLightState(t, t === greenTrack);
      }

      // Advance warning and door opening before cycle begins
      // "As portas devem se abrir antes de qualquer item ou bloco passar.
      // Cada porta deve se fechar quando de fato um item ou bloco passar, não podendo ser antes ou durante, apenas depois que um bloco ou item passar."
      const PRE_OPEN_LEAD_TIME = 0.8; // doors begin opening 0.8s before the item or crate emerges
      const DOOR_TRANSITION = 0.5; // smooth sliding duration

      // Calculate crate door open fraction for all 4 tracks
      for (let t = 0; t < 4; t++) {
        let openFraction = 0;
        if (!isThrowingActive) {
          if (t === upcomingTrack && cycleTimer >= (SPAWN_INTERVAL - PRE_OPEN_LEAD_TIME)) {
            // Door opens smoothly before the box appears!
            openFraction = Math.min(1, (cycleTimer - (SPAWN_INTERVAL - PRE_OPEN_LEAD_TIME)) / DOOR_TRANSITION);
          }
        } else if (t === activeTrack) {
          // While active:
          // Crate travels from door (0.0s) and completely clears the door at ~0.9s.
          // From 0.0s to 0.9s: door MUST stay fully open (1.0).
          // After 0.9s: crate has safely and completely passed through. Door smoothly closes from 0.9s to 1.5s!
          if (throwAnimTimer <= 0.9) {
            openFraction = 1.0;
          } else if (throwAnimTimer <= 0.9 + DOOR_TRANSITION) {
            openFraction = 1.0 - ((throwAnimTimer - 0.9) / DOOR_TRANSITION);
          } else {
            openFraction = 0.0;
          }
        }
        setDoubleDoorOpen(doorShutters[t], openFraction);
      }

      // Calculate cascading item doors (exit Door 1 and intake Door 2)
      for (let t = 0; t < 4; t++) {
        const itemWp = getItemWaypoints(t);
        let exitOpen = 0;
        let intakeOpen = 0;

        if (!isThrowingActive) {
          // If upcoming cycle has an item passing, open the exit door beforehand!
          if (t === upcomingTrack && upcomingHasItem && cycleTimer >= (SPAWN_INTERVAL - PRE_OPEN_LEAD_TIME)) {
            exitOpen = Math.min(1, (cycleTimer - (SPAWN_INTERVAL - PRE_OPEN_LEAD_TIME)) / DOOR_TRANSITION);
          }
        } else if (t === activeTrack && activeItemType !== null) {
          // 1. Exit Door 1 on wall:
          // Item emerges from wall tunnel at 0.0s and clears door at ~0.7s.
          // Door stays fully open until item has passed (0.7s), then smoothly closes (0.7s to 1.2s)!
          if (throwAnimTimer <= 0.7) {
            exitOpen = 1.0;
          } else if (throwAnimTimer <= 0.7 + DOOR_TRANSITION) {
            exitOpen = 1.0 - ((throwAnimTimer - 0.7) / DOOR_TRANSITION);
          } else {
            exitOpen = 0.0;
          }

          // 2. Intake Door 2 on wall:
          // Item approaches wall door along Lower Segment 3 and enters door tunnel at 8.0s.
          // Door opens in advance at 7.2s - 7.6s.
          // Door STAYS OPEN while item enters wall tunnel (7.6s - 8.2s).
          // Door CLOSES after item enters (8.2s - 8.7s).
          // Item stays VISIBLE inside wall tunnel while door closes, and ONLY disappears AFTER door is 100% closed (at 9.0s)!
          if (throwAnimTimer < 7.2) {
            intakeOpen = 0.0;
          } else if (throwAnimTimer <= 7.6) {
            intakeOpen = (throwAnimTimer - 7.2) / 0.4; // opens before item arrives
          } else if (throwAnimTimer <= 8.2) {
            intakeOpen = 1.0; // stays open while item enters tunnel
          } else if (throwAnimTimer <= 8.7) {
            intakeOpen = 1.0 - ((throwAnimTimer - 8.2) / 0.5); // closes after item has entered
          } else {
            intakeOpen = 0.0; // completely closed
          }
        }

        setDoubleDoorOpen(itemDoorShutters[itemWp.exitShutterIdx], exitOpen);
        setDoubleDoorOpen(itemDoorShutters[itemWp.intakeShutterIdx], intakeOpen);
      }

      if (cycleTimer >= SPAWN_INTERVAL && !isThrowingActive) {
        cycleTimer = 0.0;
        isThrowingActive = true;
        throwAnimTimer = 0.0;
        activeTrack = upcomingTrack;
        upcomingTrack = Math.floor(Math.random() * 4);
        targetArenaCell = findAvailableArenaCell(state);

        // Apply pre-selected item decision for this cycle
        activeItemType = upcomingHasItem ? upcomingItemType : null;
        // Pre-select for the NEXT cycle so the door can open in advance!
        upcomingHasItem = Math.random() < 0.5;
        upcomingItemType = upcomingHasItem
          ? FACTORY_POWERUP_TYPES[Math.floor(Math.random() * FACTORY_POWERUP_TYPES.length)]
          : null;

        if (activeBeltItemChild) {
          activeBeltItemChild.visible = false;
          activeBeltItemChild = null;
        }
        if (activeBadgeItemChild) {
          activeBadgeItemChild.visible = false;
          activeBadgeItemChild = null;
        }

        if (activeItemType !== null) {
          const pooledBelt = beltItemPool.get(activeItemType) ?? null;
          if (pooledBelt) {
            pooledBelt.visible = true;
            activeBeltItemChild = pooledBelt;
          }
          activeItemOnBeltGroup.visible = true;

          const pooledBadge = badgeItemPool.get(activeItemType) ?? null;
          if (pooledBadge) {
            pooledBadge.visible = true;
            activeBadgeItemChild = pooledBadge;
          }
          carriedItemBadgeGroup.visible = false;
          currentCarriedItem = activeItemType;
        } else {
          activeItemType = null;
          activeItemOnBeltGroup.visible = false;
          carriedItemBadgeGroup.visible = false;
          currentCarriedItem = null;
        }
      }

      // Animate item traveling along the 3-tiered cascading conveyor with physical gravity drops at the gaps
      // "As portas em que os itens vão entrar devem abrir, deixar o item entrar e fechar. O item pode sumir apenas após isso."
      if (isThrowingActive && activeItemType !== null) {
        const itemWp = getItemWaypoints(activeTrack);
        if (throwAnimTimer <= 9.0) {
          activeItemOnBeltGroup.visible = true;
          activeItemOnBeltGroup.rotation.y = time * 3.5;

          if (throwAnimTimer <= 1.9) {
            // Stage 1: Item rolls along Upper Segment 1 from deep behind Door 1 (start -> gap1)
            const tSeg1 = throwAnimTimer / 1.9;
            activeItemOnBeltGroup.position.lerpVectors(itemWp.start, itemWp.gap1, tSeg1);
          } else if (throwAnimTimer <= 2.25) {
            // Stage 2: Item drops at Gap 1 ("falha") from Upper Segment 1 to Middle Segment 2 (gap1 -> seg2Start)
            const tDrop1 = (throwAnimTimer - 1.9) / 0.35;
            activeItemOnBeltGroup.position.lerpVectors(itemWp.gap1, itemWp.seg2Start, tDrop1);
            // Parabolic dip during drop
            activeItemOnBeltGroup.position.y += Math.sin(tDrop1 * Math.PI) * 0.12;
          } else if (throwAnimTimer <= 6.65) {
            // Stage 3: Item rolls along Middle Segment 2 (seg2Start -> gap2)
            const tSeg2 = (throwAnimTimer - 2.25) / 4.4;
            activeItemOnBeltGroup.position.lerpVectors(itemWp.seg2Start, itemWp.gap2, tSeg2);
          } else if (throwAnimTimer <= 7.0) {
            // Stage 4: Item drops at Gap 2 ("falha") from Middle Segment 2 to Lower Segment 3 (gap2 -> seg3Start)
            const tDrop2 = (throwAnimTimer - 6.65) / 0.35;
            activeItemOnBeltGroup.position.lerpVectors(itemWp.gap2, itemWp.seg3Start, tDrop2);
            activeItemOnBeltGroup.position.y += Math.sin(tDrop2 * Math.PI) * 0.1;
          } else {
            // Stage 5: Item rolls along Lower Segment 3 straight deep into wall Door 2 tunnel (seg3Start -> end)
            const tSeg3 = Math.min(1.0, (throwAnimTimer - 7.0) / 1.2);
            activeItemOnBeltGroup.position.lerpVectors(itemWp.seg3Start, itemWp.end, tSeg3);
          }
        } else {
          // Despawns ONLY AFTER Door 2 has completely closed (at 9.0s)!
          activeItemOnBeltGroup.visible = false;
        }
      } else {
        activeItemOnBeltGroup.visible = false;
      }

      // Animate ground impact ring if active
      if (impactRing.visible) {
        impactAnimTimer += deltaTime;
        if (impactAnimTimer < 0.5) {
          const tRing = impactAnimTimer / 0.5;
          const s = 1.0 + tRing * 2.2;
          impactRing.scale.set(s, s, s);
          impactRingMat.opacity = (1.0 - tRing) * 0.9;
        } else {
          impactRing.visible = false;
        }
      }

      // 3. Animate the active crate delivery & robot throw sequence
      if (isThrowingActive) {
        throwAnimTimer += deltaTime;
        const waypoints = getTrackWaypoints(activeTrack);
        const robot = robotArms[waypoints.robotIndex];

        if (!targetArenaCell) {
          targetArenaCell = findAvailableArenaCell(state);
        }

        // Exact box pickup coordinates on resting platform
        // Box center is at y = convHeight + 0.475 = 1.025
        const boxRestCenterY = convHeight + 0.475;
        const boxRestPos = _boxRestPos.set(
          waypoints.platformPos.x,
          boxRestCenterY,
          waypoints.platformPos.z
        );

        // ====================================================================
        // PHASE 1: Exit wall door & travel along conveyor straight to Platform (0.0s to 2.0s)
        // Box spawns behind the wall door (waypoints.door) and emerges through the open double doors
        // Claw is in persistent OPEN state (CLAW_OPEN_PINCH = 0.55)
        // ====================================================================
        if (throwAnimTimer <= 2.0) {
          activeBoxGroup.visible = true;
          const tFeeder = throwAnimTimer / 2.0;
          activeBoxGroup.position.lerpVectors(waypoints.door, waypoints.platformPos, tFeeder);
          activeBoxGroup.rotation.set(0, 0, 0);

          if (currentCarriedItem !== null) {
            carriedItemBadgeGroup.visible = true;
            carriedItemBadgeGroup.rotation.y = time * 3.5;
          } else {
            carriedItemBadgeGroup.visible = false;
          }

          // Robot prepares in elbow-up stance above platform with claw wide open
          _hoverTargetPos.set(boxRestPos.x, boxRestCenterY + 1.8, boxRestPos.z);
          const hoverIK = solveRobotArmIK(robot.group.position, _hoverTargetPos, ARM_L1, ARM_L2, CLAW_LEN);
          robot.targetPose.turntableY = hoverIK.turntableY;
          robot.targetPose.shoulderX = hoverIK.shoulderX;
          robot.targetPose.elbowX = hoverIK.elbowX;
          robot.targetPose.wristX = hoverIK.wristX;
          robot.targetPose.clawPinch = CLAW_OPEN_PINCH; // wide open (>2x box width!)
        }
        // ====================================================================
        // PHASE 2: Box RESTS on the Platform & stays COMPLETELY LOCKED! (2.0s to 3.6s)
        // "onde a caixa repousa antes do robô pegar"
        // Claw visibly descends straight down over the box with huge visible air clearance!
        // ====================================================================
        else if (throwAnimTimer <= 3.6) {
          activeBoxGroup.visible = true;
          // THE BOX IS 100% LOCKED AND IMMOBILE ON THE RESTING PLATFORM:
          activeBoxGroup.position.copy(waypoints.platformPos);
          activeBoxGroup.rotation.set(0, 0, 0);

          const tReach = (throwAnimTimer - 2.0) / 1.6;

          if (tReach < 0.4) {
            // Sub-phase 2A: Robot stretches out to hover at height Y = 2.8 directly over the resting platform
            _hoverTargetPos.set(boxRestPos.x, boxRestCenterY + 1.8, boxRestPos.z);
            const hoverIK = solveRobotArmIK(robot.group.position, _hoverTargetPos, ARM_L1, ARM_L2, CLAW_LEN);
            robot.targetPose.turntableY = hoverIK.turntableY;
            robot.targetPose.shoulderX = hoverIK.shoulderX;
            robot.targetPose.elbowX = hoverIK.elbowX;
            robot.targetPose.wristX = hoverIK.wristX;
            robot.targetPose.clawPinch = CLAW_OPEN_PINCH; // wide open
          } else {
            // Sub-phase 2B: THE CLAW VISIBLY DESCENDS DOWN ALL THE WAY ONTO THE BOX!
            // Elbow-up IK keeps the elbow arched high at Y ~ 2.9m while the wide open claw descends!
            const tDescend = (tReach - 0.4) / 0.6;
            const currentY = THREE.MathUtils.lerp(boxRestCenterY + 1.8, boxRestCenterY, tDescend);
            _descendTargetPos.set(boxRestPos.x, currentY, boxRestPos.z);
            const descendIK = solveRobotArmIK(robot.group.position, _descendTargetPos, ARM_L1, ARM_L2, CLAW_LEN);

            robot.targetPose.turntableY = descendIK.turntableY;
            robot.targetPose.shoulderX = descendIK.shoulderX;
            robot.targetPose.elbowX = descendIK.elbowX;
            robot.targetPose.wristX = descendIK.wristX;
            robot.targetPose.clawPinch = CLAW_OPEN_PINCH; // wide open flanking the box!
          }
        }
        // ====================================================================
        // PHASE 3: Claw physically clamps onto box sides and locks ("agarrá-la") (3.6s to 4.2s)
        // Pincers close to CLAW_CLOSED_PINCH = 0.0, fitting the 0.95m box with zero gap!
        // ====================================================================
        else if (throwAnimTimer <= 4.2) {
          activeBoxGroup.visible = true;
          const tClamp = (throwAnimTimer - 3.6) / 0.6;

          // Arm holds claw directly on the box with elbow high in the air
          const clampIK = solveRobotArmIK(robot.group.position, boxRestPos, ARM_L1, ARM_L2, CLAW_LEN);
          robot.targetPose.turntableY = clampIK.turntableY;
          robot.targetPose.shoulderX = clampIK.shoulderX;
          robot.targetPose.elbowX = clampIK.elbowX;
          robot.targetPose.wristX = clampIK.wristX;

          // Pincer jaws clamp shut from 0.55 down to 0.0 (EXACT BOX WIDTH! ZERO GAP!)
          robot.targetPose.clawPinch = THREE.MathUtils.lerp(
            CLAW_OPEN_PINCH,
            CLAW_CLOSED_PINCH,
            Math.min(1.0, tClamp * 1.4)
          );

          // Box remains locked on platform surface until fully clamped
          activeBoxGroup.position.copy(waypoints.platformPos);
          activeBoxGroup.rotation.set(0, 0, 0);
        }
        // ====================================================================
        // PHASE 4: LIFT BOX OFF PLATFORM ("levantá-la") (4.2s to 5.2s)
        // Claw stays tightly clamped on the box (CLAW_CLOSED_PINCH = 0.0)
        // ====================================================================
        else if (throwAnimTimer <= 5.2) {
          activeBoxGroup.visible = true;
          const tLift = (throwAnimTimer - 4.2) / 1.0;

          // Re-verify target arena cell right before throw
          targetArenaCell = findAvailableArenaCell(state);

          const aimAngle = Math.atan2(
            targetArenaCell.x - robot.group.position.x,
            targetArenaCell.y - robot.group.position.z
          );

          const pickAngle = Math.atan2(
            boxRestPos.x - robot.group.position.x,
            boxRestPos.z - robot.group.position.z
          );

          // Smoothly lift the box up off the platform using elbow-up IK
          const currentLiftY = THREE.MathUtils.lerp(boxRestCenterY, 3.8, Math.min(1.0, tLift * 1.2));
          _liftTargetPos.set(boxRestPos.x, currentLiftY, boxRestPos.z);
          const liftIK = solveRobotArmIK(robot.group.position, _liftTargetPos, ARM_L1, ARM_L2, CLAW_LEN);

          robot.targetPose.turntableY = THREE.MathUtils.lerp(pickAngle, aimAngle, tLift);
          robot.targetPose.shoulderX = liftIK.shoulderX;
          robot.targetPose.elbowX = liftIK.elbowX;
          robot.targetPose.wristX = liftIK.wristX;
          robot.targetPose.clawPinch = CLAW_CLOSED_PINCH; // locked flush onto box!

          // Box is firmly attached to the claw tip!
          robot.clawGripAnchor.getWorldPosition(_tempVecA);
          robot.clawGripAnchor.getWorldQuaternion(_tempQuatA);
          activeBoxGroup.position.copy(_tempVecA);
          activeBoxGroup.quaternion.copy(_tempQuatA);
        }
        // ====================================================================
        // PHASE 5: Deep Wind-Up / Cock Back (5.2s to 5.6s)
        // Claw stays closed holding the box (CLAW_CLOSED_PINCH = 0.0)
        // ====================================================================
        else if (throwAnimTimer <= 5.6) {
          activeBoxGroup.visible = true;
          const tWind = (throwAnimTimer - 5.2) / 0.4;

          const aimAngle = Math.atan2(
            targetArenaCell.x - robot.group.position.x,
            targetArenaCell.y - robot.group.position.z
          );
          robot.targetPose.turntableY = aimAngle;

          // Pull arm back into a heavy wind-up, elbow arched high
          robot.targetPose.shoulderX = THREE.MathUtils.lerp(0.15, -0.4, tWind);
          robot.targetPose.elbowX = THREE.MathUtils.lerp(1.2, 1.5, tWind);
          robot.targetPose.wristX = THREE.MathUtils.lerp(0.4, -0.2, tWind);
          robot.targetPose.clawPinch = CLAW_CLOSED_PINCH; // closed tight!

          // Box tracks claw
          robot.clawGripAnchor.getWorldPosition(_tempVecA);
          robot.clawGripAnchor.getWorldQuaternion(_tempQuatA);
          activeBoxGroup.position.copy(_tempVecA);
          activeBoxGroup.quaternion.copy(_tempQuatA);
        }
        // ====================================================================
        // PHASE 6: Explosive Forward Whip Throw & Immediate Claw Release (5.6s to 5.9s)
        // "assim que a caixa sair da garra, a garra deve se abrir denovo, mantendo a abertura até a próxima caixa"
        // ====================================================================
        else if (throwAnimTimer <= 5.9) {
          activeBoxGroup.visible = true;
          const tWhip = (throwAnimTimer - 5.6) / 0.3;

          const aimAngle = Math.atan2(
            targetArenaCell.x - robot.group.position.x,
            targetArenaCell.y - robot.group.position.z
          );
          robot.targetPose.turntableY = aimAngle;

          // Cubic acceleration forward whip
          const whipEase = tWhip * tWhip;
          robot.targetPose.shoulderX = THREE.MathUtils.lerp(-0.4, 0.7, whipEase);
          robot.targetPose.elbowX = THREE.MathUtils.lerp(1.5, 0.4, whipEase);
          robot.targetPose.wristX = THREE.MathUtils.lerp(-0.2, 0.6, whipEase);

          // AT THE APEX OF THROW (tWhip > 0.85): Claw SNAPS OPEN and STAYS OPEN!
          if (tWhip > 0.85) {
            robot.targetPose.clawPinch = CLAW_OPEN_PINCH; // OPENS WIDE AGAIN AND MAINTAINS IT!
            // Box is released, record launch point
            robot.clawGripAnchor.getWorldPosition(releaseWorldPos);
          } else {
            robot.targetPose.clawPinch = CLAW_CLOSED_PINCH;
            robot.clawGripAnchor.getWorldPosition(_tempVecA);
            robot.clawGripAnchor.getWorldQuaternion(_tempQuatA);
            activeBoxGroup.position.copy(_tempVecA);
            activeBoxGroup.quaternion.copy(_tempQuatA);
          }
        }
        // ====================================================================
        // PHASE 7: High Ballistic Flight Arc & Arm Follow-Through (5.9s to 6.9s)
        // Claw MAINTAINS ITS OPEN APERTURE (CLAW_OPEN_PINCH = 0.55)
        // ====================================================================
        else if (throwAnimTimer <= 6.9) {
          activeBoxGroup.visible = true;
          const tFlight = (throwAnimTimer - 5.9) / 1.0;

          const targetX = targetArenaCell.x;
          const targetZ = targetArenaCell.y;

          // Robot arm follow-through and deceleration, keeping claw wide open!
          robot.targetPose.shoulderX = 0.35;
          robot.targetPose.elbowX = 0.8;
          robot.targetPose.wristX = 0.3;
          robot.targetPose.clawPinch = CLAW_OPEN_PINCH; // MAINTAINS OPEN APERTURE!

          // Parabolic trajectory in XZ
          const flightX = THREE.MathUtils.lerp(releaseWorldPos.x, targetX, tFlight);
          const flightZ = THREE.MathUtils.lerp(releaseWorldPos.z, targetZ, tFlight);

          // High parabolic arc: reaches peak height Y ~ 10.5 units!
          // Arena pillars are only at height <= 1.2 units!
          // Flight path flies completely above every pillar, never touching or clipping!
          const linearY = THREE.MathUtils.lerp(releaseWorldPos.y, 0.0, tFlight);
          const arcApex = Math.sin(tFlight * Math.PI) * 8.5;
          const flightY = Math.max(0.0, linearY + arcApex);

          activeBoxGroup.position.set(flightX, flightY, flightZ);

          // Tumbling rotation in flight imparted by the throw
          activeBoxGroup.rotation.x = tFlight * Math.PI * 4.0;
          activeBoxGroup.rotation.y = tFlight * Math.PI * 3.0;
          activeBoxGroup.rotation.z = Math.sin(tFlight * Math.PI * 2.0) * 0.7;
        }
        // ====================================================================
        // PHASE 8: Landing, Impact & Placement as Soft Block (6.9s to 7.5s)
        // Robot returns to rest with claw OPEN, ready for next cycle!
        // ====================================================================
        else {
          const targetX = targetArenaCell.x;
          const targetY = targetArenaCell.y;
          const cellKey = `${targetX},${targetY}`;

          if (!landedBlockMap.has(cellKey)) {
            activeBoxGroup.visible = false;

            // Permanent soft block mesh placed in arena
            const placedBox = createSoftBlockMesh('factory');
            placedBox.position.set(targetX, 0.0, targetY);
            landedBlocksGroup.add(placedBox);
            landedBlockMap.set(cellKey, placedBox);

            // Ground impact shockwave ring
            impactRing.position.set(targetX, 0.05, targetY);
            impactRing.scale.set(1, 1, 1);
            impactRingMat.opacity = 0.9;
            impactRing.visible = true;
            impactAnimTimer = 0.0;

            // Register into game state grid so collision, bombs, and destruction work seamlessly
            if (state?.grid && state.grid[targetY] && state.grid[targetY][targetX]) {
              state.grid[targetY][targetX].type = 'soft_block';
              setGridCellItem(state, targetX, targetY, currentCarriedItem);
            }
            carriedItemBadgeGroup.visible = false;
          }

          // Return robot arm to default resting pose with claw wide OPEN
          robot.targetPose.turntableY = cornerPositions[waypoints.robotIndex].defaultRotY;
          robot.targetPose.shoulderX = 0.35;
          robot.targetPose.elbowX = 0.8;
          robot.targetPose.wristX = 0.3;
          robot.targetPose.clawPinch = CLAW_OPEN_PINCH; // MAINTAINED OPEN UNTIL NEXT BOX!

          if (throwAnimTimer >= THROW_TOTAL_DURATION) {
            isThrowingActive = false;
          }
        }
      }
      }

      // 4. Smooth kinematic interpolation & Frustum/Distance LOD matrix updates for all 4 robot arms
      for (let idx = 0; idx < robotArms.length; idx++) {
        const robot = robotArms[idx];
        const isThisRobotActive =
          isThrowingActive && getTrackWaypoints(activeTrack).robotIndex === idx;

        // Frustum & Distance LOD Check
        const lodInfo = isThisRobotActive
          ? { isVisible: true, isFar: false }
          : getRobotLOD(robot.group.position, camera);

        if (!lodInfo.isVisible) {
          // Completely culled by camera frustum: hide mesh group & bypass matrix calculations!
          robot.group.visible = false;
          continue;
        }

        robot.group.visible = true;

        // Inactive distant arms (LOD 1): throttle joint lerp math to alternating frames for FPS gain
        if (!isThisRobotActive && lodInfo.isFar && factoryFrameCount % 2 !== 0) {
          continue;
        }

        if (!isThisRobotActive) {
          const idleWave = Math.sin(time * 1.5 + idx * 1.5) * 0.05;
          robot.targetPose.shoulderX = 0.35 + idleWave;
          robot.targetPose.elbowX = 0.8 - idleWave * 0.5;
          robot.targetPose.wristX = 0.3 + idleWave * 0.25;
          robot.targetPose.clawPinch = CLAW_OPEN_PINCH; // MAINTAINED OPEN UNTIL NEXT BOX!
        }

        const effectiveDelta = (!isThisRobotActive && lodInfo.isFar) ? deltaTime * 2.0 : deltaTime;
        const lerpSpeed = isThisRobotActive ? effectiveDelta * 8.0 : effectiveDelta * 4.5;

        robot.currentPose.turntableY = THREE.MathUtils.lerp(
          robot.currentPose.turntableY,
          robot.targetPose.turntableY,
          lerpSpeed
        );
        robot.currentPose.shoulderX = THREE.MathUtils.lerp(
          robot.currentPose.shoulderX,
          robot.targetPose.shoulderX,
          lerpSpeed
        );
        robot.currentPose.elbowX = THREE.MathUtils.lerp(
          robot.currentPose.elbowX,
          robot.targetPose.elbowX,
          lerpSpeed
        );
        robot.currentPose.wristX = THREE.MathUtils.lerp(
          robot.currentPose.wristX,
          robot.targetPose.wristX,
          lerpSpeed
        );
        robot.currentPose.clawPinch = THREE.MathUtils.lerp(
          robot.currentPose.clawPinch,
          robot.targetPose.clawPinch,
          lerpSpeed * 2.2
        );

        robot.turntable.rotation.y = robot.currentPose.turntableY;
        robot.shoulder.rotation.x = robot.currentPose.shoulderX;
        robot.elbow.rotation.x = robot.currentPose.elbowX;
        robot.wrist.rotation.x = robot.currentPose.wristX;

        // Clean outwards hinge rotation:
        robot.leftPincer.rotation.z = robot.currentPose.clawPinch;
        robot.rightPincer.rotation.z = -robot.currentPose.clawPinch;

        // Immediately update active joint hierarchy matrix world for frame-perfect claw grip anchor sync
        robot.turntable.updateMatrixWorld(false);
      }

      // 5. Check if any dynamically landed blocks have been destroyed by bombs
      if (state?.destroyedBlocks && state.destroyedBlocks.length > 0) {
        const dBlocks = state.destroyedBlocks;
        for (let di = 0; di < dBlocks.length; di++) {
          const db = dBlocks[di];
          const key = `${db.x},${db.y}`;
          const mesh = landedBlockMap.get(key);
          if (mesh) {
            landedBlocksGroup.remove(mesh);
            landedBlockMap.delete(key);
          }
        }
      }
    },
    dispose: () => {
      disposeObjectSafely(activeItemOnBeltGroup);
      disposeObjectSafely(carriedItemBadgeGroup);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      factoryLight.dispose();
    },
  };
}
