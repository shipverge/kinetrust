# ForgeHacks December 2026 — Ready-to-Paste Devpost Submission Package

---

## Project Title
**KineTrust (動信護盾)**

## Elevator Pitch / Tagline (192 characters — strictly `<= 200` chars)
On-device zero-PII payment coercion shield: Radix-2 FFT & 4-agent consensus catch live deepfake/phone scam duress while protecting Parkinson's tremor users from false declines via ECDSA P-256.

## Primary Track & Prize Nominations
- **Primary Track**: `AI + Cybersecurity`
- **Overall**: `1st Overall`
- **Sponsor Prize**: **`The Vixentio Prize` ($100 Multi-Agent Engineering Prize)** — backed by **two verifiable multi-agent layers**: (1) our documented **18-member (`1 coordinator + 17 specialized workers`) multi-model `/swarm` build ledger** in [`docs/SWARM_LOG.md`](docs/SWARM_LOG.md) across 6 frontier models, AND (2) KineTrust's live in-browser **4-Agent Cooperative Consensus Engine** (`KineSense`, `LexGuard`, `EthosOT`, `AegisArbiter`) in [`src/engine/swarmBus.ts`](src/engine/swarmBus.ts).

---

## Inspiration

Authorized Push Payment (APP) coercion scams have become a trillion-dollar global crisis (**$1.03T** in global scam losses per GASA/Feedzai; **$7.6B** projected real-time APP fraud across 6 major markets per ACI Scamscope; **~HK$8.1B** across 43,212 Hong Kong fraud cases in 2025; and **£450.7M** in UK APP losses under UK Finance 2025 reporting). Because regulators have shifted financial liability directly onto banks — including the **UK PSR PS24/7 mandatory 50:50 reimbursement rule** (up to £85,000 per claim, effective Oct 7, 2024), **HKMA "Money Safe"** across all 28 Hong Kong retail banks (Dec 2025), and **Singapore MAS Shared Responsibility Framework** 12-hour cooling-off mandates (Dec 2024) — banks face massive balance-sheet exposure whenever a customer is coerced.

Yet modern authentication has a fatal blind spot: when an attacker coaches an older adult over an **AI deepfake grandchild crisis call** or watches their screen via **`AnyDesk`**, **FaceID, FIDO2 passkeys, and SMS OTPs pass 100% of the time** because the real account owner physically unlocks the device. Worse, when banks deploy legacy cloud behavioral biometrics (such as BioCatch's $1.3B cloud telemetry model), they stream continuous pointer/keystroke coordinates off-device and treat **~11.8 million Parkinson's disease** (`4–6 Hz` resting tremor) and **~70+ million Essential Tremor** (`6–9 Hz`) users as erratic bots or account takeovers — locking vulnerable seniors out of their own financial independence.

We built **KineTrust (動信護盾)** from an interdisciplinary cybersecurity + clinical Occupational Therapy (OT) perspective: **security must read *how* a payment is signed relative to a person's own motor baseline, stop involuntary duress before irrevocable settlement, never tip off a screen-sharing scammer, and never leak a single byte of biometric PII.**

---

## What It Does

KineTrust runs **100% locally inside the browser (`Content-Security-Policy: connect-src 'none'`)** at the moment a user authorizes a bank wire, FPS instant transfer, or autonomous `ai_agent_payout`:

1. **Neuro-Inclusive Kinematic DSP (`KineSense`)**: Captures 60 Hz pointer/touch confirmation strokes (or optional local HTML5 Canvas 96×72 luma optical-flow micro-motion with zero external WASM/CDN calls). Applies clean-room **One-Euro (`1€`) adaptive low-pass filtering** (suppressing cursor tremor jitter by >50% for motor accessibility), Savitzky–Golay (`window=15`) dimensionless log-jerk, and a **128-point Radix-2 Cooley–Tukey velocity FFT** across four physiological bands:
   - `0.5–3 Hz` Voluntary reach
   - `4–6 Hz` Parkinsonian resting/postural tremor (*Protected Chronic Zone*)
   - `6–9 Hz` Essential tremor
   - `9–14 Hz` Sympathetic adrenergic stress bursts (`adrenergicRmsPx`) + mid-stroke cognitive coaching pauses
2. **Adversarial 5-Language Scam-Context Detection (`LexGuard`)**: Evaluates optional call/chat notes across **English, Traditional Chinese / Hong Kong Cantonese (`繁體中文 / 粵語`), Simplified Chinese (`简体中文`), Japanese (`日本語`), and Spanish (`Español`)** across 6 coercion vectors (`urgency`, `secrecy`, `authority`, `remoteAccess`, `credentialHarvest`, `deepfakeCrisis`), preserving Japanese dakuten (`\u3099\u309A`), folding Spanish diacritics, and defeating Unicode NFKC homoglyphs, zero-width/TAG/Hangul-filler/RLO injections (`O\uFE0FT\uFE0FP`), punctuation spacers (`安/全/戶/口`, `・`), smart apostrophes (`U+2019`), and spaced digit-leetspeak (`0 T P`).
3. **4-Agent Deterministic Consensus & Neuro-Equity Veto (`EthosOT` + `AegisArbiter`)**:
   - **Calm Parkinson's Clinic Payment (`5.2 Hz`)**: Legacy population-norm biometrics score **`95.3%` anomaly (false lockout)**; `EthosOT` proves chronic baseline match (`3.6%` person-relative duress, `63.8%` `1€` jitter suppression) and exercises formal equity veto → **`HTTP 200 ALLOW`**.
   - **Dual-Superposition Safety (Parkinson's *Under Coercion*)**: Equity never blindly whitelists a profile. When an `11.5 Hz` adrenergic burst + coaching pauses superimpose onto a calibrated Parkinson's baseline, `EthosOT` escalates at **`99%` duress confidence** (`40/40` seeds) → **`HTTP 202 SILENT_GUARDIAN_HOLD`**.
   - **Silent Voice-Call Escalation**: Even when transcript text is completely blank, acute motor duress on a high-value new-payee transfer triggers **`HTTP 202 HOLD`** (`rule.hold.silentMotor`).
4. **Scammer-Safe Dual-View OT De-Escalation Shield**: Flashing `"SCAM DETECTED"` while a perpetrator watches via `AnyDesk` endangers the victim. KineTrust separates the **Customer Safe Screen** (showing a calm, routine institutional settlement hold + 4-second OT box-breathing pacer) from the **Bank Enclave & Zero-PII Trusted Guardian Console** (3-point family verification callback without exposing account balances, recipient names, or raw transcripts).
5. **Replay-Protected Web Crypto ECDSA P-256 Attestation & Enterprise Firewall SDK**: Signs a schema-whitelisted `kinetrust.attestation.v1` envelope using non-extractable Web Crypto `ECDSA P-256 / SHA-256` (`ES256`) pinned to the enclave's JWK thumbprint (`expectedFingerprint`) with a **128-bit cryptographic `nonce` and 5-minute `expiresAtIso` replay window** (`replayed_nonce` & `expired` rejection) plus linear-time $O(n)$ PII guards (`assertZeroPii`), exports `toWebhookDecision()` Zero-PII Open-Banking webhooks, W3C VC 2.0 AI-agent delegation proofs, SHA-256 **Adaption Labs `.jsonl`** records, and an interactive **5-Year Bank ROI Simulator**.

---

## How We Built It (Dual-Layer Multi-Agent Architecture — Vixentio Prize Showcase)

We engineered KineTrust using **two rigorous, complementary multi-agent architectures** — documented line-by-line in [`docs/SWARM_LOG.md`](docs/SWARM_LOG.md):

### Layer 1: 18-Member Multi-Model Engineering `/swarm` (Build-Time Collaboration)
Instead of a single monolithic coding session, `coordinator` orchestrated **17 specialized autonomous workers across 6 frontier model families** (*Claude Opus 5.5, Claude Sonnet 5.5, Gemini Neon, Gemini Carbon, Gemini Hydrogen, Gemini Helium*) over a shared sequence-numbered message board (including live mid-flight stall recovery from `ui-swarm-crypto` to `ui-crypto-vault` without losing progress):
- **Contract-First Disjoint Parallelism**: `architect-core` locked `src/types/kinetrust.ts` and 11 zero-dependency TypeScript engine modules first, enabling 6 parallel UI engineers (`ui-topbar-tour`, `ui-transfer-lab`, `ui-motor-pad`, `ui-telemetry-shield`, `ui-crypto-vault`, `ui-enterprise-roi`), `design-craft`, `qa-motion-craft`, `docs-architecture`, and `media-submission` to build concurrently with **zero file collisions**.
- **Independent Solve-Verify Loop (SVL) Separation**: Four dedicated verification agents (`boost-breaker`, `qa-break-ui`, `qa-site-audit`, `boost-judge`) were barred from editing `src/engine/*` — attacking the codebase across 2,600+ swarm simulations, 629 single-byte cryptographic forgeries, 55 chaos cases, and headless Chromium Playwright E2E checks.

### Layer 2: 4-Agent Deterministic Consensus Bus (In-Product Runtime)
We state transparently that KineTrust's in-app agents (`KineSense`, `LexGuard`, `EthosOT`, `AegisArbiter` in `src/engine/swarmBus.ts`) are **deterministic, zero-LLM TypeScript mathematical and rule-specialist agents** — deliberately chosen over cloud LLM wrappers so payment pre-authorization runs in **sub-milliseconds offline** under `connect-src 'none'`, produces reproducible audit hashes (`agentConsensusHash`), and never leaks sensitive financial transcripts to third-party inference APIs.

---

## Challenges We Ran Into (Real Bugs Caught & Closed by Our Adversarial Breakers)

Our multi-agent Solve-Verify Loop and 18-Round Red-Team Audit caught and resolved **15+ real engineering defects** before submission (locked into `tests/breaker-regressions.test.ts`, `tests/chaos-edge.test.ts`, and `tests/crypto.test.ts`):

1. **P0 — Integer-Pixel Mouse Quantization Overfitting (`#31` → `#40`)**: `boost-breaker` discovered that synthetic floating-point baselines false-alarmed `38/40` calm desktop mouse strokes quantized to integer pixels. `architect-core` rebuilt baselines over noisy/integer-px cohorts, switched from relative band ratio to absolute **`adrenergicRmsPx`** (`9–14 Hz` RMS amplitude in pixels), and computed log-jerk over a 15-point Savitzky–Golay smoothed curve — dropping false ACUTE alarms across 12 noisy device profiles to **`0 / 960`** while keeping **`960 / 960`** coerced detection.
2. **P1 — Unpinned ECDSA Key-Swap Forgery & Replay Hardening (`#31` → `#40` → `#97`)**: Verifying an envelope solely against its self-embedded `publicKeyJwk` allowed an attacker generating a fresh P-256 keypair to forge `ALLOW`. We added enclave JWK SHA-256 thumbprint pinning (`expectedFingerprint` → `untrusted_key`), **128-bit cryptographic `nonce` + 5-minute `expiresAtIso` replay/expiry enforcement** (`replayed_nonce` / `expired`), strict canonical Base64 signature padding checks, and linear-time $O(n)$ ReDoS-hardened PII guards.
3. **P1 — iOS Smart Apostrophe (`U+2019`) & Prototype-Swap Smuggling (`#36` → `#40`)**: `qa-break-ui` found iOS curly apostrophes (`’`) bypassed `don't tell` secrecy rules and bank-warning negations, while `JSON.parse('{"__proto__":{"isAdmin":true}}')` mutated object prototypes in `sanitizeForAttestation`. Both were patched and pinned with regression tests.
4. **P1/P2 — Short-Stroke Hemiparesis Window & Strict CSP `style-src 'self'`**: Sub-second (`40-sample`) post-stroke hemiparesis traces produced spectral leakage (`#45`), solved via `MIN_LIVE_SAMPLES = 60` (`~1.0s` at 60 Hz) in both `LiveMotorPad` and `evaluateMotorDuress`. To honor `style-src 'self'` with **zero** `'unsafe-inline'`, every chart, FFT bar, DAG edge, and breathing ring was built using pure `<svg>` geometric attributes and `<canvas>` 2D calls (`0` React `style={{}}` props in the entire repo).
5. **Clean-Room Open-Source License Hygiene (`#6`)**: Our `research-first` audit discovered `casiez/OneEuroFilter` on GitHub has `NONE` SPDX license; we implemented the `1€` filter strictly clean-room from the published CHI 2012 paper equation.

---

## Accomplishments That We're Proud Of

- **`227 / 227` Vitest tests passing** across 14 test suites (including 100% 5-language Plain-Language key parity across 1,590 localized strings plus permanent Rounds 01/11/16/17/18 red-team CI gates), **`Grade A (99.5/100)`** live headless Chromium E2E `site-audit` across 100 viewport/locale states (`375×812` to `1440×900` × `en`, `zh-HK`, `zh-CN`, `ja`, `es` × 4 tabs, `0` console/CSP/overflow errors, `0` untranslated English leaks, `0.0000` post-click CLS, Offline Airplane Mode verified), **`0` `npm audit` vulnerabilities**, **`0` TypeScript errors**, **`0` inline styles**, **`0` `anti-slop` findings**, and **`0` external network calls (`connect-src 'none'`)**.
- Eliminating ableist biometric lockouts on calm Parkinson's 5.2 Hz payments (**`95.3%` legacy false alarm → `3.6%` KineTrust `HTTP 200 ALLOW`**) without creating a security loophole (**`99%` detection** when coercion overlays Parkinson's tremor).
- Shipping a **Swiss Financial-Clinical Vault** interface in clear, plain human language across **five global languages (`English`, `繁體中文`, `简体中文`, `日本語`, `Español`)**, transforming in one tap into **OT Low-Stimulus Calm Mode** (`Atkinson Hyperlegible` 20px, `>=56px` touch targets) and **High Contrast AAA (`>=15:1`)**.

---

## What We Learned

- **Accessibility and cybersecurity are force multipliers, not trade-offs**: Modeling clinical movement disorders explicitly in frequency space (`4–6 Hz` vs `9–14 Hz`) makes fraud detection *more* accurate rather than less, while honoring W3C COGA and WCAG 2.2 (`2.5.8` Target Size, `3.3.8` Accessible Authentication).
- **Adversarial verification agents beat single-agent self-review**: Separating read-only Breaker agents from author agents surfaced subtle quantization, Unicode `VS16`/`U+2019`, and key-pinning edge cases no single pass would catch.

---

## What's Next for KineTrust

1. **IRB-Approved Clinical Cohort Study**: Partnering with occupational therapy clinics and Parkinson's support groups in Hong Kong and the UK to validate spectral thresholds across physical mobile touchscreens and L-DOPA on/off medication cycles.
2. **Hardware Secure Enclave Binding (WebAuthn `prf` / Passkey Extension)**: Binding the session `ECDSA P-256` attestation key directly to hardware-backed FIDO2 discoverable credentials.
3. **Production Open-Banking Sandbox Pilots**: Integrating `@kinetrust/edge-sdk` as a pre-settlement risk signal for HK FPS, UK Faster Payments (`PSR PS24/7`), and MCP/autonomous AI payment agents.

---

## Built With
`typescript`, `react`, `vite`, `vitest`, `web-crypto-api`, `ecdsa-p256`, `digital-signal-processing`, `fft`, `html5-canvas`, `svg`, `wcag-aaa`, `multi-agent-systems`, `cybersecurity`

---

## Demo Video Index (`2:44` / `164.45s` — 1080p Hollywood Cinema Walkthrough)
- **`0:00 – 0:11`** — 2.39:1 Cinema Cold Open: FaceID & OTP Coercion Blind Spot + Parkinson's 5.2 Hz vs. 11.5 Hz Waveform Reveal
- **`0:11 – 0:31`** — The HK$8.1B / UK PSR 50:50 APP Fraud Liability Crisis & 95.3% Legacy Parkinson's False-Alarm Trap
- **`0:31 – 0:59`** — Live Plain-Language Safe Transfer Check: Parkinson's 5.2 Hz Clinic Payment (`95.3% → 3.6% HTTP 200 ALLOW`) + Dual-Superposition Coercion (`99% Caught`)
- **`0:59 – 1:24`** — AI Deepfake Grandchild Scam (`HK$37,500` / `$4,800` New Payee) → `HTTP 202 Silent Guardian Hold` & Scammer-Safe Dual-View OT Shield
- **`1:24 – 1:48`** — 4-Agent Deterministic Consensus DAG (`connect-src 'none'`) + Live Web Crypto ECDSA P-256 1-Byte Tamper & Attacker Key-Swap Rejection
- **`1:48 – 2:11`** — Enterprise TypeScript SDK, Zero-PII Webhooks, W3C VC 2.0 AI-Agent Guard, BioCatch $1.3B Moat, 5-Year ROI & Adaption JSONL
- **`2:11 – 2:38`** — 1-Click OT Calm Mode (`Atkinson Hyperlegible` 20px, 56px), Instant 5-Language Live Flip (`EN → 繁體中文 → 简体中文 → 日本語 → Español`), & 18-Member Vixentio `/swarm` Audit (`227/227` tests)
- **`2:38 – 2:44`** — Hero Closing Card & Live Enclave Verification

---

## Mandatory AI-Assisted Development Disclosure (ForgeHacks Dec 2026 Rules)
KineTrust was designed, implemented, red-teamed, and verified during ForgeHacks December 2026 using an orchestrated 18-member (`1 coordinator + 17 workers`) multi-model `/swarm` workflow (Claude Opus 5.5, Claude Sonnet 5.5, and Gemini frontier models) documented transparently in [`docs/SWARM_LOG.md`](docs/SWARM_LOG.md). All DSP algorithms (Radix-2 FFT, clean-room CHI 2012 One-Euro filter, Savitzky–Golay kinematics), 5-language scam-context rules, 4-agent consensus logic, Web Crypto ECDSA P-256 attestations, and 227 automated Vitest unit/fuzzer/crypto/i18n/release-gate tests are original, deterministic local TypeScript implementations verified end-to-end without external AI API wrappers.
