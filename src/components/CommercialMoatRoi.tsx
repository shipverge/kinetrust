/**
 * Commercialization, Competitive Moat & 5-Year Bank Savings Simulator (5-Language Plain-Language Edition)
 *  - Section 1: 6-row comparison vs BioCatch ($1.3B Permira buyout), FIDO2/FaceID/OTP,
 *    panic-PIN apps, and open-source mouse/keystroke trackers, plus 4 verified regulatory rules.
 *  - Section 2: Interactive 5-year scam-refund & false-lockout savings simulator
 *    powered by `computeRoi` with pure SVG geometry (zero inline styles).
 */
import { useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  KeyRound,
  Minus,
  RotateCcw,
  Scale,
  XCircle,
} from 'lucide-react';
import type { RoiInputs } from '../types/kinetrust';
import { ADOPTION_RAMP, DEFAULT_ROI_INPUTS, computeRoi } from '../engine';
import { t as defaultTranslate, type Lang, type TranslationKey } from '../i18n/translations';
import '../styles/enterprise.css';

export type TranslateFn = (
  key: TranslationKey | string,
  params?: Record<string, string | number>,
) => string;

export interface CommercialMoatRoiProps {
  lang?: Lang;
  t?: TranslateFn;
  translate?: TranslateFn;
  initialInputs?: Partial<RoiInputs>;
}

type CellGrade = 'pass' | 'warn' | 'fail' | 'neutral';

interface MoatCell {
  grade: CellGrade;
  verdict: string;
  note: string;
}

interface MoatRow {
  id: string;
  dimension: string;
  sub: string;
  kinetrust: MoatCell;
  biocatch: MoatCell;
  fidoOtp: MoatCell;
  duressPin: MoatCell;
  ossTrackers: MoatCell;
}

type PresetTierId = 'hk-money-safe' | 'uk-psr-ps247' | 'sg-mas-srf';

interface BankTierPreset {
  id: PresetTierId;
  labels: Record<Lang, string>;
  inputs: RoiInputs;
}

const BANK_PRESETS: BankTierPreset[] = [
  {
    id: 'hk-money-safe',
    labels: {
      en: 'HK retail bank (HKMA Money Safe)',
      'zh-HK': '香港零售銀行（金管局智安存 Money Safe）',
      'zh-CN': '香港零售银行（金管局智安存 Money Safe）',
      ja: '香港リテール銀行（HKMA Money Safe）',
      es: 'Banco minorista de Hong Kong (HKMA Money Safe)',
    },
    inputs: {
      customers: 1_200_000,
      annualAppFraudLossUsd: 22_000_000,
      coercedShare: 0.45,
      interceptionRate: 0.38,
      bankReimbursementShare: 0.35,
      motorConditionPrevalence: 0.035,
      legacyFalseDeclinesPerYear: 2,
      costPerFalseDeclineUsd: 20,
      falseDeclineReduction: 0.65,
      annualPlatformCostUsd: 480_000,
      integrationCostUsd: 600_000,
      discountRate: 0.08,
    },
  },
  {
    id: 'uk-psr-ps247',
    labels: {
      en: 'UK high-street bank (PSR PS24/7)',
      'zh-HK': '英國主要零售銀行（PSR PS24/7 強制退款）',
      'zh-CN': '英国主要零售银行（PSR PS24/7 强制赔付）',
      ja: '英国大手リテール銀行（PSR PS24/7 補償規定）',
      es: 'Banco minorista del Reino Unido (PSR PS24/7)',
    },
    inputs: {
      customers: 2_500_000,
      annualAppFraudLossUsd: 36_000_000,
      coercedShare: 0.42,
      interceptionRate: 0.38,
      bankReimbursementShare: 0.5,
      motorConditionPrevalence: 0.032,
      legacyFalseDeclinesPerYear: 2,
      costPerFalseDeclineUsd: 22,
      falseDeclineReduction: 0.65,
      annualPlatformCostUsd: 720_000,
      integrationCostUsd: 850_000,
      discountRate: 0.08,
    },
  },
  {
    id: 'sg-mas-srf',
    labels: {
      en: 'Regional digital bank (MAS SRF)',
      'zh-HK': '區域數碼銀行（新加坡 MAS 共同責任框架）',
      'zh-CN': '区域数字银行（新加坡 MAS 共同责任框架）',
      ja: '地域デジタル銀行（シンガポール MAS SRF）',
      es: 'Banco digital regional (MAS SRF de Singapur)',
    },
    inputs: {
      customers: 800_000,
      annualAppFraudLossUsd: 12_000_000,
      coercedShare: 0.4,
      interceptionRate: 0.35,
      bankReimbursementShare: 0.4,
      motorConditionPrevalence: 0.028,
      legacyFalseDeclinesPerYear: 2,
      costPerFalseDeclineUsd: 16,
      falseDeclineReduction: 0.6,
      annualPlatformCostUsd: 340_000,
      integrationCostUsd: 420_000,
      discountRate: 0.08,
    },
  },
];

const MOAT_ROWS: Record<Lang, MoatRow[]> = {
  en: [
    {
      id: 'coerced-app',
      dimension: 'Catching live phone-coached scams',
      sub: 'When the real account owner is pressured on a call',
      kinetrust: {
        grade: 'pass',
        verdict: 'Stress tremor + scam words',
        note: 'Reads 9 to 14 Hz stress shake, mid-stroke coaching pauses, and English/Chinese scam phrases.',
      },
      biocatch: {
        grade: 'warn',
        verdict: 'Cloud session checks',
        note: 'Spots unusual session behavior in the cloud, without local tremor band separation.',
      },
      fidoOtp: {
        grade: 'fail',
        verdict: 'Lets 100% through',
        note: 'FaceID and passkeys confirm who holds the phone, not whether someone is pressuring them.',
      },
      duressPin: {
        grade: 'fail',
        verdict: 'Never typed in scams',
        note: 'Victims believe the family or police emergency is real, so they never enter a secret panic code.',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: 'Bot checks only',
        note: 'Separates bots from humans; a pressured human customer passes.',
      },
    },
    {
      id: 'neuro-equity',
      dimension: 'Zero unfair lockouts for Parkinson’s & tremor',
      sub: 'Fairness for 4 to 6 Hz Parkinson’s and 6 to 9 Hz essential tremor',
      kinetrust: {
        grade: 'pass',
        verdict: 'Personal baseline check',
        note: 'Learns each person’s steady tremor + 1€ smoothing, while still catching sudden panic spikes.',
      },
      biocatch: {
        grade: 'fail',
        verdict: 'False-lockout risk',
        note: 'Population averages can misread steady 4 to 9 Hz hand tremor as account-takeover risk.',
      },
      fidoOtp: {
        grade: 'warn',
        verdict: 'Countdown stress',
        note: 'FaceID works, yet short SMS code timers and tiny buttons frustrate shaky hands.',
      },
      duressPin: {
        grade: 'fail',
        verdict: 'Accidental lockouts',
        note: 'Secret typing speeds misfire when Parkinson’s medication wears off.',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: 'Flags tremor as a bot',
        note: 'Treats curved finger paths and slower key taps as suspicious.',
      },
    },
    {
      id: 'zero-pii-edge',
      dimension: 'Zero personal data sent to the cloud',
      sub: 'Meets GDPR, BIPA, and Hong Kong PDPO privacy rules',
      kinetrust: {
        grade: 'pass',
        verdict: '100% on your device',
        note: 'connect-src none; raw finger strokes, camera frames, and call text never leave browser memory.',
      },
      biocatch: {
        grade: 'fail',
        verdict: 'Streams to vendor cloud',
        note: 'Sends continuous touch, mouse, and typing streams to external servers.',
      },
      fidoOtp: {
        grade: 'pass',
        verdict: 'On-device passkey',
        note: 'Passkey secret stays in phone hardware (SMS codes can still be read aloud to scammers).',
      },
      duressPin: {
        grade: 'warn',
        verdict: 'Stored on server',
        note: 'Keeps extra panic PINs on backend login servers.',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: 'Uploads raw coordinates',
        note: 'Usually posts raw mouse coordinates and key timings to a server.',
      },
    },
    {
      id: 'tip-off-shield',
      dimension: 'Safe when a scammer watches your screen',
      sub: 'Protects victims during AnyDesk or screen-sharing calls',
      kinetrust: {
        grade: 'pass',
        verdict: 'Quiet HTTP 202 split view',
        note: 'Shows a calm routine check + breathing guide to the customer; keeps scam clues on the bank side.',
      },
      biocatch: {
        grade: 'warn',
        verdict: 'Depends on bank screen',
        note: 'Returns a risk score that banks often turn into a bright red Fraud Blocked alert.',
      },
      fidoOtp: {
        grade: 'fail',
        verdict: 'Codes visible on screen',
        note: 'Shows one-time codes and approval popups right on the shared screen.',
      },
      duressPin: {
        grade: 'warn',
        verdict: 'Manual secret code only',
        note: 'Only hides the alert if the victim realises it is a scam in time.',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: 'Abrupt block popup',
        note: 'Immediate rejection tells the watching scammer right away.',
      },
    },
    {
      id: 'ecdsa-attestation',
      dimension: 'Tamper-proof ECDSA signed receipt',
      sub: 'Verifiable cryptographic proof for bank audits',
      kinetrust: {
        grade: 'pass',
        verdict: 'ES256 + W3C VC 2.0',
        note: 'Non-exportable Web Crypto P-256 key signs scores and rule codes with zero personal data.',
      },
      biocatch: {
        grade: 'neutral',
        verdict: 'Vendor API score',
        note: 'Server-side risk number rather than a client-signed W3C credential.',
      },
      fidoOtp: {
        grade: 'warn',
        verdict: 'Website login proof only',
        note: 'Proves the website and device key, with no check for human coercion.',
      },
      duressPin: {
        grade: 'fail',
        verdict: 'Plain database flag',
        note: 'Simple true/false server record with no cryptographic signature.',
      },
      ossTrackers: {
        grade: 'neutral',
        verdict: 'Short captcha token',
        note: 'Temporary bot-check token with no clinical fairness or regulatory tags.',
      },
    },
    {
      id: 'ai-agent-guard',
      dimension: 'Safety check for AI payment agents',
      sub: 'Confirms a calm human approved high-value AI payouts',
      kinetrust: {
        grade: 'pass',
        verdict: 'Built-in agent gate',
        note: '60-second W3C VC 2.0 proof blocks AI agent payouts if the human approver is under pressure.',
      },
      biocatch: {
        grade: 'fail',
        verdict: 'Human browser sessions only',
        note: 'Built for traditional web/app sessions rather than delegated AI agent payouts.',
      },
      fidoOtp: {
        grade: 'warn',
        verdict: 'Pressured tap still passes',
        note: 'A coerced customer can still tap FaceID to approve an AI agent transfer.',
      },
      duressPin: {
        grade: 'fail',
        verdict: 'No agent support',
        note: 'Does not connect to MCP or autonomous AI payment tools.',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: 'Blocks helpful AI agents',
        note: 'Anti-bot rules block legitimate AI agents without checking human safety.',
      },
    },
  ],
  'zh-HK': [
    {
      id: 'coerced-app',
      dimension: '攔截電話即時教路騙案',
      sub: '真實戶主自己拿著手機，但被騙徒在電話一步步逼迫',
      kinetrust: {
        grade: 'pass',
        verdict: '緊張手震 + 詐騙字眼',
        note: '同時分析 9 至 14 Hz 緊張微震、聽指示時的中途停頓，以及中英粵詐騙字句。',
      },
      biocatch: {
        grade: 'warn',
        verdict: '雲端操作異常檢查',
        note: '在雲端偵測異常操作，但未能於本機分開慢性手震與突發受驚。',
      },
      fidoOtp: {
        grade: 'fail',
        verdict: '100% 照樣放行',
        note: 'FaceID 與通行密鑰只確認是本人解鎖，分辨不到事主正受人威逼。',
      },
      duressPin: {
        grade: 'fail',
        verdict: '受騙時根本不會輸入',
        note: '事主深信孫仔出事或戶口被查是真的，不會想到輸入秘密求救密碼。',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: '只識分辨機械人',
        note: '只檢查是否真人操作；受騙的真實戶主會順利通過。',
      },
    },
    {
      id: 'neuro-equity',
      dimension: '柏金遜及長期手震零誤鎖',
      sub: '公平保障 4 至 6 Hz 柏金遜及 6 至 9 Hz 原發性手震人士',
      kinetrust: {
        grade: 'pass',
        verdict: '認得個人平時基線',
        note: '記住每個人平時的穩定手震並以 1€ 濾波減抖，但遇上真受逼迫仍能即時識別。',
      },
      biocatch: {
        grade: 'fail',
        verdict: '容易誤當異常鎖戶',
        note: '以大眾平均標準評分，容易把 4 至 9 Hz 長期手震誤判為高風險異常。',
      },
      fidoOtp: {
        grade: 'warn',
        verdict: '倒數時限造成壓力',
        note: '生物解鎖可用，但短訊驗證碼限時太短、按鈕太細，對手震長者不友善。',
      },
      duressPin: {
        grade: 'fail',
        verdict: '藥效減退時易誤觸',
        note: '柏金遜藥效減退時手部節奏改變，容易誤觸按鍵節奏鎖死戶口。',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: '把手震當成機械人',
        note: '把彎曲滑動軌跡與按鍵時間差異直接當成可疑流量攔截。',
      },
    },
    {
      id: 'zero-pii-edge',
      dimension: '零個人資料上傳雲端',
      sub: '符合 GDPR、BIPA 及香港私隱條例要求',
      kinetrust: {
        grade: 'pass',
        verdict: '100% 留在本機運算',
        note: 'connect-src none；手指筆劃、鏡頭畫面及對話文字絕不離開瀏覽器記憶體。',
      },
      biocatch: {
        grade: 'fail',
        verdict: '持續傳送至廠商雲端',
        note: '把滑鼠、觸控及打字動作持續上傳到外部雲端伺服器。',
      },
      fidoOtp: {
        grade: 'pass',
        verdict: '密鑰留在手機硬件',
        note: '通行密鑰私鑰留在手機內（但短訊驗證碼仍可能被騙徒哄騙讀出）。',
      },
      duressPin: {
        grade: 'warn',
        verdict: '求救碼存於伺服器',
        note: '需要在後端伺服器額外儲存第二組求救密碼。',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: '上傳原始軌跡座標',
        note: '通常把原始滑動座標與按鍵時間陣列直接傳送到後端。',
      },
    },
    {
      id: 'tip-off-shield',
      dimension: '螢幕分享防驚動保護',
      sub: '騙徒透過 AnyDesk 偷看螢幕時保障事主安全',
      kinetrust: {
        grade: 'pass',
        verdict: 'HTTP 202 雙畫面保護',
        note: '客戶畫面只顯示平和的例行核對與呼吸練習；詐騙線索只留在銀行內部畫面。',
      },
      biocatch: {
        grade: 'warn',
        verdict: '視乎銀行畫面設計',
        note: '回傳高風險分數後，銀行常直接彈出紅色「交易被拒」警告，驚動騙徒。',
      },
      fidoOtp: {
        grade: 'fail',
        verdict: '驗證碼直接在螢幕顯示',
        note: '在被偷看的螢幕上直接彈出一次性密碼及授權提示。',
      },
      duressPin: {
        grade: 'warn',
        verdict: '靠事主自己醒覺輸入',
        note: '只有事主及時識破騙局並輸入秘密求救碼，才會進入靜默模式。',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: '直接彈出攔截視窗',
        note: '即時拒絕驗證會令正在監看螢幕的騙徒馬上知悉。',
      },
    },
    {
      id: 'ecdsa-attestation',
      dimension: '防篡改 ECDSA 數碼簽署憑證',
      sub: '可供銀行審計核實的密碼學證明',
      kinetrust: {
        grade: 'pass',
        verdict: 'ES256 + W3C VC 2.0',
        note: '以不可匯出的 Web Crypto P-256 金鑰簽署風險分數與合規標籤，零個人資料。',
      },
      biocatch: {
        grade: 'neutral',
        verdict: '廠商伺服器分數',
        note: '由廠商 API 回傳風險數字，並非客戶端簽署的 W3C 憑證。',
      },
      fidoOtp: {
        grade: 'warn',
        verdict: '只證明網站及解鎖',
        note: '只驗證登入網域與裝置金鑰，不含是否受逼迫的安全證明。',
      },
      duressPin: {
        grade: 'fail',
        verdict: '普通資料庫標記',
        note: '只是後端一個布林紀錄，沒有密碼學簽署。',
      },
      ossTrackers: {
        grade: 'neutral',
        verdict: '短效驗證碼權杖',
        note: '臨時防機械人權杖，不含臨床公平或監管合規紀錄。',
      },
    },
    {
      id: 'ai-agent-guard',
      dimension: 'AI 付款代理安全把關',
      sub: '確保大額 AI 代付背後是真人平穩授權',
      kinetrust: {
        grade: 'pass',
        verdict: '內置 AI 代理防護閘',
        note: '60 秒短效 W3C VC 2.0 憑證，一旦偵測到授權人受壓即中止 AI 自動轉賬。',
      },
      biocatch: {
        grade: 'fail',
        verdict: '只支援傳統網頁操作',
        note: '針對人類在網頁或 App 操作設計，未支援 AI 代理代付流程。',
      },
      fidoOtp: {
        grade: 'warn',
        verdict: '受壓點擊照樣通過',
        note: '事主受騙時按指示用 FaceID 確認，AI 代理仍會照樣轉錢。',
      },
      duressPin: {
        grade: 'fail',
        verdict: '不支援 AI 代理協議',
        note: '無法連接 MCP 或自主 AI 付款工具流程。',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: '誤封正常的 AI 代理',
        note: '防機械人規則會擋住合法 AI 代理，卻檢查不到人類是否受逼迫。',
      },
    },
  ],
  'zh-CN': [
    {
      id: 'coerced-app',
      dimension: '拦截电话实时诱导诈骗',
      sub: '真实户主本人拿着手机，但正被骗子在电话里步步紧逼',
      kinetrust: {
        grade: 'pass',
        verdict: '紧张手抖 + 诈骗话术',
        note: '同时识别 9 至 14 Hz 紧张微颤、听指令时的中途停顿，以及中英粤诈骗关键词。',
      },
      biocatch: {
        grade: 'warn',
        verdict: '云端会话异常检测',
        note: '在云端识别异常操作，但未在本机区分慢性手抖与突发惊慌。',
      },
      fidoOtp: {
        grade: 'fail',
        verdict: '100% 照常放行',
        note: 'FaceID 与通行密钥只确认是不是本人解锁，看不出当事人正被威胁。',
      },
      duressPin: {
        grade: 'fail',
        verdict: '受骗时根本不会输入',
        note: '受害人以为亲人出事或警方办案是真的，不会主动输入秘密求救码。',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: '只能识别机器人',
        note: '只区分真人还是脚本；被诱导的真实客户会顺利通过。',
      },
    },
    {
      id: 'neuro-equity',
      dimension: '帕金森与慢性手抖零误锁',
      sub: '公平保护 4 至 6 Hz 帕金森与 6 至 9 Hz 特发性震颤人群',
      kinetrust: {
        grade: 'pass',
        verdict: '识别个人平时基线',
        note: '记住每个人平时的稳定手抖并用 1€ 滤波减抖，遇到真正胁迫时照样能拦住。',
      },
      biocatch: {
        grade: 'fail',
        verdict: '容易误判导致锁号',
        note: '按大众平均标准打分，容易把 4 至 9 Hz 慢性手抖误判为盗号风险。',
      },
      fidoOtp: {
        grade: 'warn',
        verdict: '倒计时带来焦虑',
        note: '刷脸可用，但短信验证码限时太紧、按钮太小，对手抖老人不友好。',
      },
      duressPin: {
        grade: 'fail',
        verdict: '药效减退时容易误触',
        note: '帕金森药效减退期动作节奏变化，容易误触按键节奏导致锁死。',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: '把手抖当成异常脚本',
        note: '将弯曲滑动轨迹与按键时间波动直接判为可疑流量。',
      },
    },
    {
      id: 'zero-pii-edge',
      dimension: '零个人数据上传云端',
      sub: '符合 GDPR、BIPA 与香港隐私条例要求',
      kinetrust: {
        grade: 'pass',
        verdict: '100% 本机内存处理',
        note: 'connect-src none；手指轨迹、摄像头画面和通话文字绝不离开浏览器内存。',
      },
      biocatch: {
        grade: 'fail',
        verdict: '持续上传至厂商云端',
        note: '将鼠标、触控与敲击流持续发送到外部云服务器。',
      },
      fidoOtp: {
        grade: 'pass',
        verdict: '密钥留在手机硬件',
        note: '通行密钥私钥留在设备安全芯片内（但短信验证码仍易被骗子套取）。',
      },
      duressPin: {
        grade: 'warn',
        verdict: '求救码存于服务器',
        note: '需在后台认证服务器额外保存第二套求救密码。',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: '上传原始坐标数组',
        note: '通常把原始滑动坐标和按键时间直接发往后台接口。',
      },
    },
    {
      id: 'tip-off-shield',
      dimension: '屏幕共享防惊动保护',
      sub: '骗子通过 AnyDesk 盯着屏幕时保护受害人安全',
      kinetrust: {
        grade: 'pass',
        verdict: 'HTTP 202 双界面隔离',
        note: '客户屏幕只显示平和的常规核验与呼吸引导；诈骗线索仅在银行后台可见。',
      },
      biocatch: {
        grade: 'warn',
        verdict: '取决于银行弹窗设计',
        note: '返回高风险分后，银行常直接弹出红色“交易拦截”警告，惊动监控中的骗子。',
      },
      fidoOtp: {
        grade: 'fail',
        verdict: '验证码直接显示在屏幕',
        note: '在共享屏幕上直接弹出一次性密码与确认窗口。',
      },
      duressPin: {
        grade: 'warn',
        verdict: '依赖受害人自己察觉',
        note: '只有当事人识破骗局并记得输入求救码时，才会进入静默模式。',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: '直接弹出拒绝提示',
        note: '当场报错拦截会让正在看屏幕的骗子立刻发觉。',
      },
    },
    {
      id: 'ecdsa-attestation',
      dimension: '防篡改 ECDSA 数字签名凭证',
      sub: '可供银行审计查验的密码学证明',
      kinetrust: {
        grade: 'pass',
        verdict: 'ES256 + W3C VC 2.0',
        note: '用不可导出的 Web Crypto P-256 密钥签发评分与合规标签，不含个人数据。',
      },
      biocatch: {
        grade: 'neutral',
        verdict: '厂商接口评分',
        note: '由厂商服务器返回风险分数，而非客户端签名的 W3C 凭证。',
      },
      fidoOtp: {
        grade: 'warn',
        verdict: '仅证明网站与设备解锁',
        note: '只验证登录域名与设备密钥，不含非受迫安全声明。',
      },
      duressPin: {
        grade: 'fail',
        verdict: '普通数据库标记',
        note: '仅是后台数据库里的布尔值，没有密码学签名。',
      },
      ossTrackers: {
        grade: 'neutral',
        verdict: '临时验证码令牌',
        note: '短效防机器人令牌，不含医疗公平或监管合规标签。',
      },
    },
    {
      id: 'ai-agent-guard',
      dimension: 'AI 付款代理安全把关',
      sub: '确保大额 AI 自动代付背后是真人平稳授权',
      kinetrust: {
        grade: 'pass',
        verdict: '内置 AI 代理安全闸',
        note: '60 秒短效 W3C VC 2.0 凭证，一旦发现授权人受迫立即中止 AI 代付。',
      },
      biocatch: {
        grade: 'fail',
        verdict: '仅面向传统网页操作',
        note: '围绕人类浏览网页或 App 设计，未覆盖 AI 代理代付协议。',
      },
      fidoOtp: {
        grade: 'warn',
        verdict: '被逼刷脸照样放行',
        note: '受害人被诱导点击确认后，AI 代理仍会照常把钱转走。',
      },
      duressPin: {
        grade: 'fail',
        verdict: '不支持 AI 代理协议',
        note: '无法接入 MCP 或自主 AI 支付工具调用。',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: '误拦正常的 AI 代理',
        note: '反爬虫规则会拦住合法 AI 代理，却查不出人类是否正被胁迫。',
      },
    },
  ],
  ja: [
    {
      id: 'coerced-app',
      dimension: '電話で誘導される送金詐欺の検知',
      sub: '本人がスマホを操作しながら電話や偽音声で急かされる場面',
      kinetrust: {
        grade: 'pass',
        verdict: '緊張の微震 + 詐欺文言',
        note: '9〜14 Hz の緊張による震え、指示待ちの停止、英語・中国語の詐欺表現を同時に判定します。',
      },
      biocatch: {
        grade: 'warn',
        verdict: 'クラウド側での異常検知',
        note: 'クラウドで不審な操作を検知しますが、端末内での震え周波数分離は行いません。',
      },
      fidoOtp: {
        grade: 'fail',
        verdict: '強要送金をそのまま通過',
        note: 'FaceID やパスキーは本人確認のみで、誰かに脅されているかは分かりません。',
      },
      duressPin: {
        grade: 'fail',
        verdict: '詐欺では入力されない',
        note: '被害者は家族の危機や警察の捜査を信じ込むため、緊急用暗証番号を使いません。',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: 'ボット判定のみ',
        note: '機械か人間かを分けるだけなので、誘導された本人は通過してしまいます。',
      },
    },
    {
      id: 'neuro-equity',
      dimension: 'パーキンソン病・慢性的な震えの誤ロックゼロ',
      sub: '4〜6 Hz パーキンソン振戦・6〜9 Hz 本態性振戦への配慮',
      kinetrust: {
        grade: 'pass',
        verdict: '本人の普段の動きと比較',
        note: '個人の安定した震えを学習し 1€ フィルタで補正しつつ、急な恐怖反応は見逃しません。',
      },
      biocatch: {
        grade: 'fail',
        verdict: '誤ロックの懸念',
        note: '集団平均モデルでは 4〜9 Hz の震えが不正操作と誤認される場合があります。',
      },
      fidoOtp: {
        grade: 'warn',
        verdict: '制限時間の負担',
        note: '顔認証は使えても、短い SMS コード期限や小さなボタンが手の震えに負担となります。',
      },
      duressPin: {
        grade: 'fail',
        verdict: '薬効変化で誤作動',
        note: '薬の切れ目（オフ期）で入力リズムが変わると、誤ってロックされます。',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: '震えをボットと誤認',
        note: '軌道の揺れや打鍵間隔のばらつきを不審アクセスとして弾いてしまいます。',
      },
    },
    {
      id: 'zero-pii-edge',
      dimension: '個人情報をクラウドへ一切送らない設計',
      sub: 'GDPR・BIPA・香港個人情報条例への適合',
      kinetrust: {
        grade: 'pass',
        verdict: '100% 端末内で完結',
        note: 'connect-src none により、指の軌跡・カメラ映像・通話文はメモリ外へ出ません。',
      },
      biocatch: {
        grade: 'fail',
        verdict: '外部クラウドへ常時送信',
        note: 'タッチ・マウス・打鍵データをベンダーのサーバーへ継続送信します。',
      },
      fidoOtp: {
        grade: 'pass',
        verdict: '端末内の安全領域に保管',
        note: 'パスキー秘密鍵は端末内に留まります（SMS コードは口頭で聞き出される危険あり）。',
      },
      duressPin: {
        grade: 'warn',
        verdict: 'サーバー側で暗証保管',
        note: '緊急用の別暗証番号を認証サーバーに保存する必要があります。',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: '生の座標データを送信',
        note: 'マウスの座標列や打鍵タイミングをそのままサーバーへ送る構成が一般的です。',
      },
    },
    {
      id: 'tip-off-shield',
      dimension: '画面共有中でも犯人を刺激しない保護',
      sub: 'AnyDesk などで画面を見られている最中の安全確保',
      kinetrust: {
        grade: 'pass',
        verdict: 'HTTP 202 二画面分離',
        note: '顧客画面には穏やかな通常確認と呼吸ガイドのみを表示し、警告は銀行側だけに留めます。',
      },
      biocatch: {
        grade: 'warn',
        verdict: '銀行側の画面次第',
        note: '高リスク判定が赤い「不正送金ブロック」画面として表示され、犯人に気づかれがちです。',
      },
      fidoOtp: {
        grade: 'fail',
        verdict: 'コードが画面に露出',
        note: '共有中の画面にワンタイムコードや承認案内がそのまま映ります。',
      },
      duressPin: {
        grade: 'warn',
        verdict: '本人が気づいた時だけ有効',
        note: '詐欺だと見抜いて緊急コードを入力できた場合にしか静かな保護が働きません。',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: '即座にエラー表示',
        note: 'その場で拒否画面が出るため、画面を見ている犯人にすぐ伝わります。',
      },
    },
    {
      id: 'ecdsa-attestation',
      dimension: '改ざんできない ECDSA 署名付き証明',
      sub: '銀行監査で検証できる暗号学的な証明',
      kinetrust: {
        grade: 'pass',
        verdict: 'ES256 + W3C VC 2.0',
        note: '書き出し不可の Web Crypto P-256 鍵でスコアと規制タグだけに署名します。',
      },
      biocatch: {
        grade: 'neutral',
        verdict: '専用 API スコア',
        note: 'サーバー間のスコア応答であり、端末署名の W3C 証明ではありません。',
      },
      fidoOtp: {
        grade: 'warn',
        verdict: 'サイト認証のみ',
        note: '正規サイトと端末鍵を証明しますが、強要の有無は含まれません。',
      },
      duressPin: {
        grade: 'fail',
        verdict: '署名なしのフラグ',
        note: 'データベース上の真偽値のみで、暗号署名はありません。',
      },
      ossTrackers: {
        grade: 'neutral',
        verdict: '一時的なボットトークン',
        note: '短時間のボット判定トークンで、医療配慮や規制記録は持ちません。',
      },
    },
    {
      id: 'ai-agent-guard',
      dimension: 'AI 決済エージェントへの安全ゲート',
      sub: 'AI による自動送金の前に「強要のない本人承認」を確認',
      kinetrust: {
        grade: 'pass',
        verdict: 'AI 送金ゲート標準搭載',
        note: '60 秒有効の W3C VC 2.0 証明で、本人が急かされている場合は AI 送金を止めます。',
      },
      biocatch: {
        grade: 'fail',
        verdict: '人の画面操作前提',
        note: '従来の Web・アプリ操作向けで、AI エージェント委任送金には未対応です。',
      },
      fidoOtp: {
        grade: 'warn',
        verdict: '急かされた承認も通過',
        note: '騙された本人が FaceID で承認すると、AI 送金もそのまま実行されます。',
      },
      duressPin: {
        grade: 'fail',
        verdict: 'エージェント非対応',
        note: 'MCP などの自律型 AI 決済プロトコルと連携できません。',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: '正規 AI まで遮断',
        note: 'ボット対策が正規の AI エージェントを弾く一方、人への強要は見抜けません。',
      },
    },
  ],
  es: [
    {
      id: 'coerced-app',
      dimension: 'Detección de estafas guiadas por teléfono',
      sub: 'Cuando el titular real opera su móvil bajo presión en una llamada',
      kinetrust: {
        grade: 'pass',
        verdict: 'Pulso de estrés + lenguaje',
        note: 'Combina el temblor de estrés (9 a 14 Hz), las pausas por instrucciones y frases de estafa.',
      },
      biocatch: {
        grade: 'warn',
        verdict: 'Anomalía de sesión en nube',
        note: 'Detecta sesiones inusuales en la nube, sin separar bandas de temblor en el dispositivo.',
      },
      fidoOtp: {
        grade: 'fail',
        verdict: 'Deja pasar el 100%',
        note: 'FaceID y las passkeys confirman quién sostiene el móvil, no si alguien lo está coaccionando.',
      },
      duressPin: {
        grade: 'fail',
        verdict: 'No se usa en engaños',
        note: 'La víctima cree que la emergencia familiar o policial es real y nunca marca un PIN de pánico.',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: 'Solo filtra bots',
        note: 'Distingue bots de personas; un titular real bajo presión pasa sin problema.',
      },
    },
    {
      id: 'neuro-equity',
      dimension: 'Cero bloqueos injustos por Parkinson o temblor',
      sub: 'Trato justo al temblor de Parkinson (4 a 6 Hz) y esencial (6 a 9 Hz)',
      kinetrust: {
        grade: 'pass',
        verdict: 'Línea base personal',
        note: 'Aprende el temblor habitual con filtro 1€, pero sigue detectando picos repentinos de pánico.',
      },
      biocatch: {
        grade: 'fail',
        verdict: 'Riesgo de bloqueo injusto',
        note: 'Los modelos basados en promedios pueden confundir el temblor de 4 a 9 Hz con un robo de cuenta.',
      },
      fidoOtp: {
        grade: 'warn',
        verdict: 'Prisa en códigos SMS',
        note: 'FaceID funciona, pero las cuentas atrás cortas y botones pequeños penalizan el temblor.',
      },
      duressPin: {
        grade: 'fail',
        verdict: 'Fallos por medicación',
        note: 'Los ritmos secretos de tecleo fallan cuando baja el efecto de la medicación en Parkinson.',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: 'Confunde temblor con bot',
        note: 'Marca trazos curvos y pausas al teclear como tráfico automatizado o sospechoso.',
      },
    },
    {
      id: 'zero-pii-edge',
      dimension: 'Cero datos personales enviados a la nube',
      sub: 'Cumple GDPR, BIPA y la ley de privacidad PDPO de Hong Kong',
      kinetrust: {
        grade: 'pass',
        verdict: '100% en el dispositivo',
        note: 'connect-src none; los trazos, la cámara y el texto nunca salen de la memoria del navegador.',
      },
      biocatch: {
        grade: 'fail',
        verdict: 'Envío continuo a la nube',
        note: 'Transmite toques, ratón y pulsaciones de teclas a servidores externos del proveedor.',
      },
      fidoOtp: {
        grade: 'pass',
        verdict: 'Clave en chip seguro',
        note: 'La clave privada queda en el teléfono (aunque un código SMS aún puede dictarse al estafador).',
      },
      duressPin: {
        grade: 'warn',
        verdict: 'PIN guardado en servidor',
        note: 'Requiere guardar credenciales secundarias de pánico en servidores centrales.',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: 'Sube coordenadas brutas',
        note: 'Suele enviar listas completas de coordenadas y tiempos de tecleo al servidor.',
      },
    },
    {
      id: 'tip-off-shield',
      dimension: 'Protección sin alertar en pantalla compartida',
      sub: 'Seguridad cuando el estafador mira por AnyDesk',
      kinetrust: {
        grade: 'pass',
        verdict: 'Doble vista HTTP 202',
        note: 'Muestra una pausa rutinaria y guía de respiración al cliente; reserva la alerta para el banco.',
      },
      biocatch: {
        grade: 'warn',
        verdict: 'Depende de la app bancaria',
        note: 'Devuelve una puntuación que muchos bancos convierten en un aviso rojo de fraude bloqueado.',
      },
      fidoOtp: {
        grade: 'fail',
        verdict: 'Código visible en pantalla',
        note: 'Muestra códigos SMS y ventanas de aprobación en la misma pantalla compartida.',
      },
      duressPin: {
        grade: 'warn',
        verdict: 'Solo si la víctima sospecha',
        note: 'El modo silencioso solo se activa si la persona descubre el engaño y recuerda el PIN.',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: 'Aviso brusco de rechazo',
        note: 'El bloqueo inmediato avisa al instante a quien vigila la pantalla.',
      },
    },
    {
      id: 'ecdsa-attestation',
      dimension: 'Recibo firmado con ECDSA a prueba de cambios',
      sub: 'Prueba criptográfica verificable para auditorías',
      kinetrust: {
        grade: 'pass',
        verdict: 'ES256 + W3C VC 2.0',
        note: 'Clave Web Crypto P-256 no exportable que firma puntuaciones y normas sin datos personales.',
      },
      biocatch: {
        grade: 'neutral',
        verdict: 'Puntuación API propia',
        note: 'Nota de riesgo del servidor del proveedor, no una credencial W3C firmada en el dispositivo.',
      },
      fidoOtp: {
        grade: 'warn',
        verdict: 'Solo valida el dominio web',
        note: 'Confirma el sitio legítimo y la llave del móvil, sin evaluar si hay coacción.',
      },
      duressPin: {
        grade: 'fail',
        verdict: 'Marca sin firma digital',
        note: 'Registro simple en base de datos sin prueba criptográfica.',
      },
      ossTrackers: {
        grade: 'neutral',
        verdict: 'Token captcha temporal',
        note: 'Ficha breve contra bots sin etiquetas de equidad clínica ni regulación.',
      },
    },
    {
      id: 'ai-agent-guard',
      dimension: 'Filtro de seguridad para pagos con agentes IA',
      sub: 'Verifica que una persona sin presión aprobó el pago del agente',
      kinetrust: {
        grade: 'pass',
        verdict: 'Guardia nativa para IA',
        note: 'Credencial W3C VC 2.0 de 60 s que frena al agente IA si detecta presión sobre el titular.',
      },
      biocatch: {
        grade: 'fail',
        verdict: 'Solo sesiones humanas web',
        note: 'Diseñado para navegación humana tradicional, no para pagos delegados a agentes IA.',
      },
      fidoOtp: {
        grade: 'warn',
        verdict: 'Toque bajo presión pasa',
        note: 'Un cliente engañado aún puede aprobar con FaceID el envío pedido por un agente.',
      },
      duressPin: {
        grade: 'fail',
        verdict: 'Sin protocolo para agentes',
        note: 'No se integra con MCP ni flujos autónomos de pago con IA.',
      },
      ossTrackers: {
        grade: 'fail',
        verdict: 'Bloquea agentes legítimos',
        note: 'Las reglas antibot frenan agentes válidos sin comprobar si el humano sufre coacción.',
      },
    },
  ],
};

interface MoatRoiCopy {
  moatTitle: string;
  moatSubtitle: string;
  moatBadge: string;
  colDimension: string;
  colKtSub: string;
  colBiocatch: string;
  colBiocatchSub: string;
  colFido: string;
  colFidoSub: string;
  colDuress: string;
  colDuressSub: string;
  colOss: string;
  colOssSub: string;
  regAnchors: Array<{ title: string; body: string }>;
  roiBadge: string;
  presetsLabel: string;
  resetDefaults: string;
  preventedApp5Yr: string;
  avoidedChurn5Yr: string;
  zeroCostMultiple: string;
  chartTitle: string;
  chartAria: string;
  legendFraud: string;
  legendEquity: string;
  legendCost: string;
  legendCum: string;
  yearShort: string;
  rampNote: string;
  decrease: string;
  increase: string;
  citationsTitle: string;
  citations: Array<{ source: string; detail: string }>;
}

const COPY: Record<Lang, MoatRoiCopy> = {
  en: {
    moatTitle: 'How KineTrust compares with existing tools',
    moatSubtitle:
      'Side-by-side look at cloud behavioral biometrics, standard login checks, panic-PIN apps, and open-source motion trackers.',
    moatBadge: 'On-device privacy + tremor fairness',
    colDimension: 'What matters in a real scam',
    colKtSub: 'On-device tremor check + 4 local agents',
    colBiocatch: 'BioCatch',
    colBiocatchSub: '$1.3B cloud behavioral biometrics',
    colFido: 'FIDO2 / FaceID / SMS OTP',
    colFidoSub: 'Standard login & passkeys',
    colDuress: 'Duress PIN apps',
    colDuressSub: 'Secret panic code',
    colOss: 'Open-source trackers',
    colOssSub: 'motion-attestation / keystroke-dynamics',
    regAnchors: [
      {
        title: 'UK PSR PS24/7 (7 Oct 2024)',
        body: 'Mandatory 50:50 scam refund split up to £85,000; £450.7M UK 2024 scam transfer losses.',
      },
      {
        title: 'HKMA Money Safe (31 Dec 2025)',
        body: 'Live across all 28 HK banks (HK$8.1B 2025 fraud); KineTrust protects everyday FPS and wire transfers.',
      },
      {
        title: 'Singapore MAS SRF (16 Dec 2024)',
        body: 'Clear bank and telco refund duties with at least a 12-hour cooling-off hold on risky changes.',
      },
      {
        title: 'W3C WCAG 2.2 & EU EAA (June 2025)',
        body: 'Fair digital banking access for ~12M people with Parkinson’s and ~70M+ with essential tremor.',
      },
    ],
    roiBadge: 'Calculated locally in your browser',
    presetsLabel: 'Example bank profiles',
    resetDefaults: 'Reset baseline example',
    preventedApp5Yr: 'Scam refunds saved (5 yr)',
    avoidedChurn5Yr: 'Unfair-lockout costs saved (5 yr)',
    zeroCostMultiple: 'Zero cost',
    chartTitle: '5-year yearly savings vs software cost and running net gain (USD)',
    chartAria: 'Five-year savings chart: five-year net savings {net}, payback {payback}.',
    legendFraud: 'Scam refunds saved',
    legendEquity: 'Unfair-lockout costs saved',
    legendCost: 'Software + setup cost',
    legendCum: 'Running net gain',
    yearShort: 'Year {y}',
    rampNote: '60% rollout',
    decrease: 'Lower {label}',
    increase: 'Raise {label}',
    citationsTitle: 'Verified public figures and clinical sources (2024 to 2026)',
    citations: [
      {
        source: 'UK Finance (Annual Fraud Report 2025) & UK PSR PS23/3 / PS24/7:',
        detail:
          '£450.7M UK APP scam losses in 2024; mandatory 50:50 sending/receiving bank refund split up to £85,000 from 7 Oct 2024 (88% victim refund rate).',
      },
      {
        source: 'HKMA & Hong Kong Police Force (2024 to 2025):',
        detail:
          'Money Safe completed across all 28 HK retail and digital banks by 31 Dec 2025; 43,212 HK fraud cases totaling ~HK$8.1B (~US$1.04B) in 2025.',
      },
      {
        source: 'Singapore MAS & IMDA Shared Responsibility Framework (16 Dec 2024):',
        detail:
          'Statutory bank and telco duty requiring at least a 12-hour cooling-off hold on high-risk account actions plus real-time alerts.',
      },
      {
        source: 'Permira & BioCatch (Sept 2024 Majority Buyout Release):',
        detail:
          '$1.3B valuation, $100M+ ARR (+43% YoY H1 2024) across 200+ financial institutions, with APP scam detection revenue tripling (3x) YoY.',
      },
      {
        source: 'GASA / Feedzai & ACI Scamscope (2024):',
        detail:
          '$1.03T global scam losses; real-time APP fraud projected from $4.38B to $7.6B by 2028 (17% CAGR), with 25% of victims switching banks.',
      },
      {
        source: 'WHO Parkinson Disease Fact Sheet & NIH Essential Tremor Meta-Analysis:',
        detail:
          '~11.77M to 12M people live with Parkinson’s worldwide (4 to 6 Hz tremor) and ~70M+ with essential tremor (6 to 9 Hz, 4% to 5% of adults 65+).',
      },
    ],
  },
  'zh-HK': {
    moatTitle: 'KineTrust 與現有工具對比',
    moatSubtitle: '一表看清雲端行為生物辨識、一般登入驗證、求救密碼程式與開源動作追蹤的分別。',
    moatBadge: '本機私隱保障 + 手震公平不誤鎖',
    colDimension: '真實騙案中的關鍵問題',
    colKtSub: '本機手震頻譜分析 + 四個本機角色',
    colBiocatch: 'BioCatch',
    colBiocatchSub: '13 億美元雲端行為生物辨識',
    colFido: 'FIDO2／FaceID／短訊 OTP',
    colFidoSub: '一般登入及通行密鑰',
    colDuress: '求救密碼程式',
    colDuressSub: '秘密求救密碼',
    colOss: '開源軌跡追蹤',
    colOssSub: 'motion-attestation / keystroke-dynamics',
    regAnchors: [
      {
        title: '英國 PSR PS24/7（2024 年 10 月 7 日）',
        body: '強制匯款與收款銀行 50:50 分擔詐騙退款（上限 £85,000）；2024 年英國同類損失達 £4.507 億。',
      },
      {
        title: '香港金管局「智安存」（2025 年 12 月 31 日）',
        body: '覆蓋全港 28 間銀行（2025 年詐騙損失約 HK$81 億）；KineTrust 即時保護日常轉數快及電匯轉賬。',
      },
      {
        title: '新加坡 MAS 共同責任框架（2024 年 12 月 16 日）',
        body: '訂明銀行與電訊商賠償責任，高風險操作須設最少 12 小時冷靜期。',
      },
      {
        title: 'W3C WCAG 2.2 及歐盟無障礙法案（2025 年 6 月）',
        body: '保障全球約 1,200 萬柏金遜及逾 7,000 萬原發性手震人士公平使用數碼銀行。',
      },
    ],
    roiBadge: '於你的瀏覽器本機即時計算',
    presetsLabel: '銀行規模示例',
    resetDefaults: '重設基準示例',
    preventedApp5Yr: '五年省下的詐騙退款賠償',
    avoidedChurn5Yr: '五年省下的誤鎖客服及流失成本',
    zeroCostMultiple: '零軟件成本',
    chartTitle: '五年每年節省金額、軟件成本與累計淨收益（美元）',
    chartAria: '五年節省圖表：五年淨節省 {net}，回本期 {payback}。',
    legendFraud: '省下詐騙賠償',
    legendEquity: '省下手震誤鎖成本',
    legendCost: '軟件及接入成本',
    legendCum: '累計淨收益',
    yearShort: '第 {y} 年',
    rampNote: '60% 推行期',
    decrease: '調低{label}',
    increase: '調高{label}',
    citationsTitle: '已核實公開監管、商業及醫學數據來源（2024 至 2026）',
    citations: [
      {
        source: '英國金融業協會（UK Finance 2025 報告）及英國 PSR PS23/3／PS24/7：',
        detail:
          '2024 年英國 APP 詐騙總損失達 4.507 億英鎊；2024 年 10 月 7 日起強制匯款與收款機構 50:50 分擔退款（上限 85,000 英鎊，首年退款率 88%）。',
      },
      {
        source: '香港金管局（HKMA）及香港警務處（2024 至 2025）：',
        detail:
          '「智安存」（Money Safe）於 2025 年 12 月 31 日覆蓋全港 28 間零售及數碼銀行；2025 年全港錄得 43,212 宗詐騙案，損失約 81 億港元（約 10.4 億美元）。',
      },
      {
        source: '新加坡金管局（MAS）及 IMDA 共同責任框架（2024 年 12 月 16 日生效）：',
        detail: '訂立銀行與電訊商法定責任順序，規定高風險戶口操作須設最少 12 小時冷靜期及即時風險提示。',
      },
      {
        source: 'Permira 及 BioCatch（2024 年 9 月收購公告）：',
        detail:
          '估值 13 億美元，年度經常性收入逾 1 億美元（2024 上半年按年升 43%），服務逾 200 間金融機構，APP 防騙收入按年增長 3 倍。',
      },
      {
        source: 'GASA／Feedzai 及 ACI Scamscope（2024）：',
        detail:
          '全球詐騙年損失達 1.03 萬億美元；六大即時支付市場 APP 詐騙預計由 43.8 億美元增至 2028 年 76 億美元（年複合增長 17%），25% 事主事後轉用其他銀行。',
      },
      {
        source: '世界衛生組織（WHO）柏金遜症資料及 NIH 原發性震顫綜合分析：',
        detail:
          '全球約 1,177 萬至 1,200 萬名柏金遜症人士（4 至 6 Hz 手震），以及逾 7,000 萬名原發性震顫人士（6 至 9 Hz，65 歲以上長者佔 4% 至 5%）。',
      },
    ],
  },
  'zh-CN': {
    moatTitle: 'KineTrust 与现有方案对比',
    moatSubtitle: '直观对比云端行为生物识别、常规登录验证、求救密码软件与开源动作追踪库。',
    moatBadge: '本机隐私保护 + 手抖公平零误锁',
    colDimension: '真实骗局中的关键问题',
    colKtSub: '本机手抖频谱分析 + 四个本地角色',
    colBiocatch: 'BioCatch',
    colBiocatchSub: '13 亿美元云端行为生物识别',
    colFido: 'FIDO2 / FaceID / 短信验证码',
    colFidoSub: '常规登录与通行密钥',
    colDuress: '求救密码软件',
    colDuressSub: '秘密求救码',
    colOss: '开源轨迹追踪',
    colOssSub: 'motion-attestation / keystroke-dynamics',
    regAnchors: [
      {
        title: '英国 PSR PS24/7（2024 年 10 月 7 日）',
        body: '强制汇款与收款银行 50:50 分担诈骗赔付（上限 £85,000）；2024 年英国同类损失达 £4.507 亿。',
      },
      {
        title: '香港金管局“智安存”（2025 年 12 月 31 日）',
        body: '覆盖全港 28 家银行（2025 年诈骗损失约 HK$81 亿）；KineTrust 实时保护日常转数快与电汇资金。',
      },
      {
        title: '新加坡 MAS 共同责任框架（2024 年 12 月 16 日）',
        body: '明确银行与运营商赔付责任，高风险操作须设至少 12 小时冷静期。',
      },
      {
        title: 'W3C WCAG 2.2 与欧盟无障碍法案（2025 年 6 月）',
        body: '保障全球约 1,200 万帕金森与超 7,000 万特发性震颤人群公平使用数字银行。',
      },
    ],
    roiBadge: '在浏览器本机实时重算',
    presetsLabel: '银行规模示例',
    resetDefaults: '重置基准参数',
    preventedApp5Yr: '五年少赔的诈骗退款损失',
    avoidedChurn5Yr: '五年省下的误锁客服与流失成本',
    zeroCostMultiple: '零软件成本',
    chartTitle: '五年年度节省金额、软件成本与累计净收益（美元）',
    chartAria: '五年收益图表：五年净节省 {net}，回本周期 {payback}。',
    legendFraud: '减少诈骗赔付',
    legendEquity: '减少手抖误锁成本',
    legendCost: '软件与接入成本',
    legendCum: '累计净收益',
    yearShort: '第 {y} 年',
    rampNote: '60% 推广期',
    decrease: '调低{label}',
    increase: '调高{label}',
    citationsTitle: '已核实的公开监管、商业与医学来源（2024 至 2026）',
    citations: [
      {
        source: '英国金融业协会（UK Finance 2025 报告）与英国 PSR PS23/3 / PS24/7：',
        detail:
          '2024 年英国 APP 诈骗总损失达 4.507 亿英镑；2024 年 10 月 7 日起强制汇款与收款机构 50:50 分担赔付（上限 85,000 英镑，首年赔付率 88%）。',
      },
      {
        source: '香港金管局（HKMA）与香港警务处（2024 至 2025）：',
        detail:
          '“智安存”（Money Safe）于 2025 年 12 月 31 日覆盖全港 28 家零售及数字银行；2025 年香港录得 43,212 宗诈骗案，损失约 81 亿港元（约 10.4 亿美元）。',
      },
      {
        source: '新加坡金管局（MAS）与 IMDA 共同责任框架（2024 年 12 月 16 日生效）：',
        detail: '确立银行与电信商法定责任顺序，规定高风险账户操作须设至少 12 小时冷静期与实时风险提醒。',
      },
      {
        source: 'Permira 与 BioCatch（2024 年 9 月收购公告）：',
        detail:
          '估值 13 亿美元，年度经常性收入超 1 亿美元（2024 上半年同比增长 43%），服务逾 200 家金融机构，APP 防骗收入同比增长 3 倍。',
      },
      {
        source: 'GASA / Feedzai 与 ACI Scamscope（2024）：',
        detail:
          '全球诈骗年损失达 1.03 万亿美元；六大实时支付市场 APP 诈骗预计由 43.8 亿美元增至 2028 年 76 亿美元（年复合增长 17%），25% 受害人事后更换银行。',
      },
      {
        source: '世界卫生组织（WHO）帕金森病简报与 NIH 特发性震颤荟萃分析：',
        detail:
          '全球约 1,177 万至 1,200 万帕金森病患者（4 至 6 Hz 震颤），以及超 7,000 万特发性震颤人群（6 至 9 Hz，65 岁以上人群占 4% 至 5%）。',
      },
    ],
  },
  ja: {
    moatTitle: '従来ツールと KineTrust の比較',
    moatSubtitle:
      'クラウド型行動生体認証、一般的なログイン認証、緊急暗証アプリ、オープンソース追跡ライブラリとの違いを整理しています。',
    moatBadge: '端末内プライバシー保護 + 震えへの公平性',
    colDimension: '実際の詐欺現場で重要な点',
    colKtSub: '端末内の震え周波数解析 + 4 役割の合議',
    colBiocatch: 'BioCatch',
    colBiocatchSub: '評価額 13 億ドルのクラウド行動生体認証',
    colFido: 'FIDO2 / FaceID / SMS コード',
    colFidoSub: '一般的なログイン・パスキー',
    colDuress: '緊急 PIN アプリ',
    colDuressSub: '秘密の緊急用暗証番号',
    colOss: 'OSS マウス・打鍵追跡',
    colOssSub: 'motion-attestation / keystroke-dynamics',
    regAnchors: [
      {
        title: '英国 PSR PS24/7（2024 年 10 月 7 日）',
        body: '最大 £85,000 まで送金元・受取銀行が 50:50 で補償義務化；2024 年英国被害額は £4.507 億。',
      },
      {
        title: '香港 HKMA Money Safe（2025 年 12 月 31 日）',
        body: '香港の全 28 行へ導入完了（2025 年被害額は約 HK$81 億）；日常の即時送金を保護します。',
      },
      {
        title: 'シンガポール MAS SRF（2024 年 12 月 16 日）',
        body: '銀行と通信会社の責任分担を法定化し、高リスク操作に 12 時間以上の冷却期間を義務付け。',
      },
      {
        title: 'W3C WCAG 2.2・欧州 EAA（2025 年 6 月）',
        body: '世界のパーキンソン病約 1,200 万人・本態性振戦 7,000 万人以上の公平な銀行利用を支援。',
      },
    ],
    roiBadge: 'ブラウザ内で即座に試算',
    presetsLabel: '銀行モデルの例',
    resetDefaults: '基本モデルに戻す',
    preventedApp5Yr: '5 年間で防げる詐欺補償額',
    avoidedChurn5Yr: '5 年間で減らせる誤ロック対応費',
    zeroCostMultiple: '費用ゼロ',
    chartTitle: '5 年間の年間削減額・システム費用・累計純メリット（USD）',
    chartAria: '5 年間の費用対効果グラフ：5 年間の純削減額 {net}、回収期間 {payback}。',
    legendFraud: '防いだ詐欺補償',
    legendEquity: '減らした誤ロック費用',
    legendCost: 'システム・初期費用',
    legendCum: '累計の純メリット',
    yearShort: '{y} 年目',
    rampNote: '導入率 60%',
    decrease: '{label}を下げる',
    increase: '{label}を上げる',
    citationsTitle: '検証済みの公的規制・市場・医学データ出典（2024〜2026 年）',
    citations: [
      {
        source: 'UK Finance（2025 年報告書）および英国 PSR PS23/3・PS24/7：',
        detail:
          '2024 年の英国送金詐欺被害は 4.507 億ポンド；2024 年 10 月 7 日より最大 85,000 ポンドの 50:50 義務的補償を開始（初年度の被害補償率 88%）。',
      },
      {
        source: '香港金融管理局（HKMA）および香港警察（2024〜2025 年）：',
        detail:
          '2025 年 12 月 31 日に全 28 銀行で Money Safe（智安存）導入完了；2025 年の香港詐欺件数は 43,212 件、被害総額は約 81 億香港ドル（約 10.4 億米ドル）。',
      },
      {
        source: 'シンガポール MAS・IMDA 共同責任フレームワーク（2024 年 12 月 16 日施行）：',
        detail: '金融機関と通信事業者の補償責任順位を定め、高リスク操作への 12 時間以上の冷却期間と即時通知を義務化。',
      },
      {
        source: 'Permira・BioCatch（2024 年 9 月 買収完了発表）：',
        detail:
          '企業評価額 13 億米ドル、ARR 1 億ドル超（2024 年上期前年比 +43%）、200 超の金融機関が導入し送金詐欺対策収益は前年比 3 倍。',
      },
      {
        source: 'GASA / Feedzai および ACI Scamscope（2024 年）：',
        detail:
          '世界の詐欺被害は年間 1.03 兆米ドル；主要 6 市場の即時送金詐欺は 2028 年に 76 億ドルへ拡大予測（年率 17%）、被害者の 25% が銀行を乗り換え。',
      },
      {
        source: 'WHO パーキンソン病ファクトシート・NIH 本態性振戦メタ解析：',
        detail:
          '世界のパーキンソン病当事者は約 1,177 万〜1,200 万人（4〜6 Hz の震え）、本態性振戦は 7,000 万人以上（6〜9 Hz、65 歳以上の 4%〜5%）。',
      },
    ],
  },
  es: {
    moatTitle: 'Cómo se compara KineTrust con otras opciones',
    moatSubtitle:
      'Comparación clara frente a biometría en la nube, inicios de sesión habituales, apps de PIN de pánico y librerías abiertas.',
    moatBadge: 'Privacidad local + trato justo al temblor',
    colDimension: 'Qué importa ante una estafa real',
    colKtSub: 'Análisis local del pulso + 4 agentes locales',
    colBiocatch: 'BioCatch',
    colBiocatchSub: 'Biometría conductual en nube ($1.3B)',
    colFido: 'FIDO2 / FaceID / SMS OTP',
    colFidoSub: 'Acceso estándar y passkeys',
    colDuress: 'Apps de PIN de pánico',
    colDuressSub: 'Código secreto de emergencia',
    colOss: 'Rastreadores abiertos',
    colOssSub: 'motion-attestation / keystroke-dynamics',
    regAnchors: [
      {
        title: 'UK PSR PS24/7 (7 oct 2024)',
        body: 'Reembolso obligatorio 50:50 hasta £85,000; £450.7M en pérdidas por estafas APP en Reino Unido (2024).',
      },
      {
        title: 'HKMA Money Safe (31 dic 2025)',
        body: 'Activo en los 28 bancos de Hong Kong (HK$8.1B en fraude en 2025); KineTrust protege pagos diarios FPS y giros.',
      },
      {
        title: 'MAS SRF de Singapur (16 dic 2024)',
        body: 'Responsabilidad legal para bancos y operadoras con pausa mínima de 12 horas en cambios de alto riesgo.',
      },
      {
        title: 'W3C WCAG 2.2 y Ley Europea EAA (jun 2025)',
        body: 'Banca accesible y justa para ~12M de personas con Parkinson y más de 70M con temblor esencial.',
      },
    ],
    roiBadge: 'Calculado localmente en tu navegador',
    presetsLabel: 'Perfiles bancarios de ejemplo',
    resetDefaults: 'Restablecer ejemplo base',
    preventedApp5Yr: 'Reembolsos por estafa evitados (5 años)',
    avoidedChurn5Yr: 'Costes por bloqueos injustos evitados (5 años)',
    zeroCostMultiple: 'Sin coste',
    chartTitle: 'Ahorro anual a 5 años frente a coste y ganancia neta acumulada (USD)',
    chartAria: 'Gráfico de ahorro a cinco años: ahorro neto {net}, recuperación en {payback}.',
    legendFraud: 'Estafas evitadas',
    legendEquity: 'Bloqueos injustos evitados',
    legendCost: 'Coste de software e integración',
    legendCum: 'Ganancia neta acumulada',
    yearShort: 'Año {y}',
    rampNote: '60% despliegue',
    decrease: 'Reducir {label}',
    increase: 'Aumentar {label}',
    citationsTitle: 'Fuentes regulatorias, comerciales y clínicas verificadas (2024 a 2026)',
    citations: [
      {
        source: 'UK Finance (Informe 2025) y UK PSR PS23/3 / PS24/7:',
        detail:
          '£450.7M perdidos en estafas APP en Reino Unido (2024); reembolso obligatorio 50:50 hasta £85,000 desde el 7 oct 2024 (88% devuelto a víctimas).',
      },
      {
        source: 'HKMA y Policía de Hong Kong (2024 a 2025):',
        detail:
          'Money Safe implantado en los 28 bancos minoristas y digitales el 31 dic 2025; 43,212 casos de fraude en Hong Kong por ~HK$8.1B (~US$1.04B) en 2025.',
      },
      {
        source: 'Marco de responsabilidad compartida MAS e IMDA de Singapur (16 dic 2024):',
        detail:
          'Deber legal escalonado para bancos y operadoras con pausa mínima de 12 horas en operaciones sensibles y alertas inmediatas.',
      },
      {
        source: 'Permira y BioCatch (comunicado de adquisición, sept 2024):',
        detail:
          'Valoración de $1.3B, más de $100M ARR (+43% interanual en 1S 2024) en más de 200 entidades, triplicando ingresos contra estafas APP.',
      },
      {
        source: 'GASA / Feedzai y ACI Scamscope (2024):',
        detail:
          '$1.03T perdidos al año en estafas globales; el fraude APP subirá de $4.38B a $7.6B en 2028 (17% anual) y el 25% de las víctimas cambia de banco.',
      },
      {
        source: 'OMS (Parkinson) y metaanálisis NIH sobre temblor esencial:',
        detail:
          '~11.77M a 12M de personas viven con Parkinson (temblor de 4 a 6 Hz) y más de 70M con temblor esencial (6 a 9 Hz, 4% a 5% en mayores de 65 años).',
      },
    ],
  },
};

function GradeIcon({ grade }: { grade: CellGrade }) {
  if (grade === 'pass') {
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
  if (grade === 'warn') return <AlertTriangle aria-hidden="true" className="kt-ent-icon--sm" />;
  if (grade === 'fail') return <XCircle aria-hidden="true" className="kt-ent-icon--sm" />;
  return <Minus aria-hidden="true" className="kt-ent-icon--sm" />;
}

function formatUsdFull(n: number): string {
  if (!Number.isFinite(n)) return '$0';
  const sign = n < 0 ? '-' : '';
  return `${sign}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
}

function formatUsdCompact(n: number): string {
  if (!Number.isFinite(n)) return '$0';
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) {
    const b = abs / 1_000_000_000;
    return `${sign}$${b >= 10 ? b.toFixed(1) : b.toFixed(2)}B`;
  }
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    return `${sign}$${m >= 10 ? m.toFixed(1) : m.toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${Math.round(abs / 1_000)}k`;
  }
  return `${sign}$${Math.round(abs)}`;
}

interface SliderSpec {
  key: keyof RoiInputs;
  testId: string;
  labelKey: TranslationKey;
  min: number;
  max: number;
  step: number;
  format: (val: number) => string;
}

const SLIDER_SPECS: SliderSpec[] = [
  {
    key: 'customers',
    testId: 'roi-slider-customers',
    labelKey: 'roi.input.customers',
    min: 200_000,
    max: 10_000_000,
    step: 100_000,
    format: (v) => v.toLocaleString('en-US'),
  },
  {
    key: 'annualAppFraudLossUsd',
    testId: 'roi-slider-fraud',
    labelKey: 'roi.input.annualAppFraudLossUsd',
    min: 2_000_000,
    max: 100_000_000,
    step: 1_000_000,
    format: (v) => formatUsdCompact(v),
  },
  {
    key: 'coercedShare',
    testId: 'roi-slider-coerced',
    labelKey: 'roi.input.coercedShare',
    min: 0.1,
    max: 0.8,
    step: 0.05,
    format: (v) => `${Math.round(v * 100)}%`,
  },
  {
    key: 'interceptionRate',
    testId: 'roi-slider-interception',
    labelKey: 'roi.input.interceptionRate',
    min: 0.1,
    max: 0.75,
    step: 0.05,
    format: (v) => `${Math.round(v * 100)}%`,
  },
  {
    key: 'bankReimbursementShare',
    testId: 'roi-slider-reimbursement',
    labelKey: 'roi.input.bankReimbursementShare',
    min: 0.1,
    max: 1.0,
    step: 0.05,
    format: (v) => `${Math.round(v * 100)}%`,
  },
  {
    key: 'motorConditionPrevalence',
    testId: 'roi-slider-prevalence',
    labelKey: 'roi.input.motorConditionPrevalence',
    min: 0.01,
    max: 0.08,
    step: 0.005,
    format: (v) => `${(v * 100).toFixed(1)}%`,
  },
  {
    key: 'falseDeclineReduction',
    testId: 'roi-slider-reduction',
    labelKey: 'roi.input.falseDeclineReduction',
    min: 0.2,
    max: 0.95,
    step: 0.05,
    format: (v) => `${Math.round(v * 100)}%`,
  },
  {
    key: 'annualPlatformCostUsd',
    testId: 'roi-slider-cost',
    labelKey: 'roi.input.annualPlatformCostUsd',
    min: 150_000,
    max: 1_500_000,
    step: 50_000,
    format: (v) => formatUsdCompact(v),
  },
];

export function CommercialMoatRoi({
  lang = 'en',
  t: tProp,
  translate,
  initialInputs,
}: CommercialMoatRoiProps) {
  const baseId = useId();
  const [selectedPreset, setSelectedPreset] = useState<PresetTierId | null>(null);
  const [inputs, setInputs] = useState<RoiInputs>(() => ({
    ...DEFAULT_ROI_INPUTS,
    ...initialInputs,
  }));

  const tr: TranslateFn = useMemo(
    () => translate ?? tProp ?? ((key, params) => defaultTranslate(lang, key, params)),
    [translate, tProp, lang],
  );
  const copy = COPY[lang] ?? COPY.en;
  const moatRows = MOAT_ROWS[lang] ?? MOAT_ROWS.en;

  const roi = useMemo(() => computeRoi(inputs), [inputs]);

  const totals = useMemo(() => {
    let fraud5Yr = 0;
    let equity5Yr = 0;
    let cost5Yr = 0;
    for (const y of roi.years) {
      fraud5Yr += y.fraudSavingsUsd;
      equity5Yr += y.falseDeclineSavingsUsd;
      cost5Yr += y.costUsd;
    }
    return { fraud5Yr, equity5Yr, cost5Yr };
  }, [roi]);

  const handleSelectPreset = (preset: BankTierPreset) => {
    setSelectedPreset(preset.id);
    setInputs({ ...preset.inputs });
  };

  const handleResetDefaults = () => {
    setSelectedPreset(null);
    setInputs({ ...DEFAULT_ROI_INPUTS, ...initialInputs });
  };

  const updateField = (spec: SliderSpec, rawNext: number) => {
    const clamped = Math.min(spec.max, Math.max(spec.min, Math.round(rawNext * 10000) / 10000));
    setSelectedPreset(null);
    setInputs((prev) => ({ ...prev, [spec.key]: clamped }));
  };

  const paybackText =
    roi.paybackMonths !== null
      ? tr('roi.result.paybackMonths', { months: roi.paybackMonths })
      : tr('roi.result.noPayback');

  const chartGeom = useMemo(() => {
    const plotLeft = 78;
    const plotRight = 656;
    const plotTop = 46;
    const plotBottom = 256;
    const plotWidth = plotRight - plotLeft;
    const plotHeight = plotBottom - plotTop;

    let maxVal = 500_000;
    let minVal = 0;
    for (const y of roi.years) {
      const grossBenefit = y.fraudSavingsUsd + y.falseDeclineSavingsUsd;
      maxVal = Math.max(maxVal, grossBenefit, y.costUsd, y.cumulativeNetUsd);
      minVal = Math.min(minVal, y.cumulativeNetUsd, y.netUsd);
    }

    // +28% top headroom so Year 5 cumulative node & pill badge never clip at top of SVG
    const paddedMax = maxVal * 1.28;
    const paddedMin = minVal < 0 ? minVal * 1.24 : 0;
    const span = Math.max(1, paddedMax - paddedMin);

    const yFor = (val: number) => plotBottom - ((val - paddedMin) / span) * plotHeight;
    const zeroY = yFor(0);

    const tickCount = 4;
    const yTicks = Array.from({ length: tickCount + 1 }, (_, idx) => {
      const val = paddedMin + (span * idx) / tickCount;
      return { val, y: Math.round(yFor(val) * 10) / 10 };
    });

    const colWidth = plotWidth / roi.years.length;
    const barW = 23;
    const barGap = 8;

    const columns = roi.years.map((yr, idx) => {
      const cx = plotLeft + (idx + 0.5) * colWidth;
      const benefitX = Math.round((cx - barW - barGap / 2) * 10) / 10;
      const costX = Math.round((cx + barGap / 2) * 10) / 10;

      const fraudH = Math.max(0, (yr.fraudSavingsUsd / span) * plotHeight);
      const equityH = Math.max(0, (yr.falseDeclineSavingsUsd / span) * plotHeight);
      const costH = Math.max(0, (yr.costUsd / span) * plotHeight);

      const fraudY = zeroY - fraudH;
      const equityY = fraudY - equityH;
      const costY = zeroY - costH;

      const benefitTopY = fraudH + equityH > 0 ? equityY : zeroY;
      const costTopY = costH > 0 ? costY : zeroY;
      const colBarTopY = Math.min(benefitTopY, costTopY);

      const cumY = yFor(yr.cumulativeNetUsd);
      const desiredCenterY = cumY > colBarTopY - 8 ? Math.min(cumY - 17, colBarTopY - 15) : cumY - 17;
      const pillCenterY = Math.max(18, Math.min(plotBottom - 14, desiredCenterY));

      const labelText = formatUsdCompact(yr.cumulativeNetUsd);
      const pillW = Math.max(46, Math.round(labelText.length * 7.2 + 12));
      const pillH = 18;
      const pillX = Math.round((cx - pillW / 2) * 10) / 10;
      const pillY = Math.round((pillCenterY - pillH / 2) * 10) / 10;
      const labelY = Math.round((pillCenterY + 3.8) * 10) / 10;
      const showLeader = cumY - (pillY + pillH) > 6;

      return {
        yr,
        ramp: ADOPTION_RAMP[idx] ?? 1,
        cx: Math.round(cx * 10) / 10,
        benefitX,
        costX,
        barW,
        fraudY: Math.round(fraudY * 10) / 10,
        fraudH: Math.round(fraudH * 10) / 10,
        equityY: Math.round(equityY * 10) / 10,
        equityH: Math.round(equityH * 10) / 10,
        costY: Math.round(costY * 10) / 10,
        costH: Math.round(costH * 10) / 10,
        cumY: Math.round(cumY * 10) / 10,
        labelText,
        pillX,
        pillY,
        pillW,
        pillH,
        labelY,
        showLeader,
      };
    });

    const linePath = columns
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.cx} ${c.cumY}`)
      .join(' ');

    return {
      plotLeft,
      plotRight,
      plotBottom,
      zeroY: Math.round(zeroY * 10) / 10,
      yTicks,
      columns,
      linePath,
    };
  }, [roi]);

  const renderMoatCell = (cell: MoatCell) => (
    <>
      <span className={`kt-ent-verdict-line kt-ent-verdict-line--${cell.grade}`}>
        <GradeIcon grade={cell.grade} />
        <span>{cell.verdict}</span>
      </span>
      <span className="kt-ent-cell-note">{cell.note}</span>
    </>
  );

  return (
    <div className="kt-ent-stack" data-testid="commercial-moat-roi">
      <section className="kt-ent-card" aria-labelledby={`${baseId}-moat-title`}>
        <header className="kt-ent-header">
          <div className="kt-ent-header__titles">
            <h2 id={`${baseId}-moat-title`} className="kt-ent-title">
              {copy.moatTitle}
            </h2>
            <p className="kt-ent-subtitle">{copy.moatSubtitle}</p>
          </div>
          <div className="kt-ent-badges">
            <span className="kt-ent-pill kt-ent-pill--cobalt">
              <KeyRound aria-hidden="true" className="kt-ent-icon--sm" />
              <span>{copy.moatBadge}</span>
            </span>
          </div>
        </header>

        <div className="kt-ent-table-scroll">
          <table className="kt-ent-moat-table">
            <thead>
              <tr>
                <th scope="col">{copy.colDimension}</th>
                <th scope="col" className="kt-ent-col-kt">
                  {tr('app.name')}
                  {tr('app.nameLocal') !== tr('app.name') ? ` (${tr('app.nameLocal')})` : ''}
                  <span className="kt-ent-moat-col-sub">{copy.colKtSub}</span>
                </th>
                <th scope="col">
                  {copy.colBiocatch}
                  <span className="kt-ent-moat-col-sub">{copy.colBiocatchSub}</span>
                </th>
                <th scope="col">
                  {copy.colFido}
                  <span className="kt-ent-moat-col-sub">{copy.colFidoSub}</span>
                </th>
                <th scope="col">
                  {copy.colDuress}
                  <span className="kt-ent-moat-col-sub">{copy.colDuressSub}</span>
                </th>
                <th scope="col">
                  {copy.colOss}
                  <span className="kt-ent-moat-col-sub">{copy.colOssSub}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {moatRows.map((row) => (
                <tr key={row.id}>
                  <th scope="row" className="kt-ent-moat-dim">
                    {row.dimension}
                    <span className="kt-ent-moat-dim-sub">{row.sub}</span>
                  </th>
                  <td className="kt-ent-col-kt">{renderMoatCell(row.kinetrust)}</td>
                  <td>{renderMoatCell(row.biocatch)}</td>
                  <td>{renderMoatCell(row.fidoOtp)}</td>
                  <td>{renderMoatCell(row.duressPin)}</td>
                  <td>{renderMoatCell(row.ossTrackers)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="kt-ent-reg-strip">
          {copy.regAnchors.map((reg, idx) => (
            <div key={idx} className="kt-ent-reg-tile">
              <span className="kt-ent-reg-tile__title">{reg.title}</span>
              <span className="kt-ent-reg-tile__body">{reg.body}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="kt-ent-card" aria-labelledby={`${baseId}-roi-title`}>
        <header className="kt-ent-header">
          <div className="kt-ent-header__titles">
            <h2 id={`${baseId}-roi-title`} className="kt-ent-title">
              {tr('roi.title')}
            </h2>
            <p className="kt-ent-subtitle">{tr('roi.intro')}</p>
          </div>
          <div className="kt-ent-badges">
            <span className="kt-ent-pill kt-ent-pill--teal">
              <Scale aria-hidden="true" className="kt-ent-icon--sm" />
              <span className="kt-num">{copy.roiBadge}</span>
            </span>
          </div>
        </header>

        <div className="kt-ent-presets" role="group" aria-label={copy.presetsLabel}>
          {BANK_PRESETS.map((preset) => {
            const active = selectedPreset === preset.id;
            const presetLabel = preset.labels[lang] ?? preset.labels.en;
            return (
              <button
                key={preset.id}
                type="button"
                className={`kt-ent-btn ${active ? 'kt-ent-btn--active' : ''}`}
                aria-pressed={active}
                onClick={() => handleSelectPreset(preset)}
              >
                <Building2 aria-hidden="true" className="kt-ent-icon" />
                <span>{presetLabel}</span>
              </button>
            );
          })}
          <button
            type="button"
            data-testid="roi-reset-btn"
            className={`kt-ent-btn ${selectedPreset === null ? 'kt-ent-btn--active' : ''}`}
            onClick={handleResetDefaults}
          >
            <RotateCcw aria-hidden="true" className="kt-ent-icon" />
            <span>{copy.resetDefaults}</span>
          </button>
        </div>

        <div className="kt-ent-roi-layout">
          <div className="kt-ent-controls">
            {SLIDER_SPECS.map((spec) => {
              const sliderId = `${baseId}-slider-${spec.key}`;
              const val = inputs[spec.key];
              const labelText = tr(spec.labelKey);
              return (
                <div key={spec.key} className="kt-ent-field">
                  <div className="kt-ent-field__top">
                    <label htmlFor={sliderId} className="kt-ent-field__label">
                      {labelText}
                    </label>
                    <output htmlFor={sliderId} className="kt-ent-field__output">
                      {spec.format(val)}
                    </output>
                  </div>
                  <div className="kt-ent-slider-row">
                    <button
                      type="button"
                      className="kt-ent-step-btn"
                      aria-label={copy.decrease.replace('{label}', labelText)}
                      disabled={val <= spec.min}
                      onClick={() => updateField(spec, val - spec.step)}
                    >
                      -
                    </button>
                    <input
                      id={sliderId}
                      data-testid={spec.testId}
                      type="range"
                      className="kt-ent-range"
                      min={spec.min}
                      max={spec.max}
                      step={spec.step}
                      value={val}
                      onChange={(e) => updateField(spec, Number(e.currentTarget.value))}
                    />
                    <button
                      type="button"
                      className="kt-ent-step-btn"
                      aria-label={copy.increase.replace('{label}', labelText)}
                      disabled={val >= spec.max}
                      onClick={() => updateField(spec, val + spec.step)}
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="kt-ent-roi-right">
            <div className="kt-ent-summary-strip" aria-live="polite">
              <div className="kt-ent-metric">
                <span className="kt-ent-metric__label">{copy.preventedApp5Yr}</span>
                <span className="kt-ent-metric__value kt-ent-metric__value--positive">
                  {formatUsdCompact(totals.fraud5Yr)}
                </span>
                <span className="kt-ent-metric__sub">
                  {tr('roi.result.fiveYearNet')}: {formatUsdCompact(roi.fiveYearNetUsd)} ({tr('roi.result.npv')}{' '}
                  {formatUsdCompact(roi.npvUsd)})
                </span>
              </div>

              <div className="kt-ent-metric">
                <span className="kt-ent-metric__label">{copy.avoidedChurn5Yr}</span>
                <span className="kt-ent-metric__value kt-ent-metric__value--positive">
                  {formatUsdCompact(totals.equity5Yr)}
                </span>
                <span className="kt-ent-metric__sub">
                  {roi.customersProtectedPerYear.toLocaleString('en-US')} {tr('roi.result.customersProtected')}
                </span>
              </div>

              <div className="kt-ent-metric">
                <span className="kt-ent-metric__label">{tr('roi.result.payback')}</span>
                <span
                  className={`kt-ent-metric__value ${
                    roi.fiveYearNetUsd >= 0 ? 'kt-ent-metric__value--positive' : 'kt-ent-metric__value--negative'
                  }`}
                >
                  {paybackText}
                </span>
                <span className="kt-ent-metric__sub">
                  {tr('roi.result.roiMultiple')}:{' '}
                  {totals.cost5Yr > 0 && Number.isFinite(roi.roiMultiple) && roi.roiMultiple > 0
                    ? `${roi.roiMultiple.toFixed(2)}x`
                    : totals.cost5Yr <= 0
                      ? copy.zeroCostMultiple
                      : `${(Number.isFinite(roi.roiMultiple) ? roi.roiMultiple : 0).toFixed(2)}x`}
                </span>
              </div>
            </div>

            <div className="kt-ent-chart-frame">
              <div className="kt-ent-chart-top">
                <h3 className="kt-ent-chart-title">{copy.chartTitle}</h3>
                <div className="kt-ent-legend">
                  <span className="kt-ent-legend__item">
                    <span className="kt-ent-swatch kt-ent-swatch--fraud" aria-hidden="true" />
                    <span>{copy.legendFraud}</span>
                  </span>
                  <span className="kt-ent-legend__item">
                    <span className="kt-ent-swatch kt-ent-swatch--equity" aria-hidden="true" />
                    <span>{copy.legendEquity}</span>
                  </span>
                  <span className="kt-ent-legend__item">
                    <span className="kt-ent-swatch kt-ent-swatch--cost" aria-hidden="true" />
                    <span>{copy.legendCost}</span>
                  </span>
                  <span className="kt-ent-legend__item">
                    <span className="kt-ent-swatch kt-ent-swatch--line" aria-hidden="true" />
                    <span>{copy.legendCum}</span>
                  </span>
                </div>
              </div>

              <svg
                viewBox="0 0 680 306"
                role="img"
                aria-label={copy.chartAria
                  .replace('{net}', formatUsdCompact(roi.fiveYearNetUsd))
                  .replace('{payback}', paybackText)}
                className="kt-ent-svg"
              >
                {chartGeom.yTicks.map((tick, idx) => (
                  <g key={idx}>
                    <line
                      x1={chartGeom.plotLeft}
                      y1={tick.y}
                      x2={chartGeom.plotRight}
                      y2={tick.y}
                      className="kt-ent-svg-grid"
                    />
                    <text
                      x={chartGeom.plotLeft - 10}
                      y={tick.y + 4}
                      textAnchor="end"
                      className="kt-ent-svg-axis"
                    >
                      {formatUsdCompact(tick.val)}
                    </text>
                  </g>
                ))}

                <line
                  x1={chartGeom.plotLeft}
                  y1={chartGeom.zeroY}
                  x2={chartGeom.plotRight}
                  y2={chartGeom.zeroY}
                  className="kt-ent-svg-zero"
                />

                {chartGeom.columns.map((col) => (
                  <g key={col.yr.year}>
                    {col.fraudH > 0 && (
                      <rect
                        x={col.benefitX}
                        y={col.fraudY}
                        width={col.barW}
                        height={col.fraudH}
                        rx={3}
                        className="kt-ent-svg-bar-fraud"
                      />
                    )}
                    {col.equityH > 0 && (
                      <rect
                        x={col.benefitX}
                        y={col.equityY}
                        width={col.barW}
                        height={col.equityH}
                        rx={3}
                        className="kt-ent-svg-bar-equity"
                      />
                    )}
                    {col.costH > 0 && (
                      <rect
                        x={col.costX}
                        y={col.costY}
                        width={col.barW}
                        height={col.costH}
                        rx={3}
                        className="kt-ent-svg-bar-cost"
                      />
                    )}
                    <text
                      x={col.cx}
                      y={chartGeom.plotBottom + 20}
                      textAnchor="middle"
                      className="kt-ent-svg-year"
                    >
                      {copy.yearShort.replace('{y}', String(col.yr.year))}
                    </text>
                    {col.ramp < 1 && (
                      <text
                        x={col.cx}
                        y={chartGeom.plotBottom + 36}
                        textAnchor="middle"
                        className="kt-ent-svg-ramp"
                      >
                        ({copy.rampNote})
                      </text>
                    )}
                  </g>
                ))}

                <path d={chartGeom.linePath} className="kt-ent-svg-cum-line" />

                {chartGeom.columns.map((col) => (
                  <g key={`node-${col.yr.year}`}>
                    {col.showLeader && (
                      <line
                        x1={col.cx}
                        y1={Math.round((col.cumY - 5) * 10) / 10}
                        x2={col.cx}
                        y2={col.pillY + col.pillH}
                        className="kt-ent-svg-cum-leader"
                      />
                    )}
                    <circle cx={col.cx} cy={col.cumY} r={4.5} className="kt-ent-svg-cum-node" />
                    <rect
                      x={col.pillX}
                      y={col.pillY}
                      width={col.pillW}
                      height={col.pillH}
                      rx={4}
                      className="kt-ent-svg-cum-pill"
                    />
                    <text
                      x={col.cx}
                      y={col.labelY}
                      textAnchor="middle"
                      className="kt-ent-svg-cum-label"
                    >
                      {col.labelText}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            <div className="kt-ent-ledger-wrap">
              <table className="kt-ent-ledger">
                <thead>
                  <tr>
                    <th scope="col">{tr('roi.table.year')}</th>
                    <th scope="col" className="kt-ent-num-cell">
                      {tr('roi.table.fraud')}
                    </th>
                    <th scope="col" className="kt-ent-num-cell">
                      {tr('roi.table.declines')}
                    </th>
                    <th scope="col" className="kt-ent-num-cell">
                      {tr('roi.table.cost')}
                    </th>
                    <th scope="col" className="kt-ent-num-cell">
                      {tr('roi.table.net')}
                    </th>
                    <th scope="col" className="kt-ent-num-cell">
                      {tr('roi.table.cumulative')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {roi.years.map((yr) => (
                    <tr key={yr.year}>
                      <th scope="row">{copy.yearShort.replace('{y}', String(yr.year))}</th>
                      <td className="kt-ent-num-cell">{formatUsdFull(yr.fraudSavingsUsd)}</td>
                      <td className="kt-ent-num-cell">{formatUsdFull(yr.falseDeclineSavingsUsd)}</td>
                      <td className="kt-ent-num-cell">{formatUsdFull(yr.costUsd)}</td>
                      <td
                        className={`kt-ent-num-cell ${
                          yr.netUsd >= 0 ? 'kt-ent-num-pos' : 'kt-ent-num-neg'
                        }`}
                      >
                        {formatUsdFull(yr.netUsd)}
                      </td>
                      <td
                        className={`kt-ent-num-cell ${
                          yr.cumulativeNetUsd >= 0 ? 'kt-ent-num-pos' : 'kt-ent-num-neg'
                        }`}
                      >
                        {formatUsdFull(yr.cumulativeNetUsd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="kt-ent-assumptions">
              {roi.assumptions.map((key) => (
                <li key={key}>{tr(key)}</li>
              ))}
            </ul>
          </div>
        </div>

        <footer className="kt-ent-citations">
          <h3 className="kt-ent-citations__title">{copy.citationsTitle}</h3>
          <ul className="kt-ent-citations__grid">
            {copy.citations.map((item, idx) => (
              <li key={idx}>
                <span className="kt-ent-citations__source">{item.source}</span> {item.detail}
              </li>
            ))}
          </ul>
        </footer>
      </section>
    </div>
  );
}

export default CommercialMoatRoi;
