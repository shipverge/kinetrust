/**
 * Enterprise SDK & Zero-PII Gateway Integration Console (5-Language Plain-Language Edition)
 * Four keyboard-navigable integration tabs:
 *  1. @kinetrust/edge-sdk TypeScript drop-in snippet (<15 ms on-device)
 *  2. Open-Banking / FPS / FedNow / AI-Agent Policy Webhook (HTTP 200 / 202 / 403)
 *  3. W3C Verifiable Credentials 2.0 / Autonomous AI-Agent Payout Guard
 *  4. Adaption Labs Zero-PII Calibration Export (.jsonl + SHA-256 + 1-click download)
 */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  AlertTriangle,
  Bot,
  Code2,
  Copy,
  Database,
  Download,
  KeyRound,
  Lock,
  Webhook,
} from 'lucide-react';
import type {
  DuressAnalysis,
  PolicyAction,
  PolicyDecision,
  ScamContextAnalysis,
  ScenarioId,
  SignedAttestation,
  SpectralMetrics,
  TransferContext,
} from '../types/kinetrust';
import {
  SCENARIOS,
  amountBand,
  buildAdaptionJsonl,
  buildAttestationPayload,
  canonicalJson,
  runScenario,
  toWebhookDecision,
  type AdaptionExportItem,
} from '../engine';
import { t as defaultTranslate, type Lang, type TranslationKey } from '../i18n/translations';
import '../styles/enterprise.css';

export type TranslateFn = (
  key: TranslationKey | string,
  params?: Record<string, string | number>,
) => string;

export interface SdkIntegrationDrawerProps {
  decision: PolicyDecision;
  attestation?: SignedAttestation | null;
  metrics?: SpectralMetrics;
  duress?: DuressAnalysis;
  context?: ScamContextAnalysis;
  transfer?: Pick<TransferContext, 'amountUsd' | 'channel' | 'payeeCategory' | 'isNewPayee'>;
  scenarioId?: ScenarioId | 'custom' | string;
  extraExportItems?: AdaptionExportItem[];
  lang?: Lang;
  t?: TranslateFn;
  translate?: TranslateFn;
}

type SdkTabId = 'ts-sdk' | 'webhook' | 'w3c-vc' | 'adaption-jsonl';

interface SdkCopyDict {
  title: string;
  subtitle: string;
  slaBadge: string;
  piiBadge: string;
  tabTs: string;
  tabWebhook: string;
  tabVc: string;
  tabAdaption: string;
  copySnippet: string;
  copied: string;
  downloadJsonl: string;
  tsPackage: string;
  tsRuntime: string;
  webhookHeadersTitle: string;
  webhookBodyTitle: string;
  http200Desc: string;
  http202Desc: string;
  http403Desc: string;
  vcMeta: string;
  vcPermitLabel: string;
  vcPermitted: string;
  vcBlocked: string;
  adaptionScopeActive: string;
  adaptionScopeSuite: string;
  adaptionFileLabel: string;
  adaptionDigestLabel: string;
  adaptionRowsLabel: string;
  adaptionZeroPiiNote: string;
}

const SDK_COPY: Record<Lang, SdkCopyDict> = {
  en: {
    title: 'Bank SDK and payment gateway integration',
    subtitle:
      'Add KineTrust to a mobile or web banking checkout in minutes. Everything runs on the customer device and sends only a signed safety receipt with zero personal data.',
    slaBadge: 'Checked in {ms} ms',
    piiBadge: 'X-KineTrust-PII: none',
    tabTs: 'TypeScript SDK',
    tabWebhook: 'Bank webhook',
    tabVc: 'W3C VC 2.0 agent guard',
    tabAdaption: 'Anonymised JSONL log',
    copySnippet: 'Copy code',
    copied: 'Copied',
    downloadJsonl: 'Download .jsonl',
    tsPackage: '@kinetrust/edge-sdk (<18 KB brotli)',
    tsRuntime: 'WebView, React Native & Browser (connect-src none)',
    webhookHeadersTitle: 'Payment gateway headers',
    webhookBodyTitle: 'Zero-personal-data webhook body',
    http200Desc: 'Send right away; matches the customer’s normal hand pattern.',
    http202Desc: 'Quiet safety pause; shows a calm routine notice so a watching scammer is not alerted.',
    http403Desc: 'Stop transfer now; matches a known remote-control scam script.',
    vcMeta:
      'Before an AI payment agent moves money, it checks this short-lived W3C Verifiable Credential 2.0 proof to make sure a real, unpressured human approved it.',
    vcPermitLabel: 'AI agent payout status',
    vcPermitted: 'ALLOWED (calm human approval verified)',
    vcBlocked: 'PAUSED (coercion risk or cooling-off hold active)',
    adaptionScopeActive: 'This check (1 row)',
    adaptionScopeSuite: 'All 4 test cases (4 rows)',
    adaptionFileLabel: 'File',
    adaptionDigestLabel: 'SHA-256 fingerprint',
    adaptionRowsLabel: '{count} JSONL rows',
    adaptionZeroPiiNote:
      'Contains scores and rough USD size bands only; zero call text, account numbers, or hand coordinates.',
  },
  'zh-HK': {
    title: '銀行 SDK 與支付閘道整合',
    subtitle:
      '幾分鐘內即可接入手機或網上銀行付款流程。所有檢測都在客戶裝置完成，只向銀行傳送不含個人資料的簽署憑證。',
    slaBadge: '本機耗時 {ms} 毫秒',
    piiBadge: 'X-KineTrust-PII: none',
    tabTs: 'TypeScript SDK',
    tabWebhook: '銀行 Webhook',
    tabVc: 'W3C VC 2.0 代理防護',
    tabAdaption: '匿名 JSONL 紀錄',
    copySnippet: '複製內容',
    copied: '已複製',
    downloadJsonl: '下載 .jsonl',
    tsPackage: '@kinetrust/edge-sdk (<18 KB brotli)',
    tsRuntime: 'WebView、React Native 及瀏覽器 (connect-src none)',
    webhookHeadersTitle: '支付閘道請求標頭',
    webhookBodyTitle: '零個人資料 Webhook 內容',
    http200Desc: '即時放行；符合客戶平時的手部動作節律。',
    http202Desc: '靜默保護暫停；客戶畫面只顯示一般核對提示，避免驚動偷看螢幕的騙徒。',
    http403Desc: '立即攔截轉賬；指示內容與遙距操控騙案吻合。',
    vcMeta:
      'AI 付款代理轉出大額資金前，會先核對此短效 W3C Verifiable Credentials 2.0 憑證，確認授權來自未受施壓的真人。',
    vcPermitLabel: 'AI 代理付款狀態',
    vcPermitted: '允許執行（已確認真人平穩授權）',
    vcBlocked: '已暫停執行（偵測到施壓風險或冷靜期生效中）',
    adaptionScopeActive: '目前檢測（1 行）',
    adaptionScopeSuite: '全部 4 個測試案例（4 行）',
    adaptionFileLabel: '檔案',
    adaptionDigestLabel: 'SHA-256 指紋',
    adaptionRowsLabel: '{count} 行 JSONL 紀錄',
    adaptionZeroPiiNote: '只包含評分及美元金額區間，絕不含通話文字、戶口號碼或手部軌跡座標。',
  },
  'zh-CN': {
    title: '银行 SDK 与支付网关接入',
    subtitle:
      '几分钟即可接入手机银行或网页收银台。所有检测都在用户本机完成，只向银行发送不含个人数据的签名凭证。',
    slaBadge: '本机耗时 {ms} 毫秒',
    piiBadge: 'X-KineTrust-PII: none',
    tabTs: 'TypeScript SDK',
    tabWebhook: '银行 Webhook',
    tabVc: 'W3C VC 2.0 代理防护',
    tabAdaption: '匿名 JSONL 日志',
    copySnippet: '复制内容',
    copied: '已复制',
    downloadJsonl: '下载 .jsonl',
    tsPackage: '@kinetrust/edge-sdk (<18 KB brotli)',
    tsRuntime: 'WebView、React Native 与浏览器 (connect-src none)',
    webhookHeadersTitle: '支付网关请求标头',
    webhookBodyTitle: '零个人数据 Webhook 内容',
    http200Desc: '立即放行；符合用户平时的手部动作习惯。',
    http202Desc: '静默安全暂停；客户界面只显示常规核验提示，避免惊动偷看屏幕的骗子。',
    http403Desc: '立即拦截转账；对方话术与远程控制诈骗一致。',
    vcMeta:
      'AI 付款代理划转大额资金前，会先校验这份短效 W3C Verifiable Credentials 2.0 凭证，确保授权来自未受逼迫的真人。',
    vcPermitLabel: 'AI 代理付款状态',
    vcPermitted: '允许执行（已确认真人平稳授权）',
    vcBlocked: '已暂停执行（检测到逼迫风险或处于冷静期）',
    adaptionScopeActive: '当前检测（1 行）',
    adaptionScopeSuite: '全部 4 个测试案例（4 行）',
    adaptionFileLabel: '文件',
    adaptionDigestLabel: 'SHA-256 指纹',
    adaptionRowsLabel: '{count} 行 JSONL 记录',
    adaptionZeroPiiNote: '仅含风险评分与美元金额区间，绝不含通话文字、账号或手部轨迹坐标。',
  },
  ja: {
    title: '銀行 SDK・決済ゲートウェイ連携',
    subtitle:
      'モバイルや Web の送金確認画面に数分で組み込めます。判定はすべて端末内で完結し、個人情報を含まない署名済み証明だけを銀行へ送ります。',
    slaBadge: '端末内処理 {ms} ms',
    piiBadge: 'X-KineTrust-PII: none',
    tabTs: 'TypeScript SDK',
    tabWebhook: '銀行 Webhook',
    tabVc: 'W3C VC 2.0 エージェント保護',
    tabAdaption: '匿名 JSONL ログ',
    copySnippet: 'コピーする',
    copied: 'コピー済み',
    downloadJsonl: '.jsonl を保存',
    tsPackage: '@kinetrust/edge-sdk (<18 KB brotli)',
    tsRuntime: 'WebView・React Native・ブラウザ対応 (connect-src none)',
    webhookHeadersTitle: '決済ゲートウェイ送信ヘッダー',
    webhookBodyTitle: '個人情報ゼロの Webhook データ',
    http200Desc: '即時送金；本人のいつもの手の動きと一致しています。',
    http202Desc: '静かな一時保留；画面共有中の犯人に気づかれないよう通常の確認案内を表示します。',
    http403Desc: '送金を即時ブロック；遠隔操作詐欺の典型的な誘導と一致しました。',
    vcMeta:
      'AI 決済エージェントが高額送金を実行する前に、短時間有効な W3C Verifiable Credentials 2.0 証明を検証し、強要されていない本人の承認かを確認します。',
    vcPermitLabel: 'AI エージェント送金可否',
    vcPermitted: '実行許可（落ち着いた本人承認を確認）',
    vcBlocked: '実行停止（強要リスクまたは冷却期間中）',
    adaptionScopeActive: '現在の判定（1 行）',
    adaptionScopeSuite: '全 4 テスト事例（4 行）',
    adaptionFileLabel: 'ファイル',
    adaptionDigestLabel: 'SHA-256 指紋',
    adaptionRowsLabel: '{count} 件の JSONL 行',
    adaptionZeroPiiNote:
      'スコアとおおよその USD 金額帯のみを記録。通話文・口座番号・手の座標は一切含まれません。',
  },
  es: {
    title: 'SDK bancario y pasarela de pagos',
    subtitle:
      'Integra KineTrust en tu banca móvil o web en pocos minutos. Todo se procesa en el dispositivo del cliente y solo envía un recibo firmado sin datos personales.',
    slaBadge: 'En dispositivo: {ms} ms',
    piiBadge: 'X-KineTrust-PII: none',
    tabTs: 'SDK TypeScript',
    tabWebhook: 'Webhook bancario',
    tabVc: 'Guardia W3C VC 2.0',
    tabAdaption: 'Registro JSONL',
    copySnippet: 'Copiar código',
    copied: 'Copiado',
    downloadJsonl: 'Descargar .jsonl',
    tsPackage: '@kinetrust/edge-sdk (<18 KB brotli)',
    tsRuntime: 'WebView, React Native y navegador (connect-src none)',
    webhookHeadersTitle: 'Cabeceras de la pasarela bancaria',
    webhookBodyTitle: 'Cuerpo del webhook sin datos personales',
    http200Desc: 'Envío inmediato; coincide con el pulso habitual del cliente.',
    http202Desc: 'Pausa silenciosa; muestra un aviso rutinario para no alertar al estafador en pantalla.',
    http403Desc: 'Bloqueo inmediato; las instrucciones coinciden con una estafa por control remoto.',
    vcMeta:
      'Antes de que un agente de pago con IA mueva dinero, comprueba esta credencial W3C VC 2.0 de corta duración para confirmar que una persona real y sin presión lo aprobó.',
    vcPermitLabel: 'Pago por agente IA',
    vcPermitted: 'PERMITIDO (aprobación humana sin presión verificada)',
    vcBlocked: 'DETENIDO (riesgo de coacción o pausa activa)',
    adaptionScopeActive: 'Control actual (1 fila)',
    adaptionScopeSuite: 'Los 4 casos de prueba (4 filas)',
    adaptionFileLabel: 'Archivo',
    adaptionDigestLabel: 'Huella SHA-256',
    adaptionRowsLabel: '{count} filas JSONL',
    adaptionZeroPiiNote:
      'Solo incluye puntuaciones y rangos aproximados en USD; cero texto de llamadas, cuentas o trazos.',
  },
};

const FIXED_CALIBRATION_ISO = '2026-12-27T14:00:00.000Z';
const KNOWN_ADAPTION_SCENARIO_IDS = new Set<string>([
  'calm-utility',
  'parkinsons-clinic-safe',
  'deepfake-grandchild-coercion',
  'remote-access-bank-coaching',
  'live-pad',
]);

function actionToneClass(action: PolicyAction): string {
  if (action === 'ALLOW') return 'kt-ent-pill--teal';
  if (action === 'COERCION_SHIELD_LOCK') return 'kt-ent-pill--vermilion';
  return 'kt-ent-pill--amber';
}

function PassMarkSvg() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="kt-ent-icon--sm">
      <path
        d="M3.5 8.5L6.5 11.5L12.5 4.75"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ActionStatusIcon({ action }: { action: PolicyAction }) {
  if (action === 'ALLOW') return <PassMarkSvg />;
  if (action === 'COERCION_SHIELD_LOCK') return <Lock aria-hidden="true" className="kt-ent-icon--sm" />;
  return <AlertTriangle aria-hidden="true" className="kt-ent-icon--sm" />;
}

function CopyCheckIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="kt-ent-check-svg">
      <path
        d="M4.5 10.5L8.25 14.25L15.5 6.5"
        pathLength={1}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="kt-check-path"
      />
    </svg>
  );
}

export function SdkIntegrationDrawer({
  decision,
  attestation = null,
  metrics,
  duress,
  context,
  transfer,
  scenarioId,
  extraExportItems,
  lang = 'en',
  t: tProp,
  translate,
}: SdkIntegrationDrawerProps) {
  const baseId = useId();
  const [activeTab, setActiveTab] = useState<SdkTabId>('ts-sdk');
  const [exportFullSuite, setExportFullSuite] = useState<boolean>(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef<boolean>(true);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const tr: TranslateFn = useMemo(
    () => translate ?? tProp ?? ((key, params) => defaultTranslate(lang, key, params)),
    [translate, tProp, lang],
  );
  const copy = SDK_COPY[lang] ?? SDK_COPY.en;

  const activeDuress = duress ?? decision.duress;
  const activeContext = context ?? decision.context;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const triggerCopy = async (key: string, content: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(content);
      }
      if (!mountedRef.current) return;
      setCopiedKey(key);
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        if (mountedRef.current) {
          setCopiedKey(null);
        }
      }, 1800);
    } catch {
      if (mountedRef.current) {
        setCopiedKey(null);
      }
    }
  };

  const effectivePayload = useMemo(() => {
    if (attestation) return attestation.payload;
    return buildAttestationPayload(decision, FIXED_CALIBRATION_ISO);
  }, [attestation, decision]);

  const signaturePreview = attestation
    ? `${attestation.signatureB64.slice(0, 36)}...`
    : 'pending-webcrypto-es256-enclave-signature';

  const thumbprint = attestation
    ? attestation.fingerprintSha256.slice(0, 24)
    : decision.agentConsensusHash.slice(0, 24);

  const tsSdkSnippet = useMemo(() => {
    const peakLine = metrics
      ? `// Active stroke: peak=${metrics.tremorPeakHz.toFixed(2)} Hz, 1€ jitter_suppression=${metrics.jitterSuppressionPct.toFixed(1)}%`
      : `// Active verdict: motor=${activeDuress.motorVerdict}, duress_p=${activeDuress.duressProbability.toFixed(4)}`;
    const bandLabel = amountBand(transfer?.amountUsd ?? 4800);

    return [
      `import { createKineTrustEnclave, toWebhookDecision } from '@kinetrust/edge-sdk';`,
      ``,
      `const enclave = await createKineTrustEnclave({`,
      `  baselineProfileId: ${JSON.stringify(activeDuress.baselineId)},`,
      `  calmModeAutoTrigger: true, // WCAG 2.2 AAA >=56px targets under duress or tremor`,
      `});`,
      ``,
      `${peakLine}`,
      `const { decision, attestation } = await enclave.evaluateAndSign({`,
      `  samples: confirmationPad.getStrokeSamples(),`,
      `  transfer: {`,
      `    channel: ${JSON.stringify(transfer?.channel ?? 'fps')},`,
      `    payeeCategory: ${JSON.stringify(transfer?.payeeCategory ?? 'unknown_individual')},`,
      `    isNewPayee: ${String(Boolean(transfer?.isNewPayee ?? true))},`,
      `    amountUsd: checkoutForm.getNormalisedUsd(), // active band: ${JSON.stringify(bandLabel)} USD`,
      `  },`,
      `});`,
      ``,
      `// Live evaluation output -> HTTP ${decision.httpStatus} (${decision.action}) in ${decision.totalLatencyMs.toFixed(2)} ms`,
      `// attestationId: ${JSON.stringify(effectivePayload.attestationId)} | equityProtected: ${String(decision.equityOverrideApplied)}`,
      `if (decision.httpStatus === 202) {`,
      `  // Render neutral clearing screen so AnyDesk screen-sharers are not tipped off`,
      `  return renderNeutralClearingHold(decision.otDeescalationPlan, decision.caregiverRiskToken);`,
      `}`,
      `if (decision.httpStatus === 403) {`,
      `  return lockCoercedTransfer(decision.regulatoryTags);`,
      `}`,
      `await bankGateway.submitWithHeaders('/v1/payments/execute', {`,
      `  headers: {`,
      `    'X-KineTrust-Attestation': attestation.signatureB64,`,
      `    'X-KineTrust-Sig-Alg': 'ES256',`,
      `    'X-KineTrust-PII': 'none',`,
      `  },`,
      `  body: toWebhookDecision(decision),`,
      `});`,
    ].join('\n');
  }, [metrics, activeDuress, transfer, decision, effectivePayload]);

  const retryAfterSeconds = decision.otDeescalationPlan.coolingOffMinutes * 60;

  const webhookPayloadJson = useMemo(() => {
    const redacted = toWebhookDecision(decision);
    return JSON.stringify(
      {
        attestationId: effectivePayload.attestationId,
        issuedAtIso: effectivePayload.issuedAtIso,
        piiStatus: 'ZERO_PII_VERIFIED',
        ...redacted,
      },
      null,
      2,
    );
  }, [effectivePayload, decision]);

  const webhookCombinedCopy = useMemo(() => {
    const headerLines = [
      `POST /v1/open-banking/settlement-gate HTTP/1.1`,
      `Content-Type: application/json`,
      `X-KineTrust-Attestation: ${attestation ? attestation.signatureB64 : signaturePreview}`,
      `X-KineTrust-Key-Thumbprint: sha256:${thumbprint}`,
      `X-KineTrust-Sig-Alg: ES256`,
      `X-KineTrust-PII: none`,
      `X-KineTrust-Policy-HTTP: ${decision.httpStatus}`,
    ];
    if (decision.httpStatus === 202 && retryAfterSeconds > 0) {
      headerLines.push(`Retry-After: ${retryAfterSeconds}`);
    }
    return [...headerLines, '', webhookPayloadJson].join('\n');
  }, [attestation, signaturePreview, thumbprint, decision.httpStatus, retryAfterSeconds, webhookPayloadJson]);

  const w3cVcEnvelope = useMemo(() => {
    const issuedMs = Date.parse(effectivePayload.issuedAtIso);
    const validUntilIso = Number.isFinite(issuedMs)
      ? new Date(issuedMs + 60_000).toISOString()
      : '2026-12-27T14:01:00.000Z';

    const vc = {
      '@context': ['https://www.w3.org/ns/credentials/v2'],
      id: `urn:kinetrust:${effectivePayload.attestationId}`,
      type: ['VerifiableCredential', 'HumanNonCoercionAuthorization'],
      issuer: `did:kinetrust:enclave:sha256:${thumbprint}`,
      validFrom: effectivePayload.issuedAtIso,
      validUntil: validUntilIso,
      credentialSubject: {
        delegationChannel: 'ai_agent_payout',
        humanPresenceVerified: true,
        nonCoercedAuthorization: decision.httpStatus === 200,
        agentExecutionPermitted: decision.httpStatus === 200,
        policyAction: decision.action,
        httpStatus: decision.httpStatus,
        chronicTremorEquityProtected: decision.equityOverrideApplied,
        motorVerdict: activeDuress.motorVerdict,
        duressProbability: Number(activeDuress.duressProbability.toFixed(4)),
        scamContextRiskScore: activeContext.contextRiskScore,
        regulatoryBindings: decision.regulatoryTags,
        piiDisclosure: 'ZERO_PII_SELECTIVE_DISCLOSURE',
      },
      proof: {
        type: 'DataIntegrityProof',
        cryptosuite: 'ecdsa-rdfc-2019',
        created: effectivePayload.issuedAtIso,
        verificationMethod: `did:kinetrust:enclave:sha256:${thumbprint}#es256-key-1`,
        proofPurpose: 'assertionMethod',
        agentConsensusSha256: decision.agentConsensusHash,
        proofValue: attestation ? attestation.signatureB64 : signaturePreview,
      },
    };

    return [
      `// Autonomous AI payment agent pre-execution policy guard`,
      `export async function assertHumanNonCoercedPayout(vc: HumanNonCoercionVC) {`,
      `  const validSig = await verifyDataIntegrityEs256(vc);`,
      `  if (!validSig || !vc.credentialSubject.agentExecutionPermitted) {`,
      `    throw new AgentGovernanceHaltError(vc.credentialSubject.policyAction); // Active: ${decision.action} (HTTP ${decision.httpStatus})`,
      `  }`,
      `}`,
      ``,
      canonicalJson(vc) ? JSON.stringify(vc, null, 2) : '',
    ].join('\n');
  }, [effectivePayload, thumbprint, decision, activeDuress, activeContext, attestation, signaturePreview]);

  const adaptionExport = useMemo(() => {
    const activeTransfer: Pick<TransferContext, 'amountUsd' | 'channel' | 'payeeCategory' | 'isNewPayee'> =
      transfer ?? {
        amountUsd: decision.action === 'ALLOW' ? 185 : 4800,
        channel: decision.action === 'ALLOW' ? 'fps' : 'wire',
        payeeCategory: decision.equityOverrideApplied ? 'clinic_verified' : 'unknown_individual',
        isNewPayee: decision.action !== 'ALLOW',
      };

    if (!exportFullSuite) {
      const safeScenarioId =
        scenarioId && KNOWN_ADAPTION_SCENARIO_IDS.has(scenarioId) ? scenarioId : 'live-pad';
      return buildAdaptionJsonl([
        {
          decision,
          transfer: activeTransfer,
          scenarioId: safeScenarioId,
        },
      ]);
    }

    if (extraExportItems && extraExportItems.length > 0) {
      return buildAdaptionJsonl(extraExportItems);
    }

    const suiteItems: AdaptionExportItem[] = SCENARIOS.map((sc) => {
      const run = runScenario(sc.id, { nowIso: FIXED_CALIBRATION_ISO });
      return {
        decision: run,
        transfer: sc.transfer,
        scenarioId: sc.id,
      };
    });
    return buildAdaptionJsonl(suiteItems);
  }, [decision, transfer, scenarioId, exportFullSuite, extraExportItems]);

  const handleDownloadJsonl = () => {
    const blob = new Blob([adaptionExport.jsonl], { type: 'application/x-ndjson;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = adaptionExport.fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const tabs: Array<{ id: SdkTabId; testId: string; label: string; Icon: typeof Code2 }> = [
    { id: 'ts-sdk', testId: 'sdk-tab-ts', label: copy.tabTs, Icon: Code2 },
    { id: 'webhook', testId: 'sdk-tab-webhook', label: copy.tabWebhook, Icon: Webhook },
    { id: 'w3c-vc', testId: 'sdk-tab-vc', label: copy.tabVc, Icon: Bot },
    { id: 'adaption-jsonl', testId: 'sdk-tab-jsonl', label: copy.tabAdaption, Icon: Database },
  ];

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = tabs.length - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(tabs[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <section
      className="kt-ent-card"
      data-testid="sdk-integration-drawer"
      aria-labelledby={`${baseId}-sdk-title`}
    >
      <header className="kt-ent-header">
        <div className="kt-ent-header__titles">
          <h2 id={`${baseId}-sdk-title`} className="kt-ent-title">
            {copy.title}
          </h2>
          <p className="kt-ent-subtitle">{copy.subtitle}</p>
        </div>
        <div className="kt-ent-badges">
          <span className={`kt-ent-pill ${actionToneClass(decision.action)}`}>
            <ActionStatusIcon action={decision.action} />
            <span>{tr(`action.${decision.action}`)}</span>
            <span className="kt-num">{tr('action.http', { status: decision.httpStatus })}</span>
          </span>
          <span className="kt-ent-pill kt-num">
            {copy.slaBadge.replace('{ms}', decision.totalLatencyMs.toFixed(2))}
          </span>
          <span className="kt-ent-pill kt-ent-pill--cobalt">
            <KeyRound aria-hidden="true" className="kt-ent-icon--sm" />
            <span className="kt-num">{copy.piiBadge}</span>
          </span>
        </div>
      </header>

      <div className="kt-ent-tablist" role="tablist" aria-label={copy.title}>
        {tabs.map((tab, idx) => {
          const selected = activeTab === tab.id;
          const Icon = tab.Icon;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`${baseId}-tab-${tab.id}`}
              data-testid={tab.testId}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              className="kt-ent-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              <Icon aria-hidden="true" className="kt-ent-icon" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div
        id={`${baseId}-panel-ts-sdk`}
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-ts-sdk`}
        hidden={activeTab !== 'ts-sdk'}
        className="kt-ent-tabpanel"
      >
        <div className="kt-ent-toolbar">
          <div className="kt-ent-meta-row">
            <span className="kt-ent-pill kt-num">{copy.tsPackage}</span>
            <span className="kt-ent-pill">{copy.tsRuntime}</span>
          </div>
          <div className="kt-ent-actions">
            <button
              type="button"
              className={`kt-ent-btn ${copiedKey === 'ts-sdk' ? 'kt-ent-btn--copied' : 'kt-ent-btn--primary'}`}
              onClick={() => triggerCopy('ts-sdk', tsSdkSnippet)}
            >
              {copiedKey === 'ts-sdk' ? <CopyCheckIcon /> : <Copy aria-hidden="true" className="kt-ent-icon" />}
              <span>{copiedKey === 'ts-sdk' ? copy.copied : copy.copySnippet}</span>
            </button>
          </div>
        </div>
        <pre className="kt-ent-code">
          <code>{tsSdkSnippet}</code>
        </pre>
      </div>

      <div
        id={`${baseId}-panel-webhook`}
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-webhook`}
        hidden={activeTab !== 'webhook'}
        className="kt-ent-tabpanel"
      >
        <div className="kt-ent-toolbar">
          <div className="kt-ent-meta-row">
            <span>{copy.webhookHeadersTitle}</span>
            <span className="kt-ent-pill kt-num">{effectivePayload.attestationId}</span>
          </div>
          <div className="kt-ent-actions">
            <button
              type="button"
              className={`kt-ent-btn ${copiedKey === 'webhook' ? 'kt-ent-btn--copied' : 'kt-ent-btn--primary'}`}
              onClick={() => triggerCopy('webhook', webhookCombinedCopy)}
            >
              {copiedKey === 'webhook' ? <CopyCheckIcon /> : <Copy aria-hidden="true" className="kt-ent-icon" />}
              <span>{copiedKey === 'webhook' ? copy.copied : copy.copySnippet}</span>
            </button>
          </div>
        </div>

        <div className="kt-ent-split-2">
          <div className="kt-ent-well">
            <dl className="kt-ent-kv-list">
              <dt>X-KineTrust-Attestation</dt>
              <dd>{signaturePreview}</dd>
              <dt>X-KineTrust-Sig-Alg</dt>
              <dd>ES256 (ECDSA P-256 / SHA-256)</dd>
              <dt>X-KineTrust-Key-Thumbprint</dt>
              <dd>sha256:{thumbprint}</dd>
              <dt>X-KineTrust-PII</dt>
              <dd>none (ZERO_PII_VERIFIED)</dd>
              <dt>X-KineTrust-Policy-HTTP</dt>
              <dd>
                HTTP {decision.httpStatus} ({decision.action})
              </dd>
              {decision.httpStatus === 202 && retryAfterSeconds > 0 && (
                <>
                  <dt>Retry-After</dt>
                  <dd>{retryAfterSeconds}s</dd>
                </>
              )}
            </dl>
          </div>
          <div className="kt-ent-well">
            <dl className="kt-ent-kv-list">
              <dt>{tr('governance.regulatory')}</dt>
              <dd>{decision.regulatoryTags.join(', ')}</dd>
              <dt>{tr('metric.duressProbability')}</dt>
              <dd>
                {activeDuress.duressProbability.toFixed(4)} ({tr('metric.legacyProbability')}:{' '}
                {activeDuress.legacyPopulationProbability.toFixed(3)})
              </dd>
              <dt>{tr('metric.contextRisk')}</dt>
              <dd>{activeContext.contextRiskScore} / 100</dd>
            </dl>
          </div>
        </div>

        <pre className="kt-ent-code" aria-label={copy.webhookBodyTitle}>
          <code>{webhookPayloadJson}</code>
        </pre>

        <div className="kt-ent-http-grid">
          <div className={`kt-ent-http-item ${decision.httpStatus === 200 ? 'kt-ent-http-item--current' : ''}`}>
            <span className="kt-ent-http-code">HTTP 200 ALLOW</span>
            <p className="kt-ent-http-desc">{copy.http200Desc}</p>
          </div>
          <div className={`kt-ent-http-item ${decision.httpStatus === 202 ? 'kt-ent-http-item--current' : ''}`}>
            <span className="kt-ent-http-code">HTTP 202 SILENT_GUARDIAN_HOLD</span>
            <p className="kt-ent-http-desc">{copy.http202Desc}</p>
          </div>
          <div className={`kt-ent-http-item ${decision.httpStatus === 403 ? 'kt-ent-http-item--current' : ''}`}>
            <span className="kt-ent-http-code">HTTP 403 COERCION_SHIELD_LOCK</span>
            <p className="kt-ent-http-desc">{copy.http403Desc}</p>
          </div>
        </div>
      </div>

      <div
        id={`${baseId}-panel-w3c-vc`}
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-w3c-vc`}
        hidden={activeTab !== 'w3c-vc'}
        className="kt-ent-tabpanel"
      >
        <div className="kt-ent-toolbar">
          <div className="kt-ent-meta-row">
            <span>{copy.vcPermitLabel}:</span>
            <span
              className={`kt-ent-pill ${
                decision.httpStatus === 200 ? 'kt-ent-pill--teal' : 'kt-ent-pill--vermilion'
              }`}
            >
              {decision.httpStatus === 200 ? (
                <PassMarkSvg />
              ) : (
                <Lock aria-hidden="true" className="kt-ent-icon--sm" />
              )}
              <span>{decision.httpStatus === 200 ? copy.vcPermitted : copy.vcBlocked}</span>
            </span>
          </div>
          <div className="kt-ent-actions">
            <button
              type="button"
              className={`kt-ent-btn ${copiedKey === 'w3c-vc' ? 'kt-ent-btn--copied' : 'kt-ent-btn--primary'}`}
              onClick={() => triggerCopy('w3c-vc', w3cVcEnvelope)}
            >
              {copiedKey === 'w3c-vc' ? <CopyCheckIcon /> : <Copy aria-hidden="true" className="kt-ent-icon" />}
              <span>{copiedKey === 'w3c-vc' ? copy.copied : copy.copySnippet}</span>
            </button>
          </div>
        </div>
        <p className="kt-ent-subtitle">{copy.vcMeta}</p>
        <pre className="kt-ent-code">
          <code>{w3cVcEnvelope}</code>
        </pre>
      </div>

      <div
        id={`${baseId}-panel-adaption-jsonl`}
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-adaption-jsonl`}
        hidden={activeTab !== 'adaption-jsonl'}
        className="kt-ent-tabpanel"
      >
        <div className="kt-ent-toolbar">
          <div className="kt-ent-actions" role="group" aria-label={tr('governance.export')}>
            <button
              type="button"
              className={`kt-ent-btn ${!exportFullSuite ? 'kt-ent-btn--active' : ''}`}
              aria-pressed={!exportFullSuite}
              onClick={() => setExportFullSuite(false)}
            >
              {copy.adaptionScopeActive}
            </button>
            <button
              type="button"
              className={`kt-ent-btn ${exportFullSuite ? 'kt-ent-btn--active' : ''}`}
              aria-pressed={exportFullSuite}
              onClick={() => setExportFullSuite(true)}
            >
              {copy.adaptionScopeSuite}
            </button>
          </div>
          <div className="kt-ent-actions">
            <button
              type="button"
              className={`kt-ent-btn ${copiedKey === 'adaption' ? 'kt-ent-btn--copied' : ''}`}
              onClick={() => triggerCopy('adaption', adaptionExport.jsonl)}
            >
              {copiedKey === 'adaption' ? <CopyCheckIcon /> : <Copy aria-hidden="true" className="kt-ent-icon" />}
              <span>{copiedKey === 'adaption' ? copy.copied : copy.copySnippet}</span>
            </button>
            <button
              type="button"
              data-testid="download-jsonl-btn"
              className="kt-ent-btn kt-ent-btn--primary"
              onClick={handleDownloadJsonl}
            >
              <Download aria-hidden="true" className="kt-ent-icon" />
              <span>{copy.downloadJsonl}</span>
            </button>
          </div>
        </div>

        <div className="kt-ent-well">
          <dl className="kt-ent-kv-list">
            <dt>{copy.adaptionFileLabel}</dt>
            <dd>
              {adaptionExport.fileName} ({copy.adaptionRowsLabel.replace('{count}', String(adaptionExport.lineCount))})
            </dd>
            <dt>{copy.adaptionDigestLabel}</dt>
            <dd>{adaptionExport.sha256}</dd>
            <dt>{tr('governance.piiStatus')}</dt>
            <dd>{copy.adaptionZeroPiiNote}</dd>
          </dl>
        </div>

        <pre className="kt-ent-code">
          <code>{adaptionExport.jsonl}</code>
        </pre>
      </div>
    </section>
  );
}

export default SdkIntegrationDrawer;
