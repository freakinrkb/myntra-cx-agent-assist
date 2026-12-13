import { useMemo, useState } from 'react';
import type { CaseState, RoutingProfile, Scenario } from '../lib/types';
import { ALL_ACTIONS, ACTION_LABELS } from '../lib/notes';
import { routingFor, disambiguationQuestion, DEFAULT_PROFILE } from '../lib/routing';
import { searchScenarios } from '../lib/search';
import { evaluateTree, explainDecision } from '../lib/decision';
import type { DocProfile } from '../lib/templates';
import { SCENARIOS } from '../data/scenarios';
import { SOP_INDEX, searchSop } from '../data/sopIndex';
import { rulesFor, addBusinessDays, HOLIDAY_LIMITATION, CREDIT_RULES, CREDIT_CAVEAT } from '../lib/dt0002';
import handbook from '../data/handbook.json';
import { CopyBtn, DocsColumn, TaggingBlock, VerificationBadge } from './panels';

const EMOTIONS = ['Concerned', 'Frustrated', 'Dissatisfied', 'Calm', 'Neutral', 'Angry'];
const PARTNERS = ['FKL', 'Ekart', 'ML', 'Shadowfax', 'ECom', 'DEO', 'Delhivery', 'DTDC', 'Other 3PL'];

export type WorkspaceMode = 'quick' | 'compact' | 'detailed' | 'notes-only' | 'training' | 'knowledge';

export function LiveAssist({ c, s, patch, setScenario, profile, setProfile, onCopied, mode = 'quick', docProfile, onFollowup, onUndoTurn, onNewCase, onModeChange }: {
  c: CaseState; s: Scenario; patch: (p: Partial<CaseState>) => void;
  setScenario: (id: string) => void; profile: RoutingProfile; setProfile: (p: RoutingProfile) => void;
  onCopied: (m: string) => void;
  mode?: WorkspaceMode; docProfile?: DocProfile;
  onFollowup?: (text: string) => void; onUndoTurn?: () => void; onNewCase?: () => void; onModeChange?: (m: WorkspaceMode) => void;
}) {
  // Keyed by scenario id in App, so local probe/query state resets per scenario.
  const [query, setQuery] = useState(c.concern);
  const [followup, setFollowup] = useState('');
  const [checkedProbes, setCheckedProbes] = useState<Record<number, boolean>>({});
  const [tab, setTab] = useState<'workspace' | 'docs'>('workspace');
  const hits = useMemo(() => (query.trim() ? searchScenarios(query, SCENARIOS, 6) : []), [query]);
  const routing = routingFor(s, profile);
  const branch = evaluateTree(c, s);
  const explanation = branch ? explainDecision(c, s, branch) : null;
  const submitFollowup = () => { if (!followup.trim()) return; onFollowup?.(followup.trim()); setFollowup(''); };
  const disamb = disambiguationQuestion(c.concern || query);
  const toggleAction = (a: (typeof ALL_ACTIONS)[number]) => {
    const has = c.completedActions.includes(a);
    patch({ completedActions: has ? c.completedActions.filter((x) => x !== a) : [...c.completedActions, a] });
  };
  const toggleSkill = (skill: string) => {
    const skills = profile.skills.includes(skill) ? profile.skills.filter((x) => x !== skill) : [...profile.skills, skill];
    setProfile({ skills: skills.length ? skills : ['General'] });
  };

  return (
    <div className={`live-grid mode-${mode}`}>
      <div className="live-main" data-tab={tab}>
        <section className="panel concern-panel">
          <label htmlFor="concern"><h3>Customer concern</h3></label>
          <textarea id="concern" rows={2} placeholder='Type or paste the concern — e.g. “pickup wala nahi aaya”, “product different mila”, “refund nahi aaya”…'
            value={query} onChange={(e) => { setQuery(e.target.value); patch({ concern: e.target.value }); }} />
          <div className="followup-row">
            <input id="followup" aria-label="Add a follow-up to this case" placeholder='Add follow-up — e.g. “A1 mature”, “Non-flagged”, “No, it was not physically collected”, “Exchange”…'
              value={followup} onChange={(e) => setFollowup(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submitFollowup(); } }} />
            <button type="button" className="copy-btn" onClick={submitFollowup} disabled={!followup.trim()}>Add follow-up</button>
            <button type="button" className="copy-btn ghost" onClick={() => onUndoTurn?.()} disabled={!(c.turns?.length)}>Undo</button>
            <button type="button" className="copy-btn ghost" onClick={() => onNewCase?.()}>New case</button>
          </div>
          <p className="fineprint">Follow-ups update THIS case (facts, corrections, completed actions) — they do not start a new search. Press <kbd>Ctrl/⌘ K</kbd> for the command palette, <kbd>Alt+1/2/3</kbd> to copy SA / UDial / Task notes. Case text stays in this tab; never paste real customer identifiers.</p>
          {(c.turns?.length ?? 0) > 0 && (
            <details open>
              <summary><strong>Case timeline</strong> <span className="muted small">— {c.turns!.length} turn(s); corrections replace earlier assumptions</span></summary>
              <ul className="turn-list">
                {c.turns!.map((t) => (
                  <li key={t.id}><span className="turn-kind">{t.kind.replace(/-/g, ' ')}</span>
                    <span>“{t.text}”</span>
                    {Object.keys(t.extracted).length > 0 && <span className="turn-facts mono">{Object.entries(t.extracted).map(([k, v]) => `${k}=${v}`).join(' · ')}</span>}
                    {t.addedActions.length > 0 && <span className="turn-facts">✓ {t.addedActions.join(', ')}</span>}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {hits.length > 0 && (
            <ul className="hits" aria-label="Scenario suggestions">
              {hits.map((h) => (
                <li key={h.scenario.id}>
                  <button type="button" className={h.scenario.id === s.id ? 'hit on' : 'hit'} onClick={() => setScenario(h.scenario.id)}>
                    <span className="hit-name">{h.scenario.name}</span>
                    <span className={`route-pill route-${routingFor(h.scenario, profile).outcome}`}>{routingFor(h.scenario, profile).label}</span>
                    <span className="hit-meta">{h.reasons.join(' · ') || 'Suggestion'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {disamb && (
            <div className="disamb" role="alert">
              <strong>One routing-critical question:</strong> {disamb}
              <div className="chips">
                <button type="button" className="chip" onClick={() => patch({ conditions: { ...c.conditions, physicallyCollected: 'yes' }, concern: c.concern + ' (physically collected: yes)' })}>Yes — already collected</button>
                <button type="button" className="chip" onClick={() => patch({ conditions: { ...c.conditions, physicallyCollected: 'no' }, concern: c.concern + ' (physically collected: no)' })}>No — not collected</button>
              </div>
            </div>
          )}
        </section>

        <section className={`routing-banner route-${routing.outcome}`} aria-label="Routing decision">
          <div>
            <div className="routing-label">{routing.outcome === 'HANDLE' ? 'Handle' : 'Transfer'} — {routing.label}</div>
            <p>{routing.note}</p>
            {routing.outcome === 'TRANSFER' && (
              <p className="mono small">Incident: {routing.incident?.l1} → {routing.incident?.l2} → {routing.incident?.l3}<br />
                Campaign: {routing.campaign} · {routing.transferType} · {routing.orderOrNonOrder}</p>
            )}
          </div>
          <fieldset className="profile-box"><legend>Skill profile (config)</legend>
            {['General', 'Returns', 'Delivery', 'Exchange', 'Refund'].map((sk) => (
              <label key={sk}><input type="checkbox" checked={profile.skills.includes(sk)} onChange={() => toggleSkill(sk)} /> {sk}</label>
            ))}
            <span className="fineprint">Default for this agent: General + Returns.</span>
          </fieldset>
        </section>

        <section className="panel next-action-strip" aria-label="Next action">
          <div className="panel-head wrap">
            <div>
              {(() => { const essential = s.probes.find((_, i) => !checkedProbes[i]) ?? branch?.missing.map((m) => s.decisionQuestions?.find((q) => q.id === m)?.label ?? m)[0]; const next = branch ? branch.guidance.split('.')[0] + '.' : (s.steps[0] ?? 'Follow the SOP steps below.'); return (<>
                <div className="eyebrow">Next action</div>
                <p className="next-action-text">{next}</p>
                {essential && <p className="small"><strong>Ask first:</strong> {essential}</p>}
              </>); })()}
            </div>
            <div className="seg" role="tablist" aria-label="Workspace view">
              <button type="button" className={mode === 'quick' ? 'on' : ''} aria-pressed={mode === 'quick'} onClick={() => onModeChange?.('quick')}>Quick Assist</button>
              <button type="button" className={mode === 'detailed' ? 'on' : ''} aria-pressed={mode === 'detailed'} onClick={() => onModeChange?.('detailed')}>Detailed SOP</button>
            </div>
          </div>
        </section>
        <section className="panel scenario-head scenario-head-panel">
          <div className="panel-head wrap">
            <div><div className="eyebrow">{s.category} · {s.subcategory} · <span className="mono">{s.id}</span></div>
              <h2>{s.name}</h2><p className="intent">{s.intent}</p></div>
            <VerificationBadge v={s.verification} />
          </div>
          <p className="muted small">Sources: {s.sourceRefs.join('; ')} · Last verified {s.lastVerified}</p>
          {!s.tat.verified && <p className="inline-warn">Timeline unverified: {s.tat.text}. Do not quote a numeric TAT unless current AA / the actual task shows it.</p>}
          {s.utterances.length > 0 && <p className="small muted">Example utterances: {s.utterances.map((u) => `“${u}”`).join(' · ')}</p>}
        </section>

        <section className="panel probes-panel">
          <h3>Mandatory probes</h3>
          {s.probes.length ? <ul className="probe-list">{s.probes.map((p, i) => (
            <li key={i}><label><input type="checkbox" checked={!!checkedProbes[i]} onChange={() => setCheckedProbes({ ...checkedProbes, [i]: !checkedProbes[i] })} /> {p}</label></li>
          ))}</ul> : <p className="muted">No mandatory probes recorded in supplied source for this scenario.</p>}
          {s.saConditions.length > 0 && <><h4>SA conditions to verify</h4><ul>{s.saConditions.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
          {s.exceptions.length > 0 && <><h4>Exceptions</h4><ul>{s.exceptions.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
        </section>

        {s.decisionQuestions && (
          <section className="panel">
            <h3>Decision tree — select actual conditions</h3>
            {s.decisionQuestions.map((q) => (
              <fieldset key={q.id} className="tree-q"><legend>{q.label}</legend>
                <div className="chips">{q.options.map((o) => (
                  <button type="button" key={o.value} className={c.conditions[q.id] === o.value ? 'chip on' : 'chip'}
                    onClick={() => patch({ conditions: { ...c.conditions, [q.id]: o.value } })}>{o.label}</button>
                ))}</div>
              </fieldset>
            ))}
            {branch && (
              <div className={`branch ${branch.approvalAllowed ? 'ok' : ''}`} role="status">
                <strong>{branch.title}</strong><p>{branch.guidance}</p>
                {branch.missing.length > 0 && <p className="small">Still needed: {branch.missing.map((m) => s.decisionQuestions?.find((q) => q.id === m)?.label ?? m).join('; ')}</p>}
                {explanation && (mode === 'training' || mode === 'detailed' || explanation.why.length > 0) && (
                  <>
                    <div className="why-title">Why this branch</div>
                    <ul className="why-list">{explanation.why.map((w, i) => <li key={i}>{w}</li>)}</ul>
                    {explanation.rejected.length > 0 && <>
                      <div className="why-title">Alternatives rejected</div>
                      <ul className="why-list">{explanation.rejected.map((w, i) => <li key={i}>{w}</li>)}</ul></>}
                  </>
                )}
              </div>
            )}
          </section>
        )}

        <section className="panel aa-panel">
          <h3>Agent Assist article & Smart Assist steps</h3>
          {s.aaRefs.length ? <ul className="aa-list">{s.aaRefs.map((a, i) => (
            <li key={i}><span className="mono">Row {a.row}</span> — {a.titleVerified && a.title ? <><strong>{a.title}</strong> <CopyBtn text={a.title} label="Copy title" small onCopied={onCopied} /></> : <span>{a.note}</span>}{a.level ? ` · SA level: ${a.level}` : ''}</li>
          ))}</ul> : <p className="muted">No AA reference in supplied source — verify in current AA.</p>}
          <ol className="steps">{s.steps.map((st, i) => <li key={i}>{st}</li>)}</ol>
          <p className="tat-line"><strong>Timeline (source-stated):</strong> {s.tat.text}{s.tat.verified ? '' : ' — UNVERIFIED, check current AA.'}</p>
        </section>

        <div className="tag-grid">
          <TaggingBlock title="Incident tagging" tag={s.incident} onCopied={onCopied} />
          <TaggingBlock title="Task tagging" tag={s.task} onCopied={onCopied} />
        </div>
        {s.incident && !s.incident.l1 && s.incident.note && <p className="inline-warn">{s.incident.note}</p>}
      </div>

      <aside className="live-docs" data-tab={tab} aria-label="Scripts and documentation">
        <div className="mobile-tabs" role="tablist">
          <button type="button" className={tab === 'workspace' ? 'on' : ''} onClick={() => setTab('workspace')}>Resolution</button>
          <button type="button" className={tab === 'docs' ? 'on' : ''} onClick={() => setTab('docs')}>Script & Notes</button>
        </div>
        <section className="panel actions-panel">
          <h4>Actual actions completed</h4>
          <p className="fineprint">Only tick what you have actually done — notes change accordingly. Unticked complaint/transfer stays “pending”.</p>
          <div className="chips">
            {ALL_ACTIONS.map((a) => (
              <button type="button" key={a} aria-pressed={c.completedActions.includes(a)}
                className={c.completedActions.includes(a) ? 'chip on' : 'chip'} onClick={() => toggleAction(a)}>{ACTION_LABELS[a]}</button>
            ))}
          </div>
          <div className="field-grid">
            <label>Customer emotion (manual)
              <select value={c.emotion} onChange={(e) => patch({ emotion: e.target.value })}>{EMOTIONS.map((e) => <option key={e}>{e}</option>)}</select></label>
            <label>Logistics partner
              <input list="partners" value={c.logisticsPartner} onChange={(e) => patch({ logisticsPartner: e.target.value })} placeholder="Select / type partner" />
              <datalist id="partners">{PARTNERS.map((p) => <option key={p} value={p} />)}</datalist></label>
            <label className="wide">VOC wording override (optional)
              <input value={c.vocText} onChange={(e) => patch({ vocText: e.target.value })} placeholder="Leave blank to use typed concern / scenario VOC" /></label>
            <label className="wide">Verified TAT actually communicated (optional)
              <input value={c.tatCommunicatedText} onChange={(e) => patch({ tatCommunicatedText: e.target.value })} placeholder="Only the real applicable TAT — never guess" /></label>
            <label className="wide">Product / packet context for task notes (no real IDs)
              <input value={c.productContext} onChange={(e) => patch({ productContext: e.target.value })} placeholder="e.g. closed-box return, tag loop detached" /></label>
          </div>
        </section>
        <DocsColumn c={c} s={s} patch={patch} onCopied={onCopied} docProfile={docProfile} />
      </aside>
    </div>
  );
}

/* ---------------- Library ---------------- */
/* Groups follow actual customer concerns (§9), not technical labels. */
const GROUP_SETS: Record<string, string[]> = {
  'Account & authentication': ['otp-authentication', 'password-reset-login'],
  'Return creation': ['return-creation-eligibility', 'wrong-size-color'],
  'Pickup issues': ['pickup-timing', 'delayed-pickup', 'disputed-pickup', 'physically-picked-status', 'declined-rid-wrong-item-pickup', 'pickup-qc-tat-info'],
  'Return on Hold': ['roh-tag-loop-missing', 'tag-loop-wrong', 'missing-price-tag'],
  'Wrong, used or damaged product': ['wrong-product-received', 'upr-dpr', 'defective-post-usage', 'non-returnable-window'],
  'Existing complaint follow-up': ['existing-complaint-followup'],
  'Cancellation & modification': ['return-cancellation', 'order-cancellation', 'account-modification'],
  'Offers & charges': ['icb-general', 'icb-roh-goodwill', 'bank-offer-coupon', 'gift-card-credit-supercoins', 'convenience-fee-dispute', 'platform-fee', 'gift-wrap-missing', 'gt-charges-invoice', 'invoice-request'],
  'Customer feedback': ['general-feedback', 'seller-contact', 'product-enquiry'],
};
const LIBRARY_GROUPS = ['All', 'General enquiries', ...Object.keys(GROUP_SETS), 'Delivery transfers', 'Exchange transfers', 'Refund transfers', 'Escalation & special situations'];
export function libraryGroupOf(s: Scenario): string {
  if (s.handling === 'transfer-delivery') return 'Delivery transfers';
  if (s.handling === 'transfer-exchange') return 'Exchange transfers';
  if (s.handling === 'transfer-refund') return 'Refund transfers';
  for (const [g, ids] of Object.entries(GROUP_SETS)) if (ids.includes(s.id)) return g;
  if (s.category === 'Escalation') return 'Escalation & special situations';
  if (s.id === 'grievance-officer' || s.id === 'senior-agent-request' || s.id === 'warm-transfer') return 'Escalation & special situations';
  if (s.id === 'packed-delivered-status') return 'Pickup issues';
  return 'General enquiries';
}

export function Library({ open, favorites, toggleFav, profile, mode }: {
  open: (id: string) => void; favorites: string[]; toggleFav: (id: string) => void; profile: RoutingProfile; mode: 'all' | 'fav';
}) {
  const [q, setQ] = useState(''); const [cat, setCat] = useState<string>('All'); const [handling, setHandling] = useState('all');
  const list = useMemo(() => {
    let base = q.trim() ? searchScenarios(q, SCENARIOS, 60).map((h) => h.scenario) : SCENARIOS;
    if (mode === 'fav') base = base.filter((s) => favorites.includes(s.id));
    if (cat !== 'All') base = base.filter((s) => libraryGroupOf(s) === cat);
    if (handling === 'handle') base = base.filter((s) => s.handling.startsWith('reference') || s.handling === 'handle');
    if (handling === 'transfer') base = base.filter((s) => s.handling.startsWith('transfer-'));
    if (handling === 'unverified') base = base.filter((s) => s.verification === 'Needs Verification' || !s.tat.verified);
    return base;
  }, [q, cat, handling, favorites, mode]);
  return (
    <section>
      <div className="toolbar">
        <input type="search" aria-label="Search scenario library" placeholder="Search concerns — Hinglish phrases, abbreviations (WPR, ROH, ICB), AA rows…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Handling filter" value={handling} onChange={(e) => setHandling(e.target.value)}>
          <option value="all">Handle + Transfer</option><option value="handle">Handle only</option>
          <option value="transfer">Transfer only</option><option value="unverified">Needs verification</option>
        </select>
      </div>
      <div className="chips row-scroll" role="tablist" aria-label="Concern group filter">
        {LIBRARY_GROUPS.map((x) => <button type="button" key={x} className={cat === x ? 'chip on' : 'chip'} onClick={() => setCat(x)}>{x}</button>)}
      </div>
      <p className="summary">{list.length} scenario{list.length === 1 ? '' : 's'} · {SCENARIOS.length} in knowledge base · grouped by customer concern</p>
      {mode === 'fav' && favorites.length === 0 && <p className="panel">No favourites yet. Star a scenario here or in Live Assist to pin it. Favourites are stored locally — no customer data.</p>}
      <div className="cards-grid">
        {list.map((s) => {
          const r = routingFor(s, profile);
          const aa = s.aaRefs.map((a) => a.row).filter(Boolean).join(', ');
          return (
            <article key={s.id} className="sc-card sc-card-slim">
              <div className="sc-top"><span className="eyebrow">{libraryGroupOf(s)}</span>
                <button type="button" className="star" aria-label={favorites.includes(s.id) ? 'Remove favourite' : 'Add favourite'} onClick={() => toggleFav(s.id)}>{favorites.includes(s.id) ? '★' : '☆'}</button></div>
              <h3>{s.name}</h3><p className="muted small">{s.intent}</p>
              <div className="badge-row"><span className={`route-pill route-${r.outcome}`}>{r.label}</span>
                {aa && <span className="mono small muted">AA row {aa}</span>}</div>
              <button type="button" className="open-btn" onClick={() => open(s.id)}>Open in Live Assist →</button>
            </article>
          );
        })}
      </div>
      {list.length === 0 && <p className="panel">No matching scenario. Try a shorter phrase — e.g. “galat”, “nahi aaya”, “tag loop” — or an AA row number.</p>}
    </section>
  );
}

/* ---------------- SOP Index ---------------- */
const SOP_PAGE = 25;
export function SopIndexView({ open, onCopied }: { open: (id: string) => void; onCopied: (m: string) => void }) {
  const [q, setQ] = useState('');
  const [saFilter, setSaFilter] = useState('all');
  const [verFilter, setVerFilter] = useState('all');
  const [favOnly, setFavOnly] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [favs, setFavs] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('cx-sop-favs') ?? '[]'); } catch { return []; } });
  const [recentRows, setRecentRows] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('cx-sop-recent') ?? '[]'); } catch { return []; } });
  const touchRecent = (row: string) => setRecentRows((r) => { const n = [row, ...r.filter((x) => x !== row)].slice(0, 6); try { localStorage.setItem('cx-sop-recent', JSON.stringify(n)); } catch { /* noop */ } return n; });
  const toggleFav = (row: string) => setFavs((f) => { const n = f.includes(row) ? f.filter((x) => x !== row) : [row, ...f]; try { localStorage.setItem('cx-sop-favs', JSON.stringify(n)); } catch { /* noop */ } return n; });
  const saLevels = useMemo(() => [...new Set(SOP_INDEX.map((r) => r.saLevel).filter(Boolean) as string[])].sort(), []);
  const rows = useMemo(() => {
    let base = searchSop(q);
    if (saFilter !== 'all') base = base.filter((r) => (r.saLevel ?? '').includes(saFilter));
    if (verFilter === 'exact') base = base.filter((r) => r.titleVerified);
    if (verFilter === 'topic') base = base.filter((r) => !r.titleVerified);
    if (favOnly) base = base.filter((r) => favs.includes(r.row));
    return base;
  }, [q, saFilter, verFilter, favOnly, favs]);
  const visible = showAll || q.trim() ? rows : rows.slice(0, SOP_PAGE);
  return (
    <section>
      <p className="notice-line">Rows are original index numbers from the supplied KB crosswalk — <strong>an index row number is not an official article ID</strong>. Literal titles are marked; topic labels need exact-title verification in current AA.</p>
      {recentRows.length > 0 && (
        <div className="chips" style={{ marginBottom: 8 }}>
          <span className="small muted">Recently accessed:</span>
          {recentRows.map((row) => { const r = SOP_INDEX.find((x) => x.row === row); return r ? <button key={row} type="button" className="chip" onClick={() => setQ(`#${row}`)}>{r.exactTitle ?? r.topic}</button> : null; })}
        </div>
      )}
      <div className="toolbar">
        <input type="search" aria-label="Search SOP index" placeholder="Search title, row number (40), abbreviation (ICB, ROH, WPR)…" value={q} onChange={(e) => { setQ(e.target.value); setShowAll(false); }} />
        <select aria-label="SA level filter" value={saFilter} onChange={(e) => setSaFilter(e.target.value)}>
          <option value="all">All SA levels</option>
          {saLevels.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        <select aria-label="Title verification filter" value={verFilter} onChange={(e) => setVerFilter(e.target.value)}>
          <option value="all">Exact + topic rows</option><option value="exact">Exact titles only</option><option value="topic">Topic labels only</option>
        </select>
        <button type="button" className={favOnly ? 'chip on' : 'chip'} onClick={() => setFavOnly(!favOnly)} aria-pressed={favOnly}>★ Favourites</button>
      </div>
      <p className="summary">{rows.length} of {SOP_INDEX.length} index entries{(!showAll && !q.trim()) ? ` — showing first ${visible.length}` : ''}</p>
      {rows.length === 0 && (
        <p className="panel">No article matches. Try a row number (e.g. 40), an abbreviation (WPR, ROH, ICB), or clear the SA-level / favourites filters.</p>
      )}
      <div className="sop-table" role="table" aria-label="Agent Assist index">
        {visible.map((r) => (
          <article key={r.row} className="sop-row" role="row">
            <span className="mono sop-row-num">#{r.row}</span>
            <div className="sop-main">
              <strong>{r.exactTitle ?? r.topic}</strong>
              {!r.exactTitle && <span className="badge v-needs-verification">Verify exact title in AA</span>}
              {r.exactTitle && <span className="badge v-training-example">KB literal title</span>}
              <p className="small muted">{r.note}{r.saLevel ? ` · SA level: ${r.saLevel}` : ''}{r.aliases.length ? ` · Aliases: ${r.aliases.join(', ')}` : ''}</p>
              <div className="chips">{r.scenarioIds.map((id) => {
                const sc = SCENARIOS.find((x) => x.id === id);
                return sc ? <button type="button" key={id} className="chip" onClick={() => { touchRecent(r.row); open(id); }}>{sc.name}</button> : null;
              })}</div>
            </div>
            <div className="sop-actions">
              <button type="button" className="copy-btn small ghost" aria-label={favs.includes(r.row) ? 'Remove article favourite' : 'Favourite article'} onClick={() => toggleFav(r.row)}>{favs.includes(r.row) ? '★ Favourited' : '☆ Favourite'}</button>
              <CopyBtn text={r.exactTitle ?? r.topic} label="Copy title/topic" small onCopied={(m) => { touchRecent(r.row); onCopied(m); }} />
              <CopyBtn text={[r.topic, ...r.aliases, `row ${r.row}`].join(' ')} label="Copy keywords" small onCopied={onCopied} />
            </div>
          </article>
        ))}
      </div>
      {!showAll && !q.trim() && rows.length > SOP_PAGE && (
        <div className="row-end"><button type="button" className="copy-btn" onClick={() => setShowAll(true)}>Show all {rows.length} entries</button></div>
      )}
    </section>
  );
}

/* ---------------- Timeline DT0002 ---------------- */
export function TimelineView({ onCopied }: { onCopied: (m: string) => void }) {
  const [approved, setApproved] = useState('non-approved');
  const [partner, setPartner] = useState('FKL');
  const [start, setStart] = useState('2026-12-11');
  const [days, setDays] = useState(8);
  const [holidays, setHolidays] = useState('');
  const [boxType, setBoxType] = useState('all');
  const [stageFocus, setStageFocus] = useState('all');
  const [payMethod, setPayMethod] = useState('Card');
  const [initiationDate, setInitiationDate] = useState('');
  const rows = rulesFor(approved, partner).filter((r) => {
    if (boxType === 'open') return /open box|\bOB\b/i.test(r.label) || !/box/i.test(r.label);
    if (boxType === 'closed') return /closed box|\bCB\b/i.test(r.label) || !/box/i.test(r.label);
    return true;
  });
  const creditRule = CREDIT_RULES.find((r) => r.method === payMethod);
  const creditComputed = (() => {
    if (!creditRule || !initiationDate) return '';
    const m = creditRule.credit.match(/^(\d+)/);
    if (!m) return `${creditRule.credit} from initiation (see reference text)`;
    const d = new Date(initiationDate + 'T00:00:00');
    if (Number.isNaN(d.getTime())) return '';
    const hols = holidays.split(/[\s,]+/).filter(Boolean);
    return addBusinessDays(d, Number(m[1]) - 1, hols).toISOString().slice(0, 10);
  })();
  const computed = (() => {
    const d = new Date(start + 'T00:00:00');
    if (Number.isNaN(d.getTime())) return '';
    const hols = holidays.split(/[\s,]+/).filter(Boolean);
    return addBusinessDays(d, days, hols).toISOString().slice(0, 10);
  })();
  return (
    <section>
      <p className="notice-line">Pickup, QC, initiation and credit are <strong>separate stages</strong> — never merge them. DT0002 reference is information only: it never authorises handling an actual Refund skill complaint.</p>
      <div className="panel field-grid">
        <label>Return type<select value={approved} onChange={(e) => setApproved(e.target.value)}><option value="approved">Approved</option><option value="non-approved">Non-approved</option><option value="">Both (source demo rows)</option></select></label>
        <label>Logistics partner<input list="tl-partners" value={partner} onChange={(e) => setPartner(e.target.value)} placeholder="e.g. FKL, ECom, DEO" />
          <datalist id="tl-partners">{PARTNERS.map((p) => <option key={p} value={p} />)}</datalist></label>
        <label>Start date<input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
        <label>Business days to add<input type="number" min={0} max={31} value={days} onChange={(e) => setDays(Number(e.target.value))} /></label>
        <label>Box type<select value={boxType} onChange={(e) => setBoxType(e.target.value)}><option value="all">Open or closed</option><option value="open">Open box</option><option value="closed">Closed box</option></select></label>
        <label>Stage to focus<select value={stageFocus} onChange={(e) => setStageFocus(e.target.value)}><option value="all">All stages (kept separate)</option><option value="pickup">Pickup promise</option><option value="qc">QC / warehouse</option><option value="initiation">Refund initiation</option><option value="credit">Refund credit</option></select></label>
        <label>Payment method (credit stage)<select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>{CREDIT_RULES.map((r) => <option key={r.method} value={r.method}>{r.method}</option>)}</select></label>
        <label>Verified initiation date<input type="date" value={initiationDate} onChange={(e) => setInitiationDate(e.target.value)} /></label>
        <label className="wide">Public holidays to exclude (YYYY-MM-DD, comma separated — optional)
          <input value={holidays} onChange={(e) => setHolidays(e.target.value)} placeholder="No holiday calendar was supplied — enter dates if your site publishes them" /></label>
      </div>
      <p className="panel mono">Result: {start} + {days} business days (Sat counts, Sun/holidays excluded) = <strong>{computed}</strong></p>
      <p className="fineprint">{HOLIDAY_LIMITATION}</p>
      {creditRule && (
        <p className="panel mono">Credit stage — {creditRule.method}: {creditRule.credit}
          {initiationDate ? <> · initiated {initiationDate} (day 1) → reference credit date <strong>{creditComputed}</strong> (business-day calc; verify in SA)</> : ' · enter the verified initiation date to compute the reference credit date'}
        </p>
      )}
      <div className="cards-grid">
        {rows.map((r) => (
          <article key={r.id} className="sc-card">
            <h3>{r.label}</h3>
            <dl className="stage-list">
              {(stageFocus === 'all' || stageFocus === 'pickup') && <div><dt>Pickup</dt><dd>{r.pickup ?? 'Verify in current AA'}</dd></div>}
              {(stageFocus === 'all' || stageFocus === 'qc') && <div><dt>QC</dt><dd>{r.qc ?? 'Verify in current AA'}</dd></div>}
              {(stageFocus === 'all' || stageFocus === 'initiation') && <div><dt>Refund initiation</dt><dd>{r.initiation ?? 'Verify in current AA'}</dd></div>}
              <div><dt>Refund credit</dt><dd>{r.credit ?? 'Verify in current AA'}</dd></div>
            </dl>
            <p className="small muted">{r.source} {r.verified ? '' : '— UNVERIFIED demo/training figure.'}</p>
            <CopyBtn text={`${r.label}\nPickup: ${r.pickup}\nQC: ${r.qc}\nInitiation: ${r.initiation}\nCredit: ${r.credit}\n(${r.source})`} label="Copy rule" small onCopied={onCopied} />
          </article>
        ))}
      </div>
      {rows.length === 0 && <p className="panel">No source rule for that partner combination. It is shown as “Verify in current AA” rather than invented.</p>}
      <section className="panel" style={{ marginTop: 16 }}>
        <h3>Refund credit after initiation (KB §4.12 reference)</h3>
        <p className="inline-warn">{CREDIT_CAVEAT}</p>
        <dl className="stage-list">
          {CREDIT_RULES.map((r) => (
            <div key={r.method}><dt>{r.method}</dt><dd>{r.credit}{r.note ? <span className="muted"> — {r.note}</span> : null}</dd></div>
          ))}
        </dl>
        <p className="fineprint">Conversation-derived reference — verify payment method + live stage in SA/AA. This is information only, never authorisation to handle a Refund skill complaint.</p>
      </section>
    </section>
  );
}

/* ---------------- Practice ---------------- */
export function PracticeView({ profile }: { profile: RoutingProfile }) {
  const [idx, setIdx] = useState(0);
  const [choice, setChoice] = useState<string | null>(null);
  const [tagChoice, setTagChoice] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const s = SCENARIOS[idx % SCENARIOS.length];
  const routing = routingFor(s, profile);
  const correctRoute = routing.outcome === 'HANDLE' ? 'handle' : `transfer-${routing.skill.toLowerCase()}`;
  const routeOptions = [
    { v: 'handle', label: 'Handle in General & Returns' },
    { v: 'transfer-delivery', label: 'Transfer — Delivery' },
    { v: 'transfer-exchange', label: 'Transfer — Exchange' },
    { v: 'transfer-refund', label: 'Transfer — Refund' },
  ];
  const tagDistractors = SCENARIOS.filter((x) => x.incident?.l3 && x.id !== s.id).slice(idx, idx + 2).map((x) => x.incident!.l3!);
  const tagOptions = [...new Set([s.incident?.l3 ?? '', ...tagDistractors])].filter(Boolean);
  const next = () => { setIdx((idx + 1 + Math.floor(Math.random() * 17)) % SCENARIOS.length); setChoice(null); setTagChoice(null); setChecked(false); };
  const utterance = s.utterances[idx % Math.max(1, s.utterances.length)] ?? s.intent;
  return (
    <section className="panel practice">
      <p className="eyebrow">Practice Mode — synthetic, anonymised examples only</p>
      <blockquote className="cx-line">“{utterance}”</blockquote>
      <h3>1 · Handle or transfer?</h3>
      <div className="radio-list">{routeOptions.map((o) => (
        <label key={o.v}><input type="radio" name="route" checked={choice === o.v} onChange={() => setChoice(o.v)} /> {o.label}</label>
      ))}</div>
      {s.incident?.l3 && <>
        <h3>2 · Correct incident L3?</h3>
        <div className="radio-list">{tagOptions.map((t) => (
          <label key={t}><input type="radio" name="tag" checked={tagChoice === t} onChange={() => setTagChoice(t)} /> <span className="mono">{t}</span></label>
        ))}</div></>}
      <button type="button" className="primary-btn" disabled={!choice || (s.incident?.l3 ? !tagChoice : false)} onClick={() => setChecked(true)}>Check answers</button>
      {checked && (
        <div className="feedback" role="status">
          <p>{choice === correctRoute ? '✓ Routing correct.' : `✗ Routing: correct answer is “${correctRoute.replace('transfer-', 'Transfer — ')}”.`}</p>
          {s.incident?.l3 && <p>{tagChoice === s.incident.l3 ? '✓ Incident L3 correct.' : `✗ Incident L3: correct is “${s.incident.l3}”.`}</p>}
          <p><strong>Why:</strong> {s.intent}. Scenario “{s.name}” ({s.verification}). {s.steps[0] ?? ''}</p>
          <p className="small muted">Sources: {s.sourceRefs.join('; ')}. Full branch, probes and notes are in Live Assist for this scenario.</p>
        </div>
      )}
      <button type="button" className="copy-btn" onClick={next}>Next scenario →</button>
    </section>
  );
}

/* ---------------- Reference (preserved handbook) ---------------- */
export function ReferenceView({ onCopied }: { onCopied: (m: string) => void }) {
  const [q, setQ] = useState(''); const [f, setF] = useState('all');
  const cards = handbook.filter((cd) => (f === 'all' || cd.section === f) && JSON.stringify(cd).toLowerCase().includes(q.toLowerCase()));
  return (
    <section>
      <p className="notice-line">Reference Mode — the original deployed handbook preserved verbatim (snapshot of https://myntra-general-returns-guide.vercel.app/ taken 2026-12-13). {handbook.length} topics. This is training material, not official policy; verify in current Agent Assist.</p>
      <div className="toolbar">
        <input type="search" aria-label="Search handbook" placeholder="Search handbook (pickup, ICB, OTP…)…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips">
          <button type="button" className={f === 'all' ? 'chip on' : 'chip'} onClick={() => setF('all')}>All</button>
          <button type="button" className={f === 'general' ? 'chip on' : 'chip'} onClick={() => setF('general')}>General</button>
          <button type="button" className={f === 'return' ? 'chip on' : 'chip'} onClick={() => setF('return')}>Returns</button>
        </div>
      </div>
      <p className="summary">{cards.length} handbook topics shown</p>
      <div className="cards-grid">
        {cards.map((cd) => {
          const text = [cd.title, cd.eng, cd.hing, cd.action, `TAT: ${cd.tat}`, cd.tag, cd.source].join('\n\n');
          return (
            <article key={cd.title} className="sc-card">
              <div className="sc-top"><span className="eyebrow">{cd.section === 'return' ? 'Returns' : 'General'}</span>
                <CopyBtn text={text} label="Copy" small onCopied={onCopied} /></div>
              <h3>{cd.title}</h3>
              <div className="tags">{cd.tags.map((t) => <span key={t} className="tag">{t}</span>)}</div>
              <details open><summary>English script</summary><p>{cd.eng}</p></details>
              <details><summary>Hinglish script (adapted)</summary><p>{cd.hing}</p></details>
              <details><summary>SA action</summary><p>{cd.action}</p></details>
              <p className="tat-line"><strong>TAT:</strong> {cd.tat}</p>
              <details><summary>Tag / disposition</summary><p>{cd.tag}</p></details>
              <p className="small muted">{cd.source}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export { DEFAULT_PROFILE };
