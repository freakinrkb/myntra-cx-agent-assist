/**
 * Multi-turn case context reducer (v3 §3).
 * Follow-ups update the SAME case: extracted facts merge into conditions, corrections
 * replace earlier assumptions, completed-action past-tense phrases tick actions, and
 * intent words re-route. Every turn is recorded with a snapshot for undo.
 * New cases start from freshCase() — facts never leak across customers.
 */
import type { ActionId, CaseState, TurnKind } from './types';

const isCorrectionText = (t: string) => /^\s*(no\b|nahi\b|actually|correction|galat|wrong assumption|it was not|it is not|not physically)/i.test(t) || /\bno,?\s+(it|the|product|he|she)\b/i.test(t);

const FACT_RULES: { re: RegExp; set: (m: RegExpMatchArray) => Record<string, string> }[] = [
  // Negations first: first-match-wins per fact key in extractFacts().
  { re: /\bnot (?:physically )?collected|no collection|nahi collect|not picked up|did not collect|without collecting|bina collect|product (?:is )?still with/i, set: () => ({ physicallyCollected: 'no' }) },
  { re: /\bphysically collected|already collected|collection ho gaya|pickup ho gaya|le gaya|executive collected|collected my product|product collected\b/i, set: () => ({ physicallyCollected: 'yes' }) },
  { re: /\bA1\b/, set: () => ({ customerTier: 'A1' }) },
  { re: /\bA2\b/, set: () => ({ customerTier: 'A2' }) },
  { re: /\bA3\b/, set: () => ({ customerTier: 'A3' }) },
  { re: /\bA4\b/, set: () => ({ customerTier: 'A4' }) },
  { re: /\bmature\b/i, set: () => ({ customerTenure: 'mature' }) },
  { re: /\bearly\b|\bnew customer\b/i, set: () => ({ customerTenure: 'early' }) },
  { re: /\bnon[-\s]?flagged\b/i, set: () => ({ pinFlagged: 'no' }) },
  { re: /\bflagged\b/i, set: () => ({ pinFlagged: 'yes' }) },
  { re: /\btag loop (?:mismatch|wrong|galat|unreadable)\b|\btag (?:loop )?(?:number )?mismatch\b/i, set: () => ({ tagState: 'wrong', tagIssue: 'wrong tag loop' }) },
  { re: /\bneither (?:item|product|one) (?:was )?collected\b|\bcollected neither\b/i, set: () => ({ physicallyCollected: 'no' }) },
  { re: /\bNike\b/i, set: () => ({ brandGroup: 'Nike' }) },
  { re: /\bBirkenstock\b/i, set: () => ({ brandGroup: 'Birkenstock' }) },
  { re: /\bAdidas(?: Originals)?\b/i, set: () => ({ brandGroup: 'Adidas' }) },
  { re: /\bMLI\b/, set: () => ({ brandGroup: 'MLI' }) },
  { re: /\btag loop missing\b/i, set: () => ({ tagState: 'missing', tagIssue: 'missing tag loop' }) },
  { re: /\btag (?:is )?detached\b/i, set: () => ({ tagState: 'detached' }) },
  { re: /\bexisting (?:task|complaint|incident)|task already (?:created|exists)|auto[-\s]?task\b/i, set: () => ({ existingComplaint: 'yes', existingTask: 'yes' }) },
  { re: /\bno existing (?:task|complaint)|fresh complaint\b/i, set: () => ({ existingComplaint: 'no', existingTask: 'no' }) },
  { re: /\bpromise (?:breached|missed|passed|expire)/i, set: () => ({ promiseBreached: 'yes' }) },
  { re: /\bwithin promise\b/i, set: () => ({ promiseBreached: 'no' }) },
  { re: /\battempt (?:happened|occurred|was made)|executive (?:visited|came)\b/i, set: () => ({ attemptOccurred: 'yes' }) },
  { re: /\bno attempt|never (?:visited|came)|did not (?:visit|come)\b/i, set: () => ({ attemptOccurred: 'no', disputing: 'yes' }) },
  { re: /\bdisputing\b|\bdispute\b/i, set: () => ({ disputing: 'yes' }) },
  { re: /\bactive return|return is active\b/i, set: () => ({ returnActive: 'yes' }) },
  { re: /\breturn (?:is )?not active|cancelled return\b/i, set: () => ({ returnActive: 'no' }) },
  { re: /\bproduct (?:is )?still with (?:the )?customer|still with (?:me|you|customer)\b/i, set: () => ({ productWithCustomer: 'yes' }) },
  { re: /\bclaim approved|approved claim\b/i, set: () => ({ complaintStatus: 'approved' }) },
  { re: /\bclaim declined|rejected claim\b/i, set: () => ({ complaintStatus: 'declined' }) },
  { re: /\bopen complaint|complaint (?:is )?open\b/i, set: () => ({ complaintStatus: 'open' }) },
  { re: /\bawaiting decision|auto[-\s]?task awaiting\b/i, set: () => ({ complaintStatus: 'auto-awaiting' }) },
  { re: /\bFKL\b/, set: () => ({ logisticsPartner: 'FKL' }) },
  { re: /\bEkart\b/i, set: () => ({ logisticsPartner: 'Ekart' }) },
  { re: /\bShadowfax\b/i, set: () => ({ logisticsPartner: 'Shadowfax' }) },
  { re: /\bECom\b/i, set: () => ({ logisticsPartner: 'ECom' }) },
];

const ACTION_RULES: { re: RegExp; action: ActionId; past: boolean }[] = [
  { re: /\bcomplaint (?:was )?(?:created|raised|registered)\b/i, action: 'complaintCreated', past: true },
  { re: /\bcreate (?:a |the )?complaint\b/i, action: 'complaintCreated', past: false },
  { re: /\b(?:warm )?transferred (?:successfully|to)\b/i, action: 'transferCompleted', past: true },
  { re: /\btransfer initiated\b/i, action: 'transferInitiated', past: true },
  { re: /\bverified (?:the )?account|account verified\b/i, action: 'accountVerified', past: true },
  { re: /\bverification attempted\b/i, action: 'accountVerified', past: false },
  { re: /\bcallback arranged\b/i, action: 'callbackArranged', past: true },
  { re: /\bTAT (?:was )?communicated|communicated (?:the )?TAT\b/i, action: 'tatCommunicated', past: true },
  { re: /\breturn (?:request )?created\b/i, action: 'returnCreated', past: true },
  { re: /\bexisting task updated|updated (?:the )?existing task\b/i, action: 'taskUpdated', past: true },
  { re: /\bcall disconnected|call drop(?:ped)?\b/i, action: 'callDisconnected', past: true },
  { re: /\bredial(?:led)?\b/i, action: 'redialAttempted', past: true },
];

export interface TurnResult { state: CaseState; kind: TurnKind; extracted: Record<string, string>; addedActions: ActionId[]; suggestedIntent: string | null }

export function detectLanguage(text: string): 'en' | 'hinglish' {
  const hinglish = /\b(nahi|galat|mila|aaya|baat|kya|hai|ho gaya|karna|chahiye|samajh|kripya|bata|kab|kyun|le gaya|sir|madam|aap|mera|meri)\b/i.test(text);
  return hinglish ? 'hinglish' : 'en';
}

export function extractFacts(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of FACT_RULES) {
    const m = text.match(r.re); if (!m) continue;
    const vals = r.set(m);
    // First-match-wins per key (negated/non-flagged rules are ordered first).
    for (const [k, v] of Object.entries(vals)) if (!(k in out)) out[k] = v;
  }
  return out;
}

export function extractCompletedActions(text: string): ActionId[] {
  const out: ActionId[] = [];
  for (const r of ACTION_RULES) if (r.past && r.re.test(text)) out.push(r.action);
  if (/\btransfer (?:initiated|pending)\b/i.test(text) && !out.includes('transferInitiated')) out.push('transferInitiated');
  // A completed transfer implies initiation happened.
  if (out.includes('transferCompleted') && !out.includes('transferInitiated')) out.push('transferInitiated');
  return out;
}

export function classifyTurn(text: string, isFirst: boolean): TurnKind {
  const t = text.trim();
  if (isFirst) return 'new-case';
  if (isCorrectionText(t)) return 'correction';
  if (/\b(trainer|note for (?:training|qa)|as per trainer)\b/i.test(t)) return 'trainer';
  if (/\b(qa|quality feedback|audit remark)\b/i.test(t)) return 'qa-feedback';
  if (/\b(create|raise|arrange|transfer|approve)\b/i.test(t) && !/\b(created|raised|arranged|transferred|approved|verified|communicated)\b/i.test(t)) return 'action-requested';
  if (extractCompletedActions(t).length) return 'action-completed';
  if (/\?\s*$/.test(t)) return 'question';
  if (/\b(intent|actually (?:wants|needs|asking)|now (?:wants|asking)|exchange|refund)\b/i.test(t) && Object.keys(extractFacts(t)).length === 0 && /\b(exchange|refund|i want|now)\b/i.test(t)) return 'intent-change';
  return 'information';
}

export function suggestIntentScenario(text: string, facts: Record<string, string>): string | null {
  const t = text.toLowerCase();
  if (/\bexchange\b/.test(t)) return 'exchange-cancelled';
  if (facts.physicallyCollected === 'yes' && /refund|paisa|money/.test(t)) return 'refund-pending';
  if ((/tag loop|tagState|tag number mismatch|tag mismatch/.test(t)) || facts.tagIssue === 'wrong tag loop') return 'tag-loop-wrong';
  if (/approved.*(not picked|pickup pending)|pickup (?:still )?pending/.test(t) && /wpr|return/.test(t)) return 'existing-complaint-followup';
  if (facts.tagIssue === 'missing tag loop') return 'roh-tag-loop-missing';
  if (facts.existingComplaint === 'yes' && /task|complaint/.test(t)) return 'existing-complaint-followup';
  if (/delivered.*(not|nahi)|marked delivered/.test(t)) return 'imd-marked-delivered';
  if (/refund/.test(t) && facts.physicallyCollected !== 'no') return 'refund-pending';
  if (/different product|wrong (product|brand)|galat product/.test(t)) return 'wrong-product-received';
  return null;
}

/** Apply one follow-up turn to an existing case. Pure: input state is not mutated. */
export function applyTurn(prev: CaseState, text: string, suggestedScenarioId?: string): TurnResult {
  const trimmed = text.trim();
  if (!trimmed) return { state: prev, kind: 'information', extracted: {}, addedActions: [], suggestedIntent: null };
  const isFirst = !(prev.turns?.length) && !prev.concern.trim();
  const kind = classifyTurn(trimmed, isFirst);
  const facts = extractFacts(trimmed);
  const correction = kind === 'correction';
  // Negated physical collection in a correction explicitly replaces the earlier assumption.
  if (correction && /\bnot\b.*\bcollect/i.test(trimmed)) facts.physicallyCollected = 'no';
  const actions = extractCompletedActions(trimmed);
  const conditions = { ...prev.conditions, ...facts };
  const completedActions = [...new Set([...prev.completedActions, ...actions])];
  const turn: import('./types').CaseTurn = {
    id: `t-${Date.now()}-${(prev.turns?.length ?? 0) + 1}`, kind, text: trimmed,
    extracted: facts, addedActions: actions,
    prevConditions: prev.conditions, prevActions: prev.completedActions, prevScenarioId: prev.scenarioId,
  };
  const uncertain: string[] = [...(prev.uncertainFacts ?? [])];
  if (kind === 'correction') {
    // Facts superseded by a correction are no longer uncertain.
    for (const k of Object.keys(facts)) { const i = uncertain.indexOf(k); if (i >= 0) uncertain.splice(i, 1); }
  }
  const next: CaseState = {
    ...prev,
    scenarioId: suggestedScenarioId ?? prev.scenarioId,
    concern: isFirst ? trimmed : prev.concern,
    conditions,
    completedActions,
    facts: { ...(prev.facts ?? {}), ...facts },
    uncertainFacts: uncertain,
    turns: [...(prev.turns ?? []), turn],
    language: prev.language === 'en' && isFirst ? detectLanguage(trimmed) : prev.language,
    logisticsPartner: facts.logisticsPartner ?? prev.logisticsPartner,
  };
  return { state: next, kind, extracted: facts, addedActions: actions, suggestedIntent: suggestIntentScenario(trimmed, facts) };
}

/** Undo the last turn (restores conditions/actions/scenario snapshot). */
export function undoLastTurn(state: CaseState): CaseState {
  const turns = state.turns ?? [];
  if (!turns.length) return state;
  const last = turns[turns.length - 1];
  return {
    ...state, turns: turns.slice(0, -1),
    conditions: last.prevConditions, completedActions: last.prevActions, scenarioId: last.prevScenarioId,
    facts: turns.slice(0, -1).reduce<Record<string, string>>((acc, t) => ({ ...acc, ...t.extracted }), {}),
  };
}

export function freshCaseContext(scenarioId: string, emotion: string, language: CaseState['language'] = 'en'): Partial<CaseState> {
  return { scenarioId, concern: '', vocText: '', emotion, conditions: {}, completedActions: [], tatCommunicatedText: '', logisticsPartner: '', language, productContext: '', manualNotes: {}, showTaskPreview: false, turns: [], facts: {}, uncertainFacts: [] };
}
