/**
 * Zero-PII training-data export as prompt / completion / metadata JSONL
 * (the shape used by Adaption Labs' Adaptive Data tooling and most
 * supervised fine-tuning pipelines). Only derived features leave the
 * decision object: no transcript text, no trajectories, no exact amounts.
 */
import type { PolicyDecision, TransferContext } from '../types/kinetrust';
import { findPiiViolations, ZeroPiiViolationError } from './cryptoAttestation';
import { canonicalJson, sha256Hex } from './hash';
import { amountBand } from './swarmBus';

export interface AdaptionRecord {
  prompt: string;
  completion: string;
  metadata: {
    schema: 'kinetrust.adaption.v1';
    scenarioId: string | null;
    language: 'en' | 'zh-HK' | 'mixed';
    motorVerdict: string;
    equityProtected: boolean;
    regulatoryTags: string[];
    agentConsensusHash: string;
  };
}

export interface AdaptionExportItem {
  decision: PolicyDecision;
  transfer: Pick<TransferContext, 'amountUsd' | 'channel' | 'payeeCategory' | 'isNewPayee'>;
  scenarioId?: string;
}

const SCENARIO_IDS = new Set(['calm-utility', 'parkinsons-clinic-safe', 'deepfake-grandchild-coercion', 'remote-access-bank-coaching', 'live-pad']);

export function toAdaptionRecord(item: AdaptionExportItem): AdaptionRecord {
  const { decision: d, transfer: t } = item;
  if (item.scenarioId !== undefined && !SCENARIO_IDS.has(item.scenarioId)) {
    throw new ZeroPiiViolationError([`scenarioId must be a known scenario id (got free text)`]);
  }
  const vectors = Object.entries(d.context.vectors)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => `${k}=${v.toFixed(2)}`)
    .join(', ');
  const prompt = [
    'You are a payment-safety arbiter. Decide the policy action from on-device evidence only.',
    `Motor: verdict=${d.duress.motorVerdict}, duress_p=${d.duress.duressProbability.toFixed(3)}, chronic_match=${d.duress.chronicBaselineMatch}, drivers=[${d.duress.drivers.join(', ')}].`,
    `Context: risk=${d.context.contextRiskScore}/100, language=${d.context.language}, vectors=[${vectors || 'none'}].`,
    `Transfer: channel=${t.channel}, payee_category=${t.payeeCategory}, new_payee=${t.isNewPayee}, amount_band_usd=${amountBand(t.amountUsd)}.`,
  ].join('\n');
  const completion = canonicalJson({
    action: d.action,
    httpStatus: d.httpStatus,
    riskScore: d.riskScore,
    equityOverrideApplied: d.equityOverrideApplied,
    rule: d.arbitrationRule,
  });
  return {
    prompt,
    completion,
    metadata: {
      schema: 'kinetrust.adaption.v1',
      scenarioId: item.scenarioId ?? null,
      language: d.context.language,
      motorVerdict: d.duress.motorVerdict,
      equityProtected: d.equityOverrideApplied,
      regulatoryTags: [...d.regulatoryTags],
      agentConsensusHash: d.agentConsensusHash,
    },
  };
}

export interface AdaptionExport {
  jsonl: string;
  sha256: string;
  lineCount: number;
  fileName: string;
}

export function buildAdaptionJsonl(items: AdaptionExportItem[]): AdaptionExport {
  const records = items.map(toAdaptionRecord);
  const violations = records.flatMap((r, i) =>
    findPiiViolations(r, `$[${i}]`, new Set([`$[${i}].metadata.agentConsensusHash`])),
  );
  if (violations.length) throw new ZeroPiiViolationError(violations);
  const jsonl =
    records
      .map((r) => JSON.stringify(r).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'))
      .join('\n') + (records.length ? '\n' : '');
  const sha256 = sha256Hex(jsonl);
  return { jsonl, sha256, lineCount: records.length, fileName: `kinetrust-adaption-${sha256.slice(0, 12)}.jsonl` };
}
