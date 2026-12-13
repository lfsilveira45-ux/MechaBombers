/**
 * MechaBombers - 3D Grand Championship Victory Stage
 * Sophisticated multi-tiered stadium podium arena, illuminated player pads,
 * elevated golden winner dais with spotlight beam, curved colonnade with banners,
 * central Championship Triumph Arch & Trophy Crest, floodlight towers,
 * contact shadow discs, and seamless twilight sky dome.
 */

import * as THREE from 'three';

export interface VictoryStageHandle {
  group: THREE.Group;
  padTopY: number;
  winnerPadTopY: number;
  trophyTargetPos: THREE.Vector3;
  shadowDiscs: THREE.Mesh[];
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

function createArenaDeckTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size * 0.5;
    const cy = size * 0.5;

    // Deep royal-cobalt metallic stone radial gradient
    const bgGrad = ctx.createRadialGradient(cx, cy, 16, cx, cy, size * 0.5);
    bgGrad.addColorStop(0, '#1e3a8a');
    bgGrad.addColorStop(0.45, '#13275a');
    bgGrad.addColorStop(0.82, '#0b1838');
    bgGrad.addColorStop(1, '#071026');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    // Subtle radial championship sectors
    ctx.save();
    ctx.translate(cx, cy);
    const sectors = 16;
    for (let i = 0; i < sectors; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      const a0 = (i / sectors) * Math.PI * 2;
      const a1 = ((i + 0.5) / sectors) * Math.PI * 2;
      ctx.arc(0, 0, size * 0.48, a0, a1);
      ctx.closePath();
      ctx.fillStyle = 'rgba(148, 197, 255, 0.045)';
      ctx.fill();
    }

    // Concentric metallic & golden inlay rings
    const rings = [
      { r: size * 0.46, w: 6, color: 'rgba(250, 204, 21, 0.65)' },
      { r: size * 0.41, w: 2, color: 'rgba(56, 189, 248, 0.45)' },
      { r: size * 0.28, w: 3, color: 'rgba(250, 204, 21, 0.4)' },
      { r: size * 0.16, w: 2.5, color: 'rgba(56, 189, 248, 0.5)' },
    ];
    for (const ring of rings) {
      ctx.beginPath();
      ctx.arc(0, 0, ring.r, 0, Math.PI * 2);
      ctx.lineWidth = ring.w;
      ctx.strokeStyle = ring.color;
      ctx.stroke();
    }

    // Center 8-point championship star medallion
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? size * 0.13 : size * 0.055;
      const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
    ctx.stroke();

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size * 0.5;
    const grad = ctx.createRadialGradient(cx, cx, 4, cx, cx, cx);
    grad.addColorStop(0, 'rgba(3, 7, 18, 0.72)');
    grad.addColorStop(0.55, 'rgba(5, 11, 26, 0.36)');
    grad.addColorStop(1, 'rgba(5, 11, 26, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBannerTexture(primaryHex: string, goldHex: string): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, primaryHex);
    grad.addColorStop(1, '#091430');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Side gold trim borders
    ctx.fillStyle = goldHex;
    ctx.fillRect(6, 0, 5, h);
    ctx.fillRect(w - 11, 0, 5, h);

    // Center diamond crest
    ctx.save();
    ctx.translate(w * 0.5, h * 0.42);
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(26, 0);
    ctx.lineTo(0, 34);
    ctx.lineTo(-26, 0);
    ctx.closePath();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = goldHex;
    ctx.stroke();

    // Inner star dot
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fillStyle = goldHex;
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTwilightSkyDome(): THREE.Mesh {
  const geom = new THREE.SphereGeometry(42, 24, 16);
  const pos = geom.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const zenithCol = new THREE.Color(0x0b1736);
  const midCol = new THREE.Color(0x112554);
  const horizonCol = new THREE.Color(0x1b3b7a);
  const lowerCol = new THREE.Color(0x070f24);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ny = pos.getY(i) / 42; // -1..1
    if (ny >= 0.25) {
      const t = Math.min(1, (ny - 0.25) / 0.75);
      tmp.copy(midCol).lerp(zenithCol, t);
    } else if (ny >= -0.08) {
      const t = (ny + 0.08) / 0.33;
      tmp.copy(horizonCol).lerp(midCol, t);
    } else {
      const t = Math.min(1, (-0.08 - ny) / 0.45);
      tmp.copy(horizonCol).lerp(lowerCol, t);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });

  const skyDome = new THREE.Mesh(geom, mat);
  skyDome.name = 'victory_sky_dome';
  skyDome.renderOrder = -10;
  return skyDome;
}

export function buildVictoryStage(
  scene: THREE.Scene,
  playerCount: number,
  playerSpacing: number,
  winnerIdx: number
): VictoryStageHandle {
  const group = new THREE.Group();
  group.name = 'victory_championship_stage';

  const texturesToDispose: THREE.Texture[] = [];
  const deckTex = createArenaDeckTexture();
  const shadowTex = createContactShadowTexture();
  const blueBannerTex = createBannerTexture('#1d4ed8', '#facc15');
  const goldBannerTex = createBannerTexture('#92400e', '#fef08a');
  texturesToDispose.push(deckTex, shadowTex, blueBannerTex, goldBannerTex);

  // Seamless atmospheric fog matching lower-horizon twilight sky
  scene.fog = new THREE.FogExp2(0x112554, 0.022);

  // Sky Dome matching CSS header gradient seam cleanly
  const skyDome = createTwilightSkyDome();
  group.add(skyDome);

  // Calibrated Three-Point + Stage Lighting (no harsh white blowout)
  const hemiLight = new THREE.HemisphereLight(0xa5c8ff, 0x162447, 1.05);
  group.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff4d6, 1.45);
  keyLight.position.set(3.8, 7.0, 6.0);
  group.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
  rimLight.position.set(-4.5, 4.2, -5.5);
  group.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0xc7d2fe, 0.48);
  fillLight.position.set(-5.0, 2.5, 4.0);
  group.add(fillLight);

  // Shared stage PBR materials
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.55,
    roughness: 0.42,
  });
  const cobaltArmorMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    metalness: 0.48,
    roughness: 0.34,
  });
  const slateTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.65,
    roughness: 0.28,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.88,
    roughness: 0.22,
    emissive: 0x92400e,
    emissiveIntensity: 0.22,
  });
  const cyanGlowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
  });
  const goldGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
  });

  // 1. Multi-Tiered Grand Championship Plaza
  const stageWidthRadius = Math.max(4.6, ((playerCount - 1) * playerSpacing) * 0.5 + 1.85);

  const tier1 = new THREE.Mesh(
    new THREE.CylinderGeometry(stageWidthRadius + 1.15, stageWidthRadius + 1.4, 0.34, 48),
    obsidianMat
  );
  tier1.position.set(0, -1.24, -0.3);
  group.add(tier1);

  const tier2 = new THREE.Mesh(
    new THREE.CylinderGeometry(stageWidthRadius + 0.5, stageWidthRadius + 0.72, 0.24, 48),
    cobaltArmorMat
  );
  tier2.position.set(0, -0.96, -0.3);
  group.add(tier2);

  const tier2GoldRing = new THREE.Mesh(
    new THREE.TorusGeometry(stageWidthRadius + 0.52, 0.032, 8, 64),
    goldTrimMat
  );
  tier2GoldRing.rotation.x = Math.PI / 2;
  tier2GoldRing.position.set(0, -0.84, -0.3);
  group.add(tier2GoldRing);

  const deckSideMat = slateTrimMat;
  const deckTopMat = new THREE.MeshStandardMaterial({
    map: deckTex,
    metalness: 0.35,
    roughness: 0.38,
  });
  const mainDeck = new THREE.Mesh(
    new THREE.CylinderGeometry(stageWidthRadius, stageWidthRadius + 0.14, 0.22, 56),
    [deckSideMat, deckTopMat, obsidianMat]
  );
  // Deck center at -0.78, height 0.22 => exact top surface = -0.67
  mainDeck.position.set(0, -0.78, -0.3);
  group.add(mainDeck);

  const deckRimRing = new THREE.Mesh(
    new THREE.TorusGeometry(stageWidthRadius + 0.01, 0.028, 8, 64),
    cyanGlowMat
  );
  deckRimRing.rotation.x = Math.PI / 2;
  deckRimRing.position.set(0, -0.67, -0.3);
  group.add(deckRimRing);

  // 2. Illuminated Individual Player Podium Pads + Contact Shadows
  const DECK_TOP_Y = -0.67;
  const LOSER_PAD_HEIGHT = 0.12;
  const WINNER_PAD_HEIGHT = 0.35;
  const padTopY = DECK_TOP_Y + LOSER_PAD_HEIGHT; // -0.55
  const winnerPadTopY = DECK_TOP_Y + WINNER_PAD_HEIGHT; // -0.32

  const shadowDiscs: THREE.Mesh[] = [];
  const shadowGeom = new THREE.PlaneGeometry(0.95, 0.95);

  const hasWinner = winnerIdx >= 0 && winnerIdx < playerCount;
  const winnerX = hasWinner ? (winnerIdx - (playerCount - 1) / 2) * playerSpacing : 0;

  let winnerAuraRing: THREE.Mesh | null = null;
  let winnerBeamMesh: THREE.Mesh | null = null;

  for (let idx = 0; idx < playerCount; idx++) {
    const posX = (idx - (playerCount - 1) / 2) * playerSpacing;
    const isWinner = idx === winnerIdx;
    const padZ = isWinner ? 0.18 : 0.12;

    if (isWinner) {
      // Lower bronze-cobalt octagonal plinth
      const lowerStep = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.76, 0.18, 8),
        cobaltArmorMat
      );
      lowerStep.position.set(posX, DECK_TOP_Y + 0.09, padZ);
      group.add(lowerStep);

      // Upper golden pedestal
      const upperStep = new THREE.Mesh(
        new THREE.CylinderGeometry(0.58, 0.64, 0.17, 8),
        slateTrimMat
      );
      upperStep.position.set(posX, DECK_TOP_Y + 0.265, padZ);
      group.add(upperStep);

      // Beveled golden collar on top edge of winner dais
      const goldCapRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.575, 0.032, 8, 8),
        goldTrimMat
      );
      goldCapRing.rotation.x = Math.PI / 2;
      goldCapRing.rotation.z = Math.PI / 8;
      goldCapRing.position.set(posX, winnerPadTopY - 0.006, padZ);
      group.add(goldCapRing);

      // Soft pulsing golden floor halo around winner dais base
      winnerAuraRing = new THREE.Mesh(
        new THREE.RingGeometry(0.78, 0.92, 32),
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      winnerAuraRing.rotation.x = -Math.PI / 2;
      winnerAuraRing.position.set(posX, DECK_TOP_Y + 0.008, padZ);
      group.add(winnerAuraRing);

      // Soft translucent golden spotlight beam cone over the winner
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.085,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      winnerBeamMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.88, 3.8, 24, 1, true),
        beamMat
      );
      winnerBeamMesh.position.set(posX, winnerPadTopY + 1.9, padZ);
      group.add(winnerBeamMesh);

      // Warm golden spotlight over champion
      const winnerSpot = new THREE.PointLight(0xfbbf24, 2.2, 7.5);
      winnerSpot.position.set(posX, winnerPadTopY + 2.35, padZ + 0.65);
      group.add(winnerSpot);
    } else {
      // Sleek octagonal runner-up pad
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.54, 0.62, LOSER_PAD_HEIGHT, 8),
        slateTrimMat
      );
      pad.position.set(posX, DECK_TOP_Y + LOSER_PAD_HEIGHT * 0.5, padZ);
      group.add(pad);

      const padRim = new THREE.Mesh(
        new THREE.TorusGeometry(0.535, 0.02, 6, 8),
        cyanGlowMat
      );
      padRim.rotation.x = Math.PI / 2;
      padRim.rotation.z = Math.PI / 8;
      padRim.position.set(posX, padTopY - 0.004, padZ);
      group.add(padRim);
    }

    // Grounded contact shadow disc directly on top of the pad
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const shadowDisc = new THREE.Mesh(shadowGeom, shadowMat);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.set(posX, (isWinner ? winnerPadTopY : padTopY) + 0.005, padZ);
    group.add(shadowDisc);
    shadowDiscs.push(shadowDisc);
  }

  // 3. Central Championship Triumph Arch & Floating Trophy Crest (behind center stage)
  const archGroup = new THREE.Group();
  const archZ = -2.15;
  const archHalfSpan = 1.85;
  const archBaseTopY = 0.72;

  for (const s of [-1, 1]) {
    const pylonBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 1.48, 0.42),
      obsidianMat
    );
    pylonBase.position.set(s * archHalfSpan, DECK_TOP_Y + 0.74, archZ);
    archGroup.add(pylonBase);

    const pylonTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.12, 0.46),
      goldTrimMat
    );
    pylonTrim.position.set(s * archHalfSpan, archBaseTopY + 0.02, archZ);
    archGroup.add(pylonTrim);

    const lightStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 1.18, 0.06),
      goldGlowMat
    );
    lightStrip.position.set(s * archHalfSpan, DECK_TOP_Y + 0.72, archZ + 0.21);
    archGroup.add(lightStrip);
  }

  // Sweeping Golden Arch Crown
  const crownArch = new THREE.Mesh(
    new THREE.TorusGeometry(archHalfSpan, 0.095, 10, 36, Math.PI),
    goldTrimMat
  );
  crownArch.position.set(0, archBaseTopY + 0.04, archZ);
  archGroup.add(crownArch);

  const innerCyanArch = new THREE.Mesh(
    new THREE.TorusGeometry(archHalfSpan - 0.16, 0.028, 8, 36, Math.PI),
    cyanGlowMat
  );
  innerCyanArch.position.set(0, archBaseTopY + 0.04, archZ + 0.05);
  archGroup.add(innerCyanArch);

  // Rotating Star Crest at Arch Apex
  const archCrest = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    goldTrimMat
  );
  archCrest.position.set(0, archBaseTopY + archHalfSpan + 0.12, archZ + 0.06);
  archGroup.add(archCrest);

  group.add(archGroup);

  // Floating Golden Trophy Display Pedestal Ring (Trophy lands cleanly here!)
  const trophyTargetPos = new THREE.Vector3(0, 1.72, -1.62);
  const trophyDisplayRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.032, 8, 32),
    goldTrimMat
  );
  trophyDisplayRing.rotation.x = Math.PI / 2;
  trophyDisplayRing.position.set(trophyTargetPos.x, trophyTargetPos.y - 0.05, trophyTargetPos.z);
  group.add(trophyDisplayRing);

  const trophyDisplayGlow = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.40, 32),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  trophyDisplayGlow.rotation.x = -Math.PI / 2;
  trophyDisplayGlow.position.set(trophyTargetPos.x, trophyTargetPos.y - 0.055, trophyTargetPos.z);
  group.add(trophyDisplayGlow);

  // 4. Curved Stadium Colonnade Wall, Fluted Pillars & Hanging Pennants
  const colonnadeRadius = Math.max(5.1, stageWidthRadius + 0.35);
  const pillarCount = 7;
  const startAngle = -Math.PI * 0.38;
  const endAngle = Math.PI * 0.38;
  const bannerMeshes: THREE.Mesh[] = [];
  const bannerGeom = new THREE.PlaneGeometry(0.56, 1.28);
  // Shift geometry down so top edge acts as hinge pivot
  bannerGeom.translate(0, -0.64, 0);

  for (let i = 0; i < pillarCount; i++) {
    const t = i / (pillarCount - 1);
    const angle = startAngle + t * (endAngle - startAngle);
    const px = Math.sin(angle) * colonnadeRadius;
    const pz = -Math.cos(angle) * colonnadeRadius - 0.25;

    // Skip center pillar so Triumph Arch stands unobstructed
    if (Math.abs(px) < 1.2) continue;

    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.21, 3.25, 10),
      obsidianMat
    );
    pillar.position.set(px, DECK_TOP_Y + 1.625, pz);
    group.add(pillar);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.18, 0.16, 10),
      goldTrimMat
    );
    cap.position.set(px, DECK_TOP_Y + 3.28, pz);
    group.add(cap);

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      i % 2 === 0 ? cyanGlowMat : goldGlowMat
    );
    orb.position.set(px, DECK_TOP_Y + 3.45, pz);
    group.add(orb);

    const pillarStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 2.55, 0.04),
      cyanGlowMat
    );
    pillarStripe.position.set(px, DECK_TOP_Y + 1.6, pz);
    pillarStripe.lookAt(0, DECK_TOP_Y + 1.6, 0.2);
    group.add(pillarStripe);

    // Hang pennant banner on inner face of pillars
    const bannerMat = new THREE.MeshStandardMaterial({
      map: i % 2 === 0 ? blueBannerTex : goldBannerTex,
      roughness: 0.65,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    const banner = new THREE.Mesh(bannerGeom, bannerMat);
    banner.rotation.order = 'YXZ';
    banner.position.set(px * 0.96, DECK_TOP_Y + 3.05, pz * 0.96 + 0.18);
    banner.lookAt(0, DECK_TOP_Y + 3.05, 0.5);
    banner.userData.baseRotY = banner.rotation.y;
    banner.userData.phase = i * 0.9;
    group.add(banner);
    bannerMeshes.push(banner);
  }

  // Curved Stadium Parapet Arc behind stage
  const parapetWall = new THREE.Mesh(
    new THREE.CylinderGeometry(
      colonnadeRadius + 0.15,
      colonnadeRadius + 0.22,
      0.56,
      36,
      1,
      true,
      Math.PI - endAngle,
      endAngle - startAngle
    ),
    cobaltArmorMat
  );
  parapetWall.material = cobaltArmorMat.clone();
  parapetWall.material.side = THREE.DoubleSide;
  parapetWall.position.set(0, DECK_TOP_Y + 0.28, -0.25);
  group.add(parapetWall);

  // 5. Flanking Stadium Floodlight Pylon Towers
  const towerX = Math.max(4.1, stageWidthRadius - 0.15);
  for (const s of [-1, 1]) {
    const towerGroup = new THREE.Group();
    towerGroup.position.set(s * towerX, DECK_TOP_Y, -0.95);
    towerGroup.rotation.y = -s * 0.38;

    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.13, 3.65, 8),
      slateTrimMat
    );
    mast.position.y = 1.825;
    towerGroup.add(mast);

    const headPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.44, 0.12),
      obsidianMat
    );
    headPanel.position.set(0, 3.55, 0.04);
    headPanel.rotation.x = 0.34;
    towerGroup.add(headPanel);

    for (let lx = -1; lx <= 1; lx += 2) {
      for (let ly = -1; ly <= 1; ly += 2) {
        const lamp = new THREE.Mesh(
          new THREE.PlaneGeometry(0.24, 0.14),
          goldGlowMat
        );
        lamp.position.set(lx * 0.17, 3.55 + ly * 0.09, 0.105);
        lamp.rotation.x = 0.34;
        towerGroup.add(lamp);
      }
    }

    group.add(towerGroup);
  }

  // 6. Gentle Rising Golden Victory Sparkles around Winner Dais
  const embers: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; speed: number; phase: number }> = [];
  if (hasWinner) {
    const emberGeom = new THREE.SphereGeometry(0.032, 6, 6);
    const emberMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.72,
    });
    for (let e = 0; e < 14; e++) {
      const a = (e / 14) * Math.PI * 2;
      const r = 0.55 + (e % 3) * 0.22;
      const m = new THREE.Mesh(emberGeom, emberMat);
      m.position.set(
        winnerX + Math.cos(a) * r,
        winnerPadTopY + ((e * 0.27) % 2.1),
        0.18 + Math.sin(a) * r
      );
      group.add(m);
      embers.push({
        mesh: m,
        baseX: winnerX + Math.cos(a) * r,
        baseZ: 0.18 + Math.sin(a) * r,
        speed: 0.35 + (e % 4) * 0.1,
        phase: e * 0.65,
      });
    }
  }

  scene.add(group);

  const update = (dt: number, elapsed: number) => {
    // Slow, dignified Triumph Crest rotation
    archCrest.rotation.y = elapsed * 0.85;
    archCrest.position.y = archBaseTopY + archHalfSpan + 0.12 + Math.sin(elapsed * 1.4) * 0.04;

    // Trophy Display Ring subtle pulse
    trophyDisplayRing.rotation.z = elapsed * 0.4;
    const ringMat = trophyDisplayGlow.material as THREE.MeshBasicMaterial;
    ringMat.opacity = 0.28 + Math.sin(elapsed * 2.0) * 0.08;

    // Gentle winner dais aura & spotlight beam breathe (slow, zero strobe)
    if (winnerAuraRing) {
      const auraScale = 1.0 + Math.sin(elapsed * 1.8) * 0.04;
      winnerAuraRing.scale.set(auraScale, auraScale, 1);
      (winnerAuraRing.material as THREE.MeshBasicMaterial).opacity =
        0.38 + Math.sin(elapsed * 1.8) * 0.1;
    }
    if (winnerBeamMesh) {
      (winnerBeamMesh.material as THREE.MeshBasicMaterial).opacity =
        0.075 + Math.sin(elapsed * 1.6) * 0.018;
    }

    // Smooth silky pennant banner breeze sway
    for (let i = 0; i < bannerMeshes.length; i++) {
      const b = bannerMeshes[i];
      b.rotation.x = Math.sin(elapsed * 1.15 + (b.userData.phase as number)) * 0.045;
    }

    // Gentle drifting golden victory embers
    for (let i = 0; i < embers.length; i++) {
      const em = embers[i];
      em.mesh.position.y += em.speed * dt;
      if (em.mesh.position.y > winnerPadTopY + 2.25) {
        em.mesh.position.y = winnerPadTopY + 0.05;
      }
      em.mesh.position.x = em.baseX + Math.sin(elapsed * 1.1 + em.phase) * 0.08;
      em.mesh.position.z = em.baseZ + Math.cos(elapsed * 1.0 + em.phase) * 0.08;
    }
  };

  const dispose = () => {
    for (const tex of texturesToDispose) {
      tex.dispose();
    }
  };

  return {
    group,
    padTopY,
    winnerPadTopY,
    trophyTargetPos,
    shadowDiscs,
    update,
    dispose,
  };
}

export function buildTeamVictoryStage(
  scene: THREE.Scene,
  playerCount: number,
  playerSpacing: number,
  winningTeam: 'blue' | 'red' | 'draw'
): VictoryStageHandle {
  const group = new THREE.Group();
  group.name = 'deathmatch_team_victory_stage';

  const isRed = winningTeam === 'red';
  const isDraw = winningTeam === 'draw';

  const primaryBannerHex = isRed ? '#b91c1c' : isDraw ? '#475569' : '#1d4ed8';
  const teamAccentHex = isRed ? 0xf87171 : isDraw ? 0xfacc15 : 0x38bdf8;
  const teamArmorHex = isRed ? 0x7f1d1d : isDraw ? 0x334155 : 0x1e3a8a;
  const teamAuraHex = isRed ? 0xef4444 : isDraw ? 0xfacc15 : 0x3b82f6;

  const texturesToDispose: THREE.Texture[] = [];
  const deckTex = createArenaDeckTexture();
  const shadowTex = createContactShadowTexture();
  const teamBannerTex = createBannerTexture(primaryBannerHex, '#facc15');
  const goldBannerTex = createBannerTexture('#92400e', '#fef08a');
  texturesToDispose.push(deckTex, shadowTex, teamBannerTex, goldBannerTex);

  scene.fog = new THREE.FogExp2(0x112554, 0.022);

  const skyDome = createTwilightSkyDome();
  group.add(skyDome);

  const hemiLight = new THREE.HemisphereLight(0xa5c8ff, 0x162447, 1.05);
  group.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff4d6, 1.45);
  keyLight.position.set(3.8, 7.0, 6.0);
  group.add(keyLight);

  const rimLight = new THREE.DirectionalLight(teamAccentHex, 0.95);
  rimLight.position.set(-4.5, 4.2, -5.5);
  group.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0xc7d2fe, 0.5);
  fillLight.position.set(-5.0, 2.5, 4.0);
  group.add(fillLight);

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.55,
    roughness: 0.42,
  });
  const teamArmorMat = new THREE.MeshStandardMaterial({
    color: teamArmorHex,
    metalness: 0.48,
    roughness: 0.34,
  });
  const slateTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.65,
    roughness: 0.28,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.88,
    roughness: 0.22,
    emissive: 0x92400e,
    emissiveIntensity: 0.22,
  });
  const teamGlowMat = new THREE.MeshBasicMaterial({
    color: teamAccentHex,
  });
  const goldGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
  });

  const safeCount = Math.max(0, playerCount);
  const stageWidthRadius = Math.max(4.6, ((Math.max(1, safeCount) - 1) * playerSpacing) * 0.5 + 1.85);

  const tier1 = new THREE.Mesh(
    new THREE.CylinderGeometry(stageWidthRadius + 1.15, stageWidthRadius + 1.4, 0.34, 48),
    obsidianMat
  );
  tier1.position.set(0, -1.24, -0.3);
  group.add(tier1);

  const tier2 = new THREE.Mesh(
    new THREE.CylinderGeometry(stageWidthRadius + 0.5, stageWidthRadius + 0.72, 0.24, 48),
    teamArmorMat
  );
  tier2.position.set(0, -0.96, -0.3);
  group.add(tier2);

  const tier2GoldRing = new THREE.Mesh(
    new THREE.TorusGeometry(stageWidthRadius + 0.52, 0.032, 8, 64),
    goldTrimMat
  );
  tier2GoldRing.rotation.x = Math.PI / 2;
  tier2GoldRing.position.set(0, -0.84, -0.3);
  group.add(tier2GoldRing);

  const deckTopMat = new THREE.MeshStandardMaterial({
    map: deckTex,
    metalness: 0.35,
    roughness: 0.38,
  });
  const mainDeck = new THREE.Mesh(
    new THREE.CylinderGeometry(stageWidthRadius, stageWidthRadius + 0.14, 0.22, 56),
    [slateTrimMat, deckTopMat, obsidianMat]
  );
  mainDeck.position.set(0, -0.78, -0.3);
  group.add(mainDeck);

  const deckRimRing = new THREE.Mesh(
    new THREE.TorusGeometry(stageWidthRadius + 0.01, 0.028, 8, 64),
    teamGlowMat
  );
  deckRimRing.rotation.x = Math.PI / 2;
  deckRimRing.position.set(0, -0.67, -0.3);
  group.add(deckRimRing);

  const DECK_TOP_Y = -0.67;
  const CHAMPION_PAD_HEIGHT = 0.32;
  const padTopY = DECK_TOP_Y + CHAMPION_PAD_HEIGHT;
  const winnerPadTopY = padTopY;

  const shadowDiscs: THREE.Mesh[] = [];
  const shadowGeom = new THREE.PlaneGeometry(0.95, 0.95);
  const auraRings: THREE.Mesh[] = [];
  const beamMeshes: THREE.Mesh[] = [];
  const embers: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; speed: number; phase: number }> = [];

  if (safeCount > 0) {
    const emberGeom = new THREE.SphereGeometry(0.03, 6, 6);
    const emberMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.72,
    });

    for (let idx = 0; idx < safeCount; idx++) {
      const posX = (idx - (safeCount - 1) / 2) * playerSpacing;
      const padZ = 0.16;

      const lowerStep = new THREE.Mesh(
        new THREE.CylinderGeometry(0.64, 0.72, 0.16, 8),
        teamArmorMat
      );
      lowerStep.position.set(posX, DECK_TOP_Y + 0.08, padZ);
      group.add(lowerStep);

      const upperStep = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.61, 0.16, 8),
        slateTrimMat
      );
      upperStep.position.set(posX, DECK_TOP_Y + 0.24, padZ);
      group.add(upperStep);

      const goldCapRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.555, 0.03, 8, 8),
        goldTrimMat
      );
      goldCapRing.rotation.x = Math.PI / 2;
      goldCapRing.rotation.z = Math.PI / 8;
      goldCapRing.position.set(posX, winnerPadTopY - 0.005, padZ);
      group.add(goldCapRing);

      const auraRing = new THREE.Mesh(
        new THREE.RingGeometry(0.74, 0.87, 32),
        new THREE.MeshBasicMaterial({
          color: teamAuraHex,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      auraRing.rotation.x = -Math.PI / 2;
      auraRing.position.set(posX, DECK_TOP_Y + 0.008, padZ);
      group.add(auraRing);
      auraRings.push(auraRing);

      const beamMat = new THREE.MeshBasicMaterial({
        color: teamAccentHex,
        transparent: true,
        opacity: 0.065,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const beamMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.8, 3.6, 20, 1, true),
        beamMat
      );
      beamMesh.position.set(posX, winnerPadTopY + 1.8, padZ);
      group.add(beamMesh);
      beamMeshes.push(beamMesh);

      const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const shadowDisc = new THREE.Mesh(shadowGeom, shadowMat);
      shadowDisc.rotation.x = -Math.PI / 2;
      shadowDisc.position.set(posX, winnerPadTopY + 0.005, padZ);
      group.add(shadowDisc);
      shadowDiscs.push(shadowDisc);

      for (let e = 0; e < 3; e++) {
        const a = ((idx * 3 + e) / (safeCount * 3)) * Math.PI * 2;
        const r = 0.5 + (e % 2) * 0.18;
        const m = new THREE.Mesh(emberGeom, emberMat);
        m.position.set(
          posX + Math.cos(a) * r,
          winnerPadTopY + ((e * 0.6) % 1.9),
          padZ + Math.sin(a) * r
        );
        group.add(m);
        embers.push({
          mesh: m,
          baseX: posX + Math.cos(a) * r,
          baseZ: padZ + Math.sin(a) * r,
          speed: 0.35 + (e % 3) * 0.12,
          phase: idx * 0.8 + e * 0.65,
        });
      }
    }

    const teamSpot = new THREE.PointLight(0xfbbf24, 2.1, 10);
    teamSpot.position.set(0, winnerPadTopY + 2.5, 1.1);
    group.add(teamSpot);
  }

  // Central Championship Triumph Arch & Trophy Crest
  const archGroup = new THREE.Group();
  const archZ = -2.15;
  const archHalfSpan = 1.85;
  const archBaseTopY = 0.72;

  for (const s of [-1, 1]) {
    const pylonBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.48, 0.42), obsidianMat);
    pylonBase.position.set(s * archHalfSpan, DECK_TOP_Y + 0.74, archZ);
    archGroup.add(pylonBase);

    const pylonTrim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.46), goldTrimMat);
    pylonTrim.position.set(s * archHalfSpan, archBaseTopY + 0.02, archZ);
    archGroup.add(pylonTrim);

    const lightStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.18, 0.06), goldGlowMat);
    lightStrip.position.set(s * archHalfSpan, DECK_TOP_Y + 0.72, archZ + 0.21);
    archGroup.add(lightStrip);
  }

  const crownArch = new THREE.Mesh(
    new THREE.TorusGeometry(archHalfSpan, 0.095, 10, 36, Math.PI),
    goldTrimMat
  );
  crownArch.position.set(0, archBaseTopY + 0.04, archZ);
  archGroup.add(crownArch);

  const innerTeamArch = new THREE.Mesh(
    new THREE.TorusGeometry(archHalfSpan - 0.16, 0.028, 8, 36, Math.PI),
    teamGlowMat
  );
  innerTeamArch.position.set(0, archBaseTopY + 0.04, archZ + 0.05);
  archGroup.add(innerTeamArch);

  const archCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), goldTrimMat);
  archCrest.position.set(0, archBaseTopY + archHalfSpan + 0.12, archZ + 0.06);
  archGroup.add(archCrest);
  group.add(archGroup);

  const trophyTargetPos = new THREE.Vector3(0, 1.72, -1.62);
  const trophyDisplayRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.032, 8, 32),
    goldTrimMat
  );
  trophyDisplayRing.rotation.x = Math.PI / 2;
  trophyDisplayRing.position.set(trophyTargetPos.x, trophyTargetPos.y - 0.05, trophyTargetPos.z);
  group.add(trophyDisplayRing);

  const trophyDisplayGlow = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.4, 32),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  trophyDisplayGlow.rotation.x = -Math.PI / 2;
  trophyDisplayGlow.position.set(trophyTargetPos.x, trophyTargetPos.y - 0.055, trophyTargetPos.z);
  group.add(trophyDisplayGlow);

  // Curved Stadium Colonnade Wall & Team Banners
  const colonnadeRadius = Math.max(5.1, stageWidthRadius + 0.35);
  const pillarCount = 7;
  const startAngle = -Math.PI * 0.38;
  const endAngle = Math.PI * 0.38;
  const bannerMeshes: THREE.Mesh[] = [];
  const bannerGeom = new THREE.PlaneGeometry(0.56, 1.28);
  bannerGeom.translate(0, -0.64, 0);

  for (let i = 0; i < pillarCount; i++) {
    const t = i / (pillarCount - 1);
    const angle = startAngle + t * (endAngle - startAngle);
    const px = Math.sin(angle) * colonnadeRadius;
    const pz = -Math.cos(angle) * colonnadeRadius - 0.25;
    if (Math.abs(px) < 1.2) continue;

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 3.25, 10), obsidianMat);
    pillar.position.set(px, DECK_TOP_Y + 1.625, pz);
    group.add(pillar);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.16, 10), goldTrimMat);
    cap.position.set(px, DECK_TOP_Y + 3.28, pz);
    group.add(cap);

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      i % 2 === 0 ? teamGlowMat : goldGlowMat
    );
    orb.position.set(px, DECK_TOP_Y + 3.45, pz);
    group.add(orb);

    const pillarStripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.55, 0.04), teamGlowMat);
    pillarStripe.position.set(px, DECK_TOP_Y + 1.6, pz);
    pillarStripe.lookAt(0, DECK_TOP_Y + 1.6, 0.2);
    group.add(pillarStripe);

    const bannerMat = new THREE.MeshStandardMaterial({
      map: i % 2 === 0 ? teamBannerTex : goldBannerTex,
      roughness: 0.65,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    const banner = new THREE.Mesh(bannerGeom, bannerMat);
    banner.rotation.order = 'YXZ';
    banner.position.set(px * 0.96, DECK_TOP_Y + 3.05, pz * 0.96 + 0.18);
    banner.lookAt(0, DECK_TOP_Y + 3.05, 0.5);
    banner.userData.phase = i * 0.9;
    group.add(banner);
    bannerMeshes.push(banner);
  }

  const parapetWall = new THREE.Mesh(
    new THREE.CylinderGeometry(
      colonnadeRadius + 0.15,
      colonnadeRadius + 0.22,
      0.56,
      36,
      1,
      true,
      Math.PI - endAngle,
      endAngle - startAngle
    ),
    teamArmorMat.clone()
  );
  parapetWall.material.side = THREE.DoubleSide;
  parapetWall.position.set(0, DECK_TOP_Y + 0.28, -0.25);
  group.add(parapetWall);

  const towerX = Math.max(4.1, stageWidthRadius - 0.15);
  for (const s of [-1, 1]) {
    const towerGroup = new THREE.Group();
    towerGroup.position.set(s * towerX, DECK_TOP_Y, -0.95);
    towerGroup.rotation.y = -s * 0.38;

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 3.65, 8), slateTrimMat);
    mast.position.y = 1.825;
    towerGroup.add(mast);

    const headPanel = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.12), obsidianMat);
    headPanel.position.set(0, 3.55, 0.04);
    headPanel.rotation.x = 0.34;
    towerGroup.add(headPanel);

    for (let lx = -1; lx <= 1; lx += 2) {
      for (let ly = -1; ly <= 1; ly += 2) {
        const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.14), goldGlowMat);
        lamp.position.set(lx * 0.17, 3.55 + ly * 0.09, 0.105);
        lamp.rotation.x = 0.34;
        towerGroup.add(lamp);
      }
    }
    group.add(towerGroup);
  }

  scene.add(group);

  const update = (dt: number, elapsed: number) => {
    archCrest.rotation.y = elapsed * 0.85;
    archCrest.position.y = archBaseTopY + archHalfSpan + 0.12 + Math.sin(elapsed * 1.4) * 0.04;

    trophyDisplayRing.rotation.z = elapsed * 0.4;
    (trophyDisplayGlow.material as THREE.MeshBasicMaterial).opacity = 0.28 + Math.sin(elapsed * 2.0) * 0.08;

    for (let i = 0; i < auraRings.length; i++) {
      const auraRing = auraRings[i];
      const auraScale = 1.0 + Math.sin(elapsed * 1.8 + i * 0.4) * 0.04;
      auraRing.scale.set(auraScale, auraScale, 1);
      (auraRing.material as THREE.MeshBasicMaterial).opacity =
        0.36 + Math.sin(elapsed * 1.8 + i * 0.4) * 0.09;
    }

    for (let i = 0; i < beamMeshes.length; i++) {
      (beamMeshes[i].material as THREE.MeshBasicMaterial).opacity =
        0.058 + Math.sin(elapsed * 1.6 + i * 0.5) * 0.015;
    }

    for (let i = 0; i < bannerMeshes.length; i++) {
      const b = bannerMeshes[i];
      b.rotation.x = Math.sin(elapsed * 1.15 + (b.userData.phase as number)) * 0.045;
    }

    for (let i = 0; i < embers.length; i++) {
      const em = embers[i];
      em.mesh.position.y += em.speed * dt;
      if (em.mesh.position.y > winnerPadTopY + 2.2) {
        em.mesh.position.y = winnerPadTopY + 0.05;
      }
      em.mesh.position.x = em.baseX + Math.sin(elapsed * 1.1 + em.phase) * 0.08;
      em.mesh.position.z = em.baseZ + Math.cos(elapsed * 1.0 + em.phase) * 0.08;
    }
  };

  const dispose = () => {
    for (const tex of texturesToDispose) {
      tex.dispose();
    }
  };

  return {
    group,
    padTopY,
    winnerPadTopY,
    trophyTargetPos,
    shadowDiscs,
    update,
    dispose,
  };
}
