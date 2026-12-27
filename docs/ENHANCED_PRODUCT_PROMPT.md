# Enhanced product prompt — KineTrust 動信護盾

_Prepared with the `enhance-prompt` skill format. Paste into Stitch (or hand to a UI agent) to generate screens consistent with [DESIGN.md](../DESIGN.md)._

---

A calibrated, quiet, bilingual (English / Traditional Chinese) on-device payment-coercion instrument for banks: it reads how a payment is signed — motion, conversation and transfer shape — against the customer's own motor baseline, holds coerced transfers, and never declines a person because they have a tremor.

**DESIGN SYSTEM (REQUIRED):**
- Platform: Web, desktop-first, fully responsive to 390 px mobile
- Theme: Light, Swiss Financial-Clinical Vault — precise, restrained, trustworthy, generous whitespace, 1 px hairlines, no gradients, no glow, no dark mode
- Background: Vault Canvas Grey (#F6F7F9) for the page background
- Surface: Ledger White (#FFFFFF) for cards, panels and tables
- Subtle Surface: Instrument Well Grey (#EEF2F6) for table headers, code wells and inactive tabs
- Border: Hairline Slate (#DCE2EA) for 1 px card borders and dividers
- Primary Accent: Authority Cobalt (#0F3D8C) for the single primary call-to-action per view, links, selected states and focus rings
- Success / Safe: Clinical Teal (#0B6E69) for ALLOW, chronic-baseline-safe, equity override and valid signatures
- Caution: Caution Amber (#A85300) for grounding pauses and silent guardian holds
- Danger: Acute Duress Vermilion (#B42318) for acute duress, coercion lock and invalid signatures
- Text Primary: Ink Navy-Black (#111827) for headings and body text
- Text Secondary: Slate Grey (#4B5563) for labels, captions and helper text
- Typography: IBM Plex Sans for UI; IBM Plex Mono with tabular numerals for every number, frequency, latency, hash and amount; calm mode switches to Atkinson Hyperlegible at 20 px
- Buttons: 8 px radius, solid cobalt primary, white secondary with hairline border, 44 px minimum height (56 px in calm mode), subtle press scale
- Cards: 12 px radius, white, hairline border, barely-there shadow for elevation; never nested
- Status: always icon + text label + colour, never colour alone
- Motion: minimal, 180 ms ease-out, disabled for reduced motion and calm mode

**Page Structure:**
1. **Header bar:** shield-and-pulse logo mark, "KineTrust 動信護盾" wordmark, an "Offline by design · connect-src none" status chip, language toggle (English / 繁體中文), and a "Low-stimulus calm mode" switch.
2. **Hero statement:** one-line headline "Holds coerced payments. Never declines a tremor." with a single sentence of subtext and the primary cobalt button "Evaluate a payment"; no stock imagery, no illustration.
3. **Signing workbench (two columns):** left — a confirmation pad canvas with start/end markers, input-source segmented control (Pointer / Camera micro-motion / Simulation), baseline selector (Neurotypical, Parkinson's, Essential tremor, Post-stroke, My calibrated baseline) and a "Calibrate from my strokes" secondary button; right — transfer details form with labelled fields (amount with HKD/USD, new payee toggle, channel select, payee type select, optional transcript textarea).
4. **Signal readout:** an SVG velocity-spectrum chart (0–16 Hz) with the four clinical bands shaded and labelled, a raw-vs-filtered tremor trace, and a compact metric table (tremor peak Hz, band powers, jitter suppression %, log jerk, mid-stroke pauses, path tortuosity, duress probability, population-model score) with info tooltips.
5. **Reference scenarios strip:** four selectable scenario rows (Monthly electricity bill · Physio copay with Parkinson's tremor · Deepfake grandchild emergency · Fake regulator with remote access), each showing amount, expected outcome badge and a "Run scenario" button.
6. **Decision panel:** large decision badge (Allow / Pause and ground / Silent guardian hold / Coercion shield lock) with HTTP status in mono, fused risk score, decision time in ms, the rule that fired, motor verdict and drivers list, and an "Equity override applied" teal banner when relevant.
7. **Four-agent consensus timeline:** vertical timeline of KineSense → LexGuard → EthosOT → AegisArbiter → Attest messages, each with agent role, phase chip, claim, confidence, latency, expandable evidence and inline verdict-change chips; disagreements highlighted in amber.
8. **Scam-context reading:** six vector meters (urgency, secrecy, authority impersonation, remote access, code/password request, family-crisis story), detected language, the de-obfuscated text and highlighted matched cues.
9. **Customer-safe screen preview:** calm, neutral hold message with an OT grounding plan (numbered steps), a 4-4-6 breathing pacer and cooling-off timer — designed so a scammer watching via screen share is not tipped off.
10. **Governance and attestation:** "Sign attestation" primary button, canonical JSON payload well, ECDSA P-256 public key fingerprint, signature, "Verify" and "Flip one byte and re-verify" buttons with result line, Zero-PII verified chip, regulatory bindings list, trusted-contact token card, and "Export training data (JSONL)" with SHA-256 digest.
11. **Five-year business case:** editable input table (customers, APP fraud losses, coerced share, interception rate, reimbursement share, motor-condition prevalence, false-decline costs, platform costs) beside results (five-year net, NPV, benefit/cost, payback months, customers protected per year) and a per-year table; assumptions listed beneath.
12. **Footer:** privacy statement ("What stays on this device"), security headers in force, MIT licence, "Not a medical device" disclaimer.
