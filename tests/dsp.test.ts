import { describe, expect, it } from 'vitest';
import type { KinematicSample } from '../src/types/kinetrust';
import { computeSpectralMetrics, fftRadix2, OneEuroFilter, oneEuroSeries, resampleUniform, FFT_SIZE } from '../src/engine/dsp';
import { mulberry32 } from '../src/engine/kinematicsModel';

const FS = 60;

function tone(hz: number, amp: number, n = 128, opts: { drift?: number; noise?: number; seed?: number } = {}): KinematicSample[] {
  const rng = mulberry32(opts.seed ?? 1);
  const out: KinematicSample[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / FS;
    const noise = opts.noise ? (rng() - 0.5) * 2 * opts.noise : 0;
    out.push({ t: t * 1000, x: 100 + (opts.drift ?? 80) * t, y: 200 + amp * Math.sin(2 * Math.PI * hz * t) + noise, pressure: 0.5, source: 'simulation' });
  }
  return out;
}

describe('radix-2 FFT', () => {
  it('puts a pure integer-bin cosine exactly in its bin', () => {
    const n = 64;
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = Math.cos((2 * Math.PI * 5 * i) / n);
    fftRadix2(re, im);
    const mags = Array.from(re, (r, i) => Math.hypot(r, im[i]));
    expect(mags[5]).toBeCloseTo(n / 2, 6);
    expect(mags[n - 5]).toBeCloseTo(n / 2, 6);
    mags.forEach((m, k) => {
      if (k !== 5 && k !== n - 5) expect(m).toBeLessThan(1e-9);
    });
  });

  it('rejects non-power-of-two lengths', () => {
    expect(() => fftRadix2(new Float64Array(100), new Float64Array(100))).toThrow(/power of two/);
  });

  it('satisfies Parseval on random data', () => {
    const rng = mulberry32(42);
    const n = FFT_SIZE;
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    let timeEnergy = 0;
    for (let i = 0; i < n; i++) {
      re[i] = rng() - 0.5;
      timeEnergy += re[i] ** 2;
    }
    fftRadix2(re, im);
    let freqEnergy = 0;
    for (let i = 0; i < n; i++) freqEnergy += re[i] ** 2 + im[i] ** 2;
    expect(freqEnergy / n).toBeCloseTo(timeEnergy, 9);
  });
});

describe('computeSpectralMetrics', () => {
  it('locates a 5.2 Hz Parkinsonian sinusoid inside the 4–6 Hz band', () => {
    const m = computeSpectralMetrics(tone(5.2, 3));
    expect(m.tremorPeakHz).toBeGreaterThan(4.9);
    expect(m.tremorPeakHz).toBeLessThan(5.5);
    expect(m.parkinsonBand4to6Hz).toBeGreaterThan(0.6);
    expect(m.parkinsonBand4to6Hz).toBeGreaterThan(m.adrenergicBand9to14Hz * 10);
    expect(m.fftBins.length).toBeGreaterThan(30);
    expect(m.rawSeries).toHaveLength(128);
  });

  it('locates a noisy 11.5 Hz adrenergic burst inside the 9–14 Hz band', () => {
    const m = computeSpectralMetrics(tone(11.5, 2.5, 128, { noise: 0.6, seed: 9 }));
    expect(m.tremorPeakHz).toBeGreaterThan(10.8);
    expect(m.tremorPeakHz).toBeLessThan(12.2);
    expect(m.adrenergicBand9to14Hz).toBeGreaterThan(0.5);
    expect(m.adrenergicBand9to14Hz).toBeGreaterThan(m.parkinsonBand4to6Hz);
  });

  it('One-Euro filter suppresses > 50% of tremor jitter on a 5.2 Hz stroke', () => {
    const m = computeSpectralMetrics(tone(5.2, 3));
    expect(m.rawJitter).toBeGreaterThan(1);
    expect(m.filteredJitter).toBeLessThan(m.rawJitter);
    expect(m.jitterSuppressionPct).toBeGreaterThan(50);
  });

  it('One-Euro filter tracks a steady ramp without long-term bias', () => {
    const series = Array.from({ length: 240 }, (_, i) => i * 2);
    const out = oneEuroSeries(series, FS, new OneEuroFilter());
    expect(Math.abs(out[239] - series[239])).toBeLessThan(20);
  });

  it('gracefully pads a short live stroke (40 samples) to the 128-point FFT', () => {
    const m = computeSpectralMetrics(tone(5.2, 3, 40));
    expect(m.sampleCount).toBe(40);
    expect(m.fftBins[1].freqHz).toBeCloseTo(60 / 128, 3);
    expect(m.tremorPeakHz).toBeGreaterThan(4);
    expect(m.tremorPeakHz).toBeLessThan(6.5);
  });

  it('resamples irregular, unsorted, duplicated and sparse camera-rate input', () => {
    const base = tone(5.2, 3, 64).filter((_, i) => i % 2 === 0); // 30 Hz camera-like
    const messy = [...base].reverse();
    messy.push({ ...base[5] });
    const traj = resampleUniform(messy);
    expect(traj.x.length).toBeGreaterThan(60);
    expect(traj.x.every(Number.isFinite)).toBe(true);
    const m = computeSpectralMetrics(messy.map((s) => ({ ...s, source: 'camera_flow' as const })));
    expect(m.tremorPeakHz).toBeGreaterThan(4);
    expect(m.tremorPeakHz).toBeLessThan(6.5);
  });

  it('is deterministic and returns safe empty metrics for degenerate input', () => {
    const a = computeSpectralMetrics(tone(7.5, 2));
    const b = computeSpectralMetrics(tone(7.5, 2));
    expect(a).toEqual(b);
    const e = computeSpectralMetrics([]);
    expect(e.sampleCount).toBe(0);
    expect(e.fftBins).toEqual([]);
    expect(e.pathTortuosity).toBe(1);
  });
});
