import { useCallback, useEffect, useState } from 'react';
import {
  attestDecision,
  generateEnclaveKeyPair,
  getBaseline,
  keyPairFingerprint,
  runScenario,
  runSwarmEvaluation,
  type SwarmResult,
} from './engine';
import { t, type Lang } from './i18n/translations';
import type {
  KinematicSample,
  MotorBaselineProfile,
  MotorCondition,
  ScenarioId,
  SignedAttestation,
  TransferContext,
} from './types/kinetrust';
import { TopBar, type WorkspaceTab } from './components/TopBar';
import {
  JudgeTourBanner,
  type JudgeTourStepAction,
  type JudgeTourStepId,
} from './components/JudgeTourBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TransferCoercionLab } from './components/TransferCoercionLab';
import { LiveMotorPad } from './components/LiveMotorPad';
import { SpectralCharts } from './components/SpectralCharts';
import { SwarmConsensusDag } from './components/SwarmConsensusDag';
import { CryptoAttestationVault } from './components/CryptoAttestationVault';
import { SdkIntegrationDrawer } from './components/SdkIntegrationDrawer';
import { CommercialMoatRoi } from './components/CommercialMoatRoi';
import {
  OtDeescalationShield,
  type ShieldPerspectiveMode,
} from './components/OtDeescalationShield';
import { WorstCaseHarness } from './components/WorstCaseHarness';

const DEFAULT_SCENARIO: ScenarioId = 'parkinsons-clinic-safe';

const SHELL_COPY: Record<
  Lang,
  {
    pageTitle: string;
    sectionLab: string;
    sectionMotorPad: string;
    sectionSpectral: string;
    sectionSwarm: string;
    sectionVault: string;
    sectionSdk: string;
    sectionRoi: string;
    sectionShield: string;
    footerBadgeLocal: string;
    footerBadgeZeroPii: string;
    footerBadgePrototype: string;
  }
> = {
  en: {
    pageTitle: 'KineTrust Safe Transfer Check',
    sectionLab: 'Safe Transfer Check',
    sectionMotorPad: 'Hand Confirmation Pad',
    sectionSpectral: 'Hand Rhythm & Tremor Chart',
    sectionSwarm: 'How Four Checks Decide',
    sectionVault: 'Tamper-Proof Receipt (ECDSA P-256)',
    sectionSdk: 'Bank & AI-Agent Setup',
    sectionRoi: 'Bank Savings & Comparison',
    sectionShield: 'Calm Pause Screen',
    footerBadgeLocal: 'Runs only on this device',
    footerBadgeZeroPii: 'No personal data leaves',
    footerBadgePrototype: 'Research & assistive prototype',
  },
  'zh-HK': {
    pageTitle: '動信護盾：安全轉賬檢查',
    sectionLab: '安全轉賬檢查',
    sectionMotorPad: '手部確認板',
    sectionSpectral: '手部節奏與震動圖表',
    sectionSwarm: '四重檢查如何決定',
    sectionVault: '防篡改簽章收據 (ECDSA P-256)',
    sectionSdk: '銀行與 AI 代理接入',
    sectionRoi: '銀行效益與對比',
    sectionShield: '平靜暫停保護畫面',
    footerBadgeLocal: '只在你的裝置運作',
    footerBadgeZeroPii: '不傳送個人資料',
    footerBadgePrototype: '研究與輔助原型',
  },
  'zh-CN': {
    pageTitle: '动信护盾：安全转账检测',
    sectionLab: '安全转账检测',
    sectionMotorPad: '手部确认板',
    sectionSpectral: '手部节奏与震动图表',
    sectionSwarm: '四重检查如何决定',
    sectionVault: '防篡改签章回执 (ECDSA P-256)',
    sectionSdk: '银行与 AI 代理接入',
    sectionRoi: '银行收益与对比',
    sectionShield: '平静暂停保护界面',
    footerBadgeLocal: '仅在你的设备运行',
    footerBadgeZeroPii: '不上传个人隐私',
    footerBadgePrototype: '研究与辅助原型',
  },
  ja: {
    pageTitle: 'KineTrust 安心送金チェック',
    sectionLab: '安心送金チェック',
    sectionMotorPad: '操作確認パッド',
    sectionSpectral: '手の動きと震えのグラフ',
    sectionSwarm: '4つのチェックの判断手順',
    sectionVault: '改ざん防止の証明 (ECDSA P-256)',
    sectionSdk: '銀行・AI 連携ガイド',
    sectionRoi: '導入効果と比較',
    sectionShield: '落ち着いた一時停止画面',
    footerBadgeLocal: '端末内のみで完結',
    footerBadgeZeroPii: '個人情報は外に出さない',
    footerBadgePrototype: '研究・支援プロトタイプ',
  },
  es: {
    pageTitle: 'KineTrust: control de transferencias seguras',
    sectionLab: 'Control de transferencia segura',
    sectionMotorPad: 'Panel de confirmación manual',
    sectionSpectral: 'Ritmo y temblor de la mano',
    sectionSwarm: 'Cómo deciden los cuatro controles',
    sectionVault: 'Recibo a prueba de cambios (ECDSA P-256)',
    sectionSdk: 'Integración bancaria y de agentes IA',
    sectionRoi: 'Ahorro bancario y comparativa',
    sectionShield: 'Pantalla de pausa tranquila',
    footerBadgeLocal: 'Solo en este dispositivo',
    footerBadgeZeroPii: 'Sin envío de datos personales',
    footerBadgePrototype: 'Prototipo de investigación y apoyo',
  },
};

export function App() {
  const [initialRun] = useState(() => runScenario(DEFAULT_SCENARIO));

  const [lang, setLang] = useState<Lang>('en');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('workbench');
  const [otCalmMode, setOtCalmMode] = useState(false);
  const [highContrast, setHighContrast] = useState(false);

  const [lastScenarioId, setLastScenarioId] = useState<ScenarioId>(DEFAULT_SCENARIO);
  const [activeScenarioId, setActiveScenarioId] = useState<ScenarioId | 'custom'>(DEFAULT_SCENARIO);
  const [activeTourStep, setActiveTourStep] = useState<JudgeTourStepId | null>('parkinsons-equity');
  const [tourCollapsed, setTourCollapsed] = useState(false);
  const [shieldViewMode, setShieldViewMode] = useState<ShieldPerspectiveMode>('split');

  const [samples, setSamples] = useState<KinematicSample[]>(initialRun.samples);
  const [baseline, setBaseline] = useState<MotorBaselineProfile>(initialRun.baseline);
  const [customBaseline, setCustomBaseline] = useState<MotorBaselineProfile | null>(null);
  const [usingCustomMotor, setUsingCustomMotor] = useState(false);

  const [transfer, setTransfer] = useState<TransferContext>(initialRun.scenario.transfer);
  const [result, setResult] = useState<SwarmResult>(initialRun);

  const [enclaveKeyPair, setEnclaveKeyPair] = useState<CryptoKeyPair | null>(null);
  const [enclaveFingerprint, setEnclaveFingerprint] = useState<string | null>(null);
  const [attestation, setAttestation] = useState<SignedAttestation | null>(null);
  const [isSigning, setIsSigning] = useState(false);
  const [signNonce, setSignNonce] = useState(0);

  const copy = SHELL_COPY[lang];

  // Sync HTML root lang & page title across all 5 locales (en, zh-HK, zh-CN, ja, es).
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = SHELL_COPY[lang].pageTitle;
  }, [lang]);

  useEffect(() => {
    const root = document.documentElement;
    if (otCalmMode) {
      root.setAttribute('data-calm', 'true');
      root.setAttribute('data-ot-calm', 'true');
    } else {
      root.removeAttribute('data-calm');
      root.removeAttribute('data-ot-calm');
    }
  }, [otCalmMode]);

  useEffect(() => {
    const root = document.documentElement;
    if (highContrast) {
      root.setAttribute('data-high-contrast', 'true');
    } else {
      root.removeAttribute('data-high-contrast');
    }
  }, [highContrast]);

  // Generate ephemeral non-extractable ECDSA P-256 enclave keypair once on mount.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const kp = await generateEnclaveKeyPair();
        const fp = await keyPairFingerprint(kp);
        if (!cancelled) {
          setEnclaveKeyPair(kp);
          setEnclaveFingerprint(fp);
        }
      } catch {
        if (!cancelled) {
          setEnclaveKeyPair(null);
          setEnclaveFingerprint(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Automatically sign the active PolicyDecision with the ephemeral enclave keypair.
  useEffect(() => {
    if (!enclaveKeyPair) return;
    let cancelled = false;
    setIsSigning(true);
    (async () => {
      try {
        const signed = await attestDecision(result, enclaveKeyPair);
        if (!cancelled) setAttestation(signed);
      } catch {
        if (!cancelled) setAttestation(null);
      } finally {
        if (!cancelled) setIsSigning(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enclaveKeyPair, result, signNonce]);

  const handleReSign = useCallback(() => {
    setSignNonce((n) => n + 1);
  }, []);

  // Bidirectional sync: TransferCoercionLab updates result & transfer live.
  const handleLabEvaluated = useCallback((nextResult: SwarmResult, nextTransfer: TransferContext) => {
    setTransfer((prev) =>
      prev.amountUsd === nextTransfer.amountUsd &&
      prev.currency === nextTransfer.currency &&
      prev.isNewPayee === nextTransfer.isNewPayee &&
      prev.channel === nextTransfer.channel &&
      prev.payeeCategory === nextTransfer.payeeCategory &&
      prev.priorDailySpendUsd === nextTransfer.priorDailySpendUsd &&
      prev.dailyLimitUsd === nextTransfer.dailyLimitUsd &&
      prev.callOrChatTranscript === nextTransfer.callOrChatTranscript
        ? prev
        : nextTransfer,
    );
    setResult((prev) =>
      prev.agentConsensusHash === nextResult.agentConsensusHash &&
      prev.action === nextResult.action &&
      prev.riskScore === nextResult.riskScore &&
      prev.metrics.sampleCount === nextResult.metrics.sampleCount &&
      prev.metrics.tremorPeakHz === nextResult.metrics.tremorPeakHz
        ? prev
        : nextResult,
    );
  }, []);

  const handleLabScenarioSelect = useCallback(
    (
      id: ScenarioId,
      scenarioSamples: KinematicSample[],
      scenarioBaseline: MotorBaselineProfile,
      isStressTest: boolean,
    ) => {
      setUsingCustomMotor(false);
      setLastScenarioId(id);
      setActiveScenarioId(isStressTest ? 'custom' : id);
      setSamples(scenarioSamples);
      setBaseline(scenarioBaseline);
    },
    [],
  );

  // Bidirectional sync: LiveMotorPad strokes & custom OT baseline calibration update the full pipeline.
  const handleStrokeComplete = useCallback(
    (nextSamples: KinematicSample[]) => {
      setSamples(nextSamples);
      setUsingCustomMotor(true);
      setActiveScenarioId('custom');
      setActiveTourStep(null);
      const evaluated = runSwarmEvaluation({ samples: nextSamples, baseline, transfer });
      setResult(evaluated);
    },
    [baseline, transfer],
  );

  const handleSelectConditionBaseline = useCallback(
    (condition: MotorCondition) => {
      const nextBaseline = getBaseline(condition);
      setBaseline(nextBaseline);
      setUsingCustomMotor(true);
      const evaluated = runSwarmEvaluation({ samples, baseline: nextBaseline, transfer });
      setResult(evaluated);
    },
    [samples, transfer],
  );

  const handleCustomBaselineCalibrated = useCallback(
    (profile: MotorBaselineProfile) => {
      setCustomBaseline(profile);
      setBaseline(profile);
      setUsingCustomMotor(true);
      setActiveScenarioId('custom');
      const evaluated = runSwarmEvaluation({ samples, baseline: profile, transfer });
      setResult(evaluated);
    },
    [samples, transfer],
  );

  const handleResetCustomBaseline = useCallback(() => {
    setCustomBaseline(null);
    const run = runScenario(lastScenarioId);
    setBaseline(run.baseline);
    setSamples(run.samples);
    setTransfer(run.scenario.transfer);
    setResult(run);
    setUsingCustomMotor(false);
    setActiveScenarioId(lastScenarioId);
  }, [lastScenarioId]);

  // 5-Step Judge Tour deep-link navigation across tabs, scenarios, and anchors.
  const handleSelectTourStep = useCallback((action: JudgeTourStepAction) => {
    setActiveTourStep(action.stepId);
    setActiveTab(action.targetTab);
    if (action.targetTab === 'shield') {
      setShieldViewMode('split');
    }

    if (action.scenarioId) {
      const run = runScenario(action.scenarioId);
      setLastScenarioId(action.scenarioId);
      setActiveScenarioId(action.scenarioId);
      setUsingCustomMotor(false);
      setSamples(run.samples);
      setBaseline(run.baseline);
      setTransfer(run.scenario.transfer);
      setResult(run);
    }

    if (action.focusTarget === 'vault' || action.focusTarget === 'dag') {
      const targetId = action.focusTarget === 'vault' ? 'kt-vault-section' : 'kt-dag-section';
      requestAnimationFrame(() => {
        document.getElementById(targetId)?.scrollIntoView({ behavior: 'auto', block: 'start' });
      });
    }
  }, []);

  const handleTabChange = useCallback((tab: WorkspaceTab) => {
    setActiveTab(tab);
  }, []);

  const handleToggleCalmMode = useCallback(() => {
    setOtCalmMode((prev) => !prev);
  }, []);

  const handleEnableCalmMode = useCallback(() => {
    setOtCalmMode(true);
  }, []);

  const handleToggleHighContrast = useCallback(() => {
    setHighContrast((prev) => !prev);
  }, []);

  return (
    <div className="kt-app">
      <a href="#kt-main" className="kt-skip-link">
        {t(lang, 'app.skipToContent')}
      </a>

      <TopBar
        lang={lang}
        activeTab={activeTab}
        otCalmMode={otCalmMode}
        highContrast={highContrast}
        onTabChange={handleTabChange}
        onLangChange={setLang}
        onToggleCalmMode={handleToggleCalmMode}
        onToggleHighContrast={handleToggleHighContrast}
      />

      <main id="kt-main" className="kt-main" tabIndex={-1}>
        <div className="kt-container kt-stack">
          <div className="kt-page-head">
            <div>
              <h1 className="kt-page-head__title">{copy.pageTitle}</h1>
              <p className="kt-page-head__subtitle">{t(lang, 'app.subtitle')}</p>
            </div>
            <span className="kt-pill kt-pill--cobalt">{t(lang, `condition.${baseline.condition}`)}</span>
          </div>

          <JudgeTourBanner
            lang={lang}
            activeTab={activeTab}
            activeScenarioId={activeScenarioId}
            decision={result}
            activeStepId={activeTourStep}
            collapsed={tourCollapsed}
            onCollapsedChange={setTourCollapsed}
            onSelectStep={handleSelectTourStep}
          />

          {activeTab === 'workbench' && (
            <section
              id="kt-panel-workbench"
              role="tabpanel"
              aria-labelledby="kt-tab-workbench"
              className="kt-tab-panel"
            >
              <ErrorBoundary lang={lang} sectionLabel={copy.sectionLab}>
                <TransferCoercionLab
                  lang={lang}
                  initialScenarioId={DEFAULT_SCENARIO}
                  externalScenarioId={lastScenarioId}
                  externalSamples={usingCustomMotor ? samples : null}
                  externalBaseline={usingCustomMotor ? baseline : null}
                  onScenarioSelect={handleLabScenarioSelect}
                  onEvaluated={handleLabEvaluated}
                />
              </ErrorBoundary>

              <div className="kt-workbench-grid">
                <ErrorBoundary lang={lang} sectionLabel={copy.sectionMotorPad}>
                  <LiveMotorPad
                    lang={lang}
                    samples={samples}
                    metrics={result.metrics}
                    baseline={baseline}
                    customBaseline={customBaseline}
                    verdict={result.duress.motorVerdict}
                    onStrokeComplete={handleStrokeComplete}
                    onSelectConditionBaseline={handleSelectConditionBaseline}
                    onCustomBaselineCalibrated={handleCustomBaselineCalibrated}
                    onResetCustomBaseline={handleResetCustomBaseline}
                    otCalmMode={otCalmMode}
                    highContrast={highContrast}
                  />
                </ErrorBoundary>

                <ErrorBoundary lang={lang} sectionLabel={copy.sectionSpectral}>
                  <SpectralCharts
                    metrics={result.metrics}
                    duress={result.duress}
                    baseline={baseline}
                    lang={lang}
                    otCalmMode={otCalmMode}
                  />
                </ErrorBoundary>
              </div>
            </section>
          )}

          {activeTab === 'swarm' && (
            <section
              id="kt-panel-swarm"
              role="tabpanel"
              aria-labelledby="kt-tab-swarm"
              className="kt-tab-panel"
            >
              <div id="kt-dag-section">
                <ErrorBoundary lang={lang} sectionLabel={copy.sectionSwarm}>
                  <SwarmConsensusDag
                    decision={result}
                    duress={result.duress}
                    context={result.context}
                    transferRisk={result.transferRisk}
                    lang={lang}
                  />
                </ErrorBoundary>
              </div>

              <div id="kt-vault-section">
                <ErrorBoundary lang={lang} sectionLabel={copy.sectionVault}>
                  <CryptoAttestationVault
                    attestation={attestation}
                    expectedFingerprint={enclaveFingerprint}
                    isSigning={isSigning}
                    onReSign={handleReSign}
                    lang={lang}
                  />
                </ErrorBoundary>
              </div>
            </section>
          )}

          {activeTab === 'enterprise' && (
            <section
              id="kt-panel-enterprise"
              role="tabpanel"
              aria-labelledby="kt-tab-enterprise"
              className="kt-tab-panel"
            >
              <ErrorBoundary lang={lang} sectionLabel={copy.sectionSdk}>
                <SdkIntegrationDrawer
                  decision={result}
                  attestation={attestation}
                  metrics={result.metrics}
                  duress={result.duress}
                  context={result.context}
                  transfer={transfer}
                  scenarioId={activeScenarioId}
                  lang={lang}
                />
              </ErrorBoundary>

              <ErrorBoundary lang={lang} sectionLabel={copy.sectionRoi}>
                <CommercialMoatRoi lang={lang} />
              </ErrorBoundary>
            </section>
          )}

          {activeTab === 'shield' && (
            <section
              id="kt-panel-shield"
              role="tabpanel"
              aria-labelledby="kt-tab-shield"
              className="kt-tab-panel"
            >
              <ErrorBoundary lang={lang} sectionLabel={copy.sectionShield}>
                <OtDeescalationShield
                  decision={result}
                  transfer={transfer}
                  context={result.context}
                  lang={lang}
                  defaultViewMode={shieldViewMode}
                  onViewModeChange={setShieldViewMode}
                  otCalmMode={otCalmMode}
                  onEnableCalmMode={handleEnableCalmMode}
                />
              </ErrorBoundary>

              {shieldViewMode !== 'customer' && (
                <ErrorBoundary lang={lang} sectionLabel={copy.sectionSpectral}>
                  <SpectralCharts
                    metrics={result.metrics}
                    duress={result.duress}
                    baseline={baseline}
                    lang={lang}
                    otCalmMode={otCalmMode}
                    compact
                  />
                </ErrorBoundary>
              )}
            </section>
          )}

          <WorstCaseHarness lang={lang} />
        </div>
      </main>

      <footer className="kt-footer">
        <div className="kt-container kt-footer__inner">
          <div className="kt-footer__col">
            <h2 className="kt-footer__heading">{t(lang, 'privacy.title')}</h2>
            <p className="kt-footer__text">{t(lang, 'privacy.body')}</p>
            <p className="kt-footer__text">
              {t(lang, 'footer.license')} {t(lang, 'footer.disclaimer')}
            </p>
          </div>
          <div className="kt-footer__badges">
            <span className="kt-pill kt-pill--teal">{copy.footerBadgeLocal}</span>
            <span className="kt-pill kt-pill--cobalt">{copy.footerBadgeZeroPii}</span>
            <span className="kt-pill">{copy.footerBadgePrototype}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
