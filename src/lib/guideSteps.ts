export interface GuideStep {
  id: string;
  kicker: string;
  title: string;
  body: string[];
  tip?: string;
}

export const GUIDE_STEPS: GuideStep[] = [
  {
    id: 'welcome',
    kicker: 'Welcome · 60-second tour',
    title: 'Your live-call copilot, in one page',
    body: [
      'This workspace helps you handle Myntra General & Returns calls faster and more accurately: understand the concern → decide handle-or-transfer → ask the right questions → copy correct notes.',
      'It is a training/reference tool — not official Smart Assist or UDial. Always verify the live branch in current Agent Assist before acting.',
    ],
    tip: 'You can replay this guide anytime from the sidebar (“Guide”) or the top bar.',
  },
  {
    id: 'concern',
    kicker: 'Step 1 · Start here',
    title: 'Type what the customer said',
    body: [
      'In Live Assist, type or paste the concern into the “Customer concern” box. Hinglish works — try “pickup wala nahi aaya”, “product different mila”, or “refund nahi aaya”.',
      'Matching scenarios appear instantly with a Handle/Transfer pill. Click one to load its probes, SOP steps, tags and scripts.',
    ],
    tip: 'Never paste real customer names, phone numbers, order IDs or OTPs — use your own words. Case text never leaves this tab.',
  },
  {
    id: 'followups',
    kicker: 'Step 2 · Keep one case',
    title: 'Add facts as follow-ups',
    body: [
      'As the call progresses, add short follow-ups under the concern box: “A1 mature”, “Non-flagged”, “Existing task already created”, “Shadowfax”.',
      'Corrections work too — “No, it was not physically collected” replaces the earlier assumption. The Case timeline below shows every turn; Undo reverses the last one, and New case clears everything for the next caller.',
    ],
    tip: 'Press Enter in the follow-up box to add a turn without touching the mouse.',
  },
  {
    id: 'routing',
    kicker: 'Step 3 · Handle or transfer?',
    title: 'Read the routing banner first',
    body: [
      'Green = handle it yourself. Violet = warm-transfer to L1-Xpert (standard SBR tagging is shown right there). Delivery, Exchange and actual Refund concerns transfer; General and Returns are yours to handle.',
      'If one fact decides the route — e.g. “Has the product already been collected?” — the app asks that single question instead of guessing.',
    ],
    tip: 'An irate customer is not auto-escalated, and “refund” mentioned in passing does not always mean a Refund transfer.',
  },
  {
    id: 'probes',
    kicker: 'Step 4 · Ask & decide',
    title: 'Answer the mandatory probes',
    body: [
      'Work through the Mandatory probes checklist, then the decision tree: tap the chip that matches reality (partner, segment, tag state, existing task…).',
      'The branch box explains why this path was chosen and why others were rejected. Missing facts show “Additional verification required” — the app never approves a claim on incomplete information.',
    ],
    tip: 'The amber timeline warning means “verify this number in current AA” — never quote an unverified TAT to the customer.',
  },
  {
    id: 'actions',
    kicker: 'Step 5 · Tell the truth in notes',
    title: 'Tick only what you actually did',
    body: [
      'In the right panel, tick actions as you complete them: account verified, complaint created, transfer initiated/completed, TAT communicated (paste the real TAT text).',
      'SA Notes, UDial Remarks and Task Notes update automatically and only claim what you ticked — unticked items read “pending”. You can edit any note by hand; your edits are protected (Draft chip) and never silently overwritten.',
    ],
    tip: 'Customer emotion has a manual dropdown — set it to what you actually observed.',
  },
  {
    id: 'copy',
    kicker: 'Step 6 · Copy & close',
    title: 'Copy each output in one click',
    body: [
      'Use the Copy buttons — or keyboard: Alt+1 SA Notes, Alt+2 UDial, Alt+3 Task Notes. “Copy All Documentation” bundles them with labels. Copying only puts text on your clipboard; paste it into Smart Assist/UDial yourself.',
      'Press Ctrl/⌘ K anywhere for the command palette (jump to any scenario, copy notes, switch theme/profile). Training? Use Practice Mode drills and the QA Coach checklist before you resolve.',
    ],
    tip: 'After a completed warm transfer, skip the closing/iSAT pitch — the transfer script handles the goodbye.',
  },
];
