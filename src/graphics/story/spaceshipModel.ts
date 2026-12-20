/**
 * MechaBombers - Sculpted Multi-Crew Bomber-One Aerospace Dropship & Landing Pad
 *
 * Clean non-overlapping architectural & aerospace assembly:
 * - Lower-mounted swept airfoil wings (port -Z & starboard +Z) leaving upper hull flanks clear
 * - Unobstructed "BOMBER-ONE" painted livery plaques mounted cleanly above the lower wings
 * - Aerodynamic faceted forward nose prow (no front ramp) with forward intake louvers & headlamps
 * - Recessed starboard (+Z) airlock doorway & articulated telescoping right-side boarding ramp
 * - 4 sculpted twin-wheel hydraulic landing gear bogies flush-grounded on pad surface (zero clipping)
 * - Zero idle hover bobbing while parked on the pad; only lifts off once crew boards
 */

import * as THREE from 'three';
import { makeSculptMat, makeLatheHullGeo, makeTaperedTubeGeo } from './storySculptKit';
import { BOMBER_ONE_CABIN_SEATS, BOMBER_ONE_REST_Y, BOMBER_ONE_STARBOARD_HATCH_X, BOMBER_ONE_STARBOARD_HATCH_Z } from './storyShipChoreography';

export interface BomberOneShipRefs {
  shipVessel: THREE.Group;
  rampPivot: THREE.Group;
  rampExtension: THREE.Group;
  rampDoorOuter: THREE.Mesh;
  rampOpenAngle: number;
  radarDish: THREE.Group;
  thrusterOuterFlames: THREE.Mesh[];
  thrusterInnerFlames: THREE.Mesh[];
  beaconLights: THREE.Mesh[];
  gearGroups: THREE.Group[];
  gearRestY: number;
  navStrobes: THREE.Mesh[];
  interiorLightMat: THREE.MeshBasicMaterial;
  padRingMat: THREE.MeshBasicMaterial | null;
  flameOuterMat: THREE.MeshBasicMaterial;
  flameInnerMat: THREE.MeshBasicMaterial;
}

function makeBomberOneLiveryTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 224;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#0f2557');
  grad.addColorStop(0.5, '#17377d');
  grad.addColorStop(1, '#0f2557');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle brushed metal highlight border
  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Gold horizontal pin-stripes
  ctx.fillStyle = '#facc15';
  ctx.fillRect(20, 18, w - 40, 10);
  ctx.fillRect(20, h - 28, w - 40, 10);

  // Aerospace left/right chevron accents
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(24, 42, 22, h - 84);
  ctx.fillRect(w - 46, 42, 22, h - 84);

  // Crisp bold stencil name
  ctx.save();
  ctx.translate(w * 0.5, h * 0.46);
  ctx.transform(1, 0, -0.14, 1, 0, 0);
  ctx.font = '900 96px "Arial Black", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#07152e';
  ctx.strokeText('BOMBER-ONE', 0, 0);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('BOMBER-ONE', 0, 0);
  ctx.restore();

  ctx.font = '800 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.fillText('MK-IV  //  ORBITA ALPHA', w * 0.5, h * 0.80);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeHazardStripeTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#facc15';
  for (let i = -size; i < size * 2; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 24, 0);
    ctx.lineTo(i + 24 + size, size);
    ctx.lineTo(i + size, size);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

/**
 * Builds a swept 3D trapezoidal airfoil wing extending strictly outward from z = 0 to z = side * span,
 * with explicit beveled camber and verified outward CCW winding on both port and starboard wings.
 */
function makeSweptWingGeo(
  side: -1 | 1,
  span: number,
  rootChord: number,
  tipChord: number,
  sweepBack: number,
  dihedralY: number,
  rootHalfThick: number,
  tipHalfThick: number
): THREE.BufferGeometry {
  const rLead = rootChord * 0.5;
  const rTrail = -rootChord * 0.5;
  const tipCenter = -sweepBack;
  const tLead = tipCenter + tipChord * 0.5;
  const tTrail = tipCenter - tipChord * 0.5;
  const zTip = side * span;

  const verts = [
    // Root (0..3)
    new THREE.Vector3(rLead, rootHalfThick * 0.72, 0),
    new THREE.Vector3(rTrail, rootHalfThick * 0.55, 0),
    new THREE.Vector3(rTrail, -rootHalfThick * 0.55, 0),
    new THREE.Vector3(rLead, -rootHalfThick * 0.72, 0),
    // Mid ridge bulge (4..7) at 25% span
    new THREE.Vector3(
      THREE.MathUtils.lerp(rLead, tLead, 0.25),
      THREE.MathUtils.lerp(rootHalfThick, tipHalfThick, 0.2) * 1.05 + dihedralY * 0.22,
      zTip * 0.25
    ),
    new THREE.Vector3(
      THREE.MathUtils.lerp(rTrail, tTrail, 0.25),
      THREE.MathUtils.lerp(rootHalfThick, tipHalfThick, 0.2) * 0.6 + dihedralY * 0.22,
      zTip * 0.25
    ),
    new THREE.Vector3(
      THREE.MathUtils.lerp(rTrail, tTrail, 0.25),
      -THREE.MathUtils.lerp(rootHalfThick, tipHalfThick, 0.2) * 0.55 + dihedralY * 0.22,
      zTip * 0.25
    ),
    new THREE.Vector3(
      THREE.MathUtils.lerp(rLead, tLead, 0.25),
      -THREE.MathUtils.lerp(rootHalfThick, tipHalfThick, 0.2) * 0.8 + dihedralY * 0.22,
      zTip * 0.25
    ),
    // Tip (8..11)
    new THREE.Vector3(tLead, dihedralY + tipHalfThick * 0.7, zTip),
    new THREE.Vector3(tTrail, dihedralY + tipHalfThick * 0.5, zTip),
    new THREE.Vector3(tTrail, dihedralY - tipHalfThick * 0.5, zTip),
    new THREE.Vector3(tLead, dihedralY - tipHalfThick * 0.7, zTip),
  ];

  const positions: number[] = [];
  const uvs: number[] = [];

  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    uvs.push(
      a.x * 0.25 + 0.5,
      Math.abs(a.z) / span,
      b.x * 0.25 + 0.5,
      Math.abs(b.z) / span,
      c.x * 0.25 + 0.5,
      Math.abs(c.z) / span
    );
  };

  const pushQuad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
    if (side > 0) {
      pushTri(a, b, c);
      pushTri(a, c, d);
    } else {
      pushTri(a, c, b);
      pushTri(a, d, c);
    }
  };

  for (const base of [0, 4]) {
    const nxt = base + 4;
    pushQuad(verts[base + 0], verts[nxt + 0], verts[nxt + 1], verts[base + 1]);
    pushQuad(verts[base + 1], verts[nxt + 1], verts[nxt + 2], verts[base + 2]);
    pushQuad(verts[base + 2], verts[nxt + 2], verts[nxt + 3], verts[base + 3]);
    pushQuad(verts[base + 3], verts[nxt + 3], verts[nxt + 0], verts[base + 0]);
  }

  pushQuad(verts[0], verts[1], verts[2], verts[3]);
  pushQuad(verts[11], verts[10], verts[9], verts[8]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function makeTailFinGeo(height: number, rootChord: number, tipChord: number, sweepBack: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(rootChord * 0.5, 0);
  s.lineTo(tipChord * 0.45 - sweepBack, height);
  s.lineTo(-tipChord * 0.55 - sweepBack, height);
  s.lineTo(-rootChord * 0.5, 0);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.04);
  return geo;
}

export function createBomberOneSpaceshipGroup(options?: { showExternalPad?: boolean }): THREE.Group {
  const showExternalPad = options?.showExternalPad ?? true;
  const root = new THREE.Group();
  root.name = 'story_bomber_one_root';

  const padSurfaceWorldY = showExternalPad ? 0.25 : 0.09;

  // --- 1. Grounded Metallic Landing Pad (planetary sectors only) ---
  let padRingMat: THREE.MeshBasicMaterial | null = null;
  const beaconLights: THREE.Mesh[] = [];

  if (showExternalPad) {
    const padGroup = new THREE.Group();
    const padBaseMat = makeSculptMat(0x1e293b, 'imperial_alloy', 0.42, 0.72, 0.03);
    const padDeckMat = makeSculptMat(0x334155, 'riveted_iron', 0.48, 0.62, 0.035);
    padRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    const padBase = new THREE.Mesh(new THREE.CylinderGeometry(3.58, 3.92, 0.16, 12), padBaseMat);
    padBase.position.y = 0.08;
    padBase.receiveShadow = true;
    padGroup.add(padBase);

    const padDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.36, 0.08, 12), padDeckMat);
    padDeck.position.y = 0.21; // Top surface at exact y = 0.25
    padDeck.receiveShadow = true;
    padGroup.add(padDeck);

    const padGlowRing = new THREE.Mesh(new THREE.RingGeometry(2.62, 2.94, 48), padRingMat);
    padGlowRing.rotation.x = -Math.PI / 2;
    padGlowRing.position.y = 0.255;
    padGroup.add(padGlowRing);

    // Starboard (+Z) boarding walkway apron centered under right-side ramp exit (x = 1.06)
    const walkway = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.08, 2.65), padBaseMat);
    walkway.position.set(BOMBER_ONE_STARBOARD_HATCH_X, 0.04, 3.48);
    walkway.receiveShadow = true;
    padGroup.add(walkway);

    const edgeStripMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (const sx of [-0.94, 0.94]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 2.48), edgeStripMat);
      strip.position.set(BOMBER_ONE_STARBOARD_HATCH_X + sx, 0.10, 3.48);
      padGroup.add(strip);
    }

    // Perimeter landing beacons positioned cleanly clear of the starboard boarding gate
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const beaconAngles = [0.22, 2.18, 2.88, 3.68, 4.48, 5.45];
    for (const angle of beaconAngles) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.36, 8), padBaseMat);
      post.position.set(Math.cos(angle) * 3.45, 0.18, Math.sin(angle) * 3.45);
      padGroup.add(post);

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), beaconMat);
      bulb.position.set(Math.cos(angle) * 3.45, 0.41, Math.sin(angle) * 3.45);
      padGroup.add(bulb);
      beaconLights.push(bulb);
    }
    root.add(padGroup);
  }

  // --- 2. Sculpted Multi-Crew Bomber-One Vessel ---
  const shipVessel = new THREE.Group();
  shipVessel.position.y = BOMBER_ONE_REST_Y;

  const hullWhiteMat = makeSculptMat(0xf4f8fc, 'imperial_alloy', 0.26, 0.38, 0.015);
  const hullSlateMat = makeSculptMat(0x283448, 'imperial_alloy', 0.38, 0.72, 0.02);
  const cobaltMat = makeSculptMat(0x1d4ed8, 'imperial_alloy', 0.28, 0.52, 0.018);
  const cobaltDarkMat = makeSculptMat(0x1e3a8a, 'riveted_iron', 0.36, 0.62, 0.02);
  const goldTrimMat = makeSculptMat(0xfacc15, 'gold_carved', 0.22, 0.84, 0.015);
  const darkMetalMat = makeSculptMat(0x0f172a, 'riveted_iron', 0.34, 0.80, 0.02);
  const tireMat = makeSculptMat(0x161b26, 'dark_slate', 0.88, 0.06, 0.025);
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.90,
    roughness: 0.18,
  });
  const cabinFloorMat = makeSculptMat(0x1e2d45, 'imperial_alloy', 0.42, 0.48, 0.015);
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.58,
    metalness: 0.24,
  });
  const interiorLightMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
  });
  const hazardTex = makeHazardStripeTexture();
  const hazardMat = new THREE.MeshStandardMaterial({
    map: hazardTex,
    roughness: 0.55,
    metalness: 0.25,
  });

  const liveryFlankTex = makeBomberOneLiveryTexture();
  const liveryFlankMat = new THREE.MeshBasicMaterial({
    map: liveryFlankTex,
  });

  const canopyGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    emissive: 0x0369a1,
    emissiveIntensity: 0.18,
    roughness: 0.08,
    metalness: 0.16,
    transparent: true,
    opacity: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const flameInnerMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });

  // 2a. Sculpted Lower Armored Belly Hull (kept strictly below cabin floor at y = 1.20)
  const lowerHullGeo = makeLatheHullGeo(
    [
      [0.34, -2.06],
      [0.86, -1.90],
      [1.06, -1.25],
      [1.08, -0.25],
      [1.04, 0.92],
      [0.92, 1.65],
      [0.64, 2.08],
      [0.24, 2.28],
      [0.05, 2.34],
    ],
    22,
    1.0,
    0.84
  );
  lowerHullGeo.rotateZ(-Math.PI / 2);
  const lPos = lowerHullGeo.getAttribute('position');
  for (let i = 0; i < lPos.count; i++) {
    const vy = lPos.getY(i);
    if (vy > 0.12) {
      lPos.setY(i, 0.12 + (vy - 0.12) * 0.10);
    } else if (vy < -0.42) {
      lPos.setY(i, -0.42 + (vy + 0.42) * 0.28);
    }
  }
  lowerHullGeo.computeVertexNormals();
  const lowerHull = new THREE.Mesh(lowerHullGeo, hullWhiteMat);
  lowerHull.position.set(0.0, 0.88, 0);
  lowerHull.castShadow = true;
  lowerHull.receiveShadow = true;
  shipVessel.add(lowerHull);

  // Ventral Armored Keel (bottom at local y = 0.27, cleanly above pad & between wheel bogies)
  const keel = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.18, 1.18), hullSlateMat);
  keel.position.set(0.0, 0.36, 0);
  keel.castShadow = true;
  shipVessel.add(keel);

  // Upper Cheek Fairings (positioned high at y = 1.08 so lower wings sit cleanly BELOW them)
  // Port side (-Z) is continuous; Starboard side (+Z) has an open recessed boarding doorway at x = +0.46..+1.66!
  // Raised "BOMBER-ONE" plaques mount cleanly on both upper flanks at x = -0.72, y = 1.08, completely clear of wings and hatch!
  for (const side of [-1, 1] as const) {
    if (side < 0) {
      const fairing = new THREE.Mesh(new THREE.BoxGeometry(3.40, 0.42, 0.32), cobaltMat);
      fairing.position.set(-0.20, 1.08, side * 1.17);
      fairing.castShadow = true;
      shipVessel.add(fairing);

      const upperRail = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.07, 0.14), goldTrimMat);
      upperRail.position.set(-0.20, 1.325, side * 1.21);
      shipVessel.add(upperRail);
    } else {
      // Aft cheek fairing (x = -1.90 .. +0.46)
      const aftFairing = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.42, 0.32), cobaltMat);
      aftFairing.position.set(-0.72, 1.08, side * 1.17);
      aftFairing.castShadow = true;
      shipVessel.add(aftFairing);

      const aftUpperRail = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.07, 0.14), goldTrimMat);
      aftUpperRail.position.set(-0.72, 1.325, side * 1.21);
      shipVessel.add(aftUpperRail);

      // Forward cheek segment ahead of starboard doorway (x = +1.64 .. +2.00)
      const fwdFairing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.28), cobaltMat);
      fwdFairing.position.set(1.82, 1.08, side * 1.14);
      fwdFairing.castShadow = true;
      shipVessel.add(fwdFairing);
    }

    // Crisp recessed frame + "BOMBER-ONE" painted livery plaque clearly ABOVE the lower-mounted wings!
    const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.38, 0.03), darkMetalMat);
    plaqueFrame.position.set(-0.72, 1.08, side * 1.345);
    shipVessel.add(plaqueFrame);

    const flankDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 0.32), liveryFlankMat);
    flankDecal.position.set(-0.72, 1.08, side * 1.365);
    if (side < 0) flankDecal.rotation.y = Math.PI;
    shipVessel.add(flankDecal);

    // Forward Intake Pods & Sculpted Headlight Bezels (cleanly ahead of cheek fairings)
    const intakePod = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.26), hullSlateMat);
    intakePod.position.set(1.98, 0.96, side * 1.04);
    intakePod.castShadow = true;
    shipVessel.add(intakePod);

    const intakeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.20, 0.18), interiorLightMat);
    intakeGlow.position.set(2.22, 0.96, side * 1.04);
    shipVessel.add(intakeGlow);

    const lampBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.098, 0.14, 10), darkMetalMat);
    lampBezel.rotation.z = Math.PI / 2;
    lampBezel.position.set(2.14, 1.20, side * 0.96);
    shipVessel.add(lampBezel);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.074, 10, 8), interiorLightMat);
    lamp.position.set(2.21, 1.20, side * 0.96);
    shipVessel.add(lamp);
  }

  // Aerodynamic Faceted Nose Prow (+X Bow — cleanly sculpted without any front ramp)
  const noseProwGeo = makeLatheHullGeo(
    [
      [0.08, 0.0],
      [0.34, 0.14],
      [0.58, 0.38],
      [0.74, 0.68],
      [0.82, 0.88],
    ],
    18,
    1.15,
    0.66
  );
  noseProwGeo.rotateZ(Math.PI / 2); // Tip points toward +X
  const noseProw = new THREE.Mesh(noseProwGeo, cobaltMat);
  noseProw.position.set(2.58, 0.96, 0);
  noseProw.castShadow = true;
  shipVessel.add(noseProw);

  const chinSplitter = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 1.22), hullSlateMat);
  chinSplitter.position.set(2.10, 0.56, 0);
  chinSplitter.rotation.z = 0.16;
  chinSplitter.castShadow = true;
  shipVessel.add(chinSplitter);

  const upperNoseCowling = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 1.54), hullWhiteMat);
  upperNoseCowling.position.set(2.18, 1.22, 0);
  upperNoseCowling.rotation.z = -0.22;
  upperNoseCowling.castShadow = true;
  shipVessel.add(upperNoseCowling);

  const noseCrestPts = [
    new THREE.Vector3(2.60, 0.98, 0),
    new THREE.Vector3(2.28, 1.18, 0),
    new THREE.Vector3(1.96, 1.28, 0),
  ];
  shipVessel.add(new THREE.Mesh(makeTaperedTubeGeo(noseCrestPts, 0.036, 0.055, 10, 6), goldTrimMat));

  // Starboard (+Z) Recessed Cabin Doorway & Illuminated Airlock Sill
  const doorwayBacking = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.62, 0.14), darkMetalMat);
  doorwayBacking.position.set(BOMBER_ONE_STARBOARD_HATCH_X, 0.87, BOMBER_ONE_STARBOARD_HATCH_Z - 0.12);
  shipVessel.add(doorwayBacking);

  const doorwayGlow = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.50, 0.05), interiorLightMat);
  doorwayGlow.position.set(BOMBER_ONE_STARBOARD_HATCH_X, 0.87, BOMBER_ONE_STARBOARD_HATCH_Z - 0.04);
  shipVessel.add(doorwayGlow);

  const doorwayLintel = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.10, 0.22), hazardMat);
  doorwayLintel.position.set(BOMBER_ONE_STARBOARD_HATCH_X, 1.24, BOMBER_ONE_STARBOARD_HATCH_Z + 0.04);
  shipVessel.add(doorwayLintel);

  for (const dx of [-0.58, 0.58]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.18), goldTrimMat);
    jamb.position.set(BOMBER_ONE_STARBOARD_HATCH_X + dx, 0.91, BOMBER_ONE_STARBOARD_HATCH_Z + 0.03);
    shipVessel.add(jamb);
  }

  // 2b. Illuminated Open-Sightline Crew Cabin Interior (y = 1.15..2.32, x = -0.92..+1.94)
  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.10, 1.84), cabinFloorMat);
  cabinFloor.position.set(0.51, 1.20, 0);
  cabinFloor.receiveShadow = true;
  shipVessel.add(cabinFloor);

  for (const side of [-1, 1]) {
    const runStrip = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.025, 0.065), interiorLightMat);
    runStrip.position.set(0.51, 1.262, side * 0.82);
    shipVessel.add(runStrip);
  }

  // Solid Rear Bulkhead Spine (x = -2.10..-0.96)
  const rearBulkhead = new THREE.Mesh(new THREE.BoxGeometry(1.14, 1.16, 2.02), hullWhiteMat);
  rearBulkhead.position.set(-1.53, 1.73, 0);
  rearBulkhead.castShadow = true;
  shipVessel.add(rearBulkhead);

  const dorsalPlate = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.10, 1.84), cobaltMat);
  dorsalPlate.position.set(-1.53, 2.36, 0);
  shipVessel.add(dorsalPlate);

  // Clean 4-bar Aft Transfer Hatch mounted strictly on forward bulkhead face
  const hatchBacking = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.80, 0.78), darkMetalMat);
  hatchBacking.position.set(-0.94, 1.66, 0);
  shipVessel.add(hatchBacking);

  const hatchFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.94), goldTrimMat);
  hatchFrameTop.position.set(-0.91, 2.08, 0);
  shipVessel.add(hatchFrameTop);
  const hatchFrameBot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.94), goldTrimMat);
  hatchFrameBot.position.set(-0.91, 1.29, 0);
  shipVessel.add(hatchFrameBot);
  for (const side of [-1, 1]) {
    const hatchSide = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.86, 0.08), goldTrimMat);
    hatchSide.position.set(-0.91, 1.685, side * 0.43);
    shipVessel.add(hatchSide);
  }

  // Forward Pilot Console
  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 1.44), darkMetalMat);
  dash.position.set(1.76, 1.42, 0);
  shipVessel.add(dash);

  const holoStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 1.28), interiorLightMat);
  holoStrip.position.set(1.58, 1.56, 0);
  holoStrip.rotation.z = 0.42;
  shipVessel.add(holoStrip);

  // 6 Sculpted Crew Bucket Seats
  const seatBaseGeo = new THREE.BoxGeometry(0.30, 0.18, 0.30);
  const seatBackGeo = new THREE.BoxGeometry(0.08, 0.40, 0.30);
  const seatHeadGeo = new THREE.BoxGeometry(0.08, 0.12, 0.20);
  for (let i = 0; i < BOMBER_ONE_CABIN_SEATS.length; i++) {
    const s = BOMBER_ONE_CABIN_SEATS[i];
    const base = new THREE.Mesh(seatBaseGeo, seatMat);
    base.position.set(s.x, s.y - 0.14, s.z);
    shipVessel.add(base);

    const back = new THREE.Mesh(seatBackGeo, i < 2 ? cobaltMat : seatMat);
    back.position.set(s.x - 0.14, s.y + 0.08, s.z);
    back.rotation.z = 0.14;
    shipVessel.add(back);

    const head = new THREE.Mesh(seatHeadGeo, goldTrimMat);
    head.position.set(s.x - 0.18, s.y + 0.32, s.z);
    shipVessel.add(head);
  }

  // 2c. Crystal-Clear Panoramic Canopy Dome
  const canopyGeo = new THREE.SphereGeometry(1.0, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52);
  canopyGeo.scale(1.43, 1.02, 0.96);
  const canopy = new THREE.Mesh(canopyGeo, canopyGlassMat);
  canopy.position.set(0.53, 1.26, 0);
  canopy.renderOrder = 6;
  shipVessel.add(canopy);

  const archPtsFront = [
    new THREE.Vector3(1.16, 1.26, -0.94),
    new THREE.Vector3(1.12, 2.02, -0.55),
    new THREE.Vector3(1.08, 2.26, 0),
    new THREE.Vector3(1.12, 2.02, 0.55),
    new THREE.Vector3(1.16, 1.26, 0.94),
  ];
  const archPtsMid = [
    new THREE.Vector3(0.22, 1.26, -1.01),
    new THREE.Vector3(0.22, 2.14, -0.55),
    new THREE.Vector3(0.22, 2.34, 0),
    new THREE.Vector3(0.22, 2.14, 0.55),
    new THREE.Vector3(0.22, 1.26, 1.01),
  ];
  shipVessel.add(new THREE.Mesh(makeTaperedTubeGeo(archPtsFront, 0.042, 0.042, 18, 6), hullSlateMat));
  shipVessel.add(new THREE.Mesh(makeTaperedTubeGeo(archPtsMid, 0.046, 0.046, 18, 6), hullSlateMat));

  const spinePts = [
    new THREE.Vector3(1.96, 1.28, 0),
    new THREE.Vector3(1.38, 2.06, 0),
    new THREE.Vector3(0.53, 2.34, 0),
    new THREE.Vector3(-0.90, 2.26, 0),
  ];
  shipVessel.add(new THREE.Mesh(makeTaperedTubeGeo(spinePts, 0.042, 0.055, 16, 6), goldTrimMat));

  const sillRim = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.05, 8, 32), hullSlateMat);
  sillRim.rotation.x = Math.PI / 2;
  sillRim.scale.set(1.43, 0.96, 1);
  sillRim.position.set(0.53, 1.26, 0);
  shipVessel.add(sillRim);

  // 2d. Dorsal Telemetry Radar Array
  const radarDish = new THREE.Group();
  radarDish.position.set(-1.53, 2.41, 0.48);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.10, 0.38, 8), darkMetalMat);
  mast.position.y = 0.19;
  radarDish.add(mast);
  const dishCup = new THREE.Mesh(
    makeLatheHullGeo(
      [
        [0.05, 0],
        [0.22, 0.06],
        [0.38, 0.16],
      ],
      14
    ),
    goldTrimMat
  );
  dishCup.position.set(0.05, 0.42, 0);
  dishCup.rotation.z = -0.58;
  radarDish.add(dishCup);
  const dishTip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), interiorLightMat);
  dishTip.position.set(0.22, 0.54, 0);
  radarDish.add(dishTip);
  shipVessel.add(radarDish);

  // 2e. Lower-Mounted Swept 3D Airfoil Wings + Wingtip Winglets + Engine Nacelles + Tail Fins
  // Mounted low along lower fuselage edge (wingRootY = 0.54) so "BOMBER-ONE" plaques at y = 1.08 shine clearly above!
  // Root spans x = -1.72 .. +0.36, staying cleanly aft of the starboard boarding hatch at x = +0.46 .. +1.66!
  const wingSpan = 2.46;
  const wingRootZ = 1.14;
  const wingRootX = -0.68;
  const wingRootY = 0.54;
  const wingSweep = 0.84;
  const wingDihedral = 0.22;

  const tailFinGeo = makeTailFinGeo(1.32, 1.28, 0.48, 0.58);
  const thrusterOuterFlames: THREE.Mesh[] = [];
  const thrusterInnerFlames: THREE.Mesh[] = [];
  const navStrobes: THREE.Mesh[] = [];

  const outerFlameGeo = new THREE.ConeGeometry(0.30, 1.95, 14);
  outerFlameGeo.rotateZ(Math.PI * 0.5);
  outerFlameGeo.translate(-0.96, 0, 0);

  const innerFlameGeo = new THREE.ConeGeometry(0.15, 1.2, 10);
  innerFlameGeo.rotateZ(Math.PI * 0.5);
  innerFlameGeo.translate(-0.58, 0, 0);

  const nacelleGeo = makeLatheHullGeo(
    [
      [0.24, 0],
      [0.33, 0.22],
      [0.32, 1.06],
      [0.24, 1.40],
      [0.18, 1.50],
    ],
    16
  );
  nacelleGeo.rotateZ(Math.PI * 0.5);

  for (const side of [-1, 1] as const) {
    const wingGeo = makeSweptWingGeo(
      side,
      wingSpan,
      2.08,
      0.96,
      wingSweep,
      wingDihedral,
      0.11,
      0.055
    );
    const wingMesh = new THREE.Mesh(wingGeo, cobaltMat);
    wingMesh.position.set(wingRootX, wingRootY, side * wingRootZ);
    wingMesh.castShadow = true;
    wingMesh.receiveShadow = true;
    shipVessel.add(wingMesh);

    // Sculpted Gold Leading-Edge Trim Spar
    const leadSparPts = [
      new THREE.Vector3(wingRootX + 1.04, wingRootY, side * (wingRootZ + 0.04)),
      new THREE.Vector3(wingRootX - wingSweep + 0.48, wingRootY + wingDihedral, side * (wingRootZ + wingSpan - 0.02)),
    ];
    shipVessel.add(new THREE.Mesh(makeTaperedTubeGeo(leadSparPts, 0.05, 0.032, 8, 6), goldTrimMat));

    // Upper wing white aero panel cleanly offset on top skin
    const aeroInlay = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.036, 1.38), hullWhiteMat);
    aeroInlay.position.set(wingRootX - 0.36, wingRootY + wingDihedral * 0.48 + 0.095, side * (wingRootZ + wingSpan * 0.46));
    aeroInlay.rotation.y = side * -0.34;
    aeroInlay.rotation.x = side * 0.09;
    shipVessel.add(aeroInlay);

    // Wingtip Vertical Stabilizer Winglet anchored at outer tip
    const tipZ = side * (wingRootZ + wingSpan);
    const tipX = wingRootX - wingSweep;
    const tipY = wingRootY + wingDihedral;

    const winglet = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.48, 0.10), goldTrimMat);
    winglet.position.set(tipX, tipY + 0.17, tipZ);
    winglet.rotation.x = side * 0.22;
    winglet.castShadow = true;
    shipVessel.add(winglet);

    const strobe = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 8, 6),
      new THREE.MeshBasicMaterial({ color: side < 0 ? 0xef4444 : 0x22c55e })
    );
    strobe.position.set(tipX + 0.42, tipY + 0.38, tipZ + side * 0.05);
    shipVessel.add(strobe);
    navStrobes.push(strobe);

    // Over-wing sleek pylon & outer plasma engine nacelle mounted cleanly above wing (bottom well clear of ground!)
    const podZ = side * 2.38;
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.28, 0.15), hullSlateMat);
    pylon.position.set(-1.02, 0.78, podZ);
    shipVessel.add(pylon);

    const outerPod = new THREE.Mesh(nacelleGeo, hullSlateMat);
    outerPod.position.set(-0.38, 0.96, podZ);
    outerPod.castShadow = true;
    shipVessel.add(outerPod);

    const outerGlowRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 8, 16), interiorLightMat);
    outerGlowRing.rotation.y = Math.PI / 2;
    outerGlowRing.position.set(-1.86, 0.96, podZ);
    shipVessel.add(outerGlowRing);

    const oFlame = new THREE.Mesh(outerFlameGeo, flameOuterMat);
    oFlame.position.set(-1.88, 0.96, podZ);
    shipVessel.add(oFlame);
    thrusterOuterFlames.push(oFlame);

    const iFlame = new THREE.Mesh(innerFlameGeo, flameInnerMat);
    iFlame.position.set(-1.88, 0.96, podZ);
    shipVessel.add(iFlame);
    thrusterInnerFlames.push(iFlame);

    // Dorsal Tail Boom + Canted Vertical Tail Fin
    const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.20, 0.24), hullSlateMat);
    tailBoom.position.set(-1.60, 2.38, side * 0.90);
    shipVessel.add(tailBoom);

    const tail = new THREE.Mesh(tailFinGeo, hullWhiteMat);
    tail.position.set(-1.64, 2.46, side * 0.92);
    tail.rotation.x = side * 0.24;
    tail.castShadow = true;
    shipVessel.add(tail);

    const tailStripe = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.12, 0.11), goldTrimMat);
    tailStripe.position.set(-1.90, 3.22, side * 1.12);
    tailStripe.rotation.x = side * 0.24;
    shipVessel.add(tailStripe);

    // Inner Main Thruster Pod aft of rear bulkhead
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.22, 16), hullSlateMat);
    shroud.rotation.z = Math.PI / 2;
    shroud.position.set(-2.22, 1.44, side * 0.58);
    shipVessel.add(shroud);

    const innerPod = new THREE.Mesh(nacelleGeo, cobaltDarkMat);
    innerPod.scale.set(0.86, 1.08, 1.08);
    innerPod.position.set(-2.12, 1.44, side * 0.58);
    innerPod.castShadow = true;
    shipVessel.add(innerPod);

    const innerGlowRing = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.052, 8, 16), interiorLightMat);
    innerGlowRing.rotation.y = Math.PI / 2;
    innerGlowRing.position.set(-3.42, 1.44, side * 0.58);
    shipVessel.add(innerGlowRing);

    const moFlame = new THREE.Mesh(outerFlameGeo, flameOuterMat);
    moFlame.scale.set(1.12, 1.10, 1.10);
    moFlame.position.set(-3.44, 1.44, side * 0.58);
    shipVessel.add(moFlame);
    thrusterOuterFlames.push(moFlame);

    const miFlame = new THREE.Mesh(innerFlameGeo, flameInnerMat);
    miFlame.scale.set(1.15, 1.12, 1.12);
    miFlame.position.set(-3.44, 1.44, side * 0.58);
    shipVessel.add(miFlame);
    thrusterInnerFlames.push(miFlame);
  }

  // 2f. 4 Ground-Accurate Twin-Wheel Hydraulic Landing Gear Bogies (zero pad penetration!)
  const gearGroups: THREE.Group[] = [];
  const gearRestY = 0.34;
  const wheelRadius = 0.135;
  const padRelY = padSurfaceWorldY - BOMBER_ONE_REST_Y - gearRestY;
  const axleRelY = padRelY + wheelRadius; // Exact tire contact at padRelY!

  const wheelGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.10, 18);
  wheelGeo.rotateX(Math.PI / 2); // Cylinder axle runs along Z so tire rolls forward/back along X
  const rimGeo = new THREE.CylinderGeometry(wheelRadius * 0.56, wheelRadius * 0.56, 0.11, 14);
  rimGeo.rotateX(Math.PI / 2);
  const axleGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.32, 10);
  axleGeo.rotateX(Math.PI / 2);

  const legDefs: Array<[number, number, number]> = [
    [1.46, -0.72, -1],
    [1.46, 0.72, 1],
    [-1.24, -0.82, -1],
    [-1.24, 0.82, 1],
  ];
  const strutLen = Math.max(0.18, -axleRelY);

  for (const [lx, lz, side] of legDefs) {
    const g = new THREE.Group();
    g.position.set(lx, gearRestY, lz);

    const mountBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.10, 0.22), darkMetalMat);
    mountBox.position.set(0, 0.02, 0);
    g.add(mountBox);

    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.072, strutLen, 10), chromeMat);
    strut.position.set(0, axleRelY * 0.5, side * 0.06);
    strut.rotation.x = side * -0.14;
    g.add(strut);

    const axle = new THREE.Mesh(axleGeo, darkMetalMat);
    axle.position.set(0, axleRelY, side * 0.10);
    g.add(axle);

    for (const wz of [-0.085, 0.085]) {
      const tire = new THREE.Mesh(wheelGeo, tireMat);
      tire.position.set(0, axleRelY, side * 0.10 + wz);
      tire.castShadow = true;
      g.add(tire);

      const rim = new THREE.Mesh(rimGeo, goldTrimMat);
      rim.position.set(0, axleRelY, side * 0.10 + wz);
      g.add(rim);
    }

    shipVessel.add(g);
    gearGroups.push(g);
  }

  // 2g. Articulated Telescoping Right-Side (+Z) Boarding Ramp (hinged cleanly at starboard doorway!)
  const rampPivot = new THREE.Group();
  rampPivot.position.set(BOMBER_ONE_STARBOARD_HATCH_X, 0.56, BOMBER_ONE_STARBOARD_HATCH_Z);

  const rampDropY = BOMBER_ONE_REST_Y + 0.56 - padSurfaceWorldY;
  const rampTotalReach = 2.06;
  const rampOpenAngle = Math.asin(Math.min(0.85, Math.max(0.18, rampDropY / rampTotalReach)));

  // Inner base ramp section (length 1.06 along +Z)
  const rampInnerPlate = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.085, 1.06), hullSlateMat);
  rampInnerPlate.position.set(0, 0, 0.53);
  rampInnerPlate.castShadow = true;
  rampInnerPlate.receiveShadow = true;
  rampPivot.add(rampInnerPlate);

  const rampDoorOuter = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.05, 1.08), goldTrimMat);
  rampDoorOuter.position.set(0, -0.072, 0.53);
  rampPivot.add(rampDoorOuter);

  const innerHazard = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.02, 0.16), hazardMat);
  innerHazard.position.set(0, 0.054, 0.24);
  rampPivot.add(innerHazard);

  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 1.02), goldTrimMat);
    rail.position.set(side * 0.52, 0.072, 0.53);
    rampPivot.add(rail);

    const glowLine = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.96), interiorLightMat);
    glowLine.position.set(side * 0.36, 0.06, 0.53);
    rampPivot.add(glowLine);

    const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.96), chromeMat);
    handrail.position.set(side * 0.52, 0.32, 0.53);
    rampPivot.add(handrail);

    for (const pz of [0.16, 0.88]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 6), chromeMat);
      post.position.set(side * 0.52, 0.19, pz);
      rampPivot.add(post);
    }
  }

  // Telescoping outer ramp leaf extending smoothly along +Z from z = 1.00..2.06 when deployed
  const rampExtension = new THREE.Group();
  const extPlate = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.075, 1.04), hullSlateMat);
  extPlate.position.set(0, -0.005, 0.52);
  extPlate.castShadow = true;
  extPlate.receiveShadow = true;
  rampExtension.add(extPlate);

  const extHazard = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.02, 0.18), hazardMat);
  extHazard.position.set(0, 0.045, 0.88);
  rampExtension.add(extHazard);

  for (const side of [-1, 1]) {
    const extRail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.055, 1.00), goldTrimMat);
    extRail.position.set(side * 0.49, 0.06, 0.52);
    rampExtension.add(extRail);

    const extGlow = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.028, 0.92), interiorLightMat);
    extGlow.position.set(side * 0.34, 0.048, 0.52);
    rampExtension.add(extGlow);
  }
  rampPivot.add(rampExtension);
  shipVessel.add(rampPivot);

  root.add(shipVessel);

  const refs: BomberOneShipRefs = {
    shipVessel,
    rampPivot,
    rampExtension,
    rampDoorOuter,
    rampOpenAngle,
    radarDish,
    thrusterOuterFlames,
    thrusterInnerFlames,
    beaconLights,
    gearGroups,
    gearRestY,
    navStrobes,
    interiorLightMat,
    padRingMat,
    flameOuterMat,
    flameInnerMat,
  };
  root.userData.shipRefs = refs;
  return root;
}

export function updateBomberOneVisuals(
  root: THREE.Group,
  altitude: number,
  pitch: number,
  forwardOffset: number,
  thrust: number,
  rampOpen: number,
  nearShip: boolean,
  timeSec: number
): void {
  const refs = root.userData.shipRefs as BomberOneShipRefs | undefined;
  if (!refs) return;

  // Zero idle vertical bobbing when parked on the pad; ship stays completely planted until crew boards
  refs.shipVessel.position.set(forwardOffset, BOMBER_ONE_REST_Y + altitude, 0);
  refs.shipVessel.rotation.z = -pitch;
  refs.radarDish.rotation.y = timeSec * 1.5;

  // Right-side (+Z) ramp unfolds smoothly around +X and telescopes out to kiss pad surface
  const clampedRamp = Math.max(0, Math.min(1, rampOpen));
  const foldT = Math.min(1, clampedRamp * 1.45);
  const slideT = Math.max(0, Math.min(1, (clampedRamp - 0.15) / 0.85));
  refs.rampPivot.rotation.x = THREE.MathUtils.lerp(-Math.PI * 0.48, refs.rampOpenAngle, foldT);
  refs.rampExtension.position.z = THREE.MathUtils.lerp(-0.02, 1.02, slideT);
  refs.rampExtension.scale.z = 0.05 + slideT * 0.95;
  refs.rampExtension.visible = slideT > 0.03;
  refs.rampPivot.visible = true;

  // Retract wheeled landing gear cleanly upward without squashing circular tires
  const gearDeploy = Math.max(0, Math.min(1, 1 - (altitude - 0.8) / 2.2));
  for (let i = 0; i < refs.gearGroups.length; i++) {
    const gg = refs.gearGroups[i];
    gg.scale.set(1, 1, 1);
    gg.position.y = refs.gearRestY + (1 - gearDeploy) * 0.42;
    gg.visible = gearDeploy > 0.08;
  }

  const flamePulse = 0.88 + Math.sin(timeSec * 38) * 0.16;
  const flameScaleX = Math.max(0.08, thrust) * flamePulse;
  const flameScaleR = 0.65 + Math.min(0.68, thrust * 0.45);
  for (let i = 0; i < refs.thrusterOuterFlames.length; i++) {
    refs.thrusterOuterFlames[i].scale.set(flameScaleX, flameScaleR, flameScaleR);
  }
  for (let i = 0; i < refs.thrusterInnerFlames.length; i++) {
    refs.thrusterInnerFlames[i].scale.set(flameScaleX * 0.92, flameScaleR * 0.88, flameScaleR * 0.88);
  }
  refs.flameOuterMat.opacity = Math.min(0.92, 0.2 + thrust * 0.62);
  refs.flameInnerMat.opacity = Math.min(0.98, 0.25 + thrust * 0.68);

  const bayColor = nearShip || clampedRamp > 0.5 ? 0xfacc15 : 0x7dd3fc;
  refs.interiorLightMat.color.setHex(bayColor);

  const strobeOn = Math.sin(timeSec * 7.5) > 0.25 ? 1.25 : 0.75;
  for (let i = 0; i < refs.navStrobes.length; i++) {
    refs.navStrobes[i].scale.setScalar(strobeOn);
  }

  if (refs.padRingMat) {
    refs.padRingMat.color.setHex(nearShip ? 0xfacc15 : 0x38bdf8);
    refs.padRingMat.opacity = nearShip
      ? 0.72 + Math.sin(timeSec * 8) * 0.22
      : 0.45 + Math.sin(timeSec * 3) * 0.12;
  }

  for (let i = 0; i < refs.beaconLights.length; i++) {
    const pulse = 0.85 + Math.sin(timeSec * 6 + i * 1.1) * 0.22;
    refs.beaconLights[i].scale.setScalar(pulse);
  }
}
