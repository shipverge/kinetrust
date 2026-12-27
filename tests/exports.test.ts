import { describe, expect, it } from 'vitest';
import { sha256Hex, canonicalJson } from '../src/engine/hash';
import { buildAdaptionJsonl } from '../src/engine/adaptionExport';
import { computeRoi, DEFAULT_ROI_INPUTS } from '../src/engine/roiModel';
import { computeMotionCentroid } from '../src/engine/cameraOpticalFlow';
import { SCENARIOS, runScenario } from '../src/engine/scenarios';

describe('SHA-256 + canonical JSON', () => {
  it('matches FIPS 180-4 test vectors', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe('248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
  });

  it('canonicalises key order', () => {
    expect(canonicalJson({ b: 1, a: [2, { d: 3, c: 'x' }] })).toBe('{"a":[2,{"c":"x","d":3}],"b":1}');
  });
});

describe('Adaption JSONL export', () => {
  it('emits prompt/completion/metadata lines with no PII and a matching digest', () => {
    const items = SCENARIOS.map((s) => {
      const r = runScenario(s.id, { nowIso: '2026-12-27T14:00:00.000Z' });
      return { decision: r, transfer: s.transfer, scenarioId: s.id };
    });
    const out = buildAdaptionJsonl(items);
    expect(out.lineCount).toBe(4);
    expect(out.sha256).toBe(sha256Hex(out.jsonl));
    const lines = out.jsonl.trim().split('\n').map((l) => JSON.parse(l));
    for (const l of lines) {
      expect(Object.keys(l).sort()).toEqual(['completion', 'metadata', 'prompt']);
      expect(JSON.parse(l.completion).action).toMatch(/ALLOW|STEP_UP_GROUNDING|SILENT_GUARDIAN_HOLD|COERCION_SHIELD_LOCK/);
    }
    for (const fragment of ['AnyDesk', '安全戶口', '保釋金', 'CLP', '4800', '156000']) expect(out.jsonl).not.toContain(fragment);
  });
});

describe('ROI model', () => {
  it('is positive and pays back within five years on conservative defaults', () => {
    const r = computeRoi(DEFAULT_ROI_INPUTS);
    expect(r.years).toHaveLength(5);
    expect(r.fiveYearNetUsd).toBeGreaterThan(0);
    expect(r.npvUsd).toBeLessThan(r.fiveYearNetUsd);
    expect(r.roiMultiple).toBeGreaterThan(1);
    expect(r.paybackMonths).not.toBeNull();
    expect(r.paybackMonths!).toBeLessThan(24);
    expect(r.customersProtectedPerYear).toBe(18000);
  });

  it('reports no payback when costs dominate', () => {
    const r = computeRoi({ ...DEFAULT_ROI_INPUTS, annualAppFraudLossUsd: 0, customers: 0 });
    expect(r.paybackMonths).toBeNull();
    expect(r.fiveYearNetUsd).toBeLessThan(0);
  });
});

describe('camera optical-flow centroid', () => {
  it('finds the centroid of a moved block and ignores static frames', () => {
    const w = 32, h = 24;
    const prev = new Float32Array(w * h);
    const curr = new Float32Array(w * h);
    for (let y = 10; y < 14; y++) for (let x = 20; x < 24; x++) curr[y * w + x] = 200;
    const c = computeMotionCentroid(prev, curr, w, h);
    expect(c).not.toBeNull();
    expect(c!.x).toBeCloseTo(21.5, 5);
    expect(c!.y).toBeCloseTo(11.5, 5);
    expect(computeMotionCentroid(prev, prev, w, h)).toBeNull();
  });
});
