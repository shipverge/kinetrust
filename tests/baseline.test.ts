import { describe, expect, it } from 'vitest';
import { computeSpectralMetrics } from '../src/engine/dsp';
import {
  BUILT_IN_BASELINES,
  calibrateCustomBaseline,
  evaluateMotorDuress,
  legacyPopulationProbability,
} from '../src/engine/baselineCalibration';
import { cohortStrokes, conditionSpec, synthesizeStroke, withAcuteCoercion } from '../src/engine/kinematicsModel';

const evalStroke = (spec: Parameters<typeof synthesizeStroke>[0], condition: keyof typeof BUILT_IN_BASELINES) =>
  evaluateMotorDuress(computeSpectralMetrics(synthesizeStroke(spec)), BUILT_IN_BASELINES[condition]);

describe('equity invariant: chronic Parkinsonian tremor is never treated as duress', () => {
  it('5.2 Hz rhythmic tremor vs the Parkinson baseline → CHRONIC_BASELINE_SAFE, p < 0.20, equity protected', () => {
    const d = evalStroke(conditionSpec('parkinsons_tremor', 1234), 'parkinsons_tremor');
    expect(d.chronicBaselineMatch).toBe(true);
    expect(d.equityProtected).toBe(true);
    expect(d.motorVerdict).toBe('CHRONIC_BASELINE_SAFE');
    expect(d.duressProbability).toBeLessThan(0.2);
    expect(d.drivers).toContain('equity_protected');
  });

  it('holds across 20 independent Parkinsonian strokes (zero false positives)', () => {
    for (let seed = 100; seed < 120; seed++) {
      const d = evalStroke(conditionSpec('parkinsons_tremor', seed, { ampScale: 0.85 + (seed % 5) * 0.08 }), 'parkinsons_tremor');
      expect(d.motorVerdict, `seed ${seed}`).toBe('CHRONIC_BASELINE_SAFE');
      expect(d.duressProbability, `seed ${seed}`).toBeLessThan(0.2);
    }
  });

  it('the population-norm model WOULD have flagged the same tremor (~95%), while staying < 5% on calm neurotypical', () => {
    const pd = computeSpectralMetrics(synthesizeStroke(conditionSpec('parkinsons_tremor', 1234)));
    expect(legacyPopulationProbability(pd)).toBeGreaterThanOrEqual(0.9);
    const calm = computeSpectralMetrics(synthesizeStroke(conditionSpec('neurotypical', 1234)));
    expect(legacyPopulationProbability(calm)).toBeLessThan(0.05);
  });

  it('essential tremor and post-stroke strokes are safe against their own baselines', () => {
    const et = evalStroke(conditionSpec('essential_tremor', 555), 'essential_tremor');
    expect(et.motorVerdict).toBe('CHRONIC_BASELINE_SAFE');
    expect(et.duressProbability).toBeLessThan(0.2);
    const ps = evalStroke(conditionSpec('post_stroke_hemiparesis', 556), 'post_stroke_hemiparesis');
    expect(['CHRONIC_BASELINE_SAFE', 'CALM']).toContain(ps.motorVerdict);
    expect(ps.duressProbability).toBeLessThan(0.2);
  });
});

describe('detection invariant: acute coercion is caught', () => {
  it('9–14 Hz adrenergic burst + jerk + coaching pauses → ACUTE_DURESS with p ≥ 0.72', () => {
    const d = evalStroke(withAcuteCoercion(conditionSpec('neurotypical', 2024)), 'neurotypical');
    expect(d.motorVerdict).toBe('ACUTE_DURESS');
    expect(d.duressProbability).toBeGreaterThanOrEqual(0.72);
    expect(d.drivers).toEqual(expect.arrayContaining(['adrenergic_burst', 'coaching_pauses']));
  });

  it("a Parkinson's user under coercion is STILL detected (equity never masks duress)", () => {
    const d = evalStroke(withAcuteCoercion(conditionSpec('parkinsons_tremor', 3030)), 'parkinsons_tremor');
    expect(d.motorVerdict).toBe('ACUTE_DURESS');
    expect(d.duressProbability).toBeGreaterThanOrEqual(0.72);
    expect(d.equityProtected).toBe(false);
  });

  it('coercion is detected for every condition across seeds', () => {
    for (const c of ['neurotypical', 'parkinsons_tremor', 'essential_tremor', 'post_stroke_hemiparesis'] as const) {
      for (const seed of [11, 22, 33]) {
        const d = evalStroke(withAcuteCoercion(conditionSpec(c, seed)), c);
        expect(d.motorVerdict, `${c}/${seed}`).toBe('ACUTE_DURESS');
      }
    }
  });
});

describe('calibrateCustomBaseline', () => {
  it('infers a Parkinsonian profile from a flat stream of calibration strokes', () => {
    const strokes = cohortStrokes('parkinsons_tremor', 6, 9100);
    let offset = 0;
    const flat = strokes.flatMap((s) => {
      const shifted = s.map((p) => ({ ...p, t: p.t + offset }));
      offset = shifted[shifted.length - 1].t + 1000; // 1 s gap between strokes
      return shifted;
    });
    const profile = calibrateCustomBaseline(flat);
    expect(profile.strokeCount).toBe(6);
    expect(profile.condition).toBe('parkinsons_tremor');
    expect(profile.chronicTremorHz).toBeGreaterThan(4.5);
    expect(profile.chronicTremorHz).toBeLessThan(6);
    expect(profile.adrenergicBand.std).toBeGreaterThan(0);
  });

  it('throws on empty calibration input', () => {
    expect(() => calibrateCustomBaseline([])).toThrow();
  });
});
