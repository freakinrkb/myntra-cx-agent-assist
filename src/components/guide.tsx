import { useEffect, useRef, useState } from 'react';
import { GUIDE_STEPS } from '../lib/guideSteps';

/**
 * First-visit getting-started tour. Auto-opens once (localStorage `cx-guide-seen`),
 * replayable anytime. Purely presentational — dismissing it never affects case state.
 */
export function GuideModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [idx, setIdx] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isLast = idx === GUIDE_STEPS.length - 1;
  const step = GUIDE_STEPS[idx];

  // Remounted by App (key) each time it opens, so idx always starts at the welcome step.
  useEffect(() => { headingRef.current?.focus(); }, [idx, open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); if (isLast && e.key === 'Enter') onClose(); else setIdx((i) => Math.min(i + 1, GUIDE_STEPS.length - 1)); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, isLast]);

  if (!open) return null;
  return (
    <div className="palette-backdrop guide-backdrop" role="dialog" aria-modal="true" aria-labelledby="guide-title" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="guide-card">
        <div className="guide-progress" role="progressbar" aria-valuenow={idx + 1} aria-valuemin={1} aria-valuemax={GUIDE_STEPS.length} aria-label={`Guide step ${idx + 1} of ${GUIDE_STEPS.length}`}>
          {GUIDE_STEPS.map((s, i) => <span key={s.id} className={i <= idx ? 'guide-seg on' : 'guide-seg'} />)}
        </div>
        <p className="eyebrow">{step.kicker} · {idx + 1} of {GUIDE_STEPS.length}</p>
        <h2 id="guide-title" ref={headingRef} tabIndex={-1}>{step.title}</h2>
        {step.body.map((p, i) => <p key={i} className="guide-body">{p}</p>)}
        {step.tip && <p className="guide-tip"><strong>Tip:</strong> {step.tip}</p>}
        <div className="guide-dots" aria-hidden>
          {GUIDE_STEPS.map((s, i) => <button key={s.id} type="button" className={i === idx ? 'guide-dot on' : 'guide-dot'} aria-label={`Go to step ${i + 1}: ${s.title}`} onClick={() => setIdx(i)} />)}
        </div>
        <div className="guide-actions">
          <button type="button" className="copy-btn ghost" onClick={onClose}>Skip guide</button>
          <span className="guide-spacer" />
          <button type="button" className="copy-btn" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>← Back</button>
          {isLast
            ? <button type="button" className="primary-btn guide-done" onClick={onClose}>Done — start handling calls ✓</button>
            : <button type="button" className="primary-btn guide-done" onClick={() => setIdx(idx + 1)}>Next →</button>}
        </div>
        <p className="fineprint">Keyboard: → next · ← back · Esc close. This guide only shows once per browser — reopen it anytime from “Guide” in the sidebar.</p>
      </div>
    </div>
  );
}
