import * as THREE from 'three';
import { CharacterDef } from '../../game/constants';
import {
  BASE_ARM_X,
  BASE_ARM_Y,
  BASE_HEAD_Y,
  BASE_LEG_X,
  BASE_LEG_Y,
  BASE_TORSO_Y,
  HOPPER_SPRING_HEIGHT,
  HOPPER_SPRING_TOP_Y,
  LimbAssembly,
  createArticulatedFist,
  finalizeCharacterModel,
} from './robotShared';
import { getRobotArmorNormalTexture, getRobotVisorTexture } from '../textureGenerator';
import {
  getCachedHopperArmorPatch,
  getCachedHopperBeveledPlate,
  getCachedHopperCutDiamond,
  getCachedHopperEarEnergyPanel,
  getCachedHopperEarFrame,
  getCachedHopperHelicalSpring,
  getCachedHopperLathe,
  getCachedHopperPauldronShell,
  getCachedHopperRabbitEmblem,
  getCachedHopperRing,
  getCachedHopperTopCrest,
  getCachedHopperVisorLens,
} from './hopperGeometry';

function markDetail(obj: THREE.Object3D, name?: string): THREE.Object3D {
  if (name) obj.name = name;
  obj.userData.noOutline = true;
  return obj;
}

export interface HopperEnergyMaterials {
  pinkEmissive: THREE.MeshStandardMaterial;
  pinkHotCore: THREE.MeshStandardMaterial;
  pinkSpringMetallic: THREE.MeshPhysicalMaterial;
  pinkCrystalCore: THREE.MeshStandardMaterial;
  pinkCrystalOuter: THREE.MeshPhysicalMaterial;
  earPanelMat: THREE.MeshStandardMaterial;
  bootPropulsionMat: THREE.MeshStandardMaterial;
}

interface HopperPBRMaterials extends HopperEnergyMaterials {
  yellowPrimary: THREE.MeshPhysicalMaterial;
  yellowSecondary: THREE.MeshPhysicalMaterial;
  whiteMetallic: THREE.MeshPhysicalMaterial;
  silverMetallic: THREE.MeshStandardMaterial;
  graphiteStructural: THREE.MeshStandardMaterial;
  cavityDark: THREE.MeshStandardMaterial;
  visorScreen: THREE.MeshStandardMaterial;
  visorGlass: THREE.MeshPhysicalMaterial;
}

let cachedEarGridTex: THREE.CanvasTexture | null = null;

function getHopperEarGridTexture(): THREE.CanvasTexture {
  if (cachedEarGridTex) return cachedEarGridTex;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Rich deep-to-bright luminous magenta-pink energy backdrop for crisp grid legibility
  const bg = ctx.createRadialGradient(size * 0.5, size * 0.40, 16, size * 0.5, size * 0.46, size * 0.72);
  bg.addColorStop(0, '#ff8ce8');
  bg.addColorStop(0.32, '#e618aa');
  bg.addColorStop(0.72, '#8c0468');
  bg.addColorStop(1, '#3b002c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle vertical luminous core column
  const colGrad = ctx.createLinearGradient(size * 0.30, 0, size * 0.70, 0);
  colGrad.addColorStop(0, 'rgba(255, 110, 225, 0)');
  colGrad.addColorStop(0.5, 'rgba(255, 220, 250, 0.38)');
  colGrad.addColorStop(1, 'rgba(255, 110, 225, 0)');
  ctx.fillStyle = colGrad;
  ctx.fillRect(0, 0, size, size);

  // Crisp glowing tech-grid lattice
  ctx.strokeStyle = 'rgba(255, 214, 250, 0.88)';
  ctx.lineWidth = 6;
  const cols = 8;
  const rows = 12;
  for (let i = 1; i < cols; i++) {
    const x = (i / cols) * size;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }
  for (let j = 1; j < rows; j++) {
    const y = (j / rows) * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  // Secondary micro subdivisions for futuristic holographic ear grid
  ctx.strokeStyle = 'rgba(255, 178, 244, 0.42)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < cols; i++) {
    const x = ((i + 0.5) / cols) * size;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }

  // Glowing white-pink inner border highlight
  ctx.strokeStyle = 'rgba(255, 225, 252, 0.94)';
  ctx.lineWidth = 16;
  ctx.strokeRect(8, 8, size - 16, size - 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cachedEarGridTex = tex;
  return tex;
}

function createHopperMaterials(): HopperPBRMaterials {
  const normalTex = getRobotArmorNormalTexture();
  const visorTex = getRobotVisorTexture('hopper', 'idle');
  const earGridTex = getHopperEarGridTexture();

  const yellowPrimary = new THREE.MeshPhysicalMaterial({
    color: 0xe8a308,
    roughness: 0.30,
    metalness: 0.22,
    clearcoat: 0.32,
    clearcoatRoughness: 0.18,
    normalMap: normalTex,
    normalScale: new THREE.Vector2(0.11, 0.11),
    envMapIntensity: 0.78,
  });

  const yellowSecondary = new THREE.MeshPhysicalMaterial({
    color: 0xc27c04,
    roughness: 0.31,
    metalness: 0.32,
    clearcoat: 0.28,
    clearcoatRoughness: 0.22,
    normalMap: normalTex,
    normalScale: new THREE.Vector2(0.11, 0.11),
    envMapIntensity: 0.80,
  });

  const whiteMetallic = new THREE.MeshPhysicalMaterial({
    color: 0xe9eaef,
    roughness: 0.24,
    metalness: 0.20,
    clearcoat: 0.40,
    clearcoatRoughness: 0.18,
    normalMap: normalTex,
    normalScale: new THREE.Vector2(0.09, 0.09),
    envMapIntensity: 0.96,
  });

  const silverMetallic = new THREE.MeshStandardMaterial({
    color: 0xb6becb,
    roughness: 0.20,
    metalness: 0.84,
    envMapIntensity: 1.18,
  });

  const graphiteStructural = new THREE.MeshStandardMaterial({
    color: 0x222431,
    roughness: 0.44,
    metalness: 0.62,
    normalMap: normalTex,
    normalScale: new THREE.Vector2(0.12, 0.12),
    envMapIntensity: 0.94,
  });

  const cavityDark = new THREE.MeshStandardMaterial({
    color: 0x0b0d14,
    roughness: 0.72,
    metalness: 0.35,
  });

  const pinkEmissive = new THREE.MeshStandardMaterial({
    color: 0xff36c4,
    emissive: 0xff16ae,
    emissiveIntensity: 1.56,
    roughness: 0.16,
    metalness: 0.10,
    toneMapped: false,
  });

  const pinkHotCore = new THREE.MeshStandardMaterial({
    color: 0xffd8f8,
    emissive: 0xff4ad2,
    emissiveIntensity: 2.05,
    roughness: 0.10,
    metalness: 0.05,
    toneMapped: false,
  });

  const pinkSpringMetallic = new THREE.MeshPhysicalMaterial({
    color: 0xd90b9a,
    emissive: 0x7c0458,
    emissiveIntensity: 0.52,
    roughness: 0.14,
    metalness: 0.64,
    clearcoat: 0.86,
    clearcoatRoughness: 0.10,
    envMapIntensity: 1.32,
  });

  const pinkCrystalCore = new THREE.MeshStandardMaterial({
    color: 0xff28c0,
    emissive: 0xe60e9e,
    emissiveIntensity: 1.42,
    roughness: 0.14,
    metalness: 0.12,
    toneMapped: false,
  });

  const pinkCrystalOuter = new THREE.MeshPhysicalMaterial({
    color: 0xff52d4,
    emissive: 0xb00c84,
    emissiveIntensity: 0.28,
    roughness: 0.08,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.72,
    envMapIntensity: 1.45,
  });

  const earPanelMat = new THREE.MeshStandardMaterial({
    map: earGridTex,
    emissiveMap: earGridTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.22,
    roughness: 0.16,
    metalness: 0.08,
    toneMapped: false,
  });

  const bootPropulsionMat = new THREE.MeshStandardMaterial({
    color: 0xff6be0,
    emissive: 0xff26be,
    emissiveIntensity: 1.86,
    roughness: 0.14,
    metalness: 0.08,
    toneMapped: false,
  });

  const visorScreen = new THREE.MeshStandardMaterial({
    map: visorTex,
    emissiveMap: visorTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.50,
    roughness: 0.16,
    metalness: 0.14,
    toneMapped: false,
  });

  const visorGlass = new THREE.MeshPhysicalMaterial({
    color: 0x050812,
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    envMapIntensity: 1.55,
  });

  return {
    yellowPrimary,
    yellowSecondary,
    whiteMetallic,
    silverMetallic,
    graphiteStructural,
    cavityDark,
    pinkEmissive,
    pinkHotCore,
    pinkSpringMetallic,
    pinkCrystalCore,
    pinkCrystalOuter,
    earPanelMat,
    bootPropulsionMat,
    visorScreen,
    visorGlass,
  };
}

function addRivets(
  parent: THREE.Object3D,
  exclude: Set<THREE.Object3D>,
  mat: THREE.Material,
  positions: Array<[number, number, number]>,
  radius = 0.0085
): void {
  const geom = new THREE.SphereGeometry(radius, 8, 6);
  for (const [x, y, z] of positions) {
    const rivet = markDetail(new THREE.Mesh(geom, mat));
    rivet.position.set(x, y, z);
    parent.add(rivet);
    exclude.add(rivet);
  }
}

export function buildHopperModel(charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  root.name = `character_${charDef.id}`;
  const mats = createHopperMaterials();

  // ============================================================================
  // 1. HEAD, SEGMENTED YELLOW HELMET, PINK CREST, 3D RABBIT PODS & MECHA EARS
  // ============================================================================
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const headEx = new Set<THREE.Object3D>();

  // Inner dark head core & curved visor bay
  const innerSkull = markDetail(
    new THREE.Mesh(new THREE.SphereGeometry(0.264, 24, 18), mats.cavityDark)
  );
  innerSkull.scale.set(0.99, 0.91, 0.97);
  head.add(innerSkull);
  headEx.add(innerSkull);

  const visorScreenMesh = markDetail(
    new THREE.Mesh(
      getCachedHopperVisorLens(
        'hopper_visor_screen',
        0.268,
        0.236,
        0.266,
        0.195,
        Math.PI * 0.58
      ),
      mats.visorScreen
    ),
    'head_screen_mesh'
  );
  visorScreenMesh.position.set(0, -0.008, 0.014);
  head.add(visorScreenMesh);
  headEx.add(visorScreenMesh);

  const visorGlassMesh = markDetail(
    new THREE.Mesh(
      getCachedHopperVisorLens(
        'hopper_visor_glass',
        0.271,
        0.239,
        0.269,
        0.198,
        Math.PI * 0.58
      ),
      mats.visorGlass
    )
  );
  visorGlassMesh.position.set(0, -0.008, 0.015);
  head.add(visorGlassMesh);
  headEx.add(visorGlassMesh);

  // Segmented Yellow Helmet Carapace (left/right crown, center strap, temple & seamless rear)
  const helmetRX = 0.286;
  const helmetRY = 0.258;
  const helmetRZ = 0.280;

  for (const s of [-1, 1]) {
    const crownPlate = new THREE.Mesh(
      getCachedHopperArmorPatch(`hopper_crown_${s < 0 ? 'L' : 'R'}`, {
        rx: helmetRX,
        ry: helmetRY,
        rz: helmetRZ,
        phiStart: s < 0 ? -1.72 : 0.10,
        phiEnd: s < 0 ? -0.10 : 1.72,
        thetaStart: 0.155,
        thetaEnd: 1.40,
        thickness: 0.022,
        bevelInset: 0.010,
      }),
      mats.yellowPrimary
    );
    head.add(crownPlate);

    // Side temple armor frame behind visor edge
    const templePlate = new THREE.Mesh(
      getCachedHopperArmorPatch(`hopper_temple_${s < 0 ? 'L' : 'R'}`, {
        rx: helmetRX,
        ry: helmetRY,
        rz: helmetRZ,
        phiStart: s < 0 ? -1.78 : 0.84,
        phiEnd: s < 0 ? -0.84 : 1.78,
        thetaStart: -0.58,
        thetaEnd: 0.28,
        thickness: 0.020,
        bevelInset: 0.008,
      }),
      mats.yellowPrimary
    );
    head.add(templePlate);

    // White brow corner bracket accent
    const browTab = markDetail(
      new THREE.Mesh(
        getCachedHopperBeveledPlate(
          'hopper_brow_tab',
          [
            [-0.022, -0.012],
            [0.022, -0.012],
            [0.028, 0.012],
            [-0.028, 0.012],
          ],
          0.016,
          0.004,
          0.004,
          1,
          s < 0
        ),
        mats.whiteMetallic
      )
    );
    browTab.position.set(s * 0.145, 0.118, 0.252);
    browTab.rotation.set(-0.34, s * 0.48, s * 0.12);
    head.add(browTab);
    headEx.add(browTab);
  }

  // Center metallic white forehead strap + brow seam anchor
  const centerForeheadStrap = markDetail(
    new THREE.Mesh(
      getCachedHopperArmorPatch('hopper_forehead_strap', {
        rx: helmetRX + 0.002,
        ry: helmetRY + 0.002,
        rz: helmetRZ + 0.002,
        phiStart: -0.095,
        phiEnd: 0.095,
        thetaStart: 0.17,
        thetaEnd: 0.58,
        thickness: 0.017,
        bevelInset: 0.004,
        segPhi: 8,
        segTheta: 8,
      }),
      mats.whiteMetallic
    )
  );
  head.add(centerForeheadStrap);
  headEx.add(centerForeheadStrap);

  // Top center glowing pink crown ridge & white/silver front/rear bracket clamp
  const pinkCrownRidge = markDetail(
    new THREE.Mesh(
      getCachedHopperTopCrest(
        'hopper_top_pink_crest',
        0.278,
        0.056,
        0.038,
        Math.PI * 0.30,
        Math.PI * 0.86,
        24
      ),
      mats.pinkEmissive
    )
  );
  head.add(pinkCrownRidge);
  headEx.add(pinkCrownRidge);

  const crestFrontClamp = markDetail(
    new THREE.Mesh(
      getCachedHopperBeveledPlate(
        'hopper_crest_clamp',
        [
          [-0.034, -0.020],
          [0.034, -0.020],
          [0.030, 0.020],
          [-0.030, 0.020],
        ],
        0.022,
        0.004,
        0.004,
        2
      ),
      mats.whiteMetallic
    )
  );
  crestFrontClamp.position.set(0, 0.194, 0.196);
  crestFrontClamp.rotation.x = -0.68;
  head.add(crestFrontClamp);
  headEx.add(crestFrontClamp);

  // Seamless back helmet carapace (upper + lower wrapping completely behind head)
  const rearUpper = new THREE.Mesh(
    getCachedHopperArmorPatch('hopper_rear_upper', {
      rx: helmetRX,
      ry: helmetRY,
      rz: helmetRZ,
      phiStart: 1.66,
      phiEnd: 4.62,
      thetaStart: 0.14,
      thetaEnd: 1.42,
      thickness: 0.022,
      bevelInset: 0.008,
      segPhi: 26,
      segTheta: 12,
    }),
    mats.yellowPrimary
  );
  head.add(rearUpper);

  const rearLower = new THREE.Mesh(
    getCachedHopperArmorPatch('hopper_rear_lower', {
      rx: helmetRX,
      ry: helmetRY,
      rz: helmetRZ,
      phiStart: 1.68,
      phiEnd: 4.60,
      thetaStart: -0.78,
      thetaEnd: 0.16,
      thickness: 0.020,
      bevelInset: 0.008,
      segPhi: 26,
      segTheta: 10,
    }),
    mats.yellowSecondary
  );
  head.add(rearLower);

  // Rear cranial white/graphite technical exhaust unit & pink slit
  const rearTechPod = markDetail(
    new THREE.Mesh(
      getCachedHopperBeveledPlate(
        'hopper_rear_pod',
        [
          [-0.068, -0.055],
          [0.068, -0.055],
          [0.054, 0.055],
          [-0.054, 0.055],
        ],
        0.030,
        0.006,
        0.006,
        2
      ),
      mats.whiteMetallic
    )
  );
  rearTechPod.position.set(0, 0.015, -0.285);
  head.add(rearTechPod);
  headEx.add(rearTechPod);

  const rearVentGlow = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.016, 0.014), mats.pinkEmissive)
  );
  rearVentGlow.position.set(0, 0.015, -0.300);
  head.add(rearVentGlow);
  headEx.add(rearVentGlow);

  // Lower chin/jaw guard with twin cheek vents + glowing pink lower-cheek rim lines
  const jawGuard = new THREE.Mesh(
    getCachedHopperArmorPatch('hopper_jaw_guard', {
      rx: helmetRX,
      ry: helmetRY,
      rz: helmetRZ,
      phiStart: -0.94,
      phiEnd: 0.94,
      thetaStart: -0.82,
      thetaEnd: -0.19,
      thickness: 0.021,
      bevelInset: 0.008,
      segPhi: 22,
      segTheta: 8,
    }),
    mats.yellowPrimary
  );
  head.add(jawGuard);

  for (const s of [-1, 1]) {
    // Glowing pink lower-cheek rim arc matching reference
    const cheekGlow = markDetail(
      new THREE.Mesh(
        getCachedHopperArmorPatch(`hopper_cheek_glow_${s < 0 ? 'L' : 'R'}`, {
          rx: helmetRX + 0.018,
          ry: helmetRY + 0.018,
          rz: helmetRZ + 0.018,
          phiStart: s < 0 ? -0.78 : 0.24,
          phiEnd: s < 0 ? -0.24 : 0.78,
          thetaStart: -0.52,
          thetaEnd: -0.45,
          thickness: 0.008,
          bevelInset: 0.001,
          segPhi: 10,
          segTheta: 3,
        }),
        mats.pinkEmissive
      )
    );
    head.add(cheekGlow);
    headEx.add(cheekGlow);

    // Subtle dark recessed jaw vent slits
    const jawSlit = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.008, 0.012), mats.cavityDark)
    );
    jawSlit.position.set(s * 0.135, -0.145, 0.236);
    jawSlit.rotation.set(0.32, s * 0.45, -s * 0.12);
    head.add(jawSlit);
    headEx.add(jawSlit);
  }

  addRivets(
    head,
    headEx,
    mats.silverMetallic,
    [
      [-0.148, 0.132, 0.220],
      [0.148, 0.132, 0.220],
      [-0.155, 0.145, -0.205],
      [0.155, 0.145, -0.205],
    ],
    0.0075
  );

  // Circular Side Ear Pods with 3D Extruded Rabbit Emblem (NO flat stickers)
  const earPodHubGeom = getCachedHopperLathe(
    'hopper_earpod_hub',
    [
      [0.0, -0.025],
      [0.095, -0.025],
      [0.095, 0.012],
      [0.084, 0.024],
      [0.0, 0.024],
    ],
    28
  );
  const earPodWhiteRing = getCachedHopperRing('hopper_earpod_white', 0.072, 0.098, 0.018, 0.004, 28);
  const earPodYellowRing = getCachedHopperRing('hopper_earpod_yellow', 0.056, 0.080, 0.014, 0.004, 28);
  const earPodPinkRing = getCachedHopperRing('hopper_earpod_pink', 0.044, 0.058, 0.010, 0.002, 28);
  const rabbitEmblemGeom = getCachedHopperRabbitEmblem('hopper_rabbit_emblem_3d');

  for (const s of [-1, 1]) {
    const pod = new THREE.Group();
    pod.position.set(s * 0.288, -0.005, -0.008);
    pod.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;

    const hub = markDetail(new THREE.Mesh(earPodHubGeom, mats.graphiteStructural));
    hub.rotation.x = Math.PI / 2;
    pod.add(hub);
    headEx.add(hub);

    const whiteOuter = markDetail(new THREE.Mesh(earPodWhiteRing, mats.whiteMetallic));
    whiteOuter.position.z = 0.012;
    pod.add(whiteOuter);
    headEx.add(whiteOuter);

    const yellowBezel = markDetail(new THREE.Mesh(earPodYellowRing, mats.yellowPrimary));
    yellowBezel.position.z = 0.022;
    pod.add(yellowBezel);
    headEx.add(yellowBezel);

    const podDarkCavity = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.008, 24), mats.cavityDark)
    );
    podDarkCavity.rotation.x = Math.PI / 2;
    podDarkCavity.position.z = 0.018;
    pod.add(podDarkCavity);
    headEx.add(podDarkCavity);

    const glowRing = markDetail(new THREE.Mesh(earPodPinkRing, mats.pinkEmissive));
    glowRing.position.z = 0.025;
    pod.add(glowRing);
    headEx.add(glowRing);

    const glowDisc = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.006, 24), mats.pinkEmissive)
    );
    glowDisc.rotation.x = Math.PI / 2;
    glowDisc.position.z = 0.022;
    pod.add(glowDisc);
    headEx.add(glowDisc);

    // Real 3D beveled white-pink mechanical rabbit head silhouette
    const emblem3D = markDetail(new THREE.Mesh(rabbitEmblemGeom, mats.pinkHotCore));
    emblem3D.position.set(0, -0.003, 0.029);
    pod.add(emblem3D);
    headEx.add(emblem3D);

    head.add(pod);
  }

  // Dual Articulated Mechanical Rabbit Ears (leftEar, rightEar)
  const earFrameGeom = getCachedHopperEarFrame('hopper_ear_frame');
  const earUpperPanelGeom = getCachedHopperEarEnergyPanel(
    'hopper_ear_upper_panel',
    [
      [-0.034, 0.118],
      [0.034, 0.118],
      [0.060, 0.222],
      [0.054, 0.354],
      [0.034, 0.394],
      [-0.034, 0.394],
      [-0.054, 0.354],
      [-0.060, 0.222],
    ],
    0.016
  );
  const earLowerPanelGeom = getCachedHopperEarEnergyPanel(
    'hopper_ear_lower_panel',
    [
      [-0.024, 0.028],
      [0.024, 0.028],
      [0.031, 0.084],
      [-0.031, 0.084],
    ],
    0.016
  );
  const earBackPlateGeom = getCachedHopperBeveledPlate(
    'hopper_ear_backplate',
    [
      [-0.040, 0.01],
      [0.040, 0.01],
      [0.076, 0.215],
      [0.070, 0.372],
      [0.048, 0.422],
      [-0.048, 0.422],
      [-0.070, 0.372],
      [-0.076, 0.215],
    ],
    0.014,
    0.005,
    0.005,
    2
  );

  for (const s of [-1, 1]) {
    const earPivot = new THREE.Group();
    earPivot.name = s < 0 ? 'leftEar' : 'rightEar';
    earPivot.position.set(s * 0.168, 0.212, -0.026);
    // Outward V-flare (-s * 0.32), slight backward sweep (-0.15), subtle inward toe (-s * 0.10)
    earPivot.rotation.set(-0.15, -s * 0.10, -s * 0.32);

    // Mechanical swivel base & white cuff bracket
    const baseMount = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.050, 0.052, 16), mats.graphiteStructural)
    );
    baseMount.rotation.z = Math.PI / 2;
    earPivot.add(baseMount);

    const whiteHingeCuff = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.080, 0.040, 0.050), mats.whiteMetallic)
    );
    whiteHingeCuff.position.set(0, 0.016, 0);
    earPivot.add(whiteHingeCuff);

    const earFrame = markDetail(new THREE.Mesh(earFrameGeom, mats.yellowPrimary));
    earFrame.position.set(0, 0.028, 0);
    earPivot.add(earFrame);

    // Solid beveled rear armor shell so back view looks engineered & crisp
    const backArmor = markDetail(new THREE.Mesh(earBackPlateGeom, mats.yellowSecondary));
    backArmor.position.set(0, 0.242, -0.020);
    earPivot.add(backArmor);

    // Rear ear vertical white spine accent + lower pink vent slit
    const rearEarSpine = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.20, 0.012), mats.whiteMetallic)
    );
    rearEarSpine.position.set(0, 0.255, -0.032);
    earPivot.add(rearEarSpine);

    const rearEarVent = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.036, 0.010), mats.pinkEmissive)
    );
    rearEarVent.position.set(0, 0.084, -0.029);
    earPivot.add(rearEarVent);

    // Metallic cross-bridge separating lower slot & upper grid bay
    const midBridge = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.020, 0.044), mats.whiteMetallic)
    );
    midBridge.position.set(0, 0.128, 0.002);
    earPivot.add(midBridge);

    // Recessed glowing pink tech-grid panels (upper + lower)
    const upperPanel = markDetail(new THREE.Mesh(earUpperPanelGeom, mats.earPanelMat));
    upperPanel.position.set(0, 0.028, 0.004);
    earPivot.add(upperPanel);

    const lowerPanel = markDetail(new THREE.Mesh(earLowerPanelGeom, mats.earPanelMat));
    lowerPanel.position.set(0, 0.028, 0.004);
    earPivot.add(lowerPanel);

    // Subtle white inner silver framing pins on ear outer edges
    for (const edgeSign of [-1, 1]) {
      const sidePin = markDetail(
        new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.030, 0.048), mats.silverMetallic)
      );
      sidePin.position.set(edgeSign * 0.078, 0.258, 0);
      earPivot.add(sidePin);
    }

    head.add(earPivot);
    headEx.add(earPivot);
  }

  // ============================================================================
  // 2. TORSO, CUT PINK DIAMOND CORE, RIB ENERGY VENTS & BELT
  // ============================================================================
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const torsoEx = new Set<THREE.Object3D>();

  // Neck column & internal graphite chassis thorax
  const neckCol = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.084, 0.12, 16), mats.graphiteStructural)
  );
  neckCol.position.y = 0.168;
  torso.add(neckCol);
  torsoEx.add(neckCol);

  const innerThorax = new THREE.Mesh(
    getCachedHopperLathe(
      'hopper_inner_thorax',
      [
        [0.01, -0.145],
        [0.122, -0.145],
        [0.112, -0.055],
        [0.155, 0.068],
        [0.132, 0.138],
        [0.01, 0.142],
      ],
      20
    ),
    mats.graphiteStructural
  );
  innerThorax.scale.set(1.04, 1.0, 0.78);
  torso.add(innerThorax);

  // Upper yellow segmented chest yoke & shoulder collar straps
  const chestFrontArmor = new THREE.Mesh(
    getCachedHopperBeveledPlate(
      'hopper_chest_armor',
      [
        [-0.085, -0.030],
        [0.085, -0.030],
        [0.165, 0.068],
        [0.130, 0.128],
        [0.052, 0.128],
        [0.038, 0.095],
        [-0.038, 0.095],
        [-0.052, 0.128],
        [-0.130, 0.128],
        [-0.165, 0.068],
      ],
      0.048,
      0.010,
      0.010,
      2
    ),
    mats.yellowPrimary
  );
  chestFrontArmor.position.set(0, 0.058, 0.098);
  torso.add(chestFrontArmor);

  for (const s of [-1, 1]) {
    const collarStrut = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.120), mats.whiteMetallic)
    );
    collarStrut.position.set(s * 0.094, 0.136, 0.015);
    collarStrut.rotation.set(0.08, 0, -s * 0.20);
    torso.add(collarStrut);
    torsoEx.add(collarStrut);
  }

  // Central 3D Faceted Pink Diamond Chest Core
  const chestCoreGroup = new THREE.Group();
  chestCoreGroup.position.set(0, 0.058, 0.136);

  const diamondBezelOuter = markDetail(
    new THREE.Mesh(
      getCachedHopperBeveledPlate(
        'hopper_diamond_bezel_white',
        [
          [0, 0.082],
          [0.082, 0],
          [0, -0.082],
          [-0.082, 0],
        ],
        0.020,
        0.006,
        0.006,
        2
      ),
      mats.whiteMetallic
    )
  );
  chestCoreGroup.add(diamondBezelOuter);
  torsoEx.add(diamondBezelOuter);

  const diamondBezelYellow = markDetail(
    new THREE.Mesh(
      getCachedHopperBeveledPlate(
        'hopper_diamond_bezel_yellow',
        [
          [0, 0.068],
          [0.068, 0],
          [0, -0.068],
          [-0.068, 0],
        ],
        0.024,
        0.005,
        0.005,
        2
      ),
      mats.yellowPrimary
    )
  );
  diamondBezelYellow.position.z = 0.004;
  chestCoreGroup.add(diamondBezelYellow);
  torsoEx.add(diamondBezelYellow);

  const diamondBackingDark = markDetail(
    new THREE.Mesh(
      getCachedHopperBeveledPlate(
        'hopper_diamond_backing_dark',
        [
          [0, 0.058],
          [0.058, 0],
          [0, -0.058],
          [-0.058, 0],
        ],
        0.016,
        0.002,
        0.002,
        1
      ),
      mats.cavityDark
    )
  );
  diamondBackingDark.position.z = 0.009;
  chestCoreGroup.add(diamondBackingDark);
  torsoEx.add(diamondBackingDark);

  const diamondInnerCore = markDetail(
    new THREE.Mesh(
      getCachedHopperCutDiamond('hopper_diamond_inner', 0.046, 0.046, 0.020, 0.012),
      mats.pinkCrystalCore
    )
  );
  diamondInnerCore.position.z = 0.017;
  chestCoreGroup.add(diamondInnerCore);
  torsoEx.add(diamondInnerCore);

  const diamondStarHotspot = markDetail(
    new THREE.Mesh(
      getCachedHopperCutDiamond('hopper_diamond_hotspot', 0.018, 0.018, 0.025, 0.006),
      mats.pinkHotCore
    )
  );
  diamondStarHotspot.position.z = 0.017;
  chestCoreGroup.add(diamondStarHotspot);
  torsoEx.add(diamondStarHotspot);

  const diamondOuterFacet = markDetail(
    new THREE.Mesh(
      getCachedHopperCutDiamond('hopper_diamond_outer', 0.056, 0.056, 0.027, 0.014),
      mats.pinkCrystalOuter
    )
  );
  diamondOuterFacet.position.z = 0.017;
  chestCoreGroup.add(diamondOuterFacet);
  torsoEx.add(diamondOuterFacet);

  torso.add(chestCoreGroup);

  // Segmented abdominal center ribs & 3 pairs of glowing pink energy rib vents
  for (let row = 0; row < 3; row++) {
    const ry = -0.020 - row * 0.028;
    const rw = 0.072 - row * 0.006;
    const abSeg = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(rw, 0.020, 0.042), mats.yellowPrimary)
    );
    abSeg.position.set(0, ry, 0.098);
    torso.add(abSeg);
    torsoEx.add(abSeg);

    for (const s of [-1, 1]) {
      const ventBar = markDetail(
        new THREE.Mesh(new THREE.BoxGeometry(0.068 - row * 0.008, 0.012, 0.028), mats.pinkEmissive)
      );
      ventBar.position.set(s * (0.088 - row * 0.006), ry + 0.008, 0.082 - row * 0.004);
      ventBar.rotation.set(0.08, -s * 0.42, s * 0.30);
      torso.add(ventBar);
      torsoEx.add(ventBar);
    }
  }

  // Independent Luminous Pink Waist Belt Ring + White/Silver Clasp + Yellow Hip Tassets
  const waistRing = markDetail(
    new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.020, 10, 28), mats.pinkEmissive)
  );
  waistRing.rotation.x = Math.PI / 2;
  waistRing.scale.set(1.06, 0.84, 1.0);
  waistRing.position.set(0, -0.120, 0.004);
  torso.add(waistRing);
  torsoEx.add(waistRing);

  for (const s of [-1, 1]) {
    const beltClasp = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.026, 0.024), mats.whiteMetallic)
    );
    beltClasp.position.set(s * 0.052, -0.120, 0.112);
    beltClasp.rotation.y = s * 0.34;
    torso.add(beltClasp);
    torsoEx.add(beltClasp);

    // Sculpted yellow side hip tassets
    const hipTasset = new THREE.Mesh(
      getCachedHopperBeveledPlate(
        'hopper_hip_tasset',
        [
          [-0.046, -0.046],
          [0.046, -0.042],
          [0.052, 0.032],
          [-0.040, 0.038],
        ],
        0.026,
        0.006,
        0.006,
        2,
        s < 0
      ),
      mats.yellowPrimary
    );
    hipTasset.position.set(s * 0.142, -0.138, 0.015);
    hipTasset.rotation.set(0, s * Math.PI * 0.42, s * 0.24);
    torso.add(hipTasset);
  }

  // Central pelvic armor codpiece
  const pelvisCenter = new THREE.Mesh(
    getCachedHopperBeveledPlate(
      'hopper_pelvis_center',
      [
        [-0.038, -0.048],
        [0.038, -0.048],
        [0.056, 0.028],
        [-0.056, 0.028],
      ],
      0.038,
      0.006,
      0.006,
      2
    ),
    mats.yellowSecondary
  );
  pelvisCenter.position.set(0, -0.150, 0.088);
  torso.add(pelvisCenter);

  // Back Torso Armor, Twin Thruster Vents & Stylized Mechanical Rabbit Tail
  const backCarapace = new THREE.Mesh(
    getCachedHopperBeveledPlate(
      'hopper_back_armor',
      [
        [-0.095, -0.055],
        [0.095, -0.055],
        [0.145, 0.095],
        [-0.145, 0.095],
      ],
      0.044,
      0.008,
      0.008,
      2
    ),
    mats.yellowPrimary
  );
  backCarapace.position.set(0, 0.048, -0.095);
  torso.add(backCarapace);

  for (const s of [-1, 1]) {
    const backVentPlate = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.072, 0.022), mats.whiteMetallic)
    );
    backVentPlate.position.set(s * 0.068, 0.048, -0.122);
    backVentPlate.rotation.z = s * 0.12;
    torso.add(backVentPlate);
    torsoEx.add(backVentPlate);

    const backGlow = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.048, 0.012), mats.pinkEmissive)
    );
    backGlow.position.set(s * 0.068, 0.048, -0.132);
    backGlow.rotation.z = s * 0.12;
    torso.add(backGlow);
    torsoEx.add(backGlow);
  }

  // Stylized mechanical rabbit tail pod at lower back
  const tailPodGroup = new THREE.Group();
  tailPodGroup.position.set(0, -0.108, -0.128);
  const tailCollar = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.060, 0.024, 16), mats.whiteMetallic)
  );
  tailCollar.rotation.x = Math.PI / 2;
  tailPodGroup.add(tailCollar);
  torsoEx.add(tailCollar);

  const tailSphere = markDetail(
    new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 12), mats.yellowPrimary)
  );
  tailSphere.scale.set(1.0, 0.96, 0.88);
  tailSphere.position.z = -0.026;
  tailPodGroup.add(tailSphere);
  torsoEx.add(tailSphere);

  const tailPinkGlow = markDetail(
    new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.008, 8, 20), mats.pinkEmissive)
  );
  tailPinkGlow.position.z = -0.016;
  tailPodGroup.add(tailPinkGlow);
  torsoEx.add(tailPinkGlow);
  torso.add(tailPodGroup);

  // ============================================================================
  // 3. SEGMENTED ARMS, ROUNDED PAULDRONS WITH PINK ENERGY RING & FISTS
  // ============================================================================
  const pauldronShellGeom = getCachedHopperPauldronShell(
    'hopper_pauldron_dome',
    0.098,
    0.090,
    0.098,
    0.016,
    0.20,
    Math.PI * 0.5
  );

  const buildHopperArm = (side: 'left' | 'right'): LimbAssembly => {
    const arm = new THREE.Group();
    arm.name = side === 'left' ? 'leftArm' : 'rightArm';
    const sign = side === 'left' ? -1 : 1;
    arm.position.set(sign * BASE_ARM_X, BASE_ARM_Y, 0);
    const ex = new Set<THREE.Object3D>();
    const ix = -sign * 0.032;

    // Nested graphite shoulder ball joint
    const shoulderJoint = markDetail(
      new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 12), mats.graphiteStructural)
    );
    shoulderJoint.position.set(ix, -0.004, 0);
    arm.add(shoulderJoint);
    ex.add(shoulderJoint);

    // Rounded yellow pauldron dome + white collar + glowing pink under-shoulder energy ring
    const pauldronGroup = new THREE.Group();
    pauldronGroup.position.set(ix + sign * 0.006, 0.018, 0);
    pauldronGroup.rotation.z = -sign * 0.16;

    const dome = new THREE.Mesh(pauldronShellGeom, mats.yellowPrimary);
    pauldronGroup.add(dome);

    const whiteLowerCuff = markDetail(
      new THREE.Mesh(new THREE.TorusGeometry(0.096, 0.011, 10, 24), mats.whiteMetallic)
    );
    whiteLowerCuff.rotation.x = Math.PI / 2;
    whiteLowerCuff.position.y = 0.010;
    pauldronGroup.add(whiteLowerCuff);
    ex.add(whiteLowerCuff);

    const pinkUnderRing = markDetail(
      new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.011, 10, 24), mats.pinkEmissive)
    );
    pinkUnderRing.rotation.x = Math.PI / 2;
    pinkUnderRing.position.y = -0.004;
    pauldronGroup.add(pinkUnderRing);
    ex.add(pinkUnderRing);

    arm.add(pauldronGroup);

    // Upper arm graphite shaft & dual actuator tubes
    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.036, 0.085, 14),
      mats.graphiteStructural
    );
    upperArm.position.set(ix, -0.072, 0);
    arm.add(upperArm);

    // Rotary elbow joint drum & silver cap
    const elbowDrum = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.074, 14), mats.graphiteStructural)
    );
    elbowDrum.rotation.z = Math.PI / 2;
    elbowDrum.position.set(ix, -0.118, 0);
    arm.add(elbowDrum);
    ex.add(elbowDrum);

    const elbowCap = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.082, 12), mats.silverMetallic)
    );
    elbowCap.rotation.z = Math.PI / 2;
    elbowCap.position.set(ix, -0.118, 0);
    arm.add(elbowCap);
    ex.add(elbowCap);

    // Segmented Yellow Forearm Gauntlet with White Trim + Glowing Pink Wrist Energy Ring
    const forearmGroup = new THREE.Group();
    forearmGroup.position.set(ix, -0.195, 0);

    const upperForearmTrim = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.062, 0.024, 16), mats.whiteMetallic)
    );
    upperForearmTrim.position.y = 0.046;
    forearmGroup.add(upperForearmTrim);
    ex.add(upperForearmTrim);

    const forearmSleeve = new THREE.Mesh(
      getCachedHopperLathe(
        'hopper_forearm_sleeve',
        [
          [0.01, -0.052],
          [0.068, -0.052],
          [0.074, -0.010],
          [0.065, 0.040],
          [0.01, 0.040],
        ],
        18
      ),
      mats.yellowPrimary
    );
    forearmGroup.add(forearmSleeve);

    // Outer dorsal forearm glowing pink indicator fin
    const dorsalFin = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.056, 0.026), mats.pinkEmissive)
    );
    dorsalFin.position.set(sign * 0.072, 0.008, 0);
    forearmGroup.add(dorsalFin);
    ex.add(dorsalFin);

    // Prominent glowing pink circular wrist energy ring + white flange
    const wristPinkRing = markDetail(
      new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.012, 10, 24), mats.pinkEmissive)
    );
    wristPinkRing.rotation.x = Math.PI / 2;
    wristPinkRing.position.y = -0.054;
    forearmGroup.add(wristPinkRing);
    ex.add(wristPinkRing);

    const wristWhiteRing = markDetail(
      new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.008, 8, 22), mats.whiteMetallic)
    );
    wristWhiteRing.rotation.x = Math.PI / 2;
    wristWhiteRing.position.y = -0.067;
    forearmGroup.add(wristWhiteRing);
    ex.add(wristWhiteRing);

    arm.add(forearmGroup);

    // Compact dark graphite 5-finger articulated fist + yellow dorsal knuckle plate
    const fist = createArticulatedFist(
      {
        chassis: mats.graphiteStructural,
        darkMetal: mats.cavityDark,
        secondary: mats.graphiteStructural,
        chrome: mats.silverMetallic,
        primary: mats.yellowPrimary,
      } as any,
      sign,
      mats.yellowPrimary,
      0.92
    );
    fist.position.set(ix, -0.302, 0);
    arm.add(fist);

    return { group: arm, exclude: ex };
  };

  // ============================================================================
  // 4. SPRING PROPULSION LEGS (TRUE HELICAL COIL + TELESCOPIC PISTON + BOOTS)
  // ============================================================================
  const helicalSpringGeom = getCachedHopperHelicalSpring(
    'hopper_leg_helical_spring',
    0.064,
    0.0132,
    HOPPER_SPRING_HEIGHT,
    3.5,
    12,
    88
  );

  const buildHopperLeg = (side: 'left' | 'right'): LimbAssembly => {
    const leg = new THREE.Group();
    leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
    const sign = side === 'left' ? -1 : 1;
    leg.position.set(sign * BASE_LEG_X, BASE_LEG_Y, 0);
    const ex = new Set<THREE.Object3D>();

    // Graphite hip joint & compact white/yellow thigh armor
    const hipBall = markDetail(
      new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), mats.graphiteStructural)
    );
    leg.add(hipBall);
    ex.add(hipBall);

    const thighInnerWhite = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.048, 0.088, 16),
      mats.whiteMetallic
    );
    thighInnerWhite.position.y = -0.046;
    leg.add(thighInnerWhite);

    const thighFrontArmor = markDetail(
      new THREE.Mesh(
        getCachedHopperBeveledPlate(
          'hopper_thigh_plate',
          [
            [-0.036, -0.040],
            [0.036, -0.040],
            [0.044, 0.036],
            [-0.044, 0.036],
          ],
          0.024,
          0.006,
          0.006,
          2
        ),
        mats.yellowPrimary
      )
    );
    thighFrontArmor.position.set(0, -0.044, 0.044);
    leg.add(thighFrontArmor);
    ex.add(thighFrontArmor);

    // Knee drum & angular beveled yellow kneecap shield
    const kneeDrum = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.086, 14), mats.graphiteStructural)
    );
    kneeDrum.rotation.z = Math.PI / 2;
    kneeDrum.position.set(0, -0.102, 0.004);
    leg.add(kneeDrum);
    ex.add(kneeDrum);

    const kneecap = markDetail(
      new THREE.Mesh(
        getCachedHopperBeveledPlate(
          'hopper_kneecap',
          [
            [-0.034, -0.038],
            [0.034, -0.038],
            [0.028, 0.042],
            [-0.028, 0.042],
          ],
          0.026,
          0.006,
          0.006,
          2
        ),
        mats.yellowPrimary
      )
    );
    kneecap.position.set(0, -0.095, 0.056);
    kneecap.rotation.x = -0.14;
    leg.add(kneecap);
    ex.add(kneecap);

    // Sleek metallic white upper spring mount collar + dark graphite lower lip + damper cylinder
    const upperSpringCollar = markDetail(
      new THREE.Mesh(
        getCachedHopperLathe(
          'hopper_spring_collar',
          [
            [0.01, -0.015],
            [0.074, -0.015],
            [0.077, 0.007],
            [0.068, 0.016],
            [0.01, 0.016],
          ],
          22
        ),
        mats.whiteMetallic
      )
    );
    upperSpringCollar.position.set(0, -0.132, 0);
    leg.add(upperSpringCollar);
    ex.add(upperSpringCollar);

    const upperCollarSeam = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.008, 20), mats.graphiteStructural)
    );
    upperCollarSeam.position.set(0, -0.146, 0);
    leg.add(upperCollarSeam);
    ex.add(upperCollarSeam);

    const upperDamperTube = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.076, 14), mats.graphiteStructural)
    );
    upperDamperTube.position.set(0, -0.172, 0);
    leg.add(upperDamperTube);
    ex.add(upperDamperTube);

    // Exposed Glossy Metallic-Pink 3D Helical Coil Spring (dynamically compressible!)
    const springMesh = markDetail(
      new THREE.Mesh(helicalSpringGeom, mats.pinkSpringMetallic),
      side === 'left' ? 'leftSpring' : 'rightSpring'
    );
    springMesh.position.set(0, HOPPER_SPRING_TOP_Y - HOPPER_SPRING_HEIGHT * 0.5, 0);
    leg.add(springMesh);
    ex.add(springMesh);

    // Lower Leg & Grounded Shock-Absorbing Boot Assembly (moves in lockstep with spring compression!)
    const lowerLeg = new THREE.Group();
    lowerLeg.name = side === 'left' ? 'leftLowerLeg' : 'rightLowerLeg';
    lowerLeg.position.set(0, 0, 0);

    // Chrome inner telescopic piston rod extending up inside the upper damper tube
    const pistonInner = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.088, 12), mats.silverMetallic),
      side === 'left' ? 'leftPistonLower' : 'rightPistonLower'
    );
    pistonInner.position.set(0, -0.214, 0);
    lowerLeg.add(pistonInner);
    ex.add(pistonInner);

    // Lower white/graphite spring receiver collar
    const lowerSpringCup = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.078, 0.022, 20), mats.whiteMetallic)
    );
    lowerSpringCup.position.set(0, -0.256, 0);
    lowerLeg.add(lowerSpringCup);
    ex.add(lowerSpringCup);

    // Outer circular white/yellow/pink-glow ankle stabilizer pod
    const anklePod = new THREE.Group();
    anklePod.position.set(sign * 0.084, -0.262, -0.004);
    anklePod.rotation.y = sign > 0 ? Math.PI / 2 : -Math.PI / 2;

    const podOuter = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.022, 18), mats.whiteMetallic)
    );
    podOuter.rotation.x = Math.PI / 2;
    anklePod.add(podOuter);
    ex.add(podOuter);

    const podInnerRing = markDetail(
      new THREE.Mesh(
        getCachedHopperRing('hopper_ankle_pod_ring', 0.022, 0.034, 0.008, 0.002, 20),
        mats.graphiteStructural
      )
    );
    podInnerRing.position.z = 0.011;
    anklePod.add(podInnerRing);
    ex.add(podInnerRing);

    const podGlow = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 18), mats.pinkEmissive)
    );
    podGlow.rotation.x = Math.PI / 2;
    podGlow.position.z = 0.013;
    anklePod.add(podGlow);
    ex.add(podGlow);
    lowerLeg.add(anklePod);

    // Heavy Shock-Absorbing Boot (sole bottom strictly at local y = -0.340!)
    const boot = new THREE.Group();

    const soleBase = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.186, 0.028, 0.278), mats.graphiteStructural)
    );
    soleBase.position.set(0, -0.326, 0.044); // bottom = -0.326 - 0.014 = -0.340
    boot.add(soleBase);
    ex.add(soleBase);

    const whiteMidsole = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.178, 0.024, 0.236), mats.whiteMetallic)
    );
    whiteMidsole.position.set(0, -0.302, 0.032);
    boot.add(whiteMidsole);
    ex.add(whiteMidsole);

    // Yellow angled upper ankle & toe armor carapace
    const bootUpperChassis = markDetail(
      new THREE.Mesh(
        getCachedHopperBeveledPlate(
          'hopper_boot_upper',
          [
            [-0.082, -0.022],
            [0.082, -0.022],
            [0.068, 0.036],
            [-0.068, 0.036],
          ],
          0.155,
          0.008,
          0.008,
          2
        ),
        mats.yellowPrimary
      )
    );
    bootUpperChassis.position.set(0, -0.278, 0.022);
    boot.add(bootUpperChassis);
    ex.add(bootUpperChassis);

    const toeCap = markDetail(
      new THREE.Mesh(
        getCachedHopperBeveledPlate(
          'hopper_boot_toe',
          [
            [-0.078, -0.016],
            [0.078, -0.016],
            [0.062, 0.024],
            [-0.062, 0.024],
          ],
          0.086,
          0.007,
          0.007,
          2
        ),
        mats.yellowPrimary
      )
    );
    toeCap.position.set(0, -0.275, 0.128);
    toeCap.rotation.x = 0.22;
    boot.add(toeCap);
    ex.add(toeCap);

    // Left & right sculpted yellow bumper cheeks framing the pink front propulsion emitter
    for (const bumperSign of [-1, 1]) {
      const sideBumper = markDetail(
        new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.034, 0.056), mats.yellowPrimary)
      );
      sideBumper.position.set(bumperSign * 0.074, -0.308, 0.152);
      boot.add(sideBumper);
      ex.add(sideBumper);
    }

    // Front recessed dark cavity + wide glowing pink propulsion emitter
    const frontCavity = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.026, 0.032), mats.cavityDark)
    );
    frontCavity.position.set(0, -0.305, 0.164);
    boot.add(frontCavity);
    ex.add(frontCavity);

    const frontPropulsionGlow = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.020, 0.018), mats.bootPropulsionMat)
    );
    frontPropulsionGlow.position.set(0, -0.305, 0.177);
    boot.add(frontPropulsionGlow);
    ex.add(frontPropulsionGlow);

    // Rear heel thruster vent & glowing pink slot
    const rearHeelCap = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.034, 0.036), mats.yellowSecondary)
    );
    rearHeelCap.position.set(0, -0.296, -0.072);
    boot.add(rearHeelCap);
    ex.add(rearHeelCap);

    const rearHeelGlow = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.012, 0.012), mats.pinkEmissive)
    );
    rearHeelGlow.position.set(0, -0.298, -0.090);
    boot.add(rearHeelGlow);
    ex.add(rearHeelGlow);

    lowerLeg.add(boot);
    leg.add(lowerLeg);
    ex.add(lowerLeg);

    return { group: leg, exclude: ex };
  };

  root.userData.hopperEnergyMats = {
    pinkEmissive: mats.pinkEmissive,
    pinkHotCore: mats.pinkHotCore,
    pinkSpringMetallic: mats.pinkSpringMetallic,
    pinkCrystalCore: mats.pinkCrystalCore,
    pinkCrystalOuter: mats.pinkCrystalOuter,
    earPanelMat: mats.earPanelMat,
    bootPropulsionMat: mats.bootPropulsionMat,
  } satisfies HopperEnergyMaterials;

  return finalizeCharacterModel(root, 'hopper', [
    { group: torso, exclude: torsoEx },
    { group: head, exclude: headEx },
    buildHopperArm('left'),
    buildHopperArm('right'),
    buildHopperLeg('left'),
    buildHopperLeg('right'),
  ]);
}
