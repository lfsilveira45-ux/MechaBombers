import * as THREE from 'three';

const novaGeomCache = new Map<string, THREE.BufferGeometry>();

export function createOrGetNovaGeom(
  key: string,
  factory: () => THREE.BufferGeometry
): THREE.BufferGeometry {
  let g = novaGeomCache.get(key);
  if (!g) {
    g = factory();
    novaGeomCache.set(key, g);
  }
  return g;
}

export interface NovaArmorPatchOptions {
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
 * Generates a solid curved ellipsoidal carapace patch with real wall thickness
 * and beveled edges for Nova's segmented metallic white helmet, red crest & brow.
 */
export function getCachedNovaArmorPatch(
  key: string,
  opts: NovaArmorPatchOptions
): THREE.BufferGeometry {
  return createOrGetNovaGeom(key, () => {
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
      segPhi = 30,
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

export function getCachedNovaVisorLens(
  key: string,
  rx: number,
  ry: number,
  rz: number,
  height: number,
  angleSpan: number,
  segX = 40,
  segY = 24
): THREE.BufferGeometry {
  return createOrGetNovaGeom(key, () => {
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

export function getCachedNovaBeveledPlate(
  key: string,
  points: Array<[number, number]>,
  depth: number,
  bevelThickness = 0.008,
  bevelSize = 0.008,
  bevelSegments = 3,
  mirrorX = false,
  centerGeom = true
): THREE.BufferGeometry {
  const fullKey = `${key}_${mirrorX ? 'L' : 'R'}_${centerGeom ? 'C' : 'P'}`;
  return createOrGetNovaGeom(fullKey, () => {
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
      bevelSegments: Math.max(bevelSegments, 3),
      curveSegments: 16,
    });
    if (centerGeom) {
      geom.center();
    } else {
      geom.translate(0, 0, -depth * 0.5);
    }
    geom.computeVertexNormals();
    return geom;
  });
}

export function getCachedNovaRing(
  key: string,
  innerRadius: number,
  outerRadius: number,
  depth: number,
  bevel = 0.004,
  segments = 40
): THREE.BufferGeometry {
  return createOrGetNovaGeom(key, () => {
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
      curveSegments: Math.max(segments, 40),
    });
    geom.center();
    geom.computeVertexNormals();
    return geom;
  });
}

export function getCachedNovaLathe(
  key: string,
  profile: Array<[number, number]>,
  segments = 34
): THREE.BufferGeometry {
  return createOrGetNovaGeom(key, () => {
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geom = new THREE.LatheGeometry(pts, Math.max(segments, 34));
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Faceted diamond/lozenge crystal geometry for Nova's forehead crest emblem.
 */
export function getCachedNovaDiamondCrystal(
  key: string,
  halfW: number,
  halfH: number,
  frontDepth: number,
  backDepth: number
): THREE.BufferGeometry {
  return createOrGetNovaGeom(key, () => {
    const geom = new THREE.BufferGeometry();
    const verts = [
      // 0: top, 1: right, 2: bottom, 3: left, 4: front apex, 5: back apex
      0, halfH, 0,
      halfW, 0, 0,
      0, -halfH, 0,
      -halfW, 0, 0,
      0, 0, frontDepth,
      0, 0, -backDepth,
    ];
    const indices = [
      // Front 4 facets (CCW looking from +Z)
      4, 1, 0,
      4, 2, 1,
      4, 3, 2,
      4, 0, 3,
      // Back 4 facets
      5, 0, 1,
      5, 1, 2,
      5, 2, 3,
      5, 3, 0,
    ];
    geom.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geom.setIndex(indices);
    const flat = geom.toNonIndexed();
    const pos = flat.getAttribute('position');
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = 0.5 + 0.5 * (pos.getX(i) / Math.max(0.001, halfW));
      uvs[i * 2 + 1] = 0.5 + 0.5 * (pos.getY(i) / Math.max(0.001, halfH));
    }
    flat.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    flat.computeVertexNormals();
    geom.dispose();
    return flat;
  });
}

/**
 * Tall beveled metallic V-blade antenna geometry pivoted cleanly at base (0, 0, 0)
 * so left/right blades match the reference's asymmetric sharp chamfered silhouette.
 */
export function getCachedNovaAntennaBlade(
  key: string,
  sideSign: -1 | 1,
  height = 0.28
): THREE.BufferGeometry {
  return createOrGetNovaGeom(`${key}_${sideSign < 0 ? 'L' : 'R'}_${height.toFixed(3)}`, () => {
    // 2D angular blade silhouette pivoted at bottom base (0, 0)
    // sideSign = 1 extends upward and slightly outward toward +X
    const s = sideSign;
    const rawPts: Array<[number, number]> = [
      [-0.022 * s, 0.0],
      [0.024 * s, 0.008],
      [0.056 * s, height * 0.24],
      [0.044 * s, height * 0.27],
      [0.064 * s, height * 0.56],
      [0.058 * s, height * 0.99],
      [0.024 * s, height * 1.0],
      [-0.014 * s, height * 0.62],
      [-0.028 * s, height * 0.20],
    ];
    const pts = s < 0 ? rawPts.reverse() : rawPts;
    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      shape.lineTo(pts[i][0], pts[i][1]);
    }
    shape.closePath();

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: 0.020,
      bevelEnabled: true,
      bevelThickness: 0.011,
      bevelSize: 0.009,
      bevelSegments: 3,
      curveSegments: 8,
    });
    geom.translate(0, 0, -0.010);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Curved forward-projecting red armored visor brow arch matching Nova's signature helmet visor lip.
 */
export function getCachedNovaVisorBrow(
  key: string,
  rx: number,
  rz: number,
  angleSpan: number,
  depth = 0.045,
  thickness = 0.022
): THREE.BufferGeometry {
  return createOrGetNovaGeom(key, () => {
    const segs = 40;
    const geom = new THREE.BufferGeometry();
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const halfSpan = angleSpan * 0.5;

    // 4-point cross-section around each theta angle: [0: top-back, 1: top-front, 2: bottom-front, 3: bottom-back]
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const nu = (u - 0.5) * 2;
      const theta = nu * halfSpan;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const centerLift = (1 - nu * nu) * 0.016;
      const edgeTaper = 1 - 0.35 * Math.pow(Math.abs(nu), 2.4);
      const d = depth * edgeTaper;

      const xBack = rx * sinT;
      const zBack = rz * cosT;
      const xFront = (rx + d) * sinT;
      const zFront = (rz + d) * cosT;

      const yTop = centerLift + thickness * 0.5;
      const yBot = centerLift - thickness * 0.5;

      positions.push(xBack, yTop, zBack);
      positions.push(xFront, yTop - 0.006, zFront);
      positions.push(xFront, yBot - 0.004, zFront);
      positions.push(xBack, yBot, zBack);
      uvs.push(u, 1.0, u, 0.5, u, 0.0, u, 0.5);
    }

    for (let i = 0; i < segs; i++) {
      const a = i * 4;
      const b = (i + 1) * 4;
      // 4 faces around ring
      for (let k = 0; k < 4; k++) {
        const kn = (k + 1) % 4;
        indices.push(a + k, b + k, a + kn);
        indices.push(a + kn, b + k, b + kn);
      }
    }
    // End caps
    indices.push(0, 2, 1, 0, 3, 2);
    const last = segs * 4;
    indices.push(last + 0, last + 1, last + 2, last + 0, last + 2, last + 3);

    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  });
}
