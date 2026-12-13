import * as THREE from 'three';

const prismGeomCache = new Map<string, THREE.BufferGeometry>();

export function createOrGetPrismGeom(
  key: string,
  factory: () => THREE.BufferGeometry
): THREE.BufferGeometry {
  let g = prismGeomCache.get(key);
  if (!g) {
    g = factory();
    prismGeomCache.set(key, g);
  }
  return g;
}

export interface PrismArmorPatchOptions {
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
 * Generates a solid thick curved ellipsoidal helmet/armor carapace patch with clean
 * beveled perimeter walls, matching Prism's segmented sci-fi dome plates.
 */
export function getCachedPrismArmorPatch(
  key: string,
  opts: PrismArmorPatchOptions
): THREE.BufferGeometry {
  return createOrGetPrismGeom(key, () => {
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
      segPhi = 22,
      segTheta = 12,
    } = opts;

    const geom = new THREE.BufferGeometry();
    const positions: number[] = [];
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
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Generates a curved convex visor screen / lens geometry conforming cleanly to Prism's
 * broad panoramic helmet cutout with distortion-free [0..1] UVs.
 */
export function getCachedPrismVisorLens(
  key: string,
  rx: number,
  ry: number,
  rz: number,
  height: number,
  angleSpan: number,
  segX = 32,
  segY = 20
): THREE.BufferGeometry {
  return createOrGetPrismGeom(key, () => {
    const geom = new THREE.BufferGeometry();
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const halfH = height * 0.5;

    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY;
      const y = -halfH + v * height;
      const ny = y / halfH;
      const domeCurve = Math.sqrt(Math.max(0.32, 1.0 - 0.18 * ny * ny));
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

export function getCachedPrismBeveledPlate(
  key: string,
  points: Array<[number, number]>,
  depth: number,
  bevelThickness = 0.008,
  bevelSize = 0.008,
  bevelSegments = 2,
  mirrorX = false
): THREE.BufferGeometry {
  const fullKey = `${key}_${mirrorX ? 'L' : 'R'}`;
  return createOrGetPrismGeom(fullKey, () => {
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
      curveSegments: 12,
    });
    geom.center();
    geom.computeVertexNormals();
    return geom;
  });
}

export function getCachedPrismRing(
  key: string,
  innerRadius: number,
  outerRadius: number,
  depth: number,
  bevel = 0.004,
  segments = 32
): THREE.BufferGeometry {
  return createOrGetPrismGeom(key, () => {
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
      bevelSegments: 2,
      curveSegments: segments,
    });
    geom.center();
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Generates a hollow beveled diamond-shaped gold bezel frame centered around origin (XY plane).
 */
export function getCachedPrismDiamondBezel(
  key: string,
  outerHalfW: number,
  outerHalfH: number,
  innerHalfW: number,
  innerHalfH: number,
  depth: number,
  bevel = 0.005
): THREE.BufferGeometry {
  return createOrGetPrismGeom(key, () => {
    const shape = new THREE.Shape();
    shape.moveTo(0, outerHalfH);
    shape.lineTo(outerHalfW, 0);
    shape.lineTo(0, -outerHalfH);
    shape.lineTo(-outerHalfW, 0);
    shape.closePath();

    const hole = new THREE.Path();
    hole.moveTo(0, innerHalfH);
    hole.lineTo(-innerHalfW, 0);
    hole.lineTo(0, -innerHalfH);
    hole.lineTo(innerHalfW, 0);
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

export function getCachedPrismLathe(
  key: string,
  profile: Array<[number, number]>,
  segments = 24
): THREE.BufferGeometry {
  return createOrGetPrismGeom(key, () => {
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geom = new THREE.LatheGeometry(pts, segments);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Builds an actual multi-faceted 3D cut diamond crystal (kite/lozenge plan with chamfered girdle,
 * crisp sloped pavilion, raised crown bevels, and flat central table facet) with sharp planar normals.
 * Oriented facing +Z (front) and centered cleanly at local origin.
 */
export function getCachedPrismCutDiamond(
  key: string,
  halfWidth: number,
  halfHeight: number,
  frontDepth: number,
  backDepth: number,
  tableRatio = 0.36
): THREE.BufferGeometry {
  return createOrGetPrismGeom(key, () => {
    const pos: number[] = [];
    const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    };

    const gT = new THREE.Vector3(0, halfHeight, 0);
    const gR = new THREE.Vector3(halfWidth, 0, 0);
    const gB = new THREE.Vector3(0, -halfHeight, 0);
    const gL = new THREE.Vector3(-halfWidth, 0, 0);

    // Mid-chamfer crown ridge ring for crisp jewel light catch
    const tT = new THREE.Vector3(0, halfHeight * tableRatio, frontDepth);
    const tR = new THREE.Vector3(halfWidth * tableRatio, 0, frontDepth);
    const tB = new THREE.Vector3(0, -halfHeight * tableRatio, frontDepth);
    const tL = new THREE.Vector3(-halfWidth * tableRatio, 0, frontDepth);

    // Slight peaked front crown vertex inside table so light sparkles across 4 sub-facets
    const crownApex = new THREE.Vector3(0, 0, frontDepth * 1.18);
    const backApex = new THREE.Vector3(0, 0, -backDepth);

    const girdle = [gT, gR, gB, gL];
    const table = [tT, tR, tB, tL];

    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4;
      // Front star/crown facets (counter-clockwise outward +Z)
      pushTri(girdle[i], table[i], girdle[next]);
      pushTri(girdle[next], table[i], table[next]);
      // Front central table diamond facets
      pushTri(table[i], crownApex, table[next]);
      // Back pavilion facets
      pushTri(girdle[next], backApex, girdle[i]);
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Generates a true multi-faceted 3D crystalline shard/spire (base collar -> flared waist ->
 * tapered crystal body -> asymmetric angled pyramidal termination facets) with flat crisp normals.
 * Base rests at y = 0 and tip reaches y = height, tilted slightly if skew is supplied.
 */
export function getCachedPrismShardCrystal(
  key: string,
  radiusX: number,
  radiusZ: number,
  height: number,
  sides = 6,
  skewX = 0,
  skewZ = 0,
  rotationOffset = 0
): THREE.BufferGeometry {
  return createOrGetPrismGeom(key, () => {
    const pos: number[] = [];
    const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    };

    const baseCenter = new THREE.Vector3(0, 0, 0);
    const tip = new THREE.Vector3(skewX, height, skewZ);

    const makeRing = (yFrac: number, scaleXZ: number, yJitter = 0): THREE.Vector3[] => {
      const ring: THREE.Vector3[] = [];
      for (let i = 0; i < sides; i++) {
        const ang = rotationOffset + (i / sides) * Math.PI * 2;
        const asymScale = 1.0 + 0.10 * Math.sin(ang * 2 + 0.6);
        const rx = radiusX * scaleXZ * asymScale;
        const rz = radiusZ * scaleXZ * asymScale;
        const x = Math.cos(ang) * rx + skewX * yFrac * 0.72;
        const z = Math.sin(ang) * rz + skewZ * yFrac * 0.72;
        const y = height * yFrac + Math.cos(ang + 0.4) * yJitter;
        ring.push(new THREE.Vector3(x, y, z));
      }
      return ring;
    };

    const rBase = makeRing(0.0, 0.86, 0);
    const rWaist = makeRing(0.18, 0.96, 0.003);
    const rShoulder = makeRing(0.62, 0.46, height * 0.035);

    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      // Bottom cap
      pushTri(baseCenter, rBase[i], rBase[next]);
      // Lower flared prism band (base -> waist)
      pushTri(rBase[i], rWaist[i], rBase[next]);
      pushTri(rBase[next], rWaist[i], rWaist[next]);
      // Upper tapered prism shaft (waist -> shoulder)
      pushTri(rWaist[i], rShoulder[i], rWaist[next]);
      pushTri(rWaist[next], rShoulder[i], rShoulder[next]);
      // Sharp pyramidal crystal point facets (shoulder -> tip)
      pushTri(rShoulder[i], tip, rShoulder[next]);
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Generates an angular sculpted forward-swept crest fin with crisp tapered profile
 * matching Prism's curved golden crown horn-crest.
 */
export function getCachedPrismCrestFin(key: string): THREE.BufferGeometry {
  return createOrGetPrismGeom(key, () => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.075, -0.008);
    shape.lineTo(0.068, -0.008);
    shape.quadraticCurveTo(0.095, 0.048, 0.112, 0.118);
    shape.lineTo(0.056, 0.128);
    shape.quadraticCurveTo(0.010, 0.088, -0.062, 0.036);
    shape.closePath();

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: 0.030,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
      curveSegments: 12,
    });
    geom.center();
    geom.rotateY(-Math.PI / 2);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Generates a smooth swept curved pauldron shell segment wrapping cleanly around the shoulder
 * (both top dome & flared outer rim) instead of a flat boxy plate.
 */
export function getCachedPrismPauldronShell(
  key: string,
  radiusX: number,
  radiusY: number,
  radiusZ: number,
  arcStart: number,
  arcEnd: number,
  zSpan: number,
  thickness: number,
  mirrorX = false,
  segArc = 16,
  segZ = 10
): THREE.BufferGeometry {
  const fullKey = `${key}_${mirrorX ? 'L' : 'R'}`;
  return createOrGetPrismGeom(fullKey, () => {
    const geom = new THREE.BufferGeometry();
    const positions: number[] = [];
    const indices: number[] = [];
    const xSign = mirrorX ? -1 : 1;

    const pushLayer = (offset: number, inset: number, flip: boolean): number => {
      const start = positions.length / 3;
      for (let iz = 0; iz <= segZ; iz++) {
        const vz = iz / segZ; // 0 .. 1 from -zSpan/2 to +zSpan/2
        const nz = (vz - 0.5) * 2; // -1 .. +1
        const zVal = nz * (zSpan * 0.5 - inset * 0.5);
        const zDome = Math.sqrt(Math.max(0.45, 1.0 - 0.34 * nz * nz));

        for (let ia = 0; ia <= segArc; ia++) {
          const va = ia / segArc;
          const ang = THREE.MathUtils.lerp(arcStart, arcEnd, va) + (va === 0 ? inset : va === 1 ? -inset : 0) * 0.35;
          const flare = 1.0 + va * 0.24;
          const x = xSign * Math.cos(ang) * (radiusX + offset) * flare;
          const y = Math.sin(ang) * (radiusY + offset) * zDome;
          const z = zVal * (0.94 + va * 0.14);
          positions.push(x, y, z);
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
      stitch(outerStart + topOff + ia, outerStart + topOff + ia + 1, innerStart + topOff + ia, innerStart + topOff + ia + 1);
    }
    for (let iz = 0; iz < segZ; iz++) {
      const r0 = iz * stride;
      const r1 = (iz + 1) * stride;
      stitch(outerStart + r0, outerStart + r1, innerStart + r0, innerStart + r1);
      stitch(outerStart + r1 + segArc, outerStart + r0 + segArc, innerStart + r1 + segArc, innerStart + r0 + segArc);
    }

    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  });
}
