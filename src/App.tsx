import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CaseState, RoutingProfile } from './lib/types';
import { SCENARIOS, scenarioById } from './data/scenarios';
import { DEFAULT_PROFILE } from './lib/routing';
import { SOP_INDEX } from './data/sopIndex';
import { LiveAssist, Library, SopIndexView, TimelineView, PracticeView, ReferenceView } from './components/views';
import { StudioView, QuickScriptsView, SettingsView, KnowledgeImport, CommandPalette, type PaletteItem } from './components/studio';
import { DEFAULT_SETTINGS, type UiSettings } from './lib/uiSettings';
import { VerificationBadge } from './components/panels';
import { copyText } from './lib/copy';
import { defaultDocProfiles, qaProfile, validateDocProfiles, type DocProfile } from './lib/templates';
import { generateWithProfile, resolvePanelText } from './lib/notes';
import { applyTurn, undoLastTurn, freshCaseContext } from './lib/caseContext';
import { GuideModal } from './components/guide';

type View = 'live' | 'library' | 'sop' | 'studio' | 'timeline' | 'practice' | 'scripts' | 'settings' | 'reference' | 'favorites' | 'sources';
// Primary navigation per v3.0 audit §5 — exactly the operational regions.
const NAV: { id: View; label: string; hint: string; icon: string }[] = [
  { id: 'live', label: 'Live Assist', hint: 'During a call', icon: '◎' },
  { id: 'library', label: 'All Scenarios', hint: 'Scenario library', icon: '▦' },
  { id: 'sop', label: 'SOP Index', hint: 'AA row index', icon: '≣' },
  { id: 'timeline', label: 'TAT Reference', hint: 'DT0002 pickup / QC', icon: '◷' },
  { id: 'scripts', label: 'Quick Scripts', hint: 'Speakable lines', icon: '✎' },
  { id: 'favorites', label: 'Favorites', hint: 'Pinned scenarios', icon: '★' },
  { id: 'settings', label: 'Settings', hint: 'Theme · shortcuts', icon: '⚙' },
];
// Secondary pages keep working routes (deep links) below the primary nav.
const NAV_SECONDARY: { id: View; label: string }[] = [
  { id: 'studio', label: 'Documentation Studio' },
  { id: 'practice', label: 'Practice Mode' },
  { id: 'reference', label: 'Reference Handbook' },
  { id: 'sources', label: 'Sources & Coverage' },
];
const ALL_VIEWS: View[] = [...NAV.map((n) => n.id), ...NAV_SECONDARY.map((n) => n.id)];

const freshCase = (scenarioId: string, language: CaseState['language'] = 'en'): CaseState => ({
  ...(freshCaseContext(scenarioId, scenarioById(scenarioId)?.sa.emotion ?? 'Concerned', language) as CaseState),
});

function load<T>(key: string, fallback: T): T { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) as T : fallback; } catch { return fallback; } }
function save(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode */ } }

const viewFromHash = (): View => {
  const parts = location.hash.replace('#/', '').split('/');
  const h = parts[0];
  // v3.0: removed QA Coaching / Trainer routes redirect to their replacements.
  if (h === 'qa') return 'scripts';
  if (h === 'trainer') return 'practice';
  if (h === 'scenario' && parts[1]) return 'live';
  return (ALL_VIEWS.includes(h as View) ? h : 'live') as View;
};

function loadProfiles(): DocProfile[] {
  const raw = load<unknown>('cx-doc-profiles', null);
  if (raw) { const { profiles } = validateDocProfiles(raw); if (profiles.length) return profiles; }
  return defaultDocProfiles();
}

export default function App() {
  const [view, setView] = useState<View>(viewFromHash);
  const [c, setC] = useState<CaseState>(() => freshCase('disputed-pickup'));
  const [profile, setProfileState] = useState<RoutingProfile>(() => load('cx-profile', DEFAULT_PROFILE));
  const [favorites, setFavorites] = useState<string[]>(() => load('cx-favs', []));
  const [recent, setRecent] = useState<string[]>(() => load('cx-recent', []));
  const [ui, setUiState] = useState<UiSettings>(() => ({ ...DEFAULT_SETTINGS, ...load<Partial<UiSettings>>('cx-ui-settings', {}) }));
  const [docProfiles, setDocProfilesState] = useState<DocProfile[]>(loadProfiles);
  const [activeDocId, setActiveDocIdState] = useState<string>(() => load('cx-doc-active', 'qa-compliant'));
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(() => { try { return !localStorage.getItem('cx-guide-seen'); } catch { return false; } });
  const [kbTab, setKbTab] = useState<'library' | 'reference' | 'import'>('library');
  const [toast, setToast] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scenario = scenarioById(c.scenarioId) ?? SCENARIOS[0];
  const docProfile = docProfiles.find((p) => p.id === activeDocId) ?? docProfiles[0] ?? qaProfile();
  const onCopied = useCallback((m: string) => {
    setToast(m); if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3200);
  }, []);
  const patch = useCallback((p: Partial<CaseState>) => setC((prev) => ({ ...prev, ...p })), []);
  const setProfile = useCallback((p: RoutingProfile) => { setProfileState(p); save('cx-profile', p); }, []);
  const setUi = useCallback((s: UiSettings) => { setUiState(s); save('cx-ui-settings', s); }, []);
  const setDocProfiles = useCallback((p: DocProfile[]) => { setDocProfilesState(p); save('cx-doc-profiles', p); }, []);
  const setActiveDocId = useCallback((id: string) => { setActiveDocIdState(id); save('cx-doc-active', id); }, []);
  const toggleFav = useCallback((id: string) => setFavorites((f) => { const n = f.includes(id) ? f.filter((x) => x !== id) : [id, ...f]; save('cx-favs', n); return n; }), []);

  const go = useCallback((v: string) => { location.hash = `#/${v}`; }, []);
  const setScenario = useCallback((id: string) => {
    setC((prev) => freshCase(id, prev.language));
    setRecent((r) => { const n = [id, ...r.filter((x) => x !== id)].slice(0, 8); save('cx-recent', n); return n; });
    go('live');
  }, [go]);

  const newCall = useCallback(() => {
    setC((prev) => freshCase(prev.scenarioId, prev.language));
    onCopied('New case — previous customer context cleared. Facts do not leak between cases.');
  }, [onCopied]);

  const closeGuide = useCallback(() => {
    try { localStorage.setItem('cx-guide-seen', '1'); } catch { /* private mode */ }
    setGuideOpen(false);
  }, []);

  const applyFollowup = useCallback((text: string) => {
    setC((prev) => {
      const r = applyTurn(prev, text);
      let next = r.state;
      const target = r.suggestedIntent && r.suggestedIntent !== prev.scenarioId ? r.suggestedIntent : null;
      if (target) {
        // Intent change: keep extracted facts/actions/turns, switch scenario branch.
        next = { ...freshCase(target, prev.language), conditions: next.conditions, completedActions: next.completedActions, turns: next.turns, facts: next.facts, logisticsPartner: next.logisticsPartner, concern: prev.concern || text, language: next.language };
        onCopied(`Intent updated → ${scenarioById(target)?.name ?? target}. Case facts preserved.`);
      } else if (r.kind === 'correction') onCopied('Correction applied — earlier assumption replaced and decision recomputed.');
      else if (r.addedActions.length) onCopied(`Action recorded: ${r.addedActions.join(', ')}`);
      return next;
    });
  }, [onCopied]);

  const undoTurn = useCallback(() => setC((prev) => undoLastTurn(prev)), []);

  useEffect(() => {
    const parts = location.hash.replace('#/', '').split('/');
    if (parts[0] === 'scenario' && parts[1] && scenarioById(decodeURIComponent(parts[1]))) setScenario(decodeURIComponent(parts[1]));
  }, [setScenario]);

  /* Keyboard: palette + Alt copy shortcuts (inactive while typing, except palette itself) */
  useEffect(() => {
    const onHash = () => { setView(viewFromHash()); const parts = location.hash.replace('#/', '').split('/'); if (parts[0] === 'scenario' && parts[1] && scenarioById(decodeURIComponent(parts[1]))) setScenario(decodeURIComponent(parts[1])); };
    window.addEventListener('hashchange', onHash);
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen((o) => !o); return; }
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.isContentEditable);
      if (typing || paletteOpen || guideOpen) return;
      if (e.altKey && ['1', '2', '3'].includes(e.key)) {
        e.preventDefault();
        const docs = generateWithProfile(c, scenario, docProfile);
        const text = e.key === '1' ? resolvePanelText(c.manualNotes.sa, docs.sa).text
          : e.key === '2' ? resolvePanelText(c.manualNotes.udial, docs.udial).text
          : resolvePanelText(c.manualNotes.task, docs.task).text;
        void copyText(text).then(() => onCopied('Copied. Not submitted anywhere.'));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('hashchange', onHash); window.removeEventListener('keydown', onKey); };
  }, [c, scenario, docProfile, paletteOpen, guideOpen, onCopied]);

  /* Theme / density / motion / accent / widths */
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = ui.theme;
    root.dataset.density = ui.density;
    root.dataset.motion = ui.reducedMotion ? 'reduced' : 'auto';
    root.style.fontSize = `${ui.fontSize}px`;
    const themeAccent = ui.theme === 'light' ? '#6d4bd8' : ui.theme === 'contrast' ? '#ffff00' : '#8b7cf6';
    root.style.setProperty('--accent', ui.accent || themeAccent);
    root.style.setProperty('--accent-ink', ui.accent || themeAccent);
    root.style.setProperty('--docs-col', `${ui.docsWidth}px`);
    root.style.setProperty('--nav-w', ui.navCollapsed ? '78px' : '252px');
  }, [ui]);

  const coverage = useMemo(() => {
    const byCat = new Map<string, number>(); const byVer = new Map<string, number>();
    for (const s of SCENARIOS) { byCat.set(s.category, (byCat.get(s.category) ?? 0) + 1); byVer.set(s.verification, (byVer.get(s.verification) ?? 0) + 1); }
    return { byCat, byVer };
  }, []);

  const paletteItems = useMemo<PaletteItem[]>(() => [
    ...SCENARIOS.map((s) => ({ id: `sc-${s.id}`, label: s.name, hint: s.category, run: () => setScenario(s.id) })),
    ...SOP_INDEX.slice(0, 40).map((r) => ({ id: `sop-${r.row}`, label: `SOP #${r.row} — ${r.exactTitle ?? r.topic}`, hint: 'SOP Index', run: () => go('sop') })),
    { id: 'a-guide', label: 'Open getting-started guide', hint: 'Tour', run: () => setGuideOpen(true) },
    { id: 'a-new', label: 'New case (clear context)', hint: 'Action', run: newCall },
    { id: 'a-follow', label: 'Add a follow-up', hint: 'Jump to follow-up box', run: () => { go('live'); setTimeout(() => document.getElementById('followup')?.focus(), 80); } },
    { id: 'a-sa', label: 'Copy SA Notes', hint: 'Alt+1', run: () => { const docs = generateWithProfile(c, scenario, docProfile); void copyText(resolvePanelText(c.manualNotes.sa, docs.sa).text).then(() => onCopied('SA Notes copied.')); } },
    { id: 'a-ud', label: 'Copy UDial Remarks', hint: 'Alt+2', run: () => { const docs = generateWithProfile(c, scenario, docProfile); void copyText(resolvePanelText(c.manualNotes.udial, docs.udial).text).then(() => onCopied('UDial Remarks copied.')); } },
    { id: 'a-task', label: 'Copy Task Notes', hint: 'Alt+3', run: () => { const docs = generateWithProfile(c, scenario, docProfile); void copyText(resolvePanelText(c.manualNotes.task, docs.task).text).then(() => onCopied('Task Notes copied.')); } },
    { id: 'a-theme', label: 'Cycle theme', hint: 'Settings', run: () => { const order: UiSettings['theme'][] = ['dark', 'light', 'oled', 'contrast']; setUi({ ...ui, theme: order[(order.indexOf(ui.theme) + 1) % order.length] }); } },
    { id: 'a-mode', label: 'Cycle workspace mode', hint: 'Settings', run: () => { const order = ['detailed', 'compact', 'notes-only', 'training', 'knowledge'] as const; setUi({ ...ui, workspaceMode: order[(order.indexOf(ui.workspaceMode) + 1) % order.length] }); } },
    { id: 'a-prof', label: 'Next documentation profile', hint: docProfile.name, run: () => { const i = docProfiles.findIndex((p) => p.id === activeDocId); const n = docProfiles[(i + 1) % docProfiles.length]; setActiveDocId(n.id); onCopied(`Documentation profile: ${n.name}`); } },
    ...NAV.filter((n) => n.id !== 'live').map((n) => ({ id: `go-${n.id}`, label: `Go to ${n.label}`, hint: n.hint, run: () => go(n.id) })),
    ...NAV_SECONDARY.map((n) => ({ id: `go2-${n.id}`, label: `Go to ${n.label}`, hint: 'More', run: () => go(n.id) })),
  ], [c, scenario, docProfile, docProfiles, activeDocId, ui, setScenario, newCall, onCopied, go, setUi, setActiveDocId]);

  const titles: Record<View, string> = {
    live: 'Live Assist', library: 'All Scenarios', sop: 'SOP Index — Agent Assist',
    studio: 'Documentation Studio', timeline: 'TAT Reference (DT0002)', practice: 'Practice Mode',
    scripts: 'Quick Scripts', settings: 'Settings',
    reference: 'Reference Handbook (preserved)', favorites: 'Favorites', sources: 'Sources & Coverage',
  };

  return (
    <div className={`app-shell${ui.navCollapsed ? ' collapsed' : ''}`}>
      <aside className="sidebar" aria-label="Primary">
        <div className="brand">
          <div className="brand-mark" aria-hidden>MC</div>
          <div><strong>Myntra CX</strong><span>Agent Assist Workspace 3.0</span></div>
        </div>
        <nav>
          {NAV.map((n) => (
            <button key={n.id} type="button" className={view === n.id ? 'nav-btn on' : 'nav-btn'} onClick={() => go(n.id)} aria-current={view === n.id ? 'page' : undefined} title={`${n.label} — ${n.hint}`}>
              <span>{ui.navCollapsed ? n.icon : n.label}</span><small>{n.hint}</small>
            </button>
          ))}
        </nav>
        <div className="side-more" aria-label="More pages">
          {NAV_SECONDARY.map((n) => (
            <button key={n.id} type="button" className={view === n.id ? 'side-more-btn on' : 'side-more-btn'} onClick={() => go(n.id)} title={n.label}>{ui.navCollapsed ? '·' : n.label}</button>
          ))}
        </div>
        <button type="button" className="copy-btn small ghost collapse-btn" onClick={() => setUi({ ...ui, navCollapsed: !ui.navCollapsed })} aria-label="Toggle sidebar">
          {ui.navCollapsed ? '» Expand' : '« Collapse'}
        </button>
        <button type="button" className="copy-btn small ghost collapse-btn" onClick={() => setGuideOpen(true)} aria-label="Open the getting-started guide" title="Getting-started guide">
          {ui.navCollapsed ? '?' : '? Guide'}
        </button>
        {recent.length > 0 && (
          <div className="recent-box"><h5>Recently opened</h5>
            {recent.map((id) => { const s = scenarioById(id); return s ? <button key={id} type="button" className="recent-btn" onClick={() => setScenario(id)}>{s.name}</button> : null; })}
          </div>
        )}
        <div className="side-foot">
          <p>Training workspace. Not an official Smart Assist / UDial integration. Verify every branch in current AA before acting. Ctrl/⌘K = command palette.</p>
          <button type="button" className="copy-btn small ghost" onClick={newCall}>New case / reset</button>
        </div>
      </aside>

      <div className="main-col">
        <header className="topbar">
          <div><h1>{titles[view]}</h1>
            <p className="topbar-sub">General & Returns · Handle in scope, transfer Delivery / Exchange / Refund · Profile: {docProfile.name}</p></div>
          <div className="topbar-actions">
            <button type="button" className="copy-btn small" onClick={() => setGuideOpen(true)} aria-label="Open getting-started guide">? Guide</button>
            <button type="button" className="copy-btn small" onClick={() => setPaletteOpen(true)} aria-label="Open command palette">⌘K Commands</button>
            <button type="button" className="copy-btn small" onClick={() => setUi({ ...ui, theme: ui.theme === 'dark' ? 'light' : 'dark' })} aria-label="Toggle light/dark">{ui.theme === 'dark' ? '☀ Light' : '☾ Dark'}</button>
            <button type="button" className="copy-btn small" onClick={newCall}>New case</button>
            <button type="button" className="star-btn" aria-label={favorites.includes(scenario.id) ? 'Unpin scenario' : 'Pin scenario'} onClick={() => toggleFav(scenario.id)}>{favorites.includes(scenario.id) ? '★ Pinned' : '☆ Pin'}</button>
          </div>
        </header>

        <main className="content">
          {view === 'live' && <LiveAssist key={scenario.id} c={c} s={scenario} patch={patch} setScenario={setScenario} profile={profile} setProfile={setProfile} onCopied={onCopied} mode={ui.workspaceMode} docProfile={docProfile} onFollowup={applyFollowup} onUndoTurn={undoTurn} onNewCase={newCall} />}
          {view === 'library' && (
            <section>
              <div className="chips" role="tablist" aria-label="Knowledge base sections" style={{ marginBottom: 12 }}>
                <button type="button" className={kbTab === 'library' ? 'chip on' : 'chip'} onClick={() => setKbTab('library')}>Scenario Library</button>
                <button type="button" className={kbTab === 'reference' ? 'chip on' : 'chip'} onClick={() => setKbTab('reference')}>Reference Handbook</button>
                <button type="button" className={kbTab === 'import' ? 'chip on' : 'chip'} onClick={() => setKbTab('import')}>Import Knowledge</button>
              </div>
              {kbTab === 'library' && <Library open={setScenario} favorites={favorites} toggleFav={toggleFav} profile={profile} mode="all" />}
              {kbTab === 'reference' && <ReferenceView onCopied={onCopied} />}
              {kbTab === 'import' && <KnowledgeImport onCopied={onCopied} />}
            </section>
          )}
          {view === 'favorites' && <Library open={setScenario} favorites={favorites} toggleFav={toggleFav} profile={profile} mode="fav" />}
          {view === 'sop' && <SopIndexView open={setScenario} onCopied={onCopied} />}
          {view === 'studio' && <StudioView profiles={docProfiles} setProfiles={setDocProfiles} activeId={activeDocId} setActiveId={setActiveDocId} c={c} s={scenario} onCopied={onCopied} />}
          {view === 'timeline' && <TimelineView onCopied={onCopied} />}
          {view === 'practice' && <PracticeView profile={profile} />}
          {view === 'scripts' && <QuickScriptsView onCopied={onCopied} openScenario={setScenario} />}
          {view === 'settings' && <SettingsView settings={ui} setSettings={setUi} profiles={docProfiles} activeDocId={activeDocId} setActiveDocId={setActiveDocId} onCopied={onCopied} />}
          {view === 'reference' && <ReferenceView onCopied={onCopied} />}
          {view === 'sources' && (
            <section className="sources-view">
              <div className="panel"><h3>Source inventory</h3>
                <table className="src-table"><thead><tr><th>Source</th><th>Status</th><th>Used as</th></tr></thead><tbody>
                  <tr><td>Deployed site myntra-general-returns-guide.vercel.app (snapshot 2026-12-13)</td><td><strong>Inspected</strong> — 20 handbook topics preserved verbatim in Reference Mode</td><td>Priority 5 (handbook)</td></tr>
                  <tr><td>Master prompts v2 + v3 (routing, SA format, QA rules, §14 AA ranges)</td><td><strong>Supplied</strong> — trainer-clarified operational rules where stated</td><td>Priority 3–4</td></tr>
                  <tr><td>Myntra_General_and_Returns_Live_Call_Guide.pdf</td><td><strong>Unavailable</strong> — not present; not inspected, not claimed</td><td>—</td></tr>
                  <tr><td>Myntra_CX_Training_Handbook_with_Full_Mock_Calls.pdf</td><td><strong>Unavailable</strong> — represented only via deployed handbook citations</td><td>—</td></tr>
                  <tr><td>Complete “Delivery SOP Answers” conversation</td><td><strong>Unavailable as a file</strong> — only prompt-summarised rules available</td><td>—</td></tr>
                  <tr><td>Complete AA index (~338 entries)</td><td><strong>Partially supplied</strong> — KB §5 crosswalk ingested (89 entries, rows 2–332, literal titles where retained); import the authorised complete ~338-row index via Knowledge Base → Import Knowledge</td><td>Priority 1–2 only where row+topic given</td></tr>
                  <tr><td>Current official AA / Smart Assist</td><td><strong>Not accessed</strong> — by design. Unverified branches say “Verify in current AA”.</td><td>—</td></tr>
                </tbody></table>
                <p className="small muted">Machine-readable manifest: <span className="mono">knowledge/source-manifest.json</span> · Raw sources live in git-ignored <span className="mono">knowledge/raw-sources/</span> and are excluded from builds.</p></div>
              <div className="panel"><h3>Scenario coverage matrix</h3>
                <p>{SCENARIOS.length} structured scenarios. By category:</p>
                <div className="chips">{[...coverage.byCat.entries()].map(([k, v]) => <span key={k} className="chip static">{k}: {v}</span>)}</div>
                <p>By verification status:</p>
                <div className="chips">{[...coverage.byVer.entries()].map(([k, v]) => <span key={k} className="chip static">{k}: {v}</span>)}</div>
                <p className="small muted">Complete SOP coverage is <strong>not</strong> claimed — “Needs Verification” scenarios carry inline warnings and no invented values. See docs/REPORT_V3.md for the unverified-SOP report.</p></div>
              <div className="panel"><h3>Contradiction register</h3>
                <ul>
                  <li><strong>GT invoice timing</strong> — handbook p.26 notes a policy conflict. Flagged unverified; quote only current AA.</li>
                  <li><strong>Documentation format</strong> — older generic examples vs mandatory 4-field SA format. Per prompt, 4-field wins in Live Assist; QA Compliant profile is locked to it.</li>
                  <li><strong>DT0002 demo figures</strong> are training-demo values — labelled unverified.</li>
                  <li><strong>Full Item Missing tags</strong> sit under Delivery tags in handbook; routing follows prompt (transfer), source tags preserved.</li>
                  <li><strong>Article 163 Action A/B</strong> text not supplied — inputs captured, branch left to current AA.</li>
                </ul></div>
              <div className="panel"><h3>Verification status key</h3>
                <p><VerificationBadge v="Verified" /> <VerificationBadge v="Trainer Clarified" /> <VerificationBadge v="Training Example" /> <VerificationBadge v="Needs Verification" /></p>
                <p className="small">Verified = supported by supplied applicable SOP mapping. Trainer Clarified = specific trainer correction. Training Example = handbook demonstration. Needs Verification = incomplete/conflicting — inline notice shown, nothing invented.</p></div>
            </section>
          )}
        </main>
        <footer className="foot">Independent training & reference application. No Smart Assist/UDial submission, no live-call listening, no case storage beyond this tab. Favourites/recent/theme/profile/templates are local preferences only. Offline-capable PWA after first load.</footer>
      </div>
      <CommandPalette key={paletteOpen ? 'open' : 'closed'} open={paletteOpen} onClose={() => setPaletteOpen(false)} items={paletteItems} />
      <GuideModal key={guideOpen ? 'guide-open' : 'guide-closed'} open={guideOpen} onClose={closeGuide} />
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
