import * as THREE from 'three';
import { createStylizedMaterial } from '../stylizedLighting';
import {
  getMountArmorNormalTex,
  getMountArmorRoughnessTex,
  getMountTreadTex,
  getCrystalNormalTex,
  createBeveledPlateGeom,
  createLedMaterial,
  createLedHaloMaterial,
} from './mountShared';
import {
  getBorealisSnowflakeEmblemTexture,
  getBorealisWingMembraneTexture,
} from '../textures/mountTextures';

export interface BorealisMaterials {
  whiteArmor: THREE.MeshStandardMaterial;
  whiteSoft: THREE.MeshStandardMaterial;
  deepBlue: THREE.MeshStandardMaterial;
  navyDark: THREE.MeshStandardMaterial;
  goldTrim: THREE.MeshStandardMaterial;
  goldBright: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  rubberPad: THREE.MeshStandardMaterial;
  seatLeather: THREE.MeshStandardMaterial;
  seatPad: THREE.MeshStandardMaterial;
  cyanGlow: THREE.MeshStandardMaterial;
  cyanHot: THREE.MeshStandardMaterial;
  cyanFilament: THREE.MeshStandardMaterial;
  cyanHalo: THREE.MeshBasicMaterial;
  eyeCyan: THREE.MeshStandardMaterial;
  eyeCore: THREE.MeshStandardMaterial;
  crystalIce: THREE.MeshStandardMaterial;
  crystalBright: THREE.MeshStandardMaterial;
  toothIce: THREE.MeshStandardMaterial;
  wingMembrane: THREE.MeshStandardMaterial;
  snowflakeEmblem: THREE.MeshStandardMaterial;
}

let cachedBorealisMats: BorealisMaterials | null = null;

function markShared<T extends THREE.Material>(m: T): T {
  m.userData.isSharedCache = true;
  return m;
}

export function noOutline(mesh: THREE.Mesh): THREE.Mesh {
  mesh.userData.noOutline = true;
  return mesh;
}

export function getBorealisMaterials(): BorealisMaterials {
  if (cachedBorealisMats) return cachedBorealisMats;

  const armorNorm = getMountArmorNormalTex();
  const armorRough = getMountArmorRoughnessTex();
  const crystalNorm = getCrystalNormalTex();
  const snowflakeTex = getBorealisSnowflakeEmblemTexture();
  const wingTex = getBorealisWingMembraneTexture();

  const mats: BorealisMaterials = {
    whiteArmor: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0xeaf2fc,
        normalMap: armorNorm,
        normalScale: new THREE.Vector2(0.20, 0.20),
        roughnessMap: armorRough,
        roughness: 0.18,
        metalness: 0.22,
      })
    ),
    whiteSoft: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0xc9daee,
        normalMap: armorNorm,
        normalScale: new THREE.Vector2(0.16, 0.16),
        roughnessMap: armorRough,
        roughness: 0.24,
        metalness: 0.18,
      })
    ),
    deepBlue: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0x1652cc,
        emissive: 0x0b2a78,
        emissiveIntensity: 0.22,
        normalMap: armorNorm,
        normalScale: new THREE.Vector2(0.18, 0.18),
        roughnessMap: armorRough,
        roughness: 0.22,
        metalness: 0.50,
      })
    ),
    navyDark: markShared(
      createStylizedMaterial('metal', {
        color: 0x091c42,
        emissive: 0x041230,
        emissiveIntensity: 0.14,
        roughnessMap: armorRough,
        roughness: 0.30,
        metalness: 0.68,
      })
    ),
    goldTrim: markShared(
      createStylizedMaterial('chrome_gold', {
        color: 0xf4b22c,
        emissive: 0xb45309,
        emissiveIntensity: 0.18,
        roughness: 0.16,
        metalness: 0.76,
      })
    ),
    goldBright: markShared(
      createStylizedMaterial('chrome_gold', {
        color: 0xffcc3d,
        emissive: 0xd97706,
        emissiveIntensity: 0.24,
        roughness: 0.14,
        metalness: 0.70,
      })
    ),
    darkSteel: markShared(
      createStylizedMaterial('metal', {
        color: 0x060b16,
        roughness: 0.28,
        metalness: 0.80,
      })
    ),
    rubberPad: markShared(
      createStylizedMaterial('matte', {
        color: 0x111722,
        map: getMountTreadTex(),
        roughness: 0.82,
        metalness: 0.12,
      })
    ),
    seatLeather: markShared(
      createStylizedMaterial('matte', {
        color: 0x161c28,
        roughness: 0.48,
        metalness: 0.12,
      })
    ),
    seatPad: markShared(
      createStylizedMaterial('matte', {
        color: 0x242e40,
        roughness: 0.56,
        metalness: 0.10,
      })
    ),
    cyanGlow: markShared(createLedMaterial(0x004877, 0x00cfff, 1.56)),
    cyanHot: markShared(createLedMaterial(0x026494, 0x76f0ff, 1.86)),
    cyanFilament: markShared(createLedMaterial(0x0891b2, 0xdcfaff, 2.15)),
    cyanHalo: markShared(createLedHaloMaterial(0x00d9ff, 0.28)),
    eyeCyan: markShared(createLedMaterial(0x004478, 0x00b4ff, 1.24)),
    eyeCore: markShared(createLedMaterial(0x0077b6, 0x2de2ff, 1.48)),
    crystalIce: markShared(
      createStylizedMaterial('crystal', {
        color: 0x0288d1,
        emissive: 0x0099f0,
        emissiveIntensity: 1.05,
        normalMap: crystalNorm,
        normalScale: new THREE.Vector2(0.50, 0.50),
        roughness: 0.08,
        metalness: 0.10,
        transparent: true,
        opacity: 0.90,
        side: THREE.DoubleSide,
      })
    ),
    crystalBright: markShared(
      createStylizedMaterial('crystal', {
        color: 0x14b8ff,
        emissive: 0x00cfff,
        emissiveIntensity: 1.28,
        normalMap: crystalNorm,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughness: 0.08,
        metalness: 0.10,
        transparent: true,
        opacity: 0.90,
        side: THREE.DoubleSide,
      })
    ),
    toothIce: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0xf2fbff,
        emissive: 0x7dd3fc,
        emissiveIntensity: 0.40,
        roughness: 0.20,
        metalness: 0.12,
      })
    ),
    wingMembrane: markShared(
      new THREE.MeshStandardMaterial({
        map: wingTex,
        color: 0x14b8ff,
        emissive: 0x00b4ff,
        emissiveMap: wingTex,
        emissiveIntensity: 1.24,
        roughness: 0.14,
        metalness: 0.06,
        transparent: true,
        opacity: 0.90,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    ),
    snowflakeEmblem: markShared(
      new THREE.MeshStandardMaterial({
        map: snowflakeTex,
        color: 0xffffff,
        emissive: 0x79e9ff,
        emissiveMap: snowflakeTex,
        emissiveIntensity: 1.65,
        roughness: 0.16,
        metalness: 0.06,
      })
    ),
  };

  cachedBorealisMats = mats;
  return mats;
}

/**
 * Chiseled faceted 3D Glacial Ice Crystal Blade geometry with sharp central ridge,
 * broad armored base, graceful sweep, and tapered crystalline apex.
 * Used for Borealis's thick horns, shoulder crests, neck/tail fins, and massive blade claws.
 */
export function createCrystalBladeGeom(
  width: number,
  length: number,
  thickness: number,
  sweepZ = 0.0,
  bendX = 0.0
): THREE.BufferGeometry {
  const stations = [
    { t: 0.0, w: width * 0.72, th: thickness * 0.82 },
    { t: 0.20, w: width * 1.00, th: thickness * 1.00 },
    { t: 0.50, w: width * 0.82, th: thickness * 0.78 },
    { t: 0.78, w: width * 0.46, th: thickness * 0.46 },
    { t: 0.94, w: width * 0.15, th: thickness * 0.18 },
  ];

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const y = st.t * length;
    const zOff = Math.pow(st.t, 1.38) * sweepZ;
    const xOff = Math.sin(st.t * Math.PI * 0.65) * bendX;
    const hw = st.w * 0.5;
    const ht = st.th * 0.5;

    positions.push(
      xOff + hw, y, zOff,
      xOff, y, zOff + ht,
      xOff - hw, y, zOff,
      xOff, y, zOff - ht
    );
    uvs.push(
      0.0, st.t,
      0.25, st.t,
      0.5, st.t,
      0.75, st.t
    );
  }

  const apexIdx = positions.length / 3;
  positions.push(bendX * 0.85, length, sweepZ);
  uvs.push(0.5, 1.0);

  const baseIdx = positions.length / 3;
  positions.push(0, 0, 0);
  uvs.push(0.5, 0.0);

  for (let i = 0; i < stations.length - 1; i++) {
    const r0 = i * 4;
    const r1 = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kn = (k + 1) % 4;
      indices.push(r0 + k, r1 + kn, r1 + k);
      indices.push(r0 + k, r0 + kn, r1 + kn);
    }
  }

  const lastRow = (stations.length - 1) * 4;
  for (let k = 0; k < 4; k++) {
    const kn = (k + 1) % 4;
    indices.push(lastRow + k, lastRow + kn, apexIdx);
    indices.push(baseIdx, kn, k);
  }

  let signedVol = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const i0 = indices[i] * 3;
    const i1 = indices[i + 1] * 3;
    const i2 = indices[i + 2] * 3;
    const ax = positions[i0], ay = positions[i0 + 1], az = positions[i0 + 2];
    const bx = positions[i1], by = positions[i1 + 1], bz = positions[i1 + 2];
    const cx = positions[i2], cy = positions[i2 + 1], cz = positions[i2 + 2];
    signedVol += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  if (signedVol < 0) {
    for (let i = 0; i < indices.length; i += 3) {
      const tmp = indices[i + 1];
      indices[i + 1] = indices[i + 2];
      indices[i + 2] = tmp;
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Bold Circular Mechanical Glacial Hub matching Borealis reference:
 * Heavy navy drum -> crisp white/gold outer collar ring -> deep dark steel bezel ->
 * glowing cyan inner ring + radiant dome core.
 */
export function buildBorealisJointHub(
  radius: number,
  depth: number,
  mats: BorealisMaterials,
  sideSign: number = 1,
  opts?: { ringMat?: THREE.Material; goldAccentRing?: boolean; doubleSided?: boolean }
): THREE.Group {
  const g = new THREE.Group();
  const ringMat = opts?.ringMat ?? mats.whiteArmor;
  const goldAccentRing = opts?.goldAccentRing ?? true;
  const doubleSided = opts?.doubleSided ?? false;

  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.94, radius * 0.96, depth, 20),
    mats.navyDark
  );
  drum.rotation.z = Math.PI / 2;
  g.add(drum);

  const dirs = doubleSided ? [-1, 1] : [sideSign];
  for (const dir of dirs) {
    const faceX = dir * depth * 0.5;

    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.88, radius * 0.16, 8, 22),
      ringMat
    );
    outerRing.rotation.y = Math.PI / 2;
    outerRing.position.x = faceX;
    g.add(outerRing);

    if (goldAccentRing) {
      const goldRing = noOutline(
        new THREE.Mesh(new THREE.TorusGeometry(radius * 0.68, radius * 0.09, 8, 20), mats.goldTrim)
      );
      goldRing.rotation.y = Math.PI / 2;
      goldRing.position.x = faceX + dir * radius * 0.03;
      g.add(goldRing);
    }

    const innerPocket = noOutline(
      new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, depth * 0.16, 18),
        mats.darkSteel
      )
    );
    innerPocket.rotation.z = Math.PI / 2;
    innerPocket.position.x = faceX * 0.96;
    g.add(innerPocket);

    const glowRing = noOutline(
      new THREE.Mesh(new THREE.TorusGeometry(radius * 0.45, radius * 0.08, 8, 18), mats.cyanGlow)
    );
    glowRing.name = 'borealisEnergy';
    glowRing.rotation.y = Math.PI / 2;
    glowRing.position.x = faceX + dir * radius * 0.05;
    g.add(glowRing);

    const coreOrb = noOutline(
      new THREE.Mesh(new THREE.SphereGeometry(radius * 0.36, 14, 10), mats.cyanHot)
    );
    coreOrb.name = 'borealisEnergy';
    coreOrb.scale.set(0.45, 1, 1);
    coreOrb.position.x = faceX + dir * radius * 0.055;
    g.add(coreOrb);

    const coreFilament = noOutline(
      new THREE.Mesh(new THREE.SphereGeometry(radius * 0.21, 10, 8), mats.cyanFilament)
    );
    coreFilament.name = 'borealisEnergy';
    coreFilament.scale.set(0.45, 1, 1);
    coreFilament.position.x = faceX + dir * radius * 0.075;
    g.add(coreFilament);

    const hubHalo = noOutline(
      new THREE.Mesh(new THREE.CircleGeometry(radius * 0.80, 18), mats.cyanHalo)
    );
    hubHalo.rotation.y = dir * (Math.PI / 2);
    hubHalo.position.x = faceX + dir * radius * 0.11;
    g.add(hubHalo);
  }

  return g;
}

/**
 * Prominent Chest Glacial Snowflake Core Reactor:
 * White angular collar -> bold gold faceted bezel -> deep navy pocket -> radiant 6-ray Snowflake emblem.
 */
export function buildBorealisChestCore(mats: BorealisMaterials): THREE.Group {
  const g = new THREE.Group();
  g.name = 'chestCore';

  const outerHex = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.094, 0.026, 8),
    mats.whiteArmor
  );
  outerHex.rotation.x = Math.PI / 2;
  outerHex.rotation.y = Math.PI / 8;
  g.add(outerHex);

  const goldCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.074, 0.010, 8, 22),
    mats.goldTrim
  );
  goldCollar.position.z = -0.011;
  g.add(goldCollar);

  const darkPocket = noOutline(
    new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.016, 20), mats.darkSteel)
  );
  darkPocket.rotation.x = Math.PI / 2;
  darkPocket.position.z = -0.008;
  g.add(darkPocket);

  const emblemDisc = noOutline(
    new THREE.Mesh(new THREE.CircleGeometry(0.064, 24), mats.snowflakeEmblem)
  );
  emblemDisc.name = 'borealisEnergy';
  emblemDisc.rotation.y = Math.PI;
  emblemDisc.position.z = -0.017;
  g.add(emblemDisc);

  const emblemHalo = noOutline(
    new THREE.Mesh(new THREE.CircleGeometry(0.092, 24), mats.cyanHalo)
  );
  emblemHalo.rotation.y = Math.PI;
  emblemHalo.position.z = -0.025;
  g.add(emblemHalo);

  return g;
}

function buildStrutBetween(
  a: THREE.Vector3,
  b: THREE.Vector3,
  rA: number,
  rB: number,
  mat: THREE.Material,
  segments = 10
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rB, rA, len, segments), mat);
  mesh.position.addVectors(a, b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

function createScallopedWingMembraneGeom(
  sideSign: number,
  anchorPts: THREE.Vector3[],
  tipPts: THREE.Vector3[],
  subdivU = 8,
  subdivV = 10
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const bayCount = tipPts.length - 1;
  const totalV = bayCount * subdivV;

  const trailingEdge: THREE.Vector3[] = [];
  const rootEdge: THREE.Vector3[] = [];

  for (let b = 0; b < bayCount; b++) {
    const t0 = tipPts[b];
    const t1 = tipPts[b + 1];
    const a0 = anchorPts[b];
    const a1 = anchorPts[b + 1];
    const midTip = new THREE.Vector3().addVectors(t0, t1).multiplyScalar(0.5);
    const midAnchor = new THREE.Vector3().addVectors(a0, a1).multiplyScalar(0.5);
    const scallopCtrl = new THREE.Vector3().lerpVectors(midTip, midAnchor, 0.36);

    const endJ = b === bayCount - 1 ? subdivV : subdivV - 1;
    for (let j = 0; j <= endJ; j++) {
      const f = j / subdivV;
      const omt = 1 - f;
      const pTrail = new THREE.Vector3(
        omt * omt * t0.x + 2 * omt * f * scallopCtrl.x + f * f * t1.x,
        omt * omt * t0.y + 2 * omt * f * scallopCtrl.y + f * f * t1.y,
        omt * omt * t0.z + 2 * omt * f * scallopCtrl.z + f * f * t1.z
      );
      const pRoot = new THREE.Vector3().lerpVectors(a0, a1, f);
      trailingEdge.push(pTrail);
      rootEdge.push(pRoot);
    }
  }

  for (let iv = 0; iv <= totalV; iv++) {
    const vNorm = iv / totalV;
    const pRoot = rootEdge[iv];
    const pTrail = trailingEdge[iv];
    for (let iu = 0; iu <= subdivU; iu++) {
      const uNorm = iu / subdivU;
      const p = new THREE.Vector3().lerpVectors(pRoot, pTrail, uNorm);
      const camber = Math.sin(uNorm * Math.PI) * 0.026;
      p.y += camber;
      p.z += Math.sin(uNorm * Math.PI) * 0.012;
      positions.push(p.x, p.y, p.z);
      uvs.push(uNorm, vNorm);
    }
  }

  const rowStride = subdivU + 1;
  for (let iv = 0; iv < totalV; iv++) {
    for (let iu = 0; iu < subdivU; iu++) {
      const a = iv * rowStride + iu;
      const b = a + 1;
      const c = a + rowStride;
      const d = c + 1;
      if (sideSign > 0) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds one monumental 3D Articulated Ice Dragon Wing (`leftWing` or `rightWing`):
 * - Heavy white-armored shoulder + upper wing arm rising clear outside & above pilot seat
 * - Giant unmistakable Gold + White + Glowing Cyan Wing Apex Hub matching the reference sheet!
 * - Sculpted white leading wing spar with gold clamps & chiseled crystal claw tip
 * - 3 curved mechanical finger ribs + cambered translucent sapphire-to-cyan crystalline membrane
 */
export function buildBorealisWing(sideSign: number, mats: BorealisMaterials): THREE.Group {
  const wing = new THREE.Group();
  wing.name = sideSign < 0 ? 'leftWing' : 'rightWing';

  // 1. Shoulder wing mount hub (strictly lateral to seat side hubs)
  wing.add(buildBorealisJointHub(0.036, 0.036, mats, sideSign, { ringMat: mats.goldTrim, doubleSided: true }));

  const shoulderPt = new THREE.Vector3(0, 0, 0);
  const elbowPt = new THREE.Vector3(sideSign * 0.068, 0.062, 0.048);
  const wristPt = new THREE.Vector3(sideSign * 0.118, 0.215, 0.028);

  // Heavy lower wing arm (shoulder -> elbow) with sculpted white armor guard
  wing.add(buildStrutBetween(shoulderPt, elbowPt, 0.022, 0.024, mats.navyDark, 10));
  const lowerArmGuard = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.022, 0.046], [0.022, 0.046], [0.018, -0.046], [-0.018, -0.046]],
      0.026,
      0.005
    ),
    mats.whiteArmor
  );
  lowerArmGuard.position.lerpVectors(shoulderPt, elbowPt, 0.52);
  lowerArmGuard.position.x += sideSign * 0.012;
  lowerArmGuard.rotation.set(0.56, sideSign * 0.35, -sideSign * 0.62);
  wing.add(lowerArmGuard);

  const elbowHub = buildBorealisJointHub(0.026, 0.028, mats, sideSign, {
    ringMat: mats.goldTrim,
    goldAccentRing: false,
    doubleSided: true,
  });
  elbowHub.position.copy(elbowPt);
  wing.add(elbowHub);

  // Rising upper forearm climbing up beside/behind seat to the Giant Wing Apex Hub
  wing.add(buildStrutBetween(elbowPt, wristPt, 0.023, 0.027, mats.deepBlue, 10));
  const upperArmGuard = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.024, 0.072], [0.024, 0.072], [0.020, -0.072], [-0.020, -0.072]],
      0.028,
      0.005
    ),
    mats.whiteArmor
  );
  upperArmGuard.position.lerpVectors(elbowPt, wristPt, 0.50);
  upperArmGuard.position.x += sideSign * 0.010;
  upperArmGuard.rotation.set(-0.14, sideSign * 0.18, -sideSign * 0.28);
  wing.add(upperArmGuard);

  // Gold collar cuff just below apex hub
  const preHubGold = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.018, 12), mats.goldTrim);
  preHubGold.position.lerpVectors(elbowPt, wristPt, 0.80);
  preHubGold.rotation.z = -sideSign * 0.28;
  wing.add(preHubGold);

  // 2. Outer Wing Fan Sub-Group pivoted cleanly at the Giant Wrist-Apex Hub
  const wingOuter = new THREE.Group();
  wingOuter.name = sideSign < 0 ? 'leftWingOuter' : 'rightWingOuter';
  wingOuter.position.copy(wristPt);
  wing.add(wingOuter);

  // GIANT Gold + White + Cyan Wing Apex Hub (iconic top circular ring in Borealis artwork!)
  wingOuter.add(
    buildBorealisJointHub(0.052, 0.044, mats, sideSign, {
      ringMat: mats.goldTrim,
      goldAccentRing: false,
      doubleSided: true,
    })
  );

  // White top armor cowl over the Wing Apex Hub
  const apexCrest = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.028, 0.036], [0.038, 0.024], [0.026, -0.018], [-0.026, -0.018]],
      0.026,
      0.005
    ),
    mats.whiteArmor
  );
  apexCrest.position.set(sideSign * 0.010, 0.046, -0.004);
  apexCrest.rotation.y = sideSign * 0.25;
  wingOuter.add(apexCrest);

  const localElbow = new THREE.Vector3().subVectors(elbowPt, wristPt);
  const localShoulderRoot = new THREE.Vector3(sideSign * -0.052, -0.195, 0.034);

  // 4 Primary Scalloped Wing Tip Targets (sweeping grandly outward & back)
  const tip0 = new THREE.Vector3(sideSign * 0.335, 0.044, 0.112);
  const tip1 = new THREE.Vector3(sideSign * 0.285, -0.105, 0.205);
  const tip2 = new THREE.Vector3(sideSign * 0.188, -0.225, 0.228);
  const tip3 = new THREE.Vector3(sideSign * 0.052, -0.265, 0.178);

  // Main Leading Armored Wing Spar (wrist -> mid -> tip0)
  const sparMid = new THREE.Vector3(sideSign * 0.165, 0.058, 0.026);
  wingOuter.add(buildStrutBetween(new THREE.Vector3(0, 0, 0), sparMid, 0.030, 0.024, mats.whiteArmor, 10));
  wingOuter.add(buildStrutBetween(sparMid, tip0, 0.022, 0.013, mats.whiteArmor, 10));

  // Beveled white top wingplate over inner leading edge
  const leadingPlate = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.092, 0.024], [0.092, 0.020], [0.076, -0.020], [-0.076, -0.024]],
      0.026,
      0.005
    ),
    mats.whiteArmor
  );
  leadingPlate.position.lerpVectors(new THREE.Vector3(0, 0.014, 0), sparMid, 0.50);
  leadingPlate.rotation.set(0.10, -sideSign * 0.12, sideSign * 0.34);
  wingOuter.add(leadingPlate);

  // Deep blue inner rib rail & gold mid-spar clamp
  wingOuter.add(
    buildStrutBetween(
      new THREE.Vector3(0, -0.015, 0.010),
      new THREE.Vector3(sparMid.x, sparMid.y - 0.015, sparMid.z + 0.010),
      0.015,
      0.014,
      mats.deepBlue,
      8
    )
  );
  const midSparGold = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.022, 10),
    mats.goldTrim
  );
  midSparGold.position.copy(sparMid);
  midSparGold.rotation.z = sideSign * 1.15;
  wingOuter.add(midSparGold);

  // Chiseled icy crystal wing-tip blade at tip0
  const tipClaw = noOutline(
    new THREE.Mesh(createCrystalBladeGeom(0.036, 0.095, 0.022, 0.014, 0), mats.crystalBright)
  );
  tipClaw.position.copy(tip0).add(new THREE.Vector3(sideSign * 0.012, 0.0, 0.008));
  tipClaw.rotation.set(0.26, 0, -sideSign * 1.46);
  wingOuter.add(tipClaw);

  // 3 Diverging 3D Mechanical Wing Ribs (white upper -> gold knuckle clamp -> deep-blue taper -> ice tip)
  const ribDefs: Array<{ start: THREE.Vector3; mid: THREE.Vector3; tip: THREE.Vector3; r0: number }> = [
    {
      start: new THREE.Vector3(sideSign * 0.016, -0.010, 0.014),
      mid: new THREE.Vector3(sideSign * 0.172, -0.048, 0.115),
      tip: tip1,
      r0: 0.016,
    },
    {
      start: new THREE.Vector3(sideSign * 0.008, -0.024, 0.018),
      mid: new THREE.Vector3(sideSign * 0.108, -0.128, 0.140),
      tip: tip2,
      r0: 0.014,
    },
    {
      start: localElbow.clone().multiplyScalar(0.55),
      mid: new THREE.Vector3(sideSign * 0.018, -0.185, 0.124),
      tip: tip3,
      r0: 0.013,
    },
  ];

  for (const rib of ribDefs) {
    wingOuter.add(buildStrutBetween(rib.start, rib.mid, rib.r0, rib.r0 * 0.82, mats.whiteArmor, 8));
    wingOuter.add(buildStrutBetween(rib.mid, rib.tip, rib.r0 * 0.80, 0.007, mats.deepBlue, 8));

    const clamp = new THREE.Mesh(
      new THREE.CylinderGeometry(rib.r0 * 1.32, rib.r0 * 1.32, 0.020, 10),
      mats.goldTrim
    );
    clamp.position.copy(rib.mid);
    const ribDir = new THREE.Vector3().subVectors(rib.tip, rib.mid).normalize();
    clamp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ribDir);
    wingOuter.add(clamp);

    const ribTipCap = noOutline(
      new THREE.Mesh(createCrystalBladeGeom(0.022, 0.050, 0.014, 0, 0), mats.crystalBright)
    );
    ribTipCap.position.copy(rib.tip);
    ribTipCap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ribDir);
    wingOuter.add(ribTipCap);
  }

  // Translucent 3D Cambered Scalloped Wing Membrane
  const anchorPts = [
    new THREE.Vector3(sideSign * 0.018, 0.002, 0.008),
    new THREE.Vector3(sideSign * 0.010, -0.018, 0.016),
    localElbow.clone().multiplyScalar(0.55),
    localShoulderRoot,
  ];
  const tipPts = [tip0, tip1, tip2, tip3];
  const memGeom = createScallopedWingMembraneGeom(sideSign, anchorPts, tipPts, 8, 9);
  const membrane = noOutline(new THREE.Mesh(memGeom, mats.wingMembrane));
  membrane.name = 'borealisEnergy';
  wingOuter.add(membrane);

  return wing;
}

/**
 * Builds a chunky, wide 3-toed armored Ice Dragon Paw grounded cleanly at y = 0,
 * with gold ankle collar, circular cyan ankle hub, white/blue toes,
 * and MASSIVE chiseled translucent icy-cyan blade claws!
 */
export function buildBorealisDragonFoot(sideSign: number, mats: BorealisMaterials): THREE.Group {
  const foot = new THREE.Group();

  // Compact heavy rubber grip sole strictly grounded at y = 0..0.022
  const sole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.062, 0.020, 16),
    mats.rubberPad
  );
  sole.scale.set(1.0, 1.0, 1.12);
  sole.position.set(0, 0.010, -0.014);
  foot.add(sole);

  // Sculpted white armored instep dome (sleek dragon foot silhouette, not boxy)
  const instep = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.046, 0.044], [0.046, 0.044], [0.052, -0.036], [-0.052, -0.036]],
      0.034,
      0.008
    ),
    mats.whiteArmor
  );
  instep.rotation.x = Math.PI / 2;
  instep.position.set(0, 0.042, -0.010);
  foot.add(instep);

  // Deep blue upper foot chassis
  const ankleBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.040, 0.046, 0.028, 12),
    mats.deepBlue
  );
  ankleBase.position.set(0, 0.056, 0.002);
  foot.add(ankleBase);

  // Bold gold ankle collar trim + toe-bridge visor
  const ankleGold = new THREE.Mesh(
    new THREE.CylinderGeometry(0.043, 0.048, 0.016, 14),
    mats.goldTrim
  );
  ankleGold.position.set(0, 0.062, 0.002);
  foot.add(ankleGold);

  const toeGoldArch = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.044, 0.014], [0.044, 0.014], [0.050, -0.014], [-0.050, -0.014]],
      0.018,
      0.004
    ),
    mats.goldTrim
  );
  toeGoldArch.position.set(0, 0.038, -0.048);
  toeGoldArch.rotation.x = -0.35;
  foot.add(toeGoldArch);

  // Side circular cyan ankle hub
  const ankleHub = buildBorealisJointHub(0.025, 0.024, mats, sideSign, {
    ringMat: mats.whiteArmor,
    goldAccentRing: false,
  });
  ankleHub.position.set(sideSign * 0.052, 0.042, 0.002);
  foot.add(ankleHub);

  // 3 Sculpted Armored Toes + HUGE Chiseled Glacial Ice-Blue Blade Claws!
  const toeX = [-0.040, 0, 0.040];
  const toeZ = [-0.058, -0.070, -0.058];
  const toeYaw = [0.26, 0, -0.26];
  const clawGeom = createCrystalBladeGeom(0.036, 0.088, 0.032, 0.008, 0);

  for (let i = 0; i < 3; i++) {
    const toeHolder = new THREE.Group();
    toeHolder.position.set(toeX[i], 0.018, toeZ[i]);
    toeHolder.rotation.y = toeYaw[i];
    foot.add(toeHolder);

    const toeArmor = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.015, 0.020], [0.015, 0.020], [0.013, -0.018], [-0.013, -0.018]],
        0.024,
        0.005
      ),
      mats.whiteArmor
    );
    toeArmor.rotation.x = Math.PI / 2;
    toeArmor.position.set(0, 0.010, 0.012);
    toeHolder.add(toeArmor);

    const toeBlue = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.020, 0.020), mats.deepBlue);
    toeBlue.position.set(0, 0.006, -0.004);
    toeHolder.add(toeBlue);

    // Massive chiseled sapphire-cyan dragon blade claw planted forward toward y = 0
    const claw = new THREE.Mesh(clawGeom, mats.crystalIce);
    claw.position.set(0, 0.010, -0.012);
    claw.rotation.x = -Math.PI * 0.48;
    toeHolder.add(claw);
  }

  return foot;
}

export interface BorealisLegOptions {
  sideSign: number;
  isFront: boolean;
  hipHeight: number;
}

/**
 * Builds one of Borealis's 4 muscular armored Dragon Legs:
 * - Prominent circular Gold + White + Cyan Hip/Shoulder Hub (`r = 0.060 / 0.064`)
 * - Thick muscular Lathe thigh/humerus core + sculpted white beveled pauldron/haunch shield
 * - Bold 3-crystal cluster crest hugging the shoulder/thigh armor (matching reference!)
 * - Articulated lower limb (`frontLeftLower` etc.) with Gold/Cyan Elbow/Knee Hub, forearm crystal, and white greave
 * - Grounded 3-toed Dragon Paw (`frontLeftFoot` etc.) resting flush at ground y = 0
 */
export function buildBorealisLeg(opts: BorealisLegOptions, mats: BorealisMaterials): THREE.Group {
  const { sideSign, isFront, hipHeight } = opts;
  const sideName = sideSign < 0 ? 'Left' : 'Right';
  const prefix = isFront ? `front${sideName}` : `back${sideName}`;

  const leg = new THREE.Group();
  leg.name = `${prefix}Leg`;

  // 1. Massive Circular Shoulder / Hip Hub facing outward
  const shoulderHub = buildBorealisJointHub(isFront ? 0.058 : 0.064, 0.050, mats, sideSign, {
    ringMat: mats.whiteArmor,
    goldAccentRing: true,
  });
  shoulderHub.position.set(sideSign * 0.024, 0.008, 0);
  leg.add(shoulderHub);

  // Muscular Lathe upper limb core (trimmed X-scale so outer shield wraps cleanly with zero clipping!)
  const upperTilt = isFront ? -0.16 : 0.30;
  const upperLen = isFront ? 0.132 : 0.144;
  const upperR = isFront ? 0.048 : 0.056;
  const lowerR = isFront ? 0.034 : 0.038;
  const thighPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(upperR * 0.96, upperLen * 0.16),
    new THREE.Vector2(upperR * 1.12, upperLen * 0.44),
    new THREE.Vector2(upperR * 0.88, upperLen * 0.80),
    new THREE.Vector2(lowerR * 1.06, upperLen),
  ];
  const thighGeom = new THREE.LatheGeometry(thighPts, 12);
  thighGeom.rotateX(Math.PI);
  thighGeom.computeVertexNormals();

  const upperPivot = new THREE.Group();
  upperPivot.rotation.x = upperTilt;
  leg.add(upperPivot);

  const upperCore = new THREE.Mesh(thighGeom, mats.navyDark);
  upperCore.scale.set(0.64, 1.0, 1.02);
  upperPivot.add(upperCore);

  // Sculpted white beveled pauldron / haunch shield cleanly enclosing outer thigh
  const upperShield = new THREE.Mesh(
    createBeveledPlateGeom(
      isFront
        ? [[-0.052, 0.058], [0.052, 0.058], [0.040, -0.060], [-0.040, -0.060]]
        : [[-0.060, 0.068], [0.060, 0.068], [0.044, -0.068], [-0.044, -0.068]],
      0.034,
      0.007
    ),
    mats.whiteArmor
  );
  upperShield.position.set(sideSign * 0.034, -upperLen * 0.44, 0);
  upperShield.rotation.set(0, sideSign * Math.PI * 0.5, 0);
  upperPivot.add(upperShield);

  // Gold upper thigh/shoulder cap accent
  const shoulderGoldCap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.018, 0.082), mats.goldTrim);
  shoulderGoldCap.position.set(sideSign * 0.028, 0.048, 0);
  shoulderGoldCap.rotation.z = -sideSign * 0.22;
  leg.add(shoulderGoldCap);

  // Signature Shoulder / Thigh 3-Crystal Cluster Crest (chunky chiseled crystal blades!)
  const cluster = new THREE.Group();
  if (isFront) {
    cluster.position.set(sideSign * 0.024, 0.050, -0.008);
    const cMain = noOutline(
      new THREE.Mesh(createCrystalBladeGeom(0.044, 0.125, 0.032, 0.018, 0), mats.crystalBright)
    );
    cMain.rotation.set(0.18, 0, -sideSign * 0.44);
    cluster.add(cMain);

    const cBack = noOutline(
      new THREE.Mesh(createCrystalBladeGeom(0.036, 0.095, 0.026, 0.015, 0), mats.crystalIce)
    );
    cBack.position.set(sideSign * 0.006, -0.006, 0.028);
    cBack.rotation.set(0.46, 0, -sideSign * 0.58);
    cluster.add(cBack);

    const cFront = noOutline(
      new THREE.Mesh(createCrystalBladeGeom(0.030, 0.074, 0.022, 0.010, 0), mats.crystalBright)
    );
    cFront.position.set(-sideSign * 0.004, 0.004, -0.024);
    cFront.rotation.set(-0.14, 0, -sideSign * 0.30);
    cluster.add(cFront);

    const clusterHalo = noOutline(
      new THREE.Mesh(new THREE.CircleGeometry(0.066, 16), mats.cyanHalo)
    );
    clusterHalo.position.set(sideSign * 0.020, 0.044, 0);
    clusterHalo.rotation.y = sideSign * (Math.PI / 2);
    cluster.add(clusterHalo);
  } else {
    cluster.position.set(sideSign * 0.028, 0.046, 0.028);
    const cThigh = noOutline(
      new THREE.Mesh(createCrystalBladeGeom(0.036, 0.092, 0.026, 0.014, 0), mats.crystalIce)
    );
    cThigh.rotation.set(0.56, 0, -sideSign * 0.44);
    cluster.add(cThigh);
  }
  leg.add(cluster);

  const kneePos = new THREE.Vector3(0, -Math.cos(upperTilt) * upperLen, -Math.sin(upperTilt) * upperLen);

  // 2. Articulated Lower Limb Pivot (`${prefix}Lower`)
  const lower = new THREE.Group();
  lower.name = `${prefix}Lower`;
  lower.position.copy(kneePos);
  leg.add(lower);

  const kneeHub = buildBorealisJointHub(0.034, 0.038, mats, sideSign, {
    ringMat: mats.goldTrim,
    goldAccentRing: false,
  });
  lower.add(kneeHub);

  // Gold knee/elbow cap guard
  const kneeGold = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.028, 0.042), mats.goldTrim);
  kneeGold.position.set(0, 0.018, -0.016);
  lower.add(kneeGold);

  // Chiseled ice crystal spur jutting from elbow/hock
  const elbowCrystal = noOutline(
    new THREE.Mesh(createCrystalBladeGeom(0.028, 0.072, 0.022, 0.010, 0), mats.crystalBright)
  );
  elbowCrystal.position.set(sideSign * 0.012, 0.018, isFront ? 0.030 : 0.032);
  elbowCrystal.rotation.x = isFront ? 0.68 : 0.56;
  lower.add(elbowCrystal);

  const lowerDropY = hipHeight + kneePos.y - 0.028;
  const lowerFootOffsetZ = isFront ? 0.016 : -0.044;
  const footAnchor = new THREE.Vector3(0, -lowerDropY, lowerFootOffsetZ);

  lower.add(buildStrutBetween(new THREE.Vector3(0, 0, 0), footAnchor, 0.033, 0.029, mats.deepBlue, 12));

  // Heavy beveled white armored forearm/shin greave
  const greave = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.034, 0.052], [0.034, 0.052], [0.028, -0.052], [-0.028, -0.052]],
      0.028,
      0.006
    ),
    mats.whiteArmor
  );
  greave.position.set(sideSign * 0.008, footAnchor.y * 0.48, footAnchor.z * 0.48 - 0.012);
  greave.rotation.y = sideSign * 0.24;
  lower.add(greave);

  // 3. Grounded 3-Toed Ice-Claw Dragon Paw (`${prefix}Foot`) strictly at y = -hipHeight in world
  const foot = buildBorealisDragonFoot(sideSign, mats);
  foot.name = `${prefix}Foot`;
  foot.position.set(0, -hipHeight - kneePos.y, lowerFootOffsetZ);
  lower.add(foot);

  return leg;
}

/**
 * Builds Borealis's articulated upward-curving Glacial Dragon Tail (`tail` -> `tailSeg1` -> `tailSeg2`)
 * with alternating thick white & deep-blue segmented armor cuffs, cyan side accents,
 * swept dorsal crystal blades, gold tip collar, and a dramatic 5-Shard Glacial Crystal Crown!
 */
export function buildBorealisTail(mats: BorealisMaterials): THREE.Group {
  const tail = new THREE.Group();
  tail.name = 'tail';

  const dorsalFinGeom = createCrystalBladeGeom(0.028, 0.082, 0.022, 0.014, 0);

  const addSegPlates = (
    parent: THREE.Group,
    zStart: number,
    yStart: number,
    zEnd: number,
    yEnd: number,
    r0: number,
    r1: number,
    withCrystalScale: number
  ) => {
    const pA = new THREE.Vector3(0, yStart, zStart);
    const pB = new THREE.Vector3(0, yEnd, zEnd);
    parent.add(buildStrutBetween(pA, pB, r0 * 0.84, r1 * 0.84, mats.navyDark, 14));

    const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
    const dir = new THREE.Vector3().subVectors(pB, pA);
    const len = dir.length();
    const pitch = Math.atan2(dir.y, dir.z);

    const whiteRing = new THREE.Mesh(
      new THREE.CylinderGeometry(r1 * 1.06, r0 * 1.06, len * 0.48, 14),
      mats.whiteArmor
    );
    whiteRing.position.lerpVectors(pA, pB, 0.30);
    whiteRing.rotation.x = Math.PI / 2 - pitch;
    parent.add(whiteRing);

    const blueRing = new THREE.Mesh(
      new THREE.CylinderGeometry(r1 * 0.98, r0 * 1.04, len * 0.46, 14),
      mats.deepBlue
    );
    blueRing.position.lerpVectors(pA, pB, 0.76);
    blueRing.rotation.x = Math.PI / 2 - pitch;
    parent.add(blueRing);

    if (withCrystalScale > 0) {
      const spine = noOutline(new THREE.Mesh(dorsalFinGeom, mats.crystalIce));
      spine.scale.setScalar(withCrystalScale);
      spine.position.set(0, mid.y + r0 * 0.70, mid.z + 0.005);
      // Positive rotation.x sweeps +Y backward (+Z) along tail curve!
      spine.rotation.x = 0.74 - pitch * 0.45;
      parent.add(spine);
    }
  };

  addSegPlates(tail, 0, 0, 0.130, -0.024, 0.056, 0.044, 0.95);

  const tailSeg1 = new THREE.Group();
  tailSeg1.name = 'tailSeg1';
  tailSeg1.position.set(0, -0.024, 0.130);
  tail.add(tailSeg1);
  addSegPlates(tailSeg1, 0, 0, 0.118, 0.036, 0.043, 0.032, 0.80);

  const tailSeg2 = new THREE.Group();
  tailSeg2.name = 'tailSeg2';
  tailSeg2.position.set(0, 0.036, 0.118);
  tailSeg1.add(tailSeg2);
  addSegPlates(tailSeg2, 0, 0, 0.098, 0.076, 0.031, 0.021, 0.65);

  // Gold ferrule collar crowning tail tip
  const tipCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.021, 0.020, 12),
    mats.goldTrim
  );
  tipCollar.position.set(0, 0.080, 0.102);
  tipCollar.rotation.x = 0.78;
  tailSeg2.add(tipCollar);

  // Dramatic 5-Shard Glacial Crystal Crown at tail tip
  const cluster = new THREE.Group();
  cluster.position.set(0, 0.084, 0.108);
  cluster.rotation.x = 0.65;
  tailSeg2.add(cluster);

  const centerShard = noOutline(
    new THREE.Mesh(createCrystalBladeGeom(0.048, 0.155, 0.034, 0.012, 0), mats.crystalBright)
  );
  centerShard.position.set(0, 0.010, 0);
  cluster.add(centerShard);

  for (const s of [-1, 1]) {
    const outerShard = noOutline(
      new THREE.Mesh(createCrystalBladeGeom(0.034, 0.115, 0.024, 0.010, 0), mats.crystalIce)
    );
    outerShard.position.set(s * 0.018, 0.008, 0.004);
    outerShard.rotation.z = -s * 0.48;
    outerShard.rotation.x = 0.12;
    cluster.add(outerShard);

    const upperFan = noOutline(
      new THREE.Mesh(createCrystalBladeGeom(0.026, 0.086, 0.018, 0.006, 0), mats.crystalBright)
    );
    upperFan.position.set(s * 0.010, 0.014, -0.012);
    upperFan.rotation.set(-0.24, 0, -s * 0.24);
    cluster.add(upperFan);
  }

  const crownHalo = noOutline(
    new THREE.Mesh(new THREE.CircleGeometry(0.082, 18), mats.cyanHalo)
  );
  crownHalo.position.set(0, 0.068, 0);
  cluster.add(crownHalo);

  return tail;
}

/**
 * Builds Borealis's Dorsal Technological Pilot Seat (`pilotSeat`):
 * - Wide comfortable rider bucket cushion (top strictly at local y = +0.016)
 * - Bold golden tubular armrests anchoring into circular glowing cyan side hubs
 * - Armored dark-navy & gold-framed hexagonal headrest displaying glowing 6-ray Snowflake emblem front & rear
 */
export function buildBorealisPilotSeat(mats: BorealisMaterials): THREE.Group {
  const seat = new THREE.Group();
  seat.name = 'pilotSeat';

  // Base chassis plate
  const basePlate = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.106, 0.098], [0.106, 0.098], [0.094, -0.092], [-0.094, -0.092]],
      0.030,
      0.007
    ),
    mats.darkSteel
  );
  basePlate.rotation.x = Math.PI / 2;
  basePlate.position.set(0, -0.004, 0.006);
  seat.add(basePlate);

  // Side bolster skirts + circular side hubs + gold armrests (matched cleanly to rider width)
  for (const s of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.048, 0.160), mats.deepBlue);
    skirt.position.set(s * 0.102, 0.014, 0.010);
    seat.add(skirt);

    const sideHub = buildBorealisJointHub(0.038, 0.028, mats, s, {
      ringMat: mats.goldTrim,
      goldAccentRing: false,
    });
    sideHub.position.set(s * 0.114, -0.002, 0.012);
    seat.add(sideHub);

    const armVertical = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.072, 10), mats.goldTrim);
    armVertical.position.set(s * 0.100, 0.056, -0.044);
    seat.add(armVertical);

    const armKnee = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), mats.goldTrim);
    armKnee.position.set(s * 0.100, 0.090, -0.044);
    seat.add(armKnee);

    const armTop = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.118, 10), mats.goldTrim);
    armTop.rotation.x = Math.PI / 2;
    armTop.position.set(s * 0.100, 0.090, 0.014);
    seat.add(armTop);
  }

  // Dark seat cushion (top surface strictly at local y = +0.016!)
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.024, 0.142), mats.seatLeather);
  cushion.position.set(0, 0.004, -0.004);
  seat.add(cushion);

  // Contoured backrest
  const backrest = new THREE.Group();
  backrest.position.set(0, 0.012, 0.072);
  backrest.rotation.x = -0.14;
  seat.add(backrest);

  const backArmor = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.088, 0.128], [0.088, 0.128], [0.094, 0.0], [-0.094, 0.0]],
      0.036,
      0.007
    ),
    mats.darkSteel
  );
  backArmor.position.set(0, 0.0, 0.020);
  backrest.add(backArmor);

  for (let r = 0; r < 3; r++) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.032, 0.022), mats.seatPad);
    pad.position.set(0, 0.026 + r * 0.036, 0.002);
    backrest.add(pad);
  }

  for (const s of [-1, 1]) {
    const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.124, 0.034), mats.goldTrim);
    bolster.position.set(s * 0.084, 0.062, 0.008);
    backrest.add(bolster);
  }

  // Iconic Hexagonal Headrest Frame (gold bezel + deep navy center + glowing 6-ray Snowflake!)
  const headrest = new THREE.Group();
  headrest.position.set(0, 0.166, 0.012);
  backrest.add(headrest);

  const hrShell = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.058, 0.048], [0.058, 0.048], [0.080, -0.042], [-0.080, -0.042]],
      0.034,
      0.008
    ),
    mats.goldTrim
  );
  headrest.add(hrShell);

  const hrCore = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.048, 0.040], [0.048, 0.040], [0.068, -0.034], [-0.068, -0.034]],
      0.044,
      0.004
    ),
    mats.navyDark
  );
  headrest.add(hrCore);

  const emblemFront = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.072, 0.072), mats.snowflakeEmblem)
  );
  emblemFront.name = 'borealisEnergy';
  emblemFront.rotation.y = Math.PI;
  emblemFront.position.set(0, 0.002, -0.0275);
  headrest.add(emblemFront);

  const emblemFrontHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.096, 0.096), mats.cyanHalo)
  );
  emblemFrontHalo.rotation.y = Math.PI;
  emblemFrontHalo.position.set(0, 0.002, -0.0295);
  headrest.add(emblemFrontHalo);

  const emblemRear = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.072, 0.072), mats.snowflakeEmblem)
  );
  emblemRear.name = 'borealisEnergy';
  emblemRear.position.set(0, 0.002, 0.0275);
  headrest.add(emblemRear);

  const emblemRearHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.096, 0.096), mats.cyanHalo)
  );
  emblemRearHalo.position.set(0, 0.002, 0.0295);
  headrest.add(emblemRearHalo);

  return seat;
}
