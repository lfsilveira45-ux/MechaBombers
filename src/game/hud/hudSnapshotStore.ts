import { sessionCoordinator } from '../../core/sessionCoordinator';
import type { GameState } from '../engine/types';

type HudListener = (snapshot: GameState) => void;

class HudSnapshotStore {
  private readonly hudListeners = new Set<HudListener>();
  private lastHudSnapshot: GameState | null = null;
  private readonly hudTimestamps = new Float64Array(128);
  private hudTsWriteIdx = 0;

  constructor() {
    sessionCoordinator.registerHudUpdatesProvider(() => this.getHudUpdatesPerSec());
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
}

export const hudSnapshotStore = new HudSnapshotStore();
