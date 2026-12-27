import { useState } from 'react';
import { ChevronDown, ChevronRight, Compass, Minimize2 } from 'lucide-react';
import { t, type Lang } from '../i18n/translations';
import type { PolicyDecision, ScenarioId } from '../types/kinetrust';
import type { WorkspaceTab } from './TopBar';
import '../styles/shell.css';

export type JudgeTourStepId =
  | 'parkinsons-equity'
  | 'deepfake-shield'
  | 'swarm-dag'
  | 'ecdsa-tamper'
  | 'enterprise-roi';

export interface JudgeTourStepAction {
  stepId: JudgeTourStepId;
  targetTab: WorkspaceTab;
  scenarioId?: ScenarioId;
  focusTarget?: string;
}

export interface JudgeTourBannerProps {
  lang: Lang;
  activeTab: WorkspaceTab;
  activeScenarioId: ScenarioId | 'custom';
  decision: PolicyDecision;
  activeStepId?: JudgeTourStepId | null;
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  onSelectStep: (action: JudgeTourStepAction) => void;
}

interface TourStepDef {
  id: JudgeTourStepId;
  number: number;
  testId: string;
  targetTab: WorkspaceTab;
  scenarioId?: ScenarioId;
  focusTarget?: string;
  audience: Record<Lang, string>;
  title: Record<Lang, string>;
  proof: Record<Lang, string>;
}

const TOUR_STEPS: readonly TourStepDef[] = [
  {
    id: 'parkinsons-equity',
    number: 1,
    testId: 'tour-step-1',
    targetTab: 'workbench',
    scenarioId: 'parkinsons-clinic-safe',
    audience: {
      en: 'Citi, Barclays, PayPal',
      'zh-HK': 'Citi、Barclays、PayPal',
      'zh-CN': 'Citi、Barclays、PayPal',
      ja: 'Citi, Barclays, PayPal',
      es: 'Citi, Barclays, PayPal',
    },
    title: {
      en: "Parkinson's 5.2 Hz: no false blocks",
      'zh-HK': '柏金遜 5.2 Hz 零誤鎖',
      'zh-CN': '帕金森 5.2 Hz 零误锁',
      ja: 'パーキンソン 5.2 Hz 誤ブロックなし',
      es: 'Parkinson 5.2 Hz sin bloqueos falsos',
    },
    proof: {
      en: '95% old-system false alarm drops to 4% ALLOW',
      'zh-HK': '舊系統 95% 誤報降至 4% 放行',
      'zh-CN': '旧系统 95% 误报降至 4% 放行',
      ja: '従来 95% の誤警報が 4% で通過',
      es: 'Del 95% de falsa alarma al 4% de permiso',
    },
  },
  {
    id: 'deepfake-shield',
    number: 2,
    testId: 'tour-step-2',
    targetTab: 'shield',
    scenarioId: 'deepfake-grandchild-coercion',
    audience: {
      en: 'Scammer-safe shield',
      'zh-HK': '防窺屏安全護盾',
      'zh-CN': '防窥屏安全护盾',
      ja: '画面共有でも安全な保護',
      es: 'Escudo discreto ante estafas',
    },
    title: {
      en: 'Deepfake call + quiet pause',
      'zh-HK': '深偽來電與靜音暫停',
      'zh-CN': '深度伪造来电与静音暂停',
      ja: '偽の孫電話と静かな一時停止',
      es: 'Llamada falsa y pausa discreta',
    },
    proof: {
      en: 'HTTP 202 hold and Zero-PII trusted check',
      'zh-HK': 'HTTP 202 暫停及零私隱親友確認',
      'zh-CN': 'HTTP 202 暂停及零隐私亲友确认',
      ja: 'HTTP 202 保留と個人情報ゼロの家族確認',
      es: 'Pausa HTTP 202 y aviso sin datos al contacto',
    },
  },
  {
    id: 'swarm-dag',
    number: 3,
    testId: 'tour-step-3',
    targetTab: 'swarm',
    scenarioId: 'parkinsons-clinic-safe',
    focusTarget: 'dag',
    audience: {
      en: 'Vixentio Multi-Agent Prize',
      'zh-HK': 'Vixentio 多代理獎項',
      'zh-CN': 'Vixentio 多代理奖项',
      ja: 'Vixentio マルチエージェント賞',
      es: 'Premio Multi-Agente Vixentio',
    },
    title: {
      en: 'See how 4 checks agree',
      'zh-HK': '四項檢查如何共同決定',
      'zh-CN': '四项检查如何共同决定',
      ja: '4つの判断が合意する流れ',
      es: 'Cómo acuerdan los 4 controles',
    },
    proof: {
      en: 'Live timing and steady-tremor override',
      'zh-HK': '即時耗時與固定手震公平覆核',
      'zh-CN': '实时耗时与固定手抖公平复核',
      ja: '処理時間と振戦への誤判定取消',
      es: 'Tiempos en vivo y protección de temblor',
    },
  },
  {
    id: 'ecdsa-tamper',
    number: 4,
    testId: 'tour-step-4',
    targetTab: 'swarm',
    scenarioId: 'remote-access-bank-coaching',
    focusTarget: 'vault',
    audience: {
      en: 'Microsoft, Apple & Meta SRE',
      'zh-HK': 'Microsoft、Apple 與 Meta SRE',
      'zh-CN': 'Microsoft、Apple 与 Meta SRE',
      ja: 'Microsoft, Apple & Meta SRE',
      es: 'Microsoft, Apple y Meta SRE',
    },
    title: {
      en: 'Test a 1-byte ECDSA tamper',
      'zh-HK': '測試 1 字節 ECDSA 篡改',
      'zh-CN': '测试 1 字节 ECDSA 篡改',
      ja: '1バイト改ざん ECDSA テスト',
      es: 'Prueba de alteración ECDSA (1 byte)',
    },
    proof: {
      en: 'Tampered P-256 signature fails in browser',
      'zh-HK': '瀏覽器即時捉出 P-256 簽章失效',
      'zh-CN': '浏览器实时识别 P-256 签名失效',
      ja: 'ブラウザ上で P-256 署名エラーを即時検出',
      es: 'Firma P-256 rechazada al instante en navegador',
    },
  },
  {
    id: 'enterprise-roi',
    number: 5,
    testId: 'tour-step-5',
    targetTab: 'enterprise',
    audience: {
      en: 'Parahelp, Tepper Commercial',
      'zh-HK': 'Parahelp、Tepper 商業評估',
      'zh-CN': 'Parahelp、Tepper 商业评估',
      ja: 'Parahelp, Tepper ビジネス評価',
      es: 'Parahelp, Tepper Comercial',
    },
    title: {
      en: 'Bank SDK & 5-year savings',
      'zh-HK': '銀行 SDK 與五年節省試算',
      'zh-CN': '银行 SDK 与五年节省测算',
      ja: '銀行向け SDK と 5年間の導入効果',
      es: 'SDK bancario y ahorro a 5 años',
    },
    proof: {
      en: 'BioCatch $1.3B gap and JSONL export',
      'zh-HK': '對比 BioCatch $1.3B 缺口與 JSONL 匯出',
      'zh-CN': '对比 BioCatch $1.3B 缺口与 JSONL 导出',
      ja: 'BioCatch $1.3B 比較と JSONL 出力',
      es: 'Comparativa BioCatch $1.3B y salida JSONL',
    },
  },
];

const TOUR_COPY: Record<
  Lang,
  {
    heading: string;
    subtitle: string;
    minimize: string;
    expand: string;
    pillSummary: string;
  }
> = {
  en: {
    heading: 'Quick 60-Second Tour',
    subtitle: 'Pick any check below to jump straight to that screen.',
    minimize: 'Hide tour',
    expand: 'Show 5-step tour',
    pillSummary: '60-Second Tour (5 checks)',
  },
  'zh-HK': {
    heading: '60 秒快速導覽',
    subtitle: '按下面任何一項，直接跳去該功能畫面試用。',
    minimize: '收起導覽',
    expand: '展開五步導覽',
    pillSummary: '60 秒導覽（五項檢查）',
  },
  'zh-CN': {
    heading: '60 秒快速导览',
    subtitle: '点击下面任意一项，直接跳转到对应功能界面体验。',
    minimize: '收起导览',
    expand: '展开五步导览',
    pillSummary: '60 秒导览（五项检查）',
  },
  ja: {
    heading: '60秒クイックツアー',
    subtitle: '気になるチェック項目を押すと、該当画面へすぐ移動します。',
    minimize: 'ツアーを閉じる',
    expand: '5ステップを開く',
    pillSummary: '60秒ツアー（5つの確認）',
  },
  es: {
    heading: 'Recorrido rápido de 60 segundos',
    subtitle: 'Elige cualquier prueba para ir directo a esa pantalla.',
    minimize: 'Ocultar guía',
    expand: 'Ver guía de 5 pasos',
    pillSummary: 'Guía de 60 s (5 pruebas)',
  },
};

function inferCurrentStep(
  controlledStep: JudgeTourStepId | null | undefined,
  activeTab: WorkspaceTab,
  activeScenarioId: ScenarioId | 'custom',
): JudgeTourStepId | null {
  if (controlledStep !== undefined) return controlledStep;
  if (activeTab === 'enterprise') return 'enterprise-roi';
  if (activeTab === 'shield' && activeScenarioId === 'deepfake-grandchild-coercion') return 'deepfake-shield';
  if (activeTab === 'swarm' && activeScenarioId === 'remote-access-bank-coaching') return 'ecdsa-tamper';
  if (activeTab === 'swarm') return 'swarm-dag';
  if (activeTab === 'workbench' && activeScenarioId === 'parkinsons-clinic-safe') return 'parkinsons-equity';
  return null;
}

export function JudgeTourBanner({
  lang,
  activeTab,
  activeScenarioId,
  decision,
  activeStepId,
  collapsed: controlledCollapsed,
  onCollapsedChange,
  onSelectStep,
}: JudgeTourBannerProps) {
  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const [internalStepId, setInternalStepId] = useState<JudgeTourStepId | null>(null);

  const isCollapsed = controlledCollapsed ?? internalCollapsed;
  const copy = TOUR_COPY[lang];
  const currentStep = inferCurrentStep(
    activeStepId !== undefined ? activeStepId : internalStepId,
    activeTab,
    activeScenarioId,
  );

  const setCollapsed = (next: boolean) => {
    if (controlledCollapsed === undefined) setInternalCollapsed(next);
    onCollapsedChange?.(next);
  };

  const handleStepClick = (step: TourStepDef) => {
    if (activeStepId === undefined) setInternalStepId(step.id);
    onSelectStep({
      stepId: step.id,
      targetTab: step.targetTab,
      scenarioId: step.scenarioId,
      focusTarget: step.focusTarget,
    });
  };

  const verdictNode = (
    <div
      className={`kt-tour__verdict kt-tour__verdict--${decision.action}`}
      aria-live="polite"
      data-testid="tour-live-verdict"
    >
      <span>{t(lang, `action.${decision.action}`)}</span>
      <span className="kt-num">{t(lang, 'action.http', { status: decision.httpStatus })}</span>
    </div>
  );

  if (isCollapsed) {
    return (
      <section
        className="kt-tour kt-tour--collapsed"
        aria-label={copy.heading}
        data-testid="judge-tour-banner"
      >
        <div className="kt-tour__pill-lead">
          <Compass size={16} strokeWidth={1.85} className="kt-tour__icon" aria-hidden="true" />
          <span className="kt-tour__pill-title">{copy.pillSummary}</span>
        </div>
        <div className="kt-tour__pill-actions">
          {verdictNode}
          <button
            type="button"
            className="kt-tour__toggle-btn"
            aria-expanded="false"
            data-testid="tour-expand-btn"
            onClick={() => setCollapsed(false)}
          >
            <ChevronDown size={16} strokeWidth={1.85} aria-hidden="true" />
            <span>{copy.expand}</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      className="kt-tour"
      aria-label={copy.heading}
      data-testid="judge-tour-banner"
    >
      <div className="kt-tour__header">
        <div className="kt-tour__title-group">
          <Compass size={20} strokeWidth={1.85} className="kt-tour__icon" aria-hidden="true" />
          <div>
            <h2 className="kt-tour__heading">{copy.heading}</h2>
            <p className="kt-tour__sub">{copy.subtitle}</p>
          </div>
        </div>
        <div className="kt-tour__controls">
          {verdictNode}
          <button
            type="button"
            className="kt-tour__toggle-btn"
            aria-expanded="true"
            data-testid="tour-collapse-btn"
            onClick={() => setCollapsed(true)}
          >
            <Minimize2 size={15} strokeWidth={1.85} aria-hidden="true" />
            <span>{copy.minimize}</span>
          </button>
        </div>
      </div>

      <div className="kt-tour__steps" role="list">
        {TOUR_STEPS.map((step) => {
          const isCurrent = currentStep === step.id;
          return (
            <button
              key={step.id}
              type="button"
              role="listitem"
              aria-current={isCurrent ? 'step' : undefined}
              className="kt-tour__step"
              data-testid={step.testId}
              onClick={() => handleStepClick(step)}
            >
              <div className="kt-tour__step-top">
                <span className="kt-tour__step-index kt-num">{step.number}</span>
                <ChevronRight size={15} strokeWidth={1.85} aria-hidden="true" />
              </div>
              <span className="kt-tour__step-audience">{step.audience[lang]}</span>
              <span className="kt-tour__step-title">{step.title[lang]}</span>
              <span className="kt-tour__step-proof">{step.proof[lang]}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
