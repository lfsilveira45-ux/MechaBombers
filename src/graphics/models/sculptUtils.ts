import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Procedural 3D Sculpting Utilities
 * Produces genuine contoured, beveled, lofted, and parametric BufferGeometries
 * with verified outward CCW winding, clean vertex normals, and UV coordinates.
 */

export type CrossSectionFn = (
  t: number,
  theta: number
) => { rScaleX?: number; rScaleY?: number; radiusOffset?: number };

/**
 * Sweeps a 3D CatmullRomCurve3 using a torsion-free Parallel Transport (Bishop) frame,
 * supporting variable radius profile, elliptical/sculpted cross-sections, and domed/flat pole caps.
 */
export function createLoftedTubeGeometry(
  points: THREE.Vector3[],
  radiusFn: (t: number) => number,
  tubularSegments = 24,
  radialSegments = 14,
  options: {
    capStart?: boolean;
    capEnd?: boolean;
    domeStart?: number;
    domeEnd?: number;
    crossSectionFn?: CrossSectionFn;
    twistFn?: (t: number) => number;
    closed?: boolean;
  } = {}
): THREE.BufferGeometry {
  const {
    capStart = true,
    capEnd = true,
    domeStart = 0,
    domeEnd = 0,
    crossSectionFn,
    twistFn,
    closed = false,
  } = options;

  const curve = new THREE.CatmullRomCurve3(points, closed, 'centripetal', 0.5);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Parallel Transport (Bishop) frames along curve to avoid Frenet twisting artifacts
  const tangents: THREE.Vector3[] = [];
  const normals: THREE.Vector3[] = [];
  const binormals: THREE.Vector3[] = [];
  const centers: THREE.Vector3[] = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    centers.push(curve.getPointAt(t));
    tangents.push(curve.getTangentAt(t).normalize());
  }

  // Initial normal orthogonal to tangents[0]
  const t0 = tangents[0];
  const ref = Math.abs(t0.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const n0 = new THREE.Vector3().crossVectors(t0, ref).normalize();
  const b0 = new THREE.Vector3().crossVectors(t0, n0).normalize();
  normals.push(n0);
  binormals.push(b0);

  const rotAxis = new THREE.Vector3();
  const rotQuat = new THREE.Quaternion();
  for (let i = 1; i <= tubularSegments; i++) {
    const prevT = tangents[i - 1];
    const currT = tangents[i];
    const prevN = normals[i - 1].clone();
    rotAxis.crossVectors(prevT, currT);
    const axisLen = rotAxis.length();
    if (axisLen > 1e-6) {
      rotAxis.divideScalar(axisLen);
      const dot = THREE.MathUtils.clamp(prevT.dot(currT), -1, 1);
      const angle = Math.acos(dot);
      rotQuat.setFromAxisAngle(rotAxis, angle);
      prevN.applyQuaternion(rotQuat).normalize();
    }
    // Re-orthogonalize against currT
    prevN.addScaledVector(currT, -prevN.dot(currT)).normalize();
    const currB = new THREE.Vector3().crossVectors(currT, prevN).normalize();
    normals.push(prevN);
    binormals.push(currB);
  }

  const ringStride = radialSegments + 1;
  const ringVertexStart = 0;

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const center = centers[i];
    const tangent = tangents[i];
    const N = normals[i];
    const B = binormals[i];
    const baseR = Math.max(0.0005, radiusFn(t));
    const twist = twistFn ? twistFn(t) : 0;

    for (let j = 0; j <= radialSegments; j++) {
      const v = j / radialSegments;
      const theta = v * Math.PI * 2;
      const ang = theta + twist;

      let rx = baseR;
      let ry = baseR;
      let rOff = 0;
      if (crossSectionFn) {
        const cs = crossSectionFn(t, theta);
        if (cs.rScaleX !== undefined) rx *= cs.rScaleX;
        if (cs.rScaleY !== undefined) ry *= cs.rScaleY;
        if (cs.radiusOffset !== undefined) rOff = cs.radiusOffset;
      }

      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const px = center.x + (rx + rOff) * cosA * N.x + (ry + rOff) * sinA * B.x;
      const py = center.y + (rx + rOff) * cosA * N.y + (ry + rOff) * sinA * B.y;
      const pz = center.z + (rx + rOff) * cosA * N.z + (ry + rOff) * sinA * B.z;

      // Slight axial dome at very start/end if requested (used by flat-to-domed caps)
      let axOff = 0;
      if (i === 0 && domeStart !== 0) axOff = -domeStart;
      if (i === tubularSegments && domeEnd !== 0) axOff = domeEnd;

      positions.push(
        px + tangent.x * axOff,
        py + tangent.y * axOff,
        pz + tangent.z * axOff
      );
      uvs.push(t, v);
    }
  }

  // Note: With N = t0 x ref and B = t0 x N, (N, B, tangent) is right-handed: N x B = tangent.
  // Moving along +i increases tangent, moving along +j sweeps N -> B around +tangent.
  // Outward normal points along cos*N + sin*B, so CCW triangles from outside are (a, d, b) and (b, d, c)?
  // Let's check: tangent cross (N->B) points INWARD! Wait: (+theta) x (+tangent) = OUTWARD!
  // Wait: dP/dtheta ~ B (at theta=0), dP/dt ~ tangent. B x tangent = N (outward!).
  // So vertex order (curr_t, curr_theta), (curr_t, next_theta), (next_t, curr_theta):
  // edge1 = dP/dtheta (+B), edge2 = dP/dt (+tangent). edge1 x edge2 = B x tangent = +N (OUTWARD!).
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = ringVertexStart + i * ringStride + j;
      const b = ringVertexStart + i * ringStride + (j + 1);
      const c = ringVertexStart + (i + 1) * ringStride + j;
      const d = ringVertexStart + (i + 1) * ringStride + (j + 1);
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  if (!closed && capStart) {
    const t = 0;
    const baseR = Math.max(0.0005, radiusFn(t));
    const capTipOffset = domeStart > 0 ? domeStart : baseR * 0.35;
    const cStart = centers[0].clone().addScaledVector(tangents[0], -capTipOffset);
    const centerIdx = positions.length / 3;
    positions.push(cStart.x, cStart.y, cStart.z);
    uvs.push(0, 0.5);
    // Outward normal at start points toward -tangent.
    // From outside looking at -tangent, increasing theta goes counter-clockwise?
    // Check: (p(j) - cStart) x (p(j+1) - cStart) ~ B x? Wait:
    // At start center->ring0 is +N, ring(j)->ring(j+1) is +B. N x B = +tangent (inward!).
    // So to point along -tangent (outward), order must be (centerIdx, b, a).
    for (let j = 0; j < radialSegments; j++) {
      const a = j;
      const b = j + 1;
      indices.push(centerIdx, b, a);
    }
  }

  if (!closed && capEnd) {
    const t = 1;
    const baseR = Math.max(0.0005, radiusFn(t));
    const capTipOffset = domeEnd > 0 ? domeEnd : baseR * 0.35;
    const cEnd = centers[tubularSegments].clone().addScaledVector(tangents[tubularSegments], capTipOffset);
    const centerIdx = positions.length / 3;
    positions.push(cEnd.x, cEnd.y, cEnd.z);
    uvs.push(1, 0.5);
    const lastRingStart = tubularSegments * ringStride;
    // At end, ring->center is +tangent, N x B = +tangent (outward). So (centerIdx, a, b).
    for (let j = 0; j < radialSegments; j++) {
      const a = lastRingStart + j;
      const b = lastRingStart + j + 1;
      indices.push(centerIdx, a, b);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Signed power helper preserving sign for superellipsoid / rounded-chassis geometry.
 */
function signedPow(val: number, exp: number): number {
  const absVal = Math.abs(val);
  if (absVal < 1e-8) return 0;
  return Math.sign(val) * Math.pow(absVal, exp);
}

/**
 * Creates a contoured superellipsoid (smooth rounded-box / chamfered armor shell / padded glove crown)
 * e1 controls vertical profile squareness (0.25 = sharp rounded box, 1.0 = sphere, 1.6 = diamond)
 * e2 controls horizontal profile squareness (0.25 = rounded square, 1.0 = circular)
 * Optional taperTop / curveZ bend the silhouette cleanly for ergonomic shells & armor plates.
 */
export function createSuperellipsoidGeometry(
  rx: number,
  ry: number,
  rz: number,
  e1 = 0.5,
  e2 = 0.5,
  uSegs = 24,
  vSegs = 16,
  deform?: {
    taperX?: (ny: number) => number;
    taperZ?: (ny: number) => number;
    archZ?: (ny: number, nx: number) => number;
    archY?: (nx: number, nz: number) => number;
  }
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    // phi from -PI/2 (bottom -Y) to +PI/2 (top +Y)
    const phi = (v - 0.5) * Math.PI;
    const cosPhi = Math.cos(phi);
    const sinPhi = Math.sin(phi);
    const ny = signedPow(sinPhi, e1);

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const theta = u * Math.PI * 2;
      const nx = signedPow(cosPhi, e1) * signedPow(Math.cos(theta), e2);
      const nz = signedPow(cosPhi, e1) * signedPow(Math.sin(theta), e2);

      let x = rx * nx * (deform?.taperX ? deform.taperX(ny) : 1);
      let y = ry * ny;
      let z = rz * nz * (deform?.taperZ ? deform.taperZ(ny) : 1);

      if (deform?.archZ) z += deform.archZ(ny, nx);
      if (deform?.archY) y += deform.archY(nx, nz);

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = uSegs + 1;
  // Wait: at phi=0, theta=0 -> (+rx, 0, 0).
  // Increasing u increases theta: (+x) moves toward (+z) -> dP/du = (0, 0, +dz).
  // Increasing v increases phi: (0, 0, 0) moves toward (+y) -> dP/dv = (0, +dy, 0).
  // Wait: (0, 0, +1) x (0, +1, 0) = (-1, 0, 0) INWARD!
  // So dP/dv x dP/du = (0, +1, 0) x (0, 0, +1) = (+1, 0, 0) OUTWARD!
  // That means triangle order must be (a, c, b) and (b, c, d) where c is iv+1, b is iu+1!
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = iv * stride + (iu + 1);
      const c = (iv + 1) * stride + iu;
      const d = (iv + 1) * stride + (iu + 1);
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates a true 3D volumetric parametric Heart geometry with lush rounded lobes,
 * defined top cleft, and graceful curved point — zero stacked primitive cones/spheres.
 */
export function createSculptedHeartGeometry(
  scale = 0.0155,
  uSegs = 36,
  vSegs = 20
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    const phi = v * Math.PI; // 0 = front pole (+Z), PI = back pole (-Z)
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const t = u * Math.PI * 2; // 0 = top cleft, sweeps clockwise/CCW around silhouette

      // Classic smooth heart silhouette curve in XY
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy =
        13 * Math.cos(t) -
        5 * Math.cos(2 * t) -
        2 * Math.cos(3 * t) -
        Math.cos(4 * t);

      // Taper thickness gracefully near the bottom point & top cleft so front/back swell feels plump
      const lobeFactor = 0.55 + 0.45 * Math.pow(Math.abs(Math.sin(t)), 0.7);
      const tipPinch = THREE.MathUtils.smoothstep(hy, -17, -6);
      const thickness = (6.8 * lobeFactor * (0.45 + 0.55 * tipPinch)) * cosPhi;

      const px = hx * sinPhi * scale;
      // Offset Y slightly (+2.5) so visual centroid sits cleanly at Y=0
      const py = (hy + 2.4) * sinPhi * scale;
      const pz = thickness * scale;

      positions.push(px, py, pz);
      uvs.push(u, v);
    }
  }

  // Check orientation at u=0.25 (t=PI/2: hx=16, hy=0), v=0.5 (phi=PI/2: sinPhi=1, cosPhi=0 -> +X side):
  // Increasing u increases t -> hy goes from 0 toward -17 -> dP/du ~ -Y.
  // Increasing v increases phi -> cosPhi decreases (+1 -> -1) -> dP/dv ~ -Z.
  // (-Y) x (-Z) = +X (OUTWARD!).
  // So triangle order (a, b, c) and (b, d, c) has edge1=dP/du, edge2=dP/dv -> OUTWARD!
  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = iv * stride + (iu + 1);
      const c = (iv + 1) * stride + iu;
      const d = (iv + 1) * stride + (iu + 1);
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates a closed-pole LatheGeometry from Vector2 profile points [radius, y],
 * computing smooth normals automatically.
 */
export function createLatheProfile(
  profile: Array<[number, number]>,
  segments = 24,
  phiStart = 0,
  phiLength = Math.PI * 2
): THREE.BufferGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y));
  const geom = new THREE.LatheGeometry(pts, segments, phiStart, phiLength);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates a centered, smoothly beveled ExtrudeGeometry from a THREE.Shape.
 */
export function createBeveledExtrude(
  shape: THREE.Shape,
  depth: number,
  options: {
    bevelThickness?: number;
    bevelSize?: number;
    bevelSegments?: number;
    curveSegments?: number;
    centerZ?: boolean;
  } = {}
): THREE.BufferGeometry {
  const {
    bevelThickness = 0.012,
    bevelSize = 0.01,
    bevelSegments = 3,
    curveSegments = 16,
    centerZ = true,
  } = options;

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelThickness > 0 && bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments,
  });
  if (centerZ) {
    geom.translate(0, 0, -depth * 0.5);
  }
  geom.computeVertexNormals();
  return geom;
}

/**
 * Unified Smooth Stylized Skull Head (Cranium + Brow Shelf + Deep Recessed Eye Pockets +
 * Smooth Zygomatic Cheekbones + Nasal Recess + Upper Maxilla Arch) as one continuous manifold mesh.
 */
export function createSmoothSkullHeadGeometry(
  uSegs = 44,
  vSegs = 34
): THREE.BufferGeometry {
  const baseR = 0.195;
  const geom = new THREE.SphereGeometry(baseR, uSegs, vSegs);
  const pos = geom.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const sx = pos.getX(i);
    const sy = pos.getY(i);
    const sz = pos.getZ(i);

    const nx = sx / baseR;
    const ny = sy / baseR;
    const nz = sz / baseR;

    // Macro skull proportions: smooth parietal dome, slight temporal taper, compact depth
    let x = sx * 0.98;
    let y = sy * 0.90;
    let z = sz * 1.05;

    // Slight broad parietal flare on upper crown, smooth gentle tuck below cheekbones
    const crownFlare = ny > 0 ? 1.0 + 0.055 * Math.sin(ny * Math.PI) : 1.0;
    const lowerCheekTaper = ny < -0.25 ? 1.0 - 0.16 * THREE.MathUtils.smoothstep(-ny, 0.25, 0.95) : 1.0;
    x *= crownFlare * lowerCheekTaper;

    // Subtle flat temporal sides (above cheekbones, front-mid sides)
    if (Math.abs(nx) > 0.55 && ny > -0.15 && ny < 0.45 && nz > -0.2) {
      const sideW = THREE.MathUtils.smoothstep(Math.abs(nx), 0.55, 0.95) *
        Math.sin(THREE.MathUtils.clamp((ny + 0.15) / 0.60, 0, 1) * Math.PI);
      x -= Math.sign(nx) * 0.014 * sideW;
    }

    // Tuck back of lower skull (occipital base) cleanly up toward jaw
    if (ny < -0.22 && nz < 0.1) {
      const backBottomW =
        THREE.MathUtils.smoothstep(-ny, 0.22, 0.92) *
        THREE.MathUtils.smoothstep(-nz, -0.1, 0.55);
      y += 0.048 * backBottomW;
      z += 0.025 * backBottomW;
    }

    // Smooth facial sculpture on front face (nz > 0.10)
    if (nz > 0.10) {
      const frontW = THREE.MathUtils.smoothstep(nz, 0.10, 0.55);

      // 1. Smooth Supraorbital Brow Crest overhanging sockets
      const browTargetY = 0.11 + Math.abs(nx) * 0.10;
      const browDist = Math.abs(ny - browTargetY);
      if (browDist < 0.20 && Math.abs(nx) < 0.72) {
        const bFactor = Math.pow(Math.cos((browDist / 0.20) * Math.PI * 0.5), 1.4);
        const sideFeather = 1.0 - THREE.MathUtils.smoothstep(Math.abs(nx), 0.48, 0.72);
        z += 0.026 * bFactor * sideFeather * frontW;
      }

      // 2. Deep Smooth Concave Orbital Eye Pockets (carved deep inward so no white bone peeks into eyes)
      const eyeDist = Math.hypot((Math.abs(nx) - 0.37) / 0.25, (ny + 0.03) / 0.21);
      if (eyeDist < 1.0) {
        const pit = Math.pow(Math.cos(eyeDist * Math.PI * 0.5), 1.25);
        z -= 0.082 * pit * frontW;
      }

      // 3. Smooth Zygomatic Cheekbones sweeping under/outside eyes
      const cheekDist = Math.hypot((Math.abs(nx) - 0.52) / 0.26, (ny + 0.28) / 0.19);
      if (cheekDist < 1.0) {
        const cBulge = Math.pow(Math.cos(cheekDist * Math.PI * 0.5), 1.3);
        z += 0.028 * cBulge * frontW;
        x += Math.sign(nx) * 0.016 * cBulge * frontW;
      }

      // 4. Recessed Nasal Cavity
      const noseW = 0.12 + Math.max(0, -ny - 0.12) * 0.18;
      const noseDist = Math.hypot(Math.abs(nx) / noseW, (ny + 0.27) / 0.18);
      if (noseDist < 1.0) {
        const nPit = Math.pow(Math.cos(noseDist * Math.PI * 0.5), 1.3);
        z -= 0.048 * nPit * frontW;
      }

      // 5. Smooth Upper Maxilla Gum Arch bridging nose/cheeks down to teeth
      if (ny < -0.34 && Math.abs(nx) < 0.52) {
        const mxW =
          (1.0 - THREE.MathUtils.smoothstep(Math.abs(nx), 0.28, 0.52)) *
          THREE.MathUtils.smoothstep(-ny, 0.34, 0.65);
        z += 0.026 * mxW * frontW;
        // Gently level the bottom edge of maxilla so teeth meet smoothly
        if (ny < -0.68) {
          y += 0.014 * THREE.MathUtils.smoothstep(-ny, 0.68, 0.98) * frontW;
        }
      }
    }

    pos.setXYZ(i, x, y, z);
  }

  geom.computeVertexNormals();
  return geom;
}

/**
 * Unmistakable 3D Stylized Femur / Crossbone Geometry:
 * Flared organic bone shaft seamlessly merged with four plump rounded epiphysis condyle knuckles.
 */
export function createSculptedBoneGeometry(
  length = 0.68,
  shaftRadius = 0.030
): THREE.BufferGeometry {
  const halfShaft = length * 0.42;
  const shaft = createLoftedTubeGeometry(
    [
      new THREE.Vector3(0.004, -halfShaft, 0),
      new THREE.Vector3(-0.006, -halfShaft * 0.45, 0),
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.006, halfShaft * 0.45, 0),
      new THREE.Vector3(-0.004, halfShaft, 0),
    ],
    (t) => {
      const u = Math.abs(t - 0.5) * 2; // 0 at center, 1 at ends
      return shaftRadius * (0.94 + 0.72 * Math.pow(u, 2.2));
    },
    18,
    14,
    {
      capStart: true,
      capEnd: true,
      domeStart: shaftRadius * 0.4,
      domeEnd: shaftRadius * 0.4,
      crossSectionFn: (t) => {
        const u = Math.abs(t - 0.5) * 2;
        return { rScaleX: 1.0 + 0.45 * Math.pow(u, 2.5), rScaleY: 0.90 };
      },
    }
  );

  const knobTemplate = new THREE.SphereGeometry(shaftRadius * 1.58, 14, 10);
  knobTemplate.scale(1.0, 0.96, 0.84);

  const parts: THREE.BufferGeometry[] = [shaft];
  const knobOffsetX = shaftRadius * 1.28;
  const knobOffsetY = halfShaft + shaftRadius * 0.42;

  const knobOffsets: Array<[number, number]> = [
    [-knobOffsetX - 0.004, knobOffsetY],
    [knobOffsetX - 0.004, knobOffsetY],
    [-knobOffsetX + 0.004, -knobOffsetY],
    [knobOffsetX + 0.004, -knobOffsetY],
  ];

  for (const [kx, ky] of knobOffsets) {
    const k = knobTemplate.clone();
    k.translate(kx, ky, 0);
    parts.push(k);
  }
  knobTemplate.dispose();

  const merged = BufferGeometryUtils.mergeGeometries(parts, false) || shaft;
  for (const p of parts) {
    if (p !== merged) p.dispose();
  }
  merged.computeVertexNormals();
  return merged;
}
