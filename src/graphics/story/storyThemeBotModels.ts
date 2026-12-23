/**
 * MechaBombers - Story Mode Sculpted 3D Thematic Enemy Bots (10 Unique High-Detail Species)
 *
 * Real anatomical & hard-surface procedural modeling built on storySculptKit:
 *  - Lathe-sculpted organic torsos, boilers, armored thoraxes & cloaks
 *  - Vertex-sculpted skulls, snouts, brow shelves & deeply ribbed Jack-o'-Lantern heads
 *  - Variable-radius tapered TubeGeometry along CatmullRom curves (horns, necks, tails, tentacles, hoses)
 *  - Beveled ExtrudeGeometry armor plates, spoked gears, curved Khopesh/Scythe/Katana blades
 *  - Sculpted webbed dragon wings with finger ribs & wrist talons, socketed iris/pupil eyes
 *  - Articulated multi-claw hands, iron cage Soul Lanterns & cached procedural PBR bump/roughness/emissive maps
 */

import * as THREE from 'three';
import type { StoryMinionArchetype, StorySectorId } from '../../game/story/storyTypes';
import {
  enableGroupShadows,
  makeArticulatedHand,
  makeBeveledArmorPlateGeo,
  makeCageLantern,
  makeCurvedBladeGeo,
  makeCurvedClawGeo,
  makeCurvedHornGeo,
  makeLatheHullGeo,
  makeOrganicSkullGeo,
  makeRibbedPumpkinGeo,
  makeSculptedBatWing,
  makeSculptMat,
  makeSocketedEye,
  makeSpokedGearGeo,
  makeTaperedTubeGeo,
} from './storySculptKit';

export type StoryBotSpecies =
  | 'dino'
  | 'lava_imp'
  | 'scarab_sentinel'
  | 'gummy_imp'
  | 'gear_automaton'
  | 'sludge_creature'
  | 'frost_sprite'
  | 'grave_reaper'
  | 'cyber_ronin'
  | 'alien_trooper';

export interface StoryThemeBotRig {
  species: StoryBotSpecies;
  baseScale: number;
  body: THREE.Object3D;
  head?: THREE.Object3D;
  leftLeg?: THREE.Object3D;
  rightLeg?: THREE.Object3D;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  tail?: THREE.Object3D;
  leftWing?: THREE.Object3D;
  rightWing?: THREE.Object3D;
  backProp?: THREE.Object3D;
  halo?: THREE.Object3D;
  orbitals?: THREE.Object3D[];
  lantern?: THREE.Object3D;
  jaw?: THREE.Object3D;
  flashMaterials: Array<{ mat: THREE.MeshStandardMaterial; origEmissive: THREE.Color; origIntensity: number }>;
  phaseOffset: number;
  bodyBaseY: number;
  headBaseY: number;
}

export function getSectorBotSpecies(sectorId: StorySectorId): StoryBotSpecies {
  switch (sectorId) {
    case 'meadow':
      return 'dino';
    case 'lava':
      return 'lava_imp';
    case 'desert':
      return 'scarab_sentinel';
    case 'candy_park':
      return 'gummy_imp';
    case 'factory':
      return 'gear_automaton';
    case 'toxic_sewer':
      return 'sludge_creature';
    case 'ice_castle':
      return 'frost_sprite';
    case 'haunted_graveyard':
      return 'grave_reaper';
    case 'cyberpunk':
      return 'cyber_ronin';
    case 'space_station':
    default:
      return 'alien_trooper';
  }
}

function buildTatteredCloakGeo(topR: number, botR: number, height: number, radialSegs = 20): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(topR, botR, height, radialSegs, 6, true);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const t = (height * 0.5 - y) / height; // 0 top, 1 bottom
    const pleat = Math.sin(ang * 7) * 0.032 * t + Math.cos(ang * 4) * 0.02 * t;
    const tatter = t > 0.65 ? Math.sin(ang * 9) * 0.065 * (t - 0.65) + Math.cos(ang * 5) * 0.05 * (t - 0.65) : 0;
    pos.setXYZ(i, x + Math.cos(ang) * pleat, y + tatter, z + Math.sin(ang) * pleat);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

function buildFrostingRuffGeo(outerR: number, lobes = 10): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const total = lobes * 8;
  for (let i = 0; i <= total; i++) {
    const a = (i / total) * Math.PI * 2;
    const r = outerR * (0.86 + 0.14 * Math.abs(Math.sin(a * lobes * 0.5)));
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) s.moveTo(px, py);
    else s.lineTo(px, py);
  }
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, outerR * 0.45, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return new THREE.ExtrudeGeometry(s, {
    depth: 0.038,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
}

function buildDigitigradeLeg(
  thighMat: THREE.Material,
  shinMat: THREE.Material,
  clawMat: THREE.Material,
  scale = 1,
  claws = 3
): THREE.Group {
  const leg = new THREE.Group();
  // Muscular sculpted thigh
  const thigh = new THREE.Mesh(
    makeLatheHullGeo(
      [
        [0.055 * scale, -0.15 * scale],
        [0.092 * scale, -0.08 * scale],
        [0.105 * scale, 0.0],
        [0.072 * scale, 0.05 * scale],
      ],
      12,
      0.88,
      1.18
    ),
    thighMat
  );
  thigh.position.set(0, -0.04 * scale, 0.01 * scale);
  thigh.rotation.x = 0.28;
  leg.add(thigh);

  // Knee cap bulge
  const knee = new THREE.Mesh(new THREE.DodecahedronGeometry(0.052 * scale, 1), shinMat);
  knee.position.set(0, -0.15 * scale, 0.06 * scale);
  leg.add(knee);

  // Swept-back digitigrade shin
  const shin = new THREE.Mesh(
    makeTaperedTubeGeo(
      [
        new THREE.Vector3(0, -0.15 * scale, 0.04 * scale),
        new THREE.Vector3(0, -0.22 * scale, -0.05 * scale),
        new THREE.Vector3(0, -0.31 * scale, 0.01 * scale),
      ],
      0.054 * scale,
      0.036 * scale,
      10,
      8
    ),
    shinMat
  );
  leg.add(shin);

  // Ankle pad
  const ankle = new THREE.Mesh(new THREE.SphereGeometry(0.046 * scale, 10, 8), shinMat);
  ankle.scale.set(1.15, 0.72, 1.25);
  ankle.position.set(0, -0.32 * scale, 0.03 * scale);
  leg.add(ankle);

  // Spread forward curved talons
  for (let i = 0; i < claws; i++) {
    const frac = claws === 1 ? 0 : i / (claws - 1) - 0.5;
    const talon = new THREE.Mesh(makeCurvedClawGeo(0.11 * scale, 0.021 * scale, 0.42), clawMat);
    talon.position.set(frac * 0.095 * scale, -0.325 * scale, 0.04 * scale);
    talon.rotation.x = Math.PI * 0.52;
    talon.rotation.y = frac * 0.35;
    leg.add(talon);
  }
  // Rear dewclaw spur
  const dew = new THREE.Mesh(makeCurvedClawGeo(0.065 * scale, 0.014 * scale, 0.5), clawMat);
  dew.position.set(0, -0.28 * scale, -0.02 * scale);
  dew.rotation.x = -Math.PI * 0.55;
  leg.add(dew);
  return leg;
}

function addPlateArmorLeg(
  thighMat: THREE.Material,
  plateMat: THREE.Material,
  trimMat: THREE.Material,
  bootMat: THREE.Material,
  scale = 1
): THREE.Group {
  const leg = new THREE.Group();
  const thigh = new THREE.Mesh(
    makeLatheHullGeo(
      [
        [0.06 * scale, -0.14 * scale],
        [0.088 * scale, -0.05 * scale],
        [0.095 * scale, 0.04 * scale],
      ],
      12
    ),
    thighMat
  );
  leg.add(thigh);

  const kneePlate = new THREE.Mesh(makeBeveledArmorPlateGeo(0.115 * scale, 0.11 * scale, 0.026 * scale, 0.65), trimMat);
  kneePlate.position.set(0, -0.125 * scale, 0.065 * scale);
  kneePlate.rotation.x = -0.15;
  leg.add(kneePlate);

  const greave = new THREE.Mesh(
    makeLatheHullGeo(
      [
        [0.068 * scale, -0.25 * scale],
        [0.082 * scale, -0.16 * scale],
        [0.062 * scale, -0.12 * scale],
      ],
      12,
      1.0,
      1.15
    ),
    plateMat
  );
  leg.add(greave);

  const boot = new THREE.Mesh(makeOrganicSkullGeo(0.082 * scale, 0.052 * scale, 0.135 * scale, 0.35, 0.08), bootMat);
  boot.position.set(0, -0.255 * scale, 0.048 * scale);
  leg.add(boot);

  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.145 * scale, 0.026 * scale, 0.24 * scale), trimMat);
  sole.position.set(0, -0.282 * scale, 0.045 * scale);
  leg.add(sole);
  return leg;
}

function buildCrystalFeatherWing(
  frameMat: THREE.Material,
  crystalMat: THREE.Material,
  glowMat: THREE.Material,
  side: -1 | 1,
  scale = 1
): THREE.Group {
  const g = new THREE.Group();
  const spinePts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(side * 0.18 * scale, 0.14 * scale, -0.02 * scale),
    new THREE.Vector3(side * 0.42 * scale, 0.26 * scale, -0.06 * scale),
  ];
  g.add(new THREE.Mesh(makeTaperedTubeGeo(spinePts, 0.026 * scale, 0.01 * scale, 10, 6), frameMat));

  // 6 sculpted prism crystal feathers fanned cleanly
  const count = 6;
  for (let i = 0; i < count; i++) {
    const f = i / (count - 1);
    const len = (0.28 + (1 - Math.abs(f - 0.35) * 1.35) * 0.24) * scale;
    const blade = new THREE.Mesh(
      makeCurvedBladeGeo(len, 0.068 * scale, side * 0.05 * scale, 0.018 * scale, false),
      i % 2 === 0 ? crystalMat : glowMat
    );
    blade.position.set(side * (0.08 + f * 0.34) * scale, (0.02 + f * 0.22) * scale, -0.03 * scale - f * 0.02 * scale);
    blade.rotation.z = side * (-2.35 + f * 0.98);
    blade.rotation.y = -side * 0.18;
    g.add(blade);
  }
  return g;
}

/**
 * Builds a rich, sculpted, articulated 3D enemy creature tailored to each Story sector.
 */
export function createStoryThemeBotMesh(
  sectorId: StorySectorId,
  archetype: StoryMinionArchetype,
  primaryHex: string,
  secondaryHex: string,
  visorHex: string,
  variantSeed = 0
): THREE.Group {
  const species = getSectorBotSpecies(sectorId);
  const root = new THREE.Group();
  root.name = `story_theme_bot_${species}`;
  root.userData.isStoryCustomMesh = true;
  root.userData.isStoryThemeBot = true;
  root.userData.storyArchetype = archetype;
  root.userData.storySpecies = species;

  const pCol = new THREE.Color(primaryHex);
  const sCol = new THREE.Color(secondaryHex);
  const vCol = new THREE.Color(visorHex);
  const hslShift = ((variantSeed % 5) - 2) * 0.026;
  pCol.offsetHSL(hslShift, 0.03, hslShift * 0.35);
  sCol.offsetHSL(-hslShift * 0.5, 0.03, hslShift * 0.25);

  const baseScale =
    archetype === 'tank'
      ? 1.18
      : archetype === 'striker'
      ? 1.06
      : archetype === 'walker'
      ? 1.02
      : 0.96;

  const flashMaterials: StoryThemeBotRig['flashMaterials'] = [];
  const registerFlash = (mat: THREE.MeshStandardMaterial) => {
    flashMaterials.push({
      mat,
      origEmissive: mat.emissive.clone(),
      origIntensity: mat.emissiveIntensity,
    });
    return mat;
  };

  const body = new THREE.Group();
  root.add(body);

  const rig: StoryThemeBotRig = {
    species,
    baseScale,
    body,
    flashMaterials,
    phaseOffset: variantSeed * 1.73,
    bodyBaseY: 0.44,
    headBaseY: 0.30,
  };

  const boneMat = makeSculptMat(0xf5efe0, 'bone_carved', 0.48, 0.08, 0.015);
  const darkMetal = makeSculptMat(0x161b26, 'riveted_iron', 0.38, 0.78, 0.018);

  switch (species) {
    /* ═══════════════════════════════════════════════════════════════
     * 1. MEADOW — Sculpted Raptor / Mini-Rex Dinosaur
     * ═══════════════════════════════════════════════════════════════ */
    case 'dino': {
      rig.bodyBaseY = 0.43;
      body.position.y = rig.bodyBaseY;

      const scaleMat = registerFlash(makeSculptMat(pCol, 'scales', 0.62, 0.08, 0.026));
      const bellyMat = registerFlash(makeSculptMat(sCol.clone().lerp(new THREE.Color(0xfde68a), 0.42), 'bone_carved', 0.58, 0.05, 0.014));
      const ridgeMat = registerFlash(makeSculptMat(sCol, 'scales', 0.46, 0.14, 0.02));
      const eyeIrisMat = makeSculptMat(vCol, null, 0.18, 0.1, 0, vCol, 1.3);
      const pupilMat = makeSculptMat(0x090b10, null, 0.12, 0.2, 0);
      const tongueMat = makeSculptMat(0xe11d48, null, 0.32, 0.05, 0);

      // Barrel-chested athletic raptor torso (Lathe oriented horizontally forward)
      const torsoGeo = makeLatheHullGeo(
        [
          [0.08, -0.34],
          [0.21, -0.22],
          [0.27, -0.02],
          [0.26, 0.16],
          [0.18, 0.30],
          [0.09, 0.38],
        ],
        18,
        0.92,
        1.0
      );
      torsoGeo.rotateX(Math.PI * 0.44);
      body.add(new THREE.Mesh(torsoGeo, scaleMat));

      // Plated ribbed underbelly armor
      for (let i = 0; i < 4; i++) {
        const plate = new THREE.Mesh(makeBeveledArmorPlateGeo(0.24 - i * 0.02, 0.11, 0.022, 0.85), bellyMat);
        plate.position.set(0, -0.17 + i * 0.04, 0.12 - i * 0.08);
        plate.rotation.x = Math.PI * 0.56 - i * 0.08;
        body.add(plate);
      }

      // Dorsal osteoderm crest spines down the spine
      for (let i = 0; i < 5; i++) {
        const spine = new THREE.Mesh(makeCurvedClawGeo(0.11 + (i === 2 ? 0.04 : 0), 0.028, 0.35), ridgeMat);
        spine.position.set(0, 0.22 - Math.abs(i - 2) * 0.025, 0.20 - i * 0.115);
        spine.rotation.x = -0.38;
        body.add(spine);
      }

      // Sculpted S-curved muscular neck
      const neckPts = [
        new THREE.Vector3(0, 0.14, 0.24),
        new THREE.Vector3(0, 0.27, 0.34),
        new THREE.Vector3(0, 0.36, 0.40),
      ];
      body.add(new THREE.Mesh(makeTaperedTubeGeo(neckPts, 0.14, 0.10, 12, 12), scaleMat));

      // Head Group (sculpted theropod skull + brow crests + nostrils + socketed slit eyes)
      const head = new THREE.Group();
      rig.headBaseY = 0.36;
      head.position.set(0, 0.36, 0.42);
      const skull = new THREE.Mesh(makeOrganicSkullGeo(0.165, 0.145, 0.23, 0.68, 0.18), scaleMat);
      skull.position.set(0, 0.04, 0.06);
      head.add(skull);

      // Fierce supraorbital horn-brows
      for (const s of [-1, 1]) {
        const brow = new THREE.Mesh(makeCurvedHornGeo(0.12, 0.026, s as -1 | 1, 0.8, 0.45, 0.08), ridgeMat);
        brow.position.set(s * 0.10, 0.12, 0.06);
        head.add(brow);

        const eye = makeSocketedEye(scaleMat, eyeIrisMat, pupilMat, null, 0.044, s as -1 | 1, 0.28, true);
        eye.position.set(s * 0.135, 0.065, 0.13);
        eye.rotation.y = s * 0.72;
        head.add(eye);

        // Sculpted nostril flare
        const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), pupilMat);
        nostril.position.set(s * 0.055, 0.062, 0.32);
        head.add(nostril);
      }

      // Upper row of curved fangs
      for (let i = -3; i <= 3; i++) {
        const fang = new THREE.Mesh(makeCurvedClawGeo(i === -2 || i === 2 ? 0.065 : 0.045, 0.012, 0.25), boneMat);
        fang.position.set(i * 0.027, -0.02, 0.27 - Math.abs(i) * 0.032);
        fang.rotation.x = Math.PI * 0.96;
        head.add(fang);
      }

      // Hinged Lower Jaw with teeth & curled tongue
      const jaw = new THREE.Group();
      jaw.position.set(0, -0.025, 0.02);
      const jawBone = new THREE.Mesh(makeOrganicSkullGeo(0.125, 0.052, 0.20, 0.55, 0.1), bellyMat);
      jawBone.position.set(0, -0.025, 0.10);
      jaw.add(jawBone);
      const tongue = new THREE.Mesh(
        makeTaperedTubeGeo([new THREE.Vector3(0, -0.01, 0.04), new THREE.Vector3(0, 0.01, 0.19)], 0.04, 0.022, 8, 8),
        tongueMat
      );
      jaw.add(tongue);
      for (let i = -2; i <= 2; i++) {
        const tf = new THREE.Mesh(makeCurvedClawGeo(0.038, 0.01, 0.2), boneMat);
        tf.position.set(i * 0.025, 0.012, 0.24 - Math.abs(i) * 0.03);
        jaw.add(tf);
      }
      head.add(jaw);
      rig.jaw = jaw;
      rig.head = head;
      body.add(head);

      // Sweeping S-curved counter-balance tail with spine ridges
      const tail = new THREE.Group();
      tail.position.set(0, 0.02, -0.26);
      const tailPts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0.04, -0.26),
        new THREE.Vector3(0, -0.02, -0.56),
        new THREE.Vector3(0, 0.05, -0.82),
      ];
      tail.add(new THREE.Mesh(makeTaperedTubeGeo(tailPts, 0.13, 0.018, 16, 10, 0.06, 7), scaleMat));
      for (let i = 0; i < 4; i++) {
        const ts = new THREE.Mesh(makeCurvedClawGeo(0.095 - i * 0.018, 0.022 - i * 0.004, 0.35), ridgeMat);
        ts.position.set(0, 0.08 - i * 0.015, -0.10 - i * 0.16);
        ts.rotation.x = -0.45;
        tail.add(ts);
      }
      rig.tail = tail;
      body.add(tail);

      // Articulated 3-claw forelimbs
      for (const s of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(s * 0.22, -0.02, 0.18);
        const upperPts = [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(s * 0.04, -0.09, 0.05),
          new THREE.Vector3(s * 0.02, -0.16, 0.14),
        ];
        arm.add(new THREE.Mesh(makeTaperedTubeGeo(upperPts, 0.048, 0.032, 8, 8), scaleMat));
        const hand = makeArticulatedHand(scaleMat, scaleMat, boneMat, s as -1 | 1, 3, 0.62);
        hand.position.set(s * 0.02, -0.16, 0.15);
        hand.rotation.x = -0.55;
        arm.add(hand);
        body.add(arm);
        if (s === -1) rig.leftArm = arm;
        else rig.rightArm = arm;
      }

      // Muscular digitigrade raptor legs
      for (const s of [-1, 1]) {
        const leg = buildDigitigradeLeg(scaleMat, scaleMat, boneMat, 1.06, 3);
        leg.position.set(s * 0.17, 0.35, -0.02);
        root.add(leg);
        if (s === -1) rig.leftLeg = leg;
        else rig.rightLeg = leg;
      }
      break;
    }

    /* ═══════════════════════════════════════════════════════════════
     * 2. LAVA — Cracked Obsidian & Magma Arch-Imp
     * ═══════════════════════════════════════════════════════════════ */
    case 'lava_imp': {
      rig.bodyBaseY = 0.45;
      body.position.y = rig.bodyBaseY;

      const obsidianMat = registerFlash(makeSculptMat(pCol, 'magma', 0.56, 0.22, 0.035, sCol, 0.95));
      const armorMat = registerFlash(makeSculptMat(0x1f171b, 'riveted_iron', 0.42, 0.65, 0.02));
      const magmaCoreMat = makeSculptMat(0xff9900, 'magma', 0.22, 0.08, 0.02, 0xff4400, 2.2);
      const wingMemMat = makeSculptMat(sCol, 'magma', 0.45, 0.1, 0.015, 0xff3300, 0.7, {
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      });
      const eyeMat = makeSculptMat(vCol, null, 0.15, 0.1, 0, vCol, 2.1);

      // Tapered muscular demon torso
      const torso = new THREE.Mesh(
        makeLatheHullGeo(
          [
            [0.09, -0.24],
            [0.18, -0.10],
            [0.26, 0.12],
            [0.24, 0.24],
            [0.11, 0.30],
          ],
          18,
          1.12,
          0.88
        ),
        obsidianMat
      );
      body.add(torso);

      // Exposed blazing magma heart core framed by carved ribcage arcs
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 1), magmaCoreMat);
      core.position.set(0, 0.08, 0.19);
      body.add(core);
      for (const s of [-1, 1]) {
        for (let r = 0; r < 3; r++) {
          const rib = new THREE.Mesh(
            makeTaperedTubeGeo(
              [
                new THREE.Vector3(s * 0.21, 0.16 - r * 0.08, 0.05),
                new THREE.Vector3(s * 0.15, 0.12 - r * 0.08, 0.22),
                new THREE.Vector3(s * 0.05, 0.10 - r * 0.08, 0.24),
              ],
              0.026,
              0.016,
              8,
              6
            ),
            boneMat
          );
          body.add(rib);
        }
        // Spiked shoulder pauldrons
        const pauldron = new THREE.Mesh(makeBeveledArmorPlateGeo(0.20, 0.18, 0.032, 0.7), armorMat);
        pauldron.position.set(s * 0.27, 0.20, 0);
        pauldron.rotation.y = s * Math.PI * 0.45;
        pauldron.rotation.z = -s * 0.32;
        body.add(pauldron);
        const shSpike = new THREE.Mesh(makeCurvedHornGeo(0.14, 0.028, s as -1 | 1, 0.5, 0.9, 0.1), boneMat);
        shSpike.position.set(s * 0.28, 0.24, 0);
        body.add(shSpike);
      }

      // Sculpted demon head with swept ridged ram horns & fiery eyes
      const head = new THREE.Group();
      rig.headBaseY = 0.35;
      head.position.set(0, 0.35, 0.04);
      head.add(new THREE.Mesh(makeOrganicSkullGeo(0.19, 0.18, 0.19, 0.22, 0.22), obsidianMat));
      for (const s of [-1, 1]) {
        const horn = new THREE.Mesh(makeCurvedHornGeo(0.32, 0.054, s as -1 | 1, 0.95, 0.85, 0.14), boneMat);
        horn.position.set(s * 0.13, 0.12, -0.02);
        head.add(horn);
        const eye = makeSocketedEye(armorMat, eyeMat, null, armorMat, 0.048, s as -1 | 1, 0.34, false);
        eye.position.set(s * 0.088, 0.03, 0.19);
        eye.rotation.y = s * 0.22;
        head.add(eye);
        // Underbite tusks
        const tusk = new THREE.Mesh(makeCurvedClawGeo(0.085, 0.017, 0.45), boneMat);
        tusk.position.set(s * 0.068, -0.10, 0.16);
        tusk.rotation.z = -s * 0.18;
        head.add(tusk);
      }
      // Goat-style ember beard
      const beard = new THREE.Mesh(
        makeTaperedTubeGeo(
          [new THREE.Vector3(0, -0.14, 0.12), new THREE.Vector3(0, -0.24, 0.14), new THREE.Vector3(0, -0.28, 0.09)],
          0.048,
          0.01,
          8,
          6
        ),
        magmaCoreMat
      );
      head.add(beard);
      rig.head = head;
      body.add(head);

      // Sculpted veined bat wings with wrist talons
      for (const s of [-1, 1]) {
        const wing = makeSculptedBatWing(armorMat, wingMemMat, boneMat, s as -1 | 1, 0.62, 0.40);
        wing.position.set(s * 0.14, 0.18, -0.16);
        body.add(wing);
        if (s === -1) rig.leftWing = wing;
        else rig.rightWing = wing;
      }

      // Curved prehensile tail with beveled spade tip
      const tail = new THREE.Group();
      tail.position.set(0, -0.18, -0.16);
      const tPts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, -0.08, -0.22),
        new THREE.Vector3(0, 0.04, -0.44),
        new THREE.Vector3(0, 0.18, -0.58),
      ];
      tail.add(new THREE.Mesh(makeTaperedTubeGeo(tPts, 0.042, 0.016, 14, 8), obsidianMat));
      const spade = new THREE.Mesh(makeBeveledArmorPlateGeo(0.14, 0.16, 0.022, 0.25), magmaCoreMat);
      spade.position.set(0, 0.20, -0.60);
      spade.rotation.x = Math.PI * 0.25;
      tail.add(spade);
      rig.tail = tail;
      body.add(tail);

      // Articulated demon claw arms
      for (const s of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(s * 0.29, 0.10, 0.02);
        arm.add(
          new THREE.Mesh(
            makeTaperedTubeGeo(
              [new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * 0.04, -0.15, 0.03), new THREE.Vector3(s * 0.02, -0.28, 0.07)],
              0.056,
              0.042,
              8,
              8
            ),
            obsidianMat
          )
        );
        const hand = makeArticulatedHand(obsidianMat, armorMat, boneMat, s as -1 | 1, 3, 0.88);
        hand.position.set(s * 0.02, -0.29, 0.07);
        arm.add(hand);
        body.add(arm);
        if (s === -1) rig.leftArm = arm;
        else rig.rightArm = arm;
      }

      // Cloven hooved satyr legs
      for (const s of [-1, 1]) {
        const leg = buildDigitigradeLeg(obsidianMat, armorMat, boneMat, 1.0, 2);
        leg.position.set(s * 0.13, 0.34, 0);
        root.add(leg);
        if (s === -1) rig.leftLeg = leg;
        else rig.rightLeg = leg;
      }
      break;
    }

    /* ═══════════════════════════════════════════════════════════════
     * 3. DESERT — Golden Anubis / Scarab Solar Sentinel
     * ═══════════════════════════════════════════════════════════════ */
    case 'scarab_sentinel': {
      rig.bodyBaseY = 0.44;
      body.position.y = rig.bodyBaseY;

      const goldMat = registerFlash(makeSculptMat(pCol, 'gold_carved', 0.26, 0.86, 0.022));
      const lapisMat = registerFlash(makeSculptMat(sCol.clone().lerp(new THREE.Color(0x1e3a8a), 0.35), 'gold_carved', 0.38, 0.55, 0.018));
      const sunMat = makeSculptMat(vCol, null, 0.16, 0.2, 0, vCol, 1.8);
      const wrapMat = makeSculptMat(0xe7e0c9, 'fabric_tatter', 0.86, 0.04, 0.02);

      // Sculpted armored pharaoh thorax
      const thorax = new THREE.Mesh(
        makeLatheHullGeo(
          [
            [0.10, -0.24],
            [0.17, -0.06],
            [0.26, 0.16],
            [0.22, 0.28],
            [0.10, 0.30],
          ],
          16,
          1.12,
          0.84
        ),
        goldMat
      );
      body.add(thorax);

      // Pleated Usekh solar collar necklace
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16 + i * 0.036, 0.018, 6, 20), i % 2 === 0 ? lapisMat : goldMat);
        ring.rotation.x = Math.PI * 0.48;
        ring.position.set(0, 0.25 - i * 0.03, 0.02);
        body.add(ring);
      }

      // Winged scarab pectoral emblem
      const emblem = new THREE.Mesh(makeBeveledArmorPlateGeo(0.24, 0.20, 0.025, 0.55), lapisMat);
      emblem.position.set(0, 0.06, 0.19);
      body.add(emblem);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), sunMat);
      gem.position.set(0, 0.08, 0.23);
      body.add(gem);

      // Beveled waist shendyt kilt plates
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const flap = new THREE.Mesh(makeBeveledArmorPlateGeo(0.17, 0.22, 0.02, 0.72), i % 2 === 0 ? wrapMat : lapisMat);
        flap.position.set(Math.cos(a) * 0.14, -0.22, Math.sin(a) * 0.13);
        flap.rotation.y = -a + Math.PI / 2;
        flap.rotation.x = -0.18;
        body.add(flap);
      }

      // Hinged curved iridescent beetle elytra wings
      for (const s of [-1, 1]) {
        const wing = new THREE.Group();
        wing.position.set(s * 0.09, 0.18, -0.17);
        const shell = new THREE.Mesh(
          makeLatheHullGeo(
            [
              [0.02, -0.28],
              [0.12, -0.16],
              [0.14, 0.06],
              [0.09, 0.22],
              [0.01, 0.28],
            ],
            12,
            1.15,
            0.35
          ),
          lapisMat
        );
        shell.position.set(s * 0.11, -0.02, -0.03);
        shell.rotation.z = s * 0.22;
        wing.add(shell);
        const trim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.014, 6, 16, Math.PI), goldMat);
        trim.position.set(s * 0.11, 0.10, -0.03);
        trim.rotation.z = s * 0.22;
        wing.add(trim);
        body.add(wing);
        if (s === -1) rig.leftWing = wing;
        else rig.rightWing = wing;
      }

      // Floating Solar Sun-Disk Halo behind head (aligned at y=0.56 for animation)
      const halo = new THREE.Group();
      halo.position.set(0, 0.56, -0.16);
      halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.024, 8, 24), goldMat));
      halo.add(new THREE.Mesh(new THREE.CircleGeometry(0.14, 18), sunMat));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const ray = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.09, 4), goldMat);
        ray.position.set(Math.cos(a) * 0.30, Math.sin(a) * 0.30, 0);
        ray.rotation.z = a - Math.PI / 2;
        halo.add(ray);
      }
      body.add(halo);
      rig.halo = halo;

      // Sculpted Anubis Jackal Skull + striped Nemes hood & tall pointed ears
      const head = new THREE.Group();
      rig.headBaseY = 0.37;
      head.position.set(0, 0.37, 0.04);
      head.add(new THREE.Mesh(makeOrganicSkullGeo(0.145, 0.145, 0.21, 0.72, 0.12), darkMetal));
      // Swept nemes hood wings
      for (const s of [-1, 1]) {
        const hood = new THREE.Mesh(makeBeveledArmorPlateGeo(0.13, 0.28, 0.028, 0.55), lapisMat);
        hood.position.set(s * 0.14, 0.01, -0.04);
        hood.rotation.z = -s * 0.18;
        hood.rotation.y = s * 0.24;
        head.add(hood);
        // Tall sculpted jackal ears
        const ear = new THREE.Mesh(makeCurvedBladeGeo(0.24, 0.072, s * 0.02, 0.024, false), goldMat);
        ear.position.set(s * 0.085, 0.11, -0.02);
        ear.rotation.z = -s * 0.12;
        head.add(ear);
        const eye = makeSocketedEye(goldMat, sunMat, null, goldMat, 0.036, s as -1 | 1, 0.26, false);
        eye.position.set(s * 0.092, 0.045, 0.15);
        eye.rotation.y = s * 0.48;
        head.add(eye);
      }
      rig.head = head;
      body.add(head);

      // Left arm: solar buckler shield | Right arm: curved Khopesh blade
      for (const s of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(s * 0.29, 0.12, 0.02);
        arm.add(new THREE.Mesh(makeTaperedTubeGeo([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.24, 0.04)], 0.052, 0.04, 8, 8), wrapMat));
        const hand = makeArticulatedHand(darkMetal, goldMat, goldMat, s as -1 | 1, 3, 0.72);
        hand.position.set(0, -0.25, 0.04);
        arm.add(hand);
        if (s === -1) {
          const shield = new THREE.Mesh(makeBeveledArmorPlateGeo(0.24, 0.34, 0.026, 0.55), goldMat);
          shield.position.set(-0.08, -0.18, 0.08);
          shield.rotation.y = -Math.PI * 0.42;
          arm.add(shield);
          rig.leftArm = arm;
        } else {
          const blade = new THREE.Mesh(makeCurvedBladeGeo(0.46, 0.075, 0.16, 0.022, false), sunMat);
          blade.position.set(0.03, -0.25, 0.08);
          blade.rotation.x = Math.PI * 0.42;
          blade.rotation.z = -0.12;
          arm.add(blade);
          rig.rightArm = arm;
        }
        body.add(arm);
      }

      for (const s of [-1, 1]) {
        const leg = addPlateArmorLeg(wrapMat, goldMat, lapisMat, darkMetal, 1.0);
        leg.position.set(s * 0.13, 0.30, 0);
        root.add(leg);
        if (s === -1) rig.leftLeg = leg;
        else rig.rightLeg = leg;
      }
      break;
    }

    /* ═══════════════════════════════════════════════════════════════
     * 4. CANDY PARK — Sugar-Dusted Glossy Gummy Bear Warrior
     * ═══════════════════════════════════════════════════════════════ */
    case 'gummy_imp': {
      rig.bodyBaseY = 0.42;
      body.position.y = rig.bodyBaseY;

      const gummyMat = registerFlash(
        makeSculptMat(pCol, 'candy_sugar', 0.16, 0.04, 0.012, pCol, 0.16, {
          transparent: true,
          opacity: 0.94,
        })
      );
      const icingMat = registerFlash(makeSculptMat(0xfff7ed, 'candy_sugar', 0.24, 0.02, 0.01));
      const stripeMat = makeSculptMat(sCol, 'candy_sugar', 0.2, 0.05, 0.01, sCol, 0.18);
      const catchMat = makeSculptMat(0xffffff, null, 0.05, 0.0, 0, 0xffffff, 1.2);
      const pupilMat = makeSculptMat(0x1e1b2e, null, 0.08, 0.1, 0);

      // Plump sculpted gummy torso
      const torso = new THREE.Mesh(
        makeLatheHullGeo(
          [
            [0.14, -0.22],
            [0.29, -0.09],
            [0.30, 0.08],
            [0.24, 0.22],
            [0.11, 0.28],
          ],
          20,
          1.08,
          0.96
        ),
        gummyMat
      );
      body.add(torso);

      // Glossy belly heart patch
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), icingMat);
      belly.scale.set(1.0, 1.12, 0.45);
      belly.position.set(0, -0.02, 0.21);
      body.add(belly);

      // Scalloped frosting neck ruff with colorful sprinkles
      const ruff = new THREE.Mesh(buildFrostingRuffGeo(0.29, 10), icingMat);
      ruff.rotation.x = Math.PI / 2;
      ruff.position.set(0, 0.26, 0);
      body.add(ruff);
      const sprinkleColors = [0xf43f5e, 0xfacc15, 0x38bdf8, 0x4ade80, 0xc084fc];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const sp = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.012, 0.042, 4, 6),
          makeSculptMat(sprinkleColors[i % sprinkleColors.length], null, 0.22, 0.05)
        );
        sp.position.set(Math.cos(a) * 0.24, 0.285, Math.sin(a) * 0.24);
        sp.rotation.set(Math.PI / 2, 0, a + 0.7);
        body.add(sp);
      }

      // Giant swirling ribbon lollipop backpack
      const lolli = new THREE.Group();
      lolli.position.set(0, 0.14, -0.28);
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.44, 8), icingMat);
      stick.position.y = -0.18;
      lolli.add(stick);
      lolli.add(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 10, 24), stripeMat));
      lolli.add(new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.036, 10, 18), icingMat));
      lolli.add(new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), makeSculptMat(vCol, null, 0.16, 0.05, 0, vCol, 0.9)));
      body.add(lolli);
      rig.backProp = lolli;

      // Sculpted cute-fierce bear head with snout, button nose, cupped ears & catchlight eyes
      const head = new THREE.Group();
      rig.headBaseY = 0.40;
      head.position.set(0, 0.40, 0.02);
      head.add(new THREE.Mesh(makeOrganicSkullGeo(0.24, 0.21, 0.22, 0.12, 0.18), gummyMat));
      const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 10), icingMat);
      muzzle.scale.set(1.22, 0.85, 0.88);
      muzzle.position.set(0, -0.04, 0.19);
      head.add(muzzle);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), pupilMat);
      nose.scale.set(1.25, 0.85, 0.85);
      nose.position.set(0, -0.01, 0.275);
      head.add(nose);

      for (const s of [-1, 1]) {
        const ear = new THREE.Group();
        ear.position.set(s * 0.19, 0.19, -0.02);
        ear.add(new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.034, 8, 16), gummyMat));
        const inner = new THREE.Mesh(new THREE.CircleGeometry(0.056, 12), icingMat);
        inner.position.z = 0.018;
        ear.add(inner);
        head.add(ear);

        const eye = new THREE.Group();
        eye.position.set(s * 0.095, 0.055, 0.20);
        eye.add(new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), pupilMat));
        const glint = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 6), catchMat);
        glint.position.set(s * -0.015, 0.018, 0.038);
        eye.add(glint);
        head.add(eye);
      }
      rig.head = head;
      body.add(head);

      // Plush mittens + candy-cane mallet in right hand
      for (const s of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(s * 0.30, 0.08, 0.04);
        arm.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.16, 6, 10), gummyMat));
        const mit = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), icingMat);
        mit.position.set(0, -0.16, 0.02);
        arm.add(mit);
        if (s === 1) {
          const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.48, 8), icingMat);
          handle.position.set(0.02, -0.16, 0.14);
          handle.rotation.x = Math.PI * 0.45;
          arm.add(handle);
          const mallet = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.22, 12), stripeMat);
          mallet.position.set(0.02, -0.16, 0.38);
          mallet.rotation.z = Math.PI / 2;
          arm.add(mallet);
        }
        body.add(arm);
        if (s === -1) rig.leftArm = arm;
        else rig.rightArm = arm;
      }

      for (const s of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(s * 0.14, 0.26, 0);
        const stub = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.12, 6, 10), gummyMat);
        stub.position.y = -0.10;
        leg.add(stub);
        const pad = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), icingMat);
        pad.scale.set(1.05, 0.65, 1.35);
        pad.position.set(0, -0.20, 0.045);
        leg.add(pad);
        root.add(leg);
        if (s === -1) rig.leftLeg = leg;
        else rig.rightLeg = leg;
      }
      break;
    }

    /* ═══════════════════════════════════════════════════════════════
     * 5. FACTORY — Planeta Ômega Automated Combat Robots (4 Archetypes)
     * ═══════════════════════════════════════════════════════════════ */
    case 'gear_automaton': {
      rig.bodyBaseY = 0.46;
      body.position.y = rig.bodyBaseY;

      const alloyMat = registerFlash(makeSculptMat(pCol, 'imperial_alloy', 0.30, 0.78, 0.022));
      const trimMat = registerFlash(makeSculptMat(sCol, 'riveted_iron', 0.36, 0.82, 0.02));
      const coreGlowMat = makeSculptMat(vCol, null, 0.14, 0.12, 0.01, vCol, 2.2);
      const steelSlateMat = registerFlash(makeSculptMat(0x273449, 'riveted_iron', 0.42, 0.76, 0.02));

      if (archetype === 'tank') {
        // MechaLoader — Heavy industrial yellow/red hydraulic loader mech with pinch claws
        body.add(
          new THREE.Mesh(
            makeLatheHullGeo(
              [
                [0.16, -0.24],
                [0.32, -0.10],
                [0.36, 0.08],
                [0.33, 0.25],
                [0.20, 0.32],
              ],
              16,
              1.18,
              0.94
            ),
            alloyMat
          )
        );

        const frontPlate = new THREE.Mesh(makeBeveledArmorPlateGeo(0.42, 0.26, 0.05, 0.72), trimMat);
        frontPlate.position.set(0, 0.04, 0.28);
        body.add(frontPlate);
        const core = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 12), coreGlowMat);
        core.rotation.x = Math.PI / 2;
        core.position.set(0, 0.04, 0.31);
        body.add(core);

        // Dual dorsal power exhausts
        for (const s of [-1, 1]) {
          const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.30, 10), steelSlateMat);
          stack.position.set(s * 0.18, 0.34, -0.18);
          stack.rotation.x = -0.18;
          body.add(stack);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.06, 0.05, 10), trimMat);
          cap.position.set(s * 0.18, 0.50, -0.21);
          body.add(cap);
        }

        const head = new THREE.Group();
        rig.headBaseY = 0.38;
        head.position.set(0, 0.38, 0.04);
        head.add(new THREE.Mesh(makeBeveledArmorPlateGeo(0.32, 0.20, 0.14, 0.75), alloyMat));
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.062, 0.06), coreGlowMat);
        visor.position.set(0, 0.02, 0.13);
        head.add(visor);
        rig.head = head;
        body.add(head);

        for (const s of [-1, 1]) {
          const arm = new THREE.Group();
          arm.position.set(s * 0.40, 0.12, 0);
          const pauldron = new THREE.Mesh(makeBeveledArmorPlateGeo(0.22, 0.20, 0.045, 0.68), trimMat);
          pauldron.rotation.y = s * Math.PI * 0.44;
          arm.add(pauldron);
          const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.26, 10), steelSlateMat);
          boom.position.y = -0.15;
          arm.add(boom);
          const claw = makeArticulatedHand(darkMetal, trimMat, coreGlowMat, s as -1 | 1, 2, 1.08);
          claw.position.y = -0.28;
          arm.add(claw);
          body.add(arm);
          if (s === -1) rig.leftArm = arm;
          else rig.rightArm = arm;
        }
      } else if (archetype === 'striker') {
        // Dronex — Agile cobalt/cyan aerodynamic hovering-thruster assault drone
        rig.bodyBaseY = 0.56;
        body.position.y = rig.bodyBaseY;

        body.add(
          new THREE.Mesh(
            makeLatheHullGeo(
              [
                [0.10, -0.24],
                [0.24, -0.06],
                [0.28, 0.12],
                [0.22, 0.26],
                [0.11, 0.30],
              ],
              16,
              1.12,
              0.88
            ),
            alloyMat
          )
        );
        const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.022, 8, 18), coreGlowMat);
        coreRing.position.set(0, 0.06, 0.24);
        body.add(coreRing);

        // Swept aerodynamic thruster wings
        for (const s of [-1, 1]) {
          const wing = new THREE.Group();
          wing.position.set(s * 0.24, 0.14, -0.10);
          const fin = new THREE.Mesh(makeCurvedBladeGeo(0.42, 0.12, s * 0.06, 0.024, false), trimMat);
          fin.rotation.z = -s * 1.12;
          wing.add(fin);
          const trimLed = new THREE.Mesh(makeCurvedBladeGeo(0.30, 0.032, s * 0.04, 0.014, false), coreGlowMat);
          trimLed.position.set(s * 0.04, 0.02, 0.02);
          trimLed.rotation.z = -s * 1.12;
          wing.add(trimLed);
          body.add(wing);
          if (s === -1) rig.leftWing = wing;
          else rig.rightWing = wing;
        }

        const head = new THREE.Group();
        rig.headBaseY = 0.35;
        head.position.set(0, 0.35, 0.04);
        head.add(new THREE.Mesh(makeOrganicSkullGeo(0.17, 0.15, 0.21, 0.55, 0.20), alloyMat));
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.052, 0.07), coreGlowMat);
        visor.position.set(0, 0.02, 0.19);
        head.add(visor);
        rig.head = head;
        body.add(head);

        for (const s of [-1, 1]) {
          const arm = new THREE.Group();
          arm.position.set(s * 0.30, 0.10, 0.02);
          arm.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.22, 10), steelSlateMat).translateY(-0.11));
          const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.12, 10), coreGlowMat);
          emitter.position.y = -0.24;
          arm.add(emitter);
          body.add(arm);
          if (s === -1) rig.leftArm = arm;
          else rig.rightArm = arm;
        }
      } else if (archetype === 'walker') {
        // MechaGuard — Armored slate-steel & orange fortress unit with visor slit and buckler pauldrons
        body.add(
          new THREE.Mesh(
            makeLatheHullGeo(
              [
                [0.15, -0.25],
                [0.27, -0.10],
                [0.30, 0.08],
                [0.28, 0.24],
                [0.16, 0.30],
              ],
              16,
              1.08,
              0.92
            ),
            steelSlateMat
          )
        );
        const chestBuckler = new THREE.Mesh(makeBeveledArmorPlateGeo(0.36, 0.26, 0.055, 0.78), alloyMat);
        chestBuckler.position.set(0, 0.05, 0.25);
        body.add(chestBuckler);
        const reactorBar = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.055, 0.04), coreGlowMat);
        reactorBar.position.set(0, 0.06, 0.285);
        body.add(reactorBar);

        const rotor = new THREE.Group();
        rotor.position.set(0, 0.12, -0.30);
        rotor.add(new THREE.Mesh(makeSpokedGearGeo(0.24, 0.065, 8, 0.04), trimMat));
        body.add(rotor);
        rig.backProp = rotor;

        const head = new THREE.Group();
        rig.headBaseY = 0.36;
        head.position.set(0, 0.36, 0.03);
        head.add(new THREE.Mesh(makeBeveledArmorPlateGeo(0.28, 0.22, 0.13, 0.72), steelSlateMat));
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.048, 0.06), coreGlowMat);
        visor.position.set(0, 0.02, 0.12);
        head.add(visor);
        rig.head = head;
        body.add(head);

        for (const s of [-1, 1]) {
          const arm = new THREE.Group();
          arm.position.set(s * 0.34, 0.11, 0);
          const shield = new THREE.Mesh(makeBeveledArmorPlateGeo(0.18, 0.24, 0.045, 0.76), trimMat);
          shield.rotation.y = s * Math.PI * 0.45;
          arm.add(shield);
          const gauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.14), alloyMat);
          gauntlet.position.y = -0.18;
          arm.add(gauntlet);
          body.add(arm);
          if (s === -1) rig.leftArm = arm;
          else rig.rightArm = arm;
        }
      } else {
        // Robo-Bomba ('scout') — Fast crimson/amber bomb-chassis demolition bot
        body.add(new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 14), alloyMat));
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.028, 8, 22), trimMat);
        band.rotation.x = Math.PI / 2;
        body.add(band);

        const fuseStack = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.18, 10), steelSlateMat);
        fuseStack.position.set(0, 0.26, -0.06);
        body.add(fuseStack);
        const beaconTip = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), coreGlowMat);
        beaconTip.position.set(0, 0.37, -0.06);
        body.add(beaconTip);

        const head = new THREE.Group();
        rig.headBaseY = 0.24;
        head.position.set(0, 0.24, 0.10);
        head.add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), steelSlateMat));
        const optic = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), coreGlowMat);
        optic.position.set(0, 0.02, 0.12);
        head.add(optic);
        rig.head = head;
        body.add(head);

        for (const s of [-1, 1]) {
          const arm = new THREE.Group();
          arm.position.set(s * 0.29, 0.04, 0.04);
          arm.add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.20, 8), trimMat).translateY(-0.10));
          const clamp = makeArticulatedHand(darkMetal, trimMat, coreGlowMat, s as -1 | 1, 2, 0.84);
          clamp.position.y = -0.22;
          arm.add(clamp);
          body.add(arm);
          if (s === -1) rig.leftArm = arm;
          else rig.rightArm = arm;
        }
      }

      for (const s of [-1, 1]) {
        const leg = addPlateArmorLeg(darkMetal, steelSlateMat, trimMat, darkMetal, archetype === 'tank' ? 1.10 : 1.0);
        leg.position.set(s * (archetype === 'tank' ? 0.17 : 0.14), 0.30, 0);
        root.add(leg);
        if (s === -1) rig.leftLeg = leg;
        else rig.rightLeg = leg;
      }
      break;
    }

    /* ═══════════════════════════════════════════════════════════════
     * 6. TOXIC SEWER — Bubbling Mutant Sludge Creature
     * ═══════════════════════════════════════════════════════════════ */
    case 'sludge_creature': {
      rig.bodyBaseY = 0.40;
      body.position.y = rig.bodyBaseY;

      const oozeMat = registerFlash(
        makeSculptMat(pCol, 'toxic_ooze', 0.22, 0.08, 0.032, sCol, 0.95, {
          transparent: true,
          opacity: 0.92,
        })
      );
      const rustMat = makeSculptMat(0x57362b, 'riveted_iron', 0.82, 0.42, 0.03);
      const valveMat = makeSculptMat(0xdc2626, 'riveted_iron', 0.42, 0.55, 0.016);
      const eyeGlowMat = makeSculptMat(vCol, null, 0.14, 0.1, 0, vCol, 2.0);
      const pupilMat = makeSculptMat(0x052e16, null, 0.1, 0.1, 0);

      // Rippled ooze body with flared puddle skirt
      body.add(
        new THREE.Mesh(
          makeLatheHullGeo(
            [
              [0.36, -0.34],
              [0.24, -0.20],
              [0.31, -0.04],
              [0.28, 0.16],
              [0.21, 0.30],
              [0.09, 0.38],
            ],
            20,
            1.08,
            0.96
          ),
          oozeMat
        )
      );

      // Gaping jagged-tooth maw
      const mawBack = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), makeSculptMat(0x052e16, null, 0.5, 0.05));
      mawBack.scale.set(1.3, 0.72, 0.45);
      mawBack.position.set(0, -0.04, 0.24);
      body.add(mawBack);
      for (let i = -3; i <= 3; i++) {
        const up = new THREE.Mesh(makeCurvedClawGeo(0.052, 0.012, 0.2), boneMat);
        up.position.set(i * 0.036, 0.035, 0.28 - Math.abs(i) * 0.012);
        up.rotation.x = Math.PI;
        body.add(up);
      }

      // 3 Asymmetric stalked glowing eyes with fleshy sockets & slit pupils
      const head = new THREE.Group();
      rig.headBaseY = 0.24;
      head.position.set(0, 0.24, 0.02);
      const eyeDefs: Array<[number, number, number, number, -1 | 1]> = [
        [-0.14, 0.12, 0.19, 0.064, -1],
        [0.12, 0.18, 0.17, 0.082, 1],
        [0.0, 0.03, 0.24, 0.048, 1],
      ];
      for (const [ex, ey, ez, er, side] of eyeDefs) {
        head.add(
          new THREE.Mesh(
            makeTaperedTubeGeo([new THREE.Vector3(ex * 0.6, 0.02, 0.04), new THREE.Vector3(ex, ey, ez - 0.04)], 0.032, 0.026, 8, 6),
            oozeMat
          )
        );
        const eye = makeSocketedEye(oozeMat, eyeGlowMat, pupilMat, null, er, side, 0.1, true);
        eye.position.set(ex, ey, ez);
        head.add(eye);
      }

      // Corroded flanged sewer pipe + spoked red valve wheel crown
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 12), rustMat);
      pipe.position.set(0.04, 0.26, -0.05);
      pipe.rotation.z = -0.22;
      head.add(pipe);
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.036, 12), rustMat);
      flange.position.set(0.062, 0.35, -0.05);
      flange.rotation.z = -0.22;
      head.add(flange);
      const valve = new THREE.Mesh(makeSpokedGearGeo(0.15, 0.032, 6, 0.026), valveMat);
      valve.rotation.x = Math.PI / 2;
      valve.position.set(0.08, 0.42, -0.05);
      head.add(valve);
      rig.head = head;
      body.add(head);

      // Sweeping tapered tentacle arms with toxic nodules
      for (const s of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(s * 0.28, 0.06, 0.04);
        const tentPts = [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(s * 0.12, -0.10, 0.08),
          new THREE.Vector3(s * 0.10, -0.24, 0.18),
          new THREE.Vector3(s * 0.04, -0.34, 0.22),
        ];
        arm.add(new THREE.Mesh(makeTaperedTubeGeo(tentPts, 0.072, 0.022, 12, 8, 0.14, 5), oozeMat));
        body.add(arm);
        if (s === -1) rig.leftArm = arm;
        else rig.rightArm = arm;
      }

      // Orbiting translucent toxic bubbles
      const orbitals: THREE.Object3D[] = [];
      for (let i = 0; i < 4; i++) {
        const bub = new THREE.Mesh(new THREE.SphereGeometry(0.055 + (i % 2) * 0.02, 10, 8), eyeGlowMat);
        body.add(bub);
        orbitals.push(bub);
      }
      rig.orbitals = orbitals;
      break;
    }

    /* ═══════════════════════════════════════════════════════════════
     * 7. ICE CASTLE — Floating Glacial Crystal Valkyrie Sprite
     * ═══════════════════════════════════════════════════════════════ */
    case 'frost_sprite': {
      rig.bodyBaseY = 0.56;
      body.position.y = rig.bodyBaseY;

      const iceMat = registerFlash(
        makeSculptMat(pCol, 'ice_crystal', 0.14, 0.22, 0.025, sCol, 0.35, {
          transparent: true,
          opacity: 0.92,
        })
      );
      const trimMat = registerFlash(makeSculptMat(sCol, 'ice_crystal', 0.18, 0.65, 0.018));
      const coreMat = makeSculptMat(vCol, null, 0.1, 0.2, 0, vCol, 2.2);

      // Faceted crystalline corset torso wrapping glowing heart
      const torso = new THREE.Mesh(
        makeLatheHullGeo(
          [
            [0.04, -0.34],
            [0.14, -0.14],
            [0.24, 0.10],
            [0.20, 0.24],
            [0.09, 0.28],
          ],
          8,
          1.0,
          0.86
        ),
        iceMat
      );
      body.add(torso);
      body.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), coreMat).translateZ(0.16).translateY(0.06));

      // Jagged ice-shard waist skirt & collar
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const skirt = new THREE.Mesh(makeCurvedBladeGeo(0.32, 0.085, 0.04, 0.02, false), i % 2 === 0 ? iceMat : trimMat);
        skirt.position.set(Math.cos(a) * 0.14, -0.08, Math.sin(a) * 0.14);
        skirt.rotation.set(Math.PI, -a + Math.PI / 2, 0.28);
        body.add(skirt);
      }

      // Sculpted 6-feather crystalline wings
      for (const s of [-1, 1]) {
        const wing = buildCrystalFeatherWing(trimMat, iceMat, coreMat, s as -1 | 1, 1.05);
        wing.position.set(s * 0.16, 0.16, -0.14);
        body.add(wing);
        if (s === -1) rig.leftWing = wing;
        else rig.rightWing = wing;
      }

      // Angular Valkyrie Ice Helm with swept crown spires & diamond eyes
      const head = new THREE.Group();
      rig.headBaseY = 0.36;
      head.position.set(0, 0.36, 0.02);
      head.add(new THREE.Mesh(makeOrganicSkullGeo(0.155, 0.185, 0.175, 0.18, 0.16), trimMat));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        const spire = new THREE.Mesh(makeCurvedBladeGeo(i === 2 ? 0.26 : 0.19, 0.048, 0, 0.018, false), coreMat);
        spire.position.set(Math.cos(a) * 0.11, 0.14, Math.sin(a) * 0.11);
        spire.rotation.y = -a;
        spire.rotation.z = -Math.cos(a) * 0.28;
        head.add(spire);
      }
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), coreMat);
        eye.scale.set(1.2, 0.65, 0.5);
        eye.position.set(s * 0.072, 0.02, 0.165);
        eye.rotation.z = -s * 0.25;
        head.add(eye);
      }
      rig.head = head;
      body.add(head);

      // Floating beveled frost-shard tempest halo
      const halo = new THREE.Group();
      halo.position.set(0, 0.10, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), i % 2 === 0 ? coreMat : iceMat);
        shard.scale.set(0.55, 1.85, 0.55);
        shard.position.set(Math.cos(a) * 0.44, Math.sin(i * 1.4) * 0.07, Math.sin(a) * 0.44);
        halo.add(shard);
      }
      body.add(halo);
      rig.halo = halo;

      // Floating articulated gauntlets + beveled ice lance
      for (const s of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(s * 0.34, 0.12, 0.06);
        const hand = makeArticulatedHand(iceMat, trimMat, coreMat, s as -1 | 1, 3, 0.78);
        arm.add(hand);
        if (s === 1) {
          const lance = new THREE.Mesh(makeCurvedBladeGeo(0.52, 0.062, 0.02, 0.02, false), coreMat);
          lance.position.set(0.03, -0.02, 0.04);
          lance.rotation.x = Math.PI * 0.45;
          arm.add(lance);
          rig.rightArm = arm;
        } else {
          rig.leftArm = arm;
        }
        body.add(arm);
      }
      break;
    }

    /* ═══════════════════════════════════════════════════════════════
     * 8. HAUNTED GRAVEYARD — Gothic Ribbed Jack-o'-Lantern Reaper
     * ═══════════════════════════════════════════════════════════════ */
    case 'grave_reaper': {
      rig.bodyBaseY = 0.52;
      body.position.y = rig.bodyBaseY;

      const cloakMat = registerFlash(
        makeSculptMat(pCol, 'fabric_tatter', 0.88, 0.05, 0.032, undefined, 0, {
          side: THREE.DoubleSide,
        })
      );
      const pumpkinMat = registerFlash(makeSculptMat(0xea580c, 'bark', 0.62, 0.04, 0.022));
      const hatMat = registerFlash(makeSculptMat(sCol.clone().multiplyScalar(0.55), 'fabric_tatter', 0.84, 0.06, 0.025));
      const soulMat = makeSculptMat(vCol, null, 0.12, 0.1, 0, vCol, 2.3);
      const vineMat = makeSculptMat(0x166534, 'bark', 0.78, 0.05, 0.02);

      // Tattered woven outer cloak & inner shadow mantle
      body.add(new THREE.Mesh(buildTatteredCloakGeo(0.21, 0.42, 0.72, 22), cloakMat).translateY(-0.08));
      body.add(new THREE.Mesh(buildTatteredCloakGeo(0.28, 0.36, 0.28, 16), hatMat).translateY(0.18));

      // Visible skeletal ribcage inside chest split
      for (let r = 0; r < 3; r++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.11 - r * 0.015, 0.016, 6, 14, Math.PI), boneMat);
        rib.position.set(0, 0.14 - r * 0.075, 0.12);
        rib.rotation.x = Math.PI * 0.12;
        body.add(rib);
      }
      // Bone skull shoulder clasps
      for (const s of [-1, 1]) {
        const clasp = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055, 0), boneMat);
        clasp.position.set(s * 0.22, 0.24, 0.09);
        body.add(clasp);
      }

      // Deeply ribbed carved Jack-o'-Lantern head with glowing carved face & crooked witch hat
      const head = new THREE.Group();
      rig.headBaseY = 0.38;
      head.position.set(0, 0.38, 0.02);
      head.add(new THREE.Mesh(makeRibbedPumpkinGeo(0.23, 10), pumpkinMat));

      // Carved glowing eyes, nose & jagged grin
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.082, 3), soulMat);
        eye.position.set(s * 0.085, 0.045, 0.215);
        eye.rotation.z = -s * 0.22;
        head.add(eye);
      }
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.044, 3), soulMat);
      nose.position.set(0, -0.01, 0.235);
      head.add(nose);
      for (let i = -2; i <= 2; i++) {
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.034, 0.028), soulMat);
        tooth.position.set(i * 0.036, -0.085 + Math.abs(i) * 0.014, 0.21 - Math.abs(i) * 0.016);
        head.add(tooth);
      }

      // Gnarled stem + leaf curling out beside buckled witch hat
      const stem = new THREE.Mesh(
        makeTaperedTubeGeo(
          [new THREE.Vector3(0.06, 0.16, -0.06), new THREE.Vector3(0.16, 0.28, -0.10), new THREE.Vector3(0.24, 0.25, -0.08)],
          0.032,
          0.012,
          8,
          6
        ),
        vineMat
      );
      head.add(stem);

      // Crooked buckled witch hat
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.028, 18), hatMat);
      brim.position.set(-0.02, 0.17, 0);
      brim.rotation.z = 0.12;
      head.add(brim);
      const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.026, 8, 18), makeSculptMat(0xd97706, 'gold_carved', 0.3, 0.85));
      hatBand.rotation.x = Math.PI / 2;
      hatBand.position.set(-0.02, 0.20, 0);
      hatBand.rotation.y = 0.12;
      head.add(hatBand);
      const conePts = [
        new THREE.Vector3(-0.02, 0.19, 0),
        new THREE.Vector3(-0.06, 0.34, -0.03),
        new THREE.Vector3(-0.15, 0.44, -0.12),
      ];
      head.add(new THREE.Mesh(makeTaperedTubeGeo(conePts, 0.16, 0.016, 12, 12), hatMat));
      rig.head = head;
      body.add(head);

      // Articulated skeletal arms + dangling iron cage Soul Lantern
      for (const s of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(s * 0.28, 0.14, 0.04);
        arm.add(new THREE.Mesh(makeTaperedTubeGeo([new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * 0.04, -0.22, 0.08)], 0.036, 0.024, 8, 6), boneMat));
        const hand = makeArticulatedHand(boneMat, cloakMat, boneMat, s as -1 | 1, 3, 0.75);
        hand.position.set(s * 0.04, -0.24, 0.09);
        arm.add(hand);
        if (s === 1) {
          const lantern = makeCageLantern(darkMetal, soulMat, 1.05);
          lantern.position.set(0.06, -0.34, 0.14);
          arm.add(lantern);
          rig.lantern = lantern;
          rig.rightArm = arm;
        } else {
          rig.leftArm = arm;
        }
        body.add(arm);
      }
      break;
    }

    /* ═══════════════════════════════════════════════════════════════
     * 9. CYBERPUNK — Carbon-Fiber Kitsune Ronin Drone
     * ═══════════════════════════════════════════════════════════════ */
    case 'cyber_ronin': {
      rig.bodyBaseY = 0.46;
      body.position.y = rig.bodyBaseY;

      const carbonMat = registerFlash(makeSculptMat(pCol, 'cyber_carbon', 0.34, 0.62, 0.022, vCol, 0.45));
      const armorMat = registerFlash(makeSculptMat(sCol, 'imperial_alloy', 0.26, 0.84, 0.018));
      const neonMat = makeSculptMat(vCol, null, 0.12, 0.2, 0, vCol, 2.3);

      // Sleek carbon-fiber thorax
      body.add(
        new THREE.Mesh(
          makeLatheHullGeo(
            [
              [0.09, -0.22],
              [0.16, -0.04],
              [0.26, 0.16],
              [0.21, 0.26],
              [0.10, 0.29],
            ],
            16,
            1.1,
            0.82
          ),
          carbonMat
        )
      );

      // Beveled samurai kabuto chest & hip tassets
      const chest = new THREE.Mesh(makeBeveledArmorPlateGeo(0.32, 0.22, 0.032, 0.68), armorMat);
      chest.position.set(0, 0.08, 0.17);
      body.add(chest);
      for (const s of [-1, 1]) {
        const tasset = new THREE.Mesh(makeBeveledArmorPlateGeo(0.18, 0.22, 0.024, 0.78), armorMat);
        tasset.position.set(s * 0.20, -0.14, 0.04);
        tasset.rotation.z = -s * 0.26;
        tasset.rotation.y = s * 0.45;
        body.add(tasset);
      }

      // 4 Angled neon holographic katana-blade wings on servo hinges
      for (const s of [-1, 1]) {
        const wing = new THREE.Group();
        wing.position.set(s * 0.16, 0.18, -0.18);
        const upperBlade = new THREE.Mesh(makeCurvedBladeGeo(0.58, 0.072, s * 0.08, 0.02, false), neonMat);
        upperBlade.rotation.z = -s * 1.18;
        upperBlade.rotation.y = -s * 0.22;
        wing.add(upperBlade);
        const lowerBlade = new THREE.Mesh(makeCurvedBladeGeo(0.46, 0.056, s * 0.06, 0.018, false), armorMat);
        lowerBlade.position.y = -0.10;
        lowerBlade.rotation.z = -s * 1.48;
        lowerBlade.rotation.y = -s * 0.22;
        wing.add(lowerBlade);
        body.add(wing);
        if (s === -1) rig.leftWing = wing;
        else rig.rightWing = wing;
      }

      // Angular Kitsune fox-mask helm with glowing visor slit & swept double ears
      const head = new THREE.Group();
      rig.headBaseY = 0.36;
      head.position.set(0, 0.36, 0.04);
      head.add(new THREE.Mesh(makeOrganicSkullGeo(0.165, 0.165, 0.195, 0.48, 0.24), armorMat));
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.044, 0.08), neonMat);
      visor.position.set(0, 0.02, 0.19);
      head.add(visor);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(makeCurvedBladeGeo(0.25, 0.078, s * 0.04, 0.022, false), carbonMat);
        ear.position.set(s * 0.11, 0.12, -0.02);
        ear.rotation.z = -s * 0.24;
        head.add(ear);
        const earEdge = new THREE.Mesh(makeCurvedBladeGeo(0.19, 0.022, s * 0.03, 0.014, false), neonMat);
        earEdge.position.set(s * 0.11, 0.12, 0.015);
        earEdge.rotation.z = -s * 0.24;
        head.add(earEdge);
      }
      rig.head = head;
      body.add(head);

      // Servo arms + curved neon katana
      for (const s of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(s * 0.30, 0.12, 0);
        arm.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.24, 10), carbonMat).translateY(-0.12));
        const hand = makeArticulatedHand(darkMetal, armorMat, neonMat, s as -1 | 1, 3, 0.72);
        hand.position.y = -0.24;
        arm.add(hand);
        if (s === 1) {
          const katana = new THREE.Mesh(makeCurvedBladeGeo(0.56, 0.048, 0.10, 0.016, false), neonMat);
          katana.position.set(0.03, -0.24, 0.06);
          katana.rotation.x = Math.PI * 0.44;
          arm.add(katana);
          rig.rightArm = arm;
        } else {
          rig.leftArm = arm;
        }
        body.add(arm);
      }

      for (const s of [-1, 1]) {
        const leg = addPlateArmorLeg(carbonMat, armorMat, neonMat, darkMetal, 1.0);
        leg.position.set(s * 0.14, 0.30, 0);
        root.add(leg);
        if (s === -1) rig.leftLeg = leg;
        else rig.rightLeg = leg;
      }
      break;
    }

    /* ═══════════════════════════════════════════════════════════════
     * 10. SPACE STATION — Imperial Alien Trooper
     * ═══════════════════════════════════════════════════════════════ */
    case 'alien_trooper':
    default: {
      rig.bodyBaseY = 0.44;
      body.position.y = rig.bodyBaseY;

      const hullMat = registerFlash(makeSculptMat(pCol, 'imperial_alloy', 0.28, 0.76, 0.02));
      const trimMat = registerFlash(makeSculptMat(sCol, 'gold_carved', 0.22, 0.88, 0.018));
      const visorMat = makeSculptMat(vCol, null, 0.1, 0.15, 0, vCol, 2.1);

      // Brushed imperial alloy thorax with pulsing core ring
      body.add(
        new THREE.Mesh(
          makeLatheHullGeo(
            [
              [0.11, -0.24],
              [0.19, -0.06],
              [0.27, 0.14],
              [0.24, 0.26],
              [0.12, 0.30],
            ],
            18,
            1.08,
            0.88
          ),
          hullMat
        )
      );
      const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.02, 8, 18), trimMat);
      coreRing.position.set(0, 0.08, 0.225);
      body.add(coreRing);
      body.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), visorMat).translateY(0.08).translateZ(0.235));

      // Eagle-wing beveled shoulder pauldrons
      for (const s of [-1, 1]) {
        const pauldron = new THREE.Mesh(makeBeveledArmorPlateGeo(0.22, 0.18, 0.032, 0.62), trimMat);
        pauldron.position.set(s * 0.29, 0.20, 0);
        pauldron.rotation.y = s * Math.PI * 0.45;
        pauldron.rotation.z = -s * 0.42;
        body.add(pauldron);
      }

      // Utility belt pods
      const belt = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.024, 8, 20), trimMat);
      belt.rotation.x = Math.PI / 2;
      belt.position.y = -0.14;
      body.add(belt);
      for (let i = -1; i <= 1; i += 2) {
        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.085, 0.065), darkMetal);
        pod.position.set(i * 0.19, -0.15, 0.02);
        body.add(pod);
      }

      // Counter-rotating golden celestial command halo (aligned y=0.56 for animation)
      const halo = new THREE.Group();
      halo.position.set(0, 0.56, -0.16);
      halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.022, 8, 24), trimMat));
      halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.015, 6, 20), visorMat).rotateX(Math.PI * 0.3));
      body.add(halo);
      rig.halo = halo;

      // Domed imperial bio-helm with crest fin & triple optic cluster
      const head = new THREE.Group();
      rig.headBaseY = 0.37;
      head.position.set(0, 0.37, 0.02);
      head.add(new THREE.Mesh(makeOrganicSkullGeo(0.20, 0.22, 0.21, 0.18, 0.12), hullMat));
      const crest = new THREE.Mesh(makeCurvedBladeGeo(0.16, 0.048, -0.04, 0.022, false), trimMat);
      crest.position.set(0, 0.18, 0.06);
      crest.rotation.y = Math.PI / 2;
      head.add(crest);
      const visorBand = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.12), darkMetal);
      visorBand.position.set(0, 0.02, 0.17);
      head.add(visorBand);
      for (const ox of [-0.085, 0, 0.085]) {
        const optic = new THREE.Mesh(new THREE.SphereGeometry(ox === 0 ? 0.04 : 0.028, 10, 8), visorMat);
        optic.position.set(ox, ox === 0 ? 0.036 : 0.015, 0.235);
        head.add(optic);
      }
      rig.head = head;
      body.add(head);

      // Articulated armored arms + imperial plasma baton
      for (const s of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(s * 0.33, 0.10, 0);
        arm.add(new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.046, 0.24, 10), hullMat).translateY(-0.12));
        const hand = makeArticulatedHand(darkMetal, trimMat, trimMat, s as -1 | 1, 3, 0.78);
        hand.position.y = -0.24;
        arm.add(hand);
        if (s === 1) {
          const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 8), trimMat);
          baton.position.set(0.02, -0.24, 0.14);
          baton.rotation.x = Math.PI * 0.46;
          arm.add(baton);
          arm.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), visorMat).translateX(0.02).translateY(-0.22).translateZ(0.36));
          rig.rightArm = arm;
        } else {
          rig.leftArm = arm;
        }
        body.add(arm);
      }

      for (const s of [-1, 1]) {
        const leg = addPlateArmorLeg(darkMetal, hullMat, trimMat, darkMetal, 1.0);
        leg.position.set(s * 0.14, 0.30, 0);
        root.add(leg);
        if (s === -1) rig.leftLeg = leg;
        else rig.rightLeg = leg;
      }
      break;
    }
  }

  enableGroupShadows(root);
  root.scale.setScalar(baseScale);
  root.userData.themeBotRig = rig;
  return root;
}

const WHITE_COLOR = new THREE.Color(0xffffff);

/**
 * Smooth, expressive zero-allocation species-specific animation loop for Story Mode enemy bots.
 */
export function animateStoryThemeBot(
  root: THREE.Group,
  timeSec: number,
  isMoving: boolean,
  isFlashing: boolean
): void {
  const rig = root.userData.themeBotRig as StoryThemeBotRig | undefined;
  if (!rig) return;

  const t = timeSec + rig.phaseOffset;

  // Hit flash white emissive pulse
  for (let i = 0; i < rig.flashMaterials.length; i++) {
    const fm = rig.flashMaterials[i];
    if (isFlashing) {
      fm.mat.emissive.copy(WHITE_COLOR);
      fm.mat.emissiveIntensity = 1.65;
    } else {
      fm.mat.emissive.copy(fm.origEmissive);
      fm.mat.emissiveIntensity = fm.origIntensity;
    }
  }

  // Archetype scale with lively squash/stretch for gummy & sludge
  const s = rig.baseScale;
  if (rig.species === 'gummy_imp') {
    const bounce = isMoving ? Math.abs(Math.sin(t * 10.5)) : Math.sin(t * 3.4) * 0.5 + 0.5;
    const sqY = isMoving ? 0.90 + bounce * 0.20 : 0.96 + bounce * 0.08;
    const sqXZ = 1.0 / Math.sqrt(sqY);
    root.scale.set(s * sqXZ, s * sqY, s * sqXZ);
  } else if (rig.species === 'sludge_creature') {
    const wob = Math.sin(t * (isMoving ? 8.5 : 3.2));
    root.scale.set(s * (1.0 - wob * 0.07), s * (1.0 + wob * 0.08), s * (1.0 - wob * 0.07));
  } else {
    root.scale.setScalar(s);
  }

  const speed = isMoving ? 10.0 : 2.8;
  const amp = isMoving ? 1.0 : 0.22;

  if (rig.species === 'frost_sprite' || rig.species === 'grave_reaper') {
    rig.body.position.y = rig.bodyBaseY + Math.sin(t * (isMoving ? 5.2 : 2.6)) * (isMoving ? 0.11 : 0.07);
    rig.body.rotation.x = isMoving ? 0.18 : Math.sin(t * 1.8) * 0.04;
    rig.body.rotation.z = Math.sin(t * 2.2) * 0.06;
  } else if (rig.species === 'lava_imp') {
    rig.body.position.y = rig.bodyBaseY + Math.abs(Math.sin(t * (isMoving ? 9.0 : 4.2))) * (isMoving ? 0.14 : 0.05);
    rig.body.rotation.x = isMoving ? 0.16 : 0.02;
    rig.body.rotation.z = Math.sin(t * 5.0) * 0.05 * amp;
  } else if (rig.species === 'dino') {
    rig.body.position.y = rig.bodyBaseY + Math.abs(Math.sin(t * (isMoving ? 11.0 : 2.8))) * (isMoving ? 0.08 : 0.02);
    rig.body.rotation.x = isMoving ? 0.12 + Math.sin(t * 11.0) * 0.05 : Math.sin(t * 2.8) * 0.03;
    rig.body.rotation.z = isMoving ? Math.sin(t * 5.5) * 0.07 : 0;
  } else {
    rig.body.position.y = rig.bodyBaseY + Math.abs(Math.sin(t * speed)) * 0.065 * amp;
    rig.body.rotation.x = isMoving ? 0.10 : Math.sin(t * 2.4) * 0.025;
    rig.body.rotation.z = isMoving ? Math.sin(t * speed * 0.5) * 0.055 : 0;
  }

  if (rig.leftLeg && rig.rightLeg) {
    const legSwing = isMoving ? Math.sin(t * speed) * 0.62 : 0;
    rig.leftLeg.rotation.x = legSwing;
    rig.rightLeg.rotation.x = -legSwing;
  }

  if (rig.leftArm && rig.rightArm) {
    const armSwing = isMoving ? Math.sin(t * speed) * 0.52 : Math.sin(t * 2.6) * 0.10;
    rig.leftArm.rotation.x = -armSwing;
    rig.rightArm.rotation.x = armSwing;
  }

  if (rig.head) {
    rig.head.rotation.y = Math.sin(t * (isMoving ? 4.2 : 1.7)) * (isMoving ? 0.14 : 0.22);
    rig.head.rotation.x = Math.sin(t * (isMoving ? 9.0 : 2.8)) * 0.06;
  }

  if (rig.jaw) {
    rig.jaw.rotation.x = isMoving ? Math.abs(Math.sin(t * 7.0)) * 0.26 : Math.sin(t * 2.2) * 0.06 + 0.05;
  }

  if (rig.tail) {
    rig.tail.rotation.y = Math.sin(t * (isMoving ? 9.0 : 3.5)) * (isMoving ? 0.42 : 0.22);
    rig.tail.rotation.x = Math.sin(t * 4.5) * 0.08;
  }

  if (rig.leftWing && rig.rightWing) {
    const flapFreq = rig.species === 'lava_imp' ? 14.0 : rig.species === 'frost_sprite' ? 5.5 : 8.5;
    const flapAmp = isMoving ? 0.45 : 0.18;
    const flap = Math.sin(t * flapFreq) * flapAmp;
    if (rig.species === 'scarab_sentinel') {
      rig.leftWing.rotation.y = -0.18 - Math.abs(flap) * 0.7;
      rig.rightWing.rotation.y = 0.18 + Math.abs(flap) * 0.7;
    } else {
      rig.leftWing.rotation.y = -0.12 - flap;
      rig.rightWing.rotation.y = 0.12 + flap;
    }
  }

  if (rig.backProp) {
    rig.backProp.rotation.z = t * (isMoving ? 4.2 : 1.6);
  }

  if (rig.halo) {
    if (rig.species === 'frost_sprite') {
      rig.halo.rotation.y = t * 1.8;
    } else {
      rig.halo.rotation.z = t * 1.4;
      rig.halo.position.y = 0.56 + Math.sin(t * 3.0) * 0.03;
    }
  }

  if (rig.orbitals) {
    for (let i = 0; i < rig.orbitals.length; i++) {
      const b = rig.orbitals[i];
      const ang = t * 1.6 + (i * Math.PI * 2) / rig.orbitals.length;
      b.position.x = Math.cos(ang) * 0.42;
      b.position.z = Math.sin(ang) * 0.42;
      b.position.y = 0.14 + Math.sin(t * 3.4 + i * 1.8) * 0.10;
    }
  }

  if (rig.lantern) {
    rig.lantern.rotation.z = Math.sin(t * (isMoving ? 7.5 : 2.8)) * 0.28;
    rig.lantern.rotation.x = isMoving ? 0.25 : Math.sin(t * 2.0) * 0.08;
  }
}
