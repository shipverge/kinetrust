/**
 * Off-device projection of a PolicyDecision. The in-memory decision keeps
 * transcript-derived fields (normalised text, matched cue spans, agent evidence,
 * raw trajectories) for the on-device explanation UI. Anything that leaves the
 * device — webhook payloads, SDK snippets, logs, copy-to-clipboard — must go
 * through `toWebhookDecision()`, which keeps only scores, keys and hashes and
 * then runs the Zero-PII scanner.
 */
import type {
  MotorVerdict,
  OtDeescalationPlan,
  PolicyAction,
  PolicyDecision,
  PolicyHttpStatus,
  ScamVectorScores,
  SwarmAgentId,
  SwarmPhase,
  ZeroPiiGuardianToken,
} from '../types/kinetrust';
import { findPiiViolations, ZeroPiiViolationError } from './cryptoAttestation';

export interface WebhookDecision {
  schema: 'kinetrust.decision.v1';
  action: PolicyAction;
  httpStatus: PolicyHttpStatus;
  riskScore: number;
  equityOverrideApplied: boolean;
  arbitrationRule: string;
  regulatoryTags: string[];
  agentConsensusHash: string;
  totalLatencyMs: number;
  motor: {
    verdict: MotorVerdict;
    duressProbability: number;
    duressZScore: number;
    chronicBaselineMatch: boolean;
    equityProtected: boolean;
    legacyPopulationProbability: number;
    drivers: string[];
  };
  context: {
    contextRiskScore: number;
    vectors: ScamVectorScores;
    language: 'en' | 'zh-HK' | 'mixed';
    summary: string;
    cueCount: number;
  };
  swarm: Array<{
    seq: number;
    from: SwarmAgentId;
    to: SwarmAgentId | 'ALL';
    phase: SwarmPhase;
    claim: string;
    confidence: number;
    latencyMs: number;
    verdictShift?: string;
  }>;
  otDeescalationPlan: OtDeescalationPlan;
  caregiverRiskToken?: ZeroPiiGuardianToken;
}

export function toWebhookDecision(d: PolicyDecision): WebhookDecision {
  const out: WebhookDecision = {
    schema: 'kinetrust.decision.v1',
    action: d.action,
    httpStatus: d.httpStatus,
    riskScore: d.riskScore,
    equityOverrideApplied: d.equityOverrideApplied,
    arbitrationRule: d.arbitrationRule,
    regulatoryTags: [...d.regulatoryTags],
    agentConsensusHash: d.agentConsensusHash,
    totalLatencyMs: d.totalLatencyMs,
    motor: {
      verdict: d.duress.motorVerdict,
      duressProbability: d.duress.duressProbability,
      duressZScore: d.duress.duressZScore,
      chronicBaselineMatch: d.duress.chronicBaselineMatch,
      equityProtected: d.duress.equityProtected,
      legacyPopulationProbability: d.duress.legacyPopulationProbability,
      drivers: [...d.duress.drivers],
    },
    context: {
      contextRiskScore: d.context.contextRiskScore,
      vectors: { ...d.context.vectors },
      language: d.context.language,
      summary: d.context.summary,
      cueCount: d.context.matchedSpans.length,
    },
    swarm: d.swarmTranscript.map((m) => {
      const row: WebhookDecision['swarm'][number] = {
        seq: m.seq,
        from: m.from,
        to: m.to,
        phase: m.phase,
        claim: m.claim,
        confidence: m.confidence,
        latencyMs: m.latencyMs,
      };
      if (m.verdictShift) row.verdictShift = m.verdictShift;
      return row;
    }),
    otDeescalationPlan: { ...d.otDeescalationPlan, groundingSteps: [...d.otDeescalationPlan.groundingSteps] },
  };
  if (d.caregiverRiskToken) out.caregiverRiskToken = { ...d.caregiverRiskToken };
  const violations = findPiiViolations(out, '$', new Set(['$.agentConsensusHash', '$.caregiverRiskToken.tokenId', '$.caregiverRiskToken.issuedAtIso']));
  if (violations.length) throw new ZeroPiiViolationError(violations);
  return out;
}
