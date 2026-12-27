import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const THIS_FILE = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(THIS_FILE), '..');

const BINARY_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.ico',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
  '.mp4',
  '.m4a',
  '.wav',
  '.webm',
]);

const WALK_DIRECTORIES = ['src', 'tests', 'docs', 'public'];
const ROOT_TEXT_FILES = [
  'README.md',
  'DEVPOST_SUBMISSION.md',
  'DESIGN.md',
  'LICENSE',
  'package.json',
  'index.html',
  'vercel.json',
  'vite.config.ts',
  'vitest.config.ts',
  'tsconfig.json',
  '.gitignore',
];

const GENERIC_HYGIENE_PATTERNS: ReadonlyArray<{ id: string; regex: RegExp }> = [
  { id: 'macos-user-path', regex: /\/Users\/[A-Za-z0-9._-]+\// },
  { id: 'linux-home-path', regex: /\/home\/[A-Za-z0-9._-]+\// },
  { id: 'windows-user-path', regex: /[A-Za-z]:\\Users\\/ },
  { id: 'file-scheme-uri', regex: /file:\/\/\//i },
  { id: 'local-dot-gemini-dir', regex: /\.gemini\//i },
  { id: 'workspace-scratch-dir', regex: /\/scratch\//i },
  { id: 'unfinished-todo-fixme', regex: /\bTODO\b|\bFIXME\b/ },
];

const EXPECTED_SCREENSHOTS: ReadonlyArray<{
  file: string;
  width: number;
  height: number;
}> = [
  { file: '01-desktop-workbench-parkinsons-equity.png', width: 2880, height: 1800 },
  { file: '02-desktop-deepfake-ot-shield-dualview.png', width: 2880, height: 1800 },
  { file: '03-desktop-swarm-dag-ecdsa-valid.png', width: 2880, height: 1800 },
  { file: '04-desktop-ecdsa-tamper-detected.png', width: 2880, height: 1800 },
  { file: '05-desktop-enterprise-sdk-roi.png', width: 2880, height: 1800 },
  { file: '06-desktop-ot-calm-mode-zh-hk.png', width: 2880, height: 1800 },
  { file: '07-mobile-workbench-390x844.png', width: 780, height: 1688 },
  { file: '08-mobile-ot-shield-390x844.png', width: 780, height: 1688 },
  { file: '09-desktop-motorpad-fft-equity.png', width: 2880, height: 1800 },
  { file: '10-desktop-enterprise-roi-chart.png', width: 2880, height: 1800 },
];

function collectTrackedTextFiles(): string[] {
  const collected: string[] = [];

  for (const rel of ROOT_TEXT_FILES) {
    const abs = path.join(REPO_ROOT, rel);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      collected.push(abs);
    }
  }

  const walk = (dir: string): void => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        if (path.resolve(full) === path.resolve(THIS_FILE)) continue;
        const ext = path.extname(entry.name).toLowerCase();
        if (!BINARY_EXTENSIONS.has(ext)) {
          collected.push(full);
        }
      }
    }
  };

  for (const sub of WALK_DIRECTORIES) {
    walk(path.join(REPO_ROOT, sub));
  }

  return collected.sort();
}

function inspectPngBinary(absPath: string): {
  width: number;
  height: number;
  idatBytes: number;
  metadataChunkTypes: string[];
} {
  const buf = fs.readFileSync(absPath);
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  expect(buf.subarray(0, 8).equals(pngSig)).toBe(true);

  let offset = 8;
  let width = 0;
  let height = 0;
  let idatBytes = 0;
  const metadataChunkTypes: string[] = [];

  while (offset + 12 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const chunkType = buf.subarray(offset + 4, offset + 8).toString('latin1');
    const chunkData = buf.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;

    if (chunkType === 'IHDR') {
      width = chunkData.readUInt32BE(0);
      height = chunkData.readUInt32BE(4);
    } else if (chunkType === 'IDAT') {
      idatBytes += length;
    } else if (
      chunkType === 'tEXt' ||
      chunkType === 'zTXt' ||
      chunkType === 'iTXt' ||
      chunkType === 'eXIf'
    ) {
      metadataChunkTypes.push(chunkType);
    }
  }

  return { width, height, idatBytes, metadataChunkTypes };
}

describe('Round 18 Release Hygiene, Supply-Chain & Single-Source-of-Truth Gate', () => {
  it('contains zero local OS paths, file URIs, workspace scratch paths, or TODO/FIXME markers across tracked text files', () => {
    const files = collectTrackedTextFiles();
    expect(files.length).toBeGreaterThanOrEqual(45);

    const violations: string[] = [];
    for (const abs of files) {
      const rel = path.relative(REPO_ROOT, abs);
      const lines = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
      lines.forEach((line, index) => {
        for (const rule of GENERIC_HYGIENE_PATTERNS) {
          if (rule.regex.test(line)) {
            violations.push(`${rel}:${index + 1} [${rule.id}]`);
          }
        }
      });
    }

    expect(violations).toEqual([]);
  });

  it('keeps the Devpost Elevator Pitch / Tagline strictly within the 200-character limit', () => {
    const devpost = fs.readFileSync(path.join(REPO_ROOT, 'DEVPOST_SUBMISSION.md'), 'utf8');
    const lines = devpost.split(/\r?\n/);
    const headingIndex = lines.findIndex((line) =>
      line.startsWith('## Elevator Pitch / Tagline'),
    );
    expect(headingIndex).toBeGreaterThanOrEqual(0);

    const tagline = lines
      .slice(headingIndex + 1)
      .map((line) => line.trim())
      .find((line) => line.length > 0 && !line.startsWith('#'));

    expect(tagline).toBeDefined();
    expect(tagline!.length).toBeGreaterThan(40);
    expect(tagline!.length).toBeLessThanOrEqual(200);
  });

  it('enforces all 8 hardened HTTP security headers and strict connect-src/style-src CSP across _headers, vercel.json, and index.html', () => {
    const headersFile = fs.readFileSync(path.join(REPO_ROOT, 'public', '_headers'), 'utf8');
    const vercelFile = fs.readFileSync(path.join(REPO_ROOT, 'vercel.json'), 'utf8');
    const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');

    const requiredCspDirectives = [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self'",
      "connect-src 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ];

    for (const directive of requiredCspDirectives) {
      expect(headersFile).toContain(directive);
      expect(vercelFile).toContain(directive);
      expect(indexHtml).toContain(directive);
    }

    expect(headersFile).toContain("frame-ancestors 'none'");
    expect(vercelFile).toContain("frame-ancestors 'none'");

    const requiredHeaders = [
      'Content-Security-Policy',
      'Strict-Transport-Security',
      'X-Frame-Options',
      'X-Content-Type-Options',
      'Referrer-Policy',
      'Cross-Origin-Opener-Policy',
      'Cross-Origin-Resource-Policy',
      'Permissions-Policy',
    ];

    for (const header of requiredHeaders) {
      expect(headersFile).toContain(header);
      expect(vercelFile).toContain(header);
    }
  });

  it('maintains complete .gitignore rules and clean public/release metadata files', () => {
    const gitignore = fs.readFileSync(path.join(REPO_ROOT, '.gitignore'), 'utf8');
    for (const requiredIgnore of ['node_modules', 'dist', '.DS_Store', '.env*', 'demo-video/']) {
      expect(gitignore).toContain(requiredIgnore);
    }

    expect(fs.existsSync(path.join(REPO_ROOT, 'LICENSE'))).toBe(true);
    expect(fs.existsSync(path.join(REPO_ROOT, 'public', 'favicon.svg'))).toBe(true);
    expect(fs.existsSync(path.join(REPO_ROOT, 'public', 'robots.txt'))).toBe(true);
    expect(fs.existsSync(path.join(REPO_ROOT, 'src', 'styles', 'placeholder.css'))).toBe(false);

    const securityTxtPath = path.join(REPO_ROOT, 'public', '.well-known', 'security.txt');
    expect(fs.existsSync(securityTxtPath)).toBe(true);
    const securityTxt = fs.readFileSync(securityTxtPath, 'utf8');
    expect(securityTxt).toContain('Expires:');
    for (const locale of ['en', 'zh-HK', 'zh-CN', 'ja', 'es']) {
      expect(securityTxt).toContain(locale);
    }
  });

  it('verifies all 10 Retina screenshots and public/og-card.png have valid dimensions, non-blank IDAT payloads, and zero EXIF/text metadata chunks', () => {
    for (const spec of EXPECTED_SCREENSHOTS) {
      const abs = path.join(REPO_ROOT, 'docs', 'screenshots', spec.file);
      expect(fs.existsSync(abs)).toBe(true);
      const info = inspectPngBinary(abs);
      expect(info.width).toBe(spec.width);
      expect(info.height).toBe(spec.height);
      expect(info.idatBytes).toBeGreaterThan(50_000);
      expect(info.metadataChunkTypes).toEqual([]);
    }

    const ogPath = path.join(REPO_ROOT, 'public', 'og-card.png');
    expect(fs.existsSync(ogPath)).toBe(true);
    const ogInfo = inspectPngBinary(ogPath);
    expect(ogInfo.width).toBe(1200);
    expect(ogInfo.height).toBe(630);
    expect(ogInfo.idatBytes).toBeGreaterThan(20_000);
    expect(ogInfo.metadataChunkTypes).toEqual([]);
  });

  it('keeps Single-Source-of-Truth metrics, agent names, and attestation schema aligned across README.md, DEVPOST_SUBMISSION.md, and docs/', () => {
    const readme = fs.readFileSync(path.join(REPO_ROOT, 'README.md'), 'utf8');
    const devpost = fs.readFileSync(path.join(REPO_ROOT, 'DEVPOST_SUBMISSION.md'), 'utf8');
    const deployGuide = fs.readFileSync(path.join(REPO_ROOT, 'docs', 'DEPLOY_GUIDE.md'), 'utf8');
    const swarmLog = fs.readFileSync(path.join(REPO_ROOT, 'docs', 'SWARM_LOG.md'), 'utf8');

    const canonicalTokens = [
      '95.3%',
      '3.6%',
      '63.8%',
      '99%',
      'KineSense',
      'LexGuard',
      'EthosOT',
      'AegisArbiter',
      'kinetrust.attestation.v1',
      '99.5/100',
    ];

    for (const token of canonicalTokens) {
      expect(readme).toContain(token);
      expect(devpost).toContain(token);
    }

    expect(readme).not.toContain('57.4%');
    expect(devpost).not.toContain('57.4%');

    expect(devpost).toContain('2:44');
    expect(deployGuide).toContain('2:44');
    expect(swarmLog).toContain('2:44');
    expect(deployGuide).toContain('git config --local user.name');
  });
});
