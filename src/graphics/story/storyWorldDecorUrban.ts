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
  const gingerMat = makeSculptMat(0xc48244, 'wood_crate', 0.76, 0.02, 0.032);
  const biscuitMat = makeSculptMat(0xf3cf96, 'wood_crate', 0.66, 0.02, 0.024);
  const roofIcingMat = makeSculptMat(0xfff1f2, 'snow_drift', 0.40, 0.04, 0.022);
  const candyTrimMat = makeSculptMat(0xef4444, 'candy_sugar', 0.20, 0.06, 0.018);
  const goldCandyMat = makeSculptMat(0xfbbf24, 'candy_sugar', 0.24, 0.18, 0.018);
  const stickMat = makeSculptMat(0xfffbeb, 'candy_sugar', 0.42, 0.02, 0.015);
  const chocoMat = makeSculptMat(0x5c3317, 'wood_crate', 0.42, 0.05, 0.022);

  // 1. Gourmet Cupcakes (2 distinct pastry variants: Cherry Mint & Choco-Wafer Berry)
  const cupcakes = slots.cupcakes ?? [];
  const cupBase = makeFlutedCupcakeBase();
  const cupFrosting = makeSpiralFrostingGeo();
  const cupVar0 = {
    layers: [
      { material: sugarWrapperMat, parts: [{ geometry: cupBase }], castShadow: true },
      { material: frostingMat, parts: [{ geometry: cupFrosting }], castShadow: true },
      {
        material: cherryMat,
        parts: [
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
        ],
        castShadow: true,
      },
      {
        material: mintLeafMat,
        parts: [
          { geometry: makeSculptedLeafGeo(0.32, 0.16, 0.22, 0.18, 4, 5), matrix: tx(0.12, 2.04, 0.14, -0.35, 0.6, 0) },
          { geometry: makeSculptedLeafGeo(0.26, 0.13, 0.22, -0.18, 4, 5), matrix: tx(-0.14, 2.02, 0.10, -0.45, -1.8, 0) },
        ],
        castShadow: true,
      },
    ],
    tintPalette: [0xf9a8d4, 0xa5f3fc, 0xfef08a, 0xd8b4fe],
  };
  const cupVar1 = {
    layers: [
      { material: gingerMat, parts: [{ geometry: cupBase }], castShadow: true },
      { material: frostingMat, parts: [{ geometry: cupFrosting }], castShadow: true },
      {
        material: chocoMat,
        parts: [
          {
            geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.08, 0.08, 0.95, 8), 1.6),
            matrix: tx(0.26, 2.05, 0.14, 0.2, 0.15, -0.42),
          },
        ],
        castShadow: true,
      },
      {
        material: goldCandyMat,
        parts: [
          { geometry: applyTriplanarUVs(new THREE.OctahedronGeometry(0.20, 0), 2.0), matrix: tx(-0.08, 2.10, 0.02, 0.2, 0.4, 0.1) },
        ],
        castShadow: true,
      },
    ],
    tintPalette: [0xfbcfe8, 0xfef08a, 0xbae6fd, 0xd8b4fe],
  };
  instantiateDecorVariants([cupVar0, cupVar1], cupcakes, group, disposables, shadowsEnabled);

  // 2. Sculpted Multi-Variant Giant Lollipops (Spiral Swirl, Twin-Lobe Heart Pop, Star Crest Pop)
  const lollies = slots.lollies ?? [];
  const lollyPalette = [0xec4899, 0x06b6d4, 0xfacc15, 0xa855f7, 0x4ade80];
  const lollyStickParts: DecorPart[] = [
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.08, 0.09, 2.25, 10), 1.4), matrix: tx(0, 1.12, 0) },
  ];
  const lollyBowParts: DecorPart[] = [
    { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.16, 0.045, 6, 12), 2.0), matrix: tx(-0.14, 1.50, 0.08, 0.2, 0.3, 0.4, 1.2, 0.7, 0.6) },
    { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.16, 0.045, 6, 12), 2.0), matrix: tx(0.14, 1.50, 0.08, 0.2, -0.3, -0.4, 1.2, 0.7, 0.6) },
    { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.08, 8, 6), 2.0), matrix: tx(0, 1.50, 0.09) },
  ];
  const lollyVar0 = {
    layers: [
      { material: stickMat, parts: lollyStickParts, castShadow: true },
      {
        material: makeSculptMat(0xffffff, 'candy_sugar', 0.18, 0.08, 0.02),
        parts: [{ geometry: makeCoiledLollipopGeo(2.6, 0.76) }],
        castShadow: true,
      },
      { material: candyTrimMat, parts: lollyBowParts },
    ],
    tintPalette: lollyPalette,
  };
  const lollyVar1 = {
    layers: [
      { material: stickMat, parts: lollyStickParts, castShadow: true },
      {
        material: makeSculptMat(0xffffff, 'candy_sugar', 0.16, 0.10, 0.018),
        parts: [
          { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.46, 14, 10), 1.8), matrix: tx(-0.32, 2.52, 0, 0, 0, 0.2, 1.0, 1.0, 0.42) },
          { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.46, 14, 10), 1.8), matrix: tx(0.32, 2.52, 0, 0, 0, -0.2, 1.0, 1.0, 0.42) },
          { geometry: applyTriplanarUVs(new THREE.ConeGeometry(0.56, 0.76, 12), 1.8), matrix: tx(0, 2.08, 0, Math.PI, 0, 0, 1.05, 1.0, 0.42) },
        ],
        castShadow: true,
      },
      {
        material: roofIcingMat,
        parts: [
          { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.48, 0.055, 6, 18), 2.0), matrix: tx(0, 2.38, 0, 0, 0, 0, 1.0, 0.95, 0.6) },
          ...lollyBowParts,
        ],
      },
    ],
    tintPalette: lollyPalette,
  };
  const lollyVar2 = {
    layers: [
      { material: stickMat, parts: lollyStickParts, castShadow: true },
      {
        material: makeSculptMat(0xffffff, 'candy_sugar', 0.18, 0.08, 0.02),
        parts: [
          { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.76, 0.76, 0.26, 16), 1.5), matrix: tx(0, 2.42, 0, Math.PI / 2, 0, 0) },
          { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.46, 0.08, 6, 16), 2.0), matrix: tx(0, 2.42, 0.12) },
          { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.46, 0.08, 6, 16), 2.0), matrix: tx(0, 2.42, -0.12) },
        ],
        castShadow: true,
      },
      {
        material: goldCandyMat,
        parts: [
          { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.76, 0.065, 6, 20), 2.0), matrix: tx(0, 2.42, 0) },
          { geometry: applyTriplanarUVs(new THREE.OctahedronGeometry(0.20, 0), 2.0), matrix: tx(0, 2.42, 0.18) },
          { geometry: applyTriplanarUVs(new THREE.OctahedronGeometry(0.20, 0), 2.0), matrix: tx(0, 2.42, -0.18) },
        ],
      },
    ],
    tintPalette: lollyPalette,
  };
  instantiateDecorVariants([lollyVar0, lollyVar1, lollyVar2], lollies, group, disposables, shadowsEnabled);

  // 2b. Multi-Species Sculpted Cotton-Candy Trees (curved caramel/biscuit Y-branched trunks + layered clouds — ZERO emissive glow!)
  const cottonTrees = slots.cotton_trees ?? [];
  if (cottonTrees.length > 0) {
    const cottonPalette = [0xf472b6, 0x67e8f9, 0xd8b4fe, 0xfde047, 0x86efac];
    const cottonFoliageMat = makeSculptMat(0xffffff, 'candy_sugar', 0.40, 0.02, 0.022);
    const trunkCreamMat = makeSculptMat(0xf5d7a3, 'wood_crate', 0.62, 0.02, 0.022);

    const treeVar0 = {
      layers: [
        {
          material: trunkCreamMat,
          parts: [
            {
              geometry: makeTaperedTubeGeo(
                [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.08, 0.9, 0.04), new THREE.Vector3(-0.04, 1.85, -0.04), new THREE.Vector3(0, 2.45, 0)],
                0.26, 0.14, 10, 8, 0.05, 11
              ),
            },
            {
              geometry: makeTaperedTubeGeo(
                [new THREE.Vector3(0.01, 1.55, 0), new THREE.Vector3(0.36, 2.05, 0.24), new THREE.Vector3(0.56, 2.45, 0.36)],
                0.11, 0.06, 7, 6
              ),
            },
            {
              geometry: makeTaperedTubeGeo(
                [new THREE.Vector3(-0.01, 1.65, 0), new THREE.Vector3(-0.34, 2.15, -0.22), new THREE.Vector3(-0.54, 2.52, -0.34)],
                0.10, 0.055, 7, 6
              ),
            },
          ],
          castShadow: true,
        },
        {
          material: cottonFoliageMat,
          parts: [
            { geometry: applyTriplanarUVs(new THREE.DodecahedronGeometry(0.92, 1), 1.4), matrix: tx(0, 2.90, 0, 0.2, 0.4, 0, 1.16, 0.92, 1.14) },
            { geometry: applyTriplanarUVs(new THREE.DodecahedronGeometry(0.68, 1), 1.4), matrix: tx(0.58, 2.58, 0.36, 0, 1.1, 0, 1.06, 0.88, 1.04) },
            { geometry: applyTriplanarUVs(new THREE.DodecahedronGeometry(0.66, 1), 1.4), matrix: tx(-0.55, 2.62, -0.32, 0, 2.2, 0, 1.05, 0.88, 1.04) },
            { geometry: applyTriplanarUVs(new THREE.DodecahedronGeometry(0.56, 1), 1.4), matrix: tx(0.06, 3.55, -0.10, 0.1, 0.7, 0, 1.02, 0.88, 1.0) },
          ],
          castShadow: true,
        },
        {
          material: cherryMat,
          parts: [
            { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.11, 8, 6), 1.8), matrix: tx(0.62, 3.05, 0.42) },
            { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.11, 8, 6), 1.8), matrix: tx(-0.54, 3.12, 0.28) },
            { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.12, 8, 6), 1.8), matrix: tx(0.04, 4.00, -0.06) },
          ],
        },
      ],
      tintPalette: cottonPalette,
    };

    // Variant 1: Tall twin-tuft spun-sugar birch with sweeping double tier
    const treeVar1 = {
      layers: [
        {
          material: gingerMat,
          parts: [
            {
              geometry: makeTaperedTubeGeo(
                [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.10, 1.0, 0.06), new THREE.Vector3(0.06, 2.1, -0.04), new THREE.Vector3(0.02, 2.95, 0)],
                0.24, 0.12, 10, 8, 0.05, 17
              ),
            },
            {
              geometry: makeTaperedTubeGeo(
                [new THREE.Vector3(-0.02, 1.75, 0.02), new THREE.Vector3(-0.42, 2.2, 0.30), new THREE.Vector3(-0.62, 2.55, 0.42)],
                0.10, 0.055, 7, 6
              ),
            },
          ],
          castShadow: true,
        },
        {
          material: cottonFoliageMat,
          parts: [
            { geometry: applyTriplanarUVs(new THREE.DodecahedronGeometry(0.84, 1), 1.4), matrix: tx(0.05, 3.25, 0, 0.15, 0.9, 0.1, 1.12, 0.96, 1.08) },
            { geometry: applyTriplanarUVs(new THREE.DodecahedronGeometry(0.64, 1), 1.4), matrix: tx(-0.62, 2.66, 0.38, 0.2, 1.8, 0, 1.04, 0.88, 1.02) },
            { geometry: applyTriplanarUVs(new THREE.DodecahedronGeometry(0.58, 1), 1.4), matrix: tx(0.56, 2.90, -0.34, 0.1, 0.4, 0, 1.02, 0.86, 1.02) },
            { geometry: applyTriplanarUVs(new THREE.DodecahedronGeometry(0.48, 1), 1.4), matrix: tx(-0.08, 3.92, 0.06, 0.1, 1.2, 0, 0.96, 0.84, 0.96) },
          ],
          castShadow: true,
        },
        {
          material: roofIcingMat,
          parts: [
            { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.32, 0.09, 6, 12), 1.8), matrix: tx(0, 0.08, 0, Math.PI / 2, 0, 0) },
          ],
        },
        {
          material: goldCandyMat,
          parts: [
            { geometry: applyTriplanarUVs(new THREE.OctahedronGeometry(0.14, 0), 2.0), matrix: tx(0.46, 3.38, 0.28, 0.3, 0.5, 0) },
            { geometry: applyTriplanarUVs(new THREE.OctahedronGeometry(0.14, 0), 2.0), matrix: tx(-0.66, 3.04, 0.36, 0.2, 1.1, 0) },
          ],
        },
      ],
      tintPalette: cottonPalette,
    };

    // Variant 2: Wide festive meringue-umbrella canopy with twisted caramel trunk
    const treeVar2 = {
      layers: [
        {
          material: chocoMat,
          parts: [
            {
              geometry: makeTaperedTubeGeo(
                [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.12, 0.85, -0.06), new THREE.Vector3(-0.06, 1.75, 0.08), new THREE.Vector3(0, 2.35, 0)],
                0.28, 0.15, 10, 8, 0.06, 23
              ),
            },
            {
              geometry: makeTaperedTubeGeo(
                [new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(0.46, 1.98, -0.20), new THREE.Vector3(0.68, 2.28, -0.28)],
                0.10, 0.05, 7, 6
              ),
            },
            {
              geometry: makeTaperedTubeGeo(
                [new THREE.Vector3(0, 1.52, 0), new THREE.Vector3(-0.44, 2.0, 0.22), new THREE.Vector3(-0.66, 2.32, 0.30)],
                0.10, 0.05, 7, 6
              ),
            },
          ],
          castShadow: true,
        },
        {
          material: cottonFoliageMat,
          parts: [
            { geometry: applyTriplanarUVs(new THREE.DodecahedronGeometry(0.95, 1), 1.4), matrix: tx(0, 2.74, 0, 0.1, 0.8, 0, 1.32, 0.78, 1.24) },
            { geometry: applyTriplanarUVs(new THREE.DodecahedronGeometry(0.66, 1), 1.4), matrix: tx(0.72, 2.42, -0.26, 0, 0.2, 0, 1.05, 0.78, 1.05) },
            { geometry: applyTriplanarUVs(new THREE.DodecahedronGeometry(0.64, 1), 1.4), matrix: tx(-0.70, 2.46, 0.28, 0, 1.5, 0, 1.05, 0.78, 1.05) },
            { geometry: applyTriplanarUVs(new THREE.DodecahedronGeometry(0.58, 1), 1.4), matrix: tx(0.08, 2.55, 0.62, 0, 2.1, 0, 1.0, 0.76, 1.0) },
            { geometry: applyTriplanarUVs(new THREE.DodecahedronGeometry(0.52, 1), 1.4), matrix: tx(-0.04, 3.26, -0.04, 0, 0.6, 0, 1.04, 0.80, 1.04) },
          ],
          castShadow: true,
        },
        {
          material: mintLeafMat,
          parts: [
            { geometry: makeSculptedLeafGeo(0.40, 0.18, 0.24, 0.20, 4, 5), matrix: tx(0.24, 0.14, 0.22, -0.45, 0.4, 0) },
            { geometry: makeSculptedLeafGeo(0.36, 0.16, 0.24, -0.18, 4, 5), matrix: tx(-0.24, 0.14, -0.20, -0.45, -2.5, 0) },
          ],
        },
      ],
      tintPalette: cottonPalette,
    };

    instantiateDecorVariants([treeVar0, treeVar1, treeVar2], cottonTrees, group, disposables, shadowsEnabled);
  }

  // 3. Crystallized Sugar Rocks & Caramel Outcrops (`candy_rocks`)
  const candyRocks = slots.candy_rocks ?? [];
  if (candyRocks.length > 0) {
    const rockPalette = [0xf9a8d4, 0x67e8f9, 0xfde047, 0xd8b4fe, 0xfbbf24];
    const crystalSugarMat = makeSculptMat(0xffffff, 'candy_sugar', 0.14, 0.12, 0.015);
    const rockVar0 = {
      layers: [
        {
          material: biscuitMat,
          parts: [
            { geometry: makeFracturedRockGeo(0.74, 3.2, 0.65, 9), matrix: tx(0, 0.34, 0, 0.1, 0.4, 0, 1.25, 0.72, 1.1) },
          ],
          castShadow: true,
        },
        {
          material: crystalSugarMat,
          parts: [
            { geometry: makeCrystalShardGeo(0.34, 1.38, 6), matrix: tx(0.06, 0.48, 0.04, 0.08, 0.2, -0.14) },
            { geometry: makeCrystalShardGeo(0.24, 0.96, 6), matrix: tx(-0.34, 0.40, 0.22, 0.24, 0.8, 0.30) },
            { geometry: makeCrystalShardGeo(0.22, 0.88, 5), matrix: tx(0.38, 0.38, -0.18, -0.22, -0.6, -0.26) },
          ],
          castShadow: true,
        },
      ],
      tintPalette: rockPalette,
    };
    const rockVar1 = {
      layers: [
        {
          material: chocoMat,
          parts: [
            { geometry: makeFracturedRockGeo(0.68, 5.1, 0.58, 15), matrix: tx(0, 0.30, 0, 0, 1.1, 0.08, 1.18, 0.68, 1.18) },
          ],
          castShadow: true,
        },
        {
          material: crystalSugarMat,
          parts: [
            { geometry: makeCrystalShardGeo(0.30, 1.18, 6), matrix: tx(-0.14, 0.44, -0.06, -0.14, 0.4, 0.20) },
            { geometry: makeCrystalShardGeo(0.26, 1.02, 6), matrix: tx(0.26, 0.42, 0.16, 0.18, -0.5, -0.24) },
          ],
          castShadow: true,
        },
        {
          material: roofIcingMat,
          parts: [
            { geometry: makeFracturedRockGeo(0.42, 2.2, 0.45, 31), matrix: tx(0.18, 0.50, -0.26, 0, 0.5, 0, 1.1, 0.48, 0.95) },
          ],
        },
      ],
      tintPalette: rockPalette,
    };
    instantiateDecorVariants([rockVar0, rockVar1], candyRocks, group, disposables, shadowsEnabled);
  }

  // 4. Pastel Marshmallow Mushrooms & Meringue Rosette Shrubs (`marshmallow_shrooms`)
  const shrooms = slots.marshmallow_shrooms ?? [];
  if (shrooms.length > 0) {
    const shroomPalette = [0xf472b6, 0xfacc15, 0x38bdf8, 0xc084fc, 0x4ade80];
    const stemMat = makeSculptMat(0xfffbeb, 'candy_sugar', 0.48, 0.02, 0.015);
    const capMat = makeSculptMat(0xffffff, 'candy_sugar', 0.26, 0.04, 0.02);
    const shroomVar0 = {
      layers: [
        {
          material: stemMat,
          parts: [
            {
              geometry: applyTriplanarUVs(makeLatheHullGeo([[0.18, 0], [0.14, 0.25], [0.13, 0.48], [0.09, 0.58]], 10), 1.6),
              matrix: tx(0, 0, 0),
            },
            {
              geometry: applyTriplanarUVs(makeLatheHullGeo([[0.11, 0], [0.09, 0.22], [0.07, 0.36]], 8), 1.6),
              matrix: tx(0.32, 0, 0.18, 0.08, 0, -0.12),
            },
          ],
          castShadow: true,
        },
        {
          material: capMat,
          parts: [
            {
              geometry: applyTriplanarUVs(makeLatheHullGeo([[0.01, 0.34], [0.46, 0.12], [0.48, 0.04], [0.18, 0]], 14), 1.6),
              matrix: tx(0, 0.50, 0),
            },
            {
              geometry: applyTriplanarUVs(makeLatheHullGeo([[0.01, 0.24], [0.30, 0.08], [0.31, 0.02], [0.12, 0]], 12), 1.6),
              matrix: tx(0.34, 0.32, 0.18, 0.08, 0, -0.12),
            },
          ],
          castShadow: true,
        },
        {
          material: roofIcingMat,
          parts: [
            { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.075, 7, 5), 2.0), matrix: tx(0.18, 0.72, 0.14) },
            { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.075, 7, 5), 2.0), matrix: tx(-0.20, 0.68, 0.10) },
            { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.065, 7, 5), 2.0), matrix: tx(0.04, 0.78, -0.18) },
          ],
        },
      ],
      tintPalette: shroomPalette,
    };
    const shroomVar1 = {
      layers: [
        {
          material: capMat,
          parts: [
            { geometry: applyTriplanarUVs(new THREE.DodecahedronGeometry(0.38, 1), 1.6), matrix: tx(0, 0.24, 0, 0.2, 0.4, 0, 1.15, 0.75, 1.15) },
            { geometry: applyTriplanarUVs(new THREE.DodecahedronGeometry(0.24, 1), 1.6), matrix: tx(0.28, 0.16, 0.18, 0, 1.1, 0, 1.0, 0.72, 1.0) },
            { geometry: applyTriplanarUVs(new THREE.DodecahedronGeometry(0.22, 1), 1.6), matrix: tx(-0.26, 0.16, -0.16, 0, 2.0, 0, 1.0, 0.72, 1.0) },
          ],
          castShadow: true,
        },
        {
          material: mintLeafMat,
          parts: [
            { geometry: makeSculptedLeafGeo(0.32, 0.15, 0.20, 0.16, 4, 5), matrix: tx(0.26, 0.10, -0.18, -0.45, 0.9, 0) },
            { geometry: makeSculptedLeafGeo(0.28, 0.14, 0.20, -0.16, 4, 5), matrix: tx(-0.28, 0.10, 0.18, -0.45, -2.0, 0) },
          ],
        },
      ],
      tintPalette: shroomPalette,
    };
    instantiateDecorVariants([shroomVar0, shroomVar1], shrooms, group, disposables, shadowsEnabled);
  }

  // 5. Detailed 3D Candy Flowers & Sugar-Frosting Roses (`candy_flowers`)
  const flowers = slots.candy_flowers ?? [];
  if (flowers.length > 0) {
    const flowerPalette = [0xf43f5e, 0xfacc15, 0x38bdf8, 0xc084fc, 0xfb7185];
    const petalMat = makeSculptMat(0xffffff, 'candy_sugar', 0.28, 0.04, 0.015, undefined, 0, {
      side: THREE.DoubleSide,
    });
    const flVar0: DecorBlueprint = {
      layers: [
        {
          material: mintLeafMat,
          parts: [
            {
              geometry: makeTaperedTubeGeo([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.03, 0.20, 0.01), new THREE.Vector3(0, 0.36, 0)], 0.032, 0.020, 5, 5),
            },
            { geometry: makeSculptedLeafGeo(0.22, 0.10, 0.16, 0.14, 3, 4), matrix: tx(0.04, 0.12, 0.02, -0.5, 0.4, 0) },
            { geometry: makeSculptedLeafGeo(0.20, 0.09, 0.16, -0.14, 3, 4), matrix: tx(-0.04, 0.10, -0.02, -0.5, -2.6, 0) },
          ],
        },
        {
          material: petalMat,
          parts: [0, 1, 2, 3, 4].map((k) => {
            const ang = (k / 5) * Math.PI * 2;
            return {
              geometry: makeSculptedLeafGeo(0.20, 0.13, 0.14, 0.12, 3, 4),
              matrix: tx(Math.sin(ang) * 0.06, 0.36, Math.cos(ang) * 0.06, -0.28, ang, 0),
            };
          }),
        },
        {
          material: goldCandyMat,
          parts: [{ geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.075, 8, 6), 2.0), matrix: tx(0, 0.39, 0, 0, 0, 0, 1.0, 0.65, 1.0) }],
        },
      ],
      tintPalette: flowerPalette,
    };
    const flVar1: DecorBlueprint = {
      layers: [
        {
          material: mintLeafMat,
          parts: [
            {
              geometry: makeTaperedTubeGeo([new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.03, 0.18, 0.02), new THREE.Vector3(0, 0.32, 0)], 0.030, 0.018, 5, 5),
            },
            { geometry: makeSculptedLeafGeo(0.20, 0.09, 0.15, 0.12, 3, 4), matrix: tx(0.03, 0.09, 0, -0.45, 0.9, 0) },
          ],
        },
        {
          material: petalMat,
          parts: [
            { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.11, 0.048, 6, 10), 2.0), matrix: tx(0, 0.34, 0, Math.PI / 2, 0, 0) },
            { geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.075, 8, 6), 2.0), matrix: tx(0, 0.38, 0) },
          ],
        },
        {
          material: roofIcingMat,
          parts: [{ geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.048, 6, 5), 2.0), matrix: tx(0, 0.42, 0) }],
        },
      ],
      tintPalette: flowerPalette,
    };
    instantiateDecorVariants([flVar0, flVar1], flowers, group, disposables, shadowsEnabled);
  }

  // 6. Sugared Faceted Gumdrops & Curved Sprinkles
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
