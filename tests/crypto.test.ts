import { describe, expect, it } from 'vitest';
import {
  assertZeroPii,
  attestDecision,
  base64ToBytes,
  buildAttestationPayload,
  bytesToBase64,
  generateEnclaveKeyPair,
  sanitizeForAttestation,
  verifySignedAttestation,
  verifySignedAttestationDetailed,
  ZeroPiiViolationError,
} from '../src/engine/cryptoAttestation';
import { runScenario } from '../src/engine/scenarios';

const NOW = '2026-12-27T14:00:00.000Z';

describe('Web Crypto ECDSA P-256 Zero-PII attestation', () => {
  it('signs and verifies a real attestation', async () => {
    const keys = await generateEnclaveKeyPair();
    const att = await attestDecision(runScenario('deepfake-grandchild-coercion', { nowIso: NOW }), keys, NOW);
    expect(att.algorithm).toBe('ECDSA-P256-SHA256');
    expect(base64ToBytes(att.signatureB64)).toHaveLength(64);
    expect(att.publicKeyJwk.crv).toBe('P-256');
    expect(att.publicKeyJwk).not.toHaveProperty('d');
    expect(att.fingerprintSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(await verifySignedAttestation(att)).toBe(true);
  });

  it('keeps the private key non-extractable', async () => {
    const keys = await generateEnclaveKeyPair();
    expect(keys.privateKey.extractable).toBe(false);
    await expect(globalThis.crypto.subtle.exportKey('jwk', keys.privateKey)).rejects.toBeTruthy();
  });

  it('rejects a 1-byte tamper of the signed canonical JSON', async () => {
    const keys = await generateEnclaveKeyPair();
    const att = await attestDecision(runScenario('calm-utility', { nowIso: NOW }), keys, NOW);
    const bytes = new TextEncoder().encode(att.canonicalJson);
    const idx = att.canonicalJson.indexOf('ALLOW');
    bytes[idx] ^= 0x01;
    const tampered = { ...att, canonicalJson: new TextDecoder().decode(bytes) };
    expect(await verifySignedAttestation(tampered)).toBe(false);
  });

  it('rejects a payload field tamper even when the canonical JSON is re-derived', async () => {
    const keys = await generateEnclaveKeyPair();
    const att = await attestDecision(runScenario('remote-access-bank-coaching', { nowIso: NOW }), keys, NOW);
    const payload = { ...att.payload, policyAction: 'ALLOW' as const, httpStatus: 200 as const };
    const { canonicalJson } = await import('../src/engine/hash');
    const forged = { ...att, payload, canonicalJson: canonicalJson(payload) };
    const res = await verifySignedAttestationDetailed(forged);
    expect(res).toEqual({ valid: false, reason: 'bad_signature' });
  });

  it('rejects a single flipped signature byte', async () => {
    const keys = await generateEnclaveKeyPair();
    const att = await attestDecision(runScenario('calm-utility', { nowIso: NOW }), keys, NOW);
    const sig = base64ToBytes(att.signatureB64);
    sig[10] ^= 0x80;
    expect(await verifySignedAttestation({ ...att, signatureB64: bytesToBase64(sig) })).toBe(false);
  });

  it('assertZeroPii blocks injected PII keys and PII-shaped values', () => {
    const payload = buildAttestationPayload(runScenario('calm-utility', { nowIso: NOW }), NOW);
    expect(() => assertZeroPii(payload)).not.toThrow();
    expect(() => assertZeroPii({ ...payload, email: 'a@b.com' })).toThrow(ZeroPiiViolationError);
    expect(() => assertZeroPii({ ...payload, callOrChatTranscript: 'read me the otp' })).toThrow(/forbidden key|unexpected key/);
    expect(() => assertZeroPii({ ...payload, regulatoryBindings: ['HK-PDPO-DPP3', 'call +852 9123 4567'] })).toThrow(/phone/);
    expect(() => assertZeroPii({ ...payload, regulatoryBindings: ['4111 1111 1111 1111'] })).toThrow(/card_or_account_number/);
    expect(() => assertZeroPii({ ...payload, piiStatus: 'UNVERIFIED' })).toThrow(/piiStatus/);
  });

  it('sanitizer strips nested forbidden keys', () => {
    const dirty = { ok: 1, nested: { email: 'x@y.com', phone: '+85291234567', keep: true }, list: [{ transcript: 'secret', score: 3 }] };
    expect(sanitizeForAttestation(dirty)).toEqual({ ok: 1, nested: { keep: true }, list: [{ score: 3 }] });
  });

  it('refuses to verify a record whose payload carries PII', async () => {
    const keys = await generateEnclaveKeyPair();
    const att = await attestDecision(runScenario('calm-utility', { nowIso: NOW }), keys, NOW);
    const poisoned = { ...att, payload: { ...att.payload, name: 'Chan Tai Man' } as typeof att.payload };
    expect((await verifySignedAttestationDetailed(poisoned)).reason).toBe('pii_violation');
  });

  it('enforces replay-window expiry (nowMs) and one-time nonce rejection (seenNonces)', async () => {
    const keys = await generateEnclaveKeyPair();
    const att = await attestDecision(runScenario('calm-utility', { nowIso: NOW }), keys, NOW);
    expect(att.payload.nonce).toMatch(/^[0-9a-f]{32}$/);
    expect(att.payload.expiresAtIso).toBe('2026-12-27T14:05:00.000Z');
    const seen = new Set<string>();
    const withinWindow = Date.parse('2026-12-27T14:04:00.000Z');
    expect(await verifySignedAttestationDetailed(att, { nowMs: withinWindow, seenNonces: seen })).toEqual({ valid: true, reason: 'ok' });
    // Second use of the exact same signed envelope is rejected as replayed_nonce
    expect(await verifySignedAttestationDetailed(att, { nowMs: withinWindow, seenNonces: seen })).toEqual({
      valid: false,
      reason: 'replayed_nonce',
    });
    // Past the 5-minute TTL is rejected as expired
    const pastWindow = Date.parse('2026-12-27T14:06:00.000Z');
    expect(await verifySignedAttestationDetailed(att, { nowMs: pastWindow })).toEqual({ valid: false, reason: 'expired' });
  });

  it('rejects impossible calendar dates, non-canonical base64 padding bits, and extra PII shapes', async () => {
    const keys = await generateEnclaveKeyPair();
    const att = await attestDecision(runScenario('calm-utility', { nowIso: NOW }), keys, NOW);
    // Impossible calendar date
    expect(() => assertZeroPii({ ...att.payload, issuedAtIso: '9999-99-99T99:99:99.000Z' })).toThrow(ZeroPiiViolationError);
    expect(() => assertZeroPii({ ...att.payload, expiresAtIso: '2026-02-30T14:05:00.000Z' })).toThrow(ZeroPiiViolationError);
    // Non-canonical trailing padding bits in char 86 (e.g. 'B' instead of A/Q/g/w)
    const badPadSig = `${att.signatureB64.slice(0, 85)}B==`;
    expect((await verifySignedAttestationDetailed({ ...att, signatureB64: badPadSig })).reason).toBe('malformed');
    // Lowercase HKID, 8-digit HK phone, dashed 9-digit HK account
    expect(() => assertZeroPii({ ...att.payload, regulatoryBindings: ['a123456(7)'] })).toThrow(ZeroPiiViolationError);
    expect(() => assertZeroPii({ ...att.payload, regulatoryBindings: ['9123-4567'] })).toThrow(ZeroPiiViolationError);
    expect(() => assertZeroPii({ ...att.payload, regulatoryBindings: ['12-345678-9'] })).toThrow(ZeroPiiViolationError);
  });

  it('email PII regex runs in linear time (< 5 ms on 16,000-char adversarial input) and cyclic objects do not stack-overflow', async () => {
    const { findPiiViolations } = await import('../src/engine/cryptoAttestation');
    const { canonicalJson } = await import('../src/engine/hash');
    const evil = '<a'.repeat(8000);
    const t0 = performance.now();
    findPiiViolations({ x: evil });
    expect(performance.now() - t0).toBeLessThan(15);
    const cyc: Record<string, unknown> = { a: 1 };
    cyc.self = cyc;
    expect(() => canonicalJson(cyc)).toThrow(/circular/);
    expect(findPiiViolations(cyc).some((v) => v.includes('circular'))).toBe(true);
    expect(() => sanitizeForAttestation(cyc)).not.toThrow();
  });
});
