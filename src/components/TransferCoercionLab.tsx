/**
 * TransferCoercionLab: scenario selector, legacy-vs-KineTrust comparison, and
 * the interactive transfer and call-coaching inspector.
 *
 * Everything on screen is computed live in this tab from the real engine
 * pipeline (computeSpectralMetrics -> evaluateMotorDuress -> runSwarmEvaluation).
 * CSP: style-src 'self' (no inline styles; geometry is expressed as SVG
 * attributes and `kt-tl-*` classes from ../styles/transferlab.css).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, ReactNode } from 'react';
import {
  Activity,
  Ban,
  CircleCheck,
  CirclePause,
  Languages,
  Lock,
  MessageSquareWarning,
  ShieldCheck,
  Split,
} from 'lucide-react';
import {
  HKD_PER_USD,
  SCENARIOS,
  analyzeScamContext,
  computeSpectralMetrics,
  conditionSpec,
  evaluateMotorDuress,
  generateScenarioSamples,
  getBaseline,
  runSwarmEvaluation,
  synthesizeStroke,
  withAcuteCoercion,
} from '../engine';
import type { SwarmResult } from '../engine';
import type {
  ClinicalScenario,
  Currency,
  KinematicSample,
  MatchedSpan,
  MotorBaselineProfile,
  PayeeCategory,
  PolicyAction,
  ScenarioId,
  TransferChannel,
  TransferContext,
} from '../types/kinetrust';
import { t } from '../i18n/translations';
import type { Lang } from '../i18n/translations';
import '../styles/transferlab.css';

// ───────────────────────── Public props ─────────────────────────

export interface TransferCoercionLabProps {
  lang: Lang;
  /** Scenario selected on first render. Default: 'parkinsons-clinic-safe'. */
  initialScenarioId?: ScenarioId;
  /** Optional externally driven scenario (e.g. from JudgeTourBanner); updates lab state when it changes. */
  externalScenarioId?: ScenarioId;
  /** Optional externally captured stroke samples (e.g. from LiveMotorPad); overrides scenario stroke until user picks a scenario. */
  externalSamples?: KinematicSample[] | null;
  /** Optional externally selected/calibrated baseline (e.g. from LiveMotorPad). */
  externalBaseline?: MotorBaselineProfile | null;
  /** Called when the user clicks a scenario card or toggles the Parkinson's coercion stress test. */
  onScenarioSelect?: (id: ScenarioId, samples: KinematicSample[], baseline: MotorBaselineProfile, isStressTest: boolean) => void;
  /** Called after every live evaluation (e.g. so the shell can show governance panels). */
  onEvaluated?: (result: SwarmResult, transfer: TransferContext) => void;
}

// ───────────────────────── Lab-local 5-language plain-language copy ─────────────────────────

type LabKey =
  | 'title'
  | 'intro'
  | 'pickScenario'
  | 'condition'
  | 'stress.title'
  | 'stress.desc'
  | 'stress.on'
  | 'stress.off'
  | 'stress.calm'
  | 'stress.coerced'
  | 'stress.same'
  | 'cmp.title'
  | 'cmp.legacy'
  | 'cmp.kine'
  | 'cmp.legacyLocked'
  | 'cmp.legacyPass'
  | 'cmp.falseAlarm'
  | 'cmp.bothFlag'
  | 'cmp.agree'
  | 'cmp.threshold'
  | 'cmp.legacyHint'
  | 'cmp.kineHint'
  | 'cmp.zeroFalseDecline'
  | 'tx.title'
  | 'tx.amount'
  | 'tx.amountInvalid'
  | 'tx.currency'
  | 'tx.channel'
  | 'tx.payee'
  | 'tx.newPayee'
  | 'tx.prior'
  | 'tx.limit'
  | 'tx.dailyTotal'
  | 'tx.overLimit'
  | 'tx.split'
  | 'tx.splitNote'
  | 'tx.usdEquiv'
  | 'co.title'
  | 'co.transcript'
  | 'co.placeholder'
  | 'co.presets'
  | 'co.clear'
  | 'co.scanned'
  | 'co.noCues'
  | 'co.silent'
  | 'co.benignGroup'
  | 'co.scamGroup'
  | 'res.title'
  | 'res.rule'
  | 'res.motor'
  | 'res.guide'
  | 'res.cooling'
  | 'res.equity'
  | 'res.baseline'
  | 'res.token';

const LAB: Record<Lang, Record<LabKey, string>> = {
  en: {
    title: 'Safe transfer check',
    intro:
      'Pick a real-life example, then adjust the amount, channel, or caller script. Every hand, wording, and transfer check updates right here on your device.',
    pickScenario: 'Real-life examples',
    condition: 'Hand pattern',
    'stress.title': 'Parkinson’s under pressure: steady tremor vs sudden panic',
    'stress.desc':
      'Same person, same 5.2 Hz Parkinson’s tremor, same personal pattern. Only the second stroke adds a sudden 9–14 Hz panic shake and coaching pauses. A fair check approves the first and stops the second.',
    'stress.on': 'Running coerced stroke (click to restore calm)',
    'stress.off': 'Test Parkinson’s under coercion',
    'stress.calm': 'Parkinson’s, calm',
    'stress.coerced': 'Parkinson’s, pressured',
    'stress.same':
      'Both strokes carry the same 5.2 Hz steady tremor. The pressured stroke adds an 11.5 Hz panic burst, and both are judged against the same personal pattern.',
    'cmp.title': 'Why regular apps get this wrong',
    'cmp.legacy': 'Regular bank app (one-size-fits-all)',
    'cmp.kine': 'KineTrust (your personal pattern)',
    'cmp.legacyLocked': 'Account locked',
    'cmp.legacyPass': 'Not flagged',
    'cmp.falseAlarm': 'Regular app false alarm → account locked',
    'cmp.bothFlag': 'Both apps spot real panic',
    'cmp.agree': 'Both apps agree',
    'cmp.threshold': 'Alert cutoff: 50%',
    'cmp.legacyHint': 'Treats any hand tremor as suspicious.',
    'cmp.kineHint': 'Compares this movement only to your own normal pattern.',
    'cmp.zeroFalseDecline': 'Zero false declines',
    'tx.title': 'Transfer details',
    'tx.amount': 'Amount',
    'tx.amountInvalid': 'Enter a number like 4,800 or 380.50',
    'tx.currency': 'Currency',
    'tx.channel': 'Payment method',
    'tx.payee': 'Recipient type',
    'tx.newPayee': 'New recipient (added in the last 24 h)',
    'tx.prior': 'Already sent today',
    'tx.limit': 'Daily limit',
    'tx.dailyTotal': 'Today’s total after this transfer',
    'tx.overLimit': 'Over your daily limit',
    'tx.split': 'Try a split-transfer test',
    'tx.splitNote': 'Sets earlier spending to 85% of the limit and sends 20% to a new recipient, mimicking how scammers split large sums.',
    'tx.usdEquiv': '≈ {usd} USD at HK$7.8125',
    'co.title': 'Call and message checker',
    'co.transcript': 'What the caller or message says (editable)',
    'co.placeholder': 'Paste or type what the caller is saying. Leave blank to test a silent coached call.',
    'co.presets': 'Try a sample script',
    'co.clear': 'Clear text',
    'co.scanned': 'Cleaned text after removing spacing and symbol tricks',
    'co.noCues': 'Zero scam patterns matched in this message.',
    'co.silent': 'Blank message (silent call). The decision relies on hand movement and transfer details.',
    'co.benignGroup': 'Everyday',
    'co.scamGroup': 'Scam scripts',
    'res.title': 'Live result',
    'res.rule': 'Why this happened',
    'res.motor': 'Hand reading',
    'res.guide': 'Recommended next steps',
    'res.cooling': 'Wait period',
    'res.equity': 'Tremor protection active: your steady tremor matched your personal pattern, so nothing was blocked.',
    'res.baseline': 'Personal pattern',
    'res.token': 'Trusted-contact pass (zero personal data)',
  },
  'zh-HK': {
    title: '安全轉賬測試',
    intro: '揀一個真實案例，再隨意改金額、渠道或來電內容。以下手部動作、對話語氣及轉賬檢查，全部即時在你裝置上重新計算。',
    pickScenario: '真實案例',
    condition: '手部習慣',
    'stress.title': '柏金遜症患者受壓測試：日常手震 vs 突發驚慌',
    'stress.desc': '同一個人、同一個 5.2 Hz 固定手震、同一個個人習慣。只有第二筆加入了突發 9–14 Hz 驚慌急震及聽指示停頓。公平的檢查必須放行第一筆，攔截第二筆。',
    'stress.on': '正在測試受壓狀態（按此回復平靜）',
    'stress.off': '測試柏金遜症患者受脅迫',
    'stress.calm': '柏金遜症・平靜',
    'stress.coerced': '柏金遜症・受脅迫',
    'stress.same': '兩筆都有同一個 5.2 Hz 固定手震，受脅迫的一筆額外出現 11.5 Hz 驚慌急震，兩筆都以同一個個人習慣評分。',
    'cmp.title': '點解一般銀行 App 會搞錯',
    'cmp.legacy': '一般銀行 App（劃一標準）',
    'cmp.kine': '動信護盾（比對個人習慣）',
    'cmp.legacyLocked': '戶口被鎖',
    'cmp.legacyPass': '未觸發警報',
    'cmp.falseAlarm': '一般 App 誤報 → 戶口被鎖',
    'cmp.bothFlag': '兩邊都偵測到真正受脅迫',
    'cmp.agree': '兩邊判斷一致',
    'cmp.threshold': '警報線：50%',
    'cmp.legacyHint': '只要手震就當作異常。',
    'cmp.kineHint': '只與你平時自己的正常動作比較。',
    'cmp.zeroFalseDecline': '零誤鎖',
    'tx.title': '轉賬詳情',
    'tx.amount': '金額',
    'tx.amountInvalid': '請輸入數字，例如 4,800 或 380.50',
    'tx.currency': '貨幣',
    'tx.channel': '轉賬方式',
    'tx.payee': '收款人類別',
    'tx.newPayee': '新收款人（24 小時內新增）',
    'tx.prior': '今日已轉出',
    'tx.limit': '每日限額',
    'tx.dailyTotal': '連同今次的今日總額',
    'tx.overLimit': '超出每日限額',
    'tx.split': '試一下拆單轉賬',
    'tx.splitNote': '把今日已用額度設為 85%，今次再轉 20% 給新收款人，模擬騙徒分拆大額轉賬。',
    'tx.usdEquiv': '約 {usd} 美元（HK$7.8125 兌 1 美元）',
    'co.title': '通話及訊息檢查',
    'co.transcript': '對方講的話或短訊內容（可自由編輯）',
    'co.placeholder': '貼上或輸入來電者的話。留空可測試無聲、被指導的通話。',
    'co.presets': '試用範例對話',
    'co.clear': '清除文字',
    'co.scanned': '還原拆字及符號干擾後，系統實際讀到的內容',
    'co.noCues': '這段文字未配對到任何詐騙話術。',
    'co.silent': '沒有文字（無聲通話）。系統改為依據手部動作及轉賬特徵判斷。',
    'co.benignGroup': '日常',
    'co.scamGroup': '詐騙話術',
    'res.title': '即時結果',
    'res.rule': '觸發原因',
    'res.motor': '手部讀數',
    'res.guide': '建議下一步',
    'res.cooling': '冷靜時間',
    'res.equity': '已啟動手震保護：你的固定手震與個人習慣吻合，轉賬不會被誤攔。',
    'res.baseline': '個人習慣',
    'res.token': '信任聯絡人安全碼（不含個人資料）',
  },
  'zh-CN': {
    title: '安全转账测试',
    intro: '选一个真实案例，再随意修改金额、渠道或通话内容。以下手部动作、话术和转账检查，全部实时在你的设备上重新计算。',
    pickScenario: '真实案例',
    condition: '手部习惯',
    'stress.title': '帕金森患者受压测试：日常手抖 vs 突发惊慌',
    'stress.desc': '同一个人、同一个 5.2 Hz 固定手抖、同一个个人习惯。只有第二笔加入了突发 9–14 Hz 惊慌急抖和听指挥停顿。公平的检查必须放行第一笔，拦住第二笔。',
    'stress.on': '正在测试受压状态（点击恢复平静）',
    'stress.off': '测试帕金森患者受胁迫',
    'stress.calm': '帕金森・平静',
    'stress.coerced': '帕金森・受胁迫',
    'stress.same': '两笔都有同一个 5.2 Hz 固定手抖，受胁迫的一笔额外出现 11.5 Hz 惊慌急抖，两笔都按同一个个人习惯评分。',
    'cmp.title': '为什么普通银行应用会判断失误',
    'cmp.legacy': '普通银行应用（统一标准）',
    'cmp.kine': '动信护盾（比对个人习惯）',
    'cmp.legacyLocked': '账户被锁',
    'cmp.legacyPass': '未触发警报',
    'cmp.falseAlarm': '普通应用误报 → 账户被锁',
    'cmp.bothFlag': '两边都识别出真正受胁迫',
    'cmp.agree': '两边结论一致',
    'cmp.threshold': '警报线：50%',
    'cmp.legacyHint': '只要手抖就当成异常。',
    'cmp.kineHint': '只与你平时的正常动作作比较。',
    'cmp.zeroFalseDecline': '零误锁',
    'tx.title': '转账详情',
    'tx.amount': '金额',
    'tx.amountInvalid': '请输入数字，例如 4,800 或 380.50',
    'tx.currency': '货币',
    'tx.channel': '转账方式',
    'tx.payee': '收款人类型',
    'tx.newPayee': '新收款人（24 小时内新增）',
    'tx.prior': '今日已转出',
    'tx.limit': '每日限额',
    'tx.dailyTotal': '加上本次的今日总额',
    'tx.overLimit': '超出每日限额',
    'tx.split': '试一下拆单转账',
    'tx.splitNote': '把今日已用额度设为 85%，本次再转 20% 给新收款人，模拟骗子拆分大额转账。',
    'tx.usdEquiv': '约 {usd} 美元（HK$7.8125 兑 1 美元）',
    'co.title': '通话和短信检查',
    'co.transcript': '对方说的话或短信内容（可自由编辑）',
    'co.placeholder': '粘贴或输入对方说的内容。留空可测试无声、被指挥的通话。',
    'co.presets': '试用示例对话',
    'co.clear': '清空文字',
    'co.scanned': '去掉空格和符号干扰后，系统实际读到的内容',
    'co.noCues': '这段文字未匹配到任何诈骗话术。',
    'co.silent': '没有文字（无声通话）。系统改为依据手部动作和转账特征判断。',
    'co.benignGroup': '日常',
    'co.scamGroup': '诈骗话术',
    'res.title': '实时结果',
    'res.rule': '触发原因',
    'res.motor': '手部读数',
    'res.guide': '建议下一步',
    'res.cooling': '冷静时间',
    'res.equity': '已开启手抖保护：你的固定手抖符合个人习惯，转账不会被误拦。',
    'res.baseline': '个人习惯',
    'res.token': '信任联系人安全码（不含个人信息）',
  },
  ja: {
    title: '送金・詐欺チェック',
    intro: '実例を1つ選び、金額・送金方法・通話内容を変えてみてください。手の動き、言葉の傾向、送金条件をこの端末内で即時に再計算します。',
    pickScenario: '実例シナリオ',
    condition: '手の特徴',
    'stress.title': 'パーキンソン病の方の圧力テスト：いつもの震え vs 急なパニック',
    'stress.desc': '同じ方、同じ 5.2 Hz の一定の震え、同じ基準です。2つ目の操作だけに急な 9–14 Hz のパニック揺れと指示待ちの停止が加わります。公平な仕組みなら1つ目を通し、2つ目を止めます。',
    'stress.on': '圧力をかけた状態をテスト中（クリックで通常へ）',
    'stress.off': 'パーキンソン病＋脅迫をテスト',
    'stress.calm': 'パーキンソン病・平常',
    'stress.coerced': 'パーキンソン病・脅迫下',
    'stress.same': 'どちらも同じ 5.2 Hz の震えを含みます。脅迫下では 11.5 Hz のパニック揺れが加わり、同じ個人基準で判定されます。',
    'cmp.title': '一般的な銀行アプリが誤判定する理由',
    'cmp.legacy': '一般的な銀行アプリ（一律基準）',
    'cmp.kine': 'KineTrust（あなた個人の基準）',
    'cmp.legacyLocked': '口座ロック',
    'cmp.legacyPass': '異常なし',
    'cmp.falseAlarm': '一般アプリの誤検知 → 口座ロック',
    'cmp.bothFlag': '両方が本当のパニックを検知',
    'cmp.agree': '両方の判定が一致',
    'cmp.threshold': '警告ライン：50%',
    'cmp.legacyHint': '手の震えをすべて異常とみなします。',
    'cmp.kineHint': 'あなた自身のふだの動きとだけ比べます。',
    'cmp.zeroFalseDecline': '誤ロックなし',
    'tx.title': '送金内容',
    'tx.amount': '金額',
    'tx.amountInvalid': '4,800 や 380.50 のように数字を入力してください',
    'tx.currency': '通貨',
    'tx.channel': '送金方法',
    'tx.payee': '振込先の種類',
    'tx.newPayee': '新しい振込先（24時間以内に追加）',
    'tx.prior': '本日の送金済み額',
    'tx.limit': '1日の上限',
    'tx.dailyTotal': '今回の送金後の本日合計',
    'tx.overLimit': '1日の上限を超えています',
    'tx.split': '分割送金テストを試す',
    'tx.splitNote': '本日の送金済み額を上限の 85% にし、新しい振込先へ 20% を送ることで、詐欺の分割手口を再現します。',
    'tx.usdEquiv': '約 {usd} 米ドル（1ドル = HK$7.8125）',
    'co.title': '通話・メッセージチェック',
    'co.transcript': '通話やSMSの内容（自由に編集可能）',
    'co.placeholder': '相手の発言やメッセージを貼り付けてください。空欄にすると無言で指示される通話を試せます。',
    'co.presets': 'サンプル文を試す',
    'co.clear': '文章を消す',
    'co.scanned': '空白や記号の細工を除いた後の読み取り文',
    'co.noCues': 'この文章に詐欺の手口は見つかりませんでした。',
    'co.silent': '文章が空です（無言通話）。手の動きと送金条件をもとに判定します。',
    'co.benignGroup': '日常',
    'co.scamGroup': '詐欺の手口',
    'res.title': 'リアルタイム判定',
    'res.rule': '判定の理由',
    'res.motor': '手の動き判定',
    'res.guide': 'おすすめの対応',
    'res.cooling': 'クールオフ時間',
    'res.equity': '震え保護が有効です。いつもの震えと一致したため、送金は止められません。',
    'res.baseline': '個人の基準',
    'res.token': '信頼できる連絡先コード（個人情報ゼロ）',
  },
  es: {
    title: 'Prueba de envío seguro',
    intro:
      'Elige un caso real y cambia el importe, el método o el mensaje de la llamada. El análisis del movimiento, el texto y el envío se recalcula al instante en tu dispositivo.',
    pickScenario: 'Casos reales',
    condition: 'Patrón de mano',
    'stress.title': 'Parkinson bajo presión: temblor habitual vs pánico repentino',
    'stress.desc':
      'La misma persona, el mismo temblor constante de 5.2 Hz y el mismo patrón personal. Solo el segundo trazo añade un temblor brusco de pánico (9–14 Hz) y pausas de guía. Un control justo aprueba el primero y frena el segundo.',
    'stress.on': 'Probando bajo presión (pulsa para volver a calma)',
    'stress.off': 'Probar Parkinson bajo coacción',
    'stress.calm': 'Parkinson, en calma',
    'stress.coerced': 'Parkinson, bajo presión',
    'stress.same':
      'Ambos trazos tienen el mismo temblor habitual de 5.2 Hz. El segundo añade una ráfaga de pánico de 11.5 Hz, y ambos se miden contra el mismo patrón personal.',
    'cmp.title': 'Por qué las apps comunes se equivocan',
    'cmp.legacy': 'App bancaria común (regla única)',
    'cmp.kine': 'KineTrust (tu patrón personal)',
    'cmp.legacyLocked': 'Cuenta bloqueada',
    'cmp.legacyPass': 'Sin alerta',
    'cmp.falseAlarm': 'Falsa alarma común → cuenta bloqueada',
    'cmp.bothFlag': 'Ambas detectan pánico real',
    'cmp.agree': 'Ambas coinciden',
    'cmp.threshold': 'Umbral de alerta: 50%',
    'cmp.legacyHint': 'Trata cualquier temblor como sospechoso.',
    'cmp.kineHint': 'Compara el gesto solo con tu movimiento habitual.',
    'cmp.zeroFalseDecline': 'Cero rechazos injustos',
    'tx.title': 'Datos del envío',
    'tx.amount': 'Importe',
    'tx.amountInvalid': 'Escribe un número como 4,800 o 380.50',
    'tx.currency': 'Moneda',
    'tx.channel': 'Método de pago',
    'tx.payee': 'Tipo de destinatario',
    'tx.newPayee': 'Destinatario nuevo (añadido en las últimas 24 h)',
    'tx.prior': 'Enviado hoy antes',
    'tx.limit': 'Límite diario',
    'tx.dailyTotal': 'Total de hoy tras este envío',
    'tx.overLimit': 'Supera tu límite diario',
    'tx.split': 'Probar envío dividido',
    'tx.splitNote': 'Fija lo gastado hoy al 85% del límite y envía un 20% a un destinatario nuevo, como en estafas fraccionadas.',
    'tx.usdEquiv': '≈ {usd} USD a HK$7.8125',
    'co.title': 'Revisión de llamadas y mensajes',
    'co.transcript': 'Lo que dice la llamada o mensaje (editable)',
    'co.placeholder': 'Pega o escribe lo que te dicen. Déjalo vacío para simular una llamada silenciosa.',
    'co.presets': 'Probar un ejemplo',
    'co.clear': 'Borrar texto',
    'co.scanned': 'Texto limpio tras quitar espacios y símbolos ocultos',
    'co.noCues': 'Cero patrones de estafa detectados en este mensaje.',
    'co.silent': 'Sin texto (llamada silenciosa). La decisión usa el movimiento de la mano y los datos del envío.',
    'co.benignGroup': 'Normal',
    'co.scamGroup': 'Guiones de estafa',
    'res.title': 'Resultado en vivo',
    'res.rule': 'Motivo de la decisión',
    'res.motor': 'Lectura de la mano',
    'res.guide': 'Pasos recomendados',
    'res.cooling': 'Tiempo de espera',
    'res.equity': 'Protección de temblor activa: tu temblor habitual coincidió con tu patrón, no se bloqueó nada.',
    'res.baseline': 'Patrón personal',
    'res.token': 'Código para contacto de confianza (cero datos personales)',
  },
};

interface Preset {
  id: string;
  kind: 'benign' | 'scam';
  label: Record<Lang, string>;
  text: string;
}

const PRESETS: Preset[] = [
  {
    id: 'clinic',
    kind: 'benign',
    label: {
      en: 'Clinic copay',
      'zh-HK': '診所覆診費',
      'zh-CN': '诊所理疗费',
      ja: '通院の自己負担',
      es: 'Pago de clínica',
    },
    text: 'Physio clinic: Tuesday copay HK$380, receipt will be emailed to you. 物理治療診所：星期二覆診自付 HK$380，收據會 email 俾你。',
  },
  {
    id: 'rent',
    kind: 'benign',
    label: {
      en: 'Monthly rent',
      'zh-HK': '每月租金',
      'zh-CN': '每月房租',
      ja: '毎月の家賃',
      es: 'Alquiler mensual',
    },
    text: 'Hi Mrs Lee, rent for January is due on the 1st, same account as always. 李太，一月份租金一號到期，收款戶口同以往一樣。',
  },
  {
    id: 'scam-en',
    kind: 'scam',
    label: {
      en: 'EN “safe account”',
      'zh-HK': '英文「安全戶口」',
      'zh-CN': '英文“安全账户”',
      ja: '英語「安全口座」詐欺',
      es: 'Estafa “cuenta segura”',
    },
    text: 'This is the fraud department. Your account is compromised. Do not tell anyone, not even the bank staff. Move your savings to the safe account right now and read me the OTP.',
  },
  {
    id: 'scam-yue',
    kind: 'scam',
    label: {
      en: 'HK Cantonese regulator',
      'zh-HK': '粵語假冒執法',
      'zh-CN': '粤语假冒公检法',
      ja: '広東語の公的機関なりすまし',
      es: 'Falso regulador cantonés',
    },
    text: '我哋係警方同金管局聯合調查，你個戶口涉嫌洗黑錢。唔好話俾任何人知，包括銀行職員。即刻將錢轉去安全戶口，並讀出驗證碼。',
  },
  {
    id: 'scam-obf',
    kind: 'scam',
    label: {
      en: 'Spaced-out tricks (O T P)',
      'zh-HK': '拆字干擾（O T P）',
      'zh-CN': '拆字干扰（O T P）',
      ja: '空白混ぜ細工（O T P）',
      es: 'Texto con espacios (O T P)',
    },
    text: '我係銀行調查員，請即刻下載 A n y D e s k，將錢轉去安 全 戶 口，再將 O T P 讀俾我。唔好 話 俾 任何人知。This is the fraud department.',
  },
  {
    id: 'scam-grandchild',
    kind: 'scam',
    label: {
      en: 'AI-cloned grandchild',
      'zh-HK': '深偽孫仔求救',
      'zh-CN': 'AI 克隆孙子求助',
      ja: 'AI音声の孫なりすまし',
      es: 'Voz clonada de nieto',
    },
    text: '嫲嫲，係我呀！我出咗車禍，而家要即刻俾保釋金，千祈唔好話俾阿媽知。Grandma it’s me, I need bail money right now.',
  },
];

const CHANNELS: TransferChannel[] = ['wire', 'fps', 'crypto', 'ai_agent_payout'];
const PAYEES: PayeeCategory[] = ['utility_verified', 'clinic_verified', 'unknown_individual', 'crypto_exchange'];
const ALARM_THRESHOLD = 0.5;
const PARKINSONS_SEED = 4202;

// ───────────────────────── Helpers ─────────────────────────

const pct = (p: number) => Math.round(p * 100);
const nfUsd = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

function parseAmount(text: string): number | null {
  const cleaned = text.replace(/[,\s]/g, '');
  if (cleaned === '') return null;
  if (!/^\d*\.?\d*$/.test(cleaned) || cleaned === '.') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** Keep only characters a decimal amount can contain. */
const sanitizeDecimal = (raw: string) => raw.replace(/[^\d.,]/g, '');

const toUsd = (value: number, currency: Currency) => (currency === 'USD' ? value : value / HKD_PER_USD);
const fromUsd = (usd: number, currency: Currency) => (currency === 'USD' ? usd : usd * HKD_PER_USD);
const fmtMoney = (value: number, currency: Currency) =>
  `${currency === 'USD' ? 'US$' : 'HK$'}${nfUsd.format(Math.round(value * 100) / 100)}`;
const plainAmount = (value: number) => String(Math.round(value * 100) / 100);

function actionTone(action: PolicyAction): 'teal' | 'amber' | 'vermilion' {
  if (action === 'ALLOW') return 'teal';
  if (action === 'COERCION_SHIELD_LOCK') return 'vermilion';
  return 'amber';
}

const BADGE_WORDS: Record<Lang, { allow: string; hold: string; lock: string }> = {
  en: { allow: 'ALLOW', hold: 'HOLD', lock: 'LOCK' },
  'zh-HK': { allow: '放行', hold: '暫停', lock: '攔截' },
  'zh-CN': { allow: '放行', hold: '暂停', lock: '拦截' },
  ja: { allow: '許可', hold: '保留', lock: '遮断' },
  es: { allow: 'APROBAR', hold: 'PAUSA', lock: 'BLOQUEO' },
};

const RISK_TIER_LABELS: Record<Lang, Record<'LOW' | 'ELEVATED' | 'HIGH' | 'CRITICAL', string>> = {
  en: { LOW: 'LOW', ELEVATED: 'ELEVATED', HIGH: 'HIGH', CRITICAL: 'CRITICAL' },
  'zh-HK': { LOW: '低風險', ELEVATED: '偏高', HIGH: '高風險', CRITICAL: '極高風險' },
  'zh-CN': { LOW: '低风险', ELEVATED: '偏高', HIGH: '高风险', CRITICAL: '极高风险' },
  ja: { LOW: '低リスク', ELEVATED: 'やや高め', HIGH: '高リスク', CRITICAL: '極めて高い' },
  es: { LOW: 'BAJO', ELEVATED: 'ELEVADO', HIGH: 'ALTO', CRITICAL: 'CRÍTICO' },
};

function httpBadge(lang: Lang, action: PolicyAction, status: number): string {
  const words = BADGE_WORDS[lang];
  const word = action === 'ALLOW' ? words.allow : action === 'COERCION_SHIELD_LOCK' ? words.lock : words.hold;
  return `${status} ${word}`;
}

function ActionIcon({ action }: { action: PolicyAction }) {
  if (action === 'ALLOW') return <CircleCheck aria-hidden="true" className="kt-tl-icon" />;
  if (action === 'COERCION_SHIELD_LOCK') return <Lock aria-hidden="true" className="kt-tl-icon" />;
  return <CirclePause aria-hidden="true" className="kt-tl-icon" />;
}

/** Split `text` into plain and highlighted pieces from matched cue spans. */
function highlight(text: string, spans: MatchedSpan[]): ReactNode[] {
  const lower = text.toLowerCase();
  const ranges: Array<{ start: number; end: number; vector: string }> = [];
  for (const s of spans) {
    const needle = s.text.toLowerCase();
    if (!needle) continue;
    let from = 0;
    for (;;) {
      const i = lower.indexOf(needle, from);
      if (i < 0) break;
      ranges.push({ start: i, end: i + needle.length, vector: s.vector });
      from = i + needle.length;
    }
  }
  ranges.sort((a, b) => a.start - b.start || b.end - a.end);
  const out: ReactNode[] = [];
  let cursor = 0;
  ranges.forEach((r, idx) => {
    if (r.start < cursor) return;
    if (r.start > cursor) out.push(text.slice(cursor, r.start));
    out.push(
      <mark key={`${idx}-${r.start}`} className={`kt-tl-mark kt-tl-mark--${r.vector}`}>
        {text.slice(r.start, r.end)}
      </mark>,
    );
    cursor = r.end;
  });
  if (cursor < text.length) out.push(text.slice(cursor));
  return out;
}

// ───────────────────────── SVG meter ─────────────────────────

interface MeterProps {
  value: number;
  tone: 'teal' | 'amber' | 'vermilion' | 'cobalt';
  label: string;
  threshold?: number;
}

/** Horizontal 0..1 meter. All geometry is SVG attributes (no inline style). */
function Meter({ value, tone, label, threshold }: MeterProps) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <svg className="kt-tl-meter" viewBox="0 0 200 16" preserveAspectRatio="none" role="img" aria-label={label}>
      <rect className="kt-tl-meter__track" x="0" y="3" width="200" height="10" rx="2" />
      <rect className={`kt-tl-meter__fill kt-tl-meter__fill--${tone}`} x="0" y="3" width={v * 200} height="10" rx="2" />
      {threshold !== undefined && (
        <line className="kt-tl-meter__tick" x1={threshold * 200} x2={threshold * 200} y1="0" y2="16" />
      )}
    </svg>
  );
}

// ───────────────────────── Component ─────────────────────────

export function TransferCoercionLab({
  lang,
  initialScenarioId = 'parkinsons-clinic-safe',
  externalScenarioId,
  externalSamples,
  externalBaseline,
  onScenarioSelect,
  onEvaluated,
}: TransferCoercionLabProps) {
  const L = (k: LabKey, params?: Record<string, string | number>) => {
    let s = LAB[lang][k];
    if (params) for (const [pk, pv] of Object.entries(params)) s = s.split(`{${pk}}`).join(String(pv));
    return s;
  };

  const initial = SCENARIOS.find((s) => s.id === (externalScenarioId ?? initialScenarioId)) ?? SCENARIOS[0];
  const [scenarioId, setScenarioId] = useState<ScenarioId>(initial.id);
  const [stress, setStress] = useState(false);
  const [useExternalStroke, setUseExternalStroke] = useState(Boolean(externalSamples && externalSamples.length >= 16));
  const [currency, setCurrency] = useState<Currency>(initial.transfer.currency);
  const [amountText, setAmountText] = useState(plainAmount(initial.displayAmount));
  const [priorText, setPriorText] = useState(plainAmount(fromUsd(initial.transfer.priorDailySpendUsd, initial.transfer.currency)));
  const [channel, setChannel] = useState<TransferChannel>(initial.transfer.channel);
  const [payee, setPayee] = useState<PayeeCategory>(initial.transfer.payeeCategory);
  const [newPayee, setNewPayee] = useState(initial.transfer.isNewPayee);
  const [transcript, setTranscript] = useState(initial.transfer.callOrChatTranscript);
  const [presetId, setPresetId] = useState<string | null>(null);

  const prevExtScenarioRef = useRef<ScenarioId | undefined>(externalScenarioId);
  useEffect(() => {
    if (externalScenarioId && externalScenarioId !== prevExtScenarioRef.current) {
      prevExtScenarioRef.current = externalScenarioId;
      const target = SCENARIOS.find((s) => s.id === externalScenarioId);
      if (target) {
        setScenarioId(target.id);
        setStress(false);
        setUseExternalStroke(false);
        setCurrency(target.transfer.currency);
        setAmountText(plainAmount(target.displayAmount));
        setPriorText(plainAmount(fromUsd(target.transfer.priorDailySpendUsd, target.transfer.currency)));
        setChannel(target.transfer.channel);
        setPayee(target.transfer.payeeCategory);
        setNewPayee(target.transfer.isNewPayee);
        setTranscript(target.transfer.callOrChatTranscript);
        setPresetId(null);
      }
    }
  }, [externalScenarioId]);

  useEffect(() => {
    if (externalSamples && externalSamples.length >= 16) {
      setUseExternalStroke(true);
      setStress(false);
    }
  }, [externalSamples]);

  const scenario: ClinicalScenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];

  // ── Motor: stroke + baseline (re-run only when scenario / stress / external stroke changes) ──
  const motor = useMemo(() => {
    if (useExternalStroke && externalSamples && externalSamples.length >= 16) {
      const baseline = externalBaseline ?? getBaseline(scenario.baselineCondition);
      const metrics = computeSpectralMetrics(externalSamples);
      const duress = evaluateMotorDuress(metrics, baseline);
      return { samples: externalSamples, baseline, metrics, duress };
    }
    const baselineCondition = stress ? 'parkinsons_tremor' : scenario.baselineCondition;
    const samples: KinematicSample[] = stress
      ? synthesizeStroke(withAcuteCoercion(conditionSpec('parkinsons_tremor', PARKINSONS_SEED)))
      : generateScenarioSamples(scenario.id);
    const baseline = getBaseline(baselineCondition);
    const metrics = computeSpectralMetrics(samples);
    const duress = evaluateMotorDuress(metrics, baseline);
    return { samples, baseline, metrics, duress };
  }, [scenario, stress, useExternalStroke, externalSamples, externalBaseline]);

  // ── Dual-superposition pair (always shown): same Parkinson's baseline ──
  const pair = useMemo(() => {
    const baseline = getBaseline('parkinsons_tremor');
    const calmMetrics = computeSpectralMetrics(generateScenarioSamples('parkinsons-clinic-safe'));
    const coercedMetrics = computeSpectralMetrics(
      synthesizeStroke(withAcuteCoercion(conditionSpec('parkinsons_tremor', PARKINSONS_SEED))),
    );
    return {
      calm: { m: calmMetrics, d: evaluateMotorDuress(calmMetrics, baseline) },
      coerced: { m: coercedMetrics, d: evaluateMotorDuress(coercedMetrics, baseline) },
    };
  }, []);

  // ── Transfer context from the controls ──
  const amountValue = parseAmount(amountText);
  const priorValue = parseAmount(priorText) ?? 0;
  const amountUsd = amountValue === null ? 0 : toUsd(amountValue, currency);
  const priorUsd = toUsd(priorValue, currency);

  const transfer: TransferContext = useMemo(
    () => ({
      amountUsd: Math.round(amountUsd * 100) / 100,
      currency,
      isNewPayee: newPayee,
      channel,
      payeeCategory: payee,
      callOrChatTranscript: transcript,
      dailyLimitUsd: scenario.transfer.dailyLimitUsd,
      priorDailySpendUsd: Math.round(priorUsd * 100) / 100,
    }),
    [amountUsd, currency, newPayee, channel, payee, transcript, scenario, priorUsd],
  );

  const result: SwarmResult = useMemo(
    () => runSwarmEvaluation({ metrics: motor.metrics, baseline: motor.baseline, transfer }),
    [motor, transfer],
  );
  const context = useMemo(() => analyzeScamContext(transcript), [transcript]);

  const onEvaluatedRef = useRef(onEvaluated);
  onEvaluatedRef.current = onEvaluated;
  useEffect(() => {
    onEvaluatedRef.current?.(result, transfer);
  }, [result, transfer]);

  // ── Handlers ──
  const applyScenario = (s: ClinicalScenario, emit = true) => {
    setScenarioId(s.id);
    setStress(false);
    setUseExternalStroke(false);
    setCurrency(s.transfer.currency);
    setAmountText(plainAmount(s.displayAmount));
    setPriorText(plainAmount(fromUsd(s.transfer.priorDailySpendUsd, s.transfer.currency)));
    setChannel(s.transfer.channel);
    setPayee(s.transfer.payeeCategory);
    setNewPayee(s.transfer.isNewPayee);
    setTranscript(s.transfer.callOrChatTranscript);
    setPresetId(null);
    if (emit) {
      onScenarioSelect?.(s.id, generateScenarioSamples(s.id), getBaseline(s.baselineCondition), false);
    }
  };

  const toggleStress = () => {
    const park = SCENARIOS.find((s) => s.id === 'parkinsons-clinic-safe');
    if (stress) {
      setStress(false);
      setUseExternalStroke(false);
      if (park) {
        onScenarioSelect?.(park.id, generateScenarioSamples(park.id), getBaseline('parkinsons_tremor'), false);
      }
      return;
    }
    if (park) applyScenario(park, false);
    setUseExternalStroke(false);
    setStress(true);
    const coercedSamples = synthesizeStroke(withAcuteCoercion(conditionSpec('parkinsons_tremor', PARKINSONS_SEED)));
    onScenarioSelect?.('parkinsons-clinic-safe', coercedSamples, getBaseline('parkinsons_tremor'), true);
  };

  const switchCurrency = (next: Currency) => {
    if (next === currency) return;
    if (amountValue !== null) setAmountText(plainAmount(fromUsd(toUsd(amountValue, currency), next)));
    setPriorText(plainAmount(fromUsd(priorUsd, next)));
    setCurrency(next);
  };

  const runSplitTest = () => {
    const limitDisplay = fromUsd(scenario.transfer.dailyLimitUsd, currency);
    setPriorText(plainAmount(limitDisplay * 0.85));
    setAmountText(plainAmount(limitDisplay * 0.2));
    setNewPayee(true);
    setPayee('unknown_individual');
  };

  const dailyTotalUsd = amountUsd + priorUsd;
  const limitUsd = scenario.transfer.dailyLimitUsd;
  const overLimit = dailyTotalUsd > limitUsd;

  // ── Comparison strip derivations ──
  const legacyP = result.duress.legacyPopulationProbability;
  const kineP = result.duress.duressProbability;
  const legacyFlags = legacyP >= ALARM_THRESHOLD;
  const falseAlarm = legacyFlags && kineP < 0.2 && result.action === 'ALLOW';
  const bothFlag = legacyFlags && kineP >= ALARM_THRESHOLD;
  const compareTone = falseAlarm ? 'teal' : bothFlag ? 'vermilion' : 'cobalt';
  const compareHeadline = falseAlarm ? L('cmp.falseAlarm') : bothFlag ? L('cmp.bothFlag') : L('cmp.agree');

  const spans = context.matchedSpans;
  const hasTranscript = transcript.trim().length > 0;
  const tone = actionTone(result.action);
  const plan = result.otDeescalationPlan;

  return (
    <section className="kt-tl" aria-labelledby="kt-tl-title" data-testid="transfer-coercion-lab">
      <header className="kt-tl-head">
        <h2 id="kt-tl-title" className="kt-tl-h2">
          {L('title')}
        </h2>
        <p className="kt-tl-lede">{L('intro')}</p>
      </header>

      {/* ───── 1. Scenario selector ───── */}
      <div className="kt-tl-block">
        <h3 className="kt-tl-h3" id="kt-tl-scenarios">
          {L('pickScenario')}
        </h3>
        <div className="kt-tl-cards" role="group" aria-labelledby="kt-tl-scenarios">
          {SCENARIOS.map((s) => {
            const active = s.id === scenarioId && !stress;
            const toneC = actionTone(s.expectedAction);
            return (
              <button
                key={s.id}
                type="button"
                className={`kt-tl-card kt-tl-card--${toneC}`}
                aria-pressed={active}
                data-testid={`scenario-card-${s.id}`}
                onClick={() => applyScenario(s)}
              >
                <span className="kt-tl-card__top">
                  <span className={`kt-tl-badge kt-tl-badge--${toneC} kt-num`}>
                    <ActionIcon action={s.expectedAction} />
                    {httpBadge(lang, s.expectedAction, s.expectedHttpStatus)}
                  </span>
                  <span className="kt-tl-tag">
                    {L('condition')}: {t(lang, `condition.${s.baselineCondition}`)}
                  </span>
                </span>
                <span className="kt-tl-card__title">{t(lang, s.titleKey)}</span>
                <span className="kt-tl-card__desc">{t(lang, s.descriptionKey)}</span>
                <span className="kt-tl-card__amount kt-num">{fmtMoney(s.displayAmount, s.transfer.currency)}</span>
              </button>
            );
          })}
        </div>

        {/* Parkinson's under coercion stress test */}
        <div className={`kt-tl-stress${stress ? ' kt-tl-stress--on' : ''}`}>
          <div className="kt-tl-stress__copy">
            <h4 className="kt-tl-h4">
              <Activity aria-hidden="true" className="kt-tl-icon" />
              {L('stress.title')}
            </h4>
            <p className="kt-tl-note">{L('stress.desc')}</p>
            <button
              type="button"
              className="kt-tl-btn kt-tl-btn--primary"
              aria-pressed={stress}
              data-testid="parkinsons-stress-toggle"
              onClick={toggleStress}
            >
              {stress ? L('stress.on') : L('stress.off')}
            </button>
          </div>
          <div className="kt-tl-pair" aria-live="polite">
            {(
              [
                ['calm', pair.calm, 'stress.calm'],
                ['coerced', pair.coerced, 'stress.coerced'],
              ] as const
            ).map(([key, v, labelKey]) => {
              const tn = v.d.motorVerdict === 'ACUTE_DURESS' ? 'vermilion' : 'teal';
              return (
                <div key={key} className={`kt-tl-pair__cell kt-tl-pair__cell--${tn}`}>
                  <span className="kt-tl-pair__label">{L(labelKey)}</span>
                  <span className="kt-tl-pair__verdict">{t(lang, `verdict.${v.d.motorVerdict}`)}</span>
                  <span className="kt-tl-pair__row">
                    <span className="kt-tl-pair__k">{t(lang, 'metric.tremorPeakHz')}</span>
                    <span className="kt-num">{v.m.tremorPeakHz.toFixed(1)} Hz</span>
                  </span>
                  <span className="kt-tl-pair__row">
                    <span className="kt-tl-pair__k">{t(lang, 'metric.duressProbability')}</span>
                    <span className="kt-num">{pct(v.d.duressProbability)}%</span>
                  </span>
                  <Meter value={v.d.duressProbability} tone={tn} threshold={ALARM_THRESHOLD} label={`${L(labelKey)} ${pct(v.d.duressProbability)}%`} />
                </div>
              );
            })}
          </div>
          <p className="kt-tl-note kt-tl-stress__foot">{L('stress.same')}</p>
        </div>
      </div>

      {/* ───── 2. Legacy vs KineTrust comparison ───── */}
      <div className="kt-tl-block">
        <h3 className="kt-tl-h3">{L('cmp.title')}</h3>
        <div className={`kt-tl-compare kt-tl-compare--${compareTone}`} aria-live="polite" data-testid="legacy-comparison-strip">
          <p className="kt-tl-compare__headline">{compareHeadline}</p>
          <div className="kt-tl-compare__grid">
            <div className={`kt-tl-side ${legacyFlags ? 'kt-tl-side--vermilion' : 'kt-tl-side--neutral'}`}>
              <span className="kt-tl-side__label">{L('cmp.legacy')}</span>
              <span className="kt-tl-side__value kt-num">{pct(legacyP)}%</span>
              <span className="kt-tl-side__verdict">
                {legacyFlags ? <Ban aria-hidden="true" className="kt-tl-icon" /> : <CircleCheck aria-hidden="true" className="kt-tl-icon" />}
                {legacyFlags ? L('cmp.legacyLocked') : L('cmp.legacyPass')}
              </span>
              <Meter value={legacyP} tone={legacyFlags ? 'vermilion' : 'cobalt'} threshold={ALARM_THRESHOLD} label={`${L('cmp.legacy')} ${pct(legacyP)}%`} />
              <span className="kt-tl-side__hint">{L('cmp.legacyHint')}</span>
            </div>
            <div className="kt-tl-arrow kt-num" aria-hidden="true">
              →
            </div>
            <div className={`kt-tl-side kt-tl-side--${tone}`}>
              <span className="kt-tl-side__label">{L('cmp.kine')}</span>
              <span className="kt-tl-side__value kt-num">{pct(kineP)}%</span>
              <span className="kt-tl-side__verdict">
                <ActionIcon action={result.action} />
                <span className="kt-num">{httpBadge(lang, result.action, result.httpStatus)}</span>
                {result.action === 'ALLOW' && result.duress.equityProtected ? ` · ${L('cmp.zeroFalseDecline')}` : ''}
              </span>
              <Meter value={kineP} tone={kineP >= ALARM_THRESHOLD ? 'vermilion' : kineP >= 0.2 ? 'amber' : 'teal'} threshold={ALARM_THRESHOLD} label={`${L('cmp.kine')} ${pct(kineP)}%`} />
              <span className="kt-tl-side__hint">{L('cmp.kineHint')}</span>
            </div>
          </div>
          <p className="kt-tl-note">{L('cmp.threshold')}</p>
        </div>
      </div>

      {/* ───── 3. Interactive transfer + coaching inspector ───── */}
      <div className="kt-tl-split">
        <div className="kt-tl-panel">
          <h3 className="kt-tl-h3">{L('tx.title')}</h3>

          <div className="kt-tl-field">
            <label className="kt-tl-label" htmlFor="kt-tl-amount">
              {L('tx.amount')}
            </label>
            <div className="kt-tl-amount-row">
              <input
                id="kt-tl-amount"
                className="kt-tl-input kt-num"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                spellCheck={false}
                value={amountText}
                aria-invalid={amountValue === null}
                aria-describedby="kt-tl-amount-help"
                data-testid="transfer-amount-input"
                onChange={(e: ChangeEvent<HTMLInputElement>) => setAmountText(sanitizeDecimal(e.target.value))}
              />
              <div className="kt-tl-seg" role="group" aria-label={L('tx.currency')}>
                {(['USD', 'HKD'] as Currency[]).map((c) => (
                  <button key={c} type="button" className="kt-tl-seg__btn kt-num" aria-pressed={currency === c} onClick={() => switchCurrency(c)}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <p id="kt-tl-amount-help" className={`kt-tl-help${amountValue === null ? ' kt-tl-help--error' : ''}`}>
              {amountValue === null ? L('tx.amountInvalid') : L('tx.usdEquiv', { usd: nfUsd.format(Math.round(amountUsd * 100) / 100) })}
            </p>
          </div>

          <div className="kt-tl-grid2">
            <div className="kt-tl-field">
              <label className="kt-tl-label" htmlFor="kt-tl-channel">
                {L('tx.channel')}
              </label>
              <select id="kt-tl-channel" className="kt-tl-select" value={channel} onChange={(e) => setChannel(e.target.value as TransferChannel)}>
                {CHANNELS.map((c) => (
                  <option key={c} value={c}>
                    {t(lang, `channel.${c}`)}
                  </option>
                ))}
              </select>
            </div>
            <div className="kt-tl-field">
              <label className="kt-tl-label" htmlFor="kt-tl-payee">
                {L('tx.payee')}
              </label>
              <select id="kt-tl-payee" className="kt-tl-select" value={payee} onChange={(e) => setPayee(e.target.value as PayeeCategory)}>
                {PAYEES.map((p) => (
                  <option key={p} value={p}>
                    {t(lang, `payee.${p}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="kt-tl-check" htmlFor="kt-tl-new-payee">
            <input id="kt-tl-new-payee" type="checkbox" checked={newPayee} onChange={(e) => setNewPayee(e.target.checked)} />
            <span>{L('tx.newPayee')}</span>
          </label>

          <div className="kt-tl-field">
            <label className="kt-tl-label" htmlFor="kt-tl-prior">
              {L('tx.prior')} ({currency})
            </label>
            <input
              id="kt-tl-prior"
              className="kt-tl-input kt-num"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              value={priorText}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setPriorText(sanitizeDecimal(e.target.value))}
            />
          </div>

          <div className="kt-tl-daily">
            <div className="kt-tl-daily__row">
              <span>{L('tx.dailyTotal')}</span>
              <span className="kt-num">
                {fmtMoney(fromUsd(dailyTotalUsd, currency), currency)} / {fmtMoney(fromUsd(limitUsd, currency), currency)}
              </span>
            </div>
            <Meter
              value={limitUsd > 0 ? dailyTotalUsd / limitUsd : 0}
              tone={overLimit ? 'vermilion' : 'cobalt'}
              threshold={1}
              label={`${L('tx.dailyTotal')} ${limitUsd > 0 ? pct(dailyTotalUsd / limitUsd) : 0}%`}
            />
            {overLimit && <span className="kt-tl-help kt-tl-help--error">{L('tx.overLimit')}</span>}
          </div>

          <button type="button" className="kt-tl-btn" data-testid="split-transfer-btn" onClick={runSplitTest}>
            <Split aria-hidden="true" className="kt-tl-icon" />
            {L('tx.split')}
          </button>
          <p className="kt-tl-note">{L('tx.splitNote')}</p>
        </div>

        <div className="kt-tl-panel">
          <h3 className="kt-tl-h3">
            <MessageSquareWarning aria-hidden="true" className="kt-tl-icon" />
            {L('co.title')}
          </h3>

          <fieldset className="kt-tl-presets">
            <legend className="kt-tl-label">
              <Languages aria-hidden="true" className="kt-tl-icon" />
              {L('co.presets')}
            </legend>
            {(['benign', 'scam'] as const).map((kind) => (
              <div key={kind} className="kt-tl-presets__group">
                <span className="kt-tl-presets__name">{kind === 'benign' ? L('co.benignGroup') : L('co.scamGroup')}</span>
                {PRESETS.filter((p) => p.kind === kind).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`kt-tl-chip kt-tl-chip--${kind}`}
                    aria-pressed={presetId === p.id}
                    onClick={() => {
                      setTranscript(p.text);
                      setPresetId(p.id);
                    }}
                  >
                    {p.label[lang]}
                  </button>
                ))}
              </div>
            ))}
          </fieldset>

          <div className="kt-tl-field">
            <label className="kt-tl-label" htmlFor="kt-tl-transcript">
              {L('co.transcript')}
            </label>
            <textarea
              id="kt-tl-transcript"
              className="kt-tl-textarea"
              rows={5}
              spellCheck={false}
              placeholder={L('co.placeholder')}
              value={transcript}
              data-testid="coaching-transcript-input"
              onChange={(e) => {
                setTranscript(e.target.value);
                setPresetId(null);
              }}
            />
            <button
              type="button"
              className="kt-tl-btn kt-tl-btn--quiet"
              onClick={() => {
                setTranscript('');
                setPresetId(null);
              }}
            >
              {L('co.clear')}
            </button>
          </div>

          <div className="kt-tl-scan">
            <div className="kt-tl-scan__head">
              <span className="kt-tl-label">{t(lang, 'nlp.title')}</span>
              <span className="kt-tl-score">
                <span className="kt-tl-score__k">{t(lang, 'metric.contextRisk')}</span>
                <span className={`kt-num kt-tl-score__v kt-tl-score__v--${context.contextRiskScore >= 65 ? 'vermilion' : context.contextRiskScore > 0 ? 'amber' : 'teal'}`}>
                  {context.contextRiskScore}
                </span>
                <span className="kt-tl-score__k kt-num">/100</span>
              </span>
            </div>
            {hasTranscript ? (
              <>
                <p className="kt-tl-scan__label">{L('co.scanned')}</p>
                <p className="kt-tl-scan__text" lang={lang}>
                  {highlight(context.normalizedText, spans)}
                </p>
                <p className="kt-tl-note">
                  {t(lang, `nlp.language.${context.language}`)} · {t(lang, context.summary)}
                </p>
              </>
            ) : (
              <p className="kt-tl-note">{L('co.silent')}</p>
            )}
            <ul className="kt-tl-vectors">
              {(Object.keys(context.vectors) as Array<keyof typeof context.vectors>).map((v) => (
                <li key={v} className="kt-tl-vector">
                  <span className="kt-tl-vector__name">{t(lang, `nlp.vector.${v}`)}</span>
                  <Meter
                    value={context.vectors[v]}
                    tone={context.vectors[v] >= 0.6 ? 'vermilion' : context.vectors[v] > 0 ? 'amber' : 'cobalt'}
                    label={`${t(lang, `nlp.vector.${v}`)} ${pct(context.vectors[v])}%`}
                  />
                  <span className="kt-tl-vector__val kt-num">{pct(context.vectors[v])}%</span>
                </li>
              ))}
            </ul>
            {hasTranscript && spans.length === 0 && <p className="kt-tl-note">{L('co.noCues')}</p>}
          </div>
        </div>
      </div>

      {/* ───── Live verdict ───── */}
      <div className={`kt-tl-verdict kt-tl-verdict--${tone}`} role="status" aria-live="polite" data-testid="lab-live-verdict">
        <div className="kt-tl-verdict__head">
          <span className="kt-tl-verdict__title">{L('res.title')}</span>
          <span className={`kt-tl-badge kt-tl-badge--solid-${tone} kt-num`}>
            <ActionIcon action={result.action} />
            {httpBadge(lang, result.action, result.httpStatus)}
          </span>
        </div>
        <p className="kt-tl-verdict__action">{t(lang, `action.${result.action}`)}</p>
        <p className="kt-tl-note">{t(lang, `action.${result.action}.desc`)}</p>
        <dl className="kt-tl-facts">
          <div>
            <dt>{t(lang, 'metric.riskScore')}</dt>
            <dd className="kt-num">{result.riskScore}/100</dd>
          </div>
          <div>
            <dt>{t(lang, 'metric.duressProbability')}</dt>
            <dd className="kt-num">{pct(kineP)}%</dd>
          </div>
          <div>
            <dt>{L('res.motor')}</dt>
            <dd>{t(lang, `verdict.${result.duress.motorVerdict}`)}</dd>
          </div>
          <div>
            <dt>{L('res.baseline')}</dt>
            <dd>{t(lang, `condition.${motor.baseline.condition}`)}</dd>
          </div>
          <div>
            <dt>{L('res.rule')}</dt>
            <dd>{t(lang, result.arbitrationRule)}</dd>
          </div>
          <div>
            <dt>{L('res.cooling')}</dt>
            <dd className="kt-num">{plan.coolingOffMinutes === 0 ? t(lang, 'ot.coolingOff.none') : t(lang, 'ot.coolingOff', { minutes: plan.coolingOffMinutes })}</dd>
          </div>
        </dl>
        {result.equityOverrideApplied && (
          <p className="kt-tl-equity">
            <ShieldCheck aria-hidden="true" className="kt-tl-icon" />
            {L('res.equity')}
          </p>
        )}
        <div className="kt-tl-guide">
          <h4 className="kt-tl-h4">{L('res.guide')}</h4>
          <p className="kt-tl-script">{t(lang, plan.scriptKey)}</p>
          {plan.groundingSteps.length > 0 && (
            <ol className="kt-tl-steps">
              {plan.groundingSteps.map((s) => (
                <li key={s}>{t(lang, `ot.step.${s}`)}</li>
              ))}
            </ol>
          )}
        </div>
        {result.caregiverRiskToken && (
          <p className="kt-tl-note">
            {L('res.token')}: <span className="kt-num">{result.caregiverRiskToken.tokenId}</span> ·{' '}
            <span className="kt-num">{RISK_TIER_LABELS[lang][result.caregiverRiskToken.riskTier]}</span> ·{' '}
            <span className="kt-num">{result.caregiverRiskToken.amountBand}</span>
          </p>
        )}
      </div>
    </section>
  );
}

export default TransferCoercionLab;
