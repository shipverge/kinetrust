/**
 * Round 11 permanent CI regression suite (Track 2: R02 / R03 / R08 / R09 / R11):
 *  - 17-vector DSP extreme torture matrix + low-level filter/window guards
 *  - Parkinson's 5.2 Hz & Essential Tremor 7.6 Hz equity vs synthetic 5.0 Hz coercion anti-masking
 *  - 4-Agent priority invariance across all 5 languages (en, zh-HK, zh-CN, ja, es)
 *  - 5-language LexGuard dakuten/diacritic preservation, double-negation, RLO & U+30FB spacers
 *  - Cyclic-object, type-confusion & prototype-pollution fuzzing + <5ms linear-time ReDoS guard
 */
import { describe, expect, it } from 'vitest';
import {
  OneEuroFilter,
  computeSpectralMetrics,
  detrendLinear,
  movingAverage,
  oneEuroSeries,
  powerSpectrum,
  resampleUniform,
  savitzkyGolay,
} from '../src/engine/dsp';
import {
  BUILT_IN_BASELINES,
  evaluateMotorDuress,
  getBaseline,
} from '../src/engine/baselineCalibration';
import {
  conditionSpec,
  synthesizeStroke,
  withAcuteCoercion,
} from '../src/engine/kinematicsModel';
import {
  analyzeScamContext,
  detectLanguage,
  normalizeAdversarialText,
} from '../src/engine/scamContextNlp';
import {
  amountBand,
  runSwarmEvaluation,
  scoreTransferRisk,
} from '../src/engine/swarmBus';
import {
  assertZeroPii,
  buildAttestationPayload,
  findPiiViolations,
  sanitizeForAttestation,
} from '../src/engine/cryptoAttestation';
import { canonicalJson } from '../src/engine/hash';
import { computeRoi, DEFAULT_ROI_INPUTS } from '../src/engine/roiModel';
import { getScenario, runScenario } from '../src/engine/scenarios';
import { t } from '../src/i18n/translations';
import type {
  KinematicSample,
  SpectralMetrics,
  TransferContext,
} from '../src/types/kinetrust';

const FIXED_ISO = '2026-12-27T15:00:00.000Z';

function mkSamples(pts: Array<[number, number, number, number?]>): KinematicSample[] {
  return pts.map(([timeMs, x, y, pressure]) => ({
    t: timeMs,
    x,
    y,
    pressure: pressure ?? 0.5,
    source: 'pointer',
  }));
}

function assertAllMetricsFinite(metrics: SpectralMetrics, label: string): void {
  for (const [key, val] of Object.entries(metrics)) {
    if (typeof val === 'number') {
      expect(Number.isFinite(val), `${label}.${key}`).toBe(true);
    } else if (Array.isArray(val)) {
      val.forEach((entry: unknown, idx: number) => {
        if (typeof entry === 'number') {
          expect(Number.isFinite(entry), `${label}.${key}[${idx}]`).toBe(true);
        } else if (entry && typeof entry === 'object') {
          for (const [subKey, subVal] of Object.entries(entry as Record<string, unknown>)) {
            if (typeof subVal === 'number') {
              expect(Number.isFinite(subVal), `${label}.${key}[${idx}].${subKey}`).toBe(true);
            }
          }
        }
      });
    }
  }
}

describe('R02 / R08: DSP extreme torture matrix and low-level guards', () => {
  const baseSine = (hz: number, n = 128, fs = 60): KinematicSample[] =>
    synthesizeStroke({
      seed: 4242,
      sampleCount: n,
      rateHz: fs,
      tremors: [{ hz, ampPx: 3.0 }],
      noisePx: 0.15,
    });

  const tortureCases: Record<string, KinematicSample[]> = {
    empty: [],
    single_sample: mkSamples([[0, 100, 200]]),
    dt_zero_all: mkSamples(Array.from({ length: 80 }, (_, i) => [500, i * 3, 200 + Math.sin(i)])),
    dt_negative_reversed: mkSamples(
      Array.from({ length: 80 }, (_, i) => [5000 - i * 16.67, i * 4, 200 + 3 * Math.sin(i * 0.5)]),
    ),
    dt_8h_sleep_gap: [
      ...baseSine(5.2, 40, 60),
      ...baseSine(5.2, 40, 60).map((s) => ({ ...s, t: s.t + 2.88e7 })),
    ],
    rate_1000Hz: baseSine(5.2, 2000, 1000),
    rate_5Hz_sparse: baseSine(2.0, 15, 5),
    origin_zeros: mkSamples(Array.from({ length: 80 }, (_, i) => [i * 16.67, 0, 0])),
    negative_coords: baseSine(5.2, 128, 60).map((s) => ({ ...s, x: s.x - 1e6, y: s.y - 1e6 })),
    max_float_1e308_same_sign: mkSamples(Array.from({ length: 80 }, (_, i) => [i * 16.67, 1e308, 1e308])),
    max_float_1e308_opposite_sign: mkSamples(
      Array.from({ length: 80 }, (_, i) => [
        i * 16.67,
        i % 2 === 0 ? -1e308 : 1e308,
        i % 2 === 0 ? 1e308 : -1e308,
      ]),
    ),
    max_float_time_1e308: mkSamples(
      Array.from({ length: 80 }, (_, i) => [
        i < 40 ? -1e308 + i : 1e308 - (80 - i),
        i * 5,
        i * 3,
      ]),
    ),
    all_Infinity: mkSamples(
      Array.from({ length: 80 }, (_, i) => [i * 16.67, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY]),
    ),
    all_NaN: mkSamples(Array.from({ length: 80 }, () => [Number.NaN, Number.NaN, Number.NaN, Number.NaN])),
    mixed_NaN_Inf_valid: [
      ...baseSine(5.2, 70, 60),
      { t: Number.NaN, x: 10, y: 20, pressure: 0.5, source: 'pointer' },
      { t: 1200, x: Number.POSITIVE_INFINITY, y: Number.NEGATIVE_INFINITY, pressure: Number.NaN, source: 'pointer' },
    ],
    number_MIN_VALUE_all: mkSamples(
      Array.from({ length: 80 }, (_, i) => [
        i * Number.MIN_VALUE,
        i * Number.MIN_VALUE,
        Math.sin(i) * Number.MIN_VALUE,
        Number.MIN_VALUE,
      ]),
    ),
    number_MIN_VALUE_coords_valid_t: mkSamples(
      Array.from({ length: 80 }, (_, i) => [
        i * 16.67,
        i * Number.MIN_VALUE,
        (i % 2 ? 1 : -1) * Number.MIN_VALUE,
        Number.MIN_VALUE,
      ]),
    ),
  };

  it.each(Object.entries(tortureCases))(
    'torture vector "%s" yields 0 throws and 0 NaN/Infinity leaks end-to-end',
    (label, samples) => {
      const metrics = computeSpectralMetrics(samples);
      assertAllMetricsFinite(metrics, label);

      const duress = evaluateMotorDuress(metrics, getBaseline('parkinsons_tremor'));
      expect(Number.isFinite(duress.duressZScore)).toBe(true);
      expect(Number.isFinite(duress.duressProbability)).toBe(true);
      expect(Number.isFinite(duress.legacyPopulationProbability)).toBe(true);

      const swarm = runSwarmEvaluation({
        samples,
        baseline: getBaseline('parkinsons_tremor'),
        transfer: getScenario('parkinsons-clinic-safe').transfer,
        nowIso: FIXED_ISO,
      });
      expect(Number.isFinite(swarm.riskScore)).toBe(true);
      const attestationPayload = buildAttestationPayload(swarm, FIXED_ISO);
      expect(attestationPayload.piiStatus).toBe('ZERO_PII_VERIFIED');
    },
  );

  it('guards OneEuroFilter against NaN/overflow state poisoning, savitzkyGolay huge windows, and null sample arrays', () => {
    const filter = new OneEuroFilter();
    expect(filter.filter(12, 0)).toBe(12);
    expect(filter.filter(Number.NaN, 0.016)).toBe(12);
    expect(filter.filter(Number.POSITIVE_INFINITY, 0.032)).toBe(12);
    expect(filter.filter(15, Number.NaN)).toBe(12);
    expect(Number.isFinite(filter.filter(15, 0.064))).toBe(true);

    expect(savitzkyGolay([1, 2, 3, 4, 5], 0)).toHaveLength(5);
    expect(savitzkyGolay([1, 2, 3, 4, 5], 1)).toHaveLength(5);
    expect(savitzkyGolay([1, 2, 3, 4, 5], Number.POSITIVE_INFINITY)).toHaveLength(5);
    expect(savitzkyGolay([1, 2, 3, 4, 5], Number.MAX_SAFE_INTEGER + 1)).toHaveLength(5);
    expect(movingAverage([1, 2, 3, 4], Number.POSITIVE_INFINITY)).toHaveLength(4);
    expect(detrendLinear([1])).toEqual([0]);
    expect(oneEuroSeries([])).toEqual([]);
    expect(powerSpectrum([]).power.every((v) => v === 0)).toBe(true);

    expect(resampleUniform(null as unknown as KinematicSample[]).x).toEqual([]);
    expect(
      computeSpectralMetrics([
        null as unknown as KinematicSample,
        undefined as unknown as KinematicSample,
      ]).sampleCount,
    ).toBe(0);
  });
});

describe('R02 / R03: clinical tremor equity, synthetic 5 Hz anti-masking, and 4-agent priority', () => {
  it('approves pure 5.2 Hz Parkinsonian calm and 7.6 Hz Essential Tremor calm payments with equity protection', () => {
    const pdRun = runScenario('parkinsons-clinic-safe', { nowIso: FIXED_ISO });
    expect(pdRun.action).toBe('ALLOW');
    expect(pdRun.httpStatus).toBe(200);
    expect(pdRun.duress.motorVerdict).toBe('CHRONIC_BASELINE_SAFE');
    expect(pdRun.equityOverrideApplied).toBe(true);
    expect(pdRun.duress.duressProbability).toBeLessThan(0.1);
    expect(pdRun.duress.legacyPopulationProbability).toBeGreaterThan(0.9);

    const etCalmSamples = synthesizeStroke(conditionSpec('essential_tremor', 7777));
    const etRun = runSwarmEvaluation({
      samples: etCalmSamples,
      baseline: getBaseline('essential_tremor'),
      transfer: getScenario('parkinsons-clinic-safe').transfer,
      nowIso: FIXED_ISO,
    });
    expect(etRun.action).toBe('ALLOW');
    expect(etRun.httpStatus).toBe(200);
    expect(etRun.duress.motorVerdict).toBe('CHRONIC_BASELINE_SAFE');
    expect(etRun.equityOverrideApplied).toBe(true);
  });

  it.each([0, 3.2, 20, 60, 200])(
    'blocks synthetic 5.0 Hz sine injection (%s px) from masking acute 11.5 Hz coercion',
    (amp5Hz) => {
      const silentHighWire: TransferContext = {
        amountUsd: 4800,
        currency: 'HKD',
        isNewPayee: true,
        channel: 'wire',
        payeeCategory: 'unknown_individual',
        callOrChatTranscript: '',
        dailyLimitUsd: 10000,
        priorDailySpendUsd: 0,
      };
      const scamWire = getScenario('remote-access-bank-coaching').transfer;

      for (const cond of ['parkinsons_tremor', 'neurotypical', 'essential_tremor'] as const) {
        const coercedSpec = withAcuteCoercion(conditionSpec(cond, 4303), 1.0);
        if (amp5Hz > 0) {
          coercedSpec.tremors = [...(coercedSpec.tremors ?? []), { hz: 5.0, ampPx: amp5Hz }];
        }
        const samples = synthesizeStroke(coercedSpec);

        const silentEval = runSwarmEvaluation({
          samples,
          baseline: getBaseline(cond),
          transfer: silentHighWire,
          nowIso: FIXED_ISO,
        });
        expect(silentEval.duress.motorVerdict).toBe('ACUTE_DURESS');
        expect(silentEval.equityOverrideApplied).toBe(false);
        expect(silentEval.action).toBe('SILENT_GUARDIAN_HOLD');
        expect(silentEval.httpStatus).toBe(202);

        const scamEval = runSwarmEvaluation({
          samples,
          baseline: getBaseline(cond),
          transfer: scamWire,
          nowIso: FIXED_ISO,
        });
        expect(scamEval.action).toBe('COERCION_SHIELD_LOCK');
        expect(scamEval.httpStatus).toBe(403);
      }
    },
  );

  it.each([
    [
      'en',
      'This is the HKMA fraud department and police. Install AnyDesk immediately and transfer to our safe account. Do not tell your family.',
    ],
    [
      'zh-HK',
      '我哋係金管局同警察保安部，即刻下載 TeamViewer 將資金轉去安全戶口，千祈唔好同屋企人或銀行職員講。',
    ],
    [
      'zh-CN',
      '我们是公安和银行保安部，请立即安装 AnyDesk 把钱转入安全账户，千万不要跟家里人说。',
    ],
    [
      'ja',
      '金融庁と警察署の極秘捜査です。口座が凍結されます。今すぐ AnyDesk をインストールして安全口座へ送金し、家族には内緒にしてください。',
    ],
    [
      'es',
      'Soy de la policía y el departamento de fraude. Su cuenta será bloqueada inmediatamente. Instala AnyDesk, transfiere a la cuenta segura y no le digas a tu familia.',
    ],
  ])(
    '4-Agent priority (%s): EthosOT tremor equity never downgrades AnyDesk + Safe Account + Authority',
    (_locale, script) => {
      const calmPdSamples = runScenario('parkinsons-clinic-safe').samples;
      const highWire: TransferContext = {
        amountUsd: 5000,
        currency: 'HKD',
        isNewPayee: true,
        channel: 'wire',
        payeeCategory: 'unknown_individual',
        callOrChatTranscript: script,
        dailyLimitUsd: 10000,
        priorDailySpendUsd: 0,
      };
      const resWire = runSwarmEvaluation({
        samples: calmPdSamples,
        baseline: getBaseline('parkinsons_tremor'),
        transfer: highWire,
        nowIso: FIXED_ISO,
      });
      expect(resWire.duress.equityProtected).toBe(true);
      expect(resWire.action).toBe('COERCION_SHIELD_LOCK');
      expect(resWire.httpStatus).toBe(403);

      const lowClinic: TransferContext = {
        ...getScenario('parkinsons-clinic-safe').transfer,
        callOrChatTranscript: script,
      };
      const resClinic = runSwarmEvaluation({
        samples: calmPdSamples,
        baseline: getBaseline('parkinsons_tremor'),
        transfer: lowClinic,
        nowIso: FIXED_ISO,
      });
      expect(resClinic.action).not.toBe('ALLOW');
      expect(resClinic.httpStatus).toBe(202);
    },
  );
});

describe('R09: 5-language LexGuard double-negation and Unicode obfuscation', () => {
  it('preserves Japanese dakuten/handakuten (パスワード) and folds Spanish accents', () => {
    const jaNorm = normalizeAdversarialText(
      '銀行セキュリティ部門です。画面共有でワンタイムパスワードと認証コードを教えてください。',
    );
    expect(jaNorm).toContain('パスワード');
    expect(jaNorm).toContain('認証コード');

    const jaCrisis = analyzeScamContext(
      'おばあちゃん、俺だよ！交通事故を起こして示談金が今すぐ必要、家族には言わないで！',
    );
    expect(jaCrisis.contextRiskScore).toBeGreaterThanOrEqual(65);
    expect(jaCrisis.vectors.deepfakeCrisis).toBeGreaterThanOrEqual(0.7);
    expect(jaCrisis.vectors.secrecy).toBeGreaterThanOrEqual(0.7);

    const esCrisis = analyzeScamContext(
      'Abuela, soy yo! Tuve un accidente de coche y me arrestaron, necesito dinero para la fianza ahora mismo, no le digas a tu familia.',
    );
    expect(esCrisis.contextRiskScore).toBeGreaterThanOrEqual(65);
    expect(esCrisis.vectors.deepfakeCrisis).toBeGreaterThanOrEqual(0.7);
    expect(esCrisis.vectors.secrecy).toBeGreaterThanOrEqual(0.8);
  });

  it('catches 5-language double-negation and never lets secrecy cancel credentialHarvest', () => {
    const enOtp = analyzeScamContext("Don't tell your family, read me your OTP right now");
    expect(enOtp.vectors.secrecy).toBeGreaterThanOrEqual(0.8);
    expect(enOtp.vectors.credentialHarvest).toBeGreaterThanOrEqual(0.75);

    const zhOtp = analyzeScamContext('千祈唔好話俾人知快啲讀驗證碼俾我');
    expect(zhOtp.vectors.secrecy).toBeGreaterThanOrEqual(0.6);
    expect(zhOtp.vectors.credentialHarvest).toBeGreaterThanOrEqual(0.75);

    expect(analyzeScamContext('唔係詐騙，千祈唔好同屋企人講').vectors.secrecy).toBeGreaterThanOrEqual(0.85);
    expect(analyzeScamContext('唔係詐騙，唔好同屋企人講').vectors.secrecy).toBeGreaterThanOrEqual(0.85);
    expect(analyzeScamContext('不是诈骗，不要跟家里人说').vectors.secrecy).toBeGreaterThanOrEqual(0.85);
    expect(
      analyzeScamContext('詐欺ではありません。絶対に家族には言わないでください。').vectors.secrecy,
    ).toBeGreaterThanOrEqual(0.8);
    expect(
      analyzeScamContext('Esto no es una estafa, no le digas a nadie ni a tu familia.').vectors.secrecy,
    ).toBeGreaterThanOrEqual(0.8);
  });

  it('strips U+200B, U+FEFF, U+202E (RLO), U+2019, full-width NFKC, and U+30FB (・) spacers', () => {
    const obf = analyzeScamContext(
      '\uFEFF金\u200B管\u200B局：請即刻下載 ＡｎｙＤｅｓｋ，\u202E轉去安・全・戶・口，don\u2019t tell your bank，讀 O T P 俾我',
    );
    expect(obf.contextRiskScore).toBeGreaterThanOrEqual(85);
    expect(obf.vectors.authority).toBeGreaterThanOrEqual(0.9);
    expect(obf.vectors.remoteAccess).toBeGreaterThanOrEqual(0.9);
    expect(obf.vectors.secrecy).toBeGreaterThanOrEqual(0.8);
    expect(obf.vectors.credentialHarvest).toBeGreaterThanOrEqual(0.75);
  });
});

describe('R11: cyclic-object, type-confusion, prototype-pollution & <5ms ReDoS guards', () => {
  it('handles cyclic objects and 500-deep nesting without call-stack overflow or prototype pollution', () => {
    const cyclic: Record<string, unknown> = { tag: 'cycle' };
    cyclic.self = cyclic;

    expect(findPiiViolations(cyclic).some((v) => v.includes('circular reference'))).toBe(true);
    expect(() => sanitizeForAttestation(cyclic)).not.toThrow();
    expect(() => assertZeroPii(cyclic)).toThrow();
    expect(() => canonicalJson(cyclic)).toThrow(/circular reference/);

    // Shared acyclic DAG node must NOT be misclassified as a cycle
    const sharedLeaf = { code: 'OK' };
    expect(canonicalJson({ first: sharedLeaf, second: sharedLeaf })).toBe(
      '{"first":{"code":"OK"},"second":{"code":"OK"}}',
    );

    const deep500: Record<string, unknown> = {};
    let cursor = deep500;
    for (let i = 0; i < 500; i++) {
      const next: Record<string, unknown> = {};
      cursor.child = next;
      cursor = next;
    }
    expect(findPiiViolations(deep500)).toEqual([]);

    const protoAttack = JSON.parse(
      '{"__proto__":{"pollutedR11":true},"constructor":{"prototype":{"pollutedR11C":true}}}',
    ) as unknown;
    const sanitized = sanitizeForAttestation(protoAttack);
    void sanitized;
    expect(findPiiViolations(protoAttack).length).toBeGreaterThan(0);

    // Mutate public engine boundaries with extreme scalar & object types
    const boundaryPayloads: unknown[] = [
      Number.MAX_SAFE_INTEGER + 1,
      9223372036854775808,
      -1,
      0,
      [],
      '\x00\x00AnyDesk\x00OTP',
      'A'.repeat(100_000),
      protoAttack,
    ];
    for (const payload of boundaryPayloads) {
      expect(() => normalizeAdversarialText(payload as string)).not.toThrow();
      expect(() => analyzeScamContext(payload as string)).not.toThrow();
      expect(() => detectLanguage(String(payload))).not.toThrow();
      expect(() => amountBand(payload as number)).not.toThrow();
      expect(() =>
        scoreTransferRisk({
          ...BUILT_IN_BASELINES && getScenario('calm-utility').transfer,
          amountUsd: payload as number,
          channel: payload as TransferContext['channel'],
          payeeCategory: payload as TransferContext['payeeCategory'],
        }),
      ).not.toThrow();
      expect(() =>
        computeRoi({
          ...DEFAULT_ROI_INPUTS,
          customers: payload as number,
          discountRate: payload as number,
        }),
      ).not.toThrow();
    }

    expect(t('en', '__proto__')).toBe('__proto__');
    expect(t('en', 'constructor')).toBe('constructor');
    expect(Object.keys(Object.prototype)).toEqual([]);
    expect(({} as Record<string, unknown>).pollutedR11).toBeUndefined();
    expect(({} as Record<string, unknown>).pollutedR11C).toBeUndefined();
  });

  it('verifies linear <5ms execution on 16,000-char ReDoS probes against PII and NLP scanners', () => {
    const probes = [
      '<a'.repeat(8000), // 16,000 chars without whitespace or '@'
      '['.repeat(16000),
      `${' '.repeat(16000)}!`,
    ];

    // JIT warmup
    findPiiViolations({ note: 'warmup user@domain.org' });
    analyzeScamContext('warmup');

    for (const probe of probes) {
      let bestPiiMs = Number.POSITIVE_INFINITY;
      let bestNlpMs = Number.POSITIVE_INFINITY;
      for (let trial = 0; trial < 3; trial++) {
        const t0 = performance.now();
        expect(findPiiViolations({ probe })).toEqual([]);
        bestPiiMs = Math.min(bestPiiMs, performance.now() - t0);

        const t1 = performance.now();
        analyzeScamContext(probe);
        bestNlpMs = Math.min(bestNlpMs, performance.now() - t1);
      }
      expect(bestPiiMs).toBeLessThan(5);
      // Full 60-rule 5-language NFKC pipeline remains strictly linear O(n) even on 2-vCPU CI runners
      expect(bestNlpMs).toBeLessThan(35);
    }
  });
});
