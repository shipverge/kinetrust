/**
 * KineTrust DSP core — deterministic, allocation-light, no randomness.
 *
 * Pipeline: irregular samples → uniform 60 Hz resample → linear detrend →
 * Hann window → zero-pad → radix-2 Cooley–Tukey FFT → band powers, entropy,
 * tremor peak. In parallel: One-Euro filtering, jitter RMS, log-dimensionless
 * jerk, mid-stroke hesitation pauses and path tortuosity.
 */
import type { FftBin, KinematicSample, SpectralMetrics } from '../types/kinetrust';

export const ANALYSIS_RATE_HZ = 60;
export const FFT_SIZE = 128;
/** Longest stroke kept after resampling (≈ 8.5 s at 60 Hz). */
export const MAX_RESAMPLED = 512;

export const BANDS = {
  voluntary: [0.5, 3] as const,
  parkinson: [4, 6] as const,
  essential: [6, 9] as const,
  adrenergic: [9, 14] as const,
  analysis: [0.5, 14] as const,
};

// ───────────────────────── One-Euro filter ─────────────────────────

function smoothingAlpha(dtSec: number, cutoffHz: number): number {
  const tau = 1 / (2 * Math.PI * cutoffHz);
  return 1 / (1 + tau / dtSec);
}

/**
 * One-Euro filter (Casiez, Roussel & Vogel, CHI 2012): a speed-adaptive
 * first-order low-pass. Slow movement → low cutoff (kills tremor jitter);
 * fast movement → higher cutoff (keeps responsiveness).
 */
export class OneEuroFilter {
  private xPrev: number | null = null;
  private dxPrev = 0;
  private tPrev: number | null = null;

  constructor(
    public readonly minCutoffHz = 1.0,
    public readonly beta = 0.004,
    public readonly derivativeCutoffHz = 1.0,
  ) {}

  reset(): void {
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }

  /** @param tSec timestamp in seconds */
  filter(x: number, tSec: number): number {
    if (!Number.isFinite(x) || !Number.isFinite(tSec)) return this.xPrev ?? 0;
    if (this.xPrev === null || this.tPrev === null) {
      this.xPrev = x;
      this.tPrev = tSec;
      return x;
    }
    const dt = Math.max(1e-6, tSec - this.tPrev);
    const dx = (x - this.xPrev) / dt;
    const aD = smoothingAlpha(dt, this.derivativeCutoffHz);
    const dxHat = aD * dx + (1 - aD) * this.dxPrev;
    const cutoff = this.minCutoffHz + this.beta * Math.abs(dxHat);
    const a = smoothingAlpha(dt, cutoff);
    const xHat = a * x + (1 - a) * this.xPrev;
    this.xPrev = xHat;
    this.dxPrev = dxHat;
    this.tPrev = tSec;
    return xHat;
  }
}

export function oneEuroSeries(series: ArrayLike<number>, fs = ANALYSIS_RATE_HZ, filter = new OneEuroFilter()): number[] {
  filter.reset();
  const out = new Array<number>(series.length);
  for (let i = 0; i < series.length; i++) out[i] = filter.filter(series[i], i / fs);
  return out;
}

// ───────────────────────── FFT ─────────────────────────

export function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

/** In-place iterative radix-2 Cooley–Tukey FFT. `re.length` must be a power of two. */
export function fftRadix2(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  if (n !== im.length) throw new Error('fft: re/im length mismatch');
  if (n === 0 || (n & (n - 1)) !== 0) throw new Error(`fft: length ${n} is not a power of two`);
  // Bit-reversal permutation
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let tmp = re[i]; re[i] = re[j]; re[j] = tmp;
      tmp = im[i]; im[i] = im[j]; im[j] = tmp;
    }
  }
  // Butterflies
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wRe = Math.cos(ang);
    const wIm = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cRe = 1;
      let cIm = 0;
      for (let k = 0; k < half; k++) {
        const a = i + k;
        const b = a + half;
        const tRe = re[b] * cRe - im[b] * cIm;
        const tIm = re[b] * cIm + im[b] * cRe;
        re[b] = re[a] - tRe;
        im[b] = im[a] - tIm;
        re[a] += tRe;
        im[a] += tIm;
        const nRe = cRe * wRe - cIm * wIm;
        cIm = cRe * wIm + cIm * wRe;
        cRe = nRe;
      }
    }
  }
}

/**
 * One-sided power spectrum of a real series: linear detrend → Hann window →
 * zero-pad / truncate (keeps the most recent `size` points) → FFT.
 */
export function powerSpectrum(series: ArrayLike<number>, fs = ANALYSIS_RATE_HZ, size = FFT_SIZE): { freqs: number[]; power: number[] } {
  const n = Math.min(series.length, size);
  const start = series.length - n;
  const seg = new Array<number>(n);
  for (let i = 0; i < n; i++) seg[i] = series[start + i];
  const detr = detrendLinear(seg);
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  for (let i = 0; i < n; i++) {
    const w = n > 1 ? 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1))) : 1;
    re[i] = detr[i] * w;
  }
  fftRadix2(re, im);
  const half = size / 2;
  const freqs: number[] = [];
  const power: number[] = [];
  for (let k = 0; k <= half; k++) {
    freqs.push((k * fs) / size);
    power.push(re[k] * re[k] + im[k] * im[k]);
  }
  return { freqs, power };
}

// ───────────────────────── Helpers ─────────────────────────

export function detrendLinear(series: ArrayLike<number>): number[] {
  const n = series.length;
  if (n < 2) return Array.from(series, () => 0);
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = 0; i < n; i++) {
    sx += i; sy += series[i]; sxx += i * i; sxy += i * series[i];
  }
  const den = n * sxx - sx * sx;
  const slope = den === 0 ? 0 : (n * sxy - sx * sy) / den;
  const icpt = (sy - slope * sx) / n;
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) out[i] = series[i] - (icpt + slope * i);
  return out;
}

/** Centred moving average with shrinking window at the edges. */
export function movingAverage(series: ArrayLike<number>, window: number): number[] {
  const n = series.length;
  const half = Math.floor(window / 2);
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - half);
    const b = Math.min(n - 1, i + half);
    let s = 0;
    for (let j = a; j <= b; j++) s += series[j];
    out[i] = s / (b - a + 1);
  }
  return out;
}

/**
 * Quadratic Savitzky–Golay smoother (window 2m+1). Unlike a moving average it
 * preserves curvature, so the residual isolates tremor rather than path bend.
 */
export function savitzkyGolay(series: ArrayLike<number>, window: number): number[] {
  const n = series.length;
  if (n === 0) return [];
  const w = Number.isFinite(window) ? Math.max(5, Math.floor(window)) : 5;
  const m = Math.floor(w / 2);
  const den = (2 * m + 3) * (2 * m + 1) * (2 * m - 1);
  if (den <= 0 || n < 2 * m + 1) return Array.from(series, (v) => (Number.isFinite(v) ? v : 0));
  const coef: number[] = [];
  for (let j = -m; j <= m; j++) coef.push((3 * (3 * m * m + 3 * m - 1) - 15 * j * j) / den);
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    if (i < m || i >= n - m) {
      out[i] = series[i];
      continue;
    }
    let s = 0;
    for (let j = -m; j <= m; j++) s += coef[j + m] * series[i + j];
    out[i] = s;
  }
  return out;
}

function rms(values: number[]): number {
  if (values.length === 0) return 0;
  let s = 0;
  for (const v of values) s += v * v;
  return Math.sqrt(s / values.length);
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))));
  return sorted[idx];
}

const round = (v: number, d = 4) => {
  const f = 10 ** d;
  return Math.round(v * f) / f;
};

export interface UniformTrajectory {
  x: number[];
  y: number[];
  pressure: number[];
  fs: number;
}

/**
 * Linear-interpolation resample onto a uniform grid. Handles unsorted input,
 * duplicate timestamps, sparse camera frames and over-long strokes.
 */
export function resampleUniform(samples: KinematicSample[], fs = ANALYSIS_RATE_HZ): UniformTrajectory {
  if (!Array.isArray(samples)) return { x: [], y: [], pressure: [], fs };
  const clean = samples
    .filter((s) => s !== null && typeof s === 'object' && Number.isFinite(s.t) && Number.isFinite(s.x) && Number.isFinite(s.y))
    .slice()
    .sort((a, b) => a.t - b.t);
  const dedup: KinematicSample[] = [];
  for (const s of clean) {
    if (dedup.length && s.t <= dedup[dedup.length - 1].t) continue;
    dedup.push(s);
  }
  if (dedup.length === 0) return { x: [], y: [], pressure: [], fs };
  if (dedup.length === 1) return { x: [dedup[0].x], y: [dedup[0].y], pressure: [dedup[0].pressure], fs };
  const t0 = dedup[0].t;
  const spanSec = (dedup[dedup.length - 1].t - t0) / 1000;
  let count = Math.floor(spanSec * fs) + 1;
  let tStart = 0;
  if (count > MAX_RESAMPLED) {
    tStart = spanSec - (MAX_RESAMPLED - 1) / fs;
    count = MAX_RESAMPLED;
  }
  const x: number[] = [];
  const y: number[] = [];
  const p: number[] = [];
  let j = 0;
  for (let i = 0; i < count; i++) {
    const tMs = t0 + (tStart + i / fs) * 1000;
    while (j < dedup.length - 2 && dedup[j + 1].t < tMs) j++;
    const a = dedup[j];
    const b = dedup[j + 1];
    const u = Math.min(1, Math.max(0, (tMs - a.t) / (b.t - a.t)));
    x.push(a.x + (b.x - a.x) * u);
    y.push(a.y + (b.y - a.y) * u);
    const pa = Number.isFinite(a.pressure) ? a.pressure : 0.5;
    const pb = Number.isFinite(b.pressure) ? b.pressure : 0.5;
    p.push(pa + (pb - pa) * u);
  }
  return { x, y, pressure: p, fs };
}

// ───────────────────────── Metrics ─────────────────────────

const JITTER_WINDOW = 15; // 250 ms at 60 Hz → high-pass ≈ ≥ 4 Hz
const JERK_WINDOW = 15;
const SPEED_WINDOW = 9; // 150 ms: nulls ≈ 6.7 Hz, short enough to resolve 250 ms pauses

function sumBand(freqs: number[], power: number[], lo: number, hi: number, inclusiveHi = false): number {
  let s = 0;
  for (let k = 0; k < freqs.length; k++) {
    const f = freqs[k];
    if (f >= lo && (inclusiveHi ? f <= hi : f < hi)) s += power[k];
  }
  return s;
}

function peakFrequency(freqs: number[], mag: number[], lo: number, hi: number): number {
  let best = -1;
  for (let k = 1; k < freqs.length - 1; k++) {
    if (freqs[k] < lo || freqs[k] > hi) continue;
    if (best < 0 || mag[k] > mag[best]) best = k;
  }
  if (best < 0) return 0;
  // Parabolic interpolation on log-magnitude for sub-bin accuracy
  const a = Math.log(mag[best - 1] + 1e-12);
  const b = Math.log(mag[best] + 1e-12);
  const c = Math.log(mag[best + 1] + 1e-12);
  const den = a - 2 * b + c;
  const delta = den === 0 ? 0 : Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / den));
  const df = freqs[1] - freqs[0];
  return freqs[best] + delta * df;
}

export function emptyMetrics(): SpectralMetrics {
  return {
    voluntaryPower05to3Hz: 0,
    parkinsonBand4to6Hz: 0,
    essentialBand6to9Hz: 0,
    adrenergicBand9to14Hz: 0,
    adrenergicRmsPx: 0,
    tremorRmsPx: 0,
    spectralEntropy: 0,
    dominantFreqHz: 0,
    tremorPeakHz: 0,
    rawJitter: 0,
    filteredJitter: 0,
    jitterSuppressionPct: 0,
    logJerkIndex: 0,
    hesitationPauses: 0,
    pathTortuosity: 1,
    sampleRateHz: ANALYSIS_RATE_HZ,
    sampleCount: 0,
    fftBins: [],
    rawSeries: [],
    filteredSeries: [],
  };
}

/**
 * Full spectral + kinematic analysis of one stroke. Deterministic: the same
 * samples always yield the same metrics.
 */
export function computeSpectralMetrics(samples: KinematicSample[]): SpectralMetrics {
  const resampled = resampleUniform(samples);
  const n = resampled.x.length;
  if (n < 8) return { ...emptyMetrics(), sampleCount: n };
  // Translation invariance: work relative to the first point (also avoids overflow on huge coordinates).
  const ox = resampled.x[0];
  const oy = resampled.y[0];
  const traj = { ...resampled, x: resampled.x.map((v) => v - ox), y: resampled.y.map((v) => v - oy) };
  const fs = traj.fs;

  // Tremor axis: perpendicular to the overall direction of travel.
  const dxTot = traj.x[n - 1] - traj.x[0];
  const dyTot = traj.y[n - 1] - traj.y[0];
  const disp = Math.hypot(dxTot, dyTot);
  const ux = disp > 1 ? dxTot / disp : 1;
  const uy = disp > 1 ? dyTot / disp : 0;
  const along: number[] = new Array(n);
  const perp: number[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const rx = traj.x[i] - traj.x[0];
    const ry = traj.y[i] - traj.y[0];
    along[i] = rx * ux + ry * uy;
    perp[i] = -rx * uy + ry * ux;
  }

  // Velocity spectrum (first difference × fs): the f² weighting mirrors clinical
  // inertial tremor analysis and stops slow voluntary drift swamping tremor bands.
  // Spectrum = power(along') + power(perp')  (rotation-invariant 2-D power).
  const vel = (s: number[]) => s.slice(1).map((v, i) => (v - s[i]) * fs);
  const sA = powerSpectrum(vel(along), fs);
  const sP = powerSpectrum(vel(perp), fs);
  const freqs = sA.freqs;
  const power = sA.power.map((v, i) => v + sP.power[i]);
  const mag = power.map((v) => Math.sqrt(v));

  const total = sumBand(freqs, power, BANDS.analysis[0], BANDS.analysis[1], true) || 1e-12;
  const voluntary = sumBand(freqs, power, ...BANDS.voluntary) / total;
  const parkinson = sumBand(freqs, power, ...BANDS.parkinson) / total;
  const essential = sumBand(freqs, power, ...BANDS.essential) / total;
  const adrenergic = sumBand(freqs, power, BANDS.adrenergic[0], BANDS.adrenergic[1], true) / total;

  // Absolute band-limited displacement RMS (px) from the position spectra (Parseval,
  // Hann-window corrected). Unlike relative power it does not depend on how much
  // voluntary motion the stroke contains, so sensor/quantisation noise stays small.
  const posA = powerSpectrum(along, fs);
  const posP = powerSpectrum(perp, fs);
  const nSeg = Math.min(n, FFT_SIZE);
  let sumW2 = 0;
  for (let i = 0; i < nSeg; i++) sumW2 += (0.5 * (1 - Math.cos((2 * Math.PI * i) / (nSeg - 1)))) ** 2;
  const bandRms = (lo: number, hi: number) => {
    let e = 0;
    for (let k = 1; k < posA.freqs.length; k++) {
      const f = posA.freqs[k];
      if (f >= lo && f <= hi) e += posA.power[k] + posP.power[k];
    }
    return Math.sqrt((2 * e) / (FFT_SIZE * Math.max(1e-12, sumW2)));
  };
  const adrenergicRmsPx = bandRms(BANDS.adrenergic[0], BANDS.adrenergic[1]);
  const tremorRmsPx = bandRms(BANDS.parkinson[0], BANDS.essential[1]);

  // Normalised Shannon entropy over the analysis band
  let entropy = 0;
  let kCount = 0;
  for (let k = 0; k < freqs.length; k++) {
    if (freqs[k] < BANDS.analysis[0] || freqs[k] > BANDS.analysis[1]) continue;
    kCount++;
    const pk = power[k] / total;
    if (pk > 0) entropy -= pk * Math.log(pk);
  }
  const spectralEntropy = kCount > 1 ? entropy / Math.log(kCount) : 0;

  const dominantFreqHz = peakFrequency(freqs, mag, 0.5, 16);
  const tremorPeakHz = peakFrequency(freqs, mag, 3.5, 16);

  let maxMag = 0;
  for (let k = 0; k < freqs.length; k++) if (freqs[k] <= 16 && mag[k] > maxMag) maxMag = mag[k];
  const fftBins: FftBin[] = [];
  for (let k = 0; k < freqs.length; k++) {
    if (freqs[k] > 16) break;
    fftBins.push({ freqHz: round(freqs[k], 3), magnitude: round(maxMag > 0 ? mag[k] / maxMag : 0, 4) });
  }

  // Jitter before / after One-Euro (high-pass residual RMS, both axes)
  const fx = oneEuroSeries(traj.x, fs);
  const fy = oneEuroSeries(traj.y, fs);
  const residual = (s: number[]) => {
    const ma = savitzkyGolay(s, JITTER_WINDOW);
    const h = Math.floor(JITTER_WINDOW / 2);
    const out: number[] = [];
    for (let i = h; i < s.length - h; i++) out.push(s[i] - ma[i]);
    return out;
  };
  const rawJitter = Math.hypot(rms(residual(traj.x)), rms(residual(traj.y)));
  const filteredJitter = Math.hypot(rms(residual(fx)), rms(residual(fy)));
  const jitterSuppressionPct = rawJitter > 1e-9 ? Math.min(100, Math.max(0, 100 * (1 - filteredJitter / rawJitter))) : 0;

  // Speed profile (tremor-suppressed) for jerk normalisation, pauses, path
  const sx = movingAverage(traj.x, SPEED_WINDOW);
  const sy = movingAverage(traj.y, SPEED_WINDOW);
  const speed: number[] = [0];
  for (let i = 1; i < n; i++) speed.push(Math.hypot(sx[i] - sx[i - 1], sy[i] - sy[i - 1]) * fs);
  const vPeak = Math.max(1, ...speed);

  // Log dimensionless jerk on a Savitzky–Golay smoothed path (≈ 4 Hz cut-off): measures
  // voluntary smoothness (abrupt coached stops, corrections) and ignores pixel
  // quantisation and sensor noise. Tremor is measured separately by band RMS.
  const lx = savitzkyGolay(traj.x, JERK_WINDOW);
  const ly = savitzkyGolay(traj.y, JERK_WINDOW);
  let jerkSq = 0;
  for (let i = 3; i < n; i++) {
    const jx = (lx[i] - 3 * lx[i - 1] + 3 * lx[i - 2] - lx[i - 3]) * fs ** 3;
    const jy = (ly[i] - 3 * ly[i - 1] + 3 * ly[i - 2] - ly[i - 3]) * fs ** 3;
    jerkSq += (jx * jx + jy * jy) / fs;
  }
  const durationSec = (n - 1) / fs;
  const logJerkIndex = Math.log(1 + (durationSec ** 3 / (vPeak * vPeak)) * jerkSq);

  // Mid-stroke hesitation pauses: smoothed speed below a relative floor for ≥ 100 ms
  // Runs touching the analysis edges are reach onset/offset, not hesitation.
  const edge = Math.floor(n * 0.12);
  const mid = speed.slice(edge, n - edge);
  const threshold = Math.max(15, 0.25 * percentile(mid, 0.75));
  const minRun = Math.ceil(0.1 * fs);
  let hesitationPauses = 0;
  let run = 0;
  let runStart = 0;
  for (let i = 0; i < mid.length; i++) {
    if (mid[i] < threshold) {
      if (run === 0) runStart = i;
      run++;
    } else {
      if (run >= minRun && runStart > 0) hesitationPauses++;
      run = 0;
    }
  }

  // Path tortuosity on the smoothed path
  let pathLen = 0;
  for (let i = 1; i < n; i++) pathLen += Math.hypot(sx[i] - sx[i - 1], sy[i] - sy[i - 1]);
  const smoothDisp = Math.hypot(sx[n - 1] - sx[0], sy[n - 1] - sy[0]);
  const pathTortuosity = Math.min(10, Math.max(1, pathLen / Math.max(1, smoothDisp)));

  const tail = Math.min(n, FFT_SIZE);
  const perpDetr = detrendLinear(perp.slice(n - tail));
  const perpFiltered = detrendLinear(oneEuroSeries(perp, fs).slice(n - tail));

  return sanitizeMetrics({
    voluntaryPower05to3Hz: round(voluntary),
    parkinsonBand4to6Hz: round(parkinson),
    essentialBand6to9Hz: round(essential),
    adrenergicBand9to14Hz: round(adrenergic),
    adrenergicRmsPx: round(adrenergicRmsPx),
    tremorRmsPx: round(tremorRmsPx),
    spectralEntropy: round(spectralEntropy),
    dominantFreqHz: round(dominantFreqHz, 3),
    tremorPeakHz: round(tremorPeakHz, 3),
    rawJitter: round(rawJitter),
    filteredJitter: round(filteredJitter),
    jitterSuppressionPct: round(jitterSuppressionPct, 2),
    logJerkIndex: round(logJerkIndex),
    hesitationPauses,
    pathTortuosity: round(pathTortuosity),
    sampleRateHz: fs,
    sampleCount: n,
    fftBins,
    rawSeries: perpDetr.map((v) => round(v, 3)),
    filteredSeries: perpFiltered.map((v) => round(v, 3)),
  });
}

const finiteOr = (v: number, fallback: number, max = Number.MAX_SAFE_INTEGER) => (Number.isFinite(v) ? Math.min(max, v) : fallback);

/** Guarantees every scalar is finite (degenerate or adversarial input can overflow). */
function sanitizeMetrics(m: SpectralMetrics): SpectralMetrics {
  return {
    ...m,
    voluntaryPower05to3Hz: finiteOr(m.voluntaryPower05to3Hz, 0, 1),
    parkinsonBand4to6Hz: finiteOr(m.parkinsonBand4to6Hz, 0, 1),
    essentialBand6to9Hz: finiteOr(m.essentialBand6to9Hz, 0, 1),
    adrenergicBand9to14Hz: finiteOr(m.adrenergicBand9to14Hz, 0, 1),
    adrenergicRmsPx: finiteOr(m.adrenergicRmsPx, 0, 1e6),
    tremorRmsPx: finiteOr(m.tremorRmsPx, 0, 1e6),
    spectralEntropy: finiteOr(m.spectralEntropy, 0, 1),
    dominantFreqHz: finiteOr(m.dominantFreqHz, 0),
    tremorPeakHz: finiteOr(m.tremorPeakHz, 0),
    rawJitter: finiteOr(m.rawJitter, 0, 1e6),
    filteredJitter: finiteOr(m.filteredJitter, 0, 1e6),
    jitterSuppressionPct: finiteOr(m.jitterSuppressionPct, 0, 100),
    logJerkIndex: finiteOr(m.logJerkIndex, 50, 50),
    pathTortuosity: finiteOr(m.pathTortuosity, 1, 10),
    fftBins: m.fftBins.map((b) => ({ freqHz: b.freqHz, magnitude: finiteOr(b.magnitude, 0, 1) })),
    rawSeries: m.rawSeries.map((v) => finiteOr(v, 0, 1e9)),
    filteredSeries: m.filteredSeries.map((v) => finiteOr(v, 0, 1e9)),
  };
}
