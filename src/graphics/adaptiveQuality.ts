import * as THREE from 'three';
import { GameSettings, GraphicsQualityPreset } from '../game/types';

export interface HardwareCapabilities {
  isSoftwareGl: boolean;
  isMobile: boolean;
  deviceMemoryGb: number | null;
  hardwareConcurrency: number;
  maxTextureSize: number;
  maxSamples: number;
  isLowEndDevice: boolean;
}

export interface DprBounds {
  minDpr: number;
  baseDpr: number;
  maxDpr: number;
}

export function detectHardwareCapabilities(renderer: THREE.WebGLRenderer): HardwareCapabilities {
  let isSoftwareGl = false;
  let isWeakGpu = false;
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rStr = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');
    isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rStr);
    isWeakGpu =
      /Intel\(R\) HD|Intel\(R\) UHD|Intel HD|Intel UHD|Mali-4|Mali-T|Mali-G3|Mali-G5|Adreno \(TM\) [1-5]|Adreno \(TM\) 61|PowerVR|VideoCore|Vivante/i.test(
        rStr
      );
  } catch {
    isSoftwareGl = false;
    isWeakGpu = false;
  }

  let isMobile = false;
  let deviceMemoryGb: number | null = null;
  let hardwareConcurrency = 4;

  if (typeof navigator !== 'undefined') {
    const nav = navigator as Navigator & { deviceMemory?: number };
    if (typeof nav.deviceMemory === 'number' && Number.isFinite(nav.deviceMemory)) {
      deviceMemoryGb = nav.deviceMemory;
    }
    if (typeof nav.hardwareConcurrency === 'number' && Number.isFinite(nav.hardwareConcurrency)) {
      hardwareConcurrency = Math.max(1, nav.hardwareConcurrency);
    }
    const ua = navigator.userAgent || '';
    const hasTouch =
      (typeof window !== 'undefined' && 'ontouchstart' in window) ||
      (typeof nav.maxTouchPoints === 'number' && nav.maxTouchPoints > 0);
    const coarsePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    const minDim =
      typeof window !== 'undefined'
        ? Math.min(window.innerWidth || 1280, window.innerHeight || 720)
        : 1280;
    isMobile =
      /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (coarsePointer && hasTouch && minDim <= 1024);
  }

  const maxTextureSize = renderer.capabilities?.maxTextureSize || 4096;
  const maxSamples = renderer.capabilities?.maxSamples || 0;

  const isLowEndDevice =
    isSoftwareGl ||
    isWeakGpu ||
    (deviceMemoryGb !== null && deviceMemoryGb <= 4) ||
    hardwareConcurrency <= 4;

  return {
    isSoftwareGl,
    isMobile,
    deviceMemoryGb,
    hardwareConcurrency,
    maxTextureSize,
    maxSamples,
    isLowEndDevice,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function getPresetMaxDprSuggested(preset: GraphicsQualityPreset): number {
  if (preset === 'performance') return 1.0;
  if (preset === 'balanced') return 1.15;
  if (preset === 'ultra') return 1.75;
  return 1.75;
}

export function resolveTargetDprBounds(
  settings: Pick<GameSettings, 'graphicsPreset' | 'resolutionScale' | 'dynamicResolution'>,
  caps: HardwareCapabilities,
  viewportWidth: number,
  viewportHeight: number
): DprBounds {
  const nativeDpr =
    typeof window !== 'undefined' ? clamp(window.devicePixelRatio || 1, 1.0, 3.0) : 1.0;
  const preset = settings.graphicsPreset || 'balanced';

  let minDpr = 0.65;
  let maxDpr = 1.15;
  let baseDpr = 1.15;

  if (preset === 'performance') {
    minDpr = caps.isLowEndDevice ? 0.6 : 0.65;
    maxDpr = caps.isLowEndDevice ? 0.92 : 1.0;
    baseDpr = Math.min(maxDpr, nativeDpr);
  } else if (preset === 'balanced') {
    minDpr = caps.isLowEndDevice ? 0.62 : 0.7;
    maxDpr = caps.isMobile ? 1.05 : Math.min(1.15, Math.max(1.0, nativeDpr));
    if (caps.isLowEndDevice) {
      maxDpr = Math.min(maxDpr, 1.0);
    }
    baseDpr = maxDpr;
  } else if (preset === 'ultra') {
    minDpr = 0.8;
    const ultraCap = caps.isMobile ? 1.5 : 1.75;
    maxDpr = Math.min(ultraCap, Math.max(1.0, nativeDpr));
    baseDpr = maxDpr;
  } else {
    // custom: strictly respect user-configured resolutionScale
    const configured = clamp(
      typeof settings.resolutionScale === 'number' ? settings.resolutionScale : 1.0,
      0.6,
      1.75
    );
    minDpr = Math.max(0.6, Math.min(configured, configured * 0.7));
    maxDpr = configured;
    baseDpr = configured;
  }

  // Prevent devices with giant physical screens from burning fill-rate at high DPR
  const safeW = Math.max(320, viewportWidth);
  const safeH = Math.max(200, viewportHeight);
  const pixelBudget = caps.isSoftwareGl
    ? 1280 * 720
    : caps.isLowEndDevice && preset !== 'ultra'
    ? 1600 * 900
    : caps.isMobile
    ? preset === 'ultra'
      ? 2400 * 1350
      : 1600 * 900
    : preset === 'ultra'
    ? 3840 * 2160
    : 2560 * 1440;
  const budgetMaxDpr = Math.sqrt(pixelBudget / (safeW * safeH));
  if (budgetMaxDpr < maxDpr && preset !== 'custom') {
    maxDpr = clamp(budgetMaxDpr, minDpr, maxDpr);
    baseDpr = Math.min(baseDpr, maxDpr);
  }

  if (caps.isSoftwareGl) {
    maxDpr = Math.min(maxDpr, 1.0);
    baseDpr = Math.min(baseDpr, 1.0);
    minDpr = Math.min(minDpr, maxDpr);
  }

  baseDpr = clamp(baseDpr, minDpr, maxDpr);

  return {
    minDpr: Math.round(minDpr * 100) / 100,
    baseDpr: Math.round(baseDpr * 100) / 100,
    maxDpr: Math.round(maxDpr * 100) / 100,
  };
}

export type AdaptiveThermalTier = 0 | 1 | 2 | 3 | 4;
export type AdaptiveThermalState = 'optimal' | 'scaling' | 'warm' | 'hot' | 'throttled';

export interface AdaptiveAdjustmentResult {
  changed: boolean;
  dpr: number;
  tierChanged: boolean;
  tier: AdaptiveThermalTier;
  thermalState: AdaptiveThermalState;
  bgUpdateStride: number;
  particleDensityScale: number;
  shadowThrottleActive: boolean;
  postFxThrottleActive: boolean;
  frameJitterMs: number;
}

const THERMAL_STATE_NAMES: Record<AdaptiveThermalTier, AdaptiveThermalState> = {
  0: 'optimal',
  1: 'scaling',
  2: 'warm',
  3: 'hot',
  4: 'throttled',
};

const BG_STRIDE_BY_TIER: Record<AdaptiveThermalTier, number> = {
  0: 1,
  1: 2,
  2: 2,
  3: 2,
  4: 3,
};

const PARTICLE_DENSITY_BY_TIER: Record<AdaptiveThermalTier, number> = {
  0: 1.0,
  1: 1.0,
  2: 0.72,
  3: 0.45,
  4: 0.30,
};

const MAX_JITTER_SAMPLES = 64;

export class DynamicResolutionController {
  private bounds: DprBounds = { minDpr: 0.72, baseDpr: 1.25, maxDpr: 1.25 };
  private targetFps = 60;
  private enabled = true;

  private scaleFactor = 1.0;
  private appliedDpr = 1.0;

  private thermalTier: AdaptiveThermalTier = 0;
  private thermalPressure = 0;
  private latestJitterMs = 0;

  private windowElapsedSec = 0;
  private windowRenderMsSum = 0;
  private windowFrames = 0;
  private windowDroppedFrames = 0;
  private cooldownRemainingSec = 0.9;
  private healthyStreak = 0;
  private tierCooldownSec = 0;

  // Fixed ring buffer for zero-allocation frame variance/jitter tracking
  private readonly frameSamplesMs = new Float32Array(MAX_JITTER_SAMPLES);
  private sampleCount = 0;

  public configure(
    bounds: DprBounds,
    targetFps: number,
    enabled: boolean,
    resetScale = false
  ): number {
    this.bounds = bounds;
    this.targetFps = Math.max(24, targetFps || 60);
    this.enabled = enabled;

    const minFactor = this.getMinFactor();
    if (!this.enabled || resetScale) {
      this.scaleFactor = 1.0;
      this.thermalTier = 0;
      this.thermalPressure = 0;
      this.healthyStreak = 0;
      this.windowElapsedSec = 0;
      this.windowRenderMsSum = 0;
      this.windowFrames = 0;
      this.windowDroppedFrames = 0;
      this.sampleCount = 0;
      this.latestJitterMs = 0;
      this.cooldownRemainingSec = 0.9;
      this.tierCooldownSec = 1.2;
    } else {
      this.scaleFactor = clamp(this.scaleFactor, minFactor, 1.0);
    }

    this.appliedDpr = this.computeQuantizedDpr();
    return this.appliedDpr;
  }

  private getMinFactor(): number {
    const denom = Math.max(0.5, this.bounds.baseDpr);
    return clamp(this.bounds.minDpr / denom, 0.5, 1.0);
  }

  private computeQuantizedDpr(): number {
    const raw = this.enabled ? this.bounds.baseDpr * this.scaleFactor : this.bounds.baseDpr;
    const clamped = clamp(raw, this.bounds.minDpr, this.bounds.maxDpr);
    // Quantize to 0.10 DPR steps to eliminate frequent render-target reallocation flashes
    return Math.round(clamped * 10) / 10;
  }

  private computeWindowJitterMs(): number {
    if (this.sampleCount < 4) return this.latestJitterMs;
    let sum = 0;
    for (let i = 0; i < this.sampleCount; i++) {
      sum += this.frameSamplesMs[i];
    }
    const mean = sum / this.sampleCount;
    let madSum = 0;
    let maxDev = 0;
    for (let i = 0; i < this.sampleCount; i++) {
      const dev = Math.abs(this.frameSamplesMs[i] - mean);
      madSum += dev;
      if (dev > maxDev) maxDev = dev;
    }
    const mad = madSum / this.sampleCount;
    return mad * 0.7 + maxDev * 0.3;
  }

  public recordFrame(
    frameIntervalSec: number,
    renderWorkMs = 0
  ): AdaptiveAdjustmentResult {
    if (!this.enabled) {
      return this.buildResult(false, false);
    }

    // Ignore tab-focus spikes or idle pauses
    if (frameIntervalSec <= 0 || frameIntervalSec > 0.15) {
      return this.buildResult(false, false);
    }

    if (this.tierCooldownSec > 0) {
      this.tierCooldownSec = Math.max(0, this.tierCooldownSec - frameIntervalSec);
    }

    if (this.cooldownRemainingSec > 0) {
      this.cooldownRemainingSec = Math.max(0, this.cooldownRemainingSec - frameIntervalSec);
      return this.buildResult(false, false);
    }

    const frameMs = frameIntervalSec * 1000;
    const budgetMs = 1000 / this.targetFps;

    this.windowElapsedSec += frameIntervalSec;
    this.windowRenderMsSum += Math.max(0, renderWorkMs);
    this.windowFrames++;
    if (frameMs > budgetMs * 1.28) {
      this.windowDroppedFrames++;
    }
    if (this.sampleCount < MAX_JITTER_SAMPLES) {
      this.frameSamplesMs[this.sampleCount++] = frameMs;
    } else {
      this.frameSamplesMs[this.windowFrames % MAX_JITTER_SAMPLES] = frameMs;
    }

    // Evaluate over ~1.1s window with enough samples so brief explosions don't resize WebGL targets
    if (this.windowElapsedSec < 1.1 || this.windowFrames < 20) {
      return this.buildResult(false, false);
    }

    const avgFps = this.windowFrames / Math.max(0.001, this.windowElapsedSec);
    const avgRenderMs = this.windowRenderMsSum / Math.max(1, this.windowFrames);
    const dropRatio = this.windowDroppedFrames / Math.max(1, this.windowFrames);
    this.latestJitterMs = this.computeWindowJitterMs();

    this.windowElapsedSec = 0;
    this.windowRenderMsSum = 0;
    this.windowFrames = 0;
    this.windowDroppedFrames = 0;
    this.sampleCount = 0;

    const minFactor = this.getMinFactor();
    const downFpsThreshold = this.targetFps * 0.80;
    const severeFpsThreshold = this.targetFps * 0.68;
    const upFpsThreshold = this.targetFps * 0.96;

    const isSustainedLag =
      avgFps < downFpsThreshold ||
      avgRenderMs > budgetMs * 0.96 ||
      dropRatio > 0.32;
    const isSevereThermal =
      avgFps < severeFpsThreshold ||
      avgRenderMs > budgetMs * 1.20 ||
      (dropRatio > 0.45 && this.latestJitterMs > budgetMs * 0.50);

    let dprChanged = false;
    let tierChanged = false;

    if (isSustainedLag) {
      this.healthyStreak = 0;
      this.thermalPressure = clamp(
        this.thermalPressure + (isSevereThermal ? 0.36 : 0.20),
        0,
        1
      );

      // Step 1: Lower internal resolution scale first (coarse 0.10 steps with 3.5s cooldown)
      if (this.scaleFactor > minFactor + 0.01) {
        const step = isSevereThermal ? 0.14 : 0.10;
        this.scaleFactor = Math.max(minFactor, this.scaleFactor - step);
        this.cooldownRemainingSec = 3.5;
        const nextDpr = this.computeQuantizedDpr();
        if (Math.abs(nextDpr - this.appliedDpr) >= 0.08) {
          this.appliedDpr = nextDpr;
          dprChanged = true;
        }
      }

      // Step 2: Advance progressive thermal tier if resolution alone isn't enough or lag is severe
      if (this.tierCooldownSec <= 0) {
        let desiredTier: AdaptiveThermalTier = this.thermalTier;
        if (this.thermalTier === 0 && (dprChanged || this.scaleFactor < 0.99)) {
          desiredTier = 1;
        } else if (
          this.thermalTier < 2 &&
          (this.thermalPressure >= 0.42 || this.scaleFactor <= minFactor + 0.08 || isSevereThermal)
        ) {
          desiredTier = 2;
        } else if (
          this.thermalTier < 3 &&
          (this.thermalPressure >= 0.68 || isSevereThermal)
        ) {
          desiredTier = 3;
        } else if (
          this.thermalTier < 4 &&
          this.thermalPressure >= 0.88 &&
          avgFps < severeFpsThreshold
        ) {
          desiredTier = 4;
        }

        if (desiredTier > this.thermalTier) {
          this.thermalTier = desiredTier;
          this.tierCooldownSec = 2.4;
          tierChanged = true;
        }
      }

      return this.buildResult(dprChanged, tierChanged);
    }

    // Check healthy recovery conditions with strict 3-window (~2.7-3.6s) hysteresis
    const isHealthy =
      avgFps >= upFpsThreshold &&
      avgRenderMs <= budgetMs * 0.74 &&
      dropRatio <= 0.08 &&
      this.latestJitterMs <= budgetMs * 0.35;

    if (isHealthy) {
      this.healthyStreak++;
      this.thermalPressure = clamp(this.thermalPressure - 0.14, 0, 1);

      if (this.healthyStreak >= 3) {
        this.healthyStreak = 0;

        // Recover thermal tiers in reverse order before raising DPR back up
        if (this.thermalTier > 1 && this.tierCooldownSec <= 0) {
          this.thermalTier = (this.thermalTier - 1) as AdaptiveThermalTier;
          this.tierCooldownSec = 3.0;
          tierChanged = true;
        } else if (this.scaleFactor < 0.995) {
          this.scaleFactor = Math.min(1.0, this.scaleFactor + 0.08);
          this.cooldownRemainingSec = 4.0;
          const nextDpr = this.computeQuantizedDpr();
          if (Math.abs(nextDpr - this.appliedDpr) >= 0.08) {
            this.appliedDpr = nextDpr;
            dprChanged = true;
          }
          if (this.scaleFactor >= 0.995 && this.thermalTier === 1) {
            this.thermalTier = 0;
            tierChanged = true;
          }
        } else if (this.thermalTier > 0 && this.tierCooldownSec <= 0) {
          this.thermalTier = 0;
          tierChanged = true;
        }
      }
    } else {
      // Neutral stability band: hold smoothly without oscillating
      this.healthyStreak = 0;
      this.thermalPressure = clamp(this.thermalPressure - 0.04, 0, 1);
    }

    return this.buildResult(dprChanged, tierChanged);
  }

  private buildResult(changed: boolean, tierChanged: boolean): AdaptiveAdjustmentResult {
    const tier = this.thermalTier;
    return {
      changed,
      dpr: this.appliedDpr,
      tierChanged,
      tier,
      thermalState: THERMAL_STATE_NAMES[tier],
      bgUpdateStride: BG_STRIDE_BY_TIER[tier],
      particleDensityScale: PARTICLE_DENSITY_BY_TIER[tier],
      // Keep shadows and PostFX pipelines stable mid-match to avoid brightness/shadow flicker
      shadowThrottleActive: false,
      postFxThrottleActive: false,
      frameJitterMs: Math.round(this.latestJitterMs * 10) / 10,
    };
  }

  public getScaleFactor(): number {
    return this.scaleFactor;
  }

  public getCurrentDpr(): number {
    return this.appliedDpr;
  }

  public getBounds(): DprBounds {
    return this.bounds;
  }

  public getThermalTier(): AdaptiveThermalTier {
    return this.thermalTier;
  }

  public getThermalState(): AdaptiveThermalState {
    return THERMAL_STATE_NAMES[this.thermalTier];
  }

  public getBgUpdateStride(): number {
    return BG_STRIDE_BY_TIER[this.thermalTier];
  }

  public getParticleDensityScale(): number {
    return PARTICLE_DENSITY_BY_TIER[this.thermalTier];
  }

  public getFrameJitterMs(): number {
    return Math.round(this.latestJitterMs * 10) / 10;
  }
}
