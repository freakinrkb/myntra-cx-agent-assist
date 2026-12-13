# Implementation Report — Myntra CX Intelligent Agent Assist Workspace 2.0

Date: 2026-12-13 · Location: `~/Projects/myntra-cx-agent-assist` · Zero-cost static PWA (Vite + React + TypeScript, no backend, no paid APIs)

## 1. Repository audit (Phase 1)

- **No local repository existed.** The only prior artefact was the deployed single-file
  site at https://myntra-general-returns-guide.vercel.app/ (static HTML, 20 handbook topics,
  inline CSS/JS, no framework, no router, no tests).
- A new repo was therefore scaffolded in `~/Projects/myntra-cx-agent-assist`, and the
  deployed handbook was extracted **verbatim** to `src/data/handbook.json` (20 topics) and
  preserved as Reference Mode. Existing URLs were a single page, so there were no deep
  routes to retain; the original content, scripts, TATs, tags and source notes are kept.
- **Unavailable sources (explicitly not inspected, not claimed):**
  - `Myntra_General_and_Returns_Live_Call_Guide.pdf` — not present in this workspace.
  - `Myntra_CX_Training_Handbook_with_Full_Mock_Calls.pdf` — not present; represented only
    via the deployed handbook's per-page citations.
  - The complete “Delivery SOP Answers” conversation — available only as the rules/excerpts
    summarised in the master prompt. Nothing beyond that was assumed.
  - The complete Agent Assist article index — only the §14 row ranges in the prompt were
    supplied. Exact AA titles for most rows are therefore marked unverified.

## 2. Source priority applied

Official AA (not accessed, by design) > SBR/routing instruction in prompt > trainer/TL
clarifications in prompt > deployed handbook (Training Example) > prompt-generated inference
(used for search synonyms only, never for operational policy). AI assumptions never override
verified instructions; missing values render as “Verify in current AA”.

## 3. Coverage matrix (46 structured scenarios)

| Category | n | | Verification | n |
|---|---|---|---|---|
| General | 12 | | Training Example | 19 |
| Returns | 10 | | Trainer Clarified | 11 |
| Delivery (transfer) | 6 | | Needs Verification | 16 |
| Account | 3 | | Handling: handle 35 (+1 reference) | |
| Pickup Dispute | 3 | | transfer-delivery 6 · transfer-exchange 2 · transfer-refund 2 | |
| Return on Hold | 3 | | | |
| Escalation / Exchange / Refund | 2 each | | | |
| Customer Feedback / WPR / Existing Complaint | 1 each | | | |

Every scenario carries: stable ID, intent, utterances, aliases/abbreviations, handle/transfer
classification, probes, SA conditions, exceptions, AA refs (row + title-verified flag),
Smart Assist steps, incident & task tagging (separate blocks), TAT with verified flag,
EN + Roman Hinglish scripts (+ short/irate/follow-up/transfer variants where supplied),
SA issue/VOC defaults, UDial issue line, QA warnings, prohibited assurances, source refs,
verification status, last-verified date.

## 4. Contradiction register

1. **GT invoice timing** — handbook p.26 itself flags a policy conflict. Scenario shows both
   source-stated windows and marks the timeline **unverified**.
2. **Documentation format** — older generic handbook examples vs the mandatory 4-field SA
   format. Per prompt §8 the 4-field format wins in Live Assist; the old format survives
   only verbatim inside Reference Mode / the “Incident notes” handbook entry.
3. **DT0002 demo figures** (e.g. Shadowfax 48h closed-box) are labelled training-demo and
   unverified in the Timeline view; they are never presented as live timelines.
4. **Full Item Missing / physically-picked-and-refund tags** sit under Delivery/Refund tags
   in the handbook, while the prompt routes Full Item Missing to Delivery transfer. Routing
   follows the prompt; source tags are preserved with a verification note.
5. **Article 163 Action A/B** text and most exact AA titles were not supplied — the tree
   captures inputs and routes the agent to the live AA branch; it never approves.

## 5. Fully implemented and tested

- **Live Assist Mode** — natural-language/Hinglish concern input, ranked suggestions with
  reasons, routing-critical disambiguation question, routing banner with configurable skill
  profile (default General+Returns; SBR template `Other → I need to talk to a supervisor →
  Resolution pending`, campaign `TechM_Noida_IB_L1_Xpert`, `WARM_TRANSFER`, Order/Non-Order).
- **Routing engine** (`src/lib/routing.ts`) — intent-first; Delivery/Exchange/Refund transfer,
  General/Returns handle; profile changes re-route deterministically.
- **Search** (`src/lib/search.ts`) — exact > alias/abbreviation > synonym-expanded >
  fuzzy (Levenshtein) > intent rules. Prompt examples tested: “pickup wala nahi aaya”,
  “tag loop galat”, “product different mila”, “marked delivered not received”,
  “refund nahi aaya”, “senior se baat”, “existing auto task”, misspellings.
- **SA Notes generator** — exactly `VOC / Issue / Action / Emotion`, action-aware
  (unticked complaint ⇒ “complaint creation pending”; unticked transfer-completion ⇒
  “transfer initiated; completion pending”), TAT only inside Action when actually
  communicated, manual emotion, manual-edit protection with Draft/Ready indicator and
  reset-to-generated. **UDial** (1–2 sentences, same case state) and **conditional Task
  Notes** (appear on task actions or on-demand preview; never forced for info enquiries).
- **QA guardrails** — scenario-aware; mandatory doorstep-only pickup OTP for 3PL pickups
  (EN + Hinglish verbatim from prompt), excluded for ML/FKL/Ekart, “confirm partner” when
  unknown; duplicate-complaint, seller-contact, supervisor/legal, timeline-stage warnings.
- **Decision trees** — delayed pickup, missing tag loop, wrong tag loop (Art. 163 inputs,
  no auto-approval), return cancellation (status-driven), existing-complaint follow-up
  (incl. approved≠picked, auto-task awaiting decision), serviceability intent.
- **Scenario Library** (category/handling/verification filters, favourites), **SOP Index**
  (29 rows from prompt ranges, copy title/topic + keywords, no invented titles),
  **DT0002 Timeline** (partner/box rules from handbook only, Sat-counts/Sun-skipped
  business-day calculator with explicit holiday-calendar limitation),
  **Practice Mode** (synthetic anonymised utterances, routing + tagging quiz with
  source-grounded explanations), **Reference Mode** (original 20 topics verbatim),
  **Sources & Coverage** view (this report, in-app).
- **Productivity** — per-field/per-panel copy (exact text, no UI labels), Copy All
  Documentation with labelled sections, pin/favourites, recents, `Ctrl/⌘K` focus,
  New Call reset (case text lives only in tab memory), light/dark themes, PWA
  (`manifest.webmanifest` + cache-first `sw.js`) for offline use. No analytics, no
  customer-data persistence (only favourites/recent/profile/theme in localStorage).
- **Layout** — sticky left nav + sticky right docs column on desktop; verified at
  1920×1080, 1366×768 (no horizontal overflow, sidebar stable on scroll) and 390×844
  (single column with Workspace / Script & Notes tabs). Reduced-motion respected.

## 6. Implemented but unverified (inline warnings in-app)

- Exact AA article titles for nearly all SOP Index rows (prompt gave topics/ranges only).
- Article 163 Action A/B branch text; several proactive-tag dispositions.
- Coupon/bank-offer task details; seller-feedback exact tagging; L1.5 campaign details.
- GT invoice timeline (source conflict); WPR special-case dispositions; self-collection
  permissions; physical-pickup ownership across skill boundaries.
- DT0002 credit-stage timelines (supplied source covers pickup/QC/initiation windows only).

## 7. Requires additional SOP material

Complete AA index with exact titles/levels; Article 163 full text; verified holiday calendar;
live DT0002 credit timelines; the two PDFs and the “Delivery SOP Answers” transcript if
session-by-session extraction (Phase 2 at full fidelity) is wanted.

## 8. Requires authorisation / external integration (not built, by design)

Any Smart Assist/UDial submission, live-call transcription, official AA fetching, employee
credentials, or distribution of company SOP content beyond authorised internal training use.
An optional AI provider abstraction was intentionally **not** wired: the deterministic
engine covers all specified behaviour at zero cost, and no API key may live in a frontend.

## 9. Tests & verification evidence

- `npm run typecheck` — clean. `npm run lint` — clean (2 fast-refresh warnings resolved).
- `npm test` — **35/35 vitest tests pass**, covering acceptance tests 1–25 from the prompt
  at logic level (routing, trees, OTP 3PL/non-OTP, duplicate suppression, approval blocking,
  4-field SA format for *every* scenario, pending-wording rules, UDial consistency,
  task-notes gating, unverified-TAT handling, manual emotion, edit protection,
  language-invariance of documentation, exact business-day math, handbook preservation,
  no-PII scan, search examples).
- `npm run build` — production build succeeds (dist ≈ 380 kB JS / 113 kB gzip).
- **Real-browser verification** (headless Chrome via puppeteer-core, script kept outside the
  repo): 29 checks pass — no horizontal overflow at 1920/1366/390 widths, sticky sidebar
  stable after scroll, search→select→tick-actions→notes flow, manual-edit protection with
  Draft chip, incomplete-transfer pending wording, 3PL-vs-FKL OTP switch, Ctrl+K focus,
  copy feedback, all views render, Reference = 20 topics.
  One logic bug was found and fixed by tests (physically-collected branch fall-through).

## 10. Deployment (zero recurring cost)

Static `dist/` — deploy free on Vercel/Netlify/Cloudflare Pages/GitHub Pages:
`npm ci && npm run build`, publish `dist`. No env vars, no backend, no database.
Friends can install it as a PWA and use it fully offline after first load.
Do not publish company-specific SOP content publicly without employer authorisation;
consider password protection at the hosting layer for internal distribution (no auth is
built into the app).
