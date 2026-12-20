import type { GameScreen } from '../game/types';

type Listener = () => void;
type TrimmerFn = (retainRatio?: number) => void;
type ViewerStatsFn = () => { totalViewers: number; activeLoops: number };
type CountProviderFn = () => number;

class SessionCoordinator {
  private currentScreen: GameScreen = 'title';
  private blockingModalCount = 0;

  private readonly screenListeners = new Set<Listener>();
  private readonly idleTrimmers = new Set<TrimmerFn>();
  private viewerStatsProvider: ViewerStatsFn | null = null;
  private audioVoiceCountProvider: CountProviderFn | null = null;
  private hudUpdatesPerSecProvider: CountProviderFn | null = null;

  public setCurrentScreen(screen: GameScreen): void {
    if (this.currentScreen === screen) return;
    this.currentScreen = screen;
    this.notifyListeners();
  }

  public getCurrentScreen(): GameScreen {
    return this.currentScreen;
  }

  public acquireBlockingModal(): () => void {
    this.blockingModalCount++;
    if (this.blockingModalCount === 1) {
      this.notifyListeners();
    }
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.blockingModalCount = Math.max(0, this.blockingModalCount - 1);
      if (this.blockingModalCount === 0) {
        this.notifyListeners();
      }
    };
  }

  public hasBlockingModal(): boolean {
    return this.blockingModalCount > 0;
  }

  public subscribeScreenState(listener: Listener): () => void {
    this.screenListeners.add(listener);
    return () => {
      this.screenListeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    this.screenListeners.forEach((fn) => fn());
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

  public registerViewerStatsProvider(provider: ViewerStatsFn): () => void {
    this.viewerStatsProvider = provider;
    return () => {
      if (this.viewerStatsProvider === provider) {
        this.viewerStatsProvider = null;
      }
    };
  }

  public getViewerStats(): { totalViewers: number; activeLoops: number } {
    return this.viewerStatsProvider
      ? this.viewerStatsProvider()
      : { totalViewers: 0, activeLoops: 0 };
  }

  public registerAudioVoiceStatsProvider(provider: CountProviderFn): () => void {
    this.audioVoiceCountProvider = provider;
    return () => {
      if (this.audioVoiceCountProvider === provider) {
        this.audioVoiceCountProvider = null;
      }
    };
  }

  public getActiveAudioVoiceCount(): number {
    return this.audioVoiceCountProvider ? this.audioVoiceCountProvider() : 0;
  }

  public registerHudUpdatesProvider(provider: CountProviderFn): () => void {
    this.hudUpdatesPerSecProvider = provider;
    return () => {
      if (this.hudUpdatesPerSecProvider === provider) {
        this.hudUpdatesPerSecProvider = null;
      }
    };
  }

  public getHudUpdatesPerSec(): number {
    return this.hudUpdatesPerSecProvider ? this.hudUpdatesPerSecProvider() : 0;
  }
}

export const sessionCoordinator = new SessionCoordinator();
