import * as THREE from 'three';

const fuseGeomCache = new Map<string, THREE.BufferGeometry>();

export function createOrGetFuseGeom(
  key: string,
  factory: () => THREE.BufferGeometry
): THREE.BufferGeometry {
  let g = fuseGeomCache.get(key);
  if (!g) {
    g = factory();
    fuseGeomCache.set(key, g);
  }
  return g;
}

export interface FuseArmorPatchOptions {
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
 * Generates a solid curved industrial carapace armor patch with real thickness
 * and beveled perimeter walls for Fuse's segmented helmet & jaw plates.
 */
export function getCachedFuseArmorPatch(
  key: string,
  opts: FuseArmorPatchOptions
): THREE.BufferGeometry {
  return createOrGetFuseGeom(key, () => {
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
 * Generates Fuse's curved convex panoramic visor screen/glass conforming cleanly
 * to the recessed industrial helmet bay with distortion-free [0..1] UVs.
 */
export function getCachedFuseVisorLens(
  key: string,
  rx: number,
  ry: number,
  rz: number,
  height: number,
  angleSpan: number,
  segX = 32,
  segY = 20
): THREE.BufferGeometry {
  return createOrGetFuseGeom(key, () => {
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

export function getCachedFuseBeveledPlate(
  key: string,
  points: Array<[number, number]>,
  depth: number,
  bevelThickness = 0.008,
  bevelSize = 0.008,
  bevelSegments = 2,
  mirrorX = false
): THREE.BufferGeometry {
  const fullKey = `${key}_${mirrorX ? 'L' : 'R'}`;
  return createOrGetFuseGeom(fullKey, () => {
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

export function getCachedFuseRing(
  key: string,
  innerRadius: number,
  outerRadius: number,
  depth: number,
  bevel = 0.004,
  segments = 32
): THREE.BufferGeometry {
  return createOrGetFuseGeom(key, () => {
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

export function getCachedFuseLathe(
  key: string,
  profile: Array<[number, number]>,
  segments = 24
): THREE.BufferGeometry {
  return createOrGetFuseGeom(key, () => {
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geom = new THREE.LatheGeometry(pts, segments);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Generates a real 3D extruded beveled lightning bolt emblem centered at origin (+Z front).
 * Used for Fuse's circular ear power cells and chest electrical reactor core.
 */
export function getCachedFuseLightningBolt(
  key: string,
  scaleX: number,
  scaleY: number,
  depth: number,
  bevel = 0.0025
): THREE.BufferGeometry {
  return createOrGetFuseGeom(key, () => {
    const pts: Array<[number, number]> = [
      [0.14, 0.98],
      [-0.44, 0.06],
      [-0.04, 0.06],
      [-0.18, -0.98],
      [0.44, -0.06],
      [0.04, -0.06],
    ];
    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0] * scaleX, pts[0][1] * scaleY);
    for (let i = 1; i < pts.length; i++) {
      shape.lineTo(pts[i][0] * scaleX, pts[i][1] * scaleY);
    }
    shape.closePath();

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

/**
 * Generates one of Fuse's signature dual curved yellow heavy-duty top helmet rails/handles
 * that follow the flattened cranium contour from upper forehead over the crown to the back.
 */
export function getCachedFuseTopRailArch(
  key: string,
  rx: number,
  ry: number,
  rz: number,
  thetaStart: number,
  thetaEnd: number,
  width: number,
  height: number,
  bevel = 0.005,
  segments = 18
): THREE.BufferGeometry {
  return createOrGetFuseGeom(key, () => {
    // Build curved 2D side profile in YZ then extrude along X so it matches the helmet curve precisely
    const outerPts: Array<[number, number]> = [];
    const innerPts: Array<[number, number]> = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const th = THREE.MathUtils.lerp(thetaStart, thetaEnd, t);
      const cosT = Math.cos(th);
      const sinT = Math.sin(th);
      // Taper ends subtly for sleek industrial handle termination
      const endFade = Math.sin(t * Math.PI);
      const localH = height * (0.58 + 0.42 * Math.pow(endFade, 0.35));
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
    // Center along Z (extrusion axis) before rotating around Y so width sits along X!
    geom.translate(0, 0, -width * 0.5);
    geom.rotateY(Math.PI / 2);
    // Keep xSign symmetrical: note rotateY(PI/2) maps (z_shape, y_shape, x_depth) -> (x_depth, y_shape, -z_shape)
    // Flip Z back so +z_shape points +Z forward!
    geom.scale(1, 1, -1);
    // Fix winding after negative Z scale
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
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Generates Fuse's iconic thick projecting yellow industrial brow visor brim
 * sweeping smoothly across the upper visor frame like a high-voltage hard-hat bill.
 */
export function getCachedFuseVisorPeak(
  key: string,
  innerRx: number,
  innerRz: number,
  brimDepth: number,
  thickness: number,
  angleSpan: number,
  segArc = 26
): THREE.BufferGeometry {
  return createOrGetFuseGeom(key, () => {
    const geom = new THREE.BufferGeometry();
    const positions: number[] = [];
    const indices: number[] = [];

    // 4 rings around cross-section per arc step:
    // 0: inner-top, 1: outer-top, 2: outer-bottom, 3: inner-bottom
    for (let ia = 0; ia <= segArc; ia++) {
      const u = ia / segArc;
      const phi = (u - 0.5) * angleSpan;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      // Center forward projection peaks at front and tapers cleanly into ear mounts
      const bell = Math.cos((u - 0.5) * Math.PI);
      const proj = brimDepth * (0.24 + 0.76 * Math.pow(Math.max(0, bell), 0.78));
      const droopY = -0.026 * Math.pow(Math.abs(u - 0.5) * 2, 1.65) - 0.022 * bell;
      const thickHere = thickness * (0.68 + 0.32 * bell);

      const xIn = innerRx * sinP;
      const zIn = innerRz * cosP;
      const xOut = (innerRx + proj * 0.76) * sinP;
      const zOut = (innerRz + proj) * cosP;

      // 0: inner-top
      positions.push(xIn, 0.008 + thickHere * 0.45, zIn);
      // 1: outer-top
      positions.push(xOut, droopY + thickHere * 0.22, zOut);
      // 2: outer-bottom
      positions.push(xOut, droopY - thickHere * 0.46, zOut);
      // 3: inner-bottom
      positions.push(xIn, 0.002 - thickHere * 0.35, zIn);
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

    // End caps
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
 * Generates a curved thick shoulder carapace patch matching Fuse's rounded graphite
 * shoulders with thick sculpted yellow outer trim band.
 */
export function getCachedFusePauldronShell(
  key: string,
  radiusX: number,
  radiusY: number,
  arcStart: number,
  arcEnd: number,
  zSpan: number,
  thickness: number,
  mirrorX = false,
  segArc = 16,
  segZ = 10
): THREE.BufferGeometry {
  const fullKey = `${key}_${mirrorX ? 'L' : 'R'}`;
  return createOrGetFuseGeom(fullKey, () => {
    const geom = new THREE.BufferGeometry();
    const positions: number[] = [];
    const indices: number[] = [];
    const xSign = mirrorX ? -1 : 1;

    const pushLayer = (offset: number, inset: number, flip: boolean): number => {
      const start = positions.length / 3;
      for (let iz = 0; iz <= segZ; iz++) {
        const vz = iz / segZ;
        const nz = (vz - 0.5) * 2;
        const zVal = nz * (zSpan * 0.5 - inset * 0.5);
        const zDome = Math.sqrt(Math.max(0.50, 1.0 - 0.34 * nz * nz));

        for (let ia = 0; ia <= segArc; ia++) {
          const va = ia / segArc;
          const ang =
            THREE.MathUtils.lerp(arcStart, arcEnd, va) +
            (va === 0 ? inset : va === 1 ? -inset : 0) * 0.25;
          const x = xSign * Math.cos(ang) * (radiusX + offset) * zDome;
          const y = Math.sin(ang) * (radiusY + offset) * zDome;
          const z = zVal * (0.94 + Math.sin(va * Math.PI) * 0.08);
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
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Generates a curved electrical conduit cable via CatmullRomCurve3 + TubeGeometry.
 */
export function getCachedFuseCableTube(
  key: string,
  pts: Array<[number, number, number]>,
  radius: number,
  tubularSegments = 20,
  radialSegments = 10
): THREE.BufferGeometry {
  return createOrGetFuseGeom(key, () => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const geom = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
    geom.computeVertexNormals();
    return geom;
  });
}
