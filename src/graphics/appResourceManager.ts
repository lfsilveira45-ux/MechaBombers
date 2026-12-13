import { ArenaTheme, CharacterId, GameScreen, GraphicsQualityPreset } from '../game/types';
import type { GameState } from '../game/logic';
import type { AdaptiveThermalTier } from './adaptiveQuality';
import { loadArenaBackgroundModule } from './arenaBackgrounds';
import { getArenaFloorMaps } from './textures/floorTextures';
import {
  getCoreTextureCacheStats,
  evictCoreTextureCache,
} from './textures/textureCache';
import {
  getBackgroundTextureCacheStats,
  evictInactiveBackgroundTextures,
  setSecondaryTextureProfile,
  getSecondaryTextureProfile,
  type SecondaryTextureProfile,
  type SecondaryTextureCompressionMode,
} from './backgrounds/backgroundTextureUtils';

type Listener = () => void;
type HudListener = (snapshot: GameState) => void;
type TrimmerFn = (retainRatio?: number) => void;
type ViewerStatsFn = () => { totalViewers: number; activeLoops: number };

export type AssetCategory =
  | 'core'
  | 'ui'
  | 'character'
  | 'mount'
  | 'arena'
  | 'animation'
  | 'vfx'
  | 'audio';

export interface LoadProgressState {
  loaded: number;
  total: number;
  percent: number;
  category: AssetCategory;
  stageLabelPt: string;
  stageLabelEn: string;
  detailLabel: string;
}

const MAX_BOUNDED_PRELOAD_CONCURRENCY = 2;

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

class AppResourceManager {
  private currentScreen: GameScreen = 'title';
  private blockingModalCount = 0;

  private readonly resourceListeners = new Set<Listener>();
  private readonly hudListeners = new Set<HudListener>();
  private readonly idleTrimmers = new Set<TrimmerFn>();
  private viewerStatsProvider: ViewerStatsFn | null = null;
  private lastHudSnapshot: GameState | null = null;

  // Rolling 1-second timestamp ring buffer for accurate HUD updates/sec without allocations
  private readonly hudTimestamps = new Float64Array(128);
  private hudTsWriteIdx = 0;

  // Bounded preload queue & deduplication sets (prevents unconstrained parallel spikes)
  private readonly preloadedCharacters = new Set<CharacterId>();
  private readonly preloadedArenas = new Set<ArenaTheme>();
  private activeQueueCount = 0;
  private readonly pendingQueue: Array<() => void> = [];

  // Dynamic secondary arena background texture quality & compression state
  private graphicsPreset: GraphicsQualityPreset = 'balanced';
  private isMobile = false;
  private isSoftwareGl = false;
  private isLowEndDevice = false;
  private thermalTier: AdaptiveThermalTier = 0;
  private activeArenaTheme: ArenaTheme = 'meadow';

  private computeSecondaryTextureProfile(): SecondaryTextureProfile {
    const isConstrained = this.isMobile || this.isLowEndDevice || this.isSoftwareGl;
    let resolutionScale = 0.625;
    let maxDimension = 512;
    let compressionMode: SecondaryTextureCompressionMode = 'rgba4444_5551';
    let enableMipmaps = !this.isSoftwareGl;
    let maxAnisotropy = 2;
    let maxCacheBytes = 16 * 1024 * 1024;

    if (this.graphicsPreset === 'ultra') {
      resolutionScale = isConstrained ? 0.625 : 0.75;
      maxDimension = isConstrained ? 512 : 768;
      compressionMode = isConstrained || this.thermalTier >= 1 ? 'rgba4444_5551' : 'rgba8';
      enableMipmaps = this.thermalTier < 2 && !this.isSoftwareGl;
      maxAnisotropy = isConstrained ? 2 : 4;
      maxCacheBytes = isConstrained ? 16 * 1024 * 1024 : 24 * 1024 * 1024;
    } else if (this.graphicsPreset === 'balanced' || this.graphicsPreset === 'custom') {
      resolutionScale = isConstrained ? 0.5 : 0.625;
      maxDimension = isConstrained ? 384 : 512;
      compressionMode = 'rgba4444_5551';
      enableMipmaps = this.thermalTier === 0 && !this.isSoftwareGl;
      maxAnisotropy = isConstrained ? 1 : 2;
      maxCacheBytes = isConstrained ? 12 * 1024 * 1024 : 16 * 1024 * 1024;
    } else {
      // performance
      resolutionScale = 0.5;
      maxDimension = 256;
      compressionMode = 'rgba4444_5551';
      enableMipmaps = false;
      maxAnisotropy = 1;
      maxCacheBytes = 10 * 1024 * 1024;
    }

    // Dynamic thermal throttling tightens secondary texture footprint even further
    if (this.thermalTier >= 1) {
      compressionMode = 'rgba4444_5551';
      resolutionScale = Math.min(resolutionScale, 0.55);
    }
    if (this.thermalTier >= 2) {
      resolutionScale = Math.min(resolutionScale, 0.5);
      maxDimension = Math.min(maxDimension, 256);
      enableMipmaps = false;
      maxAnisotropy = 1;
      maxCacheBytes = Math.min(maxCacheBytes, 10 * 1024 * 1024);
    }
    if (this.thermalTier >= 3) {
      resolutionScale = Math.min(resolutionScale, 0.375);
      maxDimension = Math.min(maxDimension, 192);
      maxCacheBytes = Math.min(maxCacheBytes, 6 * 1024 * 1024);
    }

    const profileKey = `${this.graphicsPreset}_s${resolutionScale}_d${maxDimension}_${
      compressionMode === 'rgba4444_5551' ? 'c16' : 'c32'
    }_m${enableMipmaps ? 1 : 0}`;

    return {
      resolutionScale,
      minDimension: 48,
      maxDimension,
      compressionMode,
      enableMipmaps,
      maxAnisotropy,
      maxCacheBytes,
      profileKey,
    };
  }

  public configureGraphicsContext(config: {
    graphicsPreset?: GraphicsQualityPreset;
    isMobile?: boolean;
    isSoftwareGl?: boolean;
    isLowEndDevice?: boolean;
    thermalTier?: AdaptiveThermalTier;
    activeTheme?: ArenaTheme;
  }): SecondaryTextureProfile {
    if (config.graphicsPreset !== undefined) this.graphicsPreset = config.graphicsPreset;
    if (config.isMobile !== undefined) this.isMobile = config.isMobile;
    if (config.isSoftwareGl !== undefined) this.isSoftwareGl = config.isSoftwareGl;
    if (config.isLowEndDevice !== undefined) this.isLowEndDevice = config.isLowEndDevice;
    if (config.thermalTier !== undefined) this.thermalTier = config.thermalTier;
    if (config.activeTheme !== undefined) this.activeArenaTheme = config.activeTheme;

    const nextProfile = this.computeSecondaryTextureProfile();
    const changed = setSecondaryTextureProfile(nextProfile);
    if (changed) {
      // Allow freshly tuned preloads for inactive themes under the new profile
      const keepActive = this.preloadedArenas.has(this.activeArenaTheme)
        ? this.activeArenaTheme
        : null;
      this.preloadedArenas.clear();
      if (keepActive) this.preloadedArenas.add(keepActive);
      evictInactiveBackgroundTextures(this.activeArenaTheme, nextProfile.maxCacheBytes);
    }
    return nextProfile;
  }

  public setThermalTexturePressure(
    tier: AdaptiveThermalTier,
    activeTheme?: ArenaTheme
  ): SecondaryTextureProfile {
    if (activeTheme !== undefined) {
      this.activeArenaTheme = activeTheme;
    }
    this.thermalTier = tier;
    const nextProfile = this.computeSecondaryTextureProfile();
    setSecondaryTextureProfile(nextProfile);
    if (tier >= 1) {
      evictInactiveBackgroundTextures(this.activeArenaTheme, nextProfile.maxCacheBytes);
    }
    return nextProfile;
  }

  public getSecondaryTextureProfile(): SecondaryTextureProfile {
    return getSecondaryTextureProfile();
  }

  public setCurrentScreen(screen: GameScreen): void {
    if (this.currentScreen === screen) return;
    this.currentScreen = screen;
    this.notifyResourceListeners();
  }

  public getCurrentScreen(): GameScreen {
    return this.currentScreen;
  }

  public acquireBlockingModal(): () => void {
    this.blockingModalCount++;
    if (this.blockingModalCount === 1) {
      this.notifyResourceListeners();
    }
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.blockingModalCount = Math.max(0, this.blockingModalCount - 1);
      if (this.blockingModalCount === 0) {
        this.notifyResourceListeners();
      }
    };
  }

  public hasBlockingModal(): boolean {
    return this.blockingModalCount > 0;
  }

  public subscribeResourceState(listener: Listener): () => void {
    this.resourceListeners.add(listener);
    return () => {
      this.resourceListeners.delete(listener);
    };
  }

  private notifyResourceListeners(): void {
    this.resourceListeners.forEach((fn) => fn());
  }

  public publishHudSnapshot(snapshot: GameState | null): void {
    this.lastHudSnapshot = snapshot;
    if (snapshot) {
      const now = performance.now();
      this.hudTimestamps[this.hudTsWriteIdx] = now;
      this.hudTsWriteIdx = (this.hudTsWriteIdx + 1) & 127;
      this.hudListeners.forEach((fn) => fn(snapshot));
    }
  }

  public subscribeHudSnapshot(listener: HudListener): () => void {
    this.hudListeners.add(listener);
    if (this.lastHudSnapshot) {
      listener(this.lastHudSnapshot);
    }
    return () => {
      this.hudListeners.delete(listener);
    };
  }

  public getLastHudSnapshot(): GameState | null {
    return this.lastHudSnapshot;
  }

  public resetHudStats(): void {
    this.hudTimestamps.fill(0);
    this.lastHudSnapshot = null;
  }

  public getHudUpdatesPerSec(): number {
    const cutoff = performance.now() - 1000;
    let count = 0;
    for (let i = 0; i < 128; i++) {
      if (this.hudTimestamps[i] >= cutoff) count++;
    }
    return count;
  }

  public registerIdleTrimmer(trimmer: TrimmerFn): () => void {
    this.idleTrimmers.add(trimmer);
    return () => {
      this.idleTrimmers.delete(trimmer);
    };
  }

  public trimAllIdlePools(retainRatio = 0.25): void {
    this.idleTrimmers.forEach((fn) => fn(retainRatio));
  }

  public registerViewerStatsProvider(provider: ViewerStatsFn): void {
    this.viewerStatsProvider = provider;
  }

  public getViewerStats(): { totalViewers: number; activeLoops: number } {
    return this.viewerStatsProvider
      ? this.viewerStatsProvider()
      : { totalViewers: 0, activeLoops: 0 };
  }

  private enqueueBoundedTask<T>(task: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const run = () => {
        this.activeQueueCount++;
        task()
          .then(resolve, reject)
          .finally(() => {
            this.activeQueueCount = Math.max(0, this.activeQueueCount - 1);
            const next = this.pendingQueue.shift();
            if (next) next();
          });
      };

      if (this.activeQueueCount < MAX_BOUNDED_PRELOAD_CONCURRENCY) {
        run();
      } else {
        this.pendingQueue.push(run);
      }
    });
  }

  /**
   * Smart bounded preloading of a character's visor & armor textures during Character Select.
   */
  public preloadCharacterAssets(charId: CharacterId): Promise<void> {
    if (this.preloadedCharacters.has(charId)) return Promise.resolve();
    this.preloadedCharacters.add(charId);

    return this.enqueueBoundedTask(async () => {
      const texMod = await import('./textures/robotTextures');
      texMod.preWarmCharacterVisorTextures(charId);
    });
  }

  /**
   * Pre-warms all 10 playable roster visor textures while screen is faded black before CharacterSelect opens.
   */
  public async preloadAllCharactersForSelect(): Promise<void> {
    const allChars: CharacterId[] = [
      'vektor',
      'bastion',
      'sprout',
      'prism',
      'fuse',
      'aegis',
      'hopper',
      'echo',
      'clamp',
      'nova',
    ];
    const texMod = await import('./textures/robotTextures');
    for (let i = 0; i < allChars.length; i++) {
      const cId = allChars[i];
      if (!this.preloadedCharacters.has(cId)) {
        texMod.preWarmCharacterVisorTextures(cId);
        this.preloadedCharacters.add(cId);
      }
    }
  }

  /**
   * Smart bounded preloading of an arena theme's lazy 3D chunk and floor/curb maps.
   */
  public preloadArenaAssets(theme: ArenaTheme): Promise<void> {
    if (this.preloadedArenas.has(theme)) return Promise.resolve();
    this.preloadedArenas.add(theme);

    return this.enqueueBoundedTask(async () => {
      try {
        await loadArenaBackgroundModule(theme);
        if (theme !== 'test_room') {
          const propMod = await import('./textures/arenaPropTextures');
          getArenaFloorMaps(theme);
          propMod.getStadiumCurbMaps(theme);
        }
      } catch (err) {
        this.preloadedArenas.delete(theme);
        throw err;
      }
    }).catch(() => {});
  }

  /**
   * Enforces texture cache memory budgets by evicting stale textures outside the active theme/match.
   */
  public enforceCacheBudgets(activeTheme: ArenaTheme, activeChars: CharacterId[] = []): void {
    this.activeArenaTheme = activeTheme;
    const profile = getSecondaryTextureProfile();
    evictInactiveBackgroundTextures(activeTheme, profile.maxCacheBytes);
    const keepKeys: string[] = [activeTheme, ...activeChars];
    const coreBudgetBytes =
      this.isLowEndDevice || this.graphicsPreset === 'performance' || this.thermalTier >= 2
        ? 28 * 1024 * 1024
        : 44 * 1024 * 1024;
    evictCoreTextureCache(coreBudgetBytes, keepKeys);
  }

  public getTextureMemoryStats(): { count: number; totalMb: number } {
    const core = getCoreTextureCacheStats();
    const bg = getBackgroundTextureCacheStats();
    const totalBytes = core.totalBytes + bg.totalBytes;
    return {
      count: core.count + bg.count,
      totalMb: Math.round((totalBytes / (1024 * 1024)) * 10) / 10,
    };
  }

  /**
   * Real staged match asset loader & GPU warmup coordinator with granular honest progress updates.
   */
  public async prepareMatchResources(
    options: {
      theme: ArenaTheme;
      characters: CharacterId[];
      onProgress?: (progress: LoadProgressState) => void;
    }
  ): Promise<void> {
    const uniqueChars = Array.from(new Set(options.characters));
    // Tasks: [1] Arena chunk, [2] Arena floor/curb maps, [N] characters, [1] mounts & items, [1] cache budget trim
    const total = 3 + uniqueChars.length + 1;
    let loaded = 0;

    const emit = (category: AssetCategory, stageLabelPt: string, stageLabelEn: string, detailLabel: string) => {
      const percent = Math.min(100, Math.round((loaded / Math.max(1, total)) * 100));
      options.onProgress?.({
        loaded,
        total,
        percent,
        category,
        stageLabelPt,
        stageLabelEn,
        detailLabel,
      });
    };

    emit('arena', 'Carregando cenário 3D...', 'Loading 3D arena module...', options.theme);
    await loadArenaBackgroundModule(options.theme);
    loaded++;
    await yieldToMainThread();

    emit('arena', 'Preparando texturas da arena...', 'Preparing arena PBR textures...', options.theme);
    if (options.theme !== 'test_room') {
      const propMod = await import('./textures/arenaPropTextures');
      getArenaFloorMaps(options.theme);
      propMod.getStadiumCurbMaps(options.theme);
    }
    loaded++;
    await yieldToMainThread();

    const robotTexMod = await import('./textures/robotTextures');
    for (let i = 0; i < uniqueChars.length; i++) {
      const charId = uniqueChars[i];
      emit('character', 'Preparando personagens...', 'Preparing characters...', charId);
      robotTexMod.preWarmCharacterVisorTextures(charId);
      this.preloadedCharacters.add(charId);
      loaded++;
      await yieldToMainThread();
    }

    emit('mount', 'Preparando montáveis e itens...', 'Preparing mounts & items...', 'mounts/items');
    const [mountSharedMod, itemTexMod] = await Promise.all([
      import('./mounts/mountShared'),
      import('./textures/itemBombTextures'),
    ]);
    mountSharedMod.getMountArmorNormalTex();
    mountSharedMod.getMountArmorRoughnessTex();
    mountSharedMod.getMountTreadTex();
    mountSharedMod.getMountDrillTex();
    mountSharedMod.getCrystalNormalTex();
    itemTexMod.getRoboticEggTexture();
    loaded++;
    await yieldToMainThread();

    emit('core', 'Otimizando cache de memória...', 'Balancing cache memory...', options.theme);
    this.enforceCacheBudgets(options.theme, uniqueChars);
    this.preloadedArenas.add(options.theme);
    loaded = total;
    emit('core', 'Arena pronta!', 'Arena ready!', options.theme);
  }
}

export const appResourceManager = new AppResourceManager();
