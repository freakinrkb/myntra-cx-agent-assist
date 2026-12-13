# v3.0 Audit Report (2026-12-13)

Baseline: v3.1 (commit 7a50855), 99 tests green, deployed https://freakinrkb.github.io/myntra-cx-agent-assist/
Audit method: full test/build run + headless-Chrome captures of every route at 1366×768
(first-visit guide overlaid captures, noted), source inspection of all lib/data/components.

## Audit checklist — findings & actions

| # | Area | Finding (baseline) | Action taken |
|---|---|---|---|
| 1 | QA Coaching | Standalone QA Coach + Trainer Mode in primary nav; coaching occupied prime oper­ational space | **Removed entirely**: nav items, routes (`#/qa`→Quick Scripts, `#/trainer`→Practice), views, `lib/qa.ts`, its tests. OTP/auth/SOP safety checks were already scenario-embedded and remain untouched. |
| 2 | Product identity | Nav mixed operations with training/studio/reference at equal weight | Primary nav is now exactly: Live Assist · All Scenarios · SOP Index · TAT Reference · Quick Scripts · Favorites · Settings. Studio/Practice/Handbook/Sources demoted to secondary links, routes preserved. |
| 3 | Live Assist IA | Everything shown at once; agent must scroll past probes/AA/steps to reach notes | **Quick Assist is now the default mode**: routing → Next-action strip (next action + single essential question + Quick/Detailed toggle) → AA row → tags → script/notes. Detailed SOP shows probes, trees, steps, exceptions — same case state, no duplicated logic. |
| 4 | Search | Negation blind spot: “came but did not collect” could rank physical-pickup; “refund … pickup completed” could rank Refund transfer; “approve ho gaya” missed the approved-pickup rule | Penalty intent rules + `approv\w*` patterns; all ten §6 example phrases now land correctly (tests). |
| 5 | Scenario Library | Technical category chips (tall squeezed pills), badge-heavy cards | Grouped by customer concern (15 groups); slim cards = name, one-line intent, Handle/Transfer pill, AA row, ★. Whole-card click opens Live Assist; `#/scenario/<id>` deep links added. |
| 6 | SOP Index | All 89 rows dumped unfiltered; no favourites/recent | Paged to 25 by default with “Show all”, SA-level + exact/topic filters, ★ favourites and recently-accessed chips (localStorage), useful empty state. |
| 7 | TAT Reference | Partner/approval only; stages easy to conflate | Added box-type filter, stage-focus selector, payment-method + initiation-date credit computation (stages always separate, holiday limitation shown). |
| 8 | Scripts | Standard-length default; robotic apologies in some lines | Short variant is now the default where supplied (7 key scenarios gained short EN+Hinglish); Quick Scripts page has 12 speakable lines with condition labels (mandatory OTP tied to 3PL-only). |
| 9 | Visual | Violet was the default accent everywhere; every card animated on page load | Default accent is now Myntra rose (`#e11d48`); transfer semantics are blue; green=handle, amber=verify, red=blocked. Page-load card animations removed (motion only on palette/guide/branch/copy). |
| 10 | Mobile | Tabs labelled Workspace/Script & Notes | Renamed Resolution / Script & Notes per spec. |
| 11 | Date bug (found in verification) | Credit/business-day display dates used `toISOString()` (UTC) — off-by-one in IST | `formatLocalDate` local formatting + unit test. |
| 12 | Dead/duplicate code | `lib/qa.ts` (deleted), hero/react SVGs from scaffold unused in UI, QA tests | QA lib/tests removed with the feature; unused scaffold assets left harmless in repo (not bundled — not imported). |
| 13 | Accessibility/perf | Focus states present; guide heading outline artifact | Fixed. Bundle ≈140 kB gzip JS, hash-routed, SW cache-first. |
| 14 | Privacy | Public repo contains training-derived SOP content only; raw KB file git-ignored; no customer data anywhere (scanned) | Unchanged, re-verified: no phone/order/OTP patterns in data (existing test). |

## Verified after changes

- `npm test` 103/103 · typecheck clean · lint clean · production build OK.
- Browser (headless Chrome): zero horizontal overflow at 1920/1440/1366/1280/820/390/360;
  sticky sidebar stable ≥1280; Quick default + Detailed toggle same case; negation search;
  `#/scenario/refund-pending` deep link; `#/qa`→Quick Scripts and `#/trainer`→Practice redirects;
  Quick Scripts OTP search + copy; Library group filter (7 pickup cards); SOP paging (25) +
  row-40 exact title + exact-only filter; TAT UPI credit date computes 2026-12-01 for
  initiation 2026-12-01; Alt+1 copy; pin persistence (per-scenario, correctly survives reload);
  offline reload renders shell from SW cache.
- Screenshots inspected: desktop, 1366 laptop, mobile 390, Quick Scripts view.

## Remaining limitations (honest)

- Exact AA titles/queues/statuses for many rows remain unverified (KB crosswalk limits) — shown as such.
- Search is deterministic pattern/scoring based, not LLM understanding; ambiguous cases show ranked suggestions + one clarifying question.
- Practice Mode + Documentation Studio remain available as secondary pages (not primary nav) per audit §5 region list.
