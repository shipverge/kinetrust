import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import {
  BadgeCheck,
  Clock,
  Columns2,
  EyeOff,
  FileWarning,
  Lock,
  Monitor,
  Pause,
  PhoneCall,
  Play,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
} from 'lucide-react';
import { HKD_PER_USD } from '../engine/scenarios';
import { t, type Lang } from '../i18n/translations';
import type {
  MatchedSpan,
  PolicyDecision,
  ScamContextAnalysis,
  TransferContext,
} from '../types/kinetrust';
import '../styles/telemetry.css';

export type GuardianActionType = 'approve_cooling' | 'decline_protect' | 'call_checklist';

export type ShieldPerspectiveMode = 'split' | 'customer' | 'enclave';

export interface GuardianActionDetail {
  tokenId: string | null;
  checkedChecklistIds: string[];
  timestampIso: string;
}

export interface OtDeescalationShieldProps {
  decision: PolicyDecision;
  transfer: TransferContext;
  /** Bilingual LexGuard analysis (also accepts `context` alias or defaults to `decision.context`). */
  scamContext?: ScamContextAnalysis;
  context?: ScamContextAnalysis;
  lang: Lang;
  /** Optional custom translator override; falls back to built-in `t(lang, key, params)`. */
  translate?: (key: string, params?: Record<string, string | number>) => string;
  /** Callback fired when the guardian or bank operator executes a co-sign action. */
  onGuardianAction?: (action: GuardianActionType, detail: GuardianActionDetail) => void;
  /** Initial perspective mode; defaults to dual-perspective `'split'`. */
  defaultViewMode?: ShieldPerspectiveMode;
  /** Optional callback fired when the user switches perspective (`split` / `customer` / `enclave`). */
  onViewModeChange?: (mode: ShieldPerspectiveMode) => void;
  /** Optional OT calm mode toggle hooks (both `otCalmMode`/`onEnableCalmMode` and `calmModeActive`/`onToggleCalmMode` supported). */
  otCalmMode?: boolean;
  calmModeActive?: boolean;
  onEnableCalmMode?: () => void;
  onToggleCalmMode?: (enabled: boolean) => void;
}

interface ShieldCopy {
  heading: string;
  subtitle: string;
  customerOnlyHeading: string;
  customerOnlySubtitle: string;
  tipOffBadge: string;
  modeSplit: string;
  modeCustomer: string;
  modeEnclave: string;
  modeGroupLabel: string;
  customerPaneTitle: string;
  customerPaneTag: string;
  enclavePaneTitle: string;
  enclavePaneTag: string;
  neutralHoldTitle: string;
  neutralHoldSubtitle: string;
  neutralHoldBody: string;
  neutralLockBody: string;
  stepUpTitle: string;
  stepUpSubtitle: string;
  allowTitle: string;
  allowSubtitle: string;
  refLabel: string;
  amountLabel: string;
  windowLabel: string;
  windowNone: string;
  windowMin: string;
  windowHours: string;
  breathingTitle: string;
  breathingStart: string;
  breathingPause: string;
  breathingReset: string;
  calmModeEnable: string;
  calmModeDisable: string;
  groundingTitle: string;
  groundingSafeSteps: [string, string, string];
  fusedRiskLabel: string;
  tokenTitle: string;
  tokenStandby: string;
  redactionProofTitle: string;
  redactedAccount: string;
  redactedBalance: string;
  redactedRecipient: string;
  redactedTranscript: string;
  redactedBadge: string;
  lexTitle: string;
  lexSilent: string;
  lexBenign: string;
  lexScoreLabel: string;
  checklistTitle: string;
  checklistItems: Array<{ id: string; text: string }>;
  btnCallback: string;
  btnCooling: string;
  btnDecline: string;
  receiptCallback: string;
  receiptCooling: string;
  receiptDecline: string;
  receiptChecklistMeta: string;
  resetAction: string;
}

const SHIELD_COPY: Record<Lang, ShieldCopy> = {
  en: {
    heading: 'Calm safety screen & private bank view',
    subtitle:
      'Keeps the customer screen calm and neutral so a caller watching by screen-share is never tipped off, while giving the bank and trusted contact clear privacy-safe alerts.',
    customerOnlyHeading: 'Transfer review status',
    customerOnlySubtitle:
      'Routine institutional processing details and an optional calm breathing guide.',
    tipOffBadge: 'Screen-share safe mode on',
    modeSplit: 'Side by side',
    modeCustomer: 'Customer screen only',
    modeEnclave: 'Private bank view only',
    modeGroupLabel: 'Choose shield view',
    customerPaneTitle: 'Customer safe screen',
    customerPaneTag: 'Safe if screen is shared',
    enclavePaneTitle: 'Bank enclave & trusted contact view',
    enclavePaneTag: 'Private (hidden from customer screen)',
    neutralHoldTitle: 'Routine verification pause',
    neutralHoldSubtitle: 'Standard bank processing',
    neutralHoldBody:
      'This transfer has entered our standard high-value review window. Your money stays safely in your account while routine checks finish. You do not need to do anything right now.',
    neutralLockBody:
      'This transfer is queued for a standard 24-hour bank clearing review before sending. Your money has not left your account. You can confirm later using the official number on the back of your card.',
    stepUpTitle: 'Take a brief pause',
    stepUpSubtitle: 'Standard transfer check',
    allowTitle: 'Transfer approved',
    allowSubtitle: 'Standard bank processing',
    refLabel: 'Reference',
    amountLabel: 'Amount',
    windowLabel: 'Review window',
    windowNone: 'Right away',
    windowMin: '{min} min',
    windowHours: '24 hr',
    breathingTitle: 'Guided 4-second calm breathing',
    breathingStart: 'Start guide',
    breathingPause: 'Pause',
    breathingReset: 'Reset',
    calmModeEnable: 'Turn on calm mode',
    calmModeDisable: 'Turn off calm mode',
    groundingTitle: 'Three calm check-in steps',
    groundingSafeSteps: [
      'Rest your hand away from the screen and take three slow, steady breaths.',
      'Check the amount and recipient name at your own pace against your own records.',
      'Take a short break before coming back to your banking session.',
    ],
    fusedRiskLabel: 'Overall risk',
    tokenTitle: 'Zero-PII trusted contact alert',
    tokenStandby:
      'No trusted-contact alert was sent for this check. Private alerts are only created during a Quiet Safety Pause or Transfer Block.',
    redactionProofTitle: 'What stays hidden (0 personal details shared)',
    redactedAccount: 'Account / IBAN',
    redactedBalance: 'Account balance',
    redactedRecipient: 'Payee or customer name',
    redactedTranscript: 'Call or chat text',
    redactedBadge: '[REDACTED]',
    lexTitle: 'Scam phrases spotted by LexGuard (bank view only)',
    lexSilent:
      'No text was typed (silent or voice-only phone call). Protection is guided by sudden panic shaking and payment shape.',
    lexBenign: 'No scam warning phrases were found in the cleaned message.',
    lexScoreLabel: 'Message risk',
    checklistTitle: '3-step trusted contact callback check',
    checklistItems: [
      {
        id: 'known_number',
        text: 'Call the customer on their saved personal number, never a number given by a caller.',
      },
      {
        id: 'open_safety',
        text: 'Ask a gentle, open question: "Are you alone and comfortable talking right now?"',
      },
      {
        id: 'remote_check',
        text: 'Check that no screen-sharing app (AnyDesk or TeamViewer) is open on their phone or computer.',
      },
    ],
    btnCallback: 'Start 3-step calm callback',
    btnCooling: 'Hold for 24h cooling-off',
    btnDecline: 'Cancel transfer & protect funds',
    receiptCallback: '3-step calm callback started with the trusted contact.',
    receiptCooling: '24-hour cooling-off pause saved in the private bank log.',
    receiptDecline: 'Transfer cancelled and funds kept safely in the account.',
    receiptChecklistMeta: 'Checklist {done}/3 done at {time}',
    resetAction: 'Clear choice',
  },
  'zh-HK': {
    heading: '客戶安全降溫畫面與銀行機密檢視',
    subtitle:
      '客戶螢幕只顯示中性例行處理提示，避免驚動透過螢幕共享監看的騙徒；銀行及信任聯絡人則在私密畫面收到零個人資料的安全警示。',
    customerOnlyHeading: '轉賬核實狀態',
    customerOnlySubtitle: '標準銀行處理進度與可選用的平靜呼吸引導。',
    tipOffBadge: '防打草驚蛇保護已開啟',
    modeSplit: '並排對照',
    modeCustomer: '只看客戶安全畫面',
    modeEnclave: '只看銀行私密畫面',
    modeGroupLabel: '選擇檢視方式',
    customerPaneTitle: '客戶端安全畫面',
    customerPaneTag: '螢幕共享時安全',
    enclavePaneTitle: '銀行隔離區與信任聯絡人視圖',
    enclavePaneTag: '機密（絕不出現在客戶螢幕）',
    neutralHoldTitle: '例行核實暫停',
    neutralHoldSubtitle: '標準銀行處理程序',
    neutralHoldBody:
      '這筆轉賬已進入標準大額核實時段。例行檢查完成前，你的資金會安全留在戶口內，現時不需要做任何操作。',
    neutralLockBody:
      '這筆轉賬已排入標準 24 小時銀行清算核實程序，資金尚未離開戶口。你可以稍後致電銀行卡背面的官方熱線確認。',
    stepUpTitle: '先停一停確認',
    stepUpSubtitle: '標準轉賬核對',
    allowTitle: '轉賬已放行',
    allowSubtitle: '標準銀行處理',
    refLabel: '參考編號',
    amountLabel: '轉賬金額',
    windowLabel: '核實時間',
    windowNone: '即時',
    windowMin: '{min} 分鐘',
    windowHours: '24 小時',
    breathingTitle: '4 秒平靜呼吸引導',
    breathingStart: '開始引導',
    breathingPause: '暫停',
    breathingReset: '重設',
    calmModeEnable: '開啟平靜模式',
    calmModeDisable: '關閉平靜模式',
    groundingTitle: '三個平靜核對步驟',
    groundingSafeSteps: [
      '先把雙手輕鬆離開螢幕，慢慢深呼吸三次。',
      '按自己的節奏，對照手上的紀錄核對金額與收款人名稱。',
      '稍作休息後再回到銀行畫面，無需趕急。',
    ],
    fusedRiskLabel: '整體風險',
    tokenTitle: '零個人資料信任聯絡人提示',
    tokenStandby:
      '這筆檢查無需發送信任聯絡人提示。只有觸發靜默暫停或攔截保護時，系統才會自動發出私密提示。',
    redactionProofTitle: '保持隱藏的資料（絕不外傳個人資料）',
    redactedAccount: '戶口號碼／IBAN',
    redactedBalance: '戶口結餘',
    redactedRecipient: '收款人或客戶姓名',
    redactedTranscript: '通話或訊息文字',
    redactedBadge: '[已隱藏]',
    lexTitle: 'LexGuard 標記的可疑語句（只限銀行畫面）',
    lexSilent:
      '沒有輸入文字（純語音或靜默通話）。這次保護由突發慌張手震及轉賬異常模式觸發。',
    lexBenign: '整理後的文字沒有發現可疑騙徒話術。',
    lexScoreLabel: '訊息風險',
    checklistTitle: '信任聯絡人三步安全回電清單',
    checklistItems: [
      {
        id: 'known_number',
        text: '直接致電客戶平日已儲存的號碼，切勿回撥來電者提供的電話。',
      },
      {
        id: 'open_safety',
        text: '以平靜開放的方式問一句：「你而家係咪一個人，方便安心傾電話？」',
      },
      {
        id: 'remote_check',
        text: '確認對方手機或電腦沒有開啟 AnyDesk、TeamViewer 等螢幕共享程式。',
      },
    ],
    btnCallback: '開始三步平靜回電',
    btnCooling: '鎖定 24 小時冷靜期',
    btnDecline: '取消轉賬並保護資金',
    receiptCallback: '已為信任聯絡人開啟三步平靜回電流程。',
    receiptCooling: '已在銀行私密紀錄鎖定 24 小時冷靜期。',
    receiptDecline: '已取消這筆轉賬，資金安全留在戶口內。',
    receiptChecklistMeta: '已完成 {done}/3 項核對，時間 {time}',
    resetAction: '清除選擇',
  },
  'zh-CN': {
    heading: '客户安全降温界面与银行私密视图',
    subtitle:
      '客户屏幕只显示中性的例行核实提示，避免惊动正在屏幕共享监看的骗子；银行和信任联系人则在私密界面收到不含个人信息的风险提醒。',
    customerOnlyHeading: '转账核实状态',
    customerOnlySubtitle: '标准银行处理进度与可选的平稳呼吸引导。',
    tipOffBadge: '防打草惊蛇保护已开启',
    modeSplit: '左右对比',
    modeCustomer: '仅看客户安全屏幕',
    modeEnclave: '仅看银行私密视图',
    modeGroupLabel: '选择视图模式',
    customerPaneTitle: '客户端安全屏幕',
    customerPaneTag: '屏幕共享时安全',
    enclavePaneTitle: '银行隔离区与信任联系人控制台',
    enclavePaneTag: '私密（绝不显示在客户屏幕）',
    neutralHoldTitle: '例行核实暂停',
    neutralHoldSubtitle: '标准银行处理流程',
    neutralHoldBody:
      '这笔转账已进入标准大额核实窗口。在例行核验完成前，您的资金会安全留在账户中，目前无需进行其他操作。',
    neutralLockBody:
      '这笔转账已排入标准 24 小时银行清算核验流程，资金尚未转出。您可稍后拨打银行卡背面的官方热线确认。',
    stepUpTitle: '先停一下确认',
    stepUpSubtitle: '标准转账核对',
    allowTitle: '转账已通过',
    allowSubtitle: '标准银行处理',
    refLabel: '参考编号',
    amountLabel: '转账金额',
    windowLabel: '核实时长',
    windowNone: '即时',
    windowMin: '{min} 分钟',
    windowHours: '24 小时',
    breathingTitle: '4 秒平稳呼吸引导',
    breathingStart: '开始引导',
    breathingPause: '暂停',
    breathingReset: '重置',
    calmModeEnable: '开启平静模式',
    calmModeDisable: '关闭平静模式',
    groundingTitle: '三个平静核对步骤',
    groundingSafeSteps: [
      '先把双手轻松离开屏幕，慢慢深呼吸三次。',
      '按自己的节奏，对照已有记录核对金额和收款人姓名。',
      '稍作休息后再回到银行页面，不必匆忙。',
    ],
    fusedRiskLabel: '综合风险',
    tokenTitle: '零个人信息信任联系人提醒',
    tokenStandby:
      '此次检查未发送信任联系人提醒。仅在触发静默保护暂停或拦截锁定时才会自动发出私密提醒。',
    redactionProofTitle: '已隐藏内容（零个人隐私外传）',
    redactedAccount: '账号 / IBAN',
    redactedBalance: '账户余额',
    redactedRecipient: '收款人或客户姓名',
    redactedTranscript: '通话或聊天内容',
    redactedBadge: '[已隐藏]',
    lexTitle: 'LexGuard 识别的可疑话术（仅银行视图）',
    lexSilent:
      '未输入文字（静音或纯语音通话）。本次保护由突发慌张手抖与异常转账形态触发。',
    lexBenign: '清理后的文本未发现可疑诈骗话术。',
    lexScoreLabel: '消息风险',
    checklistTitle: '信任联系人三步安全回电清单',
    checklistItems: [
      {
        id: 'known_number',
        text: '直接拨打客户预先留存的熟悉号码，切勿回拨来电者提供的号码。',
      },
      {
        id: 'open_safety',
        text: '用温和开放的问题确认安全：“您现在是一个人、方便安心通话吗？”',
      },
      {
        id: 'remote_check',
        text: '确认对方设备上没有运行 AnyDesk、TeamViewer 等屏幕共享或远程控制软件。',
      },
    ],
    btnCallback: '发起三步平静回电',
    btnCooling: '锁定 24 小时冷静期',
    btnDecline: '取消转账并保护资金',
    receiptCallback: '已为信任联系人开启三步平静回电流程。',
    receiptCooling: '已在银行私密记录中锁定 24 小时冷静期。',
    receiptDecline: '已取消该笔转账，资金安全保留在账户中。',
    receiptChecklistMeta: '清单已完成 {done}/3 项，时间 {time}',
    resetAction: '清除选择',
  },
  ja: {
    heading: '安心クールダウン画面と銀行専用ビュー',
    subtitle:
      '画面共有で見張っている詐欺犯を刺激しないようお客様側には通常の確認画面だけを表示し、銀行と信頼できる連絡先には個人情報を含まない警告を届けます。',
    customerOnlyHeading: '送金確認の状況',
    customerOnlySubtitle: '通常の銀行処理状況と、任意で使える深呼吸ガイドです。',
    tipOffBadge: '画面共有ガード稼働中',
    modeSplit: '並べて表示',
    modeCustomer: 'お客様画面のみ',
    modeEnclave: '銀行専用ビューのみ',
    modeGroupLabel: '表示モード切替',
    customerPaneTitle: 'お客様向け安心画面',
    customerPaneTag: '画面共有されても安全',
    enclavePaneTitle: '銀行隔離エリア・信頼連絡先コンソール',
    enclavePaneTag: '機密（お客様画面には非表示）',
    neutralHoldTitle: '通常の確認による一時保留',
    neutralHoldSubtitle: '標準的な銀行処理',
    neutralHoldBody:
      'この送金は高額取引の標準確認に入りました。通常の確認が終わるまでご資金は口座内に安全に保たれます。今すぐ操作していただく必要はありません。',
    neutralLockBody:
      'この送金は標準の 24 時間決済確認キューに入りました。ご資金は口座から引き落とされていません。後ほどキャッシュカード裏面の公式窓口からご確認いただけます。',
    stepUpTitle: 'ひと呼吸おいて確認',
    stepUpSubtitle: '通常の送金チェック',
    allowTitle: '送金を承認しました',
    allowSubtitle: '通常処理で完了します',
    refLabel: '照会番号',
    amountLabel: '送金額',
    windowLabel: '確認時間',
    windowNone: '即時',
    windowMin: '{min} 分',
    windowHours: '24 時間',
    breathingTitle: '4 秒リズムの深呼吸ガイド',
    breathingStart: 'ガイド開始',
    breathingPause: '一時停止',
    breathingReset: 'リセット',
    calmModeEnable: '穏やかモードにする',
    calmModeDisable: '穏やかモードを終了',
    groundingTitle: '落ち着いて確認する 3 つの手順',
    groundingSafeSteps: [
      '画面から手を離し、ゆっくりと 3 回深呼吸してください。',
      '手元の書類や控えと照らし合わせ、金額と振込先をご自身のペースで確認してください。',
      '少し休憩してから、改めて銀行画面へお戻りください。',
    ],
    fusedRiskLabel: '総合リスク',
    tokenTitle: '個人情報ゼロの信頼連絡先アラート',
    tokenStandby:
      'この判定では外部連絡先への通知は送られていません。静かな一時保留または送金ブロック時のみ自動発行されます。',
    redactionProofTitle: '伏せられている項目（個人情報の送信ゼロ）',
    redactedAccount: '口座番号 / IBAN',
    redactedBalance: '口座残高',
    redactedRecipient: '受取人・お客様氏名',
    redactedTranscript: '通話・チャット本文',
    redactedBadge: '[非公開]',
    lexTitle: 'LexGuard が検出した詐欺表現（銀行専用）',
    lexSilent:
      'テキスト入力なし（音声通話のみ）。急なパニック震えと送金パターンから保護を発動しています。',
    lexBenign: '正規化後の文面に詐欺の手口に一致する表現はありませんでした。',
    lexScoreLabel: '文面リスク',
    checklistTitle: '信頼できる連絡先向け 3 点折り返し確認',
    checklistItems: [
      {
        id: 'known_number',
        text: '相手が伝えた番号ではなく、事前登録されたご本人の番号へ折り返し電話する。',
      },
      {
        id: 'open_safety',
        text: '「今お一人で、安心して話せる状況ですか？」と穏やかに尋ねる。',
      },
      {
        id: 'remote_check',
        text: 'AnyDesk や TeamViewer などの画面共有アプリが開いていないか確認する。',
      },
    ],
    btnCallback: '3 点折り返し確認を開始',
    btnCooling: '24 時間クーリングオフを適用',
    btnDecline: '送金を中止して資金を保護',
    receiptCallback: '信頼できる連絡先との 3 点折り返し確認を開始しました。',
    receiptCooling: '銀行専用ログに 24 時間クーリングオフを登録しました。',
    receiptDecline: '送金をキャンセルし、口座のご資金を保護しました。',
    receiptChecklistMeta: 'チェックリスト {done}/3 完了（{time}）',
    resetAction: '選択をクリア',
  },
  es: {
    heading: 'Pantalla tranquila y vista privada del banco',
    subtitle:
      'Muestra al cliente una pausa bancaria normal para no alertar a un estafador que mire por pantalla compartida, mientras el banco y el contacto de confianza ven alertas claras sin datos personales.',
    customerOnlyHeading: 'Estado de revisión de transferencia',
    customerOnlySubtitle: 'Detalles del proceso bancario habitual y una guía opcional de respiración tranquila.',
    tipOffBadge: 'Protección ante pantalla compartida activa',
    modeSplit: 'Vista dividida',
    modeCustomer: 'Solo pantalla del cliente',
    modeEnclave: 'Solo vista privada del banco',
    modeGroupLabel: 'Elegir perspectiva del escudo',
    customerPaneTitle: 'Pantalla segura del cliente',
    customerPaneTag: 'Segura si comparten pantalla',
    enclavePaneTitle: 'Consola privada del banco y contacto de confianza',
    enclavePaneTag: 'Confidencial (oculta al cliente)',
    neutralHoldTitle: 'Pausa de verificación programada',
    neutralHoldSubtitle: 'Proceso bancario estándar',
    neutralHoldBody:
      'Esta transferencia entró en nuestra revisión estándar para montos altos. Su dinero sigue seguro en su cuenta mientras terminan los controles de rutina. No necesita hacer nada ahora.',
    neutralLockBody:
      'Esta transferencia quedó en revisión bancaria estándar de 24 horas antes de enviarse. Su dinero no ha salido de su cuenta. Puede confirmarla más tarde llamando al número oficial detrás de su tarjeta.',
    stepUpTitle: 'Tome una breve pausa',
    stepUpSubtitle: 'Revisión estándar de transferencia',
    allowTitle: 'Transferencia aprobada',
    allowSubtitle: 'Proceso bancario estándar',
    refLabel: 'Referencia',
    amountLabel: 'Monto',
    windowLabel: 'Tiempo de revisión',
    windowNone: 'De inmediato',
    windowMin: '{min} min',
    windowHours: '24 h',
    breathingTitle: 'Respiración guiada de 4 segundos',
    breathingStart: 'Iniciar guía',
    breathingPause: 'Pausar',
    breathingReset: 'Reiniciar',
    calmModeEnable: 'Activar modo tranquilo',
    calmModeDisable: 'Salir del modo tranquilo',
    groundingTitle: 'Tres pasos para verificar con calma',
    groundingSafeSteps: [
      'Aparte la mano de la pantalla y haga tres respiraciones lentas y tranquilas.',
      'Revise el monto y el nombre del destinatario a su ritmo con sus propios registros.',
      'Tome un breve descanso antes de volver a su sesión bancaria.',
    ],
    fusedRiskLabel: 'Riesgo total',
    tokenTitle: 'Aviso sin datos personales para contacto de confianza',
    tokenStandby:
      'No se envió aviso al contacto de confianza en esta revisión. Solo se emite en pausas silenciosas o bloqueos por coacción.',
    redactionProofTitle: 'Datos ocultos (0 datos personales compartidos)',
    redactedAccount: 'Cuenta / IBAN',
    redactedBalance: 'Saldo de la cuenta',
    redactedRecipient: 'Nombre del cliente o destinatario',
    redactedTranscript: 'Texto de llamada o chat',
    redactedBadge: '[OCULTO]',
    lexTitle: 'Frases de estafa detectadas por LexGuard (solo vista banco)',
    lexSilent:
      'No hay texto escrito (llamada silenciosa o solo voz). La protección responde al temblor brusco de pánico y al tipo de pago.',
    lexBenign: 'No se encontraron frases sospechosas en el texto analizado.',
    lexScoreLabel: 'Riesgo del texto',
    checklistTitle: 'Lista de verificación en 3 pasos para el contacto',
    checklistItems: [
      {
        id: 'known_number',
        text: 'Llame al cliente a su número conocido y guardado, nunca al número que dio un tercero.',
      },
      {
        id: 'open_safety',
        text: 'Haga una pregunta abierta y tranquila: "¿Estás solo y cómodo para hablar ahora?"',
      },
      {
        id: 'remote_check',
        text: 'Confirme que no haya ninguna app de control remoto (AnyDesk o TeamViewer) abierta en su dispositivo.',
      },
    ],
    btnCallback: 'Iniciar llamada tranquila de 3 pasos',
    btnCooling: 'Mantener pausa de 24 horas',
    btnDecline: 'Cancelar transferencia y proteger fondos',
    receiptCallback: 'Llamada de verificación de 3 pasos iniciada con el contacto de confianza.',
    receiptCooling: 'Pausa de seguridad de 24 horas guardada en el registro privado del banco.',
    receiptDecline: 'Transferencia cancelada y fondos protegidos dentro de la cuenta.',
    receiptChecklistMeta: 'Lista completada {done}/3 a las {time}',
    resetAction: 'Borrar selección',
  },
};

const MODES: ShieldPerspectiveMode[] = ['split', 'customer', 'enclave'];
const RING_RADIUS = 48;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function formatTransferAmount(transfer: TransferContext): string {
  if (transfer.currency === 'HKD') {
    const hkd = Math.round(transfer.amountUsd * HKD_PER_USD);
    return `HK$${hkd.toLocaleString('en-US')}`;
  }
  return `$${transfer.amountUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

/**
 * Safely highlight LexGuard matched spans inside normalizedText using pure React nodes
 * (never dangerouslySetInnerHTML).
 */
function renderHighlightedTranscript(normalizedText: string, spans: MatchedSpan[]): ReactNode {
  if (!normalizedText) return null;
  if (!spans.length) return normalizedText;

  interface Range {
    start: number;
    end: number;
    vector: MatchedSpan['vector'];
  }

  const lower = normalizedText.toLowerCase();
  const rawRanges: Range[] = [];

  for (const span of spans) {
    const needle = span.text.trim().toLowerCase();
    if (!needle) continue;
    let from = 0;
    while (from < lower.length) {
      const idx = lower.indexOf(needle, from);
      if (idx === -1) break;
      rawRanges.push({ start: idx, end: idx + needle.length, vector: span.vector });
      from = idx + needle.length;
    }
  }

  if (!rawRanges.length) return normalizedText;

  rawRanges.sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: Range[] = [];
  for (const r of rawRanges) {
    const prev = merged[merged.length - 1];
    if (!prev || r.start >= prev.end) {
      merged.push(r);
    }
  }

  const nodes: ReactNode[] = [];
  let cursor = 0;
  for (const r of merged) {
    if (r.start > cursor) {
      nodes.push(normalizedText.slice(cursor, r.start));
    }
    nodes.push(
      <mark key={`${r.start}-${r.end}`} className={`kt-lex-mark kt-lex-mark--${r.vector}`}>
        {normalizedText.slice(r.start, r.end)}
      </mark>,
    );
    cursor = r.end;
  }
  if (cursor < normalizedText.length) {
    nodes.push(normalizedText.slice(cursor));
  }
  return nodes;
}

export function OtDeescalationShield({
  decision,
  transfer,
  scamContext,
  context,
  lang,
  translate,
  onGuardianAction,
  defaultViewMode = 'split',
  onViewModeChange,
  otCalmMode,
  calmModeActive,
  onEnableCalmMode,
  onToggleCalmMode,
}: OtDeescalationShieldProps) {
  const tr = (key: string, params?: Record<string, string | number>) =>
    translate ? translate(key, params) : t(lang, key, params);
  const copy = SHIELD_COPY[lang] ?? SHIELD_COPY.en;

  const resolvedContext = scamContext ?? context ?? decision.context;
  const isCalmActive = Boolean(otCalmMode ?? calmModeActive);

  const [viewMode, setViewMode] = useState<ShieldPerspectiveMode>(defaultViewMode);
  const [breathingActive, setBreathingActive] = useState<boolean>(false);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [checkedGrounding, setCheckedGrounding] = useState<Record<number, boolean>>({});
  const [checkedGuardian, setCheckedGuardian] = useState<Record<string, boolean>>({});
  const [selectedAction, setSelectedAction] = useState<{
    action: GuardianActionType;
    timestampIso: string;
    checkedCount: number;
  } | null>(null);

  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setCheckedGrounding({});
    setCheckedGuardian({});
    setSelectedAction(null);
    setElapsedSec(0);
    setBreathingActive(false);
  }, [decision.agentConsensusHash, decision.action]);

  const [inhaleSec, holdSec, exhaleSec] = decision.otDeescalationPlan.breathingCadenceSec;
  const cycleSec = Math.max(1, inhaleSec + holdSec + exhaleSec);

  useEffect(() => {
    if (!breathingActive) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stepMs = isCalmActive || prefersReduced ? 1000 : 100;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => (prev + stepMs / 1000) % cycleSec);
    }, stepMs);
    return () => window.clearInterval(id);
  }, [breathingActive, isCalmActive, cycleSec]);

  const breathingPhase = useMemo(() => {
    if (elapsedSec < inhaleSec) {
      const progress = inhaleSec > 0 ? elapsedSec / inhaleSec : 0;
      return {
        key: 'inhale' as const,
        label: tr('ot.breathe.inhale'),
        remaining: Math.max(1, Math.ceil(inhaleSec - elapsedSec)),
        progress,
      };
    }
    if (elapsedSec < inhaleSec + holdSec) {
      const holdElapsed = elapsedSec - inhaleSec;
      const progress = holdSec > 0 ? holdElapsed / holdSec : 1;
      return {
        key: 'hold' as const,
        label: tr('ot.breathe.hold'),
        remaining: Math.max(1, Math.ceil(holdSec - holdElapsed)),
        progress,
      };
    }
    const exhaleElapsed = elapsedSec - inhaleSec - holdSec;
    const progress = exhaleSec > 0 ? exhaleElapsed / exhaleSec : 1;
    return {
      key: 'exhale' as const,
      label: tr('ot.breathe.exhale'),
      remaining: Math.max(1, Math.ceil(exhaleSec - exhaleElapsed)),
      progress,
    };
  }, [elapsedSec, inhaleSec, holdSec, exhaleSec, lang]);

  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - Math.min(1, Math.max(0, breathingPhase.progress)));

  const isTipOffProtected =
    decision.action === 'SILENT_GUARDIAN_HOLD' || decision.action === 'COERCION_SHIELD_LOCK';
  const showCustomerPane = viewMode === 'split' || viewMode === 'customer';
  const showEnclavePane = viewMode === 'split' || viewMode === 'enclave';

  const selectViewMode = (next: ShieldPerspectiveMode) => {
    setViewMode(next);
    onViewModeChange?.(next);
  };

  const handleModeKeyDown = (event: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % MODES.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + MODES.length) % MODES.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = MODES.length - 1;
    if (nextIdx !== null) {
      event.preventDefault();
      selectViewMode(MODES[nextIdx]);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const toggleGroundingStep = (idx: number) => {
    setCheckedGrounding((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleGuardianStep = (id: string) => {
    setCheckedGuardian((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const checkedGuardianIds = copy.checklistItems
    .filter((item) => Boolean(checkedGuardian[item.id]))
    .map((item) => item.id);

  const handleGuardianAction = (action: GuardianActionType) => {
    const timestampIso = new Date().toISOString();
    setSelectedAction({
      action,
      timestampIso,
      checkedCount: checkedGuardianIds.length,
    });
    onGuardianAction?.(action, {
      tokenId: decision.caregiverRiskToken?.tokenId ?? null,
      checkedChecklistIds: checkedGuardianIds,
      timestampIso,
    });
  };

  const customerGroundingSteps = useMemo(() => {
    if (isTipOffProtected) {
      return copy.groundingSafeSteps;
    }
    const planSteps = decision.otDeescalationPlan.groundingSteps.slice(0, 3);
    if (planSteps.length > 0) {
      return planSteps.map((stepKey) => tr(`ot.step.${stepKey}`));
    }
    return copy.groundingSafeSteps;
  }, [isTipOffProtected, decision.otDeescalationPlan.groundingSteps, lang]);

  const groundingDoneCount = customerGroundingSteps.filter((_, i) => Boolean(checkedGrounding[i])).length;

  const clearingRef = `KT-${decision.agentConsensusHash.slice(0, 8).toUpperCase()}`;
  const formattedAmount = formatTransferAmount(transfer);
  const windowLabel =
    decision.otDeescalationPlan.coolingOffMinutes >= 1440
      ? copy.windowHours
      : decision.otDeescalationPlan.coolingOffMinutes > 0
        ? copy.windowMin.replace('{min}', String(decision.otDeescalationPlan.coolingOffMinutes))
        : copy.windowNone;

  const customerNotice = useMemo(() => {
    if (decision.action === 'COERCION_SHIELD_LOCK') {
      return {
        tone: 'neutral' as const,
        title: copy.neutralHoldTitle,
        subtitle: copy.neutralHoldSubtitle,
        body: copy.neutralLockBody,
      };
    }
    if (decision.action === 'SILENT_GUARDIAN_HOLD') {
      return {
        tone: 'neutral' as const,
        title: copy.neutralHoldTitle,
        subtitle: copy.neutralHoldSubtitle,
        body: copy.neutralHoldBody,
      };
    }
    if (decision.action === 'STEP_UP_GROUNDING') {
      return {
        tone: 'neutral' as const,
        title: copy.stepUpTitle,
        subtitle: copy.stepUpSubtitle,
        body: tr(decision.otDeescalationPlan.scriptKey),
      };
    }
    return {
      tone: 'allow' as const,
      title: copy.allowTitle,
      subtitle: copy.allowSubtitle,
      body: tr(decision.otDeescalationPlan.scriptKey),
    };
  }, [decision.action, decision.otDeescalationPlan.scriptKey, lang]);

  const token = decision.caregiverRiskToken;

  const receiptText = selectedAction
    ? selectedAction.action === 'call_checklist'
      ? copy.receiptCallback
      : selectedAction.action === 'approve_cooling'
        ? copy.receiptCooling
        : copy.receiptDecline
    : null;

  const handleCalmButton = () => {
    if (onToggleCalmMode) {
      onToggleCalmMode(!isCalmActive);
    } else if (onEnableCalmMode && !isCalmActive) {
      onEnableCalmMode();
    }
  };

  const showCalmButton = Boolean(onToggleCalmMode || (onEnableCalmMode && !isCalmActive));

  const headerTitle = showEnclavePane ? copy.heading : copy.customerOnlyHeading;
  const headerSubtitle = showEnclavePane ? copy.subtitle : copy.customerOnlySubtitle;

  return (
    <section
      className="kt-shield"
      data-testid="ot-deescalation-shield"
      data-view-mode={viewMode}
      aria-label={headerTitle}
    >
      {/* Top Bar + Dual-Perspective Switcher */}
      <header className="kt-shield__topbar">
        <div className="kt-shield__heading-wrap">
          <div className="kt-shield__title-row">
            <ShieldCheck className="kt-shield__icon" aria-hidden="true" />
            <h2 className="kt-shield__title">{headerTitle}</h2>
            {showEnclavePane && isTipOffProtected && (
              <span className="kt-tipoff-badge">
                <EyeOff className="kt-tipoff-badge__icon" aria-hidden="true" />
                <span>{copy.tipOffBadge}</span>
              </span>
            )}
          </div>
          <p className="kt-shield__subtitle">{headerSubtitle}</p>
        </div>

        <div className="kt-shield__modes" role="tablist" aria-label={copy.modeGroupLabel}>
          {MODES.map((mode, idx) => {
            const label =
              mode === 'split'
                ? copy.modeSplit
                : mode === 'customer'
                  ? copy.modeCustomer
                  : copy.modeEnclave;
            const Icon = mode === 'split' ? Columns2 : mode === 'customer' ? Monitor : Lock;
            return (
              <button
                key={mode}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={viewMode === mode}
                tabIndex={viewMode === mode ? 0 : -1}
                className="kt-shield__mode-btn"
                onClick={() => selectViewMode(mode)}
                onKeyDown={(e) => handleModeKeyDown(e, idx)}
              >
                <Icon className="kt-shield__mode-icon" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Dual-Perspective Workspace */}
      <div className={viewMode === 'split' ? 'kt-shield__grid' : 'kt-shield__grid kt-shield__grid--single'}>
        {/* LEFT PANE: Customer Safe Screen (Scammer-Safe View) */}
        {showCustomerPane && (
          <div
            className="kt-pane kt-pane--customer"
            data-testid="shield-customer-pane"
            aria-label={copy.customerPaneTitle}
          >
            <div className="kt-pane__strip">
              <span className="kt-pane__role">
                <Monitor className="kt-pane__role-icon" aria-hidden="true" />
                <span>{copy.customerPaneTitle}</span>
              </span>
              <span className="kt-pane__tag kt-pane__tag--safe">{copy.customerPaneTag}</span>
            </div>

            {/* Calm Neutral Institutional Notice: never flashes scam alarms on a shared screen */}
            <div className={`kt-safe-notice kt-safe-notice--${customerNotice.tone}`}>
              <div className="kt-safe-notice__head">
                {customerNotice.tone === 'allow' ? (
                  <BadgeCheck className="kt-safe-notice__icon" aria-hidden="true" />
                ) : (
                  <Clock className="kt-safe-notice__icon" aria-hidden="true" />
                )}
                <div>
                  <h3 className="kt-safe-notice__title">{customerNotice.title}</h3>
                  <p className="kt-safe-notice__sub">{customerNotice.subtitle}</p>
                </div>
              </div>
              <p className="kt-safe-notice__body">{customerNotice.body}</p>

              <div className="kt-safe-meta">
                <div className="kt-safe-meta__item">
                  <span className="kt-safe-meta__label">{copy.refLabel}</span>
                  <span className="kt-safe-meta__val">{clearingRef}</span>
                </div>
                <div className="kt-safe-meta__item">
                  <span className="kt-safe-meta__label">{copy.amountLabel}</span>
                  <span className="kt-safe-meta__val">{formattedAmount}</span>
                </div>
                <div className="kt-safe-meta__item">
                  <span className="kt-safe-meta__label">{copy.windowLabel}</span>
                  <span className="kt-safe-meta__val">{windowLabel}</span>
                </div>
              </div>
            </div>

            {/* OT 4-Second Box-Breathing SVG Ring */}
            <div className="kt-breathing" data-testid="ot-breathing-pacer">
              <div className="kt-breathing__ring-wrap">
                <svg
                  className="kt-breathing__svg"
                  viewBox="0 0 120 120"
                  role="img"
                  aria-label={`${copy.breathingTitle}: ${breathingPhase.label} ${breathingPhase.remaining}s`}
                >
                  <title>{`${copy.breathingTitle}: ${breathingPhase.label} ${breathingPhase.remaining}s`}</title>
                  <circle
                    className="kt-breathing__aura kt-breath-ring"
                    data-running={breathingActive ? 'true' : 'false'}
                    cx={60}
                    cy={60}
                    r={36}
                  />
                  <circle className="kt-breathing__track" cx={60} cy={60} r={RING_RADIUS} />
                  <circle
                    className={
                      breathingPhase.key === 'hold'
                        ? 'kt-breathing__progress kt-breathing__progress--hold'
                        : 'kt-breathing__progress'
                    }
                    cx={60}
                    cy={60}
                    r={RING_RADIUS}
                    strokeDasharray={Number(RING_CIRCUMFERENCE.toFixed(2))}
                    strokeDashoffset={Number(strokeDashoffset.toFixed(2))}
                    transform="rotate(-90 60 60)"
                  />
                  <text className="kt-breathing__phase-text" x={60} y={55} textAnchor="middle">
                    {breathingPhase.label}
                  </text>
                  <text className="kt-breathing__sec-text" x={60} y={74} textAnchor="middle">
                    {breathingPhase.remaining}s
                  </text>
                </svg>
              </div>

              <div className="kt-breathing__info">
                <h4 className="kt-breathing__title">{copy.breathingTitle}</h4>
                <p className="kt-breathing__cadence">
                  {tr('ot.cadence', { inhale: inhaleSec, hold: holdSec, exhale: exhaleSec })}
                </p>
                <div className="kt-breathing__controls">
                  <button
                    type="button"
                    className="kt-btn kt-shield-btn kt-shield-btn--secondary kt-shield-btn--compact"
                    onClick={() => setBreathingActive((prev) => !prev)}
                  >
                    {breathingActive ? (
                      <Pause className="kt-shield-btn__icon" aria-hidden="true" />
                    ) : (
                      <Play className="kt-shield-btn__icon" aria-hidden="true" />
                    )}
                    <span>{breathingActive ? copy.breathingPause : copy.breathingStart}</span>
                  </button>
                  <button
                    type="button"
                    className="kt-btn kt-shield-btn kt-shield-btn--secondary kt-shield-btn--compact"
                    onClick={() => {
                      setBreathingActive(false);
                      setElapsedSec(0);
                    }}
                  >
                    <RotateCcw className="kt-shield-btn__icon" aria-hidden="true" />
                    <span>{copy.breathingReset}</span>
                  </button>
                  {showCalmButton && (
                    <button
                      type="button"
                      className="kt-btn kt-shield-btn kt-shield-btn--secondary kt-shield-btn--compact"
                      aria-pressed={isCalmActive}
                      onClick={handleCalmButton}
                    >
                      <span>{isCalmActive ? copy.calmModeDisable : copy.calmModeEnable}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* 3-Step Self-Grounding Checklist */}
            <div className="kt-checklist">
              <div className="kt-checklist__head">
                <h4 className="kt-checklist__title">{copy.groundingTitle}</h4>
                <span className="kt-checklist__count">
                  {groundingDoneCount}/{customerGroundingSteps.length}
                </span>
              </div>
              <ul className="kt-checklist__list">
                {customerGroundingSteps.map((stepText, idx) => {
                  const done = Boolean(checkedGrounding[idx]);
                  return (
                    <li key={idx}>
                      <label className={done ? 'kt-check-item kt-check-item--done' : 'kt-check-item'}>
                        <input
                          type="checkbox"
                          className="kt-check-item__input"
                          checked={done}
                          onChange={() => toggleGroundingStep(idx)}
                        />
                        <span className="kt-check-item__text">{stepText}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        )}

        {/* RIGHT PANE: Bank Enclave & Zero-PII Trusted Guardian Console */}
        {showEnclavePane && (
          <div
            className="kt-pane kt-pane--enclave"
            data-testid="shield-enclave-pane"
            data-action={decision.action}
            aria-label={copy.enclavePaneTitle}
          >
            <div className="kt-pane__strip">
              <span className="kt-pane__role">
                <Lock className="kt-pane__role-icon" aria-hidden="true" />
                <span>{copy.enclavePaneTitle}</span>
              </span>
              <span className="kt-pane__tag kt-pane__tag--confidential">{copy.enclavePaneTag}</span>
            </div>

            {/* Confidential Forensic Arbitration Rule & Risk Strip */}
            <div className="kt-enclave-summary">
              <p className="kt-enclave-summary__rule">{tr(decision.arbitrationRule)}</p>
              <div className="kt-enclave-summary__badges">
                <span className="kt-readout-chip">
                  <span>{copy.fusedRiskLabel}</span>
                  <span className="kt-readout-chip__value">{decision.riskScore}/100</span>
                </span>
                <span className="kt-readout-chip">
                  <span className="kt-readout-chip__value">HTTP {decision.httpStatus}</span>
                </span>
              </div>
            </div>

            {/* Confidential Zero-PII Guardian Token + Redaction Proof */}
            <div className="kt-token-box" data-testid="guardian-cosign-panel">
              <div className="kt-token-box__head">
                <h3 className="kt-token-box__title">{copy.tokenTitle}</h3>
                {token && (
                  <div className="kt-tier-badges">
                    <span className={`kt-tier-badge kt-tier-badge--${token.riskTier}`}>
                      {tr(`caregiver.tier.${token.riskTier}`)}
                    </span>
                    <span className="kt-readout-chip">
                      <span className="kt-readout-chip__value">{tr(`action.${token.policyAction}`)}</span>
                    </span>
                  </div>
                )}
              </div>

              {token ? (
                <>
                  <div className="kt-token-fields">
                    <div className="kt-token-kv">
                      <span className="kt-token-kv__label">{tr('caregiver.tokenId')}</span>
                      <span className="kt-token-kv__value">{token.tokenId}</span>
                    </div>
                    <div className="kt-token-kv">
                      <span className="kt-token-kv__label">{tr('caregiver.amountBand')}</span>
                      <span className="kt-token-kv__value">USD {token.amountBand}</span>
                    </div>
                  </div>
                  <p className="kt-token-note">{tr(token.messageKey)}</p>
                </>
              ) : (
                <p className="kt-token-note">{copy.tokenStandby}</p>
              )}

              {/* Explicit Redaction Proof Strip */}
              <div>
                <p className="kt-token-note">{copy.redactionProofTitle}</p>
                <div className="kt-redacted-grid">
                  <div className="kt-redacted-item">
                    <span className="kt-redacted-item__field">{copy.redactedAccount}</span>
                    <span className="kt-redacted-item__tag">{copy.redactedBadge}</span>
                  </div>
                  <div className="kt-redacted-item">
                    <span className="kt-redacted-item__field">{copy.redactedBalance}</span>
                    <span className="kt-redacted-item__tag">{copy.redactedBadge}</span>
                  </div>
                  <div className="kt-redacted-item">
                    <span className="kt-redacted-item__field">{copy.redactedRecipient}</span>
                    <span className="kt-redacted-item__tag">{copy.redactedBadge}</span>
                  </div>
                  <div className="kt-redacted-item">
                    <span className="kt-redacted-item__field">{copy.redactedTranscript}</span>
                    <span className="kt-redacted-item__tag">{copy.redactedBadge}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* LexGuard Highlighted Evidence Spans (Safe inside Bank Enclave) */}
            <div className="kt-lex-box">
              <div className="kt-lex-box__head">
                <h4 className="kt-lex-box__title">
                  <FileWarning className="kt-shield-btn__icon" aria-hidden="true" />
                  <span>{copy.lexTitle}</span>
                </h4>
                <span
                  className={`kt-readout-chip ${
                    resolvedContext.contextRiskScore >= 65
                      ? 'kt-readout-chip--vermilion'
                      : resolvedContext.contextRiskScore >= 35
                        ? 'kt-readout-chip--amber'
                        : 'kt-readout-chip--teal'
                  }`}
                >
                  <span>{copy.lexScoreLabel}</span>
                  <span className="kt-readout-chip__value">{resolvedContext.contextRiskScore}/100</span>
                </span>
              </div>

              {resolvedContext.summary === 'silent' ? (
                <p className="kt-token-note">{copy.lexSilent}</p>
              ) : (
                <>
                  <p className="kt-lex-transcript">
                    {renderHighlightedTranscript(resolvedContext.normalizedText, resolvedContext.matchedSpans)}
                  </p>
                  {resolvedContext.matchedSpans.length > 0 ? (
                    <div className="kt-lex-spans">
                      {resolvedContext.matchedSpans.map((span, idx) => (
                        <span
                          key={`${span.vector}-${span.text}-${idx}`}
                          className={
                            span.weight >= 0.7 ? 'kt-lex-chip kt-lex-chip--high' : 'kt-lex-chip kt-lex-chip--mid'
                          }
                        >
                          <span>{tr(`nlp.vector.${span.vector}`)}</span>
                          <span>“{span.text}”</span>
                          <span className="kt-lex-chip__weight">+{span.weight.toFixed(2)}</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="kt-token-note">{copy.lexBenign}</p>
                  )}
                </>
              )}
            </div>

            {/* 3-Point Guardian Verification Checklist */}
            <div className="kt-checklist">
              <div className="kt-checklist__head">
                <h4 className="kt-checklist__title">{copy.checklistTitle}</h4>
                <span className="kt-checklist__count">
                  {checkedGuardianIds.length}/{copy.checklistItems.length}
                </span>
              </div>
              <ul className="kt-checklist__list">
                {copy.checklistItems.map((item) => {
                  const done = Boolean(checkedGuardian[item.id]);
                  return (
                    <li key={item.id}>
                      <label className={done ? 'kt-check-item kt-check-item--done' : 'kt-check-item'}>
                        <input
                          type="checkbox"
                          className="kt-check-item__input"
                          checked={done}
                          onChange={() => toggleGuardianStep(item.id)}
                        />
                        <span className="kt-check-item__text">{item.text}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Interactive Guardian Co-Sign Actions (Single Cobalt Primary CTA Rule) */}
            <div className="kt-guardian-actions">
              <div className="kt-action-row">
                <button
                  type="button"
                  className={
                    selectedAction?.action === 'call_checklist'
                      ? 'kt-btn kt-shield-btn kt-shield-btn--selected'
                      : 'kt-btn kt-shield-btn kt-shield-btn--primary'
                  }
                  aria-pressed={selectedAction?.action === 'call_checklist'}
                  onClick={() => handleGuardianAction('call_checklist')}
                >
                  <PhoneCall className="kt-shield-btn__icon" aria-hidden="true" />
                  <span>{copy.btnCallback}</span>
                </button>

                <button
                  type="button"
                  className={
                    selectedAction?.action === 'approve_cooling'
                      ? 'kt-btn kt-shield-btn kt-shield-btn--selected'
                      : 'kt-btn kt-shield-btn kt-shield-btn--secondary'
                  }
                  aria-pressed={selectedAction?.action === 'approve_cooling'}
                  onClick={() => handleGuardianAction('approve_cooling')}
                >
                  <Clock className="kt-shield-btn__icon" aria-hidden="true" />
                  <span>{copy.btnCooling}</span>
                </button>

                <button
                  type="button"
                  className={
                    selectedAction?.action === 'decline_protect'
                      ? 'kt-btn kt-shield-btn kt-shield-btn--selected'
                      : 'kt-btn kt-shield-btn kt-shield-btn--danger'
                  }
                  aria-pressed={selectedAction?.action === 'decline_protect'}
                  onClick={() => handleGuardianAction('decline_protect')}
                >
                  <ShieldOff className="kt-shield-btn__icon" aria-hidden="true" />
                  <span>{copy.btnDecline}</span>
                </button>
              </div>

              {selectedAction && receiptText && (
                <div
                  className={
                    selectedAction.action === 'decline_protect'
                      ? 'kt-action-receipt kt-action-receipt--locked kt-panel-reveal'
                      : 'kt-action-receipt kt-panel-reveal'
                  }
                  role="status"
                  aria-live="polite"
                >
                  <div className="kt-action-receipt__main">
                    <BadgeCheck className="kt-action-receipt__icon" aria-hidden="true" />
                    <div>
                      <p className="kt-action-receipt__title">{receiptText}</p>
                      <p className="kt-action-receipt__meta">
                        {copy.receiptChecklistMeta
                          .replace('{done}', String(selectedAction.checkedCount))
                          .replace('{time}', `${selectedAction.timestampIso.slice(11, 19)} UTC`)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="kt-btn kt-shield-btn kt-shield-btn--secondary kt-shield-btn--compact"
                    onClick={() => setSelectedAction(null)}
                  >
                    <RotateCcw className="kt-shield-btn__icon" aria-hidden="true" />
                    <span>{copy.resetAction}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
