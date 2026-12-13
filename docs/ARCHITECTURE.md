# Architecture (v3)

Deterministic, local-first, zero-cost. No backend, no paid APIs, no external models by default.

```
src/lib/
  types.ts          Scenario, CaseState (+ turns/facts), Tagging, routing types
  scenarios data    src/data/scenarios.ts (46) · sopIndex.ts (29 rows) · handbook.json (20)
  caseContext.ts    Multi-turn reducer: fact extraction, correction/intent/action
                    classification, undo snapshots, language detection, new-case isolation
  search.ts         Exact/alias/abbreviation/synonym/fuzzy scoring + intent rules (deterministic)
  routing.ts        Skill-profile routing + SBR warm-transfer template + disambiguation
  decision.ts       Decision trees + explainDecision (why branch / why alternatives rejected)
  notes.ts          Action-aware SA/UDial/Task generation (locked 4-field default) + QA/OTP
  templates.ts      Documentation Studio profiles, safe {{variable}} rendering, validation
  qa.ts             QA topics (Hinglish answers), pre-resolution checklist
  knowledge.ts      Import parsing (JSON/CSV/MD/TXT), runtime validation, redaction,
                    version/correction history, IndexedDB pack store (in-memory fallback)
  dt0002.ts         Source-only timeline rules + Sat-counts/Sun-skipped business-day math
  uiSettings.ts     Theme/accent/font/density/motion/width/mode preferences (persisted)
  copy.ts           Clipboard with textarea fallback
src/components/
  panels.tsx        Script panel, tagging blocks, NotePanel (manual-edit diff + undo/redo), DocsColumn
  views.tsx         LiveAssist (follow-ups, timeline, trees), Library, SOP Index, Timeline, Practice, Reference
  studio.tsx        Documentation Studio, QA Coach, Trainer Mode, Settings, Knowledge Import, Command Palette
src/App.tsx         Shell: hash routing, case state, profiles/settings persistence, keyboard, palette items
knowledge/
  source-manifest.json   Machine-readable source inventory + conflict register
  raw-sources/           GIT-IGNORED authorised extracts (never committed/built)
  corrections/ verified/ scenarios/ conflicts/   Promoted, reviewed knowledge only
```

Data flow: concern/follow-up → `applyTurn` (facts/actions/intent) → search + intent rules
suggest scenario → routing from skill profile → decision tree from captured facts →
`generateWithProfile` (locked QA template by default) → manual edits protected by
`resolvePanelText`. Optional external model: **not wired** (provider interface would be
added behind explicit opt-in; deterministic engine is the product).

Persistence: `localStorage` for preferences/templates/favourites/recents/profile/theme
only. Live case state lives in React memory. Authorised knowledge packs use IndexedDB.
Raw confidential sources are git-ignored and excluded from `dist/`.
