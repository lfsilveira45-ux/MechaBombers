import * as THREE from 'three';
import { createStylizedMaterial } from '../stylizedLighting';
import {
  getMountArmorNormalTex,
  getMountArmorRoughnessTex,
  createBeveledPlateGeom,
  createLedMaterial,
  createLedHaloMaterial,
} from './mountShared';
import { getAobaLeafEmblemTexture } from '../textures/mountTextures';

export interface AobaMaterials {
  whiteArmor: THREE.MeshStandardMaterial;
  whiteTrim: THREE.MeshStandardMaterial;
  blueArmor: THREE.MeshStandardMaterial;
  blueClaw: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  graphite: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  cyanGlow: THREE.MeshStandardMaterial;
  cyanHot: THREE.MeshStandardMaterial;
  cyanFilament: THREE.MeshStandardMaterial;
  cyanHalo: THREE.MeshBasicMaterial;
  ivoryTeeth: THREE.MeshStandardMaterial;
  rubberSole: THREE.MeshStandardMaterial;
  saddlePad: THREE.MeshStandardMaterial;
  leafDecal: THREE.MeshStandardMaterial;
}

let cachedAobaMats: AobaMaterials | null = null;

function markShared<T extends THREE.Material>(m: T): T {
  m.userData.isSharedCache = true;
  return m;
}

export function getAobaMaterials(): AobaMaterials {
  if (cachedAobaMats) return cachedAobaMats;
  const armorNorm = getMountArmorNormalTex();
  const armorRough = getMountArmorRoughnessTex();

  cachedAobaMats = {
    whiteArmor: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0xf1f5f9,
        normalMap: armorNorm,
        normalScale: new THREE.Vector2(0.24, 0.24),
        roughnessMap: armorRough,
        roughness: 0.28,
        metalness: 0.14,
      })
    ),
    whiteTrim: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0xe2e8f0,
        roughness: 0.26,
        metalness: 0.14,
      })
    ),
    blueArmor: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0x135be0,
        normalMap: armorNorm,
        normalScale: new THREE.Vector2(0.22, 0.22),
        roughnessMap: armorRough,
        roughness: 0.24,
        metalness: 0.22,
      })
    ),
    blueClaw: markShared(
      createStylizedMaterial('chrome_gold', {
        color: 0x1b7aff,
        emissive: 0x06389c,
        emissiveIntensity: 0.24,
        roughness: 0.12,
        metalness: 0.48,
      })
    ),
    gold: markShared(
      createStylizedMaterial('chrome_gold', {
        color: 0xf5a623,
        roughness: 0.20,
        metalness: 0.64,
      })
    ),
    graphite: markShared(
      createStylizedMaterial('metal', {
        color: 0x1e2636,
        roughness: 0.36,
        metalness: 0.54,
      })
    ),
    darkSteel: markShared(
      createStylizedMaterial('metal', {
        color: 0x0e1522,
        roughness: 0.30,
        metalness: 0.60,
      })
    ),
    chrome: markShared(
      createStylizedMaterial('chrome_gold', {
        color: 0xcbd5e1,
        roughness: 0.14,
        metalness: 0.66,
      })
    ),
    cyanGlow: createLedMaterial(0x004a80, 0x00c4ff, 1.38),
    cyanHot: createLedMaterial(0x0066a8, 0x32ebff, 1.88),
    cyanFilament: createLedMaterial(0x7af0ff, 0xd8fbff, 2.25),
    cyanHalo: createLedHaloMaterial(0x00d9ff, 0.24),
    ivoryTeeth: markShared(
      createStylizedMaterial('gloss_candy', {
        color: 0xf8fafc,
        roughness: 0.16,
      })
    ),
    rubberSole: markShared(
      createStylizedMaterial('matte', {
        color: 0x171d29,
        roughness: 0.78,
      })
    ),
    saddlePad: markShared(
      createStylizedMaterial('matte', {
        color: 0x1548a4,
        roughness: 0.56,
      })
    ),
    leafDecal: markShared(
      new THREE.MeshStandardMaterial({
        map: getAobaLeafEmblemTexture(),
        transparent: true,
        alphaTest: 0.32,
        roughness: 0.38,
        metalness: 0.08,
        side: THREE.DoubleSide,
      })
    ),
  };

  return cachedAobaMats;
}

export function noOutline(mesh: THREE.Mesh): THREE.Mesh {
  mesh.userData.noOutline = true;
  return mesh;
}

/**
 * Circular mechanical energy hub (gold outer ring, graphite drum, glowing cyan ring + center stud)
 * Matches AOBA's iconic circular ear, shoulder, and hip hubs.
 */
export function createAobaEnergyHub(
  radius: number,
  thickness: number,
  mats: AobaMaterials,
  doubleSided = false
): THREE.Group {
  const g = new THREE.Group();

  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.94, radius * 0.94, thickness, 16),
    mats.graphite
  );
  drum.rotation.z = Math.PI / 2;
  g.add(drum);

  const sides = doubleSided ? [-1, 1] : [1];
  for (const dir of sides) {
    const faceX = dir * thickness * 0.5;

    const goldRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.90, radius * 0.16, 8, 20),
      mats.gold
    );
    goldRing.rotation.y = Math.PI / 2;
    goldRing.position.x = faceX;
    g.add(goldRing);

    const innerDarkRim = noOutline(
      new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.76, radius * 0.76, thickness * 0.18, 16),
        mats.darkSteel
      )
    );
    innerDarkRim.rotation.z = Math.PI / 2;
    innerDarkRim.position.x = faceX * 0.96;
    g.add(innerDarkRim);

    const cyanRing = noOutline(
      new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.56, radius * 0.11, 8, 18),
        mats.cyanHot
      )
    );
    cyanRing.rotation.y = Math.PI / 2;
    cyanRing.position.x = faceX + dir * radius * 0.04;
    g.add(cyanRing);

    const cyanFilamentRing = noOutline(
      new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.56, radius * 0.045, 6, 18),
        mats.cyanFilament
      )
    );
    cyanFilamentRing.rotation.y = Math.PI / 2;
    cyanFilamentRing.position.x = faceX + dir * radius * 0.065;
    g.add(cyanFilamentRing);

    const centerDisc = noOutline(
      new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.30, radius * 0.30, radius * 0.12, 14),
        mats.cyanGlow
      )
    );
    centerDisc.rotation.z = Math.PI / 2;
    centerDisc.position.x = faceX + dir * radius * 0.04;
    g.add(centerDisc);

    const hubHalo = noOutline(
      new THREE.Mesh(
        new THREE.CircleGeometry(radius * 0.78, 18),
        mats.cyanHalo
      )
    );
    hubHalo.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    hubHalo.position.x = faceX + dir * radius * 0.095;
    g.add(hubHalo);
  }

  return g;
}

/**
 * Curved tapered talon / claw pointing along -Z with downward hook
 */
export function createCurvedRaptorClawGeom(
  baseR: number,
  length: number,
  droop = 0.24
): THREE.BufferGeometry {
  const segs = 7;
  const radial = 8;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = -t * length;
    const y = -Math.pow(t, 1.8) * length * droop;
    const rx = baseR * Math.pow(Math.max(0.03, 1 - t), 0.72);
    const ry = baseR * 1.28 * Math.pow(Math.max(0.03, 1 - t), 0.68);
    for (let r = 0; r <= radial; r++) {
      const a = (r / radial) * Math.PI * 2;
      // Sharp faceted ridge along top (sin(a) > 0)
      const topPinch = Math.sin(a) > 0.4 ? 0.72 : 1.0;
      positions.push(Math.cos(a) * rx * topPinch, y + Math.sin(a) * ry, z);
    }
  }

  const stride = radial + 1;
  for (let i = 0; i < segs; i++) {
    for (let r = 0; r < radial; r++) {
      const a = i * stride + r;
      const b = a + 1;
      const c = (i + 1) * stride + r;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // Cap base (i = 0)
  const baseCenter = positions.length / 3;
  positions.push(0, 0, 0);
  for (let r = 0; r < radial; r++) {
    indices.push(baseCenter, r + 1, r);
  }

  // Cap tip
  const tipCenter = positions.length / 3;
  positions.push(0, -length * droop, -length * 1.02);
  const lastStart = segs * stride;
  for (let r = 0; r < radial; r++) {
    indices.push(tipCenter, lastStart + r, lastStart + r + 1);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Integrated Biomechanical Pilot Saddle for AOBA:
 * - Seat cushion top sits strictly at local y = +0.018 (aligns with mountSeatConfig)
 * - Electric blue seat + sculpted backrest with white & metallic gold arch frame
 * - Curved metallic gold side cradle rails & cyan 3-slit side console louvers
 * - Forward blue console mast with cyan HUD panel & horizontal T-bar with gold grips
 * - Compact lower stirrup pegs aligned for the seated rider boots
 */
export function buildAobaPilotSaddle(mats: AobaMaterials): THREE.Group {
  const g = new THREE.Group();
  g.name = 'aoba_saddle';

  // 1. Dark graphite sub-chassis cradle hugging the dorsal spine
  const chassis = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.084, 0.088],
        [0.084, 0.088],
        [0.098, -0.088],
        [-0.098, -0.088],
      ],
      0.020,
      0.005
    ),
    mats.graphite
  );
  chassis.rotation.x = -Math.PI / 2;
  chassis.position.set(0, -0.004, 0.0);
  g.add(chassis);

  // 2. Electric-blue contoured rider cushion (top surface strictly flush at local y = +0.018)
  const seatCushion = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.068, 0.072],
        [0.068, 0.072],
        [0.082, -0.072],
        [-0.082, -0.072],
      ],
      0.018,
      0.006
    ),
    mats.saddlePad
  );
  seatCushion.rotation.x = -Math.PI / 2;
  seatCushion.position.set(0, 0.003, 0.0);
  g.add(seatCushion);

  // Segmented cushion ribs for padded ergonomic detail
  for (const rz of [-0.028, 0.022]) {
    const rib = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.004, 0.024), mats.blueArmor)
    );
    rib.position.set(0, 0.017, rz);
    g.add(rib);
  }

  // 3. Sculpted Backrest (blue pad + white armor shell + gold arch rim + rear cyan LED)
  const backrestPivot = new THREE.Group();
  backrestPivot.position.set(0, 0.014, 0.078);
  backrestPivot.rotation.x = -0.26;
  g.add(backrestPivot);

  const backShell = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.078, 0.00],
        [0.078, 0.00],
        [0.068, 0.068],
        [-0.068, 0.068],
      ],
      0.018,
      0.004
    ),
    mats.blueArmor
  );
  backShell.position.set(0, 0.032, 0.008);
  backrestPivot.add(backShell);

  const backPad = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.060, 0.006],
        [0.060, 0.006],
        [0.052, 0.054],
        [-0.052, 0.054],
      ],
      0.014,
      0.004
    ),
    mats.saddlePad
  );
  backPad.position.set(0, 0.032, -0.002);
  backrestPivot.add(backPad);

  // Gold top + side U-arch rail framing the backrest (matches reference!)
  const backGoldArch = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.084, 0.056],
        [0.084, 0.056],
        [0.076, 0.076],
        [-0.076, 0.076],
      ],
      0.024,
      0.004
    ),
    mats.gold
  );
  backGoldArch.position.set(0, 0.002, 0.004);
  backrestPivot.add(backGoldArch);

  for (const s of [-1, 1]) {
    const sideGoldTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.060, 0.024),
      mats.gold
    );
    sideGoldTrim.position.set(s * 0.077, 0.032, 0.004);
    sideGoldTrim.rotation.z = s * 0.14;
    backrestPivot.add(sideGoldTrim);
  }

  // White & Gold Headrest Crest Accent + Rear glowing cyan LED beacon
  const headrestWhiteCrest = new THREE.Mesh(
    new THREE.BoxGeometry(0.086, 0.016, 0.022),
    mats.whiteArmor
  );
  headrestWhiteCrest.position.set(0, 0.072, 0.005);
  backrestPivot.add(headrestWhiteCrest);

  const backLed = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.012, 0.008), mats.cyanHot)
  );
  backLed.position.set(0, 0.044, 0.020);
  backrestPivot.add(backLed);

  const backLedCore = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.006, 0.006), mats.cyanFilament)
  );
  backLedCore.position.set(0, 0.044, 0.023);
  backrestPivot.add(backLedCore);

  // 4. Curved Metallic Gold Side Cradle Rails + Side Energy Pods with Twin Wide Stacked Cyan LED Bars
  for (const s of [-1, 1]) {
    // Upper sculpted gold rail sweeping from backrest down along ribcage
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.082, 0.058, 0.076),
      new THREE.Vector3(s * 0.098, 0.026, 0.025),
      new THREE.Vector3(s * 0.104, 0.016, -0.045),
      new THREE.Vector3(s * 0.094, -0.024, -0.105),
    ]);
    const railGeom = new THREE.TubeGeometry(railCurve, 14, 0.011, 8, false);
    const rail = new THREE.Mesh(railGeom, mats.gold);
    g.add(rail);

    // Side mechanical console pod tucked under rail
    const sidePod = new THREE.Mesh(
      createBeveledPlateGeom(
        [
          [-0.052, 0.026],
          [0.050, 0.022],
          [0.058, -0.022],
          [-0.046, -0.026],
        ],
        0.024,
        0.004
      ),
      mats.graphite
    );
    sidePod.rotation.y = s * (Math.PI / 2 - 0.12);
    sidePod.position.set(s * 0.092, 0.004, -0.046);
    g.add(sidePod);

    // Twin Wide Horizontal Glowing Cyan Stacked LED Bars + Filament Cores + Additive Halo (matches reference!)
    for (let gi = 0; gi < 2; gi++) {
      const sy = 0.009 - gi * 0.013;
      const sz = -0.044 - gi * 0.004;
      const slit = noOutline(
        new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.0085, 0.056), mats.cyanHot)
      );
      slit.position.set(s * 0.106, sy, sz);
      slit.rotation.z = s * 0.10;
      g.add(slit);

      const slitCore = noOutline(
        new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.004, 0.044), mats.cyanFilament)
      );
      slitCore.position.set(s * 0.109, sy, sz);
      slitCore.rotation.z = s * 0.10;
      g.add(slitCore);
    }

    const podHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.072, 0.036), mats.cyanHalo)
    );
    podHalo.rotation.y = s * (Math.PI / 2 - 0.12);
    podHalo.position.set(s * 0.114, 0.003, -0.046);
    g.add(podHalo);

    // Compact integrated rider foot-rest flange tucked cleanly behind shoulder hub
    const footRestBracket = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.010, 0.044), mats.graphite)
    );
    footRestBracket.position.set(s * 0.110, -0.034, -0.036);
    footRestBracket.rotation.z = -s * 0.16;
    g.add(footRestBracket);

    const footRestGoldTip = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.008, 0.012), mats.gold)
    );
    footRestGoldTip.position.set(s * 0.114, -0.034, -0.056);
    footRestGoldTip.rotation.z = -s * 0.16;
    g.add(footRestGoldTip);
  }

  // 5. Front Console Mast & T-Bar Handlebars with Gold Grips
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(0, 0.018, -0.092);
  consoleGroup.rotation.x = 0.34;
  g.add(consoleGroup);

  const mast = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.028, 0.0],
        [0.028, 0.0],
        [0.020, 0.088],
        [-0.020, 0.088],
      ],
      0.024,
      0.004
    ),
    mats.blueArmor
  );
  mast.position.set(0, 0.005, 0);
  consoleGroup.add(mast);

  // Glowing cyan HUD panel on console mast facing rider & forward beacon
  const hudScreen = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.026, 0.010), mats.cyanHot)
  );
  hudScreen.position.set(0, 0.044, 0.014);
  consoleGroup.add(hudScreen);

  const hudFilament = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.016, 0.006), mats.cyanFilament)
  );
  hudFilament.position.set(0, 0.044, 0.018);
  consoleGroup.add(hudFilament);

  const hudHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.052, 0.044), mats.cyanHalo)
  );
  hudHalo.position.set(0, 0.044, 0.022);
  consoleGroup.add(hudHalo);

  // Horizontal graphite crossbar
  const crossbar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.010, 0.010, 0.132, 10),
    mats.graphite
  );
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, 0.094, 0);
  consoleGroup.add(crossbar);

  // Center clamp block
  const stemClamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.036, 0.024, 0.028),
    mats.darkSteel
  );
  stemClamp.position.set(0, 0.092, 0);
  consoleGroup.add(stemClamp);

  // Twin thick metallic gold cylindrical grips + outer end caps
  for (const s of [-1, 1]) {
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.046, 12),
      mats.gold
    );
    grip.rotation.z = Math.PI / 2;
    grip.position.set(s * 0.056, 0.094, 0);
    consoleGroup.add(grip);

    const cap = noOutline(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.009, 12),
        mats.darkSteel
      )
    );
    cap.rotation.z = Math.PI / 2;
    cap.position.set(s * 0.081, 0.094, 0);
    consoleGroup.add(cap);
  }

  return g;
}
