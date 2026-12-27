/**
 * Zero-PII attestation: ECDSA P-256 / SHA-256 via Web Crypto. The private key
 * is generated non-extractable (enclave-style) and never leaves the tab.
 * The payload is whitelisted, scanned for PII-shaped values, canonicalised
 * (sorted-key JSON) and signed. Verification re-canonicalises the payload,
 * so a single changed byte in either the payload or the signature fails.
 */
import type { PolicyDecision, SignedAttestation, ZeroPiiAttestationPayload } from '../types/kinetrust';
import { bytesToHex, canonicalJson, sha256Hex } from './hash';

const ALGO = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const SIGN = { name: 'ECDSA', hash: 'SHA-256' } as const;
/** Default attestation replay-window lifetime (5 minutes). */
export const ATTESTATION_TTL_MS = 5 * 60 * 1000;
const MAX_ATTESTATION_TTL_MS = 24 * 60 * 60 * 1000;

export const ATTESTATION_KEYS: ReadonlyArray<keyof ZeroPiiAttestationPayload> = [
  'schema',
  'attestationId',
  'nonce',
  'issuedAtIso',
  'expiresAtIso',
  'policyAction',
  'httpStatus',
  'duressProbability',
  'contextRiskScore',
  'chronicBaselineEquityProtected',
  'regulatoryBindings',
  'agentConsensusHash',
  'piiStatus',
];

/** Keys that may never appear anywhere in an exported object (compared lowercase, separators removed). */
export const FORBIDDEN_KEYS = [
  'name', 'fullname', 'firstname', 'lastname', 'email', 'phone', 'mobile', 'tel', 'address', 'postcode',
  'iban', 'accountnumber', 'account', 'sortcode', 'cardnumber', 'pan', 'cvv', 'cvc', 'otp', 'password', 'pin',
  'hkid', 'ssn', 'passport', 'dob', 'dateofbirth', 'transcript', 'callorchattranscript', 'normalizedtext',
  'matchedspans', 'payee', 'payeename', 'beneficiary', 'ip', 'ipaddress', 'deviceid', 'samples', 'rawseries',
  'filteredseries', 'latitude', 'longitude', 'geo', 'amountusd', 'amount', 'faceimage', 'frame', 'video',
];

const PII_VALUE_PATTERNS: Array<[string, RegExp]> = [
  ['email', /(?<![^\s@])[^\s@]{1,64}@[^\s@.]{1,255}(?:\.[^\s@.]{1,63})*\.[a-z]{2,24}/i],
  ['card_or_account_number', /(?<![0-9a-f])\d(?:[ -]?\d){12,18}(?![0-9a-f])/i],
  ['hk_bank_account', /(?<![0-9a-f])(?:\d{2,3}-\d{6}-\d{1,3}|\d{3}[ -]?\d{6}[ -]?\d{3})(?![0-9a-f])/i],
  ['long_digit_run', /(?<![0-9a-f])\d{9,}(?![0-9a-f])/i],
  ['phone', /(?<![0-9a-f])(?:\+?\d{1,3}[ -]?\d{4}[ -]?\d{4}|\b[4-9]\d{3}[- ]?\d{4}\b)(?![0-9a-f])/i],
  ['hkid', /(?<![0-9a-z])[a-z]{1,2}\d{6}\(?[0-9a]\)?(?![0-9a-z])/i],
  ['iban', /\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/],
];

export class ZeroPiiViolationError extends Error {
  constructor(public readonly violations: string[]) {
    super(`Zero-PII violation: ${violations.join('; ')}`);
    this.name = 'ZeroPiiViolationError';
  }
}

/** Prototype-pollution vectors: never copied, always reported. */
const PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const normKey = (k: string) => k.toLowerCase().replace(/[^a-z0-9]/g, '');
const FORBIDDEN = new Set(FORBIDDEN_KEYS);

/** Parse a strict UTC ISO-8601 timestamp and reject impossible calendar dates (e.g. month 99). */
export function parseValidUtcIso(value: unknown): number | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(value)) return null;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return null;
  const canonical = new Date(ms).toISOString();
  const normalized = value.includes('.') ? value : value.replace(/Z$/, '.000Z');
  return canonical === normalized ? ms : null;
}

/** Generate a 128-bit cryptographic nonce (32 lowercase hex chars). */
export function generateNonceHex(): string {
  const buf = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(buf);
  } else {
    throw new Error('Web Crypto getRandomValues unavailable');
  }
  return bytesToHex(buf);
}

/** Recursively collect forbidden keys / PII-shaped string values (cyclic-safe). */
export function findPiiViolations(
  value: unknown,
  path = '$',
  skipValueScan: ReadonlySet<string> = new Set(),
  seen: WeakSet<object> = new WeakSet(),
): string[] {
  const out: string[] = [];
  if (value && typeof value === 'object') {
    if (seen.has(value)) return [`circular reference at ${path}`];
    seen.add(value);
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => out.push(...findPiiViolations(v, `${path}[${i}]`, skipValueScan, seen)));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN.has(normKey(k))) out.push(`forbidden key ${path}.${k}`);
      if (PROTO_KEYS.has(k)) out.push(`prototype-pollution key ${path}.${k}`);
      out.push(...findPiiViolations(v, `${path}.${k}`, skipValueScan, seen));
    }
  } else if (typeof value === 'string' && !skipValueScan.has(path)) {
    for (const [label, re] of PII_VALUE_PATTERNS) if (re.test(value)) out.push(`${label}-shaped value at ${path}`);
  }
  if (value && typeof value === 'object') seen.delete(value);
  return out;
}

/** Drop forbidden keys recursively (sanitiser for exports, cyclic-safe). */
export function sanitizeForAttestation<T>(value: T, seen: WeakSet<object> = new WeakSet()): T {
  if (value && typeof value === 'object') {
    if (seen.has(value)) return undefined as T;
    seen.add(value);
  }
  try {
    if (Array.isArray(value)) return value.map((v) => sanitizeForAttestation(v, seen)) as T;
    if (value && typeof value === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (PROTO_KEYS.has(k) || FORBIDDEN.has(normKey(k))) continue;
        const clean = sanitizeForAttestation(v, seen);
        if (clean !== undefined) {
          Object.defineProperty(out, k, { value: clean, enumerable: true, writable: true, configurable: true });
        }
      }
      return out as T;
    }
    return value;
  } finally {
    if (value && typeof value === 'object') seen.delete(value);
  }
}

/** Throws ZeroPiiViolationError unless the payload is exactly the whitelisted schema with no PII. */
export function assertZeroPii(payload: unknown): asserts payload is ZeroPiiAttestationPayload {
  const violations: string[] = [];
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new ZeroPiiViolationError(['payload is not an object']);
  const obj = payload as Record<string, unknown>;
  for (const k of Object.keys(obj)) if (!ATTESTATION_KEYS.includes(k as keyof ZeroPiiAttestationPayload)) violations.push(`unexpected key ${k}`);
  for (const k of ATTESTATION_KEYS) if (!(k in obj)) violations.push(`missing key ${k}`);
  if (obj.schema !== 'kinetrust.attestation.v1') violations.push('schema mismatch');
  if (obj.piiStatus !== 'ZERO_PII_VERIFIED') violations.push('piiStatus mismatch');
  if (typeof obj.agentConsensusHash !== 'string' || !/^[0-9a-f]{64}$/.test(obj.agentConsensusHash)) violations.push('agentConsensusHash must be 64 hex chars');
  if (typeof obj.attestationId !== 'string' || !/^att_[0-9a-f]{24}$/.test(obj.attestationId)) violations.push('attestationId format');
  if (typeof obj.nonce !== 'string' || !/^[0-9a-f]{32}$/.test(obj.nonce)) violations.push('nonce must be 32 hex chars');
  if (typeof obj.duressProbability !== 'number' || !Number.isFinite(obj.duressProbability) || obj.duressProbability < 0 || obj.duressProbability > 1) violations.push('duressProbability out of range');
  if (typeof obj.contextRiskScore !== 'number' || !Number.isInteger(obj.contextRiskScore) || obj.contextRiskScore < 0 || obj.contextRiskScore > 100) violations.push('contextRiskScore out of range');
  if (![200, 202, 403].includes(obj.httpStatus as number)) violations.push('httpStatus invalid');
  if (!['ALLOW', 'STEP_UP_GROUNDING', 'SILENT_GUARDIAN_HOLD', 'COERCION_SHIELD_LOCK'].includes(obj.policyAction as string)) violations.push('policyAction invalid');
  if (typeof obj.chronicBaselineEquityProtected !== 'boolean') violations.push('chronicBaselineEquityProtected must be boolean');
  const issuedMs = parseValidUtcIso(obj.issuedAtIso);
  if (issuedMs === null) violations.push('issuedAtIso format');
  const expiresMs = parseValidUtcIso(obj.expiresAtIso);
  if (expiresMs === null) violations.push('expiresAtIso format');
  if (issuedMs !== null && expiresMs !== null && (expiresMs <= issuedMs || expiresMs - issuedMs > MAX_ATTESTATION_TTL_MS)) {
    violations.push('expiresAtIso window invalid');
  }
  if (!Array.isArray(obj.regulatoryBindings) || !obj.regulatoryBindings.every((t) => typeof t === 'string' && /^[A-Z0-9][A-Z0-9/.-]{1,47}$/.test(t))) violations.push('regulatoryBindings must be tag codes');
  violations.push(
    ...findPiiViolations(
      obj,
      '$',
      new Set(['$.agentConsensusHash', '$.attestationId', '$.nonce', '$.issuedAtIso', '$.expiresAtIso']),
    ),
  );
  if (violations.length) throw new ZeroPiiViolationError(violations);
}

export function buildAttestationPayload(
  decision: PolicyDecision,
  issuedAtIso = new Date().toISOString(),
  opts: { nonce?: string; ttlMs?: number } = {},
): ZeroPiiAttestationPayload {
  const issuedMs = parseValidUtcIso(issuedAtIso);
  if (issuedMs === null) throw new ZeroPiiViolationError(['issuedAtIso format']);
  const ttlMs = opts.ttlMs ?? ATTESTATION_TTL_MS;
  const expiresAtIso = new Date(issuedMs + ttlMs).toISOString();
  const nonce = opts.nonce ?? generateNonceHex();
  const payload: ZeroPiiAttestationPayload = {
    schema: 'kinetrust.attestation.v1',
    attestationId: `att_${sha256Hex(`${decision.agentConsensusHash}|${issuedAtIso}|${nonce}`).slice(0, 24)}`,
    nonce,
    issuedAtIso,
    expiresAtIso,
    policyAction: decision.action,
    httpStatus: decision.httpStatus,
    duressProbability: Math.round(decision.duress.duressProbability * 1e4) / 1e4,
    contextRiskScore: decision.context.contextRiskScore,
    chronicBaselineEquityProtected: decision.equityOverrideApplied,
    regulatoryBindings: [...decision.regulatoryTags],
    agentConsensusHash: decision.agentConsensusHash,
    piiStatus: 'ZERO_PII_VERIFIED',
  };
  assertZeroPii(payload);
  return payload;
}

function subtle(): SubtleCrypto {
  const s = globalThis.crypto?.subtle;
  if (!s) throw new Error('Web Crypto SubtleCrypto unavailable (requires a secure context)');
  return s;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Non-extractable private key; public key is always exportable. */
export async function generateEnclaveKeyPair(): Promise<CryptoKeyPair> {
  return subtle().generateKey(ALGO, false, ['sign', 'verify']) as Promise<CryptoKeyPair>;
}

export async function publicKeyFingerprint(jwk: JsonWebKey): Promise<string> {
  return sha256Hex(canonicalJson({ crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y }));
}

export async function signZeroPiiAttestation(payload: ZeroPiiAttestationPayload, keyPair: CryptoKeyPair): Promise<SignedAttestation> {
  assertZeroPii(payload);
  const canonical = canonicalJson(payload);
  const sig = await subtle().sign(SIGN, keyPair.privateKey, new TextEncoder().encode(canonical));
  const jwk = await subtle().exportKey('jwk', keyPair.publicKey);
  const publicKeyJwk: JsonWebKey = { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, ext: true, key_ops: ['verify'] };
  return {
    payload,
    canonicalJson: canonical,
    signatureB64: bytesToBase64(new Uint8Array(sig)),
    publicKeyJwk,
    algorithm: 'ECDSA-P256-SHA256',
    fingerprintSha256: await publicKeyFingerprint(publicKeyJwk),
  };
}

export interface VerificationResult {
  valid: boolean;
  reason:
    | 'ok'
    | 'canonical_mismatch'
    | 'bad_signature'
    | 'pii_violation'
    | 'malformed'
    | 'fingerprint_mismatch'
    | 'untrusted_key'
    | 'expired'
    | 'replayed_nonce';
}

export interface VerifyOptions {
  /**
   * Trust anchor: SHA-256 fingerprint of the enclave public key pinned at session
   * start (or registered with the bank). Without it, verification only proves
   * self-consistency; anyone can sign a forged envelope with their own key.
   */
  expectedFingerprint?: string;
  /** Optional wall clock (ms since epoch) to enforce `expiresAtIso` replay window. */
  nowMs?: number;
  /** Optional replay cache; records verified nonces and rejects duplicates as `replayed_nonce`. */
  seenNonces?: Set<string>;
}

// 64-byte P-256 raw signature in canonical base64 (512 bits -> 4 trailing zero padding bits: A/Q/g/w).
const CANONICAL_P256_SIG_B64 = /^[A-Za-z0-9+/]{85}[AQgw]==$/;

export async function verifySignedAttestationDetailed(att: SignedAttestation, opts: VerifyOptions = {}): Promise<VerificationResult> {
  try {
    if (!att || typeof att !== 'object') return { valid: false, reason: 'malformed' };
    if (att.algorithm !== 'ECDSA-P256-SHA256') return { valid: false, reason: 'malformed' };
    if (typeof att.signatureB64 !== 'string' || !CANONICAL_P256_SIG_B64.test(att.signatureB64)) return { valid: false, reason: 'malformed' };
    try {
      assertZeroPii(att.payload);
    } catch {
      return { valid: false, reason: 'pii_violation' };
    }
    if (canonicalJson(att.payload) !== att.canonicalJson) return { valid: false, reason: 'canonical_mismatch' };
    if ((await publicKeyFingerprint(att.publicKeyJwk)) !== att.fingerprintSha256) return { valid: false, reason: 'fingerprint_mismatch' };
    if (opts.expectedFingerprint !== undefined && opts.expectedFingerprint !== att.fingerprintSha256) return { valid: false, reason: 'untrusted_key' };
    const key = await subtle().importKey('jwk', { kty: att.publicKeyJwk.kty, crv: att.publicKeyJwk.crv, x: att.publicKeyJwk.x, y: att.publicKeyJwk.y, ext: true }, ALGO, true, ['verify']);
    const ok = await subtle().verify(SIGN, key, base64ToBytes(att.signatureB64), new TextEncoder().encode(att.canonicalJson));
    if (!ok) return { valid: false, reason: 'bad_signature' };
    if (opts.nowMs !== undefined) {
      const expiresMs = parseValidUtcIso(att.payload.expiresAtIso);
      if (expiresMs === null || opts.nowMs > expiresMs) return { valid: false, reason: 'expired' };
    }
    if (opts.seenNonces) {
      if (opts.seenNonces.has(att.payload.nonce)) return { valid: false, reason: 'replayed_nonce' };
      opts.seenNonces.add(att.payload.nonce);
    }
    return { valid: true, reason: 'ok' };
  } catch {
    return { valid: false, reason: 'malformed' };
  }
}

export async function verifySignedAttestation(att: SignedAttestation, opts: VerifyOptions = {}): Promise<boolean> {
  return (await verifySignedAttestationDetailed(att, opts)).valid;
}

/** Fingerprint of a live key pair's public key — pin this as the trust anchor. */
export async function keyPairFingerprint(keyPair: CryptoKeyPair): Promise<string> {
  const jwk = await subtle().exportKey('jwk', keyPair.publicKey);
  return publicKeyFingerprint(jwk);
}

/** Convenience: decision → payload → signed attestation. */
export async function attestDecision(decision: PolicyDecision, keyPair: CryptoKeyPair, issuedAtIso?: string): Promise<SignedAttestation> {
  return signZeroPiiAttestation(buildAttestationPayload(decision, issuedAtIso), keyPair);
}
