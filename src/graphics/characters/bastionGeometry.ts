import * as THREE from 'three';

const bastionGeomCache = new Map<string, THREE.BufferGeometry>();

function cachedBastionGeom(key: string, factory: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = bastionGeomCache.get(key);
  if (!g) {
    g = factory();
    g.userData.isSharedCache = true;
    bastionGeomCache.set(key, g);
  }
  return g;
}

/**
 * Beveled extruded polygonal forged armor plate (centered on XY/Z).
 */
export function getCachedBeveledPlate(
  key: string,
  points: Array<[number, number]>,
  depth: number,
  bevelSize = 0.008,
  bevelThickness = bevelSize,
  bevelSegments = 2,
  mirrorX = false
): THREE.BufferGeometry {
  const fullKey = `bplate_${key}_${mirrorX ? 'L' : 'R'}_${depth}_${bevelSize}_${bevelThickness}`;
  return cachedBastionGeom(fullKey, () => {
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
      curveSegments: 10,
    });
    geom.center();
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Beveled curved armor profile built via custom Shape builder.
 */
export function getCachedCurvedShapeExtrude(
  key: string,
  buildShape: (shape: THREE.Shape, sign: number) => void,
  depth: number,
  bevelSize = 0.008,
  bevelThickness = bevelSize,
  bevelSegments = 2,
  sign = 1
): THREE.BufferGeometry {
  const fullKey = `bcshape_${key}_${sign}_${depth}_${bevelSize}_${bevelThickness}`;
  return cachedBastionGeom(fullKey, () => {
    const shape = new THREE.Shape();
    buildShape(shape, sign);
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevelSize > 0,
      bevelSize,
      bevelThickness,
      bevelSegments,
      curveSegments: 14,
    });
    geom.center();
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Heavy hollow circular bezel ring with optional perimeter armor notches.
 */
export function getCachedBastionRing(
  key: string,
  innerR: number,
  outerR: number,
  depth: number,
  bevel = 0.006,
  segments = 32
): THREE.BufferGeometry {
  const fullKey = `bring_${key}_${innerR}_${outerR}_${depth}_${bevel}_${segments}`;
  return cachedBastionGeom(fullKey, () => {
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

/**
 * Rotational lathe armor sleeve (with optional partial phi span for curved armor cuffs/plates).
 */
export function getCachedBastionLathe(
  key: string,
  profile: Array<[number, number]>,
  segments = 20,
  phiStart = 0,
  phiLength = Math.PI * 2
): THREE.BufferGeometry {
  const fullKey = `blathe_${key}_${segments}_${phiStart.toFixed(3)}_${phiLength.toFixed(3)}`;
  return cachedBastionGeom(fullKey, () => {
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geom = new THREE.LatheGeometry(pts, segments, phiStart, phiLength);
    geom.computeVertexNormals();
    return geom;
  });
}

export interface ArmoredDomePatchOptions {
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
 * Indexed curved ellipsoid armor carapace shell with analytical smooth outer/inner normals
 * and crisp beveled perimeter walls — ensures seamless volcanic fissure gaps between heavy plates.
 */
export function getCachedArmorCarapacePatch(
  key: string,
  opts: ArmoredDomePatchOptions
): THREE.BufferGeometry {
  return cachedBastionGeom(`bcarapace_${key}`, () => {
    const segPhi = opts.segPhi ?? 28;
    const segTheta = opts.segTheta ?? 16;
    const bevelInset = opts.bevelInset ?? 0.009;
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
      const phi = phiRaw + (phiMid - phiRaw) * shrinkFactor * 0.055;

      const thetaRaw = opts.thetaStart + v * (opts.thetaEnd - opts.thetaStart);
      const thetaMid = 0.5 * (opts.thetaStart + opts.thetaEnd);
      const theta = thetaRaw + (thetaMid - thetaRaw) * shrinkFactor * 0.045;

      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      const rx = opts.rx + radialOffset;
      const ry = opts.ry + radialOffset;
      const rz = opts.rz + radialOffset;

      return new THREE.Vector3(rx * cosT * sinP, ry * sinT, rz * cosT * cosP);
    };

    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];

    const pushVert = (p: THREE.Vector3, sign: number): number => {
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
        outerGrid.push(pushVert(evalPoint(ip, it, 0, isBoundary ? 0.24 : 0), 1));
      }
    }
    for (let it = 0; it <= segTheta; it++) {
      for (let ip = 0; ip <= segPhi; ip++) {
        innerGrid.push(pushVert(evalPoint(ip, it, -thick, 0), -1));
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

    const addWallStrip = (coords: Array<[number, number]>, reverse = false) => {
      const rings: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]> = coords.map(([ip, it]) => [
        evalPoint(ip, it, 0, 0.24),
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
 * Generates an indexed curved bull-horn armor segment or tip swept cleanly along a 3D spline,
 * with bevel chamfered end-rings and faceted longitudinal rigidity.
 */
export function getCachedHornSegmentGeometry(
  key: string,
  curvePoints: Array<[number, number, number]>,
  tStart: number,
  tEnd: number,
  radiusStart: number,
  radiusEnd: number,
  radialSegs = 12,
  lengthSegs = 8,
  bevelScale = 0.90,
  fissureGroove = false
): THREE.BufferGeometry {
  const fullKey = `bhorn_${key}_${tStart.toFixed(2)}_${tEnd.toFixed(2)}_${radiusStart.toFixed(3)}_${radiusEnd.toFixed(3)}_${fissureGroove ? 'fg' : 'nf'}`;
  return cachedBastionGeom(fullKey, () => {
    const curve = new THREE.CatmullRomCurve3(
      curvePoints.map(([x, y, z]) => new THREE.Vector3(x, y, z))
    );

    const positions: number[] = [];
    const indices: number[] = [];
    const rings: THREE.Vector3[][] = [];

    const ringSpecs: Array<{ t: number; rMul: number }> = [];
    const dt = tEnd - tStart;
    ringSpecs.push({ t: tStart, rMul: bevelScale });
    ringSpecs.push({ t: tStart + dt * 0.08, rMul: 1.0 });
    for (let i = 1; i < lengthSegs; i++) {
      const f = i / lengthSegs;
      ringSpecs.push({ t: tStart + dt * (0.08 + f * 0.84), rMul: 1.0 });
    }
    ringSpecs.push({ t: tEnd - dt * 0.08, rMul: 1.0 });
    ringSpecs.push({ t: tEnd, rMul: radiusEnd <= 0.008 ? 0.15 : bevelScale });

    const upRef = new THREE.Vector3(0, 0, 1);

    for (let ri = 0; ri < ringSpecs.length; ri++) {
      const { t, rMul } = ringSpecs[ri];
      const u = Math.min(1, Math.max(0, (t - tStart) / Math.max(0.0001, dt)));
      const center = curve.getPoint(t);
      const tangent = curve.getTangent(t).normalize();
      let binormal = new THREE.Vector3().crossVectors(tangent, upRef);
      if (binormal.lengthSq() < 0.0001) {
        binormal = new THREE.Vector3(1, 0, 0);
      }
      binormal.normalize();
      const normal = new THREE.Vector3().crossVectors(binormal, tangent).normalize();

      const baseR = THREE.MathUtils.lerp(radiusStart, radiusEnd, u) * rMul;
      const ringVerts: THREE.Vector3[] = [];
      for (let j = 0; j <= radialSegs; j++) {
        const a = (j / radialSegs) * Math.PI * 2;
        // Slight oval horn cross-section (thicker front-to-back & beveled along ridge)
        const cosA = Math.cos(a);
        const sinA = Math.sin(a);
        // Optional subtle recessed fissure channel along front face (+Z)
        let grooveMul = 1.0;
        if (fissureGroove && sinA > 0.55 && u > 0.08 && u < 0.92) {
          grooveMul = 0.84;
        }
        const rx = baseR * 0.94 * grooveMul;
        const rz = baseR * 1.06 * grooveMul;
        const vPos = center
          .clone()
          .addScaledVector(binormal, cosA * rx)
          .addScaledVector(normal, sinA * rz);
        ringVerts.push(vPos);
      }
      rings.push(ringVerts);
    }

    // Emit triangles
    for (let ri = 0; ri < rings.length; ri++) {
      for (let j = 0; j <= radialSegs; j++) {
        const p = rings[ri][j];
        positions.push(p.x, p.y, p.z);
      }
    }

    const stride = radialSegs + 1;
    for (let ri = 0; ri < rings.length - 1; ri++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = ri * stride + j;
        const b = (ri + 1) * stride + j;
        const c = (ri + 1) * stride + j + 1;
        const d = ri * stride + j + 1;
        indices.push(a, b, c, a, c, d);
      }
    }

    // End caps
    const addCap = (ringIdx: number, reverse: boolean) => {
      const rVerts = rings[ringIdx];
      const center = new THREE.Vector3();
      for (let j = 0; j < radialSegs; j++) center.add(rVerts[j]);
      center.divideScalar(radialSegs);

      const cIdx = positions.length / 3;
      positions.push(center.x, center.y, center.z);
      const base = positions.length / 3;
      for (let j = 0; j <= radialSegs; j++) {
        const p = rVerts[j];
        positions.push(p.x, p.y, p.z);
      }
      for (let j = 0; j < radialSegs; j++) {
        if (reverse) indices.push(cIdx, base + j, base + j + 1);
        else indices.push(cIdx, base + j + 1, base + j);
      }
    };
    addCap(0, true);
    addCap(rings.length - 1, false);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Builds a chunky faceted volcanic crystal spike (6-sided heavy geometric blade with broad flared base).
 */
export function getCachedFacetedSpike(
  key: string,
  baseR: number,
  height: number,
  sides = 6
): THREE.BufferGeometry {
  return cachedBastionGeom(`bspike_${key}_${baseR}_${height}_${sides}`, () => {
    const geom = new THREE.ConeGeometry(baseR, height, sides, 1, false);
    geom.translate(0, height * 0.5, 0);
    geom.computeVertexNormals();
    return geom;
  });
}

/**
 * Curved convex dark visor screen / lens specifically shaped for Bastion's wide recessed horizontal visor bay.
 */
export function getCachedBastionVisorGeometry(
  key: string,
  rx: number,
  ry: number,
  rz: number,
  height: number,
  angleSpan: number
): THREE.BufferGeometry {
  return cachedBastionGeom(`bvisor_${key}`, () => {
    const segX = 28;
    const segY = 16;
    const geom = new THREE.BufferGeometry();
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const safeH = Math.max(0.002, height);
    const halfH = safeH * 0.5;
    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY;
      const y = -halfH + v * safeH;
      const ny = y / halfH;
      const profileScale = Math.sqrt(Math.max(0.26, 1 - 0.14 * ny * ny));
      for (let ix = 0; ix <= segX; ix++) {
        const u = ix / segX;
        const theta = (u - 0.5) * angleSpan;
        const x = rx * profileScale * Math.sin(theta);
        const z = rz * profileScale * Math.cos(theta);
        const yy = y * (ry / Math.max(0.01, rx));
        positions.push(x, yy, z);
        uvs.push(u, v);
        const norm = new THREE.Vector3(x / rx, (yy / ry) * 0.35, z / rz).normalize();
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
