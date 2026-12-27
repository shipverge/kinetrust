# KineTrust (動信護盾)

**Zero-PII On-Device Neuro-Motor Coercion Firewall & Multi-Agent AI Identity Governance**

> **Holds coerced payments. Never declines a human tremor.**
> Built for **ForgeHacks December 2026** (`AI + Cybersecurity` Track & **The Vixentio Multi-Agent Prize**) — 100% browser-enclave execution under `Content-Security-Policy: connect-src 'none'; style-src 'self'`.

![KineTrust Overview Card](public/og-card.png)

---

## Executive Summary

Authorized Push Payment (APP) coercion scams — where criminals coach victims live over AI deepfake voice calls or remote-access tools (`AnyDesk`) into authorizing irreversible bank transfers — bypass FaceID, passkeys (`FIDO2`), and SMS OTPs 100% of the time because the legitimate account holder physically unlocks the device. Meanwhile, legacy cloud behavioral biometrics stream invasive pointer/keystroke telemetry off-device and misclassify **~11.8 million Parkinson's disease** (`4–6 Hz`) and **~70+ million Essential Tremor** (`6–9 Hz`) users as anomalous bots or account takeovers (**95.3% false-alarm rate** in population-norm baselines).

**KineTrust (動信護盾)** resolves both failures simultaneously inside a zero-network browser enclave:

1. **Spectral Neuro-Motor Separation (`KineSense` + `EthosOT`)**: Uniform 60 Hz resampling, clean-room One-Euro (`1€`) trajectory filtering (Casiez et al., CHI 2012), Savitzky–Golay (`window=15`) dimensionless log-jerk, and 128-point Radix-2 Cooley–Tukey velocity FFT separate **chronic 4–6 Hz Parkinsonian / 6–9 Hz Essential Tremor baselines** from **acute 9–14 Hz sympathetic adrenergic bursts (`adrenergicRmsPx`) + mid-stroke coaching pauses**.
2. **Adversarial Multilingual Scam-Context NLP (`LexGuard`)**: NFKC-normalized 5-locale (`English`, `繁體中文 / 粵語`, `简体中文`, `日本語`, `Español`) social-engineering detector preserving Japanese voiced kana (`\u3099\u309A`), folding Spanish diacritics, and defeating invisible Unicode (`\p{Cf}`, `VS16`, `TAG`, Hangul fillers, `U+202E` RLO), smart apostrophes (`U+2019`), CJK/punctuation spacers (`安/全/戶/口`, `・`), and spaced digit-leetspeak (`0 T P`).
3. **4-Agent Deterministic Consensus Bus (`AegisArbiter`)**: Coordinates `KineSense`, `LexGuard`, `EthosOT`, and `AegisArbiter` locally in sub-milliseconds with microsecond timing (`performance.now()`), explicit disagreement logging, formal **Neuro-Equity Veto** (`95.3% → 3.6%` false-alarm drop on calm Parkinson's payments → `HTTP 200 ALLOW`), **Dual-Superposition Safety** (`99%` detection when coercion overlays Parkinson's tremor → `HTTP 202 HOLD`), and **Silent-Call Motor Escalation** when transcript text is empty.
4. **Scammer-Safe Dual-View OT De-Escalation (`HTTP 202 Silent Guardian Hold`)**: Prevents tipping off an attacker watching via screen-share by showing a calm, neutral institutional clearing screen + 4-second Occupational Therapy box-breathing pacer on the customer surface, while isolating forensic red flags and **Zero-PII Trusted Guardian Co-Sign** inside the bank enclave view.
5. **Replay-Protected Cryptographic Zero-PII Attestation (`kinetrust.attestation.v1`)**: Signs minimal-disclosure verdict envelopes via non-extractable Web Crypto **ECDSA P-256 / SHA-256** (`ES256`) pinned to an enclave trust-anchor fingerprint (`expectedFingerprint`) with **128-bit cryptographic `nonce` + 5-minute `expiresAtIso` replay protection**, rejecting 1-byte payload tampering (`bad_signature`), attacker key-swap forgeries (`untrusted_key`), expired tokens (`expired`), and replayed nonces (`replayed_nonce`).

---

## 60-Second Interactive Judge Walkthrough

Launch the app (`npm run dev` or the live deployment) and use the **60-Second Interactive Judge Walkthrough** banner at the top of the workspace:

1. **Step 1 — Parkinson's 5.2 Hz Zero False-Decline (`Safe Transfer Check`)**: Inspect `parkinsons-clinic-safe`. Legacy population-norm biometrics flag `95.3%` (account locked); `EthosOT` verifies chronic `4–6 Hz` baseline match (`3.6%` person-relative duress) → **`HTTP 200 ALLOW`**. Toggle the **Dual-Superposition Stress Test** right below it to verify that a Parkinson's patient *under actual coercion* (`11.5 Hz` adrenergic spike) is still caught at **`99% ACUTE_DURESS`**.
2. **Step 2 — Deepfake Coercion & Scammer-Safe OT Shield (`OT Shield & Privacy`)**: Trigger `deepfake-grandchild` (`$4,800` / `HK$37,500` new payee) → **`HTTP 202 SILENT_GUARDIAN_HOLD`**. Compare the **Customer Safe Screen** (neutral clearing hold + 4s OT breathing ring) side-by-side with the **Bank Enclave & Zero-PII Guardian Console**.
3. **Step 3 — Live 4-Agent Consensus DAG (`4-Agent Swarm & ECDSA`)**: Inspect the SVG deliberation graph (`KineSense → LexGuard → EthosOT → AegisArbiter`), per-agent millisecond timings, equity override callout, and filterable `SwarmMessage` bus transcript.
4. **Step 4 — Live ECDSA P-256 1-Byte Tamper & Key-Swap Attack (`4-Agent Swarm & ECDSA`)**: Click **Simulate 1-Byte Payload Tamper** (`ECDSA P-256 VALID` flips instantly to `TAMPER DETECTED — bad_signature`) and **Simulate Attacker Key-Swap** (`UNTRUSTED KEY — untrusted_key`), then restore the authentic envelope.
5. **Step 5 — Enterprise SDK, BioCatch $1.3B Moat & 5-Year Bank ROI (`Enterprise SDK & ROI`)**: Explore `@kinetrust/edge-sdk`, sanitized `toWebhookDecision()` Open-Banking headers, W3C VC 2.0 AI-Agent payout guard, SHA-256 **Adaption Labs `.jsonl`** export, and the interactive 5-Year Bank ROI Simulator (`UK PSR PS24/7`, `HKMA Money Safe`, `Singapore MAS SRF`).

Also try the top-bar accessibility & localization controls at any time:
- **OT Calm Mode** (`Atkinson Hyperlegible` 20px typography, `>=56px` WCAG AAA touch targets, zero non-essential motion)
- **High Contrast AAA** (`>=15:1` contrast tokens, 2px structural borders)
- **5-Language Plain Human Copy (`English`, `繁體中文`, `简体中文`, `日本語`, `Español`)** with 100% compile-time key parity and zero AI jargon (`USD / HKD`)

---

## Verified Engineering & Security Metrics

| Verification Dimension | Measured Result | Where to Verify |
| :--- | :--- | :--- |
| **Automated Test Suite (`Vitest 5.1.2`)** | **`227 / 227` tests passing** (`14` test suites: core unit, 5-language i18n parity, adversarial NLP, Breaker regressions, chaos suite, and permanent Rounds 01/11/16/17/18 CI gates) | `npm test` (`tests/*.test.ts`) |
| **TypeScript Strictness (`TS 5.6.3`)** | **`0` errors** (`tsc --noEmit`) | `npm run typecheck` |
| **Dependency Security (`npm audit`)** | **`0` vulnerabilities** (production + dev dependencies) | `npm audit` |
| **Enclave Network Isolation** | **`0` external network requests** (`Content-Security-Policy: connect-src 'none'`) | `index.html`, `public/_headers`, `vercel.json` |
| **Strict CSP Style Hygiene** | **`0` inline `style=` attributes** across all `.tsx` & `.html` (`style-src 'self'`) | Pure `<svg>` / `<canvas>` geometry + `src/styles/*.css` |
| **Parkinson's Calm Equity Benchmark** | **`95.3%` legacy false alarm → `3.6%` KineTrust `HTTP 200 ALLOW`** (`63.8%` `1€` jitter suppression; `0/960` false ACUTE across 12 device noise profiles) | `src/engine/baselineCalibration.ts`, `tests/breaker-regressions.test.ts` |
| **Parkinson's Under Coercion (Superposition)** | **`99%` duress detection (`40/40` seeds → `HTTP 202 HOLD`)** | `tests/swarm.test.ts`, `tests/chaos-edge.test.ts` |
| **Cryptographic Tamper, Key-Swap & Replay Defense** | **`0 / 629` single-byte forgeries accepted** + pinned JWK thumbprint (`untrusted_key`) + **128-bit `nonce` & 5-min `expiresAtIso` replay protection** | `src/engine/cryptoAttestation.ts`, `tests/crypto.test.ts` |
| **Live Headless Chromium E2E `site-audit`** | **`Grade A (99.5/100)` across `44` 5-language states** (`en`, `zh-HK`, `zh-CN`, `ja`, `es` × 4 tabs × `1440×900` & `390×844`; `0` console/CSP/network errors, `0px` overflow, `0` English leaks, `0.0000` post-click CLS, Offline Mode pass) | `docs/screenshots/01..10.png` |
| **Hollywood Cinema Demo Film (`1080p`)** | **`2:44` (`164.45s`, `< 3:00` cap)** — `1920×1080 @ 30fps` H.264 + `48 kHz` stereo AAC (`-14.5 LUFS`), neural voiceover + procedural bowed-cello score + 5-language live flip | `./demo-video/kinetrust-forgehacks-demo-1080p.mp4` |

---

## Visual Walkthrough & Retina Screenshots

| Coercion Lab Hero (`95.3% → 3.6%` Parkinson's `200 ALLOW`) | Live Motor Pad, `0–15 Hz` FFT & `63.8%` `1€` Stabilization |
| :---: | :---: |
| ![Coercion Lab Hero](docs/screenshots/01-desktop-workbench-parkinsons-equity.png) | ![Motor Pad & FFT](docs/screenshots/09-desktop-motorpad-fft-equity.png) |
| **Scammer-Safe Dual-View OT Shield (`HTTP 202 HOLD`)** | **4-Agent Consensus SVG DAG & Message Bus (Vixentio)** |
| ![OT De-Escalation Shield](docs/screenshots/02-desktop-deepfake-ot-shield-dualview.png) | ![4-Agent Swarm DAG](docs/screenshots/03-desktop-swarm-dag-ecdsa-valid.png) |
| **ECDSA P-256 Vault — Live 1-Byte Tamper Rejected** | **Enterprise SDK & Zero-PII Open-Banking Webhook** |
| ![ECDSA Tamper Rejected](docs/screenshots/04-desktop-ecdsa-tamper-detected.png) | ![Enterprise SDK Drawer](docs/screenshots/05-desktop-enterprise-sdk-roi.png) |
| **5-Year Bank ROI Simulator (`$95k` to `$5.93M`)** | **OT Calm Mode (`Atkinson` 20px, `>=56px`) in `繁體中文`** |
| ![5-Year ROI Chart](docs/screenshots/10-desktop-enterprise-roi-chart.png) | ![OT Calm Mode zh-HK](docs/screenshots/06-desktop-ot-calm-mode-zh-hk.png) |
| **Mobile `390×844` Workbench (`0px` Overflow)** | **Mobile `390×844` Scammer-Safe Customer Screen** |
| ![Mobile Workbench](docs/screenshots/07-mobile-workbench-390x844.png) | ![Mobile Safe Screen](docs/screenshots/08-mobile-ot-shield-390x844.png) |

---

## Deep-Dive Documentation

- **[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)** — Mermaid system & sequence diagrams, clean-room Casiez et al. (CHI 2012) `1€` derivation, 128-pt Radix-2 FFT band ratios, Dual-Superposition math, W3C VC 2.0 `ES256` schema whitelist (`assertZeroPii`), and 8-header CSP specification.
- **[`docs/CLINICAL_OT_ETHICS.md`](docs/CLINICAL_OT_ETHICS.md)** — Occupational Therapy PEO & IADL financial-autonomy framework, WCAG 2.2 (`2.5.8`, `2.5.5`, `3.3.8`) & W3C COGA compliance, Screen-Share Tip-Off Hazard protocol, and UK PSR PS24/7 / HKMA Money Safe / MAS SRF mapping.
- **[`docs/SWARM_LOG.md`](docs/SWARM_LOG.md)** — **The Vixentio Multi-Agent Prize Audit Ledger**: complete chronological log of our **18-member (`1 coordinator + 17 workers`) multi-model `/swarm`** across 6 frontier model families, disjoint file contracts, live stall-recovery handoff, and 15 real adversarial Breaker/Chaos/Visual catches fixed via Solve-Verify Loops.
- **[`DESIGN.md`](DESIGN.md)** & **[`docs/ENHANCED_PRODUCT_PROMPT.md`](docs/ENHANCED_PRODUCT_PROMPT.md)** — Swiss Financial-Clinical Vault visual token specification.
- **[`docs/DEPLOY_GUIDE.md`](docs/DEPLOY_GUIDE.md)** — Reproducible build, Cloudflare Pages (`public/_headers`), and verification guide.

---

## Quick Start

**Prerequisites**: Node.js `>= 20` and `npm`. Zero API keys or `.env` variables are needed — KineTrust runs 100% locally in the browser.

```bash
npm ci
npm run typecheck   # TypeScript 5.6 strict verification (0 errors)
npm test            # Vitest 5.1 suite (14 files, 227/227 tests)
npm run build       # Production bundle into dist/ (sourcemaps disabled, strict CSP intact)
npm run dev         # Launch local interactive workbench
```

---

## Repository Structure

```text
kinetrust/
├── index.html                  # Strict CSP (connect-src 'none'; style-src 'self') + OG metadata
├── public/
│   ├── _headers                # 8 hardened HTTP security headers (Cloudflare Pages)
│   ├── og-card.png             # 1200×630 Swiss Financial-Clinical social card
│   └── favicon.svg             # KineTrust shield + waveform vector mark
├── src/
│   ├── types/kinetrust.ts      # Locked TypeScript contracts across all engine & UI modules
│   ├── engine/                 # Zero-dependency DSP, OT calibration, scam NLP, 4-agent bus, Web Crypto ES256, redaction, ROI, Adaption JSONL
│   ├── components/             # 10 strict-CSP React components (pure <svg>/<canvas>, 0 inline styles)
│   ├── i18n/                   # Plain-language 5-locale dictionaries (en, zh-HK, zh-CN, ja, es; 318 keys × 5 = 1,590 strings)
│   └── styles/                 # Disjoint Swiss-Clinical Vault stylesheets + GPU-only motion.css
├── tests/                      # 14 Vitest suites (227 unit, 5-locale parity, DSP fuzzer, crypto/privacy, ROI & release-gate tests)
└── docs/                       # ARCHITECTURE.md, CLINICAL_OT_ETHICS.md, SWARM_LOG.md, DEPLOY_GUIDE.md
```

---

## Ethical Disclaimer & AI-Assisted Development Disclosure

- **Assistive & Educational Prototype**: KineTrust is an engineering and human-factors research prototype built on deterministic biomechanical physics models; it is not a certified medical diagnostic device and requires clinical cohort validation prior to regulated banking deployment.
- **Transparent AI-Assisted Engineering**: Developed during ForgeHacks December 2026 using an orchestrated 18-member (`1 coordinator + 17 workers`) multi-model `/swarm` workflow with independent adversarial Solve-Verify testing (`docs/SWARM_LOG.md`). Every mathematical formula, security header, and test assertion is deterministically verified in local code.
- **License**: Released under the [MIT License](LICENSE).
