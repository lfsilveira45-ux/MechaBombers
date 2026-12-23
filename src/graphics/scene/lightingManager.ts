import * as THREE from 'three';
import { ArenaTheme, GraphicsQualityPreset } from '../../game/types';

export interface SceneLightingRig {
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  dirLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  ambientLight: THREE.AmbientLight;
  hemiLight: THREE.HemisphereLight;
  arenaSpotLight: THREE.SpotLight;
  arenaFillSpotLight: THREE.SpotLight;
  envMapTexture: THREE.Texture | null;
  isSoftwareGl: boolean;
}

export function isArenaShadowTheme(theme: ArenaTheme): boolean {
  return (
    theme === 'meadow' ||
    theme === 'lava' ||
    theme === 'factory' ||
    theme === 'desert' ||
    theme === 'ice_castle' ||
    theme === 'haunted_graveyard' ||
    theme === 'toxic_sewer' ||
    theme === 'candy_park' ||
    theme === 'test_room'
  );
}

export function isDynamicEntityShadowTheme(theme: ArenaTheme): boolean {
  return (
    theme === 'meadow' ||
    theme === 'lava' ||
    theme === 'factory' ||
    theme === 'desert' ||
    theme === 'test_room'
  );
}

export function setEntityShadows(group: THREE.Object3D, enableShadows: boolean): void {
  if (group.userData.shadowsEnabled === enableShadows) return;
  group.userData.shadowsEnabled = enableShadows;
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      const mat = m.material as THREE.Material | undefined;
      const isOutline = m.userData?.isOutline || (mat && mat.side === THREE.BackSide);
      m.castShadow = enableShadows && !isOutline;
      m.receiveShadow = false;
    }
  });
}

export function resolveShadowMapSize(
  isSoftwareGl: boolean,
  graphicsPreset?: GraphicsQualityPreset,
  isMobile = false,
  isLowEndDevice = false
): number {
  if (isSoftwareGl || graphicsPreset === 'performance') return isLowEndDevice ? 512 : 768;
  if (graphicsPreset === 'balanced') return isLowEndDevice ? 768 : 1024;
  if (graphicsPreset === 'ultra') return isMobile || isLowEndDevice ? 1024 : 1536;
  return isLowEndDevice ? 768 : 1024;
}

export function applyThemeShadowSettings(
  theme: ArenaTheme,
  renderer: THREE.WebGLRenderer,
  dirLight: THREE.DirectionalLight,
  graphicsPreset?: GraphicsQualityPreset,
  isSoftwareGl = false,
  shadowsEnabled = true,
  isMobile = false,
  isLowEndDevice = false
): void {
  const useShadows = shadowsEnabled && isArenaShadowTheme(theme);
  const useDynamicShadowUpdates =
    useShadows &&
    graphicsPreset !== 'balanced' &&
    graphicsPreset !== 'performance' &&
    isDynamicEntityShadowTheme(theme);
  renderer.shadowMap.enabled = useShadows;
  renderer.shadowMap.autoUpdate = useDynamicShadowUpdates;
  renderer.shadowMap.needsUpdate = useShadows;
  dirLight.castShadow = useShadows;

  if (useShadows) {
    const shadowSize = resolveShadowMapSize(
      isSoftwareGl,
      graphicsPreset,
      isMobile,
      isLowEndDevice
    );
    if (dirLight.shadow.mapSize.width !== shadowSize) {
      dirLight.shadow.mapSize.set(shadowSize, shadowSize);
      dirLight.shadow.map?.dispose();
      dirLight.shadow.map = null;
    }
  } else if (dirLight.shadow.map) {
    dirLight.shadow.map.dispose();
    dirLight.shadow.map = null;
  }
}

const THEME_BACKGROUND_COLORS: Record<string, number> = {
  meadow: 0x245921,
  lava: 0x0c070a,
  factory: 0x070b12,
  desert: 0x38bdf8,
  cyberpunk: 0x030208,
  ice_castle: 0x0a1c36,
  space_station: 0x010006,
  toxic_sewer: 0x010502,
  candy_park: 0xf7a8ce,
  haunted_graveyard: 0x07111e,
  test_room: 0xffffff,
};

const THEME_LIGHTING_PALETTES: Record<
  string,
  { sun: number; sky: number; ground: number; rim: number; sunInt?: number }
> = {
  meadow: { sun: 0xfff1c9, sky: 0x9ae8f5, ground: 0x134210, rim: 0x84cc16, sunInt: 1.68 },
  lava: { sun: 0xffd0a6, sky: 0x3b2a3e, ground: 0x3a1204, rim: 0xff6a1a, sunInt: 1.52 },
  factory: { sun: 0xe6f2ff, sky: 0x5c85b8, ground: 0x09101d, rim: 0x00e5ff, sunInt: 1.48 },
  desert: { sun: 0xffe4a8, sky: 0xffd580, ground: 0x8a5216, rim: 0xf59e0b, sunInt: 1.56 },
  cyberpunk: { sun: 0x6366f1, sky: 0x0a0618, ground: 0x020108, rim: 0x00f0ff, sunInt: 0.22 },
  ice_castle: { sun: 0xe6f3ff, sky: 0x7dd3fc, ground: 0x0e2a4d, rim: 0x38bdf8, sunInt: 1.38 },
  space_station: { sun: 0xf0ebff, sky: 0x93c5fd, ground: 0x140d2e, rim: 0xc084fc, sunInt: 1.38 },
  toxic_sewer: { sun: 0xd9f99d, sky: 0x164a2a, ground: 0x040a06, rim: 0x22c55e, sunInt: 1.24 },
  candy_park: { sun: 0xfff0db, sky: 0xffe6f2, ground: 0x9d174d, rim: 0xff85b8, sunInt: 1.24 },
  haunted_graveyard: { sun: 0xcbe4ff, sky: 0x5c8ab8, ground: 0x0b1610, rim: 0x38bdf8, sunInt: 1.38 },
  test_room: { sun: 0xffffff, sky: 0xffffff, ground: 0xe2e8f0, rim: 0xe0f2fe, sunInt: 1.45 },
};

export function configureThemeLighting(
  rig: SceneLightingRig,
  theme: ArenaTheme,
  cols: number,
  rows: number,
  graphicsPreset?: GraphicsQualityPreset,
  shadowsEnabled = true,
  isMobile = false,
  isLowEndDevice = false
): void {
  const {
    scene,
    renderer,
    dirLight,
    rimLight,
    ambientLight,
    hemiLight,
    arenaSpotLight,
    arenaFillSpotLight,
    envMapTexture,
    isSoftwareGl,
  } = rig;

  scene.background = new THREE.Color(THEME_BACKGROUND_COLORS[theme] || 0x0f172a);
  scene.fog = null;

  const isMeadow = theme === 'meadow';
  const isLava = theme === 'lava';
  const isFactory = theme === 'factory';
  const isDesert = theme === 'desert';
  const isIce = theme === 'ice_castle';
  const isGraveyard = theme === 'haunted_graveyard';
  const isToxic = theme === 'toxic_sewer';
  const isCandy = theme === 'candy_park';
  const isTestRoom = theme === 'test_room';
  const isShadowTheme = isArenaShadowTheme(theme);
  const useShadows = shadowsEnabled && isShadowTheme;

  const tLight = THEME_LIGHTING_PALETTES[theme] || THEME_LIGHTING_PALETTES.meadow;
  dirLight.color.setHex(tLight.sun);
  hemiLight.color.setHex(tLight.sky);
  hemiLight.groundColor.setHex(tLight.ground);
  rimLight.color.setHex(tLight.rim);

  if (theme === 'cyberpunk') {
    const isStoryOpenWorld = cols > 50;
    if (isStoryOpenWorld) {
      renderer.toneMappingExposure = 1.24;
      dirLight.color.setHex(0x818cf8);
      dirLight.intensity = 0.84;
      dirLight.castShadow = false;
      dirLight.visible = true;
      renderer.shadowMap.enabled = false;
      renderer.shadowMap.autoUpdate = false;
      ambientLight.color.setHex(0x161233);
      ambientLight.intensity = 0.34;
      ambientLight.visible = true;
      hemiLight.color.setHex(0x38bdf8);
      hemiLight.groundColor.setHex(0x3b0764);
      hemiLight.intensity = 0.56;
      hemiLight.visible = true;
      rimLight.color.setHex(0x22d3ee);
      rimLight.intensity = 0.62;
      rimLight.visible = true;
      scene.environment = envMapTexture;
      scene.environmentIntensity = 0.46;
      arenaSpotLight.intensity = 0;
      arenaSpotLight.visible = false;
      arenaFillSpotLight.intensity = 0;
      arenaFillSpotLight.visible = false;
    } else {
      renderer.toneMappingExposure = 1.18;
      dirLight.intensity = 0;
      dirLight.castShadow = false;
      dirLight.visible = false;
      renderer.shadowMap.enabled = false;
      renderer.shadowMap.autoUpdate = false;
      ambientLight.intensity = 0;
      ambientLight.visible = false;
      hemiLight.color.setHex(0x38bdf8);
      hemiLight.groundColor.setHex(0x4c0519);
      hemiLight.intensity = 0.22;
      hemiLight.visible = true;
      rimLight.intensity = 0;
      rimLight.visible = false;
      scene.environment = envMapTexture;
      scene.environmentIntensity = 0.24;

      const cX = (cols - 1) / 2;
      const cZ = (rows - 1) / 2;
      const halfSpanX = cols * 0.5 + 0.35;
      const halfSpanZ = rows * 0.5 + 0.35;
      const halfDiag = Math.hypot(halfSpanX, halfSpanZ);
      const spotHeight = 25.0;

      arenaSpotLight.position.set(cX, spotHeight, cZ + 0.8);
      arenaSpotLight.target.position.set(cX, 0.0, cZ);
      arenaSpotLight.target.updateMatrixWorld();
      arenaSpotLight.angle = Math.min(0.54, Math.atan((halfDiag * 0.96) / spotHeight));
      arenaSpotLight.penumbra = 0.22;
      arenaSpotLight.decay = 0.35;
      arenaSpotLight.distance = spotHeight + halfDiag + 4.5;
      arenaSpotLight.intensity = 15.5;
      arenaSpotLight.visible = true;

      const fillHeight = 14.0;
      const fillZ = rows + 2.2;
      const fillRayLen = Math.hypot(fillHeight - 0.3, fillZ - (cZ + 1.0));
      arenaFillSpotLight.position.set(cX, fillHeight, fillZ);
      arenaFillSpotLight.target.position.set(cX, 0.3, cZ + 1.0);
      arenaFillSpotLight.target.updateMatrixWorld();
      arenaFillSpotLight.angle = Math.min(0.62, Math.atan((halfSpanX + 0.8) / fillRayLen));
      arenaFillSpotLight.penumbra = 0.38;
      arenaFillSpotLight.decay = 0.35;
      arenaFillSpotLight.distance = Math.hypot(fillHeight, rows + 3.0) + 1.5;
      arenaFillSpotLight.intensity = 6.5;
      arenaFillSpotLight.visible = true;
    }
  } else {
    dirLight.intensity = tLight.sunInt || 1.55;
    dirLight.visible = true;
    if (isShadowTheme) {
      if (useShadows) {
        const shadowSize = resolveShadowMapSize(
          isSoftwareGl,
          graphicsPreset,
          isMobile,
          isLowEndDevice
        );
        if (dirLight.shadow.mapSize.width !== shadowSize) {
          dirLight.shadow.mapSize.set(shadowSize, shadowSize);
          dirLight.shadow.map?.dispose();
          dirLight.shadow.map = null;
        }
        const arenaHalfSpan = Math.max(cols, rows) * 0.5;
        const shadowBound = Math.max(11.5, arenaHalfSpan + 4.5);
        dirLight.shadow.camera.far = isDesert || isIce || isGraveyard || isCandy ? 96 : 86;
        dirLight.shadow.camera.left = -shadowBound;
        dirLight.shadow.camera.right = shadowBound;
        dirLight.shadow.camera.top = shadowBound;
        dirLight.shadow.camera.bottom = -shadowBound;
        dirLight.shadow.camera.updateProjectionMatrix();
        dirLight.castShadow = true;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.autoUpdate =
          graphicsPreset !== 'balanced' &&
          graphicsPreset !== 'performance' &&
          isDynamicEntityShadowTheme(theme);
        renderer.shadowMap.needsUpdate = true;
      } else {
        dirLight.castShadow = false;
        renderer.shadowMap.enabled = false;
        renderer.shadowMap.autoUpdate = false;
        if (dirLight.shadow.map) {
          dirLight.shadow.map.dispose();
          dirLight.shadow.map = null;
        }
      }

      if (isMeadow) {
        renderer.toneMappingExposure = 0.96;
        ambientLight.color.setHex(0x1b4d14);
        ambientLight.intensity = 0.14;
        hemiLight.intensity = 0.58;
        rimLight.intensity = 0.40;
        scene.environmentIntensity = 0.24;
      } else if (isFactory) {
        if (cols > 50) {
          // Story Mode Fábrica Mecanizada: Cool slate-steel industrial complex depth on Planeta Ômega
          scene.background = new THREE.Color(0x070d18);
          scene.fog = new THREE.FogExp2(0x09111f, 0.0028);
          renderer.toneMappingExposure = 1.06;
          dirLight.color.setHex(0xfdf4e7);
          dirLight.intensity = 1.44;
          ambientLight.color.setHex(0x0d1b2e);
          ambientLight.intensity = 0.26;
          hemiLight.color.setHex(0x7dd3fc);
          hemiLight.groundColor.setHex(0x162032);
          hemiLight.intensity = 0.62;
          rimLight.color.setHex(0x38bdf8);
          rimLight.intensity = 1.38;
          scene.environmentIntensity = 0.50;
        } else {
          renderer.toneMappingExposure = 1.04;
          ambientLight.color.setHex(0x0d1b2e);
          ambientLight.intensity = 0.26;
          hemiLight.intensity = 0.56;
          rimLight.intensity = 1.28;
          scene.environmentIntensity = 0.48;
        }
      } else if (isDesert) {
        renderer.toneMappingExposure = 1.02;
        ambientLight.color.setHex(0x5c3610);
        ambientLight.intensity = 0.24;
        hemiLight.intensity = 0.58;
        rimLight.intensity = 0.92;
        scene.environmentIntensity = 0.32;
      } else if (isIce) {
        if (cols > 50) {
          // Story Mode Cidadela Glacial: Crisp high-contrast Arctic daylight, slate-vs-ice depth & subtle glacial mist
          scene.background = new THREE.Color(0x0b1f38);
          scene.fog = new THREE.FogExp2(0x0c2440, 0.0034);
          renderer.toneMappingExposure = 1.06;
          dirLight.color.setHex(0xf2f8ff);
          dirLight.intensity = 1.48;
          ambientLight.color.setHex(0x183459);
          ambientLight.intensity = 0.24;
          hemiLight.color.setHex(0x93c5fd);
          hemiLight.groundColor.setHex(0x1d3554);
          hemiLight.intensity = 0.72;
          rimLight.color.setHex(0x38bdf8);
          rimLight.intensity = 1.02;
          scene.environmentIntensity = 0.42;
        } else {
          renderer.toneMappingExposure = 1.04;
          ambientLight.color.setHex(0x1b3a63);
          ambientLight.intensity = 0.30;
          hemiLight.intensity = 0.68;
          rimLight.intensity = 0.92;
          scene.environmentIntensity = 0.44;
        }
      } else if (isGraveyard) {
        if (cols > 50) {
          // Story Mode Cripta Assombrada: Nocturnal silver-moonlit gothic cemetery with violet spectral haze
          scene.background = new THREE.Color(0x050814);
          scene.fog = new THREE.FogExp2(0x080c1c, 0.0044);
          renderer.toneMappingExposure = 1.04;
          dirLight.color.setHex(0xcbe4ff);
          dirLight.intensity = 1.46;
          ambientLight.color.setHex(0x13162b);
          ambientLight.intensity = 0.26;
          hemiLight.color.setHex(0x5c73a8);
          hemiLight.groundColor.setHex(0x161224);
          hemiLight.intensity = 0.66;
          rimLight.color.setHex(0xa855f7);
          rimLight.intensity = 0.98;
          scene.environmentIntensity = 0.36;
        } else {
          renderer.toneMappingExposure = 0.98;
          ambientLight.color.setHex(0x0f1a24);
          ambientLight.intensity = 0.28;
          hemiLight.intensity = 0.56;
          rimLight.intensity = 0.72;
          scene.environmentIntensity = 0.30;
        }
      } else if (isToxic) {
        if (cols > 50) {
          // Story Mode Dutos Tóxicos: Deep industrial containment cavern with crisp directional steel highlights & subtle chemical mist
          scene.background = new THREE.Color(0x030b06);
          scene.fog = new THREE.FogExp2(0x041008, 0.0044);
          renderer.toneMappingExposure = 1.08;
          dirLight.color.setHex(0xdcfce7);
          dirLight.intensity = 1.44;
          ambientLight.color.setHex(0x0b1f13);
          ambientLight.intensity = 0.25;
          hemiLight.color.setHex(0x86efac);
          hemiLight.groundColor.setHex(0x08160d);
          hemiLight.intensity = 0.56;
          rimLight.color.setHex(0x4ade80);
          rimLight.intensity = 1.14;
          scene.environmentIntensity = 0.48;
        } else {
          renderer.toneMappingExposure = 1.06;
          ambientLight.color.setHex(0x0a1c10);
          ambientLight.intensity = 0.24;
          hemiLight.intensity = 0.54;
          rimLight.intensity = 1.18;
          scene.environmentIntensity = 0.44;
        }
      } else if (isCandy) {
        if (cols > 50) {
          // Story Mode Mundo Doce: Crisp bright sunlit daytime sky with zero artificial lights
          scene.background = new THREE.Color(0xbae6fd);
          renderer.toneMappingExposure = 1.08;
          dirLight.color.setHex(0xfffbeb);
          dirLight.intensity = 1.72;
          ambientLight.color.setHex(0xffeef6);
          ambientLight.intensity = 0.4;
          hemiLight.color.setHex(0xffffff);
          hemiLight.groundColor.setHex(0xf9a8d4);
          hemiLight.intensity = 0.88;
          rimLight.intensity = 0.62;
          scene.environmentIntensity = 0.44;
        } else {
          renderer.toneMappingExposure = 0.94;
          ambientLight.color.setHex(0x591c42);
          ambientLight.intensity = 0.22;
          hemiLight.intensity = 0.56;
          rimLight.intensity = 0.58;
          scene.environmentIntensity = 0.38;
        }
      } else if (isTestRoom) {
        renderer.toneMappingExposure = 1.0;
        ambientLight.color.setHex(0xffffff);
        ambientLight.intensity = 0.68;
        hemiLight.intensity = 0.85;
        rimLight.intensity = 0.60;
        scene.environmentIntensity = 0.42;
      } else if (isLava) {
        if (cols > 50) {
          // Story Mode Planície Infernal: Volcanic twilight with glowing magma bounce & distant heat haze
          scene.background = new THREE.Color(0x140605);
          scene.fog = new THREE.FogExp2(0x180705, 0.0056);
          renderer.toneMappingExposure = 1.06;
          dirLight.color.setHex(0xffd2a6);
          dirLight.intensity = 1.48;
          ambientLight.color.setHex(0x260e0b);
          ambientLight.intensity = 0.26;
          hemiLight.color.setHex(0xffb48a);
          hemiLight.groundColor.setHex(0xff4d0a);
          hemiLight.intensity = 0.68;
          rimLight.color.setHex(0xff7722);
          rimLight.intensity = 1.42;
          scene.environmentIntensity = 0.34;
        } else {
          renderer.toneMappingExposure = 1.08;
          ambientLight.color.setHex(0x1b1626);
          ambientLight.intensity = 0.24;
          hemiLight.intensity = 0.52;
          rimLight.intensity = 1.35;
          scene.environmentIntensity = 0.38;
        }
      } else {
        renderer.toneMappingExposure = 1.08;
        ambientLight.color.setHex(0x1b1626);
        ambientLight.intensity = 0.24;
        hemiLight.intensity = 0.52;
        rimLight.intensity = 1.35;
        scene.environmentIntensity = 0.38;
      }
    } else {
      dirLight.castShadow = false;
      renderer.shadowMap.enabled = false;
      renderer.shadowMap.autoUpdate = false;
      const isSpace = theme === 'space_station';
      if (isSpace && cols > 50) {
        scene.background = new THREE.Color(0x010006);
        renderer.toneMappingExposure = 1.10;
        dirLight.color.setHex(0xe8f2ff);
        dirLight.intensity = 1.56;
        ambientLight.color.setHex(0x161438);
        ambientLight.intensity = 0.34;
        hemiLight.color.setHex(0x93c5fd);
        hemiLight.groundColor.setHex(0x151030);
        hemiLight.intensity = 0.64;
        rimLight.color.setHex(0xa855f7);
        rimLight.intensity = 1.18;
        scene.environmentIntensity = 0.68;
      } else {
        renderer.toneMappingExposure = isSpace ? 1.12 : 1.18;
        ambientLight.color.setHex(isSpace ? 0x1e1b4b : 0xffffff);
        ambientLight.intensity = isSpace ? 0.36 : 0.45;
        hemiLight.intensity = isSpace ? 0.58 : 0.72;
        rimLight.intensity = isSpace ? 0.96 : 0.82;
        scene.environmentIntensity = isSpace ? 0.62 : 1.0;
      }
    }

    ambientLight.visible = true;
    hemiLight.visible = true;
    rimLight.visible = true;
    scene.environment = envMapTexture;
    arenaSpotLight.intensity = 0;
    arenaSpotLight.visible = false;
    arenaFillSpotLight.intensity = 0;
    arenaFillSpotLight.visible = false;
  }

  const arenaMidX = (cols - 1) / 2;
  const arenaMidZ = (rows - 1) / 2;
  if (isMeadow || isCandy) {
    dirLight.position.set(arenaMidX + 14, 34, arenaMidZ + 16);
  } else if (isDesert) {
    dirLight.position.set(arenaMidX + 14, 34, arenaMidZ + 14);
  } else if (isLava || isFactory) {
    dirLight.position.set(arenaMidX + 12, 34, arenaMidZ + 14);
  } else {
    dirLight.position.set(arenaMidX + 12, 42, arenaMidZ + 22);
  }
  dirLight.target.position.set(arenaMidX, 0, arenaMidZ);
  dirLight.target.updateMatrixWorld();

  rimLight.position.set(
    isLava || isFactory || isDesert ? arenaMidX - 18 : arenaMidX - 16,
    isLava || isFactory || isDesert ? 22 : 28,
    isLava || isFactory || isDesert ? arenaMidZ - 20 : arenaMidZ - 16
  );
  rimLight.target.position.set(arenaMidX, 0, arenaMidZ);
  rimLight.target.updateMatrixWorld();
}
