import { useRef, type KeyboardEvent } from 'react';
import { ChevronDown, Contrast, Globe, Lock } from 'lucide-react';
import { LANGS, LANG_LABELS, t, type Lang } from '../i18n/translations';
import '../styles/shell.css';

export type WorkspaceTab = 'workbench' | 'swarm' | 'enterprise' | 'shield';

export interface TopBarProps {
  lang: Lang;
  activeTab: WorkspaceTab;
  otCalmMode: boolean;
  highContrast: boolean;
  onTabChange: (tab: WorkspaceTab) => void;
  onLangChange: (lang: Lang) => void;
  onToggleCalmMode: () => void;
  onToggleHighContrast: () => void;
}

interface TabDef {
  id: WorkspaceTab;
  testId: string;
  label: Record<Lang, string>;
}

const WORKSPACE_TABS: readonly TabDef[] = [
  {
    id: 'workbench',
    testId: 'tab-workbench',
    label: {
      en: 'Safe Transfer Check',
      'zh-HK': '安全轉賬檢查',
      'zh-CN': '安全转账检测',
      ja: '安心送金チェック',
      es: 'Control seguro',
    },
  },
  {
    id: 'swarm',
    testId: 'tab-swarm',
    label: {
      en: '4-Agent & ECDSA',
      'zh-HK': '四代理與 ECDSA',
      'zh-CN': '四代理与 ECDSA',
      ja: '4エージェントと証明',
      es: '4 Agentes y ECDSA',
    },
  },
  {
    id: 'enterprise',
    testId: 'tab-enterprise',
    label: {
      en: 'Bank SDK & ROI',
      'zh-HK': '銀行 SDK 與效益',
      'zh-CN': '银行 SDK 与收益',
      ja: '銀行 SDK と効果',
      es: 'SDK Bancario y ROI',
    },
  },
  {
    id: 'shield',
    testId: 'tab-shield',
    label: {
      en: 'Calm Shield & Privacy',
      'zh-HK': '平靜護盾與私隱',
      'zh-CN': '平静护盾与隐私',
      ja: '安心保護とプライバシー',
      es: 'Escudo y Privacidad',
    },
  },
];

const TOPBAR_COPY: Record<
  Lang,
  {
    navLabel: string;
    enclaveCount: string;
    enclaveWhere: string;
    calmSwitch: string;
    highContrast: string;
  }
> = {
  en: {
    navLabel: 'Main workspace views',
    enclaveCount: '0 External Requests',
    enclaveWhere: 'Enclave Local',
    calmSwitch: 'Calm mode',
    highContrast: 'Contrast',
  },
  'zh-HK': {
    navLabel: '主要工作區分頁',
    enclaveCount: '0 外部請求',
    enclaveWhere: '本機飛地',
    calmSwitch: '平靜模式',
    highContrast: '高對比',
  },
  'zh-CN': {
    navLabel: '主要工作区标签',
    enclaveCount: '0 外部请求',
    enclaveWhere: '本地沙箱',
    calmSwitch: '平静模式',
    highContrast: '高对比',
  },
  ja: {
    navLabel: 'メイン画面の切り替え',
    enclaveCount: '外部通信 0 件',
    enclaveWhere: '端末内処理',
    calmSwitch: 'おだやか',
    highContrast: '高コントラスト',
  },
  es: {
    navLabel: 'Vistas principales',
    enclaveCount: '0 envíos externos',
    enclaveWhere: 'Solo en tu equipo',
    calmSwitch: 'Modo calma',
    highContrast: 'Contraste',
  },
};

export function TopBar({
  lang,
  activeTab,
  otCalmMode,
  highContrast,
  onTabChange,
  onLangChange,
  onToggleCalmMode,
  onToggleHighContrast,
}: TopBarProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const copy = TOPBAR_COPY[lang];
  const appName = t(lang, 'app.name');
  const localName = t(lang, 'app.nameLocal');
  const showLocalName = localName !== appName;

  const handleTabKeyDown = (index: number, e: KeyboardEvent<HTMLButtonElement>) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % WORKSPACE_TABS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + WORKSPACE_TABS.length) % WORKSPACE_TABS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = WORKSPACE_TABS.length - 1;

    if (nextIndex === null) return;
    e.preventDefault();
    const target = WORKSPACE_TABS[nextIndex];
    onTabChange(target.id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <header className="kt-topbar" data-testid="topbar">
      <div className="kt-topbar__inner">
        <div className="kt-topbar__brand">
          <svg
            className="kt-topbar__logo"
            viewBox="0 0 32 32"
            width="30"
            height="30"
            aria-hidden="true"
          >
            <rect className="kt-topbar__logo-bg" x="1" y="1" width="30" height="30" rx="7" />
            <path
              d="M16 5.5 25 9.2v6.6c0 5.6-3.8 9.6-9 11.4-5.2-1.8-9-5.8-9-11.4V9.2Z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <path
              d="M10.2 16.4h3l1.6-3.4 2.4 6.8 1.6-3.4h3"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div className="kt-topbar__brand-text">
            <span className="kt-topbar__title">{appName}</span>
            {showLocalName && <span className="kt-topbar__local">{localName}</span>}
          </div>
        </div>

        <nav className="kt-topbar__tabs" role="tablist" aria-label={copy.navLabel}>
          {WORKSPACE_TABS.map((tab, index) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`kt-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={selected ? `kt-panel-${tab.id}` : undefined}
                tabIndex={selected ? 0 : -1}
                className="kt-topbar__tab"
                data-testid={tab.testId}
                onClick={() => onTabChange(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(index, e)}
              >
                {tab.label[lang]}
              </button>
            );
          })}
        </nav>

        <div className="kt-topbar__utils">
          <div className="kt-topbar__enclave" data-testid="enclave-status-badge">
            <Lock size={13} strokeWidth={2} aria-hidden="true" />
            <span className="kt-topbar__enclave-text">
              <span>{copy.enclaveCount}</span>
              <span className="kt-topbar__dot" aria-hidden="true">
                {'\u00b7'}
              </span>
              <span>{copy.enclaveWhere}</span>
            </span>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={otCalmMode}
            aria-label={t(lang, 'calm.toggle')}
            className="kt-ios-switch"
            data-testid="toggle-ot-calm"
            onClick={onToggleCalmMode}
          >
            <span className="kt-ios-switch__label">{copy.calmSwitch}</span>
            <span className="kt-ios-switch__track" aria-hidden="true">
              <span className="kt-ios-switch__thumb" />
            </span>
          </button>

          <button
            type="button"
            aria-pressed={highContrast}
            className="kt-topbar__contrast"
            data-testid="toggle-high-contrast"
            onClick={onToggleHighContrast}
          >
            <Contrast size={15} strokeWidth={1.85} aria-hidden="true" />
            <span>{copy.highContrast}</span>
          </button>

          <div className="kt-topbar__lang-wrap">
            <Globe size={15} strokeWidth={1.85} className="kt-topbar__lang-icon" aria-hidden="true" />
            <label htmlFor="kt-lang-select" className="kt-visually-hidden">
              {t(lang, 'app.language')}
            </label>
            <select
              id="kt-lang-select"
              className="kt-topbar__lang-select"
              data-testid="lang-select"
              aria-label={t(lang, 'app.language')}
              value={lang}
              onChange={(e) => onLangChange(e.target.value as Lang)}
            >
              {LANGS.map((l) => (
                <option key={l} value={l}>
                  {LANG_LABELS[l]}
                </option>
              ))}
            </select>
            <ChevronDown size={14} strokeWidth={1.85} className="kt-topbar__lang-caret" aria-hidden="true" />
          </div>
        </div>
      </div>
    </header>
  );
}
