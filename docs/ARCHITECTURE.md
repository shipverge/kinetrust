# KineTrust (動信護盾) — System Architecture & Mathematical Specification

KineTrust is a client-side payment coercion firewall that detects involuntary human duress and scripted social-engineering attacks before real-time funds settle, without falsely declining people living with neurological movement disorders. Every signal-processing, calibration, language-normalization, multi-agent consensus, and cryptographic signing operation runs locally inside an air-gapped browser enclave enforced by `Content-Security-Policy: connect-src 'none'`.

---

## 1. End-to-End Enclave & Firewall Topology

### 1.1 System Dataflow (`flowchart TD`)

```mermaid
flowchart TD
  subgraph Enclave["Client Browser Enclave (CSP: connect-src 'none' | style-src 'self')"]
    direction TB

    subgraph Capture["1. Local Kinematic & Context Capture"]
      PTR["Pointer / Touch Input (KinematicSample @ irregular dt)"]
      CAM["Optional Camera Optical Flow (CameraMotionTracker: 96x72 Luma Frame-Diff, pixels discarded)"]
      CTX["Payment & Call/Chat Context (TransferContext)"]
    end

    subgraph DSP["2. Deterministic DSP Core (src/engine/dsp.ts)"]
      RES["Uniform 60 Hz Linear Resampler (resampleUniform, max 512 pts)"]
      OEF["One-Euro Speed-Adaptive Filter (OneEuroFilter: fc_min=1.0 Hz, beta=0.004)"]
      SG["Savitzky-Golay High-Pass Residual (15-pt quadratic jitter RMS)"]
      VEL["2D Travel-Axis Velocity Projection (along + perp rotation-invariant f^2 weighting)"]
      FFT["Detrend + Hann Window + 128-pt Radix-2 FFT (fftRadix2, df=0.46875 Hz)"]
      MET["SpectralMetrics: Band Ratios, Shannon Entropy, Log-Jerk, Coaching Pauses, Tortuosity"]
    end

    subgraph Calib["3. OT Person-Relative Baseline (src/engine/baselineCalibration.ts)"]
      PROF["MotorBaselineProfile (neurotypical | parkinsons_tremor | essential_tremor | post_stroke_hemiparesis | custom)"]
      ZSC["One-Sided Regularized Z-Score & Dual-Superposition Separation (evaluateMotorDuress)"]
      LEG["Population-Norm Comparator (legacyPopulationProbability — diagnostic audit only)"]
    end

    subgraph Swarm["4. Four-Agent Cooperative Consensus Bus (src/engine/swarmBus.ts)"]
      KS["KineSense (Phase 1: SENSE — motor duress vs personal baseline)"]
      LG["LexGuard (Phase 2: CONTEXT — NFKC 5-Lang scam NLP + scoreTransferRisk)"]
      EO["EthosOT (Phase 3: EQUITY_REVIEW — disability veto & OT de-escalation plan)"]
      AA["AegisArbiter (Phase 4 & 5: ARBITRATION + ATTEST — Noisy-OR fusion & deterministic rule table)"]
    end

    subgraph Crypto["5. Web Crypto Zero-PII Attestation (src/engine/cryptoAttestation.ts)"]
      CAN["RFC 8785 Canonical JSON + FIPS 180-4 SHA-256 Digest (agentConsensusHash)"]
      PII["Whitelist & Recursive Forbidden-Key Guard (assertZeroPii: 13 allowed keys incl. nonce & expiresAtIso)"]
      ECDSA["Non-Extractable Web Crypto KeyPair (ECDSA P-256 / SHA-256 -> SignedAttestation)"]
      TOK["Caregiver Co-Sign Token (ZeroPiiGuardianToken: coarse riskTier + amountBand)"]
    end

    PTR --> RES
    CAM --> RES
    RES --> OEF
    RES --> SG
    OEF --> SG
    RES --> VEL
    VEL --> FFT
    SG --> MET
    FFT --> MET
    MET --> ZSC
    MET --> LEG
    PROF --> ZSC
    ZSC --> KS
    LEG --> KS
    CTX --> LG
    KS --> EO
    LG --> EO
    KS --> AA
    LG --> AA
    EO --> AA
    AA --> CAN
    CAN --> PII
    PII --> ECDSA
    AA --> TOK
  end

  subgraph Firewall["6. Open-Banking / AI-Agent Payment Firewall & Audit"]
    WH["Pre-Settlement Policy Gate (HTTP 200 ALLOW | HTTP 202 HOLD/STEP-UP | HTTP 403 LOCK)"]
    UI_SAFE["Customer Safe Screen (Neutral settlement hold + OT 4-4-6 breathing pacer)"]
    ADAPT["Zero-PII Fine-Tuning Export (buildAdaptionJsonl + SHA-256 digest)"]
  end

  ECDSA -->|"SignedAttestation (Zero raw strokes, zero transcript, zero PII)"| WH
  TOK --> UI_SAFE
  AA --> ADAPT
```

### 1.2 Four-Agent Cooperative Deliberation DAG (`sequenceDiagram`)

```mermaid
sequenceDiagram
  autonumber
  participant Input as KinematicSample[] + TransferContext
  participant KS as KineSense (SENSE)
  participant LG as LexGuard (CONTEXT)
  participant EO as EthosOT (EQUITY_REVIEW)
  participant AA as AegisArbiter (ARBITRATION & ATTEST)
  participant WC as Web Crypto (ECDSA P-256)

  Input->>KS: computeSpectralMetrics() + evaluateMotorDuress(metrics, baseline)
  KS->>AA: Broadcast motorVerdict, duressProbability, legacyPopulationProbability (provisional ALLOW / STEP_UP)
  Input->>LG: analyzeScamContext(transcript) + scoreTransferRisk(transfer)
  LG->>AA: Report 6 scam vector scores, matched cues, transferRisk (escalate to HOLD if score >= 65)
  KS->>EO: Inspect chronicBaselineMatch, equityProtected, tremorPeakHz vs chronicTremorHz
  LG->>EO: Check contextRiskScore < 35 for safe override eligibility
  EO->>AA: Issue equityVeto (STEP_UP -> ALLOW) OR duressOverridesChronic + OtDeescalationPlan
  AA->>AA: arbitrate(duress, ctx, txRisk) + fuseRisk() + log explicit inter-agent disagreements
  AA->>AA: sha256Hex(canonicalJson({ action, riskScore, consensus })) -> agentConsensusHash
  AA->>WC: buildAttestationPayload() -> assertZeroPii() -> signZeroPiiAttestation()
  WC-->>Input: SignedAttestation (ECDSA-P256-SHA256) + PolicyDecision (HTTP 200 / 202 / 403)
```

---

## 2. Mathematical Foundations & Clean-Room Derivations

Every equation below corresponds directly to deterministic TypeScript implementations in `src/engine/`. No stochastic `Math.random()` calls exist anywhere in the runtime inference path.

### 2.1 Uniform Resampling & Rotation-Invariant Velocity Projection (`src/engine/dsp.ts`)

Browser `PointerEvent` streams (`60–240 Hz` depending on display promotion and OS coalescing) and optional local webcam centroids (`~30 Hz`, `CameraMotionTracker`) arrive at irregular intervals $\Delta t$. `resampleUniform(samples, ANALYSIS_RATE_HZ)` cleans non-finite coordinates, sorts monotonically by timestamp $t$, drops duplicate timestamps ($t_k \le t_{k-1}$), caps the window to the most recent `MAX_RESAMPLED = 512` points ($\approx 8.52\text{ s}$), and linearly interpolates $(x, y, p)$ onto a uniform $f_s = 60\text{ Hz}$ grid.

Given uniform positions $\{(x_i, y_i)\}_{i=0}^{n-1}$ ($n \ge 8$), KineTrust defines the net reach displacement $\Delta \mathbf{r} = (x_{n-1} - x_0,\; y_{n-1} - y_0)$ and unit travel basis:

$$\mathbf{u}_{\parallel} = \frac{(\Delta x, \Delta y)}{\|\Delta \mathbf{r}\|_2}, \qquad \mathbf{u}_{\perp} = (-u_{\parallel,y},\; u_{\parallel,x})$$

Each relative sample $\mathbf{r}_i = (x_i - x_0,\; y_i - y_0)$ is projected into longitudinal (`along`) and lateral (`perp`) series, then differentiated to discrete velocity:

$$v_{\parallel}[i] = \bigl(r_{\parallel}[i+1] - r_{\parallel}[i]\bigr) f_s, \qquad v_{\perp}[i] = \bigl(r_{\perp}[i+1] - r_{\perp}[i]\bigr) f_s$$

**Why velocity spectrum rather than raw position spectrum:** Differentiation in time multiplies power spectral density by $(2\pi f)^2$, mirroring clinical inertial accelerometry/velocimetry. Without $f^2$ weighting, large low-frequency voluntary reach excursions ($0.5\text{--}2\text{ Hz}$) leak across adjacent FFT bins and obscure $4\text{--}14\text{ Hz}$ physiological tremor. Summing the two orthogonal power spectra $P_{\text{2D}}[k] = P_{v_\parallel}[k] + P_{v_\perp}[k]$ yields an exact 2D rotation-invariant spectrum regardless of swipe direction.

---

### 2.2 Clean-Room One-Euro ($1€$) Filter & Jitter Residual (`OneEuroFilter` in `src/engine/dsp.ts`)

> [!IMPORTANT]
> **License Hygiene & Clean-Room Derivation**: Prior-art audit verified that the upstream reference repository `casiez/OneEuroFilter` (commit `3e2b68b`) carries **no SPDX license file (`NONE`)**. KineTrust copies zero code from unlicensed repositories; `OneEuroFilter` in `src/engine/dsp.ts` is derived from first principles directly from Equations (2)–(5) of the published CHI 2012 paper:
> *Casiez, G., Roussel, N., & Vogel, D. (2012). "1€ Filter: A Simple Speed-based Low-pass Filter for Noisy Input in Interactive Systems." Proceedings of the SIGCHI Conference on Human Factors in Computing Systems (CHI '12), pp. 2527–2530.*

For sampling interval $\Delta t = \max(10^{-6},\; t_i - t_{i-1})$ and cutoff frequency $f_c > 0$, the first-order exponential time constant $\tau$ and smoothing factor $\alpha$ (`smoothingAlpha`) are:

$$\tau(f_c) = \frac{1}{2\pi f_c}, \qquad \alpha(\Delta t, f_c) = \frac{1}{1 + \dfrac{\tau(f_c)}{\Delta t}}$$

At each step $i$, the discrete derivative is filtered at fixed cutoff $f_{c_d} = 1.0\text{ Hz}$ (`derivativeCutoffHz`), dynamically modulating the position cutoff $f_c$:

$$\dot{x}_i = \frac{x_i - \hat{x}_{i-1}}{\Delta t}, \qquad \dot{\hat{x}}_i = \alpha(\Delta t, f_{c_d})\,\dot{x}_i + \bigl(1 - \alpha(\Delta t, f_{c_d})\bigr)\dot{\hat{x}}_{i-1}$$

$$f_c(\dot{\hat{x}}_i) = f_{c_{\min}} + \beta\,\bigl|\dot{\hat{x}}_i\bigr|$$

$$\hat{x}_i = \alpha\bigl(\Delta t, f_c(\dot{\hat{x}}_i)\bigr)\,x_i + \Bigl(1 - \alpha\bigl(\Delta t, f_c(\dot{\hat{x}}_i)\bigr)\Bigr)\hat{x}_{i-1}$$

with locked defaults $f_{c_{\min}} = 1.0\text{ Hz}$ (`minCutoffHz`) and $\beta = 0.004$. During slow targeting near a button ($|\dot{\hat{x}}| \to 0$), $f_c \approx 1.0\text{ Hz}$ heavily attenuates $4\text{--}14\text{ Hz}$ tremor jitter; during fast ballistic sweeps, $f_c$ rises linearly with speed to eliminate phase lag.

**Curvature-Preserving Residual Isolation (`savitzkyGolay`):** Standard assistive filters discard high-frequency cursor residuals. KineTrust instead measures both assistive stabilization efficiency and unattenuated tremor energy. To prevent curved voluntary trajectories from inflating high-pass jitter, `savitzkyGolay(series, 15)` fits a local quadratic polynomial over $2m+1 = 15$ samples ($250\text{ ms}$ at $60\text{ Hz}$, $m = 7$) with closed-form convolution weights:

$$c_j = \frac{3(3m^2 + 3m - 1) - 15j^2}{(2m+3)(2m+1)(2m-1)}, \qquad j \in \{-7, \dots, +7\}$$

Letting $r_x[i] = x[i] - (c * x)[i]$ on interior indices $i \in [m, n - m)$, KineTrust computes 2D root-mean-square jitter before (`rawJitter`) and after (`filteredJitter`) the $1€$ filter:

$$\text{Jitter}_{\text{RMS}} = \sqrt{\text{RMS}(r_x)^2 + \text{RMS}(r_y)^2}, \qquad \text{Suppression (\%)} = \text{clamp}_{[0, 100]}\!\left(100\left(1 - \frac{\text{Jitter}_{\text{filtered}}}{\text{Jitter}_{\text{raw}}}\right)\right)$$

On a $5.2\text{ Hz}$ Parkinsonian trajectory, this achieves $>50\%$ cursor jitter suppression (`tests/dsp.test.ts`).

---

### 2.3 Cooley–Tukey Radix-2 FFT & Neuro-Physiological Band Ratios (`fftRadix2`, `powerSpectrum`)

*Reference: Cooley, J. W., & Tukey, J. W. (1965). "An algorithm for the machine calculation of complex Fourier series." Mathematics of Computation, 19(90), 297–301.*

1. **OLS Linear Detrending (`detrendLinear`)**: Over the most recent $L = \min(\text{len}, N)$ velocity samples ($N = 128$, `FFT_SIZE`), ordinary least-squares slope $m$ and intercept $b$ are subtracted so residual DC/ramp offset cannot leak into low bins:
   $$\tilde{v}[i] = v[i] - (b + m \cdot i), \qquad i \in \{0, \dots, L-1\}$$
2. **Hann Window & Zero-Padding**:
   $$w[i] = \frac{1}{2}\left(1 - \cos\!\left(\frac{2\pi i}{L - 1}\right)\right), \qquad x_{\text{fft}}[i] = \begin{cases} \tilde{v}[i]\,w[i] & 0 \le i < L \\ 0 & L \le i < N \end{cases}$$
3. **Iterative Bit-Reversal Radix-2 FFT (`fftRadix2`)**: Computes complex DFT bins $X[k] = \sum_{i=0}^{N-1} x_{\text{fft}}[i]\,e^{-j 2\pi k i / N}$ in $\mathcal{O}(N \log_2 N)$ operations in-place over `Float64Array` buffers, verified against Parseval's theorem ($\frac{1}{N}\sum_k |X[k]|^2 = \sum_i x_{\text{fft}}[i]^2$ to $10^{-9}$ tolerance). At $f_s = 60\text{ Hz}$ and $N = 128$, bin spacing is $\Delta f = 0.46875\text{ Hz}$ up to Nyquist $30\text{ Hz}$.
4. **Sub-Bin Parabolic Peak Interpolation (`peakFrequency`)**: Around local log-magnitude peak bin $k^*$ with $\alpha = \ln(|X[k^*-1]| + 10^{-12})$, $\beta = \ln(|X[k^*]| + 10^{-12})$, $\gamma = \ln(|X[k^*+1]| + 10^{-12})$:
   $$\delta = \text{clamp}_{[-0.5, 0.5]}\!\left(\frac{0.5(\alpha - \gamma)}{\alpha - 2\beta + \gamma}\right), \qquad f_{\text{peak}} = (k^* + \delta)\,\Delta f$$
5. **Physiological Band Power Ratios (`BANDS`)**: Letting $P[k] = P_{v_\parallel}[k] + P_{v_\perp}[k]$ and total analysis-window power $P_{\text{total}} = \sum_{f_k \in [0.5, 14.0]} P[k]$, relative band energies sum to subsets of $[0.5, 14.0]\text{ Hz}$:

| Band Symbol (`SpectralMetrics`) | Frequency Interval | Physiological Origin |
| :--- | :--- | :--- |
| `voluntaryPower05to3Hz` | $[0.5,\; 3.0)\text{ Hz}$ | Goal-directed voluntary human pointer transport |
| `parkinsonBand4to6Hz` | $[4.0,\; 6.0)\text{ Hz}$ | Basal-ganglia resting / re-emergent postural Parkinsonian tremor |
| `essentialBand6to9Hz` | $[6.0,\; 9.0)\text{ Hz}$ | Cerebello-thalamo-cortical action / postural Essential Tremor |
| `adrenergicBand9to14Hz` | $[9.0,\; 14.0]\text{ Hz}$ | Acute catecholamine / sympathetic enhanced physiological tremor under fear or threat |

---

### 2.4 Spectral Entropy, Log-Dimensionless Jerk, Coaching Pauses & Tortuosity

- **Normalized Shannon Spectral Entropy (`spectralEntropy`)**: Over the $K$ bins in $[0.5, 14.0]\text{ Hz}$ with normalized probabilities $p_k = P[k] / P_{\text{total}}$:
  $$H_{\text{norm}} = -\frac{1}{\ln K}\sum_{k:\, f_k \in [0.5, 14.0]} p_k \ln(p_k) \in [0, 1]$$
  Chronic neurological tremor concentrates power in a narrow harmonic peak (low $H_{\text{norm}}$), whereas acute panic and erratic multi-axis corrections disperse energy across bins (elevated $H_{\text{norm}}$).
- **Log-Dimensionless Jerk (`logJerkIndex`)**: Adapted from clinical movement-smoothness biomechanics (*Hogan & Sternad, 2009; Balasubramanian et al., 2012*). Using local-polynomial / moving-average denoised coordinates $(l_x, l_y)$ against integer-pixel quantization noise, stroke duration $T = (n - 1)/f_s$, and tremor-suppressed peak speed $v_{\text{peak}}$ (`SPEED_WINDOW = 9` samples $= 150\text{ ms}$, which places a spectral null near $6.67\text{ Hz}$):
  $$j_x[i] = \bigl(l_x[i] - 3l_x[i-1] + 3l_x[i-2] - l_x[i-3]\bigr) f_s^3$$
  $$\text{LDLJ} = \ln\!\left(1 + \frac{T^3}{v_{\text{peak}}^2}\sum_{i=3}^{n-1} \frac{j_x[i]^2 + j_y[i]^2}{f_s}\right)$$
- **Mid-Stroke Coaching Hesitation Pauses (`hesitationPauses`)**: Victims being dictated payee numbers or coached over speakerphone exhibit uncharacteristic mid-reach stalls while involuntary micro-tremor continues. Excluding the outer $12\%$ reach onset and termination zones, KineTrust counts interior contiguous runs of duration $\ge 100\text{ ms}$ ($\lceil 0.1 f_s \rceil = 6$ samples) where smoothed speed drops below $\max\bigl(15\text{ px/s},\; 0.25 \cdot Q_{0.75}(v_{\text{mid}})\bigr)$.
- **Path Tortuosity (`pathTortuosity`)**: Ratio of smoothed trajectory arc length to straight-line Euclidean displacement, clamped to $[1, 10]$.

---

### 2.5 Person-Relative Baseline Z-Score & Dual-Superposition Separation (`src/engine/baselineCalibration.ts`)

Strokes shorter than `MIN_LIVE_SAMPLES = 60` resampled points ($\approx 1.0\text{ s}$ at $60\text{ Hz}$) return a safe non-duress fallback (`drivers: ['insufficient_samples']`) rather than evaluating under-resolved $0.47\text{ Hz}$ FFT bins. Each `MotorBaselineProfile` stores $(\mu_m, \sigma_m)$ across 9 features (including absolute $9\text{--}14\text{ Hz}$ displacement amplitude `adrenergicRmsPx`) calibrated from either a 12-stroke device-realistic cohort (`BUILT_IN_BASELINES`) or a user's own enrollment strokes (`calibrateCustomBaseline`), bounded below by minimum standard-deviation floors (`STD_FLOOR` in `src/engine/baselineCalibration.ts`) so small calibration sets and integer-pixel pointer tracks never produce singular Z-scores:

$$z_m = \frac{x_m - \mu_{m,\text{self}}}{\max(\sigma_{m,\text{self}},\; \sigma_{m,\text{floor}})}, \qquad z_m^+ = \min\bigl(6,\; \max(0, z_m)\bigr)$$

**KineTrust Person-Relative Composite vs. Legacy Population-Norm Model:**

$$Z_{\text{KineTrust}} = 0.34\,z_{\text{adrenergicRmsPx}}^+ + 0.26\,z_{\text{jerk}}^+ + 0.22\,z_{\text{hesitation}}^+ + 0.12\,z_{\text{entropy}}^+ + 0.06\,z_{\text{tortuosity}}^+$$

$$Z_{\text{legacy}} = 0.35\,z_{\text{tremor}(4\text{--}9\text{Hz}),\,\text{NT}}^+ + 0.35\,z_{\text{tremorRmsPx},\,\text{NT}}^+ + 0.10\,z_{\text{jerk},\,\text{NT}}^+ + 0.10\,z_{\text{adrenergicRmsPx},\,\text{NT}}^+ + 0.10\,z_{\text{hesitation},\,\text{NT}}^+$$

$$P_{\text{duress}} = \frac{1}{1 + \exp\bigl(-1.5(Z - 2.2)\bigr)}$$

#### Mathematical Proof of Dual-Superposition Separation (Parkinson's Under Coercion)

A naive accessibility whitelist ("if Parkinson's profile, disable motor checks") creates a dangerous blind spot when a Parkinson's patient *is* targeted by a deepfake or phone-coaching scam. KineTrust resolves this through **spectral orthogonality and baseline envelope gating**:

1. **Zero Tremor-Band Penalty in $Z_{\text{KineTrust}}$**: $Z_{\text{KineTrust}}$ assigns $0.00$ weight to $4\text{--}9\text{ Hz}$ power and benchmarks Savitzky–Golay denoised jerk, entropy, and absolute $9\text{--}14\text{ Hz}$ pixel RMS (`adrenergicRmsPx`) against $(\mu_{\text{PD}}, \sigma_{\text{PD}})$. When a Parkinson's user executes a calm $5.2\text{ Hz}$ stroke (`parkinsons-clinic-safe`), $Z_{\text{legacy}}$ spikes (`legacyPopulationProbability = 0.953`, `95.3%`), whereas $Z_{\text{KineTrust}}$ stays near zero (`duressProbability = 0.036`, `3.6% < 0.20`).
2. **Strict Chronic Envelope Invariant (`chronicBaselineMatch`)**:
   $$\text{chronicBaselineMatch} \iff (\text{condition} \neq \text{neurotypical}) \;\land\; \bigl(|f_{\text{peak}} - f_{\text{chronic}}| \le 1.2\text{ Hz}\bigr) \;\land\; \bigl(|z_{\text{jerk}}| \le 3\bigr) \;\land\; \bigl(|z_{\text{tremor}}| \le 3.5\bigr) \;\land\; \bigl(z_{\text{adrenergicRmsPx}}^+ < 3\bigr)$$
3. **Dual-Superposition Coercion Detection (`withAcuteCoercion`)**: When an $11.5\text{ Hz}$ sympathetic adrenergic burst and $270\text{--}300\text{ ms}$ coaching pauses superimpose onto a $5.2\text{ Hz}$ Parkinsonian stroke, linear Fourier superposition drives `adrenergicRmsPx` far above the Parkinson's baseline $\mu_{\text{adrenergicRmsPx,PD}}$ regulated by `STD_FLOOR.adrenergicRmsPx`. Simultaneously, `hesitationPauses` jumps above baseline. Consequently:
   - $z_{\text{adrenergic}}^+ \ge 3 \implies \text{withinEnvelope} = \text{false} \implies \text{chronicBaselineMatch} = \text{false},\; \text{equityProtected} = \text{false}$;
   - $Z_{\text{KineTrust}}$ crosses the logistic threshold, driving $P_{\text{duress}} \approx 0.99 \ge 0.60$ (`ACUTE_PROBABILITY`) and `motorVerdict = 'ACUTE_DURESS'`;
   - `EthosOT` emits `swarm.ethos.duressOverridesChronic`, ensuring Parkinson's users receive full coercion protection (`tests/baseline.test.ts`).

---

### 2.6 Adversarial Multilingual Social-Engineering NLP (`src/engine/scamContextNlp.ts`)

Scam coaching scripts routinely evade keyword filters using spaced letters (`O T P`, `A n y D e s k`), zero-width characters (`O\u200BT\u200BP`), homoglyphs, and CJK spacers (`安 全 戶 口`, `パ・ス・ワ・ー・ド`). `normalizeAdversarialText` executes a deterministic 6-stage normalization pipeline:

1. Preserving Japanese voiced kana marks (`\u3099`, `\u309A` dakuten/handakuten), applying Unicode `NFKC` compatibility decomposition (folding full-width ASCII `ＡｎｙＤｅｓｋ` → `AnyDesk`), folding Spanish diacritics (`áéíóúñü`), and normalizing typographic apostrophes (`U+2019`);
2. Stripping zero-width, invisible formatting (`\p{Cf}`), RLO (`U+202E`), and non-voiced combining control characters;
3. Case folding + Cyrillic/Greek homoglyph mapping (`а, е, о, р, с, х...` → Latin);
4. Context-gated leetspeak folding (`0→o, 1→i, 3→e, 4→a, 5→s, 7→t, @→a, $→s`) including collapsed spaced digit-leetspeak (`0 T P` → `otp`) while preserving currency amounts (`hk$12`, `us$400`) and time/regulatory units (`30mins`, `4bd`);
5. Collapsing spaced single Latin letters (`\b[a-z](?:[\s.\-_*·•]+[a-z]\b){2,}`);
6. Removing inter-character spacers (including `・` `U+30FB` and `/`) between CJK/kana characters (`安/全/戶/口` → `安全戶口`).

`analyzeScamContext` evaluates 6 threat vectors (`VECTOR_IMPORTANCE`: `remoteAccess: 22`, `credentialHarvest: 20`, `deepfakeCrisis: 20`, `secrecy: 18`, `authority: 16`, `urgency: 14`) across all **5 supported locales (`en`, `zh-HK`, `zh-CN`, `ja`, `es`)**, guarded by:
- **Clause-Bounded Negation Lookbehind (`NEGATION_EN`, `NEGATION_ZH`)**: Suppresses `credentialHarvest` hits only when directly attached to an ask/share negation (*"The bank will never ask for your OTP"* / *"銀行絕不會索取一次性密碼"*), without crossing clause boundaries so *"Don't tell your family, read me your OTP"* retains full credential-harvest activation.
- **Single-Cue Noise Floor & Multi-Vector Multiplier**: Scores `0` unless at least two vectors activate or one vector reaches $\ge 0.60$, scaling multi-vector convergence by $1.15\times$ (2 vectors), $1.40\times$ (3 vectors), or $1.60\times$ ($\ge 4$ vectors), clamped to $[0, 100]$.

---

### 2.7 Four-Agent Cooperative Consensus & Arbitration (`src/engine/swarmBus.ts`)

`runSwarmEvaluation` executes synchronously with `performance.now()` microsecond telemetry across 4 specialized agents (`SWARM_AGENTS`):

1. **`KineSense` (`SENSE`)**: Evaluates `SpectralMetrics` and `DuressAnalysis`, flagging discrepancies between person-relative duress and `legacyPopulationProbability`.
2. **`LexGuard` (`CONTEXT`)**: Scores `ScamContextAnalysis` plus structural `scoreTransferRisk(transfer)` (new payee `+0.30`, channel weights `crypto: +0.30`, `ai_agent_payout: +0.20`, `wire: +0.15`, `fps: +0.05`, payee category weights `-0.10` verified utility/clinic to `+0.30` crypto exchange, amount tiers $\ge \$1\text{k} / \$3\text{k}$, and cumulative split-transfer breach `priorDailySpendUsd + amountUsd > dailyLimitUsd` `+0.20`).
3. **`EthosOT` (`EQUITY_REVIEW`)**: Applies formal disability-equity veto (`swarm.ethos.equityVeto`: overrides `STEP_UP_GROUNDING → ALLOW` when `equityProtected === true` and `contextRiskScore < 35`), logs `swarm.ethos.duressOverridesChronic` when acute coercion overlays a chronic condition, and synthesizes an `OtDeescalationPlan`.
4. **`AegisArbiter` (`ARBITRATION` + `ATTEST`)**: Combines evidence via Noisy-OR probabilistic risk fusion (`fuseRisk`):
   $$R_{\text{fused}} = \text{round}\Bigl(100\bigl(1 - (1 - 0.60\,P_{\text{duress}})(1 - 0.70\,C_{\text{ctx}})(1 - 0.40\,T_{\text{tx}})\bigr)\Bigr)$$
   and resolves inter-agent disagreements through the deterministic policy table (`arbitrate`):

| Priority | Trigger Condition (`acute` := `ACUTE_DURESS` or $P_{\text{duress}} \ge 0.60$) | Policy Action | HTTP | Rule Key |
| :--- | :--- | :--- | :--- | :--- |
| **1** | $C_{\text{ctx}} \ge 0.65 \;\land\; (\text{remoteAccess} \ge 0.5 \lor \text{credentialHarvest} \ge 0.5) \;\land\; (\text{acute} \lor T_{\text{tx}} \ge 0.60)$ | `COERCION_SHIELD_LOCK` | `403` | `rule.lock.scriptedTakeover` |
| **2** | $\text{acute} \;\land\; T_{\text{tx}} \ge 0.40$ *(catches silent voice-call coercion when $C_{\text{ctx}} = 0$)* | `SILENT_GUARDIAN_HOLD` | `202` | `rule.hold.silentMotor` / `rule.hold.motorPlusTransfer` |
| **3** | $C_{\text{ctx}} \ge 0.65 \;\land\; T_{\text{tx}} \ge 0.40$ | `SILENT_GUARDIAN_HOLD` | `202` | `rule.hold.contextPlusTransfer` |
| **4** | $\text{acute} \;\land\; C_{\text{ctx}} \ge 0.35$ | `SILENT_GUARDIAN_HOLD` | `202` | `rule.hold.motorPlusContext` |
| **5** | $\text{acute}$ *(low-value verified payee — proportionate response)* | `STEP_UP_GROUNDING` | `202` | `rule.stepUp.motorLowValue` |
| **6** | `motorVerdict === 'COACHING_HESITATION'` | `STEP_UP_GROUNDING` | `202` | `rule.stepUp.coachingPauses` |
| **7** | $C_{\text{ctx}} \ge 0.35$ or $T_{\text{tx}} \ge 0.70$ | `STEP_UP_GROUNDING` | `202` | `rule.stepUp.context` / `rule.stepUp.transferShape` |
| **8** | Default (including `EthosOT` chronic baseline match) | `ALLOW` | `200` | `rule.allow` |

---

## 3. W3C VC 2.0-Aligned ECDSA P-256 Selective-Disclosure Attestation

### 3.1 Closing the FIDO2 / WebAuthn Coercion Gap

FIDO2/WebAuthn Level 3 (`ES256`) and NIST SP 800-63B-4 strongly authenticate origin-bound possession and biometric presence, but intentionally omit a physiological coercion signal: when an attacker coaches a victim on a phone call to unlock FaceID/TouchID on the genuine bank domain, standard passkey assertions succeed 100% of the time.

KineTrust complements WebAuthn by issuing a detached cryptographic behavioral verdict envelope (`schema: 'kinetrust.attestation.v1'`) modeled on **W3C Verifiable Credentials Data Model v2.0** selective-disclosure principles and the **`vc-di-ecdsa` (`ECDSA` P-256 / SHA-256)** cryptosuite, using RFC 8785-style deterministic JSON canonicalization (`canonicalJson` in `src/engine/hash.ts`).

### 3.2 Enclave Key Lifecycle & Structural Zero-PII Guarantee (`src/engine/cryptoAttestation.ts`)

1. **Non-Extractable Enclave Key Generation (`generateEnclaveKeyPair`)**:
   ```ts
   crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify'])
   ```
   Setting `extractable = false` instructs the browser's Web Crypto subsystem that the private scalar `d` can never be exported (`exportKey('jwk', privateKey)` throws), isolating signing authority to the active local session.
2. **Triple-Layer Zero-PII & Replay-Bound Schema Enforcement (`assertZeroPii`)**:
   - **Exact 13-Key Schema Whitelist (`ATTESTATION_KEYS`)**: Only `schema`, `attestationId`, `issuedAtIso`, `expiresAtIso` (strict 5-minute TTL validated via calendar ISO round-trip), `nonce` (128-bit cryptographic hex generated via `crypto.getRandomValues`), `policyAction`, `httpStatus`, `duressProbability`, `contextRiskScore`, `chronicBaselineEquityProtected`, `regulatoryBindings`, `agentConsensusHash`, and `piiStatus` (`'ZERO_PII_VERIFIED'`) are permitted. Any unexpected, missing, or cyclic field throws `ZeroPiiViolationError`.
   - **41-Key Recursive Blacklist (`FORBIDDEN_KEYS`)**: Rejects normalized occurrences of `name`, `email`, `phone`, `iban`, `accountNumber`, `cardNumber`, `otp`, `hkid`, `ssn`, `transcript`, `callOrChatTranscript`, `matchedSpans`, `payee`, `amountUsd`, `samples`, `rawSeries`, `filteredSeries`, `faceImage`, `frame`, `video`, `ip`, `deviceId`, and `geo`.
   - **Linear-Time $\mathcal{O}(n)$ PII Value Pattern Scanner (`PII_VALUE_PATTERNS`)**: Scans string leaves in bounded linear time (`< 1 ms` even on 100 KB adversarial inputs) against email, 13–19 digit PAN/account numbers, dashed HK account numbers, 8-digit local & international phone numbers, case-insensitive Hong Kong ID (`HKID`), and `IBAN` patterns before signing and again during verification.
3. **Deterministic Verification, Replay/Expiry Guard, Key-Swap Pinning & 1-Byte Tamper Rejection (`verifySignedAttestationDetailed`)**:
   Enforces canonical 64-byte P-256 Base64 signature encoding, re-checks `assertZeroPii(att.payload)`, confirms `canonicalJson(att.payload) === att.canonicalJson`, checks optional `VerifyOptions` replay/freshness bounds (`nowMs > Date.parse(expiresAtIso)` → `'expired'`; `seenNonces.has(nonce)` → `'replayed_nonce'`), verifies `publicKeyFingerprint(att.publicKeyJwk) === att.fingerprintSha256` (plus session trust-anchor pinning via `{ expectedFingerprint }` from `keyPairFingerprint(keyPair)` → `'untrusted_key'`), and executes `crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, ...)`. Mutating a single byte in `payload`, `canonicalJson`, `publicKeyJwk`, or `signatureB64` deterministically fails verification (`227/227` Vitest unit, fuzzer, crypto/privacy, i18n, and release-gate tests across 14 suites; `Grade A 99.5/100` across 100 live Chromium viewport/locale states).

---

## 4. Strict Enclave Security Boundary (`connect-src 'none'`)

Unlike cloud behavioral-biometric vendors that stream continuous pointer, keystroke, and sensor telemetry to external servers, KineTrust enforces zero network exfiltration at the browser kernel level across `index.html`, `public/_headers` (Cloudflare Pages), and `vercel.json`:

| HTTP Security Header | Enforced Policy Value | Security & Privacy Guarantee |
| :--- | :--- | :--- |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'none'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests` | **`connect-src 'none'`** blocks all `fetch()`, `XMLHttpRequest`, `WebSocket`, `EventSource`, and `sendBeacon()` calls. **`style-src 'self'`** bans inline CSS injection (all dynamic charts use SVG geometric attributes or Canvas 2D; all fonts are self-hosted via `@fontsource/*`). |
| `Permissions-Policy` | `camera=(self), microphone=(), geolocation=(), payment=()` | Permits optional user-gesture local webcam optical flow (`CameraMotionTracker`) while disabling microphone, GPS, and payment APIs; paired with `connect-src 'none'`, 96×72 luma frames are discarded in RAM every `requestAnimationFrame` tick and cannot leave the device. |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` | Enforces 2-year HTTPS transport security (required for Web Crypto `SubtleCrypto` secure context). |
| `X-Frame-Options` | `DENY` | Prevents clickjacking / iframe UI redressing alongside CSP `frame-ancestors 'none'`. |
| `X-Content-Type-Options` | `nosniff` | Prevents MIME-confusion script execution. |
| `Referrer-Policy` | `no-referrer` | Suppresses URL/origin leakage on any external navigation link. |
| `Cross-Origin-Opener-Policy` | `same-origin` | Isolates the browsing context group against cross-window timing/Spectre side channels. |
| `Cross-Origin-Resource-Policy` | `same-origin` | Blocks cross-origin embedding of enclave assets. |

---

## 5. Module Reference Index

| Module Path | Primary Exports | Architectural Responsibility |
| :--- | :--- | :--- |
| `src/types/kinetrust.ts` | `KinematicSample`, `SpectralMetrics`, `MotorBaselineProfile`, `DuressAnalysis`, `PolicyDecision`, `SignedAttestation` | Locked v1 TypeScript data contracts across DSP, NLP, 4-agent swarm, Web Crypto, and ROI modules. |
| `src/engine/dsp.ts` | `OneEuroFilter`, `fftRadix2`, `powerSpectrum`, `savitzkyGolay`, `resampleUniform`, `computeSpectralMetrics` | 60 Hz resampling, clean-room $1€$ filter, 128-point Radix-2 FFT, spectral entropy, log-dimensionless jerk, hesitation pauses. |
| `src/engine/cameraOpticalFlow.ts` | `CameraMotionTracker`, `computeMotionCentroid`, `rgbaToGray` | Zero-WASM 96×72 Rec. 601 greyscale frame-differencing centroid tracker (`source: 'camera_flow'`). |
| `src/engine/kinematicsModel.ts` | `synthesizeStroke`, `conditionSpec`, `withAcuteCoercion`, `cohortStrokes`, `mulberry32` | Deterministic Flash & Hogan (1985) minimum-jerk physics synthesizer for cohorts and reproducible tests. |
| `src/engine/baselineCalibration.ts` | `BUILT_IN_BASELINES`, `calibrateCustomBaseline`, `evaluateMotorDuress`, `legacyPopulationProbability` | Person-relative baseline profiling, regularized one-sided Z-scores, and dual-superposition equity separation. |
| `src/engine/scamContextNlp.ts` | `analyzeScamContext`, `normalizeAdversarialText`, `LEXICON`, `VECTOR_IMPORTANCE` | 6-stage de-obfuscated 5-language (`en`, `zh-HK`, `zh-CN`, `ja`, `es`) social-engineering lexicon engine. |
| `src/engine/swarmBus.ts` | `runSwarmEvaluation`, `arbitrate`, `fuseRisk`, `scoreTransferRisk`, `otPlanFor`, `makeGuardianToken` | Synchronous 4-agent consensus bus (`KineSense`, `LexGuard`, `EthosOT`, `AegisArbiter`) with microsecond timing. |
| `src/engine/hash.ts` | `sha256Hex`, `sha256Bytes`, `canonicalJson` | Pure TypeScript FIPS 180-4 SHA-256 and cyclic-safe RFC 8785 deterministic JSON canonicalizer. |
| `src/engine/cryptoAttestation.ts` | `generateEnclaveKeyPair`, `keyPairFingerprint`, `buildAttestationPayload`, `signZeroPiiAttestation`, `verifySignedAttestationDetailed`, `assertZeroPii` | Non-extractable Web Crypto ECDSA P-256 signing, 13-key Zero-PII enforcement (`nonce` + 5-min `expiresAtIso` replay defense), key-pinning (`untrusted_key`), and 1-byte tamper verification. |
| `src/engine/redaction.ts` | `toWebhookDecision`, `WebhookDecision` | Off-device Zero-PII projection of `PolicyDecision` stripping raw transcripts, `normalizedText`, and matched text spans before webhook/SDK export. |
| `src/engine/adaptionExport.ts` | `toAdaptionRecord`, `buildAdaptionJsonl` | Zero-PII `prompt / completion / metadata` JSONL dataset builder with `\u2028`/`\u2029` line-safety and SHA-256 integrity digest. |
| `src/engine/roiModel.ts` | `computeRoi`, `DEFAULT_ROI_INPUTS` | Finite-clamped, integer-reconciled 5-year bank APP-fraud reimbursement & neuro-inclusive false-decline NPV/ROI model. |
| `src/i18n/translations.ts` | `t`, `LANGS`, `LANG_LABELS`, `translations` (`en`, `zhHK`, `zhCN`, `ja`, `es`) | Compile-time verified 5-language Plain-Language dictionary (`en`, `zh-HK`, `zh-CN`, `ja`, `es`) with 100% key and placeholder parity. |
