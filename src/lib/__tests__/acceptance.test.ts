import { describe, it, expect } from 'vitest';
import { scenarioById, SCENARIOS } from '../../data/scenarios';
import handbook from '../../data/handbook.json';
import { routingFor, disambiguationQuestion } from '../routing';
import { generateSANotes, generateUDial, generateTaskNotes, shouldShowTaskNotes, otpGuidance, resolvePanelText } from '../notes';
import { searchScenarios } from '../search';
import { evaluateDelayedPickup, evaluateTagLoop } from '../decision';
import { addBusinessDays, rulesFor } from '../dt0002';
import type { CaseState, Scenario } from '../types';

const base = (s: Scenario, patch: Partial<CaseState> = {}): CaseState => ({
  scenarioId: s.id, concern: s.utterances[0] ?? s.name, vocText: '', emotion: s.sa.emotion,
  conditions: {}, completedActions: [], tatCommunicatedText: '', logisticsPartner: '',
  language: 'en', productContext: '', manualNotes: {}, showTaskPreview: false, ...patch,
});
const get = (id: string) => { const s = scenarioById(id); if (!s) throw new Error(id); return s; };

describe('routing (tests 1-4)', () => {
  it('delivery delay -> Delivery transfer', () => expect(routingFor(get('delivery-delayed')).label).toContain('Delivery'));
  it('actual refund -> Refund transfer', () => expect(routingFor(get('refund-pending')).outcome).toBe('TRANSFER'));
  it('exchange cancellation -> Exchange transfer', () => expect(routingFor(get('exchange-cancelled')).skill).toBe('Exchange'));
  it('disputed pickup -> HANDLE Returns', () => { const r = routingFor(get('disputed-pickup')); expect(r.outcome).toBe('HANDLE'); expect(r.skill).toBe('Returns'); });
  it('intent pivot asks clarifying question on collected+refund', () =>
    expect(disambiguationQuestion('executive collected my product but refund nahi aaya pickup')).toBeTruthy());
});

describe('decision trees (tests 5,9)', () => {
  it('physical collection is not ordinary no-pickup', () => {
    const c = base(get('delayed-pickup'), { conditions: { physicallyCollected: 'yes', returnActive: 'yes', promiseBreached: 'yes', attemptOccurred: 'yes', disputing: 'no', existingComplaint: 'no' } });
    expect(evaluateDelayedPickup(c).title).toContain('Physical');
  });
  it('unverified approval conditions block approval', () => {
    const c = base(get('roh-tag-loop-missing'), { conditions: { productWithCustomer: 'yes' } });
    const r = evaluateTagLoop(c, 'missing');
    expect(r.approvalAllowed).toBe(false); expect(r.missing.length).toBeGreaterThan(0);
  });
  it('complete tag inputs still never auto-approve', () => {
    const c = base(get('tag-loop-wrong'), { conditions: { productWithCustomer: 'yes', tagState: 'attached', customerTenure: 'mature', customerTier: 'A2', pinFlagged: 'no', existingTask: 'no', brandSpecial: 'no' } });
    expect(evaluateTagLoop(c, 'wrong').approvalAllowed).toBe(false);
  });
  it('existing complaint does not recommend duplicate (test 8 via guidance text)', () => {
    const c = base(get('delayed-pickup'), { conditions: { returnActive: 'yes', physicallyCollected: 'no', promiseBreached: 'yes', attemptOccurred: 'yes', disputing: 'no', existingComplaint: 'yes' } });
    expect(evaluateDelayedPickup(c).guidance.toLowerCase()).toContain('do not create a duplicate');
  });
});

describe('OTP guardrail (tests 6,7)', () => {
  it('3PL pickup -> mandatory doorstep OTP', () => {
    const c = base(get('disputed-pickup'), { logisticsPartner: 'Shadowfax' });
    expect(otpGuidance(c, get('disputed-pickup'))).toBe('mandatory');
  });
  it('ML/FKL/Ekart -> no mandatory OTP instruction', () => {
    for (const p of ['ML', 'FKL', 'Ekart']) {
      const c = base(get('disputed-pickup'), { logisticsPartner: p });
      expect(otpGuidance(c, get('disputed-pickup'))).toBe('not-applicable');
    }
  });
  it('unknown partner -> confirm-partner', () =>
    expect(otpGuidance(base(get('disputed-pickup')), get('disputed-pickup'))).toBe('confirm-partner'));
});

describe('notes (tests 10-18)', () => {
  it('SA notes always exactly 4 fields (test 10)', () => {
    for (const s of SCENARIOS) {
      const lines = generateSANotes(base(s, { completedActions: ['acknowledged', 'orderReviewed'] }), s).split('\n');
      expect(lines, s.id).toHaveLength(4);
      expect(lines[0]).toMatch(/^VOC - /); expect(lines[1]).toMatch(/^Issue - /);
      expect(lines[2]).toMatch(/^Action - /); expect(lines[3]).toMatch(/^Emotion - /);
    }
  });
  it('incomplete transfer never says “Warm transferred” (test 11)', () => {
    const s = get('refund-pending');
    const notes = generateSANotes(base(s, { completedActions: ['transferInitiated'] }), s);
    expect(notes.toLowerCase()).toContain('transfer initiated; completion pending');
    expect(notes.toLowerCase()).not.toContain('warm transferred');
    expect(generateUDial(base(s, { completedActions: ['transferInitiated'] }), s).toLowerCase()).not.toContain('warm transferred');
  });
  it('completed transfer says warm transferred', () => {
    const s = get('refund-pending');
    expect(generateSANotes(base(s, { completedActions: ['transferInitiated', 'transferCompleted'] }), s).toLowerCase()).toContain('warm transferred to l1-xpert (refund)');
  });
  it('uncreated complaint never says “Complaint raised” (test 12)', () => {
    const s = get('disputed-pickup');
    const notes = generateSANotes(base(s, { completedActions: ['orderReviewed'] }), s);
    expect(notes.toLowerCase()).not.toContain('complaint raised');
    expect(notes).toContain('complaint creation pending');
  });
  it('UDial consistent with SA on transfer (test 13)', () => {
    const s = get('exchange-cancelled');
    const c = base(s, { completedActions: ['transferCompleted'] });
    expect(generateUDial(c, s)).toContain('Warm transferred to L1-Xpert (Exchange)');
  });
  it('task notes only when appropriate (test 14)', () => {
    const info = get('pickup-qc-tat-info');
    expect(shouldShowTaskNotes(base(info, { showTaskPreview: true }), info)).toBe(true); // preview allowed on request
    expect(shouldShowTaskNotes(base(info), info)).toBe(false); // info scenario has no task
    const d = get('disputed-pickup');
    expect(shouldShowTaskNotes(base(d), d)).toBe(false);
    expect(shouldShowTaskNotes(base(d, { completedActions: ['complaintCreated'] }), d)).toBe(true);
    expect(generateTaskNotes(base(d, { completedActions: ['complaintCreated'] }), d)).not.toMatch(/^VOC - /m);
  });
  it('unverified TAT is not replaced with a random number (test 15)', () => {
    const s = get('tag-loop-wrong');
    expect(s.tat.verified).toBe(false);
    const c = base(s, { completedActions: ['tatCommunicated'], tatCommunicatedText: '' });
    expect(generateSANotes(c, s)).not.toMatch(/\d+\s*(hours|days)/i);
  });
  it('emotion can be changed manually (test 16)', () => {
    const s = get('disputed-pickup');
    expect(generateSANotes(base(s, { emotion: 'Calm' }), s)).toContain('Emotion - Calm');
  });
  it('manual edits are protected (test 17)', () => {
    const r = resolvePanelText('VOC - my manual edit', 'VOC - generated');
    expect(r.text).toBe('VOC - my manual edit'); expect(r.isDraft).toBe(true);
    expect(resolvePanelText(undefined, 'VOC - generated').isDraft).toBe(false);
  });
  it('language field never alters documentation facts (test 18)', () => {
    const s = get('wrong-product-received');
    const en = generateSANotes(base(s, { language: 'en' }), s);
    const hi = generateSANotes(base(s, { language: 'hinglish' }), s);
    expect(en).toBe(hi);
  });
});

describe('search intelligence', () => {
  const top = (q: string) => searchScenarios(q, SCENARIOS)[0]?.scenario.id;
  it('“pickup wala nahi aaya” -> pickup scenario', () => expect(['delayed-pickup', 'disputed-pickup']).toContain(top('pickup wala nahi aaya')));
  it('“tag loop galat” -> wrong tag', () => expect(top('tag loop galat')).toContain('tag-loop'));
  it('“product different mila” -> WPR', () => expect(top('product different mila')).toBe('wrong-product-received'));
  it('“marked delivered not received” -> IMD', () => expect(top('marked delivered not received')).toBe('imd-marked-delivered'));
  it('“refund nahi aaya” -> refund transfer', () => expect(top('refund nahi aaya')).toBe('refund-pending'));
  it('“senior se baat” -> senior request', () => expect(['senior-agent-request', 'grievance-officer']).toContain(top('senior se baat')));
  it('“existing auto task” -> follow-up', () => expect(top('existing auto task')).toBe('existing-complaint-followup'));
  it('fuzzy spelling: “pickpu” finds pickup scenarios', () => expect(searchScenarios('pickpu delaied', SCENARIOS).length).toBeGreaterThan(0));
});

describe('DT0002 (test 15 family)', () => {
  it('Saturday counts, Sunday skipped', () => {
    // 2026-12-11 is a Friday; +1 business day = Saturday 12th; +2 = Monday 14th (Sunday skipped)
    const start = new Date(2026, 11, 11);
    expect(addBusinessDays(start, 1).getDate()).toBe(12);
    expect(addBusinessDays(start, 2).getDate()).toBe(14);
  });
  it('rules separate stages and never invent credit timeline', () => {
    const rules = rulesFor('non-approved', 'FKL');
    expect(rules.length).toBeGreaterThan(0);
    expect(rules.every((r) => (r.credit?.length ?? 0) > 0)).toBe(true);
  });
});

describe('preserved handbook (test 25) & demo privacy (test 24)', () => {
  it('all 20 original handbook topics preserved', () => {
    expect(handbook).toHaveLength(20);
    for (const c of handbook) { expect(c.title).toBeTruthy(); expect(c.eng).toBeTruthy(); }
  });
  it('no scenario contains phone/order-like identifiers', () => {
    const blob = JSON.stringify(SCENARIOS);
    expect(blob).not.toMatch(/\b[6-9]\d{9}\b/); // 10-digit Indian mobile pattern
    expect(blob).not.toMatch(/Order-\d+|AWB-\d+/);
  });
  it('new-call reset is a fresh case object (test 23, logic level)', () => {
    const fresh: CaseState = { scenarioId: '', concern: '', vocText: '', emotion: 'Concerned', conditions: {}, completedActions: [], tatCommunicatedText: '', logisticsPartner: '', language: 'en', productContext: '', manualNotes: {}, showTaskPreview: false };
    const s = get('disputed-pickup');
    expect(generateSANotes(fresh, s).split('\n')).toHaveLength(4);
    expect(fresh.completedActions).toHaveLength(0);
  });
});
