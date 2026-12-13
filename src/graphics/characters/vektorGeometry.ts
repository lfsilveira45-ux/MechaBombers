import * as THREE from 'three';

const geomCache = new Map<string, THREE.BufferGeometry>();

function cachedGeom(key: string, factory: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geomCache.get(key);
  if (!g) {
    g = factory();
    g.userData.isSharedCache = true;
    geomCache.set(key, g);
  }
  return g;
}

export function getCachedExtrude(
  key: string,
  points: Array<[number, number]>,
  depth: number,
  bevelSize = 0.008,
  bevelThickness = bevelSize,
  bevelSegments = 2,
  mirrorX = false
): THREE.BufferGeometry {
  const fullKey = `ext_${key}_${mirrorX ? 'L' : 'R'}_${depth}_${bevelSize}_${bevelThickness}`;
  return cachedGeom(fullKey, () => {
    const pts = mirrorX ? [...points].reverse().map(([x, y]): [number, number] => [-x, y]) : points;
    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      shape.lineTo(pts[i][0], pts[i][1]);
    }
    shape.closePath();
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevelSize > 0,
      bevelSize,
      bevelThickness,
      bevelSegments,
      curveSegments: 12,
    });
    geom.center();
    geom.computeVertexNormals();
    return geom;
  });
}

export function getCachedSmoothExtrude(
  key: string,
  buildShape: (shape: THREE.Shape, sign: number) => void,
  depth: number,
  bevelSize = 0.008,
  bevelThickness = bevelSize,
  bevelSegments = 3,
  sign = 1,
  center = true
): THREE.BufferGeometry {
  const fullKey = `smext_${key}_${sign}_${depth}_${bevelSize}_${bevelThickness}_${center ? 'c' : 'raw'}`;
  return cachedGeom(fullKey, () => {
    const shape = new THREE.Shape();
    buildShape(shape, sign);
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevelSize > 0,
      bevelSize,
      bevelThickness,
      bevelSegments,
      curveSegments: 16,
    });
    if (center) {
      geom.center();
    }
    geom.computeVertexNormals();
    return geom;
  });
}

export function getCachedLathe(
  key: string,
  profile: Array<[number, number]>,
  segments = 24,
  phiStart = 0,
  phiLength = Math.PI * 2
): THREE.BufferGeometry {
  const fullKey = `lathe_${key}_${segments}_${phiStart.toFixed(3)}_${phiLength.toFixed(3)}`;
  return cachedGeom(fullKey, () => {
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geom = new THREE.LatheGeometry(pts, segments, phiStart, phiLength);
    geom.computeVertexNormals();
    return geom;
  });
}

export function getCachedBeveledRing(
  key: string,
  innerR: number,
  outerR: number,
  depth: number,
  bevel = 0.004,
  segments = 36
): THREE.BufferGeometry {
  const fullKey = `bring_${key}_${innerR}_${outerR}_${depth}_${bevel}_${segments}`;
  return cachedGeom(fullKey, () => {
    const halfD = depth * 0.5;
    const b = Math.min(bevel, (outerR - innerR) * 0.35, halfD * 0.6);
    const pts: Array<[number, number]> = [
      [innerR, -halfD + b],
      [innerR + b, -halfD],
      [outerR - b, -halfD],
      [outerR, -halfD + b],
      [outerR, halfD - b],
      [outerR - b, halfD],
      [innerR + b, halfD],
      [innerR, halfD - b],
      [innerR, -halfD + b],
    ];
    const geom = new THREE.LatheGeometry(
      pts.map(([r, y]) => new THREE.Vector2(r, y)),
      segments
    );
    geom.computeVertexNormals();
    return geom;
  });
}

export interface SphericalShellPatchOptions {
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
  thetaMaskFn?: (phi: number, tTheta: number) => { theta: number; scale?: number };
}

/**
 * Generates a closed 3D curved armor plate conforming to an ellipsoid surface
 * with smooth indexed outer/inner faces and crisp beveled side walls.
 */
export function getCachedSphericalArmorPatch(
  key: string,
  opts: SphericalShellPatchOptions
): THREE.BufferGeometry {
  return cachedGeom(`spatch_v2_${key}`, () => {
    const segPhi = opts.segPhi ?? 32;
    const segTheta = opts.segTheta ?? 18;
    const bevelInset = opts.bevelInset ?? 0.010;
    const thick = opts.thickness;

    const evalPoint = (
      iPhi: number,
      iTheta: number,
      radialOffset: number,
      shrinkFactor = 0
    ): THREE.Vector3 => {
      const u = iPhi / segPhi;
      const v = iTheta / segTheta;
      const phiRaw = opts.phiStart + u * (opts.phiEnd - opts.phiStart);
      const phiMid = 0.5 * (opts.phiStart + opts.phiEnd);
      const phi = phiRaw + (phiMid - phiRaw) * shrinkFactor * 0.06;

      let theta: number;
      let localScale = 1.0;
      if (opts.thetaMaskFn) {
        const res = opts.thetaMaskFn(phi, v);
        theta = res.theta;
        if (res.scale !== undefined) localScale = res.scale;
      } else {
        theta = opts.thetaStart + v * (opts.thetaEnd - opts.thetaStart);
      }

      const thetaMid = 0.5 * (opts.thetaStart + opts.thetaEnd);
      theta = theta + (thetaMid - theta) * shrinkFactor * 0.05;

      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      const rx = opts.rx * localScale + radialOffset;
      const ry = opts.ry * localScale + radialOffset;
      const rz = opts.rz * localScale + radialOffset;

      return new THREE.Vector3(rx * cosT * sinP, ry * sinT, rz * cosT * cosP);
    };

    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];

    const pushEllipsoidVert = (p: THREE.Vector3, sign: number): number => {
      const vi = positions.length / 3;
      positions.push(p.x, p.y, p.z);
      const n = new THREE.Vector3(
        (p.x / (opts.rx * opts.rx)) * sign,
        (p.y / (opts.ry * opts.ry)) * sign,
        (p.z / (opts.rz * opts.rz)) * sign
      ).normalize();
      normals.push(n.x, n.y, n.z);
      return vi;
    };

    const cols = segPhi + 1;
    const outerGrid: number[] = [];
    const innerGrid: number[] = [];

    for (let it = 0; it <= segTheta; it++) {
      for (let ip = 0; ip <= segPhi; ip++) {
        const isBoundary = ip === 0 || ip === segPhi || it === 0 || it === segTheta;
        const pOut = evalPoint(ip, it, 0, isBoundary ? 0.25 : 0);
        outerGrid.push(pushEllipsoidVert(pOut, 1));
      }
    }
    for (let it = 0; it <= segTheta; it++) {
      for (let ip = 0; ip <= segPhi; ip++) {
        const pIn = evalPoint(ip, it, -thick, 0);
        innerGrid.push(pushEllipsoidVert(pIn, -1));
      }
    }

    for (let it = 0; it < segTheta; it++) {
      for (let ip = 0; ip < segPhi; ip++) {
        const a = outerGrid[it * cols + ip];
        const b = outerGrid[it * cols + ip + 1];
        const c = outerGrid[(it + 1) * cols + ip + 1];
        const d = outerGrid[(it + 1) * cols + ip];
        indices.push(a, b, c, a, c, d);
      }
    }

    for (let it = 0; it < segTheta; it++) {
      for (let ip = 0; ip < segPhi; ip++) {
        const a = innerGrid[it * cols + ip];
        const b = innerGrid[it * cols + ip + 1];
        const c = innerGrid[(it + 1) * cols + ip + 1];
        const d = innerGrid[(it + 1) * cols + ip];
        indices.push(a, c, b, a, d, c);
      }
    }

    // Perimeter chamfer & wall strips with flat facet normals
    const addWallStrip = (coords: Array<[number, number]>, reverse = false) => {
      const rings: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]> = coords.map(([ip, it]) => [
        evalPoint(ip, it, 0, 0.25),
        evalPoint(ip, it, -bevelInset * 0.45, 0),
        evalPoint(ip, it, -thick, 0),
      ]);
      const addQuad = (p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3) => {
        const e1 = new THREE.Vector3().subVectors(p1, p0);
        const e2 = new THREE.Vector3().subVectors(p2, p0);
        const fn = new THREE.Vector3().crossVectors(e1, e2).normalize();
        const base = positions.length / 3;
        for (const p of [p0, p1, p2, p3]) {
          positions.push(p.x, p.y, p.z);
          normals.push(fn.x, fn.y, fn.z);
        }
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      };
      for (let i = 0; i < rings.length - 1; i++) {
        const [a0, a1, a2] = reverse ? rings[i + 1] : rings[i];
        const [b0, b1, b2] = reverse ? rings[i] : rings[i + 1];
        addQuad(a0, b0, b1, a1);
        addQuad(a1, b1, b2, a2);
      }
    };

    const botCoords: Array<[number, number]> = [];
    const topCoords: Array<[number, number]> = [];
    for (let ip = 0; ip <= segPhi; ip++) {
      botCoords.push([ip, 0]);
      topCoords.push([ip, segTheta]);
    }
    const leftCoords: Array<[number, number]> = [];
    const rightCoords: Array<[number, number]> = [];
    for (let it = 0; it <= segTheta; it++) {
      leftCoords.push([0, it]);
      rightCoords.push([segPhi, it]);
    }
    addWallStrip(botCoords, true);
    addWallStrip(topCoords, false);
    addWallStrip(leftCoords, false);
    addWallStrip(rightCoords, true);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geom.setIndex(indices);
    return geom;
  });
}

/**
 * Builds the curved convex dark glass outer visor lens (single curved sheet with smooth normals).
 */
export function getCachedVisorLensGeometry(
  key: string,
  rx: number,
  ry: number,
  rz: number,
  height: number,
  angleSpan: number
): THREE.BufferGeometry {
  return cachedGeom(`vlens_${key}`, () => {
    const segX = 28;
    const segY = 18;
    const geom = new THREE.BufferGeometry();
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const halfH = height * 0.5;
    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY;
      const y = -halfH + v * height;
      const ny = y / halfH;
      const profileScale = Math.sqrt(Math.max(0.24, 1 - 0.17 * ny * ny));
      for (let ix = 0; ix <= segX; ix++) {
        const u = ix / segX;
        const theta = (u - 0.5) * angleSpan;
        const x = rx * profileScale * Math.sin(theta);
        const z = rz * profileScale * Math.cos(theta);
        const yy = y * (ry / Math.max(0.01, rx));
        positions.push(x, yy, z);
        uvs.push(u, v);
        const norm = new THREE.Vector3(x / rx, (yy / ry) * 0.42, z / rz).normalize();
        normals.push(norm.x, norm.y, norm.z);
      }
    }

    for (let iy = 0; iy < segY; iy++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = ix + (segX + 1) * iy;
        const b = ix + (segX + 1) * (iy + 1);
        const c = ix + 1 + (segX + 1) * (iy + 1);
        const d = ix + 1 + (segX + 1) * iy;
        indices.push(a, d, b, b, d, c);
      }
    }

    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    return geom;
  });
}

/**
 * Generates an indexed smooth curved beveled arch strip conforming to an ellipsoid arc
 * with analytical longitudinal normals (zero faceting) and sharp chamfer crease edges.
 */
export function getCachedCurvedBandGeometry(
  key: string,
  rx: number,
  rz: number,
  angleSpan: number,
  profileHeightAtU: (absU: number) => number,
  profileDepthAtU: (absU: number) => number,
  yOffsetAtU: (absU: number) => number,
  segments = 64,
  thetaCenter = 0
): THREE.BufferGeometry {
  return cachedGeom(`cband_v2_${key}_${segments}_${thetaCenter.toFixed(3)}`, () => {
    const ringCount = 8;
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];

    const samples: Array<{
      pts: Array<THREE.Vector3>;
      nx: number;
      nz: number;
      bevelAngleBot: number;
      bevelAngleTop: number;
    }> = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const uSigned = (t - 0.5) * 2;
      const theta = thetaCenter + uSigned * (angleSpan * 0.5);
      // Map absolute angle into [0..1] over the full brow span when thetaCenter != 0
      const absU = thetaCenter !== 0 ? Math.min(1, Math.abs(theta) / (Math.PI * 0.32)) : Math.abs(uSigned);

      const h = profileHeightAtU(absU);
      const d = profileDepthAtU(absU);
      const yOff = yOffsetAtU(absU);

      const halfH = h * 0.5;
      const bH = Math.min(halfH * 0.28, d * 0.3);
      const bD = Math.min(d * 0.28, 0.008);

      const dirX = Math.sin(theta);
      const dirZ = Math.cos(theta);
      const len = Math.hypot(dirX, dirZ) || 1;
      const nx = dirX / len;
      const nz = dirZ / len;

      const baseX = rx * dirX;
      const baseZ = rz * dirZ;

      const sec: Array<[number, number]> = [
        [d - bD, -halfH],
        [d, -halfH + bH],
        [d, halfH - bH],
        [d - bD, halfH],
        [0, halfH],
        [0, halfH - bH],
        [0, -halfH + bH],
        [0, -halfH],
      ];

      const pts = sec.map(([dr, dy]) => new THREE.Vector3(baseX + nx * dr, yOff + dy, baseZ + nz * dr));
      const bevelLen = Math.hypot(bD, bH) || 1;
      samples.push({
        pts,
        nx,
        nz,
        bevelAngleBot: -bD / bevelLen,
        bevelAngleTop: bD / bevelLen,
      });
    }

    // Build 8 separate indexed facet ribbons so vertices share longitudinal positions & smooth normals
    // while keeping crisp bevel creases between adjacent facets.
    const facetVerticalNy = (k: number, s: typeof samples[0]): number => {
      if (k === 0) return s.bevelAngleBot;
      if (k === 1) return 0;
      if (k === 2) return s.bevelAngleTop;
      if (k === 3) return 1;
      if (k === 4) return s.bevelAngleTop;
      if (k === 5) return 0;
      if (k === 6) return s.bevelAngleBot;
      return -1;
    };

    for (let k = 0; k < ringCount; k++) {
      const nextK = (k + 1) % ringCount;
      const inward = k >= 4 && k <= 6 ? -1 : 1;
      const isFlatCap = k === 3 || k === 7;
      const baseVertex = positions.length / 3;

      for (let i = 0; i <= segments; i++) {
        const s = samples[i];
        const p0 = s.pts[k];
        const p1 = s.pts[nextK];

        // Estimate smooth slope ny along arc for yOff/halfH taper
        const iPrev = Math.max(0, i - 1);
        const iNext = Math.min(segments, i + 1);
        const nyRaw = facetVerticalNy(k, s);
        let normalVec: THREE.Vector3;
        if (isFlatCap) {
          normalVec = new THREE.Vector3(0, nyRaw, 0);
        } else {
          // Slight smooth slope correction from cross-section height tangent
          const dx = samples[iNext].pts[k].x - samples[iPrev].pts[k].x;
          const dz = samples[iNext].pts[k].z - samples[iPrev].pts[k].z;
          const arcStep = Math.hypot(dx, dz) || 1;
          const dySlope = (samples[iNext].pts[k].y - samples[iPrev].pts[k].y) / arcStep;
          const horizW = Math.sqrt(Math.max(0.01, 1 - nyRaw * nyRaw));
          normalVec = new THREE.Vector3(
            s.nx * horizW * inward,
            nyRaw - dySlope * 0.12 * inward,
            s.nz * horizW * inward
          ).normalize();
        }

        positions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
        normals.push(
          normalVec.x, normalVec.y, normalVec.z,
          normalVec.x, normalVec.y, normalVec.z
        );
      }

      for (let i = 0; i < segments; i++) {
        const a = baseVertex + i * 2;
        const b = baseVertex + (i + 1) * 2;
        const c = baseVertex + (i + 1) * 2 + 1;
        const d = baseVertex + i * 2 + 1;
        indices.push(a, b, c, a, c, d);
      }
    }

    // End caps
    const addEndCap = (segIdx: number, reverse: boolean) => {
      const pts = samples[segIdx].pts;
      const e1 = new THREE.Vector3().subVectors(pts[1], pts[0]);
      const e2 = new THREE.Vector3().subVectors(pts[2], pts[0]);
      const fn = new THREE.Vector3().crossVectors(e1, e2).normalize();
      if (reverse) fn.negate();
      const base = positions.length / 3;
      for (const p of pts) {
        positions.push(p.x, p.y, p.z);
        normals.push(fn.x, fn.y, fn.z);
      }
      const tris = [
        [0, 1, 2],
        [0, 2, 3],
        [0, 3, 4],
        [0, 4, 5],
        [0, 5, 6],
        [0, 6, 7],
      ];
      for (const [t0, t1, t2] of tris) {
        if (reverse) indices.push(base + t0, base + t2, base + t1);
        else indices.push(base + t0, base + t1, base + t2);
      }
    };
    addEndCap(0, true);
    addEndCap(segments, false);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geom.setIndex(indices);
    return geom;
  });
}

export function getCachedHexPrism(
  key: string,
  radius: number,
  depth: number,
  bevel = 0.004
): THREE.BufferGeometry {
  return cachedGeom(`hex_${key}_${radius}_${depth}_${bevel}`, () => {
    const shape = new THREE.Shape();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + Math.PI / 6;
      const x = Math.cos(a) * radius;
      const y = Math.sin(a) * radius;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
    });
    geom.center();
    geom.computeVertexNormals();
    return geom;
  });
}

export function getCachedHollowHexBezel(
  key: string,
  outerR: number,
  innerR: number,
  depth: number,
  bevel = 0.004
): THREE.BufferGeometry {
  return cachedGeom(`hhex_${key}_${outerR}_${innerR}_${depth}_${bevel}`, () => {
    const shape = new THREE.Shape();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + Math.PI / 6;
      const x = Math.cos(a) * outerR;
      const y = Math.sin(a) * outerR;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();

    const hole = new THREE.Path();
    for (let i = 5; i >= 0; i--) {
      const a = (i * Math.PI) / 3 + Math.PI / 6;
      const x = Math.cos(a) * innerR;
      const y = Math.sin(a) * innerR;
      if (i === 5) hole.moveTo(x, y);
      else hole.lineTo(x, y);
    }
    hole.closePath();
    shape.holes.push(hole);

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
    });
    geom.center();
    geom.computeVertexNormals();
    return geom;
  });
}
