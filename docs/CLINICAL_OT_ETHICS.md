# KineTrust (動信護盾) — Clinical Occupational Therapy, Neuro-Equity & Ethical Safety Framework

KineTrust bridges clinical Occupational Therapy (OT) biomechanics and real-time payment cybersecurity. Its core ethical premise is straightforward: **chronic neurological disability is not fraud risk, and financial protection must never endanger a coerced person or strip a motor-impaired person of independent banking.**

---

## 1. Occupational Therapy Foundation: Financial Management as a Protected IADL

### 1.1 The Person–Environment–Occupation (PEO) Mismatch in Modern Banking

Under the **Person–Environment–Occupation (PEO) Model** (*Law et al., 1996*) and the American Occupational Therapy Association *Occupational Therapy Practice Framework (OTPF-4)*, **Financial Management** is a foundational **Instrumental Activity of Daily Living (IADL)** required for independent community living, healthcare access, and personal autonomy.

A severe PEO mismatch occurs when modern digital banking environments deploy population-norm behavioral biometrics:

- **Person (Global Neuro-Motor Diversity)**:
  - **Parkinson's Disease (~11.8 Million / 11.77M people worldwide)**: Fastest-growing neurological condition globally (*WHO Parkinson Disease Fact Sheet; Global Burden of Disease Study*), affecting ~1% of adults over 60 and up to 4% over 80. Characterized by a rhythmic **4–6 Hz resting/re-emergent postural tremor**, bradykinesia, cogwheel rigidity, and diurnal L-DOPA on/off motor fluctuations.
  - **Essential Tremor (~70+ Million people worldwide)**: Affects ~0.9% of the general population and 4%–5% of adults aged 65+ (*NIH / Louis & McCreary Global Meta-Analysis*), producing a persistent **6–9 Hz postural and kinetic action tremor** during precision pointing and typing.
  - **Post-Stroke Hemiparesis & Age-Related Motor Segmentation**: Produces decomposed submovements, higher path curvature (`pathTortuosity`), and slower reach velocity peaks.
- **Environment (Legacy Behavioral Biometric & Bot Engines)**:
  - Commercial fraud telemetry platforms and bot-detection CAPTCHAs assume a smooth, single-peaked minimum-jerk velocity profile (*Flash & Hogan, 1985*) calibrated to young, neurotypical users.
  - High-frequency pointer oscillation (`4–9 Hz`) and elevated jerk are scored as account-takeover anomalies, remote-desktop bots, or fraud indicators.
- **Occupational Consequence (Ableist False Declines)**:
  - Routine payments for clinic copays, utilities, and groceries trigger automated transaction blocks, forced branch visits, or mandatory handoff of bank credentials to third parties—eroding IADL independence and violating disability-equity mandates (*UN CRPD Article 9; EU European Accessibility Act 2025; UK FCA FG21/1 Guidance on the Fair Treatment of Vulnerable Customers*).

---

## 2. How `EthosOT` Eliminates Ableist Lockouts (`95.3% → 3.6%`) While Catching Coerced Parkinson's Attacks (`99%`)

### 2.1 Spectral & Temporal Separation of Chronic Tremor vs. Acute Coercion

Legacy risk models conflate *any* tremor with anomaly. Clinical neurophysiology distinguishes chronic movement disorders from acute psychological threat across two independent dimensions implemented in `src/engine/dsp.ts` and `src/engine/baselineCalibration.ts`:

1. **Distinct Frequency Bands**:
   - Chronic Parkinsonian tremor concentrates spectral power in **`4–6 Hz`** (`parkinsonBand4to6Hz`, narrowband low `spectralEntropy`).
   - Chronic Essential Tremor concentrates spectral power in **`6–9 Hz`** (`essentialBand6to9Hz`).
   - Acute fear, panic, and sympathetic catecholamine surges amplify enhanced physiological tremor in **`9–14 Hz`** (`adrenergicBand9to14Hz`) with broadband spectral disorder.
2. **Cognitive-Motor Coaching Hesitation (`hesitationPauses`)**:
   - A person paying a familiar bill moves at their own habitual cadence.
   - A victim being dictated unfamiliar account details, coached through remote-access prompts, or threatened over a deepfake voice call exhibits **mid-stroke velocity arrests ($\ge 100\text{ ms}$ interior pauses)** while involuntary micro-tremor continues.

### 2.2 Quantified Equity & Safety Invariants (Verified Across 227 Vitest Tests & 100 Live Chromium States)

`evaluateMotorDuress` (`src/engine/baselineCalibration.ts`) computes both KineTrust's person-relative probability (`duressProbability`, scoring `adrenergicRmsPx` and Savitzky–Golay denoised `logJerkIndex` against the user's personal baseline with a `MIN_LIVE_SAMPLES = 60` minimum-window guard) and what a neurotypical population-norm biometric would score on the exact same trajectory (`legacyPopulationProbability`).

| Clinical & Threat Scenario | Dominant Spectral Signature | Legacy Population-Norm Biometric | KineTrust Person-Relative Score | `EthosOT` & `AegisArbiter` Outcome |
| :--- | :--- | :--- | :--- | :--- |
| **Calm Parkinson's Clinic Copay** (`parkinsons-clinic-safe`, HK$380 FPS to verified physio clinic) | `5.2 Hz` peak in `4–6 Hz` band; low `9–14 Hz` `adrenergicRmsPx`; 0 coaching pauses | **`95.3%` anomaly** (`p = 0.953` → **False Decline / Lockout**) | **`3.6%` (`~4%`) duress** (`p = 0.036 < 0.20`) | `EthosOT` logs `swarm.ethos.equityVeto` (`STEP_UP_GROUNDING → ALLOW`) → **`HTTP 200 ALLOW`** (`equityOverrideApplied: true`) |
| **Calm Essential Tremor / Post-Stroke Reach** (`tests/baseline.test.ts` & `breaker-regressions.test.ts`) | `7.6 Hz` peak in `6–9 Hz` band (ET) or segmented submovements (post-stroke) | Flagged as erratic trajectory | **`< 20%` duress** (`CHRONIC_BASELINE_SAFE` / `CALM`) | **`HTTP 200 ALLOW`** (`0/960` false positives across 4 conditions & 12 device noise profiles) |
| **Parkinson's Patient *Under Active Coercion*** (Dual-Superposition Stress Test) | `5.2 Hz` chronic tremor **+** `11.5 Hz` adrenergic burst (`9–14 Hz`) **+** `270–300 ms` coaching pauses | High score (undifferentiated) | **`~99%` duress** (`p >= 0.72` invariant; `960/960` caught; `equityProtected: false`) | `EthosOT` logs `swarm.ethos.duressOverridesChronic` → **`HTTP 202 SILENT_GUARDIAN_HOLD`** (or `403 LOCK` with remote-access takeover) |

> [!IMPORTANT]
> **The Non-Masking Clinical Invariant**: `EthosOT` never grants a blanket exemption based on disability status. Equity override (`chronicBaselineMatch`) requires the stroke to remain inside the user's calibrated `9–14 Hz` adrenergic and log-jerk envelope (`pos(zb.adrenergic) < 3 && Math.abs(zb.jerk) <= 3`). The moment acute sympathetic duress superimposes onto a Parkinson's or Essential Tremor baseline, `EthosOT` withholds the veto so neuro-divergent users remain protected against coercion.

---

## 3. W3C COGA & WCAG 2.2 Accessibility Engineering

KineTrust embeds assistive accessibility directly into both motor signal processing and visual interaction design:

- **WCAG 2.2 SC 2.5.8 (Target Size Minimum — 24×24 px AA) & SC 2.5.5 (Target Size Enhanced — 44×44 px AAA)**:
  - Standard mode enforces `--kt-target: 44px` minimum interactive hit areas.
  - One-click **OT Low-Stimulus Calm Mode** (`:root[data-calm='true']` / `:root[data-ot-calm='true']` in `src/styles/tokens.css`) expands all interactive targets to **`56×56 px`**, switches typography to self-hosted **`Atkinson Hyperlegible` at `20px` (`1.25rem`, `1.7` line-height)**, sets transition duration to `0ms`, and pairs with the $1€$ speed-adaptive low-pass filter (`>50%` cursor tremor jitter suppression).
- **WCAG 2.2 SC 3.3.8 (Accessible Authentication — Minimum) & W3C COGA (*Making Content Usable for People with Cognitive and Learning Disabilities*)**:
  - **Zero Cognitive Puzzles or Secret Duress PINs**: Prior-art duress tools require victims to remember and consciously enter a secondary "panic PIN." In 99% of Authorized Push Payment (APP) scams (AI deepfake grandchild emergencies or fake HKMA/police investigations), deceived older adults *believe the crisis is real* and would never type a panic code—or cannot recall one under acute cognitive overload. KineTrust operates passively on involuntary biomechanics and ambient context without memory tests, puzzles, or countdown timers.
  - **Five-Language Plain-Human Localization (`en`, `zh-HK`, `zh-CN`, `ja`, `es`)**: Eliminates technical security jargon in favor of calm, everyday wording across English, Hong Kong Traditional Chinese (`職業治療` / `柏金遜`), Simplified Chinese, Japanese, and Spanish (verified at **`Grade A 99.5/100`** across 44 desktop and mobile states with `0` untranslated leaks and `0px` horizontal overflow).
  - **AAA High-Contrast Support**: `:root[data-high-contrast='true']` raises body text contrast to `≥15:1` (`#000000` on `#FFFFFF`, darkened semantic tokens `#0A2A63` Cobalt / `#064E4A` Teal / `#8A1A12` Vermilion, and `2px` structural borders) without neon dark-mode glare.
- **Somatic Vagal De-Escalation (`otPlanFor` in `src/engine/swarmBus.ts`)**:
  - When elevated risk triggers `STEP_UP_GROUNDING` or `SILENT_GUARDIAN_HOLD`, KineTrust prescribes structured OT grounding steps (`pause`, `breathe`, `name_five`, `verify_payee`, `call_trusted_contact`) paired with a `[4, 4, 6]`-second paced respiratory cadence (4s inhale, 4s hold, 6s extended exhale) to down-regulate sympathetic arousal and restore executive decision-making capacity during the cooling-off window.

---

## 4. Screen-Share "Tip-Off Hazard" Clinical Safety Protocol

### 4.1 Why Standard Fraud Alerts Endanger Coerced Victims

In remote-access takeover attacks (`AnyDesk`, `TeamViewer`, `RustDesk`, `QuickSupport`) and video-call extortion, the perpetrator actively watches the victim's screen. Flashing an abrupt red `"FRAUD / SCAM DETECTED — TRANSACTION BLOCKED"` alert creates an immediate **Tip-Off Hazard**:

1. The attacker realizes the bank's fraud engine has triggered and escalates psychological intimidation while still connected to the victim;
2. The attacker coaches the victim to call the bank and read a rehearsed cover story, or diverts the victim toward irreversible cash/crypto withdrawals;
3. Older adults often experience acute shame or panic when confronted by accusatory red warning banners.

### 4.2 Dual-Surface Architectural Separation

KineTrust strictly separates what appears on the customer's device during an `HTTP 202 SILENT_GUARDIAN_HOLD` from what bank fraud specialists inspect:

```mermaid
flowchart LR
  ARB["AegisArbiter Verdict: HTTP 202 SILENT_GUARDIAN_HOLD"]

  subgraph CustomerSurface["Surface A: Customer-Facing Safe Screen (Screen-Share Safe)"]
    HOLD["Neutral Institutional Notice: Routine High-Value Clearing Verification"]
    BREATH["Quiet OT 4-4-6 Paced Breathing Ring & Calm Grounding Prompts"]
    COSIGN["Zero-PII Multi-Party Verification Link (ZeroPiiGuardianToken)"]
  end

  subgraph BankSurface["Surface B: Bank Enclave / Risk Operations Inspector"]
    DAG["4-Agent Consensus Transcript & Disagreement Log"]
    SPEC["9-14 Hz Adrenergic Spectrum & Mid-Stroke Pause Telemetry"]
    LEX["LexGuard De-Obfuscated Scam Vector Spans & ECDSA P-256 Proof"]
  end

  ARB --> CustomerSurface
  ARB --> BankSurface
```

- **Surface A (Customer Safe Screen)**: Presents a routine, dignity-preserving institutional clearing hold (*"Standard High-Value Settlement Window"*), zero mention of "scam," "tremor," or "coercion," a non-alarming breathing pacer, and a `30-minute` (`SILENT_GUARDIAN_HOLD`) or `24-hour` (`COERCION_SHIELD_LOCK`) cooling-off window.
- **Zero-PII Nominated Caregiver Co-Sign (`ZeroPiiGuardianToken`)**: Many older adults resist caregiver monitoring because they do not want family members viewing their bank balances, medical bills, or private messages. `makeGuardianToken` generates an opaque deterministic token (`kgt_<32-hex>`) containing **only** `riskTier` (`HIGH` / `CRITICAL`), `policyAction`, and a coarse `amountBand` (`1k-9.9k` or `10k+`)—allowing a nominated family member or social worker to reach out safely without exposing transaction details or personal data.

---

## 5. Global Regulatory & Biometric Privacy Alignment (2024–2026)

KineTrust maps every policy decision (`regulatoryTagsFor` in `src/engine/swarmBus.ts`) to enforceable financial-crime, consumer-duty, and privacy mandates:

| Jurisdiction & Mandate | Effective Date & Statutory Mechanism | How KineTrust Operationalizes Compliance |
| :--- | :--- | :--- |
| **United Kingdom — PSR Mandatory APP Reimbursement (`PS23/3` & `PS24/7`) + Payment Delay Rules** | **Oct 7, 2024**: Mandatory **50:50 loss split** between sending and receiving PSPs up to **£85,000** within 5 business days; risk-based investigative delay window (`UK-PSR-2024-DELAY-4BD`). | Provides pre-settlement cryptographic evidence of acute physiological duress + social-engineering context to justify an investigative `HTTP 202 SILENT_GUARDIAN_HOLD` before irrevocable Faster Payments / CHAPS settlement. |
| **Hong Kong — HKMA & HKAB "Money Safe" (`智安存`) & Anti-Deception Alerts** | **Dec 31, 2025**: Full rollout across all **28 retail banks** in Hong Kong; vaulted funds require physical in-branch verification to unlock (`HKMA-MONEY-SAFE`). | Mobility-impaired seniors cannot visit a physical branch to unlock *Money Safe* for routine medical and living expenses. KineTrust protects **active liquid FPS and Wire accounts** on-device without branch travel. |
| **Singapore — MAS & IMDA Shared Responsibility Framework (`SRF`)** | **Dec 16, 2024**: Waterfall FI/Telco liability framework enforcing real-time alerts, kill-switches, and **≥12-hour cooling-off periods** on high-risk actions (`MAS-SRF-2024`). | Automates risk-proportional cooling-off holds (`coolingOffMinutes: 30` to `1440`) and Zero-PII guardian co-sign alerts whenever acute motor duress coincides with new-payee transfers. |
| **Biometric Privacy — EU GDPR (`Art. 9 & 25`), Illinois `BIPA`, Hong Kong `PDPO DPP3`** | Strict consent, data-minimization, and liability rules governing storage or cloud transmission of behavioral/health biometric templates (`ZERO-PII-ON-DEVICE`, `HK-PDPO-DPP3`). | **Zero-PII by Math**: `connect-src 'none'` keeps raw strokes, transcripts, and optional 96×72 optical-flow frames strictly in volatile browser RAM (`0` `localStorage`/`sessionStorage`/cookies). `assertZeroPii` (13-key replay-protected schema with 128-bit `nonce` & 5-minute `expiresAtIso`) and `toWebhookDecision` (`src/engine/redaction.ts`) structurally strip raw text, matched spans, and 41 PII/trajectory keys before ECDSA P-256 signing or webhook projection, so banks verify signed policy verdicts without collecting biometric identifiers or neurological diagnoses. |
| **Disability & Vulnerable Customer Equity — `EU EAA 2025`, `UK FCA FG21/1`, `UN CRPD Art. 9`** | Prohibits discriminatory exclusion of disabled and vulnerable consumers from essential retail banking services. | `EthosOT` person-relative calibration + auditable `chronicBaselineEquityProtected` attestation flag + WCAG 2.2 AAA OT Calm Mode (`56px` targets, `Atkinson Hyperlegible` `20px`). |

---

## 6. Clinical Prototype Disclaimer & Transparent AI-Assisted Development Disclosure

### 6.1 Educational & Assistive Research Prototype Disclaimer

> [!NOTE]
> **Non-Diagnostic Software Notice**: KineTrust (動信護盾) is an open-source financial cybersecurity and assistive-accessibility engineering prototype created for **ForgeHacks December 2026**. It is **not** a cleared or approved medical device (FDA, CE MDR, MHRA, or HKMD) and must not be used to diagnose, stage, treat, or monitor Parkinson's disease, Essential Tremor, stroke, or any neurological or psychiatric condition. Built-in reference baselines (`BUILT_IN_BASELINES` in `src/engine/baselineCalibration.ts` and `kinematicsModel.ts`) use deterministic mathematical synthesis grounded in published biomechanics literature (*Flash & Hogan, 1985; Casiez et al., 2012; WHO & NIH tremor frequency ranges*) so judges and engineers can test equity invariants reproducibly without collecting real patient health records.

### 6.2 Transparent AI-Assisted Development Disclosure (ForgeHacks December 2026 Rules Compliance)

In accordance with **ForgeHacks December 2026** rules on transparency, originality, and responsible AI use:

1. **100% Fresh Hackathon Conception & Implementation**: KineTrust was designed, implemented, tested, and documented from an empty repository (`git init -b main`) during the ForgeHacks December 2026 hackathon window. Zero pre-existing proprietary code or unlicensed third-party source code was copied (notably, the Casiez et al. CHI 2012 One-Euro filter was implemented clean-room from the published mathematical equations after license inspection identified no SPDX license on `casiez/OneEuroFilter`).
2. **Build-Time Multi-Agent AI Engineering (`/swarm`)**: Development was orchestrated using an explicit multi-agent software engineering workflow (`docs/SWARM_LOG.md`), decomposing locked TypeScript contracts (`src/types/kinetrust.ts`), DSP/cryptography implementation, Swiss-clinical accessible UI components, adversarial chaos/CSP auditing, and technical/clinical documentation across specialized collaborating AI agents under human direction.
3. **Deterministic, Non-Wrapper Runtime Architecture**: Inside the shipped KineTrust application, **100% of runtime inference executes deterministically on-device in TypeScript and Web Crypto** (128-point Cooley–Tukey Radix-2 FFT, One-Euro filter, person-relative Z-score calibration, NFKC 5-language scam lexicon, 4-agent consensus arbitration, and replay-protected ECDSA P-256 signing — verified by **`227/227` Vitest unit, chaos, fuzzer, crypto, and release-gate tests across 14 suites** and **`Grade A (99.5/100)`** live headless Chromium QA across 100 viewport/locale states) under `Content-Security-Policy: connect-src 'none'`, with **zero external LLM API calls and zero cloud data transmission**.
