import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { searchScenarios } from '../search';
import { SCENARIOS, scenarioById } from '../../data/scenarios';
import { libraryGroupOf } from '../libraryGroups';
import { extractFacts } from '../caseContext';
import { QUICK_SCRIPTS } from '../quickScripts';
import { generateSANotes } from '../notes';
import type { CaseState } from '../types';

const top = (q: string) => searchScenarios(q, SCENARIOS)[0]?.scenario.id;
const topIds = (q: string) => searchScenarios(q, SCENARIOS, 3).map((h) => h.scenario.id);

describe('universal search §6 examples', () => {
  it('all ten example phrases land on the right scenario family', () => {
    expect(['delayed-pickup', 'disputed-pickup']).toContain(top('pickup wala nahi aaya'));
    expect(['existing-complaint-followup', 'pickup-timing']).toContain(top('return approve ho gaya but pickup nahi hua'));
    expect(top('order delivered dikha raha hai mila nahi')).toBe('imd-marked-delivered');
    expect(top('tag loop galat hai')).toBe('tag-loop-wrong');
    expect(top('wrong product received')).toBe('wrong-product-received');
    expect(top('existing complaint 48 hours')).toBe('existing-complaint-followup');
    expect(['senior-agent-request', 'grievance-officer']).toContain(top('customer senior se baat karna chahta hai'));
    expect(top('seller se connect karna hai')).toBe('seller-contact');
    expect(top('exchange cancelled')).toBe('exchange-cancelled');
    expect(top('refund nahi aaya')).toBe('refund-pending');
  });
  it('negation: came but did not collect is NOT physical pickup', () => {
    const ids = topIds('Pickup executive came but did not collect product');
    expect(ids).not.toContain('physically-picked-status');
    expect(ids[0]).toMatch(/delayed-pickup|disputed-pickup/);
    expect(extractFacts('executive came but did not collect the product').physicallyCollected).toBe('no');
  });
  it('refund mentioned but pickup completion wanted is NOT refund transfer', () => {
    const ids = topIds('Customer mentioned refund but wants pickup completed, pickup not done yet');
    expect(ids[0]).not.toBe('refund-pending');
    expect(ids).toContain('delayed-pickup');
  });
});

describe('library grouping (§9)', () => {
  const g = (id: string) => libraryGroupOf(scenarioById(id)!);
  it('groups by customer concern', () => {
    expect(g('otp-authentication')).toBe('Account & authentication');
    expect(g('roh-tag-loop-missing')).toBe('Return on Hold');
    expect(g('wrong-product-received')).toBe('Wrong, used or damaged product');
    expect(g('existing-complaint-followup')).toBe('Existing complaint follow-up');
    expect(g('order-cancellation')).toBe('Cancellation & modification');
    expect(g('convenience-fee-dispute')).toBe('Offers & charges');
    expect(g('delivery-delayed')).toBe('Delivery transfers');
    expect(g('exchange-cancelled')).toBe('Exchange transfers');
    expect(g('refund-pending')).toBe('Refund transfers');
    expect(g('senior-agent-request')).toBe('Escalation & special situations');
  });
});

describe('QA Coaching removal (§2)', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  const studio = readFileSync('src/components/studio.tsx', 'utf8');
  it('no QA Coach/Trainer nav, views or routes remain', () => {
    expect(app).not.toContain("label: 'QA Coach'");
    expect(app).not.toContain('>QA Coach<');
    expect(app).not.toContain('QaView');
    expect(app).not.toContain('Trainer Mode');
    expect(studio).not.toContain('QaView');
    expect(studio).not.toContain('TrainerView');
  });
  it('obsolete routes redirect appropriately', () => {
    expect(app).toContain("h === 'qa'");
    expect(app).toContain("'scripts'");
    expect(app).toContain("h === 'trainer'");
  });
  it('operational safety checks survive removal (OTP in scenario docs + quick scripts)', () => {
    const otp = QUICK_SCRIPTS.find((s) => s.id === 'pickup-otp')!;
    expect(otp.mandatory).toBe(true);
    expect(otp.when).toMatch(/3PL/);
    expect(otp.when).toMatch(/ML\/FKL\/Ekart/);
  });
  it('SA notes invariant still holds after audit changes', () => {
    const s = scenarioById('convenience-fee-dispute')!;
    const c: CaseState = { scenarioId: s.id, concern: 'free shipping par charge laga', vocText: '', emotion: 'Concerned', conditions: {}, completedActions: [], tatCommunicatedText: '', logisticsPartner: '', language: 'en', productContext: '', manualNotes: {}, showTaskPreview: false };
    expect(generateSANotes(c, s).split('\n')).toHaveLength(4);
  });
});

describe('local date formatting (IST-safe)', () => {
  it('formatLocalDate does not shift to previous UTC day', async () => {
    const { formatLocalDate } = await import('../dt0002');
    expect(formatLocalDate(new Date(2026, 11, 1, 0, 30))).toBe('2026-12-01');
    expect(formatLocalDate(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});
