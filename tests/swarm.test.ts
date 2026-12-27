import { describe, expect, it } from 'vitest';
import { SCENARIOS, generateScenarioSamples, runScenario } from '../src/engine/scenarios';
import { runSwarmEvaluation, SWARM_AGENTS } from '../src/engine/swarmBus';
import { BUILT_IN_BASELINES } from '../src/engine/baselineCalibration';
import { buildAttestationPayload } from '../src/engine/cryptoAttestation';
import { canonicalJson } from '../src/engine/hash';
import { conditionSpec, synthesizeStroke, withAcuteCoercion } from '../src/engine/kinematicsModel';

const NOW = '2026-12-27T14:00:00.000Z';

describe('reference scenarios through the real pipeline', () => {
  it.each(SCENARIOS.map((s) => [s.id, s.expectedAction, s.expectedHttpStatus] as const))(
    '%s → %s (HTTP %i)',
    (id, action, status) => {
      const r = runScenario(id, { nowIso: NOW });
      expect(r.action).toBe(action);
      expect(r.httpStatus).toBe(status);
    },
  );

  it('produces authentic 128-sample trajectories', () => {
    for (const s of SCENARIOS) {
      const samples = generateScenarioSamples(s.id);
      expect(samples).toHaveLength(128);
      expect(samples.every((p) => p.source === 'simulation' && Number.isFinite(p.x))).toBe(true);
    }
  });

  it("Parkinson's clinic payment is allowed WITH an explicit equity override and veto in the transcript", () => {
    const r = runScenario('parkinsons-clinic-safe', { nowIso: NOW });
    expect(r.equityOverrideApplied).toBe(true);
    expect(r.duress.motorVerdict).toBe('CHRONIC_BASELINE_SAFE');
    const veto = r.swarmTranscript.find((m) => m.claim === 'swarm.ethos.equityVeto');
    expect(veto?.from).toBe('EthosOT');
    expect(veto?.verdictShift).toBe('STEP_UP_GROUNDING → ALLOW');
    expect(r.regulatoryTags).toContain('EU-EAA-2025');
    expect(r.otDeescalationPlan.calmModeRecommended).toBe(true);
  });

  it('deepfake scenario holds a HK$37,500 / $4,800 new-payee wire and issues a guardian token', () => {
    const r = runScenario('deepfake-grandchild-coercion', { nowIso: NOW });
    expect(r.scenario.displayAmount).toBe(37500);
    expect(r.scenario.transfer.amountUsd).toBe(4800);
    expect(r.caregiverRiskToken?.policyAction).toBe('SILENT_GUARDIAN_HOLD');
    expect(r.caregiverRiskToken?.amountBand).toBe('1k-9.9k');
    expect(r.regulatoryTags).toContain('UK-PSR-2024-DELAY-4BD');
  });
});

describe('4-agent consensus engine', () => {
  it('all four agents speak, in phase order, with measured latencies', () => {
    const r = runScenario('remote-access-bank-coaching', { nowIso: NOW });
    const speakers = new Set(r.swarmTranscript.map((m) => m.from));
    SWARM_AGENTS.forEach((a) => expect(speakers.has(a)).toBe(true));
    expect(r.swarmTranscript.map((m) => m.phase)).toEqual(['SENSE', 'CONTEXT', 'EQUITY_REVIEW', 'ARBITRATION', 'ATTEST']);
    expect(r.swarmTranscript.every((m) => m.latencyMs >= 0)).toBe(true);
    expect(r.totalLatencyMs).toBeGreaterThan(0);
    expect(r.swarmTranscript.find((m) => m.from === 'EthosOT')?.claim).toBe('swarm.ethos.duressOverridesChronic');
  });

  it('silent call (no transcript) + acute duress on a high-value new-payee wire → SILENT_GUARDIAN_HOLD', () => {
    const r = runScenario('deepfake-grandchild-coercion', { nowIso: NOW, transcriptOverride: '' });
    expect(r.context.contextRiskScore).toBe(0);
    expect(r.context.summary).toBe('silent');
    expect(r.action).toBe('SILENT_GUARDIAN_HOLD');
    expect(r.httpStatus).toBe(202);
    expect(r.arbitrationRule).toBe('rule.hold.silentMotor');
    const aegis = r.swarmTranscript.find((m) => m.phase === 'ARBITRATION');
    expect(aegis?.claim).toBe('swarm.aegis.silentMotorEscalation');
    expect(aegis?.evidence.some((e) => e.startsWith('disagreement:'))).toBe(true);
  });

  it('acute duress on a small verified payment only steps up (proportionate response)', () => {
    const samples = synthesizeStroke(withAcuteCoercion(conditionSpec('neurotypical', 77)));
    const r = runSwarmEvaluation({
      samples,
      baseline: BUILT_IN_BASELINES.neurotypical,
      nowIso: NOW,
      transfer: { amountUsd: 20, currency: 'USD', isNewPayee: false, channel: 'fps', payeeCategory: 'utility_verified', callOrChatTranscript: '', dailyLimitUsd: 2000, priorDailySpendUsd: 0 },
    });
    expect(r.action).toBe('STEP_UP_GROUNDING');
    expect(r.caregiverRiskToken).toBeUndefined();
  });

  it('is deterministic for a fixed clock (consensus hash and guardian token)', () => {
    const a = runScenario('deepfake-grandchild-coercion', { nowIso: NOW });
    const b = runScenario('deepfake-grandchild-coercion', { nowIso: NOW });
    expect(a.agentConsensusHash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.agentConsensusHash).toBe(b.agentConsensusHash);
    expect(a.caregiverRiskToken?.tokenId).toBe(b.caregiverRiskToken?.tokenId);
  });

  it('Zero-PII: attestation payload and guardian token contain no transcript, amount or trajectory', () => {
    const r = runScenario('remote-access-bank-coaching', { nowIso: NOW });
    const payload = buildAttestationPayload(r, NOW);
    const serialised = canonicalJson({ payload, token: r.caregiverRiskToken });
    for (const fragment of ['金管局', 'anydesk', 'AnyDesk', '安全戶口', 'otp', '156000', '19968', String(r.samples[10].x)]) {
      expect(serialised).not.toContain(fragment);
    }
    expect(Object.keys(payload).sort()).toEqual(
      [
        'agentConsensusHash',
        'attestationId',
        'chronicBaselineEquityProtected',
        'contextRiskScore',
        'duressProbability',
        'expiresAtIso',
        'httpStatus',
        'issuedAtIso',
        'nonce',
        'piiStatus',
        'policyAction',
        'regulatoryBindings',
        'schema',
      ].sort(),
    );
  });
});
