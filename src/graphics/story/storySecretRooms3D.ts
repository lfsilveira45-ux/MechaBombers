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
  roofStyle: 'pitched' | 'megalith' | 'pyramid' | 'dome' | 'vault' | 'crystal' | 'gothic' | 'flat_tech';
  wallMetal: number;
  wallRough: number;
}

const ROOM_THEMES: Record<StorySectorId, ThemeRoomSpec> = {
  meadow: {
    wallBase: '#4d6b47',
    wallAccent: '#84cc16',
    wallPattern: 'stone',
    roofColor: 0x365314,
    roofAccent: 0x78716c,
    floorColor: 0x44403c,
    floorRim: 0x65a30d,
    trimColor: 0x78716c,
    emissiveColor: 0x86efac,
    pedestalColor: 0x78716c,
    roofStyle: 'megalith',
    wallMetal: 0.08,
    wallRough: 0.84,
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
    wallBase: '#d89b56',
    wallAccent: '#fef08a',
    wallPattern: 'candy',
    roofColor: 0xd97706,
    roofAccent: 0xfde047,
    floorColor: 0xfef3c7,
    floorRim: 0xf59e0b,
    trimColor: 0xfbbf24,
    emissiveColor: 0xfde047,
    pedestalColor: 0xfdf2f8,
    roofStyle: 'dome',
    wallMetal: 0.22,
    wallRough: 0.44,
  },
  factory: {
    wallBase: '#334155',
    wallAccent: '#38bdf8',
    wallPattern: 'steel',
    roofColor: 0x1e293b,
    roofAccent: 0xf59e0b,
    floorColor: 0x0f172a,
    floorRim: 0x38bdf8,
    trimColor: 0x64748b,
    emissiveColor: 0x38bdf8,
    pedestalColor: 0x475569,
    roofStyle: 'vault',
    wallMetal: 0.72,
    wallRough: 0.34,
  },
  toxic_sewer: {
    wallBase: '#231b36',
    wallAccent: '#c084fc',
    wallPattern: 'bio',
    roofColor: 0x1a132c,
    roofAccent: 0xa855f7,
    floorColor: 0x140f24,
    floorRim: 0xc084fc,
    trimColor: 0x6b21a8,
    emissiveColor: 0xd946ef,
    pedestalColor: 0x3b0764,
    roofStyle: 'dome',
    wallMetal: 0.42,
    wallRough: 0.44,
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
    wallBase: '#27242e',
    wallAccent: '#eab308',
    wallPattern: 'gothic',
    roofColor: 0x1e1b24,
    roofAccent: 0xd97706,
    floorColor: 0x1b1922,
    floorRim: 0xb45309,
    trimColor: 0xd97706,
    emissiveColor: 0xfbbf24,
    pedestalColor: 0xb45309,
    roofStyle: 'gothic',
    wallMetal: 0.24,
    wallRough: 0.64,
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

      if (sectorId === 'meadow') {
        // Open sunlit natural Ancient Glade (NO boxy industrial walls or flat slab roof!)
        const wallMats: THREE.MeshStandardMaterial[] = [];
        const roofMats: THREE.MeshStandardMaterial[] = [];
        const interiorProps: THREE.Object3D[] = [];

        const earthMat = new THREE.MeshStandardMaterial({
          color: 0x7c5c39,
          roughness: 0.94,
          metalness: 0.0,
          bumpMap: sculptTex.bumpMap,
          bumpScale: 0.025,
        });
        const mossRingMat = new THREE.MeshStandardMaterial({
          color: 0x4d8c2a,
          roughness: 0.92,
          metalness: 0.0,
        });
        const rockMat = new THREE.MeshStandardMaterial({
          color: 0x7b7568,
          roughness: 0.88,
          metalness: 0.04,
          bumpMap: sculptTex.bumpMap,
          bumpScale: 0.035,
        });
        const leafMat = new THREE.MeshStandardMaterial({
          color: 0x3b912b,
          roughness: 0.65,
          metalness: 0.02,
          side: THREE.DoubleSide,
        });
        const flowerMat = new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          roughness: 0.48,
          emissive: 0xca8a04,
          emissiveIntensity: 0.16,
        });
        const stonePedMat = new THREE.MeshStandardMaterial({
          color: 0x857f72,
          roughness: 0.78,
          metalness: 0.05,
        });
        const runeGlowMat = new THREE.MeshStandardMaterial({
          color: 0x86efac,
          emissive: 0x22c55e,
          emissiveIntensity: 1.0,
          roughness: 0.28,
        });

        // Natural irregular mossy clearing & warm earth centerpiece
        const outerMoss = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.7, 0.032, 20), mossRingMat);
        outerMoss.position.set(sec.centerX, 0.056, sec.centerY);
        outerMoss.scale.set(1.12, 1, 0.92);
        outerMoss.receiveShadow = true;
        group.add(outerMoss);

        const innerEarth = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.032, 18), earthMat);
        innerEarth.position.set(sec.centerX, 0.068, sec.centerY);
        innerEarth.scale.set(1.1, 1, 0.86);
        innerEarth.receiveShadow = true;
        group.add(innerEarth);

        // Standing mossy boulders encircling the glade (leaving the exact 3-tile doorway clear!)
        const rockGeo = new THREE.DodecahedronGeometry(0.85, 1);
        const rxSpan = (sec.maxX - sec.minX) * 0.5 + 0.35;
        const rzSpan = (sec.maxY - sec.minY) * 0.5 + 0.35;
        const ringCount = 16;
        for (let i = 0; i < ringCount; i++) {
          const ang = (i / ringCount) * Math.PI * 2;
          const bx = sec.centerX + Math.cos(ang) * rxSpan;
          const bz = sec.centerY + Math.sin(ang) * rzSpan;
          // Keep doorway wide open so player walks cleanly inside
          if (Math.hypot(bx - sec.doorX, bz - sec.doorY) < 2.25) continue;
          const hScale = 0.72 + ((i * 37) % 10) * 0.07;
          const boulder = new THREE.Mesh(rockGeo, rockMat);
          boulder.position.set(bx, hScale * 0.42, bz);
          boulder.scale.set(1.0 + ((i * 19) % 4) * 0.14, hScale, 0.88 + ((i * 23) % 4) * 0.12);
          boulder.rotation.set(0.1 * (i % 3), i * 1.15, 0.08 * ((i + 1) % 3));
          boulder.castShadow = true;
          boulder.receiveShadow = true;
          group.add(boulder);

          // Ferns & blossoms tucked around boulder base
          const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), leafMat);
          bush.position.set(bx + Math.cos(ang + 0.4) * 0.65, 0.22, bz + Math.sin(ang + 0.4) * 0.65);
          bush.scale.set(1.15, 0.58, 1.0);
          group.add(bush);
          if (i % 2 === 0) {
            const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), flowerMat);
            fl.position.set(bx - Math.cos(ang) * 0.72, 0.16, bz - Math.sin(ang) * 0.72);
            group.add(fl);
          }
        }

        // Natural standing stone archway framing the secret entrance
        const isNS = sec.openSide === 'north' || sec.openSide === 'south';
        const archG = new THREE.Group();
        archG.position.set(sec.doorX, 0, sec.doorY);
        if (!isNS) archG.rotation.y = Math.PI / 2;
        for (const sx of [-1.72, 1.72]) {
          const jamb = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 2.25, 7), rockMat);
          jamb.position.set(sx, 1.12, 0);
          jamb.rotation.z = sx > 0 ? 0.08 : -0.08;
          jamb.castShadow = true;
          archG.add(jamb);
          const capMoss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 0), leafMat);
          capMoss.position.set(sx, 2.26, 0);
          capMoss.scale.set(1.2, 0.5, 1.0);
          archG.add(capMoss);
        }
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.42, 0.76), rockMat);
        lintel.position.set(0, 2.38, 0);
        lintel.castShadow = true;
        archG.add(lintel);
        const emeraldKey = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), runeGlowMat);
        emeraldKey.position.set(0, 2.74, 0);
        archG.add(emeraldKey);
        group.add(archG);

        // 3 Carved Mossy Stone Pedestals under the 3 secret rewards (Heart, Full Fire, Egg)
        for (const dx of [-1, 0, 1]) {
          const ped = new THREE.Group();
          ped.position.set(sec.centerX + dx, 0, sec.centerY);
          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, 0.16, 7), stonePedMat);
          base.position.y = 0.08;
          base.receiveShadow = true;
          ped.add(base);
          const mossLip = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 7), runeGlowMat);
          mossLip.position.y = 0.17;
          ped.add(mossLip);
          group.add(ped);
          interiorProps.push(ped);
        }

        // Warm sunlit clearing glow light revealing the hidden treasures
        const gladeLight = new THREE.PointLight(0xd9f99d, 2.4, 9.5, 2);
        gladeLight.position.set(sec.centerX, 2.4, sec.centerY);
        group.add(gladeLight);

        this.root.add(group);
        this.rooms.push({
          id: sec.id,
          sec,
          group,
          wallMats,
          roofMats,
          interiorProps,
          roomLight: gladeLight,
          fadeProgress: 0,
        });
        continue;
      }

      if (sectorId === 'ice_castle') {
        // Setor 06 — Gruta de Cristal Oculta: Natural icy cavern mound with rugged rock/ice perimeter, stalactites, glowing cyan & aurora crystal spires
        const wallMats: THREE.MeshStandardMaterial[] = [];
        const roofMats: THREE.MeshStandardMaterial[] = [];
        const interiorProps: THREE.Object3D[] = [];

        const makeCaveWallMat = (
          color: THREE.ColorRepresentation,
          opts?: { rough?: number; metal?: number; emissive?: number; emissiveIntensity?: number }
        ) => {
          const m = new THREE.MeshStandardMaterial({
            color,
            bumpMap: sculptTex.bumpMap,
            bumpScale: 0.032,
            roughness: opts?.rough ?? 0.45,
            metalness: opts?.metal ?? 0.12,
            emissive: opts?.emissive ?? 0x000000,
            emissiveIntensity: opts?.emissiveIntensity ?? 0,
          });
          wallMats.push(m);
          return m;
        };

        const makeCaveRoofMat = (
          color: THREE.ColorRepresentation,
          opts?: { rough?: number; metal?: number; emissive?: number; emissiveIntensity?: number }
        ) => {
          const m = new THREE.MeshStandardMaterial({
            color,
            bumpMap: sculptTex.bumpMap,
            bumpScale: 0.03,
            roughness: opts?.rough ?? 0.34,
            metalness: opts?.metal ?? 0.14,
            emissive: opts?.emissive ?? 0x000000,
            emissiveIntensity: opts?.emissiveIntensity ?? 0,
          });
          roofMats.push(m);
          return m;
        };

        const caveRockWallMat = makeCaveWallMat(0x314a68, { rough: 0.72, metal: 0.08 });
        const glacierWallMat = makeCaveWallMat(0x7ccbf7, { rough: 0.22, metal: 0.10 });
        const frostCrystalMat = makeCaveWallMat(0x38bdf8, {
          rough: 0.14,
          metal: 0.08,
          emissive: 0x0284c7,
          emissiveIntensity: 0.85,
        });
        const auroraCrystalMat = makeCaveWallMat(0xc084fc, {
          rough: 0.16,
          metal: 0.08,
          emissive: 0x9333ea,
          emissiveIntensity: 0.85,
        });

        const caveRockRoofMat = makeCaveRoofMat(0x3c587a, { rough: 0.65, metal: 0.10 });
        const glacierRoofMat = makeCaveRoofMat(0xbae6fd, {
          rough: 0.20,
          metal: 0.12,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.30,
        });
        const crystalCrownMat = makeCaveRoofMat(0x7dd3fc, {
          rough: 0.16,
          metal: 0.12,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.75,
        });

        const floorRockMat = new THREE.MeshStandardMaterial({
          color: 0x162d47,
          roughness: 0.56,
          metalness: 0.14,
          bumpMap: sculptTex.bumpMap,
          bumpScale: 0.025,
        });
        const floorIceMat = new THREE.MeshStandardMaterial({
          color: 0x67c7f9,
          roughness: 0.18,
          metalness: 0.18,
          emissive: 0x0284c7,
          emissiveIntensity: 0.32,
        });
        const pedIceMat = new THREE.MeshStandardMaterial({
          color: 0xdbeafe,
          roughness: 0.28,
          metalness: 0.12,
        });

        const roomW = sec.maxX - sec.minX + 1;
        const roomD = sec.maxY - sec.minY + 1;

        // Natural icy cavern bedrock floor + translucent frozen mirror pool
        const cavernFloor = new THREE.Mesh(
          new THREE.CylinderGeometry(roomW * 0.52, roomW * 0.55, 0.036, 18),
          floorRockMat
        );
        cavernFloor.position.set(sec.centerX, 0.056, sec.centerY);
        cavernFloor.scale.set(1.02, 1, (roomD / roomW) * 1.04);
        cavernFloor.receiveShadow = true;
        group.add(cavernFloor);

        const icePool = new THREE.Mesh(
          new THREE.CylinderGeometry(roomW * 0.36, roomW * 0.38, 0.032, 16),
          floorIceMat
        );
        icePool.position.set(sec.centerX, 0.072, sec.centerY);
        icePool.scale.set(1.0, 1, roomD / roomW);
        icePool.receiveShadow = true;
        group.add(icePool);

        // 3 Sculpted Crystal-Rimmed Treasure Pedestals (Heart, Remote Bomb, Full Fire)
        for (const dx of [-1, 0, 1]) {
          const ped = new THREE.Group();
          ped.position.set(sec.centerX + dx, 0, sec.centerY);
          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.46, 0.16, 6), pedIceMat);
          base.position.y = 0.08;
          base.receiveShadow = true;
          ped.add(base);
          const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.40, 0.04, 6), floorIceMat);
          rim.position.y = 0.17;
          ped.add(rim);
          group.add(ped);
          interiorProps.push(ped);
        }

        // Layered jagged glacial cave boulders encircling minX..maxX, minY..maxY while keeping 3-tile west cavern mouth open
        const boulderGeo = new THREE.DodecahedronGeometry(0.88, 1);
        const rxSpan = (sec.maxX - sec.minX) * 0.5 + 0.18;
        const rzSpan = (sec.maxY - sec.minY) * 0.5 + 0.18;
        const wallSegments = 22;
        for (let i = 0; i < wallSegments; i++) {
          const ang = (i / wallSegments) * Math.PI * 2;
          const bx = sec.centerX + Math.cos(ang) * rxSpan;
          const bz = sec.centerY + Math.sin(ang) * rzSpan;
          if (Math.hypot(bx - sec.doorX, bz - sec.doorY) < 2.2) continue;

          const hScale = 1.25 + ((i * 29) % 5) * 0.18;
          const rock = new THREE.Mesh(boulderGeo, i % 3 === 0 ? glacierWallMat : caveRockWallMat);
          rock.position.set(bx, hScale * 0.62, bz);
          rock.scale.set(1.06 + (i % 3) * 0.12, hScale, 0.96 + ((i + 1) % 3) * 0.12);
          rock.rotation.set(0.14 * (i % 3), i * 1.1, 0.12 * ((i + 2) % 3));
          rock.castShadow = true;
          rock.receiveShadow = true;
          group.add(rock);

          if (i % 2 === 0) {
            const cMat = i % 4 === 0 ? auroraCrystalMat : frostCrystalMat;
            const cH = 0.95 + (i % 3) * 0.35;
            const shard = new THREE.Mesh(new THREE.ConeGeometry(0.24, cH, 5), cMat);
            shard.position.set(bx * 0.996 + sec.centerX * 0.004, hScale * 0.98 + cH * 0.32, bz);
            shard.rotation.set(((i % 3) - 1) * 0.22, i * 0.8, (((i + 1) % 3) - 1) * 0.22);
            group.add(shard);
          }
        }

        // Dramatic Glacial Cavern Mouth Framing the West Entrance (sec.doorX = 170, sec.doorY = 52)
        const isNS = sec.openSide === 'north' || sec.openSide === 'south';
        const archG = new THREE.Group();
        archG.position.set(sec.doorX - 0.12, 0, sec.doorY);
        if (!isNS) archG.rotation.y = Math.PI / 2;

        for (const sx of [-1.72, 1.72]) {
          const jambRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 1), caveRockWallMat);
          jambRock.position.set(sx, 1.15, 0);
          jambRock.scale.set(0.88, 1.85, 0.98);
          jambRock.castShadow = true;
          archG.add(jambRock);

          const cMat = sx < 0 ? frostCrystalMat : auroraCrystalMat;
          const guardSpire = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.48, 5), cMat);
          guardSpire.position.set(sx * 1.16, 0.74, -0.44);
          guardSpire.rotation.z = sx > 0 ? -0.18 : 0.18;
          archG.add(guardSpire);
          const guardMini = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.92, 5), sx < 0 ? auroraCrystalMat : frostCrystalMat);
          guardMini.position.set(sx * 1.02, 0.46, -0.68);
          guardMini.rotation.x = -0.25;
          archG.add(guardMini);
        }

        // Overhanging arched boulder crown + hanging icicles above cave mouth
        for (const [ax, ay, sc] of [
          [-1.05, 2.38, 0.62],
          [0, 2.62, 0.76],
          [1.05, 2.38, 0.62],
        ]) {
          const archStone = new THREE.Mesh(new THREE.DodecahedronGeometry(sc, 1), caveRockWallMat);
          archStone.position.set(ax, ay, 0);
          archStone.scale.set(1.22, 0.68, 1.05);
          archG.add(archStone);
        }
        for (const ix of [-0.92, -0.34, 0.34, 0.92]) {
          const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.56, 5), glacierWallMat);
          icicle.position.set(ix, 2.12, -0.18);
          icicle.rotation.x = Math.PI;
          archG.add(icicle);
        }
        const archCrownCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), frostCrystalMat);
        archCrownCrystal.position.set(0, 3.12, -0.15);
        archCrownCrystal.scale.set(0.85, 1.45, 0.85);
        archG.add(archCrownCrystal);

        const glowThreshold = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.032, 1.05), floorIceMat);
        glowThreshold.position.set(0, 0.07, 0);
        archG.add(glowThreshold);
        group.add(archG);

        // 4 Interior Corner Crystal Shrines (alternating Frost Cyan & Aurora Violet, rotating subtly in sync)
        const cornerOffsets: Array<[number, number, boolean]> = [
          [sec.minX + 1.35, sec.minY + 1.15, true],
          [sec.maxX - 1.35, sec.minY + 1.15, false],
          [sec.minX + 1.35, sec.maxY - 1.15, false],
          [sec.maxX - 1.35, sec.maxY - 1.15, true],
        ];
        for (const [px, pz, isCyan] of cornerOffsets) {
          const stalagmite = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.58, 6), pedIceMat);
          stalagmite.position.set(px, 0.29, pz);
          group.add(stalagmite);

          const shard = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.24, 0),
            new THREE.MeshBasicMaterial({ color: isCyan ? 0x38bdf8 : 0xc084fc })
          );
          shard.scale.set(0.85, 1.5, 0.85);
          shard.position.set(px, 0.88, pz);
          group.add(shard);
          interiorProps.push(shard);
        }

        // Jagged Glacial Cave Roof Mound + Hanging Stalactites + Crystal Crown (fades smoothly to 0.06 inside)
        const roofGroup = new THREE.Group();
        roofGroup.position.set(sec.centerX, 2.38, sec.centerY);

        const domeCap = new THREE.Mesh(new THREE.DodecahedronGeometry(3.55, 1), caveRockRoofMat);
        domeCap.scale.set(1.24, 0.42, 0.94);
        domeCap.position.y = 0.42;
        roofGroup.add(domeCap);

        const iceShelf = new THREE.Mesh(new THREE.DodecahedronGeometry(2.8, 1), glacierRoofMat);
        iceShelf.scale.set(1.18, 0.36, 0.88);
        iceShelf.position.y = 0.68;
        roofGroup.add(iceShelf);

        for (const [cx, cz, h, rotZ] of [
          [0, 0, 2.05, 0],
          [-1.55, -0.85, 1.35, 0.24],
          [1.65, 0.95, 1.38, -0.22],
          [-1.3, 1.05, 1.15, 0.18],
          [1.4, -0.95, 1.18, -0.18],
        ]) {
          const spire = new THREE.Mesh(new THREE.ConeGeometry(0.56, h, 5), crystalCrownMat);
          spire.position.set(cx, 0.72 + h * 0.45, cz);
          spire.rotation.z = rotZ;
          roofGroup.add(spire);
        }

        // Hanging ceiling icicles visible from outside/threshold
        for (const [sx, sz, sh] of [
          [-1.8, -0.9, 0.62],
          [1.7, -0.8, 0.58],
          [-1.6, 0.9, 0.60],
          [1.8, 0.85, 0.54],
        ]) {
          const stalactite = new THREE.Mesh(new THREE.ConeGeometry(0.14, sh, 5), glacierRoofMat);
          stalactite.position.set(sx, -0.18, sz);
          stalactite.rotation.x = Math.PI;
          roofGroup.add(stalactite);
        }
        group.add(roofGroup);

        const grottoLight = new THREE.PointLight(0x38bdf8, 3.0, 10.0, 2);
        grottoLight.position.set(sec.centerX, 2.2, sec.centerY);
        group.add(grottoLight);

        this.root.add(group);
        this.rooms.push({
          id: sec.id,
          sec,
          group,
          wallMats,
          roofMats,
          interiorProps,
          roomLight: grottoLight,
          fadeProgress: 0,
        });
        continue;
      }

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
      const isCandyRoom = sectorId === 'candy_park';
      const wallGlowMat = makeFadeWallMat(spec.emissiveColor, {
        emissive: spec.emissiveColor,
        emissiveIntensity: isCandyRoom ? 0.18 : 1.15,
        rough: 0.25,
        metal: isCandyRoom ? 0.65 : 0.1,
      });

      const roofMainMat = makeFadeRoofMat(spec.roofColor);
      const roofAccentMat = makeFadeRoofMat(spec.roofAccent, {
        emissive: spec.emissiveColor,
        emissiveIntensity: isCandyRoom ? 0.12 : 0.35,
        metal: isCandyRoom ? 0.68 : spec.wallMetal,
        rough: isCandyRoom ? 0.28 : undefined,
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
        emissiveIntensity: isCandyRoom ? 0.06 : 0.25,
      });
      const pedestalMat = new THREE.MeshStandardMaterial({
        color: spec.pedestalColor,
        roughness: 0.35,
        metalness: 0.45,
        bumpMap: sculptTex.bumpMap,
        bumpScale: 0.02,
      });

      const floorSlab = new THREE.Mesh(
        new THREE.BoxGeometry(roomW - 0.4, 0.036, roomD - 0.4),
        floorMat
      );
      floorSlab.position.set(sec.centerX, 0.062, sec.centerY);
      floorSlab.receiveShadow = true;
      group.add(floorSlab);

      const innerCarpet = new THREE.Mesh(
        new THREE.BoxGeometry(roomW - 2.6, 0.032, roomD - 2.4),
        floorRimMat
      );
      innerCarpet.position.set(sec.centerX, 0.074, sec.centerY);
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
      const thresh = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.032, 1.02), floorRimMat);
      thresh.position.set(0, 0.072, 0);
      doorArch.add(thresh);

      // Setor 02 — Câmara Secreta do Faraó: Monumental battered pylon entrance, winged golden sun disc, stairs & flanking braziers
      if (sectorId === 'desert') {
        const outDir = sec.openSide === 'north' ? -1 : 1;
        for (const sx of [-2.05, 2.05]) {
          const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, wallH + 0.65, 4), wallTrimMat);
          pylon.rotation.y = Math.PI / 4;
          pylon.position.set(sx, (wallH + 0.65) * 0.5, outDir * 0.24);
          pylon.castShadow = true;
          doorArch.add(pylon);

          const pCap = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.22, 1.02), roofAccentMat);
          pCap.position.set(sx, wallH + 0.72, outDir * 0.24);
          doorArch.add(pCap);

          // Flanking golden lotus entrance brazier
          const bz = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.16, 0.42, 8), roofAccentMat);
          bz.position.set(sx, wallH + 1.02, outDir * 0.24);
          doorArch.add(bz);
          const fl = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.22, 0),
            new THREE.MeshBasicMaterial({ color: 0xfde047 })
          );
          fl.position.set(sx, wallH + 1.38, outDir * 0.24);
          doorArch.add(fl);
        }
        // Winged Golden Sun Disc over Pharaoh Chamber doorway
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 16), roofAccentMat);
        disc.rotation.x = Math.PI / 2;
        disc.position.set(0, wallH + 0.16, outDir * 0.52);
        doorArch.add(disc);
        const wings = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.22, 0.18), roofAccentMat);
        wings.position.set(0, wallH + 0.18, outDir * 0.5);
        doorArch.add(wings);

        // Low walkable stepped sandstone approach slab outside doorway
        const apron = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.032, 1.1), wallTrimMat);
        apron.position.set(0, 0.07, outDir * 1.02);
        doorArch.add(apron);
      } else if (sectorId === 'candy_park') {
        // Setor 03 — Cofre de Doces Dourados: biscuit-gold columns, icing trim, giant treasure chest clasp & sugar-gem arch
        const outDir = sec.openSide === 'north' ? -1 : 1;
        const icingMat = makeFadeWallMat(0xfff1f2, { rough: 0.34, metal: 0.04 });
        const rubyGemMat = makeFadeWallMat(0xf43f5e, { rough: 0.16, metal: 0.12 });

        for (const sx of [-1.95, 1.95]) {
          const chestCol = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.48, wallH + 0.45, 8), wallTrimMat);
          chestCol.position.set(sx, (wallH + 0.45) * 0.5, outDir * 0.20);
          chestCol.castShadow = true;
          doorArch.add(chestCol);

          const icingCollar = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 6, 12), icingMat);
          icingCollar.rotation.x = Math.PI / 2;
          icingCollar.position.set(sx, wallH + 0.38, outDir * 0.20);
          doorArch.add(icingCollar);

          const candyFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), rubyGemMat);
          candyFinial.position.set(sx, wallH + 0.68, outDir * 0.20);
          doorArch.add(candyFinial);
        }

        // Cream icing cornice + giant golden treasure chest clasp escutcheon
        const icingCornice = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.16, 1.14), icingMat);
        icingCornice.position.set(0, wallH + 0.12, 0);
        doorArch.add(icingCornice);

        const claspPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.22, 8), wallTrimMat);
        claspPlate.rotation.x = Math.PI / 2;
        claspPlate.position.set(0, wallH - 0.06, outDir * 0.54);
        doorArch.add(claspPlate);

        const claspGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), rubyGemMat);
        claspGem.position.set(0, wallH - 0.06, outDir * 0.66);
        doorArch.add(claspGem);

        // Walkable golden wafer welcome threshold extending out onto garden path
        const apron = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.032, 1.15), wallTrimMat);
        apron.position.set(0, 0.07, outDir * 1.02);
        doorArch.add(apron);
      } else if (sectorId === 'toxic_sewer') {
        // Setor 05 — Câmara Secreta Antídoto: Decontamination Violet Airlock Pylons, Antidote Glass Vials & Bio-Seal Threshold
        const outDir = sec.openSide === 'north' ? -1 : 1;
        const steelTrimMat = makeFadeWallMat(0x2e2545, { rough: 0.34, metal: 0.72 });
        const violetSerumMat = new THREE.MeshBasicMaterial({ color: 0xe879f9 });

        for (const sx of [-2.0, 2.0]) {
          const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, wallH + 0.52, 8), steelTrimMat);
          pylon.position.set(sx, (wallH + 0.52) * 0.5, outDir * 0.24);
          pylon.castShadow = true;
          doorArch.add(pylon);

          // Glowing purple Antidote serum vial clamped onto each decontamination pylon
          const vial = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.84, 10), violetSerumMat);
          vial.position.set(sx, 1.38, outDir * 0.52);
          doorArch.add(vial);

          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.26, 8), wallTrimMat);
          cap.position.set(sx, wallH + 0.56, outDir * 0.24);
          doorArch.add(cap);

          const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.20, 0), violetSerumMat);
          beacon.position.set(sx, wallH + 0.88, outDir * 0.24);
          doorArch.add(beacon);
        }

        // Overhead Containment Pipe Manifold Arch + Radiant Antidote Emblem
        const topPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 4.1, 10), steelTrimMat);
        topPipe.rotation.z = Math.PI / 2;
        topPipe.position.set(0, wallH + 0.32, outDir * 0.24);
        doorArch.add(topPipe);

        const shieldDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 12), wallTrimMat);
        shieldDisk.rotation.x = Math.PI / 2;
        shieldDisk.position.set(0, wallH + 0.04, outDir * 0.52);
        doorArch.add(shieldDisk);

        const coreDrop = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), violetSerumMat);
        coreDrop.position.set(0, wallH + 0.04, outDir * 0.64);
        doorArch.add(coreDrop);

        // Decontamination violet threshold apron stepping onto facility deck
        const apron = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.032, 1.1), steelTrimMat);
        apron.position.set(0, 0.07, outDir * 1.0);
        doorArch.add(apron);
      } else if (sectorId === 'haunted_graveyard') {
        // Setor 08 — Cripta Dourada Esquecida: Ornate golden carved gothic portal, fluted gilded columns, small twin guardians & warm amber crystals
        const outDir = sec.openSide === 'north' ? -1 : 1;
        const goldMat = makeFadeWallMat(0xeab308, {
          emissive: 0xb45309,
          emissiveIntensity: 0.24,
          rough: 0.28,
          metal: 0.84,
        });
        const darkCryptStoneMat = makeFadeWallMat(0x27242e, { rough: 0.78, metal: 0.14 });
        const amberCrystalMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

        for (const sx of [-1.95, 1.95]) {
          // Fluted gilded portal columns + miniature carved golden guardian statues
          const colBase = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.34, 0.86), darkCryptStoneMat);
          colBase.position.set(sx, 0.17, outDir * 0.22);
          doorArch.add(colBase);

          const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, wallH + 0.3, 10), goldMat);
          colShaft.position.set(sx, 0.34 + (wallH + 0.3) * 0.5, outDir * 0.22);
          colShaft.castShadow = true;
          doorArch.add(colShaft);

          const colCap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.22, 0.84), goldMat);
          colCap.position.set(sx, wallH + 0.56, outDir * 0.22);
          doorArch.add(colCap);

          // Small hooded golden sentinel guardian outside each column
          const gBody = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.78, 8), goldMat);
          gBody.position.set(sx * 1.32, 0.39, outDir * 0.72);
          doorArch.add(gBody);
          const gHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), goldMat);
          gHead.position.set(sx * 1.32, 0.86, outDir * 0.72);
          doorArch.add(gHead);
          const gGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), amberCrystalMat);
          gGem.position.set(sx, wallH + 0.88, outDir * 0.22);
          doorArch.add(gGem);
        }

        // Pointed carved golden gable pediment & sun/skull seal crest
        const goldCornice = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.24, 1.08), goldMat);
        goldCornice.position.set(0, wallH + 0.18, 0);
        doorArch.add(goldCornice);
        const crestDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 14), goldMat);
        crestDisk.rotation.x = Math.PI / 2;
        crestDisk.position.set(0, wallH + 0.24, outDir * 0.48);
        doorArch.add(crestDisk);
        const crestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), amberCrystalMat);
        crestCore.position.set(0, wallH + 0.24, outDir * 0.60);
        doorArch.add(crestCore);

        // Glowing amber/gold stone crystals tucked around crypt corners & threshold slab
        for (const [cx, cz, ch] of [
          [-2.85, outDir * 0.65, 0.62],
          [2.85, outDir * 0.65, 0.58],
          [-2.45, outDir * 1.05, 0.42],
          [2.45, outDir * 1.05, 0.45],
        ]) {
          const crys = new THREE.Mesh(new THREE.ConeGeometry(0.16, ch, 5), amberCrystalMat);
          crys.position.set(cx, ch * 0.48, cz);
          crys.rotation.z = cx > 0 ? -0.22 : 0.22;
          doorArch.add(crys);
        }

        const apron = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.032, 1.15), goldMat);
        apron.position.set(0, 0.07, outDir * 1.02);
        doorArch.add(apron);
      }

      group.add(doorArch);

      // Interior Corner Shrines / Braziers / Antidote Cryo-Canisters (opaque inside chamber!)
      const cornerOffsets = [
        [minX + 1.15, minY + 1.15],
        [maxX - 1.15, minY + 1.15],
        [minX + 1.15, maxY - 1.15],
        [maxX - 1.15, maxY - 1.15],
      ];
      for (const [px, pz] of cornerOffsets) {
        if (sectorId === 'toxic_sewer') {
          const cryoBase = new THREE.Mesh(
            new THREE.CylinderGeometry(0.28, 0.36, 0.34, 10),
            pedestalMat
          );
          cryoBase.position.set(px, 0.17, pz);
          group.add(cryoBase);

          const cryoTube = new THREE.Mesh(
            new THREE.CylinderGeometry(0.16, 0.16, 0.88, 10),
            new THREE.MeshBasicMaterial({ color: spec.emissiveColor })
          );
          cryoTube.position.set(px, 0.78, pz);
          group.add(cryoTube);

          const cryoCap = new THREE.Mesh(
            new THREE.CylinderGeometry(0.24, 0.24, 0.14, 10),
            pedestalMat
          );
          cryoCap.position.set(px, 1.28, pz);
          group.add(cryoCap);
          interiorProps.push(cryoTube);
        } else {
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
        if (sectorId === 'desert') {
          // Enriched 4-tier Pharaoh Vault stepped pyramid crown with golden moldings & corner finials
          const tier1 = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.5, 0.42, roomD - 0.5), roofMainMat);
          tier1.position.y = 0.38;
          roofGroup.add(tier1);
          const trim1 = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.2, 0.12, roomD - 0.2), roofAccentMat);
          trim1.position.y = 0.62;
          roofGroup.add(trim1);
          const tier2 = new THREE.Mesh(new THREE.BoxGeometry(roomW - 1.9, 0.42, roomD - 1.6), roofMainMat);
          tier2.position.y = 0.88;
          roofGroup.add(tier2);
          const tier3 = new THREE.Mesh(new THREE.BoxGeometry(roomW - 3.3, 0.38, roomD - 2.6), roofMainMat);
          tier3.position.y = 1.26;
          roofGroup.add(tier3);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.15, 4), roofAccentMat);
          cap.rotation.y = Math.PI / 4;
          cap.position.y = 2.02;
          roofGroup.add(cap);
          for (const fx of [-roomW * 0.42, roomW * 0.42]) {
            for (const fz of [-roomD * 0.4, roomD * 0.4]) {
              const fin = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 4), roofAccentMat);
              fin.rotation.y = Math.PI / 4;
              fin.position.set(fx, 0.92, fz);
              roofGroup.add(fin);
            }
          }
        } else {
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
        }
      } else if (spec.roofStyle === 'dome') {
        if (sectorId === 'candy_park') {
          // Cofre de Doces Dourados: Vaulted Golden Candy Treasure Chest Lid with Gold Straps & Sugar-Gem Crest
          const lidBase = new THREE.Mesh(
            new THREE.BoxGeometry(roomW - 0.15, 0.28, roomD - 0.15),
            roofMainMat
          );
          lidBase.position.y = 0.28;
          roofGroup.add(lidBase);

          const barrelGeo = new THREE.CylinderGeometry(
            roomD * 0.44,
            roomD * 0.44,
            roomW - 0.55,
            16,
            1,
            false,
            0,
            Math.PI
          );
          barrelGeo.rotateZ(Math.PI / 2);
          const barrelLid = new THREE.Mesh(barrelGeo, roofMainMat);
          barrelLid.scale.set(1, 0.62, 1.0);
          barrelLid.position.y = 0.40;
          roofGroup.add(barrelLid);

          // 3 Burnished Gold Chest Straps curving over barrel lid
          for (const bx of [-roomW * 0.34, 0, roomW * 0.34]) {
            const strapGeo = new THREE.CylinderGeometry(
              roomD * 0.455,
              roomD * 0.455,
              0.38,
              16,
              1,
              false,
              0,
              Math.PI
            );
            strapGeo.rotateZ(Math.PI / 2);
            const strap = new THREE.Mesh(strapGeo, roofAccentMat);
            strap.scale.set(1, 0.64, 1.02);
            strap.position.set(bx, 0.40, 0);
            roofGroup.add(strap);
          }

          // Top golden sugar-gem crest medallion
          const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), roofAccentMat);
          crest.position.y = 0.40 + roomD * 0.44 * 0.64 + 0.34;
          roofGroup.add(crest);
        } else {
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
        }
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
      } else if (spec.roofStyle === 'megalith') {
        // Ancient overgrown mossy megalithic dolmen canopy (no house roof!)
        const stoneCap = new THREE.Mesh(
          new THREE.BoxGeometry(roomW - 0.3, 0.32, roomD - 0.3),
          roofAccentMat
        );
        stoneCap.position.y = 0.24;
        roofGroup.add(stoneCap);

        const mossCanopy = new THREE.Mesh(
          new THREE.DodecahedronGeometry(3.2, 1),
          roofMainMat
        );
        mossCanopy.scale.set(1.25, 0.34, 0.96);
        mossCanopy.position.y = 0.56;
        roofGroup.add(mossCanopy);

        for (const [mx, mz, sc] of [
          [-2.3, -1.2, 0.85],
          [2.4, -1.0, 0.8],
          [-2.1, 1.3, 0.75],
          [2.2, 1.2, 0.82],
        ]) {
          const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(sc, 0), roofAccentMat);
          boulder.scale.set(1.15, 0.65, 1.05);
          boulder.position.set(mx, 0.48, mz);
          roofGroup.add(boulder);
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

        if (sectorId === 'haunted_graveyard') {
          // Small forgotten golden crypt finials & ancient rocky mossy canopy blending into SE cemetery woods
          for (const fx of [-roomW * 0.36, 0, roomW * 0.36]) {
            const finial = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.62, 4), roofAccentMat);
            finial.rotation.y = Math.PI / 4;
            finial.position.set(fx, 1.72, 0);
            roofGroup.add(finial);
          }
          // Rear interior gilded sarcophagus / altar centerpiece visible when player enters crypt
          const altar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.68, 0.92), floorRimMat);
          altar.position.set(sec.centerX, 0.34, sec.centerY - roomD * 0.26);
          group.add(altar);
          interiorProps.push(altar);
        }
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
