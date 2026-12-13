import * as THREE from 'three';

const clampGeomCache = new Map<string, THREE.BufferGeometry>();

export function createOrGetClampGeom(
  key: string,
  factory: () => THREE.BufferGeometry
): THREE.BufferGeometry {
  let g = clampGeomCache.get(key);
  if (!g) {
    g = factory();
    clampGeomCache.set(key, g);
  }
  return g;
}

export interface ClampArmorPatchOptions {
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
 * Generates a solid curved ellipsoidal armor carapace patch with real wall thickness
 * and beveled perimeter walls for Clamp's segmented turquoise helmet & brow/jaw plates.
 */
export function getCachedClampArmorPatch(
  key: string,
  opts: ClampArmorPatchOptions
): THREE.BufferGeometry {
  return createOrGetClampGeom(key, () => {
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

export function getCachedClampVisorLens(
  key: string,
  rx: number,
  ry: number,
  rz: number,
  height: number,
  angleSpan: number,
  segX = 40,
  segY = 24
): THREE.BufferGeometry {
  return createOrGetClampGeom(key, () => {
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

export function getCachedClampBeveledPlate(
  key: string,
  points: Array<[number, number]>,
  depth: number,
  bevelThickness = 0.008,
  bevelSize = 0.008,
  bevelSegments = 3,
  mirrorX = false,
  centerGeom = true,
  normalizeUVs = false
): THREE.BufferGeometry {
  const fullKey = `${key}_${mirrorX ? 'L' : 'R'}_${centerGeom ? 'C' : 'P'}${normalizeUVs ? '_UV' : ''}`;
  return createOrGetClampGeom(fullKey, () => {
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
    if (normalizeUVs) {
      geom.computeBoundingBox();
      const bb = geom.boundingBox!;
      const dx = Math.max(0.001, bb.max.x - bb.min.x);
      const dy = Math.max(0.001, bb.max.y - bb.min.y);
      const pos = geom.getAttribute('position');
      const uvs = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        uvs[i * 2] = (pos.getX(i) - bb.min.x) / dx;
        uvs[i * 2 + 1] = (pos.getY(i) - bb.min.y) / dy;
      }
      geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    }
    geom.computeVertexNormals();
    return geom;
  });
}

export function getCachedClampRing(
  key: string,
  innerRadius: number,
  outerRadius: number,
  depth: number,
  bevel = 0.004,
  segments = 40
): THREE.BufferGeometry {
  return createOrGetClampGeom(key, () => {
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

export function getCachedClampCrownRib(
  key: string,
  rx: number,
  ry: number,
  rz: number,
  phi: number,
  thetaStart: number,
  thetaEnd: number,
  tubeRadius = 0.010
): THREE.BufferGeometry {
  return createOrGetClampGeom(key, () => {
    const pts: THREE.Vector3[] = [];
    const segs = 22;
    for (let i = 0; i <= segs; i++) {
      const theta = thetaStart + (i / segs) * (thetaEnd - thetaStart);
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      pts.push(
        new THREE.Vector3(
          rx * cosT * Math.sin(phi),
          ry * sinT,
          rz * cosT * Math.cos(phi)
        )
      );
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const geom = new THREE.TubeGeometry(curve, segs, tubeRadius, 12, false);
    geom.computeVertexNormals();
    return geom;
  });
}

export function getCachedClampLathe(
  key: string,
  profile: Array<[number, number]>,
  segments = 34
): THREE.BufferGeometry {
  return createOrGetClampGeom(key, () => {
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geom = new THREE.LatheGeometry(pts, Math.max(segments, 34));
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Heavy beveled crane pincer jaw geometry pivoted cleanly at top hinge (0, 0, 0)
 * so rotation.z opens and closes symmetrically without distortion.
 */
export function getCachedClampJaw(key: string, sideSign: -1 | 1): THREE.BufferGeometry {
  return createOrGetClampGeom(`${key}_${sideSign < 0 ? 'L' : 'R'}`, () => {
    // Profile in XY with top hinge pivot at (0, 0):
    // sideSign = -1 extends outward to -X then curves tip inward back toward 0.
    const rawPts: Array<[number, number]> = [
      [0.015, 0.032],
      [-0.068, 0.016],
      [-0.142, -0.088],
      [-0.112, -0.228],
      [-0.030, -0.326],
      [0.004, -0.312],
      [-0.058, -0.212],
      [-0.078, -0.105],
      [-0.022, -0.024],
      [0.024, -0.012],
    ];
    const pts =
      sideSign > 0
        ? rawPts.map(([x, y]) => [-x, y] as [number, number]).reverse()
        : rawPts;

    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      shape.lineTo(pts[i][0], pts[i][1]);
    }
    shape.closePath();

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: 0.068,
      bevelEnabled: true,
      bevelThickness: 0.010,
      bevelSize: 0.008,
      bevelSegments: 3,
      curveSegments: 14,
    });
    geom.translate(0, 0, -0.034);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Stepped graphite inner grip pad mounted along the inner clamping surface of each jaw.
 */
export function getCachedClampJawGrip(key: string, sideSign: -1 | 1): THREE.BufferGeometry {
  return createOrGetClampGeom(`${key}_v2_${sideSign < 0 ? 'L' : 'R'}`, () => {
    const rawPts: Array<[number, number]> = [
      [-0.022, -0.042],
      [-0.076, -0.104],
      [-0.058, -0.214],
      [-0.004, -0.284],
      [0.010, -0.264],
      [-0.028, -0.210],
      [-0.018, -0.196],
      [-0.036, -0.168],
      [-0.024, -0.154],
      [-0.044, -0.118],
      [-0.032, -0.102],
      [-0.010, -0.052],
    ];
    const pts =
      sideSign > 0
        ? rawPts.map(([x, y]) => [-x, y] as [number, number]).reverse()
        : rawPts;

    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      shape.lineTo(pts[i][0], pts[i][1]);
    }
    shape.closePath();

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: 0.072,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
      curveSegments: 10,
    });
    geom.translate(0, 0, -0.036);
    geom.computeVertexNormals();
    return geom;
  });
}
