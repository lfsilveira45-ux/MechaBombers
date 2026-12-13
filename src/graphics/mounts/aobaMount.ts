import * as THREE from 'three';
import {
  createBeveledPlateGeom,
  createLoftedHullGeom,
  createFacetedCrystalGeom,
} from './mountShared';
import {
  getAobaMaterials,
  noOutline,
  createAobaEnergyHub,
  createCurvedRaptorClawGeom,
  buildAobaPilotSaddle,
  type AobaMaterials,
} from './aobaParts';

function createPistonStrut(
  start: THREE.Vector3,
  end: THREE.Vector3,
  outerR: number,
  mats: AobaMaterials
): THREE.Group {
  const g = new THREE.Group();
  const dir = end.clone().sub(start);
  const len = dir.length();
  const up = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.normalize());

  const barrel = noOutline(
    new THREE.Mesh(
      new THREE.CylinderGeometry(outerR, outerR, len * 0.56, 8),
      mats.graphite
    )
  );
  barrel.position.copy(start).lerp(end, 0.28);
  barrel.quaternion.copy(quat);
  g.add(barrel);

  const rod = noOutline(
    new THREE.Mesh(
      new THREE.CylinderGeometry(outerR * 0.58, outerR * 0.58, len * 0.56, 8),
      mats.chrome
    )
  );
  rod.position.copy(start).lerp(end, 0.72);
  rod.quaternion.copy(quat);
  g.add(rod);

  return g;
}

function createSweptFinGeom(
  baseLen: number,
  tipBack: number,
  tipHeight: number,
  thickness: number
): THREE.BufferGeometry {
  const geom = createBeveledPlateGeom(
    [
      [baseLen * 0.48, 0],
      [-baseLen * 0.48, 0],
      [-tipBack, tipHeight],
      [baseLen * 0.18 - tipBack * 0.42, tipHeight * 0.56],
    ],
    thickness,
    Math.min(thickness * 0.3, 0.004)
  );
  // Rotate so 2D profile (+X forward, +Y up) lies cleanly in YZ plane (-Z forward, +Z back, +Y up)
  geom.rotateY(Math.PI / 2);
  return geom;
}

function buildAobaLeg(sideSign: number, mats: AobaMaterials): THREE.Group {
  const hipHeight = 0.258;
  const upperTiltX = 0.36;
  const lowerTiltX = -0.46;
  const upperLen = hipHeight * 0.50;

  const leg = new THREE.Group();
  leg.name = sideSign < 0 ? 'leftLeg' : 'rightLeg';

  // 1. Upper Thigh Group
  const upperPivot = new THREE.Group();
  upperPivot.rotation.x = upperTiltX;
  leg.add(upperPivot);

  // Sculpted White Ceramic Thigh Core Volume (slimmer & tapered toward knee)
  const thighCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.036, upperLen * 0.94, 14),
    mats.whiteArmor
  );
  thighCore.scale.set(0.78, 1, 1.24);
  thighCore.position.set(0, -upperLen * 0.46, 0);
  upperPivot.add(thighCore);

  // Dark Graphite inner joint drum top at hip socket
  const innerSocket = noOutline(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.036, 12),
      mats.graphite
    )
  );
  innerSocket.rotation.z = Math.PI / 2;
  innerSocket.position.set(-sideSign * 0.012, -0.012, 0);
  upperPivot.add(innerSocket);

  // Contoured Aerodynamic White Ceramic Outer Thigh Armor (hugs leg snugly without wide square corners)
  const thighArmor = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.048, 0.036],
        [0.038, 0.046],
        [0.056, -0.016],
        [0.030, -0.062],
        [-0.032, -0.058],
        [-0.054, -0.008],
      ],
      0.014,
      0.005
    ),
    mats.whiteArmor
  );
  thighArmor.rotation.y = sideSign < 0 ? -Math.PI / 2 : Math.PI / 2;
  thighArmor.position.set(sideSign * 0.023, -upperLen * 0.46, -0.002);
  upperPivot.add(thighArmor);

  // Electric-Blue Dorsal Thigh Ridge Strip
  const thighTopBlue = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.038, 0.012],
        [0.034, 0.016],
        [0.030, -0.002],
        [-0.034, -0.004],
      ],
      0.016,
      0.004
    ),
    mats.blueArmor
  );
  thighTopBlue.rotation.y = sideSign < 0 ? -Math.PI / 2 : Math.PI / 2;
  thighTopBlue.position.set(sideSign * 0.020, -upperLen * 0.06, -0.006);
  upperPivot.add(thighTopBlue);

  // Gold beveled rim accent tucked along lower-front curve of thigh armor
  const thighGoldRim = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.012, 0.058),
    mats.gold
  );
  thighGoldRim.position.set(sideSign * 0.030, -upperLen * 0.78, -0.008);
  thighGoldRim.rotation.x = 0.28;
  upperPivot.add(thighGoldRim);

  // Large Circular Hip Energy Hub embedded at upper-rear thigh joint (matches reference!)
  const hipHub = createAobaEnergyHub(0.038, 0.022, mats, false);
  hipHub.position.set(sideSign * 0.024, -0.016, 0.030);
  if (sideSign < 0) hipHub.rotation.y = Math.PI;
  upperPivot.add(hipHub);

  // Dark recess + Glowing cyan energy slit on lower-rear thigh edge
  const thighVentFrame = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.034, 0.016), mats.graphite)
  );
  thighVentFrame.position.set(sideSign * 0.029, -upperLen * 0.54, 0.040);
  thighVentFrame.rotation.x = -0.22;
  upperPivot.add(thighVentFrame);

  const thighCyanVent = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.026, 0.009), mats.cyanHot)
  );
  thighCyanVent.position.set(sideSign * 0.030, -upperLen * 0.54, 0.040);
  thighCyanVent.rotation.x = -0.22;
  upperPivot.add(thighCyanVent);

  const thighVentHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.024, 0.040), mats.cyanHalo)
  );
  thighVentHalo.rotation.y = sideSign > 0 ? Math.PI / 2 : -Math.PI / 2;
  thighVentHalo.position.set(sideSign * 0.039, -upperLen * 0.54, 0.040);
  upperPivot.add(thighVentHalo);

  // Iconic AOBA Electric-Blue 3-Leaf Botanical Emblem on contoured outer thigh face
  const leafBadge = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.068), mats.leafDecal)
  );
  leafBadge.position.set(sideSign * 0.037, -upperLen * 0.45, -0.008);
  leafBadge.rotation.y = sideSign < 0 ? -Math.PI / 2 : Math.PI / 2;
  upperPivot.add(leafBadge);

  // Compute knee position in leg-local space
  const kneeY = -Math.cos(upperTiltX) * upperLen;
  const kneeZ = -Math.sin(upperTiltX) * upperLen;

  // 2. Exposed Mechanical Knee Joint Hub + Hydraulic Piston
  const kneeHub = createAobaEnergyHub(0.028, 0.044, mats, true);
  kneeHub.position.set(0, kneeY, kneeZ);
  leg.add(kneeHub);

  // Rear hydraulic shock piston from upper thigh to knee/shin
  leg.add(
    createPistonStrut(
      new THREE.Vector3(0, -upperLen * 0.25, 0.024),
      new THREE.Vector3(0, kneeY - 0.024, kneeZ + 0.024),
      0.009,
      mats
    )
  );

  // 3. Digitigrade Lower Shin (Trig-compensated to meet ankle flush above foot)
  const verticalSpan = Math.max(0.04, hipHeight + kneeY - 0.038);
  const lowerLen = verticalSpan / Math.max(0.58, Math.cos(lowerTiltX));

  const lowerPivot = new THREE.Group();
  lowerPivot.position.set(0, kneeY, kneeZ);
  lowerPivot.rotation.x = lowerTiltX;
  leg.add(lowerPivot);

  // Graphite internal shin beam
  const shinBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.021, lowerLen, 10),
    mats.graphite
  );
  shinBeam.position.y = -lowerLen * 0.5;
  lowerPivot.add(shinBeam);

  // Angled Electric-Blue Knee Guard Shield
  const kneeCap = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.026, 0.032],
        [0.026, 0.032],
        [0.020, -0.020],
        [-0.020, -0.020],
      ],
      0.022,
      0.005
    ),
    mats.blueArmor
  );
  kneeCap.position.set(0, -0.008, -0.025);
  kneeCap.rotation.x = 0.22;
  lowerPivot.add(kneeCap);

  // White Ceramic Outer Shin Shroud
  const shinArmor = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.032, 0.042],
        [0.032, 0.042],
        [0.026, -0.044],
        [-0.026, -0.044],
      ],
      0.028,
      0.005
    ),
    mats.whiteArmor
  );
  shinArmor.position.set(sideSign * 0.005, -lowerLen * 0.54, -0.013);
  lowerPivot.add(shinArmor);

  // Glowing Cyan Ankle Energy Strip on lower shin front
  const shinGlowFrame = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.022, 0.012), mats.graphite)
  );
  shinGlowFrame.position.set(0, -lowerLen * 0.72, -0.030);
  lowerPivot.add(shinGlowFrame);

  const shinGlow = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.015, 0.014), mats.cyanHot)
  );
  shinGlow.position.set(0, -lowerLen * 0.72, -0.032);
  lowerPivot.add(shinGlow);

  const shinFilament = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.007, 0.012), mats.cyanFilament)
  );
  shinFilament.position.set(0, -lowerLen * 0.72, -0.035);
  lowerPivot.add(shinFilament);

  const shinHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.052, 0.028), mats.cyanHalo)
  );
  shinHalo.rotation.y = Math.PI;
  shinHalo.position.set(0, -lowerLen * 0.72, -0.042);
  lowerPivot.add(shinHalo);

  // Gold side bolt pin on lower ankle
  const ankleGoldPin = noOutline(
    new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.054, 10), mats.gold)
  );
  ankleGoldPin.rotation.z = Math.PI / 2;
  ankleGoldPin.position.set(0, -lowerLen * 0.86, 0.004);
  lowerPivot.add(ankleGoldPin);

  // 4. Massive 3-Toed Raptor Foot (Flush at y = -hipHeight -> world y = 0.000!)
  const ankleZ = kneeZ - Math.sin(lowerTiltX) * lowerLen;
  const foot = new THREE.Group();
  foot.position.set(0, -hipHeight, ankleZ - 0.014);
  leg.add(foot);

  // Dark rubber sole pad touching ground y = 0
  const sole = noOutline(
    new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.070, 0.022, 12), mats.rubberSole)
  );
  sole.scale.set(1.04, 1, 1.28);
  sole.position.set(0, 0.011, -0.010);
  foot.add(sole);

  // Heavy Dark Graphite Heel Counterweight Spur
  const heelBlock = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.038, 0.020],
        [0.038, 0.020],
        [0.032, -0.020],
        [-0.032, -0.020],
      ],
      0.042,
      0.005
    ),
    mats.graphite
  );
  heelBlock.rotation.x = -Math.PI / 2;
  heelBlock.position.set(0, 0.027, 0.054);
  foot.add(heelBlock);

  // White Ceramic Armored Instep Bridge (Rx(-PI/2): +Y -> -Z forward; -0.18 tilts nose DOWN to toes!)
  const instep = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.044, 0.046],
        [0.044, 0.046],
        [0.052, -0.042],
        [-0.052, -0.042],
      ],
      0.032,
      0.007
    ),
    mats.whiteArmor
  );
  instep.rotation.x = -Math.PI / 2 - 0.18;
  instep.position.set(0, 0.042, -0.006);
  foot.add(instep);

  const instepBlueCap = new THREE.Mesh(
    new THREE.BoxGeometry(0.046, 0.016, 0.044),
    mats.blueArmor
  );
  instepBlueCap.position.set(0, 0.062, -0.012);
  instepBlueCap.rotation.x = -0.22;
  foot.add(instepBlueCap);

  const ankleCyanSlit = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.011, 0.014), mats.cyanHot)
  );
  ankleCyanSlit.position.set(0, 0.066, -0.036);
  foot.add(ankleCyanSlit);

  const ankleFilament = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.005, 0.010), mats.cyanFilament)
  );
  ankleFilament.position.set(0, 0.066, -0.040);
  foot.add(ankleFilament);

  const ankleHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.052, 0.024), mats.cyanHalo)
  );
  ankleHalo.rotation.y = Math.PI;
  ankleHalo.position.set(0, 0.066, -0.046);
  foot.add(ankleHalo);

  const footGoldClip = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.020, 0.040), mats.gold)
  );
  footGoldClip.position.set(sideSign * 0.054, 0.034, 0.006);
  foot.add(footGoldClip);

  // 3 Thick Spread Toes: White Armored Knuckles + Big Curved Electric-Blue Talons
  const clawGeom = createCurvedRaptorClawGeom(0.018, 0.068, 0.18);
  const toeAngles = [-0.40, 0, 0.40];
  const toeOffsetsX = [-0.048, 0, 0.048];
  const toeForwardZ = [-0.042, -0.054, -0.042];

  for (let i = 0; i < 3; i++) {
    const toeGroup = new THREE.Group();
    toeGroup.position.set(toeOffsetsX[i], 0.023, toeForwardZ[i]);
    toeGroup.rotation.y = -toeAngles[i];
    foot.add(toeGroup);

    const knuckle = new THREE.Mesh(
      createBeveledPlateGeom(
        [
          [-0.018, 0.022],
          [0.018, 0.022],
          [0.020, -0.022],
          [-0.020, -0.022],
        ],
        0.024,
        0.005
      ),
      mats.whiteArmor
    );
    knuckle.rotation.x = -Math.PI / 2;
    knuckle.position.set(0, 0.002, -0.016);
    toeGroup.add(knuckle);

    const toeJoint = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.016, 0.012), mats.graphite)
    );
    toeJoint.position.set(0, -0.002, -0.034);
    toeGroup.add(toeJoint);

    const claw = new THREE.Mesh(clawGeom, mats.blueClaw);
    claw.position.set(0, 0.002, -0.038);
    toeGroup.add(claw);
  }

  return leg;
}

function buildAobaArm(sideSign: number, mats: AobaMaterials): THREE.Group {
  const arm = new THREE.Group();
  arm.name = sideSign < 0 ? 'leftArm' : 'rightArm';

  // Shoulder Hub (Graphite + Gold outer ring + Cyan glowing core)
  const shoulderHub = createAobaEnergyHub(0.035, 0.030, mats, false);
  shoulderHub.position.x = sideSign < 0 ? -0.004 : 0.004;
  if (sideSign < 0) shoulderHub.rotation.y = Math.PI;
  arm.add(shoulderHub);

  // White Ceramic Shoulder Cap
  const shoulderCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.028, 12, 10),
    mats.whiteArmor
  );
  shoulderCap.scale.set(0.74, 1.0, 1.05);
  shoulderCap.position.set(sideSign * 0.004, 0.006, 0);
  arm.add(shoulderCap);

  // Upper Arm + Graphite Elbow Strut
  const upperArm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.015, 0.062, 10),
    mats.whiteArmor
  );
  upperArm.position.set(0, -0.029, -0.010);
  upperArm.rotation.x = 0.28;
  arm.add(upperArm);

  arm.add(
    createPistonStrut(
      new THREE.Vector3(-sideSign * 0.010, -0.010, 0.008),
      new THREE.Vector3(-sideSign * 0.008, -0.052, -0.014),
      0.0065,
      mats
    )
  );

  // Elbow Mechanical Joint with Gold Ring
  const elbow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.017, 0.017, 0.026, 12),
    mats.graphite
  );
  elbow.rotation.z = Math.PI / 2;
  elbow.position.set(0, -0.056, -0.024);
  arm.add(elbow);

  const elbowGoldRing = noOutline(
    new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 12), mats.gold)
  );
  elbowGoldRing.rotation.y = Math.PI / 2;
  elbowGoldRing.position.set(sideSign * 0.013, -0.056, -0.024);
  arm.add(elbowGoldRing);

  // Forearm Armor Bracer (White primary + Blue top guard + Cyan status slit)
  const forearm = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.017, 0.032],
        [0.017, 0.032],
        [0.014, -0.034],
        [-0.014, -0.034],
      ],
      0.022,
      0.004
    ),
    mats.whiteArmor
  );
  forearm.position.set(0, -0.066, -0.055);
  forearm.rotation.x = -1.12;
  arm.add(forearm);

  const forearmBluePlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.020, 0.012, 0.042),
    mats.blueArmor
  );
  forearmBluePlate.position.set(0, -0.053, -0.055);
  forearmBluePlate.rotation.x = 0.42;
  arm.add(forearmBluePlate);

  const forearmCyan = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.008, 0.020), mats.cyanHot)
  );
  forearmCyan.position.set(sideSign * 0.016, -0.064, -0.055);
  arm.add(forearmCyan);

  // Wrist & 3 Articulated Fingers + Sharp Dark Steel Talons
  const wrist = new THREE.Mesh(
    new THREE.SphereGeometry(0.017, 10, 8),
    mats.graphite
  );
  wrist.scale.set(0.95, 0.72, 1.15);
  wrist.position.set(0, -0.076, -0.086);
  arm.add(wrist);

  const handClawGeom = createCurvedRaptorClawGeom(0.006, 0.036, 0.40);
  for (let c = -1; c <= 1; c++) {
    const finger = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0052, 0.0046, 0.020, 8),
      mats.whiteTrim
    );
    finger.rotation.x = -Math.PI * 0.65;
    finger.rotation.z = -c * 0.22;
    finger.position.set(c * 0.011, -0.080, -0.100);
    arm.add(finger);

    const talon = new THREE.Mesh(handClawGeom, mats.darkSteel);
    talon.rotation.x = 0.42;
    talon.rotation.y = -c * 0.22;
    talon.position.set(c * 0.014, -0.084, -0.108);
    arm.add(talon);
  }

  return arm;
}

function buildAobaNeckAndHead(mats: AobaMaterials): THREE.Group {
  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, 0.056, -0.128);

  const buildNeckVertebra = (radiusScale: number, pitch: number): THREE.Group => {
    const seg = new THREE.Group();

    // Inner dark graphite vertebra core (visible between white collars & as recessed throat backing!)
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.043 * radiusScale, 0.047 * radiusScale, 0.048, 12),
      mats.graphite
    );
    core.scale.set(0.84, 1, 1.04);
    core.rotation.x = pitch;
    seg.add(core);

    // Side twin hydraulic piston lines + gold side latch clips
    for (const s of [-1, 1]) {
      const rod = noOutline(
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.005, 0.005, 0.046, 6),
          mats.chrome
        )
      );
      rod.position.set(s * 0.038 * radiusScale, 0, 0.008);
      rod.rotation.x = pitch;
      seg.add(rod);

      const goldPin = noOutline(
        new THREE.Mesh(
          new THREE.BoxGeometry(0.012, 0.017, 0.018),
          mats.gold
        )
      );
      goldPin.position.set(s * 0.050 * radiusScale, 0.005, 0.002);
      goldPin.rotation.x = pitch;
      seg.add(goldPin);
    }

    // White ceramic cervical armor collar (upper portion of segment)
    const whiteCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(
        0.051 * radiusScale,
        0.056 * radiusScale,
        0.032,
        14
      ),
      mats.whiteArmor
    );
    whiteCollar.scale.set(0.88, 1, 1.08);
    whiteCollar.position.set(0, 0.012, -0.006);
    whiteCollar.rotation.x = pitch;
    seg.add(whiteCollar);

    // Dark Throat Backing Channel recessed behind cyan energy rib
    const throatWell = noOutline(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.062 * radiusScale, 0.028, 0.016),
        mats.darkSteel
      )
    );
    throatWell.position.set(0, -0.012, -0.028 * radiusScale);
    throatWell.rotation.x = pitch;
    seg.add(throatWell);

    // Glowing Cyan Horizontal Neck Energy Rib cleanly proud in front of dark channel
    const throatLight = noOutline(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.056 * radiusScale, 0.015, 0.016),
        mats.cyanHot
      )
    );
    throatLight.position.set(0, -0.013, -0.039 * radiusScale);
    throatLight.rotation.x = pitch;
    seg.add(throatLight);

    const throatFilament = noOutline(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.040 * radiusScale, 0.007, 0.010),
        mats.cyanFilament
      )
    );
    throatFilament.position.set(0, -0.013, -0.045 * radiusScale);
    throatFilament.rotation.x = pitch;
    seg.add(throatFilament);

    const throatHalo = noOutline(
      new THREE.Mesh(
        new THREE.PlaneGeometry(0.072 * radiusScale, 0.030),
        mats.cyanHalo
      )
    );
    throatHalo.position.set(0, -0.013, -0.050 * radiusScale);
    throatHalo.rotation.set(pitch, Math.PI, 0);
    seg.add(throatHalo);

    // Electric-Blue Dorsal Spine Fin (YZ-plane swept fin!)
    const dorsalFin = new THREE.Mesh(
      createSweptFinGeom(0.032, 0.044, 0.040, 0.012),
      mats.blueArmor
    );
    dorsalFin.position.set(0, 0.010, 0.038 * radiusScale);
    dorsalFin.rotation.x = pitch * 0.5;
    seg.add(dorsalFin);

    return seg;
  };

  // Base Neck Segment (neck)
  neck.add(buildNeckVertebra(1.04, 0.56));

  // Mid Neck Segment (neckSeg1)
  const neckSeg1 = buildNeckVertebra(0.95, 0.40);
  neckSeg1.name = 'neckSeg1';
  neckSeg1.position.set(0, 0.056, -0.036);
  neck.add(neckSeg1);

  // Upper Neck Segment (neckSeg2)
  const neckSeg2 = buildNeckVertebra(0.86, 0.22);
  neckSeg2.name = 'neckSeg2';
  neckSeg2.position.set(0, 0.056, -0.028);
  neckSeg1.add(neckSeg2);

  // -------------------------------------------------------------------------
  // HEAD & ARTICULATED JAW (child of neckSeg2)
  // -------------------------------------------------------------------------
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.056, -0.024);
  neckSeg2.add(head);

  // Main angular raptor skull & tapered white ceramic muzzle
  const skullGeom = createLoftedHullGeom(
    [
      { z: 0.062, y: 0.014, rx: 0.070, ry: 0.064 },
      { z: -0.015, y: 0.022, rx: 0.072, ry: 0.062 },
      { z: -0.088, y: 0.016, rx: 0.050, ry: 0.044 },
      { z: -0.172, y: 0.008, rx: 0.034, ry: 0.028 },
      { z: -0.218, y: 0.002, rx: 0.020, ry: 0.017 },
    ],
    18
  );
  head.add(new THREE.Mesh(skullGeom, mats.whiteArmor));

  // Electric-Blue Upper Snout Bridge Armor (Rx(-PI/2) - 0.13 slopes forward DOWN along muzzle!)
  const upperBridge = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [0, 0.125],
        [0.024, 0.070],
        [0.038, -0.058],
        [-0.038, -0.058],
        [-0.024, 0.070],
      ],
      0.018,
      0.005
    ),
    mats.blueArmor
  );
  upperBridge.rotation.x = -Math.PI / 2 - 0.13;
  upperBridge.position.set(0, 0.048, -0.095);
  head.add(upperBridge);

  // Metallic Gold Forehead Brow Crest Socket (centerpiece above eyes; -0.26 tilts forward down!)
  const goldBrowWedge = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [0, 0.028],
        [0.024, -0.022],
        [-0.024, -0.022],
      ],
      0.020,
      0.004
    ),
    mats.gold
  );
  goldBrowWedge.rotation.x = -Math.PI / 2 - 0.26;
  goldBrowWedge.position.set(0, 0.068, -0.032);
  head.add(goldBrowWedge);

  // Upper snout bridge glowing cyan LED center strip
  const snoutStrip = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.008, 0.092), mats.cyanHot)
  );
  snoutStrip.position.set(0, 0.054, -0.104);
  snoutStrip.rotation.x = 0.13;
  head.add(snoutStrip);

  // Sleek Swept-Back Crystal Energy Head Crests emerging from Blue Armor Sockets (matches reference!)
  const upperBlueCrestGeom = createSweptFinGeom(0.068, 0.132, 0.092, 0.015);
  const upperCyanCrestGeom = createSweptFinGeom(0.076, 0.186, 0.124, 0.011);
  const lowerBlueCrestGeom = createSweptFinGeom(0.054, 0.104, 0.048, 0.012);
  const lowerCyanCrestGeom = createSweptFinGeom(0.060, 0.148, 0.062, 0.009);

  for (const s of [-1, 1]) {
    // Upper Main Blue Socket + Swept Glowing Cyan Crystal Blade + Additive Halo
    const topCrest = new THREE.Mesh(upperBlueCrestGeom, mats.blueArmor);
    topCrest.position.set(s * 0.022, 0.058, 0.006);
    topCrest.rotation.set(0, s * 0.12, -s * 0.14);
    head.add(topCrest);

    const topCrestGlow = noOutline(new THREE.Mesh(upperCyanCrestGeom, mats.cyanHot));
    topCrestGlow.position.set(s * 0.024, 0.054, 0.018);
    topCrestGlow.rotation.set(0, s * 0.14, -s * 0.18);
    head.add(topCrestGlow);

    const topCrestHalo = noOutline(new THREE.Mesh(upperCyanCrestGeom, mats.cyanHalo));
    topCrestHalo.position.set(s * 0.024, 0.054, 0.020);
    topCrestHalo.rotation.set(0, s * 0.14, -s * 0.18);
    topCrestHalo.scale.set(1.22, 1.12, 1.12);
    head.add(topCrestHalo);

    // Lower Temple Swept Crest behind ear hub
    const sideCrest = new THREE.Mesh(lowerBlueCrestGeom, mats.blueArmor);
    sideCrest.position.set(s * 0.044, 0.034, 0.022);
    sideCrest.rotation.set(0, s * 0.24, -s * 0.28);
    head.add(sideCrest);

    const sideCrestGlow = noOutline(new THREE.Mesh(lowerCyanCrestGeom, mats.cyanGlow));
    sideCrestGlow.position.set(s * 0.046, 0.030, 0.030);
    sideCrestGlow.rotation.set(0, s * 0.25, -s * 0.30);
    head.add(sideCrestGlow);

    const sideCrestHalo = noOutline(new THREE.Mesh(lowerCyanCrestGeom, mats.cyanHalo));
    sideCrestHalo.position.set(s * 0.046, 0.030, 0.032);
    sideCrestHalo.rotation.set(0, s * 0.25, -s * 0.30);
    sideCrestHalo.scale.set(1.20, 1.12, 1.12);
    head.add(sideCrestHalo);

    // Circular Ear Energy Hub (Gold Ring + Cyan Energy Ring + Graphite Core)
    const earHub = createAobaEnergyHub(0.030, 0.022, mats, false);
    earHub.position.set(s * 0.066, 0.012, 0.022);
    if (s < 0) earHub.rotation.y = Math.PI;
    head.add(earHub);

    // Cheek Gold Mechanical Latch Tab
    const cheekGold = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.022), mats.gold)
    );
    cheekGold.position.set(s * 0.063, -0.018, -0.018);
    cheekGold.rotation.y = s * 0.24;
    head.add(cheekGold);

    // Flush Recessed Eye Socket + Brow Overhang + Bold Slanted Glowing Cyan Predator Eye
    const eyeSocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.032, 0.062),
      mats.darkSteel
    );
    eyeSocket.position.set(s * 0.056, 0.022, -0.059);
    eyeSocket.rotation.set(0.08, s * 0.32, -s * 0.12);
    head.add(eyeSocket);

    const eyeBrow = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.012, 0.064),
      mats.whiteArmor
    );
    eyeBrow.position.set(s * 0.055, 0.041, -0.058);
    eyeBrow.rotation.set(0.14, s * 0.30, -s * 0.10);
    head.add(eyeBrow);

    const eyeGlow = noOutline(
      new THREE.Mesh(
        createBeveledPlateGeom(
          [
            [-0.022, 0.010],
            [0.022, 0.006],
            [0.016, -0.009],
            [-0.018, -0.008],
          ],
          0.010,
          0.002
        ),
        mats.cyanGlow
      )
    );
    eyeGlow.rotation.y = s * (Math.PI / 2 + 0.32);
    eyeGlow.position.set(s * 0.062, 0.022, -0.061);
    head.add(eyeGlow);

    const eyeFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.008, 0.024), mats.cyanHot)
    );
    eyeFilament.rotation.y = s * 0.32;
    eyeFilament.position.set(s * 0.067, 0.022, -0.063);
    head.add(eyeFilament);

    const eyeHalo = noOutline(
      new THREE.Mesh(new THREE.CircleGeometry(0.030, 14), mats.cyanHalo)
    );
    eyeHalo.rotation.y = s * (Math.PI / 2 + 0.32);
    eyeHalo.position.set(s * 0.071, 0.022, -0.064);
    head.add(eyeHalo);

    // Snout Nostril Recess
    const nostril = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.016), mats.darkSteel)
    );
    nostril.position.set(s * 0.020, 0.018, -0.184);
    nostril.rotation.y = s * 0.22;
    head.add(nostril);

    // Dark Steel Upper Gum Rail (contrasts sharp white teeth against Light theme)
    const upperGum = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.010, 0.140), mats.darkSteel)
    );
    upperGum.position.set(s * 0.024, -0.012, -0.124);
    upperGum.rotation.y = s * 0.14;
    head.add(upperGum);
  }

  // Dark Throat Roof & Upper Mouth Glowing Throat Core
  const mouthRoof = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.020, 0.132), mats.darkSteel)
  );
  mouthRoof.position.set(0, -0.014, -0.112);
  head.add(mouthRoof);

  const upperThroatGlow = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.010, 0.072), mats.cyanGlow)
  );
  upperThroatGlow.position.set(0, -0.019, -0.088);
  head.add(upperThroatGlow);

  // Sharp Upper Jaw Ivory Teeth (5 per side)
  const toothGeom = new THREE.ConeGeometry(0.0068, 0.022, 4);
  for (let t = 0; t < 5; t++) {
    const tz = -0.068 - t * 0.030;
    const tx = 0.033 - t * 0.0052;
    for (const s of [-1, 1]) {
      const tooth = noOutline(new THREE.Mesh(toothGeom, mats.ivoryTeeth));
      tooth.rotation.x = Math.PI;
      tooth.position.set(s * tx, -0.019, tz);
      head.add(tooth);
    }
  }

  // Articulated Lower Jaw Group
  const jaw = new THREE.Group();
  jaw.name = 'jaw';
  jaw.position.set(0, -0.024, -0.010);
  head.add(jaw);

  // Lateral Jaw Hinge Cyan Pins
  for (const s of [-1, 1]) {
    const hingePin = noOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.014, 10), mats.cyanHot)
    );
    hingePin.rotation.z = Math.PI / 2;
    hingePin.position.set(s * 0.056, -0.004, -0.004);
    jaw.add(hingePin);
  }

  // Sculpted White Ceramic Lower Mandible
  const lowerJawGeom = createLoftedHullGeom(
    [
      { z: 0.012, y: -0.012, rx: 0.052, ry: 0.023 },
      { z: -0.072, y: -0.014, rx: 0.040, ry: 0.019 },
      { z: -0.155, y: -0.010, rx: 0.024, ry: 0.015 },
      { z: -0.192, y: -0.006, rx: 0.014, ry: 0.012 },
    ],
    14
  );
  jaw.add(new THREE.Mesh(lowerJawGeom, mats.whiteArmor));

  // Dark Steel Lower Gum Bed framing tongue & lower teeth
  const lowerGum = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.010, 0.134), mats.darkSteel)
  );
  lowerGum.position.set(0, -0.001, -0.104);
  jaw.add(lowerGum);

  // Electric-Blue Lower Chin Guard (+Y forward!)
  const chinGuard = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.012, 0.028],
        [0.012, 0.028],
        [0.018, -0.028],
        [-0.018, -0.028],
      ],
      0.014,
      0.004
    ),
    mats.blueArmor
  );
  chinGuard.rotation.x = -Math.PI / 2;
  chinGuard.position.set(0, -0.020, -0.145);
  jaw.add(chinGuard);

  // Glowing Cyan Biomechanical Tongue / Throat Core (+Y forward!)
  const tongueGlow = noOutline(
    new THREE.Mesh(
      createBeveledPlateGeom(
        [
          [-0.008, 0.052],
          [0.008, 0.052],
          [0.018, -0.044],
          [-0.018, -0.044],
        ],
        0.008,
        0.002
      ),
      mats.cyanHot
    )
  );
  tongueGlow.rotation.x = -Math.PI / 2 + 0.08;
  tongueGlow.position.set(0, 0.005, -0.095);
  jaw.add(tongueGlow);

  // Lower Jaw Sharp Ivory Teeth (4 per side)
  for (let t = 0; t < 4; t++) {
    const tz = -0.056 - t * 0.030;
    const tx = 0.028 - t * 0.0045;
    for (const s of [-1, 1]) {
      const lTooth = noOutline(new THREE.Mesh(toothGeom, mats.ivoryTeeth));
      lTooth.position.set(s * tx, 0.005, tz);
      jaw.add(lTooth);
    }
  }

  return neck;
}

function buildAobaTail(mats: AobaMaterials): THREE.Group {
  const tail = new THREE.Group();
  tail.name = 'tail';
  tail.position.set(0, 0.304, 0.136);

  const addTailSegment = (
    parent: THREE.Group,
    name: string,
    offset: [number, number, number],
    rotX: number,
    radius: number,
    segLen: number,
    finScale: number
  ): THREE.Group => {
    const seg = new THREE.Group();
    seg.name = name;
    seg.position.set(offset[0], offset[1], offset[2]);
    seg.rotation.x = rotX;
    parent.add(seg);

    // Dark graphite internal tail vertebra
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.72, radius * 0.84, segLen * 1.15, 10),
      mats.graphite
    );
    core.rotation.x = Math.PI / 2;
    core.position.z = segLen * 0.45;
    seg.add(core);

    // White ceramic segmented outer tail carapace
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.92, radius * 1.08, segLen * 0.82, 10),
      mats.whiteArmor
    );
    shell.scale.set(0.92, 1.04, 1);
    shell.rotation.x = Math.PI / 2;
    shell.position.z = segLen * 0.42;
    seg.add(shell);

    // Electric-blue dorsal ridge fin (YZ-plane swept fin!)
    const fin = new THREE.Mesh(
      createSweptFinGeom(0.034 * finScale, 0.044 * finScale, 0.042 * finScale, 0.011),
      mats.blueArmor
    );
    fin.position.set(0, radius * 0.84, segLen * 0.44);
    seg.add(fin);

    // Glowing cyan energy collar band between segments
    const glowBand = noOutline(
      new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.88, radius * 0.15, 6, 14),
        mats.cyanHot
      )
    );
    glowBand.position.set(0, 0, segLen * 0.88);
    seg.add(glowBand);

    // Gold lateral mechanical joint pins
    for (const s of [-1, 1]) {
      const pin = noOutline(
        new THREE.Mesh(
          new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, radius * 0.35, 8),
          mats.gold
        )
      );
      pin.rotation.z = Math.PI / 2;
      pin.position.set(s * radius * 0.95, 0, segLen * 0.40);
      seg.add(pin);
    }

    return seg;
  };

  // Base segment directly inside 'tail'
  const baseCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.052, 0.088, 12),
    mats.graphite
  );
  baseCore.rotation.x = Math.PI / 2;
  baseCore.position.set(0, 0, 0.042);
  tail.add(baseCore);

  const baseShell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.062, 0.070, 12),
    mats.whiteArmor
  );
  baseShell.scale.set(0.95, 1.05, 1);
  baseShell.rotation.x = Math.PI / 2;
  baseShell.position.set(0, 0.002, 0.040);
  tail.add(baseShell);

  const baseFin = new THREE.Mesh(
    createSweptFinGeom(0.038, 0.048, 0.046, 0.012),
    mats.blueArmor
  );
  baseFin.position.set(0, 0.046, 0.042);
  tail.add(baseFin);

  const baseGlow = noOutline(
    new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.007, 6, 14), mats.cyanHot)
  );
  baseGlow.position.set(0, 0.004, 0.078);
  tail.add(baseGlow);

  // Articulated Chain: tailSeg1 -> tailSeg2 -> tailSeg3 (Spearhead)
  const tailSeg1 = addTailSegment(tail, 'tailSeg1', [0, 0.008, 0.080], -0.26, 0.044, 0.078, 0.92);
  const tailSeg2 = addTailSegment(tailSeg1, 'tailSeg2', [0, 0.002, 0.074], -0.34, 0.034, 0.072, 0.78);
  const tailSeg3 = addTailSegment(tailSeg2, 'tailSeg3', [0, 0.002, 0.068], -0.36, 0.024, 0.058, 0.62);

  // Gold & Blue Collar + Faceted Glowing Cyan Crystal Spearhead at Tail Tip
  const spearCollar = noOutline(
    new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.020, 0.022, 10), mats.gold)
  );
  spearCollar.rotation.x = Math.PI / 2;
  spearCollar.position.set(0, 0, 0.064);
  tailSeg3.add(spearCollar);

  const spearBaseBlue = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.028, 0.030, 6),
    mats.blueArmor
  );
  spearBaseBlue.rotation.x = Math.PI / 2;
  spearBaseBlue.position.set(0, 0, 0.080);
  tailSeg3.add(spearBaseBlue);

  const crystalCore = noOutline(
    new THREE.Mesh(createFacetedCrystalGeom(0.031, 0.116, 6), mats.cyanGlow)
  );
  crystalCore.rotation.x = Math.PI / 2;
  crystalCore.position.set(0, 0, 0.082);
  tailSeg3.add(crystalCore);

  const crystalHighlight = noOutline(
    new THREE.Mesh(createFacetedCrystalGeom(0.016, 0.118, 4), mats.cyanFilament)
  );
  crystalHighlight.rotation.x = Math.PI / 2;
  crystalHighlight.position.set(0, 0, 0.086);
  tailSeg3.add(crystalHighlight);

  const crystalHalo = noOutline(
    new THREE.Mesh(createFacetedCrystalGeom(0.040, 0.128, 6), mats.cyanHalo)
  );
  crystalHalo.rotation.x = Math.PI / 2;
  crystalHalo.position.set(0, 0, 0.082);
  tailSeg3.add(crystalHalo);

  return tail;
}

export function buildAobaMount(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'mount_aoba';

  const mats = getAobaMaterials();

  // -------------------------------------------------------------------------
  // 1. HORIZONTAL COMPACT BIOMECHANICAL TORSO
  // -------------------------------------------------------------------------
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, 0.305, 0.018);
  root.add(torso);

  // Dark Graphite Internal Mechanical Skeleton Frame (strictly recessed inside white armor)
  const innerHull = new THREE.Mesh(
    createLoftedHullGeom(
      [
        { z: 0.145, y: 0.005, rx: 0.056, ry: 0.054 },
        { z: 0.070, y: 0.010, rx: 0.080, ry: 0.074 },
        { z: -0.025, y: 0.012, rx: 0.090, ry: 0.082 },
        { z: -0.115, y: 0.022, rx: 0.074, ry: 0.070 },
        { z: -0.155, y: 0.034, rx: 0.050, ry: 0.046 },
      ],
      18
    ),
    mats.graphite
  );
  torso.add(innerHull);

  // White Technological Chest & Belly Carapace Armor (dominant bright white exterior!)
  const chestShell = new THREE.Mesh(
    createLoftedHullGeom(
      [
        { z: 0.140, y: 0.008, rx: 0.068, ry: 0.062 },
        { z: 0.075, y: 0.014, rx: 0.098, ry: 0.088 },
        { z: -0.020, y: 0.018, rx: 0.112, ry: 0.100 },
        { z: -0.115, y: 0.026, rx: 0.098, ry: 0.088 },
        { z: -0.168, y: 0.038, rx: 0.068, ry: 0.062 },
      ],
      18
    ),
    mats.whiteArmor
  );
  torso.add(chestShell);

  // Sculpted White Dorsal Collar & Back Armor Bridging into Saddle (+Y forward!)
  const dorsalPlate = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [0, 0.130],
        [0.092, 0.048],
        [0.080, -0.110],
        [-0.080, -0.110],
        [-0.092, 0.048],
      ],
      0.024,
      0.006
    ),
    mats.whiteArmor
  );
  dorsalPlate.rotation.x = -Math.PI / 2 - 0.08;
  dorsalPlate.position.set(0, 0.090, 0.0);
  torso.add(dorsalPlate);

  // Upper Sternum Chest Intake Bezel (proud of chestShell front curve so all 3 louvers gleam!)
  const chestIntake = new THREE.Group();
  chestIntake.position.set(0, 0.024, -0.158);
  chestIntake.rotation.x = 0.44;
  torso.add(chestIntake);

  const chestFrame = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.044, 0.042],
        [0.044, 0.042],
        [0.032, -0.044],
        [-0.032, -0.044],
      ],
      0.014,
      0.004
    ),
    mats.blueArmor
  );
  chestIntake.add(chestFrame);

  const chestWell = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.064, 0.010), mats.darkSteel)
  );
  chestWell.position.set(0, 0, -0.006);
  chestIntake.add(chestWell);

  for (let i = 0; i < 3; i++) {
    const slat = noOutline(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.050 - i * 0.006, 0.011, 0.010),
        mats.cyanHot
      )
    );
    slat.position.set(0, 0.020 - i * 0.020, -0.011);
    chestIntake.add(slat);

    const slatCore = noOutline(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.036 - i * 0.005, 0.005, 0.008),
        mats.cyanFilament
      )
    );
    slatCore.position.set(0, 0.020 - i * 0.020, -0.014);
    chestIntake.add(slatCore);
  }

  const chestHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.072, 0.078), mats.cyanHalo)
  );
  chestHalo.rotation.y = Math.PI;
  chestHalo.position.set(0, 0, -0.020);
  chestIntake.add(chestHalo);

  // Under-Chest Glowing Energy Core Vent (tucked into dark rib well)
  const underCoreWell = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.018, 0.044), mats.darkSteel)
  );
  underCoreWell.position.set(0, -0.064, -0.088);
  underCoreWell.rotation.x = 0.34;
  torso.add(underCoreWell);

  const underCore = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.014, 0.032), mats.cyanHot)
  );
  underCore.position.set(0, -0.068, -0.090);
  underCore.rotation.x = 0.34;
  torso.add(underCore);

  const underCoreHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.070, 0.042), mats.cyanHalo)
  );
  underCoreHalo.position.set(0, -0.072, -0.098);
  underCoreHalo.rotation.x = Math.PI / 2 + 0.34;
  torso.add(underCoreHalo);

  // Side Flank White Armor Plates (hip energy hub is embedded cleanly on upper-rear thigh!)
  for (const s of [-1, 1]) {
    const flankPlate = new THREE.Mesh(
      createBeveledPlateGeom(
        [
          [-0.086, 0.040],
          [0.086, 0.030],
          [0.070, -0.040],
          [-0.080, -0.030],
        ],
        0.018,
        0.005
      ),
      mats.whiteArmor
    );
    flankPlate.rotation.y = s * (Math.PI / 2 - 0.14);
    flankPlate.position.set(s * 0.094, 0.012, 0.0);
    torso.add(flankPlate);

    const flankGoldTab = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.020, 0.026), mats.gold)
    );
    flankGoldTab.position.set(s * 0.105, 0.018, -0.035);
    torso.add(flankGoldTab);
  }

  // Integrated Pilot Saddle (cushion top at local y = 0.1055 + 0.018 = 0.1235 -> world Y 0.899)
  const saddle = buildAobaPilotSaddle(mats);
  saddle.position.set(0, 0.1055, 0.027);
  torso.add(saddle);

  // -------------------------------------------------------------------------
  // 2. MULTI-SEGMENT NECK, HEAD & ARTICULATED JAW
  // -------------------------------------------------------------------------
  torso.add(buildAobaNeckAndHead(mats));

  // -------------------------------------------------------------------------
  // 3. SMALLER 3-CLAWED BIOMECHANICAL FORELIMBS
  // -------------------------------------------------------------------------
  for (const s of [-1, 1]) {
    const arm = buildAobaArm(s, mats);
    arm.position.set(s * 0.104, 0.008, -0.095);
    torso.add(arm);
  }

  // -------------------------------------------------------------------------
  // 4. POWERFUL DIGITIGRADE HIND LEGS + 3-TOED RAPTOR FEET
  // -------------------------------------------------------------------------
  for (const s of [-1, 1]) {
    const leg = buildAobaLeg(s, mats);
    leg.position.set(s * 0.114, 0.258, 0.028);
    root.add(leg);
  }

  // -------------------------------------------------------------------------
  // 5. ARTICULATED MULTI-SEGMENT TAIL + CYAN CRYSTAL SPEARHEAD
  // -------------------------------------------------------------------------
  root.add(buildAobaTail(mats));

  return root;
}
