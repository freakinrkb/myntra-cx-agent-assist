import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CaseState, RoutingProfile } from './lib/types';
import { SCENARIOS, scenarioById } from './data/scenarios';
import { DEFAULT_PROFILE } from './lib/routing';
import { LiveAssist, Library, SopIndexView, TimelineView, PracticeView, ReferenceView } from './components/views';
import { VerificationBadge } from './components/panels';

type View = 'live' | 'library' | 'sop' | 'timeline' | 'practice' | 'reference' | 'favorites' | 'sources';
const NAV: { id: View; label: string; hint: string }[] = [
  { id: 'live', label: 'Live Assist', hint: 'During a call' },
  { id: 'library', label: 'Scenario Library', hint: 'Search all scenarios' },
  { id: 'sop', label: 'SOP Index', hint: 'AA row index' },
  { id: 'timeline', label: 'Timeline Reference', hint: 'DT0002 pickup / QC' },
  { id: 'practice', label: 'Practice Mode', hint: 'Drill routing & tagging' },
  { id: 'reference', label: 'Reference Handbook', hint: 'Original guide, preserved' },
  { id: 'favorites', label: 'Favorites', hint: 'Pinned scenarios' },
  { id: 'sources', label: 'Sources & Coverage', hint: 'Verification report' },
];

const freshCase = (scenarioId: string): CaseState => ({
  scenarioId, concern: '', vocText: '', emotion: scenarioById(scenarioId)?.sa.emotion ?? 'Concerned',
  conditions: {}, completedActions: [], tatCommunicatedText: '', logisticsPartner: '',
  language: 'en', productContext: '', manualNotes: {}, showTaskPreview: false,
});

function load<T>(key: string, fallback: T): T { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) as T : fallback; } catch { return fallback; } }
function save(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode */ } }

const viewFromHash = (): View => {
  const h = location.hash.replace('#/', '').split('/')[0];
  return (NAV.some((n) => n.id === h) ? h : 'live') as View;
};

export default function App() {
  const [view, setView] = useState<View>(viewFromHash);
  const [c, setC] = useState<CaseState>(() => freshCase('disputed-pickup'));
  const [profile, setProfileState] = useState<RoutingProfile>(() => load('cx-profile', DEFAULT_PROFILE));
  const [favorites, setFavorites] = useState<string[]>(() => load('cx-favs', []));
  const [recent, setRecent] = useState<string[]>(() => load('cx-recent', []));
  const [theme, setTheme] = useState(() => load('cx-theme', 'light'));
  const [toast, setToast] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scenario = scenarioById(c.scenarioId) ?? SCENARIOS[0];
  const onCopied = useCallback((m: string) => {
    setToast(m); if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3200);
  }, []);
  const patch = useCallback((p: Partial<CaseState>) => setC((prev) => ({ ...prev, ...p })), []);
  const setProfile = useCallback((p: RoutingProfile) => { setProfileState(p); save('cx-profile', p); }, []);
  const toggleFav = useCallback((id: string) => setFavorites((f) => { const n = f.includes(id) ? f.filter((x) => x !== id) : [id, ...f]; save('cx-favs', n); return n; }), []);

  const go = useCallback((v: string) => { location.hash = `#/${v}`; }, []);
  const setScenario = useCallback((id: string) => {
    setC((prev) => ({ ...freshCase(id), language: prev.language }));
    setRecent((r) => { const n = [id, ...r.filter((x) => x !== id)].slice(0, 8); save('cx-recent', n); return n; });
    go('live');
  }, [go]);

  const newCall = useCallback(() => {
    setC((prev) => ({ ...freshCase(prev.scenarioId), language: prev.language }));
    onCopied('New call — previous case text cleared from this tab.');
  }, [onCopied]);

  useEffect(() => {
    const onHash = () => setView(viewFromHash());
    window.addEventListener('hashchange', onHash);
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault(); go('live');
        setTimeout(() => document.getElementById('concern')?.focus(), 60);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('hashchange', onHash); window.removeEventListener('keydown', onKey); };
  }, [go]);

  useEffect(() => { document.documentElement.dataset.theme = theme; save('cx-theme', theme); }, [theme]);

  const coverage = useMemo(() => {
    const byCat = new Map<string, number>(); const byVer = new Map<string, number>();
    for (const s of SCENARIOS) { byCat.set(s.category, (byCat.get(s.category) ?? 0) + 1); byVer.set(s.verification, (byVer.get(s.verification) ?? 0) + 1); }
    return { byCat, byVer };
  }, []);

  const titles: Record<View, string> = {
    live: 'Live Assist', library: 'Scenario Library', sop: 'SOP Index — Agent Assist',
    timeline: 'Timeline Reference (DT0002)', practice: 'Practice Mode',
    reference: 'Reference Handbook (preserved)', favorites: 'Favorites', sources: 'Sources & Coverage',
  };

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Primary">
        <div className="brand">
          <div className="brand-mark" aria-hidden>MC</div>
          <div><strong>Myntra CX</strong><span>Agent Assist Workspace 2.0</span></div>
        </div>
        <nav>
          {NAV.map((n) => (
            <button key={n.id} type="button" className={view === n.id ? 'nav-btn on' : 'nav-btn'} onClick={() => go(n.id)} aria-current={view === n.id ? 'page' : undefined}>
              <span>{n.label}</span><small>{n.hint}</small>
            </button>
          ))}
        </nav>
        {recent.length > 0 && (
          <div className="recent-box"><h5>Recently opened</h5>
            {recent.map((id) => { const s = scenarioById(id); return s ? <button key={id} type="button" className="recent-btn" onClick={() => setScenario(id)}>{s.name}</button> : null; })}
          </div>
        )}
        <div className="side-foot">
          <p>Training workspace. Not an official Smart Assist / UDial integration. Verify every branch in current AA before acting.</p>
          <button type="button" className="copy-btn small ghost" onClick={newCall}>New call / reset case</button>
        </div>
      </aside>

      <div className="main-col">
        <header className="topbar">
          <div><h1>{titles[view]}</h1>
            <p className="topbar-sub">General & Returns · Handle what is in scope, transfer Delivery / Exchange / Refund</p></div>
          <div className="topbar-actions">
            <button type="button" className="copy-btn small" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle theme">{theme === 'dark' ? '☀ Light' : '☾ Dark'}</button>
            <button type="button" className="copy-btn small" onClick={newCall}>New call</button>
            <button type="button" className="star-btn" aria-label={favorites.includes(scenario.id) ? 'Unpin scenario' : 'Pin scenario'} onClick={() => toggleFav(scenario.id)}>{favorites.includes(scenario.id) ? '★ Pinned' : '☆ Pin'}</button>
          </div>
        </header>

        <main className="content">
          {view === 'live' && <LiveAssist key={scenario.id} c={c} s={scenario} patch={patch} setScenario={setScenario} profile={profile} setProfile={setProfile} onCopied={onCopied} />}
          {view === 'library' && <Library open={setScenario} favorites={favorites} toggleFav={toggleFav} profile={profile} mode="all" />}
          {view === 'favorites' && <Library open={setScenario} favorites={favorites} toggleFav={toggleFav} profile={profile} mode="fav" />}
          {view === 'sop' && <SopIndexView open={setScenario} onCopied={onCopied} />}
          {view === 'timeline' && <TimelineView onCopied={onCopied} />}
          {view === 'practice' && <PracticeView profile={profile} />}
          {view === 'reference' && <ReferenceView onCopied={onCopied} />}
          {view === 'sources' && (
            <section className="sources-view">
              <div className="panel"><h3>Source inventory</h3>
                <table className="src-table"><thead><tr><th>Source</th><th>Status</th><th>Used as</th></tr></thead><tbody>
                  <tr><td>Deployed site myntra-general-returns-guide.vercel.app (snapshot 2026-12-13)</td><td><strong>Inspected</strong> — 20 handbook topics preserved verbatim in Reference Mode</td><td>Priority 5 (handbook)</td></tr>
                  <tr><td>Master prompt (routing, SA-format, QA rules, §14 AA ranges, examples)</td><td><strong>Supplied</strong> — treated as trainer-clarified operational rules where it states verified mappings</td><td>Priority 3–4</td></tr>
                  <tr><td>Myntra_General_and_Returns_Live_Call_Guide.pdf</td><td><strong>Unavailable</strong> — not present in this workspace; not inspected, not claimed</td><td>—</td></tr>
                  <tr><td>Myntra_CX_Training_Handbook_with_Full_Mock_Calls.pdf</td><td><strong>Unavailable</strong> — its content is represented only via the deployed handbook pages cited per scenario</td><td>—</td></tr>
                  <tr><td>Complete “Delivery SOP Answers” conversation</td><td><strong>Unavailable as a file</strong> — only the excerpts/rules summarised in the master prompt were available; nothing beyond them was assumed</td><td>—</td></tr>
                  <tr><td>Complete Agent Assist article index</td><td><strong>Partially supplied</strong> — §14 ranges only; exact titles mostly unverified (see SOP Index)</td><td>Priority 1–2 only where row+topic given</td></tr>
                  <tr><td>Current official AA / Smart Assist</td><td><strong>Not accessed</strong> — by design (privacy §25). Every unverified branch says “Verify in current AA”.</td><td>—</td></tr>
                </tbody></table></div>
              <div className="panel"><h3>Scenario coverage matrix</h3>
                <p>{SCENARIOS.length} structured scenarios. By category:</p>
                <div className="chips">{[...coverage.byCat.entries()].map(([k, v]) => <span key={k} className="chip static">{k}: {v}</span>)}</div>
                <p>By verification status:</p>
                <div className="chips">{[...coverage.byVer.entries()].map(([k, v]) => <span key={k} className="chip static">{k}: {v}</span>)}</div>
                <p className="small muted">Complete SOP coverage is <strong>not</strong> claimed — scenarios marked “Needs Verification” carry explicit in-app warnings and no invented values.</p></div>
              <div className="panel"><h3>Contradiction register</h3>
                <ul>
                  <li><strong>GT invoice timing</strong> — handbook p.26 notes a policy conflict (24–72h after marked delivered vs older guidance). Flagged unverified in-app; quote only current AA.</li>
                  <li><strong>Documentation format</strong> — older generic handbook examples vs the mandatory 4-field SA format. Per prompt §8, the 4-field format takes precedence; the old format is preserved only inside Reference Mode.</li>
                  <li><strong>DT0002 demo figures</strong> (e.g. Shadowfax 48h) are training-demo values — labelled unverified, never quoted as live timelines.</li>
                  <li><strong>Full Item Missing / physically-picked tags</strong> sit under Delivery/Refund tags in the handbook while the prompt routes Full Item Missing to transfer — routing follows the prompt; source tags are preserved and marked for AA verification.</li>
                  <li><strong>Article 163 Action A/B</strong> and most AA exact titles were not supplied — inputs are captured, branch text is left to current AA.</li>
                </ul></div>
              <div className="panel"><h3>Verification status key</h3>
                <p><VerificationBadge v="Verified" /> <VerificationBadge v="Trainer Clarified" /> <VerificationBadge v="Training Example" /> <VerificationBadge v="Needs Verification" /></p>
                <p className="small">Verified = supported by supplied current SOP/master-prompt mapping. Trainer Clarified = specific trainer correction in prompt. Training Example = handbook demonstration. Needs Verification = source incomplete/conflicting — the app shows an inline notice and invents nothing.</p></div>
            </section>
          )}
        </main>
        <footer className="foot">Independent training & reference application. No Smart Assist/UDial submission, no live-call listening, no case storage beyond this tab. Favourites/recent/theme/profile are local preferences only. Offline-capable PWA after first load.</footer>
      </div>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

