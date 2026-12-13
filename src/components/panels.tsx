import { useState } from 'react';
import type { CaseState, Scenario, Tagging } from '../lib/types';
import { generateSANotes, generateTaskNotes, generateUDial, qaWarningsFor, resolvePanelText, shouldShowTaskNotes, PICKUP_OTP_EN, PICKUP_OTP_HINGLISH, otpGuidance } from '../lib/notes';

import { copyText } from '../lib/copy';

export function CopyBtn({ text, label = 'Copy', small, onCopied }: { text: string; label?: string; small?: boolean; onCopied?: (m: string) => void }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={`copy-btn${small ? ' small' : ''}`} aria-label={label}
      onClick={async () => { const ok = await copyText(text); setDone(ok); onCopied?.(ok ? 'Copied to clipboard. Not submitted anywhere — paste it in SA/UDial yourself.' : 'Copy failed — select the text and copy manually.'); setTimeout(() => setDone(false), 1400); }}>
      {done ? 'Copied ✓' : label}
    </button>
  );
}

export function VerificationBadge({ v }: { v: Scenario['verification'] }) {
  return <span className={`badge v-${v.replace(/\s/g, '-').toLowerCase()}`}>{v}</span>;
}

export function TaggingBlock({ title, tag, onCopied }: { title: string; tag?: Tagging; onCopied?: (m: string) => void }) {
  if (!tag) return (
    <section className="panel" aria-label={title}><h4>{title}</h4>
    <p className="muted">Verify in current AA — no tagging in supplied source for this branch.</p></section>
  );
  const rows: [string, string | undefined][] = [
    ['L1', tag.l1], ['L2', tag.l2], ['L3', tag.l3], ['SA Level', tag.saLevel],
    ['Selector', tag.selector], ['Queue', tag.queue], ['Status', tag.status],
  ];
  const full = ([tag.l1, tag.l2, tag.l3].filter(Boolean).join(' → ') || tag.note || '');
  return (
    <section className="panel" aria-label={title}>
      <div className="panel-head"><h4>{title}</h4>
        {full && <CopyBtn text={full} label="Copy Full Tag" small onCopied={onCopied} />}</div>
      <dl className="tag-rows">
        {rows.filter(([, v]) => v).map(([k, v]) => (
          <div key={k} className="tag-row"><dt>{k}</dt><dd className="mono">{v}</dd>
            <CopyBtn text={v ?? ''} label="Copy" small onCopied={onCopied} /></div>
        ))}
      </dl>
      {tag.note && <p className="note">{tag.note}</p>}{}
      {!tag.l1 && !tag.note && <p className="muted">Verify in current AA.</p>}
    </section>
  );
}

type Variant = 'standard' | 'short' | 'irate' | 'followup' | 'transfer';
export function ScriptPanel({ s, lang, setLang, onCopied }: { s: Scenario; lang: 'en' | 'hinglish'; setLang: (l: 'en' | 'hinglish') => void; onCopied?: (m: string) => void }) {
  const [variant, setVariant] = useState<Variant>('standard');
  const sc = s.scripts;
  const variants: { id: Variant; label: string; en?: string; hi?: string }[] = [
    { id: 'standard', label: 'Standard', en: sc.en, hi: sc.hinglish },
    ...(sc.shortEn ? [{ id: 'short' as Variant, label: 'Short', en: sc.shortEn, hi: sc.shortEn }] : []),
    ...(sc.irateEn ? [{ id: 'irate' as Variant, label: 'Irate customer', en: sc.irateEn, hi: sc.irateHinglish }] : []),
    ...(sc.followupEn ? [{ id: 'followup' as Variant, label: 'Follow-up', en: sc.followupEn, hi: sc.followupHinglish }] : []),
    ...(sc.transferEn ? [{ id: 'transfer' as Variant, label: 'Transfer', en: sc.transferEn, hi: sc.transferHinglish }] : []),
  ];
  const cur = variants.find((v) => v.id === variant) ?? variants[0];
  const text = lang === 'en' ? cur.en ?? sc.en : cur.hi ?? sc.hinglish;
  return (
    <section className="panel script-panel" aria-label="Customer script">
      <div className="panel-head"><h4>Customer script</h4>
        <div className="seg" role="tablist" aria-label="Script language">
          <button type="button" className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>English</button>
          <button type="button" className={lang === 'hinglish' ? 'on' : ''} onClick={() => setLang('hinglish')}>Hinglish</button>
        </div></div>
      {variants.length > 1 && (
        <div className="seg wrap-seg" role="tablist" aria-label="Script variant">
          {variants.map((v) => <button type="button" key={v.id} className={variant === v.id ? 'on' : ''} onClick={() => setVariant(v.id)}>{v.label}</button>)}
        </div>)}
      <p className="script-text" lang={lang === 'hinglish' ? 'hi-Latn' : 'en'}>{text}</p>
      <div className="row-end"><CopyBtn text={text} label="Copy script" onCopied={onCopied} /></div>
      {s.prohibited.length > 0 && <p className="warn-line">Never promise: {s.prohibited.join(' ')}</p>}
    </section>
  );
}

function NotePanel({ title, generated, manual, onManual, onReset, onCopied, rows }: {
  title: string; generated: string; manual?: string; onManual: (v: string) => void; onReset: () => void; onCopied?: (m: string) => void; rows?: number;
}) {
  const { text, isDraft } = resolvePanelText(manual, generated);
  return (
    <section className="panel note-panel" aria-label={title}>
      <div className="panel-head"><h4>{title}</h4>
        <span className={isDraft ? 'draft-chip draft' : 'draft-chip ready'}>{isDraft ? 'Draft — edited' : 'Ready to copy'}</span></div>
      <label className="sr-only" htmlFor={`note-${title}`}>{title} text</label>
      <textarea id={`note-${title}`} className="note-text mono" rows={rows ?? 4} value={text}
        onChange={(e) => onManual(e.target.value)} spellCheck={false} />
      <div className="row-end gap">
        {isDraft && <button type="button" className="copy-btn small ghost" onClick={onReset}>Reset to generated</button>}
        <CopyBtn text={text} label={`Copy ${title}`} onCopied={onCopied} />
      </div>
      <p className="fineprint">Copying does not submit anything to Smart Assist or UDial.</p>
    </section>
  );
}

export function DocsColumn({ c, s, patch, onCopied }: {
  c: CaseState; s: Scenario; patch: (p: Partial<CaseState>) => void; onCopied?: (m: string) => void;
}) {
  const sa = generateSANotes(c, s);
  const udial = generateUDial(c, s);
  const task = generateTaskNotes(c, s);
  const showTask = shouldShowTaskNotes(c, s);
  const og = otpGuidance(c, s);
  const warnings = qaWarningsFor(c, s);
  const setManual = (key: 'sa' | 'udial' | 'task') => (v: string) => patch({ manualNotes: { ...c.manualNotes, [key]: v } });
  const resetManual = (key: 'sa' | 'udial' | 'task') => () => {
    const m = { ...c.manualNotes }; delete m[key]; patch({ manualNotes: m });
  };
  const copyAll = [sa, '', '--- UDial Remarks ---', udial, ...(showTask ? ['', '--- Task Notes ---', task] : [])].join('\n');
  return (
    <div className="docs-col">
      <ScriptPanel s={s} lang={c.language} setLang={(language) => patch({ language })} onCopied={onCopied} />
      <NotePanel title="SA Notes" generated={sa} manual={c.manualNotes.sa} onManual={setManual('sa')} onReset={resetManual('sa')} onCopied={onCopied} rows={4} />
      <NotePanel title="UDial Remarks" generated={udial} manual={c.manualNotes.udial} onManual={setManual('udial')} onReset={resetManual('udial')} onCopied={onCopied} rows={2} />
      {showTask ? (
        <NotePanel title="Task Notes" generated={task} manual={c.manualNotes.task} onManual={setManual('task')} onReset={resetManual('task')} onCopied={onCopied} rows={5} />
      ) : (
        <section className="panel"><div className="panel-head"><h4>Task Notes</h4>
          <button type="button" className="copy-btn small ghost" onClick={() => patch({ showTaskPreview: true })}>Preview</button></div>
          <p className="muted">No task action selected yet. Task notes appear when a complaint/task action is marked completed (or preview on request).</p></section>
      )}
      <div className="row-end"><CopyBtn text={copyAll} label="Copy All Documentation" onCopied={onCopied} /></div>
      <section className="panel qa-panel" aria-label="QA guardrails">
        <h4>QA guardrails for this case</h4>
        <ul className="qa-list">
          {warnings.map((w, i) => <li key={i}>{w}</li>)}
          {s.pickupRelated && og === 'mandatory' && <li><strong>EN:</strong> “{PICKUP_OTP_EN}”<br /><strong>Hinglish:</strong> “{PICKUP_OTP_HINGLISH}”</li>}
          {s.pickupRelated && og === 'not-applicable' && <li>Verified non-OTP partner ({c.logisticsPartner}): the ML/FKL/Ekart mapping has no mandatory doorstep-OTP instruction.</li>}
          <li>Record only actions actually performed. Distinguish pickup promise, task TAT, investigation update, callback TAT, QC completion, refund initiation and refund credit.</li>
          <li>Never ask for payment OTP, passwords or other secrets.</li>
        </ul>
      </section>
    </div>
  );
}
