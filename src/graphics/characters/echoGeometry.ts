import * as THREE from 'three';

const echoGeomCache = new Map<string, THREE.BufferGeometry>();

export function createOrGetEchoGeom(
  key: string,
  factory: () => THREE.BufferGeometry
): THREE.BufferGeometry {
  let g = echoGeomCache.get(key);
  if (!g) {
    g = factory();
    echoGeomCache.set(key, g);
  }
  return g;
}

export interface EchoArmorPatchOptions {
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
 * and beveled perimeter walls for Echo's segmented helmet & jaw plates.
 */
export function getCachedEchoArmorPatch(
  key: string,
  opts: EchoArmorPatchOptions
): THREE.BufferGeometry {
  return createOrGetEchoGeom(key, () => {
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
 * Generates Echo's curved convex panoramic visor screen/glass conforming cleanly
 * to the recessed helmet visor bay with distortion-free [0..1] UVs.
 */
export function getCachedEchoVisorLens(
  key: string,
  rx: number,
  ry: number,
  rz: number,
  height: number,
  angleSpan: number,
  segX = 40,
  segY = 24
): THREE.BufferGeometry {
  return createOrGetEchoGeom(key, () => {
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

export function getCachedEchoBeveledPlate(
  key: string,
  points: Array<[number, number]>,
  depth: number,
  bevelThickness = 0.008,
  bevelSize = 0.008,
  bevelSegments = 3,
  mirrorX = false
): THREE.BufferGeometry {
  const fullKey = `${key}_${mirrorX ? 'L' : 'R'}`;
  return createOrGetEchoGeom(fullKey, () => {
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
    geom.center();
    geom.computeVertexNormals();
    return geom;
  });
}

export function getCachedEchoRing(
  key: string,
  innerRadius: number,
  outerRadius: number,
  depth: number,
  bevel = 0.004,
  segments = 40
): THREE.BufferGeometry {
  return createOrGetEchoGeom(key, () => {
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

export function getCachedEchoLathe(
  key: string,
  profile: Array<[number, number]>,
  segments = 36
): THREE.BufferGeometry {
  return createOrGetEchoGeom(key, () => {
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geom = new THREE.LatheGeometry(pts, Math.max(segments, 36));
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Curved rounded shoulder pauldron dome shell with real wall thickness.
 */
export function getCachedEchoPauldronShell(
  key: string,
  rx: number,
  ry: number,
  rz: number,
  thickness = 0.016,
  arcStart = 0.16,
  arcEnd = Math.PI * 0.5,
  segU = 32,
  segV = 16
): THREE.BufferGeometry {
  return createOrGetEchoGeom(key, () => {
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
 * True parabolic concave outer/inner dish hull with realistic stepped exterior housing
 * and planar radial UVs so Echo's concentric dish telemetry rings project cleanly.
 */
export function getCachedEchoParabolicDishInner(key: string): THREE.BufferGeometry {
  return createOrGetEchoGeom(key, () => {
    const pts: THREE.Vector2[] = [];
    const maxR = 0.212;
    const depth = 0.106;
    const steps = 20;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const r = t * maxR;
      const y = depth * Math.pow(t, 1.85);
      pts.push(new THREE.Vector2(r, y));
    }
    const geom = new THREE.LatheGeometry(pts, 48);
    const pos = geom.getAttribute('position');
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      uvs[i * 2] = 0.5 + 0.5 * (x / maxR);
      uvs[i * 2 + 1] = 0.5 + 0.5 * (z / maxR);
    }
    geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geom.computeVertexNormals();
    return geom;
  });
}

export function getCachedEchoParabolicDishOuter(key: string): THREE.BufferGeometry {
  return createOrGetEchoGeom(key, () => {
    // Stepped parabolic rear carapace with sturdy hub & thick edge collar
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.0, -0.022),
      new THREE.Vector2(0.068, -0.022),
      new THREE.Vector2(0.088, -0.008),
      new THREE.Vector2(0.118, 0.008),
      new THREE.Vector2(0.168, 0.044),
      new THREE.Vector2(0.208, 0.088),
      new THREE.Vector2(0.222, 0.106),
      new THREE.Vector2(0.212, 0.108),
    ];
    const geom = new THREE.LatheGeometry(pts, 48);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Extruded 3D curved wireless arc geometry for Echo's side head communication modules.
 */
export function getCachedEchoWirelessArc(
  key: string,
  radius: number,
  tubeRadius: number,
  angleSpan: number
): THREE.BufferGeometry {
  return createOrGetEchoGeom(key, () => {
    const pts: THREE.Vector3[] = [];
    const segs = 24;
    const halfSpan = angleSpan * 0.5;
    for (let i = 0; i <= segs; i++) {
      const a = -halfSpan + (i / segs) * angleSpan;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const geom = new THREE.TubeGeometry(curve, segs, tubeRadius, 12, false);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * 3D Electromagnetic oscillation waveform geometry conformed tightly onto the curved
 * spherical surface of Echo's shoulder pauldrons.
 */
export function getCachedEchoShoulderWave(
  key: string,
  rx: number,
  ry: number,
  rz: number,
  sideSign: number
): THREE.BufferGeometry {
  return createOrGetEchoGeom(key, () => {
    const samples: Array<[number, number]> = [
      [-0.64, 0.0],
      [-0.46, 0.0],
      [-0.36, -0.10],
      [-0.24, 0.19],
      [-0.12, -0.22],
      [0.0, 0.25],
      [0.12, -0.20],
      [0.24, 0.17],
      [0.36, -0.09],
      [0.46, 0.0],
      [0.64, 0.0],
    ];
    const pts: THREE.Vector3[] = samples.map(([u, v]) => {
      const theta = 0.34 + u * 0.88; // angled forward-outer so both pauldrons show crisp waveforms from front-3/4 & side
      const elev = 0.56 + v * 0.85;
      const cosE = Math.cos(elev);
      const sinE = Math.sin(elev);
      const x = sideSign * rx * cosE * Math.cos(theta);
      const y = ry * sinE;
      const z = rz * cosE * Math.sin(theta);
      return new THREE.Vector3(x, y, z);
    });
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.12);
    const geom = new THREE.TubeGeometry(curve, 68, 0.0056, 12, false);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Curved 3D cyan transmission conduit cable connecting Echo's rear transceiver pack
 * clearly outside the helmet shell into the right circular head communication module.
 */
export function getCachedEchoTransmissionCable(key: string): THREE.BufferGeometry {
  return createOrGetEchoGeom(key, () => {
    const pts = [
      new THREE.Vector3(-0.205, 0.148, -0.172),
      new THREE.Vector3(-0.265, 0.255, -0.182),
      new THREE.Vector3(-0.345, 0.348, -0.148),
      new THREE.Vector3(-0.375, 0.382, -0.072),
      new THREE.Vector3(-0.332, 0.358, -0.014),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const geom = new THREE.TubeGeometry(curve, 48, 0.0175, 14, false);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Swept-arc curved armor strut for Echo's upper-helmet vent crest strips.
 */
export function getCachedEchoCrownRib(
  key: string,
  rx: number,
  ry: number,
  rz: number,
  phi: number,
  thetaStart: number,
  thetaEnd: number,
  tubeRadius = 0.0085
): THREE.BufferGeometry {
  return createOrGetEchoGeom(key, () => {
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
