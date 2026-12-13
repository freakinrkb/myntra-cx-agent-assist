import { describe, it, expect } from 'vitest';
import { applyTurn, undoLastTurn, freshCaseContext, detectLanguage, extractFacts } from '../caseContext';
import { explainDecision, evaluateDelayedPickup } from '../decision';
import { scenarioById } from '../../data/scenarios';
import { generateSANotes } from '../notes';
import type { CaseState } from '../types';

const get = (id: string) => { const s = scenarioById(id); if (!s) throw new Error(id); return s; };
const fresh = (id = 'delayed-pickup'): CaseState => ({ ...(freshCaseContext(id, 'Concerned') as CaseState) });

describe('multi-turn context (tests 1-4)', () => {
  it('retains facts across follow-ups on the same case', () => {
    let c = applyTurn(fresh(), 'Customer return pickup failed repeatedly').state;
    c = applyTurn(c, 'A1 mature').state;
    c = applyTurn(c, 'Non-flagged').state;
    expect(c.conditions.customerTier).toBe('A1');
    expect(c.conditions.customerTenure).toBe('mature');
    expect(c.conditions.pinFlagged).toBe('no');
    expect(c.turns).toHaveLength(3);
  });
  it('isolates a new case — no fact leakage (test 2)', () => {
    let c = applyTurn(fresh(), 'tag loop mismatch, A1').state;
    const next = { ...(freshCaseContext('pickup-timing', 'Calm') as CaseState) };
    expect(next.conditions.customerTier).toBeUndefined();
    expect(next.turns).toHaveLength(0);
    expect(c.conditions.customerTier).toBe('A1'); // original untouched (pure reducer)
  });
  it('correction replaces the collection assumption (test 3)', () => {
    let c = applyTurn(fresh(), 'executive collected my product').state;
    expect(c.conditions.physicallyCollected).toBe('yes');
    const r = applyTurn(c, 'No, it was not physically collected');
    expect(r.kind).toBe('correction');
    expect(r.state.conditions.physicallyCollected).toBe('no');
  });
  it('undo restores the pre-turn snapshot', () => {
    let c = applyTurn(fresh(), 'A1 mature').state;
    c = applyTurn(c, 'Shadowfax').state;
    expect(c.conditions.logisticsPartner).toBe('Shadowfax');
    c = undoLastTurn(c);
    expect(c.conditions.logisticsPartner).toBeUndefined();
    expect(c.conditions.customerTier).toBe('A1');
  });
  it('completed-action phrases tick actions; requests do not (test 15/16 family)', () => {
    const done = applyTurn(fresh(), 'complaint was raised and TAT communicated').state;
    expect(done.completedActions).toContain('complaintCreated');
    expect(done.completedActions).toContain('tatCommunicated');
    const req = applyTurn(fresh(), 'please create a complaint').state;
    expect(req.completedActions).not.toContain('complaintCreated');
  });
  it('intent suggestion: Exchange follow-up routes to exchange (test 5)', () => {
    const r = applyTurn(fresh(), 'Actually this is about Exchange');
    expect(r.suggestedIntent).toBe('exchange-cancelled');
  });
  it('physical collection vs refund suggestion (test 4)', () => {
    const r = applyTurn(fresh(), 'product physically collected, refund not received');
    expect(r.suggestedIntent).toBe('refund-pending');
    expect(r.extracted.physicallyCollected).toBe('yes');
  });
  it('existing-task follow-up marks existing complaint (test 7)', () => {
    const r = applyTurn(fresh(), 'Existing task already created');
    expect(r.state.conditions.existingComplaint).toBe('yes');
  });
  it('language detection + fact extraction helpers', () => {
    expect(detectLanguage('pickup wala nahi aaya')).toBe('hinglish');
    expect(detectLanguage('refund not received')).toBe('en');
    expect(extractFacts('A3 early customer')).toEqual(expect.objectContaining({ customerTier: 'A3', customerTenure: 'early' }));
  });
});

describe('decision explanations (tests 8,9,19)', () => {
  it('explains why physical-pickup branch wins and no-pickup is rejected', () => {
    const s = get('delayed-pickup');
    const c = { ...fresh(), conditions: { physicallyCollected: 'yes', returnActive: 'yes', promiseBreached: 'yes', attemptOccurred: 'yes', disputing: 'no', existingComplaint: 'no' } };
    const b = evaluateDelayedPickup(c);
    const ex = explainDecision(c, s, b);
    expect(ex.why.join(' ')).toMatch(/Physical collection/);
    expect(ex.rejected.join(' ')).toMatch(/disputed/i);
  });
  it('approved claim is not treated as pickup completion (test 8)', () => {
    const s = get('existing-complaint-followup');
    const c = { ...fresh(), conditions: { complaintStatus: 'approved' } };
    const ex = explainDecision(c, s, evaluateDelayedPickup(c));
    expect(ex.rejected.join(' ')).toMatch(/approval ≠/);
  });
  it('unknown eligibility blocks approval (test 19)', () => {
    const s = get('delayed-pickup');
    const b = evaluateDelayedPickup(fresh());
    expect(b.approvalAllowed).toBe(false);
    expect(explainDecision(fresh(), s, b).why.join(' ')).toMatch(/Blocked/);
  });
  it('SA format invariant survives multi-turn state (test 12)', () => {
    const s = get('delayed-pickup');
    let c = applyTurn(fresh(), 'pickup failed repeatedly, A1 mature').state;
    c = applyTurn(c, 'complaint was raised').state;
    expect(generateSANotes(c, s).split('\n')).toHaveLength(4);
  });
});
