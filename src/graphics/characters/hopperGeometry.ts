import * as THREE from 'three';

const hopperGeomCache = new Map<string, THREE.BufferGeometry>();

export function createOrGetHopperGeom(
  key: string,
  factory: () => THREE.BufferGeometry
): THREE.BufferGeometry {
  let g = hopperGeomCache.get(key);
  if (!g) {
    g = factory();
    hopperGeomCache.set(key, g);
  }
  return g;
}

export interface HopperArmorPatchOptions {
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
 * Generates a solid curved ellipsoidal armor carapace patch with thickness
 * and beveled perimeter walls for Hopper's segmented yellow helmet & jaw plates.
 */
export function getCachedHopperArmorPatch(
  key: string,
  opts: HopperArmorPatchOptions
): THREE.BufferGeometry {
  return createOrGetHopperGeom(key, () => {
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

/**
 * Generates Hopper's curved convex panoramic visor screen/glass conforming cleanly
 * to the recessed helmet visor bay with distortion-free [0..1] UVs.
 */
export function getCachedHopperVisorLens(
  key: string,
  rx: number,
  ry: number,
  rz: number,
  height: number,
  angleSpan: number,
  segX = 40,
  segY = 24
): THREE.BufferGeometry {
  return createOrGetHopperGeom(key, () => {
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

export function getCachedHopperBeveledPlate(
  key: string,
  points: Array<[number, number]>,
  depth: number,
  bevelThickness = 0.008,
  bevelSize = 0.008,
  bevelSegments = 3,
  mirrorX = false
): THREE.BufferGeometry {
  const fullKey = `${key}_${mirrorX ? 'L' : 'R'}`;
  return createOrGetHopperGeom(fullKey, () => {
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
    geom.computeVertexNormals();
    return geom;
  });
}

export function getCachedHopperRing(
  key: string,
  innerRadius: number,
  outerRadius: number,
  depth: number,
  bevel = 0.004,
  segments = 40
): THREE.BufferGeometry {
  return createOrGetHopperGeom(key, () => {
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

export function getCachedHopperLathe(
  key: string,
  profile: Array<[number, number]>,
  segments = 32
): THREE.BufferGeometry {
  return createOrGetHopperGeom(key, () => {
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geom = new THREE.LatheGeometry(pts, segments);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Arched sagittal crest fin / glowing pink crown ridge seated atop Hopper's yellow dome.
 */
export function getCachedHopperTopCrest(
  key: string,
  radius: number,
  width: number,
  height: number,
  angleStart: number,
  angleEnd: number,
  segments = 32
): THREE.BufferGeometry {
  return createOrGetHopperGeom(key, () => {
    const shape = new THREE.Shape();
    const hw = width * 0.5;
    const bev = Math.min(hw * 0.35, height * 0.25);
    shape.moveTo(-hw, 0);
    shape.lineTo(hw, 0);
    shape.lineTo(hw * 0.84, height - bev);
    shape.lineTo(hw * 0.56, height);
    shape.lineTo(-hw * 0.56, height);
    shape.lineTo(-hw * 0.84, height - bev);
    shape.closePath();

    const curvePoints: THREE.Vector3[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const a = angleStart + (angleEnd - angleStart) * t;
      curvePoints.push(new THREE.Vector3(0, Math.sin(a) * radius, Math.cos(a) * radius));
    }
    const path = new THREE.CatmullRomCurve3(curvePoints);

    const geom = new THREE.ExtrudeGeometry(shape, {
      steps: segments,
      bevelEnabled: false,
      extrudePath: path,
    });
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Curved rounded yellow shoulder pauldron dome shell with real wall thickness.
 */
export function getCachedHopperPauldronShell(
  key: string,
  rx: number,
  ry: number,
  rz: number,
  thickness = 0.016,
  arcStart = 0.26,
  arcEnd = Math.PI * 0.5,
  segU = 30,
  segV = 16
): THREE.BufferGeometry {
  return createOrGetHopperGeom(key, () => {
    const geom = new THREE.BufferGeometry();
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const pushLayer = (offset: number, flip: boolean): number => {
      const start = positions.length / 3;
      for (let iv = 0; iv <= segV; iv++) {
        const vv = iv / segV;
        const elev = arcStart + vv * (arcEnd - arcStart);
        const cosE = Math.cos(elev);
        const sinE = Math.sin(elev);
        for (let iu = 0; iu <= segU; iu++) {
          const vu = iu / segU;
          const azim = vu * Math.PI * 2;
          const x = (rx + offset) * cosE * Math.cos(azim);
          const y = (ry + offset) * sinE;
          const z = (rz + offset) * cosE * Math.sin(azim);
          positions.push(x, y, z);
          uvs.push(vu, vv);
        }
      }
      const stride = segU + 1;
      for (let iv = 0; iv < segV; iv++) {
        for (let iu = 0; iu < segU; iu++) {
          const a = start + iv * stride + iu;
          const b = a + 1;
          const c = a + stride;
          const d = c + 1;
          if (!flip) {
            indices.push(a, c, b, b, c, d);
          } else {
            indices.push(a, b, c, b, d, c);
          }
        }
      }
      return start;
    };

    const outerStart = pushLayer(thickness, false);
    const innerStart = pushLayer(0, true);
    const stride = segU + 1;
    for (let iu = 0; iu < segU; iu++) {
      const o0 = outerStart + iu;
      const o1 = o0 + 1;
      const i0 = innerStart + iu;
      const i1 = i0 + 1;
      indices.push(o0, o1, i0, o1, i1, i0);
    }

    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Extruded hollow beveled outer frame for Hopper's mechanical rabbit ears
 * with faceted angled corners matching the reference artwork.
 */
export function getCachedHopperEarFrame(key: string): THREE.BufferGeometry {
  return createOrGetHopperGeom(key, () => {
    const outer = new THREE.Shape();
    outer.moveTo(-0.042, 0.0);
    outer.lineTo(0.042, 0.0);
    outer.lineTo(0.084, 0.215);
    outer.lineTo(0.078, 0.375);
    outer.lineTo(0.052, 0.432);
    outer.lineTo(-0.052, 0.432);
    outer.lineTo(-0.078, 0.375);
    outer.lineTo(-0.084, 0.215);
    outer.closePath();

    // Main upper inner energy cavity
    const upperHole = new THREE.Path();
    upperHole.moveTo(-0.034, 0.118);
    upperHole.lineTo(0.034, 0.118);
    upperHole.lineTo(0.060, 0.222);
    upperHole.lineTo(0.054, 0.354);
    upperHole.lineTo(0.034, 0.394);
    upperHole.lineTo(-0.034, 0.394);
    upperHole.lineTo(-0.054, 0.354);
    upperHole.lineTo(-0.060, 0.222);
    upperHole.closePath();
    outer.holes.push(upperHole);

    // Lower base energy slot cavity
    const lowerHole = new THREE.Path();
    lowerHole.moveTo(-0.024, 0.028);
    lowerHole.lineTo(0.024, 0.028);
    lowerHole.lineTo(0.031, 0.084);
    lowerHole.lineTo(-0.031, 0.084);
    lowerHole.closePath();
    outer.holes.push(lowerHole);

    const geom = new THREE.ExtrudeGeometry(outer, {
      depth: 0.040,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.007,
      bevelSegments: 3,
      curveSegments: 12,
    });
    // Keep y=0 near base hinge pivot, center only X and Z
    geom.translate(0, 0, -0.020);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Recessed inner tech-grid glowing panel geometry with proper [0..1] planar UVs
 * filling Hopper's ear cavities cleanly.
 */
export function getCachedHopperEarEnergyPanel(
  key: string,
  points: Array<[number, number]>,
  depth = 0.018
): THREE.BufferGeometry {
  return createOrGetHopperGeom(key, () => {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
      shape.lineTo(points[i][0], points[i][1]);
    }
    shape.closePath();

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
      curveSegments: 10,
    });
    geom.translate(0, 0, -depth * 0.5);

    // Compute clean normalized [0..1] planar UVs from XY bounds so tech-grid texture maps crisply
    geom.computeBoundingBox();
    const bb = geom.boundingBox!;
    const minX = bb.min.x;
    const maxX = bb.max.x;
    const minY = bb.min.y;
    const maxY = bb.max.y;
    const spanX = Math.max(0.001, maxX - minX);
    const spanY = Math.max(0.001, maxY - minY);

    const pos = geom.getAttribute('position');
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = (pos.getX(i) - minX) / spanX;
      uvs[i * 2 + 1] = (pos.getY(i) - minY) / spanY;
    }
    geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * True 3D extruded beveled mechanical rabbit-head silhouette emblem
 * seated inside Hopper's circular side ear pods (no flat sticker).
 */
export function getCachedHopperRabbitEmblem(key: string): THREE.BufferGeometry {
  return createOrGetHopperGeom(key, () => {
    const shape = new THREE.Shape();
    // Trace sleek symmetrical geometric rabbit head + twin ears
    shape.moveTo(-0.018, -0.024);
    shape.quadraticCurveTo(0, -0.028, 0.018, -0.024);
    shape.quadraticCurveTo(0.027, -0.014, 0.025, 0.001);
    shape.quadraticCurveTo(0.022, 0.010, 0.017, 0.014);
    // Right ear outer edge
    shape.lineTo(0.021, 0.036);
    shape.quadraticCurveTo(0.020, 0.046, 0.013, 0.046);
    shape.quadraticCurveTo(0.007, 0.044, 0.005, 0.032);
    shape.lineTo(0.004, 0.017);
    // Crown bridge
    shape.lineTo(-0.004, 0.017);
    // Left ear inner -> outer edge
    shape.lineTo(-0.005, 0.032);
    shape.quadraticCurveTo(-0.007, 0.044, -0.013, 0.046);
    shape.quadraticCurveTo(-0.020, 0.046, -0.021, 0.036);
    shape.lineTo(-0.017, 0.014);
    shape.quadraticCurveTo(-0.022, 0.010, -0.025, 0.001);
    shape.quadraticCurveTo(-0.027, -0.014, -0.018, -0.024);
    shape.closePath();

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.0022,
      bevelSize: 0.0018,
      bevelSegments: 3,
      curveSegments: 14,
    });
    geom.center();
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Multi-faceted 3D cut diamond crystal geometry for Hopper's chest core.
 * Flat front crown table + angled bezel facets + pointed rear pavilion.
 */
export function getCachedHopperCutDiamond(
  key: string,
  halfW: number,
  halfH: number,
  frontZ: number,
  backZ: number
): THREE.BufferGeometry {
  return createOrGetHopperGeom(key, () => {
    const geom = new THREE.BufferGeometry();
    const tW = halfW * 0.44;
    const tH = halfH * 0.44;

    const T: [number, number, number] = [0, halfH, 0];
    const R: [number, number, number] = [halfW, 0, 0];
    const B: [number, number, number] = [0, -halfH, 0];
    const L: [number, number, number] = [-halfW, 0, 0];

    const FT: [number, number, number] = [0, tH, frontZ];
    const FR: [number, number, number] = [tW, 0, frontZ];
    const FB: [number, number, number] = [0, -tH, frontZ];
    const FL: [number, number, number] = [-tW, 0, frontZ];

    const Apex: [number, number, number] = [0, 0, -backZ];

    const positions: number[] = [];
    const uvs: number[] = [];
    const pushTri = (
      a: [number, number, number],
      b: [number, number, number],
      c: [number, number, number]
    ) => {
      positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      for (const pt of [a, b, c]) {
        uvs.push(pt[0] / Math.max(0.001, halfW * 2) + 0.5, pt[1] / Math.max(0.001, halfH * 2) + 0.5);
      }
    };

    // Front diamond table (CCW facing +Z)
    pushTri(FT, FL, FB);
    pushTri(FT, FB, FR);

    // Beveled crown facets
    pushTri(T, FT, FR);
    pushTri(T, FR, R);
    pushTri(R, FR, FB);
    pushTri(R, FB, B);
    pushTri(B, FB, FL);
    pushTri(B, FL, L);
    pushTri(L, FL, FT);
    pushTri(L, FT, T);

    // Back pavilion facets
    pushTri(T, R, Apex);
    pushTri(R, B, Apex);
    pushTri(B, L, Apex);
    pushTri(L, T, Apex);

    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * True 3D helical coil spring geometry with circular cross-section and smooth
 * top/bottom flat-seated anchor turns so coils visibly compress & expand.
 */
export function getCachedHopperHelicalSpring(
  key: string,
  radius = 0.064,
  tubeRadius = 0.0132,
  height = 0.114,
  coils = 3.5,
  radialSegments = 16,
  tubularSegments = 112
): THREE.BufferGeometry {
  return createOrGetHopperGeom(key, () => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= tubularSegments; i++) {
      const t = i / tubularSegments;
      const angle = t * Math.PI * 2 * coils;
      // Gently flatten first/last 8% of arc to seat snugly into upper & lower spring cups
      const yT =
        t < 0.08
          ? (t / 0.08) * 0.035
          : t > 0.92
          ? 0.965 + ((t - 0.92) / 0.08) * 0.035
          : 0.035 + ((t - 0.08) / 0.84) * 0.93;
      pts.push(
        new THREE.Vector3(
          Math.cos(angle) * radius,
          (0.5 - yT) * height,
          Math.sin(angle) * radius
        )
      );
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const geom = new THREE.TubeGeometry(curve, tubularSegments, tubeRadius, radialSegments, false);
    geom.computeVertexNormals();
    return geom;
  });
}

