import * as THREE from 'three';

const aegisGeomCache = new Map<string, THREE.BufferGeometry>();

export function createOrGetAegisGeom(
  key: string,
  factory: () => THREE.BufferGeometry
): THREE.BufferGeometry {
  let g = aegisGeomCache.get(key);
  if (!g) {
    g = factory();
    aegisGeomCache.set(key, g);
  }
  return g;
}

export interface AegisArmorPatchOptions {
  rx: number;
  ry: number;
  rz: number;
  phiStart: number;
  phiEnd: number;
  thetaStart: number;
  thetaEnd: number;
  thickness: number;
  bevelInset?: number;
  segPhi?: number;
  segTheta?: number;
}

/**
 * Generates a solid curved ellipsoidal armor carapace patch with real thickness
 * and beveled perimeter walls for Aegis's segmented white/silver helmet & jaw plates.
 */
export function getCachedAegisArmorPatch(
  key: string,
  opts: AegisArmorPatchOptions
): THREE.BufferGeometry {
  return createOrGetAegisGeom(key, () => {
    const {
      rx,
      ry,
      rz,
      phiStart,
      phiEnd,
      thetaStart,
      thetaEnd,
      thickness,
      bevelInset = 0.008,
      segPhi = 32,
      segTheta = 16,
    } = opts;

    const geom = new THREE.BufferGeometry();
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const phiSpan = Math.abs(phiEnd - phiStart);
    const thetaSpan = Math.abs(thetaEnd - thetaStart);
    const pA = Math.min(phiStart, phiEnd);
    const tA = Math.min(thetaStart, thetaEnd);

    const pushShell = (offset: number, insetScale: number, flip: boolean): number => {
      const startVertex = positions.length / 3;
      for (let it = 0; it <= segTheta; it++) {
        const vt = it / segTheta;
        const insetT =
          insetScale > 0
            ? vt === 0
              ? bevelInset
              : vt === 1
              ? -bevelInset
              : 0
            : 0;
        const theta = tA + vt * thetaSpan + insetT * 0.25;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        for (let ip = 0; ip <= segPhi; ip++) {
          const vp = ip / segPhi;
          const insetP =
            insetScale > 0
              ? vp === 0
                ? bevelInset
                : vp === 1
                ? -bevelInset
                : 0
              : 0;
          const phi = pA + vp * phiSpan + insetP * 0.25;
          const sinP = Math.sin(phi);
          const cosP = Math.cos(phi);

          const x = (rx + offset) * cosT * sinP;
          const y = (ry + offset) * sinT;
          const z = (rz + offset) * cosT * cosP;
          positions.push(x, y, z);
          uvs.push(vp, vt);
        }
      }

      const stride = segPhi + 1;
      for (let it = 0; it < segTheta; it++) {
        for (let ip = 0; ip < segPhi; ip++) {
          const a = startVertex + it * stride + ip;
          const b = a + 1;
          const c = a + stride;
          const d = c + 1;
          if (!flip) {
            indices.push(a, b, c, b, d, c);
          } else {
            indices.push(a, c, b, b, c, d);
          }
        }
      }
      return startVertex;
    };

    const outerStart = pushShell(thickness, 1, false);
    const innerStart = pushShell(0, 0, true);
    const stride = segPhi + 1;

    const stitchEdge = (oIdxA: number, oIdxB: number, iIdxA: number, iIdxB: number) => {
      indices.push(oIdxA, iIdxA, oIdxB);
      indices.push(oIdxB, iIdxA, iIdxB);
    };

    for (let ip = 0; ip < segPhi; ip++) {
      stitchEdge(outerStart + ip + 1, outerStart + ip, innerStart + ip + 1, innerStart + ip);
      const topOff = segTheta * stride;
      stitchEdge(
        outerStart + topOff + ip,
        outerStart + topOff + ip + 1,
        innerStart + topOff + ip,
        innerStart + topOff + ip + 1
      );
    }

    for (let it = 0; it < segTheta; it++) {
      const r0 = it * stride;
      const r1 = (it + 1) * stride;
      stitchEdge(outerStart + r0, outerStart + r1, innerStart + r0, innerStart + r1);
      const e0 = r0 + segPhi;
      const e1 = r1 + segPhi;
      stitchEdge(outerStart + e1, outerStart + e0, innerStart + e1, innerStart + e0);
    }

    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Generates Aegis's curved convex panoramic visor screen/glass conforming cleanly
 * to the recessed guardian helmet bay with distortion-free [0..1] UVs.
 */
export function getCachedAegisVisorLens(
  key: string,
  rx: number,
  ry: number,
  rz: number,
  height: number,
  angleSpan: number,
  segX = 40,
  segY = 24
): THREE.BufferGeometry {
  return createOrGetAegisGeom(key, () => {
    const geom = new THREE.BufferGeometry();
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const halfH = height * 0.5;

    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY;
      const y = -halfH + v * height;
      const ny = y / halfH;
      const domeCurve = Math.sqrt(Math.max(0.32, 1.0 - 0.16 * ny * ny));
      for (let ix = 0; ix <= segX; ix++) {
        const u = ix / segX;
        const theta = (u - 0.5) * angleSpan;
        const x = rx * domeCurve * Math.sin(theta);
        const z = rz * domeCurve * Math.cos(theta);
        const yy = y * (ry / Math.max(0.01, rx));
        positions.push(x, yy, z);
        uvs.push(u, v);
      }
    }

    const stride = segX + 1;
    for (let iy = 0; iy < segY; iy++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = ix + stride * iy;
        const b = a + stride;
        const c = b + 1;
        const d = a + 1;
        indices.push(a, d, b, b, d, c);
      }
    }

    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  });
}

export function getCachedAegisBeveledPlate(
  key: string,
  points: Array<[number, number]>,
  depth: number,
  bevelThickness = 0.008,
  bevelSize = 0.008,
  bevelSegments = 3,
  mirrorX = false,
  normalizeUVs = false
): THREE.BufferGeometry {
  const fullKey = `${key}_${mirrorX ? 'L' : 'R'}${normalizeUVs ? '_uvn' : ''}`;
  return createOrGetAegisGeom(fullKey, () => {
    const pts = mirrorX ? points.map(([x, y]) => [-x, y] as [number, number]).reverse() : points;
    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      shape.lineTo(pts[i][0], pts[i][1]);
    }
    shape.closePath();

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevelSize > 0,
      bevelThickness,
      bevelSize,
      bevelSegments,
      curveSegments: 16,
    });
    geom.center();
    if (normalizeUVs) {
      geom.computeBoundingBox();
      const bb = geom.boundingBox!;
      const spanX = Math.max(0.001, bb.max.x - bb.min.x);
      const spanY = Math.max(0.001, bb.max.y - bb.min.y);
      const pos = geom.getAttribute('position');
      const uvs = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        uvs[i * 2] = (pos.getX(i) - bb.min.x) / spanX;
        uvs[i * 2 + 1] = (pos.getY(i) - bb.min.y) / spanY;
      }
      geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    }
    geom.computeVertexNormals();
    return geom;
  });
}

export function getCachedAegisRing(
  key: string,
  innerRadius: number,
  outerRadius: number,
  depth: number,
  bevel = 0.004,
  segments = 40
): THREE.BufferGeometry {
  return createOrGetAegisGeom(key, () => {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, outerRadius, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, innerRadius, 0, Math.PI * 2, true);
    shape.holes.push(hole);

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: segments,
    });
    geom.center();
    geom.computeVertexNormals();
    return geom;
  });
}

export function getCachedAegisLathe(
  key: string,
  profile: Array<[number, number]>,
  segments = 32
): THREE.BufferGeometry {
  return createOrGetAegisGeom(key, () => {
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geom = new THREE.LatheGeometry(pts, segments);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Generates Aegis's iconic swept arched metallic gold top crest (and matching inner
 * recessed luminous cyan channel) curving from rear crown up over the top to forehead.
 */
export function getCachedAegisTopCrest(
  key: string,
  rx: number,
  ry: number,
  rz: number,
  thetaStart: number,
  thetaEnd: number,
  width: number,
  height: number,
  bevel = 0.0045,
  segments = 32
): THREE.BufferGeometry {
  return createOrGetAegisGeom(key, () => {
    const outerPts: Array<[number, number]> = [];
    const innerPts: Array<[number, number]> = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const th = THREE.MathUtils.lerp(thetaStart, thetaEnd, t);
      const cosT = Math.cos(th);
      const sinT = Math.sin(th);
      const crownProfile = Math.sin(t * Math.PI);
      const localH = height * (0.54 + 0.46 * Math.pow(crownProfile, 0.35));
      const yIn = ry * sinT;
      const zIn = rz * cosT;
      const yOut = (ry + localH) * sinT;
      const zOut = (rz + localH) * cosT;
      outerPts.push([zOut, yOut]);
      innerPts.push([zIn, yIn]);
    }

    const shape = new THREE.Shape();
    shape.moveTo(outerPts[0][0], outerPts[0][1]);
    for (let i = 1; i < outerPts.length; i++) {
      shape.lineTo(outerPts[i][0], outerPts[i][1]);
    }
    for (let i = innerPts.length - 1; i >= 0; i--) {
      shape.lineTo(innerPts[i][0], innerPts[i][1]);
    }
    shape.closePath();

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 8,
    });

    // Center along X after rotating from XY extrusion into YZ arch
    geom.translate(0, 0, -width * 0.5);
    geom.rotateY(Math.PI / 2);
    geom.scale(1, 1, -1);

    const idx = geom.getIndex();
    if (idx) {
      const arr = idx.array as Uint16Array | Uint32Array;
      for (let i = 0; i < arr.length; i += 3) {
        const tmp = arr[i + 1];
        arr[i + 1] = arr[i + 2];
        arr[i + 2] = tmp;
      }
      idx.needsUpdate = true;
    } else {
      const pos = geom.getAttribute('position');
      for (let i = 0; i < pos.count; i += 3) {
        const x1 = pos.getX(i + 1);
        const y1 = pos.getY(i + 1);
        const z1 = pos.getZ(i + 1);
        pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
        pos.setXYZ(i + 2, x1, y1, z1);
      }
      pos.needsUpdate = true;
    }

    // Subtle taper along crest front-to-back via rx scaling if needed
    const pos = geom.getAttribute('position');
    if (rx !== 1 && rx > 0 && rx < 2) {
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const flare = 1.0 - 0.14 * THREE.MathUtils.clamp(-z / Math.max(0.01, rz), 0, 1);
        const topTap = 1.0 - 0.08 * THREE.MathUtils.clamp((y - ry) / Math.max(0.01, height), 0, 1);
        pos.setX(i, pos.getX(i) * flare * topTap);
      }
      pos.needsUpdate = true;
    }

    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Generates Aegis's prominent curved metallic gold eyebrow brow guard sweeping cleanly
 * over the upper edge of the dark panoramic visor and tapering toward the ear pods.
 */
export function getCachedAegisBrowBrim(
  key: string,
  innerRx: number,
  innerRz: number,
  brimDepth: number,
  thickness: number,
  angleSpan: number,
  segArc = 28
): THREE.BufferGeometry {
  return createOrGetAegisGeom(key, () => {
    const geom = new THREE.BufferGeometry();
    const positions: number[] = [];
    const indices: number[] = [];

    for (let ia = 0; ia <= segArc; ia++) {
      const u = ia / segArc;
      const phi = (u - 0.5) * angleSpan;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const bell = Math.cos((u - 0.5) * Math.PI);
      const proj = brimDepth * (0.28 + 0.72 * Math.pow(Math.max(0, bell), 0.72));
      const droopY = -0.032 * Math.pow(Math.abs(u - 0.5) * 2, 1.55) - 0.012 * bell;
      const thickHere = thickness * (0.72 + 0.28 * bell);

      const xIn = innerRx * sinP;
      const zIn = innerRz * cosP;
      const xOut = (innerRx + proj * 0.74) * sinP;
      const zOut = (innerRz + proj) * cosP;

      positions.push(xIn, 0.008 + thickHere * 0.48, zIn);
      positions.push(xOut, droopY + thickHere * 0.28, zOut);
      positions.push(xOut, droopY - thickHere * 0.46, zOut);
      positions.push(xIn, 0.002 - thickHere * 0.34, zIn);
    }

    for (let ia = 0; ia < segArc; ia++) {
      const a0 = ia * 4;
      const b0 = (ia + 1) * 4;
      for (let side = 0; side < 4; side++) {
        const nextSide = (side + 1) % 4;
        const p0 = a0 + side;
        const p1 = a0 + nextSide;
        const p2 = b0 + side;
        const p3 = b0 + nextSide;
        indices.push(p0, p2, p1, p1, p2, p3);
      }
    }

    indices.push(0, 1, 2, 0, 2, 3);
    const last = segArc * 4;
    indices.push(last + 0, last + 2, last + 1, last + 0, last + 3, last + 2);

    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Generates a smooth curved shoulder pauldron armor shell wrapping Aegis's upper arm
 * cleanly without bulky box edges or protruding inner spheres.
 */
export function getCachedAegisPauldronShell(
  key: string,
  radiusX: number,
  radiusY: number,
  arcStart: number,
  arcEnd: number,
  zSpan: number,
  thickness: number,
  mirrorX = false,
  segArc = 24,
  segZ = 14
): THREE.BufferGeometry {
  const fullKey = `${key}_${mirrorX ? 'L' : 'R'}`;
  return createOrGetAegisGeom(fullKey, () => {
    const geom = new THREE.BufferGeometry();
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const xSign = mirrorX ? -1 : 1;

    const pushLayer = (offset: number, inset: number, flip: boolean): number => {
      const start = positions.length / 3;
      for (let iz = 0; iz <= segZ; iz++) {
        const vz = iz / segZ;
        const nz = (vz - 0.5) * 2;
        const zVal = nz * (zSpan * 0.5 - inset * 0.5);
        const zDome = Math.sqrt(Math.max(0.48, 1.0 - 0.34 * nz * nz));

        for (let ia = 0; ia <= segArc; ia++) {
          const va = ia / segArc;
          const ang =
            THREE.MathUtils.lerp(arcStart, arcEnd, va) +
            (va === 0 ? inset : va === 1 ? -inset : 0) * 0.26;
          const flare = 1.0 + (1 - va) * 0.06;
          const x = xSign * Math.cos(ang) * (radiusX + offset) * zDome * flare;
          const y = Math.sin(ang) * (radiusY + offset) * zDome;
          const z = zVal * (0.94 + Math.sin(va * Math.PI) * 0.10);
          positions.push(x, y, z);
          uvs.push(va, vz);
        }
      }

      const stride = segArc + 1;
      const shouldFlip = mirrorX ? !flip : flip;
      for (let iz = 0; iz < segZ; iz++) {
        for (let ia = 0; ia < segArc; ia++) {
          const a = start + iz * stride + ia;
          const b = a + 1;
          const c = a + stride;
          const d = c + 1;
          if (!shouldFlip) indices.push(a, c, b, b, c, d);
          else indices.push(a, b, c, b, d, c);
        }
      }
      return start;
    };

    const outerStart = pushLayer(thickness, 0.008, false);
    const innerStart = pushLayer(0, 0, true);
    const stride = segArc + 1;

    const stitch = (oA: number, oB: number, iA: number, iB: number) => {
      if (!mirrorX) {
        indices.push(oA, iA, oB, oB, iA, iB);
      } else {
        indices.push(oA, oB, iA, oB, iB, iA);
      }
    };

    for (let ia = 0; ia < segArc; ia++) {
      stitch(outerStart + ia + 1, outerStart + ia, innerStart + ia + 1, innerStart + ia);
      const topOff = segZ * stride;
      stitch(
        outerStart + topOff + ia,
        outerStart + topOff + ia + 1,
        innerStart + topOff + ia,
        innerStart + topOff + ia + 1
      );
    }
    for (let iz = 0; iz < segZ; iz++) {
      const r0 = iz * stride;
      const r1 = (iz + 1) * stride;
      stitch(outerStart + r0, outerStart + r1, innerStart + r0, innerStart + r1);
      stitch(
        outerStart + r1 + segArc,
        outerStart + r0 + segArc,
        innerStart + r1 + segArc,
        innerStart + r0 + segArc
      );
    }

    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Generates a kite/heater shield outer bevel frame or backing core matching Aegis's
 * iconic tall crested shield silhouette (arched top peak, angled shoulders, sharp V-tip).
 */
export function getCachedAegisKiteFrame(
  key: string,
  outerW: number,
  outerH: number,
  rimWidth: number,
  depth: number,
  bevel = 0.007,
  hollow = true
): THREE.BufferGeometry {
  return createOrGetAegisGeom(key, () => {
    const hw = outerW * 0.5;
    const hh = outerH * 0.5;
    const makeProfile = (scaleW: number, scaleH: number): Array<[number, number]> => [
      [0, hh * 1.04 * scaleH], // Center top crest peak
      [hw * 0.62 * scaleW, hh * 0.72 * scaleH], // Upper right crown corner
      [hw * 1.00 * scaleW, hh * 0.42 * scaleH], // Broad upper shoulder
      [hw * 0.90 * scaleW, -hh * 0.08 * scaleH], // Mid taper
      [hw * 0.56 * scaleW, -hh * 0.58 * scaleH], // Lower flank
      [0, -hh * 1.04 * scaleH], // Bottom spear point
      [-hw * 0.56 * scaleW, -hh * 0.58 * scaleH],
      [-hw * 0.90 * scaleW, -hh * 0.08 * scaleH],
      [-hw * 1.00 * scaleW, hh * 0.42 * scaleH],
      [-hw * 0.62 * scaleW, hh * 0.72 * scaleH],
    ];

    const outer = makeProfile(1, 1);
    const shape = new THREE.Shape();
    shape.moveTo(outer[0][0], outer[0][1]);
    for (let i = 1; i < outer.length; i++) {
      shape.lineTo(outer[i][0], outer[i][1]);
    }
    shape.closePath();

    if (hollow) {
      const iw = Math.max(0.25, 1 - (rimWidth * 2) / outerW);
      const ih = Math.max(0.25, 1 - (rimWidth * 2) / outerH);
      const inner = makeProfile(iw, ih).reverse();
      const hole = new THREE.Path();
      hole.moveTo(inner[0][0], inner[0][1]);
      for (let i = 1; i < inner.length; i++) {
        hole.lineTo(inner[i][0], inner[i][1]);
      }
      hole.closePath();
      shape.holes.push(hole);
    }

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: 14,
    });
    geom.translate(0, 0, -depth * 0.5);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Generates a faceted 3D cut cyan diamond crystal (chamfered girdle, angled crown facets,
 * peaked central diamond table apex, and back pavilion) with crisp flat facet normals.
 */
export function getCachedAegisCutDiamond(
  key: string,
  halfWidth: number,
  halfHeight: number,
  frontDepth: number,
  backDepth: number,
  tableRatio = 0.38
): THREE.BufferGeometry {
  return createOrGetAegisGeom(key, () => {
    const pos: number[] = [];
    const uvs: number[] = [];
    const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      for (const pt of [a, b, c]) {
        uvs.push(pt.x / Math.max(0.001, halfWidth * 2) + 0.5, pt.y / Math.max(0.001, halfHeight * 2) + 0.5);
      }
    };

    const gT = new THREE.Vector3(0, halfHeight, 0);
    const gR = new THREE.Vector3(halfWidth, 0, 0);
    const gB = new THREE.Vector3(0, -halfHeight, 0);
    const gL = new THREE.Vector3(-halfWidth, 0, 0);

    const tT = new THREE.Vector3(0, halfHeight * tableRatio, frontDepth);
    const tR = new THREE.Vector3(halfWidth * tableRatio, 0, frontDepth);
    const tB = new THREE.Vector3(0, -halfHeight * tableRatio, frontDepth);
    const tL = new THREE.Vector3(-halfWidth * tableRatio, 0, frontDepth);

    const crownApex = new THREE.Vector3(0, 0, frontDepth * 1.24);
    const backApex = new THREE.Vector3(0, 0, -backDepth);

    const girdle = [gT, gR, gB, gL];
    const table = [tT, tR, tB, tL];

    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4;
      pushTri(girdle[i], table[i], girdle[next]);
      pushTri(girdle[next], table[i], table[next]);
      pushTri(table[i], crownApex, table[next]);
      pushTri(girdle[next], backApex, girdle[i]);
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Generates a beveled hollow hexagon frame (for Aegis's dorsal projector halo rim).
 */
export function getCachedAegisHexFrame(
  key: string,
  outerR: number,
  innerR: number,
  depth: number,
  bevel = 0.003
): THREE.BufferGeometry {
  return createOrGetAegisGeom(key, () => {
    const hexPts = (r: number, ccw: boolean): Array<[number, number]> => {
      const pts: Array<[number, number]> = [];
      for (let i = 0; i < 6; i++) {
        const idx = ccw ? i : (6 - i) % 6;
        // Flat top or peaked top: offset +PI/6 gives flat top; +PI/2 gives peaked top!
        // Reference image shows peaked top & bottom hexagon behind Aegis!
        const a = Math.PI / 2 + (idx / 6) * Math.PI * 2;
        pts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      return pts;
    };

    const o = hexPts(outerR, true);
    const shape = new THREE.Shape();
    shape.moveTo(o[0][0], o[0][1]);
    for (let i = 1; i < 6; i++) shape.lineTo(o[i][0], o[i][1]);
    shape.closePath();

    const inn = hexPts(innerR, false);
    const hole = new THREE.Path();
    hole.moveTo(inn[0][0], inn[0][1]);
    for (let i = 1; i < 6; i++) hole.lineTo(inn[i][0], inn[i][1]);
    hole.closePath();
    shape.holes.push(hole);

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
    });
    geom.center();
    geom.computeVertexNormals();
    return geom;
  });
}
