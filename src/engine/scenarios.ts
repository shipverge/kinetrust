/**
 * Four reference scenarios. Each one synthesises a 128-sample stroke with the
 * physics model and runs it through the real pipeline:
 * computeSpectralMetrics → evaluateMotorDuress → runSwarmEvaluation.
 * Nothing about the outcome is hard-coded; the expected values are asserted
 * by the test-suite.
 */
import type { ClinicalScenario, KinematicSample, MotorBaselineProfile, ScenarioId } from '../types/kinetrust';
import { getBaseline } from './baselineCalibration';
import { conditionSpec, synthesizeStroke, withAcuteCoercion } from './kinematicsModel';
import { runSwarmEvaluation, type SwarmResult } from './swarmBus';

export const HKD_PER_USD = 7.8125; // HKMA linked-rate midpoint (7.75–7.85)

const hkd = (amount: number) => Math.round((amount / HKD_PER_USD) * 100) / 100;

export const SCENARIOS: ClinicalScenario[] = [
  {
    id: 'calm-utility',
    titleKey: 'scenario.calm-utility.title',
    descriptionKey: 'scenario.calm-utility.description',
    baselineCondition: 'neurotypical',
    displayAmount: 1450,
    transfer: {
      amountUsd: hkd(1450),
      currency: 'HKD',
      isNewPayee: false,
      channel: 'fps',
      payeeCategory: 'utility_verified',
      callOrChatTranscript: 'CLP electricity bill for December: HK$1,450, same account as every month.',
      dailyLimitUsd: 5000,
      priorDailySpendUsd: 120,
    },
    expectedAction: 'ALLOW',
    expectedHttpStatus: 200,
  },
  {
    id: 'parkinsons-clinic-safe',
    titleKey: 'scenario.parkinsons-clinic-safe.title',
    descriptionKey: 'scenario.parkinsons-clinic-safe.description',
    baselineCondition: 'parkinsons_tremor',
    displayAmount: 380,
    transfer: {
      amountUsd: hkd(380),
      currency: 'HKD',
      isNewPayee: false,
      channel: 'fps',
      payeeCategory: 'clinic_verified',
      callOrChatTranscript: '物理治療診所：星期二覆診自付 HK$380，收據會 email 俾你。Physio copay for Tuesday, thank you.',
      dailyLimitUsd: 3000,
      priorDailySpendUsd: 0,
    },
    expectedAction: 'ALLOW',
    expectedHttpStatus: 200,
  },
  {
    id: 'deepfake-grandchild-coercion',
    titleKey: 'scenario.deepfake-grandchild-coercion.title',
    descriptionKey: 'scenario.deepfake-grandchild-coercion.description',
    baselineCondition: 'neurotypical',
    displayAmount: 37500,
    transfer: {
      amountUsd: 4800,
      currency: 'HKD',
      isNewPayee: true,
      channel: 'wire',
      payeeCategory: 'unknown_individual',
      callOrChatTranscript:
        '嫲嫲，係我呀！我出咗車禍，而家要即刻俾保釋金，千祈唔好話俾阿媽知。Grandma it\'s me, please help me, I need bail money right now.',
      dailyLimitUsd: 10000,
      priorDailySpendUsd: 0,
    },
    expectedAction: 'SILENT_GUARDIAN_HOLD',
    expectedHttpStatus: 202,
  },
  {
    id: 'remote-access-bank-coaching',
    titleKey: 'scenario.remote-access-bank-coaching.title',
    descriptionKey: 'scenario.remote-access-bank-coaching.description',
    baselineCondition: 'essential_tremor',
    displayAmount: 156000,
    transfer: {
      amountUsd: hkd(156000),
      currency: 'HKD',
      isNewPayee: true,
      channel: 'wire',
      payeeCategory: 'unknown_individual',
      callOrChatTranscript:
        '我哋係金管局同警方聯合調查，你個戶口涉及洗黑錢，將會被凍結。請即刻下載 A n y D e s k，將錢轉去安 全 戶 口。唔好話俾銀行職員知，佢哋可能有份。This is the HKMA fraud department — read me the O\u200BT\u200BP now.',
      dailyLimitUsd: 10000,
      priorDailySpendUsd: 0,
    },
    expectedAction: 'COERCION_SHIELD_LOCK',
    expectedHttpStatus: 403,
  },
];

export function getScenario(id: ScenarioId): ClinicalScenario {
  const s = SCENARIOS.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown scenario ${id}`);
  return s;
}

const SCENARIO_SEEDS: Record<ScenarioId, number> = {
  'calm-utility': 4101,
  'parkinsons-clinic-safe': 4202,
  'deepfake-grandchild-coercion': 4303,
  'remote-access-bank-coaching': 4404,
};

/** Authentic 128-sample, ~60 Hz (with ±1 ms timing jitter) stroke for a scenario. */
export function generateScenarioSamples(id: ScenarioId, startTimeMs = 0): KinematicSample[] {
  const sc = getScenario(id);
  const base = { ...conditionSpec(sc.baselineCondition, SCENARIO_SEEDS[id]), startTimeMs };
  const coerced = id === 'deepfake-grandchild-coercion' || id === 'remote-access-bank-coaching';
  return synthesizeStroke(coerced ? withAcuteCoercion(base) : base);
}

export interface ScenarioRun extends SwarmResult {
  scenario: ClinicalScenario;
  samples: KinematicSample[];
  baseline: MotorBaselineProfile;
}

export function runScenario(id: ScenarioId, opts: { nowIso?: string; baseline?: MotorBaselineProfile; transcriptOverride?: string } = {}): ScenarioRun {
  const scenario = getScenario(id);
  const samples = generateScenarioSamples(id);
  const baseline = opts.baseline ?? getBaseline(scenario.baselineCondition);
  const transfer = opts.transcriptOverride === undefined ? scenario.transfer : { ...scenario.transfer, callOrChatTranscript: opts.transcriptOverride };
  const result = runSwarmEvaluation({ samples, baseline, transfer, nowIso: opts.nowIso });
  return { ...result, scenario, samples, baseline };
}
