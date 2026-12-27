import { describe, expect, it } from 'vitest';
import { hasKey, LANG_LABELS, LANGS, t, translations } from '../src/i18n/translations';
import { SCENARIOS, runScenario } from '../src/engine/scenarios';
import { SWARM_AGENTS } from '../src/engine/swarmBus';
import { SCAM_VECTORS } from '../src/engine/scamContextNlp';
import { ROI_ASSUMPTION_KEYS } from '../src/engine/roiModel';

const placeholders = (s: string) => (s.match(/\{[a-zA-Z]+\}/g) ?? []).sort();

describe('i18n 5-language parity (en, zh-HK, zh-CN, ja, es)', () => {
  it('exposes all 5 languages with human labels', () => {
    expect(LANGS).toEqual(['en', 'zh-HK', 'zh-CN', 'ja', 'es']);
    expect(LANG_LABELS).toEqual({
      en: 'English',
      'zh-HK': '繁體中文',
      'zh-CN': '简体中文',
      ja: '日本語',
      es: 'Español',
    });
  });

  it('has 100% key parity across all 5 languages', () => {
    const enKeys = Object.keys(translations.en).sort();
    expect(enKeys.length).toBeGreaterThan(300);
    for (const lang of LANGS) {
      expect(Object.keys(translations[lang]).sort(), `lang=${lang}`).toEqual(enKeys);
    }
  });

  it('has no empty strings, no em-dashes, and identical placeholders per key across all 5 languages', () => {
    for (const key of Object.keys(translations.en) as Array<keyof typeof translations.en>) {
      const expected = placeholders(translations.en[key]);
      for (const lang of LANGS) {
        const val = translations[lang][key];
        expect(val.trim(), `${lang}:${key}`).not.toBe('');
        expect(val, `${lang}:${key} em-dash`).not.toMatch(/—|——/);
        expect(placeholders(val), `${lang}:${key}`).toEqual(expected);
      }
    }
  });

  it('covers every key the engine emits', () => {
    const emitted = new Set<string>();
    for (const s of SCENARIOS) {
      emitted.add(s.titleKey).add(s.descriptionKey).add(`condition.${s.baselineCondition}`);
      for (const variant of [undefined, '']) {
        const r = runScenario(s.id, { nowIso: '2026-12-27T14:00:00.000Z', transcriptOverride: variant });
        r.swarmTranscript.forEach((m) => emitted.add(m.claim).add(`swarm.agent.${m.from}`).add(`swarm.phase.${m.phase}`));
        r.duress.drivers.forEach((d) => emitted.add(`driver.${d}`));
        r.otDeescalationPlan.groundingSteps.forEach((st) => emitted.add(`ot.step.${st}`));
        r.regulatoryTags.forEach((tag) => emitted.add(`reg.${tag}`));
        r.context.matchedTemplates.forEach((tpl) => emitted.add(`nlp.template.${tpl}`));
        emitted
          .add(r.otDeescalationPlan.scriptKey)
          .add(r.arbitrationRule)
          .add(`action.${r.action}`)
          .add(`verdict.${r.duress.motorVerdict}`)
          .add(`nlp.summary.${r.context.summary}`);
        if (r.caregiverRiskToken) emitted.add(r.caregiverRiskToken.messageKey).add(`caregiver.tier.${r.caregiverRiskToken.riskTier}`);
      }
    }
    LANGS.forEach((l) => emitted.add(`app.language.${l}`));
    SWARM_AGENTS.forEach((a) => emitted.add(`swarm.agent.${a}.role`));
    SCAM_VECTORS.forEach((v) => emitted.add(`nlp.vector.${v}`));
    ROI_ASSUMPTION_KEYS.forEach((k) => emitted.add(k));
    emitted.add('driver.insufficient_samples').add('governance.reason.untrusted_key');
    const missing = [...emitted].filter((k) => !hasKey(k));
    expect(missing).toEqual([]);
  });

  it('interpolates parameters in all 5 languages and falls back to the key', () => {
    expect(t('en', 'action.http', { status: 403 })).toBe('HTTP 403');
    expect(t('zh-HK', 'ot.coolingOff', { minutes: 30 })).toBe('暫停時間：30 分鐘');
    expect(t('zh-CN', 'ot.coolingOff', { minutes: 30 })).toBe('暂停时长：30 分钟');
    expect(t('ja', 'ot.coolingOff', { minutes: 30 })).toBe('確認の待ち時間：30 分');
    expect(t('es', 'ot.coolingOff', { minutes: 30 })).toBe('Tiempo de pausa: 30 min');
    expect(t('en', 'does.not.exist')).toBe('does.not.exist');
  });
});
