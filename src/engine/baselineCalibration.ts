/**
 * Person-relative motor baselines and duress evaluation.
 *
 * Equity principle: tremor is judged against the person's own chronic
 * signature, never against a neurotypical population norm. A legacy
 * population-norm score is still computed — only to prove, per decision,
 * when KineTrust prevented an ableist false positive (`equityProtected`).
 */
import type {
  DuressAnalysis,
  KinematicSample,
  MeanStd,
  MotorBaselineProfile,
  MotorCondition,
  MotorVerdict,
  SpectralMetrics,
} from '../types/kinetrust';
import { computeSpectralMetrics } from './dsp';
import { cohortStrokes } from './kinematicsModel';

export const MOTOR_CONDITIONS: MotorCondition[] = [
  'neurotypical',
  'parkinsons_tremor',
  'essential_tremor',
  'post_stroke_hemiparesis',
];

/** Minimum standard deviations: keep z-scores honest on small calibration sets. */
export const STD_FLOOR = {
  logJerk: 0.8,
  spectralEntropy: 0.06,
  voluntaryPower: 0.06,
  parkinsonBand: 0.04,
  essentialBand: 0.04,
  adrenergicBand: 0.03,
  adrenergicRmsPx: 0.25,
  hesitationPauses: 0.3,
  pathTortuosity: 0.03,
} as const;

/** Live pad: calibrate from this many of the user's own strokes before judging. */
export const LIVE_CALIBRATION_STROKES = 3;
/** Minimum resampled points (≈ 1 s at 60 Hz) for a reliable spectrum; shorter strokes are not judged. */
export const MIN_LIVE_SAMPLES = 60;

export const Z_CAP = 6;
export const ACUTE_PROBABILITY = 0.6;
export const COACHING_PROBABILITY = 0.15;

const CONDITION_LABELS: Record<MotorCondition, string> = {
  neurotypical: 'Neurotypical reference',
  parkinsons_tremor: "Parkinson's rest/action tremor (4–6 Hz)",
  essential_tremor: 'Essential tremor (6–9 Hz)',
  post_stroke_hemiparesis: 'Post-stroke hemiparesis (segmented reach)',
};

function meanStd(values: number[], floor: number): MeanStd {
  const n = values.length || 1;
  const mean = values.reduce((s, v) => s + v, 0) / n;
  const variance = values.length > 1 ? values.reduce((s, v) => s + (v - mean) ** 2, 0) / (values.length - 1) : 0;
  return { mean: Math.round(mean * 1e4) / 1e4, std: Math.round(Math.max(floor, Math.sqrt(variance)) * 1e4) / 1e4 };
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Split a flat sample stream into strokes on gaps > 250 ms, else 128-sample windows. */
export function segmentStrokes(samples: KinematicSample[]): KinematicSample[][] {
  const sorted = [...samples].sort((a, b) => a.t - b.t);
  const strokes: KinematicSample[][] = [];
  let cur: KinematicSample[] = [];
  for (const s of sorted) {
    if (cur.length && s.t - cur[cur.length - 1].t > 250) {
      strokes.push(cur);
      cur = [];
    }
    cur.push(s);
  }
  if (cur.length) strokes.push(cur);
  const out: KinematicSample[][] = [];
  for (const st of strokes) {
    // Keep whole strokes up to ~10 s at 60 Hz; only split continuous recordings.
    if (st.length <= 600) out.push(st);
    else for (let i = 0; i + 128 <= st.length; i += 256) out.push(st.slice(i, i + 256));
  }
  return out.filter((st) => st.length >= 16);
}

export interface CalibrationOptions {
  id?: string;
  label?: string;
  condition?: MotorCondition;
  calibratedAt?: string;
}

/**
 * Build a personal baseline from calibration strokes (array of strokes or one
 * flat stream). Condition is inferred from the spectrum when not supplied.
 */
export function calibrateCustomBaseline(
  input: KinematicSample[][] | KinematicSample[],
  opts: CalibrationOptions = {},
): MotorBaselineProfile {
  const strokes: KinematicSample[][] =
    input.length > 0 && Array.isArray(input[0]) ? (input as KinematicSample[][]) : segmentStrokes(input as KinematicSample[]);
  if (strokes.length === 0) throw new Error('calibrateCustomBaseline: need at least one stroke of ≥ 16 samples');
  const metrics = strokes.map((s) => computeSpectralMetrics(s));
  return profileFromMetrics(metrics, opts);
}

export function profileFromMetrics(metrics: SpectralMetrics[], opts: CalibrationOptions = {}): MotorBaselineProfile {
  const pd = meanStd(metrics.map((m) => m.parkinsonBand4to6Hz), STD_FLOOR.parkinsonBand);
  const et = meanStd(metrics.map((m) => m.essentialBand6to9Hz), STD_FLOOR.essentialBand);
  const peak = median(metrics.map((m) => m.tremorPeakHz));
  const tort = meanStd(metrics.map((m) => m.pathTortuosity), STD_FLOOR.pathTortuosity);
  let condition = opts.condition;
  if (!condition) {
    // Only tremor conditions are inferred from the spectrum; hemiparesis must be declared
    // (curvy or noisy strokes alone must never label someone as post-stroke).
    if (pd.mean >= 0.35 && peak >= 3.5 && peak < 6.2) condition = 'parkinsons_tremor';
    else if (et.mean >= 0.35 && peak >= 6 && peak < 9.5) condition = 'essential_tremor';
    else condition = 'neurotypical';
  }
  const tremorCondition = condition === 'parkinsons_tremor' || condition === 'essential_tremor';
  return {
    id: opts.id ?? `custom-${condition}`,
    label: opts.label ?? CONDITION_LABELS[condition],
    condition,
    logJerk: meanStd(metrics.map((m) => m.logJerkIndex), STD_FLOOR.logJerk),
    spectralEntropy: meanStd(metrics.map((m) => m.spectralEntropy), STD_FLOOR.spectralEntropy),
    voluntaryPower: meanStd(metrics.map((m) => m.voluntaryPower05to3Hz), STD_FLOOR.voluntaryPower),
    parkinsonBand: pd,
    essentialBand: et,
    adrenergicBand: meanStd(metrics.map((m) => m.adrenergicBand9to14Hz), STD_FLOOR.adrenergicBand),
    adrenergicRmsPx: meanStd(metrics.map((m) => m.adrenergicRmsPx), STD_FLOOR.adrenergicRmsPx),
    hesitationPauses: meanStd(metrics.map((m) => m.hesitationPauses), STD_FLOOR.hesitationPauses),
    pathTortuosity: tort,
    chronicTremorHz: tremorCondition ? Math.round(peak * 100) / 100 : null,
    calibratedAt: opts.calibratedAt ?? new Date().toISOString(),
    strokeCount: metrics.length,
  };
}

/**
 * Four built-in OT reference baselines, each calibrated from 12 seeded strokes
 * of the physics model (see kinematicsModel.ts). Deterministic at import time.
 */
export const BUILT_IN_BASELINES: Record<MotorCondition, MotorBaselineProfile> = Object.fromEntries(
  MOTOR_CONDITIONS.map((c) => [
    c,
    calibrateCustomBaseline(cohortStrokes(c, 12), {
      id: `builtin-${c}`,
      condition: c,
      label: CONDITION_LABELS[c],
      calibratedAt: '2026-12-01T00:00:00.000Z',
    }),
  ]),
) as Record<MotorCondition, MotorBaselineProfile>;

/** Neurotypical cohort distribution of raw 4–9 Hz displacement RMS (used by legacyPopulationProbability). */
const NT_TREMOR_RMS: MeanStd = meanStd(
  cohortStrokes('neurotypical', 12).map((s) => computeSpectralMetrics(s).tremorRmsPx),
  0.25,
);

export function getBaseline(condition: MotorCondition): MotorBaselineProfile {
  return BUILT_IN_BASELINES[condition];
}

// ───────────────────────── Evaluation ─────────────────────────

const z = (v: number, ms: MeanStd) => (v - ms.mean) / Math.max(ms.std, 1e-6);
const pos = (v: number) => Math.min(Z_CAP, Math.max(0, v));
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

export function probabilityFromZ(composite: number): number {
  return sigmoid(1.5 * (composite - 2.2));
}

interface ZBreakdown {
  adrenergic: number;
  jerk: number;
  hesitation: number;
  tortuosity: number;
  entropy: number;
  tremor: number;
}

function zBreakdown(m: SpectralMetrics, b: MotorBaselineProfile): ZBreakdown {
  const tremorMs: MeanStd = {
    mean: b.parkinsonBand.mean + b.essentialBand.mean,
    std: Math.hypot(b.parkinsonBand.std, b.essentialBand.std),
  };
  return {
    adrenergic: z(m.adrenergicRmsPx, b.adrenergicRmsPx),
    jerk: z(m.logJerkIndex, b.logJerk),
    hesitation: z(m.hesitationPauses, b.hesitationPauses),
    tortuosity: z(m.pathTortuosity, b.pathTortuosity),
    entropy: z(m.spectralEntropy, b.spectralEntropy),
    tremor: z(m.parkinsonBand4to6Hz + m.essentialBand6to9Hz, tremorMs),
  };
}

/** KineTrust person-relative composite: one-sided, capped, tremor-band agnostic. */
function personalComposite(zb: ZBreakdown): number {
  return 0.34 * pos(zb.adrenergic) + 0.26 * pos(zb.jerk) + 0.22 * pos(zb.hesitation) + 0.12 * pos(zb.entropy) + 0.06 * pos(zb.tortuosity);
}

/**
 * What a conventional population-norm biometric (no chronic tremor separation)
 * would have scored: penalises both the 4–9 Hz spectral tremor band and raw
 * unfiltered tremor amplitude (`tremorRmsPx`) against the neurotypical cohort.
 */
export function legacyPopulationProbability(m: SpectralMetrics): number {
  const zb = zBreakdown(m, BUILT_IN_BASELINES.neurotypical);
  const tremorAmpZ = z(m.tremorRmsPx, NT_TREMOR_RMS);
  const c =
    0.35 * pos(zb.tremor) +
    0.35 * pos(tremorAmpZ) +
    0.1 * pos(zb.jerk) +
    0.1 * pos(zb.adrenergic) +
    0.1 * pos(zb.hesitation);
  return probabilityFromZ(c);
}

export function evaluateMotorDuress(metrics: SpectralMetrics, baseline: MotorBaselineProfile): DuressAnalysis {
  if (metrics.sampleCount < MIN_LIVE_SAMPLES) {
    // Too short for 0.47 Hz FFT bins: report "insufficient", never a duress verdict.
    return {
      duressZScore: 0,
      duressProbability: 0,
      chronicBaselineMatch: false,
      equityProtected: false,
      motorVerdict: 'CALM',
      drivers: ['insufficient_samples'],
      baselineId: baseline.id,
      legacyPopulationProbability: 0,
    };
  }
  const zb = zBreakdown(metrics, baseline);
  const composite = personalComposite(zb);
  const probability = probabilityFromZ(composite);
  const legacy = legacyPopulationProbability(metrics);

  const tremorSignatureMatch =
    baseline.chronicTremorHz !== null &&
    metrics.tremorPeakHz > 0 &&
    Math.abs(metrics.tremorPeakHz - baseline.chronicTremorHz) <= 1.2;
  const withinEnvelope = Math.abs(zb.jerk) <= 3 && Math.abs(zb.tremor) <= 3.5 && pos(zb.adrenergic) < 3;
  const chronicBaselineMatch =
    baseline.condition !== 'neurotypical' &&
    withinEnvelope &&
    (baseline.chronicTremorHz === null ? Math.abs(zb.tortuosity) <= 3 : tremorSignatureMatch);

  const equityProtected = chronicBaselineMatch && probability < 0.5 && legacy >= 0.5;

  const drivers: string[] = [];
  if (pos(zb.adrenergic) >= 2) drivers.push('adrenergic_burst');
  if (pos(zb.jerk) >= 2) drivers.push('jerk_spike');
  if (metrics.hesitationPauses > 0 && pos(zb.hesitation) >= 2) drivers.push('coaching_pauses');
  if (pos(zb.entropy) >= 2.5) drivers.push('spectral_disorder');
  if (pos(zb.tortuosity) >= 3) drivers.push('path_tortuosity');
  if (chronicBaselineMatch) drivers.push('chronic_signature_matched');
  if (equityProtected) drivers.push('equity_protected');
  if (drivers.length === 0) drivers.push('within_personal_baseline');

  let motorVerdict: MotorVerdict;
  if (probability >= ACUTE_PROBABILITY) motorVerdict = 'ACUTE_DURESS';
  else if (metrics.hesitationPauses > 0 && pos(zb.hesitation) >= 2 && probability >= COACHING_PROBABILITY) motorVerdict = 'COACHING_HESITATION';
  else if (chronicBaselineMatch) motorVerdict = 'CHRONIC_BASELINE_SAFE';
  else motorVerdict = 'CALM';

  return {
    duressZScore: Math.round(composite * 1000) / 1000,
    duressProbability: Math.round(probability * 10000) / 10000,
    chronicBaselineMatch,
    equityProtected,
    motorVerdict,
    drivers,
    baselineId: baseline.id,
    legacyPopulationProbability: Math.round(legacy * 10000) / 10000,
  };
}

/** Convenience: samples → metrics → duress against a baseline. */
export function analyzeStroke(samples: KinematicSample[], baseline: MotorBaselineProfile) {
  const metrics = computeSpectralMetrics(samples);
  return { metrics, duress: evaluateMotorDuress(metrics, baseline) };
}
