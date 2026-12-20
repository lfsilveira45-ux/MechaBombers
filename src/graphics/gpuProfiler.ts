/**
 * Non-blocking WebGL2 GPU Timer Profiler using EXT_disjoint_timer_query_webgl2.
 * Uses a ring buffer of pending queries so the CPU never stalls waiting for GPU results.
 */

export type GpuTimingStatus = 'active' | 'unsupported' | 'disjoint';

export interface GpuProfilerStats {
  gpuTimeMs: number | null;
  gpuTimingSupported: boolean;
  gpuTimingStatus: GpuTimingStatus;
}

interface ExtDisjointTimerQueryWebGL2 {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
}

const MAX_PENDING_QUERIES = 6;

export class WebGLGpuProfiler {
  private gl: WebGL2RenderingContext | null = null;
  private ext: ExtDisjointTimerQueryWebGL2 | null = null;
  private supported = false;
  private enabled = false;
  private activeQuery: WebGLQuery | null = null;
  private pendingQueries: WebGLQuery[] = [];
  private queryPool: WebGLQuery[] = [];
  private smoothedGpuMs: number | null = null;
  private status: GpuTimingStatus = 'unsupported';

  constructor(gl: WebGLRenderingContext | WebGL2RenderingContext | null) {
    this.attachContext(gl);
  }

  public setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    if (!enabled) {
      this.releaseActiveAndPendingQueries();
      this.smoothedGpuMs = null;
    }
  }

  private releaseActiveAndPendingQueries(): void {
    const gl = this.gl;
    if (gl) {
      if (this.activeQuery) {
        try {
          if (this.ext) gl.endQuery(this.ext.TIME_ELAPSED_EXT);
        } catch {
          // Ignore if context already lost
        }
        this.recycleOrDeleteQuery(gl, this.activeQuery);
      }
      for (let i = 0; i < this.pendingQueries.length; i++) {
        this.recycleOrDeleteQuery(gl, this.pendingQueries[i]);
      }
    }
    this.activeQuery = null;
    this.pendingQueries.length = 0;
  }

  private recycleOrDeleteQuery(gl: WebGL2RenderingContext, q: WebGLQuery): void {
    if (this.queryPool.length < MAX_PENDING_QUERIES * 2) {
      this.queryPool.push(q);
    } else {
      gl.deleteQuery(q);
    }
  }

  public attachContext(gl: WebGLRenderingContext | WebGL2RenderingContext | null): void {
    this.dispose();
    this.gl = null;
    this.ext = null;
    this.supported = false;
    this.smoothedGpuMs = null;
    this.status = 'unsupported';

    if (!gl || typeof WebGL2RenderingContext === 'undefined') return;
    if (!(gl instanceof WebGL2RenderingContext)) return;

    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as ExtDisjointTimerQueryWebGL2 | null;
    if (!ext) return;

    this.gl = gl;
    this.ext = ext;
    this.supported = true;
    this.status = 'active';
  }

  private pollCompletedQueries(): void {
    const gl = this.gl;
    const ext = this.ext;
    if (!gl || !ext || this.pendingQueries.length === 0) return;

    // Check disjoint flag once before reading pending results
    const disjoint = Boolean(gl.getParameter(ext.GPU_DISJOINT_EXT));
    if (disjoint) {
      for (let i = 0; i < this.pendingQueries.length; i++) {
        this.recycleOrDeleteQuery(gl, this.pendingQueries[i]);
      }
      this.pendingQueries.length = 0;
      this.status = 'disjoint';
      return;
    }

    while (this.pendingQueries.length > 0) {
      const oldest = this.pendingQueries[0];
      const available = gl.getQueryParameter(oldest, gl.QUERY_RESULT_AVAILABLE);
      if (!available) break;

      this.pendingQueries.shift();
      const elapsedNs = Number(gl.getQueryParameter(oldest, gl.QUERY_RESULT) || 0);
      this.recycleOrDeleteQuery(gl, oldest);

      if (elapsedNs >= 0 && Number.isFinite(elapsedNs)) {
        const ms = elapsedNs / 1_000_000;
        this.smoothedGpuMs =
          this.smoothedGpuMs === null ? ms : this.smoothedGpuMs * 0.8 + ms * 0.2;
        this.status = 'active';
      }
    }
  }

  public beginFrame(): void {
    if (!this.enabled || !this.supported || !this.gl || !this.ext) return;
    this.pollCompletedQueries();

    // Prevent unbounded queue growth if driver stalls query availability
    if (this.pendingQueries.length >= MAX_PENDING_QUERIES || this.activeQuery) {
      return;
    }

    try {
      const q = this.queryPool.pop() || this.gl.createQuery();
      if (!q) return;
      this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q);
      this.activeQuery = q;
    } catch {
      this.activeQuery = null;
      this.supported = false;
      this.status = 'unsupported';
    }
  }

  public endFrame(): void {
    if (!this.enabled || !this.supported || !this.gl || !this.ext || !this.activeQuery) return;
    try {
      this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
      this.pendingQueries.push(this.activeQuery);
    } catch {
      this.gl.deleteQuery(this.activeQuery);
      this.supported = false;
      this.status = 'unsupported';
    } finally {
      this.activeQuery = null;
    }
  }

  public getStats(): GpuProfilerStats {
    return {
      gpuTimeMs:
        this.smoothedGpuMs !== null ? Math.round(this.smoothedGpuMs * 100) / 100 : null,
      gpuTimingSupported: this.supported,
      gpuTimingStatus: this.status,
    };
  }

  public dispose(): void {
    const gl = this.gl;
    if (gl) {
      if (this.activeQuery) {
        try {
          if (this.ext) gl.endQuery(this.ext.TIME_ELAPSED_EXT);
        } catch {
          // Ignore if context already lost
        }
        gl.deleteQuery(this.activeQuery);
      }
      for (let i = 0; i < this.pendingQueries.length; i++) {
        gl.deleteQuery(this.pendingQueries[i]);
      }
      for (let i = 0; i < this.queryPool.length; i++) {
        gl.deleteQuery(this.queryPool[i]);
      }
    }
    this.activeQuery = null;
    this.pendingQueries.length = 0;
    this.queryPool.length = 0;
  }
}
