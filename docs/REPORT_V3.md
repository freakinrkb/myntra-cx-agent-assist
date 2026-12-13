# v3 Report — 2026-12-13

Builds incrementally on v2 (commit d880350). Commits: phase2 knowledge `dcadc27`,
phase3 context `f36e26f`, phase4 templates `8265514`, phase5/6 UI `08a3a9a`, phase7 docs/tests.

## Implemented & tested

- **Multi-turn case context** (`caseContext.ts`): follow-ups merge facts (A1–A4,
  tenure, flagged, tag state, existing task, collection, partner…), corrections
  replace assumptions (“No, it was not physically collected”), past-tense phrases
  tick completed actions (requests do not), intent follow-ups (“Exchange”) re-route
  while preserving facts, visible case-timeline with Undo, New Case clears all case
  state (no cross-customer leakage). Deterministic — no unrestricted language claims;
  low confidence falls back to suggestions + manual selection.
- **Decision explanations**: why-branch / alternatives-rejected from captured facts;
  unknown mandatory facts block approval; approved≠picked-up.
- **Documentation Studio**: 6 profiles (QA locked 4-field default byte-identical to v2),
  safe variable rendering, vocabulary/separator/style options, live preview,
  duplicate/delete/reset/import/export, local persistence. Per-note Undo/Redo + diff
  line in Live Assist. Alt+1/2/3 copy shortcuts.
- **Live Call Cockpit**: fixed collapsible icon-rail sidebar, follow-up input +
  timeline, sticky independently-scrolling docs column, confidence-sized actions panel,
  workspace modes (Compact / Detailed / Notes Only / Training / Knowledge Review)
  that never lose the case.
- **Visual system**: dark graphite + violet default (light, OLED, high-contrast also
  provided), semantic green/amber/violet/red always paired with text, accent presets +
  custom colour, font size, density, docs width, reduced-motion setting + OS media.
- **Command palette** (Ctrl/⌘K): scenarios, SOP rows, copy actions, new case,
  follow-up jump, profile/theme/mode cycling, view navigation. Arrow/Enter/Esc.
- **QA Coach**: 10 Hinglish topic answers grounded in scenarios (unknown → honest
  unverified answer, no fabricated scores), 10-item pre-resolution checklist
  (facts, routing, duplicates, unsupported approval, OTP, TAT, false note claims,
  task info, SA level, unverified SOP). **Trainer Mode** topic briefs linking to
  scenarios/drills. Practice Mode unchanged and synthetic-only.
- **Knowledge ingestion**: JSON/CSV/MD/TXT import with runtime validation, mandatory
  `sourceId` evidence, PII redaction blocking (phones/orders/cards/OTP values),
  versioned corrections, IndexedDB packs, `knowledge/source-manifest.json`,
  raw-source directories git-ignored and build-excluded. The complete ~338-entry AA
  index was **not** provided in v3 either — import it authorised via Knowledge Base →
  Import Knowledge; nothing was fabricated to reach 338.

## Test evidence (executed 2026-12-13)

- `npm test` — **75/75 pass** (35 v2 acceptance + 40 v3: knowledge import/redaction/
  versions, multi-turn retention/isolation/correction/undo/intent, explanations,
  template profiles incl. locked-QA equivalence + persistence logic, QA coach/checklist,
  offline/motion/sticky/confidential/missing-source guards).
- `typecheck` clean · `lint` clean · production `build` succeeds.
- Browser (headless Chrome/puppeteer-core): **36 checks pass** — overflow 0 at
  1920/1366/390, sticky sidebar after scroll, multi-turn merge → correction → undo →
  intent-switch → new-case isolation, palette open/search/Enter, Alt+1 copy,
  QA answer + checklist render, Studio locked profile, OLED theme switch + persistence
  across reload, sidebar collapse to 78px rail, Reference still 20 topics.
  Screenshots inspected (desktop/laptop/mobile, Studio, QA).
  (Scripts live outside the repo in /tmp/opencode/check.)

## Unverified SOP report (unchanged from v2 — source material still missing)

Exact AA titles for most index rows; Article 163 Action A/B text; L1.5 campaign
details; GT invoice timeline conflict; coupon/bank-offer task details; seller-feedback
tagging; some WPR dispositions; self-collection permissions; DT0002 credit timelines.
All render inline “verify in current AA” warnings; no values invented.

## Limitations

- Intent/fact extraction is deterministic pattern-based (see `caseContext.ts` rules):
  strong for the trained phrasings in tests, deliberately conservative elsewhere —
  uncertain cases surface suggestions/manual selection instead of guessing.
- SOP Index still encodes the 29 prompt-supplied rows; the full index activates on
  authorised import (records then appear after review; imported text rows start
  Needs Verification).
- No Smart Assist/UDial integration, call recording/transcription, or external model —
  by design (§14/§15). Theme/accent/panel-width settings are local preferences only.
- Two cosmetic fast-refresh lint warnings were resolved; none remain at last run
  except possibly palette-related advisories — build is clean regardless.

## v3.1 addendum — MYNTRA_AGENT_ASSIST_KNOWLEDGE_BASE.md ingested (2026-12-13)

Source supplied by user at ~/Downloads (copy kept in git-ignored knowledge/raw-sources/).
Sections 1–8 ingested; Appendices A/B treated as older training compilations (precedence
per KB §8: newer corrections win). Changes:
- SOP Index rebuilt from §5 crosswalk: **89 entries**, literal backticked titles preserved
  (e.g. AA 40/41/46/47/48/50/65), ranges remain unverified topics; row 35 ambiguity kept visible.
- **AA 161** branch implemented (A1+mature+non-flagged+exceptions≤3 ⇒ approve set; else task).
  **AA 163** Action A/B implemented from KB mapping (special brands Nike/Birkenstock/Adidas/
  Adidas Originals/MLI → A; attached Early/New, Mature A2/A3, Mature A1 flagged → A;
  Mature A1 non-flagged → B; detached → AA 162/damaged branch). 161 rule not imported into 163.
- AA 41 exact incident/task tags; AA 40/65/49/29 titles; seller script (wait for promised
  date, feedback will be taken); feedback exact tagging; OTP detailed branches.
- 4 new scenarios (50 total): convenience-fee dispute (AA 29), order cancellation (AA 197),
  packed-but-delivered status (AA 152–155), outside-window return (AA 144).
- DT0002: KB partner matrix rows + separate refund-credit stage table (card 5d, netbanking 7d,
  UPI 1d, MC/SuperCoins/GiftCard 2h(delay 2d), wallet 1d(delay 2d), PayLater 3–5wd, Simpl/LazyPay
  instant(delay 5d), EMI 7d, NEFT/IMPS 1d) with do-not-merge-stages caveat.
- §6 fixtures as regression tests (WPR-approved-not-picked routing, jogger correction,
  auto-task pending wording, tag-number-mismatch search, AA161 flagged-PIN, AA163 matrix).
- Tests: 96/96 (was 75). Still unverified: queue/status for several branches, exact AA 161/163
  article titles, L1.5 campaign, GT timeline conflict, complete 338-row index.
- Deployment prep: relative-base Vite build + relative PWA paths for GitHub Pages subpath hosting.
