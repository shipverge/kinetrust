# DESIGN.md — KineTrust 動信護盾

**Aesthetic: Swiss Financial-Clinical Vault.** Stripe's ledger precision × Apple's Secure Enclave restraint × a calibrated clinical instrument. Light, quiet, exact. It should read as something a bank's fraud desk and an occupational therapist would both trust, not as an "AI product".

Mode: **Operate** (tool / instrument). Precision and restraint beat novelty. One sans family, a predictable grid, solid surfaces, numbers that line up.

## 1. Words before pixels

| | |
|---|---|
| Artifact | Single-page on-device payment-coercion instrument + governance console |
| Audience | Hackathon judges (bank risk, security, accessibility), bank fraud teams, OTs, older customers |
| Primary action | Evaluate a payment (draw a stroke or run a scenario) and see why the decision was made |
| Adjectives | calibrated, quiet, legible, accountable, humane |
| Never | neon, purple/violet gradients, dark "hacker" terminals, glassmorphism, glow, fake window chrome, emoji icons, KPI-card soup, all-caps template chrome |

## 2. Colour tokens (exact)

| Token | Hex | Role | Contrast on white |
|---|---|---|---|
| `--kt-canvas` | `#F6F7F9` | Page background (also `theme-color`) | — |
| `--kt-surface` | `#FFFFFF` | Cards, panels, tables | — |
| `--kt-surface-subtle` | `#EEF2F6` | Table headers, wells, inactive tabs, code blocks | — |
| `--kt-border` | `#DCE2EA` | 1 px hairlines on every card and divider | — |
| `--kt-cobalt` | `#0F3D8C` | **Primary Authority Cobalt** — the one primary CTA per view, links, focus ring, selected state | 10.2:1 (AAA) |
| `--kt-teal` | `#0B6E69` | **Clinical Teal** — ALLOW, chronic-baseline-safe, equity override, verified signature | 6.1:1 (AA, AAA large) |
| `--kt-amber` | `#A85300` | **Caution Amber** — STEP_UP_GROUNDING, SILENT_GUARDIAN_HOLD, coaching hesitation | 5.4:1 (AA) |
| `--kt-vermilion` | `#B42318` | **Acute Duress Vermilion** — ACUTE_DURESS, COERCION_SHIELD_LOCK, invalid signature | 6.6:1 (AA) |
| `--kt-text` | `#111827` | Primary text | 17.7:1 |
| `--kt-text-secondary` | `#4B5563` | Labels, captions, helper text | 7.6:1 (AAA; 7.0:1 on canvas) |

Tints for status backgrounds (badges, banners): cobalt `#E7EEF9`, teal `#E3F2F1`, amber `#FBEFE2`, vermilion `#FBEAE8`. Status colour is **never** the only signal: every status has an icon (lucide) and a text label.

Palette weight (60-30-10): ~60% canvas/surface neutrals, ~30% text greys and hairlines, ≤10% cobalt. Teal/amber/vermilion appear only where they carry meaning.

## 3. Typography

| Use | Family | Size / weight | Notes |
|---|---|---|---|
| UI text | IBM Plex Sans | 16 px / 400, 500 for labels | self-hosted `@fontsource`, no CDN |
| Headings | IBM Plex Sans | 22 / 28 / 36 px, 600, `letter-spacing: -0.01em` | sentence case |
| Numbers, Hz, ms, hashes, money | IBM Plex Mono | same size as context | `font-variant-numeric: tabular-nums` (`.kt-num`) — every column of figures aligns |
| Chinese | system HK fallback (`PingFang HK`, `Noto Sans HK`) | +1 px vs Latin for parity | — |
| **Calm mode** | **Atkinson Hyperlegible** | **20 px base**, line-height 1.7 | `:root[data-calm="true"]` |

## 4. Dual-mode: OT Low-Stimulus Calm Mode

Triggered by the user, or recommended by EthosOT (`otDeescalationPlan.calmModeRecommended`).

- Font switches to Atkinson Hyperlegible, base 20 px.
- All interactive targets ≥ **56 × 56 px** (`--kt-target: 56px`; default 44 px).
- Motion duration → 0 ms; shadows flatten; no auto-advancing content.
- One instruction per screen region; breathing pacer uses the `breathingCadenceSec` from the decision (e.g. 4-4-6).
- Copy is second person, short sentences, never blames ("You haven't done anything wrong").

## 5. Layout & components

- 12-column grid, max width 1200 px, 24 px gutters; single column below 768 px.
- **Cards:** white, 1 px `#DCE2EA`, radius 12 px, shadow `0 1px 2px rgba(17,24,39,.06), 0 0 0 1px rgba(17,24,39,.04)`. No nested cards.
- **Buttons:** primary = solid cobalt, white text, radius 8 px; secondary = white with 1 px border; press feedback `transform: scale(0.97)` for 140 ms `cubic-bezier(0.23,1,0.32,1)`; hover only under `@media (hover: hover)`.
- **Decision badge:** icon + action label + `HTTP 200/202/403` in mono; colour from status map above.
- **Spectrum chart:** SVG bars, band regions shaded with 8% tints (voluntary grey, 4–6 Hz teal, 6–9 Hz cobalt, 9–14 Hz vermilion), axis labels in mono.
- **Swarm transcript:** vertical timeline, one row per message: agent name, phase chip, claim (i18n), confidence + latency in mono, collapsible evidence list; `verdictShift` rendered as an inline "ALLOW → SILENT_GUARDIAN_HOLD" chip.
- **Attestation panel:** canonical JSON in a subtle well (mono, 13 px), fingerprint split in 4-char groups, verify / tamper buttons, result line with icon.
- **Focus:** 2 px cobalt outline, 2 px offset, on every interactive element.

## 6. Hard rules (security-driven)

- **No inline `style=`** in HTML or TSX — CSP is `style-src 'self'`. Dynamic geometry goes through SVG attributes (`width`, `x`, `d`), `<canvas>`, or class names.
- No external fonts, images, scripts or analytics. `connect-src 'none'`.
- No `dangerouslySetInnerHTML`.
- Camera preview, if shown, is mirrored, small, and labelled "stays on this device".

## 7. Motion

Purposeful only: decision badge fades/slides 8 px in 180 ms ease-out; swarm rows stagger 40 ms when a new decision arrives; nothing loops except the breathing pacer. All of it is disabled by `prefers-reduced-motion` and by calm mode.

## 8. Voice

Plain, specific, calm. Say what happened and what to do next. No "revolutionary", "seamless", "AI-powered", no exclamation marks in system copy. Numbers come with units.
