/**
 * KineTrust 5-language Plain-Language dictionary:
 * English (en), Traditional Chinese (zh-HK), Simplified Chinese (zh-CN),
 * Japanese (ja), and Spanish (es).
 *
 * Every locale is typed as Record<TranslationKey, string>, so a missing key
 * fails compilation; tests/i18n.test.ts verifies 100% key parity and
 * placeholder parity across all 5 languages at runtime.
 */
import type { Lang } from '../types/kinetrust';
import { en, type TranslationKey } from './en';
import { zhHK } from './zhHK';
import { zhCN } from './zhCN';
import { ja } from './ja';
import { es } from './es';

export type { Lang, TranslationKey };

export const LANGS: Lang[] = ['en', 'zh-HK', 'zh-CN', 'ja', 'es'];

export const LANG_LABELS: Record<Lang, string> = {
  en: 'English',
  'zh-HK': '繁體中文',
  'zh-CN': '简体中文',
  ja: '日本語',
  es: 'Español',
};

export const LANG_SHORT_LABELS: Record<Lang, string> = {
  en: 'EN',
  'zh-HK': '繁中',
  'zh-CN': '简中',
  ja: '日本語',
  es: 'ES',
};

export const translations: Record<Lang, Record<TranslationKey, string>> = {
  en,
  'zh-HK': zhHK,
  'zh-CN': zhCN,
  ja,
  es,
};

/** Look up and interpolate `{param}` placeholders. Falls back to English, then the key. */
export function t(lang: Lang, key: TranslationKey | string, params?: Record<string, string | number>): string {
  const dict = (Object.hasOwn(translations, lang) ? translations[lang] : translations.en) as Record<string, string>;
  const enDict = translations.en as Record<string, string>;
  let s = Object.hasOwn(dict, key) ? dict[key] : Object.hasOwn(enDict, key) ? enDict[key] : key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export function hasKey(key: string): key is TranslationKey {
  return Object.hasOwn(en, key);
}
