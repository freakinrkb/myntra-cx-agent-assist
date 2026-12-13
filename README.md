# Myntra CX — Intelligent Agent Assist Workspace 2.0

Scenario-driven decision support for Myntra **General & Returns** agents: type the
customer's concern (English or Hinglish), get the routing call (handle vs warm-transfer),
mandatory probes, interactive decision tree, exact SA steps, separate incident/task
tagging, EN/Hinglish scripts, and action-aware **SA Notes / UDial Remarks / Task Notes**
you can copy independently. The original handbook is preserved as Reference Mode.

- **Zero cost, offline-capable PWA.** No backend, no paid AI, no database, no tracking.
  All search (incl. Hinglish synonyms + fuzzy matching), routing and note generation are
  deterministic and run locally. Case text never leaves the tab; only preferences
  (favourites, recents, profile, theme) are stored in `localStorage`.
- **Not an official tool.** Training/reference app only — it never submits to Smart
  Assist/UDial and never listens to calls. Verify every branch in current Agent Assist.

## Run locally

```bash
npm ci
npm run dev        # development
npm test           # 35 acceptance tests (routing, trees, notes, OTP, search, DT0002…)
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build
```

Keyboard: `Ctrl/⌘ K` jumps to the concern box. “New call” clears the current case.

## Modes

Live Assist · Scenario Library (46 scenarios) · SOP Index (AA rows from source, exact
titles only where supplied) · Timeline Reference DT0002 · Practice Mode ·
Reference Handbook (original 20 topics, verbatim) · Favorites · Sources & Coverage.

See **REPORT.md** for the source inventory, coverage matrix, contradiction register,
what is verified vs unverified, and deployment notes.

## Deploy free (friends edition)

Publish `dist/` to any static host (Vercel / Netlify / Cloudflare Pages / GitHub Pages).
No environment variables. After first visit it installs as a PWA and works offline.
Only distribute company SOP content where authorised.

## v3 additions

Multi-turn case context (follow-ups, corrections, undo, timeline), Quick Assist
(default compact live view) + Detailed SOP toggle, Documentation Studio with locked
QA-Compliant 4-field profile, command palette (Ctrl/⌘K, Alt+1/2/3 copy notes),
Quick Scripts, knowledge import with redaction checks, graphite themes
(dark/light/OLED/contrast), collapsible sidebar. See docs/AUDIT_V4.md,
docs/ARCHITECTURE.md,
docs/DOCUMENTATION_STUDIO.md, docs/SHORTCUTS.md and docs/REPORT_V3.md.
