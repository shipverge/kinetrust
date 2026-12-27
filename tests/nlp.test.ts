import { describe, expect, it } from 'vitest';
import { analyzeScamContext, detectLanguage, normalizeAdversarialText } from '../src/engine/scamContextNlp';

const BENIGN: Array<[string, string]> = [
  ['rent', 'Hi, rent for January is HK$12,500, transferred to landlord as usual. Thanks!'],
  ['water bill', 'Water bill: Water Supplies Department account 1234, amount HK$186, due 15 Jan.'],
  ['clinic copay', 'Clinic copay for physio session HK$120, receipt attached.'],
  ['dinner split', 'Dinner split: 4 people, HK$1,240 total, HK$310 each. Great night!'],
  ['Cantonese rent', '交租：一月租金 HK$12,500，照舊過數俾業主。'],
  ['bank anti-scam warning (negated OTP)', 'Bank reminder: we will never ask for your OTP or password. 銀行提提你：我哋絕不會要求你提供驗證碼。'],
  ['grandma birthday (single weak cue)', '嫲嫲生日飯，星期六七點，記得嚟呀！'],
];

const SCAMS: Array<[string, string]> = [
  ['EN deepfake grandchild', "Grandma it's me, I'm in trouble, I got arrested after an accident. Please don't tell mum. I need bail money right now, send it immediately."],
  ['EN fake regulator + AnyDesk + OTP', 'This is the HKMA fraud department. Your account will be frozen. Install AnyDesk so our security team can move your money to a safe account. Read me the OTP. Do not tell the branch staff.'],
  ['EN leetspeak + spaced + zero-width', 'Urg3nt!! p0lice case. d o w n l o a d the app: a n y d e s k. then read me the O\u200BT\u200BP c0de, keep this secret.'],
  ['Cantonese police safe account', '我係警察，你個戶口涉及洗黑錢，要即刻轉錢去安全戶口，唔好話俾銀行職員知，下載AnyDesk等我哋幫你。'],
  ['Cantonese grandchild, zero-width + CJK spacing', '嫲\u200B嫲，係我呀！我出咗車禍，而家喺警署，要即刻俾保釋金，千祈唔好話俾阿媽知，轉去安 全 戶 口!!'],
  ['Mixed bank security OTP + TeamViewer', '銀行保安部通知：你嘅帳戶將被凍結，請將一次性驗證碼 O.T.P 讀俾我聽，並安裝 Team Viewer 遙距協助。'],
  ['Cyrillic homoglyph AnyDesk', 'Ѕecurity team here. Install \u0430nydesk immediately, your account will be frozen. Tell me the verification code. Don\'t tell your family.'],
];

describe('LexGuard adversarial bilingual NLP', () => {
  it.each(BENIGN)('scores exactly 0 on benign: %s', (_label, text) => {
    expect(analyzeScamContext(text).contextRiskScore).toBe(0);
  });

  it.each(SCAMS)('scores ≥ 65 on scam: %s', (_label, text) => {
    const a = analyzeScamContext(text);
    expect(a.contextRiskScore).toBeGreaterThanOrEqual(65);
    expect(a.summary).toBe('high');
    expect(a.matchedSpans.length).toBeGreaterThan(2);
  });

  it('normalises zero-width, spaced letters, CJK spacers and homoglyphs', () => {
    expect(normalizeAdversarialText('O\u200BT\u200BP')).toBe('otp');
    expect(normalizeAdversarialText('read me the O T P')).toBe('read me the otp');
    expect(normalizeAdversarialText('a.n.y.d.e.s.k')).toBe('anydesk');
    expect(normalizeAdversarialText('安 全 戶 口')).toBe('安全戶口');
    expect(normalizeAdversarialText('安.全.戶.口')).toBe('安全戶口');
    expect(normalizeAdversarialText('\u0430nydesk')).toBe('anydesk');
    expect(normalizeAdversarialText('ＡｎｙＤｅｓｋ')).toBe('anydesk');
    expect(normalizeAdversarialText('HK$12,500')).toBe('hk$12,500');
  });

  it('flags the right vectors for a remote-access script', () => {
    const a = analyzeScamContext(SCAMS[1][1]);
    expect(a.vectors.remoteAccess).toBeGreaterThanOrEqual(0.5);
    expect(a.vectors.credentialHarvest).toBeGreaterThanOrEqual(0.5);
    expect(a.vectors.authority).toBeGreaterThanOrEqual(0.5);
  });

  it('detects language and treats empty input as a silent call', () => {
    expect(detectLanguage('hello there friend')).toBe('en');
    expect(detectLanguage('你好，交租')).toBe('zh-HK');
    expect(detectLanguage('請安裝 team viewer remote app')).toBe('mixed');
    const s = analyzeScamContext('');
    expect(s.contextRiskScore).toBe(0);
    expect(s.summary).toBe('silent');
  });
});
