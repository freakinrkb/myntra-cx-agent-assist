import type { Scenario } from './types';

/** Hinglish / colloquial token -> English expansion. Deterministic, local. */
export const SYNONYMS: Record<string, string[]> = {
  nahi: ['no', 'not'], 'nahi aaya': ['no visit', 'delayed pickup', 'not arrived'],
  galat: ['wrong', 'incorrect'], mila: ['received', 'delivered'],
  'different mila': ['wrong product received'],
  'product different': ['wrong product received'],
  'brand galat': ['wrong product', 'wrong brand'],
  'tag loop': ['tag loop'],
  aaya: ['arrived', 'received', 'came'],
  'refund nahi': ['refund pending', 'refund'],
  baat: ['talk', 'speak', 'supervisor'],
  'senior se': ['supervisor', 'senior agent'],
  connect: ['connect', 'seller contact'],
  'receive nahi hua': ['not received', 'otp failure'],
  'pickup wala': ['pickup executive', 'delayed pickup'],
  'hold hai': ['return on hold'],
  'wapas nahi liya': ['pickup not done', 'delayed pickup'],
  'paisa': ['refund', 'money'],
  'paise': ['refund', 'money'],
  'gussa': ['irate', 'frustrated'],
  'kab aayega': ['delayed', 'when will it come'],
  'cancel ho gaya': ['cancelled'],
  'auto task': ['existing complaint', 'auto-generated task'],
};

const ABBREV: Record<string, string[]> = {
  wpr: ['wrong product received'], upr: ['used product', 'wrong reason'], dpr: ['damaged product', 'damaged'],
  roh: ['return on hold', 'tag loop'], eoh: ['exchange on hold'],
  icb: ['instant cashback'], imd: ['missing component', 'full item missing'],
  rid: ['return id', 'return request'], awb: ['pickup', 'consignment'],
  ofp: ['out for pickup'], qc: ['quality check'],
  gt: ['goods and transport', 'gt charges'],
  tat: ['timeline'], odr: ['order'], sku: ['product'],
};

/** Intent-first rules: checked before generic scoring. Returns scenario ids to boost. */
const INTENT_RULES: { test: RegExp; boost: string[]; exclude?: string[]; weight?: number; penalty?: string[] }[] = [
  { test: /(collected|pickup ho gaya|le gaya|handover).*(refund|paisa)/i, boost: ['refund-pending'] },
  // Negation/fact distinctions (v3.0 §6): visited-but-not-collected is NOT physical pickup.
  { test: /(came|visited|visit|aaya).{0,40}(did not collect|not collected|without collecting|bina collect|collect nahi|neither (item|product|one) collected)/i, boost: ['delayed-pickup', 'disputed-pickup'], penalty: ['physically-picked-status', 'refund-pending', 'declined-rid-wrong-item-pickup'] },
  { test: /neither (item|product|one) (was )?collected|collected neither/i, boost: ['disputed-pickup'], penalty: ['declined-rid-wrong-item-pickup', 'physically-picked-status'] },
  // Refund mentioned but pickup completion is the ask -> pickup branch, not Refund skill.
  { test: /refund.{0,60}(pickup (complete|karna|pending|not done|ho jaye)|collect (karna|complete|ho jaye))|(pickup (complete|karna|pending|not done)).{0,40}refund/i, boost: ['delayed-pickup', 'pickup-timing', 'disputed-pickup'], penalty: ['refund-pending'] },
  { test: /pickup.*(nahi aaya|not.*com|no visit|aaya nahi)|pickup wala nahi aaya/i, boost: ['delayed-pickup', 'disputed-pickup'] },
  { test: /(marked delivered|delivered dikha|delivered show).*(nahi|not received|didn)/i, boost: ['imd-marked-delivered'] },
  { test: /(different product|wrong (product|brand|item)|galat product|product different mila)/i, boost: ['wrong-product-received'] },
  { test: /tag (loop )?(galat|wrong|missing|mismatch|number mismatch|unreadable)/i, boost: ['tag-loop-wrong', 'roh-tag-loop-missing'] },
  { test: /exchange.*cancel/i, boost: ['exchange-cancelled'] },
  { test: /refund (nahi aaya|not received|pending)/i, boost: ['refund-pending', 'refund-transaction-failure'] },
  { test: /senior se baat|supervisor|senior agent/i, boost: ['senior-agent-request', 'grievance-officer'] },
  { test: /seller se connect|connect.*seller|seller.*baat/i, boost: ['seller-contact'] },
  { test: /otp.*(nahi|not received|failure|fail)/i, boost: ['otp-authentication'] },
  { test: /existing (auto )?task|auto.*task/i, boost: ['existing-complaint-followup'] },
  { test: /wpr.*(approv|pickup)/i, boost: ['existing-complaint-followup', 'wrong-product-received'] },
  { test: /(approv\w*|pending).{0,50}(pickup|picked).{0,40}(not|nahi|pending)|approv\w* pickup/i, boost: ['existing-complaint-followup', 'pickup-timing'], weight: 95 },
  { test: /convenience|platform fee|free shipping.*charge/i, boost: ['convenience-fee-dispute'] },
  { test: /cancelled.*delivered|packed.*delivered.*status|status not updated/i, boost: ['packed-delivered-status'] },
];

function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s/+#-]/g, ' ').replace(/\s+/g, ' ').trim();
}

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

function expandQuery(q: string): string[] {
  const n = norm(q);
  const terms = new Set<string>(n.split(' ').filter(Boolean));
  for (const [k, vals] of Object.entries(SYNONYMS)) if (n.includes(k)) vals.forEach((v) => v.split(' ').forEach((t) => terms.add(t)));
  for (const t of [...terms]) if (ABBREV[t]) ABBREV[t].forEach((v) => v.split(' ').forEach((x) => terms.add(x)));
  // phrase bonuses
  const phrases: string[] = [];
  for (const k of Object.keys(SYNONYMS)) if (n.includes(k)) phrases.push(k);
  return [...terms, ...phrases];
}

export interface SearchHit { scenario: Scenario; score: number; reasons: string[] }

export function searchScenarios(query: string, scenarios: Scenario[], limit = 8): SearchHit[] {
  const q = norm(query);
  if (!q) return [];
  const terms = expandQuery(q);
  const hits: SearchHit[] = [];
  for (const s of scenarios) {
    const fields: { text: string; weight: number; label: string }[] = [
      { text: norm(s.name), weight: 5, label: 'title' },
      { text: norm(s.intent), weight: 4, label: 'intent' },
      { text: norm(s.utterances.join(' ')), weight: 4, label: 'utterance' },
      { text: norm(s.aliases.join(' ')), weight: 3, label: 'alias' },
      { text: norm(s.abbreviations.join(' ')), weight: 3, label: 'abbreviation' },
      { text: norm(`${s.category} ${s.subcategory}`), weight: 2, label: 'category' },
      { text: norm(s.aaRefs.map((a) => a.title ?? '').join(' ')), weight: 3, label: 'article' },
    ];
    let score = 0; const reasons = new Set<string>();
    // exact phrase in name / utterance = strong
    if (norm(s.name).includes(q) && q.length > 2) { score += 40; reasons.add('Exact title match'); }
    if (s.utterances.some((u) => norm(u).includes(q))) { score += 30; reasons.add('Matches a customer utterance'); }
    if (s.aliases.some((a) => norm(a) === q)) { score += 35; reasons.add('Exact alias match'); }
    if (s.abbreviations.some((a) => norm(a) === q)) { score += 35; reasons.add('Abbreviation match'); }
    for (const t of terms) {
      if (t.length < 2) continue;
      for (const f of fields) {
        if (f.text.includes(t)) { score += f.weight; reasons.add(f.label); }
      }
      // fuzzy: one edit away on longer tokens against title/alias tokens
      if (t.length >= 5) {
        const hay = norm(`${s.name} ${s.aliases.join(' ')}`).split(' ');
        if (hay.some((w) => w.length >= 5 && levenshtein(w, t) <= 1)) { score += 6; reasons.add('Fuzzy (spelling) match'); }
      }
    }
    for (const rule of INTENT_RULES) {
      if (rule.test.test(query) && rule.boost.includes(s.id)) { score += rule.weight ?? 45; reasons.add('Intent rule'); }
      if (rule.test.test(query) && rule.penalty?.includes(s.id)) { score -= 50; reasons.add('Negation/fact rule'); }
    }
    if (score > 0) hits.push({ scenario: s, score, reasons: [...reasons] });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}
