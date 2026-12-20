/**
 * MechaBombers - Spaceship Orbital Hangar Stage
 * Rich interior starship hangar bay for 3D character, mount, and item inspection:
 * - Flush titanium launch deck at Y = 0 (zero raised pedestal)
 * - Panoramic armored orbital viewport with starfield, nebula glow & ringed planet
 * - Structural starship hull ribs, overhead gantry trusses & volumetric spotlight cones
 * - Flanking docking pylons, diagnostic consoles, power conduits & cargo canisters
 * - Dynamic theme (midnight tactical vs sunlit orbital deck) & active subject color sync
 */

import * as THREE from 'three';
import { createStylizedMaterial } from './stylizedLighting';

export interface SpaceshipHangarStageHandle {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
  setTheme: (isDark: boolean) => void;
  setAccentColor: (hex: number) => void;
  dispose: () => void;
}

const _tmpObj = new THREE.Object3D();

// Module-cached procedural textures so rapid screen opens/closes never stall
const cachedFloorTex: Record<'dark' | 'light', THREE.CanvasTexture | null> = {
  dark: null,
  light: null,
};
let cachedConsoleTex: THREE.CanvasTexture | null = null;
const cachedSpaceWindowTex: Record<'dark' | 'light', THREE.CanvasTexture | null> = {
  dark: null,
  light: null,
};

function getFloorTexture(isDark: boolean, maxAniso: number): THREE.CanvasTexture {
  const key = isDark ? 'dark' : 'light';
  const existing = cachedFloorTex[key];
  if (existing) return existing;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;

    // Titanium spaceship deck base
    const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, size * 0.54);
    if (isDark) {
      grad.addColorStop(0, '#1e2f4f');
      grad.addColorStop(0.42, '#132038');
      grad.addColorStop(1, '#091120');
    } else {
      grad.addColorStop(0, '#e6eef8');
      grad.addColorStop(0.45, '#cbd8ea');
      grad.addColorStop(1, '#8fa6c4');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Modular starship hull deck plating grid
    const step = 64;
    ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(15, 43, 91, 0.14)';
    ctx.lineWidth = 1.5;
    for (let x = 0; x <= size; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
    for (let y = 0; y <= size; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }

    // Sub-plate seams & corner rivets
    ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.18)' : 'rgba(15, 43, 91, 0.2)';
    for (let gx = 0; gx < size; gx += step) {
      for (let gy = 0; gy < size; gy += step) {
        if (((gx + gy) / step) % 2 === 0) {
          ctx.fillRect(gx + 5, gy + 5, 2.5, 2.5);
          ctx.fillRect(gx + step - 7.5, gy + 5, 2.5, 2.5);
          ctx.fillRect(gx + 5, gy + step - 7.5, 2.5, 2.5);
          ctx.fillRect(gx + step - 7.5, gy + step - 7.5, 2.5, 2.5);
        }
      }
    }

    // Flush Drop-Bay Circular Markings
    ctx.beginPath();
    ctx.arc(cx, cy, 124, 0, Math.PI * 2);
    ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.28)' : 'rgba(2, 132, 199, 0.34)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Dashed caution ring around the flush landing zone
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle =
        i % 2 === 0
          ? isDark
            ? 'rgba(250, 204, 21, 0.44)'
            : 'rgba(234, 179, 8, 0.65)'
          : isDark
          ? 'rgba(15, 23, 42, 0.55)'
          : 'rgba(30, 41, 59, 0.22)';
      ctx.fillRect(102, -4, 14, 8);
      ctx.restore();
    }
    ctx.restore();

    // Inner crosshair & deck bay stencil
    ctx.strokeStyle = isDark ? 'rgba(125, 211, 252, 0.22)' : 'rgba(15, 43, 91, 0.22)';
    ctx.lineWidth = 2;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * 42, cy + dy * 42);
      ctx.lineTo(cx + dx * 92, cy + dy * 92);
      ctx.stroke();
    }

    ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.34)' : 'rgba(15, 43, 91, 0.34)';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('DECK BAY-04 // MECHA LAUNCH PAD', cx, cy + 150);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  cachedFloorTex[key] = tex;
  return tex;
}

function getConsoleScreenTexture(): THREE.CanvasTexture {
  if (cachedConsoleTex) return cachedConsoleTex;
  const w = 256;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#061326';
    ctx.fillRect(0, 0, w, h);

    // Grid overlay
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Header strip
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(10, 10, w - 20, 18);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('SYS // HANGAR TELEMETRY', 16, 22);

    // Wireframe radar & telemetry bars
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(54, 88, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(54, 88, 16, 0, Math.PI * 2);
    ctx.stroke();

    const bars = [0.85, 0.62, 0.92, 0.48, 0.74];
    bars.forEach((v, idx) => {
      const bx = 104 + idx * 26;
      const bh = Math.round(v * 64);
      ctx.fillStyle = idx === 2 ? '#facc15' : '#38bdf8';
      ctx.fillRect(bx, 118 - bh, 16, bh);
    });

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 9px monospace';
    ctx.fillText('CORE SYNC: 99.8%', 104, 138);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedConsoleTex = tex;
  return tex;
}

function getSpaceBackdropTexture(isDark: boolean): THREE.CanvasTexture {
  const key = isDark ? 'dark' : 'light';
  const existing = cachedSpaceWindowTex[key];
  if (existing) return existing;

  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    if (isDark) {
      grad.addColorStop(0.0, '#020612');
      grad.addColorStop(0.55, '#07142e');
      grad.addColorStop(1.0, '#10244a');
    } else {
      grad.addColorStop(0.0, '#0b1e42');
      grad.addColorStop(0.45, '#1b4785');
      grad.addColorStop(0.85, '#3b82c4');
      grad.addColorStop(1.0, '#bae6fd');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle cosmic nebula glow streak
    const neb = ctx.createRadialGradient(w * 0.28, h * 0.38, 12, w * 0.28, h * 0.38, 190);
    neb.addColorStop(0, isDark ? 'rgba(56, 189, 248, 0.26)' : 'rgba(125, 211, 252, 0.36)');
    neb.addColorStop(0.5, isDark ? 'rgba(99, 102, 241, 0.12)' : 'rgba(96, 165, 250, 0.16)');
    neb.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, w, h);

    const neb2 = ctx.createRadialGradient(w * 0.78, h * 0.46, 10, w * 0.78, h * 0.46, 140);
    neb2.addColorStop(0, isDark ? 'rgba(244, 114, 182, 0.14)' : 'rgba(250, 204, 21, 0.18)');
    neb2.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = neb2;
    ctx.fillRect(0, 0, w, h);

    // Crisp deterministic starfield baked into cosmic vista
    for (let i = 0; i < 160; i++) {
      const sx = ((i * 7919) % 499) + 6;
      const sy = ((i * 4217) % 210) + 4;
      const r = i % 11 === 0 ? 1.6 : i % 3 === 0 ? 1.1 : 0.75;
      const alpha = isDark ? 0.55 + (i % 5) * 0.09 : 0.35 + (i % 4) * 0.08;
      ctx.fillStyle = i % 17 === 0 ? `rgba(186,230,253,${alpha})` : `rgba(255,255,255,${alpha})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedSpaceWindowTex[key] = tex;
  return tex;
}

export function buildSpaceshipHangarStage(
  scene: THREE.Scene,
  maxAniso: number,
  initialIsDark: boolean
): SpaceshipHangarStageHandle {
  const group = new THREE.Group();
  group.name = 'spaceship_orbital_hangar';

  const disposableGeoms: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableInstanced: THREE.InstancedMesh[] = [];

  const trackGeom = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeoms.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };
  const trackInst = (inst: THREE.InstancedMesh): THREE.InstancedMesh => {
    disposableInstanced.push(inst);
    return inst;
  };

  // 1. Flush Starship Hangar Deck (strictly Y = 0.0 so characters stand grounded on floor)
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: getFloorTexture(initialIsDark, maxAniso),
      roughness: 0.74,
      metalness: 0.18,
    })
  );
  const floorMesh = new THREE.Mesh(trackGeom(new THREE.CircleGeometry(15.5, 48)), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0;
  floorMesh.matrixAutoUpdate = false;
  floorMesh.updateMatrix();
  group.add(floorMesh);

  // Flush holographic launch pad rings & alignment crosshairs at Y = 0.002 (never protruding pedestal)
  const accentMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  const accentSoftMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );

  const outerFlushRing = new THREE.Mesh(trackGeom(new THREE.RingGeometry(0.68, 0.74, 48)), accentMat);
  outerFlushRing.rotation.x = -Math.PI / 2;
  outerFlushRing.position.y = 0.002;
  outerFlushRing.matrixAutoUpdate = false;
  outerFlushRing.updateMatrix();
  group.add(outerFlushRing);

  const innerFlushRing = new THREE.Mesh(
    trackGeom(new THREE.RingGeometry(0.46, 0.50, 36)),
    accentSoftMat
  );
  innerFlushRing.rotation.x = -Math.PI / 2;
  innerFlushRing.position.y = 0.002;
  innerFlushRing.matrixAutoUpdate = false;
  innerFlushRing.updateMatrix();
  group.add(innerFlushRing);

  // Flush radial deck power conduits radiating from central emitter pad toward pylons
  const conduitGeo = trackGeom(new THREE.PlaneGeometry(0.055, 2.2));
  const conduitInst = trackInst(new THREE.InstancedMesh(conduitGeo, accentSoftMat, 4));
  const conduitAngles = [-Math.PI * 0.75, -Math.PI * 0.25, Math.PI * 0.25, Math.PI * 0.75];
  conduitAngles.forEach((ang, idx) => {
    const dist = 1.82;
    _tmpObj.position.set(Math.sin(ang) * dist, 0.002, Math.cos(ang) * dist);
    _tmpObj.rotation.set(-Math.PI / 2, 0, -ang);
    _tmpObj.scale.set(1, 1, 1);
    _tmpObj.updateMatrix();
    conduitInst.setMatrixAt(idx, _tmpObj.matrix);
  });
  conduitInst.instanceMatrix.needsUpdate = true;
  conduitInst.matrixAutoUpdate = false;
  conduitInst.updateMatrix();
  group.add(conduitInst);

  // 2. Deep-Space Panoramic Backdrop & Ringed Planet beyond Rear Viewport
  const spaceDomeMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: getSpaceBackdropTexture(initialIsDark),
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    })
  );
  const spaceBackdrop = new THREE.Mesh(
    trackGeom(new THREE.CylinderGeometry(17.5, 17.5, 14, 24, 1, true, Math.PI * 0.55, Math.PI * 0.9)),
    spaceDomeMat
  );
  spaceBackdrop.position.set(0, 3.2, -1.5);
  spaceBackdrop.matrixAutoUpdate = false;
  spaceBackdrop.updateMatrix();
  group.add(spaceBackdrop);

  // Distant orbiting planet + planetary ring framed on left/center viewport behind the hero
  const planetGroup = new THREE.Group();
  planetGroup.position.set(-2.9, 2.25, -13.2);
  const planetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: initialIsDark ? 0x1d4ed8 : 0x2563eb,
      emissive: 0x0f172a,
      roughness: 0.72,
      metalness: 0.08,
      fog: false,
    })
  );
  const planetMesh = new THREE.Mesh(trackGeom(new THREE.SphereGeometry(1.55, 24, 18)), planetMat);
  planetGroup.add(planetMesh);

  const planetRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: initialIsDark ? 0x38bdf8 : 0x7dd3fc,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    })
  );
  const planetRing = new THREE.Mesh(trackGeom(new THREE.RingGeometry(2.05, 2.82, 42)), planetRingMat);
  planetRing.rotation.set(Math.PI * 0.36, 0.25, -0.32);
  planetGroup.add(planetRing);
  group.add(planetGroup);

  // Twinkling 3D parallax starfield points outside the bridge glass
  const starCount = 120;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const a = ((i * 37) % 100) / 100;
    const ang = -Math.PI * 0.42 + a * Math.PI * 0.84;
    const rad = 11.5 + (i % 5) * 0.85;
    starPositions[i * 3] = Math.sin(ang) * rad;
    starPositions[i * 3 + 1] = 0.7 + ((i * 19) % 52) * 0.1;
    starPositions[i * 3 + 2] = -Math.cos(ang) * rad - 0.8;
  }
  const starGeo = trackGeom(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xe0f2fe,
      size: 0.09,
      transparent: true,
      opacity: initialIsDark ? 0.88 : 0.55,
      fog: false,
    })
  );
  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.matrixAutoUpdate = false;
  starPoints.updateMatrix();
  group.add(starPoints);

  // 3. Armored Starship Interior Bulkhead Hull, Viewport Window Frame & Ribs
  const hullDarkMat = trackMat(
    createStylizedMaterial('metal', {
      color: initialIsDark ? 0x162238 : 0x334155,
    })
  );
  const hullMidMat = trackMat(
    createStylizedMaterial('painted_armor', {
      color: initialIsDark ? 0x243451 : 0x64748b,
    })
  );
  const cautionGoldMat = trackMat(
    createStylizedMaterial('metal', {
      color: 0xeab308,
    })
  );

  // Lower rear armored bulkhead sill (z = -6.8, leaves panoramic upper window open to cosmos)
  const sillWall = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(16, 0.85, 0.6)), hullDarkMat);
  sillWall.position.set(0, 0.425, -6.8);
  sillWall.matrixAutoUpdate = false;
  sillWall.updateMatrix();
  group.add(sillWall);

  const sillTrim = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(15.6, 0.08, 0.66)), hullMidMat);
  sillTrim.position.set(0, 0.88, -6.78);
  sillTrim.matrixAutoUpdate = false;
  sillTrim.updateMatrix();
  group.add(sillTrim);

  // Upper rear viewport header beam
  const headerWall = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(16, 1.35, 0.7)), hullDarkMat);
  headerWall.position.set(0, 4.35, -6.8);
  headerWall.matrixAutoUpdate = false;
  headerWall.updateMatrix();
  group.add(headerWall);

  // Diagonal reinforced viewport mullions (InstancedMesh)
  const mullionGeo = trackGeom(new THREE.BoxGeometry(0.18, 3.15, 0.24));
  const mullionPositions = [-5.4, -3.2, -1.0, 1.2, 3.4, 5.6];
  const mullionInst = trackInst(new THREE.InstancedMesh(mullionGeo, hullMidMat, mullionPositions.length));
  mullionPositions.forEach((mx, idx) => {
    _tmpObj.position.set(mx, 2.38, -6.72);
    _tmpObj.rotation.set(0, 0, mx * -0.025);
    _tmpObj.scale.set(1, 1, 1);
    _tmpObj.updateMatrix();
    mullionInst.setMatrixAt(idx, _tmpObj.matrix);
  });
  mullionInst.instanceMatrix.needsUpdate = true;
  mullionInst.matrixAutoUpdate = false;
  mullionInst.updateMatrix();
  group.add(mullionInst);

  // Sweeping Spaceship Bay Hull Ribs (z = -2.2, -4.0, -5.8)
  const ribDepths = [-2.2, -4.0, -5.8];
  const ribStripInst = trackInst(
    new THREE.InstancedMesh(trackGeom(new THREE.BoxGeometry(0.06, 2.25, 0.06)), accentMat, ribDepths.length * 2)
  );
  let stripIdx = 0;

  ribDepths.forEach((zPos, i) => {
    const span = 2.85 + i * 0.95;
    const hArch = 2.85 + i * 0.42;

    const colGeo = trackGeom(new THREE.BoxGeometry(0.28, hArch, 0.38));
    const leftCol = new THREE.Mesh(colGeo, hullDarkMat);
    leftCol.position.set(-span, hArch / 2, zPos);
    leftCol.rotation.z = -0.14;
    leftCol.matrixAutoUpdate = false;
    leftCol.updateMatrix();
    group.add(leftCol);

    const rightCol = new THREE.Mesh(colGeo, hullDarkMat);
    rightCol.position.set(span, hArch / 2, zPos);
    rightCol.rotation.z = 0.14;
    rightCol.matrixAutoUpdate = false;
    rightCol.updateMatrix();
    group.add(rightCol);

    const topBeam = new THREE.Mesh(
      trackGeom(new THREE.BoxGeometry(span * 1.92, 0.26, 0.36)),
      hullMidMat
    );
    topBeam.position.set(0, hArch, zPos);
    topBeam.matrixAutoUpdate = false;
    topBeam.updateMatrix();
    group.add(topBeam);

    // Illuminated vertical strip inlays along the ribs
    _tmpObj.position.set(-span + 0.17, hArch * 0.45, zPos + 0.18);
    _tmpObj.rotation.set(0, 0, -0.14);
    _tmpObj.scale.set(1, 0.9 + i * 0.12, 1);
    _tmpObj.updateMatrix();
    ribStripInst.setMatrixAt(stripIdx++, _tmpObj.matrix);

    _tmpObj.position.set(span - 0.17, hArch * 0.45, zPos + 0.18);
    _tmpObj.rotation.set(0, 0, 0.14);
    _tmpObj.scale.set(1, 0.9 + i * 0.12, 1);
    _tmpObj.updateMatrix();
    ribStripInst.setMatrixAt(stripIdx++, _tmpObj.matrix);
  });
  ribStripInst.instanceMatrix.needsUpdate = true;
  ribStripInst.matrixAutoUpdate = false;
  ribStripInst.updateMatrix();
  group.add(ribStripInst);

  // Longitudinal overhead gantry catwalk rails
  for (const gx of [-1.45, 1.45]) {
    const rail = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.16, 0.18, 6.2)), hullMidMat);
    rail.position.set(gx, 3.02, -4.1);
    rail.matrixAutoUpdate = false;
    rail.updateMatrix();
    group.add(rail);
  }

  // Subtle volumetric hangar spotlight beam cone illuminating the central deck pad
  const beamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: initialIsDark ? 0.055 : 0.032,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const beamCone = new THREE.Mesh(trackGeom(new THREE.ConeGeometry(1.45, 3.4, 24, 1, true)), beamMat);
  beamCone.position.set(0, 1.7, 0);
  beamCone.matrixAutoUpdate = false;
  beamCone.updateMatrix();
  group.add(beamCone);

  // 4. Flanking Energy Docking Pylons (4 corner stabilizers anchored at y = 0)
  const pylonCoords = [
    { x: -1.42, z: -1.52 },
    { x: 1.42, z: -1.52 },
    { x: -2.25, z: -3.25 },
    { x: 2.25, z: -3.25 },
  ];
  const pylonBaseGeo = trackGeom(new THREE.CylinderGeometry(0.16, 0.22, 0.24, 6));
  const pylonBodyGeo = trackGeom(new THREE.BoxGeometry(0.18, 0.92, 0.18));
  const pylonBeaconGeo = trackGeom(new THREE.BoxGeometry(0.08, 0.56, 0.20));

  const pylonBaseInst = trackInst(new THREE.InstancedMesh(pylonBaseGeo, hullDarkMat, pylonCoords.length));
  const pylonBodyInst = trackInst(new THREE.InstancedMesh(pylonBodyGeo, hullMidMat, pylonCoords.length));
  const pylonBeaconInst = trackInst(new THREE.InstancedMesh(pylonBeaconGeo, accentMat, pylonCoords.length));

  pylonCoords.forEach((pc, idx) => {
    const yaw = Math.atan2(-pc.x, -pc.z);
    _tmpObj.rotation.set(0, yaw, 0);
    _tmpObj.scale.set(1, 1, 1);

    _tmpObj.position.set(pc.x, 0.12, pc.z);
    _tmpObj.updateMatrix();
    pylonBaseInst.setMatrixAt(idx, _tmpObj.matrix);

    _tmpObj.position.set(pc.x, 0.58, pc.z);
    _tmpObj.updateMatrix();
    pylonBodyInst.setMatrixAt(idx, _tmpObj.matrix);

    _tmpObj.position.set(pc.x, 0.62, pc.z);
    _tmpObj.updateMatrix();
    pylonBeaconInst.setMatrixAt(idx, _tmpObj.matrix);
  });
  [pylonBaseInst, pylonBodyInst, pylonBeaconInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.matrixAutoUpdate = false;
    inst.updateMatrix();
    group.add(inst);
  });

  // 5. Engineering Diagnostic Console Monoliths (grounded on floor at left & rear flanks)
  const consoleScreenMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: getConsoleScreenTexture(),
    })
  );
  const consolePositions = [
    { x: -2.1, z: -1.15, ry: 0.52 },
    { x: 2.25, z: -2.55, ry: -0.58 },
  ];
  consolePositions.forEach((cp) => {
    const cGrp = new THREE.Group();
    cGrp.position.set(cp.x, 0, cp.z);
    cGrp.rotation.y = cp.ry;

    const ped = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.56, 0.72, 0.34)), hullDarkMat);
    ped.position.y = 0.36;
    cGrp.add(ped);

    const desk = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.64, 0.10, 0.44)), hullMidMat);
    desk.position.set(0, 0.74, 0.04);
    desk.rotation.x = 0.28;
    cGrp.add(desk);

    const screenFrame = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(0.62, 0.42, 0.06)), hullDarkMat);
    screenFrame.position.set(0, 1.02, -0.06);
    screenFrame.rotation.x = -0.18;
    cGrp.add(screenFrame);

    const screenFace = new THREE.Mesh(trackGeom(new THREE.PlaneGeometry(0.54, 0.34)), consoleScreenMat);
    screenFace.position.set(0, 1.02, -0.026);
    screenFace.rotation.x = -0.18;
    cGrp.add(screenFace);

    cGrp.matrixAutoUpdate = false;
    cGrp.updateMatrix();
    cGrp.traverse((ch) => {
      ch.matrixAutoUpdate = false;
      ch.updateMatrix();
    });
    group.add(cGrp);
  });

  // 6. Tactical Hangar Cargo Crates & Fuel Canisters (InstancedMesh, zero HUD clutter)
  const crateSpecs = [
    { x: -3.25, y: 0.24, z: -2.4, sx: 0.54, sy: 0.48, sz: 0.54, ry: 0.22 },
    { x: -3.45, y: 0.24, z: -3.05, sx: 0.48, sy: 0.48, sz: 0.48, ry: -0.14 },
    { x: -3.35, y: 0.66, z: -2.72, sx: 0.40, sy: 0.36, sz: 0.40, ry: 0.4 },
    { x: 3.15, y: 0.24, z: -3.85, sx: 0.58, sy: 0.48, sz: 0.52, ry: -0.25 },
    { x: 3.55, y: 0.24, z: -4.45, sx: 0.46, sy: 0.46, sz: 0.46, ry: 0.15 },
  ];
  const crateInst = trackInst(
    new THREE.InstancedMesh(trackGeom(new THREE.BoxGeometry(1, 1, 1)), hullMidMat, crateSpecs.length)
  );
  const canisterSpecs = [
    { x: -2.75, z: -3.95 },
    { x: -2.95, z: -4.25 },
    { x: 2.75, z: -4.25 },
  ];
  const canisterInst = trackInst(
    new THREE.InstancedMesh(
      trackGeom(new THREE.CylinderGeometry(0.14, 0.15, 0.54, 10)),
      cautionGoldMat,
      canisterSpecs.length
    )
  );
  crateSpecs.forEach((cs, idx) => {
    _tmpObj.position.set(cs.x, cs.y, cs.z);
    _tmpObj.rotation.set(0, cs.ry, 0);
    _tmpObj.scale.set(cs.sx, cs.sy, cs.sz);
    _tmpObj.updateMatrix();
    crateInst.setMatrixAt(idx, _tmpObj.matrix);
  });
  canisterSpecs.forEach((cn, idx) => {
    _tmpObj.position.set(cn.x, 0.27, cn.z);
    _tmpObj.rotation.set(0, 0, 0);
    _tmpObj.scale.set(1, 1, 1);
    _tmpObj.updateMatrix();
    canisterInst.setMatrixAt(idx, _tmpObj.matrix);
  });
  [crateInst, canisterInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.matrixAutoUpdate = false;
    inst.updateMatrix();
    group.add(inst);
  });

  // 7. Ambient Ionized Hangar Dust Motes
  const moteCount = 22;
  const moteMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.62,
    })
  );
  const moteInst = trackInst(
    new THREE.InstancedMesh(trackGeom(new THREE.OctahedronGeometry(0.032, 0)), moteMat, moteCount)
  );
  const moteSeeds = Array.from({ length: moteCount }, (_, i) => ({
    x: ((i * 1.87) % 6.2) - 3.1,
    baseY: 0.22 + ((i * 0.59) % 2.4),
    z: -0.35 - ((i * 0.89) % 4.9),
    speed: 0.28 + (i % 4) * 0.09,
    phase: i * 1.43,
  }));
  group.add(moteInst);

  scene.add(group);

  const update = (_dt: number, elapsed: number) => {
    // Slow majestic rotation of distant planet through the viewport
    planetMesh.rotation.y = elapsed * 0.028;

    for (let i = 0; i < moteCount; i++) {
      const s = moteSeeds[i];
      const yOffset = ((s.baseY + elapsed * s.speed) % 2.75) + 0.14;
      _tmpObj.position.set(s.x + Math.sin(elapsed * 0.85 + s.phase) * 0.14, yOffset, s.z);
      _tmpObj.rotation.set(elapsed * 0.7 + s.phase, elapsed * 1.05, 0);
      const pulse = 0.68 + Math.sin(elapsed * 2.1 + s.phase) * 0.28;
      _tmpObj.scale.setScalar(pulse);
      _tmpObj.updateMatrix();
      moteInst.setMatrixAt(i, _tmpObj.matrix);
    }
    moteInst.instanceMatrix.needsUpdate = true;
  };

  const setTheme = (isDark: boolean) => {
    floorMat.map = getFloorTexture(isDark, maxAniso);
    floorMat.needsUpdate = true;

    spaceDomeMat.map = getSpaceBackdropTexture(isDark);
    spaceDomeMat.needsUpdate = true;

    hullDarkMat.color.setHex(isDark ? 0x162238 : 0x334155);
    hullMidMat.color.setHex(isDark ? 0x243451 : 0x64748b);
    planetMat.color.setHex(isDark ? 0x1d4ed8 : 0x2563eb);
    planetRingMat.color.setHex(isDark ? 0x38bdf8 : 0x7dd3fc);
    starMat.opacity = isDark ? 0.88 : 0.55;
    beamMat.opacity = isDark ? 0.055 : 0.032;
  };

  const setAccentColor = (hex: number) => {
    accentMat.color.setHex(hex);
    accentSoftMat.color.setHex(hex);
    beamMat.color.setHex(hex);
    moteMat.color.setHex(hex);
  };

  const dispose = () => {
    disposableInstanced.forEach((inst) => inst.dispose());
    disposableGeoms.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
    // Note: cachedFloorTex, cachedConsoleTex, cachedSpaceWindowTex remain cached across opens
  };

  return {
    group,
    update,
    setTheme,
    setAccentColor,
    dispose,
  };
}
