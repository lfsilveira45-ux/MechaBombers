import * as THREE from 'three';
import {
  createMountMaterialSet,
  createBeveledPlateGeom,
  createLoftedHullGeom,
  createSurfaceProjectedScuteGeom,
  createDetailedCannonAssembly,
  createSculptedBeastLeg,
  createSculptedSaddle,
} from './mountShared';

export function buildPakupakuMount(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'mount_pakupaku';

  const mats = createMountMaterialSet({
    primaryColor: 0x16a34a,
    secondaryColor: 0x14532d,
    accentColor: 0xf59e0b,
    eyeColor: 0x22d3ee,
    energyColor: 0xf97316,
    ivoryColor: 0xfefce8,
    goldColor: 0xfbbf24,
    eyeFrameColor: 0x052e16,
    primaryMetalness: 0.30,
    primaryRoughness: 0.18,
    secondaryMetalness: 0.36,
    secondaryRoughness: 0.24,
  });

  const shell = new THREE.Group();
  shell.name = 'shell';
  shell.position.set(0, 0.195, 0.02);
  root.add(shell);

  const rx = 0.255;
  const ry = 0.215;
  const rz = 0.295;

  const innerDome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.52),
    mats.graphite
  );
  innerDome.scale.set(rx * 0.99, ry * 0.99, rz * 0.99);
  shell.add(innerDome);

  const plastron = new THREE.Mesh(
    new THREE.CylinderGeometry(rx * 0.92, rx * 0.78, 0.075, 28),
    mats.graphite
  );
  plastron.scale.set(1, 1, rz / rx);
  plastron.position.y = -0.024;
  shell.add(plastron);

  shell.add(
    new THREE.Mesh(
      createSurfaceProjectedScuteGeom({
        rx,
        ry,
        rz,
        centerTheta: 0,
        centerPhi: 0.0,
        angularRadiusPhi: 0.26,
        angularRadiusTheta: 0.26,
        sides: 6,
        thickness: 0.022,
      }),
      mats.primary
    )
  );

  for (let i = 0; i < 6; i++) {
    const theta = (i / 6) * Math.PI * 2;
    shell.add(
      new THREE.Mesh(
        createSurfaceProjectedScuteGeom({
          rx,
          ry,
          rz,
          centerTheta: theta,
          centerPhi: 0.45,
          angularRadiusPhi: 0.25,
          angularRadiusTheta: 0.46,
          sides: 6,
          thickness: 0.021,
          rotationOffset: Math.PI / 6,
        }),
        mats.primary
      )
    );
  }

  for (let i = 0; i < 8; i++) {
    const theta = ((i + 0.5) / 8) * Math.PI * 2;
    const distFromFront = Math.abs(Math.atan2(Math.sin(theta - Math.PI), Math.cos(theta - Math.PI)));
    if (distFromFront < 0.24) continue;
    shell.add(
      new THREE.Mesh(
        createSurfaceProjectedScuteGeom({
          rx,
          ry,
          rz,
          centerTheta: theta,
          centerPhi: 0.88,
          angularRadiusPhi: 0.25,
          angularRadiusTheta: 0.39,
          sides: 6,
          thickness: 0.020,
        }),
        i % 2 === 1 ? mats.ivory : mats.primary
      )
    );
  }

  for (let i = 0; i < 10; i++) {
    const theta = (i / 10) * Math.PI * 2;
    const distFromFront = Math.abs(Math.atan2(Math.sin(theta - Math.PI), Math.cos(theta - Math.PI)));
    if (distFromFront < 0.34) continue;
    shell.add(
      new THREE.Mesh(
        createSurfaceProjectedScuteGeom({
          rx,
          ry,
          rz,
          centerTheta: theta,
          centerPhi: 1.28,
          angularRadiusPhi: 0.22,
          angularRadiusTheta: 0.31,
          sides: 4,
          thickness: 0.019,
          rotationOffset: Math.PI / 4,
        }),
        i % 2 === 0 ? mats.ivory : mats.primary
      )
    );
  }

  const goldRim = new THREE.Mesh(
    new THREE.TorusGeometry(rx * 1.01, 0.024, 12, 36),
    mats.gold
  );
  goldRim.rotation.x = Math.PI / 2;
  goldRim.scale.set(1, rz / rx, 1);
  goldRim.position.y = 0.008;
  shell.add(goldRim);

  const rivetGeom = new THREE.CylinderGeometry(0.011, 0.012, 0.012, 8);
  for (let i = 0; i < 6; i++) {
    const theta = (i / 6) * Math.PI * 2;
    const phi = 0.45;
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    const riv = new THREE.Mesh(rivetGeom, mats.gold);
    riv.position.set(rx * sp * Math.sin(theta) * 1.04, ry * cp * 1.05, rz * sp * Math.cos(theta) * 1.04);
    riv.lookAt(riv.position.clone().multiplyScalar(2));
    riv.rotateX(Math.PI / 2);
    shell.add(riv);
  }

  const collarHood = new THREE.Mesh(
    new THREE.TorusGeometry(0.115, 0.022, 10, 20, Math.PI),
    mats.gold
  );
  collarHood.position.set(0, 0.045, -rz * 0.88);
  collarHood.rotation.x = 0.28;
  shell.add(collarHood);

  const saddle = createSculptedSaddle(0xfbbf24, {
    scale: 0.94,
    archClearanceHeight: 0.155,
    stirrupSpreadX: 0.215,
    stirrupDropY: 0.128,
    stirrupForwardZ: -0.165,
  });
  saddle.position.set(0, ry + 0.165, -0.045);
  shell.add(saddle);

  const cannon = new THREE.Group();
  cannon.name = 'cannon';
  cannon.position.set(0, ry - 0.010, 0.065);
  cannon.rotation.x = 0.06;
  shell.add(cannon);

  const turretCradle = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.085, 0.085], [0.085, 0.085], [0.095, -0.085], [-0.095, -0.085]],
      0.036,
      0.008
    ),
    mats.primary
  );
  turretCradle.rotation.x = -Math.PI / 2;
  turretCradle.position.y = 0.012;
  cannon.add(turretCradle);

  for (const s of [-1, 1]) {
    const strut = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.075, 0.10),
      mats.graphite
    );
    strut.position.set(s * 0.072, 0.048, 0.01);
    cannon.add(strut);

    const bolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.032, 12),
      mats.gold
    );
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(s * 0.084, 0.070, 0.0);
    cannon.add(bolt);
  }

  const barrel = createDetailedCannonAssembly({
    length: 0.36,
    baseRadius: 0.052,
    muzzleRadius: 0.068,
    bodyMat: mats.chrome,
    ringMat: mats.gold,
    darkMat: mats.graphite,
    glowMat: mats.energyGlow,
    rings: 3,
  });
  barrel.position.set(0, 0.072, 0.045);
  cannon.add(barrel);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.045, -0.30);
  shell.add(head);

  const neckTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.090, 0.11, 16),
    mats.primary
  );
  neckTube.rotation.x = Math.PI / 2;
  neckTube.position.set(0, -0.008, 0.075);
  head.add(neckTube);

  const neckBelly = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.072, 0.095, 14, 1, false, -Math.PI * 0.5, Math.PI),
    mats.ivory
  );
  neckBelly.rotation.x = Math.PI / 2;
  neckBelly.rotation.y = Math.PI;
  neckBelly.position.set(0, -0.022, 0.072);
  head.add(neckBelly);

  const skullGeom = createLoftedHullGeom(
    [
      { z: 0.05, y: 0.005, rx: 0.095, ry: 0.075 },
      { z: -0.025, y: 0.01, rx: 0.105, ry: 0.078 },
      { z: -0.095, y: -0.002, rx: 0.082, ry: 0.058 },
      { z: -0.125, y: -0.01, rx: 0.058, ry: 0.042 },
    ],
    18
  );
  head.add(new THREE.Mesh(skullGeom, mats.primary));

  const browCrest = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.085, 0.055], [0.085, 0.055], [0.068, -0.045], [0, -0.068], [-0.068, -0.045]],
      0.026,
      0.006
    ),
    mats.gold
  );
  browCrest.rotation.x = -Math.PI / 2 + 0.15;
  browCrest.position.set(0, 0.068, -0.032);
  head.add(browCrest);

  const lowerJaw = new THREE.Mesh(
    createLoftedHullGeom(
      [
        { z: 0.03, y: -0.035, rx: 0.088, ry: 0.034 },
        { z: -0.04, y: -0.038, rx: 0.094, ry: 0.032 },
        { z: -0.105, y: -0.032, rx: 0.068, ry: 0.024 },
      ],
      16
    ),
    mats.ivory
  );
  head.add(lowerJaw);

  for (const s of [-1, 1]) {
    const cheekPlate = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.038, 0.022], [0.038, 0.018], [0.030, -0.020], [-0.034, -0.016]],
        0.016,
        0.004
      ),
      mats.ivory
    );
    cheekPlate.rotation.y = s * (Math.PI / 2 - 0.30);
    cheekPlate.position.set(s * 0.086, -0.018, -0.035);
    head.add(cheekPlate);

    const nostril = new THREE.Mesh(
      new THREE.SphereGeometry(0.0085, 8, 8),
      mats.eyeFrame
    );
    nostril.position.set(s * 0.022, 0.010, -0.122);
    head.add(nostril);

    const eyeSocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.038, 0.048),
      mats.eyeFrame
    );
    eyeSocket.position.set(s * 0.076, 0.02, -0.078);
    eyeSocket.rotation.y = s * 0.36;
    head.add(eyeSocket);

    const eyeGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.026, 14, 12),
      mats.eyeGlow
    );
    eyeGlow.scale.set(0.65, 0.76, 0.95);
    eyeGlow.position.set(s * 0.082, 0.02, -0.085);
    eyeGlow.rotation.y = s * 0.36;
    head.add(eyeGlow);
  }

  const legSpecs = [
    { name: 'frontLeftLeg', x: -0.268, z: -0.18, isFront: true },
    { name: 'frontRightLeg', x: 0.268, z: -0.18, isFront: true },
    { name: 'backLeftLeg', x: -0.268, z: 0.185, isFront: false },
    { name: 'backRightLeg', x: 0.268, z: 0.185, isFront: false },
  ];

  for (const spec of legSpecs) {
    const s = Math.sign(spec.x);
    const leg = createSculptedBeastLeg({
      hipHeight: 0.195,
      sideSign: s,
      isFront: spec.isFront,
      upperRadius: 0.072,
      lowerRadius: 0.058,
      toeCount: 4,
      footWidth: 0.158,
      footLength: 0.152,
      upperMat: mats.primary,
      lowerMat: mats.ivory,
      shieldMat: mats.primary,
      jointDrumMat: mats.graphite,
      jointRingMat: mats.gold,
      jointCoreMat: mats.gold,
      clawMat: mats.gold,
      soleMat: mats.tread,
      upperTiltX: spec.isFront ? -0.14 : 0.18,
      lowerTiltX: spec.isFront ? 0.12 : -0.16,
    });
    leg.name = spec.name;
    leg.position.set(spec.x, 0.195, spec.z);
    leg.rotation.z = -s * 0.14;
    root.add(leg);
  }

  const tail = new THREE.Mesh(
    new THREE.ConeGeometry(0.05, 0.105, 10),
    mats.primary
  );
  tail.name = 'tail';
  tail.rotation.x = Math.PI / 2 + 0.25;
  tail.position.set(0, 0.155, 0.34);
  root.add(tail);

  return root;
}
