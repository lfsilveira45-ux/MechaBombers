import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const sproutGeomCache = new Map<string, THREE.BufferGeometry>();

export function createOrGetSproutGeom(
  key: string,
  factory: () => THREE.BufferGeometry
): THREE.BufferGeometry {
  let g = sproutGeomCache.get(key);
  if (!g) {
    g = factory();
    sproutGeomCache.set(key, g);
  }
  return g;
}

export interface SproutArmorPatchOptions {
  rx: number;
  ry: number;
  rz: number;
  phiStart: number; // horizontal angle around +Z (0 = front, +/-PI = back)
  phiEnd: number;
  thetaStart: number; // vertical angle from equator (-PI/2 = bottom, +PI/2 = top)
  thetaEnd: number;
  thickness: number;
  bevelInset?: number;
  segPhi?: number;
  segTheta?: number;
}

/**
 * Generates a solid thick curved ellipsoidal helmet/armor carapace patch with smooth
 * beveled perimeter walls, ideal for Sprout's spherical botanical helmet panels.
 */
export function getCachedSproutArmorPatch(
  key: string,
  opts: SproutArmorPatchOptions
): THREE.BufferGeometry {
  return createOrGetSproutGeom(key, () => {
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

    const pushShell = (
      offset: number,
      insetScale: number,
      flip: boolean
    ): number => {
      const startVertex = positions.length / 3;
      for (let it = 0; it <= segTheta; it++) {
        const vt = it / segTheta;
        const insetT =
          insetScale > 0
            ? bevelInset * Math.sin(vt * Math.PI) * 0.0 +
              (vt === 0 ? bevelInset : vt === 1 ? -bevelInset : 0)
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
 * Generates a curved convex visor screen / lens geometry conforming cleanly to Sprout's
 * broad rounded helmet opening with distortion-free panoramic [0..1] UV coordinates.
 */
export function getCachedSproutVisorLens(
  key: string,
  rx: number,
  ry: number,
  rz: number,
  height: number,
  angleSpan: number,
  segX = 32,
  segY = 20
): THREE.BufferGeometry {
  return createOrGetSproutGeom(key, () => {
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

export function getCachedSproutBeveledPlate(
  key: string,
  points: Array<[number, number]>,
  depth: number,
  bevelThickness = 0.008,
  bevelSize = 0.008,
  bevelSegments = 2,
  mirrorX = false
): THREE.BufferGeometry {
  const fullKey = `${key}_${mirrorX ? 'L' : 'R'}`;
  return createOrGetSproutGeom(fullKey, () => {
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

export function getCachedSproutRing(
  key: string,
  innerRadius: number,
  outerRadius: number,
  depth: number,
  bevel = 0.004,
  segments = 32
): THREE.BufferGeometry {
  return createOrGetSproutGeom(key, () => {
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

export function getCachedSproutLathe(
  key: string,
  profile: Array<[number, number]>,
  segments = 24
): THREE.BufferGeometry {
  return createOrGetSproutGeom(key, () => {
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geom = new THREE.LatheGeometry(pts, segments);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Generates a smooth, continuously tapered circular stem geometry along a 3D Catmull-Rom curve.
 */
export function getCachedSproutStemTube(
  key: string,
  controlPoints: Array<[number, number, number]>,
  radiusStart: number,
  radiusEnd: number,
  tubularSegments = 20,
  radialSegments = 12
): THREE.BufferGeometry {
  return createOrGetSproutGeom(key, () => {
    const curve = new THREE.CatmullRomCurve3(
      controlPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z))
    );
    const frames = curve.computeFrenetFrames(tubularSegments, false);
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];

    const p = new THREE.Vector3();
    const n = new THREE.Vector3();

    for (let i = 0; i <= tubularSegments; i++) {
      const t = i / tubularSegments;
      curve.getPointAt(t, p);
      const N = frames.normals[i];
      const B = frames.binormals[i];
      // Slight gentle flare at the base socket & slender petiole toward tip
      const baseFlare = i < 3 ? (1 - i / 3) * 0.005 : 0;
      const radius = THREE.MathUtils.lerp(radiusStart, radiusEnd, t) + baseFlare;

      for (let j = 0; j <= radialSegments; j++) {
        const v = (j / radialSegments) * Math.PI * 2;
        const sinV = -Math.sin(v);
        const cosV = Math.cos(v);
        n.x = cosV * N.x + sinV * B.x;
        n.y = cosV * N.y + sinV * B.y;
        n.z = cosV * N.z + sinV * B.z;
        n.normalize();

        positions.push(p.x + radius * n.x, p.y + radius * n.y, p.z + radius * n.z);
        normals.push(n.x, n.y, n.z);
      }
    }

    const stride = radialSegments + 1;
    for (let i = 0; i < tubularSegments; i++) {
      for (let j = 0; j < radialSegments; j++) {
        const a = i * stride + j;
        const b = (i + 1) * stride + j;
        const c = (i + 1) * stride + (j + 1);
        const d = i * stride + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geom.setIndex(indices);
    return geom;
  });
}

export interface SproutLeafOptions {
  length: number;
  maxHalfWidth: number;
  archHeight: number;
  tipDroop: number;
  sideSweepZ?: number;
  twist?: number;
  thickness?: number;
  segU?: number;
  segV?: number;
}

/**
 * Evaluates exact 3D centerline point, surface offset, and normal on a parametric curved leaf.
 * Used both to construct the volumetric leaf mesh and to place veins & water dewdrops flush.
 */
export function evaluateSproutLeafSurface(
  u: number, // 0 at stem attach -> 1 at leaf tip
  v: number, // -1 left margin -> 0 midrib -> +1 right margin
  opts: SproutLeafOptions
): {
  pos: THREE.Vector3;
  normal: THREE.Vector3;
  halfWidth: number;
  midribRidge: number;
  lateralVeinRidge: number;
  halfThickness: number;
} {
  const {
    length,
    maxHalfWidth,
    archHeight,
    tipDroop,
    sideSweepZ = 0.028,
    twist = 0.14,
    thickness = 0.015,
  } = opts;

  // Botanical oval-pointed sprout contour with soft undulating margin
  const taperBase = Math.pow(Math.sin(Math.pow(u, 0.72) * Math.PI), 0.88);
  const edgeWave = 1.0 + 0.036 * Math.sin(u * Math.PI * 3.5) * Math.sin(u * Math.PI);
  const halfWidth = maxHalfWidth * taperBase * edgeWave;

  // Local centerline spine curving out along +X, rising cleanly then curling at the tip
  const sx = u * length;
  const sy = Math.sin(u * Math.PI * 0.82) * archHeight - Math.pow(u, 2.35) * tipDroop;
  const sz = Math.sin(u * Math.PI) * sideSweepZ;

  // Tangent direction along spine for proper transverse cross-section frame
  const du = 0.01;
  const u2 = Math.min(1, u + du);
  const sx2 = u2 * length;
  const sy2 = Math.sin(u2 * Math.PI * 0.82) * archHeight - Math.pow(u2, 2.35) * tipDroop;
  const sz2 = Math.sin(u2 * Math.PI) * sideSweepZ;

  const tangent = new THREE.Vector3(sx2 - sx, sy2 - sy, sz2 - sz).normalize();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const binormal = new THREE.Vector3().crossVectors(tangent, worldUp).normalize();
  const upNormal = new THREE.Vector3().crossVectors(binormal, tangent).normalize();

  // Gentle organic twist around leaf axis
  const twistAng = twist * Math.sin(u * Math.PI * 0.9);
  const cosTw = Math.cos(twistAng);
  const sinTw = Math.sin(twistAng);
  const lateralDir = binormal.clone().multiplyScalar(cosTw).addScaledVector(upNormal, sinTw).normalize();
  const surfaceNormal = upNormal.clone().multiplyScalar(cosTw).addScaledVector(binormal, -sinTw).normalize();

  const absV = Math.abs(v);
  // Subtle V-cupping + convex dome across each blade half + gentle margin curl
  const vFold = (0.016 * absV - 0.011 * v * v) * Math.sin(u * Math.PI);
  const edgeCurl = -0.010 * Math.pow(absV, 2.6) * Math.sin(u * Math.PI);

  // Sculpted central midrib ridge
  const midribRidge = Math.exp(-Math.pow(absV / 0.085, 2)) * (1 - u * 0.72) * 0.0055;

  // 3 pairs of branching lateral veins angled gracefully forward from midrib toward margin
  let lateralVeinRidge = 0;
  const veinRoots = [0.22, 0.44, 0.66];
  for (let vi = 0; vi < veinRoots.length; vi++) {
    const uVein = veinRoots[vi] + absV * 0.24 - absV * absV * 0.04;
    const dist = Math.abs(u - uVein);
    const veinMask = Math.exp(-Math.pow(dist / 0.022, 2));
    const fade = THREE.MathUtils.smoothstep(absV, 0.05, 0.14) * (1 - THREE.MathUtils.smoothstep(absV, 0.72, 0.94));
    lateralVeinRidge = Math.max(lateralVeinRidge, veinMask * fade * 0.0028);
  }

  // Smooth volumetric thickness tapering to beveled edges and pointed tip
  const edgeFeather = Math.sqrt(Math.max(0.02, 1.0 - absV * absV * 0.92));
  const lengthFeather = 1.0 - Math.pow(u, 1.8) * 0.78;
  const halfThickness = Math.max(0.0014, thickness * 0.5 * edgeFeather * lengthFeather);

  const pos = new THREE.Vector3(sx, sy, sz)
    .addScaledVector(lateralDir, v * halfWidth)
    .addScaledVector(surfaceNormal, vFold + edgeCurl);

  return {
    pos,
    normal: surfaceNormal,
    halfWidth,
    midribRidge,
    lateralVeinRidge,
    halfThickness,
  };
}

/**
 * Generates a solid closed 3D volumetric organic curved leaf with sculpted midrib,
 * lateral vein ridges, undulating borders, and graceful downward tip curl.
 */
export function getCachedSproutOrganicLeafBlade(
  key: string,
  opts: SproutLeafOptions
): THREE.BufferGeometry {
  return createOrGetSproutGeom(key, () => {
    const segU = opts.segU ?? 26;
    const segV = opts.segV ?? 16; // must be even so v=0 falls cleanly on midrib
    const positions: number[] = [];
    const indices: number[] = [];

    const topStart = 0;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      for (let iv = 0; iv <= segV; iv++) {
        const v = (iv / segV) * 2 - 1;
        const evalSurf = evaluateSproutLeafSurface(u, v, opts);
        const topLift = evalSurf.halfThickness + evalSurf.midribRidge + evalSurf.lateralVeinRidge;
        const pt = evalSurf.pos.clone().addScaledVector(evalSurf.normal, topLift);
        positions.push(pt.x, pt.y, pt.z);
      }
    }

    const botStart = positions.length / 3;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      for (let iv = 0; iv <= segV; iv++) {
        const v = (iv / segV) * 2 - 1;
        const evalSurf = evaluateSproutLeafSurface(u, v, opts);
        const botDrop = -evalSurf.halfThickness + evalSurf.midribRidge * 0.35;
        const pt = evalSurf.pos.clone().addScaledVector(evalSurf.normal, botDrop);
        positions.push(pt.x, pt.y, pt.z);
      }
    }

    const stride = segV + 1;
    for (let iu = 0; iu < segU; iu++) {
      for (let iv = 0; iv < segV; iv++) {
        const a = topStart + iu * stride + iv;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);

        const ba = botStart + iu * stride + iv;
        const bb = ba + 1;
        const bc = ba + stride;
        const bd = bc + 1;
        indices.push(ba, bb, bc, bb, bd, bc);
      }
    }

    // Stitch left (iv=0), right (iv=segV), base (iu=0), and tip (iu=segU) margins cleanly
    for (let iu = 0; iu < segU; iu++) {
      const t0 = topStart + iu * stride;
      const t1 = topStart + (iu + 1) * stride;
      const b0 = botStart + iu * stride;
      const b1 = botStart + (iu + 1) * stride;
      indices.push(t0, b0, t1, t1, b0, b1);

      const tr0 = t0 + segV;
      const tr1 = t1 + segV;
      const br0 = b0 + segV;
      const br1 = b1 + segV;
      indices.push(tr0, tr1, br0, tr1, br1, br0);
    }

    for (let iv = 0; iv < segV; iv++) {
      indices.push(topStart + iv, topStart + iv + 1, botStart + iv);
      indices.push(topStart + iv + 1, botStart + iv + 1, botStart + iv);

      const topTip = topStart + segU * stride;
      const botTip = botStart + segU * stride;
      indices.push(topTip + iv, botTip + iv, topTip + iv + 1);
      indices.push(topTip + iv + 1, botTip + iv, botTip + iv + 1);
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Generates crisp raised 3D botanical midrib & secondary branching lateral veins
 * flush on the upper surface of a parametric Sprout leaf for clean dark-green relief contrast.
 */
export function getCachedSproutLeafVeins(
  key: string,
  opts: SproutLeafOptions
): THREE.BufferGeometry {
  return createOrGetSproutGeom(key, () => {
    const pieces: THREE.BufferGeometry[] = [];

    const buildVeinTube = (
      uvCurve: Array<[number, number]>,
      rStart: number,
      rEnd: number,
      segs = 14
    ): THREE.BufferGeometry => {
      const pts3D = uvCurve.map(([u, v]) => {
        const s = evaluateSproutLeafSurface(u, v, opts);
        return s.pos.clone().addScaledVector(s.normal, s.halfThickness + s.midribRidge + 0.0012);
      });
      const curve = new THREE.CatmullRomCurve3(pts3D);
      const frames = curve.computeFrenetFrames(segs, false);
      const positions: number[] = [];
      const normals: number[] = [];
      const indices: number[] = [];
      const radSegs = 6;
      const p = new THREE.Vector3();
      const n = new THREE.Vector3();

      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        curve.getPointAt(t, p);
        const N = frames.normals[i];
        const B = frames.binormals[i];
        const r = THREE.MathUtils.lerp(rStart, rEnd, t);
        for (let j = 0; j <= radSegs; j++) {
          const ang = (j / radSegs) * Math.PI * 2;
          const ca = Math.cos(ang);
          const sa = -Math.sin(ang);
          n.set(
            ca * N.x + sa * B.x,
            ca * N.y + sa * B.y,
            ca * N.z + sa * B.z
          ).normalize();
          positions.push(p.x + r * n.x, p.y + r * n.y, p.z + r * n.z);
          normals.push(n.x, n.y, n.z);
        }
      }

      const stride = radSegs + 1;
      for (let i = 0; i < segs; i++) {
        for (let j = 0; j < radSegs; j++) {
          const a = i * stride + j;
          const b = a + stride;
          const c = b + 1;
          const d = a + 1;
          indices.push(a, b, d, b, c, d);
        }
      }

      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      g.setIndex(indices);
      return g;
    };

    // Central raised midrib vein
    pieces.push(
      buildVeinTube(
        [
          [0.02, 0],
          [0.25, 0],
          [0.55, 0],
          [0.80, 0],
          [0.95, 0],
        ],
        0.0052,
        0.0016,
        16
      )
    );

    // 3 pairs of angled curved lateral veins
    const roots = [0.22, 0.44, 0.66];
    for (const rU of roots) {
      for (const side of [-1, 1]) {
        pieces.push(
          buildVeinTube(
            [
              [rU, side * 0.03],
              [rU + 0.08, side * 0.28],
              [rU + 0.15, side * 0.54],
              [rU + 0.19, side * 0.76],
            ],
            0.0028,
            0.0011,
            10
          )
        );
      }
    }

    const merged = BufferGeometryUtils.mergeGeometries(pieces, false);
    for (const p of pieces) p.dispose();
    return merged || new THREE.BufferGeometry();
  });
}

/**
 * Generates a real 3D extruded symmetrical dual-leaf + center stalk botanical emblem
 * used cleanly on Sprout's chest reactor, ear hubs, ankle pods, and shoulder pauldrons.
 */
export function getCachedSproutBotanicalEmblem(
  key: string,
  scale = 1.0,
  depth = 0.012
): THREE.BufferGeometry {
  return createOrGetSproutGeom(key, () => {
    const pieces: THREE.BufferGeometry[] = [];

    // Left and right plump pointed botanical leaflets (matches reference icon silhouette)
    for (const s of [-1, 1]) {
      const leafShape = new THREE.Shape();
      leafShape.moveTo(s * 0.0025 * scale, -0.005 * scale);
      leafShape.bezierCurveTo(
        s * 0.022 * scale,
        -0.002 * scale,
        s * 0.044 * scale,
        0.016 * scale,
        s * 0.042 * scale,
        0.038 * scale
      );
      leafShape.bezierCurveTo(
        s * 0.018 * scale,
        0.036 * scale,
        s * 0.002 * scale,
        0.022 * scale,
        s * 0.0025 * scale,
        -0.005 * scale
      );
      if (s < 0) {
        const pts = leafShape.getPoints(18).reverse();
        const rev = new THREE.Shape(pts);
        pieces.push(
          new THREE.ExtrudeGeometry(rev, {
            depth,
            bevelEnabled: true,
            bevelThickness: depth * 0.22,
            bevelSize: 0.0014 * scale,
            bevelSegments: 2,
            curveSegments: 12,
          })
        );
      } else {
        pieces.push(
          new THREE.ExtrudeGeometry(leafShape, {
            depth,
            bevelEnabled: true,
            bevelThickness: depth * 0.22,
            bevelSize: 0.0014 * scale,
            bevelSegments: 2,
            curveSegments: 12,
          })
        );
      }
    }

    // Short tapered center stem uniting both leaflets cleanly downward
    const stemShape = new THREE.Shape();
    stemShape.moveTo(-0.0040 * scale, -0.028 * scale);
    stemShape.lineTo(0.0040 * scale, -0.028 * scale);
    stemShape.lineTo(0.0030 * scale, 0.003 * scale);
    stemShape.lineTo(-0.0030 * scale, 0.003 * scale);
    stemShape.closePath();

    const stemGeom = new THREE.ExtrudeGeometry(stemShape, {
      depth,
      bevelEnabled: true,
      bevelThickness: depth * 0.2,
      bevelSize: 0.001 * scale,
      bevelSegments: 2,
    });
    pieces.push(stemGeom);

    const merged = BufferGeometryUtils.mergeGeometries(pieces, false);
    for (const p of pieces) p.dispose();
    if (!merged) return new THREE.BufferGeometry();
    merged.translate(0, 0, -depth * 0.5);
    merged.computeVertexNormals();
    return merged;
  });
}

/**
 * Generates a 3D sculpted single angled botanical leaf relief emblem (blade + raised center vein stem)
 * mounted on Sprout's white shoulder armor domes.
 */
export function getCachedSproutSingleLeafEmblem(
  key: string,
  scale = 1.0,
  depth = 0.008
): THREE.BufferGeometry {
  return createOrGetSproutGeom(key, () => {
    const pieces: THREE.BufferGeometry[] = [];

    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, -0.026 * scale);
    leafShape.bezierCurveTo(
      0.024 * scale,
      -0.010 * scale,
      0.026 * scale,
      0.022 * scale,
      0.002 * scale,
      0.038 * scale
    );
    leafShape.bezierCurveTo(
      -0.022 * scale,
      0.022 * scale,
      -0.024 * scale,
      -0.010 * scale,
      0,
      -0.026 * scale
    );

    pieces.push(
      new THREE.ExtrudeGeometry(leafShape, {
        depth,
        bevelEnabled: true,
        bevelThickness: depth * 0.25,
        bevelSize: 0.0014 * scale,
        bevelSegments: 2,
        curveSegments: 12,
      })
    );

    const stemBar = new THREE.Shape();
    stemBar.moveTo(-0.0022 * scale, -0.036 * scale);
    stemBar.lineTo(0.0022 * scale, -0.036 * scale);
    stemBar.lineTo(0.0016 * scale, 0.024 * scale);
    stemBar.lineTo(-0.0016 * scale, 0.024 * scale);
    stemBar.closePath();

    const veinGeo = new THREE.ExtrudeGeometry(stemBar, {
      depth: depth * 1.25,
      bevelEnabled: true,
      bevelThickness: depth * 0.15,
      bevelSize: 0.0008 * scale,
      bevelSegments: 1,
    });
    veinGeo.translate(0, 0, depth * 0.12);
    pieces.push(veinGeo);

    const merged = BufferGeometryUtils.mergeGeometries(pieces, false);
    for (const p of pieces) p.dispose();
    if (!merged) return new THREE.BufferGeometry();
    merged.translate(0, 0, -depth * 0.5);
    merged.computeVertexNormals();
    return merged;
  });
}

