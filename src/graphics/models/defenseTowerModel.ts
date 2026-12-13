/**
 * MechaBombers - 3D Arcane Bastion Trophy Tower & Team Shield Model (Defensive Mode)
 * Sculpted architectural monument featuring a stepped basalt/walnut octagonal bastion plinth,
 * beveled flying buttresses with glowing team rune inlays, turned metallic chalice bowl with
 * fluted gothic ribs & forged scroll handles, dual gyroscopic halo rings cradling a multi-layered
 * physical arcane crystal core, an ornate riveted golden mega-bomb crown, and a smooth team magic shield.
 */

import * as THREE from 'three';
import { TeamId } from '../../game/deathmatch/types';
import { createStylizedMaterial } from '../stylizedLighting';
import { createMagicShieldMaterials } from '../shaders/magicShieldShader';
import { attachInvertedHullOutline } from '../outlineUtils';

// ---------------------------------------------------------------------------
// Shared Cached Sculpted Geometries (userData.isSharedCache = true)
// ---------------------------------------------------------------------------

// 1. Stepped Octagonal Bastion Plinth (Lathe with 8 radial segments, flush at y = 0)
const plinthLathePoints = [
  new THREE.Vector2(0.0, 0.0),
  new THREE.Vector2(0.86, 0.0),
  new THREE.Vector2(0.86, 0.085),
  new THREE.Vector2(0.77, 0.135),
  new THREE.Vector2(0.75, 0.235),
  new THREE.Vector2(0.64, 0.305),
  new THREE.Vector2(0.58, 0.375),
  new THREE.Vector2(0.0, 0.375),
];
const towerPlinthGeom = new THREE.LatheGeometry(plinthLathePoints, 8);
towerPlinthGeom.userData.isSharedCache = true;

// 2. Sculpted Swept Flying Buttress Fin (Extruded with crisp bevels)
const buttressShape = new THREE.Shape();
buttressShape.moveTo(0.0, 0.0);
buttressShape.lineTo(0.32, 0.0);
buttressShape.lineTo(0.28, 0.14);
buttressShape.quadraticCurveTo(0.18, 0.34, 0.05, 0.44);
buttressShape.lineTo(0.0, 0.44);
buttressShape.closePath();
const towerButtressGeom = new THREE.ExtrudeGeometry(buttressShape, {
  depth: 0.11,
  bevelEnabled: true,
  bevelSegments: 2,
  steps: 1,
  bevelSize: 0.018,
  bevelThickness: 0.018,
});
towerButtressGeom.translate(0, 0, -0.055);
towerButtressGeom.userData.isSharedCache = true;

// 3. Turned Royal Trophy Stem & Fluted Arcane Chalice Cup (Lathe 24 segments)
const chaliceLathePoints = [
  new THREE.Vector2(0.0, 0.37),
  new THREE.Vector2(0.41, 0.37),
  new THREE.Vector2(0.38, 0.42),
  new THREE.Vector2(0.21, 0.46),
  new THREE.Vector2(0.165, 0.53),
  new THREE.Vector2(0.255, 0.585),
  new THREE.Vector2(0.175, 0.64),
  new THREE.Vector2(0.21, 0.72),
  new THREE.Vector2(0.36, 0.86),
  new THREE.Vector2(0.475, 0.96),
  new THREE.Vector2(0.485, 1.01),
  new THREE.Vector2(0.415, 1.025),
  new THREE.Vector2(0.33, 0.92),
  new THREE.Vector2(0.17, 0.80),
  new THREE.Vector2(0.0, 0.78),
];
const towerChaliceGeom = new THREE.LatheGeometry(chaliceLathePoints, 24);
towerChaliceGeom.userData.isSharedCache = true;

// 4. Curved Chalice Crown Rib Prong
const ribProngShape = new THREE.Shape();
ribProngShape.moveTo(0.0, 0.0);
ribProngShape.lineTo(0.075, 0.0);
ribProngShape.quadraticCurveTo(0.16, 0.18, 0.18, 0.39);
ribProngShape.lineTo(0.135, 0.45);
ribProngShape.lineTo(0.09, 0.37);
ribProngShape.quadraticCurveTo(0.075, 0.18, 0.0, 0.06);
ribProngShape.closePath();
const towerRibProngGeom = new THREE.ExtrudeGeometry(ribProngShape, {
  depth: 0.044,
  bevelEnabled: true,
  bevelSegments: 2,
  steps: 1,
  bevelSize: 0.01,
  bevelThickness: 0.01,
});
towerRibProngGeom.translate(0, 0, -0.022);
towerRibProngGeom.userData.isSharedCache = true;

// 5. Forged Scroll Handle Curve
const handleScrollCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.0, 0.0, 0.0),
  new THREE.Vector3(0.16, -0.02, 0.0),
  new THREE.Vector3(0.27, 0.11, 0.0),
  new THREE.Vector3(0.26, 0.28, 0.0),
  new THREE.Vector3(0.11, 0.36, 0.0),
  new THREE.Vector3(0.02, 0.33, 0.0),
]);
const towerHandleScrollGeom = new THREE.TubeGeometry(handleScrollCurve, 20, 0.038, 10, false);
towerHandleScrollGeom.userData.isSharedCache = true;

// 6. Cut Gemstone Crystal Spire (6-sided faceted bipyramid)
const crystalSpirePoints = [
  new THREE.Vector2(0.0, -0.34),
  new THREE.Vector2(0.21, -0.11),
  new THREE.Vector2(0.24, 0.04),
  new THREE.Vector2(0.17, 0.19),
  new THREE.Vector2(0.0, 0.38),
];
const towerCrystalSpireGeom = new THREE.LatheGeometry(crystalSpirePoints, 6);
towerCrystalSpireGeom.userData.isSharedCache = true;

// 7. Standard Primitives
const towerSphereGeom = new THREE.SphereGeometry(1, 24, 20);
towerSphereGeom.userData.isSharedCache = true;
const towerOctCylGeom = new THREE.CylinderGeometry(1, 1, 1, 8);
towerOctCylGeom.userData.isSharedCache = true;
const towerHexCylGeom = new THREE.CylinderGeometry(1, 1, 1, 6);
towerHexCylGeom.userData.isSharedCache = true;
const towerSmoothCylGeom = new THREE.CylinderGeometry(1, 1, 1, 20);
towerSmoothCylGeom.userData.isSharedCache = true;
const towerCrystalGeom = new THREE.OctahedronGeometry(1, 0);
towerCrystalGeom.userData.isSharedCache = true;
const towerTorusRingGeom = new THREE.TorusGeometry(1, 0.12, 12, 32);
towerTorusRingGeom.userData.isSharedCache = true;
const towerGyroRingGeom = new THREE.TorusGeometry(1, 0.042, 10, 40);
towerGyroRingGeom.userData.isSharedCache = true;
const towerEquatorialBandGeom = new THREE.TorusGeometry(0.288, 0.024, 10, 32);
towerEquatorialBandGeom.userData.isSharedCache = true;
const towerMeridianBandGeom = new THREE.TorusGeometry(0.283, 0.014, 8, 28);
towerMeridianBandGeom.userData.isSharedCache = true;
const towerConeGeom = new THREE.ConeGeometry(1, 1, 6);
towerConeGeom.userData.isSharedCache = true;
const towerBoxGeom = new THREE.BoxGeometry(1, 1, 1);
towerBoxGeom.userData.isSharedCache = true;

const towerFuseCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 0, 0),
  new THREE.Vector3(0.032, 0.075, 0.01),
  new THREE.Vector3(0.088, 0.128, -0.015),
  new THREE.Vector3(0.138, 0.16, 0.015),
]);
const towerFuseTubeGeom = new THREE.TubeGeometry(towerFuseCurve, 14, 0.018, 8, false);
towerFuseTubeGeom.userData.isSharedCache = true;

const shieldSphereGeom = new THREE.SphereGeometry(1.08, 40, 28);
shieldSphereGeom.userData.isSharedCache = true;
const shieldHaloGeom = new THREE.SphereGeometry(1.22, 34, 24);
shieldHaloGeom.userData.isSharedCache = true;
const shieldGroundRingGeom = new THREE.RingGeometry(1.06, 1.24, 48);
shieldGroundRingGeom.userData.isSharedCache = true;

// Scratch colors for zero-GC per-frame crystal color progression (Blue -> Yellow -> Orange -> Red)
const _cBlue = new THREE.Color(0x38bdf8);
const _cYellow = new THREE.Color(0xfacc15);
const _cOrange = new THREE.Color(0xf97316);
const _cRed = new THREE.Color(0xef4444);

const _eBlue = new THREE.Color(0x0284c7);
const _eYellow = new THREE.Color(0xca8a04);
const _eOrange = new THREE.Color(0xea580c);
const _eRed = new THREE.Color(0xdc2626);
const _eWhite = new THREE.Color(0xffffff);
const _eCyanFlash = new THREE.Color(0x7dd3fc);

const _tmpColor = new THREE.Color();
const _tmpEmissive = new THREE.Color();

export interface DefenseTowerVisualRefs {
  team: TeamId;
  trophyGroup: THREE.Group;
  ruinedBaseGroup: THREE.Group;
  crystalCore: THREE.Mesh;
  crystalInnerCore: THREE.Mesh;
  crystalInnerMat: THREE.MeshBasicMaterial;
  crystalAura: THREE.Mesh;
  crystalAuraMat: THREE.MeshBasicMaterial;
  crystalShards: THREE.Group;
  gyroRingOuter: THREE.Mesh;
  gyroRingInner: THREE.Mesh;
  bombCrown: THREE.Group;
  sparkStar: THREE.Group;
  shieldGroup: THREE.Group;
  shieldInnerMat: THREE.ShaderMaterial;
  shieldHaloMat: THREE.ShaderMaterial;
  shieldGroundRingMat: THREE.MeshBasicMaterial;
  ruinEmberMat: THREE.MeshBasicMaterial;
  goldMat: THREE.MeshStandardMaterial;
  goldBrightMat: THREE.MeshStandardMaterial;
  brownWoodMat: THREE.MeshStandardMaterial;
  crystalMat: THREE.MeshPhysicalMaterial;
  shieldOpenFactor: number;
}

export function createDefenseTowerMesh(team: TeamId): THREE.Group {
  const root = new THREE.Group();
  root.name = `defense_tower_${team}`;

  const teamColor = team === 'blue' ? 0x38bdf8 : 0xf87171;
  const teamDeepColor = team === 'blue' ? 0x1d4ed8 : 0xb91c1c;

  // Cohesive PBR Materials (wide roughness separation: matte basalt 0.86 vs brushed bronze 0.34 vs bright gold 0.11)
  const basaltStoneMat = new THREE.MeshStandardMaterial({
    color: 0x252b3b,
    roughness: 0.86,
    metalness: 0.14,
  });
  const brownWoodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3419,
    roughness: 0.72,
    metalness: 0.08,
  });
  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x3b4456,
    roughness: 0.42,
    metalness: 0.78,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd99b18,
    metalness: 0.88,
    roughness: 0.22,
    emissive: 0x000000,
    emissiveIntensity: 0.0,
  });
  const goldBrightMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.92,
    roughness: 0.14,
    emissive: 0x78350f,
    emissiveIntensity: 0.08,
  });
  const goldTrimBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x8f4912,
    metalness: 0.86,
    roughness: 0.28,
  });
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.85,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    ior: 1.85,
    transparent: true,
    opacity: 0.88,
  });
  const crystalInnerMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.92,
  });
  const crystalAuraMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const teamBannerMat = createStylizedMaterial('matte', {
    color: teamDeepColor,
    emissive: teamColor,
    emissiveIntensity: 0.48,
    roughness: 0.34,
  });
  const teamRuneMat = new THREE.MeshBasicMaterial({
    color: teamColor,
    transparent: true,
    opacity: 0.92,
  });

  const trophyGroup = new THREE.Group();
  trophyGroup.name = 'trophy_structure';
  root.add(trophyGroup);

  // -------------------------------------------------------------------------
  // Ruined Scorched Stump (Revealed after crystal explosion at >= 1.1s)
  // -------------------------------------------------------------------------
  const ruinedBaseGroup = new THREE.Group();
  ruinedBaseGroup.name = 'ruined_tower_stump';
  ruinedBaseGroup.visible = false;

  const scorchMat = new THREE.MeshStandardMaterial({
    color: 0x191716,
    roughness: 0.94,
    metalness: 0.1,
  });
  const ashRimMat = new THREE.MeshStandardMaterial({
    color: 0x332b27,
    roughness: 0.9,
    metalness: 0.12,
  });
  const ruinEmberMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const ruinedPlinth = new THREE.Mesh(towerOctCylGeom, scorchMat);
  ruinedPlinth.scale.set(0.84, 0.13, 0.84);
  ruinedPlinth.position.y = 0.065;
  ruinedPlinth.rotation.y = Math.PI / 8;
  ruinedPlinth.receiveShadow = true;
  ruinedBaseGroup.add(ruinedPlinth);

  const craterDisc = new THREE.Mesh(towerSmoothCylGeom, scorchMat);
  craterDisc.scale.set(0.58, 0.04, 0.58);
  craterDisc.position.y = 0.135;
  ruinedBaseGroup.add(craterDisc);

  // Jagged broken masonry teeth jutting around the shattered stump
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.2;
    const h = 0.12 + (i % 3) * 0.055;
    const tooth = new THREE.Mesh(towerBoxGeom, i % 2 === 0 ? ashRimMat : scorchMat);
    tooth.scale.set(0.24, h, 0.16);
    tooth.position.set(Math.cos(a) * 0.62, 0.12 + h * 0.35, Math.sin(a) * 0.62);
    tooth.rotation.set((i % 2 === 0 ? 1 : -1) * 0.28, -a, 0.22);
    tooth.castShadow = true;
    ruinedBaseGroup.add(tooth);
  }

  // Melted broken gold rib stubs + ember fissures
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.38;
    const meltedStub = new THREE.Mesh(towerConeGeom, goldTrimBronzeMat);
    meltedStub.scale.set(0.08, 0.22, 0.08);
    meltedStub.position.set(Math.cos(a) * 0.36, 0.2, Math.sin(a) * 0.36);
    meltedStub.rotation.z = Math.cos(a) * 0.45;
    meltedStub.rotation.x = Math.sin(a) * 0.45;
    ruinedBaseGroup.add(meltedStub);
  }

  const craterEmberCore = new THREE.Mesh(towerSmoothCylGeom, ruinEmberMat);
  craterEmberCore.scale.set(0.38, 0.025, 0.38);
  craterEmberCore.position.y = 0.145;
  ruinedBaseGroup.add(craterEmberCore);

  const craterRing = new THREE.Mesh(towerTorusRingGeom, ruinEmberMat);
  craterRing.scale.set(0.55, 0.55, 0.35);
  craterRing.rotation.x = Math.PI / 2;
  craterRing.position.y = 0.14;
  ruinedBaseGroup.add(craterRing);
  root.add(ruinedBaseGroup);

  // -------------------------------------------------------------------------
  // 1. Stepped Octagonal Bastion Plinth & Carved Buttresses (y = 0..0.44)
  // -------------------------------------------------------------------------
  const bastionBase = new THREE.Mesh(towerPlinthGeom, basaltStoneMat);
  bastionBase.rotation.y = Math.PI / 8;
  bastionBase.castShadow = true;
  bastionBase.receiveShadow = true;
  attachInvertedHullOutline(bastionBase, 1.034);
  trophyGroup.add(bastionBase);

  // Warm carved hardwood inlay tier gripping the center of the stone plinth
  const walnutCoreTier = new THREE.Mesh(towerOctCylGeom, brownWoodMat);
  walnutCoreTier.scale.set(0.69, 0.15, 0.69);
  walnutCoreTier.position.y = 0.21;
  walnutCoreTier.rotation.y = Math.PI / 8;
  walnutCoreTier.castShadow = true;
  walnutCoreTier.receiveShadow = true;
  attachInvertedHullOutline(walnutCoreTier, 1.036);
  trophyGroup.add(walnutCoreTier);

  // Gilded armor collar & lower floor skirt band
  const plinthFootRing = new THREE.Mesh(towerGyroRingGeom, gunmetalMat);
  plinthFootRing.scale.set(0.84, 0.84, 0.9);
  plinthFootRing.rotation.x = Math.PI / 2;
  plinthFootRing.position.y = 0.05;
  trophyGroup.add(plinthFootRing);

  const plinthCollar = new THREE.Mesh(towerTorusRingGeom, goldBrightMat);
  plinthCollar.scale.set(0.46, 0.46, 0.55);
  plinthCollar.rotation.x = Math.PI / 2;
  plinthCollar.position.y = 0.38;
  trophyGroup.add(plinthCollar);

  // 4 Cardinal Flying Buttress Fins + Luminous Team Rune Tablets
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const buttressGroup = new THREE.Group();
    buttressGroup.rotation.y = a;

    const buttressMesh = new THREE.Mesh(towerButtressGeom, gunmetalMat);
    buttressMesh.position.set(0.48, 0.02, 0);
    buttressMesh.castShadow = true;
    buttressGroup.add(buttressMesh);

    const goldSpine = new THREE.Mesh(towerBoxGeom, goldMat);
    goldSpine.scale.set(0.05, 0.34, 0.055);
    goldSpine.position.set(0.67, 0.2, 0);
    goldSpine.rotation.z = 0.45;
    buttressGroup.add(goldSpine);

    const runeBack = new THREE.Mesh(towerBoxGeom, teamBannerMat);
    runeBack.scale.set(0.035, 0.18, 0.16);
    runeBack.position.set(0.665, 0.2, 0);
    runeBack.rotation.z = 0.18;
    buttressGroup.add(runeBack);

    const runeCore = new THREE.Mesh(towerCrystalGeom, teamRuneMat);
    runeCore.scale.set(0.028, 0.085, 0.042);
    runeCore.position.set(0.71, 0.21, 0);
    buttressGroup.add(runeCore);

    trophyGroup.add(buttressGroup);
  }

  // 4 Diagonal Corner Bastion Finials
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const cornerPillar = new THREE.Mesh(towerHexCylGeom, goldTrimBronzeMat);
    cornerPillar.scale.set(0.075, 0.26, 0.075);
    cornerPillar.position.set(Math.cos(a) * 0.64, 0.15, Math.sin(a) * 0.64);
    cornerPillar.castShadow = true;
    trophyGroup.add(cornerPillar);

    const cornerCap = new THREE.Mesh(towerConeGeom, goldBrightMat);
    cornerCap.scale.set(0.082, 0.14, 0.082);
    cornerCap.position.set(Math.cos(a) * 0.64, 0.34, Math.sin(a) * 0.64);
    trophyGroup.add(cornerCap);
  }

  // -------------------------------------------------------------------------
  // 2. Turned Royal Chalice, Gothic Ribs & Sweeping Wing-Scroll Handles
  // -------------------------------------------------------------------------
  const chaliceBody = new THREE.Mesh(towerChaliceGeom, goldMat);
  chaliceBody.castShadow = true;
  chaliceBody.receiveShadow = true;
  trophyGroup.add(chaliceBody);

  // Brushed bronze waist collar & upper flared crown band
  const waistCollar = new THREE.Mesh(towerTorusRingGeom, goldTrimBronzeMat);
  waistCollar.scale.set(0.24, 0.24, 0.32);
  waistCollar.rotation.x = Math.PI / 2;
  waistCollar.position.y = 0.585;
  trophyGroup.add(waistCollar);

  const rimBand = new THREE.Mesh(towerTorusRingGeom, goldBrightMat);
  rimBand.scale.set(0.47, 0.47, 0.42);
  rimBand.rotation.x = Math.PI / 2;
  rimBand.position.y = 0.98;
  trophyGroup.add(rimBand);

  // 8 Curved Gilded Chalice Rib Prongs
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const ribGroup = new THREE.Group();
    ribGroup.rotation.y = a;
    const ribMesh = new THREE.Mesh(towerRibProngGeom, i % 2 === 0 ? goldBrightMat : goldTrimBronzeMat);
    ribMesh.position.set(0.22, 0.66, 0);
    ribMesh.castShadow = true;
    ribGroup.add(ribMesh);

    if (i % 2 === 0) {
      const prongGem = new THREE.Mesh(towerCrystalGeom, crystalMat);
      prongGem.scale.set(0.052, 0.082, 0.052);
      prongGem.position.set(0.42, 1.07, 0);
      ribGroup.add(prongGem);
    }
    trophyGroup.add(ribGroup);
  }

  // Twin Forged Wing-Scroll Trophy Handles (-X & +X)
  for (const side of [-1, 1]) {
    const handleGroup = new THREE.Group();
    handleGroup.position.set(side * 0.24, 0.64, 0);
    handleGroup.scale.x = side;

    const scrollTube = new THREE.Mesh(towerHandleScrollGeom, goldBrightMat);
    scrollTube.castShadow = true;
    handleGroup.add(scrollTube);

    const upperWingFin = new THREE.Mesh(towerConeGeom, goldMat);
    upperWingFin.scale.set(0.048, 0.18, 0.085);
    upperWingFin.position.set(0.29, 0.27, 0);
    upperWingFin.rotation.z = -0.58;
    handleGroup.add(upperWingFin);

    const lowerRosette = new THREE.Mesh(towerSphereGeom, goldTrimBronzeMat);
    lowerRosette.scale.setScalar(0.068);
    lowerRosette.position.set(0.02, 0.0, 0);
    handleGroup.add(lowerRosette);

    const outerJewel = new THREE.Mesh(towerCrystalGeom, teamRuneMat);
    outerJewel.scale.set(0.04, 0.065, 0.04);
    outerJewel.position.set(0.28, 0.16, 0);
    handleGroup.add(outerJewel);

    trophyGroup.add(handleGroup);
  }

  // -------------------------------------------------------------------------
  // 3. Multi-Layered Physical Arcane Crystal Core & Gyroscopic Rune Rings
  // -------------------------------------------------------------------------
  const crystalCore = new THREE.Mesh(towerCrystalSpireGeom, crystalMat);
  crystalCore.position.y = 1.24;
  crystalCore.renderOrder = 8;
  trophyGroup.add(crystalCore);

  const crystalInnerCore = new THREE.Mesh(towerCrystalGeom, crystalInnerMat);
  crystalInnerCore.scale.set(0.11, 0.22, 0.11);
  crystalInnerCore.position.y = 1.24;
  crystalInnerCore.renderOrder = 7;
  trophyGroup.add(crystalInnerCore);

  const crystalAura = new THREE.Mesh(towerCrystalSpireGeom, crystalAuraMat);
  crystalAura.scale.set(1.36, 1.32, 1.36);
  crystalAura.position.y = 1.24;
  crystalAura.renderOrder = 10;
  trophyGroup.add(crystalAura);

  // Dual counter-rotating gilded gyroscopic rings cradling the crystal
  const gyroRingOuter = new THREE.Mesh(towerGyroRingGeom, goldBrightMat);
  gyroRingOuter.scale.setScalar(0.39);
  gyroRingOuter.position.y = 1.24;
  gyroRingOuter.rotation.set(Math.PI * 0.38, 0.2, 0.22);
  trophyGroup.add(gyroRingOuter);

  const gyroRingInner = new THREE.Mesh(towerGyroRingGeom, goldMat);
  gyroRingInner.scale.setScalar(0.32);
  gyroRingInner.position.y = 1.24;
  gyroRingInner.rotation.set(-Math.PI * 0.34, -0.35, 0.4);
  trophyGroup.add(gyroRingInner);

  const crystalShards = new THREE.Group();
  crystalShards.position.y = 1.24;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const shard = new THREE.Mesh(towerCrystalGeom, crystalMat);
    shard.scale.set(0.048, 0.12, 0.048);
    shard.position.set(Math.cos(a) * 0.38, i % 2 === 0 ? 0.06 : -0.06, Math.sin(a) * 0.38);
    shard.rotation.z = Math.cos(a) * 0.35;
    shard.rotation.x = -Math.sin(a) * 0.35;
    crystalShards.add(shard);
  }
  trophyGroup.add(crystalShards);

  // -------------------------------------------------------------------------
  // 4. Upper Crown Cradle & Royal Golden Mega-Bomb (y = 1.72..2.22)
  // -------------------------------------------------------------------------
  const upperPedestalRing = new THREE.Mesh(towerTorusRingGeom, goldBrightMat);
  upperPedestalRing.scale.set(0.26, 0.26, 0.36);
  upperPedestalRing.rotation.x = Math.PI / 2;
  upperPedestalRing.position.y = 1.48;
  trophyGroup.add(upperPedestalRing);

  const upperPedestalPlate = new THREE.Mesh(towerOctCylGeom, goldTrimBronzeMat);
  upperPedestalPlate.scale.set(0.23, 0.055, 0.23);
  upperPedestalPlate.position.y = 1.485;
  trophyGroup.add(upperPedestalPlate);

  const bombCrown = new THREE.Group();
  bombCrown.name = 'golden_bomb_crown';
  bombCrown.position.y = 1.77;
  trophyGroup.add(bombCrown);

  // Main gleaming golden bomb sphere
  const bombBody = new THREE.Mesh(towerSphereGeom, goldBrightMat);
  bombBody.scale.setScalar(0.285);
  bombBody.castShadow = true;
  attachInvertedHullOutline(bombBody, 1.045);
  bombCrown.add(bombBody);

  // Equatorial riveted seam band + meridian structural band
  const eqBand = new THREE.Mesh(towerEquatorialBandGeom, goldTrimBronzeMat);
  eqBand.rotation.x = Math.PI / 2;
  bombCrown.add(eqBand);

  const merBand = new THREE.Mesh(towerMeridianBandGeom, gunmetalMat);
  merBand.rotation.y = Math.PI / 2;
  bombCrown.add(merBand);

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rivet = new THREE.Mesh(towerSphereGeom, goldBrightMat);
    rivet.scale.setScalar(0.022);
    rivet.position.set(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3);
    bombCrown.add(rivet);
  }

  // Front & back embossed hexagonal Mecha-Emblem medallions with team-colored star gem
  for (const zDir of [-1, 1]) {
    const hexFrame = new THREE.Mesh(towerHexCylGeom, gunmetalMat);
    hexFrame.scale.set(0.125, 0.032, 0.125);
    hexFrame.rotation.x = Math.PI / 2;
    hexFrame.position.set(0, 0.02, zDir * 0.278);
    bombCrown.add(hexFrame);

    const disc = new THREE.Mesh(towerSmoothCylGeom, goldMat);
    disc.scale.set(0.1, 0.036, 0.1);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(0, 0.02, zDir * 0.282);
    bombCrown.add(disc);

    const star = new THREE.Mesh(towerCrystalGeom, goldBrightMat);
    star.scale.set(0.068, 0.068, 0.03);
    star.position.set(0, 0.02, zDir * 0.302);
    bombCrown.add(star);

    const centerGem = new THREE.Mesh(towerCrystalGeom, teamRuneMat);
    centerGem.scale.set(0.03, 0.03, 0.03);
    centerGem.position.set(0, 0.02, zDir * 0.318);
    bombCrown.add(centerGem);
  }

  // Swept side golden wings on bomb
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(towerConeGeom, goldMat);
    wing.scale.set(0.052, 0.17, 0.095);
    wing.position.set(side * 0.305, 0.035, 0);
    wing.rotation.z = side * -Math.PI * 0.42;
    bombCrown.add(wing);
  }

  // Detailed fuse chimney collar + perimeter bolts
  const fuseCollar = new THREE.Mesh(towerOctCylGeom, gunmetalMat);
  fuseCollar.scale.set(0.12, 0.085, 0.12);
  fuseCollar.position.y = 0.275;
  bombCrown.add(fuseCollar);

  const fuseCapLip = new THREE.Mesh(towerTorusRingGeom, goldBrightMat);
  fuseCapLip.scale.set(0.115, 0.115, 0.12);
  fuseCapLip.rotation.x = Math.PI / 2;
  fuseCapLip.position.y = 0.318;
  bombCrown.add(fuseCapLip);

  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const bolt = new THREE.Mesh(towerSphereGeom, goldBrightMat);
    bolt.scale.setScalar(0.015);
    bolt.position.set(Math.cos(a) * 0.108, 0.295, Math.sin(a) * 0.108);
    bombCrown.add(bolt);
  }

  // Curved braided metallic fuse + amber-gold spark star
  const fuseMesh = new THREE.Mesh(towerFuseTubeGeom, goldTrimBronzeMat);
  fuseMesh.position.y = 0.312;
  bombCrown.add(fuseMesh);

  const sparkStar = new THREE.Group();
  sparkStar.position.set(0.138, 0.472, 0.015);
  const sparkCoreMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.65,
    roughness: 0.1,
  });
  const sparkCore = new THREE.Mesh(towerCrystalGeom, sparkCoreMat);
  sparkCore.scale.set(0.058, 0.058, 0.058);
  sparkStar.add(sparkCore);
  for (let i = 0; i < 3; i++) {
    const ray = new THREE.Mesh(towerBoxGeom, sparkCoreMat);
    ray.scale.set(i === 0 ? 0.155 : 0.022, i === 1 ? 0.155 : 0.022, i === 2 ? 0.155 : 0.022);
    sparkStar.add(ray);
  }
  bombCrown.add(sparkStar);

  // -------------------------------------------------------------------------
  // 5. Smooth Luminous Team-Colored Magic Shield Sphere + Floor Rune Ring
  // -------------------------------------------------------------------------
  const shieldGroup = new THREE.Group();
  shieldGroup.name = 'tower_shield';
  root.add(shieldGroup);

  const isBlueTeam = team === 'blue';
  const { innerMat: shieldInnerMat, haloMat: shieldHaloMat } = createMagicShieldMaterials({
    coreColor: isBlueTeam ? 0x1d4ed8 : 0xb91c1c,
    rimColor: isBlueTeam ? 0x38bdf8 : 0xfb7185,
    sparkColor: isBlueTeam ? 0xe0f2fe : 0xfef08a,
    coreAlpha: 0.74,
    haloAlpha: 0.52,
    clipBottom: true,
  });

  const shieldDome = new THREE.Mesh(shieldSphereGeom, shieldInnerMat);
  shieldDome.position.y = 0.96;
  shieldDome.scale.set(1.02, 1.24, 1.02);
  shieldDome.renderOrder = 16;
  shieldGroup.add(shieldDome);

  const shieldHalo = new THREE.Mesh(shieldHaloGeom, shieldHaloMat);
  shieldHalo.position.y = 0.96;
  shieldHalo.scale.set(1.04, 1.26, 1.04);
  shieldHalo.renderOrder = 15;
  shieldGroup.add(shieldHalo);

  const shieldGroundRingMat = new THREE.MeshBasicMaterial({
    color: teamColor,
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shieldGroundRing = new THREE.Mesh(shieldGroundRingGeom, shieldGroundRingMat);
  shieldGroundRing.rotation.x = -Math.PI / 2;
  shieldGroundRing.position.y = 0.028;
  shieldGroundRing.renderOrder = 14;
  shieldGroup.add(shieldGroundRing);

  // Match collider & HUD scale cleanly
  root.scale.setScalar(1.24);

  const refs: DefenseTowerVisualRefs = {
    team,
    trophyGroup,
    ruinedBaseGroup,
    crystalCore,
    crystalInnerCore,
    crystalInnerMat,
    crystalAura,
    crystalAuraMat,
    crystalShards,
    gyroRingOuter,
    gyroRingInner,
    bombCrown,
    sparkStar,
    shieldGroup,
    shieldInnerMat,
    shieldHaloMat,
    shieldGroundRingMat,
    ruinEmberMat,
    goldMat,
    goldBrightMat,
    brownWoodMat,
    crystalMat,
    shieldOpenFactor: 0,
  };
  root.userData.defenseRefs = refs;
  return root;
}

export function computeTowerCrystalColors(hpRatio: number): void {
  const r = Math.max(0, Math.min(1, hpRatio));
  if (r >= 0.78) {
    _tmpColor.copy(_cBlue);
    _tmpEmissive.copy(_eBlue);
  } else if (r >= 0.52) {
    const t = (r - 0.52) / (0.78 - 0.52);
    _tmpColor.lerpColors(_cYellow, _cBlue, t);
    _tmpEmissive.lerpColors(_eYellow, _eBlue, t);
  } else if (r >= 0.26) {
    const t = (r - 0.26) / (0.52 - 0.26);
    _tmpColor.lerpColors(_cOrange, _cYellow, t);
    _tmpEmissive.lerpColors(_eOrange, _eYellow, t);
  } else {
    const t = r / 0.26;
    _tmpColor.lerpColors(_cRed, _cOrange, t);
    _tmpEmissive.lerpColors(_eRed, _eOrange, t);
  }
}

export function updateDefenseTowerVisuals(
  mesh: THREE.Group,
  options: {
    hp: number;
    maxHp: number;
    shieldOpen: boolean;
    hitFlashTimer: number;
    timeSec: number;
    deltaTime: number;
    destructionElapsed?: number;
  }
): void {
  const refs = mesh.userData.defenseRefs as DefenseTowerVisualRefs | undefined;
  if (!refs) return;

  const {
    hp,
    maxHp,
    shieldOpen,
    hitFlashTimer,
    timeSec,
    deltaTime,
    destructionElapsed = 0,
  } = options;
  const alive = hp > 0;
  const hpRatio = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
  const exploded = !alive && destructionElapsed >= 1.1;

  // Target shield openness (0 = closed & protecting, 1 = fully open/vulnerable)
  const targetOpen = !alive || shieldOpen ? 1 : 0;
  refs.shieldOpenFactor += (targetOpen - refs.shieldOpenFactor) * Math.min(1, deltaTime * 8);

  const closedAlpha = Math.max(0, 1 - refs.shieldOpenFactor);
  if (closedAlpha <= 0.02 || !alive) {
    refs.shieldGroup.visible = false;
  } else {
    refs.shieldGroup.visible = true;
    const pulse = 0.93 + 0.07 * Math.sin(timeSec * 3.5);
    refs.shieldInnerMat.uniforms.uTime.value = timeSec;
    refs.shieldInnerMat.uniforms.uAlpha.value = 0.74 * closedAlpha * pulse;
    refs.shieldHaloMat.uniforms.uTime.value = timeSec;
    refs.shieldHaloMat.uniforms.uAlpha.value = 0.52 * closedAlpha * pulse;
    refs.shieldGroundRingMat.opacity = 0.55 * closedAlpha * pulse;
    const s = 0.78 + 0.22 * closedAlpha;
    refs.shieldGroup.scale.set(s, s, s);
  }

  // Gradual Blue -> Yellow -> Orange -> Red crystal progression
  computeTowerCrystalColors(hpRatio);

  if (alive) {
    refs.trophyGroup.visible = true;
    refs.ruinedBaseGroup.visible = false;
    refs.trophyGroup.position.set(0, 0, 0);

    refs.crystalMat.color.copy(_tmpColor);
    refs.crystalMat.emissive.copy(_tmpEmissive);
    refs.crystalInnerMat.color.lerpColors(_tmpColor, _eWhite, 0.58);
    refs.crystalAuraMat.color.copy(_tmpColor);

    const lowHpPulse =
      hpRatio < 0.35 ? 0.25 * (1 - hpRatio / 0.35) * (0.5 + 0.5 * Math.sin(timeSec * 10)) : 0;
    const floatY = 1.24 + Math.sin(timeSec * 2.4) * 0.026;

    refs.crystalCore.position.y = floatY;
    refs.crystalCore.rotation.y = timeSec * (0.65 + (1 - hpRatio) * 1.5);
    refs.crystalCore.scale.setScalar(1.0);

    refs.crystalInnerCore.position.y = floatY;
    refs.crystalInnerCore.rotation.y = -refs.crystalCore.rotation.y * 1.4;
    refs.crystalInnerCore.scale.set(0.11, 0.22, 0.11);

    refs.crystalAura.position.y = floatY;
    refs.crystalAura.rotation.y = refs.crystalCore.rotation.y;
    const auraBreath = 1.0 + Math.sin(timeSec * 4.5) * 0.08 + lowHpPulse * 0.5;
    refs.crystalAura.scale.set(1.32 * auraBreath, 1.32 * auraBreath, 1.32 * auraBreath);
    refs.crystalAuraMat.opacity = (shieldOpen ? 0.4 : 0.26) + lowHpPulse * 0.34;

    refs.gyroRingOuter.position.y = floatY;
    refs.gyroRingOuter.rotation.y = timeSec * (0.9 + (1 - hpRatio) * 1.2);
    refs.gyroRingOuter.rotation.x = Math.PI * 0.38 + Math.sin(timeSec * 1.1) * 0.18;

    refs.gyroRingInner.position.y = floatY;
    refs.gyroRingInner.rotation.y = -timeSec * (1.2 + (1 - hpRatio) * 1.6);
    refs.gyroRingInner.rotation.z = 0.4 + Math.cos(timeSec * 1.3) * 0.2;

    refs.crystalShards.position.y = floatY;
    refs.crystalShards.scale.setScalar(1);
    refs.crystalShards.rotation.y = -timeSec * (1.1 + (1 - hpRatio) * 1.8);
    refs.crystalMat.emissiveIntensity = (shieldOpen ? 1.12 : 0.78) + lowHpPulse * 1.2;

    refs.bombCrown.position.y = 1.77 + Math.sin(timeSec * 2.4 + 0.8) * 0.022;
    refs.bombCrown.rotation.z = 0;
    refs.sparkStar.visible = true;
    refs.sparkStar.rotation.y = timeSec * 4.5;
    refs.sparkStar.rotation.z = timeSec * 3.0;
    const sparkScale = 0.88 + 0.22 * Math.sin(timeSec * 12);
    refs.sparkStar.scale.setScalar(sparkScale);
  } else if (!exploded) {
    // Crystal overcharge & unstable swell leading up to detonation at 1.1s
    refs.trophyGroup.visible = true;
    refs.ruinedBaseGroup.visible = false;

    const p = Math.max(0, Math.min(1, destructionElapsed / 1.1));
    const shakeAmp = 0.015 + p * 0.072;
    refs.trophyGroup.position.set(
      Math.sin(timeSec * 64) * shakeAmp,
      Math.abs(Math.sin(timeSec * 46)) * shakeAmp * 0.38,
      Math.cos(timeSec * 55) * shakeAmp
    );

    const flashMix = 0.5 + 0.5 * Math.sin(timeSec * (20 + p * 38));
    refs.crystalMat.color.lerpColors(_cRed, _eWhite, p * 0.75 + flashMix * 0.25);
    refs.crystalMat.emissive.lerpColors(_eRed, _eCyanFlash, p * 0.68 + flashMix * 0.3);
    refs.crystalMat.emissiveIntensity = 1.7 + p * 3.6;
    refs.crystalInnerMat.color.copy(_eWhite);

    const swell = 1 + p * 0.42 + flashMix * 0.08;
    refs.crystalCore.position.y = 1.24;
    refs.crystalCore.scale.setScalar(swell);
    refs.crystalCore.rotation.y = timeSec * (4.5 + p * 16.0);

    refs.crystalInnerCore.position.y = 1.24;
    refs.crystalInnerCore.scale.set(0.11 * swell, 0.22 * swell, 0.11 * swell);

    refs.crystalAuraMat.color.lerpColors(_cRed, _eCyanFlash, p * 0.72);
    refs.crystalAuraMat.opacity = 0.24 + p * 0.22;
    refs.crystalAura.position.y = 1.24;
    refs.crystalAura.rotation.y = -refs.crystalCore.rotation.y;
    const auraSwell = swell * (1.22 + p * 0.22);
    refs.crystalAura.scale.setScalar(auraSwell);

    refs.gyroRingOuter.position.y = 1.24;
    refs.gyroRingOuter.rotation.y = timeSec * (6 + p * 18);
    refs.gyroRingInner.position.y = 1.24;
    refs.gyroRingInner.rotation.y = -timeSec * (8 + p * 20);

    refs.crystalShards.rotation.y = -timeSec * (6 + p * 18);
    refs.crystalShards.scale.setScalar(Math.max(0.2, 1.0 - p * 0.5));
    refs.bombCrown.position.y = 1.77 + Math.sin(timeSec * 42) * 0.028;
    refs.bombCrown.rotation.z = Math.sin(timeSec * 30) * 0.09 * p;
    refs.sparkStar.visible = true;
    refs.sparkStar.scale.setScalar(1.15 + p * 0.9);
  } else {
    // Post-detonation shattered tower: reveal detailed scorched crater pedestal
    refs.trophyGroup.visible = false;
    refs.ruinedBaseGroup.visible = true;
    refs.ruinEmberMat.opacity = 0.52 + 0.28 * Math.sin(timeSec * 4.2);
  }

  // Damage flash feedback
  if (hitFlashTimer > 0 && alive) {
    const flash = Math.min(1, hitFlashTimer * 5);
    refs.goldMat.emissive.setHex(0xef4444);
    refs.goldMat.emissiveIntensity = 0.25 + flash * 0.65;
    refs.goldBrightMat.emissive.setHex(0xffffff);
    refs.goldBrightMat.emissiveIntensity = 0.35 + flash * 0.75;
  } else {
    refs.goldMat.emissive.setHex(alive ? 0x000000 : 0x7c2d12);
    refs.goldMat.emissiveIntensity = alive ? 0.0 : 0.45;
    refs.goldBrightMat.emissive.setHex(alive ? 0x78350f : 0xef4444);
    refs.goldBrightMat.emissiveIntensity = alive ? 0.08 : 0.55;
  }
}
