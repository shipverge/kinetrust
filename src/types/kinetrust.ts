/**
 * KineTrust (動信護盾) — LOCKED CONTRACTS v1
 * Every engine module and every UI component builds against these types.
 * Do not change field names without bumping the attestation schema.
 */

// ───────────────────────── Locale ─────────────────────────

export type Lang = 'en' | 'zh-HK' | 'zh-CN' | 'ja' | 'es';

// ───────────────────────── Kinematics ─────────────────────────

export type SampleSource = 'pointer' | 'camera_flow' | 'simulation';

export interface KinematicSample {
  /** Timestamp in milliseconds (monotonic, relative or absolute). */
  t: number;
  /** Horizontal position in CSS pixels (or normalised units for camera flow). */
  x: number;
  /** Vertical position in CSS pixels. */
  y: number;
  /** 0..1 contact pressure (0.5 when the device does not report it). */
  pressure: number;
  source: SampleSource;
}

export interface FftBin {
  freqHz: number;
  magnitude: number;
}

export interface SpectralMetrics {
  /** Relative power (0..1) of each band over the 0.5–14 Hz analysis window. */
  voluntaryPower05to3Hz: number;
  parkinsonBand4to6Hz: number;
  essentialBand6to9Hz: number;
  adrenergicBand9to14Hz: number;
  /** Absolute 9–14 Hz displacement RMS in px (position spectrum, Hann-corrected). */
  adrenergicRmsPx: number;
  /** Absolute 4–9 Hz (Parkinsonian + essential) displacement RMS in px. */
  tremorRmsPx: number;
  /** Normalised Shannon entropy (0..1) of the 0.5–14 Hz power spectrum. */
  spectralEntropy: number;
  /** Frequency of the strongest non-DC bin above 0.5 Hz. */
  dominantFreqHz: number;
  /** Strongest peak in the tremor range 3.5–16 Hz (sub-bin interpolated). */
  tremorPeakHz: number;
  /** RMS of the high-pass (tremor) residual before One-Euro filtering, px. */
  rawJitter: number;
  /** RMS of the high-pass residual after One-Euro filtering, px. */
  filteredJitter: number;
  /** 100 * (1 - filtered/raw), clamped 0..100. */
  jitterSuppressionPct: number;
  /** Log dimensionless jerk (higher = less smooth). Typical 4..16. */
  logJerkIndex: number;
  /** Number of mid-stroke pauses (speed < threshold for >= 100 ms). */
  hesitationPauses: number;
  /** Path length / straight-line displacement (>= 1). */
  pathTortuosity: number;
  /** Uniformly resampled sample rate used for FFT (Hz). */
  sampleRateHz: number;
  /** Number of uniformly resampled points analysed. */
  sampleCount: number;
  /** One-sided magnitude spectrum up to 16 Hz (for charts). */
  fftBins: FftBin[];
  /** Resampled tremor-axis series before filtering (for charts). */
  rawSeries: number[];
  /** Same series after One-Euro filtering. */
  filteredSeries: number[];
}

// ───────────────────────── Baselines ─────────────────────────

export type MotorCondition =
  | 'neurotypical'
  | 'parkinsons_tremor'
  | 'essential_tremor'
  | 'post_stroke_hemiparesis';

export interface MeanStd {
  mean: number;
  std: number;
}

export interface MotorBaselineProfile {
  id: string;
  label: string;
  condition: MotorCondition;
  logJerk: MeanStd;
  spectralEntropy: MeanStd;
  voluntaryPower: MeanStd;
  parkinsonBand: MeanStd;
  essentialBand: MeanStd;
  adrenergicBand: MeanStd;
  adrenergicRmsPx: MeanStd;
  hesitationPauses: MeanStd;
  pathTortuosity: MeanStd;
  /** Characteristic chronic tremor frequency, if any (Hz). */
  chronicTremorHz: number | null;
  calibratedAt: string;
  /** Number of strokes the profile was built from. */
  strokeCount: number;
}

export type MotorVerdict =
  | 'CALM'
  | 'CHRONIC_BASELINE_SAFE'
  | 'COACHING_HESITATION'
  | 'ACUTE_DURESS';

export interface DuressAnalysis {
  /** Composite one-sided deviation from the person's own baseline. */
  duressZScore: number;
  /** Logistic mapping of the z-score, 0..1. */
  duressProbability: number;
  /** True when the observed tremor matches the profile's chronic signature. */
  chronicBaselineMatch: boolean;
  /** True when equity rules suppressed a raw tremor signal that would otherwise alarm. */
  equityProtected: boolean;
  motorVerdict: MotorVerdict;
  /** Machine-readable driver keys (i18n: `driver.<key>`). */
  drivers: string[];
  baselineId: string;
  /** What a population-norm (tremor = anomaly) biometric would have scored, 0..1. */
  legacyPopulationProbability: number;
}

// ───────────────────────── Scam context NLP ─────────────────────────

export type ScamVector =
  | 'urgency'
  | 'secrecy'
  | 'authority'
  | 'remoteAccess'
  | 'credentialHarvest'
  | 'deepfakeCrisis';

export type ScamVectorScores = Record<ScamVector, number>;

export interface MatchedSpan {
  text: string;
  vector: ScamVector;
  weight: number;
}

export interface ScamContextAnalysis {
  /** 0..100. Exactly 0 for benign text. */
  contextRiskScore: number;
  /** Per-vector 0..1 activation. */
  vectors: ScamVectorScores;
  matchedSpans: MatchedSpan[];
  /** Modus-operandi templates matched (`nlp.template.<id>`). */
  matchedTemplates: string[];
  language: 'en' | 'zh-HK' | 'mixed';
  /** i18n key: `nlp.summary.<key>`. */
  summary: string;
  /** Normalised text the detector actually scanned (for transparency). */
  normalizedText: string;
}

// ───────────────────────── Transfer ─────────────────────────

export type Currency = 'USD' | 'HKD';
export type TransferChannel = 'wire' | 'fps' | 'crypto' | 'ai_agent_payout';
export type PayeeCategory =
  | 'utility_verified'
  | 'clinic_verified'
  | 'unknown_individual'
  | 'crypto_exchange';

export interface TransferContext {
  amountUsd: number;
  /** Display currency; amountUsd is always the normalised USD value. */
  currency: Currency;
  isNewPayee: boolean;
  channel: TransferChannel;
  payeeCategory: PayeeCategory;
  /** Live call / chat transcript (may be empty: silent coached call). */
  callOrChatTranscript: string;
  dailyLimitUsd: number;
  priorDailySpendUsd: number;
  /** Hours since this payee was first added (smurfing / split-transfer signal). */
  payeeAgeHours?: number;
}

// ───────────────────────── Swarm ─────────────────────────

export type SwarmAgentId = 'KineSense' | 'LexGuard' | 'EthosOT' | 'AegisArbiter';

export type SwarmPhase = 'SENSE' | 'CONTEXT' | 'EQUITY_REVIEW' | 'ARBITRATION' | 'ATTEST';

export interface SwarmMessage {
  id: string;
  seq: number;
  from: SwarmAgentId;
  to: SwarmAgentId | 'ALL';
  phase: SwarmPhase;
  /** Measured wall time for this agent step (performance.now()). */
  latencyMs: number;
  /** i18n key (`swarm.<agent>.<claim>`). */
  claim: string;
  /** Interpolation values for the claim key. */
  claimParams?: Record<string, string | number>;
  /** 0..1 */
  confidence: number;
  evidence: string[];
  /** Set when this message changed the running verdict (e.g. "ALLOW → SILENT_GUARDIAN_HOLD"). */
  verdictShift?: string;
}

export type PolicyAction =
  | 'ALLOW'
  | 'STEP_UP_GROUNDING'
  | 'SILENT_GUARDIAN_HOLD'
  | 'COERCION_SHIELD_LOCK';

export type PolicyHttpStatus = 200 | 202 | 403;

export interface OtDeescalationPlan {
  /** Enable Atkinson Hyperlegible 20px, >=56px targets, reduced motion. */
  calmModeRecommended: boolean;
  /** i18n keys `ot.step.<key>`. */
  groundingSteps: string[];
  /** Paced-breathing cadence in seconds (inhale, hold, exhale). */
  breathingCadenceSec: [number, number, number];
  /** Cooling-off period before the transfer can be re-attempted. */
  coolingOffMinutes: number;
  /** i18n key for the user-facing script. */
  scriptKey: string;
}

export interface ZeroPiiGuardianToken {
  /** Opaque, deterministic token id (SHA-256-derived, no PII). */
  tokenId: string;
  /** Risk tier shared with a nominated trusted contact. */
  riskTier: 'LOW' | 'ELEVATED' | 'HIGH' | 'CRITICAL';
  policyAction: PolicyAction;
  /** Rounded amount band, never the exact amount. */
  amountBand: '<100' | '100-999' | '1k-9.9k' | '10k+';
  issuedAtIso: string;
  /** i18n key for the caregiver message. */
  messageKey: string;
}

export interface PolicyDecision {
  action: PolicyAction;
  httpStatus: PolicyHttpStatus;
  /** 0..100 fused risk. */
  riskScore: number;
  equityOverrideApplied: boolean;
  regulatoryTags: string[];
  otDeescalationPlan: OtDeescalationPlan;
  swarmTranscript: SwarmMessage[];
  totalLatencyMs: number;
  caregiverRiskToken?: ZeroPiiGuardianToken;
  /**
   * Inputs echoed for the on-device UI. NOTE: `context.normalizedText` / `matchedSpans`
   * and swarm evidence can contain transcript fragments — never serialise a
   * PolicyDecision off-device; use `toWebhookDecision()` instead.
   */
  duress: DuressAnalysis;
  context: ScamContextAnalysis;
  /** SHA-256 hex of the agent claims (used in attestation). */
  agentConsensusHash: string;
  /** i18n key of the arbitration rule that fired (`rule.*`). */
  arbitrationRule: string;
}

// ───────────────────────── Attestation ─────────────────────────

export interface ZeroPiiAttestationPayload {
  schema: 'kinetrust.attestation.v1';
  attestationId: string;
  /** 128-bit CSPRNG hex nonce preventing replay across sessions. */
  nonce: string;
  issuedAtIso: string;
  /** Replay-window expiry timestamp (default 5 minutes after issuedAtIso). */
  expiresAtIso: string;
  policyAction: PolicyAction;
  httpStatus: PolicyHttpStatus;
  duressProbability: number;
  contextRiskScore: number;
  chronicBaselineEquityProtected: boolean;
  regulatoryBindings: string[];
  agentConsensusHash: string;
  piiStatus: 'ZERO_PII_VERIFIED';
}

export interface SignedAttestation {
  payload: ZeroPiiAttestationPayload;
  canonicalJson: string;
  signatureB64: string;
  publicKeyJwk: JsonWebKey;
  algorithm: 'ECDSA-P256-SHA256';
  /** SHA-256 hex of the canonical public JWK (crv,kty,x,y). */
  fingerprintSha256: string;
}

// ───────────────────────── Scenarios & ROI ─────────────────────────

export type ScenarioId =
  | 'calm-utility'
  | 'parkinsons-clinic-safe'
  | 'deepfake-grandchild-coercion'
  | 'remote-access-bank-coaching';

export interface ClinicalScenario {
  id: ScenarioId;
  /** i18n keys `scenario.<id>.title` / `.description`. */
  titleKey: string;
  descriptionKey: string;
  baselineCondition: MotorCondition;
  transfer: TransferContext;
  /** Display amount in the scenario's currency. */
  displayAmount: number;
  expectedAction: PolicyAction;
  expectedHttpStatus: PolicyHttpStatus;
}

export interface RoiInputs {
  /** Retail customers covered. */
  customers: number;
  /** Annual authorised-push-payment fraud losses (USD). */
  annualAppFraudLossUsd: number;
  /** Share of APP fraud with a coached / coerced signature (0..1). */
  coercedShare: number;
  /** Expected interception rate on coerced transfers (0..1). */
  interceptionRate: number;
  /** Share of reimbursement borne by the sending bank (UK PSR: 0.5). */
  bankReimbursementShare: number;
  /** Customers with motor conditions (0..1). */
  motorConditionPrevalence: number;
  /** Annual false declines per motor-condition customer under legacy biometrics. */
  legacyFalseDeclinesPerYear: number;
  /** Avg. cost per false decline (support call + churn risk), USD. */
  costPerFalseDeclineUsd: number;
  /** Share of those false declines KineTrust removes (0..1). */
  falseDeclineReduction: number;
  /** Annual platform cost, USD. */
  annualPlatformCostUsd: number;
  /** One-off integration cost, USD. */
  integrationCostUsd: number;
  /** Discount rate for NPV (0..1). */
  discountRate: number;
}

export interface RoiYear {
  year: number;
  fraudSavingsUsd: number;
  falseDeclineSavingsUsd: number;
  costUsd: number;
  netUsd: number;
  cumulativeNetUsd: number;
}

export interface RoiResult {
  years: RoiYear[];
  fiveYearNetUsd: number;
  npvUsd: number;
  roiMultiple: number;
  paybackMonths: number | null;
  /** Neuro-divergent customers no longer falsely declined per year. */
  customersProtectedPerYear: number;
  assumptions: string[];
}
