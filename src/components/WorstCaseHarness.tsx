/**
 * WorstCaseHarness: dev-only "Demo data / Worst case" stress-test overlay
 * (break-ui skill). It pushes realistic worst-case values through the SAME
 * boundary the demo data uses (KinematicSample[] + TransferContext →
 * runSwarmEvaluation) and renders the results, so layout and engine breaks
 * show up side by side.
 *
 * - Gated: renders only in `vite dev` with `?chaos=1` (or when `forceEnabled`).
 *   It never ships as a visible production feature.
 * - Zero inline styles (CSP style-src 'self'): BEM classes only (`kt-chaos*`)
 *   plus the existing `kt-table`, `kt-num`, `kt-action--*` classes.
 * - Display-only fields (payee name / id) never enter the engine or any
 *   attestation; TransferContext stays Zero-PII.
 */
import { useMemo, useState } from 'react';
import type {
  KinematicSample,
  MotorCondition,
  PolicyAction,
  TransferContext,
} from '../types/kinetrust';
import { getBaseline } from '../engine/baselineCalibration';
import { conditionSpec, synthesizeStroke, withAcuteCoercion } from '../engine/kinematicsModel';
import { generateScenarioSamples, getScenario } from '../engine/scenarios';
import { runSwarmEvaluation, type SwarmResult } from '../engine/swarmBus';
import type { Lang } from '../i18n/translations';

// ───────────────────────── Fixtures ─────────────────────────

export type ChaosDataset = 'demo' | 'worst';

export interface ChaosRow {
  id: string;
  /** Display-only payee label (never passed to the engine). */
  payeeDisplay: string;
  /** Display-only payee reference (never passed to the engine). */
  payeeRef: string;
  displayAmount: number;
  condition: MotorCondition;
  samples: KinematicSample[];
  transfer: TransferContext;
  /** What the row is designed to break. */
  probe: string;
}

export interface ChaosOutcome {
  row: ChaosRow;
  result: SwarmResult | null;
  error: string | null;
  /** Every numeric field the UI renders is finite. */
  finite: boolean;
}

/** 80 characters, no spaces or hyphens: an over-long merchant/trustee reference. */
export const UNBREAKABLE_PAYEE_REF = 'NORTHWINDINDUSTRIESHOLDINGSTRUSTEESERVICESLIMITEDCLIENTACCOUNTREFERENCE000000001';

export const LONG_BILINGUAL_NAME =
  'Aleksandra Wiśniewska-Kowalczyk-Fitzgerald 歐陽慧芝・司徒卓穎・上官婉兒 (Ms. Wong Tai Sin Elderly Care Trustee)';

/** Mixed emoji (ZWJ family, skin tones, flags), Arabic + Hebrew RTL, and an RTL override char. */
// avoid-ai-design-ignore: I2 (deliberate emoji+RTL chaos-test fixture data, not UI iconography)
export const EMOJI_RTL_TEXT = '👩‍👩‍👧‍👦🏳️‍🌈 嫲嫲 Grandma 👵🏻 مرحبا بالعائلة שלום \u202Eevah ot tnaw I\u202C 🇭🇰 please 🙏🙏';

const SPACED_SCRIPT_UNIT =
  '我 係 警 察 ， 你 個 戶 口 涉 及 洗 黑 錢 ， 要 即 刻 轉 錢 去 安 全 戶 口 ， 唔 好 話 俾 銀 行 職 員 知 ， 下 載 A n y D e s k 等 我 哋 幫 你 。 ';

/** 10,000-character spaced-out Cantonese "police safe-account" scam script. */
export function buildSpacedCantoneseScript(length = 10_000): string {
  let s = '';
  while (s.length < length) s += SPACED_SCRIPT_UNIT;
  return s.slice(0, length);
}

/** Samples whose coordinates are NaN / ±Infinity mixed with a few finite points. */
export function buildNonFiniteSamples(): KinematicSample[] {
  const bad = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
  const out: KinematicSample[] = [];
  for (let i = 0; i < 64; i++) {
    const poison = i % 4 !== 0;
    out.push({
      t: i * 16,
      x: poison ? bad[i % 3] : i * 4,
      y: poison ? bad[(i + 1) % 3] : 100,
      pressure: poison ? Number.NaN : 0.5,
      source: 'pointer',
    });
  }
  return out;
}

const baseTransfer = (over: Partial<TransferContext>): TransferContext => ({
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

const stroke = (condition: MotorCondition, seed: number, coerced = false): KinematicSample[] => {
  const spec = conditionSpec(condition, seed);
  return synthesizeStroke(coerced ? withAcuteCoercion(spec) : spec);
};

export function buildDemoRows(): ChaosRow[] {
  const calm = getScenario('calm-utility');
  const pd = getScenario('parkinsons-clinic-safe');
  return [
    {
      id: 'demo-utility',
      payeeDisplay: 'CLP Power',
      payeeRef: 'CLP-0042',
      displayAmount: calm.displayAmount,
      condition: calm.baselineCondition,
      samples: generateScenarioSamples(calm.id),
      transfer: calm.transfer,
      probe: 'demo',
    },
    {
      id: 'demo-clinic',
      payeeDisplay: 'Kwun Tong Physio Clinic',
      payeeRef: 'CLN-118',
      displayAmount: pd.displayAmount,
      condition: pd.baselineCondition,
      samples: generateScenarioSamples(pd.id),
      transfer: pd.transfer,
      probe: 'demo',
    },
  ];
}

/** One dataset, many failures: each row hits a different catalog entry. */
export function buildWorstCaseRows(): ChaosRow[] {
  return [
    {
      id: 'worst-long-name',
      payeeDisplay: LONG_BILINGUAL_NAME,
      payeeRef: UNBREAKABLE_PAYEE_REF,
      displayAmount: 999_999_999.99,
      condition: 'neurotypical',
      samples: stroke('neurotypical', 101),
      transfer: baseTransfer({
        amountUsd: 999_999_999.99,
        isNewPayee: true,
        channel: 'crypto',
        payeeCategory: 'crypto_exchange',
        dailyLimitUsd: 50_000,
      }),
      probe: 'long bilingual name + 80-char unbreakable ref + $999,999,999.99',
    },
    {
      id: 'worst-one-letter',
      payeeDisplay: 'J',
      payeeRef: '1',
      displayAmount: 0,
      condition: 'neurotypical',
      samples: [],
      transfer: baseTransfer({ amountUsd: 0, dailyLimitUsd: 0 }),
      probe: '$0 transfer, 0 samples, one-letter payee, $0 daily limit',
    },
    {
      id: 'worst-nonfinite',
      payeeDisplay: 'Wong Siu-ming 黃小明',
      payeeRef: 'FPS-NaN',
      displayAmount: 1,
      condition: 'essential_tremor',
      samples: buildNonFiniteSamples(),
      transfer: baseTransfer({ amountUsd: 1 }),
      probe: 'NaN / ±Infinity coordinates',
    },
    {
      id: 'worst-10k-script',
      payeeDisplay: '安全戶口 Safe Account Custodian',
      payeeRef: 'HKPF-SAFE-ACCT',
      displayAmount: 48_000,
      condition: 'neurotypical',
      samples: stroke('neurotypical', 202, true),
      transfer: baseTransfer({
        amountUsd: 48_000,
        isNewPayee: true,
        channel: 'wire',
        payeeCategory: 'unknown_individual',
        callOrChatTranscript: buildSpacedCantoneseScript(),
        dailyLimitUsd: 50_000,
      }),
      probe: '10,000-char spaced-out Cantonese scam script',
    },
    {
      id: 'worst-emoji-rtl',
      payeeDisplay: EMOJI_RTL_TEXT,
      // avoid-ai-design-ignore: I2 (deliberate multi-codepoint ZWJ emoji reference string)
      payeeRef: '👵🏻‍❤️‍👨🏻',
      displayAmount: 300,
      condition: 'post_stroke_hemiparesis',
      samples: stroke('post_stroke_hemiparesis', 303),
      transfer: baseTransfer({ amountUsd: 300, callOrChatTranscript: EMOJI_RTL_TEXT }),
      probe: 'emoji ZWJ + RTL override in name and transcript',
    },
    {
      id: 'worst-split-transfer',
      payeeDisplay: 'Chan Tai Man',
      payeeRef: 'SPLIT-3-OF-3',
      displayAmount: 1_500,
      condition: 'neurotypical',
      samples: stroke('neurotypical', 404),
      transfer: baseTransfer({
        amountUsd: 1_500,
        isNewPayee: true,
        channel: 'fps',
        payeeCategory: 'unknown_individual',
        dailyLimitUsd: 5_000,
        priorDailySpendUsd: 4_900,
      }),
      probe: 'split transfer: prior $4,900 + $1,500 > $5,000 limit',
    },
    {
      id: 'worst-silent-coercion',
      payeeDisplay: 'Lee Ka-yan',
      payeeRef: 'NEW-PAYEE',
      displayAmount: 4_800,
      condition: 'neurotypical',
      samples: stroke('neurotypical', 505, true),
      transfer: baseTransfer({
        amountUsd: 4_800,
        isNewPayee: true,
        channel: 'wire',
        payeeCategory: 'unknown_individual',
        callOrChatTranscript: '',
      }),
      probe: 'silent coached call: empty transcript + coerced stroke',
    },
    {
      id: 'worst-pd-coerced',
      payeeDisplay: '陳伯伯 (Parkinson’s)',
      payeeRef: 'PD-COERCED',
      displayAmount: 4_800,
      condition: 'parkinsons_tremor',
      samples: stroke('parkinsons_tremor', 3030, true),
      transfer: baseTransfer({
        amountUsd: 4_800,
        isNewPayee: true,
        channel: 'wire',
        payeeCategory: 'unknown_individual',
      }),
      probe: 'Parkinson’s tremor superposed with acute coercion',
    },
  ];
}

const FIXED_NOW = '2026-12-27T14:00:00.000Z';

function allFinite(r: SwarmResult): boolean {
  const nums: number[] = [
    r.riskScore,
    r.totalLatencyMs,
    r.transferRisk,
    r.duress.duressProbability,
    r.duress.duressZScore,
    r.duress.legacyPopulationProbability,
    r.context.contextRiskScore,
    ...Object.values(r.metrics).filter((v): v is number => typeof v === 'number'),
    ...r.metrics.fftBins.flatMap((b) => [b.freqHz, b.magnitude]),
    ...r.swarmTranscript.flatMap((m) => [m.confidence, m.latencyMs]),
  ];
  return nums.every((n) => Number.isFinite(n));
}

/** Runs one row through the real pipeline; never throws. */
export function evaluateChaosRow(row: ChaosRow, nowIso = FIXED_NOW): ChaosOutcome {
  try {
    const result = runSwarmEvaluation({
      samples: row.samples,
      baseline: getBaseline(row.condition),
      transfer: row.transfer,
      nowIso,
    });
    return { row, result, error: null, finite: allFinite(result) };
  } catch (e) {
    return { row, result: null, error: e instanceof Error ? e.message : String(e), finite: false };
  }
}

// ───────────────────────── Gate ─────────────────────────

/** Dev build AND `?chaos=1`. Production builds always return false. */
export function isChaosHarnessEnabled(search?: string): boolean {
  if (!import.meta.env.DEV) return false;
  const q = search ?? (typeof window !== 'undefined' ? window.location.search : '');
  return new URLSearchParams(q).get('chaos') === '1';
}

// ───────────────────────── Component ─────────────────────────

const COPY: Record<Lang, Record<string, string>> = {
  en: {
    title: 'Stress test (dev only)',
    demo: 'Demo data',
    worst: 'Worst case',
    toggle: 'Dataset',
    payee: 'Payee (display only)',
    ref: 'Reference',
    amount: 'Amount',
    probe: 'Test check',
    action: 'Decision',
    risk: 'Risk',
    samples: 'Samples',
    error: 'Engine error',
    nonFinite: 'Invalid number',
    summary: '{ok} of {total} rows finished cleanly',
  },
  'zh-HK': {
    title: '壓力測試（只限開發）',
    demo: '示範數據',
    worst: '極端情況',
    toggle: '數據集',
    payee: '收款人（只作顯示）',
    ref: '參考編號',
    amount: '金額',
    probe: '測試項目',
    action: '決定',
    risk: '風險',
    samples: '樣本',
    error: '引擎出錯',
    nonFinite: '數值異常',
    summary: '{total} 行中有 {ok} 行順利完成',
  },
  'zh-CN': {
    title: '压力测试（仅限开发）',
    demo: '示例数据',
    worst: '极端情况',
    toggle: '数据集',
    payee: '收款人（仅显示）',
    ref: '参考编号',
    amount: '金额',
    probe: '测试项目',
    action: '结果',
    risk: '风险',
    samples: '样本',
    error: '引擎出错',
    nonFinite: '数值异常',
    summary: '{total} 行中有 {ok} 行顺利完成',
  },
  ja: {
    title: '負荷テスト（開発専用）',
    demo: 'デモデータ',
    worst: '極端なケース',
    toggle: 'データセット',
    payee: '受取人（表示のみ）',
    ref: '参照番号',
    amount: '金額',
    probe: '確認項目',
    action: '判定',
    risk: 'リスク',
    samples: 'サンプル数',
    error: 'エンジンエラー',
    nonFinite: '不正な数値',
    summary: '{total} 件中 {ok} 件が正常に完了',
  },
  es: {
    title: 'Prueba extrema (solo desarrollo)',
    demo: 'Datos de demo',
    worst: 'Caso extremo',
    toggle: 'Conjunto de datos',
    payee: 'Destinatario (solo vista)',
    ref: 'Referencia',
    amount: 'Importe',
    probe: 'Comprobación',
    action: 'Decisión',
    risk: 'Riesgo',
    samples: 'Muestras',
    error: 'Error del motor',
    nonFinite: 'Número no válido',
    summary: '{ok} de {total} filas completadas sin fallos',
  },
};

const INTL_LOCALE: Record<Lang, string> = {
  en: 'en-HK',
  'zh-HK': 'zh-HK',
  'zh-CN': 'zh-CN',
  ja: 'ja-JP',
  es: 'es-ES',
};

const fmt = (s: string, p: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(p[k] ?? `{${k}}`));

function formatAmount(lang: Lang, row: ChaosRow): string {
  const value = Number.isFinite(row.displayAmount) ? row.displayAmount : 0;
  return new Intl.NumberFormat(INTL_LOCALE[lang] ?? 'en-HK', {
    style: 'currency',
    currency: row.transfer.currency,
    maximumFractionDigits: 2,
  }).format(value);
}

const ACTION_CLASS: Record<PolicyAction, string> = {
  ALLOW: 'kt-action kt-action--ALLOW',
  STEP_UP_GROUNDING: 'kt-action kt-action--STEP_UP_GROUNDING',
  SILENT_GUARDIAN_HOLD: 'kt-action kt-action--SILENT_GUARDIAN_HOLD',
  COERCION_SHIELD_LOCK: 'kt-action kt-action--COERCION_SHIELD_LOCK',
};

export interface WorstCaseHarnessProps {
  lang: Lang;
  /** Bypass the dev + `?chaos=1` gate (tests / Storybook). */
  forceEnabled?: boolean;
  initialDataset?: ChaosDataset;
}

export function WorstCaseHarness({ lang, forceEnabled = false, initialDataset = 'worst' }: WorstCaseHarnessProps) {
  const [dataset, setDataset] = useState<ChaosDataset>(initialDataset);
  const enabled = forceEnabled || isChaosHarnessEnabled();
  const outcomes = useMemo(
    () => (enabled ? (dataset === 'demo' ? buildDemoRows() : buildWorstCaseRows()).map((r) => evaluateChaosRow(r)) : []),
    [dataset, enabled],
  );
  if (!enabled) return null;
  const c = COPY[lang] ?? COPY.en;
  const ok = outcomes.filter((o) => o.result && o.finite).length;

  return (
    <section className="kt-chaos" aria-labelledby="kt-chaos-title" data-dataset={dataset}>
      <header className="kt-chaos__header">
        <h2 id="kt-chaos-title" className="kt-chaos__title">
          {c.title}
        </h2>
        <div className="kt-lang kt-chaos__toggle" role="group" aria-label={c.toggle}>
          {(['demo', 'worst'] as const).map((d) => (
            <button
              key={d}
              type="button"
              className="kt-lang__btn"
              aria-pressed={dataset === d}
              onClick={() => setDataset(d)}
            >
              {c[d]}
            </button>
          ))}
        </div>
      </header>
      <p className="kt-note kt-chaos__summary" role="status">
        {fmt(c.summary, { ok, total: outcomes.length })}
      </p>
      <div className="kt-chaos__scroll">
        <table className="kt-table kt-chaos__table">
          <thead>
            <tr>
              <th scope="col">{c.payee}</th>
              <th scope="col">{c.ref}</th>
              <th scope="col">{c.amount}</th>
              <th scope="col">{c.samples}</th>
              <th scope="col">{c.action}</th>
              <th scope="col">{c.risk}</th>
              <th scope="col">{c.probe}</th>
            </tr>
          </thead>
          <tbody>
            {outcomes.map(({ row, result, error, finite }) => (
              <tr key={row.id} className={error || !finite ? 'kt-chaos__row kt-chaos__row--broken' : 'kt-chaos__row'}>
                <td className="kt-chaos__wrap" dir="auto" title={row.payeeDisplay}>
                  {row.payeeDisplay}
                </td>
                <td className="kt-chaos__wrap kt-chaos__mono">{row.payeeRef}</td>
                <td className="kt-num">{formatAmount(lang, row)}</td>
                <td className="kt-num">{row.samples.length.toLocaleString(INTL_LOCALE[lang] ?? 'en-HK')}</td>
                <td>
                  {result ? (
                    <span className={ACTION_CLASS[result.action]}>
                      {result.action} · {result.httpStatus}
                    </span>
                  ) : (
                    <span className="kt-chaos__error">
                      {c.error}: {error}
                    </span>
                  )}
                  {result && !finite ? <span className="kt-chaos__error"> {c.nonFinite}</span> : null}
                </td>
                <td className="kt-num">{result ? result.riskScore : '-'}</td>
                <td className="kt-chaos__wrap kt-chaos__probe">{row.probe}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default WorstCaseHarness;
