import React, { useEffect, useState, MutableRefObject } from 'react';
import { PerformanceMetricsSnapshot } from '../game/types';
import type { SceneManager } from '../graphics/sceneManager';

interface PerformanceMonitorProps {
  sceneManagerRef: MutableRefObject<SceneManager | null>;
  language: 'pt' | 'en';
}

export const PerformanceMonitor: React.FC<PerformanceMonitorProps> = ({
  sceneManagerRef,
  language,
}) => {
  const [metrics, setMetrics] = useState<PerformanceMetricsSnapshot | null>(null);

  useEffect(() => {
    const sample = () => {
      const mgr = sceneManagerRef.current;
      if (mgr && typeof mgr.getPerformanceSnapshot === 'function') {
        setMetrics(mgr.getPerformanceSnapshot());
      }
    };
    sample();
    const id = window.setInterval(sample, 250);
    return () => window.clearInterval(id);
  }, [sceneManagerRef]);

  if (!metrics) return null;

  const isPt = language === 'pt';
  const fpsColor =
    metrics.fps >= 52 ? 'text-[#4ADE80]' : metrics.fps >= 30 ? 'text-[#FACC15]' : 'text-[#F87171]';

  const aaLabel = (mode: PerformanceMetricsSnapshot['effectiveAntiAliasing']) => {
    if (mode === 'msaa_native') return 'MSAA';
    if (mode === 'msaa_fbo') return 'MSAA(FBO)';
    if (mode === 'msaa+fxaa') return 'MSAA+FXAA';
    if (mode === 'fxaa') return 'FXAA';
    return 'OFF';
  };
  const cfgAaLabel =
    metrics.antiAliasing === 'msaa_ultra'
      ? 'MSAA'
      : metrics.antiAliasing === 'fxaa'
        ? 'FXAA'
        : 'OFF';
  const effAaStr = aaLabel(metrics.effectiveAntiAliasing);
  const aaDiverged =
    (metrics.antiAliasing === 'msaa_ultra' && !effAaStr.startsWith('MSAA')) ||
    (metrics.antiAliasing === 'fxaa' && effAaStr !== 'FXAA');

  const shdReasonTag =
    metrics.shadowReason === 'active'
      ? 'ON'
      : metrics.shadowReason === 'theme_disabled'
        ? 'OFF(Tema)'
        : metrics.shadowReason === 'thermal_throttled'
          ? 'OFF(T4)'
          : metrics.shadowReason === 'preset_off'
            ? 'OFF(Perf)'
            : 'OFF(Cfg)';

  const hintLabel: Record<PerformanceMetricsSnapshot['bottleneckHint'], string> = {
    balanced: isPt ? 'Equil.' : 'Balanced',
    cpu_draw_calls: 'CPU Draws',
    gpu_fillrate: 'GPU Fill',
    gpu_shaders_tris: 'GPU Tris/Shd',
    thermal_throttle: isPt ? 'Térmico' : 'Thermal',
  };

  return (
    <div
      className="fixed bottom-3 left-3 z-40 pointer-events-none select-none rounded-lg border border-[#38BDF8]/45 bg-[#071326]/90 px-2.5 py-2 font-mono text-[10px] leading-tight text-[#E2E8F0] shadow-lg min-w-[235px]"
      aria-hidden="true"
    >
      <div className="flex items-center justify-between border-b border-[#38BDF8]/25 pb-1 mb-1">
        <span className="font-bold tracking-wider text-[#38BDF8]">PERF MONITOR</span>
        <span className={`font-bold tabular-nums ${fpsColor}`}>
          {metrics.fps} FPS <span className="text-[#94A3B8] font-normal">({metrics.avgFps} avg)</span>
        </span>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 tabular-nums">
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">Frame:</span>
          <span>{metrics.frameTimeMs.toFixed(1)}ms</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">Sim/CPU:</span>
          <span>
            {metrics.simTimeMs.toFixed(1)}/{metrics.cpuRenderPrepMs.toFixed(1)}ms
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">GPU:</span>
          <span>
            {metrics.gpuTimeMs !== null
              ? `${metrics.gpuTimeMs.toFixed(1)}ms`
              : metrics.gpuTimingStatus === 'disjoint'
                ? 'Disjoint'
                : 'N/A'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">AI:</span>
          <span>{metrics.aiTimeMs.toFixed(2)}ms</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">Sync/Anm:</span>
          <span>
            {metrics.entitySyncTimeMs.toFixed(1)}/{metrics.animTimeMs.toFixed(1)}ms
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">Draws:</span>
          <span>
            {metrics.drawCalls} ({metrics.renderPasses}p)
          </span>
        </div>
        <div className="col-span-2 flex justify-between text-[9px] text-[#CBD5E1]">
          <span className="text-[#94A3B8]">Pass:</span>
          <span>
            M:{metrics.mainPassCalls} S:{metrics.shadowPassCalls}({metrics.shadowCastersCount}c) P:{metrics.postFxPassCalls}
            {metrics.maskPassCalls > 0 ? ` Msk:${metrics.maskPassCalls}` : ''}
            {metrics.auxPassCalls > 0 ? ` Aux:${metrics.auxPassCalls}` : ''}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">Tris:</span>
          <span>{(metrics.triangles / 1000).toFixed(1)}k</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">Geo/Tex:</span>
          <span>
            {metrics.geometries}/{metrics.textures}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">Shd/Aud:</span>
          <span>
            {metrics.shaderPrograms}/{metrics.audioActiveVoices}v
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">{isPt ? 'Partíc:' : 'Partcl:'}</span>
          <span>
            {metrics.activeParticles} ({metrics.pooledParticles}p)
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">Ents:</span>
          <span>
            {metrics.activeEntities} ({metrics.pooledEntities}p)
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">HUD/Aux:</span>
          <span>
            {metrics.hudUpdatesPerSec}/s | {metrics.auxActiveLoops}/{metrics.auxRenderers}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">DPR:</span>
          <span>
            {metrics.effectiveDpr.toFixed(2)} ({Math.round(metrics.dynamicScale * 100)}%)
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">Res:</span>
          <span>
            {metrics.renderWidth}x{metrics.renderHeight}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">AA:</span>
          <span className={aaDiverged ? 'text-[#FACC15]' : ''}>
            {aaDiverged ? `${cfgAaLabel}→${effAaStr}` : effAaStr}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">Shd:</span>
          <span
            className={
              metrics.configuredShadows && !metrics.shadowsEnabled ? 'text-[#FACC15]' : ''
            }
          >
            {shdReasonTag}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">Jit/Thm:</span>
          <span className={metrics.thermalTier >= 3 ? 'text-[#F87171]' : metrics.thermalTier >= 1 ? 'text-[#FACC15]' : 'text-[#4ADE80]'}>
            {metrics.frameJitterMs.toFixed(1)}ms T{metrics.thermalTier}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">Hint:</span>
          <span className={metrics.bottleneckHint === 'balanced' ? 'text-[#4ADE80]' : 'text-[#FACC15]'}>
            {hintLabel[metrics.bottleneckHint]}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">Cache:</span>
          <span>
            {metrics.cachedTexturesCount}t/{metrics.cachedMemoryMb.toFixed(1)}MB
          </span>
        </div>
        {metrics.jsHeapMb !== null && (
          <div className="flex justify-between text-[#CBD5E1]">
            <span className="text-[#94A3B8]">Heap:</span>
            <span>{metrics.jsHeapMb.toFixed(1)} MB</span>
          </div>
        )}
      </div>
    </div>
  );
};
