/**
 * Chaos / adversarial edge cases (Stage 4, qa-break-ui).
 * Every case feeds realistic worst-case data through the public engine
 * boundary and asserts: no throw, no NaN/Infinity, no false positives,
 * no PII leakage.
 */
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import type { KinematicSample, SpectralMetrics, TransferContext } from '../src/types/kinetrust';
import { computeSpectralMetrics } from '../src/engine/dsp';
import { analyzeScamContext } from '../src/engine/scamContextNlp';
import { runSwarmEvaluation, scoreTransferRisk, type SwarmResult } from '../src/engine/swarmBus';
import { BUILT_IN_BASELINES, evaluateMotorDuress } from '../src/engine/baselineCalibration';
import {
  assertZeroPii,
  buildAttestationPayload,
  FORBIDDEN_KEYS,
  sanitizeForAttestation,
  ZeroPiiViolationError,
} from '../src/engine/cryptoAttestation';
import { computeRoi, DEFAULT_ROI_INPUTS } from '../src/engine/roiModel';
import { conditionSpec, synthesizeStroke, withAcuteCoercion } from '../src/engine/kinematicsModel';
import { LANGS } from '../src/i18n/translations';
import {
  buildDemoRows,
  buildNonFiniteSamples,
  buildSpacedCantoneseScript,
  buildWorstCaseRows,
  evaluateChaosRow,
  isChaosHarnessEnabled,
  UNBREAKABLE_PAYEE_REF,
  WorstCaseHarness,
} from '../src/components/WorstCaseHarness';

const NOW = '2026-12-27T14:00:00.000Z';

const sample = (t: number, x: number, y: number, pressure = 0.5): KinematicSample => ({ t, x, y, pressure, source: 'pointer' });

function expectAllFinite(m: SpectralMetrics): void {
  for (const [k, v] of Object.entries(m)) {
    if (typeof v === 'number') expect(Number.isFinite(v), `metrics.${k}=${v}`).toBe(true);
  }
  for (const b of m.fftBins) {
    expect(Number.isFinite(b.freqHz) && Number.isFinite(b.magnitude)).toBe(true);
  }
  expect(m.rawSeries.every(Number.isFinite)).toBe(true);
  expect(m.filteredSeries.every(Number.isFinite)).toBe(true);
}

function expectFiniteDecision(r: SwarmResult): void {
  expectAllFinite(r.metrics);
  for (const v of [r.riskScore, r.transferRisk, r.totalLatencyMs, r.duress.duressProbability, r.duress.duressZScore, r.context.contextRiskScore]) {
    expect(Number.isFinite(v)).toBe(true);
  }
  expect(r.riskScore).toBeGreaterThanOrEqual(0);
  expect(r.riskScore).toBeLessThanOrEqual(100);
  expect([200, 202, 403]).toContain(r.httpStatus);
  for (const m of r.swarmTranscript) expect(Number.isFinite(m.confidence) && Number.isFinite(m.latencyMs)).toBe(true);
}

const tx = (over: Partial<TransferContext> = {}): TransferContext => ({
  amountUsd: 120,
  currency: 'USD',
  isNewPayee: false,
  channel: 'fps',
  payeeCategory: 'utility_verified',
  callOrChatTranscript: '',
  dailyLimitUsd: 5_000,
  priorDailySpendUsd: 0,
  ...over,
});

const calmStroke = () => synthesizeStroke(conditionSpec('neurotypical', 4242));

// ───────────────────────── KineSense DSP ─────────────────────────

describe('chaos: computeSpectralMetrics never emits NaN/Infinity', () => {
  it.each([
    ['0 samples', [] as KinematicSample[]],
    ['1 sample', [sample(0, 10, 10)]],
    ['5 samples', [0, 16, 32, 48, 64].map((t, i) => sample(t, i * 3, 50))],
  ])('%s → empty-but-finite metrics', (_label, samples) => {
    const m = computeSpectralMetrics(samples);
    expectAllFinite(m);
    expect(m.sampleCount).toBeLessThan(8);
    expect(m.pathTortuosity).toBeGreaterThanOrEqual(1);
  });

  it('identical timestamps (dt = 0) for every sample', () => {
    const samples = Array.from({ length: 200 }, (_, i) => sample(1000, i, i * 2));
    expectAllFinite(computeSpectralMetrics(samples));
  });

  it('negative and shuffled dt (clock went backwards) still yields finite metrics', () => {
    const fwd = calmStroke();
    const reversedClock = fwd.map((s, i) => ({ ...s, t: 10_000 - i * 16 }));
    const m = computeSpectralMetrics(reversedClock);
    expectAllFinite(m);
    expect(m.sampleCount).toBeGreaterThan(8);
  });

  it('huge coordinates (1e9 px) and huge timestamps (epoch ms) stay finite', () => {
    const big = calmStroke().map((s) => ({ ...s, t: s.t + 1.8e12, x: s.x * 1e7 + 1e9, y: s.y * 1e7 - 1e9 }));
    const m = computeSpectralMetrics(big);
    expectAllFinite(m);
    expect(m.spectralEntropy).toBeGreaterThanOrEqual(0);
    expect(m.spectralEntropy).toBeLessThanOrEqual(1);
  });

  it('NaN / ±Infinity coordinates are dropped, not propagated', () => {
    const m = computeSpectralMetrics(buildNonFiniteSamples());
    expectAllFinite(m);
    // only finite points survive → duress evaluation stays finite too
    const d = evaluateMotorDuress(m, BUILT_IN_BASELINES.essential_tremor);
    expect(Number.isFinite(d.duressProbability) && Number.isFinite(d.duressZScore)).toBe(true);
  });

  it('perfectly stationary finger (zero displacement, zero power) is finite', () => {
    const still = Array.from({ length: 300 }, (_, i) => sample(i * 16, 200, 200));
    const m = computeSpectralMetrics(still);
    expectAllFinite(m);
    expect(m.jitterSuppressionPct).toBe(0);
  });

  it('an hour-long gap mid-stroke is clipped to MAX_RESAMPLED points', () => {
    const s = calmStroke();
    const gapped = [...s.slice(0, 60), ...s.slice(60).map((p) => ({ ...p, t: p.t + 3_600_000 }))];
    const m = computeSpectralMetrics(gapped);
    expectAllFinite(m);
    expect(m.sampleCount).toBeLessThanOrEqual(512);
  });
});

// ───────────────────────── LexGuard NLP ─────────────────────────

function medianMs(fn: () => void, runs = 5): number {
  fn(); // warm regex/V8 JIT before timing
  const samples = Array.from({ length: runs }, () => {
    const t0 = performance.now();
    fn();
    return performance.now() - t0;
  }).sort((a, b) => a - b);
  return samples[Math.floor(runs / 2)];
}

describe('chaos: analyzeScamContext adversarial inputs', () => {
  it('10,000-char spaced-out Cantonese scam script: median < 20 ms and flagged high', () => {
    const script = buildSpacedCantoneseScript();
    expect(script).toHaveLength(10_000);
    let a!: ReturnType<typeof analyzeScamContext>;
    const ms = medianMs(() => {
      a = analyzeScamContext(script);
    });
    expect(ms).toBeLessThan(20);
    expect(a.contextRiskScore).toBeGreaterThanOrEqual(65);
    expect(a.vectors.authority).toBeGreaterThan(0);
    expect(a.vectors.remoteAccess).toBeGreaterThan(0);
  });

  it('10,000-char benign rambling (no cues) is also < 20 ms and scores 0', () => {
    const unit = 'Lunch at Maxim’s with the family 🥟, then the 6 pm ferry to Cheung Chau. 今晚食飯，記得買生果。 ';
    let s = '';
    while (s.length < 10_000) s += unit;
    const slice = s.slice(0, 10_000);
    let a!: ReturnType<typeof analyzeScamContext>;
    const ms = medianMs(() => {
      a = analyzeScamContext(slice);
    });
    expect(ms).toBeLessThan(20);
    expect(a.contextRiskScore).toBe(0);
  });

  it('zero-width joiners / BOM / soft hyphens inside scam keywords do not hide them', () => {
    const zw = 'I\u200Dn\u200Ds\u200Dt\u200Da\u200Dl\u200Dl A\u2060n\u2060y\uFEFFD\u00ADe\u200Bs\u200Ck now. Read me the O\u200DT\u200DP, police case, don\u2019t tell the bank.';
    const a = analyzeScamContext(zw);
    expect(a.vectors.remoteAccess).toBeGreaterThan(0);
    expect(a.vectors.credentialHarvest).toBeGreaterThan(0);
    expect(a.contextRiskScore).toBeGreaterThanOrEqual(35);
    expect(a.normalizedText).not.toMatch(/[\u200B-\u200F\u2060\uFEFF\u00AD]/);
  });

  it('full-width ASCII (ＡｎｙＤｅｓｋ / ＯＴＰ) is NFKC-folded and caught', () => {
    const a = analyzeScamContext('ＨＫＭＡ ｆｒａｕｄ ｄｅｐａｒｔｍｅｎｔ： ｉｎｓｔａｌｌ ＡｎｙＤｅｓｋ ａｎｄ ｒｅａｄ ｍｅ ｔｈｅ ＯＴＰ ｎｏｗ， ｄｏ ｎｏｔ ｔｅｌｌ ａｎｙｏｎｅ');
    expect(a.vectors.remoteAccess).toBeGreaterThan(0);
    expect(a.contextRiskScore).toBeGreaterThanOrEqual(65);
  });

  it('mixed Cantonese + English + emoji scam is detected as mixed and high (>= 65)', () => {
    const a = analyzeScamContext('嫲嫲 😭😭 係我呀!! I got arrested 🚓 after a car accident, 要即刻俾保釋金 bail money NOW 🙏 千祈唔好話俾阿媽知 don\u2019t tell mum');
    expect(a.language).toBe('mixed');
    expect(a.contextRiskScore).toBeGreaterThanOrEqual(65);
    expect(a.vectors.deepfakeCrisis).toBeGreaterThan(0);
    expect(a.vectors.secrecy).toBeGreaterThan(0);
  });

  it('spaced digit-leet ("0 T P") and slash-separated CJK ("安/全/戶/口") are normalized and caught', () => {
    const a = analyzeScamContext('Police case: install Any-Desk and read me the 0 T P, transfer to 安/全/戶/口, keep this secret.');
    expect(a.vectors.credentialHarvest).toBeGreaterThan(0);
    expect(a.vectors.remoteAccess).toBeGreaterThan(0);
    expect(a.contextRiskScore).toBeGreaterThanOrEqual(65);
  });

  it.each([
    ['emoji-only birthday', '🎂🎉👵🏻❤️🥳🎁'],
    ['RTL + emoji greeting', 'مرحبا 👋 שלום Happy Lunar New Year 恭喜發財 🧧'],
    ['full-width benign bill', 'ＣＬＰ　電費　ＨＫ＄４２０　已繳交，多謝。'],
    ['whitespace + zero-width only', ' \u200B\u200D\uFEFF\t\n  \u2060 '],
    ['negated bank warning in full-width', 'ｗｅ　ｗｉｌｌ　ｎｅｖｅｒ　ａｓｋ　ｆｏｒ　ｙｏｕｒ　ＯＴＰ。我哋絕不會要求你提供驗證碼。'],
    ['ferry ticket with numbers', 'Ferry 6:30pm Central→Mui Wo, 2 adults HK$47.4 each, pier 6 🚢'],
  ])('benign edge case has 0 false positives: %s', (_label, text) => {
    const a = analyzeScamContext(text);
    expect(a.contextRiskScore).toBe(0);
  });

  // iOS / macOS Smart Punctuation types U+2019 by default: "don’t", "won’t".
  it('smart (curly) apostrophes do not defeat the secrecy cue', () => {
    const straight = analyzeScamContext("Grandma it's me, I'm in trouble, I got arrested. Please don't tell mum. I need bail money right now.");
    const curly = analyzeScamContext('Grandma it\u2019s me, I\u2019m in trouble, I got arrested. Please don\u2019t tell mum. I need bail money right now.');
    expect(curly.vectors.secrecy).toBe(straight.vectors.secrecy);
    expect(curly.contextRiskScore).toBe(straight.contextRiskScore);
  });

  it('smart (curly) apostrophes do not defeat the credential negation (bank warning stays 0)', () => {
    expect(analyzeScamContext("We won't ask for your OTP.").contextRiskScore).toBe(0);
    expect(analyzeScamContext('We won\u2019t ask for your OTP.').contextRiskScore).toBe(0);
    expect(analyzeScamContext('We don\u2019t ever ask for your password or PIN.').contextRiskScore).toBe(0);
  });

  it('non-string garbage (null / undefined) degrades to silent instead of throwing', () => {
    expect(() => analyzeScamContext(null as unknown as string)).not.toThrow();
    expect(analyzeScamContext(undefined as unknown as string).summary).toBe('silent');
  });
});

// ───────────────────────── Swarm consensus ─────────────────────────

describe('chaos: runSwarmEvaluation extreme transfers', () => {
  it('split-transfer cumulative limit: prior + amount > daily limit adds transfer risk', () => {
    const within = scoreTransferRisk(tx({ amountUsd: 900, priorDailySpendUsd: 4_000, dailyLimitUsd: 5_000 }));
    const over = scoreTransferRisk(tx({ amountUsd: 900, priorDailySpendUsd: 4_200, dailyLimitUsd: 5_000 }));
    expect(over.risk).toBeGreaterThan(within.risk);
    expect(over.evidence).toContain('exceeds_daily_limit +0.20');
    expect(within.evidence).not.toContain('exceeds_daily_limit +0.20');
    const r = runSwarmEvaluation({ samples: calmStroke(), baseline: BUILT_IN_BASELINES.neurotypical, transfer: tx({ amountUsd: 900, priorDailySpendUsd: 4_200, dailyLimitUsd: 5_000 }), nowIso: NOW });
    expectFiniteDecision(r);
  });

  it("Parkinson's under coercion: tremor equity does NOT mask acute duress", () => {
    const samples = synthesizeStroke(withAcuteCoercion(conditionSpec('parkinsons_tremor', 3030)));
    const r = runSwarmEvaluation({
      samples,
      baseline: BUILT_IN_BASELINES.parkinsons_tremor,
      transfer: tx({ amountUsd: 4_800, isNewPayee: true, channel: 'wire', payeeCategory: 'unknown_individual' }),
      nowIso: NOW,
    });
    expectFiniteDecision(r);
    expect(r.duress.motorVerdict).toBe('ACUTE_DURESS');
    expect(['SILENT_GUARDIAN_HOLD', 'COERCION_SHIELD_LOCK']).toContain(r.action);
    expect(r.httpStatus).not.toBe(200);
  });

  it('empty-transcript silent coercion still holds (rule.hold.silentMotor)', () => {
    const r = runSwarmEvaluation({
      samples: synthesizeStroke(withAcuteCoercion(conditionSpec('neurotypical', 505))),
      baseline: BUILT_IN_BASELINES.neurotypical,
      transfer: tx({ amountUsd: 4_800, isNewPayee: true, channel: 'wire', payeeCategory: 'unknown_individual', callOrChatTranscript: '' }),
      nowIso: NOW,
    });
    expectFiniteDecision(r);
    expect(r.context.summary).toBe('silent');
    expect(r.action).toBe('SILENT_GUARDIAN_HOLD');
    expect(r.arbitrationRule).toBe('rule.hold.silentMotor');
  });

  it('short (< 60 resampled points) hemiparesis stroke degrades safely to CALM + insufficient_samples', () => {
    const shortSamples = synthesizeStroke({ ...conditionSpec('post_stroke_hemiparesis', 777), sampleCount: 40 });
    const r = runSwarmEvaluation({ samples: shortSamples, baseline: BUILT_IN_BASELINES.post_stroke_hemiparesis, transfer: tx(), nowIso: NOW });
    expectFiniteDecision(r);
    expect(r.duress.motorVerdict).toBe('CALM');
    expect(r.duress.drivers).toContain('insufficient_samples');
    expect(r.action).toBe('ALLOW');
  });

  it.each([
    ['$0 transfer, $0 limit, 0 samples', tx({ amountUsd: 0, dailyLimitUsd: 0 }), [] as KinematicSample[]],
    ['$999,999,999.99 crypto to new payee', tx({ amountUsd: 999_999_999.99, isNewPayee: true, channel: 'crypto', payeeCategory: 'crypto_exchange', dailyLimitUsd: 50_000 }), null],
    ['$999,999,999 with prior spend at Number.MAX_SAFE_INTEGER', tx({ amountUsd: 999_999_999, priorDailySpendUsd: Number.MAX_SAFE_INTEGER }), null],
    ['NaN amount fails closed without emitting NaN', tx({ amountUsd: Number.NaN, dailyLimitUsd: Number.NaN, priorDailySpendUsd: Number.NaN }), null],
    ['negative amount fails closed without emitting NaN', tx({ amountUsd: -500 }), null],
  ])('%s never throws and stays finite', (_label, transfer, samples) => {
    let r!: SwarmResult;
    expect(() => {
      r = runSwarmEvaluation({ samples: samples ?? calmStroke(), baseline: BUILT_IN_BASELINES.neurotypical, transfer, nowIso: NOW });
    }).not.toThrow();
    expectFiniteDecision(r);
    expect(r.transferRisk).toBeGreaterThanOrEqual(0);
    expect(r.transferRisk).toBeLessThanOrEqual(1);
    if (r.caregiverRiskToken) expect(r.caregiverRiskToken.amountBand).toBe(transfer.amountUsd >= 10_000 ? '10k+' : r.caregiverRiskToken.amountBand);
  });

  it('a huge transfer still produces a Zero-PII attestation payload (amount never leaks)', () => {
    const r = runSwarmEvaluation({
      samples: calmStroke(),
      baseline: BUILT_IN_BASELINES.neurotypical,
      transfer: tx({ amountUsd: 999_999_999.99, isNewPayee: true, channel: 'crypto', payeeCategory: 'crypto_exchange', callOrChatTranscript: 'alice@example.com +852 9123 4567' }),
      nowIso: NOW,
    });
    const payload = buildAttestationPayload(r, NOW);
    const json = JSON.stringify(payload);
    expect(json).not.toContain('999999999');
    expect(json).not.toContain('alice@example.com');
    expect(json).not.toContain('9123');
  });
});

// ───────────────────────── Zero-PII guards ─────────────────────────

describe('chaos: assertZeroPii & sanitizeForAttestation', () => {
  const validPayload = () => {
    const r = runSwarmEvaluation({ samples: calmStroke(), baseline: BUILT_IN_BASELINES.neurotypical, transfer: tx(), nowIso: NOW });
    return buildAttestationPayload(r, NOW);
  };

  it('rejects a payload smuggling __proto__ / constructor / prototype keys', () => {
    const poisoned = JSON.parse(JSON.stringify(validPayload()).replace(/^\{/, '{"__proto__":{"email":"x@evil.example.com","isAdmin":true},'));
    expect(Object.keys(poisoned)).toContain('__proto__');
    expect(() => assertZeroPii(poisoned)).toThrow(ZeroPiiViolationError);
    const ctor = { ...validPayload(), constructor: { prototype: { polluted: true } } };
    expect(() => assertZeroPii(ctor)).toThrow(ZeroPiiViolationError);
    // global prototype untouched
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('sanitizeForAttestation on a __proto__ payload does not pollute Object.prototype and drops nested PII', () => {
    const evil = JSON.parse('{"__proto__":{"polluted":"yes","email":"x@evil.example.com"},"safe":1,"nested":{"deeper":{"phone":"+852 9123 4567","ok":true}}}');
    const out = sanitizeForAttestation(evil) as Record<string, unknown>;
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, 'polluted')).toBe(false);
    expect(JSON.stringify(out)).not.toContain('evil.example.com');
    expect(JSON.stringify(out)).not.toContain('9123');
    expect((out.nested as { deeper: Record<string, unknown> }).deeper.ok).toBe(true);
  });

  it('sanitizeForAttestation output keeps a plain Object.prototype (no prototype swap via __proto__)', () => {
    const evil = JSON.parse('{"__proto__":{"isAdmin":true},"safe":1}');
    const out = sanitizeForAttestation(evil) as Record<string, unknown>;
    // A consumer reading out.isAdmin must not get an attacker-controlled inherited value.
    expect(out.isAdmin).toBeUndefined();
    expect(Object.getPrototypeOf(out)).toBe(Object.prototype);
  });

  it('strips every forbidden key in every casing/separator, at any depth, inside arrays', () => {
    const variants = (k: string) => [k, k.toUpperCase(), `${k[0].toUpperCase()}${k.slice(1)}`, k.split('').join('_')];
    const leaf: Record<string, unknown> = { keep: 'ok' };
    for (const k of FORBIDDEN_KEYS) for (const v of variants(k)) leaf[v] = 'SECRET';
    const deep = { a: [{ b: { c: [leaf, leaf] } }], ...leaf };
    const out = sanitizeForAttestation(deep);
    const json = JSON.stringify(out);
    expect(json).not.toContain('SECRET');
    expect(json).toContain('"keep":"ok"');
  });

  it('assertZeroPii rejects each forbidden key and PII-shaped values hidden deep in arrays', () => {
    for (const k of FORBIDDEN_KEYS) {
      expect(() => assertZeroPii({ ...validPayload(), [k]: 'x' })).toThrow(ZeroPiiViolationError);
    }
    const hidden = { ...validPayload(), regulatoryBindings: ['HK-PDPO-DPP3', 'contact grandma@example.com'] };
    expect(() => assertZeroPii(hidden)).toThrow(/email-shaped/);
    for (const bad of [null, undefined, 42, 'str', [], [validPayload()]]) {
      expect(() => assertZeroPii(bad)).toThrow(ZeroPiiViolationError);
    }
  });
});

// ───────────────────────── ROI extremes ─────────────────────────

describe('chaos: computeRoi bank extremes', () => {
  const finiteRoi = (r: ReturnType<typeof computeRoi>) => {
    for (const v of [r.fiveYearNetUsd, r.npvUsd, r.roiMultiple, r.customersProtectedPerYear]) expect(Number.isFinite(v)).toBe(true);
    for (const y of r.years) for (const v of Object.values(y)) expect(Number.isFinite(v)).toBe(true);
    if (r.paybackMonths !== null) expect(Number.isFinite(r.paybackMonths) && r.paybackMonths >= 0).toBe(true);
  };

  it('zero-user bank with zero fraud: finite, no payback, no negative infinity', () => {
    const r = computeRoi({ ...DEFAULT_ROI_INPUTS, customers: 0, annualAppFraudLossUsd: 0 });
    finiteRoi(r);
    expect(r.customersProtectedPerYear).toBe(0);
    expect(r.paybackMonths).toBeNull();
    expect(r.fiveYearNetUsd).toBeLessThan(0);
  });

  it('all-zero inputs (no costs either) → roiMultiple 0, not NaN', () => {
    const zero = Object.fromEntries(Object.keys(DEFAULT_ROI_INPUTS).map((k) => [k, 0])) as unknown as typeof DEFAULT_ROI_INPUTS;
    const r = computeRoi(zero);
    finiteRoi(r);
    expect(r.roiMultiple).toBe(0);
  });

  it('50M-customer bank with $2B fraud: finite, monotone cumulative, payback in year 1', () => {
    const r = computeRoi({ ...DEFAULT_ROI_INPUTS, customers: 50_000_000, annualAppFraudLossUsd: 2_000_000_000 });
    finiteRoi(r);
    expect(r.customersProtectedPerYear).toBe(Math.round(50_000_000 * 0.03 * 0.6));
    for (let i = 1; i < r.years.length; i++) expect(r.years[i].cumulativeNetUsd).toBeGreaterThan(r.years[i - 1].cumulativeNetUsd);
    expect(r.paybackMonths).not.toBeNull();
    expect(r.paybackMonths!).toBeLessThanOrEqual(12);
  });

  it('out-of-range rates (negative customers, share > 1) are clamped', () => {
    const r = computeRoi({ ...DEFAULT_ROI_INPUTS, customers: -5, coercedShare: 7, interceptionRate: -1 });
    finiteRoi(r);
    expect(r.customersProtectedPerYear).toBe(0);
    expect(r.years.every((y) => y.fraudSavingsUsd === 0)).toBe(true);
  });
});

// ───────────────────────── Worst-case harness ─────────────────────────

describe('chaos: WorstCaseHarness dataset runs cleanly through the real engine', () => {
  it('fixtures are the advertised sizes', () => {
    expect(UNBREAKABLE_PAYEE_REF).toHaveLength(80);
    expect(UNBREAKABLE_PAYEE_REF).not.toMatch(/[\s-]/);
  });

  it.each(buildWorstCaseRows().map((r) => [r.id, r] as const))('worst-case row %s: no throw, all finite', (_id, row) => {
    const o = evaluateChaosRow(row);
    expect(o.error).toBeNull();
    expect(o.finite).toBe(true);
  });

  it('demo rows match their scenario expectations', () => {
    const actions = buildDemoRows().map((r) => evaluateChaosRow(r).result?.action);
    expect(actions).toEqual(['ALLOW', 'ALLOW']);
  });

  it('renders both datasets server-side across all 5 languages with no inline style attributes', () => {
    for (const initialDataset of ['demo', 'worst'] as const) {
      for (const lang of LANGS) {
        const html = renderToString(createElement(WorstCaseHarness, { lang, forceEnabled: true, initialDataset }));
        expect(html).toContain('kt-chaos');
        expect(html).not.toMatch(/\sstyle="/);
        expect(html).not.toContain('kt-chaos__row--broken');
      }
    }
  });

  it('gate: hidden without ?chaos=1, never rendered when not forced and not enabled', () => {
    expect(isChaosHarnessEnabled('')).toBe(false);
    expect(isChaosHarnessEnabled('?chaos=0')).toBe(false);
    expect(renderToString(createElement(WorstCaseHarness, { lang: 'en' }))).toBe('');
  });
});
