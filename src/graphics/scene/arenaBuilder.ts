import * as THREE from 'three';
import { GameState } from '../../game/logic';
import { ArenaTheme } from '../../game/types';
import {
  getSharedPillarMaterials,
  getSharedSoftBlockMaterial,
  getHighDefPillarGeometry,
  getHighDefSoftBlockGeometry,
  getHighDefPillarOutlineGeometry,
  getHighDefSoftBlockOutlineGeometry,
  getOutlineMaterial,
} from '../models';
import { getArenaFloorMaps, getStadiumCurbMaps, getConveyorMaps } from '../textureGenerator';
import { cloneTextureWithRepeat } from '../textures/textureCache';
import { ArenaBackgroundController } from '../arenaBackgrounds';
import { OccluderBox } from '../occlusionCuller';
import { isArenaShadowTheme } from './lightingManager';
import { mergeStaticGroupMeshes } from '../outlineUtils';
import {
  buildStoryDestructibleSet,
  type StoryDestructibleSet,
} from '../story/storyDestructibleModels';
import { buildStoryWorldDecor } from '../story/storyWorldDecor';
import { isSecretVaultPerimeterTile } from '../../game/story/storyWorldGenerator';

export interface ActiveConveyorTexture {
  dir: string;
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface BuiltArenaAssets {
  hardPillarsMesh: THREE.InstancedMesh | null;
  hardPillarsOutlineMesh: THREE.InstancedMesh | null;
  softBlocksMesh: THREE.InstancedMesh | null;
  softBlocksOutlineMesh: THREE.InstancedMesh | null;
  storyDestructibles: StoryDestructibleSet | null;
}

let cachedIceMedallionCanvas: HTMLCanvasElement | null = null;

export function buildArenaMeshes(params: {
  theme: ArenaTheme;
  state: GameState;
  cols: number;
  rows: number;
  arenaGroup: THREE.Group;
  backgroundController: ArenaBackgroundController | null;
  arenaDisposables: Array<{ dispose: () => void }>;
  activeConveyorTextures: ActiveConveyorTexture[];
  softBlockIndexMap: Map<number, number>;
  softBlockKeys: number[];
  staticArenaOccluders: OccluderBox[];
  shadowsEnabled?: boolean;
}): BuiltArenaAssets {
  const {
    theme,
    state,
    cols,
    rows,
    arenaGroup,
    backgroundController,
    arenaDisposables,
    activeConveyorTextures,
    softBlockIndexMap,
    softBlockKeys,
    staticArenaOccluders,
    shadowsEnabled = true,
  } = params;

  const isMeadow = theme === 'meadow';
  const isLava = theme === 'lava';
  const isFactory = theme === 'factory';
  const isDesert = theme === 'desert';
  const isIce = theme === 'ice_castle';
  const isGraveyard = theme === 'haunted_graveyard';
  const isToxic = theme === 'toxic_sewer';
  const isCandy = theme === 'candy_park';
  const isCyber = theme === 'cyberpunk';
  const isTestRoom = theme === 'test_room';
  const isShadowTheme = shadowsEnabled && isArenaShadowTheme(theme);

  let hardPillarsMesh: THREE.InstancedMesh | null = null;
  let hardPillarsOutlineMesh: THREE.InstancedMesh | null = null;
  let softBlocksMesh: THREE.InstancedMesh | null = null;
  let softBlocksOutlineMesh: THREE.InstancedMesh | null = null;

    const isStoryInterior = Boolean(state.story?.isShipInterior);
    const isOpenStoryWorld = Boolean(state.story && !state.story.isShipInterior);

    // 1. Unified High-Performance Ground Plane (Arena / Deathmatch / Classic only — Story worlds render their own authentic scenario/ship floor!)
    if (!isOpenStoryWorld && !isStoryInterior) {
      const groundGeom = new THREE.PlaneGeometry(cols, rows);
      const floorMaps = getArenaFloorMaps(theme);
      const floorRepX = isMeadow || isLava || isFactory || isDesert || isCyber || isCandy ? cols / 2 : cols;
      const floorRepY = isMeadow || isLava || isFactory || isDesert || isCyber || isCandy ? rows / 2 : rows;

      const floorMap = cloneTextureWithRepeat(floorMaps.map, floorRepX, floorRepY);
      const floorNormal = cloneTextureWithRepeat(floorMaps.normalMap, floorRepX, floorRepY);
      const floorRoughness = cloneTextureWithRepeat(floorMaps.roughnessMap, floorRepX, floorRepY);
      const floorEmissive = floorMaps.emissiveMap
        ? cloneTextureWithRepeat(floorMaps.emissiveMap, floorRepX, floorRepY)
        : null;

      const floorNormalStrength =
        isMeadow ? 0.42 : theme === 'candy_park' ? 0.42 : isLava || isFactory || isCyber || isToxic ? 0.72 : isDesert || isIce ? 0.68 : isGraveyard ? 0.62 : 0.58;
      const groundMat = new THREE.MeshStandardMaterial({
        map: floorMap,
        normalMap: floorNormal,
        normalScale: new THREE.Vector2(floorNormalStrength, floorNormalStrength),
        roughnessMap: floorRoughness,
        roughness:
          isIce
            ? 0.28
            : isCyber
            ? 0.34
            : isCandy
            ? 0.34
            : isToxic
            ? 0.36
            : isLava
            ? 0.46
            : isFactory
            ? 0.42
            : isTestRoom
            ? 0.56
            : isDesert
            ? 0.58
            : isGraveyard
            ? 0.66
            : isMeadow
            ? 0.72
            : 0.62,
        metalness: isToxic ? 0.54 : isFactory ? 0.50 : isCyber ? 0.46 : theme === 'space_station' ? 0.28 : isLava ? 0.36 : isIce ? 0.08 : isDesert ? 0.08 : isTestRoom ? 0.03 : 0.06,
        envMapIntensity: isMeadow ? 0.18 : isTestRoom ? 0.28 : isCandy ? 0.42 : isLava ? 0.44 : isFactory ? 0.48 : isToxic ? 0.52 : isCyber ? 0.56 : isIce ? 0.48 : isDesert ? 0.32 : isGraveyard ? 0.28 : 1.0,
        emissiveMap: floorEmissive,
        emissive: isLava ? 0xff5a0a : isIce ? 0xeaf4ff : isToxic ? 0x22c55e : isTestRoom ? 0xffffff : 0x000000,
        emissiveIntensity: isLava ? 0.78 : isToxic ? 0.72 : isIce ? 0.22 : isTestRoom ? 0.14 : 0,
      });
      arenaDisposables.push(floorMap, floorNormal, floorRoughness);
      if (floorEmissive) arenaDisposables.push(floorEmissive);
      arenaDisposables.push(groundGeom, groundMat);

      const groundPlane = new THREE.Mesh(groundGeom, groundMat);
      groundPlane.rotation.x = -Math.PI / 2;
      groundPlane.position.set((cols - 1) / 2, 0, (rows - 1) / 2);
      groundPlane.receiveShadow = isShadowTheme;
      groundPlane.renderOrder = 2; // Draw floor AFTER solid pillars/blocks so Hardware Early-Z skips occluded floor tiles
      groundPlane.matrixAutoUpdate = false;
      groundPlane.updateMatrix();
      arenaGroup.add(groundPlane);
    } else if (isOpenStoryWorld) {
      // Flush canvas-style ground boundary guide lines (player walks on true scenario terrain directly)
      const borderMat = new THREE.MeshBasicMaterial({
        color: theme === 'lava' ? 0xf97316 : theme === 'candy_park' ? 0xf472b6 : theme === 'toxic_sewer' ? 0x4ade80 : 0x38bdf8,
        transparent: true,
        opacity: theme === 'lava' ? 0.14 : 0.45,
        depthWrite: false,
      });
      const hStripGeo = new THREE.PlaneGeometry(cols + 0.12, 0.08);
      const vStripGeo = new THREE.PlaneGeometry(0.08, rows + 0.12);
      const strips: Array<[THREE.PlaneGeometry, number, number]> = [
        [hStripGeo, (cols - 1) / 2, -0.52],
        [hStripGeo, (cols - 1) / 2, rows - 0.48],
        [vStripGeo, -0.52, (rows - 1) / 2],
        [vStripGeo, cols - 0.48, (rows - 1) / 2],
      ];
      for (let si = 0; si < strips.length; si++) {
        const [geo, sx, sz] = strips[si];
        const m = new THREE.Mesh(geo, borderMat);
        m.rotation.x = -Math.PI / 2;
        m.position.set(sx, 0.015, sz);
        m.renderOrder = 2;
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        arenaGroup.add(m);
      }
      arenaDisposables.push(borderMat, hStripGeo, vStripGeo);

      // Enclosed Battle Arena floor rendered STRICTLY inside arenaBounds (outer open world keeps authentic planetary terrain!)
      const arenaBounds = state.story?.arenaBounds;
      if (arenaBounds) {
        const aW = arenaBounds.maxX - arenaBounds.minX + 1;
        const aD = arenaBounds.maxY - arenaBounds.minY + 1;
        const aCX = (arenaBounds.minX + arenaBounds.maxX) / 2;
        const aCZ = (arenaBounds.minY + arenaBounds.maxY) / 2;

        const arenaFloorGeom = new THREE.PlaneGeometry(aW, aD);
        const floorMaps = getArenaFloorMaps(theme);
        const repScale = isMeadow || isLava || isFactory || isDesert || isCyber || isCandy ? 0.5 : 1;
        const floorRepX = aW * repScale;
        const floorRepY = aD * repScale;

        const floorMap = cloneTextureWithRepeat(floorMaps.map, floorRepX, floorRepY);
        const floorNormal = cloneTextureWithRepeat(floorMaps.normalMap, floorRepX, floorRepY);
        const floorRoughness = cloneTextureWithRepeat(floorMaps.roughnessMap, floorRepX, floorRepY);
        const floorEmissive = floorMaps.emissiveMap
          ? cloneTextureWithRepeat(floorMaps.emissiveMap, floorRepX, floorRepY)
          : null;

        const floorNormalStrength =
          isMeadow ? 0.42 : isCandy ? 0.42 : isLava || isFactory || isCyber || isToxic ? 0.72 : isDesert || isIce ? 0.68 : isGraveyard ? 0.62 : 0.58;
        const arenaFloorMat = new THREE.MeshStandardMaterial({
          map: floorMap,
          normalMap: floorNormal,
          normalScale: new THREE.Vector2(floorNormalStrength, floorNormalStrength),
          roughnessMap: floorRoughness,
          roughness: isIce ? 0.28 : isCyber || isCandy ? 0.34 : isToxic ? 0.36 : isLava ? 0.46 : isFactory ? 0.42 : isDesert ? 0.58 : isGraveyard ? 0.66 : isMeadow ? 0.72 : 0.62,
          metalness: isToxic ? 0.54 : isFactory ? 0.5 : isCyber ? 0.46 : theme === 'space_station' ? 0.28 : isLava ? 0.36 : isIce || isDesert ? 0.08 : 0.06,
          envMapIntensity: isMeadow ? 0.18 : isCandy ? 0.42 : isLava ? 0.44 : isFactory ? 0.48 : isToxic ? 0.52 : isCyber ? 0.56 : isIce ? 0.48 : isDesert ? 0.32 : isGraveyard ? 0.28 : 1.0,
          emissiveMap: floorEmissive,
          emissive: isLava ? 0xff5a0a : isIce ? 0xeaf4ff : isToxic ? 0x22c55e : 0x000000,
          emissiveIntensity: isLava ? 0.78 : isToxic ? 0.72 : isIce ? 0.22 : 0,
        });
        arenaDisposables.push(floorMap, floorNormal, floorRoughness, arenaFloorGeom, arenaFloorMat);
        if (floorEmissive) arenaDisposables.push(floorEmissive);

        const arenaFloorPlane = new THREE.Mesh(arenaFloorGeom, arenaFloorMat);
        arenaFloorPlane.rotation.x = -Math.PI / 2;
        arenaFloorPlane.position.set(aCX, 0.008, aCZ);
        arenaFloorPlane.receiveShadow = isShadowTheme;
        arenaFloorPlane.renderOrder = 2;
        arenaFloorPlane.matrixAutoUpdate = false;
        arenaFloorPlane.updateMatrix();
        arenaGroup.add(arenaFloorPlane);

        // Subtle glowing approach guide lane ONLY on tech/industrial/cyber avenues
        if (isCyber || isFactory || theme === 'space_station') {
          const laneStart = Math.max(10.5, state.story?.ship.rampX ? state.story.ship.rampX + 1.5 : 10.5);
          const laneLen = Math.max(1, arenaBounds.gateX - 1.0 - laneStart);
          const guideMat = new THREE.MeshBasicMaterial({
            color: theme === 'factory' ? 0xfbbf24 : 0x38bdf8,
            transparent: true,
            opacity: 0.22,
            depthWrite: false,
          });
          const guideGeo = new THREE.PlaneGeometry(laneLen, 0.22);
          for (const gy of [arenaBounds.gateMinY - 0.1, arenaBounds.gateMaxY + 0.1]) {
            const lane = new THREE.Mesh(guideGeo, guideMat);
            lane.rotation.x = -Math.PI / 2;
            lane.position.set(laneStart + laneLen / 2, 0.012, gy);
            lane.renderOrder = 2;
            lane.matrixAutoUpdate = false;
            lane.updateMatrix();
            arenaGroup.add(lane);
          }
          arenaDisposables.push(guideGeo, guideMat);
        }

        if (isFactory) {
          const rimLedMat = new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.38,
            depthWrite: false,
          });
          const hRimGeo = new THREE.PlaneGeometry(aW + 0.16, 0.16);
          const vRimGeo = new THREE.PlaneGeometry(0.16, aD + 0.16);
          for (const rz of [arenaBounds.minY - 0.42, arenaBounds.maxY + 0.42]) {
            const strip = new THREE.Mesh(hRimGeo, rimLedMat);
            strip.rotation.x = -Math.PI / 2;
            strip.position.set(aCX, 0.015, rz);
            strip.renderOrder = 2;
            strip.matrixAutoUpdate = false;
            strip.updateMatrix();
            arenaGroup.add(strip);
          }
          for (const rx of [arenaBounds.minX - 0.42, arenaBounds.maxX + 0.42]) {
            const strip = new THREE.Mesh(vRimGeo, rimLedMat);
            strip.rotation.x = -Math.PI / 2;
            strip.position.set(rx, 0.015, aCZ);
            strip.renderOrder = 2;
            strip.matrixAutoUpdate = false;
            strip.updateMatrix();
            arenaGroup.add(strip);
          }
          arenaDisposables.push(rimLedMat, hRimGeo, vRimGeo);
        }
      }
    }

    if (isIce && !isOpenStoryWorld && !isStoryInterior) {
      // Subtle luminous central etched snowflake medallion on the white ice floor (canvas cached at module level)
      let flakeCanvas = cachedIceMedallionCanvas;
      if (!flakeCanvas) {
        flakeCanvas = document.createElement('canvas');
        flakeCanvas.width = 512;
        flakeCanvas.height = 512;
        const fCtx = flakeCanvas.getContext('2d')!;
        const fCx = 256;
        const fCy = 256;
        const fGlow = fCtx.createRadialGradient(fCx, fCy, 10, fCx, fCy, 236);
        fGlow.addColorStop(0, 'rgba(56, 189, 248, 0.26)');
        fGlow.addColorStop(0.48, 'rgba(96, 165, 250, 0.14)');
        fGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        fCtx.fillStyle = fGlow;
        fCtx.fillRect(0, 0, 512, 512);
        fCtx.save();
        fCtx.translate(fCx, fCy);
        fCtx.strokeStyle = 'rgba(72, 164, 235, 0.68)';
        fCtx.fillStyle = 'rgba(72, 164, 235, 0.68)';
        fCtx.lineCap = 'round';
        fCtx.lineWidth = 8;
        for (let i = 0; i < 6; i++) {
          fCtx.save();
          fCtx.rotate((i * Math.PI) / 3);
          fCtx.beginPath();
          fCtx.moveTo(0, 0);
          fCtx.lineTo(0, -190);
          fCtx.stroke();
          for (const [dist, wBranch] of [
            [75, 28],
            [130, 44],
            [168, 22],
          ]) {
            fCtx.beginPath();
            fCtx.moveTo(-wBranch, -dist + wBranch * 0.65);
            fCtx.lineTo(0, -dist);
            fCtx.lineTo(wBranch, -dist + wBranch * 0.65);
            fCtx.stroke();
          }
          fCtx.restore();
        }
        fCtx.restore();
        cachedIceMedallionCanvas = flakeCanvas;
      }
      const flakeTex = new THREE.CanvasTexture(flakeCanvas);
      flakeTex.colorSpace = THREE.SRGBColorSpace;
      const flakeGeom = new THREE.PlaneGeometry(4.2, 4.2);
      const flakeMat = new THREE.MeshBasicMaterial({
        map: flakeTex,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      });
      const flakeMesh = new THREE.Mesh(flakeGeom, flakeMat);
      flakeMesh.rotation.x = -Math.PI / 2;
      flakeMesh.position.set((cols - 1) / 2, 0.006, (rows - 1) / 2);
      flakeMesh.renderOrder = 2;
      flakeMesh.matrixAutoUpdate = false;
      flakeMesh.updateMatrix();
      arenaGroup.add(flakeMesh);
      arenaDisposables.push(flakeTex, flakeGeom, flakeMat);
    }

    // Conveyor overlays: batched by direction into <= 4 InstancedMeshes across any arena with conveyor tiles
    {
      const convGroups: Record<string, Array<{ x: number; y: number }>> = {
        up: [],
        down: [],
        left: [],
        right: [],
      };
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const cell = state.grid[y][x];
          if (cell.type.startsWith('conveyor_')) {
            const dir = cell.type.replace('conveyor_', '');
            if (convGroups[dir]) convGroups[dir].push({ x, y });
          }
        }
      }

      const convDirs = Object.keys(convGroups).filter((d) => convGroups[d].length > 0);
      if (convDirs.length > 0) {
        const planeGeom1x1 = new THREE.PlaneGeometry(1, 1);
        arenaDisposables.push(planeGeom1x1);
        const convDummy = new THREE.Object3D();

        for (const dir of convDirs) {
          const list = convGroups[dir];
          const convMaps = getConveyorMaps(dir);
          const convMat = new THREE.MeshStandardMaterial({
            map: convMaps.map,
            normalMap: convMaps.normalMap,
            normalScale: new THREE.Vector2(0.55, 0.55),
            roughnessMap: convMaps.roughnessMap,
            roughness: 0.48,
            metalness: 0.22,
          });
          const convInstanced = new THREE.InstancedMesh(planeGeom1x1, convMat, list.length);
          convInstanced.castShadow = false;
          convInstanced.receiveShadow = false;
          convInstanced.renderOrder = 2;

          for (let i = 0; i < list.length; i++) {
            convDummy.position.set(list[i].x, 0.008, list[i].y);
            convDummy.rotation.set(-Math.PI / 2, 0, 0);
            convDummy.scale.set(1, 1, 1);
            convDummy.updateMatrix();
            convInstanced.setMatrixAt(i, convDummy.matrix);
          }
          convInstanced.instanceMatrix.needsUpdate = true;
          convInstanced.matrixAutoUpdate = false;
          convInstanced.updateMatrix();
          convInstanced.computeBoundingSphere();

          arenaGroup.add(convInstanced);
          arenaDisposables.push(convMat, convInstanced);
          activeConveyorTextures.push({
            dir,
            map: convMaps.map,
            normalMap: convMaps.normalMap,
            roughnessMap: convMaps.roughnessMap,
          });
        }
      }
    }

    // 2. Decorative Stadium Perimeter Wall Surround & Corner Stadium Pylons (Classic/DM/Defense only — open canvas for Story worlds)
    if (!isOpenStoryWorld && !isStoryInterior) {
    const curbMaps = getStadiumCurbMaps(theme);
    const stadiumBorderMat = new THREE.MeshStandardMaterial({
      map: curbMaps.map,
      normalMap: curbMaps.normalMap,
      normalScale: new THREE.Vector2(isDesert || isIce || isGraveyard || isToxic || isCandy ? 0.55 : 0.45, isDesert || isIce || isGraveyard || isToxic || isCandy ? 0.55 : 0.45),
      roughnessMap: curbMaps.roughnessMap,
      roughness: isMeadow ? 0.68 : isCandy ? 0.24 : isLava ? 0.40 : isFactory || isCyber || isToxic ? 0.32 : isIce ? 0.36 : isDesert ? 0.50 : isGraveyard ? 0.54 : 0.45,
      metalness: isFactory || isCyber || isToxic ? 0.66 : theme === 'space_station' ? 0.45 : isLava ? 0.44 : isIce ? 0.22 : isDesert ? 0.16 : isGraveyard ? 0.14 : isCandy ? 0.14 : isMeadow ? 0.08 : 0.18,
      envMapIntensity: isMeadow ? 0.22 : isCandy ? 0.52 : isLava ? 0.48 : isFactory || isCyber || isToxic ? 0.54 : isIce ? 0.52 : isDesert ? 0.36 : isGraveyard ? 0.32 : 1.0,
      emissiveMap: curbMaps.emissiveMap || null,
      emissive: isLava ? 0xff7a18 : isFactory || isCyber ? 0x00e5ff : isIce ? 0x38d6ff : isGraveyard ? 0xffaa2b : isToxic ? 0x39ff5a : isCandy ? 0xfacc15 : 0x000000,
      emissiveIntensity: isLava ? 2.15 : isFactory || isCyber ? 2.30 : isToxic ? 2.35 : isCandy ? 1.95 : isIce ? 1.15 : isGraveyard ? 1.85 : 0,
    });
    arenaDisposables.push(stadiumBorderMat);

    const tileCurbUVs = (geom: THREE.BoxGeometry, repLen: number, isVerticalCurb: boolean) => {
      const uv = geom.attributes.uv as THREE.BufferAttribute;
      const norm = geom.attributes.normal as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) {
        const nx = Math.abs(norm.getX(i));
        const ny = Math.abs(norm.getY(i));
        const u = uv.getX(i);
        const v = uv.getY(i);
        if (!isVerticalCurb) {
          // Horizontal curb runs along X: tile U on top/bottom/front/back faces
          if (nx < 0.5) uv.setXY(i, u * repLen, v);
        } else {
          // Vertical curb runs along Z: tile U on +/-X side faces, rotate & tile V on top/bottom faces
          if (nx > 0.5) uv.setXY(i, u * repLen, v);
          else if (ny > 0.5) uv.setXY(i, v * repLen, u);
        }
      }
      uv.needsUpdate = true;
    };

    const perimeterGroup = new THREE.Group();

    const stadiumCurbGeomH = new THREE.BoxGeometry(cols + 2, 0.7, 0.6);
    tileCurbUVs(stadiumCurbGeomH, (cols + 2) / 4, false);
    arenaDisposables.push(stadiumCurbGeomH);

    const stadiumNorth = new THREE.Mesh(stadiumCurbGeomH, stadiumBorderMat);
    stadiumNorth.position.set((cols - 1) / 2, 0.35, -1);
    stadiumNorth.castShadow = isShadowTheme;
    stadiumNorth.receiveShadow = isShadowTheme;
    stadiumNorth.renderOrder = 1;
    stadiumNorth.matrixAutoUpdate = false;
    stadiumNorth.updateMatrix();
    perimeterGroup.add(stadiumNorth);

    const stadiumSouth = new THREE.Mesh(stadiumCurbGeomH, stadiumBorderMat);
    stadiumSouth.position.set((cols - 1) / 2, 0.35, rows);
    stadiumSouth.castShadow = isShadowTheme;
    stadiumSouth.receiveShadow = isShadowTheme;
    stadiumSouth.renderOrder = 1;
    stadiumSouth.matrixAutoUpdate = false;
    stadiumSouth.updateMatrix();
    perimeterGroup.add(stadiumSouth);

    const stadiumCurbGeomV = new THREE.BoxGeometry(0.6, 0.7, rows + 2);
    tileCurbUVs(stadiumCurbGeomV, (rows + 2) / 4, true);
    arenaDisposables.push(stadiumCurbGeomV);

    const stadiumWest = new THREE.Mesh(stadiumCurbGeomV, stadiumBorderMat);
    stadiumWest.position.set(-1, 0.35, (rows - 1) / 2);
    stadiumWest.castShadow = isShadowTheme;
    stadiumWest.receiveShadow = isShadowTheme;
    stadiumWest.renderOrder = 1;
    stadiumWest.matrixAutoUpdate = false;
    stadiumWest.updateMatrix();
    perimeterGroup.add(stadiumWest);

    const stadiumEast = new THREE.Mesh(stadiumCurbGeomV, stadiumBorderMat);
    stadiumEast.position.set(cols, 0.35, (rows - 1) / 2);
    stadiumEast.castShadow = isShadowTheme;
    stadiumEast.receiveShadow = isShadowTheme;
    stadiumEast.renderOrder = 1;
    stadiumEast.matrixAutoUpdate = false;
    stadiumEast.updateMatrix();
    perimeterGroup.add(stadiumEast);

    // 4 Corner Stadium Light Pylons with glowing neon beacon tops (+ sculpted molten cauldrons for Lava)
    const beaconColors: Record<string, number> = {
      meadow: 0xfacc15,
      lava: 0xf97316,
      factory: 0x38bdf8,
      desert: 0xfbbf24,
      cyberpunk: 0x06b6d4,
      ice_castle: 0x38bdf8,
      space_station: 0xa855f7,
      toxic_sewer: 0xa3e635,
      candy_park: 0xf472b6,
      haunted_graveyard: 0xfbbf24,
      test_room: 0x38bdf8,
    };
    const isCyberpunk = theme === 'cyberpunk';
    const pylonPoleGeom = new THREE.CylinderGeometry(0.2, 0.28, 2.4, 12);
    const pylonPoleMat = new THREE.MeshStandardMaterial({
      color: isTestRoom ? 0xe2e8f0 : 0x475569,
      metalness: isTestRoom ? 0.2 : 0.7,
      roughness: isTestRoom ? 0.35 : 0.2,
    });
    const pylonHeadGeom = new THREE.BoxGeometry(0.65, 0.35, 0.65);
    const pylonHeadMat = new THREE.MeshStandardMaterial({
      color: isTestRoom ? 0xcbd5e1 : 0x1e293b,
      metalness: isTestRoom ? 0.25 : 0.85,
      roughness: isTestRoom ? 0.3 : 0.15,
    });
    const beaconGeom = new THREE.SphereGeometry(0.22, 12, 12);
    const beaconMat = new THREE.MeshBasicMaterial({ color: beaconColors[theme] || 0xfacc15 });
    arenaDisposables.push(pylonPoleGeom, pylonPoleMat, pylonHeadGeom, pylonHeadMat, beaconGeom, beaconMat);

    // Shared geometries/materials for Cyberpunk cylindrical corner beacon pedestals
    const cyberBaseGeom = isCyberpunk ? new THREE.CylinderGeometry(0.36, 0.42, 0.24, 16) : null;
    const cyberPoleGeom = isCyberpunk ? new THREE.CylinderGeometry(0.28, 0.33, 0.96, 16) : null;
    const cyberRingGeom = isCyberpunk ? new THREE.CylinderGeometry(0.31, 0.31, 0.08, 16) : null;
    const cyberBeaconGeom = isCyberpunk ? new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16) : null;
    const cyberPoleMat = isCyberpunk
      ? new THREE.MeshStandardMaterial({ color: 0x161f30, metalness: 0.78, roughness: 0.26, envMapIntensity: 0.56 })
      : null;
    const cyberTrimMat = isCyberpunk
      ? new THREE.MeshStandardMaterial({ color: 0x0b101b, metalness: 0.84, roughness: 0.24, envMapIntensity: 0.56 })
      : null;
    const cyanBandMat = isCyberpunk
      ? new THREE.MeshStandardMaterial({
          color: 0xa5f3fc,
          emissive: 0x00e5ff,
          emissiveIntensity: 2.5,
          roughness: 0.15,
        })
      : null;
    if (isCyberpunk) {
      arenaDisposables.push(
        cyberBaseGeom!,
        cyberPoleGeom!,
        cyberRingGeom!,
        cyberBeaconGeom!,
        cyberPoleMat!,
        cyberTrimMat!,
        cyanBandMat!
      );
    }

    // Shared geometries/materials for Volcanic corner pedestals (natural basalt crystal braziers in Story Mode; classic cauldron in Arena Mode)
    const isStoryLava = isLava && isOpenStoryWorld;
    const lavaPlinthGeom = isLava ? new THREE.CylinderGeometry(isStoryLava ? 0.62 : 0.56, isStoryLava ? 0.80 : 0.72, 0.34, isStoryLava ? 6 : 8) : null;
    const lavaColumnGeom = isLava ? new THREE.CylinderGeometry(isStoryLava ? 0.36 : 0.32, isStoryLava ? 0.50 : 0.44, 0.92, isStoryLava ? 6 : 8) : null;
    const lavaBasinGeom = isLava ? new THREE.CylinderGeometry(0.64, 0.40, 0.44, isStoryLava ? 7 : 12) : null;
    const lavaRimGeom = isLava ? new THREE.TorusGeometry(0.58, 0.08, isStoryLava ? 6 : 8, isStoryLava ? 8 : 18) : null;
    if (lavaRimGeom) lavaRimGeom.rotateX(Math.PI / 2);
    const lavaBowlGeom = isLava ? new THREE.SphereGeometry(0.50, isStoryLava ? 8 : 16, isStoryLava ? 6 : 12) : null;
    const lavaCrystalGeom = isStoryLava ? new THREE.ConeGeometry(0.18, 0.68, 5) : null;
    const lavaStoneMat = isLava
      ? new THREE.MeshStandardMaterial({
          color: isStoryLava ? 0x24191b : 0x3b3539,
          roughness: isStoryLava ? 0.88 : 0.68,
          metalness: isStoryLava ? 0.12 : 0.32,
        })
      : null;
    const lavaBronzeMat = isLava
      ? new THREE.MeshStandardMaterial({
          color: isStoryLava ? 0x170f11 : 0x6b5342,
          roughness: isStoryLava ? 0.74 : 0.34,
          metalness: isStoryLava ? 0.18 : 0.64,
        })
      : null;
    const lavaCauldronGlowMat = isLava
      ? new THREE.MeshStandardMaterial({
          color: 0xffe46b,
          emissive: 0xff7700,
          emissiveIntensity: 2.35,
          roughness: 0.18,
        })
      : null;
    if (isLava) {
      arenaDisposables.push(
        lavaPlinthGeom!,
        lavaColumnGeom!,
        lavaBasinGeom!,
        lavaRimGeom!,
        lavaBowlGeom!,
        lavaStoneMat!,
        lavaBronzeMat!,
        lavaCauldronGlowMat!
      );
      if (lavaCrystalGeom) arenaDisposables.push(lavaCrystalGeom);
    }

    // Shared geometries/materials for Mechanized Factory low-profile corner caps
    const factoryCornerPlinthGeom = isFactory ? new THREE.BoxGeometry(0.68, 0.72, 0.68) : null;
    const factoryCornerTrimGeom = isFactory ? new THREE.BoxGeometry(0.58, 0.08, 0.58) : null;
    const factoryCornerLedGeom = isFactory ? new THREE.CylinderGeometry(0.14, 0.14, 0.06, 16) : null;
    const factoryCapArmorMat = isFactory
      ? new THREE.MeshStandardMaterial({ color: 0x162030, metalness: 0.78, roughness: 0.30, envMapIntensity: 0.52 })
      : null;
    const factoryCapTrimMat = isFactory
      ? new THREE.MeshStandardMaterial({ color: 0x26354a, metalness: 0.82, roughness: 0.26, envMapIntensity: 0.55 })
      : null;
    const factoryCornerLedMat = isFactory
      ? new THREE.MeshStandardMaterial({
          color: 0x67e8f9,
          emissive: 0x00e5ff,
          emissiveIntensity: 2.35,
          roughness: 0.18,
        })
      : null;
    if (isFactory) {
      arenaDisposables.push(
        factoryCornerPlinthGeom!,
        factoryCornerTrimGeom!,
        factoryCornerLedGeom!,
        factoryCapArmorMat!,
        factoryCapTrimMat!,
        factoryCornerLedMat!
      );
    }

    // Shared geometries/materials for Ancient Ruins (Desert) low-profile corner square brazier pedestals
    const desertPlinthGeom = isDesert ? new THREE.BoxGeometry(0.76, 0.72, 0.76) : null;
    const desertBasinGeom = isDesert ? new THREE.BoxGeometry(0.58, 0.14, 0.58) : null;
    const desertFlameGeom = isDesert ? new THREE.ConeGeometry(0.18, 0.36, 8) : null;
    const desertStoneMat = isDesert
      ? new THREE.MeshStandardMaterial({ color: 0xd6c1a2, roughness: 0.62, metalness: 0.08, envMapIntensity: 0.32 })
      : null;
    const desertBronzeMat = isDesert
      ? new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.34, metalness: 0.64, envMapIntensity: 0.36 })
      : null;
    const desertFlameMat = isDesert
      ? new THREE.MeshStandardMaterial({
          color: 0xffd266,
          emissive: 0xff7b14,
          emissiveIntensity: 2.25,
          roughness: 0.20,
        })
      : null;
    if (isDesert) {
      arenaDisposables.push(
        desertPlinthGeom!,
        desertBasinGeom!,
        desertFlameGeom!,
        desertStoneMat!,
        desertBronzeMat!,
        desertFlameMat!
      );
    }

    // Shared geometries/materials for Cidadela Glacial (Ice) corner lanterns (SW/SE) & fire braziers (NW/NE)
    const icePlinthGeom = isIce ? new THREE.BoxGeometry(0.84, 0.86, 0.84) : null;
    const iceCapGeom = isIce ? new THREE.BoxGeometry(0.94, 0.14, 0.94) : null;
    const iceOrbGeom = isIce ? new THREE.OctahedronGeometry(0.32, 1) : null;
    const iceBasinGeom = isIce ? new THREE.CylinderGeometry(0.46, 0.30, 0.28, 8) : null;
    const iceFlameGeom = isIce ? new THREE.ConeGeometry(0.24, 0.52, 7) : null;
    const iceIcicleGeom = isIce ? new THREE.ConeGeometry(0.085, 0.46, 6) : null;
    if (iceIcicleGeom) iceIcicleGeom.rotateX(Math.PI);
    const iceStoneMat = isIce
      ? new THREE.MeshStandardMaterial({ color: 0x3b638f, roughness: 0.56, metalness: 0.16, envMapIntensity: 0.44 })
      : null;
    const iceIronMat = isIce
      ? new THREE.MeshStandardMaterial({ color: 0x1e2c42, roughness: 0.36, metalness: 0.72, envMapIntensity: 0.48 })
      : null;
    const iceLanternMat = isIce
      ? new THREE.MeshStandardMaterial({
          color: 0xbef6ff,
          emissive: 0x00d9ff,
          emissiveIntensity: 2.3,
          roughness: 0.12,
        })
      : null;
    const iceBrazierFlameMat = isIce
      ? new THREE.MeshStandardMaterial({
          color: 0xffe48a,
          emissive: 0xff7714,
          emissiveIntensity: 2.5,
          roughness: 0.15,
        })
      : null;
    const iceIcicleMat = isIce
      ? new THREE.MeshStandardMaterial({
          color: 0xdcf7ff,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.25,
          roughness: 0.16,
          metalness: 0.12,
        })
      : null;
    if (isIce) {
      arenaDisposables.push(
        icePlinthGeom!,
        iceCapGeom!,
        iceOrbGeom!,
        iceBasinGeom!,
        iceFlameGeom!,
        iceIcicleGeom!,
        iceStoneMat!,
        iceIronMat!,
        iceLanternMat!,
        iceBrazierFlameMat!,
        iceIcicleMat!
      );

      // Subtle sculpted icicles hanging along South exterior curb corners
      const icicleXs = [-0.55, -0.32, 0.25, 1.85, cols - 2.85, cols - 1.25, cols - 0.68, cols - 0.42];
      for (let i = 0; i < icicleXs.length; i++) {
        const ic = new THREE.Mesh(iceIcicleGeom!, iceIcicleMat!);
        const s = 0.72 + (i % 3) * 0.22;
        ic.scale.set(s, s, s);
        ic.position.set(icicleXs[i], 0.24 - 0.12 * s, rows + 0.34);
        ic.matrixAutoUpdate = false;
        ic.updateMatrix();
        perimeterGroup.add(ic);
      }
    }

    // Shared geometries/materials for Cemitério das Sombras stone corner pedestals with glowing wrought-iron amber lanterns
    const gyPlinthGeom = isGraveyard ? new THREE.BoxGeometry(0.84, 0.78, 0.84) : null;
    const gyCapGeom = isGraveyard ? new THREE.BoxGeometry(0.94, 0.14, 0.94) : null;
    const gyLanternBaseGeom = isGraveyard ? new THREE.BoxGeometry(0.46, 0.08, 0.46) : null;
    const gyLanternGlassGeom = isGraveyard ? new THREE.CylinderGeometry(0.18, 0.14, 0.38, 6) : null;
    const gyLanternRibGeom = isGraveyard ? new THREE.BoxGeometry(0.045, 0.42, 0.045) : null;
    const gyLanternRoofGeom = isGraveyard ? new THREE.ConeGeometry(0.32, 0.24, 4) : null;
    if (gyLanternRoofGeom) gyLanternRoofGeom.rotateY(Math.PI / 4);
    const gyStoneMat = isGraveyard
      ? new THREE.MeshStandardMaterial({ color: 0x3b4654, roughness: 0.78, metalness: 0.12, envMapIntensity: 0.32 })
      : null;
    const gyIronMat = isGraveyard
      ? new THREE.MeshStandardMaterial({ color: 0x1a2029, roughness: 0.44, metalness: 0.76, envMapIntensity: 0.42 })
      : null;
    const gyAmberGlowMat = isGraveyard
      ? new THREE.MeshStandardMaterial({
          color: 0xffe49e,
          emissive: 0xff8c1a,
          emissiveIntensity: 2.35,
          roughness: 0.16,
        })
      : null;
    if (isGraveyard) {
      arenaDisposables.push(
        gyPlinthGeom!,
        gyCapGeom!,
        gyLanternBaseGeom!,
        gyLanternGlassGeom!,
        gyLanternRibGeom!,
        gyLanternRoofGeom!,
        gyStoneMat!,
        gyIronMat!,
        gyAmberGlowMat!
      );
    }

    // Shared geometries/materials for Laboratório Biotóxico corner cylindrical containment beacons
    const toxicPlinthGeom = isToxic ? new THREE.CylinderGeometry(0.42, 0.50, 0.76, 8) : null;
    const toxicCollarGeom = isToxic ? new THREE.CylinderGeometry(0.36, 0.36, 0.10, 16) : null;
    const toxicBeaconGlassGeom = isToxic ? new THREE.CylinderGeometry(0.24, 0.24, 0.44, 16) : null;
    const toxicBeaconCapGeom = isToxic ? new THREE.CylinderGeometry(0.28, 0.32, 0.14, 16) : null;
    const toxicCornerSteelMat = isToxic
      ? new THREE.MeshStandardMaterial({ color: 0x151e18, roughness: 0.34, metalness: 0.78, envMapIntensity: 0.52 })
      : null;
    const toxicCornerTrimMat = isToxic
      ? new THREE.MeshStandardMaterial({ color: 0x26362c, roughness: 0.28, metalness: 0.84, envMapIntensity: 0.56 })
      : null;
    const toxicCornerGlowMat = isToxic
      ? new THREE.MeshStandardMaterial({
          color: 0xd9f99d,
          emissive: 0x4ade80,
          emissiveIntensity: 2.45,
          roughness: 0.14,
        })
      : null;
    if (isToxic) {
      arenaDisposables.push(
        toxicPlinthGeom!,
        toxicCollarGeom!,
        toxicBeaconGlassGeom!,
        toxicBeaconCapGeom!,
        toxicCornerSteelMat!,
        toxicCornerTrimMat!,
        toxicCornerGlowMat!
      );
    }

    // Shared geometries/materials for Mundo Doce corner striped pedestals with glowing pink lantern cubes
    const candyBaseGeom = isCandy ? new THREE.BoxGeometry(0.76, 0.28, 0.76) : null;
    const candyStripeGeom = isCandy ? new THREE.BoxGeometry(0.72, 0.22, 0.72) : null;
    const candyCollarGeom = isCandy ? new THREE.BoxGeometry(0.76, 0.20, 0.76) : null;
    const candyCapGeom = isCandy ? new THREE.BoxGeometry(0.60, 0.10, 0.60) : null;
    const candyLanternGeom = isCandy ? new THREE.BoxGeometry(0.48, 0.44, 0.48) : null;
    const candyTopFrameGeom = isCandy ? new THREE.BoxGeometry(0.56, 0.08, 0.56) : null;
    const candyDarkCocoaMat = isCandy
      ? new THREE.MeshStandardMaterial({ color: 0x1f1224, roughness: 0.34, metalness: 0.24, envMapIntensity: 0.46 })
      : null;
    const candyPinkStripeMat = isCandy
      ? new THREE.MeshStandardMaterial({ color: 0xf43f8e, roughness: 0.24, metalness: 0.14, envMapIntensity: 0.52 })
      : null;
    const candyLanternGlowMat = isCandy
      ? new THREE.MeshStandardMaterial({
          color: 0xffb8e6,
          emissive: 0xff3da8,
          emissiveIntensity: 2.85,
          roughness: 0.14,
        })
      : null;
    if (isCandy) {
      arenaDisposables.push(
        candyBaseGeom!,
        candyStripeGeom!,
        candyCollarGeom!,
        candyCapGeom!,
        candyLanternGeom!,
        candyTopFrameGeom!,
        candyDarkCocoaMat!,
        candyPinkStripeMat!,
        candyLanternGlowMat!
      );
    }

    const cornerCoords = [
      { x: -1, z: -1 },
      { x: cols, z: -1 },
      { x: -1, z: rows },
      { x: cols, z: rows },
    ];
    for (const c of cornerCoords) {
      const pylon = new THREE.Group();
      pylon.position.set(c.x, 0, c.z);

      if (isCyberpunk) {
        // Sleek dark cylindrical Neo-Tokyo corner pedestal with flat glowing cyan top beacon
        const cBase = new THREE.Mesh(cyberBaseGeom!, cyberTrimMat!);
        cBase.position.y = 0.12;
        pylon.add(cBase);

        const cPole = new THREE.Mesh(cyberPoleGeom!, cyberPoleMat!);
        cPole.position.y = 0.72;
        pylon.add(cPole);

        const cRing = new THREE.Mesh(cyberRingGeom!, cyberTrimMat!);
        cRing.position.y = 1.22;
        pylon.add(cRing);

        const cBeacon = new THREE.Mesh(cyberBeaconGeom!, cyanBandMat!);
        cBeacon.position.y = 1.28;
        pylon.add(cBeacon);
      } else if (isLava) {
        const lPlinth = new THREE.Mesh(lavaPlinthGeom!, lavaStoneMat!);
        lPlinth.position.y = 0.17;
        lPlinth.castShadow = isShadowTheme;
        lPlinth.receiveShadow = isShadowTheme;

        const lCol = new THREE.Mesh(lavaColumnGeom!, lavaStoneMat!);
        lCol.position.y = 0.78;
        lCol.castShadow = isShadowTheme;
        lCol.receiveShadow = isShadowTheme;

        const lBasin = new THREE.Mesh(lavaBasinGeom!, lavaBronzeMat!);
        lBasin.position.y = 1.38;
        lBasin.castShadow = isShadowTheme;
        lBasin.receiveShadow = isShadowTheme;

        const lRim = new THREE.Mesh(lavaRimGeom!, lavaBronzeMat!);
        lRim.position.y = 1.58;

        const lBowl = new THREE.Mesh(lavaBowlGeom!, lavaCauldronGlowMat!);
        lBowl.position.y = 1.56;
        lBowl.scale.set(1, 0.40, 1);

        pylon.add(lPlinth, lCol, lBasin, lRim, lBowl);
        if (isStoryLava && lavaCrystalGeom) {
          for (let ci = 0; ci < 3; ci++) {
            const ang = (ci / 3) * Math.PI * 2 + 0.4;
            const cShard = new THREE.Mesh(lavaCrystalGeom, lavaCauldronGlowMat!);
            cShard.position.set(Math.cos(ang) * 0.16, 1.82 - ci * 0.05, Math.sin(ang) * 0.16);
            cShard.rotation.set(Math.sin(ang) * 0.24, ang, -Math.cos(ang) * 0.24);
            pylon.add(cShard);
          }
        }
      } else if (isFactory) {
        const fPlinth = new THREE.Mesh(factoryCornerPlinthGeom!, factoryCapArmorMat!);
        fPlinth.position.y = 0.36;
        fPlinth.castShadow = isShadowTheme;
        fPlinth.receiveShadow = isShadowTheme;

        const fTrim = new THREE.Mesh(factoryCornerTrimGeom!, factoryCapTrimMat!);
        fTrim.position.y = 0.74;
        fTrim.castShadow = isShadowTheme;
        fTrim.receiveShadow = isShadowTheme;

        const fLed = new THREE.Mesh(factoryCornerLedGeom!, factoryCornerLedMat!);
        fLed.position.y = 0.79;

        pylon.add(fPlinth, fTrim, fLed);
      } else if (isDesert) {
        const dPlinth = new THREE.Mesh(desertPlinthGeom!, desertStoneMat!);
        dPlinth.position.y = 0.36;
        dPlinth.castShadow = isShadowTheme;
        dPlinth.receiveShadow = isShadowTheme;

        const dBasin = new THREE.Mesh(desertBasinGeom!, desertBronzeMat!);
        dBasin.position.y = 0.76;
        dBasin.castShadow = isShadowTheme;
        dBasin.receiveShadow = isShadowTheme;

        const dFlame = new THREE.Mesh(desertFlameGeom!, desertFlameMat!);
        dFlame.position.y = 0.98;

        pylon.add(dPlinth, dBasin, dFlame);
      } else if (isIce) {
        const iPlinth = new THREE.Mesh(icePlinthGeom!, iceStoneMat!);
        iPlinth.position.y = 0.43;
        iPlinth.castShadow = isShadowTheme;
        iPlinth.receiveShadow = isShadowTheme;

        const iCap = new THREE.Mesh(iceCapGeom!, iceStoneMat!);
        iCap.position.y = 0.92;
        iCap.castShadow = isShadowTheme;
        iCap.receiveShadow = isShadowTheme;

        pylon.add(iPlinth, iCap);

        const isFrontCorner = c.z === rows;
        if (isFrontCorner) {
          // Glowing cyan crystal lantern orbs + corner hanging icicles on SW/SE corners
          const orb = new THREE.Mesh(iceOrbGeom!, iceLanternMat!);
          orb.position.y = 1.28;
          pylon.add(orb);

          for (let k = -1; k <= 1; k++) {
            const ic = new THREE.Mesh(iceIcicleGeom!, iceIcicleMat!);
            ic.scale.set(0.9, 1.05 - Math.abs(k) * 0.25, 0.9);
            ic.position.set(k * 0.24, 0.32, 0.44);
            pylon.add(ic);
          }
        } else {
          // Warm fire braziers on NW/NE rear corners
          const basin = new THREE.Mesh(iceBasinGeom!, iceIronMat!);
          basin.position.y = 1.12;
          basin.castShadow = isShadowTheme;
          pylon.add(basin);

          const flameMain = new THREE.Mesh(iceFlameGeom!, iceBrazierFlameMat!);
          flameMain.position.y = 1.44;
          pylon.add(flameMain);

          const flameSub = new THREE.Mesh(iceFlameGeom!, iceBrazierFlameMat!);
          flameSub.scale.set(0.68, 0.75, 0.68);
          flameSub.position.set(0.11, 1.38, 0.08);
          flameSub.rotation.z = -0.22;
          pylon.add(flameSub);
        }
      } else if (isGraveyard) {
        const gPlinth = new THREE.Mesh(gyPlinthGeom!, gyStoneMat!);
        gPlinth.position.y = 0.39;
        gPlinth.castShadow = isShadowTheme;
        gPlinth.receiveShadow = isShadowTheme;

        const gCap = new THREE.Mesh(gyCapGeom!, gyStoneMat!);
        gCap.position.y = 0.85;
        gCap.castShadow = isShadowTheme;
        gCap.receiveShadow = isShadowTheme;

        const gBase = new THREE.Mesh(gyLanternBaseGeom!, gyIronMat!);
        gBase.position.y = 0.96;

        const gGlass = new THREE.Mesh(gyLanternGlassGeom!, gyAmberGlowMat!);
        gGlass.position.y = 1.19;

        const gRoof = new THREE.Mesh(gyLanternRoofGeom!, gyIronMat!);
        gRoof.position.y = 1.50;
        gRoof.castShadow = isShadowTheme;

        pylon.add(gPlinth, gCap, gBase, gGlass, gRoof);
        for (const [rx, rz] of [
          [-0.17, -0.17],
          [0.17, -0.17],
          [-0.17, 0.17],
          [0.17, 0.17],
        ]) {
          const rib = new THREE.Mesh(gyLanternRibGeom!, gyIronMat!);
          rib.position.set(rx, 1.19, rz);
          pylon.add(rib);
        }
      } else if (isToxic) {
        const tPlinth = new THREE.Mesh(toxicPlinthGeom!, toxicCornerSteelMat!);
        tPlinth.position.y = 0.38;
        tPlinth.castShadow = isShadowTheme;
        tPlinth.receiveShadow = isShadowTheme;

        const tCollar = new THREE.Mesh(toxicCollarGeom!, toxicCornerTrimMat!);
        tCollar.position.y = 0.80;
        tCollar.castShadow = isShadowTheme;

        const tBeacon = new THREE.Mesh(toxicBeaconGlassGeom!, toxicCornerGlowMat!);
        tBeacon.position.y = 1.07;

        const tCap = new THREE.Mesh(toxicBeaconCapGeom!, toxicCornerTrimMat!);
        tCap.position.y = 1.34;
        tCap.castShadow = isShadowTheme;

        pylon.add(tPlinth, tCollar, tBeacon, tCap);
      } else if (isCandy) {
        const cBase = new THREE.Mesh(candyBaseGeom!, candyDarkCocoaMat!);
        cBase.position.y = 0.14;
        cBase.castShadow = isShadowTheme;
        cBase.receiveShadow = isShadowTheme;

        const cStripe = new THREE.Mesh(candyStripeGeom!, candyPinkStripeMat!);
        cStripe.position.y = 0.39;
        cStripe.castShadow = isShadowTheme;
        cStripe.receiveShadow = isShadowTheme;

        const cCollar = new THREE.Mesh(candyCollarGeom!, candyDarkCocoaMat!);
        cCollar.position.y = 0.60;
        cCollar.castShadow = isShadowTheme;
        cCollar.receiveShadow = isShadowTheme;

        const cCap = new THREE.Mesh(candyCapGeom!, candyDarkCocoaMat!);
        cCap.position.y = 0.75;
        cCap.castShadow = isShadowTheme;

        const cLantern = new THREE.Mesh(candyLanternGeom!, candyLanternGlowMat!);
        cLantern.position.y = 0.98;

        const cTop = new THREE.Mesh(candyTopFrameGeom!, candyDarkCocoaMat!);
        cTop.position.y = 1.19;
        cTop.castShadow = isShadowTheme;

        pylon.add(cBase, cStripe, cCollar, cCap, cLantern, cTop);
      } else {
        const pole = new THREE.Mesh(pylonPoleGeom, pylonPoleMat);
        pole.position.y = 1.2;
        pole.castShadow = isShadowTheme;
        pole.receiveShadow = isShadowTheme;
        pylon.add(pole);

        const head = new THREE.Mesh(pylonHeadGeom, pylonHeadMat);
        head.position.y = 2.45;
        head.castShadow = isShadowTheme;
        head.receiveShadow = isShadowTheme;
        pylon.add(head);

        const beacon = new THREE.Mesh(beaconGeom, beaconMat);
        beacon.position.y = 2.65;
        pylon.add(beacon);
      }

      pylon.traverse((obj) => {
        obj.matrixAutoUpdate = false;
        obj.updateMatrix();
      });
      perimeterGroup.add(pylon);
    }

    const mergedPerimeterGeoms: THREE.BufferGeometry[] = [];
    mergeStaticGroupMeshes(perimeterGroup, undefined, mergedPerimeterGeoms);
    if (mergedPerimeterGeoms.length > 0) {
      arenaDisposables.push(...mergedPerimeterGeoms);
    }
    arenaGroup.add(perimeterGroup);
    } // End stadium perimeter group (omitted in Story open world & Bomber-One interior)

    // 3. High-Speed InstancedMesh for All Hard Pillars and Soft Blocks
    // Reduces draw calls from 2,500 down to 2, ensuring solid 60FPS!
    const hardBlockPositions: Array<{ x: number; y: number }> = [];
    const softBlockPositions: Array<{ x: number; y: number }> = [];

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const cell = state.grid[y][x];
        if (cell.type === 'hard_block' && !isStoryInterior) {
          if (!isSecretVaultPerimeterTile(state.story, x, y)) {
            hardBlockPositions.push({ x, y });
          }
        } else if (cell.type === 'soft_block') {
          softBlockPositions.push({ x, y });
        }
      }
    }

    // 1 single InstancedMesh with 3D sculpted geometry for all hard pillars with individual block outlines (skipped for clean crystal-ice theme)
    const pillarMats = getSharedPillarMaterials(theme);
    const pillarGeom = getHighDefPillarGeometry();
    const pillarOutlineGeom = getHighDefPillarOutlineGeometry();
    const outlineMat = getOutlineMaterial(0x05050b);

    const dummy = new THREE.Object3D();

    if (hardBlockPositions.length > 0) {
      if (!isIce && !isGraveyard && !isCandy) {
        hardPillarsOutlineMesh = new THREE.InstancedMesh(pillarOutlineGeom, outlineMat, hardBlockPositions.length);
        hardPillarsOutlineMesh.castShadow = false;
        hardPillarsOutlineMesh.receiveShadow = false;
        hardPillarsOutlineMesh.renderOrder = 3; // Outlines LAST: ~85%+ rejected by Early-Z against solid pillars & floor
      } else {
        hardPillarsOutlineMesh = null;
      }

      hardPillarsMesh = new THREE.InstancedMesh(pillarGeom, pillarMats.mat, hardBlockPositions.length);
      hardPillarsMesh.castShadow = isShadowTheme;
      hardPillarsMesh.receiveShadow = isShadowTheme;
      hardPillarsMesh.renderOrder = 1; // Solid opaque occluders FIRST to populate Z-buffer

      for (let i = 0; i < hardBlockPositions.length; i++) {
        const p = hardBlockPositions[i];
        dummy.position.set(p.x, 0.47, p.y);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        hardPillarsMesh.setMatrixAt(i, dummy.matrix);
        hardPillarsOutlineMesh?.setMatrixAt(i, dummy.matrix);
      }
      hardPillarsMesh.instanceMatrix.needsUpdate = true;
      hardPillarsMesh.matrixAutoUpdate = false;
      hardPillarsMesh.updateMatrix();
      hardPillarsMesh.computeBoundingSphere();

      if (hardPillarsOutlineMesh) {
        hardPillarsOutlineMesh.instanceMatrix.needsUpdate = true;
        hardPillarsOutlineMesh.matrixAutoUpdate = false;
        hardPillarsOutlineMesh.updateMatrix();
        hardPillarsOutlineMesh.computeBoundingSphere();
      }

      arenaGroup.add(hardPillarsMesh);
      if (hardPillarsOutlineMesh) {
        arenaGroup.add(hardPillarsOutlineMesh);
      }
    } else {
      hardPillarsMesh = null;
      hardPillarsOutlineMesh = null;
    }

    // Custom multi-part 3D destructibles for Story Mode open-world sectors; classic ribbed crates elsewhere.
    let storyDestructibles: StoryDestructibleSet | null = null;
    if (isOpenStoryWorld) {
      if (softBlockPositions.length > 0) {
        storyDestructibles = buildStoryDestructibleSet(theme, softBlockPositions, 0, 0);
        arenaGroup.add(storyDestructibles.group);
        for (let i = 0; i < softBlockPositions.length; i++) {
          const p = softBlockPositions[i];
          const key = p.y * 256 + p.x;
          softBlockIndexMap.set(key, i);
          softBlockKeys.push(key);
        }
      }
      softBlocksMesh = null;
      softBlocksOutlineMesh = null;

      // Biome-authentic corridors, wards, structures & park decorations
      const storyDecor = buildStoryWorldDecor({
        theme,
        state,
        cols,
        rows,
        shadowsEnabled: isShadowTheme,
      });
      arenaGroup.add(storyDecor.group);
      arenaDisposables.push(...storyDecor.disposables);
    } else if (softBlockPositions.length > 0) {
      // 1 single InstancedMesh with 3D ribbed/reinforced container geometry for classic/DM/Defense modes
      const softMat = getSharedSoftBlockMaterial(theme);
      const softGeom = getHighDefSoftBlockGeometry(true);
      const softOutlineGeom = getHighDefSoftBlockOutlineGeometry(true);

      if (!isIce && !isGraveyard && !isCandy) {
        softBlocksOutlineMesh = new THREE.InstancedMesh(softOutlineGeom, outlineMat, softBlockPositions.length);
        softBlocksOutlineMesh.castShadow = false;
        softBlocksOutlineMesh.receiveShadow = false;
        softBlocksOutlineMesh.renderOrder = 3; // Outlines LAST for maximum Early-Z rejection
      } else {
        softBlocksOutlineMesh = null;
      }

      softBlocksMesh = new THREE.InstancedMesh(softGeom, softMat, softBlockPositions.length);
      softBlocksMesh.castShadow = isShadowTheme;
      softBlocksMesh.receiveShadow = isShadowTheme;
      softBlocksMesh.renderOrder = 1; // Solid blocks write Z before ground & outlines

      for (let i = 0; i < softBlockPositions.length; i++) {
        const p = softBlockPositions[i];
        const key = p.y * 256 + p.x;
        dummy.position.set(p.x, 0.48, p.y);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        softBlocksMesh.setMatrixAt(i, dummy.matrix);
        softBlocksOutlineMesh?.setMatrixAt(i, dummy.matrix);
        softBlockIndexMap.set(key, i);
        softBlockKeys.push(key);
      }
      softBlocksMesh.instanceMatrix.needsUpdate = true;
      softBlocksMesh.matrixAutoUpdate = false;
      softBlocksMesh.updateMatrix();
      softBlocksMesh.computeBoundingSphere();

      if (softBlocksOutlineMesh) {
        softBlocksOutlineMesh.instanceMatrix.needsUpdate = true;
        softBlocksOutlineMesh.matrixAutoUpdate = false;
        softBlocksOutlineMesh.updateMatrix();
        softBlocksOutlineMesh.computeBoundingSphere();
      }

      arenaGroup.add(softBlocksMesh);
      if (softBlocksOutlineMesh) {
        arenaGroup.add(softBlocksOutlineMesh);
      }
    } else {
      softBlocksMesh = null;
      softBlocksOutlineMesh = null;
    }

    // Register static opaque software occlusion boxes (arena slab, perimeter curbs, hard pillars, theme skyscrapers)
    staticArenaOccluders.push({
      minX: -0.45,
      minY: -0.35,
      minZ: -0.45,
      maxX: cols - 0.55,
      maxY: -0.02,
      maxZ: rows - 0.55,
    });
    if (!isOpenStoryWorld && !isStoryInterior) {
      staticArenaOccluders.push(
        { minX: -1.3, minY: 0.02, minZ: -1.3, maxX: cols + 0.3, maxY: 0.68, maxZ: -0.7 },
        { minX: -1.3, minY: 0.02, minZ: rows - 0.3, maxX: cols + 0.3, maxY: 0.68, maxZ: rows + 0.3 },
        { minX: -1.3, minY: 0.02, minZ: -1.3, maxX: -0.7, maxY: 0.68, maxZ: rows + 0.3 },
        { minX: cols - 0.3, minY: 0.02, minZ: -1.3, maxX: cols + 0.3, maxY: 0.68, maxZ: rows + 0.3 }
      );
    }
    for (let i = 0; i < hardBlockPositions.length; i++) {
      const p = hardBlockPositions[i];
      staticArenaOccluders.push({
        minX: p.x - 0.44,
        minY: 0.02,
        minZ: p.y - 0.44,
        maxX: p.x + 0.44,
        maxY: 0.90,
        maxZ: p.y + 0.44,
      });
    }
    if (backgroundController?.occluders) {
      for (let i = 0; i < backgroundController.occluders.length; i++) {
        staticArenaOccluders.push(backgroundController.occluders[i]);
      }
    }

    // Static arena geometry matrix optimization
    arenaGroup.matrixAutoUpdate = false;
    arenaGroup.updateMatrix();
    arenaGroup.updateMatrixWorld(true);

  return {
    hardPillarsMesh,
    hardPillarsOutlineMesh,
    softBlocksMesh,
    softBlocksOutlineMesh,
    storyDestructibles,
  };
}

export function updateConveyorBeltScroll(
  activeConveyorTextures: ActiveConveyorTexture[],
  deltaTime: number
): void {
  const beltStep = deltaTime * 1.15;
  for (let i = 0; i < activeConveyorTextures.length; i++) {
    const c = activeConveyorTextures[i];
    if (c.dir === 'up') {
      c.map.offset.y = (c.map.offset.y - beltStep) % 1;
    } else if (c.dir === 'down') {
      c.map.offset.y = (c.map.offset.y + beltStep) % 1;
    } else if (c.dir === 'left') {
      c.map.offset.x = (c.map.offset.x + beltStep) % 1;
    } else {
      c.map.offset.x = (c.map.offset.x - beltStep) % 1;
    }
    c.normalMap.offset.copy(c.map.offset);
  }
}
