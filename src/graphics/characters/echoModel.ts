import * as THREE from 'three';
import { CharacterDef } from '../../game/constants';
import {
  BASE_ARM_X,
  BASE_ARM_Y,
  BASE_HEAD_Y,
  BASE_LEG_X,
  BASE_LEG_Y,
  BASE_TORSO_Y,
  LimbAssembly,
  createArticulatedFist,
  finalizeCharacterModel,
} from './robotShared';
import { getRobotVisorTexture } from '../textureGenerator';
import {
  createCharacterLedDiscHalo,
  createCharacterLedOrbHalo,
  createCleanVisorGlassMaterial,
  createPureBlackVisorScreenMaterial,
  getCharArmorNormalTex,
  getCharArmorRoughnessTex,
  getCharCarbonNormalTex,
  getCharCarbonRoughnessTex,
  getCharCrystalNormalTex,
  getEchoDishGridTexture,
  getEchoSoundWaveHubTexture,
} from './characterMaterials';
import {
  getCachedEchoArmorPatch,
  getCachedEchoBeveledPlate,
  getCachedEchoCrownRib,
  getCachedEchoLathe,
  getCachedEchoParabolicDishInner,
  getCachedEchoParabolicDishOuter,
  getCachedEchoPauldronShell,
  getCachedEchoRing,
  getCachedEchoShoulderWave,
  getCachedEchoTransmissionCable,
  getCachedEchoVisorLens,
  getCachedEchoWirelessArc,
} from './echoGeometry';

function markDetail<T extends THREE.Object3D>(obj: T, name?: string): T {
  if (name) obj.name = name;
  obj.userData.noOutline = true;
  return obj;
}

export interface EchoEnergyMaterials {
  cyanEmissive: THREE.MeshStandardMaterial;
  cyanHotCore: THREE.MeshStandardMaterial;
  cyanCrystalCore: THREE.MeshStandardMaterial;
  cyanCrystalOuter: THREE.MeshPhysicalMaterial;
  dishRimMat: THREE.MeshStandardMaterial;
  dishBeaconMat: THREE.MeshStandardMaterial;
  cableMat: THREE.MeshStandardMaterial;
  waveEmblemMat: THREE.MeshStandardMaterial;
  sonarRingMat: THREE.MeshBasicMaterial;
}

interface EchoPBRMaterials extends EchoEnergyMaterials {
  bluePrimary: THREE.MeshPhysicalMaterial;
  blueSecondary: THREE.MeshPhysicalMaterial;
  dishGridMat: THREE.MeshStandardMaterial;
  earHubWaveMat: THREE.MeshStandardMaterial;
  whiteMetallic: THREE.MeshPhysicalMaterial;
  whiteTrim: THREE.MeshPhysicalMaterial;
  silverMetallic: THREE.MeshStandardMaterial;
  graphiteStructural: THREE.MeshStandardMaterial;
  cavityDark: THREE.MeshStandardMaterial;
  safetyAmber: THREE.MeshStandardMaterial;
  visorScreen: THREE.MeshStandardMaterial;
  visorGlass: THREE.MeshPhysicalMaterial;
}

function createEchoMaterials(): EchoPBRMaterials {
  const armorNormal = getCharArmorNormalTex();
  const armorRough = getCharArmorRoughnessTex();
  const carbonNormal = getCharCarbonNormalTex();
  const carbonRough = getCharCarbonRoughnessTex();
  const crystalNormal = getCharCrystalNormalTex();
  const dishGridTex = getEchoDishGridTexture();
  const soundWaveHubTex = getEchoSoundWaveHubTexture();
  const visorTex = getRobotVisorTexture('echo', 'idle');

  const bluePrimary = new THREE.MeshPhysicalMaterial({
    color: 0x1762e8,
    roughness: 0.22,
    roughnessMap: armorRough,
    metalness: 0.34,
    clearcoat: 0.56,
    clearcoatRoughness: 0.13,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.16, 0.16),
    envMapIntensity: 1.05,
  });

  const blueSecondary = new THREE.MeshPhysicalMaterial({
    color: 0x1045a9,
    roughness: 0.26,
    roughnessMap: armorRough,
    metalness: 0.42,
    clearcoat: 0.42,
    clearcoatRoughness: 0.16,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.15, 0.15),
    envMapIntensity: 1.05,
  });

  const dishGridMat = new THREE.MeshStandardMaterial({
    map: dishGridTex,
    emissiveMap: dishGridTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.58,
    metalness: 0.48,
    roughness: 0.24,
    envMapIntensity: 1.15,
  });

  const earHubWaveMat = new THREE.MeshStandardMaterial({
    map: soundWaveHubTex,
    emissiveMap: soundWaveHubTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.45,
    roughness: 0.18,
    metalness: 0.12,
    toneMapped: false,
  });

  const whiteMetallic = new THREE.MeshPhysicalMaterial({
    color: 0xe6e8f0,
    roughness: 0.20,
    roughnessMap: armorRough,
    metalness: 0.22,
    clearcoat: 0.52,
    clearcoatRoughness: 0.14,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.13, 0.13),
    envMapIntensity: 1.06,
  });

  const whiteTrim = new THREE.MeshPhysicalMaterial({
    color: 0xd0d5e2,
    roughness: 0.22,
    roughnessMap: armorRough,
    metalness: 0.36,
    clearcoat: 0.42,
    clearcoatRoughness: 0.16,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.11, 0.11),
    envMapIntensity: 1.08,
  });

  const silverMetallic = new THREE.MeshStandardMaterial({
    color: 0xbec7d6,
    roughness: 0.15,
    metalness: 0.90,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.08, 0.08),
    envMapIntensity: 1.32,
  });

  const graphiteStructural = new THREE.MeshStandardMaterial({
    color: 0x202433,
    roughness: 0.42,
    roughnessMap: carbonRough,
    metalness: 0.64,
    normalMap: carbonNormal,
    normalScale: new THREE.Vector2(0.22, 0.22),
    envMapIntensity: 0.98,
  });

  const cavityDark = new THREE.MeshStandardMaterial({
    color: 0x0a0d15,
    roughness: 0.72,
    metalness: 0.32,
  });

  const safetyAmber = new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    roughness: 0.22,
    roughnessMap: armorRough,
    metalness: 0.44,
    clearcoat: 0.46,
    clearcoatRoughness: 0.14,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.10, 0.10),
    envMapIntensity: 1.08,
  });

  const cyanEmissive = new THREE.MeshStandardMaterial({
    color: 0x00e5ff,
    emissive: 0x00dcff,
    emissiveIntensity: 2.35,
    roughness: 0.10,
    metalness: 0.08,
    toneMapped: false,
  });

  const cyanHotCore = new THREE.MeshStandardMaterial({
    color: 0xe6feff,
    emissive: 0x72f6ff,
    emissiveIntensity: 2.95,
    roughness: 0.06,
    metalness: 0.04,
    toneMapped: false,
  });

  const cyanCrystalCore = new THREE.MeshStandardMaterial({
    color: 0x1ae8ff,
    emissive: 0x00d8ff,
    emissiveIntensity: 2.15,
    roughness: 0.10,
    metalness: 0.10,
    toneMapped: false,
  });

  const cyanCrystalOuter = new THREE.MeshPhysicalMaterial({
    color: 0x74f2ff,
    emissive: 0x00a8dd,
    emissiveIntensity: 0.42,
    roughness: 0.06,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: 1.85,
    normalMap: crystalNormal,
    normalScale: new THREE.Vector2(0.18, 0.18),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    envMapIntensity: 1.55,
  });

  const dishRimMat = new THREE.MeshStandardMaterial({
    color: 0x36eeff,
    emissive: 0x00e5ff,
    emissiveIntensity: 2.45,
    roughness: 0.10,
    metalness: 0.10,
    toneMapped: false,
  });

  const dishBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xd8fdff,
    emissive: 0x00f0ff,
    emissiveIntensity: 3.10,
    roughness: 0.06,
    metalness: 0.04,
    toneMapped: false,
  });

  const cableMat = new THREE.MeshStandardMaterial({
    color: 0x00e5ff,
    emissive: 0x00d0ff,
    emissiveIntensity: 2.15,
    roughness: 0.12,
    metalness: 0.12,
    toneMapped: false,
  });

  const waveEmblemMat = new THREE.MeshStandardMaterial({
    color: 0xa6f9ff,
    emissive: 0x00e8ff,
    emissiveIntensity: 2.40,
    roughness: 0.10,
    metalness: 0.06,
    toneMapped: false,
  });

  const sonarRingMat = new THREE.MeshBasicMaterial({
    color: 0x00e5ff,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const visorScreen = createPureBlackVisorScreenMaterial(visorTex, 3.35);

  const visorGlass = createCleanVisorGlassMaterial(0x040b18);

  return {
    bluePrimary,
    blueSecondary,
    dishGridMat,
    earHubWaveMat,
    whiteMetallic,
    whiteTrim,
    silverMetallic,
    graphiteStructural,
    cavityDark,
    safetyAmber,
    cyanEmissive,
    cyanHotCore,
    cyanCrystalCore,
    cyanCrystalOuter,
    dishRimMat,
    dishBeaconMat,
    cableMat,
    waveEmblemMat,
    sonarRingMat,
    visorScreen,
    visorGlass,
  };
}

export function buildEchoModel(charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  root.name = `character_${charDef.id}`;
  const mats = createEchoMaterials();

  // ============================================================================
  // 1. HEAD, SEGMENTED BLUE/WHITE HELMET, EAR MODULES & PARABOLIC DISH
  // ============================================================================
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const headEx = new Set<THREE.Object3D>();

  const headShell = new THREE.Group();
  headShell.name = 'HeadShell';
  head.add(headShell);

  // Dark internal structural skull & visor bay core
  const innerSkull = new THREE.Mesh(new THREE.SphereGeometry(0.292, 24, 18), mats.cavityDark);
  innerSkull.scale.set(1.04, 0.90, 0.98);
  headShell.add(innerSkull);

  // Articulated graphite neck socket & collar rings
  const neckCollar = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.132, 0.088, 18), mats.graphiteStructural),
    'Neck'
  );
  neckCollar.position.set(0, -0.258, 0);
  headShell.add(neckCollar);
  headEx.add(neckCollar);

  const neckTrimRing = markDetail(
    new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.011, 8, 22), mats.blueSecondary)
  );
  neckTrimRing.rotation.x = Math.PI / 2;
  neckTrimRing.position.set(0, -0.244, 0);
  headShell.add(neckTrimRing);
  headEx.add(neckTrimRing);

  const domeRx = 0.306;
  const domeRy = 0.270;
  const domeRz = 0.292;

  // Segmented Upper Blue Carapace: Center Crown + Left & Right Upper Dome Plates
  const centerCrown = new THREE.Mesh(
    getCachedEchoArmorPatch('echo_head_crown_center', {
      rx: domeRx + 0.002,
      ry: domeRy + 0.002,
      rz: domeRz + 0.002,
      phiStart: -0.26,
      phiEnd: 0.26,
      thetaStart: 0.16,
      thetaEnd: Math.PI * 0.50,
      thickness: 0.022,
      bevelInset: 0.008,
      segPhi: 14,
      segTheta: 12,
    }),
    mats.bluePrimary
  );
  headShell.add(centerCrown);

  // Brow overhanging visor bridge (eliminates hairline brow gap above visor)
  const browArch = new THREE.Mesh(
    getCachedEchoArmorPatch('echo_head_brow_arch', {
      rx: domeRx + 0.004,
      ry: domeRy + 0.002,
      rz: domeRz + 0.006,
      phiStart: -1.16,
      phiEnd: 1.16,
      thetaStart: 0.13,
      thetaEnd: 0.26,
      thickness: 0.020,
      bevelInset: 0.005,
      segPhi: 22,
      segTheta: 6,
    }),
    mats.blueSecondary
  );
  headShell.add(browArch);

  for (const s of [-1, 1]) {
    const sideUpperDome = new THREE.Mesh(
      getCachedEchoArmorPatch(`echo_head_upper_${s > 0 ? 'R' : 'L'}`, {
        rx: domeRx,
        ry: domeRy,
        rz: domeRz,
        phiStart: s > 0 ? 0.27 : -1.78,
        phiEnd: s > 0 ? 1.78 : -0.27,
        thetaStart: 0.14,
        thetaEnd: Math.PI * 0.49,
        thickness: 0.020,
        bevelInset: 0.008,
        segPhi: 20,
        segTheta: 12,
      }),
      mats.bluePrimary
    );
    headShell.add(sideUpperDome);

    // Temple vertical blue guard framing the visor sides
    const templeCheekRim = new THREE.Mesh(
      getCachedEchoArmorPatch(`echo_head_temple_${s > 0 ? 'R' : 'L'}`, {
        rx: domeRx,
        ry: domeRy,
        rz: domeRz,
        phiStart: s > 0 ? 0.90 : -1.36,
        phiEnd: s > 0 ? 1.36 : -0.90,
        thetaStart: -0.22,
        thetaEnd: 0.16,
        thickness: 0.020,
        bevelInset: 0.007,
        segPhi: 10,
        segTheta: 8,
      }),
      mats.blueSecondary
    );
    headShell.add(templeCheekRim);

    // Brow metallic silver trim latch / micro rivet
    const browLatch = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.015, 0.014), mats.whiteTrim)
    );
    browLatch.position.set(s * 0.162, 0.082, 0.258);
    browLatch.rotation.set(-0.22, s * 0.56, 0);
    headShell.add(browLatch);
    headEx.add(browLatch);

    // Upper dome recessed dark gill slot + glowing cyan signal vent
    const upperVentRecess = markDetail(
      new THREE.Mesh(
        getCachedEchoCrownRib(
          `echo_crown_vent_dark_${s > 0 ? 'R' : 'L'}`,
          domeRx + 0.015,
          domeRy + 0.015,
          domeRz + 0.015,
          s * 0.56,
          0.74,
          1.16,
          0.011
        ),
        mats.cavityDark
      )
    );
    headShell.add(upperVentRecess);
    headEx.add(upperVentRecess);

    const upperVentGlow = markDetail(
      new THREE.Mesh(
        getCachedEchoCrownRib(
          `echo_crown_vent_glow_${s > 0 ? 'R' : 'L'}`,
          domeRx + 0.022,
          domeRy + 0.022,
          domeRz + 0.022,
          s * 0.56,
          0.78,
          1.12,
          0.0072
        ),
        mats.cyanEmissive
      )
    );
    headShell.add(upperVentGlow);
    headEx.add(upperVentGlow);

    const ventTheta = 0.95;
    const ventPhi = s * 0.56;
    const upperVentHalo = createCharacterLedOrbHalo(0x00eeff, 0.058, 0.24, `echo_crown_vent_halo_${s}`);
    upperVentHalo.position.set(
      (domeRx + 0.024) * Math.cos(ventTheta) * Math.sin(ventPhi),
      (domeRy + 0.024) * Math.sin(ventTheta),
      (domeRz + 0.024) * Math.cos(ventTheta) * Math.cos(ventPhi)
    );
    headShell.add(upperVentHalo);
    headEx.add(upperVentHalo);
  }

  // Subtle front-left crown signal glyph (present on reference helmet brow)
  const browSignalBar1 = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.008, 0.008), mats.cyanHotCore)
  );
  browSignalBar1.position.set(-0.072, 0.194, 0.214);
  browSignalBar1.rotation.set(-0.62, -0.32, 0.24);
  headShell.add(browSignalBar1);
  headEx.add(browSignalBar1);

  const browSignalBar2 = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.008, 0.008), mats.cyanHotCore)
  );
  browSignalBar2.position.set(-0.082, 0.205, 0.204);
  browSignalBar2.rotation.set(-0.62, -0.32, -0.48);
  headShell.add(browSignalBar2);
  headEx.add(browSignalBar2);

  const browSignalBar3 = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.007, 0.007), mats.cyanHotCore)
  );
  browSignalBar3.position.set(-0.056, 0.200, 0.214);
  browSignalBar3.rotation.set(-0.62, -0.32, 0.68);
  headShell.add(browSignalBar3);
  headEx.add(browSignalBar3);

  const browSignalHalo = createCharacterLedDiscHalo(0x00f4ff, 0.042, 0.30, 'echo_brow_signal_halo');
  browSignalHalo.position.set(-0.072, 0.202, 0.216);
  browSignalHalo.rotation.set(-0.62, -0.32, 0);
  headShell.add(browSignalHalo);
  headEx.add(browSignalHalo);

  // Rear Upper & Lower Helmet Shell + Sculpted Ridge & Safety Yellow Accent
  const rearUpperDome = new THREE.Mesh(
    getCachedEchoArmorPatch('echo_head_rear_upper', {
      rx: domeRx,
      ry: domeRy,
      rz: domeRz,
      phiStart: 1.78,
      phiEnd: Math.PI * 2 - 1.78,
      thetaStart: 0.04,
      thetaEnd: Math.PI * 0.50,
      thickness: 0.020,
      bevelInset: 0.008,
      segPhi: 24,
      segTheta: 12,
    }),
    mats.bluePrimary
  );
  headShell.add(rearUpperDome);

  const rearLowerShell = new THREE.Mesh(
    getCachedEchoArmorPatch('echo_head_rear_lower', {
      rx: domeRx - 0.004,
      ry: domeRy,
      rz: domeRz - 0.004,
      phiStart: 1.80,
      phiEnd: Math.PI * 2 - 1.80,
      thetaStart: -0.58,
      thetaEnd: 0.03,
      thickness: 0.018,
      bevelInset: 0.008,
      segPhi: 22,
      segTheta: 10,
    }),
    mats.blueSecondary
  );
  headShell.add(rearLowerShell);

  // Rear center sagittal white metallic spine crest + yellow sensor clip
  const rearCrestFrame = markDetail(
    new THREE.Mesh(
      getCachedEchoCrownRib(
        'echo_head_rear_crest',
        domeRx + 0.018,
        domeRy + 0.018,
        domeRz + 0.018,
        Math.PI,
        0.16,
        1.18,
        0.022
      ),
      mats.whiteMetallic
    )
  );
  headShell.add(rearCrestFrame);
  headEx.add(rearCrestFrame);

  const rearCrestYellow = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.026, 0.024), mats.safetyAmber)
  );
  rearCrestYellow.position.set(0, 0.236, -0.194);
  rearCrestYellow.rotation.x = 0.72;
  headShell.add(rearCrestYellow);
  headEx.add(rearCrestYellow);

  const rearVentPod = markDetail(
    new THREE.Mesh(
      getCachedEchoBeveledPlate(
        'echo_head_rear_vent_pod',
        [
          [-0.068, -0.048],
          [0.068, -0.048],
          [0.056, 0.048],
          [-0.056, 0.048],
        ],
        0.036,
        0.007,
        0.007,
        2
      ),
      mats.whiteMetallic
    )
  );
  rearVentPod.position.set(0, -0.025, -0.302);
  headShell.add(rearVentPod);
  headEx.add(rearVentPod);

  const rearVentGlow = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.016, 0.014), mats.cyanEmissive)
  );
  rearVentGlow.position.set(0, -0.025, -0.320);
  headShell.add(rearVentGlow);
  headEx.add(rearVentGlow);

  const rearVentHot = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.009, 0.010), mats.cyanHotCore)
  );
  rearVentHot.position.set(0, -0.025, -0.324);
  headShell.add(rearVentHot);
  headEx.add(rearVentHot);

  const rearVentHalo = createCharacterLedDiscHalo(0x00eeff, 0.062, 0.34, 'echo_rear_vent_halo');
  rearVentHalo.position.set(0, -0.025, -0.330);
  headShell.add(rearVentHalo);
  headEx.add(rearVentHalo);

  // Lower White Metallic Chin & Cheek Armor + Real Recessed Cheek Ventilation Slits
  const chinCenter = new THREE.Mesh(
    getCachedEchoArmorPatch('echo_head_chin_center', {
      rx: domeRx + 0.002,
      ry: domeRy,
      rz: domeRz + 0.004,
      phiStart: -0.36,
      phiEnd: 0.36,
      thetaStart: -0.60,
      thetaEnd: -0.22,
      thickness: 0.022,
      bevelInset: 0.007,
      segPhi: 14,
      segTheta: 8,
    }),
    mats.whiteMetallic
  );
  headShell.add(chinCenter);

  for (const s of [-1, 1]) {
    const jawCheek = new THREE.Mesh(
      getCachedEchoArmorPatch(`echo_head_jaw_${s > 0 ? 'R' : 'L'}`, {
        rx: domeRx,
        ry: domeRy,
        rz: domeRz,
        phiStart: s > 0 ? 0.37 : -1.32,
        phiEnd: s > 0 ? 1.32 : -0.37,
        thetaStart: -0.58,
        thetaEnd: -0.21,
        thickness: 0.021,
        bevelInset: 0.007,
        segPhi: 14,
        segTheta: 8,
      }),
      mats.whiteMetallic
    );
    headShell.add(jawCheek);

    // Three recessed dark intake vent slats per cheek (matching reference artwork!)
    for (let vIdx = 0; vIdx < 3; vIdx++) {
      const ventAngle = s * (0.48 + vIdx * 0.02);
      const vy = -0.072 - vIdx * 0.019;
      const slit = markDetail(
        new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.008, 0.014), mats.cavityDark)
      );
      slit.position.set(
        Math.sin(ventAngle) * (domeRx + 0.012),
        vy,
        Math.cos(ventAngle) * (domeRz + 0.014)
      );
      slit.rotation.set(0.24, ventAngle, -s * 0.14);
      headShell.add(slit);
      headEx.add(slit);
    }
  }

  // Recessed Panoramic Glossy Black Visor + Luminous Cyan Cyber Eyes
  const visorGroup = new THREE.Group();
  visorGroup.name = 'Visor';

  const visorBezel = markDetail(
    new THREE.Mesh(
      getCachedEchoVisorLens(
        'echo_visor_bezel',
        domeRx - 0.004,
        domeRy - 0.006,
        domeRz + 0.002,
        0.228,
        Math.PI * 0.62,
        38,
        22
      ),
      mats.graphiteStructural
    )
  );
  visorBezel.position.set(0, -0.014, 0.004);
  visorGroup.add(visorBezel);
  headEx.add(visorBezel);

  const screenMesh = markDetail(
    new THREE.Mesh(
      getCachedEchoVisorLens(
        'echo_visor_screen',
        domeRx + 0.004,
        domeRy - 0.010,
        domeRz + 0.008,
        0.205,
        Math.PI * 0.56,
        40,
        24
      ),
      mats.visorScreen
    ),
    'head_screen_mesh'
  );
  screenMesh.position.set(0, -0.014, 0.006);
  screenMesh.renderOrder = 12;
  screenMesh.userData.charId = 'echo';
  visorGroup.add(screenMesh);
  headEx.add(screenMesh);

  const visorGlassMesh = markDetail(
    new THREE.Mesh(
      getCachedEchoVisorLens(
        'echo_visor_glass',
        domeRx + 0.010,
        domeRy - 0.008,
        domeRz + 0.014,
        0.210,
        Math.PI * 0.57,
        40,
        24
      ),
      mats.visorGlass
    )
  );
  visorGlassMesh.position.set(0, -0.014, 0.007);
  visorGlassMesh.renderOrder = 14;
  visorGroup.add(visorGlassMesh);
  headEx.add(visorGlassMesh);

  head.add(visorGroup);

  // Circular Side Communication Modules (LeftHeadModule / RightHeadModule) with 3D Wireless Emblems
  const innerArcGeom = getCachedEchoWirelessArc('echo_ear_arc_inner', 0.025, 0.0045, Math.PI * 0.68);
  const outerArcGeom = getCachedEchoWirelessArc('echo_ear_arc_outer', 0.041, 0.0045, Math.PI * 0.78);
  const earRingRimArcGeom = getCachedEchoWirelessArc('echo_ear_rim_arc', 0.064, 0.0052, Math.PI * 0.78);

  for (const s of [-1, 1]) {
    const moduleGroup = new THREE.Group();
    moduleGroup.name = s < 0 ? 'RightHeadModule' : 'LeftHeadModule';
    moduleGroup.position.set(s * 0.314, -0.006, -0.008);
    moduleGroup.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;

    // Graphite inner cylinder core
    const innerBase = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.114, 0.122, 0.044, 32), mats.graphiteStructural)
    );
    innerBase.rotation.x = Math.PI / 2;
    moduleGroup.add(innerBase);
    headEx.add(innerBase);

    // Outer white metallic beveled ear housing drum
    const whiteRing = markDetail(
      new THREE.Mesh(
        getCachedEchoRing('echo_ear_white_ring', 0.072, 0.118, 0.036, 0.006, 40),
        mats.whiteMetallic
      )
    );
    whiteRing.position.z = 0.020;
    moduleGroup.add(whiteRing);
    headEx.add(whiteRing);

    // Intermediate dark blue ring bevel
    const blueRing = markDetail(
      new THREE.Mesh(
        getCachedEchoRing('echo_ear_blue_ring', 0.062, 0.078, 0.020, 0.003, 36),
        mats.blueSecondary
      )
    );
    blueRing.position.z = 0.026;
    moduleGroup.add(blueRing);
    headEx.add(blueRing);

    // Glossy black inner wireless disc + crisp glowing acoustic wave hub backing
    const blackDisc = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.012, 32), mats.cavityDark)
    );
    blackDisc.rotation.x = Math.PI / 2;
    blackDisc.position.z = 0.024;
    moduleGroup.add(blackDisc);
    headEx.add(blackDisc);

    const earHubFace = markDetail(
      new THREE.Mesh(new THREE.CircleGeometry(0.067, 32), mats.earHubWaveMat)
    );
    earHubFace.position.z = 0.0306;
    moduleGroup.add(earHubFace);
    headEx.add(earHubFace);

    // True 3D Emissive Cyan Wireless Symbol: (( • ))
    const centerDot = markDetail(
      new THREE.Mesh(new THREE.SphereGeometry(0.012, 16, 12), mats.cyanHotCore)
    );
    centerDot.scale.set(1, 1, 0.55);
    centerDot.position.z = 0.033;
    moduleGroup.add(centerDot);
    headEx.add(centerDot);

    for (const sideArc of [-1, 1]) {
      const a1 = markDetail(new THREE.Mesh(innerArcGeom, mats.cyanEmissive));
      a1.position.z = 0.032;
      if (sideArc < 0) a1.rotation.z = Math.PI;
      moduleGroup.add(a1);
      headEx.add(a1);

      const a2 = markDetail(new THREE.Mesh(outerArcGeom, mats.cyanEmissive));
      a2.position.z = 0.032;
      if (sideArc < 0) a2.rotation.z = Math.PI;
      moduleGroup.add(a2);
      headEx.add(a2);
    }

    // Top/bottom glowing cyan perimeter arc highlights inside the black dish
    for (const vertArc of [-1, 1]) {
      const rimArc = markDetail(new THREE.Mesh(earRingRimArcGeom, mats.cyanEmissive));
      rimArc.position.z = 0.031;
      rimArc.rotation.z = vertArc > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      moduleGroup.add(rimArc);
      headEx.add(rimArc);
    }

    const earHalo = createCharacterLedDiscHalo(0x00eeff, 0.095, 0.38, `${moduleGroup.name}_Halo`);
    earHalo.position.z = 0.042;
    moduleGroup.add(earHalo);
    headEx.add(earHalo);

    // Small perimeter screw details on white ring
    for (let rIdx = 0; rIdx < 4; rIdx++) {
      const ang = (rIdx * Math.PI) / 2 + Math.PI / 4;
      const screw = markDetail(
        new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.008, 12), mats.silverMetallic)
      );
      screw.rotation.x = Math.PI / 2;
      screw.position.set(Math.cos(ang) * 0.098, Math.sin(ang) * 0.098, 0.041);
      moduleGroup.add(screw);
      headEx.add(screw);
    }

    head.add(moduleGroup);
  }

  // ============================================================================
  // 1B. PARABOLIC SATELLITE DISH ASSEMBLY (dishGroup -> Base/Dish/Supports/Receiver)
  // ============================================================================
  const dishGroup = new THREE.Group();
  dishGroup.name = 'dishGroup';
  dishGroup.position.set(0.148, 0.256, -0.018);
  dishGroup.rotation.set(0.32, 0.06, -0.34);

  // SatelliteBase: articulated gimbal pedestal mounted into crown socket
  const satBase = new THREE.Group();
  satBase.name = 'SatelliteBase';

  const baseSocketCollar = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.028, 18), mats.blueSecondary)
  );
  satBase.add(baseSocketCollar);
  headEx.add(baseSocketCollar);

  const baseGraphiteRing = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.022, 18), mats.graphiteStructural)
  );
  baseGraphiteRing.position.y = 0.022;
  satBase.add(baseGraphiteRing);
  headEx.add(baseGraphiteRing);

  const baseSilverSwivel = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.022, 18), mats.silverMetallic)
  );
  baseSilverSwivel.position.y = 0.042;
  satBase.add(baseSilverSwivel);
  headEx.add(baseSilverSwivel);

  const tiltAxle = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.098, 12), mats.graphiteStructural)
  );
  tiltAxle.rotation.z = Math.PI / 2;
  tiltAxle.position.y = 0.062;
  satBase.add(tiltAxle);
  headEx.add(tiltAxle);

  dishGroup.add(satBase);

  // SatelliteDish: True Concave Parabolic Dish with Thick Cyan Glowing Perimeter Rim
  const satDish = new THREE.Group();
  satDish.name = 'SatelliteDish';
  satDish.position.y = 0.088;

  const dishOuterHull = markDetail(
    new THREE.Mesh(getCachedEchoParabolicDishOuter('echo_dish_outer'), mats.blueSecondary)
  );
  satDish.add(dishOuterHull);
  headEx.add(dishOuterHull);

  const dishInnerFace = markDetail(
    new THREE.Mesh(getCachedEchoParabolicDishInner('echo_dish_inner'), mats.dishGridMat)
  );
  dishInnerFace.position.y = 0.003;
  satDish.add(dishInnerFace);
  headEx.add(dishInnerFace);

  // Radial interior dish ribs converging from center collar to outer wall
  for (let r = 0; r < 6; r++) {
    const a = (r * Math.PI * 2) / 6;
    const rib = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.008, 0.165), mats.blueSecondary)
    );
    rib.position.set(Math.sin(a) * 0.105, 0.048, Math.cos(a) * 0.105);
    rib.rotation.set(-0.46, a, 0);
    satDish.add(rib);
    headEx.add(rib);
  }

  // Center white hub cap inside the dish bowl
  const dishCenterHub = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.020, 24), mats.whiteMetallic)
  );
  dishCenterHub.position.y = 0.014;
  satDish.add(dishCenterHub);
  headEx.add(dishCenterHub);

  // Front-bottom status LED bar on exterior dish hull (matches reference!)
  const dishStatusLed = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.013, 0.016), mats.dishRimMat)
  );
  dishStatusLed.position.set(0, 0.016, 0.132);
  dishStatusLed.rotation.x = 0.56;
  satDish.add(dishStatusLed);
  headEx.add(dishStatusLed);

  const dishStatusHalo = createCharacterLedDiscHalo(0x00f0ff, 0.048, 0.34, 'echo_dish_status_halo');
  dishStatusHalo.position.set(0, 0.016, 0.141);
  dishStatusHalo.rotation.x = 0.56;
  satDish.add(dishStatusHalo);
  headEx.add(dishStatusHalo);

  // Continuous thick luminous cyan emissive perimeter rim
  const dishRim = markDetail(
    new THREE.Mesh(new THREE.TorusGeometry(0.214, 0.0135, 16, 56), mats.dishRimMat)
  );
  dishRim.rotation.x = Math.PI / 2;
  dishRim.position.y = 0.108;
  satDish.add(dishRim);
  headEx.add(dishRim);

  const dishRimHalo = createCharacterLedDiscHalo(0x00eeff, 0.242, 0.22, 'echo_dish_rim_halo');
  dishRimHalo.rotation.x = Math.PI / 2;
  dishRimHalo.position.y = 0.109;
  satDish.add(dishRimHalo);
  headEx.add(dishRimHalo);

  dishGroup.add(satDish);

  // SatelliteSupports: 3 Independent White Metallic Strut Arms Converging at Focal Point
  const satSupports = new THREE.Group();
  satSupports.name = 'SatelliteSupports';
  satSupports.position.y = 0.088;

  const apexPos = new THREE.Vector3(0, 0.228, 0);
  const strutUp = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k < 3; k++) {
    const ang = (k * Math.PI * 2) / 3 + Math.PI * 0.16;
    const basePos = new THREE.Vector3(Math.cos(ang) * 0.152, 0.068, Math.sin(ang) * 0.152);

    const socket = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.016, 10), mats.graphiteStructural)
    );
    socket.position.copy(basePos);
    satSupports.add(socket);
    headEx.add(socket);

    const dir = new THREE.Vector3().subVectors(apexPos, basePos);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(basePos, apexPos).multiplyScalar(0.5);

    const strut = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0105, len, 10), mats.whiteMetallic)
    );
    strut.position.copy(mid);
    strut.quaternion.setFromUnitVectors(strutUp, dir.clone().normalize());
    satSupports.add(strut);
    headEx.add(strut);
  }
  dishGroup.add(satSupports);

  // SatelliteReceiver: Focal Convergence Collar + Spherical Glowing Cyan Beacon
  const satReceiver = new THREE.Group();
  satReceiver.name = 'SatelliteReceiver';
  satReceiver.position.set(0, 0.088 + 0.228, 0);

  const recCollar = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.022, 16), mats.graphiteStructural)
  );
  recCollar.position.y = -0.010;
  satReceiver.add(recCollar);
  headEx.add(recCollar);

  const recWhiteBase = markDetail(
    new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 8, 20), mats.whiteMetallic)
  );
  recWhiteBase.rotation.x = Math.PI / 2;
  recWhiteBase.position.y = 0.002;
  satReceiver.add(recWhiteBase);
  headEx.add(recWhiteBase);

  const recBeaconOuter = markDetail(
    new THREE.Mesh(new THREE.SphereGeometry(0.036, 24, 18), mats.dishRimMat)
  );
  recBeaconOuter.position.y = 0.026;
  satReceiver.add(recBeaconOuter);
  headEx.add(recBeaconOuter);

  const recBeaconCore = markDetail(
    new THREE.Mesh(new THREE.SphereGeometry(0.024, 20, 16), mats.dishBeaconMat)
  );
  recBeaconCore.position.y = 0.026;
  satReceiver.add(recBeaconCore);
  headEx.add(recBeaconCore);

  const recBeaconHalo = createCharacterLedOrbHalo(0x00f6ff, 0.076, 0.44, 'echo_dish_beacon_halo');
  recBeaconHalo.position.y = 0.026;
  satReceiver.add(recBeaconHalo);
  headEx.add(recBeaconHalo);

  dishGroup.add(satReceiver);

  head.add(dishGroup);
  headEx.add(dishGroup);

  // ============================================================================
  // 2. TORSO, CHEST CORE, SEGMENTED ABDOMEN, PELVIS & REAR TRANSCEIVER PACK
  // ============================================================================
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const torsoEx = new Set<THREE.Object3D>();

  const spineGroup = new THREE.Group();
  spineGroup.name = 'Spine';
  const chestGroup = new THREE.Group();
  chestGroup.name = 'Chest';
  const pelvisGroup = new THREE.Group();
  pelvisGroup.name = 'Pelvis';
  torso.add(spineGroup, chestGroup, pelvisGroup);

  // Internal graphite torso core chassis & articulated waist spine column
  const innerChestChassis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.118, 0.210, 18),
    mats.graphiteStructural
  );
  innerChestChassis.scale.set(1.12, 1.0, 0.80);
  innerChestChassis.position.y = 0.042;
  spineGroup.add(innerChestChassis);

  const lowerWaistShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.104, 0.096, 0.115, 16),
    mats.graphiteStructural
  );
  lowerWaistShaft.scale.set(1.12, 1.0, 0.82);
  lowerWaistShaft.position.y = -0.072;
  spineGroup.add(lowerWaistShaft);

  // White Metallic Segmented Chest Carapace Plates + Collar + Subtle Amber Identification Tabs
  const upperCollarPlate = new THREE.Mesh(
    getCachedEchoBeveledPlate(
      'echo_chest_collar',
      [
        [-0.145, -0.032],
        [0.145, -0.032],
        [0.168, 0.038],
        [-0.168, 0.038],
      ],
      0.088,
      0.008,
      0.008,
      2
    ),
    mats.whiteMetallic
  );
  upperCollarPlate.position.set(0, 0.112, 0.038);
  upperCollarPlate.rotation.x = 0.18;
  chestGroup.add(upperCollarPlate);

  for (const s of [-1, 1]) {
    const chestFlank = new THREE.Mesh(
      getCachedEchoBeveledPlate(
        'echo_chest_flank',
        [
          [-0.010, -0.056],
          [0.092, -0.032],
          [0.110, 0.058],
          [0.002, 0.062],
        ],
        0.078,
        0.008,
        0.008,
        2,
        s < 0
      ),
      mats.whiteMetallic
    );
    chestFlank.position.set(s * 0.096, 0.058, 0.060);
    chestFlank.rotation.set(-0.08, s * 0.34, 0);
    chestGroup.add(chestFlank);

    // Subtle yellow identification bar on upper pectoral flank (matches reference!)
    const idBar = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.011, 0.014), mats.safetyAmber)
    );
    idBar.position.set(s * 0.114, 0.088, 0.096);
    idBar.rotation.set(-0.06, s * 0.38, -s * 0.12);
    chestGroup.add(idBar);
    torsoEx.add(idBar);

    // Diagonal glowing cyan lower-rib energy strip in recessed dark channel
    const ribChannel = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.022, 0.026), mats.cavityDark)
    );
    ribChannel.position.set(s * 0.078, -0.014, 0.084);
    ribChannel.rotation.set(0.10, -s * 0.34, s * 0.42);
    chestGroup.add(ribChannel);
    torsoEx.add(ribChannel);

    const ribCyanGlow = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.012, 0.014), mats.cyanEmissive)
    );
    ribCyanGlow.position.set(s * 0.078, -0.014, 0.094);
    ribCyanGlow.rotation.set(0.10, -s * 0.34, s * 0.42);
    chestGroup.add(ribCyanGlow);
    torsoEx.add(ribCyanGlow);

    const ribHotStrip = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.006, 0.010), mats.cyanHotCore)
    );
    ribHotStrip.position.set(s * 0.078, -0.014, 0.098);
    ribHotStrip.rotation.set(0.10, -s * 0.34, s * 0.42);
    chestGroup.add(ribHotStrip);
    torsoEx.add(ribHotStrip);

    const ribHalo = createCharacterLedDiscHalo(0x00eeff, 0.064, 0.32, `echo_rib_halo_${s}`);
    ribHalo.position.set(s * 0.078, -0.014, 0.104);
    ribHalo.rotation.set(0.10, -s * 0.34, s * 0.42);
    chestGroup.add(ribHalo);
    torsoEx.add(ribHalo);
  }

  // Multi-Layered Circular Cyan Chest Energy Core (5 concentric components + translucent crystal dome)
  const chestCoreGroup = new THREE.Group();
  chestCoreGroup.position.set(0, 0.064, 0.114);

  const coreBaseHousing = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.068, 0.034, 32), mats.graphiteStructural)
  );
  coreBaseHousing.rotation.x = Math.PI / 2;
  chestCoreGroup.add(coreBaseHousing);
  torsoEx.add(coreBaseHousing);

  const coreWhiteRing = markDetail(
    new THREE.Mesh(
      getCachedEchoRing('echo_chest_core_white', 0.044, 0.064, 0.018, 0.004, 40),
      mats.whiteMetallic
    )
  );
  coreWhiteRing.position.z = 0.014;
  chestCoreGroup.add(coreWhiteRing);
  torsoEx.add(coreWhiteRing);

  const coreBlueRing = markDetail(
    new THREE.Mesh(
      getCachedEchoRing('echo_chest_core_blue', 0.036, 0.048, 0.014, 0.003, 36),
      mats.bluePrimary
    )
  );
  coreBlueRing.position.z = 0.020;
  chestCoreGroup.add(coreBlueRing);
  torsoEx.add(coreBlueRing);

  const coreInnerDark = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.010, 32), mats.cavityDark)
  );
  coreInnerDark.rotation.x = Math.PI / 2;
  coreInnerDark.position.z = 0.019;
  chestCoreGroup.add(coreInnerDark);
  torsoEx.add(coreInnerDark);

  const coreCyanEmitter = markDetail(
    new THREE.Mesh(new THREE.SphereGeometry(0.031, 24, 18), mats.cyanCrystalCore)
  );
  coreCyanEmitter.scale.set(1, 1, 0.56);
  coreCyanEmitter.position.z = 0.023;
  chestCoreGroup.add(coreCyanEmitter);
  torsoEx.add(coreCyanEmitter);

  const coreHotSpot = markDetail(
    new THREE.Mesh(new THREE.SphereGeometry(0.019, 18, 14), mats.cyanHotCore)
  );
  coreHotSpot.scale.set(1, 1, 0.55);
  coreHotSpot.position.z = 0.029;
  chestCoreGroup.add(coreHotSpot);
  torsoEx.add(coreHotSpot);

  const coreLens = markDetail(
    new THREE.Mesh(new THREE.SphereGeometry(0.036, 24, 18), mats.cyanCrystalOuter)
  );
  coreLens.scale.set(1, 1, 0.50);
  coreLens.position.z = 0.026;
  chestCoreGroup.add(coreLens);
  torsoEx.add(coreLens);

  const chestCoreHalo = createCharacterLedOrbHalo(0x00f2ff, 0.094, 0.46, 'echo_chest_core_halo');
  chestCoreHalo.position.z = 0.030;
  chestCoreGroup.add(chestCoreHalo);
  torsoEx.add(chestCoreHalo);

  chestGroup.add(chestCoreGroup);

  // Segmented Abdominal White & Blue Armor Plates
  for (let row = 0; row < 2; row++) {
    const abY = -0.028 - row * 0.036;
    const abPlate = markDetail(
      new THREE.Mesh(
        getCachedEchoBeveledPlate(
          `echo_ab_plate_${row}`,
          [
            [-0.044 + row * 0.006, -0.013],
            [0.044 - row * 0.006, -0.013],
            [0.052 - row * 0.006, 0.013],
            [-0.052 + row * 0.006, 0.013],
          ],
          0.030,
          0.004,
          0.004,
          1
        ),
        mats.whiteMetallic
      )
    );
    abPlate.position.set(0, abY, 0.095);
    chestGroup.add(abPlate);
    torsoEx.add(abPlate);
  }

  // Waist / Pelvis Armor: Front Angular Blue Codpiece + White Side Hip Shields with Cyan Pods
  const waistBeltBand = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.116, 0.112, 0.034, 18), mats.whiteMetallic)
  );
  waistBeltBand.scale.set(1.14, 1.0, 0.84);
  waistBeltBand.position.set(0, -0.104, 0.004);
  pelvisGroup.add(waistBeltBand);
  torsoEx.add(waistBeltBand);

  const frontCodpiece = new THREE.Mesh(
    getCachedEchoBeveledPlate(
      'echo_pelvis_codpiece',
      [
        [-0.036, -0.052],
        [0.036, -0.052],
        [0.052, 0.032],
        [-0.052, 0.032],
      ],
      0.042,
      0.006,
      0.006,
      2
    ),
    mats.bluePrimary
  );
  frontCodpiece.position.set(0, -0.132, 0.092);
  pelvisGroup.add(frontCodpiece);

  const codpieceLowerTrim = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.026), mats.blueSecondary)
  );
  codpieceLowerTrim.position.set(0, -0.168, 0.088);
  pelvisGroup.add(codpieceLowerTrim);
  torsoEx.add(codpieceLowerTrim);

  for (const s of [-1, 1]) {
    const hipShield = new THREE.Mesh(
      getCachedEchoBeveledPlate(
        'echo_hip_shield',
        [
          [-0.056, -0.054],
          [0.052, -0.044],
          [0.062, 0.036],
          [-0.044, 0.042],
        ],
        0.028,
        0.006,
        0.006,
        2,
        s < 0
      ),
      mats.whiteMetallic
    );
    hipShield.position.set(s * 0.146, -0.124, 0.018);
    hipShield.rotation.set(0.06, s * 1.18, s * 0.24);
    pelvisGroup.add(hipShield);

    // Blue top bevel border + recessed cyan indicator on each hip shield
    const hipBlueBorder = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.020, 0.028), mats.bluePrimary)
    );
    hipBlueBorder.position.set(s * 0.144, -0.096, 0.026);
    hipBlueBorder.rotation.set(0.06, s * 1.18, s * 0.24);
    pelvisGroup.add(hipBlueBorder);
    torsoEx.add(hipBlueBorder);

    const hipCyanPocket = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.024, 0.012), mats.cyanEmissive)
    );
    hipCyanPocket.position.set(s * 0.162, -0.130, 0.028);
    hipCyanPocket.rotation.set(0.06, s * 1.18, s * 0.24);
    pelvisGroup.add(hipCyanPocket);
    torsoEx.add(hipCyanPocket);

    const hipCyanHalo = createCharacterLedDiscHalo(0x00eeff, 0.044, 0.28, `echo_hip_halo_${s}`);
    hipCyanHalo.position.set(s * 0.169, -0.130, 0.030);
    hipCyanHalo.rotation.set(0.06, s * 1.18, s * 0.24);
    pelvisGroup.add(hipCyanHalo);
    torsoEx.add(hipCyanHalo);
  }

  // Rear Torso Armor + Asymmetric Compact Transmission Module + Curved Cyan Cable
  const backCarapace = new THREE.Mesh(
    getCachedEchoBeveledPlate(
      'echo_back_armor',
      [
        [-0.095, -0.060],
        [0.095, -0.060],
        [0.142, 0.092],
        [-0.142, 0.092],
      ],
      0.044,
      0.008,
      0.008,
      2
    ),
    mats.blueSecondary
  );
  backCarapace.position.set(0, 0.042, -0.092);
  torso.add(backCarapace);

  // Rear Transmission Equipment Module (prominently visible behind Echo's right shoulder, matching reference!)
  const rearModule = new THREE.Group();
  rearModule.name = 'RearTransmissionModule';

  const packChassis = markDetail(
    new THREE.Mesh(
      getCachedEchoBeveledPlate(
        'echo_transceiver_body',
        [
          [-0.070, -0.105],
          [0.070, -0.105],
          [0.078, 0.095],
          [-0.078, 0.095],
        ],
        0.096,
        0.009,
        0.009,
        2
      ),
      mats.whiteMetallic
    )
  );
  packChassis.position.set(-0.190, 0.044, -0.168);
  packChassis.rotation.y = 0.16;
  rearModule.add(packChassis);
  torsoEx.add(packChassis);

  const packBlueFace = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.158, 0.028), mats.bluePrimary)
  );
  packBlueFace.position.set(-0.198, 0.038, -0.222);
  packBlueFace.rotation.y = 0.16;
  rearModule.add(packBlueFace);
  torsoEx.add(packBlueFace);

  // Yellow top safety latch visible over Echo's right shoulder in reference
  const packYellowClip = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.026, 0.042), mats.safetyAmber)
  );
  packYellowClip.position.set(-0.208, 0.124, -0.155);
  packYellowClip.rotation.set(-0.10, 0.16, 0.14);
  rearModule.add(packYellowClip);
  torsoEx.add(packYellowClip);

  // Upper & lower glowing cyan transceiver window bays on pack outer flank & back
  const sideGlowUpper = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.036, 0.046), mats.cyanEmissive)
  );
  sideGlowUpper.position.set(-0.258, 0.078, -0.156);
  sideGlowUpper.rotation.y = 0.16;
  rearModule.add(sideGlowUpper);
  torsoEx.add(sideGlowUpper);

  const sideGlowUpperHalo = createCharacterLedDiscHalo(0x00eeff, 0.046, 0.34, 'echo_pack_upper_halo');
  sideGlowUpperHalo.position.set(-0.271, 0.078, -0.156);
  sideGlowUpperHalo.rotation.y = Math.PI / 2 + 0.16;
  rearModule.add(sideGlowUpperHalo);
  torsoEx.add(sideGlowUpperHalo);

  const sideGlowLower = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.056, 0.050), mats.cyanEmissive)
  );
  sideGlowLower.position.set(-0.260, 0.006, -0.156);
  sideGlowLower.rotation.y = 0.16;
  rearModule.add(sideGlowLower);
  torsoEx.add(sideGlowLower);

  const sideGlowLowerHalo = createCharacterLedDiscHalo(0x00eeff, 0.056, 0.36, 'echo_pack_lower_halo');
  sideGlowLowerHalo.position.set(-0.274, 0.006, -0.156);
  sideGlowLowerHalo.rotation.y = Math.PI / 2 + 0.16;
  rearModule.add(sideGlowLowerHalo);
  torsoEx.add(sideGlowLowerHalo);

  const rearGlowBar = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.026, 0.016), mats.cyanHotCore)
  );
  rearGlowBar.position.set(-0.200, 0.072, -0.238);
  rearGlowBar.rotation.y = 0.16;
  rearModule.add(rearGlowBar);
  torsoEx.add(rearGlowBar);

  const rearGlowHalo = createCharacterLedDiscHalo(0x00f4ff, 0.058, 0.38, 'echo_pack_rear_halo');
  rearGlowHalo.position.set(-0.201, 0.072, -0.248);
  rearGlowHalo.rotation.y = 0.16;
  rearModule.add(rearGlowHalo);
  torsoEx.add(rearGlowHalo);

  // Graphite top connector socket + Curved 3D Cyan Transmission Conduit Cable
  const cableSocket = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.028, 16), mats.graphiteStructural)
  );
  cableSocket.position.set(-0.205, 0.150, -0.172);
  rearModule.add(cableSocket);
  torsoEx.add(cableSocket);

  const cableMesh = markDetail(
    new THREE.Mesh(
      getCachedEchoTransmissionCable('echo_transmission_cable'),
      mats.cableMat
    ),
    'echoTransmissionCable'
  );
  rearModule.add(cableMesh);
  torsoEx.add(cableMesh);

  const cableMidHalo = createCharacterLedOrbHalo(0x00dfff, 0.048, 0.24, 'echo_cable_mid_halo');
  cableMidHalo.position.set(-0.345, 0.348, -0.148);
  rearModule.add(cableMidHalo);
  torsoEx.add(cableMidHalo);

  // Compact secondary cooling vent pod on opposite rear back (+X) for balanced rear silhouette
  const auxPod = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.118, 0.046), mats.whiteMetallic)
  );
  auxPod.position.set(0.096, 0.042, -0.128);
  rearModule.add(auxPod);
  torsoEx.add(auxPod);

  const auxGlow = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.068, 0.012), mats.cyanEmissive)
  );
  auxGlow.position.set(0.096, 0.042, -0.152);
  rearModule.add(auxGlow);
  torsoEx.add(auxGlow);

  const auxGlowHalo = createCharacterLedDiscHalo(0x00eeff, 0.056, 0.34, 'echo_aux_pod_halo');
  auxGlowHalo.position.set(0.096, 0.042, -0.160);
  rearModule.add(auxGlowHalo);
  torsoEx.add(auxGlowHalo);

  // Lower back belt stabilizer + twin mini vents
  const rearBeltPod = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.048, 0.048), mats.bluePrimary)
  );
  rearBeltPod.position.set(0, -0.112, -0.112);
  rearModule.add(rearBeltPod);
  torsoEx.add(rearBeltPod);

  torso.add(rearModule);

  // ============================================================================
  // 3. SEGMENTED ARMS, BLUE/WHITE PAULDRONS WITH 3D WAVE SYMBOLS & FISTS
  // ============================================================================
  const pauldronShellGeom = getCachedEchoPauldronShell(
    'echo_pauldron_dome',
    0.104,
    0.096,
    0.104,
    0.016,
    0.16,
    Math.PI * 0.5
  );

  const buildEchoArm = (side: 'left' | 'right'): LimbAssembly => {
    const arm = new THREE.Group();
    arm.name = side === 'left' ? 'leftArm' : 'rightArm';
    const sign = side === 'left' ? -1 : 1;
    arm.position.set(sign * BASE_ARM_X, BASE_ARM_Y, 0);
    const ex = new Set<THREE.Object3D>();
    const ix = -sign * 0.032;

    const shoulderGroup = new THREE.Group();
    shoulderGroup.name = side === 'left' ? 'LeftShoulder' : 'RightShoulder';
    arm.add(shoulderGroup);

    // Inner graphite shoulder ball joint
    const shoulderJoint = markDetail(
      new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), mats.graphiteStructural)
    );
    shoulderJoint.position.set(ix, -0.004, 0);
    shoulderGroup.add(shoulderJoint);
    ex.add(shoulderJoint);

    // Sculpted Blue & White Pauldron with Integrated 3D Electromagnetic Wave Symbol
    const pauldron = new THREE.Group();
    pauldron.position.set(ix + sign * 0.006, 0.018, 0);
    pauldron.rotation.z = -sign * 0.16;

    const blueDome = new THREE.Mesh(pauldronShellGeom, mats.bluePrimary);
    pauldron.add(blueDome);

    // White beveled perimeter collar rim
    const whiteRim = markDetail(
      new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.013, 10, 26), mats.whiteMetallic)
    );
    whiteRim.rotation.x = Math.PI / 2;
    whiteRim.position.y = 0.012;
    pauldron.add(whiteRim);
    ex.add(whiteRim);

    // Outer white armor wing flange + glowing cyan under-pauldron vent
    const outerWing = markDetail(
      new THREE.Mesh(
        getCachedEchoBeveledPlate(
          'echo_pauldron_wing',
          [
            [-0.044, -0.018],
            [0.044, -0.018],
            [0.036, 0.032],
            [-0.036, 0.032],
          ],
          0.026,
          0.005,
          0.005,
          2
        ),
        mats.whiteMetallic
      )
    );
    outerWing.position.set(sign * 0.106, -0.006, 0);
    outerWing.rotation.set(0, sign * Math.PI * 0.5, -sign * 0.25);
    pauldron.add(outerWing);
    ex.add(outerWing);

    const underCyanVent = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.020, 0.068), mats.cyanEmissive)
    );
    underCyanVent.position.set(sign * 0.072, -0.016, 0.014);
    underCyanVent.rotation.z = -sign * 0.22;
    pauldron.add(underCyanVent);
    ex.add(underCyanVent);

    const underVentHalo = createCharacterLedOrbHalo(0x00eeff, 0.054, 0.34, `echo_pauldron_under_halo_${side}`);
    underVentHalo.position.set(sign * 0.082, -0.018, 0.014);
    pauldron.add(underVentHalo);
    ex.add(underVentHalo);

    // 3D Electromagnetic Waveform Oscillation Symbol conforming to outer dome surface!
    const waveMesh = markDetail(
      new THREE.Mesh(
        getCachedEchoShoulderWave(
          `echo_pauldron_wave_${side}`,
          0.121,
          0.113,
          0.117,
          sign
        ),
        mats.waveEmblemMat
      )
    );
    pauldron.add(waveMesh);
    ex.add(waveMesh);

    const waveHalo = createCharacterLedOrbHalo(0x00eeff, 0.064, 0.26, `echo_pauldron_wave_halo_${side}`);
    waveHalo.position.set(sign * 0.088, 0.060, 0.030);
    pauldron.add(waveHalo);
    ex.add(waveHalo);

    shoulderGroup.add(pauldron);

    // Upper Arm (graphite piston + side guard)
    const upperArmGroup = new THREE.Group();
    upperArmGroup.name = side === 'left' ? 'LeftUpperArm' : 'RightUpperArm';
    const upperShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.036, 0.088, 14),
      mats.graphiteStructural
    );
    upperShaft.position.set(ix, -0.072, 0);
    upperArmGroup.add(upperShaft);

    // Rotary circular elbow joint drum & silver cap
    const elbowDrum = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.076, 14), mats.graphiteStructural)
    );
    elbowDrum.rotation.z = Math.PI / 2;
    elbowDrum.position.set(ix, -0.118, 0);
    upperArmGroup.add(elbowDrum);
    ex.add(elbowDrum);

    const elbowCap = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.084, 12), mats.silverMetallic)
    );
    elbowCap.rotation.z = Math.PI / 2;
    elbowCap.position.set(ix, -0.118, 0);
    upperArmGroup.add(elbowCap);
    ex.add(elbowCap);
    arm.add(upperArmGroup);

    // Robust Segmented Forearm (White Sleeve + Blue Outer Guard + Recessed Cyan Indicator)
    const lowerArmGroup = new THREE.Group();
    lowerArmGroup.name = side === 'left' ? 'LeftLowerArm' : 'RightLowerArm';
    lowerArmGroup.position.set(ix, -0.198, 0);

    const upperSleeveTrim = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.026, 16), mats.whiteMetallic)
    );
    upperSleeveTrim.position.y = 0.048;
    lowerArmGroup.add(upperSleeveTrim);
    ex.add(upperSleeveTrim);

    const mainSleeve = new THREE.Mesh(
      getCachedEchoLathe(
        'echo_forearm_sleeve',
        [
          [0.01, -0.056],
          [0.072, -0.056],
          [0.078, -0.006],
          [0.066, 0.042],
          [0.01, 0.042],
        ],
        20
      ),
      mats.whiteMetallic
    );
    lowerArmGroup.add(mainSleeve);

    // Angled blue armored outer forearm cuff + dark recessed pocket + glowing cyan bar
    const blueOuterGuard = markDetail(
      new THREE.Mesh(
        getCachedEchoBeveledPlate(
          'echo_forearm_blue_guard',
          [
            [-0.044, -0.042],
            [0.044, -0.042],
            [0.050, 0.036],
            [-0.050, 0.036],
          ],
          0.026,
          0.005,
          0.005,
          2
        ),
        mats.bluePrimary
      )
    );
    blueOuterGuard.position.set(sign * 0.068, 0.004, 0);
    blueOuterGuard.rotation.y = sign * Math.PI * 0.5;
    lowerArmGroup.add(blueOuterGuard);
    ex.add(blueOuterGuard);

    const forearmDarkPocket = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.028, 0.056), mats.cavityDark)
    );
    forearmDarkPocket.position.set(sign * 0.078, -0.022, 0.010);
    lowerArmGroup.add(forearmDarkPocket);
    ex.add(forearmDarkPocket);

    const forearmCyanGlow = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, 0.046), mats.cyanEmissive)
    );
    forearmCyanGlow.position.set(sign * 0.082, -0.022, 0.010);
    lowerArmGroup.add(forearmCyanGlow);
    ex.add(forearmCyanGlow);

    const forearmHotCore = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.010, 0.034), mats.cyanHotCore)
    );
    forearmHotCore.position.set(sign * 0.085, -0.022, 0.010);
    lowerArmGroup.add(forearmHotCore);
    ex.add(forearmHotCore);

    const forearmHalo = createCharacterLedDiscHalo(0x00eeff, 0.048, 0.34, `echo_forearm_halo_${side}`);
    forearmHalo.position.set(sign * 0.091, -0.022, 0.010);
    forearmHalo.rotation.y = (sign * Math.PI) / 2;
    lowerArmGroup.add(forearmHalo);
    ex.add(forearmHalo);

    const wristRing = markDetail(
      new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.010, 8, 22), mats.blueSecondary)
    );
    wristRing.rotation.x = Math.PI / 2;
    wristRing.position.y = -0.058;
    lowerArmGroup.add(wristRing);
    ex.add(wristRing);

    arm.add(lowerArmGroup);

    // Compact Graphite 5-Finger Articulated Fist with White Dorsal Guard
    const fist = createArticulatedFist(
      {
        chassis: mats.graphiteStructural,
        darkMetal: mats.cavityDark,
        secondary: mats.graphiteStructural,
        chrome: mats.silverMetallic,
        primary: mats.whiteMetallic,
      } as any,
      sign,
      mats.whiteMetallic,
      0.92
    );
    fist.name = side === 'left' ? 'LeftHand' : 'RightHand';
    fist.position.set(ix, -0.304, 0);
    arm.add(fist);

    return { group: arm, exclude: ex };
  };

  // ============================================================================
  // 4. SEGMENTED LEGS, LUMINOUS CYAN KNEES & WIDE ENERGY BOOTS (SOLE Y = -0.340)
  // ============================================================================
  const buildEchoLeg = (side: 'left' | 'right'): LimbAssembly => {
    const leg = new THREE.Group();
    leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
    const sign = side === 'left' ? -1 : 1;
    leg.position.set(sign * BASE_LEG_X, BASE_LEG_Y, 0);
    const ex = new Set<THREE.Object3D>();

    const thighGroup = new THREE.Group();
    thighGroup.name = side === 'left' ? 'LeftThigh' : 'RightThigh';
    const kneeGroup = new THREE.Group();
    kneeGroup.name = side === 'left' ? 'LeftKnee' : 'RightKnee';
    const lowerLegGroup = new THREE.Group();
    lowerLegGroup.name = side === 'left' ? 'LeftLowerLeg' : 'RightLowerLeg';
    const footGroup = new THREE.Group();
    footGroup.name = side === 'left' ? 'LeftFoot' : 'RightFoot';
    leg.add(thighGroup, kneeGroup, lowerLegGroup, footGroup);

    // Hip Ball Joint & Segmented White/Blue Thigh Armor
    const hipBall = markDetail(
      new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), mats.graphiteStructural)
    );
    thighGroup.add(hipBall);
    ex.add(hipBall);

    const thighShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.050, 0.095, 16),
      mats.whiteMetallic
    );
    thighShaft.position.y = -0.048;
    thighGroup.add(thighShaft);

    const thighSideBlue = markDetail(
      new THREE.Mesh(
        getCachedEchoBeveledPlate(
          'echo_thigh_blue',
          [
            [-0.026, -0.040],
            [0.026, -0.040],
            [0.032, 0.038],
            [-0.032, 0.038],
          ],
          0.024,
          0.005,
          0.005,
          2
        ),
        mats.bluePrimary
      )
    );
    thighSideBlue.position.set(sign * 0.044, -0.048, 0);
    thighSideBlue.rotation.y = sign * Math.PI * 0.5;
    thighGroup.add(thighSideBlue);
    ex.add(thighSideBlue);

    // Rotary Knee Joint Drum + Axle + Recessed Luminous Cyan Knee Indicator
    const kneeDrum = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.090, 14), mats.graphiteStructural)
    );
    kneeDrum.rotation.z = Math.PI / 2;
    kneeDrum.position.set(0, -0.106, 0);
    kneeGroup.add(kneeDrum);
    ex.add(kneeDrum);

    const kneeAxle = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.098, 12), mats.silverMetallic)
    );
    kneeAxle.rotation.z = Math.PI / 2;
    kneeAxle.position.set(0, -0.106, 0);
    kneeGroup.add(kneeAxle);
    ex.add(kneeAxle);

    const kneeBezel = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.066, 0.032), mats.blueSecondary)
    );
    kneeBezel.position.set(0, -0.104, 0.046);
    kneeBezel.rotation.x = -0.12;
    kneeGroup.add(kneeBezel);
    ex.add(kneeBezel);

    const kneeCyanGlow = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.048, 0.014), mats.cyanEmissive)
    );
    kneeCyanGlow.position.set(0, -0.104, 0.060);
    kneeCyanGlow.rotation.x = -0.12;
    kneeGroup.add(kneeCyanGlow);
    ex.add(kneeCyanGlow);

    const kneeHotCore = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.032, 0.010), mats.cyanHotCore)
    );
    kneeHotCore.position.set(0, -0.104, 0.064);
    kneeHotCore.rotation.x = -0.12;
    kneeGroup.add(kneeHotCore);
    ex.add(kneeHotCore);

    const kneeHalo = createCharacterLedDiscHalo(0x00eeff, 0.056, 0.38, `echo_knee_halo_${side}`);
    kneeHalo.position.set(0, -0.104, 0.070);
    kneeHalo.rotation.x = -0.12;
    kneeGroup.add(kneeHalo);
    ex.add(kneeHalo);

    // Elongated Lower Leg Shin Armor (White Primary + Curved Blue Side Plates + Yellow Ankle Tab)
    const shinWhite = new THREE.Mesh(
      getCachedEchoLathe(
        'echo_shin_armor',
        [
          [0.01, -0.072],
          [0.088, -0.072],
          [0.082, 0.025],
          [0.068, 0.062],
          [0.01, 0.062],
        ],
        20
      ),
      mats.whiteMetallic
    );
    shinWhite.position.set(0, -0.194, 0.004);
    lowerLegGroup.add(shinWhite);

    const shinFrontArmor = markDetail(
      new THREE.Mesh(
        getCachedEchoBeveledPlate(
          'echo_shin_front',
          [
            [-0.048, -0.064],
            [0.048, -0.064],
            [0.040, 0.056],
            [-0.040, 0.056],
          ],
          0.028,
          0.006,
          0.006,
          2
        ),
        mats.whiteMetallic
      )
    );
    shinFrontArmor.position.set(0, -0.194, 0.068);
    lowerLegGroup.add(shinFrontArmor);
    ex.add(shinFrontArmor);

    const calfBluePlate = markDetail(
      new THREE.Mesh(
        getCachedEchoBeveledPlate(
          'echo_shin_side_blue',
          [
            [-0.044, -0.056],
            [0.044, -0.056],
            [0.036, 0.044],
            [-0.036, 0.044],
          ],
          0.028,
          0.006,
          0.006,
          2
        ),
        mats.bluePrimary
      )
    );
    calfBluePlate.position.set(sign * 0.078, -0.192, -0.006);
    calfBluePlate.rotation.y = sign * Math.PI * 0.5;
    lowerLegGroup.add(calfBluePlate);
    ex.add(calfBluePlate);

    // Subtle yellow safety identification tab on outer ankle notch (matches reference!)
    const ankleYellowTab = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.024, 0.044), mats.safetyAmber)
    );
    ankleYellowTab.position.set(sign * 0.084, -0.240, 0.026);
    ankleYellowTab.rotation.z = -sign * 0.14;
    lowerLegGroup.add(ankleYellowTab);
    ex.add(ankleYellowTab);

    // Wide Robust Grounded Boots (Sole bottom strictly at local y = -0.340!)
    const soleBase = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.186, 0.028, 0.278), mats.graphiteStructural)
    );
    soleBase.position.set(0, -0.326, 0.044); // bottom = -0.326 - 0.014 = -0.340
    footGroup.add(soleBase);
    ex.add(soleBase);

    const midsoleBlue = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.178, 0.024, 0.252), mats.blueSecondary)
    );
    midsoleBlue.position.set(0, -0.302, 0.038);
    footGroup.add(midsoleBlue);
    ex.add(midsoleBlue);

    // Blue top instep bridge with 3 horizontal luminous cyan slit lights
    const instepBlue = markDetail(
      new THREE.Mesh(
        getCachedEchoBeveledPlate(
          'echo_boot_instep',
          [
            [-0.078, -0.020],
            [0.078, -0.020],
            [0.064, 0.030],
            [-0.064, 0.030],
          ],
          0.148,
          0.007,
          0.007,
          2
        ),
        mats.bluePrimary
      )
    );
    instepBlue.position.set(0, -0.272, 0.022);
    footGroup.add(instepBlue);
    ex.add(instepBlue);

    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const slitGlow = markDetail(
        new THREE.Mesh(new THREE.BoxGeometry(0.064 - sIdx * 0.008, 0.007, 0.016), mats.cyanEmissive)
      );
      slitGlow.position.set(0, -0.248 - sIdx * 0.008, 0.056 + sIdx * 0.022);
      slitGlow.rotation.x = 0.28;
      footGroup.add(slitGlow);
      ex.add(slitGlow);
    }

    const instepHalo = createCharacterLedDiscHalo(0x00eeff, 0.058, 0.32, `echo_instep_halo_${side}`);
    instepHalo.position.set(0, -0.254, 0.080);
    instepHalo.rotation.x = -Math.PI * 0.36;
    footGroup.add(instepHalo);
    ex.add(instepHalo);

    // White metallic rounded toe hood framing deep front cyan energy emitter
    const toeHoodWhite = markDetail(
      new THREE.Mesh(
        getCachedEchoBeveledPlate(
          'echo_boot_toe_white',
          [
            [-0.082, -0.018],
            [0.082, -0.018],
            [0.064, 0.028],
            [-0.064, 0.028],
          ],
          0.084,
          0.007,
          0.007,
          2
        ),
        mats.whiteMetallic
      )
    );
    toeHoodWhite.position.set(0, -0.276, 0.132);
    toeHoodWhite.rotation.x = 0.22;
    footGroup.add(toeHoodWhite);
    ex.add(toeHoodWhite);

    for (const bumperSign of [-1, 1]) {
      const sideCheek = markDetail(
        new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.034, 0.056), mats.whiteMetallic)
      );
      sideCheek.position.set(bumperSign * 0.075, -0.308, 0.152);
      footGroup.add(sideCheek);
      ex.add(sideCheek);
    }

    // Deep dark bezel + horizontal luminous cyan front thruster module
    const toeCavity = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.028, 0.032), mats.cavityDark)
    );
    toeCavity.position.set(0, -0.305, 0.164);
    footGroup.add(toeCavity);
    ex.add(toeCavity);

    const toeCyanEmitter = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.020, 0.018), mats.cyanEmissive)
    );
    toeCyanEmitter.position.set(0, -0.305, 0.177);
    footGroup.add(toeCyanEmitter);
    ex.add(toeCyanEmitter);

    const toeHotCore = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.010, 0.010), mats.cyanHotCore)
    );
    toeHotCore.position.set(0, -0.305, 0.183);
    footGroup.add(toeHotCore);
    ex.add(toeHotCore);

    const toeHalo = createCharacterLedDiscHalo(0x00eeff, 0.105, 0.44, `echo_toe_halo_${side}`);
    toeHalo.position.set(0, -0.305, 0.190);
    footGroup.add(toeHalo);
    ex.add(toeHalo);

    // Circular ankle pivot pod + glowing cyan rim dot + rear heel thruster vent
    const anklePod = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.022, 24), mats.graphiteStructural)
    );
    anklePod.rotation.z = Math.PI / 2;
    anklePod.position.set(sign * 0.086, -0.284, -0.004);
    footGroup.add(anklePod);
    ex.add(anklePod);

    const anklePodCore = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.026, 20), mats.cyanEmissive)
    );
    anklePodCore.rotation.z = Math.PI / 2;
    anklePodCore.position.set(sign * 0.087, -0.284, -0.004);
    footGroup.add(anklePodCore);
    ex.add(anklePodCore);

    const ankleHalo = createCharacterLedDiscHalo(0x00eeff, 0.038, 0.30, `echo_ankle_halo_${side}`);
    ankleHalo.position.set(sign * 0.102, -0.284, -0.004);
    ankleHalo.rotation.y = (sign * Math.PI) / 2;
    footGroup.add(ankleHalo);
    ex.add(ankleHalo);

    const heelCap = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.034, 0.038), mats.whiteMetallic)
    );
    heelCap.position.set(0, -0.296, -0.072);
    footGroup.add(heelCap);
    ex.add(heelCap);

    const heelGlow = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.012, 0.012), mats.cyanEmissive)
    );
    heelGlow.position.set(0, -0.298, -0.092);
    footGroup.add(heelGlow);
    ex.add(heelGlow);

    const heelHalo = createCharacterLedDiscHalo(0x00eeff, 0.056, 0.30, `echo_heel_halo_${side}`);
    heelHalo.position.set(0, -0.298, -0.101);
    footGroup.add(heelHalo);
    ex.add(heelHalo);

    return { group: leg, exclude: ex };
  };

  // ============================================================================
  // 5. ECO EXPLOSIVO VISUAL WAVE PROPAGATION RING (hidden when idle)
  // ============================================================================
  const sonarWaveGroup = new THREE.Group();
  sonarWaveGroup.name = 'echoSonarWaveGroup';
  sonarWaveGroup.visible = false;

  const sonarGroundRing = markDetail(
    new THREE.Mesh(new THREE.RingGeometry(0.38, 0.48, 36), mats.sonarRingMat),
    'echoSonarGroundRing'
  );
  sonarGroundRing.rotation.x = -Math.PI / 2;
  sonarGroundRing.position.y = 0.032;
  sonarWaveGroup.add(sonarGroundRing);

  const sonarChestWave = markDetail(
    new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.012, 8, 32), mats.sonarRingMat),
    'echoSonarChestWave'
  );
  sonarChestWave.position.set(0, BASE_TORSO_Y + 0.06, 0.12);
  sonarWaveGroup.add(sonarChestWave);

  root.userData.echoEnergyMats = {
    cyanEmissive: mats.cyanEmissive,
    cyanHotCore: mats.cyanHotCore,
    cyanCrystalCore: mats.cyanCrystalCore,
    cyanCrystalOuter: mats.cyanCrystalOuter,
    dishRimMat: mats.dishRimMat,
    dishBeaconMat: mats.dishBeaconMat,
    cableMat: mats.cableMat,
    waveEmblemMat: mats.waveEmblemMat,
    sonarRingMat: mats.sonarRingMat,
  } satisfies EchoEnergyMaterials;

  return finalizeCharacterModel(
    root,
    'echo',
    [
      { group: torso, exclude: torsoEx },
      { group: head, exclude: headEx },
      buildEchoArm('left'),
      buildEchoArm('right'),
      buildEchoLeg('left'),
      buildEchoLeg('right'),
    ],
    [sonarWaveGroup]
  );
}
