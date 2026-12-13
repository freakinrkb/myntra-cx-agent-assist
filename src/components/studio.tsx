import { useEffect, useRef, useState } from 'react';
import type { CaseState, RoutingProfile, Scenario } from '../lib/types';
import { TEMPLATE_VARIABLES, defaultDocProfiles, qaProfile, serializeDocProfiles, validateDocProfiles, type DocProfile } from '../lib/templates';
import { generateWithProfile } from '../lib/notes';
import { QA_TOPICS, answerQaQuestion, preResolutionChecklist } from '../lib/qa';
import { parseKnowledgeImport, saveKnowledgePack, loadKnowledgePacks, type KnowledgeRecord } from '../lib/knowledge';
import { SCENARIOS } from '../data/scenarios';
import { CopyBtn, VerificationBadge } from './panels';
import { ACCENTS, type UiSettings } from '../lib/uiSettings';
import type { WorkspaceMode } from './views';

export type { UiSettings };

/* ---------------- Documentation Studio ---------------- */
export function StudioView({ profiles, setProfiles, activeId, setActiveId, c, s, onCopied }: {
  profiles: DocProfile[]; setProfiles: (p: DocProfile[]) => void; activeId: string; setActiveId: (id: string) => void;
  c: CaseState; s: Scenario; onCopied: (m: string) => void;
}) {
  const [selId, setSelId] = useState(activeId);
  const prof = profiles.find((p) => p.id === selId) ?? profiles[0];
  const preview = generateWithProfile(c, s, prof);
  const fileRef = useRef<HTMLInputElement>(null);
  const update = (patch: Partial<DocProfile>) => {
    if (prof.locked) return;
    setProfiles(profiles.map((p) => (p.id === prof.id ? { ...p, ...patch } : p)));
  };
  const duplicate = () => {
    const copy: DocProfile = { ...prof, id: `${prof.id}-copy-${Date.now()}`, name: `${prof.name} copy`, locked: false };
    setProfiles([...profiles, copy]); setSelId(copy.id);
  };
  const remove = () => { if (prof.locked) return; const rest = profiles.filter((p) => p.id !== prof.id); setProfiles(rest.length ? rest : defaultDocProfiles()); setSelId('qa-compliant'); };
  const exportJson = () => {
    const blob = new Blob([serializeDocProfiles(profiles)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'cx-doc-profiles.json'; a.click(); URL.revokeObjectURL(a.href);
  };
  const importJson = async (f: File) => {
    const text = await f.text();
    try {
      const { profiles: imported, errors } = validateDocProfiles(JSON.parse(text));
      const merged = [...profiles.filter((p) => p.id === 'qa-compliant'), ...imported.filter((p) => p.id !== 'qa-compliant')];
      setProfiles(merged);
      onCopied(errors.length ? `Imported with notes: ${errors.join(' ')}` : 'Profiles imported.');
    } catch { onCopied('Import failed: not valid profile JSON.'); }
  };
  const insertVar = (v: string) => update({ saTemplate: `${prof.saTemplate}\n{{${v}}}` });

  return (
    <section>
      <p className="notice-line"><strong>QA Compliant is locked</strong> — exactly VOC / Issue / Action / Emotion in the default order and separator. Custom profiles may change wording, separators and (when explicitly enabled) extra fields. Missing variables render empty — never fabricated. Profiles save locally.</p>
      <div className="studio-grid">
        <div className="panel">
          <h3>Profiles</h3>
          <div className="profile-list">
            {profiles.map((p) => (
              <button key={p.id} type="button" className={p.id === prof.id ? 'profile-item on' : 'profile-item'} onClick={() => setSelId(p.id)}>
                {p.name} {p.locked && <span className="badge v-verified">locked</span>}{p.id === activeId && <span className="badge">active</span>}
              </button>
            ))}
          </div>
          <div className="chips">
            <button type="button" className="chip" onClick={() => setActiveId(prof.id)}>Set active</button>
            <button type="button" className="chip" onClick={duplicate}>Duplicate</button>
            <button type="button" className="chip" onClick={remove} disabled={prof.locked}>Delete</button>
            <button type="button" className="chip" onClick={() => setProfiles(defaultDocProfiles())}>Reset defaults</button>
            <button type="button" className="chip" onClick={exportJson}>Export JSON</button>
            <button type="button" className="chip" onClick={() => fileRef.current?.click()}>Import JSON</button>
            <input ref={fileRef} type="file" accept=".json,application/json" hidden aria-label="Import profiles JSON"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void importJson(f); e.target.value = ''; }} />
          </div>
        </div>
        <div>
          <section className="panel">
            <h3>{prof.name} — templates</h3>
            <label>Profile name<input value={prof.name} disabled={prof.locked} onChange={(e) => update({ name: e.target.value })} /></label>
            <label>SA Notes template<textarea rows={5} value={prof.saTemplate} disabled={prof.locked} onChange={(e) => update({ saTemplate: e.target.value })} /></label>
            <label>UDial template<textarea rows={2} value={prof.udialTemplate} disabled={prof.locked} onChange={(e) => update({ udialTemplate: e.target.value })} /></label>
            <label>Task Notes template<textarea rows={3} value={prof.taskTemplate} disabled={prof.locked} onChange={(e) => update({ taskTemplate: e.target.value })} /></label>
            <label>Transfer briefing<textarea rows={2} value={prof.transferTemplate} disabled={prof.locked} onChange={(e) => update({ transferTemplate: e.target.value })} /></label>
            <label>Callback<textarea rows={2} value={prof.callbackTemplate} disabled={prof.locked} onChange={(e) => update({ callbackTemplate: e.target.value })} /></label>
            <label>Supervisor escalation<textarea rows={2} value={prof.escalationTemplate} disabled={prof.locked} onChange={(e) => update({ escalationTemplate: e.target.value })} /></label>
            <p className="fineprint">Variables (click or type — unresolved ones render empty):</p>
            <div className="chips">{TEMPLATE_VARIABLES.map((v) => <button key={v} type="button" className="var-chip" disabled={prof.locked} onClick={() => insertVar(v)}>{`{{${v}}}`}</button>)}</div>
          </section>
          <section className="panel field-grid">
            <label>Field separator<input value={prof.separator} disabled={prof.locked} onChange={(e) => update({ separator: e.target.value })} /></label>
            <label>Customer term<select value={prof.customerTerm} disabled={prof.locked} onChange={(e) => update({ customerTerm: e.target.value as DocProfile['customerTerm'] })}><option>Cx</option><option>Customer</option></select></label>
            <label>Executive term<select value={prof.execTerm} disabled={prof.locked} onChange={(e) => update({ execTerm: e.target.value as DocProfile['execTerm'] })}><option>pickup executive</option><option>SDA</option></select></label>
            <label>Action style<select value={prof.actionStyle} disabled={prof.locked} onChange={(e) => update({ actionStyle: e.target.value as DocProfile['actionStyle'] })}><option value="concise">Concise</option><option value="standard">Standard</option><option value="detailed">Detailed</option></select></label>
            <label>Capitalisation<select value={prof.capitalisation} disabled={prof.locked} onChange={(e) => update({ capitalisation: e.target.value as DocProfile['capitalisation'] })}><option value="upper-labels">UPPER labels</option><option value="sentence-labels">Sentence labels</option></select></label>
            <label>Default emotion<input value={prof.defaultEmotion} disabled={prof.locked} onChange={(e) => update({ defaultEmotion: e.target.value })} /></label>
            <label><input type="checkbox" style={{ width: 'auto' }} checked={prof.allowExtraFields} disabled={prof.locked} onChange={(e) => update({ allowExtraFields: e.target.checked })} /> Explicitly permit extra SA fields beyond the locked four</label>
          </section>
          <section className="panel">
            <h3>Live preview — {s.name} (current case state)</h3>
            {([['SA Notes', preview.sa], ['UDial Remarks', preview.udial], ['Task Notes', preview.task], ['Transfer briefing', preview.transfer]] as const).map(([label, text]) => (
              <div key={label} style={{ marginBottom: 12 }}>
                <div className="panel-head"><h4>{label}</h4><CopyBtn text={text} label={`Copy ${label}`} small onCopied={onCopied} /></div>
                <p className="script-text mono" style={{ whiteSpace: 'pre-wrap' }}>{text || '(empty)'}</p>
              </div>
            ))}
          </section>
        </div>
      </div>
    </section>
  );
}

/* ---------------- QA Coach + Trainer ---------------- */
export function QaView({ c, s, routingProfile, openScenario }: {
  c: CaseState; s: Scenario; routingProfile: RoutingProfile; openScenario: (id: string) => void;
}) {
  const [q, setQ] = useState('');
  const [answer, setAnswer] = useState<{ text: string; topicId?: string } | null>(null);
  const checks = preResolutionChecklist(c, s, routingProfile);
  const ask = () => { const r = answerQaQuestion(q); setAnswer({ text: r.answer, topicId: r.topic?.id }); };
  return (
    <section className="qa-layout">
      <div className="panel">
        <h3>Ask the QA Coach</h3>
        <p className="fineprint">Paste a QA question — answers come only from verified topics below. Unknown questions get an honest “unverified” answer, never a fabrication. Practice examples are synthetic.</p>
        <textarea rows={3} aria-label="QA question" placeholder="e.g. false assurance se kaise bachein? / pickup OTP disclaimer kab dena hai?" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="row-end"><button type="button" className="primary-btn" onClick={ask} disabled={!q.trim()}>Answer</button></div>
        {answer && (
          <div className="answer-box" role="status" lang="hi-Latn">
            {answer.text}
            {answer.topicId && (() => { const t = QA_TOPICS.find((x) => x.id === answer.topicId); return t?.scenarioId ? <div className="row-end"><button type="button" className="copy-btn small" onClick={() => openScenario(t.scenarioId!)}>Open related scenario →</button></div> : null; })()}
          </div>
        )}
        <h4>Training topics</h4>
        <div className="chips">{QA_TOPICS.map((t) => <button key={t.id} type="button" className="chip" onClick={() => { setQ(t.title); const r = answerQaQuestion(t.title); setAnswer({ text: r.answer, topicId: t.id }); }}>{t.title}</button>)}</div>
        <p className="fineprint">QA Coach does not fabricate performance scores and does not claim actual QA evaluations occurred.</p>
      </div>
      <div className="panel">
        <h3>Pre-resolution checklist — current case</h3>
        <p className="small muted">Scenario: <strong>{s.name}</strong> · <VerificationBadge v={s.verification} /></p>
        <ul className="check-list">
          {checks.map((ch) => (
            <li key={ch.id}><span className={`check-status ${ch.status}`}>{ch.status === 'na' ? 'N/A' : ch.status}</span>
              <span><strong>{ch.label}.</strong> <span className="muted">{ch.detail}</span></span></li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function TrainerView({ openScenario, goPractice }: { openScenario: (id: string) => void; goPractice: () => void }) {
  return (
    <section>
      <p className="notice-line">Trainer Mode — topic briefs with Hinglish talking points grounded in verified scenarios. Mock drills live in Practice Mode and never touch live-case data.</p>
      <div className="cards-grid">
        {QA_TOPICS.map((t) => (
          <article key={t.id} className="sc-card">
            <h3>{t.title}</h3>
            <p lang="hi-Latn">{t.hinglish}</p>
            <div className="chips">
              {t.scenarioId && <button type="button" className="chip" onClick={() => openScenario(t.scenarioId!)}>Related scenario</button>}
              <button type="button" className="chip" onClick={goPractice}>Start a drill →</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Knowledge import ---------------- */
export function KnowledgeImport({ onCopied }: { onCopied: (m: string) => void }) {
  const [result, setResult] = useState<{ records: KnowledgeRecord[]; errors: string[]; blocked: { title: string; findings: string[] }[] } | null>(null);
  const [packs, setPacks] = useState<{ id: string; records: KnowledgeRecord[] }[]>([]);
  useEffect(() => { void loadKnowledgePacks().then(setPacks); }, []);
  const onFile = async (f: File) => {
    const text = await f.text();
    const r = parseKnowledgeImport(text, f.name);
    setResult(r);
    if (r.records.length) {
      const id = `pack-${Date.now()}`;
      const saved = await saveKnowledgePack(id, r.records);
      setPacks(await loadKnowledgePacks());
      onCopied(saved ? `Imported ${r.records.length} record(s) into local knowledge pack. Review before treating as verified.` : `Imported ${r.records.length} record(s) (IndexedDB unavailable — kept for this session).`);
    } else onCopied('No valid records imported. See errors below.');
  };
  return (
    <section className="panel">
      <h3>Import authorised knowledge</h3>
      <p className="fineprint">Supports JSON (array of records with `title` + `sourceId`), CSV with a `title` column, and Markdown/plain text (`# Heading` or `row: title`). Records containing apparent phone numbers, order identifiers, card numbers or OTP values are <strong>blocked</strong>. Imported text records start as “Needs Verification” — review in the knowledge manifest before activation. Raw files are never uploaded anywhere; parsing is local.</p>
      <label className="copy-btn" style={{ display: 'inline-block', cursor: 'pointer' }}>
        Choose file<input type="file" accept=".json,.csv,.md,.txt" hidden aria-label="Import knowledge file"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f); e.target.value = ''; }} /></label>
      {result && (
        <div style={{ marginTop: 12 }}>
          <p><strong>{result.records.length}</strong> valid · <strong>{result.blocked.length}</strong> blocked by redaction · <strong>{result.errors.length}</strong> error(s)</p>
          {result.errors.map((e, i) => <p key={i} className="inline-warn">{e}</p>)}
          {result.blocked.map((b, i) => <p key={i} className="inline-warn">Blocked “{b.title}”: contains {b.findings.join(', ')}. Sanitise and re-import.</p>)}
          {result.records.slice(0, 8).map((r) => <p key={r.id} className="mono small">#{r.row ?? '—'} {r.title} — {r.verification}</p>)}
          {result.records.length > 8 && <p className="small muted">…and {result.records.length - 8} more in the local pack.</p>}
        </div>
      )}
      <h4>Local knowledge packs (IndexedDB)</h4>
      {packs.length === 0 ? <p className="muted small">No packs yet. {SCENARIOS.length} built-in scenarios remain active regardless.</p>
        : packs.map((p) => <p key={p.id} className="mono small">{p.id}: {p.records.length} record(s)</p>)}
    </section>
  );
}

/* ---------------- Settings ---------------- */
export function SettingsView({ settings, setSettings, profiles, activeDocId, setActiveDocId, onCopied }: {
  settings: UiSettings; setSettings: (s: UiSettings) => void; profiles: DocProfile[]; activeDocId: string;
  setActiveDocId: (id: string) => void; onCopied: (m: string) => void;
}) {
  const set = (p: Partial<UiSettings>) => setSettings({ ...settings, ...p });
  return (
    <section className="settings-grid">
      <div className="panel">
        <h3>Theme</h3>
        <div className="chips">
          {(['dark', 'light', 'oled', 'contrast'] as const).map((t) => <button key={t} type="button" className={settings.theme === t ? 'chip on' : 'chip'} onClick={() => set({ theme: t })}>{t === 'dark' ? 'Graphite (dark)' : t === 'oled' ? 'OLED' : t === 'contrast' ? 'High contrast' : 'Light'}</button>)}
        </div>
        <h4>Accent colour</h4>
        <div className="chips" style={{ alignItems: 'center' }}>
          {ACCENTS.map((a) => <button key={a} type="button" className={settings.accent === a ? 'accent-swatch on' : 'accent-swatch'} style={{ background: a }} aria-label={`Accent ${a}`} onClick={() => set({ accent: a })} />)}
          <input type="color" aria-label="Custom accent" style={{ width: 44, height: 34, padding: 2 }} value={settings.accent} onChange={(e) => set({ accent: e.target.value })} />
        </div>
        <h4>Font size: {settings.fontSize}px</h4>
        <input type="range" min={13} max={18} step={1} value={settings.fontSize} onChange={(e) => set({ fontSize: Number(e.target.value) })} aria-label="Font size" />
        <h4>Density</h4>
        <div className="chips">
          <button type="button" className={settings.density === 'comfortable' ? 'chip on' : 'chip'} onClick={() => set({ density: 'comfortable' })}>Comfortable</button>
          <button type="button" className={settings.density === 'compact' ? 'chip on' : 'chip'} onClick={() => set({ density: 'compact' })}>Compact</button>
        </div>
        <label style={{ display: 'flex', gap: 8, marginTop: 12 }}><input type="checkbox" style={{ width: 'auto' }} checked={settings.reducedMotion} onChange={(e) => set({ reducedMotion: e.target.checked })} /> Reduced motion (also respects OS setting)</label>
      </div>
      <div className="panel">
        <h3>Workspace</h3>
        <label>Workspace mode<select value={settings.workspaceMode} onChange={(e) => set({ workspaceMode: e.target.value as WorkspaceMode })}>
          <option value="compact">Compact Live</option><option value="detailed">Detailed Investigation</option>
          <option value="notes-only">Notes Only</option><option value="training">Training</option><option value="knowledge">Knowledge Review</option></select></label>
        <label style={{ display: 'flex', gap: 8, marginTop: 10 }}><input type="checkbox" style={{ width: 'auto' }} checked={settings.navCollapsed} onChange={(e) => set({ navCollapsed: e.target.checked })} /> Collapse sidebar to icon rail</label>
        <h4>Output panel width: {settings.docsWidth}px</h4>
        <input type="range" min={320} max={560} step={8} value={settings.docsWidth} onChange={(e) => set({ docsWidth: Number(e.target.value) })} aria-label="Output panel width" />
        <h4>Documentation profile</h4>
        <select value={activeDocId} onChange={(e) => { setActiveDocId(e.target.value); onCopied(`Documentation profile: ${profiles.find((p) => p.id === e.target.value)?.name ?? e.target.value}`); }} aria-label="Active documentation profile">
          {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}{p.locked ? ' (locked QA)' : ''}</option>)}
        </select>
        <p className="fineprint">Switching modes/profiles never loses the active case. Preferences persist locally; case data does not.</p>
      </div>
      <div className="panel">
        <h3>Keyboard shortcuts</h3>
        <table className="kbd-table"><tbody>
          <tr><td><kbd>Ctrl/⌘ K</kbd></td><td>Command palette (search scenarios & SOP rows, actions)</td></tr>
          <tr><td><kbd>Alt+1</kbd></td><td>Copy SA Notes</td></tr>
          <tr><td><kbd>Alt+2</kbd></td><td>Copy UDial Remarks</td></tr>
          <tr><td><kbd>Alt+3</kbd></td><td>Copy Task Notes</td></tr>
          <tr><td><kbd>Esc</kbd></td><td>Close palette</td></tr>
          <tr><td><kbd>↑</kbd> <kbd>↓</kbd> <kbd>Enter</kbd></td><td>Navigate / run palette item</td></tr>
          <tr><td><kbd>Enter</kbd> in follow-up box</td><td>Add follow-up turn to this case</td></tr>
        </tbody></table>
        <p className="fineprint">Shortcuts are inactive while typing in text fields (except palette navigation), so normal editing is never hijacked. The palette shortcut is fixed to Ctrl/⌘K to avoid browser conflicts.</p>
        <p className="fineprint">Active profile this session: <strong>{profiles.find((p) => p.id === activeDocId)?.name ?? qaProfile().name}</strong> · {SCENARIOS.length} built-in scenarios · deterministic engine (no external AI).</p>
      </div>
    </section>
  );
}

/* ---------------- Command palette ---------------- */
export interface PaletteItem { id: string; label: string; hint?: string; run: () => void }
export function CommandPalette({ open, onClose, items }: { open: boolean; onClose: () => void; items: PaletteItem[] }) {
  const [q, setQ] = useState(''); const [idx, setIdx] = useState(0); const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 30); }, [open]);
  if (!open) return null;
  const filtered = items.filter((i) => !q.trim() || `${i.label} ${i.hint ?? ''}`.toLowerCase().includes(q.toLowerCase())).slice(0, 14);
  const runAt = (i: number) => { const it = filtered[i]; if (!it) return; onClose(); it.run(); };
  return (
    <div className="palette-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }} role="dialog" aria-modal="true" aria-label="Command palette">
      <div className="palette">
        <input ref={inputRef} value={q} onChange={(e) => { setQ(e.target.value); setIdx(0); }} placeholder="Search scenarios, SOP rows, actions…"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(i + 1, filtered.length - 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
            else if (e.key === 'Enter') { e.preventDefault(); runAt(idx); }
            else if (e.key === 'Escape') onClose();
          }} />
        <div className="palette-list" role="listbox">
          {filtered.map((it, i) => (
            <button key={it.id} type="button" role="option" aria-selected={i === idx} className={i === idx ? 'palette-item sel' : 'palette-item'}
              onMouseEnter={() => setIdx(i)} onClick={() => runAt(i)}>
              <span>{it.label}</span>{it.hint && <small>{it.hint}</small>}
            </button>
          ))}
          {filtered.length === 0 && <p className="panel" style={{ margin: 8 }}>No match. Try a scenario name, row number, or “copy”, “new case”, “theme”.</p>}
        </div>
        <div className="palette-foot">↑↓ navigate · Enter run · Esc close · Alt+1/2/3 copy SA / UDial / Task notes</div>
      </div>
    </div>
  );
}
