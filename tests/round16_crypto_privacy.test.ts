/**
 * Round 16 Permanent Security & Privacy Regression Suite (Track 3: R06/R07/R12/R16).
 * Locks Web Crypto ECDSA P-256 enclave hardening, replay protection, strict CSP
 * headers, 5-language Customer Safe Screen anti-tip-off isolation, Zero-PII
 * scanning, and XSS/formula/JSONL injection safety.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  ATTESTATION_TTL_MS,
  assertZeroPii,
  attestDecision,
  buildAdaptionJsonl,
  bytesToBase64,
  canonicalJson,
  findPiiViolations,
  generateEnclaveKeyPair,
  keyPairFingerprint,
  runScenario,
  runSwarmEvaluation,
  signZeroPiiAttestation,
  toWebhookDecision,
  verifySignedAttestationDetailed,
  ZeroPiiViolationError,
  BUILT_IN_BASELINES,
} from '../src/engine/index';
import { conditionSpec, synthesizeStroke, withAcuteCoercion } from '../src/engine/kinematicsModel';
import { LANGS } from '../src/i18n/translations';
import { OtDeescalationShield } from '../src/components/OtDeescalationShield';
import { SdkIntegrationDrawer } from '../src/components/SdkIntegrationDrawer';
import { SwarmConsensusDag } from '../src/components/SwarmConsensusDag';

const ROOT = resolve(__dirname, '..');
const NOW = '2026-12-27T14:00:00.000Z';

describe('Round 16: Web Crypto ECDSA P-256 enclave & replay protection', () => {
  it('enforces non-extractable private key, sign-only usage, and pkcs8/jwk export rejection', async () => {
    const kp = await generateEnclaveKeyPair();
    expect(kp.privateKey.extractable).toBe(false);
    expect(kp.privateKey.usages).toEqual(['sign']);
    expect(kp.publicKey.extractable).toBe(true);
    expect(kp.publicKey.usages).toEqual(['verify']);
    await expect(globalThis.crypto.subtle.exportKey('pkcs8', kp.privateKey)).rejects.toThrow();
    await expect(globalThis.crypto.subtle.exportKey('jwk', kp.privateKey)).rejects.toThrow();

    const att = await attestDecision(runScenario('deepfake-grandchild-coercion', { nowIso: NOW }), kp, NOW);
    expect(att.publicKeyJwk).not.toHaveProperty('d');
  });

  it('produces deterministic canonicalJson across key order, undefined, -0, and throws on non-finite numbers', () => {
    const a = canonicalJson({ b: 1, a: { d: 2, c: 3 }, u: undefined, z: -0 });
    const b = canonicalJson({ a: { c: 3, d: 2 }, z: 0, b: 1 });
    expect(a).toBe(b);
    expect(a).toBe('{"a":{"c":3,"d":2},"b":1,"z":0}');
    expect(() => canonicalJson({ bad: Number.NaN })).toThrow();
    expect(() => canonicalJson({ bad: Number.POSITIVE_INFINITY })).toThrow();
  });

  it('rejects 1-byte tamper, attacker key-swap, malformed/downgrade signatures, and non-canonical base64 padding bits', async () => {
    const kp = await generateEnclaveKeyPair();
    const fp = await keyPairFingerprint(kp);
    const att = await attestDecision(runScenario('remote-access-bank-coaching', { nowIso: NOW }), kp, NOW);

    // 1. 1-byte payload tamper (re-derived canonical JSON -> bad_signature; canonical-only tamper -> canonical_mismatch)
    const tamperedPayload = { ...att.payload, policyAction: 'ALLOW' as const, httpStatus: 200 as const };
    expect(
      await verifySignedAttestationDetailed(
        { ...att, payload: tamperedPayload, canonicalJson: canonicalJson(tamperedPayload) },
        { expectedFingerprint: fp },
      ),
    ).toEqual({ valid: false, reason: 'bad_signature' });

    const bytes = new TextEncoder().encode(att.canonicalJson);
    const idx = att.canonicalJson.indexOf('COERCION_SHIELD_LOCK');
    bytes[idx] ^= 0x01;
    expect(
      await verifySignedAttestationDetailed(
        { ...att, canonicalJson: new TextDecoder().decode(bytes) },
        { expectedFingerprint: fp },
      ),
    ).toEqual({ valid: false, reason: 'canonical_mismatch' });

    // 2. Attacker keypair + swapped JWK
    const attackerKp = await generateEnclaveKeyPair();
    const forged = await signZeroPiiAttestation({ ...att.payload, policyAction: 'ALLOW', httpStatus: 200 }, attackerKp);
    expect(await verifySignedAttestationDetailed(forged, { expectedFingerprint: fp })).toEqual({
      valid: false,
      reason: 'untrusted_key',
    });

    // 3. Empty, all-zero 64-byte, truncated, algorithm downgrade, curve swap, symmetric JWK, and non-canonical padding bits
    expect((await verifySignedAttestationDetailed({ ...att, signatureB64: '' }, { expectedFingerprint: fp })).reason).toBe('malformed');
    expect(
      (await verifySignedAttestationDetailed({ ...att, signatureB64: bytesToBase64(new Uint8Array(64)) }, { expectedFingerprint: fp })).reason,
    ).toBe('bad_signature');
    expect(
      (await verifySignedAttestationDetailed({ ...att, signatureB64: `${att.signatureB64.slice(0, 84)}==` }, { expectedFingerprint: fp })).reason,
    ).toBe('malformed');
    expect(
      (await verifySignedAttestationDetailed({ ...att, algorithm: 'HS256' as typeof att.algorithm }, { expectedFingerprint: fp })).reason,
    ).toBe('malformed');
    expect(
      (await verifySignedAttestationDetailed({ ...att, algorithm: 'none' as typeof att.algorithm }, { expectedFingerprint: fp })).reason,
    ).toBe('malformed');
    expect(
      (await verifySignedAttestationDetailed({ ...att, publicKeyJwk: { ...att.publicKeyJwk, crv: 'P-384' } }, { expectedFingerprint: fp })).reason,
    ).toBe('fingerprint_mismatch');
    expect(
      (await verifySignedAttestationDetailed({ ...att, publicKeyJwk: { kty: 'oct', k: 'secret' } as JsonWebKey }, { expectedFingerprint: fp })).reason,
    ).toBe('fingerprint_mismatch');

    const b64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const flippedPadChar = b64[b64.indexOf(att.signatureB64[85]) ^ 0x01];
    const nonCanonicalSig = `${att.signatureB64.slice(0, 85)}${flippedPadChar}==`;
    expect(
      (await verifySignedAttestationDetailed({ ...att, signatureB64: nonCanonicalSig }, { expectedFingerprint: fp })).reason,
    ).toBe('malformed');
  });

  it('enforces replay protection (32-hex nonce, +5m expiresAtIso, calendar validation, expired & replayed_nonce)', async () => {
    const kp = await generateEnclaveKeyPair();
    const fp = await keyPairFingerprint(kp);
    const att = await attestDecision(runScenario('calm-utility', { nowIso: NOW }), kp, NOW);

    expect(att.payload.nonce).toMatch(/^[0-9a-f]{32}$/);
    expect(Date.parse(att.payload.expiresAtIso) - Date.parse(att.payload.issuedAtIso)).toBe(ATTESTATION_TTL_MS);

    // Impossible calendar dates rejected
    expect(() => assertZeroPii({ ...att.payload, issuedAtIso: '9999-99-99T99:99:99.000Z' })).toThrow(ZeroPiiViolationError);
    expect(() => assertZeroPii({ ...att.payload, expiresAtIso: '2026-02-30T14:05:00.000Z' })).toThrow(ZeroPiiViolationError);

    const seenNonces = new Set<string>();
    const validMs = Date.parse(NOW) + 60_000;
    expect(await verifySignedAttestationDetailed(att, { expectedFingerprint: fp, nowMs: validMs, seenNonces })).toEqual({
      valid: true,
      reason: 'ok',
    });
    expect(await verifySignedAttestationDetailed(att, { expectedFingerprint: fp, nowMs: validMs, seenNonces })).toEqual({
      valid: false,
      reason: 'replayed_nonce',
    });

    const expiredMs = Date.parse(NOW) + ATTESTATION_TTL_MS + 1;
    expect(await verifySignedAttestationDetailed(att, { expectedFingerprint: fp, nowMs: expiredMs })).toEqual({
      valid: false,
      reason: 'expired',
    });
  });
});

describe('Round 16: CSP & 8/8 security headers parity', () => {
  const REQUIRED_HEADERS = [
    'Content-Security-Policy',
    'Strict-Transport-Security',
    'X-Frame-Options',
    'X-Content-Type-Options',
    'Referrer-Policy',
    'Cross-Origin-Opener-Policy',
    'Cross-Origin-Resource-Policy',
    'Permissions-Policy',
  ] as const;

  it('locks all 8 security headers with connect-src none & style-src self across _headers, vercel.json, and index.html', () => {
    const headersFile = readFileSync(resolve(ROOT, 'public/_headers'), 'utf8');
    const vercel = JSON.parse(readFileSync(resolve(ROOT, 'vercel.json'), 'utf8')) as {
      headers: Array<{ headers: Array<{ key: string; value: string }> }>;
    };
    const indexHtml = readFileSync(resolve(ROOT, 'index.html'), 'utf8');

    const vercelMap = new Map(vercel.headers[0].headers.map((h) => [h.key, h.value]));
    for (const h of REQUIRED_HEADERS) {
      expect(headersFile).toContain(`${h}:`);
      expect(vercelMap.has(h)).toBe(true);
    }

    const csp = vercelMap.get('Content-Security-Policy') ?? '';
    expect(csp).toContain("connect-src 'none'");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(headersFile).toContain("connect-src 'none'");
    expect(headersFile).toContain("style-src 'self'");
    expect(indexHtml).toContain("connect-src 'none'");
    expect(indexHtml).toContain("style-src 'self'");
  });
});

describe('Round 16: 5-language Customer Safe Screen anti-tip-off isolation', () => {
  const ALARM_TERMS = [
    'scam', 'fraud', 'coerc', 'duress', 'takeover', 'attacker', 'scammer', 'hacker',
    'police', 'arrest', 'anydesk', 'teamviewer', 'remote', 'ransom', 'kidnap', 'bail',
    'silent_guardian_hold', 'coercion_shield_lock',
    '詐騙', '騙案', '騙徒', '欺詐', '脅迫', '威脅', '勒索', '綁架', '警察', '遙距', '遠端', '黑客', '攻擊者',
    '诈骗', '骗局', '骗子', '欺诈', '胁迫', '威胁', '勒索', '绑架', '警察', '远程', '黑客', '攻击者',
    '詐欺', '脅迫', '脅威', '恐喝', '誘拐', '警察', '遠隔', '乗っ取り', '攻撃者', 'ハッカー',
    'estafa', 'estafador', 'fraude', 'coacción', 'coerción', 'secuestro', 'policía', 'atacante', 'remoto',
  ];

  it.each(['deepfake-grandchild-coercion', 'remote-access-bank-coaching'] as const)(
    '%s customer-only view emits 0 alarm words, 0 enclave pane, and 0 data-action leak across all 5 languages',
    (scenarioId) => {
      const run = runScenario(scenarioId, { nowIso: NOW });
      for (const lang of LANGS) {
        const html = renderToString(
          createElement(OtDeescalationShield, {
            decision: run,
            transfer: run.scenario.transfer,
            context: run.context,
            lang,
            defaultViewMode: 'customer',
          }),
        );
        expect(html).toContain('data-testid="shield-customer-pane"');
        expect(html).not.toContain('data-testid="shield-enclave-pane"');
        expect(html).not.toContain('data-action=');
        expect(html).not.toContain('kt-tipoff-badge');

        const paneHtml = html.slice(html.indexOf('data-testid="shield-customer-pane"')).toLowerCase();
        const visibleText = paneHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
        for (const term of ALARM_TERMS) {
          expect(visibleText, `visible leak "${term}" (${lang}, ${scenarioId})`).not.toContain(term.toLowerCase());
          expect(paneHtml, `HTML attr leak "${term}" (${lang}, ${scenarioId})`).not.toContain(term.toLowerCase());
        }
      }
    },
  );
});

describe('Round 16: Zero-PII regex hardening, XSS escaping, and formula/JSONL injection safety', () => {
  it('catches lowercase HKID, 8-digit local HK phone, and dashed 9-digit HK account numbers', () => {
    expect(() => assertZeroPii({ regulatoryBindings: ['a123456(7)'] })).toThrow(ZeroPiiViolationError);
    expect(() => assertZeroPii({ regulatoryBindings: ['9123-4567'] })).toThrow(ZeroPiiViolationError);
    expect(() => assertZeroPii({ regulatoryBindings: ['12-345678-9'] })).toThrow(ZeroPiiViolationError);
    expect(findPiiViolations('a123456(7)').some((v) => v.includes('hkid'))).toBe(true);
    expect(findPiiViolations('9123-4567').some((v) => v.includes('phone'))).toBe(true);
    expect(findPiiViolations('12-345678-9').some((v) => v.includes('hk_bank_account'))).toBe(true);
  });

  it('redacts PII/XSS/formula payloads across webhook, attestation, JSONL, and escapes DOM/SDK output cleanly', async () => {
    const payloads = [
      'A123456(7)', 'a123456(7)', '012-883-1-045912-8', '12-345678-9', '+852 9123 4567', '9123-4567',
      'Chan Tai Man', '$48,291.50', '<img src=x onerror=alert(1)>', 'javascript:alert(1)',
      '</script><script>alert(1)</script>', 'foo\u2028bar\u2029baz', "=CMD|' /C calc'!A0",
      '+1+1', '-1+1', '@SUM(1+1)', '\t\r\n\x1b[31mRED\x1b[0m',
    ];
    const poisonedRun = runSwarmEvaluation({
      samples: synthesizeStroke(withAcuteCoercion(conditionSpec('neurotypical', 999))),
      baseline: { ...BUILT_IN_BASELINES.neurotypical, id: "x';alert(1);//<img src=x onerror=alert(1)>" },
      transfer: {
        amountUsd: 48_291.5,
        currency: 'USD',
        isNewPayee: true,
        channel: 'wire',
        payeeCategory: 'unknown_individual',
        callOrChatTranscript: `Install AnyDesk! ${payloads.join(' ')}`,
        dailyLimitUsd: 50_000,
        priorDailySpendUsd: 0,
      },
      nowIso: NOW,
    });

    const webhookJson = JSON.stringify(toWebhookDecision(poisonedRun));
    const kp = await generateEnclaveKeyPair();
    const att = await attestDecision(poisonedRun, kp, NOW);
    const attJson = JSON.stringify(att);

    const runWithSepDrivers = {
      ...poisonedRun,
      duress: { ...poisonedRun.duress, drivers: ['=CMD|calc', 'a\u2028b\u2029c', '\x1b[31mRED\x1b[0m'] },
    };
    const adaption = buildAdaptionJsonl([
      { decision: runWithSepDrivers, transfer: { amountUsd: 48_291.5, channel: 'wire', payeeCategory: 'unknown_individual', isNewPayee: true }, scenarioId: 'remote-access-bank-coaching' },
    ]);

    for (const needle of payloads) {
      const trimmed = needle.trim();
      if (!trimmed) continue;
      expect(webhookJson).not.toContain(trimmed);
      expect(attJson).not.toContain(trimmed);
      expect(adaption.jsonl).not.toContain(trimmed);
    }

    // Line separators escaped in JSONL & valid 1-line JSONL output
    expect(adaption.jsonl).not.toContain('\u2028');
    expect(adaption.jsonl).not.toContain('\u2029');
    expect(adaption.jsonl).not.toContain('\x1b');
    const lines = adaption.jsonl.trim().split('\n');
    expect(lines).toHaveLength(1);
    expect(() => JSON.parse(lines[0])).not.toThrow();

    // React DOM rendering escapes XSS tags and SDK serializes baselineProfileId safely
    const shieldHtml = renderToString(
      createElement(OtDeescalationShield, {
        decision: poisonedRun,
        transfer: {
          amountUsd: 48_291.5,
          currency: 'USD',
          isNewPayee: true,
          channel: 'wire',
          payeeCategory: 'unknown_individual',
          callOrChatTranscript: payloads.join(' '),
          dailyLimitUsd: 50_000,
          priorDailySpendUsd: 0,
        },
        lang: 'en',
      }),
    );
    const dagHtml = renderToString(createElement(SwarmConsensusDag, { decision: poisonedRun, lang: 'en' }));
    const sdkHtml = renderToString(
      createElement(SdkIntegrationDrawer, {
        decision: poisonedRun,
        attestation: att,
        scenarioId: 'remote-access-bank-coaching',
        lang: 'en',
      }),
    );

    for (const html of [shieldHtml, dagHtml, sdkHtml]) {
      expect(html).not.toContain('<img src=x');
      expect(html).not.toContain('<script>alert');
      expect(html).not.toMatch(/\sstyle="/);
    }
    // baselineProfileId uses JSON.stringify (double-quoted JSON string rather than broken single-quote literal)
    expect(sdkHtml).toContain('baselineProfileId: &quot;');
  });
});
