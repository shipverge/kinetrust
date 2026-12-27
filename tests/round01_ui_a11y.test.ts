/**
 * Round 01 / R04 / R05 / R06 / R07 / R10 — Permanent UI, RWD, 5-Language & A11y CI Regression Suite.
 *
 * Locks the strict CSP zero-inline-style invariant, WCAG 1.4.11 non-text input border contrast,
 * sticky-header scroll safety & 200%-zoom unsticking, print stylesheet, WAI-ARIA tabpanel wiring,
 * FFT right-edge padding, and 5-locale SSR zero-inline-style rendering across App and all panels.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { CommercialMoatRoi } from '../src/components/CommercialMoatRoi';
import { CryptoAttestationVault } from '../src/components/CryptoAttestationVault';
import { JudgeTourBanner } from '../src/components/JudgeTourBanner';
import { LiveMotorPad } from '../src/components/LiveMotorPad';
import { OtDeescalationShield } from '../src/components/OtDeescalationShield';
import { SdkIntegrationDrawer } from '../src/components/SdkIntegrationDrawer';
import { SpectralCharts } from '../src/components/SpectralCharts';
import { SwarmConsensusDag } from '../src/components/SwarmConsensusDag';
import { TopBar, type WorkspaceTab } from '../src/components/TopBar';
import { TransferCoercionLab } from '../src/components/TransferCoercionLab';
import { runScenario } from '../src/engine';
import { LANGS } from '../src/i18n/translations';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = path.join(ROOT_DIR, 'src');

function walkFiles(dir: string, exts: Set<string>, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, exts, out);
    else if (exts.has(path.extname(entry.name))) out.push(full);
  }
  return out;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatioHex(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(hexToRgb(fgHex));
  const l2 = relativeLuminance(hexToRgb(bgHex));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('R01: Strict CSP zero-inline-style invariant across src/ and index.html', () => {
  it('contains zero inline style attributes or runtime .style mutations in src/ and index.html', () => {
    const files = [
      path.join(ROOT_DIR, 'index.html'),
      ...walkFiles(SRC_DIR, new Set(['.ts', '.tsx', '.html'])),
    ];
    const forbidden = [
      /\bstyle=\{\{/,
      /\bstyle=["']/,
      /\.style\./,
      /setAttribute\(\s*['"]style['"]/,
    ];
    const hits: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const lines = content.split(/\r?\n/);
      lines.forEach((line, idx) => {
        for (const rx of forbidden) {
          if (rx.test(line)) {
            hits.push(`${path.relative(ROOT_DIR, file)}:${idx + 1}: ${line.trim()}`);
          }
        }
      });
    }
    expect(hits).toEqual([]);
  });
});

describe('R04/R05/R07: WCAG 1.4.11 input borders, sticky scroll safety, 200% zoom, and print CSS', () => {
  it('defines --kt-input-border with >= 3.0:1 WCAG 1.4.11 contrast on #ffffff (and >= 7:1 in high contrast)', () => {
    const tokensCss = fs.readFileSync(path.join(SRC_DIR, 'styles', 'tokens.css'), 'utf8');
    const matches = Array.from(tokensCss.matchAll(/--kt-input-border:\s*(#[0-9a-fA-F]{3,6})\s*;/g));
    expect(matches.length).toBeGreaterThanOrEqual(2);

    const lightBorderHex = matches[0][1];
    const highContrastBorderHex = matches[1][1];

    expect(contrastRatioHex(lightBorderHex, '#ffffff')).toBeGreaterThanOrEqual(3.0);
    expect(contrastRatioHex(lightBorderHex, '#f6f7f9')).toBeGreaterThanOrEqual(3.0);
    expect(contrastRatioHex(highContrastBorderHex, '#ffffff')).toBeGreaterThanOrEqual(7.0);

    const transferCss = fs.readFileSync(path.join(SRC_DIR, 'styles', 'transferlab.css'), 'utf8');
    const motorCss = fs.readFileSync(path.join(SRC_DIR, 'styles', 'motorpad.css'), 'utf8');
    expect(transferCss).toContain('var(--kt-input-border');
    expect(motorCss).toContain('var(--kt-input-border');
  });

  it('includes scroll-padding-top, scroll-margin-top, and @media print rules in src/styles/layout.css', () => {
    const layoutCss = fs.readFileSync(path.join(SRC_DIR, 'styles', 'layout.css'), 'utf8');
    expect(layoutCss).toMatch(/html\s*\{[^}]*scroll-padding-top:\s*\d+px/s);
    expect(layoutCss).toMatch(/scroll-margin-top:\s*\d+px/);
    expect(layoutCss).toMatch(/@media\s+print\s*\{/);
    expect(layoutCss).toMatch(/@media\s+print\s*\{[\s\S]*background:\s*#ffffff/i);
    expect(layoutCss).toMatch(/@media\s+print\s*\{[\s\S]*color:\s*#000000/i);
    expect(layoutCss).toMatch(/@media\s+print\s*\{[\s\S]*\.kt-topbar[\s\S]*display:\s*none/i);
  });

  it('unsticks .kt-topbar on narrow/short (200% zoom) viewports in src/styles/shell.css', () => {
    const shellCss = fs.readFileSync(path.join(SRC_DIR, 'styles', 'shell.css'), 'utf8');
    expect(shellCss).toMatch(
      /@media\s*\(\s*max-width:\s*1239px\s*\)\s*,\s*\(\s*max-height:\s*540px\s*\)\s*\{[\s\S]*?\.kt-topbar\s*\{[^}]*position:\s*static/s,
    );
  });

  it('gives SpectralCharts FFT right axis SPEC_PAD_R >= 24 so 15 Hz never clips', () => {
    const src = fs.readFileSync(path.join(SRC_DIR, 'components', 'SpectralCharts.tsx'), 'utf8');
    const match = src.match(/const\s+SPEC_PAD_R\s*=\s*(\d+)\s*;/);
    expect(match).not.toBeNull();
    expect(Number(match![1])).toBeGreaterThanOrEqual(24);
  });
});

describe('R05/R06: WAI-ARIA TopBar tabpanel wiring and 5-locale SSR zero-inline-style smoke renders', () => {
  const WORKSPACE_TABS: WorkspaceTab[] = ['workbench', 'swarm', 'enterprise', 'shield'];

  it('TopBar renders aria-controls ONLY on the active tab across all 4 tabs and 5 locales', () => {
    for (const activeTab of WORKSPACE_TABS) {
      for (const lang of LANGS) {
        const html = renderToStaticMarkup(
          createElement(TopBar, {
            lang,
            activeTab,
            otCalmMode: false,
            highContrast: false,
            onTabChange: () => {},
            onLangChange: () => {},
            onToggleCalmMode: () => {},
            onToggleHighContrast: () => {},
          }),
        );
        expect(html).not.toMatch(/\sstyle="/);
        expect(html).toContain('data-testid="lang-select"');

        // Extract every role="tab" button tag
        const tabButtons = html.match(/<button\b[^>]*role="tab"[^>]*>/g) ?? [];
        expect(tabButtons).toHaveLength(4);

        const activeButtons = tabButtons.filter((tag) => tag.includes('aria-selected="true"'));
        const inactiveButtons = tabButtons.filter((tag) => tag.includes('aria-selected="false"'));
        expect(activeButtons).toHaveLength(1);
        expect(inactiveButtons).toHaveLength(3);

        expect(activeButtons[0]).toContain(`aria-controls="kt-panel-${activeTab}"`);
        for (const inactive of inactiveButtons) {
          expect(inactive).not.toContain('aria-controls=');
        }
      }
    }
  });

  it('renders App root and all core panels server-side across all 5 locales with zero inline style attributes and safe links', () => {
    const parkinsonsRun = runScenario('parkinsons-clinic-safe');
    const deepfakeRun = runScenario('deepfake-grandchild-coercion');

    // App shell initial SSR render
    const appHtml = renderToStaticMarkup(createElement(App));
    expect(appHtml).toContain('id="kt-main"');
    expect(appHtml).toContain('kt-skip-link');
    expect(appHtml).toContain('id="kt-panel-workbench"');
    expect(appHtml).not.toMatch(/\sstyle="/);

    // Every core panel across all 5 locales
    for (const lang of LANGS) {
      const panels = [
        renderToStaticMarkup(
          createElement(JudgeTourBanner, {
            lang,
            activeTab: 'workbench',
            activeScenarioId: 'parkinsons-clinic-safe',
            decision: parkinsonsRun,
            onSelectStep: () => {},
          }),
        ),
        renderToStaticMarkup(
          createElement(TransferCoercionLab, {
            lang,
            initialScenarioId: 'parkinsons-clinic-safe',
          }),
        ),
        renderToStaticMarkup(
          createElement(LiveMotorPad, {
            lang,
            samples: parkinsonsRun.samples,
            metrics: parkinsonsRun.metrics,
            baseline: parkinsonsRun.baseline,
            customBaseline: null,
            verdict: parkinsonsRun.duress.motorVerdict,
            onStrokeComplete: () => {},
            onSelectConditionBaseline: () => {},
            onCustomBaselineCalibrated: () => {},
          }),
        ),
        renderToStaticMarkup(
          createElement(SpectralCharts, {
            lang,
            metrics: parkinsonsRun.metrics,
            duress: parkinsonsRun.duress,
            baseline: parkinsonsRun.baseline,
          }),
        ),
        renderToStaticMarkup(
          createElement(SwarmConsensusDag, {
            lang,
            decision: deepfakeRun,
            duress: deepfakeRun.duress,
            context: deepfakeRun.context,
            transferRisk: deepfakeRun.transferRisk,
          }),
        ),
        renderToStaticMarkup(
          createElement(CryptoAttestationVault, {
            lang,
            attestation: null,
          }),
        ),
        renderToStaticMarkup(
          createElement(OtDeescalationShield, {
            lang,
            decision: deepfakeRun,
            transfer: deepfakeRun.scenario.transfer,
          }),
        ),
        renderToStaticMarkup(
          createElement(SdkIntegrationDrawer, {
            lang,
            decision: deepfakeRun,
            metrics: deepfakeRun.metrics,
            transfer: deepfakeRun.scenario.transfer,
            scenarioId: 'deepfake-grandchild-coercion',
          }),
        ),
        renderToStaticMarkup(createElement(CommercialMoatRoi, { lang })),
      ];

      for (const html of panels) {
        expect(html.length).toBeGreaterThan(100);
        expect(html).not.toMatch(/\sstyle="/);
        // Any target="_blank" link must include rel="noopener noreferrer"
        const blankLinks = html.match(/<a\b[^>]*target="_blank"[^>]*>/g) ?? [];
        for (const link of blankLinks) {
          expect(link).toMatch(/rel="[^"]*\bnoopener\b[^"]*\bnoreferrer\b[^"]*"/);
        }
      }
    }
  });
});
