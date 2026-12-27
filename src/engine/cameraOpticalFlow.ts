/**
 * Optional on-device camera micro-motion tracker. Pure Canvas 2D frame
 * differencing with a motion-weighted centroid — no WASM, no model download,
 * no network. Frames are downscaled to 96×72 greyscale, compared with the
 * previous frame, and only the resulting (t, x, y) centroid is kept. Pixels
 * are discarded every frame.
 */
import type { KinematicSample } from '../types/kinetrust';

export const FLOW_WIDTH = 96;
export const FLOW_HEIGHT = 72;

/** Rec. 601 luma from RGBA. */
export function rgbaToGray(rgba: Uint8ClampedArray, out = new Float32Array(rgba.length / 4)): Float32Array {
  for (let i = 0, j = 0; j < out.length; i += 4, j++) out[j] = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
  return out;
}

export interface MotionCentroid {
  x: number;
  y: number;
  /** Fraction of pixels above threshold (0..1). */
  energy: number;
}

/**
 * Motion-weighted centroid of |curr − prev| above `threshold` (0..255).
 * Returns null when too little moved (energy below `minEnergy`).
 */
export function computeMotionCentroid(
  prev: ArrayLike<number>,
  curr: ArrayLike<number>,
  width: number,
  height: number,
  threshold = 18,
  minEnergy = 0.002,
): MotionCentroid | null {
  let sw = 0, sx = 0, sy = 0, count = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const d = Math.abs(curr[i] - prev[i]);
      if (d < threshold) continue;
      const w = d - threshold;
      sw += w; sx += w * x; sy += w * y; count++;
    }
  }
  const energy = count / (width * height);
  if (sw === 0 || energy < minEnergy) return null;
  return { x: sx / sw, y: sy / sw, energy };
}

export interface CameraTrackerOptions {
  onSample: (s: KinematicSample) => void;
  onError?: (e: Error) => void;
  /** Output scale: centroid units → CSS px (default maps 96 px → 480 px). */
  scale?: number;
  threshold?: number;
}

/** Browser-only helper. Call start() from a user gesture; stop() releases the camera. */
export class CameraMotionTracker {
  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private prev: Float32Array | null = null;
  private raf = 0;
  private running = false;
  private disposed = false;
  private smoothX: number | null = null;
  private smoothY: number | null = null;

  constructor(private readonly opts: CameraTrackerOptions) {}

  get active(): boolean {
    return this.running;
  }

  async start(video: HTMLVideoElement): Promise<void> {
    if (this.running) return;
    this.disposed = false;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera API unavailable in this browser');
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 320 }, height: { ideal: 240 }, facingMode: 'user', frameRate: { ideal: 30 } },
      audio: false,
    });
    if (this.disposed) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    this.stream = stream;
    this.video = video;
    video.muted = true;
    video.playsInline = true;
    video.srcObject = this.stream;
    await video.play();
    if (this.disposed) {
      this.stop();
      return;
    }
    this.canvas = document.createElement('canvas');
    this.canvas.width = FLOW_WIDTH;
    this.canvas.height = FLOW_HEIGHT;
    this.running = true;
    this.prev = null;
    this.loop();
  }

  private loop = () => {
    if (!this.running || !this.video || !this.canvas) return;
    try {
      const ctx = this.canvas.getContext('2d', { willReadFrequently: true });
      if (ctx && this.video.readyState >= 2) {
        ctx.drawImage(this.video, 0, 0, FLOW_WIDTH, FLOW_HEIGHT);
        const gray = rgbaToGray(ctx.getImageData(0, 0, FLOW_WIDTH, FLOW_HEIGHT).data);
        if (this.prev) {
          const c = computeMotionCentroid(this.prev, gray, FLOW_WIDTH, FLOW_HEIGHT, this.opts.threshold ?? 18);
          if (c) {
            // Very light exponential smoothing (α=0.85) so 9–14 Hz content survives at 30 fps.
            // Camera mode is experimental: frame rate limits the usable band to < fps/2.
            this.smoothX = this.smoothX === null ? c.x : 0.85 * c.x + 0.15 * this.smoothX;
            this.smoothY = this.smoothY === null ? c.y : 0.85 * c.y + 0.15 * this.smoothY;
            const scale = this.opts.scale ?? 5;
            this.opts.onSample({ t: performance.now(), x: this.smoothX * scale, y: this.smoothY * scale, pressure: Math.min(1, c.energy * 10), source: 'camera_flow' });
          }
        }
        this.prev = gray;
      }
    } catch (e) {
      this.opts.onError?.(e instanceof Error ? e : new Error(String(e)));
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  stop(): void {
    this.disposed = true;
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop());
    if (this.video) this.video.srcObject = null;
    this.stream = null;
    this.prev = null;
    this.smoothX = this.smoothY = null;
  }
}
