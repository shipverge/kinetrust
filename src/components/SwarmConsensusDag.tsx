/**
 * SwarmConsensusDag: 4-agent cooperative deliberation graph + inter-agent
 * message bus transcript. Pure SVG geometry attributes and `kt-*` classes:
 * no inline styles (CSP style-src 'self'). Supports all 5 KineTrust locales.
 */
import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import { GitFork, Scale, ShieldAlert, ShieldCheck } from 'lucide-react';
import type {
  DuressAnalysis,
  PolicyAction,
  PolicyDecision,
  ScamContextAnalysis,
  SwarmAgentId,
  SwarmMessage,
} from '../types/kinetrust';
import { t, type Lang } from '../i18n/translations';
import '../styles/governance.css';

export type DagTone = 'neutral' | 'cobalt' | 'teal' | 'amber' | 'vermilion';
export type Translate = (key: string, params?: Record<string, string | number>) => string;

export interface SwarmConsensusDagProps {
  /** Swarm output; `null` renders the idle state. */
  decision: PolicyDecision | null;
  /** Optional override; defaults to `decision.duress`. */
  duress?: DuressAnalysis;
  /** Optional override; defaults to `decision.context`. */
  context?: ScamContextAnalysis;
  /** Optional transfer-shape risk 0..1 (from `SwarmResult.transferRisk`). */
  transferRisk?: number;
  lang: Lang;
  /** Optional translator; defaults to `t(lang, key, params)`. */
  translate?: Translate;
  className?: string;
}

const AGENTS: SwarmAgentId[] = ['KineSense', 'LexGuard', 'EthosOT', 'AegisArbiter'];

interface SwarmLocalCopy {
  kicker: string;
  idle: string;
  verdict: string;
  rule: string;
  total: string;
  hash: string;
  graphLabel: string;
  busTitle: string;
  busIntro: string;
  all: string;
  conf: string;
  toArrow: string;
  noMessages: string;
  directEdge: string;
  role: Record<SwarmAgentId, string>;
  vetoTitle: string;
  vetoBody: (legacy: string, personal: string) => string;
  legacyBar: string;
  personalBar: string;
  silentTitle: string;
  silentBody: (p: string) => string;
  maskTitle: string;
  maskBody: (p: string) => string;
  disagreements: string;
  telAgents: string;
  telMessages: string;
  telConsensus: string;
  telEquity: string;
  telActive: string;
  telStandby: string;
  telTransfer: string;
  archNote: string;
  pill: {
    calm: string;
    chronicSafe: string;
    coachPauses: string;
    panicShake: string;
    silentCall: string;
    scamScore: (s: number) => string;
    cuesScore: (s: number) => string;
    clearScore: (s: number) => string;
    equityVeto: string;
    keepShield: string;
    chronicConfirmed: string;
    noConflict: string;
    action: Record<PolicyAction, string>;
  };
  edge: {
    rawAlarm: (p: string) => string;
    noText: string;
    veto: string;
    escalate: string;
    reviewOk: string;
    silentHold: (p: string) => string;
  };
  ev: {
    duressLine: (p: string, z: string, base: string) => string;
    tremorPeak: (peak: string, chronic: string) => string;
    none: string;
    bandLine: (b46: string, b914: string, baseRange: string) => string;
    jerkLine: (jerk: string, baseRange: string, pauses: string) => string;
    popModel: (p: string, alarm: boolean) => string;
    ctxRisk: (score: string, langLabel: string) => string;
    vectorsNone: string;
    vectorsPrefix: string;
    cueLine: (vecLabel: string, quote: string, w: string) => string;
    txRisk: (score: string, details: string) => string;
    txNewPayee: string;
    txInvalidAmount: string;
    txAmt3k: string;
    txAmt1k: string;
    txOverLimit: string;
    txSplitPattern: string;
    ethosPopFlag: (p: string, peak: string, chronic: string) => string;
    ethosPersonRel: (p: string) => string;
    ethosExceeds: (cond: string) => string;
    ethosConfirmed: (cond: string) => string;
    ethosNoConflict: (cond: string) => string;
    calmLine: (on: boolean, steps: string) => string;
    rulePrefix: string;
    fusedLine: (total: string, m: string, c: string, t: string) => string;
    disagreeVeto: string;
    disagreeSilent: string;
    disagreeContext: string;
    consensusHash: (prefix: string) => string;
    httpTags: (code: string, tags: string) => string;
    guardianNone: string;
    guardianToken: (id: string, tierLabel: string) => string;
  };
}

const COPY: Record<Lang, SwarmLocalCopy> = {
  en: {
    kicker: 'Vixentio local multi-agent review',
    idle: 'Pick an example or draw a stroke to watch all four local checkers agree on a decision.',
    verdict: 'Decision',
    rule: 'Why it fired',
    total: 'Total time',
    hash: 'Decision SHA-256',
    graphLabel: 'Four-checker decision flow. Select any checker to filter the log below.',
    busTitle: 'Step-by-step checker log',
    busIntro: 'Every note the four checkers shared, in order. Select a checker to filter.',
    all: 'All',
    conf: 'conf',
    toArrow: ' to ',
    noMessages: 'No notes from this checker in this run.',
    directEdge: 'direct motion signal',
    role: {
      KineSense: 'Hand motion (your baseline)',
      LexGuard: 'Message & payment reader',
      EthosOT: 'Tremor fairness & OT',
      AegisArbiter: 'Final safety decision',
    },
    vetoTitle: 'False alarm overruled: tremor is not fraud',
    vetoBody: (legacy, personal) =>
      `A standard bank filter reads this tremor as risk (p = ${legacy}). EthosOT matched it to this person’s own steady baseline (personal p = ${personal}) and cleared the alarm. A tremor is never treated as a scam.`,
    legacyBar: 'Standard bank filter',
    personalBar: 'Personal baseline',
    silentTitle: 'Silent phone call caught by hand motion',
    silentBody: (p) =>
      `LexGuard saw no pasted text (score 0/100). KineSense spotted a sudden panic shake (p = ${p}). AegisArbiter paused the transfer quietly on motion and payment risk alone, without alerting a caller who may be listening.`,
    maskTitle: 'Fairness never hides real danger',
    maskBody: (p) =>
      `This customer has a steady tremor, but today’s sudden panic shake (p = ${p}) goes far beyond their calibrated range. EthosOT kept protection active so the hold stands.`,
    disagreements: 'Disagreements resolved by AegisArbiter',
    telAgents: 'Local checkers',
    telMessages: 'Notes logged',
    telConsensus: 'Review time',
    telEquity: 'Tremor fairness',
    telActive: 'Overruled alarm',
    telStandby: 'Standby',
    telTransfer: 'Payment pattern risk',
    archNote:
      'Two layers of agents. At runtime, four deterministic checkers run right in this tab, timed with performance.now(), and hash their notes into the signed receipt. At build time, independent agents built each module while a separate verifier tested for edge cases.',
    pill: {
      calm: 'CALM',
      chronicSafe: 'CHRONIC SAFE',
      coachPauses: 'COACH PAUSES',
      panicShake: 'PANIC SHAKE',
      silentCall: 'SILENT CALL',
      scamScore: (s) => `SCAM ${s}/100`,
      cuesScore: (s) => `PRESSURE ${s}/100`,
      clearScore: (s) => `CLEAN ${s}/100`,
      equityVeto: 'ALARM CLEARED',
      keepShield: 'KEEP SHIELD ON',
      chronicConfirmed: 'TREMOR MATCHED',
      noConflict: 'NO CONFLICT',
      action: {
        ALLOW: 'ALLOW',
        STEP_UP_GROUNDING: 'PAUSE CHECK',
        SILENT_GUARDIAN_HOLD: 'QUIET HOLD',
        COERCION_SHIELD_LOCK: 'BLOCKED',
      },
    },
    edge: {
      rawAlarm: (p) => `raw alarm p ${p}`,
      noText: 'no text',
      veto: 'OVERRULE',
      escalate: 'KEEP HOLD',
      reviewOk: 'check ok',
      silentHold: (p) => `panic p ${p} -> HOLD`,
    },
    ev: {
      duressLine: (p, z, base) => `panic p=${p}, z=${z}, baseline: ${base}`,
      tremorPeak: (peak, chronic) => `tremor peak ${peak} Hz (usual ${chronic})`,
      none: 'none',
      bandLine: (b46, b914, baseRange) => `4-6 Hz ${b46}, 9-14 Hz ${b914} (usual ${baseRange})`,
      jerkLine: (jerk, baseRange, pauses) => `smoothness ${jerk} (usual ${baseRange}), pauses ${pauses}`,
      popModel: (p, alarm) => (alarm ? `standard filter p=${p} (false alarm)` : `standard filter p=${p}`),
      ctxRisk: (score, langLabel) => `message risk ${score}/100 (${langLabel})`,
      vectorsNone: 'scam signals: none',
      vectorsPrefix: 'signals',
      cueLine: (vecLabel, quote, w) => `${vecLabel}: "${quote}" (+${w})`,
      txRisk: (score, details) => `payment risk ${score} (${details})`,
      txNewPayee: 'new payee',
      txInvalidAmount: 'invalid amount',
      txAmt3k: 'amount >= $3k',
      txAmt1k: 'amount >= $1k',
      txOverLimit: 'over daily limit',
      txSplitPattern: 'split-transfer pattern',
      ethosPopFlag: (p, peak, chronic) => `standard filter flags p=${p}; ${peak} Hz matches usual ${chronic} Hz`,
      ethosPersonRel: (p) => `personal risk p=${p} (< 0.50); tremor is not fraud`,
      ethosExceeds: (cond) => `${cond}: sudden 9-14 Hz panic exceeds usual range`,
      ethosConfirmed: (cond) => `usual tremor confirmed (${cond}); no false alarm`,
      ethosNoConflict: (cond) => `baseline ${cond}; no fairness conflict`,
      calmLine: (on, steps) => `calm mode ${on ? 'on' : 'off'}, ${steps} steps`,
      rulePrefix: 'rule',
      fusedLine: (total, m, c, t) => `overall ${total}/100 (motion ${m}, text ${c}, payment ${t})`,
      disagreeVeto: 'KineSense raw tremor alarm overruled by EthosOT personal baseline match',
      disagreeSilent: 'LexGuard found no text, but KineSense panic shake held the risky payment',
      disagreeContext: 'Calm hand motion, but LexGuard scam script + risky payment triggered hold',
      consensusHash: (prefix) => `consensus SHA-256 ${prefix}`,
      httpTags: (code, tags) => `HTTP ${code}, ${tags} rules`,
      guardianNone: 'trusted alert: none',
      guardianToken: (id, tierLabel) => `trusted alert ${id} (${tierLabel})`,
    },
  },
  'zh-HK': {
    kicker: 'Vixentio 本機多代理協作覆核',
    idle: '選擇一個真實情境或在確認板畫一筆，即可觀看四個本機模組如何商議決定。',
    verdict: '最終決定',
    rule: '觸發原因',
    total: '總耗時',
    hash: '共識 SHA-256',
    graphLabel: '四個模組的決策流程圖。按一下任何模組即可篩選下方紀錄。',
    busTitle: '模組對話紀錄',
    busIntro: '按次序列出四個模組互相交換的每一項判斷。按模組名稱即可篩選。',
    all: '全部',
    conf: '信心',
    toArrow: ' 傳給 ',
    noMessages: '這次檢查中這個模組沒有留言。',
    directEdge: '直接動作訊號',
    role: {
      KineSense: '手部動作（個人基線）',
      LexGuard: '訊息與轉賬分析',
      EthosOT: '手震公平與治療覆核',
      AegisArbiter: '最終安全決策',
    },
    vetoTitle: '已推翻誤報：固定手震不是詐騙',
    vetoBody: (legacy, personal) =>
      `一般銀行模型會把這種手震當作風險（p = ${legacy}）。EthosOT 核對當事人平常的固定手震基線（個人 p = ${personal}）後，即時推翻警報。健康狀況絕不會被當成詐騙。`,
    legacyBar: '一般銀行模型',
    personalBar: '個人手部基線',
    silentTitle: '無聲通話：單憑動作訊號攔截',
    silentBody: (p) =>
      `LexGuard 未收到通話文字（0/100），但 KineSense 測到突發驚慌急震（p = ${p}）。AegisArbiter 單憑動作與高風險轉賬模式靜默暫停交易，不驚動電話另一端的騙徒。`,
    maskTitle: '公平覆核絕不掩蓋真正危險',
    maskBody: (p) =>
      `雖然當事人有固定手震，但這次的突發驚慌急震（p = ${p}）已遠超校準範圍。EthosOT 沒有推翻警報，安全保護維持生效。`,
    disagreements: 'AegisArbiter 裁決的分歧項目',
    telAgents: '本機檢查模組',
    telMessages: '交換紀錄',
    telConsensus: '商議耗時',
    telEquity: '手震公平覆核',
    telActive: '已推翻誤報',
    telStandby: '待命',
    telTransfer: '轉賬模式風險',
    archNote:
      '雙層代理架構：使用時，四個確定性模組直接在這個分頁運行，每步以 performance.now() 計時並雜湊寫入防篡改憑證；開發時，獨立代理分工撰寫各模組，並由對抗測試代理逐一核驗。',
    pill: {
      calm: '平穩正常',
      chronicSafe: '固定手震安全',
      coachPauses: '指示式停頓',
      panicShake: '驚慌急震',
      silentCall: '靜默通話',
      scamScore: (s) => `詐騙 ${s}/100`,
      cuesScore: (s) => `施壓 ${s}/100`,
      clearScore: (s) => `正常 ${s}/100`,
      equityVeto: '已推翻誤報',
      keepShield: '維持保護',
      chronicConfirmed: '確認固定手震',
      noConflict: '無衝突',
      action: {
        ALLOW: '放行',
        STEP_UP_GROUNDING: '短暫核對',
        SILENT_GUARDIAN_HOLD: '靜默暫停',
        COERCION_SHIELD_LOCK: '已攔截',
      },
    },
    edge: {
      rawAlarm: (p) => `誤報風險 p ${p}`,
      noText: '無文字',
      veto: '推翻誤報',
      escalate: '維持攔截',
      reviewOk: '覆核正常',
      silentHold: (p) => `急震 p ${p} -> 暫停`,
    },
    ev: {
      duressLine: (p, z, base) => `驚慌機率 ${p}，z=${z}，基線：${base}`,
      tremorPeak: (peak, chronic) => `震顫峰值 ${peak} Hz（固定 ${chronic}）`,
      none: '無',
      bandLine: (b46, b914, baseRange) => `4-6 Hz ${b46}，9-14 Hz ${b914}（基線 ${baseRange}）`,
      jerkLine: (jerk, baseRange, pauses) => `流暢度 ${jerk}（基線 ${baseRange}），停頓 ${pauses} 次`,
      popModel: (p, alarm) => (alarm ? `一般模型 p=${p}（手震誤報）` : `一般模型 p=${p}`),
      ctxRisk: (score, langLabel) => `訊息風險 ${score}/100（${langLabel}）`,
      vectorsNone: '詐騙訊號：無',
      vectorsPrefix: '命中訊號',
      cueLine: (vecLabel, quote, w) => `${vecLabel}：「${quote}」（+${w}）`,
      txRisk: (score, details) => `轉賬風險 ${score}（${details}）`,
      txNewPayee: '新收款人',
      txInvalidAmount: '金額異常',
      txAmt3k: '金額 >= US$3k',
      txAmt1k: '金額 >= US$1k',
      txOverLimit: '超出每日限額',
      txSplitPattern: '分拆轉賬模式',
      ethosPopFlag: (p, peak, chronic) => `一般模型會誤報（p=${p}）；${peak} Hz 符合固定 ${chronic} Hz`,
      ethosPersonRel: (p) => `個人風險 p=${p}（< 0.50），手震不是詐騙`,
      ethosExceeds: (cond) => `${cond}：突發 9-14 Hz 急震超出平常範圍`,
      ethosConfirmed: (cond) => `確認固定手震（${cond}），無誤報`,
      ethosNoConflict: (cond) => `基線 ${cond}，無公平衝突`,
      calmLine: (on, steps) => `平靜模式：${on ? '建議開啟' : '待命'}，引導 ${steps} 步`,
      rulePrefix: '觸發規則',
      fusedLine: (total, m, c, t) => `綜合風險 ${total}/100（動作 ${m}，文字 ${c}，轉賬 ${t}）`,
      disagreeVeto: 'KineSense 原始手震警報與 EthosOT 固定基線衝突，採納 EthosOT 推翻誤報',
      disagreeSilent: 'LexGuard 未見文字但 KineSense 測到驚慌急震，按轉賬風險靜默暫停',
      disagreeContext: '手部動作平穩但 LexGuard 測到詐騙話術，結合轉賬風險啟動保護',
      consensusHash: (prefix) => `共識雜湊 ${prefix}`,
      httpTags: (code, tags) => `HTTP ${code}，${tags} 項監管標準`,
      guardianNone: '信任聯絡人提示：無',
      guardianToken: (id, tierLabel) => `信任提示 ${id}（${tierLabel}）`,
    },
  },
  'zh-CN': {
    kicker: 'Vixentio 本地多代理协作复核',
    idle: '选择一个真实案例或在确认板画一笔，即可查看四个本地模块如何商议决定。',
    verdict: '最终决定',
    rule: '触发原因',
    total: '总耗时',
    hash: '共识 SHA-256',
    graphLabel: '四个模块的决策流程图。点击任意模块即可筛选下方记录。',
    busTitle: '模块交流记录',
    busIntro: '按顺序列出四个模块互相交换的每一项判断。点击模块即可筛选。',
    all: '全部',
    conf: '置信度',
    toArrow: ' 发给 ',
    noMessages: '本次检测中该模块没有消息。',
    directEdge: '直接动作信号',
    role: {
      KineSense: '手部动作（个人基线）',
      LexGuard: '消息与转账分析',
      EthosOT: '手抖公平与治疗复核',
      AegisArbiter: '最终安全决策',
    },
    vetoTitle: '已推翻误报：固定手抖不是诈骗',
    vetoBody: (legacy, personal) =>
      `普通银行模型会把这种手抖当成风险（p = ${legacy}）。EthosOT 核对当事人平时的固定手抖基线（个人 p = ${personal}）后，立即撤销警报。健康状况绝不会被当成诈骗。`,
    legacyBar: '普通银行模型',
    personalBar: '个人手部基线',
    silentTitle: '无声通话：单凭动作信号拦截',
    silentBody: (p) =>
      `LexGuard 未收到通话文字（0/100），但 KineSense 检测到突发惊慌急抖（p = ${p}）。AegisArbiter 仅凭动作与高风险转账模式静默暂停交易，避免惊动电话另一端的骗子。`,
    maskTitle: '公平复核绝不掩盖真正危险',
    maskBody: (p) =>
      `虽然当事人有固定手抖，但本次突发惊慌急抖（p = ${p}）远超校准范围。EthosOT 保持保护开启，拦截决定维持生效。`,
    disagreements: 'AegisArbiter 裁决的分歧项目',
    telAgents: '本地检测模块',
    telMessages: '交换记录',
    telConsensus: '商议耗时',
    telEquity: '手抖公平复核',
    telActive: '已推翻误报',
    telStandby: '待命',
    telTransfer: '转账模式风险',
    archNote:
      '双层代理架构：运行时，四个确定性模块直接在本标签页内执行，每步用 performance.now() 计时并哈希写入防篡改凭证；开发时，多个独立代理分工构建各模块，并由独立对抗测试代理逐项核验。',
    pill: {
      calm: '平稳正常',
      chronicSafe: '固定手抖安全',
      coachPauses: '指示式停顿',
      panicShake: '惊慌急抖',
      silentCall: '无声通话',
      scamScore: (s) => `诈骗 ${s}/100`,
      cuesScore: (s) => `施压 ${s}/100`,
      clearScore: (s) => `正常 ${s}/100`,
      equityVeto: '已推翻误报',
      keepShield: '保持保护',
      chronicConfirmed: '确认固定手抖',
      noConflict: '无冲突',
      action: {
        ALLOW: '放行',
        STEP_UP_GROUNDING: '短暂核对',
        SILENT_GUARDIAN_HOLD: '静默暂停',
        COERCION_SHIELD_LOCK: '已拦截',
      },
    },
    edge: {
      rawAlarm: (p) => `误报风险 p ${p}`,
      noText: '无文字',
      veto: '推翻误报',
      escalate: '维持拦截',
      reviewOk: '复核正常',
      silentHold: (p) => `急抖 p ${p} -> 暂停`,
    },
    ev: {
      duressLine: (p, z, base) => `惊慌概率 ${p}，z=${z}，基线：${base}`,
      tremorPeak: (peak, chronic) => `抖动峰值 ${peak} Hz（固定 ${chronic}）`,
      none: '无',
      bandLine: (b46, b914, baseRange) => `4-6 Hz ${b46}，9-14 Hz ${b914}（基线 ${baseRange}）`,
      jerkLine: (jerk, baseRange, pauses) => `流畅度 ${jerk}（基线 ${baseRange}），停顿 ${pauses} 次`,
      popModel: (p, alarm) => (alarm ? `普通模型 p=${p}（手抖误报）` : `普通模型 p=${p}`),
      ctxRisk: (score, langLabel) => `消息风险 ${score}/100（${langLabel}）`,
      vectorsNone: '诈骗信号：无',
      vectorsPrefix: '命中信号',
      cueLine: (vecLabel, quote, w) => `${vecLabel}：“${quote}”（+${w}）`,
      txRisk: (score, details) => `转账风险 ${score}（${details}）`,
      txNewPayee: '新收款人',
      txInvalidAmount: '金额异常',
      txAmt3k: '金额 >= US$3k',
      txAmt1k: '金额 >= US$1k',
      txOverLimit: '超出每日限额',
      txSplitPattern: '分拆转账模式',
      ethosPopFlag: (p, peak, chronic) => `普通模型会误报（p=${p}）；${peak} Hz 符合固定 ${chronic} Hz`,
      ethosPersonRel: (p) => `个人风险 p=${p}（< 0.50），手抖不是诈骗`,
      ethosExceeds: (cond) => `${cond}：突发 9-14 Hz 急抖超出平时范围`,
      ethosConfirmed: (cond) => `确认固定手抖（${cond}），无误报`,
      ethosNoConflict: (cond) => `基线 ${cond}，无公平冲突`,
      calmLine: (on, steps) => `平静模式：${on ? '建议开启' : '待命'}，引导 ${steps} 步`,
      rulePrefix: '触发规则',
      fusedLine: (total, m, c, t) => `综合风险 ${total}/100（动作 ${m}，文字 ${c}，转账 ${t}）`,
      disagreeVeto: 'KineSense 原始手抖警报与 EthosOT 固定基线冲突，采纳 EthosOT 撤销误报',
      disagreeSilent: 'LexGuard 未见文字但 KineSense 检测到惊慌急抖，按转账风险静默暂停',
      disagreeContext: '手部动作平稳但 LexGuard 识别到诈骗话术，结合转账风险启动保护',
      consensusHash: (prefix) => `共识哈希 ${prefix}`,
      httpTags: (code, tags) => `HTTP ${code}，${tags} 项监管标准`,
      guardianNone: '信任联系人提醒：无',
      guardianToken: (id, tierLabel) => `信任提醒 ${id}（${tierLabel}）`,
    },
  },
  ja: {
    kicker: 'Vixentio 端末内マルチエージェント合議',
    idle: '実例を選ぶか線を引くと、4 つの端末内チェッカーが合議して判断する流れを確認できます。',
    verdict: '最終判断',
    rule: '判断理由',
    total: '合計時間',
    hash: '合議 SHA-256',
    graphLabel: '4 チェッカーの合議フロー図。各項目を選ぶと下のログを絞り込めます。',
    busTitle: 'チェッカー間の判断ログ',
    busIntro: '4 つのチェッカーが共有した所見を時系列で表示します。クリックで絞り込みできます。',
    all: 'すべて',
    conf: '確信度',
    toArrow: ' から ',
    noMessages: 'この実行ではこのチェッカーの記録はありません。',
    directEdge: '動作シグナル直結',
    role: {
      KineSense: '手の動き（本人基準）',
      LexGuard: '言葉と振込内容',
      EthosOT: '震えの公平性・ケア',
      AegisArbiter: '最終安全判断',
    },
    vetoTitle: '誤検知を却下：いつもの震えは不正ではありません',
    vetoBody: (legacy, personal) =>
      `従来の銀行フィルターはこの震えを危険と判定します（p = ${legacy}）。EthosOT がご本人の通常の震え基準（個人 p = ${personal}）と一致することを確認し、誤報を取り消しました。震えを理由に送金を止めません。`,
    legacyBar: '従来の銀行モデル',
    personalBar: 'ご本人の基準',
    silentTitle: '通話のみの詐欺：手の動きだけで保護',
    silentBody: (p) =>
      `LexGuard には文字入力がありませんでした（0/100）。しかし KineSense が急なパニック揺れ（p = ${p}）を検出。AegisArbiter が電話口の相手に気づかれず静かに一時停止しました。`,
    maskTitle: '公平性チェックが本当の危険を隠すことはありません',
    maskBody: (p) =>
      `持病の震えがある方でも、今回の急なパニック揺れ（p = ${p}）は通常の範囲を大きく超えています。EthosOT は警告を維持し、保護を続けます。`,
    disagreements: 'AegisArbiter が調整した意見の相違',
    telAgents: '端末内チェッカー',
    telMessages: '記録件数',
    telConsensus: '合議時間',
    telEquity: '震え公平性確認',
    telActive: '誤報を却下',
    telStandby: '待機中',
    telTransfer: '振込パターンリスク',
    archNote:
      '2 層のエージェント構成です。実行時は 4 つの確定的チェッカーがこのタブ内で動作し、performance.now() で計測した記録を署名付き証明へハッシュ化します。開発時も独立したエージェントが分担構築し、別の検証エージェントが検査しました。',
    pill: {
      calm: '落ち着き',
      chronicSafe: '通常震え安全',
      coachPauses: '指示待ち停止',
      panicShake: '急なパニック',
      silentCall: '文字なし通話',
      scamScore: (s) => `詐欺 ${s}/100`,
      cuesScore: (s) => `圧力 ${s}/100`,
      clearScore: (s) => `安全 ${s}/100`,
      equityVeto: '誤報を却下',
      keepShield: '保護を継続',
      chronicConfirmed: '通常震え一致',
      noConflict: '問題なし',
      action: {
        ALLOW: '承認',
        STEP_UP_GROUNDING: '確認休憩',
        SILENT_GUARDIAN_HOLD: '静かに保留',
        COERCION_SHIELD_LOCK: 'ブロック',
      },
    },
    edge: {
      rawAlarm: (p) => `従来警報 p ${p}`,
      noText: '文字なし',
      veto: '誤報却下',
      escalate: '保護継続',
      reviewOk: '確認OK',
      silentHold: (p) => `急揺れ p ${p} -> 保留`,
    },
    ev: {
      duressLine: (p, z, base) => `パニック確率 ${p}、z=${z}、基準：${base}`,
      tremorPeak: (peak, chronic) => `震えピーク ${peak} Hz（通常 ${chronic}）`,
      none: 'なし',
      bandLine: (b46, b914, baseRange) => `4-6 Hz ${b46}、9-14 Hz ${b914}（基準 ${baseRange}）`,
      jerkLine: (jerk, baseRange, pauses) => `滑らかさ ${jerk}（基準 ${baseRange}）、停止 ${pauses} 回`,
      popModel: (p, alarm) => (alarm ? `従来モデル p=${p}（震え誤報）` : `従来モデル p=${p}`),
      ctxRisk: (score, langLabel) => `文面リスク ${score}/100（${langLabel}）`,
      vectorsNone: '詐欺シグナル：なし',
      vectorsPrefix: '検出シグナル',
      cueLine: (vecLabel, quote, w) => `${vecLabel}：「${quote}」（+${w}）`,
      txRisk: (score, details) => `送金リスク ${score}（${details}）`,
      txNewPayee: '新規振込先',
      txInvalidAmount: '金額異常',
      txAmt3k: '金額 >= US$3k',
      txAmt1k: '金額 >= US$1k',
      txOverLimit: '1日上限超過',
      txSplitPattern: '分割送金パターン',
      ethosPopFlag: (p, peak, chronic) => `従来モデルは誤報（p=${p}）。${peak} Hz は通常の ${chronic} Hz と一致`,
      ethosPersonRel: (p) => `本人基準リスク p=${p}（< 0.50）、震えは不正ではない`,
      ethosExceeds: (cond) => `${cond}：急な 9-14 Hz の揺れが通常範囲を超過`,
      ethosConfirmed: (cond) => `いつもの震えを確認（${cond}）、誤報なし`,
      ethosNoConflict: (cond) => `基準 ${cond}、公平性上の問題なし`,
      calmLine: (on, steps) => `穏やかモード：${on ? '推奨' : '待機'}、案内 ${steps} 手順`,
      rulePrefix: '適用ルール',
      fusedLine: (total, m, c, t) => `総合リスク ${total}/100（動き ${m}、言葉 ${c}、送金 ${t}）`,
      disagreeVeto: 'KineSense の震え警報と EthosOT の本人基準一致が対立、誤報を却下',
      disagreeSilent: 'LexGuard は文字なしだが KineSense が急揺れを検出し静かに保留',
      disagreeContext: '手の動きは安定しているが LexGuard の詐欺台本と送金条件で保護',
      consensusHash: (prefix) => `合議ハッシュ ${prefix}`,
      httpTags: (code, tags) => `HTTP ${code}、規制基準 ${tags} 件`,
      guardianNone: '見守り連絡：なし',
      guardianToken: (id, tierLabel) => `見守り通知 ${id}（${tierLabel}）`,
    },
  },
  es: {
    kicker: 'Revisión local multiagente Vixentio',
    idle: 'Elige un caso real o traza una línea para ver cómo los cuatro controles locales acuerdan una decisión.',
    verdict: 'Decisión',
    rule: 'Motivo',
    total: 'Tiempo total',
    hash: 'SHA-256 de consenso',
    graphLabel: 'Flujo de decisión de cuatro controles. Selecciona uno para filtrar el registro.',
    busTitle: 'Registro paso a paso',
    busIntro: 'Cada nota compartida entre los cuatro controles, en orden. Selecciona uno para filtrar.',
    all: 'Todos',
    conf: 'conf',
    toArrow: ' a ',
    noMessages: 'Este control no dejó notas en esta ejecución.',
    directEdge: 'señal directa de movimiento',
    role: {
      KineSense: 'Movimiento (tu patrón)',
      LexGuard: 'Lector de texto y pago',
      EthosOT: 'Equidad y temblor (TO)',
      AegisArbiter: 'Decisión final segura',
    },
    vetoTitle: 'Falsa alarma anulada: el temblor no es fraude',
    vetoBody: (legacy, personal) =>
      `Un filtro bancario común marca este temblor como riesgo (p = ${legacy}). EthosOT comprobó que coincide con el patrón habitual de la persona (p personal = ${personal}) y retiró la alarma. Un temblor nunca se trata como estafa.`,
    legacyBar: 'Filtro bancario común',
    personalBar: 'Patrón personal',
    silentTitle: 'Llamada sin texto detectada por movimiento',
    silentBody: (p) =>
      `LexGuard no recibió texto (0/100). KineSense detectó un temblor brusco de pánico (p = ${p}). AegisArbiter pausó el envío en silencio usando solo el movimiento y el patrón del pago, sin alertar a quien llama.`,
    maskTitle: 'La equidad nunca oculta un peligro real',
    maskBody: (p) =>
      `Esta persona tiene un temblor habitual, pero la sacudida de pánico de hoy (p = ${p}) supera con creces su rango calibrado. EthosOT mantuvo la protección activa.`,
    disagreements: 'Desacuerdos resueltos por AegisArbiter',
    telAgents: 'Controles locales',
    telMessages: 'Notas registradas',
    telConsensus: 'Tiempo de revisión',
    telEquity: 'Equidad por temblor',
    telActive: 'Alarma anulada',
    telStandby: 'En espera',
    telTransfer: 'Riesgo del patrón de pago',
    archNote:
      'Dos capas de agentes. En tiempo de ejecución, cuatro controles deterministas trabajan en esta pestaña, medidos con performance.now(), y sellan su consenso en el recibo firmado. En desarrollo, agentes independientes crearon cada módulo y otro agente lo auditó.',
    pill: {
      calm: 'CALMA',
      chronicSafe: 'TEMBLOR SANO',
      coachPauses: 'PAUSAS GUÍA',
      panicShake: 'PÁNICO AGUDO',
      silentCall: 'SIN TEXTO',
      scamScore: (s) => `ESTAFA ${s}/100`,
      cuesScore: (s) => `PRESIÓN ${s}/100`,
      clearScore: (s) => `LIMPIO ${s}/100`,
      equityVeto: 'ALARMA ANULADA',
      keepShield: 'PROTECCIÓN ON',
      chronicConfirmed: 'PATRÓN IGUAL',
      noConflict: 'SIN CONFLICTO',
      action: {
        ALLOW: 'APROBAR',
        STEP_UP_GROUNDING: 'PAUSA BREVE',
        SILENT_GUARDIAN_HOLD: 'PAUSA SILENC.',
        COERCION_SHIELD_LOCK: 'BLOQUEADO',
      },
    },
    edge: {
      rawAlarm: (p) => `alerta p ${p}`,
      noText: 'sin texto',
      veto: 'ANULAR',
      escalate: 'PROTEGER',
      reviewOk: 'revisión ok',
      silentHold: (p) => `pánico p ${p} -> PAUSA`,
    },
    ev: {
      duressLine: (p, z, base) => `pánico p=${p}, z=${z}, patrón: ${base}`,
      tremorPeak: (peak, chronic) => `pico ${peak} Hz (habitual ${chronic})`,
      none: 'ninguno',
      bandLine: (b46, b914, baseRange) => `4-6 Hz ${b46}, 9-14 Hz ${b914} (patrón ${baseRange})`,
      jerkLine: (jerk, baseRange, pauses) => `suavidad ${jerk} (patrón ${baseRange}), pausas ${pauses}`,
      popModel: (p, alarm) => (alarm ? `filtro común p=${p} (falsa alarma)` : `filtro común p=${p}`),
      ctxRisk: (score, langLabel) => `riesgo del texto ${score}/100 (${langLabel})`,
      vectorsNone: 'señales de estafa: ninguna',
      vectorsPrefix: 'señales',
      cueLine: (vecLabel, quote, w) => `${vecLabel}: "${quote}" (+${w})`,
      txRisk: (score, details) => `riesgo del envío ${score} (${details})`,
      txNewPayee: 'destinatario nuevo',
      txInvalidAmount: 'importe inválido',
      txAmt3k: 'importe >= US$3k',
      txAmt1k: 'importe >= US$1k',
      txOverLimit: 'supera límite diario',
      txSplitPattern: 'envíos divididos',
      ethosPopFlag: (p, peak, chronic) => `el filtro común alerta p=${p}; ${peak} Hz coincide con ${chronic} Hz`,
      ethosPersonRel: (p) => `riesgo personal p=${p} (< 0.50); el temblor no es fraude`,
      ethosExceeds: (cond) => `${cond}: sacudida de 9-14 Hz supera el rango habitual`,
      ethosConfirmed: (cond) => `temblor habitual confirmado (${cond}); sin falsa alarma`,
      ethosNoConflict: (cond) => `patrón ${cond}; sin conflicto de equidad`,
      calmLine: (on, steps) => `modo calma: ${on ? 'activado' : 'en espera'}, ${steps} pasos`,
      rulePrefix: 'regla',
      fusedLine: (total, m, c, t) => `riesgo total ${total}/100 (mov. ${m}, texto ${c}, envío ${t})`,
      disagreeVeto: 'EthosOT anuló la falsa alarma de temblor de KineSense con el patrón personal',
      disagreeSilent: 'Sin texto en LexGuard, pero el temblor de pánico en KineSense pausó el envío',
      disagreeContext: 'Movimiento tranquilo, pero guion de estafa en LexGuard + envío riesgoso activó pausa',
      consensusHash: (prefix) => `SHA-256 consenso ${prefix}`,
      httpTags: (code, tags) => `HTTP ${code}, ${tags} normas`,
      guardianNone: 'aviso a contacto: ninguno',
      guardianToken: (id, tierLabel) => `aviso ${id} (${tierLabel})`,
    },
  },
};

// ───────────── geometry (viewBox 980 × 330) ─────────────
const NODE_W = 232;
const NODE_H = 96;
const CENTERS: Record<SwarmAgentId, [number, number]> = {
  KineSense: [136, 165],
  LexGuard: [490, 62],
  EthosOT: [490, 268],
  AegisArbiter: [844, 165],
};

type EdgeId = 'ks-lg' | 'ks-et' | 'lg-aa' | 'et-aa' | 'ks-aa';
interface EdgeSpec {
  id: EdgeId;
  from: SwarmAgentId;
  to: SwarmAgentId;
  d: string;
  lx: number;
  ly: number;
  label: string;
  tone: DagTone;
  critical: boolean;
  dashed: boolean;
  active: boolean;
}

const EDGE_PATHS: Record<EdgeId, { d: string; lx: number; ly: number; from: SwarmAgentId; to: SwarmAgentId }> = {
  'ks-lg': { d: 'M252 150 C313 150 313 62 372 62', lx: 313, ly: 106, from: 'KineSense', to: 'LexGuard' },
  'ks-et': { d: 'M252 180 C313 180 313 268 372 268', lx: 313, ly: 228, from: 'KineSense', to: 'EthosOT' },
  'lg-aa': { d: 'M606 62 C667 62 667 150 726 150', lx: 667, ly: 106, from: 'LexGuard', to: 'AegisArbiter' },
  'et-aa': { d: 'M606 268 C667 268 667 180 726 180', lx: 667, ly: 228, from: 'EthosOT', to: 'AegisArbiter' },
  'ks-aa': { d: 'M252 165 L726 165', lx: 490, ly: 157, from: 'KineSense', to: 'AegisArbiter' },
};

const TONES: DagTone[] = ['neutral', 'cobalt', 'teal', 'amber', 'vermilion'];

const ACTION_TONE: Record<PolicyAction, DagTone> = {
  ALLOW: 'teal',
  STEP_UP_GROUNDING: 'amber',
  SILENT_GUARDIAN_HOLD: 'amber',
  COERCION_SHIELD_LOCK: 'vermilion',
};

const fmtMs = (ms: number) => (ms < 10 ? ms.toFixed(3) : ms.toFixed(1));
const fmtP = (v: number) => v.toFixed(3);

function fmtParams(p?: Record<string, string | number>): Record<string, string | number> | undefined {
  if (!p) return undefined;
  const out: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(p)) out[k] = typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(3) : v;
  return out;
}

/** Estimates SVG chip width safely for both Latin and CJK strings. */
function estimateTextPx(s: string, asciiUnit: number, wideUnit: number): number {
  let w = 0;
  for (const ch of s) {
    w += ch.charCodeAt(0) > 0x2e7f ? wideUnit : asciiUnit;
  }
  return w;
}

interface NodeState {
  id: SwarmAgentId;
  status: string;
  tone: DagTone;
  latencyMs: number;
  confidence: number;
  active: boolean;
}

function deriveNodes(decision: PolicyDecision, duress: DuressAnalysis, ctx: ScamContextAnalysis, copy: SwarmLocalCopy): NodeState[] {
  const msgs = decision.swarmTranscript;
  const of = (a: SwarmAgentId) => msgs.filter((m) => m.from === a);
  const lat = (a: SwarmAgentId) => of(a).reduce((s, m) => s + m.latencyMs, 0);
  const firstConf = (a: SwarmAgentId, phase?: SwarmMessage['phase']) => {
    const m = of(a).find((x) => (phase ? x.phase === phase : true));
    return m ? m.confidence : 0;
  };

  const ks: Record<DuressAnalysis['motorVerdict'], [string, DagTone]> = {
    CALM: [copy.pill.calm, 'teal'],
    CHRONIC_BASELINE_SAFE: [copy.pill.chronicSafe, 'teal'],
    COACHING_HESITATION: [copy.pill.coachPauses, 'amber'],
    ACUTE_DURESS: [copy.pill.panicShake, 'vermilion'],
  };
  const [ksStatus, ksTone] = ks[duress.motorVerdict];

  const lgMsg = of('LexGuard')[0];
  const silent = ctx.summary === 'silent' || lgMsg?.claim === 'swarm.lexguard.silent';
  const score = ctx.contextRiskScore;
  const [lgStatus, lgTone]: [string, DagTone] = silent
    ? [copy.pill.silentCall, 'neutral']
    : score >= 65
      ? [copy.pill.scamScore(score), 'vermilion']
      : score >= 35
        ? [copy.pill.cuesScore(score), 'amber']
        : [copy.pill.clearScore(score), 'teal'];

  const etClaim = of('EthosOT')[0]?.claim ?? '';
  const [etStatus, etTone]: [string, DagTone] =
    etClaim === 'swarm.ethos.equityVeto'
      ? [copy.pill.equityVeto, 'teal']
      : etClaim === 'swarm.ethos.duressOverridesChronic'
        ? [copy.pill.keepShield, 'vermilion']
        : etClaim === 'swarm.ethos.chronicConfirmed'
          ? [copy.pill.chronicConfirmed, 'teal']
          : [copy.pill.noConflict, 'neutral'];

  return [
    { id: 'KineSense', status: ksStatus, tone: ksTone, latencyMs: lat('KineSense'), confidence: firstConf('KineSense'), active: of('KineSense').length > 0 },
    { id: 'LexGuard', status: lgStatus, tone: lgTone, latencyMs: lat('LexGuard'), confidence: firstConf('LexGuard'), active: of('LexGuard').length > 0 },
    { id: 'EthosOT', status: etStatus, tone: etTone, latencyMs: lat('EthosOT'), confidence: firstConf('EthosOT'), active: of('EthosOT').length > 0 },
    {
      id: 'AegisArbiter',
      status: `${copy.pill.action[decision.action]} (${decision.httpStatus})`,
      tone: ACTION_TONE[decision.action],
      latencyMs: lat('AegisArbiter'),
      confidence: firstConf('AegisArbiter', 'ARBITRATION'),
      active: of('AegisArbiter').length > 0,
    },
  ];
}

function deriveEdges(decision: PolicyDecision, duress: DuressAnalysis, ctx: ScamContextAnalysis, nodes: NodeState[], copy: SwarmLocalCopy): EdgeSpec[] {
  const node = (a: SwarmAgentId) => nodes.find((n) => n.id === a)!;
  const rawAlarm = duress.legacyPopulationProbability >= 0.5;
  const silentMotor = decision.arbitrationRule === 'rule.hold.silentMotor';
  const etClaim = decision.swarmTranscript.find((m) => m.from === 'EthosOT')?.claim ?? '';
  const veto = etClaim === 'swarm.ethos.equityVeto';
  const escalate = etClaim === 'swarm.ethos.duressOverridesChronic';
  const ksTone = node('KineSense').tone;
  const lgTone = node('LexGuard').tone;

  const spec = (id: EdgeId, label: string, tone: DagTone, critical = false, dashed = false, active = true): EdgeSpec => ({
    id,
    ...EDGE_PATHS[id],
    label,
    tone,
    critical,
    dashed,
    active,
  });

  return [
    spec('ks-lg', `z ${duress.duressZScore.toFixed(2)}`, ksTone === 'teal' ? 'cobalt' : ksTone, false, false, node('LexGuard').active),
    spec(
      'ks-et',
      rawAlarm ? copy.edge.rawAlarm(fmtP(duress.legacyPopulationProbability)) : `p ${fmtP(duress.duressProbability)}`,
      rawAlarm ? 'amber' : ksTone === 'teal' ? 'cobalt' : ksTone,
      rawAlarm,
      false,
      node('EthosOT').active,
    ),
    spec('lg-aa', ctx.summary === 'silent' ? copy.edge.noText : `ctx ${ctx.contextRiskScore}/100`, lgTone === 'teal' ? 'cobalt' : lgTone, false, ctx.summary === 'silent', node('AegisArbiter').active),
    spec('et-aa', veto ? copy.edge.veto : escalate ? copy.edge.escalate : copy.edge.reviewOk, veto ? 'teal' : escalate ? 'vermilion' : 'cobalt', veto || escalate, false, node('AegisArbiter').active),
    spec(
      'ks-aa',
      silentMotor ? copy.edge.silentHold(fmtP(duress.duressProbability)) : copy.directEdge,
      silentMotor ? 'vermilion' : 'neutral',
      silentMotor,
      !silentMotor,
      silentMotor,
    ),
  ];
}

const pillWidth = (s: string) => Math.min(200, Math.round(estimateTextPx(s, 6.8, 11.2) + 26));

const KNOWN_CONDITIONS = new Set(['neurotypical', 'parkinsons_tremor', 'essential_tremor', 'post_stroke_hemiparesis']);
const KNOWN_ACTIONS = new Set(['ALLOW', 'STEP_UP_GROUNDING', 'SILENT_GUARDIAN_HOLD', 'COERCION_SHIELD_LOCK']);

function translateConditionId(id: string, tr: Translate): string {
  const clean = id.replace(/^builtin_/, '');
  return KNOWN_CONDITIONS.has(clean) ? tr(`condition.${clean}`) : id;
}

function formatVerdictShift(shift: string, tr: Translate): string {
  const parts = shift.split(/\s*(?:→|->)\s*/);
  if (parts.length === 2 && KNOWN_ACTIONS.has(parts[0]) && KNOWN_ACTIONS.has(parts[1])) {
    return `${tr(`action.${parts[0]}`)} → ${tr(`action.${parts[1]}`)}`;
  }
  return shift;
}

function formatTransferEvidencePart(part: string, copy: SwarmLocalCopy, tr: Translate): string {
  const s = part.trim();
  const deltaMatch = s.match(/\s([+-]\d+\.\d+)$/);
  const delta = deltaMatch ? ` ${deltaMatch[1]}` : '';
  const head = deltaMatch ? s.slice(0, deltaMatch.index).trim() : s;
  if (head === 'new_payee') return `${copy.ev.txNewPayee}${delta}`;
  if (head === 'invalid_amount') return `${copy.ev.txInvalidAmount}${delta}`;
  if (head === 'amount>=USD3k') return `${copy.ev.txAmt3k}${delta}`;
  if (head === 'amount>=USD1k') return `${copy.ev.txAmt1k}${delta}`;
  if (head === 'exceeds_daily_limit') return `${copy.ev.txOverLimit}${delta}`;
  if (head === 'split_transfer_pattern') return `${copy.ev.txSplitPattern}${delta}`;
  const ch = head.match(/^channel=([a-z_]+)$/);
  if (ch) return `${tr(`channel.${ch[1]}`)}${delta}`;
  const py = head.match(/^payee=([a-z_]+)$/);
  if (py) return `${tr(`payee.${py[1]}`)}${delta}`;
  return s;
}

function formatDisagreementText(raw: string, copy: SwarmLocalCopy): string {
  if (raw.includes('EthosOT veto upheld')) return copy.ev.disagreeVeto;
  if (raw.includes('motor evidence prevails')) return copy.ev.disagreeSilent;
  if (raw.includes('context + transfer shape decide')) return copy.ev.disagreeContext;
  return raw;
}

/** Localizes engine forensic evidence chips cleanly across all 5 locales (R17-P2-06). */
function formatEvidenceChip(ev: string, copy: SwarmLocalCopy, tr: Translate): string {
  let m: RegExpMatchArray | null;

  if ((m = ev.match(/^duress_p=([0-9.]+)\s+z=([0-9.-]+)\s+baseline=(.+)$/))) {
    return copy.ev.duressLine(m[1], m[2], translateConditionId(m[3], tr));
  }
  if ((m = ev.match(/^tremor_peak=([0-9.]+)Hz\s+chronic=(.+)$/))) {
    const ch = m[2] === 'none' ? copy.ev.none : `${m[2]} Hz`;
    return copy.ev.tremorPeak(m[1], ch);
  }
  if ((m = ev.match(/^band 4-6Hz=([0-9.%]+)\s+9-14Hz=([0-9.%]+)\s+\(baseline ([^)]+)\)$/))) {
    return copy.ev.bandLine(m[1], m[2], m[3]);
  }
  if ((m = ev.match(/^log_jerk=([0-9.-]+)\s+\(baseline ([^)]+)\)\s+pauses=(\d+)$/))) {
    return copy.ev.jerkLine(m[1], m[2], m[3]);
  }
  if ((m = ev.match(/^population_model_p=([0-9.]+)(\s+RAW_TREMOR_ALARM)?$/))) {
    return copy.ev.popModel(m[1], Boolean(m[2]));
  }
  if ((m = ev.match(/^context_risk=(\d+)\/100\s+lang=(.+)$/))) {
    return copy.ev.ctxRisk(m[1], tr(`nlp.language.${m[2]}`));
  }
  if (ev === 'vectors: none') return copy.ev.vectorsNone;
  if ((m = ev.match(/^vectors:\s+(.+)$/))) {
    const items = m[1]
      .split(/\s+/)
      .map((pair) => {
        const [k, v] = pair.split('=');
        return k && v ? `${tr(`nlp.vector.${k}`)} ${v}` : pair;
      })
      .join(', ');
    return `${copy.ev.vectorsPrefix}: ${items}`;
  }
  if ((m = ev.match(/^cue\[([a-zA-Z]+)\]\s+"([^"]+)"\s+w=([0-9.]+)$/))) {
    return copy.ev.cueLine(tr(`nlp.vector.${m[1]}`), m[2], m[3]);
  }
  if ((m = ev.match(/^transfer_risk=([0-9.]+)\s+\(([^)]*)\)$/))) {
    const details = m[2]
      .split(',')
      .map((p) => formatTransferEvidencePart(p, copy, tr))
      .join(', ');
    return copy.ev.txRisk(m[1], details);
  }
  if ((m = ev.match(/^population model would flag \(p=([0-9.]+)\)[^0-9]+([0-9.]+)Hz matches chronic ([^\s]+)Hz/))) {
    return copy.ev.ethosPopFlag(m[1], m[2], m[3]);
  }
  if ((m = ev.match(/^person-relative duress p=([0-9.]+)/))) {
    return copy.ev.ethosPersonRel(m[1]);
  }
  if ((m = ev.match(/^baseline=([^:;]+):\s+acute/))) {
    return copy.ev.ethosExceeds(translateConditionId(m[1], tr));
  }
  if ((m = ev.match(/^chronic signature confirmed for ([^;]+)/))) {
    return copy.ev.ethosConfirmed(translateConditionId(m[1], tr));
  }
  if ((m = ev.match(/^baseline=([^;]+);\s+no chronic-signature conflict$/))) {
    return copy.ev.ethosNoConflict(translateConditionId(m[1], tr));
  }
  if ((m = ev.match(/^calm_mode=(true|false)\s+steps=(\d+)$/))) {
    return copy.ev.calmLine(m[1] === 'true', m[2]);
  }
  if ((m = ev.match(/^rule=(rule\.[a-zA-Z0-9._-]+)$/))) {
    return `${copy.ev.rulePrefix}: ${tr(m[1])}`;
  }
  if ((m = ev.match(/^fused_risk=(\d+)\s+\(motor ([0-9.]+), context ([0-9.]+), transfer ([0-9.]+)\)$/))) {
    return copy.ev.fusedLine(m[1], m[2], m[3], m[4]);
  }
  if (ev.startsWith('disagreement:')) {
    return formatDisagreementText(ev.replace(/^disagreement:\s*/, ''), copy);
  }
  if ((m = ev.match(/^consensus_sha256=(.+)$/))) {
    return copy.ev.consensusHash(m[1]);
  }
  if ((m = ev.match(/^http=(\d+)\s+tags=(\d+)$/))) {
    return copy.ev.httpTags(m[1], m[2]);
  }
  if (ev === 'guardian_token=none') return copy.ev.guardianNone;
  if ((m = ev.match(/^guardian_token=([^\s]+)\s+tier=([A-Z]+)$/))) {
    return copy.ev.guardianToken(m[1].slice(0, 16), tr(`caregiver.tier.${m[2]}`));
  }
  return ev;
}

export function SwarmConsensusDag({ decision, duress: duressProp, context: contextProp, transferRisk, lang, translate, className }: SwarmConsensusDagProps) {
  const tr: Translate = translate ?? ((k, p) => t(lang, k, p));
  const c = COPY[lang] ?? COPY.en;
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [filter, setFilter] = useState<SwarmAgentId | 'ALL'>('ALL');

  const duress = duressProp ?? decision?.duress;
  const ctx = contextProp ?? decision?.context;

  const model = useMemo(() => {
    if (!decision || !duress || !ctx) return null;
    const nodes = deriveNodes(decision, duress, ctx, c);
    const edges = deriveEdges(decision, duress, ctx, nodes, c);
    const ethosClaim = decision.swarmTranscript.find((m) => m.from === 'EthosOT')?.claim;
    const disagreements = decision.swarmTranscript
      .filter((m) => m.from === 'AegisArbiter')
      .flatMap((m) => m.evidence.filter((e) => e.startsWith('disagreement:')))
      .map((e) => formatDisagreementText(e.replace(/^disagreement:\s*/, ''), c));
    return {
      nodes,
      edges,
      veto: duress.equityProtected || ethosClaim === 'swarm.ethos.equityVeto',
      silentMotor: decision.arbitrationRule === 'rule.hold.silentMotor',
      mask: ethosClaim === 'swarm.ethos.duressOverridesChronic',
      disagreements,
    };
  }, [decision, duress, ctx, c]);

  const rootClass = ['kt-dag', className].filter(Boolean).join(' ');

  if (!decision || !model || !duress) {
    return (
      <section className={rootClass} aria-labelledby={`${uid}-title`} data-testid="swarm-consensus-dag">
        <header className="kt-dag__head">
          <p className="kt-dag__kicker">{c.kicker}</p>
          <h2 id={`${uid}-title`} className="kt-dag__title">
            {tr('swarm.title')}
          </h2>
        </header>
        <p className="kt-dag__empty">{c.idle}</p>
      </section>
    );
  }

  const toggle = (a: SwarmAgentId) => setFilter((f) => (f === a ? 'ALL' : a));
  const onNodeKey = (e: KeyboardEvent<SVGGElement>, a: SwarmAgentId) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle(a);
    }
  };

  const msgs = filter === 'ALL' ? decision.swarmTranscript : decision.swarmTranscript.filter((m) => m.from === filter || m.to === filter);
  const count = (a: SwarmAgentId) => decision.swarmTranscript.filter((m) => m.from === a || m.to === a).length;
  const toneOfMsg = (m: SwarmMessage): DagTone => model.nodes.find((n) => n.id === m.from)?.tone ?? 'neutral';
  const markerId = (tone: DagTone) => `${uid}-arrow-${tone}`;

  return (
    <section className={rootClass} aria-labelledby={`${uid}-title`} data-filter={filter} data-action={decision.action} data-testid="swarm-consensus-dag">
      <header className="kt-dag__head">
        <div>
          <p className="kt-dag__kicker">{c.kicker}</p>
          <h2 id={`${uid}-title`} className="kt-dag__title">
            {tr('swarm.title')}
          </h2>
          <p className="kt-dag__intro">{tr('swarm.intro')}</p>
        </div>
        <dl className="kt-dag__summary" aria-live="polite">
          <div className="kt-dag__stat">
            <dt>{c.verdict}</dt>
            <dd>
              <span className={`kt-dag__verdict kt-verdict-badge kt-dag__verdict--${ACTION_TONE[decision.action]}`}>
                {tr(`action.${decision.action}`)} <span className="kt-num">HTTP {decision.httpStatus}</span>
              </span>
            </dd>
          </div>
          <div className="kt-dag__stat kt-dag__stat--wide">
            <dt>{c.rule}</dt>
            <dd>{tr(decision.arbitrationRule)}</dd>
          </div>
          <div className="kt-dag__stat">
            <dt>{c.total}</dt>
            <dd className="kt-num">{fmtMs(decision.totalLatencyMs)} ms</dd>
          </div>
          <div className="kt-dag__stat">
            <dt>{c.hash}</dt>
            <dd className="kt-num kt-dag__hash" title={decision.agentConsensusHash}>
              {decision.agentConsensusHash.slice(0, 12)}…
            </dd>
          </div>
        </dl>
      </header>

      <div className="kt-dag__canvas">
        <svg className="kt-dag__svg" viewBox="0 0 980 330" role="group" aria-label={c.graphLabel}>
          <defs>
            {TONES.map((tone) => (
              <marker key={tone} id={markerId(tone)} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto">
                <path d="M0 0 L8 4 L0 8 Z" className={`kt-dag__arrow kt-dag__arrow--${tone}`} />
              </marker>
            ))}
          </defs>

          <g className="kt-dag__edges">
            {model.edges.map((e) => {
              const touches = filter === 'ALL' || e.from === filter || e.to === filter;
              const cls = [
                'kt-dag__edge',
                `kt-dag__edge--${e.tone}`,
                e.critical ? 'kt-dag__edge--critical' : '',
                e.dashed ? 'kt-dag__edge--dashed' : '',
                e.active ? '' : 'kt-dag__edge--idle',
                touches ? '' : 'kt-dag__edge--dim',
              ]
                .filter(Boolean)
                .join(' ');
              const labelW = Math.round(estimateTextPx(e.label, 6.4, 10.6) + 16);
              return (
                <g key={e.id} className={cls} data-edge={e.id}>
                  <path d={e.d} className="kt-dag__edge-line" markerEnd={`url(#${markerId(e.tone)})`} />
                  {e.active && !e.dashed && <path d={e.d} className="kt-dag__edge-flow" />}
                  <rect x={e.lx - labelW / 2} y={e.ly - 10} width={labelW} height={18} rx={9} className="kt-dag__edge-chip" />
                  <text x={e.lx} y={e.ly + 3} textAnchor="middle" className="kt-dag__edge-label">
                    {e.label}
                  </text>
                </g>
              );
            })}
          </g>

          <g className="kt-dag__nodes">
            {model.nodes.map((n) => {
              const [cx, cy] = CENTERS[n.id];
              const x = cx - NODE_W / 2;
              const y = cy - NODE_H / 2;
              const selected = filter === n.id;
              const dim = filter !== 'ALL' && !selected;
              const meterW = 150;
              return (
                <g
                  key={n.id}
                  className={['kt-dag__node', `kt-dag__node--${n.tone}`, selected ? 'kt-dag__node--selected' : '', dim ? 'kt-dag__node--dim' : '', n.active ? '' : 'kt-dag__node--idle']
                    .filter(Boolean)
                    .join(' ')}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selected}
                  aria-label={`${n.id}: ${n.status}, ${fmtMs(n.latencyMs)} ms, ${c.conf} ${n.confidence.toFixed(2)}`}
                  onClick={() => toggle(n.id)}
                  onKeyDown={(e) => onNodeKey(e, n.id)}
                >
                  <rect x={x} y={y} width={NODE_W} height={NODE_H} rx={10} className="kt-dag__node-card" />
                  <rect x={x} y={y + 12} width={3} height={NODE_H - 24} rx={1.5} className="kt-dag__node-rail" />
                  <text x={x + 16} y={y + 24} className="kt-dag__node-name">
                    {tr(`swarm.agent.${n.id}`)}
                  </text>
                  <text x={x + NODE_W - 14} y={y + 24} textAnchor="end" className="kt-dag__node-ms">
                    {fmtMs(n.latencyMs)} ms
                  </text>
                  <text x={x + 16} y={y + 42} className="kt-dag__node-role">
                    {c.role[n.id]}
                  </text>
                  <rect x={x + 16} y={y + 51} width={pillWidth(n.status)} height={20} rx={10} className="kt-dag__pill" />
                  <circle cx={x + 26} cy={y + 61} r={3} className="kt-dag__pill-dot" />
                  <text x={x + 34} y={y + 65} className="kt-dag__pill-text">
                    {n.status}
                  </text>
                  <rect x={x + 16} y={y + 80} width={meterW} height={4} rx={2} className="kt-dag__meter-track" />
                  <rect x={x + 16} y={y + 80} width={Math.max(2, meterW * Math.min(1, Math.max(0, n.confidence)))} height={4} rx={2} className="kt-dag__meter-fill" />
                  <text x={x + NODE_W - 14} y={y + 86} textAnchor="end" className="kt-dag__node-conf">
                    {n.confidence.toFixed(2)}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {(model.veto || model.silentMotor || model.mask) && (
        <div className="kt-dag__callouts">
          {model.veto && (
            <aside className="kt-dag__callout kt-dag__callout--teal">
              <Scale className="kt-dag__callout-icon" aria-hidden="true" />
              <div className="kt-dag__callout-body">
                <h3 className="kt-dag__callout-title">{c.vetoTitle}</h3>
                <p>{c.vetoBody(fmtP(duress.legacyPopulationProbability), fmtP(duress.duressProbability))}</p>
                <svg className="kt-dag__compare" viewBox="0 0 420 52" role="img" aria-label={`${c.legacyBar} ${fmtP(duress.legacyPopulationProbability)}; ${c.personalBar} ${fmtP(duress.duressProbability)}`}>
                  <text x="0" y="14" className="kt-dag__compare-label">
                    {c.legacyBar}
                  </text>
                  <rect x="148" y="5" width="222" height="10" rx="5" className="kt-dag__compare-track" />
                  <rect x="148" y="5" width={Math.max(3, 222 * duress.legacyPopulationProbability)} height="10" rx="5" className="kt-dag__compare-fill kt-dag__compare-fill--legacy" />
                  <text x="420" y="14" textAnchor="end" className="kt-dag__compare-value">
                    {fmtP(duress.legacyPopulationProbability)}
                  </text>
                  <text x="0" y="42" className="kt-dag__compare-label">
                    {c.personalBar}
                  </text>
                  <rect x="148" y="33" width="222" height="10" rx="5" className="kt-dag__compare-track" />
                  <rect x="148" y="33" width={Math.max(3, 222 * duress.duressProbability)} height="10" rx="5" className="kt-dag__compare-fill kt-dag__compare-fill--personal" />
                  <text x="420" y="42" textAnchor="end" className="kt-dag__compare-value">
                    {fmtP(duress.duressProbability)}
                  </text>
                </svg>
              </div>
            </aside>
          )}
          {model.silentMotor && (
            <aside className="kt-dag__callout kt-dag__callout--vermilion">
              <GitFork className="kt-dag__callout-icon" aria-hidden="true" />
              <div className="kt-dag__callout-body">
                <h3 className="kt-dag__callout-title">{c.silentTitle}</h3>
                <p>{c.silentBody(fmtP(duress.duressProbability))}</p>
              </div>
            </aside>
          )}
          {model.mask && (
            <aside className="kt-dag__callout kt-dag__callout--amber">
              <ShieldAlert className="kt-dag__callout-icon" aria-hidden="true" />
              <div className="kt-dag__callout-body">
                <h3 className="kt-dag__callout-title">{c.maskTitle}</h3>
                <p>{c.maskBody(fmtP(duress.duressProbability))}</p>
              </div>
            </aside>
          )}
          {model.disagreements.length > 0 && (
            <div className="kt-dag__disagreements">
              <h3 className="kt-dag__disagreements-title">{c.disagreements}</h3>
              <ul>
                {model.disagreements.map((d) => (
                  <li key={d} className="kt-num">
                    {d}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="kt-bus">
        <div className="kt-bus__head">
          <div>
            <h3 className="kt-bus__title">{c.busTitle}</h3>
            <p className="kt-bus__intro">{c.busIntro}</p>
          </div>
          <div className="kt-bus__filters" role="toolbar" aria-label={c.busTitle}>
            <button type="button" className="kt-bus__filter" aria-pressed={filter === 'ALL'} onClick={() => setFilter('ALL')}>
              {c.all} <span className="kt-num kt-bus__count">{decision.swarmTranscript.length}</span>
            </button>
            {AGENTS.map((a) => (
              <button key={a} type="button" className="kt-bus__filter" aria-pressed={filter === a} onClick={() => toggle(a)}>
                {tr(`swarm.agent.${a}`)} <span className="kt-num kt-bus__count">{count(a)}</span>
              </button>
            ))}
          </div>
        </div>

        {msgs.length === 0 ? (
          <p className="kt-bus__empty">{c.noMessages}</p>
        ) : (
          <ol className="kt-bus__list">
            {msgs.map((m) => (
              <li key={m.id} className={`kt-bus__msg kt-bus__msg--${toneOfMsg(m)}`}>
                <div className="kt-bus__meta">
                  <span className="kt-num kt-bus__seq">#{m.seq}</span>
                  <span className="kt-bus__route">
                    <strong>{tr(`swarm.agent.${m.from}`)}</strong>
                    <span aria-hidden="true"> → </span>
                    <span className="kt-visually-hidden">{c.toArrow}</span>
                    {m.to === 'ALL' ? tr('swarm.to.ALL') : tr(`swarm.agent.${m.to}`)}
                  </span>
                  <span className={`kt-bus__phase kt-bus__phase--${m.phase.toLowerCase()}`}>{tr(`swarm.phase.${m.phase}`)}</span>
                  <span className="kt-num kt-bus__lat">{fmtMs(m.latencyMs)} ms</span>
                  <span className="kt-num kt-bus__conf">
                    {c.conf} {m.confidence.toFixed(2)}
                  </span>
                </div>
                <p className="kt-bus__claim">{tr(m.claim, fmtParams(m.claimParams))}</p>
                {m.verdictShift && (
                  <p className="kt-bus__shift">
                    <ShieldCheck className="kt-bus__shift-icon" aria-hidden="true" />
                    {tr('swarm.verdictShift')}: <code className="kt-num">{formatVerdictShift(m.verdictShift, tr)}</code>
                  </p>
                )}
                {m.evidence.length > 0 && (
                  <ul className="kt-bus__evidence" aria-label={tr('swarm.evidence')}>
                    {m.evidence.map((ev, i) => (
                      <li key={`${m.id}-${i}`} className={ev.startsWith('disagreement:') ? 'kt-bus__chip kt-bus__chip--flag' : 'kt-bus__chip'}>
                        <code>{formatEvidenceChip(ev, c, tr)}</code>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="kt-dag__well">
        <dl className="kt-dag__telemetry">
          <div>
            <dt>{c.telAgents}</dt>
            <dd className="kt-num">4</dd>
          </div>
          <div>
            <dt>{c.telMessages}</dt>
            <dd className="kt-num">{decision.swarmTranscript.length}</dd>
          </div>
          <div>
            <dt>{c.telConsensus}</dt>
            <dd className="kt-num">{decision.totalLatencyMs.toFixed(2)} ms</dd>
          </div>
          <div>
            <dt>{c.telEquity}</dt>
            <dd className={decision.equityOverrideApplied ? 'kt-dag__tel-on' : undefined}>{decision.equityOverrideApplied ? c.telActive : c.telStandby}</dd>
          </div>
          {typeof transferRisk === 'number' && (
            <div>
              <dt>{c.telTransfer}</dt>
              <dd className="kt-num">{transferRisk.toFixed(2)}</dd>
            </div>
          )}
          <div>
            <dt>{c.hash}</dt>
            <dd className="kt-num" title={decision.agentConsensusHash}>
              {decision.agentConsensusHash.slice(0, 16)}…
            </dd>
          </div>
        </dl>
        <p className="kt-dag__note">{c.archNote}</p>
      </div>
    </section>
  );
}

export default SwarmConsensusDag;
