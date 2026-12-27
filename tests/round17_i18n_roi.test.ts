import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { computeRoi, DEFAULT_ROI_INPUTS } from '../src/engine/roiModel';
import { runScenario, SCENARIOS } from '../src/engine/scenarios';
import { LANGS, translations } from '../src/i18n/translations';
import type { Lang } from '../src/types/kinetrust';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = path.join(ROOT_DIR, 'src');

function walkFiles(dir: string, exts: string[]): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, exts));
    else if (exts.some((ext) => entry.name.endsWith(ext))) out.push(full);
  }
  return out.sort();
}

function extractPlaceholders(text: string): string[] {
  return [...text.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((m) => m[1]).sort();
}

interface LeafEntry {
  val: string;
  expr?: boolean;
}

function extractAstShape(node: ts.Node, sf: ts.SourceFile, prefix = ''): Map<string, LeafEntry> {
  const out = new Map<string, LeafEntry>();
  if (ts.isObjectLiteralExpression(node)) {
    for (const prop of node.properties) {
      if (!ts.isPropertyAssignment(prop)) continue;
      const key = ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : prop.name.getText(sf);
      const nextKey = prefix ? `${prefix}.${key}` : key;
      if (ts.isStringLiteral(prop.initializer) || ts.isNoSubstitutionTemplateLiteral(prop.initializer)) {
        out.set(nextKey, { val: prop.initializer.text });
      } else if (ts.isObjectLiteralExpression(prop.initializer) || ts.isArrayLiteralExpression(prop.initializer)) {
        for (const [k, v] of extractAstShape(prop.initializer, sf, nextKey)) out.set(k, v);
      } else {
        out.set(nextKey, { val: prop.initializer.getText(sf), expr: true });
      }
    }
  } else if (ts.isArrayLiteralExpression(node)) {
    node.elements.forEach((el, idx) => {
      const nextKey = `${prefix}[${idx}]`;
      if (ts.isStringLiteral(el) || ts.isNoSubstitutionTemplateLiteral(el)) {
        out.set(nextKey, { val: el.text });
      } else if (ts.isObjectLiteralExpression(el) || ts.isArrayLiteralExpression(el)) {
        for (const [k, v] of extractAstShape(el, sf, nextKey)) out.set(k, v);
      } else {
        out.set(nextKey, { val: el.getText(sf), expr: true });
      }
    });
  }
  return out;
}

function collectComponentLocaleMaps(): {
  dictCount: number;
  stringsByLocale: Record<Lang, Array<{ relFile: string; key: string; val: string }>>;
  parityErrors: string[];
  placeholderErrors: string[];
} {
  const stringsByLocale: Record<Lang, Array<{ relFile: string; key: string; val: string }>> = {
    en: [],
    'zh-HK': [],
    'zh-CN': [],
    ja: [],
    es: [],
  };
  const parityErrors: string[] = [];
  const placeholderErrors: string[] = [];
  let dictCount = 0;

  for (const fp of walkFiles(SRC_DIR, ['.ts', '.tsx'])) {
    if (fp.includes(`${path.sep}i18n${path.sep}`)) continue;
    const relFile = path.relative(ROOT_DIR, fp);
    const code = fs.readFileSync(fp, 'utf8');
    const sf = ts.createSourceFile(
      fp,
      code,
      ts.ScriptTarget.Latest,
      true,
      fp.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );

    const visit = (node: ts.Node) => {
      if (ts.isObjectLiteralExpression(node)) {
        const propNames = node.properties
          .filter(ts.isPropertyAssignment)
          .map((p) => (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name) ? p.name.text : p.name.getText(sf)));
        if (propNames.length === 5 && LANGS.every((l) => propNames.includes(l))) {
          dictCount++;
          const shapes = {} as Record<Lang, Map<string, LeafEntry>>;
          for (const p of node.properties) {
            if (!ts.isPropertyAssignment(p)) continue;
            const loc = (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name) ? p.name.text : p.name.getText(sf)) as Lang;
            if (ts.isStringLiteral(p.initializer) || ts.isNoSubstitutionTemplateLiteral(p.initializer)) {
              shapes[loc] = new Map([['<value>', { val: p.initializer.text }]]);
            } else {
              shapes[loc] = extractAstShape(p.initializer, sf);
            }
            for (const [k, v] of shapes[loc].entries()) {
              if (!v.expr) stringsByLocale[loc].push({ relFile, key: k, val: v.val });
            }
          }

          const enKeys = [...shapes.en.keys()];
          for (const loc of ['zh-HK', 'zh-CN', 'ja', 'es'] as const) {
            for (const k of enKeys) {
              if (!shapes[loc].has(k)) {
                parityErrors.push(`${relFile} [${loc}] missing ${k}`);
              } else {
                const enLeaf = shapes.en.get(k)!;
                const locLeaf = shapes[loc].get(k)!;
                if (!enLeaf.expr && !locLeaf.expr) {
                  if (enLeaf.val.trim() && !locLeaf.val.trim()) {
                    parityErrors.push(`${relFile} [${loc}.${k}] empty string`);
                  }
                  const pEn = extractPlaceholders(enLeaf.val).join(',');
                  const pLoc = extractPlaceholders(locLeaf.val).join(',');
                  if (pEn !== pLoc) {
                    placeholderErrors.push(`${relFile} [${loc}.${k}] {${pLoc}} !== {${pEn}}`);
                  }
                }
              }
            }
            for (const k of shapes[loc].keys()) {
              if (!shapes.en.has(k)) parityErrors.push(`${relFile} [${loc}] extra ${k}`);
            }
          }
          return;
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }

  return { dictCount, stringsByLocale, parityErrors, placeholderErrors };
}

describe('Round 17 — 5-Locale Key Parity, Placeholder Parity & Zero Hardcoded Leaks', () => {
  it('enforces 100% key and {placeholder} parity across all 5 global locales (en, zh-HK, zh-CN, ja, es)', () => {
    expect(LANGS).toEqual(['en', 'zh-HK', 'zh-CN', 'ja', 'es']);
    const enDict = translations.en;
    const baseKeys = Object.keys(enDict).sort();
    expect(baseKeys.length).toBeGreaterThanOrEqual(318);

    for (const lang of LANGS) {
      const dict = translations[lang] as Record<string, string>;
      expect(Object.keys(dict).sort(), `key mismatch in ${lang}`).toEqual(baseKeys);
      for (const key of baseKeys) {
        expect(dict[key].trim().length, `empty string at ${lang}.${key}`).toBeGreaterThan(0);
        expect(extractPlaceholders(dict[key]), `placeholder mismatch at ${lang}.${key}`).toEqual(
          extractPlaceholders(enDict[key as keyof typeof enDict]),
        );
      }
    }
  });

  it('enforces 100% AST key & placeholder parity across all component-local 5-locale dictionaries and eliminates hardcoded "(legacy "', () => {
    const { dictCount, parityErrors, placeholderErrors } = collectComponentLocaleMaps();
    expect(dictCount).toBeGreaterThanOrEqual(40);
    expect(parityErrors).toEqual([]);
    expect(placeholderErrors).toEqual([]);

    const sdkDrawer = fs.readFileSync(path.join(SRC_DIR, 'components', 'SdkIntegrationDrawer.tsx'), 'utf8');
    expect(sdkDrawer).not.toContain('(legacy ');
  });
});

describe('Round 17 — Anti-Slop Zero Em-Dash & HK zh-HK / zh-CN Terminology Purity', () => {
  it('contains zero em-dashes (U+2014) or AI buzzword clichés across src/i18n/*, index.html, and runtime swarmBus transcripts', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    expect(indexHtml).not.toContain('\u2014');
    expect(indexHtml).not.toContain('\u2015');

    for (const sc of SCENARIOS) {
      const run = runScenario(sc.id);
      for (const msg of run.swarmTranscript) {
        for (const ev of msg.evidence) {
          expect(ev, `em-dash in runtime swarm evidence (${sc.id})`).not.toContain('\u2014');
        }
      }
    }

    const enClicheRe =
      /\b(delve|tapestry|revolutionary|revolutionize|seamlessly|seamless|empower|game-changing|game-changer|cutting-edge|best-in-class|synergy|paradigm)\b/i;
    const zhClicheRe = /(賦能|赋能|閉環|闭环|抓手|一站式|全方位|無縫|无缝|顛覆|颠覆|降本增效|保駕護航|保驾护航)/;

    for (const lang of LANGS) {
      const dict = translations[lang] as Record<string, string>;
      for (const [key, val] of Object.entries(dict)) {
        expect(val, `em-dash in ${lang}.${key}`).not.toContain('\u2014');
        expect(val, `horizontal bar in ${lang}.${key}`).not.toContain('\u2015');
        expect(enClicheRe.test(val), `EN cliché in ${lang}.${key}`).toBe(false);
        expect(zhClicheRe.test(val), `ZH cliché in ${lang}.${key}`).toBe(false);
      }
    }
  });

  it('enforces authentic Hong Kong zh-HK clinical & banking terms (職業治療, 柏金遜, 轉數快, 智安存, 戶口) and pure Simplified zh-CN', () => {
    const { stringsByLocale } = collectComponentLocaleMaps();
    const allHkEntries = [
      ...Object.entries(translations['zh-HK']).map(([key, val]) => ({ relFile: 'src/i18n/zhHK.ts', key, val })),
      ...stringsByLocale['zh-HK'],
    ];
    const joinedHk = allHkEntries.map((e) => e.val).join('\n');

    // Authentic Hong Kong clinical & banking terms must be present
    expect(joinedHk).toContain('柏金遜');
    expect(joinedHk).toContain('物理治療');
    expect(joinedHk).toContain('轉數快');
    expect(joinedHk).toContain('智安存');
    expect(joinedHk).toContain('金管局');
    expect(joinedHk).toContain('戶口');

    // Forbidden Taiwan / Mainland lexical leaks in zh-HK
    const forbiddenHkTerms = ['職能治療', '作業治療', '帕金森', '帳戶', '視頻', '鏈接', '軟體', '默認'];
    for (const term of forbiddenHkTerms) {
      expect(joinedHk, `non-HK term "${term}" leaked into zh-HK`).not.toContain(term);
    }

    // Zero simplified-only characters in zh-HK (excluding self-named "简体中文" selector label)
    const simpOnlyRe = /[账转证验码银钱动护检测设备网络签据暂拦诈骗险紧读听话语仅隐联认识顿颤医职逊荧资连预击开关问发会时现车长马户]/;
    for (const item of allHkEntries) {
      if (item.key === 'app.language.zh-CN') continue;
      expect(simpOnlyRe.test(item.val), `Simplified char in zh-HK at ${item.relFile}:${item.key}: ${item.val}`).toBe(false);
    }

    // Zero Traditional/Cantonese leaks in zh-CN (excluding intentional language endonyms)
    const allCnEntries = [
      ...Object.entries(translations['zh-CN']).map(([key, val]) => ({ relFile: 'src/i18n/zhCN.ts', key, val })),
      ...stringsByLocale['zh-CN'],
    ];
    const tradOrCantoneseRe = /[賬轉證驗碼銀錢動護檢測設備網絡簽據暫攔詐騙險緊讀聽話僅隱聯認識頓顫醫職遜螢資連預擊開關問發會時現車長馬戶係喺冇嘅咗嚟畀俾唔]/;
    for (const item of allCnEntries) {
      if (item.key === 'app.language.zh-HK' || item.key === 'app.language.ja') continue;
      expect(tradOrCantoneseRe.test(item.val), `Traditional/Cantonese char in zh-CN at ${item.relFile}:${item.key}: ${item.val}`).toBe(
        false,
      );
    }
  });
});

describe('Round 17 — 5-Year ROI Actuarial Stress & Row-Sum Reconciliation', () => {
  it('stays finite, non-inverting, and bounded under extreme, negative, NaN, -1 discount, $0 cost, and 100M-customer stress', () => {
    const cases = [
      { ...DEFAULT_ROI_INPUTS, customers: 0 },
      { ...DEFAULT_ROI_INPUTS, customers: 100_000_000, annualAppFraudLossUsd: 500_000_000 },
      { ...DEFAULT_ROI_INPUTS, customers: 100_000_000, annualAppFraudLossUsd: 5_000_000_000 },
      { ...DEFAULT_ROI_INPUTS, discountRate: -1 },
      { ...DEFAULT_ROI_INPUTS, discountRate: 99 },
      { ...DEFAULT_ROI_INPUTS, annualAppFraudLossUsd: -5_000_000, legacyFalseDeclinesPerYear: -10, costPerFalseDeclineUsd: -50 },
      { ...DEFAULT_ROI_INPUTS, annualPlatformCostUsd: 0, integrationCostUsd: 0 },
      {
        customers: Number.NaN,
        annualAppFraudLossUsd: Number.NaN,
        coercedShare: Number.NaN,
        interceptionRate: Number.POSITIVE_INFINITY,
        bankReimbursementShare: Number.NEGATIVE_INFINITY,
        motorConditionPrevalence: Number.NaN,
        legacyFalseDeclinesPerYear: Number.NaN,
        costPerFalseDeclineUsd: Number.NaN,
        falseDeclineReduction: Number.NaN,
        annualPlatformCostUsd: Number.NaN,
        integrationCostUsd: Number.NaN,
        discountRate: Number.NaN,
      },
    ];

    for (const input of cases) {
      const res = computeRoi(input);
      expect(Number.isFinite(res.fiveYearNetUsd)).toBe(true);
      expect(Number.isFinite(res.npvUsd)).toBe(true);
      expect(Number.isFinite(res.roiMultiple)).toBe(true);
      expect(res.roiMultiple).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(res.customersProtectedPerYear)).toBe(true);
      expect(res.customersProtectedPerYear).toBeGreaterThanOrEqual(0);
      if (res.paybackMonths !== null) {
        expect(Number.isFinite(res.paybackMonths)).toBe(true);
        expect(res.paybackMonths).toBeGreaterThanOrEqual(0);
      }
      for (const yr of res.years) {
        expect(yr.fraudSavingsUsd).toBeGreaterThanOrEqual(0);
        expect(yr.falseDeclineSavingsUsd).toBeGreaterThanOrEqual(0);
        expect(yr.costUsd).toBeGreaterThanOrEqual(0);
        expect(Number.isFinite(yr.netUsd)).toBe(true);
        expect(Number.isFinite(yr.cumulativeNetUsd)).toBe(true);
      }
    }
  });

  it('guarantees exact integer horizontal row addition (fraud + decline - cost === net) and vertical cumulative sum', () => {
    for (let step = 0; step < 25; step++) {
      const res = computeRoi({
        ...DEFAULT_ROI_INPUTS,
        customers: 200_000 + step * 137_333,
        annualAppFraudLossUsd: 3_111_111 + step * 1_777_777,
        coercedShare: 0.17 + (step % 7) * 0.09,
        interceptionRate: 0.21 + (step % 5) * 0.11,
      });
      let running = 0;
      for (const yr of res.years) {
        expect(yr.fraudSavingsUsd + yr.falseDeclineSavingsUsd - yr.costUsd).toBe(yr.netUsd);
        running += yr.netUsd;
        expect(yr.cumulativeNetUsd).toBe(running);
      }
      expect(res.fiveYearNetUsd).toBe(running);
    }
  });
});

describe('Round 17 — Enclave Privacy Promise vs Source Code Invariant', () => {
  it('contains zero persistent browser storage or outbound network API calls anywhere in src/', () => {
    const forbiddenCalls: Array<[string, RegExp]> = [
      ['localStorage', /\blocalStorage\b/],
      ['sessionStorage', /\bsessionStorage\b/],
      ['indexedDB', /\bindexedDB\b/],
      ['document.cookie', /\bdocument\.cookie\b/],
      ['cookieStore', /\bcookieStore\b/],
      ['fetch()', /\bfetch\s*\(/],
      ['XMLHttpRequest', /\bXMLHttpRequest\b/],
      ['WebSocket', /\bnew\s+WebSocket\b/],
      ['navigator.sendBeacon', /\bsendBeacon\s*\(/],
      ['EventSource', /\bnew\s+EventSource\b/],
    ];

    for (const fp of walkFiles(SRC_DIR, ['.ts', '.tsx'])) {
      const relFile = path.relative(ROOT_DIR, fp);
      const source = fs.readFileSync(fp, 'utf8');
      for (const [label, re] of forbiddenCalls) {
        expect(re.test(source), `forbidden ${label} found in ${relFile}`).toBe(false);
      }
    }
  });
});
