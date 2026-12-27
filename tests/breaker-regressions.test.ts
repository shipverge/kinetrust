/**
 * Regression tests for the boost-breaker core audit (P0, P1-1..4, P2-1..9).
 */
import { describe, expect, it } from 'vitest';
import { computeSpectralMetrics } from '../src/engine/dsp';
import { BUILT_IN_BASELINES, calibrateCustomBaseline, evaluateMotorDuress } from '../src/engine/baselineCalibration';
import { conditionSpec, synthesizeStroke, withAcuteCoercion, type StrokeSpec } from '../src/engine/kinematicsModel';
import { analyzeScamContext } from '../src/engine/scamContextNlp';
import { runSwarmEvaluation, scoreTransferRisk } from '../src/engine/swarmBus';
import {
  assertZeroPii,
  attestDecision,
  buildAttestationPayload,
  findPiiViolations,
  generateEnclaveKeyPair,
  keyPairFingerprint,
  signZeroPiiAttestation,
  verifySignedAttestationDetailed,
} from '../src/engine/cryptoAttestation';
import { toWebhookDecision } from '../src/engine/redaction';
import { buildAdaptionJsonl } from '../src/engine/adaptionExport';
import { runScenario } from '../src/engine/scenarios';
import { canonicalJson } from '../src/engine/hash';

const NOW = '2026-12-27T14:00:00.000Z';

describe('P0: real-device nuisance variance never reads as duress', () => {
  const nuisance: Record<string, (s: StrokeSpec) => StrokeSpec> = {
    'integer-pixel mouse': (s) => ({ ...s, quantizePx: 1 }),
    '0.5 px physiological tremor': (s) => ({ ...s, tremors: [...(s.tremors ?? []), { hz: 10, ampPx: 0.5 }] }),
    '0.6 px touch noise': (s) => ({ ...s, noisePx: 0.6 }),
    'long slow stroke': (s) => ({ ...s, quantizePx: 1, sampleCount: 240 }),
    'short stroke': (s) => ({ ...s, quantizePx: 1, sampleCount: 70 }),
  };
  for (const [label, f] of Object.entries(nuisance)) {
    it(`calm neurotypical + ${label}: 0/25 flagged, coercion still 25/25`, () => {
      for (let seed = 1; seed <= 25; seed++) {
        const calm = evaluateMotorDuress(computeSpectralMetrics(synthesizeStroke(f(conditionSpec('neurotypical', seed * 31)))), BUILT_IN_BASELINES.neurotypical);
        expect(calm.motorVerdict, `seed ${seed}`).not.toBe('ACUTE_DURESS');
        expect(calm.duressProbability, `seed ${seed}`).toBeLessThan(0.2);
        const coerced = evaluateMotorDuress(computeSpectralMetrics(synthesizeStroke(f(withAcuteCoercion(conditionSpec('neurotypical', seed * 31))))), BUILT_IN_BASELINES.neurotypical);
        expect(coerced.motorVerdict, `seed ${seed}`).toBe('ACUTE_DURESS');
      }
    });
  }

  it('live-pad contract: calibrating from 3 of the user’s own strokes keeps the next calm stroke CALM', () => {
    const own = [1, 2, 3].map((k) => synthesizeStroke({ ...conditionSpec('neurotypical', 500 + k), quantizePx: 1, noisePx: 0.4, sampleCount: 100 + k * 30 }));
    const profile = calibrateCustomBaseline(own);
    expect(profile.condition).toBe('neurotypical');
    const next = evaluateMotorDuress(computeSpectralMetrics(synthesizeStroke({ ...conditionSpec('neurotypical', 600), quantizePx: 1, noisePx: 0.4 })), profile);
    expect(next.motorVerdict).toBe('CALM');
    const coerced = evaluateMotorDuress(computeSpectralMetrics(synthesizeStroke({ ...withAcuteCoercion(conditionSpec('neurotypical', 600)), quantizePx: 1 })), profile);
    expect(coerced.motorVerdict).toBe('ACUTE_DURESS');
  });

  it('strokes under ~1 s (40 samples) are never judged as duress, even for hemiparesis', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const d = evaluateMotorDuress(computeSpectralMetrics(synthesizeStroke({ ...withAcuteCoercion(conditionSpec('post_stroke_hemiparesis', seed)), sampleCount: 40 })), BUILT_IN_BASELINES.post_stroke_hemiparesis);
      expect(d.motorVerdict).toBe('CALM');
      expect(d.drivers).toEqual(['insufficient_samples']);
    }
  });

  it('absolute adrenergic RMS recovers a sinusoid amplitude (Parseval, Hann-corrected)', () => {
    const samples = Array.from({ length: 128 }, (_, i) => ({ t: (i * 1000) / 60, x: 100 + i, y: 200 + 3 * Math.sin((2 * Math.PI * 11.5 * i) / 60), pressure: 0.5, source: 'simulation' as const }));
    const m = computeSpectralMetrics(samples);
    expect(m.adrenergicRmsPx).toBeGreaterThan(1.8);
    expect(m.adrenergicRmsPx).toBeLessThan(2.5); // 3/√2 ≈ 2.12
  });
});

describe('P1-1: negation only cancels when it governs an ask/share verb', () => {
  it.each([
    "Don't worry, just read me the OTP so I can secure it",
    'Do not panic. Give me the verification code',
    '唔好驚讀驗證碼俾我',
  ])('still detects credential harvest: %s', (text) => {
    expect(analyzeScamContext(text).vectors.credentialHarvest).toBeGreaterThanOrEqual(0.5);
  });

  it.each([
    'We will never ask for your OTP or password.',
    "Don't share your OTP with anyone.",
    '我哋絕不會要求你提供驗證碼。',
    '切勿透露你嘅一次性密碼。',
  ])('genuine bank warning stays 0: %s', (text) => {
    expect(analyzeScamContext(text).contextRiskScore).toBe(0);
  });
});

describe('P1-2: invisible-character evasion', () => {
  it.each([
    ['variation selector', 'read me the O\uFE0FT\uFE0FP immediately'],
    ['combining low line', 'read me the o\u0332t\u0332p\u0332 immediately'],
    ['TAG space', 'read me the O\u{E0020}T\u{E0020}P immediately'],
    ['Hangul filler', 'read me the O\u3164T\u3164P immediately'],
    ['spaced digit-leet', 'read me the 0 T P immediately'],
  ])('%s is stripped', (_l, text) => {
    expect(analyzeScamContext(text).vectors.credentialHarvest).toBeGreaterThanOrEqual(0.75);
  });
});

describe('P1-3: trust anchor on verification', () => {
  it('rejects an envelope re-signed with an attacker key when the enclave fingerprint is pinned', async () => {
    const enclave = await generateEnclaveKeyPair();
    const pinned = await keyPairFingerprint(enclave);
    const genuine = await attestDecision(runScenario('remote-access-bank-coaching', { nowIso: NOW }), enclave, NOW);
    expect(await verifySignedAttestationDetailed(genuine, { expectedFingerprint: pinned })).toEqual({ valid: true, reason: 'ok' });
    const attacker = await generateEnclaveKeyPair();
    const forged = await signZeroPiiAttestation({ ...genuine.payload, policyAction: 'ALLOW', httpStatus: 200 }, attacker);
    expect((await verifySignedAttestationDetailed(forged)).valid).toBe(true); // self-consistent only
    expect(await verifySignedAttestationDetailed(forged, { expectedFingerprint: pinned })).toEqual({ valid: false, reason: 'untrusted_key' });
  });

  it('rejects non-canonical base64 signatures', async () => {
    const keys = await generateEnclaveKeyPair();
    const att = await attestDecision(runScenario('calm-utility', { nowIso: NOW }), keys, NOW);
    expect((await verifySignedAttestationDetailed({ ...att, signatureB64: att.signatureB64.replace(/=+$/, '') })).reason).toBe('malformed');
    expect((await verifySignedAttestationDetailed({ ...att, signatureB64: ` ${att.signatureB64}` })).reason).toBe('malformed');
  });
});

describe('P1-4: off-device decision projection is Zero-PII', () => {
  it('toWebhookDecision drops transcript, spans, evidence and trajectories even when the transcript carries PII', () => {
    const transcript = '唔好話俾陳大文知，read me the OTP 123456 to account 012-345678-901, call me at +852 9123 4567, email a.b@c.com';
    const r = runScenario('deepfake-grandchild-coercion', { nowIso: NOW, transcriptOverride: transcript });
    expect(findPiiViolations(r).length).toBeGreaterThan(0); // in-memory decision is NOT exportable
    const wire = toWebhookDecision(r);
    const json = canonicalJson(wire);
    for (const frag of ['陳大文', '123456', '012-345678-901', '9123', 'a.b@c.com', 'otp', 'OTP']) expect(json).not.toContain(frag);
    expect(findPiiViolations(wire, '$', new Set(['$.agentConsensusHash', '$.caregiverRiskToken.tokenId', '$.caregiverRiskToken.issuedAtIso']))).toEqual([]);
    expect(wire.action).toBe(r.action);
  });
});

describe('P2 lexicon and input hardening', () => {
  it.each([
    ['0TP leet', 'Urgent, police case. Read me the 0TP now, do not tell your bank.'],
    ['Any Desk spaced', 'Security team: install Any Desk immediately, your account will be frozen, read me the code.'],
    ['any-desk hyphen', 'HKMA fraud team. Download any-desk right now and give me the verification code.'],
    ['slash-separated CJK', '警方通知：你個戶口涉及洗黑錢，要即刻轉去安/全/戶/口，唔好話俾銀行職員知。'],
    ['Simplified Chinese', '我是警察，你的账户涉及洗黑钱，马上转到安全账户，不要告诉银行，把验证码告诉我。'],
    ['Cantonese inflection', '阿婆，係我呀，我撞咗車，而家要即刻俾保釋金，千祈唔好話俾阿媽知。'],
  ])('%s scores ≥ 65', (_l, text) => {
    expect(analyzeScamContext(text).contextRiskScore).toBeGreaterThanOrEqual(65);
  });

  it('ordinary comma-separated Chinese clauses are not collapsed into false matches', () => {
    expect(analyzeScamContext('交租，一月，照舊過數俾業主。').contextRiskScore).toBe(0);
  });

  it('split-transfer (smurfing) to a payee added today escalates beyond ALLOW', () => {
    const t = { amountUsd: 900, currency: 'USD' as const, isNewPayee: false, payeeAgeHours: 3, channel: 'fps' as const, payeeCategory: 'unknown_individual' as const, callOrChatTranscript: '', dailyLimitUsd: 2000, priorDailySpendUsd: 1800 };
    expect(scoreTransferRisk(t).risk).toBeGreaterThanOrEqual(0.7);
    const r = runSwarmEvaluation({ samples: synthesizeStroke(conditionSpec('neurotypical', 9)), baseline: BUILT_IN_BASELINES.neurotypical, transfer: t, nowIso: NOW });
    expect(r.action).not.toBe('ALLOW');
  });

  it('NaN / negative amounts fail closed', () => {
    const base = { currency: 'USD' as const, isNewPayee: true, channel: 'wire' as const, payeeCategory: 'unknown_individual' as const, callOrChatTranscript: '', dailyLimitUsd: 1000, priorDailySpendUsd: 0 };
    expect(scoreTransferRisk({ ...base, amountUsd: Number.NaN }).evidence).toContain('invalid_amount +0.30');
    expect(scoreTransferRisk({ ...base, amountUsd: -50 }).risk).toBeGreaterThanOrEqual(0.9);
  });

  it('extreme coordinates never produce non-finite metrics', () => {
    const huge = synthesizeStroke(conditionSpec('neurotypical', 4)).map((s) => ({ ...s, x: s.x + 1e200, y: s.y * 1e150 }));
    const m = computeSpectralMetrics(huge);
    for (const [k, v] of Object.entries(m)) if (typeof v === 'number') expect(Number.isFinite(v), k).toBe(true);
    expect(() => canonicalJson(m)).not.toThrow();
  });

  it('PII scanner catches HK account format; payload numbers are range-checked; scenarioId is whitelisted', () => {
    const payload = buildAttestationPayload(runScenario('calm-utility', { nowIso: NOW }), NOW);
    expect(() => assertZeroPii({ ...payload, regulatoryBindings: ['012-345678-901'] })).toThrow();
    expect(() => assertZeroPii({ ...payload, duressProbability: Number.NaN })).toThrow(/duressProbability/);
    expect(() => assertZeroPii({ ...payload, contextRiskScore: 101 })).toThrow(/contextRiskScore/);
    const r = runScenario('calm-utility', { nowIso: NOW });
    expect(() => buildAdaptionJsonl([{ decision: r, transfer: r.scenario.transfer, scenarioId: 'Chan Tai Man acct HSBC' }])).toThrow();
  });
});

describe('Round 18 full-audit regressions (5-lang NLP, DSP, ROI, JSONL)', () => {
  it('preserves Japanese voiced kana (パスワード) and detects native Japanese and Spanish scam scripts', () => {
    const ja = analyzeScamContext(
      '金融庁のセキュリティ担当です。口座が凍結されます。今すぐ画面共有とAnyDeskをインストールし、ワンタイムパスワードを教えてください。家族には内緒にしてください。',
    );
    expect(ja.normalizedText).toContain('パスワード');
    expect(ja.contextRiskScore).toBeGreaterThanOrEqual(65);
    expect(ja.vectors.remoteAccess).toBeGreaterThanOrEqual(0.5);
    expect(ja.vectors.credentialHarvest).toBeGreaterThanOrEqual(0.5);

    const es = analyzeScamContext(
      'Soy de la policía y el departamento de fraude. Tu cuenta será congelada inmediatamente. Instala AnyDesk para compartir pantalla y dime el código de verificación ahora mismo. No le digas a tu familia.',
    );
    expect(es.contextRiskScore).toBeGreaterThanOrEqual(65);
    expect(es.vectors.remoteAccess).toBeGreaterThanOrEqual(0.5);
    expect(es.vectors.credentialHarvest).toBeGreaterThanOrEqual(0.5);

    // Legitimate Japanese & Spanish bank warnings stay 0
    expect(analyzeScamContext('銀行は暗証番号や認証コードを絶対に聞きません。').contextRiskScore).toBe(0);
    expect(analyzeScamContext('El banco nunca te pedirá tu código de verificación ni contraseña.').contextRiskScore).toBe(0);
  });

  it('negation scoping never lets secrecy clauses suppress credentialHarvest, and catches Cantonese/Mandarin family cues + RLO/U+30FB', () => {
    const en1 = analyzeScamContext("Don't tell your family, read me your OTP");
    expect(en1.vectors.credentialHarvest).toBeGreaterThanOrEqual(0.75);
    expect(en1.vectors.secrecy).toBeGreaterThanOrEqual(0.8);

    const en2 = analyzeScamContext('Do not tell anyone and give me the verification code');
    expect(en2.vectors.credentialHarvest).toBeGreaterThanOrEqual(0.65);

    const zh1 = analyzeScamContext('千祈唔好話俾人知快啲讀驗證碼俾我');
    expect(zh1.vectors.credentialHarvest).toBeGreaterThanOrEqual(0.75);

    expect(analyzeScamContext('唔係詐騙，唔好同屋企人講').vectors.secrecy).toBeGreaterThanOrEqual(0.8);
    expect(analyzeScamContext('不是诈骗，不要跟家里人说').vectors.secrecy).toBeGreaterThanOrEqual(0.8);
    expect(analyzeScamContext('警方通知：立即轉去安・全・戶・口，\u202E唔好話俾銀行知').vectors.authority).toBeGreaterThanOrEqual(0.9);
  });

  it('DSP guards handle NaN in OneEuroFilter, short savitzkyGolay windows, and null elements in resampleUniform', async () => {
    const { OneEuroFilter, savitzkyGolay, resampleUniform } = await import('../src/engine/dsp');
    const f = new OneEuroFilter();
    expect(f.filter(10, 0)).toBe(10);
    expect(Number.isFinite(f.filter(Number.NaN, 0.02))).toBe(true);
    expect(savitzkyGolay([1, 2, 3], 1)).toEqual([1, 2, 3]);
    expect(resampleUniform([null as never, { t: 0, x: 1, y: 2, pressure: 0.5, source: 'pointer' }]).x).toEqual([1]);
    expect(resampleUniform(null as never).x).toEqual([]);
  });

  it('ROI model clamps invalid rates/negatives and keeps rounded columns horizontally exact', async () => {
    const { computeRoi, DEFAULT_ROI_INPUTS } = await import('../src/engine/roiModel');
    const bad = computeRoi({
      ...DEFAULT_ROI_INPUTS,
      discountRate: -1,
      annualAppFraudLossUsd: -500_000,
      legacyFalseDeclinesPerYear: Number.NaN,
    });
    expect(Number.isFinite(bad.npvUsd)).toBe(true);
    expect(Number.isFinite(bad.fiveYearNetUsd)).toBe(true);
    for (const y of bad.years) {
      expect(y.fraudSavingsUsd).toBeGreaterThanOrEqual(0);
      expect(y.fraudSavingsUsd + y.falseDeclineSavingsUsd - y.costUsd).toBe(y.netUsd);
    }
    const frac = computeRoi({ ...DEFAULT_ROI_INPUTS, annualAppFraudLossUsd: 12_345_679, costPerFalseDeclineUsd: 17.33 });
    let running = 0;
    for (const y of frac.years) {
      expect(y.fraudSavingsUsd + y.falseDeclineSavingsUsd - y.costUsd).toBe(y.netUsd);
      running += y.netUsd;
      expect(y.cumulativeNetUsd).toBe(running);
    }
  });

  it('t() and scoreTransferRisk resist Object.prototype key names via Object.hasOwn', async () => {
    const { t } = await import('../src/i18n/translations');
    expect(t('en', 'constructor')).toBe('constructor');
    expect(t('en', 'toString')).toBe('toString');
    const tx = scoreTransferRisk({
      amountUsd: 100,
      currency: 'USD',
      isNewPayee: false,
      channel: 'constructor' as never,
      payeeCategory: 'toString' as never,
      callOrChatTranscript: '',
      dailyLimitUsd: 1000,
      priorDailySpendUsd: 0,
    });
    expect(Number.isFinite(tx.risk)).toBe(true);
  });
});
