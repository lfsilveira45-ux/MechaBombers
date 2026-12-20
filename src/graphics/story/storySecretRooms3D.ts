/**
 * MechaBombers - Dedicated 3D Themed Secret Rooms (All 10 Planetary Sectors)
 *
 * Each planetary sector features a custom architectural Secret Vault with:
 * - Procedural painted diffuse + bump CanvasTextures tailored to the biome
 * - Perimeter walls with an authentic 3-tile doorway gap aligned to the breakable entrance
 * - Custom themed archway lintel, sculpted floor mosaic, 3 treasure pedestals, & interior props
 * - Full themed roof / ceiling that smoothly turns transparent along with the walls when a player enters
 */

import * as THREE from 'three';
import type { GameState } from '../../game/engine/types';
import type { StorySecretVault, StorySectorId } from '../../game/story/storyTypes';
import { disposeObjectSafely } from '../outlineUtils';
import { getSculptTextures } from './storySculptKit';

interface ThemeRoomSpec {
  wallBase: string;
  wallAccent: string;
  wallPattern: 'stone' | 'sandstone' | 'candy' | 'steel' | 'bio' | 'ice' | 'magma' | 'gothic' | 'neon' | 'alloy';
  roofColor: number;
  roofAccent: number;
  floorColor: number;
  floorRim: number;
  trimColor: number;
  emissiveColor: number;
  pedestalColor: number;
  roofStyle: 'pitched' | 'pyramid' | 'dome' | 'vault' | 'crystal' | 'gothic' | 'flat_tech';
  wallMetal: number;
  wallRough: number;
}

const ROOM_THEMES: Record<StorySectorId, ThemeRoomSpec> = {
  meadow: {
    wallBase: '#4d6b47',
    wallAccent: '#84cc16',
    wallPattern: 'stone',
    roofColor: 0x365314,
    roofAccent: 0xa3e635,
    floorColor: 0x44403c,
    floorRim: 0x65a30d,
    trimColor: 0x854d0e,
    emissiveColor: 0x86efac,
    pedestalColor: 0x78716c,
    roofStyle: 'pitched',
    wallMetal: 0.12,
    wallRough: 0.78,
  },
  desert: {
    wallBase: '#d6a55a',
    wallAccent: '#facc15',
    wallPattern: 'sandstone',
    roofColor: 0xb45309,
    roofAccent: 0xfde047,
    floorColor: 0x92400e,
    floorRim: 0xfacc15,
    trimColor: 0xf59e0b,
    emissiveColor: 0xfde047,
    pedestalColor: 0xd97706,
    roofStyle: 'pyramid',
    wallMetal: 0.25,
    wallRough: 0.62,
  },
  candy_park: {
    wallBase: '#f472b6',
    wallAccent: '#fff1f2',
    wallPattern: 'candy',
    roofColor: 0xec4899,
    roofAccent: 0xfef08a,
    floorColor: 0xfbcfe8,
    floorRim: 0x38bdf8,
    trimColor: 0xfef3c7,
    emissiveColor: 0xf9a8d4,
    pedestalColor: 0xfdf2f8,
    roofStyle: 'dome',
    wallMetal: 0.1,
    wallRough: 0.42,
  },
  factory: {
    wallBase: '#475569',
    wallAccent: '#f59e0b',
    wallPattern: 'steel',
    roofColor: 0x334155,
    roofAccent: 0xd97706,
    floorColor: 0x1e293b,
    floorRim: 0xf59e0b,
    trimColor: 0xb45309,
    emissiveColor: 0xfbbf24,
    pedestalColor: 0x64748b,
    roofStyle: 'vault',
    wallMetal: 0.68,
    wallRough: 0.38,
  },
  toxic_sewer: {
    wallBase: '#2d3a2f',
    wallAccent: '#a3e635',
    wallPattern: 'bio',
    roofColor: 0x1e2920,
    roofAccent: 0x84cc16,
    floorColor: 0x1a2e1a,
    floorRim: 0x84cc16,
    trimColor: 0x4d7c0f,
    emissiveColor: 0xa3e635,
    pedestalColor: 0x3f6212,
    roofStyle: 'dome',
    wallMetal: 0.36,
    wallRough: 0.56,
  },
  ice_castle: {
    wallBase: '#7dd3fc',
    wallAccent: '#e0f2fe',
    wallPattern: 'ice',
    roofColor: 0x38bdf8,
    roofAccent: 0xe0f2fe,
    floorColor: 0x1e3a5f,
    floorRim: 0x7dd3fc,
    trimColor: 0xbae6fd,
    emissiveColor: 0x67e8f9,
    pedestalColor: 0xe0f2fe,
    roofStyle: 'crystal',
    wallMetal: 0.22,
    wallRough: 0.22,
  },
  lava: {
    wallBase: '#292524',
    wallAccent: '#f97316',
    wallPattern: 'magma',
    roofColor: 0x1c1917,
    roofAccent: 0xea580c,
    floorColor: 0x271914,
    floorRim: 0xf97316,
    trimColor: 0x9a3412,
    emissiveColor: 0xfb923c,
    pedestalColor: 0x44403c,
    roofStyle: 'pyramid',
    wallMetal: 0.28,
    wallRough: 0.7,
  },
  haunted_graveyard: {
    wallBase: '#312e45',
    wallAccent: '#c084fc',
    wallPattern: 'gothic',
    roofColor: 0x1e1b2e,
    roofAccent: 0xa855f7,
    floorColor: 0x1f1d2b,
    floorRim: 0x9333ea,
    trimColor: 0x4c1d95,
    emissiveColor: 0xc084fc,
    pedestalColor: 0x475569,
    roofStyle: 'gothic',
    wallMetal: 0.18,
    wallRough: 0.72,
  },
  cyberpunk: {
    wallBase: '#17153b',
    wallAccent: '#22d3ee',
    wallPattern: 'neon',
    roofColor: 0x0f172a,
    roofAccent: 0xf43f5e,
    floorColor: 0x090d1e,
    floorRim: 0x22d3ee,
    trimColor: 0xf43f5e,
    emissiveColor: 0x22d3ee,
    pedestalColor: 0x1e293b,
    roofStyle: 'flat_tech',
    wallMetal: 0.56,
    wallRough: 0.28,
  },
  space_station: {
    wallBase: '#334155',
    wallAccent: '#38bdf8',
    wallPattern: 'alloy',
    roofColor: 0x1e293b,
    roofAccent: 0xfacc15,
    floorColor: 0x0f172a,
    floorRim: 0xfacc15,
    trimColor: 0x38bdf8,
    emissiveColor: 0x38bdf8,
    pedestalColor: 0x475569,
    roofStyle: 'flat_tech',
    wallMetal: 0.62,
    wallRough: 0.34,
  },
};

function makeWallDiffuseTexture(spec: ThemeRoomSpec): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = spec.wallBase;
  ctx.fillRect(0, 0, size, size);

  if (spec.wallPattern === 'stone' || spec.wallPattern === 'gothic') {
    const bh = 42;
    const bw = 64;
    for (let row = 0; row < 6; row++) {
      const y = row * bh;
      const offset = (row % 2) * (bw * 0.5);
      for (let col = -1; col < 5; col++) {
        const x = col * bw + offset;
        ctx.fillStyle = row % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(x + 3, y + 3, bw - 6, bh - 6);
        ctx.strokeStyle = 'rgba(0,0,0,0.42)';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 1, y + 1, bw - 2, bh - 2);
      }
    }
    // Decorative mossy or mystic frieze stripe
    ctx.fillStyle = spec.wallAccent;
    ctx.globalAlpha = 0.28;
    ctx.fillRect(0, size * 0.44, size, 18);
    ctx.globalAlpha = 1;
  } else if (spec.wallPattern === 'sandstone') {
    for (let row = 0; row < 4; row++) {
      const y = row * 64;
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.5)';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, y + 2, size - 4, 60);
    }
    // Carved golden hieroglyph diamond band
    ctx.fillStyle = spec.wallAccent;
    for (let x = 24; x < size; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 112);
      ctx.lineTo(x + 12, 128);
      ctx.lineTo(x, 144);
      ctx.lineTo(x - 12, 128);
      ctx.closePath();
      ctx.fill();
    }
  } else if (spec.wallPattern === 'candy') {
    // Diagonal peppermint candy stripes
    ctx.fillStyle = spec.wallAccent;
    for (let i = -size; i < size * 2; i += 48) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 22, 0);
      ctx.lineTo(i + 22 + size, size);
      ctx.lineTo(i + size, size);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(0, 0, size, 24);
  } else if (spec.wallPattern === 'steel' || spec.wallPattern === 'alloy') {
    for (let y = 0; y < size; y += 128) {
      for (let x = 0; x < size; x += 128) {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 5;
        ctx.strokeRect(x + 3, y + 3, 122, 122);
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 9, y + 9, 110, 110);
      }
    }
    ctx.fillStyle = spec.wallAccent;
    ctx.fillRect(0, size - 28, size, 12);
  } else if (spec.wallPattern === 'bio') {
    for (let y = 0; y < size; y += 64) {
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, y + 2, size - 4, 60);
    }
    ctx.fillStyle = spec.wallAccent;
    for (let x = 32; x < size; x += 64) {
      ctx.fillRect(x - 10, 96, 20, 64);
    }
  } else if (spec.wallPattern === 'ice') {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      const x = (i * 53) % size;
      const y = (i * 71) % size;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 48, y + 26);
      ctx.lineTo(x + 18, y + 64);
      ctx.closePath();
      ctx.fill();
    }
  } else if (spec.wallPattern === 'magma') {
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 5;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 46, 0);
      ctx.lineTo(i * 46 + 18, 90);
      ctx.lineTo(i * 46 - 14, 178);
      ctx.lineTo(i * 46 + 10, size);
      ctx.stroke();
    }
  } else if (spec.wallPattern === 'neon') {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 2;
    for (let g = 32; g < size; g += 32) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, size);
      ctx.moveTo(0, g);
      ctx.lineTo(size, g);
      ctx.stroke();
    }
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(0, 118, size, 8);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(0, 134, size, 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

interface BuiltSecretRoom {
  id: string;
  sec: StorySecretVault;
  group: THREE.Group;
  wallMats: THREE.MeshStandardMaterial[];
  roofMats: THREE.MeshStandardMaterial[];
  interiorProps: THREE.Object3D[];
  roomLight: THREE.PointLight | null;
  fadeProgress: number; // 0 = outside (opaque), 1 = inside (transparent walls & roof)
}

export class StorySecretRooms3DManager {
  private readonly root: THREE.Group;
  private builtKey = '';
  private rooms: BuiltSecretRoom[] = [];
  private ownedTextures: THREE.Texture[] = [];
  private lastTimeSec = -1;

  constructor(parent: THREE.Group) {
    this.root = new THREE.Group();
    this.root.name = 'story_secret_rooms_3d';
    parent.add(this.root);
  }

  private buildRooms(sectorId: StorySectorId, secrets: StorySecretVault[]): void {
    this.clear();
    this.builtKey = `${sectorId}_${secrets.length}`;
    const spec = ROOM_THEMES[sectorId] ?? ROOM_THEMES.meadow;

    const wallDiffuse = makeWallDiffuseTexture(spec);
    this.ownedTextures.push(wallDiffuse);

    const bumpKind =
      spec.wallPattern === 'sandstone'
        ? 'gold_carved'
        : spec.wallPattern === 'candy'
        ? 'candy_sugar'
        : spec.wallPattern === 'steel' || spec.wallPattern === 'alloy'
        ? 'riveted_iron'
        : spec.wallPattern === 'bio'
        ? 'toxic_ooze'
        : spec.wallPattern === 'ice'
        ? 'ice_crystal'
        : spec.wallPattern === 'magma'
        ? 'magma'
        : spec.wallPattern === 'neon'
        ? 'cyber_carbon'
        : 'bone_carved';
    const sculptTex = getSculptTextures(bumpKind);

    for (const sec of secrets) {
      const group = new THREE.Group();
      group.name = `secret_room_${sec.id}`;

      const minX = sec.minX;
      const maxX = sec.maxX;
      const minY = sec.minY;
      const maxY = sec.maxY;
      const roomW = maxX - minX + 1;
      const roomD = maxY - minY + 1;
      const wallH = 2.45;
      const wallT = 0.88;

      const wallMats: THREE.MeshStandardMaterial[] = [];
      const roofMats: THREE.MeshStandardMaterial[] = [];
      const interiorProps: THREE.Object3D[] = [];

      const makeFadeWallMat = (
        color: THREE.ColorRepresentation,
        opts?: { metal?: number; rough?: number; textured?: boolean; emissive?: number; emissiveIntensity?: number }
      ) => {
        const m = new THREE.MeshStandardMaterial({
          color,
          map: opts?.textured ? wallDiffuse : null,
          bumpMap: sculptTex.bumpMap,
          bumpScale: 0.025,
          roughness: opts?.rough ?? spec.wallRough,
          metalness: opts?.metal ?? spec.wallMetal,
          emissive: opts?.emissive ?? 0x000000,
          emissiveIntensity: opts?.emissiveIntensity ?? 0,
        });
        wallMats.push(m);
        return m;
      };

      const makeFadeRoofMat = (
        color: THREE.ColorRepresentation,
        opts?: { emissive?: number; emissiveIntensity?: number; metal?: number; rough?: number }
      ) => {
        const m = new THREE.MeshStandardMaterial({
          color,
          bumpMap: sculptTex.bumpMap,
          bumpScale: 0.02,
          roughness: opts?.rough ?? Math.min(0.85, spec.wallRough + 0.05),
          metalness: opts?.metal ?? spec.wallMetal,
          emissive: opts?.emissive ?? 0x000000,
          emissiveIntensity: opts?.emissiveIntensity ?? 0,
        });
        roofMats.push(m);
        return m;
      };

      const wallMainMat = makeFadeWallMat(0xffffff, { textured: true });
      const wallTrimMat = makeFadeWallMat(spec.trimColor, {
        metal: Math.min(0.85, spec.wallMetal + 0.2),
        rough: Math.max(0.2, spec.wallRough - 0.15),
      });
      const wallGlowMat = makeFadeWallMat(spec.emissiveColor, {
        emissive: spec.emissiveColor,
        emissiveIntensity: 1.15,
        rough: 0.25,
      });

      const roofMainMat = makeFadeRoofMat(spec.roofColor);
      const roofAccentMat = makeFadeRoofMat(spec.roofAccent, {
        emissive: spec.emissiveColor,
        emissiveIntensity: 0.35,
      });

      // Floor mosaic slab (stays opaque at all times!)
      const floorMat = new THREE.MeshStandardMaterial({
        color: spec.floorColor,
        roughness: 0.52,
        metalness: 0.22,
        bumpMap: sculptTex.bumpMap,
        bumpScale: 0.02,
      });
      const floorRimMat = new THREE.MeshStandardMaterial({
        color: spec.floorRim,
        roughness: 0.36,
        metalness: 0.38,
        emissive: spec.emissiveColor,
        emissiveIntensity: 0.25,
      });
      const pedestalMat = new THREE.MeshStandardMaterial({
        color: spec.pedestalColor,
        roughness: 0.35,
        metalness: 0.45,
        bumpMap: sculptTex.bumpMap,
        bumpScale: 0.02,
      });

      const floorSlab = new THREE.Mesh(
        new THREE.BoxGeometry(roomW - 0.4, 0.05, roomD - 0.4),
        floorMat
      );
      floorSlab.position.set(sec.centerX, 0.025, sec.centerY);
      floorSlab.receiveShadow = true;
      group.add(floorSlab);

      const innerCarpet = new THREE.Mesh(
        new THREE.BoxGeometry(roomW - 2.6, 0.06, roomD - 2.4),
        floorRimMat
      );
      innerCarpet.position.set(sec.centerX, 0.03, sec.centerY);
      innerCarpet.receiveShadow = true;
      group.add(innerCarpet);

      // 3 Sculpted Treasure Pedestals under the 3 secret reward items
      for (const dx of [-1, 0, 1]) {
        const ped = new THREE.Group();
        ped.position.set(sec.centerX + dx, 0, sec.centerY);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.14, 8), pedestalMat);
        base.position.y = 0.07;
        ped.add(base);
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.035, 8), floorRimMat);
        ring.position.y = 0.15;
        ped.add(ring);
        group.add(ped);
        interiorProps.push(ped);
      }

      // Helper to add a wall segment + top trim molding
      const addWallSeg = (x0: number, x1: number, z0: number, z1: number, h = wallH) => {
        const w = Math.max(0.2, x1 - x0);
        const d = Math.max(0.2, z1 - z0);
        const cx = (x0 + x1) * 0.5;
        const cz = (z0 + z1) * 0.5;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMainMat);
        wall.position.set(cx, h * 0.5, cz);
        wall.castShadow = true;
        wall.receiveShadow = true;
        group.add(wall);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.16, d + 0.08), wallTrimMat);
        cap.position.set(cx, h + 0.08, cz);
        group.add(cap);
      };

      // Build exact 4 perimeter walls with an authentic 3-tile doorway gap on sec.openSide
      const outerMinX = minX - 0.48;
      const outerMaxX = maxX + 0.48;
      const outerMinZ = minY - 0.48;
      const outerMaxZ = maxY + 0.48;
      const doorHalfSpan = 1.5;

      // North wall (z = minY)
      if (sec.openSide === 'north') {
        addWallSeg(outerMinX, sec.doorX - doorHalfSpan, minY - wallT * 0.5, minY + wallT * 0.5);
        addWallSeg(sec.doorX + doorHalfSpan, outerMaxX, minY - wallT * 0.5, minY + wallT * 0.5);
      } else {
        addWallSeg(outerMinX, outerMaxX, minY - wallT * 0.5, minY + wallT * 0.5);
      }

      // South wall (z = maxY)
      if (sec.openSide === 'south') {
        addWallSeg(outerMinX, sec.doorX - doorHalfSpan, maxY - wallT * 0.5, maxY + wallT * 0.5);
        addWallSeg(sec.doorX + doorHalfSpan, outerMaxX, maxY - wallT * 0.5, maxY + wallT * 0.5);
      } else {
        addWallSeg(outerMinX, outerMaxX, maxY - wallT * 0.5, maxY + wallT * 0.5);
      }

      // West wall (x = minX)
      if (sec.openSide === 'west') {
        addWallSeg(minX - wallT * 0.5, minX + wallT * 0.5, outerMinZ + wallT, sec.doorY - doorHalfSpan);
        addWallSeg(minX - wallT * 0.5, minX + wallT * 0.5, sec.doorY + doorHalfSpan, outerMaxZ - wallT);
      } else {
        addWallSeg(minX - wallT * 0.5, minX + wallT * 0.5, outerMinZ + wallT, outerMaxZ - wallT);
      }

      // East wall (x = maxX)
      if (sec.openSide === 'east') {
        addWallSeg(maxX - wallT * 0.5, maxX + wallT * 0.5, outerMinZ + wallT, sec.doorY - doorHalfSpan);
        addWallSeg(maxX - wallT * 0.5, maxX + wallT * 0.5, sec.doorY + doorHalfSpan, outerMaxZ - wallT);
      } else {
        addWallSeg(maxX - wallT * 0.5, maxX + wallT * 0.5, outerMinZ + wallT, outerMaxZ - wallT);
      }

      // 4 Sculpted Corner Buttress Columns
      for (const cx of [minX, maxX]) {
        for (const cz of [minY, maxY]) {
          const col = new THREE.Mesh(new THREE.BoxGeometry(1.06, wallH + 0.3, 1.06), wallTrimMat);
          col.position.set(cx, (wallH + 0.3) * 0.5, cz);
          col.castShadow = true;
          group.add(col);

          const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 0.36, 8), wallGlowMat);
          crown.position.set(cx, wallH + 0.46, cz);
          group.add(crown);
        }
      }

      // Ornate Thematic Doorway Archway / Lintel framing the 3-tile destructible opening
      const isNS = sec.openSide === 'north' || sec.openSide === 'south';
      const doorArch = new THREE.Group();
      doorArch.position.set(sec.doorX, 0, sec.doorY);
      if (!isNS) doorArch.rotation.y = Math.PI / 2;

      const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.52, 1.04), wallTrimMat);
      lintel.position.set(0, wallH - 0.16, 0);
      doorArch.add(lintel);

      const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), wallGlowMat);
      keystone.position.set(0, wallH + 0.24, 0);
      doorArch.add(keystone);

      for (const sx of [-1.62, 1.62]) {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.36, wallH + 0.12, 1.02), wallTrimMat);
        jamb.position.set(sx, (wallH + 0.12) * 0.5, 0);
        doorArch.add(jamb);

        const sconce = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), wallGlowMat);
        sconce.position.set(sx, wallH - 0.4, sec.openSide === 'north' ? -0.58 : 0.58);
        doorArch.add(sconce);
      }
      // Welcome threshold stone slab under doorway
      const thresh = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.04, 1.02), floorRimMat);
      thresh.position.set(0, 0.02, 0);
      doorArch.add(thresh);
      group.add(doorArch);

      // Interior Corner Shrines / Braziers / Props (opaque inside chamber!)
      const cornerOffsets = [
        [minX + 1.15, minY + 1.15],
        [maxX - 1.15, minY + 1.15],
        [minX + 1.15, maxY - 1.15],
        [maxX - 1.15, maxY - 1.15],
      ];
      for (const [px, pz] of cornerOffsets) {
        const brazierBase = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.34, 0.68, 8),
          pedestalMat
        );
        brazierBase.position.set(px, 0.34, pz);
        group.add(brazierBase);

        const brazierFlame = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.22, 0),
          new THREE.MeshBasicMaterial({ color: spec.emissiveColor })
        );
        brazierFlame.position.set(px, 0.88, pz);
        group.add(brazierFlame);
        interiorProps.push(brazierFlame);
      }

      // Dedicated Warm Interior PointLight revealing treasures once open/inside
      const roomLight = new THREE.PointLight(spec.emissiveColor, 2.6, 8.5, 2);
      roomLight.position.set(sec.centerX, 2.0, sec.centerY);
      group.add(roomLight);

      // Full Sculpted Thematic Roof / Ceiling (turns nearly invisible when player enters!)
      const roofGroup = new THREE.Group();
      roofGroup.position.set(sec.centerX, wallH + 0.16, sec.centerY);

      const cornice = new THREE.Mesh(
        new THREE.BoxGeometry(roomW + 0.36, 0.22, roomD + 0.36),
        roofAccentMat
      );
      cornice.position.y = 0.08;
      roofGroup.add(cornice);

      if (spec.roofStyle === 'pyramid') {
        const tier1 = new THREE.Mesh(
          new THREE.BoxGeometry(roomW - 0.8, 0.45, roomD - 0.8),
          roofMainMat
        );
        tier1.position.y = 0.42;
        roofGroup.add(tier1);
        const tier2 = new THREE.Mesh(
          new THREE.BoxGeometry(roomW - 2.6, 0.45, roomD - 2.2),
          roofMainMat
        );
        tier2.position.y = 0.84;
        roofGroup.add(tier2);
        const cap = new THREE.Mesh(
          new THREE.ConeGeometry(2.0, 1.05, 4),
          roofAccentMat
        );
        cap.rotation.y = Math.PI / 4;
        cap.position.y = 1.56;
        roofGroup.add(cap);
      } else if (spec.roofStyle === 'dome') {
        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(roomW - 0.2, 0.28, roomD - 0.2),
          roofMainMat
        );
        deck.position.y = 0.3;
        roofGroup.add(deck);
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(2.9, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
          roofAccentMat
        );
        dome.scale.set(1.2, 0.55, 0.92);
        dome.position.y = 0.42;
        roofGroup.add(dome);
      } else if (spec.roofStyle === 'crystal') {
        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(roomW - 0.2, 0.24, roomD - 0.2),
          roofMainMat
        );
        deck.position.y = 0.28;
        roofGroup.add(deck);
        for (const [cx, cz, h] of [
          [0, 0, 1.75],
          [-2.0, -1.0, 1.1],
          [2.0, 1.0, 1.1],
        ]) {
          const spire = new THREE.Mesh(new THREE.ConeGeometry(0.95, h, 6), roofAccentMat);
          spire.position.set(cx, 0.38 + h * 0.5, cz);
          roofGroup.add(spire);
        }
      } else if (spec.roofStyle === 'pitched' || spec.roofStyle === 'gothic') {
        const slopeGeo = new THREE.CylinderGeometry(3.8, 3.8, roomW + 0.1, 3);
        slopeGeo.rotateZ(Math.PI / 2);
        const roofPrism = new THREE.Mesh(slopeGeo, roofMainMat);
        roofPrism.scale.set(1, 0.36, 1.08);
        roofPrism.position.y = 0.72;
        roofGroup.add(roofPrism);

        const ridge = new THREE.Mesh(
          new THREE.BoxGeometry(roomW + 0.25, 0.18, 0.32),
          roofAccentMat
        );
        ridge.position.y = 1.44;
        roofGroup.add(ridge);
      } else if (spec.roofStyle === 'vault') {
        const vault = new THREE.Mesh(
          new THREE.CylinderGeometry(3.45, 3.45, roomW - 0.1, 12, 1, false, 0, Math.PI),
          roofMainMat
        );
        vault.rotation.z = Math.PI / 2;
        vault.rotation.x = -Math.PI / 2;
        vault.scale.set(1, 0.42, 1);
        vault.position.y = 0.2;
        roofGroup.add(vault);
      } else {
        // flat_tech beveled sci-fi hangar vault roof
        const plate1 = new THREE.Mesh(
          new THREE.BoxGeometry(roomW - 0.3, 0.32, roomD - 0.3),
          roofMainMat
        );
        plate1.position.y = 0.34;
        roofGroup.add(plate1);
        const plate2 = new THREE.Mesh(
          new THREE.BoxGeometry(roomW - 2.2, 0.26, roomD - 2.0),
          roofAccentMat
        );
        plate2.position.y = 0.62;
        roofGroup.add(plate2);
      }
      group.add(roofGroup);

      this.root.add(group);
      this.rooms.push({
        id: sec.id,
        sec,
        group,
        wallMats,
        roofMats,
        interiorProps,
        roomLight,
        fadeProgress: 0,
      });
    }
  }

  public sync(state: GameState, timeSec: number): void {
    const story = state.story;
    if (!story || story.isShipInterior || story.secrets.length === 0) {
      this.root.visible = false;
      return;
    }
    this.root.visible = true;

    const dt =
      this.lastTimeSec >= 0 ? Math.min(0.1, Math.max(0.001, timeSec - this.lastTimeSec)) : 0.016;
    this.lastTimeSec = timeSec;

    const key = `${story.sectorId}_${story.secrets.length}`;
    if (this.builtKey !== key) {
      this.buildRooms(story.sectorId, story.secrets);
    }

    const aliveHumans = state.players.filter(
      (p) => !p.isAi && p.isAlive && !story.boardedPlayerIds.includes(p.id)
    );

    const damp = 1 - Math.exp(-9.5 * dt);

    for (let i = 0; i < this.rooms.length; i++) {
      const rm = this.rooms[i];
      const liveSec = story.secrets.find((s) => s.id === rm.id) ?? rm.sec;

      // Check if ANY alive unboarded human stepped into (or onto the threshold of) the secret room
      let playerInside = false;
      for (let h = 0; h < aliveHumans.length; h++) {
        const p = aliveHumans[h];
        if (
          p.x >= liveSec.minX - 0.18 &&
          p.x <= liveSec.maxX + 0.18 &&
          p.y >= liveSec.minY - 0.18 &&
          p.y <= liveSec.maxY + 0.18
        ) {
          playerInside = true;
          break;
        }
      }

      const targetFade = playerInside ? 1 : 0;
      rm.fadeProgress += (targetFade - rm.fadeProgress) * damp;
      if (Math.abs(targetFade - rm.fadeProgress) < 0.004) {
        rm.fadeProgress = targetFade;
      }

      const wallOpacity = THREE.MathUtils.lerp(1.0, 0.22, rm.fadeProgress);
      const wallTransparent = wallOpacity < 0.99;
      for (let m = 0; m < rm.wallMats.length; m++) {
        const mat = rm.wallMats[m];
        mat.opacity = wallOpacity;
        if (mat.transparent !== wallTransparent) {
          mat.transparent = wallTransparent;
          mat.depthWrite = !wallTransparent;
          mat.needsUpdate = true;
        }
      }

      const roofOpacity = THREE.MathUtils.lerp(1.0, 0.06, rm.fadeProgress);
      const roofTransparent = roofOpacity < 0.99;
      for (let m = 0; m < rm.roofMats.length; m++) {
        const mat = rm.roofMats[m];
        mat.opacity = roofOpacity;
        if (mat.transparent !== roofTransparent) {
          mat.transparent = roofTransparent;
          mat.depthWrite = !roofTransparent;
          mat.needsUpdate = true;
        }
      }

      // Spin interior corner shrine crystals/flames gently
      for (let k = 3; k < rm.interiorProps.length; k++) {
        const prop = rm.interiorProps[k];
        prop.rotation.y = timeSec * 1.9 + k * 0.7;
        prop.position.y = 0.88 + Math.sin(timeSec * 3.4 + k) * 0.06;
      }

      if (rm.roomLight) {
        rm.roomLight.intensity = playerInside ? 3.8 : 2.1;
      }
    }
  }

  public clear(): void {
    this.builtKey = '';
    while (this.root.children.length > 0) {
      const child = this.root.children[0];
      this.root.remove(child);
      disposeObjectSafely(child);
    }
    for (const tex of this.ownedTextures) {
      tex.dispose();
    }
    this.ownedTextures = [];
    this.rooms = [];
  }

  public dispose(): void {
    this.clear();
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
  }
}
