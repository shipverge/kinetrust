/**
 * Physics-based stroke synthesiser used for scenarios, reference cohorts and
 * tests. Seeded (mulberry32) so every trajectory is reproducible bit-for-bit.
 *
 * Model: minimum-jerk reach (Flash & Hogan 1985) along a bowed path, optional
 * submovement segmentation (hemiparesis), sinusoidal tremor generators with
 * amplitude modulation, white physiological noise, timing jitter, and
 * coaching pauses that freeze voluntary progress while tremor continues.
 */
import type { KinematicSample, MotorCondition, SampleSource } from '../types/kinetrust';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rng: () => number): number {
  const u = Math.max(1e-12, rng());
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export interface TremorComponent {
  hz: number;
  ampPx: number;
  /** Amplitude-modulation depth 0..1 (0.7 Hz envelope). */
  modulation?: number;
}

export interface PauseSpec {
  /** Voluntary progress (0..1) at which the hand freezes. */
  atProgress: number;
  durationSec: number;
}

export interface StrokeSpec {
  seed: number;
  sampleCount?: number;
  rateHz?: number;
  from?: [number, number];
  to?: [number, number];
  curvaturePx?: number;
  tremors?: TremorComponent[];
  noisePx?: number;
  pauses?: PauseSpec[];
  /** Submovement segmentation depth 0..0.95 (hemiparesis). */
  segmentation?: number;
  /** Low-frequency lateral wander (Hz, px) — e.g. ataxic drift. */
  wander?: { hz: number; ampPx: number };
  timingJitterMs?: number;
  basePressure?: number;
  source?: SampleSource;
  startTimeMs?: number;
  /** Round coordinates to this grid (1 = integer CSS px, like a DPR-1 mouse). */
  quantizePx?: number;
}

const minimumJerk = (s: number) => {
  const c = Math.min(1, Math.max(0, s));
  return c * c * c * (10 - 15 * c + 6 * c * c);
};

export function synthesizeStroke(spec: StrokeSpec): KinematicSample[] {
  const rng = mulberry32(spec.seed);
  const n = spec.sampleCount ?? 128;
  const fs = spec.rateHz ?? 60;
  const [x0, y0] = spec.from ?? [80, 220];
  const [x1, y1] = spec.to ?? [520, 180];
  const curv = spec.curvaturePx ?? 16;
  const tremors = spec.tremors ?? [];
  const noise = spec.noisePx ?? 0.15;
  const pauses = [...(spec.pauses ?? [])].sort((a, b) => a.atProgress - b.atProgress);
  const seg = Math.min(0.95, Math.max(0, spec.segmentation ?? 0));
  const jitter = spec.timingJitterMs ?? 1;
  const p0 = spec.basePressure ?? 0.5;
  const source = spec.source ?? 'simulation';
  const tStart = spec.startTimeMs ?? 0;

  const totalSec = (n - 1) / fs;
  const pauseSec = pauses.reduce((s, p) => s + p.durationSec, 0);
  const moveSec = Math.max(0.4, totalSec - pauseSec);
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const phases = tremors.map(() => rng() * Math.PI * 2);
  const wanderPhase = rng() * Math.PI * 2;

  // Map wall-clock time to voluntary progress, freezing during pauses.
  const pauseWindows: Array<[number, number]> = [];
  {
    let shift = 0;
    for (const p of pauses) {
      const at = p.atProgress * moveSec + shift;
      pauseWindows.push([at, at + p.durationSec]);
      shift += p.durationSec;
    }
  }
  const activeTime = (t: number) => {
    let paused = 0;
    for (const [a, b] of pauseWindows) {
      if (t >= b) paused += b - a;
      else if (t > a) paused += t - a;
    }
    return t - paused;
  };

  const out: KinematicSample[] = [];
  for (let i = 0; i < n; i++) {
    const tNom = i / fs;
    const tSec = i === 0 || i === n - 1 ? tNom : tNom + ((rng() - 0.5) * 2 * jitter) / 1000;
    const s = activeTime(tSec) / moveSec;
    let u = minimumJerk(s);
    if (seg > 0) u = u - (seg * Math.sin(2 * Math.PI * 3 * u)) / (2 * Math.PI * 3);
    let px = x0 + dx * u + nx * curv * Math.sin(Math.PI * u);
    let py = y0 + dy * u + ny * curv * Math.sin(Math.PI * u);
    if (spec.wander) {
      const w = spec.wander.ampPx * Math.sin(2 * Math.PI * spec.wander.hz * tSec + wanderPhase);
      px += nx * w;
      py += ny * w;
    }
    tremors.forEach((tr, k) => {
      const env = 1 + (tr.modulation ?? 0) * Math.sin(2 * Math.PI * 0.7 * tSec + phases[k] * 0.5);
      const v = tr.ampPx * env * Math.sin(2 * Math.PI * tr.hz * tSec + phases[k]);
      px += nx * v + (dx / len) * v * 0.45;
      py += ny * v + (dy / len) * v * 0.45;
    });
    px += gaussian(rng) * noise;
    py += gaussian(rng) * noise;
    if (spec.quantizePx && spec.quantizePx > 0) {
      px = Math.round(px / spec.quantizePx) * spec.quantizePx;
      py = Math.round(py / spec.quantizePx) * spec.quantizePx;
    }
    const pressure = Math.min(1, Math.max(0, p0 + 0.04 * Math.sin(Math.PI * s) + gaussian(rng) * 0.01));
    out.push({ t: tStart + tSec * 1000, x: px, y: py, pressure, source });
  }
  return out;
}

// ───────────────────────── Condition presets ─────────────────────────

export interface ConditionVariation {
  /** 0..1 deterministic variation draw; the cohort uses seeded draws. */
  ampScale?: number;
  freqShift?: number;
  curvScale?: number;
}

export function conditionSpec(condition: MotorCondition, seed: number, v: ConditionVariation = {}): StrokeSpec {
  const a = v.ampScale ?? 1;
  const f = v.freqShift ?? 0;
  const c = v.curvScale ?? 1;
  switch (condition) {
    case 'neurotypical':
      return { seed, curvaturePx: 18 * c, tremors: [{ hz: 10 + f, ampPx: 0.12 * a }], noisePx: 0.15 };
    case 'parkinsons_tremor':
      return {
        seed,
        curvaturePx: 12 * c,
        to: [470, 190],
        tremors: [{ hz: 5.2 + f, ampPx: 3.2 * a, modulation: 0.25 }, { hz: 10, ampPx: 0.12 }],
        noisePx: 0.2,
        basePressure: 0.58,
      };
    case 'essential_tremor':
      return {
        seed,
        curvaturePx: 16 * c,
        tremors: [{ hz: 7.6 + f, ampPx: 2.4 * a, modulation: 0.2 }, { hz: 10, ampPx: 0.12 }],
        noisePx: 0.2,
      };
    case 'post_stroke_hemiparesis':
      return {
        seed,
        curvaturePx: 38 * c,
        to: [440, 200],
        segmentation: 0.72,
        wander: { hz: 1.3, ampPx: 5 * a },
        tremors: [{ hz: 10 + f, ampPx: 0.15 }],
        noisePx: 0.25,
        basePressure: 0.62,
      };
  }
}

/** Acute coercion overlay: adrenergic 9–14 Hz burst, coaching pauses, extra noise. */
export function withAcuteCoercion(spec: StrokeSpec, intensity = 1): StrokeSpec {
  return {
    ...spec,
    tremors: [...(spec.tremors ?? []), { hz: 11.5, ampPx: 2.6 * intensity, modulation: 0.35 }],
    pauses: [
      { atProgress: 0.38, durationSec: 0.27 },
      { atProgress: 0.66, durationSec: 0.3 },
    ],
    noisePx: (spec.noisePx ?? 0.15) * 2,
  };
}

/**
 * Seeded within-condition variation used to build reference cohorts. Includes
 * the nuisance variance real devices add: stroke length 90–240 samples,
 * 0.1–0.5 px physiological tremor, 0.15–0.45 px sensor noise and, for half
 * the strokes, integer-pixel quantisation (DPR-1 mouse).
 */
export function cohortStrokes(condition: MotorCondition, count = 12, seedBase = 7000): KinematicSample[][] {
  const rng = mulberry32(seedBase + condition.length * 131);
  const strokes: KinematicSample[][] = [];
  for (let i = 0; i < count; i++) {
    const v: ConditionVariation = {
      ampScale: 0.8 + rng() * 0.4,
      freqShift: (rng() - 0.5) * 0.6,
      curvScale: 0.75 + rng() * 0.5,
    };
    const base = conditionSpec(condition, seedBase + i * 17 + condition.length, v);
    const physio = 0.1 + rng() * 0.4;
    strokes.push(
      synthesizeStroke({
        ...base,
        sampleCount: 90 + Math.floor(rng() * 150),
        noisePx: Math.max(base.noisePx ?? 0.15, 0.15 + rng() * 0.3),
        tremors: [...(base.tremors ?? []).filter((t) => t.hz !== 10), { hz: 9 + rng() * 2.5, ampPx: physio }],
        quantizePx: i % 2 === 0 ? 1 : undefined,
      }),
    );
  }
  return strokes;
}
