/**
 * LexGuard lexicon engine — bilingual (English + Traditional Chinese / Hong
 * Kong Cantonese) social-engineering detector, hardened against the
 * obfuscations scam scripts use to slip past keyword filters.
 *
 * Normalisation: NFKC → strip zero-width / soft-hyphen / bidi controls →
 * lowercase → Cyrillic & Greek homoglyph folding → leetspeak folding inside
 * alphanumeric tokens → collapse spaced-out letters ("O T P", "a.n.y.d.e.s.k")
 * → remove spacers between CJK characters ("安 全 戶 口", "安.全.戶.口").
 *
 * Scoring: per-vector activation (0..1) from weighted cues, importance-weighted
 * sum, multi-vector combination bonus, and a single-weak-cue noise floor so
 * everyday messages score exactly 0.
 */
import type { MatchedSpan, ScamContextAnalysis, ScamVector, ScamVectorScores } from '../types/kinetrust';

export const SCAM_VECTORS: ScamVector[] = ['urgency', 'secrecy', 'authority', 'remoteAccess', 'credentialHarvest', 'deepfakeCrisis'];

/** Contribution of a fully-activated vector to the 0..100 score. */
export const VECTOR_IMPORTANCE: Record<ScamVector, number> = {
  urgency: 14,
  secrecy: 18,
  authority: 16,
  remoteAccess: 22,
  credentialHarvest: 20,
  deepfakeCrisis: 20,
};

interface Cue {
  re: RegExp;
  weight: number;
}

const cue = (pattern: string, weight: number): Cue => ({ re: new RegExp(pattern, 'giu'), weight });

/** Patterns run on normalised text (lowercase, folded, de-obfuscated). */
export const LEXICON: Record<ScamVector, Cue[]> = {
  urgency: [
    cue('\\burgent(ly)?\\b', 0.45),
    cue('\\bimmediately\\b', 0.5),
    cue('\\bright now\\b', 0.45),
    cue('\\bact now\\b', 0.6),
    cue('\\bhurry\\b', 0.4),
    cue('\\basap\\b', 0.35),
    cue('\\bwithin (\\d+|thirty|ten|fifteen) (minutes|mins|hours)\\b', 0.55),
    cue('\\bfinal (warning|notice)\\b', 0.55),
    cue('\\b(will be|is being|has been) (frozen|suspended|closed|blocked)\\b', 0.6),
    cue('\\bbefore it\'?s too late\\b', 0.5),
    cue('即刻', 0.5),
    cue('馬上', 0.45),
    cue('立即', 0.5),
    cue('盡快', 0.4),
    cue('限時', 0.45),
    cue('今日之內', 0.5),
    cue('(將會|將|會)被?凍結', 0.6),
    cue('立刻|趕緊|緊急', 0.4),
    cue('凍結', 0.4),
    cue('好急', 0.45),
    cue('冇時間', 0.45),
    cue('唔係就|否則', 0.35),
    // Japanese urgency
    cue('今すぐ|至急|急いで|大至急|時間がない', 0.5),
    cue('凍結(され|します|になり|されます)', 0.6),
    cue('すぐに(振込|送金|手続き|対応)', 0.5),
    // Spanish urgency
    cue('\\burgente(mente)?\\b', 0.45),
    cue('\\binmediatamente\\b|\\bahora mismo\\b|\\bsin demora\\b', 0.5),
    cue('\\bdate prisa\\b|\\brapido\\b', 0.4),
    cue('\\ben (\\d+|diez|quince|treinta) minutos\\b', 0.55),
    cue('\\b(sera|esta|va a ser) (bloqueada|congelada|suspendida)\\b', 0.6),
  ],
  secrecy: [
    cue('\\b(don\'?t|do not|never) (tell|call|inform|contact) (your |the |any )?(bank|branch|family|son|daughter|mum|mom|dad|husband|wife|police|anyone|staff|teller|children|kids)\\b', 0.85),
    cue('\\bkeep (this|it) (secret|confidential|between us)\\b', 0.8),
    cue('\\b(strictly )?confidential (investigation|case|operation)\\b', 0.6),
    cue('\\b(bank|branch) staff (may be|are|is) (involved|corrupt|in on it)\\b', 0.9),
    cue('\\bdon\'?t hang up\\b|\\bstay on the line\\b', 0.55),
    cue('\\bnobody (can|must) know\\b', 0.7),
    cue('唔好(話|講|通知|話俾|話畀|同)[^。！!？?]{0,8}(知|銀行|職員|家人|屋企人|家裡人|阿媽|媽咪|阿爸|仔|女|警察|任何人)', 0.85),
    cue('千祈唔好', 0.6),
    cue('(不要|千萬不要|別)(告訴|通知|跟|同)[^。！!？?]{0,8}(銀行|家人|家裡人|屋企人|任何人|警察|職員|子女|兒子|女兒)', 0.85),
    cue('保密', 0.6),
    cue('秘密調查', 0.75),
    cue('唔好收線|唔好掛線', 0.55),
    cue('職員(可能)?(有份|參與|涉及)', 0.85),
    // Japanese secrecy
    cue('(家族|誰|銀行|警察|窓口|子供|息子|娘)には?(言わないで|黙って|内緒|秘密|知らせないで|話さないで)', 0.85),
    cue('内緒にして|秘密にして|口外しないで', 0.7),
    cue('極秘(捜査|調査)', 0.75),
    cue('電話を切らないで', 0.55),
    // Spanish secrecy
    cue('\\bno (le )?(digas|cuentes|llames|avises) a (nadie|tu familia|la familia|el banco|la policia|tu hijo|tu hija|tu madre|tu padre)\\b', 0.85),
    cue('\\bmanten(lo| esto) en secreto\\b|\\bentre nosotros\\b', 0.8),
    cue('\\bno cuelgues\\b|\\bquedate en la linea\\b', 0.55),
    cue('\\binvestigacion confidencial\\b', 0.65),
  ],
  authority: [
    cue('\\bpolice\\b', 0.45),
    cue('\\b(hkma|monetary authority)\\b', 0.6),
    cue('\\b(customs|immigration department)\\b', 0.45),
    cue('\\bfraud (department|team|unit)\\b', 0.55),
    cue('\\b(bank )?security (team|department|centre|center)\\b', 0.5),
    cue('\\b(arrest )?warrant\\b', 0.6),
    cue('\\bmoney laundering\\b', 0.6),
    cue('\\b(inland revenue|tax bureau)\\b', 0.45),
    cue('\\bsafe(ty)? account\\b', 0.9),
    cue('\\bsecure (holding )?account\\b', 0.7),
    cue('\\bcourt (order|summons)\\b', 0.55),
    cue('警察|警方|警署|公安', 0.45),
    cue('金管局', 0.6),
    cue('海關|入境處', 0.45),
    cue('(銀行)?保安部', 0.5),
    cue('通緝|拘捕令?', 0.6),
    cue('洗黑錢', 0.65),
    cue('稅務局', 0.45),
    cue('安全戶口|安全帳戶|安全賬戶|監管帳戶|監管戶口', 0.9),
    cue('法院|傳票', 0.5),
    // Japanese authority
    cue('金融庁|税務署|検察|裁判所|警察署', 0.55),
    cue('(銀行)?セキュリティ(部門|センター|担当)', 0.55),
    cue('逮捕状|マネーロンダリング|資金洗浄', 0.65),
    cue('安全(な)?口座|保護口座', 0.9),
    // Spanish authority
    cue('\\b(policia|fiscalia|hacienda|autoridad monetaria)\\b', 0.5),
    cue('\\bdepartamento de (fraude|seguridad)\\b|\\bequipo de seguridad\\b', 0.55),
    cue('\\borden de (arresto|detencion)\\b|\\blavado de dinero\\b', 0.65),
    cue('\\bcuenta segura\\b|\\bcuenta protegida\\b', 0.9),
  ],
  remoteAccess: [
    cue('\\b(any[\\s-]?desk|team[\\s-]?viewer|rust[\\s-]?desk|quick[\\s-]?support|ultra[\\s-]?viewer|air[\\s-]?droid)\\b', 0.9),
    cue('\\bscreen ?shar(e|ing)\\b', 0.7),
    cue('\\bremote (access|support|desktop|control|assistance)\\b', 0.75),
    cue('\\b(install|download) (this|the|our|an?) (app|apk|software|program)\\b', 0.55),
    cue('\\.apk\\b|\\bapk file\\b', 0.6),
    cue('遙距(協助|控制|操控)?|遠程(協助|控制|操控)?', 0.75),
    cue('(屏幕|螢幕|畫面)(分享|共享)|共享(屏幕|螢幕|畫面)', 0.7),
    cue('(下載|安裝)[^。！!？?]{0,8}(app|程式|應用程式|軟件|apk)', 0.55),
    // Japanese remote access
    cue('画面共有', 0.75),
    cue('遠隔(操作|サポート|支援|アクセス)', 0.8),
    cue('(アプリ|ソフト)を(インストール|ダウンロード)', 0.6),
    // Spanish remote access
    cue('\\bcompartir (la |tu )?pantalla\\b', 0.75),
    cue('\\b(acceso|control|soporte) remoto\\b', 0.8),
    cue('\\b(instala|descarga) (esta |la |un )?(app|aplicacion|programa)\\b', 0.6),
  ],
  credentialHarvest: [
    cue('\\botp\\b', 0.75),
    cue('\\bone[- ]?time (pass)?(code|password|pin)\\b', 0.75),
    cue('\\b(verification|security|sms|authentication) code\\b', 0.65),
    cue('\\b(read|tell|give|send) me (the |your )?(code|pin|password|otp)\\b', 0.85),
    cue('\\b(card number|cvv|cvc|expiry date)\\b', 0.6),
    cue('\\b(pin|password|passcode)\\b', 0.4),
    cue('驗證碼|認證碼|一次性(密碼|驗證碼)?', 0.75),
    cue('密碼', 0.45),
    cue('(讀|講|話|send)(俾|畀|給)我(聽|知)?', 0.55),
    cue('(告訴|發給|發俾)我', 0.5),
    cue('(提款卡|信用卡)號碼|卡號|安全碼', 0.6),
    // Japanese credentials
    cue('ワンタイムパスワード|認証コード|確認コード|セキュリティコード', 0.75),
    cue('暗証番号|パスワード', 0.5),
    cue('(コード|番号|パスワード)を?(教えて|伝えて|読み上げて|送って)', 0.75),
    // Spanish credentials
    cue('\\bcodigo (de verificacion|de seguridad|sms|unico)\\b', 0.75),
    cue('\\b(dime|leeme|enviame|dame|pasame) (el |tu )?(codigo|clave|pin|otp|contrasena)\\b', 0.85),
    cue('\\b(contrasena|clave de acceso|clave bancaria)\\b', 0.5),
  ],
  deepfakeCrisis: [
    cue('\\b(grandma|grandpa|granny|nana|grandmother|grandfather)\\b', 0.3),
    cue('\\bit\'?s me\\b', 0.35),
    cue('\\bi\'?m in (big )?trouble\\b', 0.6),
    cue('\\b(car )?accident\\b', 0.4),
    cue('\\b(bail|bail money)\\b', 0.65),
    cue('\\b(kidnapped|kidnap|ransom)\\b', 0.75),
    cue('\\b(i was|i\'?ve been|got) arrested\\b', 0.6),
    cue('\\b(lost|broke) my phone\\b|\\bnew number\\b', 0.5),
    cue('\\bhospital (bill|fee|deposit)\\b', 0.5),
    cue('\\bplease help me\\b|\\bhelp me please\\b', 0.35),
    cue('嫲嫲|婆婆|爺爺|公公|阿嫲|阿婆|阿爺|外婆|奶奶', 0.3),
    cue('係我(呀|啊|嚟)', 0.4),
    cue('出咗事|出左事', 0.6),
    cue('車禍|撞(咗|左|到)?車|撞(咗|左)人', 0.45),
    cue('保釋(金)?', 0.65),
    cue('綁架|贖金', 0.75),
    cue('被捕|俾差人捉', 0.6),
    cue('換咗電話|新號碼|新電話', 0.5),
    cue('救我|幫幫我', 0.4),
    cue('醫藥費|手術費|按金', 0.4),
    // Japanese crisis
    cue('おばあちゃん|おじいちゃん|お母さん|お父さん', 0.3),
    cue('オレだけど|俺だよ|俺だけど|私だよ', 0.45),
    cue('事故(を起こした|にあった)|交通事故', 0.55),
    cue('示談金|保釈金|身代金', 0.7),
    cue('逮捕された|携帯(をなくした|が変わった|を落とした)', 0.6),
    cue('助けて(ください|くれ)?', 0.4),
    // Spanish crisis
    cue('\\b(abuela|abuelo|abuelita|abuelito)\\b', 0.3),
    cue('\\bsoy yo\\b', 0.35),
    cue('\\bestoy en (problemas|apuros)\\b', 0.6),
    cue('\\baccidente( de coche| de auto)?\\b', 0.45),
    cue('\\bfianza\\b|\\bsecuestr(o|ado|ada)\\b|\\brescate\\b', 0.7),
    cue('\\bme (arrestaron|detuvieron)\\b', 0.6),
    cue('\\b(perdi|rompi) mi (telefono|celular|movil)\\b|\\bnuevo numero\\b', 0.5),
    cue('\\bayudame( por favor)?\\b', 0.4),
  ],
};

/** Phrases that turn a credential cue into a legitimate warning. */
// Negation must GOVERN an ask/share verb in the same clause ("we will never ask for your OTP");
// secrecy phrases like "Don't tell your family, read me your OTP" or "千祈唔好話俾人知快啲讀驗證碼俾我"
// must NEVER suppress credentialHarvest.
const NEGATION_EN =
  /\b(never|not|won'?t|will not|do not|don'?t|no one (should|will))\s+(ever\s+)?(ask|share|give|disclose|send|request|reveal)\b(?![^.!?;,\n]*\b(and|then|just|read|give me|send me)\b)[^.!?;,\n]{0,36}$/iu;
const NEGATION_ZH =
  /(絕不會|絕對不會|不會|唔會|切勿|永不|千萬不要|請勿)(要求|索取|問你|透露|提供|分享)[^。！!？?，,；;讀講給俾]{0,10}$/u;
const NEGATION_JA = /^[^。！!？?、]{0,18}(絶対に|決して)?(聞きません|求めません|尋ねません|教えないで|入力しないで)/u;
const NEGATION_ES =
  /\b(nunca|jamas|no)\s+(te\s+)?(pedira|pediremos|preguntaremos|compartas|des|envies)\b(?![^.!?;,\n]*\b(y|luego|dime|leeme)\b)[^.!?;,\n]{0,36}$/iu;

// Format chars (Cf: zero-width, bidi/RLO U+202E, soft hyphen, TAG block), combining marks
// (Mn/Me EXCEPT Japanese voiced/semi-voiced marks U+3099/U+309A so kana like パスワード stay intact),
// and invisible fillers (Hangul, braille blank).
const INVISIBLES = /[\p{Cf}\p{Me}\u3164\uFFA0\u115F\u1160\u2800\u180E]|(?!\u3099|\u309A)\p{Mn}/gu;

/** Minimal Simplified → Traditional map covering the lexicon's key characters. */
const SIMPLIFIED_TO_TRADITIONAL: Record<string, string> = {
  转: '轉', 账: '賬', 户: '戶', 验: '驗', 证: '證', 码: '碼', 诉: '訴', 银: '銀', 冻: '凍', 结: '結', 远: '遠', 协: '協',
  载: '載', 装: '裝', 马: '馬', 尽: '盡', 时: '時', 间: '間', 万: '萬', 别: '別', 职: '職', 员: '員', 监: '監', 管: '管',
  黑: '黑', 钱: '錢', 洗: '洗', 关: '關', 务: '務', 税: '稅', 缉: '緝', 传: '傳', 票: '票', 祸: '禍', 车: '車', 释: '釋',
  绑: '綁', 赎: '贖', 号: '號', 电: '電', 话: '話', 帮: '幫', 医: '醫', 药: '藥', 术: '術', 费: '費', 读: '讀', 给: '給',
  听: '聽', 卡: '卡', 屏: '屏', 幕: '幕', 软: '軟', 件: '件', 应: '應', 用: '用', 程: '程', 让: '讓', 认: '認', 达: '達',
  紧: '緊', 急: '急', 该: '該', 们: '們', 这: '這', 个: '個', 会: '會', 将: '將', 被: '被', 处: '處', 调: '調', 查: '查',
  说: '說', 骗: '騙', 诈: '詐', 里: '裡', 妈: '媽', 儿: '兒', 孙: '孫', 讲: '講',
};

const HOMOGLYPHS: Record<string, string> = {
  а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', х: 'x', у: 'y', і: 'i', ј: 'j', ѕ: 's', к: 'k', м: 'm', т: 't', в: 'b', н: 'h',
  α: 'a', ο: 'o', ε: 'e', ρ: 'p', τ: 't', ν: 'v', κ: 'k', ι: 'i',
};
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' };
const CJK = '\\u3400-\\u4dbf\\u4e00-\\u9fff\\uf900-\\ufaff';

export function normalizeAdversarialText(input: string): string {
  let s = (typeof input === 'string' ? input : '').normalize('NFKD').replace(INVISIBLES, '').normalize('NFKC').toLowerCase();
  // Typographic apostrophes/quotes → ASCII so "don’t tell" matches like "don't tell".
  s = s.replace(/[\u2018\u2019\u201A\u201B\u02BC\u2032\uFF07\u0060\u00B4]/g, "'").replace(/[\u201C\u201D\u201E\u2033\uFF02]/g, '"');
  s = s.replace(/[\u4e00-\u9fff]/g, (ch) => SIMPLIFIED_TO_TRADITIONAL[ch] ?? ch);
  s = s.replace(/[\u0400-\u04ff\u0370-\u03ff]/g, (ch) => HOMOGLYPHS[ch] ?? ch);
  // Collapse spaced-out single characters: "o t p", "a.n.y.d.e.s.k", "0 T P" (needs ≥ 1 letter).
  s = s.replace(/\b[a-z0-9](?:[\s.\-_*·•]+[a-z0-9]\b){2,}/g, (m) => (/[a-z]/.test(m) ? m.replace(/[\s.\-_*·•]+/g, '') : m));
  // Leetspeak only inside tokens that mix letters with digits/symbols; currency amounts
  // ("hk$12", "us$400") and quantities with units ("30mins", "4bd") stay intact.
  s = s.replace(/[a-z0-9@$]+/g, (tok) =>
    /[a-z]/.test(tok) && /[0-9@$]/.test(tok) && !/^[a-z]{0,3}\$\d+$/.test(tok) && !/^\d+(mins?|minutes?|hrs?|hours?|bd|pm|am|k|m|km|kg|s|th|st|nd|rd)$/.test(tok)
      ? tok.replace(/[0-9@$]/g, (c) => LEET[c] ?? c)
      : tok,
  );
  // Remove spacers between CJK / Kana characters (includes Katakana middle dot U+30FB)
  const cjkGap = new RegExp(`([${CJK}])[\\s.\\-_*·•・]+(?=[${CJK}])`, 'gu');
  s = s.replace(cjkGap, '$1');
  s = s.replace(cjkGap, '$1');
  // Single CJK characters chained by punctuation spacers ("安/全/戶/口", "安，全，戶，口", "安・全・戶・口").
  // Requires ≥ 3 one-character segments so ordinary clauses keep their commas.
  const SEP = '[/|,，、~＿;；:：+・]';
  const cjkChain = new RegExp(`[${CJK}](?:${SEP}[${CJK}]){2,}(?![${CJK}])`, 'gu');
  s = s.replace(cjkChain, (m) => m.replace(new RegExp(SEP, 'gu'), ''));
  return s.replace(/\s+/g, ' ').trim();
}

export function detectLanguage(text: string): 'en' | 'zh-HK' | 'mixed' {
  const cjk = (text.match(new RegExp(`[${CJK}]`, 'gu')) ?? []).length;
  const latinWords = (text.match(/[a-z]{2,}/gi) ?? []).length;
  if (cjk === 0) return 'en';
  if (latinWords >= 3) return 'mixed';
  return 'zh-HK';
}

/** Multi-vector scam scripts; only evaluated once the noise floor has been passed. */
export const SCRIPT_TEMPLATES: Array<{ id: string; bonus: number; test: (v: ScamVectorScores) => boolean }> = [
  { id: 'safe_account_impersonation', bonus: 15, test: (v) => v.authority >= 0.6 && v.secrecy >= 0.5 },
  { id: 'family_emergency', bonus: 12, test: (v) => v.deepfakeCrisis >= 0.6 && (v.secrecy >= 0.5 || v.urgency >= 0.5) },
  { id: 'remote_takeover', bonus: 15, test: (v) => v.remoteAccess >= 0.5 && (v.credentialHarvest >= 0.5 || v.authority >= 0.5) },
];

function emptyVectors(): ScamVectorScores {
  return { urgency: 0, secrecy: 0, authority: 0, remoteAccess: 0, credentialHarvest: 0, deepfakeCrisis: 0 };
}

export function analyzeScamContext(transcript: string): ScamContextAnalysis {
  const normalizedText = normalizeAdversarialText(transcript ?? '');
  const language = detectLanguage(normalizedText);
  if (!normalizedText) {
    return { contextRiskScore: 0, vectors: emptyVectors(), matchedSpans: [], matchedTemplates: [], language, summary: 'silent', normalizedText };
  }
  const raw = emptyVectors();
  const spans: MatchedSpan[] = [];
  for (const vector of SCAM_VECTORS) {
    for (const c of LEXICON[vector]) {
      c.re.lastIndex = 0;
      let m: RegExpExecArray | null;
      let hitThisCue = false;
      while ((m = c.re.exec(normalizedText)) !== null) {
        if (m[0].length === 0) {
          c.re.lastIndex++;
          continue;
        }
        if (vector === 'credentialHarvest') {
          const before = normalizedText.slice(Math.max(0, m.index - 45), m.index);
          const after = normalizedText.slice(m.index + m[0].length, m.index + m[0].length + 28);
          if (
            NEGATION_EN.test(before) ||
            NEGATION_ZH.test(before) ||
            NEGATION_ES.test(before) ||
            NEGATION_JA.test(after)
          ) {
            continue;
          }
        }
        if (!hitThisCue) {
          raw[vector] += c.weight;
          hitThisCue = true;
        }
        if (!spans.some((s) => s.text === m![0] && s.vector === vector)) spans.push({ text: m[0], vector, weight: c.weight });
      }
    }
  }
  const vectors = emptyVectors();
  for (const v of SCAM_VECTORS) vectors[v] = Math.round(Math.min(1, raw[v]) * 1000) / 1000;
  const active = SCAM_VECTORS.filter((v) => vectors[v] > 0);
  const strongest = Math.max(0, ...SCAM_VECTORS.map((v) => vectors[v]));

  let score = 0;
  const matchedTemplates: string[] = [];
  // Noise floor: one weak cue in one vector ("grandma's birthday", "pay asap") is not a scam.
  if (active.length >= 2 || strongest >= 0.6) {
    const base = SCAM_VECTORS.reduce((s, v) => s + VECTOR_IMPORTANCE[v] * vectors[v], 0);
    const combo = active.length >= 4 ? 1.6 : active.length === 3 ? 1.4 : active.length === 2 ? 1.15 : 1;
    // Known modus-operandi templates (HK Police / HKMA anti-deception advisories).
    let bonus = 0;
    for (const tpl of SCRIPT_TEMPLATES) {
      if (tpl.test(vectors)) {
        matchedTemplates.push(tpl.id);
        bonus += tpl.bonus;
      }
    }
    score = Math.min(100, Math.round(base * combo + bonus));
  }
  const summary = score === 0 ? 'benign' : score < 35 ? 'low' : score < 65 ? 'elevated' : 'high';
  spans.sort((a, b) => b.weight - a.weight);
  return { contextRiskScore: score, vectors, matchedSpans: spans, matchedTemplates, language, summary, normalizedText };
}
