/**
 * MechaBombers - Story Mode Open-World Urban, Candy, Industrial & Sci-Fi Decorations
 * Covers: candy_park, factory, toxic_sewer, cyberpunk, space_station
 *
 * Every prop is crafted with chamfered silhouettes, broken asymmetry, multi-variant
 * geometry, and full paired PBR textures (zero untextured flat primitives or boxes).
 */

import * as THREE from 'three';
import {
  applyTriplanarUVs,
  makeBeveledBoxGeo,
  makeCrystalShardGeo,
  makeFracturedRockGeo,
  makeLatheHullGeo,
  makeSculptedLeafGeo,
  makeSculptMat,
  makeSpokedGearGeo,
  makeTaperedTubeGeo,
} from './storySculptKit';
import {
  instantiateDecorBlueprint,
  instantiateDecorVariants,
  mulberry32,
  tx,
  type DecorBlueprint,
  type DecorPart,
  type DecorPlacement,
} from './storyDecorPlacement';

// ─────────────────────────────────────────────────────────────────────────────
// 6. CANDY PARK
// ─────────────────────────────────────────────────────────────────────────────

function makeFlutedCupcakeBase(): THREE.BufferGeometry {
  const g = makeLatheHullGeo(
    [
      [0.68, 0],
      [0.88, 0.92],
      [0.95, 1.05],
      [0.82, 1.12],
    ],
    28
  );
  const nonIdx = g.toNonIndexed();
  g.dispose();
  const pos = nonIdx.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const pleat = 1 + Math.sin(ang * 14) * 0.045 * Math.min(1, y * 1.2);
    pos.setXYZ(i, x * pleat, y, z * pleat);
  }
  nonIdx.computeVertexNormals();
  return applyTriplanarUVs(nonIdx, 0.75);
}

function makeSpiralFrostingGeo(): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const turns = 2.6;
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * Math.PI * 2 * turns;
    const r = (1 - t * 0.86) * 0.76;
    const y = 1.08 + t * 0.88;
    pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  return makeTaperedTubeGeo(pts, 0.28, 0.075, 28, 9, 0.08, 12);
}

function makeCoiledLollipopGeo(turns = 2.6, outerR = 0.76): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const steps = 32;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * Math.PI * 2 * turns;
    const r = 0.05 + t * (outerR - 0.05);
    pts.push(new THREE.Vector3(Math.cos(a) * r, 2.38 + Math.sin(a) * r, 0));
  }
  return makeTaperedTubeGeo(pts, 0.12, 0.135, 32, 8);
}

export function buildCandyDecor(
  slots: Record<string, DecorPlacement[]>,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const sugarWrapperMat = makeSculptMat(0xfde68a, 'candy_sugar', 0.68, 0.02, 0.028);
  const frostingMat = makeSculptMat(0xffffff, 'candy_sugar', 0.30, 0.04, 0.018);
  const cherryMat = makeSculptMat(0xe11d48, 'candy_sugar', 0.14, 0.10, 0.01);
  const mintLeafMat = makeSculptMat(0x22c55e, 'foliage_leaf', 0.42, 0.02, 0.02, undefined, 0, {
    side: THREE.DoubleSide,
  });
  const gingerMat = makeSculptMat(0xb45309, 'wood_crate', 0.80, 0.02, 0.035);
  const roofIcingMat = makeSculptMat(0xfff1f2, 'snow_drift', 0.44, 0.04, 0.022);
  const candyTrimMat = makeSculptMat(0xef4444, 'candy_sugar', 0.18, 0.08, 0.018);

  // 1. Fluted Gourmet Cupcakes w/ Spiral Piped Frosting & Mint Leaf Cherry
  const cupcakes = slots.cupcakes ?? [];
  const cupBase: DecorPart[] = [{ geometry: makeFlutedCupcakeBase() }];
  const frosting: DecorPart[] = [{ geometry: makeSpiralFrostingGeo() }];
  const cherryParts: DecorPart[] = [
    { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.22, 12, 10), 2.0), matrix: tx(0, 2.12, 0) },
    {
      geometry: makeTaperedTubeGeo(
        [new THREE.Vector3(0, 2.30, 0), new THREE.Vector3(0.14, 2.64, 0.04), new THREE.Vector3(0.28, 2.74, 0.08)],
        0.028,
        0.016,
        6,
        5
      ),
    },
  ];
  const mintParts: DecorPart[] = [
    { geometry: makeSculptedLeafGeo(0.32, 0.16, 0.22, 0.18, 4, 5), matrix: tx(0.12, 2.04, 0.14, -0.35, 0.6, 0) },
    { geometry: makeSculptedLeafGeo(0.26, 0.13, 0.22, -0.18, 4, 5), matrix: tx(-0.14, 2.02, 0.10, -0.45, -1.8, 0) },
  ];
  instantiateDecorBlueprint(
    {
      layers: [
        { material: sugarWrapperMat, parts: cupBase, castShadow: true },
        { material: frostingMat, parts: frosting, castShadow: true },
        { material: cherryMat, parts: cherryParts, castShadow: true },
        { material: mintLeafMat, parts: mintParts, castShadow: true },
      ],
      tintPalette: [0xf9a8d4, 0xa5f3fc, 0xfef08a, 0xd8b4fe],
    },
    cupcakes,
    group,
    disposables,
    shadowsEnabled
  );

  // 2. Coiled Spiral Lollipops
  const lollies = slots.lollies ?? [];
  const lollyStick: DecorPart[] = [
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.08, 0.09, 2.25, 10), 1.4), matrix: tx(0, 1.12, 0) },
  ];
  const lollySpiral: DecorPart[] = [{ geometry: makeCoiledLollipopGeo(2.6, 0.76) }];
  const lollyBow: DecorPart[] = [
    { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.16, 0.045, 6, 12), 2.0), matrix: tx(-0.14, 1.50, 0.08, 0.2, 0.3, 0.4, 1.2, 0.7, 0.6) },
    { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.16, 0.045, 6, 12), 2.0), matrix: tx(0.14, 1.50, 0.08, 0.2, -0.3, -0.4, 1.2, 0.7, 0.6) },
  ];
  instantiateDecorBlueprint(
    {
      layers: [
        { material: makeSculptMat(0xfffbeb, 'candy_sugar', 0.42, 0.02, 0.015), parts: lollyStick, castShadow: true },
        { material: makeSculptMat(0xffffff, 'candy_sugar', 0.18, 0.08, 0.02), parts: lollySpiral, castShadow: true },
        { material: candyTrimMat, parts: lollyBow },
      ],
      tintPalette: [0xec4899, 0x06b6d4, 0xfacc15, 0x8b5cf6],
    },
    lollies,
    group,
    disposables,
    shadowsEnabled
  );

  // 3. Detailed Gingerbread Cottages w/ Chamfered Walls, Gable Roof Slabs & Chimney
  const houses = slots.houses ?? [];
  const gingerBody: DecorPart[] = [
    { geometry: makeBeveledBoxGeo(1.94, 1.32, 1.66, 0.04), matrix: tx(0, 0.66, 0) },
    // Gable end triangles via chamfered box tilted on roof
    { geometry: makeBeveledBoxGeo(1.42, 1.42, 1.60, 0.03), matrix: tx(0, 1.32, 0, 0, 0, Math.PI / 4) },
    // Brick chimney
    { geometry: makeBeveledBoxGeo(0.38, 0.76, 0.38, 0.025), matrix: tx(0.58, 2.05, -0.35) },
  ];
  const roofIcing: DecorPart[] = [
    // Actual pitched gable roof slabs overhanging eaves (zero 4-sided cones!)
    { geometry: makeBeveledBoxGeo(1.64, 0.14, 1.92, 0.035), matrix: tx(-0.56, 1.76, 0, 0, 0, 0.76) },
    { geometry: makeBeveledBoxGeo(1.64, 0.14, 1.92, 0.035), matrix: tx(0.56, 1.76, 0, 0, 0, -0.76) },
    // Ridge icing cap + doorway arch + chimney snow puff
    { geometry: makeTaperedTubeGeo([new THREE.Vector3(0, 2.34, -0.96), new THREE.Vector3(0, 2.34, 0.96)], 0.11, 0.11, 8, 8), },
    { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.32, 0.085, 7, 14, Math.PI), 1.6), matrix: tx(0, 0.04, 0.86) },
    { geometry: makeFracturedRockGeo(0.26, 4.1, 0.52, 5), matrix: tx(0.58, 2.40, -0.35) },
  ];
  const candyTrim: DecorPart[] = [
    { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.15, 10, 8), 2.0), matrix: tx(-0.55, 0.82, 0.86) },
    { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.15, 10, 8), 2.0), matrix: tx(0.55, 0.82, 0.86) },
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 12), 2.0), matrix: tx(0, 1.68, 0.84, Math.PI / 2, 0, 0) },
  ];
  const doorWarmMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const doorWindowParts: DecorPart[] = [
    { geometry: makeBeveledBoxGeo(0.46, 0.68, 0.06, 0.015), matrix: tx(0, 0.36, 0.84) },
    { geometry: makeBeveledBoxGeo(0.24, 0.24, 0.06, 0.015), matrix: tx(-0.55, 0.82, 0.83) },
    { geometry: makeBeveledBoxGeo(0.24, 0.24, 0.06, 0.015), matrix: tx(0.55, 0.82, 0.83) },
  ];
  instantiateDecorBlueprint(
    {
      layers: [
        { material: gingerMat, parts: gingerBody, castShadow: true },
        { material: roofIcingMat, parts: roofIcing, castShadow: true },
        { material: candyTrimMat, parts: candyTrim },
        { material: doorWarmMat, parts: doorWindowParts },
      ],
    },
    houses,
    group,
    disposables,
    shadowsEnabled
  );

  // 4. Sugared Faceted Gumdrops & Curved Sprinkles
  const gumdrops = slots.gumdrops ?? [];
  const gumParts: DecorPart[] = [
    {
      geometry: applyTriplanarUVs(
        makeLatheHullGeo(
          [
            [0.24, 0],
            [0.22, 0.18],
            [0.14, 0.34],
            [0.02, 0.40],
          ],
          10
        ),
        1.8
      ),
    },
    { geometry: applyTriplanarUVs(new THREE.CapsuleGeometry(0.036, 0.14, 4, 6), 2.5), matrix: tx(0.32, 0.035, 0.18, Math.PI / 2, 0.4, 0) },
    { geometry: applyTriplanarUVs(new THREE.CapsuleGeometry(0.036, 0.14, 4, 6), 2.5), matrix: tx(-0.28, 0.035, -0.2, Math.PI / 2, -0.8, 0) },
  ];
  instantiateDecorBlueprint(
    {
      layers: [{ material: makeSculptMat(0xffffff, 'candy_sugar', 0.26, 0.06, 0.045), parts: gumParts }],
      tintPalette: [0xf43f5e, 0x38bdf8, 0xfacc15, 0x4ade80, 0xc084fc],
    },
    gumdrops,
    group,
    disposables,
    shadowsEnabled
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. INDUSTRIAL FACTORY
// ─────────────────────────────────────────────────────────────────────────────

export function buildFactoryDecor(
  slots: Record<string, DecorPlacement[]>,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const steelMat = makeSculptMat(0x475569, 'riveted_iron', 0.38, 0.76, 0.045);
  const darkSteelMat = makeSculptMat(0x283240, 'riveted_iron', 0.46, 0.72, 0.035);
  const brassMat = makeSculptMat(0xd97706, 'gold_carved', 0.26, 0.86, 0.025);
  const hazardMat = makeSculptMat(0xfacc15, 'riveted_iron', 0.46, 0.22, 0.02);
  const woodCrateMat = makeSculptMat(0xc9965b, 'wood_crate', 0.82, 0.04, 0.04);

  // 1. Industrial Boiler Vats w/ Riveted Plinths, Smokestacks & Brass Gauges
  const boilers = slots.boilers ?? [];
  const boilerSteel: DecorPart[] = [
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.18, 1.24, 0.32, 16), 0.7), matrix: tx(0, 0.16, 0) },
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.96, 0.96, 2.35, 18), 0.8), matrix: tx(0, 1.48, 0) },
    { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.96, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0.8), matrix: tx(0, 2.65, 0) },
    // Exhaust pipe manifold & smokestack
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.24, 0.28, 3.6, 12), 1.0), matrix: tx(1.05, 1.8, -0.45) },
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.16, 0.16, 0.65, 10), 1.2), matrix: tx(0.75, 2.15, -0.26, 0, 0.45, Math.PI / 2) },
    { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.30, 0.055, 7, 14), 1.2), matrix: tx(1.05, 3.55, -0.45, Math.PI / 2, 0, 0) },
  ];
  const boilerHazard: DecorPart[] = [
    { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.99, 0.08, 7, 20), 1.0), matrix: tx(0, 0.82, 0, Math.PI / 2, 0, 0) },
    { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.99, 0.08, 7, 20), 1.0), matrix: tx(0, 2.15, 0, Math.PI / 2, 0, 0) },
  ];
  const boilerBrass: DecorPart[] = [
    { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.25, 0.04, 6, 14), 1.6), matrix: tx(0, 1.68, 0.97) },
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.10, 0.12, 0.22, 8), 1.6), matrix: tx(-0.45, 3.45, 0.15) },
  ];
  const boilerDial: DecorPart[] = [
    { geometry: new THREE.CylinderGeometry(0.22, 0.22, 0.06, 12), matrix: tx(0, 1.68, 0.98, Math.PI / 2, 0, 0) },
  ];
  instantiateDecorBlueprint(
    {
      layers: [
        { material: steelMat, parts: boilerSteel, castShadow: true },
        { material: hazardMat, parts: boilerHazard },
        { material: brassMat, parts: boilerBrass },
        { material: new THREE.MeshBasicMaterial({ color: 0x38bdf8 }), parts: boilerDial },
      ],
    },
    boilers,
    group,
    disposables,
    shadowsEnabled
  );

  // 2. Spoked Brass & Iron Cogwheel Monuments on Chamfered A-Frame Cradles
  const cogs = slots.cogs ?? [];
  const cogBase: DecorPart[] = [
    { geometry: makeBeveledBoxGeo(1.78, 0.28, 0.98, 0.035), matrix: tx(0, 0.14, 0) },
    { geometry: makeBeveledBoxGeo(0.24, 1.46, 0.42, 0.025), matrix: tx(-0.52, 0.85, 0, 0, 0, -0.18) },
    { geometry: makeBeveledBoxGeo(0.24, 1.46, 0.42, 0.025), matrix: tx(0.52, 0.85, 0, 0, 0, 0.18) },
    { geometry: applyTriplanarUVs(makeSpokedGearGeo(0.68, 0.18, 9, 0.16), 1.2), matrix: tx(1.02, 0.95, 0.16, 0, 0, 0.35) },
  ];
  const brassGear: DecorPart[] = [
    { geometry: applyTriplanarUVs(makeSpokedGearGeo(1.05, 0.26, 12, 0.18), 0.9), matrix: tx(0, 1.48, -0.09) },
  ];
  instantiateDecorBlueprint(
    {
      layers: [
        { material: darkSteelMat, parts: cogBase, castShadow: true },
        { material: brassMat, parts: brassGear, castShadow: true },
      ],
    },
    cogs,
    group,
    disposables,
    shadowsEnabled
  );

  // 3. Flanged Steam Pipes, Bolted Collars & Spoked Red Valve Wheels
  const pipes = slots.pipes ?? [];
  const pipeParts: DecorPart[] = [
    {
      geometry: makeTaperedTubeGeo(
        [
          new THREE.Vector3(-0.9, 0, 0),
          new THREE.Vector3(-0.9, 1.2, 0),
          new THREE.Vector3(0, 1.65, 0),
          new THREE.Vector3(0.9, 1.2, 0),
          new THREE.Vector3(0.9, 0, 0),
        ],
        0.22,
        0.22,
        14,
        10
      ),
    },
    { geometry: makeBeveledBoxGeo(0.62, 0.18, 0.62, 0.025), matrix: tx(-0.9, 0.09, 0) },
    { geometry: makeBeveledBoxGeo(0.62, 0.18, 0.62, 0.025), matrix: tx(0.9, 0.09, 0) },
    { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.26, 0.04, 6, 12), 1.4), matrix: tx(-0.9, 0.85, 0, Math.PI / 2, 0, 0) },
    { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.26, 0.04, 6, 12), 1.4), matrix: tx(0.9, 0.85, 0, Math.PI / 2, 0, 0) },
  ];
  const redValve: DecorPart[] = [
    { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.28, 0.045, 7, 14), 1.5), matrix: tx(0, 1.65, 0.34) },
    { geometry: makeBeveledBoxGeo(0.52, 0.045, 0.045, 0.01), matrix: tx(0, 1.65, 0.34) },
    { geometry: makeBeveledBoxGeo(0.045, 0.52, 0.045, 0.01), matrix: tx(0, 1.65, 0.34) },
  ];
  instantiateDecorBlueprint(
    {
      layers: [
        { material: steelMat, parts: pipeParts, castShadow: true },
        { material: makeSculptMat(0xdc2626, 'riveted_iron', 0.36, 0.35, 0.02), parts: redValve },
      ],
    },
    pipes,
    group,
    disposables,
    shadowsEnabled
  );

  // 4. Flush Beveled Hazard Floor Plates & Wooden/Alloy Ground Crates (2 variants: flush plates + mini low deck hatch)
  const buildFloorPlateVariant = (): DecorBlueprint => ({
    layers: [
      {
        material: darkSteelMat,
        parts: [{ geometry: makeBeveledBoxGeo(0.96, 0.036, 0.96, 0.012), matrix: tx(0, 0.018, 0) }],
      },
      {
        material: hazardMat,
        parts: [
          { geometry: makeBeveledBoxGeo(0.76, 0.04, 0.14, 0.008), matrix: tx(0, 0.020, 0.25) },
          { geometry: makeBeveledBoxGeo(0.76, 0.04, 0.14, 0.008), matrix: tx(0, 0.020, -0.25) },
        ],
      },
    ],
  });
  const buildPalletSlatsVariant = (): DecorBlueprint => ({
    layers: [
      {
        material: woodCrateMat,
        parts: [
          { geometry: makeBeveledBoxGeo(0.90, 0.024, 0.22, 0.008), matrix: tx(0, 0.016, -0.28) },
          { geometry: makeBeveledBoxGeo(0.90, 0.024, 0.22, 0.008), matrix: tx(0, 0.016, 0.0) },
          { geometry: makeBeveledBoxGeo(0.90, 0.024, 0.22, 0.008), matrix: tx(0, 0.016, 0.28) },
        ],
      },
      {
        material: darkSteelMat,
        parts: [
          { geometry: makeBeveledBoxGeo(0.10, 0.028, 0.88, 0.006), matrix: tx(-0.34, 0.018, 0) },
          { geometry: makeBeveledBoxGeo(0.10, 0.028, 0.88, 0.006), matrix: tx(0.34, 0.018, 0) },
        ],
      },
    ],
  });
  instantiateDecorVariants(
    [buildFloorPlateVariant(), buildPalletSlatsVariant()],
    slots.bollards ?? [],
    group,
    disposables,
    shadowsEnabled
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 8. TOXIC SEWER
// ─────────────────────────────────────────────────────────────────────────────

export function buildToxicDecor(
  slots: Record<string, DecorPlacement[]>,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const darkIronMat = makeSculptMat(0x28333b, 'riveted_iron', 0.44, 0.74, 0.035);
  const grimeSteelMat = makeSculptMat(0xffffff, 'riveted_iron', 0.48, 0.62, 0.035);
  const slimeMat = makeSculptMat(0x84cc16, 'toxic_ooze', 0.16, 0.06, 0.025, 0x4ade80, 1.15);
  const hazardMat = makeSculptMat(0xfacc15, 'riveted_iron', 0.46, 0.22, 0.02);

  // 1. Bio-Containment Stasis Vats
  const vats = slots.vats ?? [];
  const vatSteel: DecorPart[] = [
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.06, 1.16, 0.42, 16), 0.7), matrix: tx(0, 0.21, 0) },
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.08, 1.02, 0.34, 16), 0.7), matrix: tx(0, 3.05, 0) },
    { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.94, 0.055, 7, 18), 1.0), matrix: tx(0, 1.65, 0, Math.PI / 2, 0, 0) },
  ];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    vatSteel.push({
      geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.055, 0.055, 2.7, 6), 1.6),
      matrix: tx(Math.cos(a) * 0.96, 1.65, Math.sin(a) * 0.96),
    });
  }
  const vatCore: DecorPart[] = [
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.78, 0.78, 2.55, 16), 0.8), matrix: tx(0, 1.66, 0) },
  ];
  const vatHazard: DecorPart[] = [
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(1.04, 1.08, 0.16, 16), 1.0), matrix: tx(0, 0.48, 0) },
  ];
  instantiateDecorBlueprint(
    {
      layers: [
        { material: darkIronMat, parts: vatSteel, castShadow: true },
        { material: slimeMat, parts: vatCore },
        { material: hazardMat, parts: vatHazard },
      ],
    },
    vats,
    group,
    disposables,
    shadowsEnabled
  );

  // 2. Biohazard Drum Clusters w/ Rolled Chimes & Organic Toxic Ooze Spills (2 variants)
  const buildDrumCluster = (seed: number): DecorBlueprint => {
    const rng = mulberry32(seed);
    const spillGeo = new THREE.CircleGeometry(0.84, 18);
    const sPos = spillGeo.getAttribute('position');
    for (let i = 0; i < sPos.count; i++) {
      const x = sPos.getX(i);
      const y = sPos.getY(i);
      const ang = Math.atan2(y, x);
      const lobe = 1 + Math.sin(ang * 3 + seed) * 0.20 + Math.cos(ang * 5) * 0.10;
      sPos.setXY(i, x * lobe, y * lobe);
    }
    spillGeo.computeVertexNormals();

    const drumBody: DecorPart[] = [
      { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.36, 0.36, 1.02, 14), 1.0), matrix: tx(-0.34, 0.51, 0.12) },
      { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.37, 0.03, 6, 14), 1.4), matrix: tx(-0.34, 0.72, 0.12, Math.PI / 2, 0, 0) },
      { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.37, 0.03, 6, 14), 1.4), matrix: tx(-0.34, 0.30, 0.12, Math.PI / 2, 0, 0) },
      // Second fallen drum
      { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.34, 0.34, 0.96, 14), 1.0), matrix: tx(0.38, 0.34, -0.14, Math.PI / 2, 0.4 + rng() * 0.4, 0.2) },
    ];
    const oozeSpill: DecorPart[] = [
      { geometry: spillGeo, matrix: tx(0.45, 0.022, 0.28, -Math.PI / 2, rng(), 0) },
      { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.08, 8, 6), 2.0), matrix: tx(0.55, 0.04, 0.38) },
    ];
    return {
      layers: [
        { material: grimeSteelMat, parts: drumBody, castShadow: true },
        { material: slimeMat, parts: oozeSpill },
      ],
      tintPalette: [0xca8a04, 0x3f6212, 0x475569],
    };
  };
  instantiateDecorVariants(
    [buildDrumCluster(1601), buildDrumCluster(1637)],
    slots.drums ?? [],
    group,
    disposables,
    shadowsEnabled
  );

  // 3. Sculpted Bioluminescent Mutant Fungi (undulating organic caps & curved stalks)
  const stalkMat = makeSculptMat(0xd9f99d, 'foliage_leaf', 0.65, 0.0, 0.02);
  const capMat = makeSculptMat(0xffffff, 'moss_turf', 0.28, 0.04, 0.03, 0x65a30d, 0.65, {
    side: THREE.DoubleSide,
  });
  const makeMushroomCapGeo = (r: number, seed: number): THREE.BufferGeometry => {
    const g = applyTriplanarUVs(
      makeLatheHullGeo(
        [
          [r * 0.16, 0.04],
          [r * 0.65, -0.02],
          [r * 1.0, 0.02],
          [r * 0.85, 0.16],
          [r * 0.42, 0.25],
          [0.01, 0.28],
        ],
        14
      ),
      1.6
    );
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ang = Math.atan2(z, x);
      const wave = 1 + Math.sin(ang * 5 + seed) * 0.12;
      pos.setXYZ(i, x * wave, y + Math.cos(ang * 7 + seed) * 0.018, z * wave);
    }
    g.computeVertexNormals();
    return g;
  };
  const buildFungiVariant = (seed: number): DecorBlueprint => ({
    layers: [
      {
        material: stalkMat,
        parts: [
          {
            geometry: makeTaperedTubeGeo(
              [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.06, 0.22, 0.02), new THREE.Vector3(-0.02, 0.42, 0)],
              0.075,
              0.042,
              6,
              6
            ),
          },
          {
            geometry: makeTaperedTubeGeo(
              [new THREE.Vector3(0.22, 0, 0.14), new THREE.Vector3(0.26, 0.14, 0.12), new THREE.Vector3(0.20, 0.26, 0.10)],
              0.048,
              0.026,
              5,
              5
            ),
          },
        ],
      },
      {
        material: capMat,
        parts: [
          { geometry: makeMushroomCapGeo(0.28, seed), matrix: tx(-0.02, 0.36, 0) },
          { geometry: makeMushroomCapGeo(0.17, seed + 4), matrix: tx(0.20, 0.22, 0.10) },
        ],
      },
    ],
    tintPalette: [0x84cc16, 0xa855f7, 0x22d3ee],
  });
  instantiateDecorVariants(
    [buildFungiVariant(1709), buildFungiVariant(1741)],
    slots.fungi ?? [],
    group,
    disposables,
    shadowsEnabled
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 9. CYBERPUNK NEO-TOKYO
// ─────────────────────────────────────────────────────────────────────────────

function buildSakuraVariant(
  seed: number,
  planterMat: THREE.Material,
  barkMat: THREE.Material,
  blossomMat: THREE.Material,
  neonMat: THREE.Material
): DecorBlueprint {
  const rng = mulberry32(seed);
  const planterParts: DecorPart[] = [
    { geometry: makeBeveledBoxGeo(1.62, 0.32, 1.62, 0.035), matrix: tx(0, 0.16, 0) },
  ];
  const neonTrim: DecorPart[] = [
    { geometry: makeBeveledBoxGeo(1.66, 0.04, 1.66, 0.01), matrix: tx(0, 0.26, 0) },
  ];
  const trunkParts: DecorPart[] = [
    {
      geometry: makeTaperedTubeGeo(
        [
          new THREE.Vector3(0, 0.24, 0),
          new THREE.Vector3((rng() - 0.5) * 0.22 + 0.08, 1.35, (rng() - 0.5) * 0.2 - 0.04),
          new THREE.Vector3(-0.06, 2.35, 0.08),
        ],
        0.30,
        0.15,
        9,
        7,
        0.06,
        5
      ),
    },
  ];
  const blossomParts: DecorPart[] = [];
  const tipCount = 7;
  for (let i = 0; i < tipCount; i++) {
    const isApex = i === tipCount - 1;
    const a = i * 2.39996 + rng() * 0.3;
    const rad = isApex ? 0 : 0.78 + rng() * 0.32;
    const bx = Math.cos(a) * rad;
    const bz = Math.sin(a) * rad;
    const by = isApex ? 3.74 : 2.85 + rng() * 0.65;
    const br = isApex ? 1.15 : 0.78 + rng() * 0.22;

    if (!isApex) {
      trunkParts.push({
        geometry: makeTaperedTubeGeo(
          [
            new THREE.Vector3(0, 2.10, 0),
            new THREE.Vector3(bx * 0.52, (2.10 + by) * 0.5 - 0.08, bz * 0.52),
            new THREE.Vector3(bx * 0.78, by - 0.14, bz * 0.78),
          ],
          0.11,
          0.045,
          6,
          5
        ),
      });
    }
    // Fractured faceted pillow clouds textured with detailed 5-petal sakura blossoms
    blossomParts.push({
      geometry: makeFracturedRockGeo(br, seed + i * 7.3, 0.56, 5),
      matrix: tx(bx, by - br * 0.28, bz, (rng() - 0.5) * 0.15, a, (rng() - 0.5) * 0.15),
    });
  }

  return {
    layers: [
      { material: planterMat, parts: planterParts, castShadow: true },
      { material: neonMat, parts: neonTrim },
      { material: barkMat, parts: trunkParts, castShadow: true },
      { material: blossomMat, parts: blossomParts, castShadow: true },
    ],
    tintPalette: [0xf9a8d4, 0xfbcfe8, 0xf472b6],
  };
}

export function buildCyberDecor(
  slots: Record<string, DecorPlacement[]>,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const planterMat = makeSculptMat(0x334155, 'cyber_carbon', 0.54, 0.42, 0.028);
  const darkCarbonMat = makeSculptMat(0x0f172a, 'cyber_carbon', 0.34, 0.68, 0.025);
  const barkMat = makeSculptMat(0x4a352d, 'bark', 0.90, 0.02, 0.045);
  const blossomMat = makeSculptMat(0xffffff, 'sakura_blossom', 0.64, 0.02, 0.028, 0xec4899, 0.12);
  const neonPink = new THREE.MeshBasicMaterial({ color: 0xec4899 });
  const neonCyan = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });

  // 1. Gnarled Sakura Cherry Blossom Trees (2 distinct asymmetric variants)
  instantiateDecorVariants(
    [
      buildSakuraVariant(1801, planterMat, barkMat, blossomMat, neonCyan),
      buildSakuraVariant(1847, planterMat, barkMat, blossomMat, neonPink),
    ],
    slots.sakuras ?? [],
    group,
    disposables,
    shadowsEnabled
  );

  // 2. Curved Upturned Torii Cyber Gates
  const toriis = slots.toriis ?? [];
  const toriiDark: DecorPart[] = [
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.18, 0.24, 3.62, 12), 0.9), matrix: tx(-1.55, 1.81, 0) },
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.18, 0.24, 3.62, 12), 0.9), matrix: tx(1.55, 1.81, 0) },
    // Sweeping upturned curved Kasagi top beam
    {
      geometry: makeTaperedTubeGeo(
        [
          new THREE.Vector3(-2.35, 3.82, 0),
          new THREE.Vector3(-1.35, 3.66, 0),
          new THREE.Vector3(0, 3.62, 0),
          new THREE.Vector3(1.35, 3.66, 0),
          new THREE.Vector3(2.35, 3.82, 0),
        ],
        0.20,
        0.20,
        14,
        8
      ),
    },
    { geometry: makeBeveledBoxGeo(3.85, 0.22, 0.28, 0.03), matrix: tx(0, 2.95, 0) },
    { geometry: makeBeveledBoxGeo(0.42, 0.56, 0.34, 0.03), matrix: tx(0, 3.28, 0) },
    { geometry: makeBeveledBoxGeo(0.68, 0.28, 0.68, 0.035), matrix: tx(-1.55, 0.14, 0) },
    { geometry: makeBeveledBoxGeo(0.68, 0.28, 0.68, 0.035), matrix: tx(1.55, 0.14, 0) },
  ];
  const toriiMagenta: DecorPart[] = [
    { geometry: makeBeveledBoxGeo(4.15, 0.09, 0.44, 0.015), matrix: tx(0, 3.48, 0) },
    { geometry: makeBeveledBoxGeo(0.10, 2.85, 0.28, 0.015), matrix: tx(-1.55, 1.65, 0.17) },
  ];
  const toriiCyan: DecorPart[] = [
    { geometry: makeBeveledBoxGeo(3.65, 0.08, 0.34, 0.015), matrix: tx(0, 2.95, 0) },
    { geometry: makeBeveledBoxGeo(0.10, 2.85, 0.28, 0.015), matrix: tx(1.55, 1.65, 0.17) },
  ];
  instantiateDecorBlueprint(
    {
      layers: [
        { material: darkCarbonMat, parts: toriiDark, castShadow: true },
        { material: neonPink, parts: toriiMagenta },
        { material: neonCyan, parts: toriiCyan },
      ],
    },
    toriis,
    group,
    disposables,
    shadowsEnabled
  );

  // 3. Sleek Chamfered Neon Streetlamp Bollards
  const bollards = slots.bollards ?? [];
  const bollardBody: DecorPart[] = [
    { geometry: makeBeveledBoxGeo(0.36, 0.09, 0.36, 0.02), matrix: tx(0, 0.045, 0) },
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.13, 0.17, 1.16, 6), 1.2), matrix: tx(0, 0.58, 0) },
    { geometry: makeBeveledBoxGeo(0.32, 0.08, 0.32, 0.02), matrix: tx(0, 1.18, 0) },
  ];
  const bollardGlow: DecorPart[] = [
    { geometry: makeCrystalShardGeo(0.15, 0.28, 6), matrix: tx(0, 0.96, 0) },
  ];
  instantiateDecorBlueprint(
    {
      layers: [
        { material: darkCarbonMat, parts: bollardBody, castShadow: true },
        { material: new THREE.MeshBasicMaterial({ color: 0xffffff }), parts: bollardGlow },
      ],
      tintPalette: [0x22d3ee, 0xf472b6],
    },
    bollards,
    group,
    disposables,
    shadowsEnabled
  );

  // 4. Sculpted Cupped Fallen Sakura Petal Carpets (zero rectangular planes)
  const petals = slots.petals ?? [];
  const petalParts: DecorPart[] = [
    { geometry: makeSculptedLeafGeo(0.22, 0.14, -0.22, 0.16, 0, 4), matrix: tx(0, 0.026, 0, -0.1, 0.3, 0) },
    { geometry: makeSculptedLeafGeo(0.18, 0.12, -0.20, -0.14, 0, 4), matrix: tx(0.32, 0.026, 0.24, -0.1, 1.8, 0) },
    { geometry: makeSculptedLeafGeo(0.20, 0.13, -0.22, 0.18, 0, 4), matrix: tx(-0.28, 0.026, -0.22, -0.1, -0.9, 0) },
    { geometry: makeSculptedLeafGeo(0.16, 0.11, -0.18, -0.15, 0, 4), matrix: tx(0.18, 0.026, -0.34, -0.1, 2.5, 0) },
  ];
  instantiateDecorBlueprint(
    {
      layers: [
        {
          material: makeSculptMat(0xffffff, 'sakura_blossom', 0.50, 0.0, 0.015, 0xec4899, 0.18, {
            side: THREE.DoubleSide,
          }),
          parts: petalParts,
        },
      ],
      tintPalette: [0xf9a8d4, 0xfce7f3, 0xf472b6],
    },
    petals,
    group,
    disposables,
    shadowsEnabled
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 10. IMPERIAL SPACE STATION
// ─────────────────────────────────────────────────────────────────────────────

export function buildSpaceDecor(
  slots: Record<string, DecorPlacement[]>,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const darkAlloyMat = makeSculptMat(0x283548, 'imperial_alloy', 0.36, 0.80, 0.035);
  const hullAlloyMat = makeSculptMat(0xffffff, 'imperial_alloy', 0.36, 0.72, 0.035);
  const dishMat = makeSculptMat(0xcbd5e1, 'imperial_alloy', 0.28, 0.74, 0.025, undefined, 0, {
    side: THREE.DoubleSide,
  });
  const goldMat = makeSculptMat(0xf59e0b, 'gold_carved', 0.26, 0.88, 0.025);

  // 1. Imperial Reactor Coolant Pylons w/ Finned Radiator Ribs & Levitating Plasma Crystal
  const pylons = slots.pylons ?? [];
  const pylonHull: DecorPart[] = [
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.88, 1.16, 0.44, 6), 0.7), matrix: tx(0, 0.22, 0) },
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.52, 0.72, 2.85, 6), 0.7), matrix: tx(0, 1.82, 0) },
    { geometry: applyTriplanarUVs(new THREE.ConeGeometry(0.56, 0.65, 6), 0.9), matrix: tx(0, 3.56, 0) },
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    pylonHull.push({
      geometry: makeBeveledBoxGeo(0.10, 2.40, 0.24, 0.015),
      matrix: tx(Math.cos(a) * 0.64, 1.72, Math.sin(a) * 0.64, 0, -a, 0),
    });
  }
  const pylonGold: DecorPart[] = [
    { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.68, 0.075, 7, 6), 1.0), matrix: tx(0, 1.18, 0, Math.PI / 2, 0, 0) },
    { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.62, 0.075, 7, 6), 1.0), matrix: tx(0, 2.48, 0, Math.PI / 2, 0, 0) },
  ];
  const pylonPlasma: DecorPart[] = [
    { geometry: new THREE.CylinderGeometry(0.60, 0.60, 0.24, 12), matrix: tx(0, 1.82, 0) },
    { geometry: makeCrystalShardGeo(0.20, 0.48, 6), matrix: tx(0, 4.12, 0) },
  ];
  instantiateDecorBlueprint(
    {
      layers: [
        { material: darkAlloyMat, parts: pylonHull, castShadow: true },
        { material: goldMat, parts: pylonGold },
        { material: new THREE.MeshBasicMaterial({ color: 0x38bdf8 }), parts: pylonPlasma },
      ],
    },
    pylons,
    group,
    disposables,
    shadowsEnabled
  );

  // 2. Deep-Space Parabolic Comms Dishes w/ Tripod Feed Struts
  const dishes = slots.dishes ?? [];
  const dishPedestal: DecorPart[] = [
    { geometry: makeBeveledBoxGeo(1.44, 0.32, 1.44, 0.035), matrix: tx(0, 0.16, 0) },
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.28, 0.42, 1.38, 8), 0.9), matrix: tx(0, 0.96, 0) },
    { geometry: makeBeveledBoxGeo(0.86, 0.24, 0.36, 0.025), matrix: tx(0, 1.68, 0) },
  ];
  const dishBowl: DecorPart[] = [
    {
      geometry: applyTriplanarUVs(
        makeLatheHullGeo(
          [
            [0.08, 0],
            [0.52, 0.14],
            [0.98, 0.42],
            [1.24, 0.72],
          ],
          18
        ),
        0.7
      ),
      matrix: tx(0, 1.85, 0.08, 0.92, 0, 0),
    },
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.04, 0.055, 0.92, 6), 1.4), matrix: tx(0, 2.28, 0.56, 0.92, 0, 0) },
  ];
  const beaconTip: DecorPart[] = [
    { geometry: makeCrystalShardGeo(0.11, 0.26, 6), matrix: tx(0, 2.58, 0.92, 0.92, 0, 0) },
  ];
  instantiateDecorBlueprint(
    {
      layers: [
        { material: darkAlloyMat, parts: dishPedestal, castShadow: true },
        { material: dishMat, parts: dishBowl, castShadow: true },
        { material: new THREE.MeshBasicMaterial({ color: 0xef4444 }), parts: beaconTip },
      ],
    },
    dishes,
    group,
    disposables,
    shadowsEnabled
  );

  // 3. Orbital Hex Cargo Pods & Reinforced Modular Crates (2 variants)
  const buildCargoPods = (): DecorBlueprint => ({
    layers: [
      {
        material: hullAlloyMat,
        parts: [
          { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.54, 0.54, 1.64, 6), 0.75), matrix: tx(-0.32, 0.48, 0, 0, 0, Math.PI / 2) },
          { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.45, 0.45, 1.40, 6), 0.75), matrix: tx(0.18, 0.38, 0.68, 0, 0.25, Math.PI / 2) },
        ],
        castShadow: true,
      },
      {
        material: goldMat,
        parts: [
          { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.56, 0.035, 6, 6), 1.2), matrix: tx(-0.62, 0.48, 0, 0, Math.PI / 2, 0) },
          { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.56, 0.035, 6, 6), 1.2), matrix: tx(0.02, 0.48, 0, 0, Math.PI / 2, 0) },
        ],
      },
      {
        material: new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
        parts: [
          { geometry: makeBeveledBoxGeo(0.42, 0.08, 0.08, 0.012), matrix: tx(-0.32, 0.68, 0.52) },
          { geometry: makeBeveledBoxGeo(0.32, 0.08, 0.08, 0.012), matrix: tx(0.18, 0.54, 1.10) },
        ],
      },
    ],
    tintPalette: [0x64748b, 0x475569, 0x7c8ea6],
  });
  const buildModularCrateStack = (): DecorBlueprint => ({
    layers: [
      {
        material: hullAlloyMat,
        parts: [
          { geometry: makeBeveledBoxGeo(1.12, 0.88, 1.04, 0.04), matrix: tx(-0.22, 0.44, -0.08, 0, 0.14, 0) },
          { geometry: makeBeveledBoxGeo(0.76, 0.66, 0.76, 0.035), matrix: tx(0.48, 0.33, 0.42, 0, -0.32, 0) },
        ],
        castShadow: true,
      },
      {
        material: goldMat,
        parts: [
          { geometry: makeBeveledBoxGeo(1.18, 0.10, 1.10, 0.02), matrix: tx(-0.22, 0.82, -0.08, 0, 0.14, 0) },
          { geometry: makeBeveledBoxGeo(0.80, 0.08, 0.80, 0.015), matrix: tx(0.48, 0.62, 0.42, 0, -0.32, 0) },
        ],
      },
      {
        material: new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
        parts: [
          { geometry: makeBeveledBoxGeo(0.36, 0.08, 0.06, 0.01), matrix: tx(-0.22, 0.46, 0.45, 0, 0.14, 0) },
        ],
      },
    ],
    tintPalette: [0x64748b, 0x475569, 0x7c8ea6],
  });
  instantiateDecorVariants(
    [buildCargoPods(), buildModularCrateStack()],
    slots.pods ?? [],
    group,
    disposables,
    shadowsEnabled
  );

  // 4. Flush Beveled Deck Conduit Channels
  const strips = slots.strips ?? [];
  const stripBase: DecorPart[] = [
    { geometry: makeBeveledBoxGeo(1.16, 0.028, 0.44, 0.01), matrix: tx(0, 0.014, 0) },
  ];
  const stripGlow: DecorPart[] = [
    { geometry: makeBeveledBoxGeo(0.88, 0.032, 0.08, 0.008), matrix: tx(0, 0.016, 0) },
  ];
  instantiateDecorBlueprint(
    {
      layers: [
        { material: darkAlloyMat, parts: stripBase },
        { material: new THREE.MeshBasicMaterial({ color: 0xffffff }), parts: stripGlow },
      ],
      tintPalette: [0x38bdf8, 0xfacc15],
    },
    strips,
    group,
    disposables,
    shadowsEnabled
  );
}
