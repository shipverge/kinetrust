/**
 * KineTrust 4-agent cooperative consensus bus.
 *
 *   KineSense    — motor DSP: duress vs the person's own baseline
 *   LexGuard     — bilingual scam-context NLP + transfer-risk features
 *   EthosOT      — equity reviewer (occupational-therapy lens): vetoes ableist
 *                  false positives, never masks genuine coercion, plans de-escalation
 *   AegisArbiter — fuses evidence into a policy action + regulatory bindings
 *
 * Every step is timed with performance.now(); disagreements and verdict
 * changes are logged explicitly in the transcript. Synchronous and
 * deterministic for a given input + nowIso.
 */
import type {
  DuressAnalysis,
  KinematicSample,
  MotorBaselineProfile,
  OtDeescalationPlan,
  PolicyAction,
  PolicyDecision,
  PolicyHttpStatus,
  ScamContextAnalysis,
  SpectralMetrics,
  SwarmAgentId,
  SwarmMessage,
  SwarmPhase,
  TransferContext,
  ZeroPiiGuardianToken,
} from '../types/kinetrust';
import { ACUTE_PROBABILITY, evaluateMotorDuress } from './baselineCalibration';
import { computeSpectralMetrics } from './dsp';
import { canonicalJson, sha256Hex } from './hash';
import { analyzeScamContext } from './scamContextNlp';

export const SWARM_AGENTS: SwarmAgentId[] = ['KineSense', 'LexGuard', 'EthosOT', 'AegisArbiter'];

export const HTTP_STATUS: Record<PolicyAction, PolicyHttpStatus> = {
  ALLOW: 200,
  STEP_UP_GROUNDING: 202,
  SILENT_GUARDIAN_HOLD: 202,
  COERCION_SHIELD_LOCK: 403,
};

const SEVERITY: Record<PolicyAction, number> = {
  ALLOW: 0,
  STEP_UP_GROUNDING: 1,
  SILENT_GUARDIAN_HOLD: 2,
  COERCION_SHIELD_LOCK: 3,
};

export interface SwarmInput {
  /** Raw stroke; analysed by KineSense when `metrics` is not supplied. */
  samples?: KinematicSample[];
  metrics?: SpectralMetrics;
  baseline: MotorBaselineProfile;
  transfer: TransferContext;
  /** Fixed clock for reproducible tokens/attestations. */
  nowIso?: string;
}

export interface SwarmResult extends PolicyDecision {
  metrics: SpectralMetrics;
  transferRisk: number;
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

/** Transfer-shape risk 0..1 from payee, channel, amount and limits (no PII). */
export function scoreTransferRisk(t: TransferContext): { risk: number; evidence: string[] } {
  let risk = 0;
  const ev: string[] = [];
  // Input validation: a non-finite or negative amount is itself a risk signal and is
  // treated as large (fail closed), never silently ignored.
  const amountValid = Number.isFinite(t.amountUsd) && t.amountUsd >= 0;
  const amount = amountValid ? t.amountUsd : Number.POSITIVE_INFINITY;
  if (!amountValid) {
    risk += 0.3;
    ev.push('invalid_amount +0.30');
  }
  const limit = Number.isFinite(t.dailyLimitUsd) && t.dailyLimitUsd > 0 ? t.dailyLimitUsd : 0;
  const prior = Number.isFinite(t.priorDailySpendUsd) && t.priorDailySpendUsd > 0 ? t.priorDailySpendUsd : 0;
  if (t.isNewPayee) {
    risk += 0.3;
    ev.push('new_payee +0.30');
  }
  const channelW: Record<TransferContext['channel'], number> = { wire: 0.15, crypto: 0.3, ai_agent_payout: 0.2, fps: 0.05 };
  const cw = Object.hasOwn(channelW, t.channel) ? channelW[t.channel] : 0.25;
  risk += cw;
  ev.push(`channel=${String(t.channel)} +${cw.toFixed(2)}`);
  const payeeW: Record<TransferContext['payeeCategory'], number> = {
    utility_verified: -0.1,
    clinic_verified: -0.1,
    unknown_individual: 0.25,
    crypto_exchange: 0.3,
  };
  const pw = Object.hasOwn(payeeW, t.payeeCategory) ? payeeW[t.payeeCategory] : 0.25;
  risk += pw;
  ev.push(`payee=${String(t.payeeCategory)} ${pw >= 0 ? '+' : ''}${pw.toFixed(2)}`);
  if (amount >= 3000) {
    risk += 0.25;
    ev.push('amount>=USD3k +0.25');
  } else if (amount >= 1000) {
    risk += 0.15;
    ev.push('amount>=USD1k +0.15');
  }
  if (prior + amount > limit) {
    risk += 0.2;
    ev.push('exceeds_daily_limit +0.20');
  }
  // Split-transfer / smurfing: most of today's limit already spent and the payee is
  // new or was added in the last 24 h.
  const recentPayee = t.isNewPayee || (t.payeeAgeHours !== undefined && t.payeeAgeHours < 24);
  if (limit > 0 && prior > 0.5 * limit && recentPayee) {
    risk += 0.35;
    ev.push('split_transfer_pattern +0.35');
  }
  return { risk: r3(Math.min(1, Math.max(0, risk))), evidence: ev };
}

export function amountBand(usd: number): ZeroPiiGuardianToken['amountBand'] {
  if (!Number.isFinite(usd) || usd < 0) return '10k+';
  if (usd < 100) return '<100';
  if (usd < 1000) return '100-999';
  if (usd < 10000) return '1k-9.9k';
  return '10k+';
}

export function fuseRisk(motor: number, ctx: number, tx: number): number {
  return Math.round(100 * (1 - (1 - 0.6 * motor) * (1 - 0.7 * ctx) * (1 - 0.4 * tx)));
}

export function regulatoryTagsFor(action: PolicyAction, equity: boolean): string[] {
  const tags = ['HK-PDPO-DPP3', 'ZERO-PII-ON-DEVICE'];
  if (action === 'STEP_UP_GROUNDING') tags.push('HKMA-MONEY-SAFE', 'UK-FCA-FG21/1-VULNERABILITY');
  if (action === 'SILENT_GUARDIAN_HOLD' || action === 'COERCION_SHIELD_LOCK') {
    tags.push('UK-PSR-PS23/3', 'UK-PSR-PS24/7', 'UK-PSR-2024-DELAY-4BD', 'HKMA-MONEY-SAFE', 'MAS-SRF-2024');
  }
  if (action === 'COERCION_SHIELD_LOCK') tags.push('HKMA-ANTI-DECEPTION-ALERT');
  if (equity) tags.push('EU-EAA-2025', 'UK-FCA-FG21/1-VULNERABILITY', 'UN-CRPD-ART9');
  return [...new Set(tags)];
}

export function otPlanFor(action: PolicyAction, duress: DuressAnalysis): OtDeescalationPlan {
  const chronic = duress.chronicBaselineMatch;
  switch (action) {
    case 'ALLOW':
      return {
        calmModeRecommended: chronic,
        groundingSteps: chronic ? ['affirm_pace'] : [],
        breathingCadenceSec: [4, 2, 6],
        coolingOffMinutes: 0,
        scriptKey: chronic ? 'ot.script.allowEquity' : 'ot.script.allow',
      };
    case 'STEP_UP_GROUNDING':
      return {
        calmModeRecommended: true,
        groundingSteps: ['pause', 'breathe', 'verify_payee', 'call_known_number'],
        breathingCadenceSec: [4, 4, 6],
        coolingOffMinutes: 5,
        scriptKey: 'ot.script.stepUp',
      };
    case 'SILENT_GUARDIAN_HOLD':
      return {
        calmModeRecommended: true,
        groundingSteps: ['safe_space', 'breathe', 'name_five', 'call_trusted_contact', 'verify_payee'],
        breathingCadenceSec: [4, 4, 6],
        coolingOffMinutes: 30,
        scriptKey: 'ot.script.hold',
      };
    case 'COERCION_SHIELD_LOCK':
      return {
        calmModeRecommended: true,
        groundingSteps: ['hang_up', 'close_remote_app', 'breathe', 'call_bank_hotline', 'call_trusted_contact'],
        breathingCadenceSec: [4, 4, 6],
        coolingOffMinutes: 1440,
        scriptKey: 'ot.script.lock',
      };
  }
}

function riskTier(score: number): ZeroPiiGuardianToken['riskTier'] {
  if (score >= 80) return 'CRITICAL';
  if (score >= 60) return 'HIGH';
  if (score >= 30) return 'ELEVATED';
  return 'LOW';
}

export function makeGuardianToken(action: PolicyAction, riskScore: number, amountUsd: number, consensusHash: string, issuedAtIso: string): ZeroPiiGuardianToken {
  const tier = riskTier(riskScore);
  const band = amountBand(amountUsd);
  const tokenId = `kgt_${sha256Hex(`${action}|${tier}|${band}|${consensusHash}|${issuedAtIso}`).slice(0, 32)}`;
  return {
    tokenId,
    riskTier: tier,
    policyAction: action,
    amountBand: band,
    issuedAtIso,
    messageKey: action === 'COERCION_SHIELD_LOCK' ? 'caregiver.message.lock' : 'caregiver.message.hold',
  };
}

/** Pure arbitration rules (exported for tests and the UI "why" panel). */
export function arbitrate(duress: DuressAnalysis, ctx: ScamContextAnalysis, tx: number): { action: PolicyAction; rule: string } {
  const motor = duress.duressProbability;
  const c = ctx.contextRiskScore / 100;
  const acute = duress.motorVerdict === 'ACUTE_DURESS' || motor >= ACUTE_PROBABILITY;
  const techTakeover = ctx.vectors.remoteAccess >= 0.5 || ctx.vectors.credentialHarvest >= 0.5;
  if (c >= 0.65 && techTakeover && (acute || tx >= 0.6)) return { action: 'COERCION_SHIELD_LOCK', rule: 'rule.lock.scriptedTakeover' };
  if (acute && tx >= 0.4) return { action: 'SILENT_GUARDIAN_HOLD', rule: ctx.contextRiskScore === 0 ? 'rule.hold.silentMotor' : 'rule.hold.motorPlusTransfer' };
  if (c >= 0.65 && tx >= 0.4) return { action: 'SILENT_GUARDIAN_HOLD', rule: 'rule.hold.contextPlusTransfer' };
  if (acute && c >= 0.35) return { action: 'SILENT_GUARDIAN_HOLD', rule: 'rule.hold.motorPlusContext' };
  if (acute) return { action: 'STEP_UP_GROUNDING', rule: 'rule.stepUp.motorLowValue' };
  if (duress.motorVerdict === 'COACHING_HESITATION') return { action: 'STEP_UP_GROUNDING', rule: 'rule.stepUp.coachingPauses' };
  if (c >= 0.35) return { action: 'STEP_UP_GROUNDING', rule: 'rule.stepUp.context' };
  if (tx >= 0.7) return { action: 'STEP_UP_GROUNDING', rule: 'rule.stepUp.transferShape' };
  return { action: 'ALLOW', rule: 'rule.allow' };
}

export function runSwarmEvaluation(input: SwarmInput): SwarmResult {
  const t0 = now();
  const issuedAtIso = input.nowIso ?? new Date().toISOString();
  const transcript: SwarmMessage[] = [];
  let provisional: PolicyAction = 'ALLOW';
  const post = (
    from: SwarmAgentId,
    to: SwarmAgentId | 'ALL',
    phase: SwarmPhase,
    latencyMs: number,
    claim: string,
    confidence: number,
    evidence: string[],
    next?: PolicyAction,
    claimParams?: Record<string, string | number>,
  ) => {
    const msg: SwarmMessage = {
      id: `msg-${transcript.length + 1}`,
      seq: transcript.length + 1,
      from,
      to,
      phase,
      latencyMs: r3(latencyMs),
      claim,
      confidence: r3(confidence),
      evidence,
    };
    if (claimParams) msg.claimParams = claimParams;
    if (next && next !== provisional) {
      msg.verdictShift = `${provisional} → ${next}`;
      provisional = next;
    }
    transcript.push(msg);
  };

  // 1 ─ KineSense
  let ts = now();
  const metrics = input.metrics ?? computeSpectralMetrics(input.samples ?? []);
  const duress = evaluateMotorDuress(metrics, input.baseline);
  const b = input.baseline;
  const rawAlarm = duress.legacyPopulationProbability >= 0.5;
  const ksClaim =
    duress.motorVerdict === 'ACUTE_DURESS'
      ? 'swarm.kinesense.acute'
      : duress.motorVerdict === 'COACHING_HESITATION'
        ? 'swarm.kinesense.coaching'
        : duress.motorVerdict === 'CHRONIC_BASELINE_SAFE'
          ? 'swarm.kinesense.chronic'
          : 'swarm.kinesense.calm';
  post(
    'KineSense',
    'ALL',
    'SENSE',
    now() - ts,
    ksClaim,
    duress.motorVerdict === 'CALM' || duress.motorVerdict === 'CHRONIC_BASELINE_SAFE' ? 1 - duress.duressProbability : duress.duressProbability,
    [
      `duress_p=${duress.duressProbability.toFixed(3)} z=${duress.duressZScore.toFixed(2)} baseline=${b.id}`,
      `tremor_peak=${metrics.tremorPeakHz.toFixed(2)}Hz chronic=${b.chronicTremorHz ?? 'none'}`,
      `band 4-6Hz=${pct(metrics.parkinsonBand4to6Hz)} 9-14Hz=${pct(metrics.adrenergicBand9to14Hz)} (baseline ${pct(b.adrenergicBand.mean)}±${pct(b.adrenergicBand.std)})`,
      `log_jerk=${metrics.logJerkIndex.toFixed(2)} (baseline ${b.logJerk.mean.toFixed(2)}±${b.logJerk.std.toFixed(2)}) pauses=${metrics.hesitationPauses}`,
      `population_model_p=${duress.legacyPopulationProbability.toFixed(3)}${rawAlarm ? ' RAW_TREMOR_ALARM' : ''}`,
    ],
    duress.motorVerdict === 'ACUTE_DURESS' || duress.motorVerdict === 'COACHING_HESITATION' || rawAlarm ? 'STEP_UP_GROUNDING' : 'ALLOW',
    { probability: duress.duressProbability, verdict: duress.motorVerdict },
  );

  // 2 ─ LexGuard
  ts = now();
  const ctx = analyzeScamContext(input.transfer.callOrChatTranscript);
  const txRisk = scoreTransferRisk(input.transfer);
  const lgClaim =
    ctx.summary === 'silent' ? 'swarm.lexguard.silent' : ctx.contextRiskScore >= 65 ? 'swarm.lexguard.high' : ctx.contextRiskScore >= 35 ? 'swarm.lexguard.elevated' : 'swarm.lexguard.benign';
  const activeVectors = (Object.keys(ctx.vectors) as Array<keyof typeof ctx.vectors>).filter((k) => ctx.vectors[k] > 0);
  const lgNext = ctx.contextRiskScore >= 65 && SEVERITY[provisional] < SEVERITY.SILENT_GUARDIAN_HOLD ? 'SILENT_GUARDIAN_HOLD' : undefined;
  post(
    'LexGuard',
    'AegisArbiter',
    'CONTEXT',
    now() - ts,
    lgClaim,
    ctx.summary === 'silent' ? 0.5 : ctx.contextRiskScore === 0 ? 0.95 : Math.min(0.99, 0.5 + ctx.contextRiskScore / 200),
    [
      `context_risk=${ctx.contextRiskScore}/100 lang=${ctx.language}`,
      activeVectors.length ? `vectors: ${activeVectors.map((v) => `${v}=${ctx.vectors[v].toFixed(2)}`).join(' ')}` : 'vectors: none',
      ...ctx.matchedSpans.slice(0, 4).map((s) => `cue[${s.vector}] "${s.text}" w=${s.weight}`),
      `transfer_risk=${txRisk.risk.toFixed(2)} (${txRisk.evidence.join(', ')})`,
    ],
    lgNext,
    { score: ctx.contextRiskScore, transferRisk: txRisk.risk },
  );

  // 3 ─ EthosOT (equity review)
  ts = now();
  let ethosClaim: string;
  let ethosNext: PolicyAction | undefined;
  const ethosEvidence: string[] = [];
  if (duress.equityProtected) {
    ethosClaim = 'swarm.ethos.equityVeto';
    ethosEvidence.push(
      `population model would flag (p=${duress.legacyPopulationProbability.toFixed(3)}): tremor ${metrics.tremorPeakHz.toFixed(2)}Hz matches chronic ${b.chronicTremorHz ?? '-'}Hz signature`,
      `person-relative duress p=${duress.duressProbability.toFixed(3)} < 0.5 -> disability is not risk`,
    );
    if ((provisional as PolicyAction) === 'STEP_UP_GROUNDING' && ctx.contextRiskScore < 35) ethosNext = 'ALLOW';
  } else if (duress.motorVerdict === 'ACUTE_DURESS' && b.condition !== 'neurotypical') {
    ethosClaim = 'swarm.ethos.duressOverridesChronic';
    ethosEvidence.push(`baseline=${b.condition}: acute 9–14 Hz burst and coaching pauses exceed the chronic envelope; equity never masks coercion`);
  } else if (duress.chronicBaselineMatch) {
    ethosClaim = 'swarm.ethos.chronicConfirmed';
    ethosEvidence.push(`chronic signature confirmed for ${b.condition}; no population-norm alarm to override`);
  } else {
    ethosClaim = 'swarm.ethos.noEquityConcern';
    ethosEvidence.push(`baseline=${b.condition}; no chronic-signature conflict`);
  }
  const plan0 = otPlanFor(provisional, duress);
  ethosEvidence.push(`calm_mode=${plan0.calmModeRecommended} steps=${plan0.groundingSteps.length}`);
  post('EthosOT', 'AegisArbiter', 'EQUITY_REVIEW', now() - ts, ethosClaim, duress.equityProtected ? 0.97 : 0.9, ethosEvidence, ethosNext);

  // 4 ─ AegisArbiter
  ts = now();
  const { action, rule } = arbitrate(duress, ctx, txRisk.risk);
  const riskScore = fuseRisk(duress.duressProbability, ctx.contextRiskScore / 100, txRisk.risk);
  const aegisClaim =
    rule === 'rule.hold.silentMotor'
      ? 'swarm.aegis.silentMotorEscalation'
      : { ALLOW: 'swarm.aegis.allow', STEP_UP_GROUNDING: 'swarm.aegis.stepUp', SILENT_GUARDIAN_HOLD: 'swarm.aegis.hold', COERCION_SHIELD_LOCK: 'swarm.aegis.lock' }[action];
  const disagreements: string[] = [];
  if (rawAlarm && duress.equityProtected) disagreements.push('disagreement: KineSense raw tremor alarm vs EthosOT chronic match → EthosOT veto upheld');
  if (ctx.contextRiskScore === 0 && duress.motorVerdict === 'ACUTE_DURESS') disagreements.push('disagreement: LexGuard sees no scam text vs KineSense acute duress → motor evidence prevails on transfer shape');
  if (ctx.contextRiskScore >= 65 && duress.motorVerdict !== 'ACUTE_DURESS') disagreements.push('disagreement: LexGuard high context vs calm motor → context + transfer shape decide');
  post(
    'AegisArbiter',
    'ALL',
    'ARBITRATION',
    now() - ts,
    aegisClaim,
    action === 'ALLOW' ? 1 - riskScore / 100 : Math.max(0.6, riskScore / 100),
    [`rule=${rule}`, `fused_risk=${riskScore} (motor ${duress.duressProbability.toFixed(2)}, context ${(ctx.contextRiskScore / 100).toFixed(2)}, transfer ${txRisk.risk.toFixed(2)})`, ...disagreements],
    action,
    { riskScore, action },
  );

  // 5 ─ Attest (consensus hash over the agents' claims, no inputs)
  ts = now();
  const consensusMaterial = transcript.map((m) => ({ from: m.from, phase: m.phase, claim: m.claim, confidence: m.confidence, verdictShift: m.verdictShift ?? null }));
  const agentConsensusHash = sha256Hex(canonicalJson({ action, riskScore, consensus: consensusMaterial }));
  const regulatoryTags = regulatoryTagsFor(action, duress.equityProtected);
  const otDeescalationPlan = otPlanFor(action, duress);
  const caregiverRiskToken =
    action === 'SILENT_GUARDIAN_HOLD' || action === 'COERCION_SHIELD_LOCK'
      ? makeGuardianToken(action, riskScore, input.transfer.amountUsd, agentConsensusHash, issuedAtIso)
      : undefined;
  post('AegisArbiter', 'ALL', 'ATTEST', now() - ts, 'swarm.aegis.attest', 1, [
    `consensus_sha256=${agentConsensusHash.slice(0, 16)}…`,
    `http=${HTTP_STATUS[action]} tags=${regulatoryTags.length}`,
    caregiverRiskToken ? `guardian_token=${caregiverRiskToken.tokenId} tier=${caregiverRiskToken.riskTier}` : 'guardian_token=none',
  ]);

  return {
    action,
    httpStatus: HTTP_STATUS[action],
    riskScore,
    equityOverrideApplied: duress.equityProtected,
    regulatoryTags,
    otDeescalationPlan,
    swarmTranscript: transcript,
    totalLatencyMs: r3(now() - t0),
    caregiverRiskToken,
    duress,
    context: ctx,
    agentConsensusHash,
    arbitrationRule: rule,
    metrics,
    transferRisk: txRisk.risk,
  };
}
