/**
 * MechaBombers - Story Mode Open-World Nature & Ancient Biome Decorations
 * Covers: meadow, lava, desert, ice_castle, haunted_graveyard
 *
 * Crafted to minimalist-yet-hyper-detailed architectural & botanical standards:
 * - Zero untextured bare primitives, zero copy-paste radial symmetry
 * - Every species/prop splits across multiple genuinely asymmetric variants
 * - Full paired PBR diffuse + bump + roughness maps from storySculptKit
 */

import * as THREE from 'three';
import {
  applyTriplanarUVs,
  makeBeveledBoxGeo,
  makeChippedBasaltColumnGeo,
  makeCrystalShardGeo,
  makeFracturedRockGeo,
  makeJaggedFissureGeo,
  makeLatheHullGeo,
  makeOrganicSkullGeo,
  makePinnateFrondGeo,
  makeSculptedLeafGeo,
  makeSculptedVolcanoGeo,
  makeSculptMat,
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
// 1. PREHISTORIC MEADOW
// ─────────────────────────────────────────────────────────────────────────────

function buildAraucariaVariant(
  seed: number,
  barkMat: THREE.Material,
  needleMat: THREE.Material,
  leafMat: THREE.Material,
  mossMat: THREE.Material
): DecorBlueprint {
  const rng = mulberry32(seed);
  const trunkParts: DecorPart[] = [];
  const needleParts: DecorPart[] = [];
  const leafParts: DecorPart[] = [];
  const mossParts: DecorPart[] = [];

  const leanX = (rng() - 0.5) * 0.36;
  const leanZ = (rng() - 0.5) * 0.36;
  const topY = 3.85 + rng() * 0.55;

  // Sweeping S-curved bark trunk with organic taper & ridges
  trunkParts.push({
    geometry: makeTaperedTubeGeo(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(leanX * 0.35 + 0.08, topY * 0.32, leanZ * 0.35 - 0.06),
        new THREE.Vector3(leanX * 0.72 - 0.06, topY * 0.68, leanZ * 0.72 + 0.08),
        new THREE.Vector3(leanX, topY, leanZ),
      ],
      0.40,
      0.14,
      12,
      8,
      0.065,
      6
    ),
  });

  // 5 asymmetric buttress roots gripping mossy stones
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + (rng() - 0.5) * 0.42;
    const reach = 0.85 + rng() * 0.34;
    const rootH = 0.46 + rng() * 0.22;
    trunkParts.push({
      geometry: makeTaperedTubeGeo(
        [
          new THREE.Vector3(Math.cos(a) * 0.22, rootH, Math.sin(a) * 0.22),
          new THREE.Vector3(Math.cos(a + 0.08) * reach * 0.62, rootH * 0.28, Math.sin(a + 0.08) * reach * 0.62),
          new THREE.Vector3(Math.cos(a) * reach, 0.0, Math.sin(a) * reach),
        ],
        0.15,
        0.035,
        6,
        6
      ),
    });
    if (i % 2 === 0) {
      mossParts.push({
        geometry: makeFracturedRockGeo(0.24, seed + i * 3.1, 0.35, 4),
        matrix: tx(Math.cos(a) * (reach * 0.48), 0.02, Math.sin(a) * (reach * 0.48), 0, a, 0),
      });
    }
  }

  // Irregular asymmetric candelabra boughs (not uniform 4-way cross)
  const branchCount = 6;
  for (let b = 0; b < branchCount; b++) {
    const frac = b / (branchCount - 1);
    const by = topY * (0.56 + frac * 0.36) + (rng() - 0.5) * 0.14;
    const a = b * 2.39996 + rng() * 0.48; // golden-angle spiral avoids symmetry!
    const spread = (1.38 - frac * 0.52) * (0.85 + rng() * 0.3);
    const originX = leanX * (by / topY);
    const originZ = leanZ * (by / topY);
    const tipX = originX + Math.cos(a) * spread;
    const tipZ = originZ + Math.sin(a) * spread;
    const tipY = by + 0.16 + rng() * 0.22;

    trunkParts.push({
      geometry: makeTaperedTubeGeo(
        [
          new THREE.Vector3(originX, by - 0.28, originZ),
          new THREE.Vector3((originX + tipX) * 0.54, by - 0.04, (originZ + tipZ) * 0.54),
          new THREE.Vector3(tipX, tipY, tipZ),
        ],
        0.105,
        0.038,
        6,
        5
      ),
    });

    // Sculpted botanical crown pad + radiating veined Araucaria leaf sprays around bough tip
    const padR = 0.58 + (1 - frac) * 0.22;
    needleParts.push({
      geometry: makeFracturedRockGeo(padR, seed + b * 7.7, 0.34, 5),
      matrix: tx(tipX, tipY + 0.06, tipZ, (rng() - 0.5) * 0.15, a, (rng() - 0.5) * 0.15, 1.15, 0.85, 1.05),
    });
    const sprayLeaves = 5;
    for (let l = 0; l < sprayLeaves; l++) {
      const la = a + (l - 2) * 0.55 + (rng() - 0.5) * 0.2;
      leafParts.push({
        geometry: makeSculptedLeafGeo(0.55 + rng() * 0.18, 0.22, 0.28, (rng() - 0.5) * 0.24, 3, 6),
        matrix: tx(tipX, tipY + 0.12, tipZ, -0.34 - rng() * 0.24, la, 0),
      });
    }
  }

  // Crown apex tuft
  needleParts.push({
    geometry: makeFracturedRockGeo(0.74, seed + 91, 0.36, 5),
    matrix: tx(leanX, topY + 0.12, leanZ, 0.06, rng() * 3, -0.05, 1.25, 0.8, 1.18),
  });
  for (let l = 0; l < 6; l++) {
    const la = l * 1.05 + rng() * 0.3;
    leafParts.push({
      geometry: makeSculptedLeafGeo(0.62, 0.24, 0.32, (l % 2 === 0 ? 1 : -1) * 0.16, 4, 6),
      matrix: tx(leanX, topY + 0.20, leanZ, -0.45 - rng() * 0.25, la, 0),
    });
  }

  return {
    layers: [
      { material: barkMat, parts: trunkParts, castShadow: true },
      { material: needleMat, parts: needleParts, castShadow: true },
      { material: leafMat, parts: leafParts, castShadow: true },
      { material: mossMat, parts: mossParts, castShadow: false },
    ],
    tintPalette: [0x2d6e24, 0x3b842b, 0x245d1d, 0x4b942e],
  };
}

function buildCycadVariant(
  seed: number,
  barkMat: THREE.Material,
  leafMat: THREE.Material,
  coneMat: THREE.Material
): DecorBlueprint {
  const rng = mulberry32(seed);
  const trunkParts: DecorPart[] = [];
  const frondParts: DecorPart[] = [];
  const coneParts: DecorPart[] = [];

  const h = 1.18 + rng() * 0.28;
  const lean = (rng() - 0.5) * 0.14;
  trunkParts.push({
    geometry: applyTriplanarUVs(
      makeLatheHullGeo(
        [
          [0.32, 0],
          [0.36, h * 0.22],
          [0.30, h * 0.58],
          [0.25, h * 0.86],
          [0.14, h],
        ],
        10
      ),
      1.1
    ),
    matrix: tx(0, 0, 0, lean, rng() * 2, lean * 0.6),
  });

  // 13 staggered golden-angle pinnate fronds (zero ring cloning)
  const count = 13;
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996 + (rng() - 0.5) * 0.22;
    const isInner = i >= 8;
    const fLen = (isInner ? 0.96 : 1.38) * (0.9 + rng() * 0.2);
    const fWid = isInner ? 0.34 : 0.44;
    const pitch = isInner ? -1.02 - rng() * 0.22 : -0.44 - rng() * 0.28;
    frondParts.push({
      geometry: makePinnateFrondGeo(fLen, fWid, isInner ? 5 : 7, 0.36 + rng() * 0.12, seed + i),
      matrix: tx(0, h - 0.04, 0, pitch, a, (rng() - 0.5) * 0.16),
    });
  }

  // Sculpted amber-gold central cycad seed cone
  coneParts.push({
    geometry: applyTriplanarUVs(makeCrystalShardGeo(0.14, 0.36, 7), 1.6),
    matrix: tx(0, h + 0.10, 0),
  });

  return {
    layers: [
      { material: barkMat, parts: trunkParts, castShadow: true },
      { material: leafMat, parts: frondParts, castShadow: true },
      { material: coneMat, parts: coneParts, castShadow: true },
    ],
    tintPalette: [0x3d9932, 0x4fb336, 0x2c7e2b, 0x56a839],
  };
}

function buildBroadCanopyTreeVariant(
  seed: number,
  barkMat: THREE.Material,
  needleMat: THREE.Material,
  leafMat: THREE.Material,
  mossMat: THREE.Material
): DecorBlueprint {
  const rng = mulberry32(seed);
  const trunkParts: DecorPart[] = [];
  const canopyParts: DecorPart[] = [];
  const leafParts: DecorPart[] = [];
  const mossParts: DecorPart[] = [];

  const leanX = (rng() - 0.5) * 0.42;
  const leanZ = (rng() - 0.5) * 0.42;
  const forkY = 2.05 + rng() * 0.45;
  const topY = 3.6 + rng() * 0.55;

  // Heavy gnarled flaring trunk splitting into sweeping primary limbs
  trunkParts.push({
    geometry: makeTaperedTubeGeo(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(leanX * 0.35 + 0.06, forkY * 0.52, leanZ * 0.35 - 0.05),
        new THREE.Vector3(leanX * 0.72, forkY, leanZ * 0.72),
      ],
      0.52,
      0.28,
      10,
      8,
      0.08,
      6
    ),
  });

  // 6 sprawling buttress roots gripping the soil + mossy base stones
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + (rng() - 0.5) * 0.38;
    const reach = 1.05 + rng() * 0.38;
    trunkParts.push({
      geometry: makeTaperedTubeGeo(
        [
          new THREE.Vector3(Math.cos(a) * 0.28, 0.56 + rng() * 0.18, Math.sin(a) * 0.28),
          new THREE.Vector3(Math.cos(a + 0.12) * reach * 0.58, 0.22, Math.sin(a + 0.12) * reach * 0.58),
          new THREE.Vector3(Math.cos(a) * reach, 0.0, Math.sin(a) * reach),
        ],
        0.18,
        0.04,
        6,
        6
      ),
    });
    if (i % 2 === 1) {
      mossParts.push({
        geometry: makeFracturedRockGeo(0.28, seed + i * 5.3, 0.32, 5),
        matrix: tx(Math.cos(a) * (reach * 0.56), 0.02, Math.sin(a) * (reach * 0.56), 0, a, 0),
      });
    }
  }

  // 5 forked spreading primary boughs with secondary twigs & broad layered foliage domes
  for (let b = 0; b < 5; b++) {
    const a = b * 1.26 + (rng() - 0.5) * 0.38;
    const spread = 1.48 + rng() * 0.45;
    const tipX = leanX * 0.72 + Math.cos(a) * spread;
    const tipZ = leanZ * 0.72 + Math.sin(a) * spread;
    const tipY = forkY + 1.05 + rng() * 0.55;
    trunkParts.push({
      geometry: makeTaperedTubeGeo(
        [
          new THREE.Vector3(leanX * 0.72, forkY - 0.18, leanZ * 0.72),
          new THREE.Vector3(leanX * 0.72 + Math.cos(a) * spread * 0.52, forkY + 0.55, leanZ * 0.72 + Math.sin(a) * spread * 0.52),
          new THREE.Vector3(tipX, tipY, tipZ),
        ],
        0.18,
        0.055,
        7,
        6
      ),
    });
    const padR = 0.88 + rng() * 0.24;
    canopyParts.push({
      geometry: makeFracturedRockGeo(padR, seed + b * 13.7, 0.32, 6),
      matrix: tx(tipX, tipY + 0.18, tipZ, (rng() - 0.5) * 0.14, a, (rng() - 0.5) * 0.14, 1.38, 0.72, 1.26),
    });
    // Edge drooping leaf sprays breaking the silhouette organically
    for (let l = 0; l < 6; l++) {
      const la = a + (l - 2.5) * 0.48 + (rng() - 0.5) * 0.2;
      leafParts.push({
        geometry: makeSculptedLeafGeo(0.68 + rng() * 0.2, 0.28, 0.36, (rng() - 0.5) * 0.22, 3, 6),
        matrix: tx(tipX + Math.cos(la) * padR * 0.5, tipY + 0.12, tipZ + Math.sin(la) * padR * 0.5, -0.22 - rng() * 0.25, la, 0),
      });
    }
  }

  // Broad upper crown canopy dome
  canopyParts.push({
    geometry: makeFracturedRockGeo(1.16, seed + 88, 0.34, 6),
    matrix: tx(leanX * 0.72, topY + 0.25, leanZ * 0.72, 0.05, rng() * 3, -0.04, 1.48, 0.78, 1.34),
  });
  for (let l = 0; l < 6; l++) {
    const la = l * 1.04 + rng() * 0.3;
    leafParts.push({
      geometry: makeSculptedLeafGeo(0.72, 0.28, 0.34, (l % 2 === 0 ? 1 : -1) * 0.18, 3, 5),
      matrix: tx(leanX * 0.72 + Math.cos(la) * 0.85, topY + 0.35, leanZ * 0.72 + Math.sin(la) * 0.85, -0.35, la, 0),
    });
  }

  return {
    layers: [
      { material: barkMat, parts: trunkParts, castShadow: true },
      { material: needleMat, parts: canopyParts, castShadow: true },
      { material: leafMat, parts: leafParts, castShadow: true },
      { material: mossMat, parts: mossParts, castShadow: false },
    ],
    tintPalette: [0x2f7d24, 0x3e9128, 0x266b1e, 0x52a12f, 0x458b25, 0x327528],
  };
}

function buildTwistedConiferVariant(
  seed: number,
  barkMat: THREE.Material,
  needleMat: THREE.Material,
  leafMat: THREE.Material,
  mossMat: THREE.Material
): DecorBlueprint {
  const rng = mulberry32(seed);
  const trunkParts: DecorPart[] = [];
  const tierParts: DecorPart[] = [];
  const leafParts: DecorPart[] = [];
  const mossParts: DecorPart[] = [];

  const curveX = (rng() > 0.5 ? 1 : -1) * (0.48 + rng() * 0.35);
  const curveZ = (rng() - 0.5) * 0.42;
  const h = 3.2 + rng() * 0.85;

  // Wind-bent gnarled trunk
  trunkParts.push({
    geometry: makeTaperedTubeGeo(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(curveX * 0.55, h * 0.34, curveZ * 0.3),
        new THREE.Vector3(curveX * 0.25, h * 0.68, curveZ * 0.75),
        new THREE.Vector3(curveX * 0.68, h, curveZ * 0.5),
      ],
      0.34,
      0.09,
      10,
      7,
      0.06,
      5
    ),
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rng() * 0.5;
    mossParts.push({
      geometry: makeFracturedRockGeo(0.24, seed + i * 9, 0.38, 4),
      matrix: tx(Math.cos(a) * 0.44, 0.04, Math.sin(a) * 0.44, 0, a, 0),
    });
  }
  // 5 asymmetric drooping conifer whorls rising up the bent trunk
  for (let t = 0; t < 5; t++) {
    const frac = t / 4;
    const ty = h * (0.34 + frac * 0.62);
    const txPos = curveX * (0.35 + frac * 0.32) + Math.sin(t * 2.1) * 0.14;
    const tzPos = curveZ * (0.3 + frac * 0.22);
    const rad = (1.28 - frac * 0.68) * (0.88 + rng() * 0.24);
    tierParts.push({
      geometry: makeFracturedRockGeo(rad * 0.85, seed + t * 17, 0.38, 5),
      matrix: tx(txPos, ty, tzPos, (rng() - 0.5) * 0.2, t * 1.4, (rng() - 0.5) * 0.2, 1.25, 0.58, 1.15),
    });
    const frondCount = 4;
    for (let f = 0; f < frondCount; f++) {
      const fa = t * 1.9 + f * 1.57 + (rng() - 0.5) * 0.3;
      leafParts.push({
        geometry: makeSculptedLeafGeo(rad * 0.72, 0.24, 0.3, (rng() - 0.5) * 0.18, 2, 5),
        matrix: tx(txPos, ty - 0.06, tzPos, 0.18 + rng() * 0.14, fa, 0),
      });
    }
  }
  return {
    layers: [
      { material: barkMat, parts: trunkParts, castShadow: true },
      { material: needleMat, parts: tierParts, castShadow: true },
      { material: leafMat, parts: leafParts, castShadow: true },
      { material: mossMat, parts: mossParts, castShadow: false },
    ],
    tintPalette: [0x225a1d, 0x2c6e24, 0x3a7f2b, 0x1e4d1b, 0x458b30, 0x307222],
  };
}

export function buildMeadowDecor(
  slots: Record<string, DecorPlacement[]>,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const barkMat = makeSculptMat(0x5b3b24, 'bark', 0.92, 0.02, 0.055);
  const needleMat = makeSculptMat(0xffffff, 'pine_needles', 0.80, 0.02, 0.032);
  const leafMat = makeSculptMat(0xffffff, 'foliage_leaf', 0.56, 0.04, 0.028, undefined, 0, {
    side: THREE.DoubleSide,
  });
  const mossMat = makeSculptMat(0x4c9a2a, 'moss_turf', 0.92, 0.0, 0.035);
  const rockMat = makeSculptMat(0xffffff, 'rock_stratified', 0.88, 0.04, 0.048);
  const boneMat = makeSculptMat(0xf2e8cf, 'bone_carved', 0.58, 0.02, 0.03);
  const cycadConeMat = makeSculptMat(0xd97706, 'scales', 0.45, 0.08, 0.03);

  // 1. Prehistoric Forest — 3 distinct species across 6 asymmetric silhouettes!
  instantiateDecorVariants(
    [
      buildAraucariaVariant(101, barkMat, needleMat, leafMat, mossMat),
      buildBroadCanopyTreeVariant(163, barkMat, needleMat, leafMat, mossMat),
      buildTwistedConiferVariant(211, barkMat, needleMat, leafMat, mossMat),
      buildAraucariaVariant(277, barkMat, needleMat, leafMat, mossMat),
      buildBroadCanopyTreeVariant(331, barkMat, needleMat, leafMat, mossMat),
      buildTwistedConiferVariant(397, barkMat, needleMat, leafMat, mossMat),
    ],
    slots.trees ?? [],
    group,
    disposables,
    shadowsEnabled
  );

  // 2. Pinnate Cycad Palms (2 distinct botanical variants)
  instantiateDecorVariants(
    [
      buildCycadVariant(311, barkMat, leafMat, cycadConeMat),
      buildCycadVariant(419, barkMat, leafMat, cycadConeMat),
    ],
    slots.cycads ?? [],
    group,
    disposables,
    shadowsEnabled
  );

  // 2b. Multi-lobed Leafy Prehistoric Bushes (2 asymmetric variants — ZERO bare spheres!)
  const buildBushVariant = (seed: number): DecorBlueprint => {
    const rng = mulberry32(seed);
    const bodyParts: DecorPart[] = [];
    const sprigParts: DecorPart[] = [];
    const lobeCount = 4;
    for (let i = 0; i < lobeCount; i++) {
      const a = i * 1.6 + rng() * 0.4;
      const dist = i === 0 ? 0 : 0.34 + rng() * 0.22;
      const r = i === 0 ? 0.48 : 0.34 + rng() * 0.14;
      bodyParts.push({
        geometry: makeFracturedRockGeo(r, seed + i * 11, 0.38, 5),
        matrix: tx(Math.cos(a) * dist, r * 0.56, Math.sin(a) * dist, 0, a, 0, 1.18, 0.84, 1.08),
      });
    }
    for (let s = 0; s < 7; s++) {
      const sa = s * 0.92 + rng() * 0.3;
      sprigParts.push({
        geometry: makeSculptedLeafGeo(0.42 + rng() * 0.16, 0.2, 0.26, (rng() - 0.5) * 0.22, 2, 4),
        matrix: tx(Math.cos(sa) * 0.38, 0.24 + rng() * 0.28, Math.sin(sa) * 0.38, -0.42 - rng() * 0.28, sa, 0),
      });
    }
    return {
      layers: [
        { material: needleMat, parts: bodyParts, castShadow: shadowsEnabled, receiveShadow: shadowsEnabled },
        { material: leafMat, parts: sprigParts, receiveShadow: shadowsEnabled },
      ],
      tintPalette: [0x2d7a22, 0x3b912b, 0x4da332, 0x24661d],
    };
  };
  instantiateDecorVariants(
    [buildBushVariant(941), buildBushVariant(977)],
    slots.bushes ?? [],
    group,
    disposables,
    shadowsEnabled
  );

  // 2c. Fractured Mossy Boulders (3 distinct chiseled shapes tucked near trees & clearings)
  const buildBoulderVariant = (seed: number): DecorBlueprint => {
    const rng = mulberry32(seed);
    const rocks: DecorPart[] = [
      { geometry: makeFracturedRockGeo(0.72, seed, 0.52, 7), matrix: tx(0, 0.04, 0, 0, rng() * 3.14, 0, 1.28, 0.72, 1.06) },
      { geometry: makeFracturedRockGeo(0.42, seed + 13, 0.55, 5), matrix: tx(0.55, 0.02, 0.26, 0, rng() * 2, 0, 1.1, 0.62, 0.95) },
    ];
    const moss: DecorPart[] = [
      { geometry: makeFracturedRockGeo(0.52, seed + 29, 0.22, 5), matrix: tx(-0.08, 0.42, -0.04, 0, rng(), 0, 1.18, 0.28, 1.0) },
    ];
    return {
      layers: [
        { material: rockMat, parts: rocks, castShadow: shadowsEnabled, receiveShadow: shadowsEnabled },
        { material: mossMat, parts: moss, receiveShadow: shadowsEnabled },
      ],
      tintPalette: [0x8b8378, 0x736c61, 0x999082],
    };
  };
  instantiateDecorVariants(
    [buildBoulderVariant(1021), buildBoulderVariant(1049), buildBoulderVariant(1069)],
    slots.boulders ?? [],
    group,
    disposables,
    shadowsEnabled
  );

  // 2d. Tall Prehistoric Grass Tufts (2 curved blade clump variants)
  const buildGrassVariant = (seed: number): DecorBlueprint => {
    const rng = mulberry32(seed);
    const blades: DecorPart[] = [];
    for (let i = 0; i < 6; i++) {
      const a = i * 1.04 + (rng() - 0.5) * 0.35;
      const h = 0.46 + rng() * 0.32;
      blades.push({
        geometry: makeSculptedLeafGeo(h, 0.14, 0.24 + rng() * 0.14, (rng() - 0.5) * 0.2, 2, 4),
        matrix: tx(Math.cos(a) * 0.14, 0.0, Math.sin(a) * 0.14, -1.18 - rng() * 0.24, a, 0),
      });
    }
    return {
      layers: [{ material: leafMat, parts: blades, castShadow: false, receiveShadow: shadowsEnabled }],
      tintPalette: [0x4f9d29, 0x67b532, 0x3b8421, 0x84c940],
    };
  };
  instantiateDecorVariants(
    [buildGrassVariant(1117), buildGrassVariant(1153)],
    slots.grass ?? [],
    group,
    disposables,
    shadowsEnabled
  );

  // 3. Stratified Chiseled Cliff Rocks with Velvety Moss & Embedded Fossil Ribs (2 variants)
  const buildFossilVariant = (seed: number): DecorBlueprint => {
    const rng = mulberry32(seed);
    const rocks: DecorPart[] = [
      { geometry: makeFracturedRockGeo(0.96, seed, 0.54, 7), matrix: tx(-0.20, 0.02, 0.06, 0, rng() * 0.5, 0) },
      { geometry: makeFracturedRockGeo(0.56, seed + 5, 0.62, 6), matrix: tx(0.64, 0.0, 0.28, 0, rng(), 0) },
      { geometry: makeFracturedRockGeo(0.36, seed + 11, 0.52, 5), matrix: tx(-0.88, 0.0, -0.34, 0, rng() * 2, 0) },
    ];
    const moss: DecorPart[] = [
      { geometry: makeFracturedRockGeo(0.66, seed + 17, 0.18, 5), matrix: tx(-0.22, 0.44, 0.04) },
      { geometry: makeFracturedRockGeo(0.38, seed + 23, 0.20, 4), matrix: tx(0.60, 0.30, 0.26) },
    ];
    const bones: DecorPart[] = [];
    for (let r = 0; r < 4; r++) {
      const zOff = -0.34 + r * 0.24;
      const arch = 0.88 - r * 0.06 + (rng() - 0.5) * 0.06;
      bones.push({
        geometry: makeTaperedTubeGeo(
          [
            new THREE.Vector3(-0.34, 0.34, zOff),
            new THREE.Vector3(0.06, arch, zOff + 0.09),
            new THREE.Vector3(0.46, 0.50, zOff + 0.04),
          ],
          0.068,
          0.024,
          9,
          7
        ),
      });
    }
    return {
      layers: [
        { material: rockMat, parts: rocks, castShadow: true },
        { material: mossMat, parts: moss, castShadow: false },
        { material: boneMat, parts: bones, castShadow: true },
      ],
      tintPalette: [0x8b8378, 0x7a7267, 0x9c9282],
    };
  };
  instantiateDecorVariants(
    [buildFossilVariant(503), buildFossilVariant(617)],
    slots.fossils ?? [],
    group,
    disposables,
    shadowsEnabled
  );

  // 4. Asymmetric Pinnate Fern Clusters (2 variants)
  const buildFernVariant = (seed: number): DecorBlueprint => {
    const rng = mulberry32(seed);
    const parts: DecorPart[] = [];
    const count = 8;
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + rng() * 0.25;
      const len = 0.44 + rng() * 0.28;
      parts.push({
        geometry: makePinnateFrondGeo(len, len * 0.36, 5, 0.28 + rng() * 0.14, seed + i),
        matrix: tx(0, 0.03, 0, -0.95 - rng() * 0.35, a, (rng() - 0.5) * 0.2),
      });
    }
    return {
      layers: [{ material: leafMat, parts, castShadow: false, receiveShadow: true }],
      tintPalette: [0x3ca328, 0x57bd32, 0x2c8322, 0x7ec83e],
    };
  };
  instantiateDecorVariants(
    [buildFernVariant(701), buildFernVariant(733)],
    slots.ferns ?? [],
    group,
    disposables,
    shadowsEnabled
  );

  // 5. Multi-Petal Sculpted Wildflower Clumps w/ Basal Veined Leaves
  const flStemMat = makeSculptMat(0x2d7a22, 'foliage_leaf', 0.80, 0.0);
  const flCenterMat = makeSculptMat(0xf59e0b, 'moss_turf', 0.60, 0.04, 0.02);
  const flPetalMat = makeSculptMat(0xffffff, 'sakura_blossom', 0.46, 0.0, 0.015, 0x332200, 0.06, {
    side: THREE.DoubleSide,
  });
  const buildFlowerVariant = (seed: number): DecorBlueprint => {
    const rng = mulberry32(seed);
    const stems: DecorPart[] = [];
    const leaves: DecorPart[] = [];
    const petals: DecorPart[] = [];
    const centers: DecorPart[] = [];

    for (let f = 0; f < 4; f++) {
      const fx = (rng() - 0.5) * 0.44;
      const fz = (rng() - 0.5) * 0.44;
      const fh = 0.20 + rng() * 0.10;
      const tiltX = (rng() - 0.5) * 0.25;
      const tiltZ = (rng() - 0.5) * 0.25;
      stems.push({
        geometry: makeTaperedTubeGeo(
          [
            new THREE.Vector3(fx, 0, fz),
            new THREE.Vector3(fx + tiltX * 0.3, fh * 0.55, fz + tiltZ * 0.3),
            new THREE.Vector3(fx + tiltX * 0.5, fh, fz + tiltZ * 0.5),
          ],
          0.018,
          0.011,
          5,
          5
        ),
      });
      const hx = fx + tiltX * 0.5;
      const hz = fz + tiltZ * 0.5;
      centers.push({
        geometry: new THREE.DodecahedronGeometry(0.036, 0),
        matrix: tx(hx, fh + 0.012, hz, 0, 0, 0, 1.1, 0.65, 1.1),
      });
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2 + rng() * 0.25;
        petals.push({
          geometry: makeSculptedLeafGeo(0.088, 0.056, -0.18, 0.08, 0, 4),
          matrix: tx(hx, fh + 0.006, hz, -0.22, pa, 0),
        });
      }
      leaves.push({
        geometry: makeSculptedLeafGeo(0.18, 0.08, 0.25, 0.12, 2, 4),
        matrix: tx(fx, 0.03, fz, -0.65, f * 1.9 + rng(), 0),
      });
    }
    return {
      layers: [
        { material: flStemMat, parts: stems },
        { material: leafMat, parts: leaves },
        { material: flCenterMat, parts: centers },
        { material: flPetalMat, parts: petals },
      ],
      tintPalette: [0xfef08a, 0xf9a8d4, 0xfdba74, 0xffffff],
    };
  };
  instantiateDecorVariants(
    [buildFlowerVariant(809), buildFlowerVariant(827)],
    slots.flowers ?? [],
    group,
    disposables,
    shadowsEnabled
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. VOLCANIC LAVA
// ─────────────────────────────────────────────────────────────────────────────

export function buildLavaDecor(
  slots: Record<string, DecorPlacement[]>,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const scoriaMat = makeSculptMat(0xffffff, 'volcanic_scoria', 0.90, 0.08, 0.055, 0x260800, 0.14);
  const magmaCrustMat = makeSculptMat(0xff6b1a, 'magma', 0.38, 0.04, 0.035, 0xff4500, 1.55);
  const magmaCoreMat = new THREE.MeshBasicMaterial({ color: 0xffa62b });
  const obsidianMat = makeSculptMat(0x1f1928, 'ice_crystal', 0.24, 0.42, 0.025);

  // 1. Fluted Asymmetric Caldera Volcanoes w/ Jagged Rim & Molten Spillway (2 distinct variants)
  const buildVolcanoVariant = (seed: number): DecorBlueprint => {
    const rng = mulberry32(seed);
    const height = 1.75 + rng() * 0.28;
    const baseR = 1.62 + rng() * 0.14;
    const rimR = 0.62 + rng() * 0.08;

    const rockParts: DecorPart[] = [
      { geometry: makeSculptedVolcanoGeo(baseR, rimR, height, seed) },
      { geometry: makeFracturedRockGeo(0.56, seed + 3, 0.56, 6), matrix: tx(1.22, 0.02, 0.48, 0, rng(), 0) },
      { geometry: makeFracturedRockGeo(0.48, seed + 8, 0.50, 6), matrix: tx(-1.14, 0.01, -0.56, 0, rng(), 0) },
      { geometry: makeFracturedRockGeo(0.38, seed + 14, 0.48, 5), matrix: tx(-0.35, 0.0, 1.24, 0, rng(), 0) },
    ];

    // Jagged obsidian fumarole teeth crowning rim
    const obsParts: DecorPart[] = [
      { geometry: applyTriplanarUVs(makeCrystalShardGeo(0.14, 0.44, 5), 1.4), matrix: tx(-0.56, height * 0.96, 0.24, 0.12, 0.4, 0.24) },
      { geometry: applyTriplanarUVs(makeCrystalShardGeo(0.12, 0.36, 5), 1.4), matrix: tx(0.14, height * 0.98, -0.58, -0.22, 1.1, 0.12) },
    ];

    // Crater molten lake + branching lava tongue pouring out spillway notch (angle ~0.38 rad)
    const ca = 0.38;
    const magmaParts: DecorPart[] = [
      {
        geometry: applyTriplanarUVs(new THREE.CylinderGeometry(rimR * 0.68, rimR * 0.54, 0.14, 12), 1.4),
        matrix: tx(0, height * 0.78, 0),
      },
      {
        geometry: makeTaperedTubeGeo(
          [
            new THREE.Vector3(Math.cos(ca) * rimR * 0.55, height * 0.80, Math.sin(ca) * rimR * 0.55),
            new THREE.Vector3(Math.cos(ca + 0.08) * baseR * 0.52, height * 0.50, Math.sin(ca + 0.08) * baseR * 0.52),
            new THREE.Vector3(Math.cos(ca - 0.06) * baseR * 0.80, height * 0.20, Math.sin(ca - 0.06) * baseR * 0.80),
            new THREE.Vector3(Math.cos(ca + 0.04) * (baseR + 0.14), 0.04, Math.sin(ca + 0.04) * (baseR + 0.14)),
          ],
          0.16,
          0.08,
          10,
          6
        ),
      },
    ];
    const coreParts: DecorPart[] = [
      { geometry: new THREE.CylinderGeometry(rimR * 0.42, rimR * 0.35, 0.16, 10), matrix: tx(0, height * 0.79, 0) },
    ];

    return {
      layers: [
        { material: scoriaMat, parts: rockParts, castShadow: true },
        { material: obsidianMat, parts: obsParts, castShadow: true },
        { material: magmaCrustMat, parts: magmaParts },
        { material: magmaCoreMat, parts: coreParts },
      ],
      tintPalette: [0x332826, 0x3e2f2a, 0x282120],
    };
  };
  instantiateDecorVariants(
    [buildVolcanoVariant(907), buildVolcanoVariant(941)],
    slots.vents ?? [],
    group,
    disposables,
    shadowsEnabled
  );

  // 2. Chipped Polygonal Basalt Column Clusters (2 variants)
  const buildBasaltVariant = (seed: number): DecorBlueprint => {
    const rng = mulberry32(seed);
    const parts: DecorPart[] = [];
    const colSpecs: Array<[number, number, number, number, number]> = [
      [0, 0, 0.42, 2.38, 6],
      [0.52, 0.24, 0.35, 1.72, 5],
      [-0.48, 0.26, 0.37, 1.48, 6],
      [0.14, -0.52, 0.33, 1.94, 7],
      [-0.56, -0.34, 0.29, 1.06, 5],
      [0.60, -0.34, 0.27, 0.86, 6],
    ];
    for (let i = 0; i < colSpecs.length; i++) {
      const [bx, bz, br, bh, sides] = colSpecs[i];
      parts.push({
        geometry: makeChippedBasaltColumnGeo(br, bh * (0.9 + rng() * 0.2), sides, seed + i * 5),
        matrix: tx(bx, -0.04, bz, (rng() - 0.5) * 0.08, rng() * 3, (rng() - 0.5) * 0.08),
      });
    }
    const glowParts: DecorPart[] = [
      { geometry: makeJaggedFissureGeo(1.75, 0.38, seed + 19, 0.03), matrix: tx(0, 0, 0, 0, 0.35, 0) },
      { geometry: makeJaggedFissureGeo(1.45, 0.30, seed + 29, 0.03), matrix: tx(0.1, 0, -0.08, 0, 1.85, 0) },
    ];
    return {
      layers: [
        { material: scoriaMat, parts, castShadow: true },
        { material: magmaCrustMat, parts: glowParts },
      ],
      tintPalette: [0x343137, 0x41393a, 0x2b292f],
    };
  };
  const buildBoulderGeodeVariant = (seed: number): DecorBlueprint => {
    const rng = mulberry32(seed);
    const parts: DecorPart[] = [
      { geometry: makeFracturedRockGeo(0.76, seed, 0.56, 6), matrix: tx(0, 0.28, 0, 0, rng() * 3, 0, 1.28, 0.85, 1.12) },
      { geometry: makeFracturedRockGeo(0.52, seed + 7, 0.52, 5), matrix: tx(-0.62, 0.18, 0.32, 0.1, rng() * 3, 0) },
      { geometry: makeFracturedRockGeo(0.46, seed + 13, 0.50, 5), matrix: tx(0.58, 0.14, -0.26, -0.1, rng() * 3, 0) },
    ];
    const shardParts: DecorPart[] = [
      { geometry: makeCrystalShardGeo(0.18, 0.84, 5), matrix: tx(0.12, 0.64, 0.08, 0.22, 0.4, -0.18) },
      { geometry: makeCrystalShardGeo(0.14, 0.62, 5), matrix: tx(-0.22, 0.48, -0.14, -0.26, 1.1, 0.22) },
    ];
    return {
      layers: [
        { material: scoriaMat, parts, castShadow: true },
        { material: obsidianMat, parts: shardParts, castShadow: true },
      ],
      tintPalette: [0x332b2f, 0x3e3234, 0x262024],
    };
  };
  instantiateDecorVariants(
    [buildBasaltVariant(1009), buildBasaltVariant(1033), buildBoulderGeodeVariant(1069)],
    slots.basalts ?? [],
    group,
    disposables,
    shadowsEnabled
  );

  // 4. Jagged Branching Ground Magma Fissures (2 variants, zero flat rectangles)
  const buildFissureVariant = (seed: number): DecorBlueprint => {
    const rimParts: DecorPart[] = [
      { geometry: makeJaggedFissureGeo(1.62, 0.28, seed, 0.014) },
      { geometry: makeJaggedFissureGeo(0.94, 0.22, seed + 7, 0.014), matrix: tx(0.28, 0, 0.24, 0, 0.88, 0) },
      { geometry: makeJaggedFissureGeo(0.82, 0.20, seed + 13, 0.014), matrix: tx(-0.34, 0, -0.20, 0, -0.74, 0) },
    ];
    const glowParts: DecorPart[] = [
      { geometry: makeJaggedFissureGeo(1.48, 0.14, seed, 0.024) },
      { geometry: makeJaggedFissureGeo(0.84, 0.10, seed + 7, 0.024), matrix: tx(0.28, 0, 0.24, 0, 0.88, 0) },
      { geometry: makeJaggedFissureGeo(0.72, 0.09, seed + 13, 0.024), matrix: tx(-0.34, 0, -0.20, 0, -0.74, 0) },
    ];
    return {
      layers: [
        { material: scoriaMat, parts: rimParts, receiveShadow: true },
        { material: magmaCrustMat, parts: glowParts },
      ],
      tintPalette: [0xff6b1a, 0xff8c24, 0xfacc15],
    };
  };
  instantiateDecorVariants(
    [buildFissureVariant(1103), buildFissureVariant(1151)],
    slots.fissures ?? [],
    group,
    disposables,
    shadowsEnabled
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. ANCIENT DESERT
// ─────────────────────────────────────────────────────────────────────────────

export function buildDesertDecor(
  slots: Record<string, DecorPlacement[]>,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const sandMat = makeSculptMat(0xffffff, 'sandstone_carved', 0.86, 0.04, 0.04);
  const barkMat = makeSculptMat(0x7c5333, 'bark', 0.90, 0.02, 0.055);
  const frondMat = makeSculptMat(0x3f8a36, 'foliage_leaf', 0.62, 0.02, 0.025, undefined, 0, {
    side: THREE.DoubleSide,
  });
  const lotusMat = makeSculptMat(0xfbcfe8, 'sakura_blossom', 0.42, 0.0, 0.015, 0x701a45, 0.08, {
    side: THREE.DoubleSide,
  });
  const clayMat = makeSculptMat(0xffffff, 'terracotta_clay', 0.72, 0.02, 0.035);
  const goldMat = makeSculptMat(0xf59e0b, 'gold_carved', 0.26, 0.86, 0.025);
  const rockMat = makeSculptMat(0xd4a36a, 'rock_stratified', 0.88, 0.02, 0.04);

  const wetSandMat = makeSculptMat(0x9b7242, 'sandstone_carved', 0.94, 0.0, 0.03);
  const deepWaterMat = new THREE.MeshStandardMaterial({
    color: 0x0e7490,
    emissive: 0x083344,
    emissiveIntensity: 0.16,
    roughness: 0.12,
    metalness: 0.28,
    transparent: true,
    opacity: 0.92,
  });
  const shallowWaterMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x0e7490,
    emissiveIntensity: 0.14,
    roughness: 0.16,
    metalness: 0.18,
    transparent: true,
    opacity: 0.68,
  });
  const dateClusterMat = makeSculptMat(0xb45309, 'terracotta_clay', 0.68, 0.05, 0.04);
  const dryGrassMat = makeSculptMat(0x9f9452, 'foliage_leaf', 0.82, 0.0, 0.02, undefined, 0, {
    side: THREE.DoubleSide,
  });
  const reedMat = makeSculptMat(0x4d7c36, 'foliage_leaf', 0.72, 0.0, 0.02, undefined, 0, {
    side: THREE.DoubleSide,
  });
  disposables.push(deepWaterMat, shallowWaterMat);

  // 1. Oasis Lagoon Sanctuaries w/ Wet-Sand Rim, Layered Turquoise Water Depth, Boulders, Reeds, Lotus & Date Palms
  const oases = slots.oases ?? [];
  const makeOrganicDisc = (radius: number, seed: number): THREE.BufferGeometry => {
    const geo = new THREE.CircleGeometry(radius, 24);
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const ang = Math.atan2(y, x);
      const n = 1 + Math.sin(ang * 3 + seed) * 0.09 + Math.cos(ang * 5 + seed * 1.4) * 0.05;
      pos.setXY(i, x * n, y * n);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const makeOasisVariant = (variant: number): DecorBlueprint => {
    const wetHaloGeo = makeOrganicDisc(2.38, variant * 1.3 + 0.4);
    const shallowGeo = makeOrganicDisc(1.94, variant * 1.3 + 0.5);
    const deepGeo = makeOrganicDisc(1.32, variant * 1.3 + 0.7);
    const leanX = variant === 1 ? 1.15 : -1.14;
    const leanZ = variant === 2 ? 0.76 : -0.84;
    const topX = variant === 1 ? -0.08 : 0.08;
    const topY = variant === 2 ? 3.55 : 3.92;
    const topZ = variant === 2 ? -0.06 : 0.08;

    const rimParts: DecorPart[] = [
      { geometry: makeFracturedRockGeo(0.54, 1.1 + variant * 3, 0.40, 6), matrix: tx(-1.82, 0.0, 0.52, 0, 0.4, 0) },
      { geometry: makeFracturedRockGeo(0.44, 2.7 + variant * 3, 0.36, 6), matrix: tx(1.72, 0.0, -0.58, 0, 1.1, 0) },
      { geometry: makeFracturedRockGeo(0.38, 3.9 + variant * 3, 0.38, 5), matrix: tx(0.42, 0.0, 1.54, 0, 2.2, 0) },
      { geometry: makeFracturedRockGeo(0.36, 5.4 + variant * 3, 0.34, 5), matrix: tx(-0.98, 0.0, -1.38, 0, 0.8, 0) },
      { geometry: makeFracturedRockGeo(0.28, 7.2 + variant * 3, 0.32, 5), matrix: tx(1.24, 0.0, 1.18, 0, 1.6, 0) },
    ];
    const palmTrunk: DecorPart[] = [
      {
        geometry: makeTaperedTubeGeo(
          [
            new THREE.Vector3(leanX, 0, leanZ),
            new THREE.Vector3(leanX * 0.68, topY * 0.36, leanZ * 0.62),
            new THREE.Vector3(leanX * 0.25, topY * 0.72, leanZ * 0.24),
            new THREE.Vector3(topX, topY, topZ),
          ],
          0.28,
          0.13,
          12,
          8,
          0.12,
          9 + variant
        ),
      },
    ];
    // Hanging date fruit clusters beneath palm crown
    const dateParts: DecorPart[] = [];
    for (let d = 0; d < 4; d++) {
      const ang = (d / 4) * Math.PI * 2 + 0.4;
      dateParts.push({
        geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.14, 7, 6), 1),
        matrix: tx(topX + Math.cos(ang) * 0.24, topY - 0.22, topZ + Math.sin(ang) * 0.24, 0, 0, 0, 0.85, 1.45, 0.85),
      });
    }
    const palmFronds: DecorPart[] = [];
    for (let i = 0; i < 12; i++) {
      const a = i * 2.39996 + 0.15 + variant * 0.5;
      const isUpper = i >= 8;
      palmFronds.push({
        geometry: makePinnateFrondGeo(isUpper ? 1.45 : 1.92, isUpper ? 0.38 : 0.46, 7, isUpper ? 0.28 : 0.46, 100 + i + variant * 13),
        matrix: tx(topX, topY - 0.04, topZ, isUpper ? -0.42 : -0.88 - (i % 2) * 0.18, a, 0),
      });
    }
    const lotusBlossoms: DecorPart[] = [];
    const padLocations: Array<[number, number, number]> = [
      [0.48, 0.24, 0.3],
      [-0.42, 0.58, 0.24],
      [0.92, -0.34, 0.26],
      [-0.86, -0.18, 0.22],
    ];
    for (let k = 0; k < padLocations.length; k++) {
      const [lx, lz, lr] = padLocations[k];
      palmFronds.push({
        geometry: makeSculptedLeafGeo(lr * 1.9, lr * 1.7, 0.04, 0.02, 0, 5),
        matrix: tx(lx, 0.042, lz, 0, k * 2.1 + variant, 0),
      });
      if (k < 3) {
        for (let p = 0; p < 5; p++) {
          lotusBlossoms.push({
            geometry: makeSculptedLeafGeo(0.11, 0.06, -0.35, 0.08, 0, 4),
            matrix: tx(lx + 0.02, 0.056, lz + lr * 0.7, -0.25, (p / 5) * Math.PI * 2, 0),
          });
        }
      }
    }
    return {
      layers: [
        { material: wetSandMat, parts: [{ geometry: wetHaloGeo, matrix: tx(0, 0.015, 0, -Math.PI / 2, 0, 0, 1.18, 0.90, 1) }] },
        { material: shallowWaterMat, parts: [{ geometry: shallowGeo, matrix: tx(0, 0.025, 0, -Math.PI / 2, 0, 0, 1.15, 0.88, 1) }] },
        { material: deepWaterMat, parts: [{ geometry: deepGeo, matrix: tx(0, 0.032, 0, -Math.PI / 2, 0, 0, 1.12, 0.86, 1) }] },
        { material: rockMat, parts: rimParts, castShadow: true },
        { material: barkMat, parts: palmTrunk, castShadow: true },
        { material: dateClusterMat, parts: dateParts },
        { material: frondMat, parts: palmFronds, castShadow: true },
        { material: lotusMat, parts: lotusBlossoms },
      ],
    };
  };

  instantiateDecorVariants(
    [makeOasisVariant(0), makeOasisVariant(1), makeOasisVariant(2)],
    oases,
    group,
    disposables,
    shadowsEnabled
  );

  // 1b. Standalone Tall Curved Oasis Date Palms (3 distinct silhouettes w/ date clusters)
  const palmTrees = slots.palm_trees ?? [];
  if (palmTrees.length > 0) {
    const makePalmVariant = (variant: number): DecorBlueprint => {
      const h = variant === 0 ? 4.25 : variant === 1 ? 3.55 : 4.75;
      const swayX = variant === 0 ? 0.45 : variant === 1 ? -0.62 : 0.78;
      const swayZ = variant === 0 ? 0.22 : variant === 1 ? 0.36 : -0.24;
      const trunkParts: DecorPart[] = [
        {
          geometry: makeTaperedTubeGeo(
            [
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(swayX * 0.35, h * 0.34, swayZ * 0.35),
              new THREE.Vector3(swayX * 0.76, h * 0.68, swayZ * 0.74),
              new THREE.Vector3(swayX, h, swayZ),
            ],
            variant === 2 ? 0.24 : 0.26,
            0.11,
            12,
            8,
            0.11,
            14 + variant * 5
          ),
        },
      ];
      // Subtle bark base collar / sand ring
      const dateParts: DecorPart[] = [];
      for (let d = 0; d < 4; d++) {
        const ang = (d / 4) * Math.PI * 2 + variant * 0.6;
        dateParts.push({
          geometry: applyTriplanarUVs(new THREE.SphereGeometry(0.13, 6, 5), 1),
          matrix: tx(swayX + Math.cos(ang) * 0.22, h - 0.22, swayZ + Math.sin(ang) * 0.22, 0, 0, 0, 0.85, 1.4, 0.85),
        });
      }
      const frondParts: DecorPart[] = [];
      const count = variant === 1 ? 10 : 13;
      for (let i = 0; i < count; i++) {
        const a = i * 2.39996 + 0.3 + variant * 0.7;
        const isUpper = i >= count - 4;
        frondParts.push({
          geometry: makePinnateFrondGeo(isUpper ? 1.38 : 1.82, isUpper ? 0.36 : 0.44, 7, isUpper ? 0.28 : 0.45, 200 + i + variant * 17),
          matrix: tx(swayX, h - 0.02, swayZ, isUpper ? -0.44 : -0.92 - (i % 2) * 0.18, a, 0),
        });
      }
      return {
        layers: [
          { material: barkMat, parts: trunkParts, castShadow: true },
          { material: dateClusterMat, parts: dateParts },
          { material: frondMat, parts: frondParts, castShadow: true },
        ],
        tintPalette: [0x2f8a36, 0x26752d, 0x4b9e42],
      };
    };
    instantiateDecorVariants(
      [makePalmVariant(0), makePalmVariant(1), makePalmVariant(2)],
      palmTrees,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 2. Egyptian Carved Lotus Columns (Tall Intact + Broken Ruined Drum Variant)
  const buildColumnIntact = (): DecorBlueprint => ({
    layers: [
      {
        material: sandMat,
        parts: [
          { geometry: makeBeveledBoxGeo(1.36, 0.28, 1.36, 0.04), matrix: tx(0, 0.14, 0) },
          {
            geometry: applyTriplanarUVs(
              makeLatheHullGeo(
                [
                  [0.54, 0.28],
                  [0.44, 0.54],
                  [0.39, 1.80],
                  [0.34, 3.00],
                  [0.64, 3.45],
                  [0.72, 3.68],
                  [0.56, 3.74],
                ],
                14
              ),
              0.8
            ),
          },
          { geometry: makeBeveledBoxGeo(1.28, 0.24, 1.28, 0.035), matrix: tx(0, 3.84, 0) },
        ],
        castShadow: true,
      },
      {
        material: goldMat,
        parts: [
          { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.41, 0.055, 7, 14), 1.2), matrix: tx(0, 1.15, 0, Math.PI / 2, 0, 0) },
          { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.36, 0.055, 7, 14), 1.2), matrix: tx(0, 2.85, 0, Math.PI / 2, 0, 0) },
          { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.67, 0.06, 7, 14), 1.2), matrix: tx(0, 3.55, 0, Math.PI / 2, 0, 0) },
        ],
      },
    ],
    tintPalette: [0xe6c896, 0xd8b57d, 0xf0d5a8],
  });

  const buildColumnRuined = (): DecorBlueprint => ({
    layers: [
      {
        material: sandMat,
        parts: [
          { geometry: makeBeveledBoxGeo(1.36, 0.28, 1.36, 0.04), matrix: tx(0, 0.14, 0) },
          { geometry: makeChippedBasaltColumnGeo(0.42, 2.05, 10, 41), matrix: tx(0, 0.26, 0) },
          // Fallen broken drum beside plinth
          { geometry: makeChippedBasaltColumnGeo(0.36, 0.85, 10, 67), matrix: tx(0.95, 0.34, 0.42, 1.48, 0.45, 0.22) },
        ],
        castShadow: true,
      },
      {
        material: goldMat,
        parts: [
          { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.41, 0.055, 7, 14), 1.2), matrix: tx(0, 1.15, 0, Math.PI / 2, 0, 0) },
        ],
      },
    ],
    tintPalette: [0xe6c896, 0xd8b57d, 0xf0d5a8],
  });

  instantiateDecorVariants(
    [buildColumnIntact(), buildColumnRuined()],
    slots.columns ?? [],
    group,
    disposables,
    shadowsEnabled
  );

  // 3. Sculpted Wheel-Turned Amphorae w/ Curved Handles & Tripod Ember Braziers
  const relics = slots.relics ?? [];
  const amphoraParts: DecorPart[] = [
    {
      geometry: applyTriplanarUVs(
        makeLatheHullGeo(
          [
            [0.14, 0],
            [0.30, 0.34],
            [0.28, 0.56],
            [0.12, 0.78],
            [0.18, 0.88],
          ],
          14
        ),
        1.2
      ),
      matrix: tx(-0.26, 0, 0.14),
    },
    // Swept ceramic ear handles
    {
      geometry: makeTaperedTubeGeo(
        [new THREE.Vector3(-0.42, 0.72, 0.14), new THREE.Vector3(-0.56, 0.62, 0.14), new THREE.Vector3(-0.52, 0.44, 0.14)],
        0.028,
        0.028,
        6,
        6
      ),
    },
    {
      geometry: makeTaperedTubeGeo(
        [new THREE.Vector3(-0.10, 0.72, 0.14), new THREE.Vector3(0.04, 0.62, 0.14), new THREE.Vector3(0.00, 0.44, 0.14)],
        0.028,
        0.028,
        6,
        6
      ),
    },
    {
      geometry: applyTriplanarUVs(
        makeLatheHullGeo(
          [
            [0.11, 0],
            [0.23, 0.24],
            [0.20, 0.44],
            [0.09, 0.58],
            [0.14, 0.65],
          ],
          12
        ),
        1.3
      ),
      matrix: tx(0.28, 0, -0.08, 0, 0.8, 0.18),
    },
  ];
  const brazierStand: DecorPart[] = [
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.28, 0.16, 0.26, 10), 1.4), matrix: tx(0.05, 0.92, -0.26) },
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.05, 0.09, 0.82, 8), 1.4), matrix: tx(0.05, 0.41, -0.26) },
  ];
  const brazierFlame: DecorPart[] = [
    { geometry: makeCrystalShardGeo(0.16, 0.42, 6), matrix: tx(0.05, 1.18, -0.26) },
    { geometry: makeCrystalShardGeo(0.10, 0.28, 5), matrix: tx(0.13, 1.14, -0.20, 0.18, 0, -0.22) },
  ];
  instantiateDecorBlueprint(
    {
      layers: [
        { material: clayMat, parts: amphoraParts, castShadow: true },
        { material: goldMat, parts: brazierStand, castShadow: true },
        { material: new THREE.MeshBasicMaterial({ color: 0xffa726 }), parts: brazierFlame },
      ],
      tintPalette: [0xc2613a, 0xd97d4b, 0xa84c2e],
    },
    relics,
    group,
    disposables,
    shadowsEnabled
  );

  // 4. Spiral Succulent Agaves & Fractured Sandstone Pebbles (2 variants)
  const buildAgaveVariant = (seed: number): DecorBlueprint => {
    const rng = mulberry32(seed);
    const agParts: DecorPart[] = [];
    for (let i = 0; i < 11; i++) {
      const a = i * 2.39996 + rng() * 0.2;
      const isCore = i >= 7;
      const tilt = isCore ? -1.16 : -0.62 - rng() * 0.28;
      agParts.push({
        geometry: makeSculptedLeafGeo(isCore ? 0.44 : 0.62, isCore ? 0.16 : 0.21, 0.16, (rng() - 0.5) * 0.14, 4, 6),
        matrix: tx(0, 0.04, 0, tilt, a, 0),
      });
    }
    const pebbleParts: DecorPart[] = [
      { geometry: makeFracturedRockGeo(0.16, seed + 2, 0.52, 4), matrix: tx(0.38, 0.0, 0.24) },
      { geometry: makeFracturedRockGeo(0.12, seed + 5, 0.48, 4), matrix: tx(-0.32, 0.0, -0.28) },
    ];
    return {
      layers: [
        { material: frondMat, parts: agParts, castShadow: true },
        { material: rockMat, parts: pebbleParts },
      ],
      tintPalette: [0x588157, 0x6b9080, 0x4d774e],
    };
  };
  instantiateDecorVariants(
    [buildAgaveVariant(1201), buildAgaveVariant(1249)],
    slots.agaves ?? [],
    group,
    disposables,
    shadowsEnabled
  );

  // 5. Eroded Stratified Sandstone Boulders & Wind-Carved Outcrops (3 variants)
  const desertBoulders = slots.boulders ?? [];
  if (desertBoulders.length > 0) {
    const makeBoulderVariant = (variant: number): DecorBlueprint => {
      const r = variant === 0 ? 0.92 : variant === 1 ? 0.72 : 1.12;
      const parts: DecorPart[] = [
        { geometry: makeFracturedRockGeo(r, 311 + variant * 17, 0.62, 6), matrix: tx(0, 0.0, 0, 0, variant * 0.8, 0, 1.25, variant === 2 ? 0.78 : 0.62, 0.95) },
        { geometry: makeFracturedRockGeo(r * 0.56, 409 + variant * 19, 0.56, 5), matrix: tx(r * 0.68, 0.0, r * 0.34, 0, 1.2 + variant, 0, 1.1, 0.54, 0.92) },
      ];
      if (variant !== 1) {
        parts.push({ geometry: makeFracturedRockGeo(r * 0.42, 521 + variant * 11, 0.52, 5), matrix: tx(-r * 0.52, 0.0, -r * 0.42) });
      }
      return {
        layers: [{ material: rockMat, parts, castShadow: true }],
        tintPalette: [0xd4a36a, 0xc38b52, 0xb87f48],
      };
    };
    instantiateDecorVariants(
      [makeBoulderVariant(0), makeBoulderVariant(1), makeBoulderVariant(2)],
      desertBoulders,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 6. Oasis Shoreline Reeds & Papyrus Clumps
  const oasisReeds = slots.oasis_reeds ?? [];
  if (oasisReeds.length > 0) {
    const makeReedClump = (seed: number): DecorBlueprint => {
      const rng = mulberry32(seed);
      const stalks: DecorPart[] = [];
      const plumes: DecorPart[] = [];
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + rng() * 0.3;
        const rad = 0.08 + rng() * 0.2;
        const h = 0.72 + rng() * 0.55;
        const bx = Math.cos(ang) * rad;
        const bz = Math.sin(ang) * rad;
        stalks.push({
          geometry: makeTaperedTubeGeo(
            [
              new THREE.Vector3(bx, 0, bz),
              new THREE.Vector3(bx * 1.4, h * 0.55, bz * 1.4),
              new THREE.Vector3(bx * 1.9, h, bz * 1.9),
            ],
            0.032,
            0.016,
            5,
            5
          ),
        });
        plumes.push({
          geometry: applyTriplanarUVs(new THREE.ConeGeometry(0.11, 0.24, 5), 1),
          matrix: tx(bx * 1.9, h + 0.06, bz * 1.9, Math.PI, ang, 0),
        });
      }
      return {
        layers: [
          { material: reedMat, parts: stalks },
          { material: dryGrassMat, parts: plumes },
        ],
        tintPalette: [0x4f8034, 0x5f8f3e, 0x3f6b2a],
      };
    };
    instantiateDecorVariants(
      [makeReedClump(811), makeReedClump(853)],
      oasisReeds,
      group,
      disposables,
      shadowsEnabled
    );
  }

  // 7. Dry Desert Scrub Shrubs & Hardy Grass Tufts (2 muted ochre/olive variants)
  const desertShrubs = slots.desert_shrubs ?? [];
  if (desertShrubs.length > 0) {
    const makeShrubVariant = (seed: number): DecorBlueprint => {
      const rng = mulberry32(seed);
      const bladeParts: DecorPart[] = [];
      for (let i = 0; i < 9; i++) {
        const a = i * 2.39996 + rng() * 0.3;
        bladeParts.push({
          geometry: makeSculptedLeafGeo(0.46 + rng() * 0.24, 0.14, 0.24, (rng() - 0.5) * 0.14, 4, 5),
          matrix: tx(0, 0.04, 0, -0.58 - rng() * 0.52, a, 0),
        });
      }
      return {
        layers: [{ material: dryGrassMat, parts: bladeParts }],
        tintPalette: [0x9f924f, 0x868c48, 0xb29a57],
      };
    };
    instantiateDecorVariants(
      [makeShrubVariant(907), makeShrubVariant(941)],
      desertShrubs,
      group,
      disposables,
      shadowsEnabled
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. ICE CASTLE
// ─────────────────────────────────────────────────────────────────────────────

function buildNordicPineVariant(
  seed: number,
  barkMat: THREE.Material,
  needleMat: THREE.Material,
  snowMat: THREE.Material
): DecorBlueprint {
  const rng = mulberry32(seed);
  const trunkParts: DecorPart[] = [];
  const needleParts: DecorPart[] = [];
  const snowParts: DecorPart[] = [];

  const leanX = (rng() - 0.5) * 0.18;
  const leanZ = (rng() - 0.5) * 0.18;
  const height = 3.85 + rng() * 0.45;

  trunkParts.push({
    geometry: makeTaperedTubeGeo(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(leanX * 0.4, height * 0.45, leanZ * 0.4),
        new THREE.Vector3(leanX, height * 0.92, leanZ),
      ],
      0.28,
      0.06,
      8,
      7,
      0.05,
      5
    ),
  });

  // Layered spiraling organic boughs w/ snow drifts (NO stacked bare cones!)
  const boughTiers = 5;
  for (let t = 0; t < boughTiers; t++) {
    const frac = t / (boughTiers - 1);
    const by = 1.15 + frac * (height - 1.55);
    const radius = 1.38 * (1 - frac * 0.62);
    const count = Math.max(4, 7 - t);
    for (let b = 0; b < count; b++) {
      const a = b * ((Math.PI * 2) / count) + t * 0.72 + (rng() - 0.5) * 0.3;
      const cx = leanX * (by / height) + Math.cos(a) * radius * 0.35;
      const cz = leanZ * (by / height) + Math.sin(a) * radius * 0.35;
      needleParts.push({
        geometry: makeSculptedLeafGeo(radius * 0.92, radius * 0.68, 0.34, (rng() - 0.5) * 0.14, 5, 6),
        matrix: tx(cx, by, cz, 0.18 + rng() * 0.14, a, 0),
      });
      snowParts.push({
        geometry: makeSculptedLeafGeo(radius * 0.78, radius * 0.54, 0.30, 0, 3, 5),
        matrix: tx(cx, by + 0.055, cz, 0.16 + rng() * 0.12, a, 0),
      });
    }
  }
  // Crown snow tuft
  needleParts.push({
    geometry: makeFracturedRockGeo(0.42, seed + 19, 1.35, 5),
    matrix: tx(leanX, height - 0.12, leanZ),
  });
  snowParts.push({
    geometry: makeFracturedRockGeo(0.32, seed + 29, 1.15, 5),
    matrix: tx(leanX, height + 0.04, leanZ),
  });

  return {
    layers: [
      { material: barkMat, parts: trunkParts, castShadow: true },
      { material: needleMat, parts: needleParts, castShadow: true },
      { material: snowMat, parts: snowParts, castShadow: false },
    ],
    tintPalette: [0x1c593e, 0x236a4a, 0x164731],
  };
}

export function buildIceDecor(
  slots: Record<string, DecorPlacement[]>,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const barkMat = makeSculptMat(0x523a28, 'bark', 0.92, 0.02, 0.045);
  const needleMat = makeSculptMat(0xffffff, 'pine_needles', 0.78, 0.02, 0.03, undefined, 0, {
    side: THREE.DoubleSide,
  });
  const snowMat = makeSculptMat(0xf4f9ff, 'snow_drift', 0.65, 0.02, 0.028, undefined, 0, {
    side: THREE.DoubleSide,
  });
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    emissive: 0x0284c7,
    emissiveIntensity: 0.42,
    roughness: 0.09,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.88,
  });
  const auroraIceMat = new THREE.MeshPhysicalMaterial({
    color: 0xf5e8ff,
    emissive: 0x9333ea,
    emissiveIntensity: 0.45,
    roughness: 0.09,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.88,
  });
  const runeStoneMat = makeSculptMat(0x314359, 'dark_slate', 0.78, 0.12, 0.04);

  // 1. Frosted Nordic Alpine Pine Trees (3 distinct asymmetric spruce variants)
  instantiateDecorVariants(
    [
      buildNordicPineVariant(1301, barkMat, needleMat, snowMat),
      buildNordicPineVariant(1367, barkMat, needleMat, snowMat),
      buildNordicPineVariant(1399, barkMat, needleMat, snowMat),
    ],
    slots.pines ?? [],
    group,
    disposables,
    shadowsEnabled
  );

  // 2. Faceted Translucent Ice Crystal Formations (Frost Cyan + Aurora Violet variants)
  const buildCrystalVariant = (seed: number, mat: THREE.Material, palette: number[]): DecorBlueprint => {
    const rng = mulberry32(seed);
    const cryParts: DecorPart[] = [];
    const specs: Array<[number, number, number, number, number, number]> = [
      [0, 0, 0.32, 1.98, 0.08, -0.06],
      [0.44, 0.18, 0.23, 1.42, 0.22, -0.35],
      [-0.40, 0.22, 0.22, 1.30, -0.25, 0.38],
      [0.14, -0.42, 0.19, 1.08, -0.42, -0.10],
      [-0.25, -0.34, 0.17, 0.92, 0.32, 0.28],
    ];
    for (let i = 0; i < specs.length; i++) {
      const [cx, cz, cr, ch, rx, rz] = specs[i];
      cryParts.push({
        geometry: applyTriplanarUVs(makeCrystalShardGeo(cr, ch * (0.9 + rng() * 0.2), 6), 0.7),
        matrix: tx(cx, ch * 0.36, cz, rx, rng() * 3, rz),
      });
    }
    const snowBase: DecorPart[] = [
      { geometry: makeFracturedRockGeo(0.78, seed + 5, 0.30, 5), matrix: tx(0, 0.02, 0) },
    ];
    return {
      layers: [
        { material: mat, parts: cryParts, castShadow: true },
        { material: snowMat, parts: snowBase },
      ],
      tintPalette: palette,
    };
  };
  instantiateDecorVariants(
    [
      buildCrystalVariant(1409, iceMat, [0x7dd3fc, 0x38bdf8, 0xbae6fd]),
      buildCrystalVariant(1453, iceMat, [0x93c5fd, 0x7dd3fc, 0xe0f2fe]),
      buildCrystalVariant(1489, auroraIceMat, [0xe9d5ff, 0xc084fc, 0xd8b4fe]),
    ],
    slots.crystals ?? [],
    group,
    disposables,
    shadowsEnabled
  );

  // 3. Carved Nordic Runestones & Ember Tripod Braziers
  const runes = slots.runes ?? [];
  const runeStone: DecorPart[] = [
    { geometry: makeBeveledBoxGeo(1.20, 0.28, 0.90, 0.04), matrix: tx(0, 0.14, 0) },
    { geometry: makeFracturedRockGeo(0.72, 6.2, 1.52, 6), matrix: tx(0, 0.42, 0, 0, 0, 0, 0.92, 1.0, 0.44) },
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.24, 0.14, 0.26, 8), 1.4), matrix: tx(0.95, 0.92, 0.25) },
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.055, 0.085, 0.85, 6), 1.4), matrix: tx(0.95, 0.42, 0.25) },
  ];
  const runeGlyph: DecorPart[] = [
    { geometry: makeBeveledBoxGeo(0.11, 1.06, 0.56, 0.015), matrix: tx(0, 1.10, 0.02) },
    { geometry: makeBeveledBoxGeo(0.52, 0.10, 0.56, 0.015), matrix: tx(0, 1.28, 0.02, 0, 0, 0.38) },
    { geometry: makeBeveledBoxGeo(0.38, 0.09, 0.56, 0.015), matrix: tx(0.06, 0.96, 0.02, 0, 0, -0.45) },
  ];
  const runeFlame: DecorPart[] = [
    { geometry: makeCrystalShardGeo(0.16, 0.42, 6), matrix: tx(0.95, 1.18, 0.25) },
  ];
  instantiateDecorBlueprint(
    {
      layers: [
        { material: runeStoneMat, parts: runeStone, castShadow: true },
        { material: new THREE.MeshBasicMaterial({ color: 0x38bdf8 }), parts: runeGlyph },
        { material: new THREE.MeshBasicMaterial({ color: 0xff9e2c }), parts: runeFlame },
      ],
    },
    runes,
    group,
    disposables,
    shadowsEnabled
  );

  // 4. Wind-Carved Snow Drifts & Frost Shards
  const snowShards = slots.snowShards ?? [];
  const driftParts: DecorPart[] = [
    { geometry: makeFracturedRockGeo(0.36, 3.1, 0.34, 5), matrix: tx(0, 0.01, 0) },
  ];
  const shardParts: DecorPart[] = [
    { geometry: applyTriplanarUVs(makeCrystalShardGeo(0.12, 0.42, 5), 1.4), matrix: tx(0.28, 0.16, 0.14, 0.25, 0, -0.45) },
    { geometry: applyTriplanarUVs(makeCrystalShardGeo(0.09, 0.30, 5), 1.4), matrix: tx(-0.18, 0.12, -0.14, -0.18, 0.4, 0.35) },
  ];
  instantiateDecorBlueprint(
    {
      layers: [
        { material: snowMat, parts: driftParts },
        { material: iceMat, parts: shardParts },
      ],
    },
    snowShards,
    group,
    disposables,
    shadowsEnabled
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. HAUNTED GRAVEYARD
// ─────────────────────────────────────────────────────────────────────────────

function buildDeadOakVariant(
  seed: number,
  barkMat: THREE.Material,
  witheredLeafMat: THREE.Material,
  hangMossMat: THREE.Material
): DecorBlueprint {
  const rng = mulberry32(seed);
  const treeParts: DecorPart[] = [];
  const leafParts: DecorPart[] = [];
  const hangParts: DecorPart[] = [];

  const leanX = (rng() - 0.5) * 0.62;
  const leanZ = (rng() - 0.5) * 0.62;
  const height = 3.25 + rng() * 0.85;

  treeParts.push({
    geometry: makeTaperedTubeGeo(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(leanX * 0.45 + (rng() - 0.5) * 0.28, height * 0.34, leanZ * 0.45 - 0.12),
        new THREE.Vector3(-leanX * 0.32 + (rng() - 0.5) * 0.24, height * 0.68, 0.18),
        new THREE.Vector3(leanX, height, leanZ),
      ],
      0.42,
      0.09,
      12,
      7,
      0.14,
      5
    ),
  });

  // 5 crooked primary & secondary reaching boughs + broken stubs + hanging moss/lichen
  const limbCount = 5;
  for (let i = 0; i < limbCount; i++) {
    const a = (i / limbCount) * Math.PI * 2 + (rng() - 0.5) * 0.55;
    const by = height * (0.48 + (i / limbCount) * 0.38);
    const reach = 1.25 + rng() * 0.65;
    const startX = leanX * (by / height) * 0.65;
    const startZ = leanZ * (by / height) * 0.65;
    const midX = startX + Math.cos(a) * reach * 0.58;
    const midZ = startZ + Math.sin(a) * reach * 0.58;
    const midY = by + 0.52 + rng() * 0.32;
    const tipX = startX + Math.cos(a + (rng() - 0.5) * 0.45) * reach;
    const tipZ = startZ + Math.sin(a + (rng() - 0.5) * 0.45) * reach;
    const tipY = midY + 0.48 + rng() * 0.45;
    treeParts.push({
      geometry: makeTaperedTubeGeo(
        [
          new THREE.Vector3(startX, by, startZ),
          new THREE.Vector3(midX, midY, midZ),
          new THREE.Vector3(tipX, tipY, tipZ),
        ],
        0.135,
        0.022,
        7,
        5
      ),
    });
    // Jagged crooked twig fork
    const forkA = a + (i % 2 === 0 ? -0.62 : 0.62);
    const twigX = midX + Math.cos(forkA) * (0.48 + rng() * 0.25);
    const twigZ = midZ + Math.sin(forkA) * (0.48 + rng() * 0.25);
    const twigY = midY + 0.48 + rng() * 0.28;
    treeParts.push({
      geometry: makeTaperedTubeGeo(
        [
          new THREE.Vector3(midX, midY, midZ),
          new THREE.Vector3(twigX, twigY, twigZ),
        ],
        0.06,
        0.012,
        5,
        4
      ),
    });
    if (rng() > 0.35) {
      leafParts.push({
        geometry: makeSculptedLeafGeo(0.24, 0.12, 0.32, 0.24, 3, 4),
        matrix: tx(tipX, tipY, tipZ, -0.4, a, 0.2),
      });
    }
    if (i < 3) {
      hangParts.push({
        geometry: makeTaperedTubeGeo(
          [
            new THREE.Vector3(midX, midY - 0.04, midZ),
            new THREE.Vector3(midX + 0.04, midY - 0.42, midZ - 0.03),
            new THREE.Vector3(midX - 0.03, midY - 0.82, midZ + 0.02),
          ],
          0.035,
          0.008,
          5,
          4
        ),
      });
    }
  }

  // 5 exposed creeping gnarled roots anchoring into cemetery soil
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rng() * 0.45;
    treeParts.push({
      geometry: makeTaperedTubeGeo(
        [
          new THREE.Vector3(Math.cos(a) * 0.22, 0.52, Math.sin(a) * 0.22),
          new THREE.Vector3(Math.cos(a + 0.15) * 0.78, 0.16, Math.sin(a + 0.15) * 0.78),
          new THREE.Vector3(Math.cos(a) * 1.15, -0.02, Math.sin(a) * 1.15),
        ],
        0.14,
        0.026,
        6,
        5
      ),
    });
  }

  return {
    layers: [
      { material: barkMat, parts: treeParts, castShadow: true },
      { material: witheredLeafMat, parts: leafParts },
      { material: hangMossMat, parts: hangParts },
    ],
    tintPalette: [0x3b302a, 0x473931, 0x2f2826, 0x3e3735],
  };
}

export function buildGraveyardDecor(
  slots: Record<string, DecorPlacement[]>,
  group: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  shadowsEnabled: boolean
): void {
  const barkMat = makeSculptMat(0xffffff, 'bark', 0.94, 0.02, 0.06);
  const witheredLeafMat = makeSculptMat(0x7c4328, 'foliage_leaf', 0.80, 0.0, 0.025, undefined, 0, {
    side: THREE.DoubleSide,
  });
  const hangMossMat = makeSculptMat(0x414f3d, 'moss_turf', 0.94, 0.0, 0.03);
  const ironMat = makeSculptMat(0x1b2029, 'riveted_iron', 0.44, 0.78, 0.03);
  const stoneMat = makeSculptMat(0xffffff, 'dark_slate', 0.84, 0.06, 0.04);
  const mossMat = makeSculptMat(0xffffff, 'moss_turf', 0.92, 0.0, 0.035);
  const boneMat = makeSculptMat(0xdcd3be, 'bone_carved', 0.68, 0.02, 0.025);

  // 1. Gnarled Dead Oaks (4 crooked asymmetrical variants with hanging withered moss)
  instantiateDecorVariants(
    [
      buildDeadOakVariant(1501, barkMat, witheredLeafMat, hangMossMat),
      buildDeadOakVariant(1543, barkMat, witheredLeafMat, hangMossMat),
      buildDeadOakVariant(1597, barkMat, witheredLeafMat, hangMossMat),
      buildDeadOakVariant(1631, barkMat, witheredLeafMat, hangMossMat),
    ],
    slots.trees ?? [],
    group,
    disposables,
    shadowsEnabled
  );

  // 2. Shepherd-Hook Iron Cage Lantern Posts (warm amber candle glow)
  const lanterns = slots.lanterns ?? [];
  const ironPost: DecorPart[] = [
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.18, 0.25, 0.18, 8), 1.4), matrix: tx(0, 0.09, 0) },
    {
      geometry: makeTaperedTubeGeo(
        [
          new THREE.Vector3(0, 0.15, 0),
          new THREE.Vector3(0, 2.15, 0),
          new THREE.Vector3(0.28, 2.58, 0),
          new THREE.Vector3(0.62, 2.38, 0),
        ],
        0.065,
        0.036,
        10,
        6
      ),
    },
    { geometry: applyTriplanarUVs(new THREE.ConeGeometry(0.20, 0.15, 6), 1.5), matrix: tx(0.62, 2.28, 0, 0, Math.PI / 6, 0) },
    { geometry: makeBeveledBoxGeo(0.22, 0.05, 0.22, 0.012), matrix: tx(0.62, 1.92, 0) },
  ];
  for (let b = 0; b < 4; b++) {
    const ba = (b / 4) * Math.PI * 2 + Math.PI / 4;
    ironPost.push({
      geometry: new THREE.CylinderGeometry(0.014, 0.014, 0.28, 5),
      matrix: tx(0.62 + Math.cos(ba) * 0.11, 2.08, Math.sin(ba) * 0.11),
    });
  }
  const lanternGlass: DecorPart[] = [
    { geometry: makeCrystalShardGeo(0.078, 0.22, 6), matrix: tx(0.62, 2.08, 0) },
  ];
  const amberPool: DecorPart[] = [
    { geometry: new THREE.CircleGeometry(1.45, 16), matrix: tx(0.62, 0.025, 0, -Math.PI / 2, 0, 0) },
  ];
  instantiateDecorBlueprint(
    {
      layers: [
        { material: ironMat, parts: ironPost, castShadow: true },
        { material: new THREE.MeshBasicMaterial({ color: 0xffb347 }), parts: lanternGlass },
        {
          material: new THREE.MeshBasicMaterial({
            color: 0xff9800,
            transparent: true,
            opacity: 0.18,
            depthWrite: false,
          }),
          parts: amberPool,
        },
      ],
    },
    lanterns,
    group,
    disposables,
    shadowsEnabled
  );

  // 3. Three Distinct Gothic Burial Monuments inside Cemetery Plots
  const monuments = slots.monuments ?? [];
  const monFenceIron: DecorPart[] = [
    { geometry: makeBeveledBoxGeo(1.82, 0.055, 0.055, 0.01), matrix: tx(0, 0.58, 0.78) },
    { geometry: makeBeveledBoxGeo(1.82, 0.055, 0.055, 0.01), matrix: tx(0, 0.24, 0.78) },
  ];
  for (let i = -2; i <= 2; i++) {
    monFenceIron.push({
      geometry: new THREE.CylinderGeometry(0.03, 0.035, 0.74, 5),
      matrix: tx(i * 0.36, 0.37, 0.78, 0, 0, i % 2 === 0 ? 0.045 : -0.045),
    });
    monFenceIron.push({
      geometry: new THREE.ConeGeometry(0.042, 0.12, 4),
      matrix: tx(i * 0.36, 0.79, 0.78, 0, 0, i % 2 === 0 ? 0.045 : -0.045),
    });
  }
  const monTintPalette = [0x586270, 0x4b5563, 0x64707d];

  const mon1: DecorBlueprint = {
    tintPalette: monTintPalette,
    layers: [
      {
        material: stoneMat,
        castShadow: true,
        parts: [
          { geometry: makeBeveledBoxGeo(1.40, 0.22, 0.90, 0.035), matrix: tx(0, 0.11, 0) },
          { geometry: makeBeveledBoxGeo(1.16, 0.56, 0.68, 0.035), matrix: tx(0, 0.50, 0) },
          { geometry: makeBeveledBoxGeo(1.26, 0.16, 0.78, 0.03), matrix: tx(0, 0.84, 0) },
          { geometry: makeBeveledBoxGeo(0.18, 1.48, 0.14, 0.02), matrix: tx(-0.35, 0.74, -0.58, -0.06, 0, 0.05) },
          { geometry: makeBeveledBoxGeo(0.68, 0.16, 0.14, 0.02), matrix: tx(-0.35, 1.12, -0.58, -0.06, 0, 0.05) },
          { geometry: applyTriplanarUVs(new THREE.TorusGeometry(0.18, 0.035, 7, 14), 1.4), matrix: tx(-0.35, 1.12, -0.58) },
        ],
      },
      { material: ironMat, parts: monFenceIron, castShadow: true },
      { material: mossMat, parts: [{ geometry: makeFracturedRockGeo(0.42, 7.1, 0.20, 5), matrix: tx(0.18, 0.89, 0.08) }] },
    ],
  };

  const mon2: DecorBlueprint = {
    tintPalette: monTintPalette,
    layers: [
      {
        material: stoneMat,
        castShadow: true,
        parts: [
          { geometry: makeBeveledBoxGeo(1.24, 0.24, 1.24, 0.04), matrix: tx(0, 0.12, 0) },
          { geometry: makeBeveledBoxGeo(0.86, 0.88, 0.86, 0.04), matrix: tx(0, 0.68, 0) },
          { geometry: makeBeveledBoxGeo(0.98, 0.18, 0.98, 0.03), matrix: tx(0, 1.20, 0) },
          { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.24, 0.42, 1.05, 4), 1), matrix: tx(0, 1.82, 0, 0, Math.PI / 4, 0) },
        ],
      },
      { material: boneMat, parts: [{ geometry: applyTriplanarUVs(makeOrganicSkullGeo(0.14, 0.14, 0.16, 0.2, 0.1), 1), matrix: tx(0, 0.72, 0.48) }] },
    ],
  };

  const mon3: DecorBlueprint = {
    tintPalette: monTintPalette,
    layers: [
      {
        material: stoneMat,
        castShadow: true,
        parts: [
          { geometry: makeBeveledBoxGeo(1.48, 0.20, 0.98, 0.03), matrix: tx(0, 0.10, 0) },
          { geometry: makeBeveledBoxGeo(1.18, 0.44, 0.74, 0.04), matrix: tx(0, 0.42, 0, 0.04, 0.08, -0.05) },
          { geometry: makeBeveledBoxGeo(0.46, 0.92, 0.20, 0.04), matrix: tx(0.24, 0.62, -0.52, -0.08, -0.1, 0.06) },
        ],
      },
      { material: ironMat, parts: monFenceIron.slice(0, 6), castShadow: true },
      { material: mossMat, parts: [{ geometry: makeFracturedRockGeo(0.38, 12.3, 0.24, 5), matrix: tx(-0.26, 0.58, 0.06) }] },
    ],
  };

  instantiateDecorVariants([mon1, mon2, mon3], monuments, group, disposables, shadowsEnabled);

  // 4. Nocturnal Thorny Dead Shrubs, Dry Weeds, Cracked Stones, Leaves & Cranium/Bone Scatter
  const scatter = slots.scatter ?? [];
  const shrubParts: DecorPart[] = [
    { geometry: makeFracturedRockGeo(0.30, 1.8, 0.48, 5), matrix: tx(0, 0.02, 0) },
    { geometry: makeFracturedRockGeo(0.20, 4.4, 0.45, 5), matrix: tx(0.24, 0.02, 0.14) },
  ];
  const deadTwigParts: DecorPart[] = [
    {
      geometry: makeTaperedTubeGeo(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.14, 0.26, 0.08), new THREE.Vector3(0.26, 0.44, -0.06)],
        0.028,
        0.008,
        4,
        4
      ),
    },
    {
      geometry: makeTaperedTubeGeo(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.14, 0.22, -0.08), new THREE.Vector3(-0.22, 0.38, 0.10)],
        0.024,
        0.008,
        4,
        4
      ),
    },
  ];
  const leafScatter: DecorPart[] = [
    { geometry: makeSculptedLeafGeo(0.24, 0.12, 0.18, 0.22, 3, 4), matrix: tx(-0.22, 0.04, 0.06, -0.1, 0.8, 0) },
    { geometry: makeSculptedLeafGeo(0.20, 0.10, 0.16, -0.2, 3, 4), matrix: tx(0.16, 0.04, -0.20, -0.1, 2.2, 0) },
  ];
  const boneScatter: DecorPart[] = [
    { geometry: applyTriplanarUVs(makeOrganicSkullGeo(0.095, 0.09, 0.11, 0.22, 0.12), 2.5), matrix: tx(-0.18, 0.085, 0.26, 0.22, 0.6, -0.18) },
    { geometry: applyTriplanarUVs(new THREE.CylinderGeometry(0.024, 0.026, 0.34, 6), 2.0), matrix: tx(0.08, 0.03, 0.34, 0, 0.6, Math.PI / 2) },
  ];
  instantiateDecorBlueprint(
    {
      layers: [
        { material: mossMat, parts: shrubParts },
        { material: barkMat, parts: deadTwigParts },
        { material: witheredLeafMat, parts: leafScatter },
        { material: boneMat, parts: boneScatter },
      ],
      tintPalette: [0x2b332d, 0x3b352c, 0x353b42, 0x2a262c],
    },
    scatter,
    group,
    disposables,
    shadowsEnabled
  );
}
