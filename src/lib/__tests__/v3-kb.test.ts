import { describe, it, expect } from 'vitest';
import { evaluateTagLoop, isSpecialBrand } from '../decision';
import { SOP_INDEX } from '../../data/sopIndex';
import { scenarioById, SCENARIOS } from '../../data/scenarios';
import { CREDIT_RULES, TIMELINE_RULES } from '../dt0002';
import { searchScenarios } from '../search';
import { generateSANotes } from '../notes';
import { applyTurn, freshCaseContext } from '../caseContext';
import { searchQuickScripts, QUICK_SCRIPTS } from '../quickScripts';
import type { CaseState } from '../types';

const get = (id: string) => { const s = scenarioById(id); if (!s) throw new Error(id); return s; };
const mkState = (id: string, conditions: Record<string, string>): CaseState => ({ ...(freshCaseContext(id, 'Concerned') as CaseState), conditions });
const tagBase = { productWithCustomer: 'yes', tagState: 'attached', existingTask: 'no' };

describe('KB AA 161 missing tag loop (fixture: flagged PIN -> task, do not approve)', () => {
  it('A1 mature non-flagged <=3 exceptions -> approve branch', () => {
    const r = evaluateTagLoop(mkState('roh-tag-loop-missing', { ...tagBase, tagState: 'missing', customerTenure: 'mature', customerTier: 'A1', pinFlagged: 'no', prevExceptions: 'le3' }), 'missing');
    expect(r.approvalAllowed).toBe(true); expect(r.title).toContain('161');
  });
  it('flagged PIN -> task branch, never approve', () => {
    const r = evaluateTagLoop(mkState('roh-tag-loop-missing', { ...tagBase, tagState: 'missing', customerTenure: 'mature', customerTier: 'A1', pinFlagged: 'yes', prevExceptions: 'le3' }), 'missing');
    expect(r.approvalAllowed).toBe(false); expect(r.title).toContain('task');
  });
  it('missing exception count blocks approval (incomplete eligibility)', () => {
    const r = evaluateTagLoop(mkState('roh-tag-loop-missing', { ...tagBase, tagState: 'missing', customerTenure: 'mature', customerTier: 'A1', pinFlagged: 'no' }), 'missing');
    expect(r.approvalAllowed).toBe(false); expect(r.missing).toContain('prevExceptions');
  });
});

describe('KB AA 163 wrong tag loop Action A/B', () => {
  const b = (over: Record<string, string>) => evaluateTagLoop(mkState('tag-loop-wrong', { ...tagBase, ...over }), 'wrong');
  it('special brands -> Action A directly, no approval', () => {
    const r = b({ customerTenure: 'mature', customerTier: 'A1', pinFlagged: 'no', brandGroup: 'Nike' });
    expect(r.title).toContain('Action A'); expect(r.approvalAllowed).toBe(false);
    expect(isSpecialBrand('Adidas Originals')).toBe(true);
  });
  it('Early/New -> A; Mature A2 -> A; Mature A1 flagged -> A', () => {
    expect(b({ customerTenure: 'early', customerTier: 'A1', pinFlagged: 'no', brandGroup: 'Other' }).title).toContain('Action A');
    expect(b({ customerTenure: 'mature', customerTier: 'A2', pinFlagged: 'no', brandGroup: 'Other' }).title).toContain('Action A');
    expect(b({ customerTenure: 'mature', customerTier: 'A1', pinFlagged: 'yes', brandGroup: 'Other' }).title).toContain('Action A');
  });
  it('Mature A1 non-flagged other brand -> Action B (approve as authorised)', () => {
    const r = b({ customerTenure: 'mature', customerTier: 'A1', pinFlagged: 'no', brandGroup: 'Other' });
    expect(r.title).toContain('Action B'); expect(r.approvalAllowed).toBe(true);
  });
  it('161 exception-count rule is NOT imported into 163', () => {
    const r = b({ customerTenure: 'mature', customerTier: 'A1', pinFlagged: 'no', brandGroup: 'Other', prevExceptions: 'gt3' });
    expect(r.title).toContain('Action B');
  });
  it('detached tag -> not 163 A/B', () => {
    const r = b({ tagState: 'detached', customerTenure: 'mature', customerTier: 'A1', pinFlagged: 'no', brandGroup: 'Other' });
    expect(r.title).toContain('Detached'); expect(r.approvalAllowed).toBe(false);
  });
});

describe('KB SOP index crosswalk', () => {
  it('literal titles preserved, ranges unverified, count expanded', () => {
    const byRow = (row: string) => SOP_INDEX.find((x) => x.row === row);
    expect(byRow('40')?.exactTitle).toBe('AA_Time taken for pickup - Global (All LOBs)');
    expect(byRow('40')?.titleVerified).toBe(true);
    expect(byRow('41')?.exactTitle).toContain('AA_Delayed pickup');
    expect(byRow('144–151')?.titleVerified).toBe(false);
    expect(SOP_INDEX.length).toBeGreaterThanOrEqual(70);
    expect(SOP_INDEX.every((x) => x.row)).toBe(true);
  });
  it('AA41 delayed tags and AA40 title on scenarios', () => {
    expect(get('delayed-pickup').incident?.l3).toBe('Pick Up Delayed');
    expect(get('delayed-pickup').task?.l3).toBe('Delayed more than 3 Business days');
    expect(get('delayed-pickup').aaRefs[0].title).toContain('AA_Delayed pickup');
  });
});

describe('KB fixtures (section 6)', () => {
  const top = (q: string) => searchScenarios(q, SCENARIOS)[0]?.scenario.id;
  it('tag number mismatch -> wrong tag scenario', () => expect(top('tag number mismatch')).toBe('tag-loop-wrong'));
  it('WPR approved but not picked -> existing/pickup follow-up, not fresh WPR', () => expect(['existing-complaint-followup', 'pickup-timing']).toContain(top('WPR approved but pickup not done yet')));
  it('cancelled order delivered -> status discrepancy scenario', () => expect(top('cancelled order delivered ho gaya')).toBe('packed-delivered-status'));
  it('convenience fee dispute -> AA29 scenario', () => expect(top('convenience fee dispute free shipping charge')).toBe('convenience-fee-dispute'));
  it('jogger correction fixture: neither collected replaces wrong-item assumption', () => {
    let c = { ...(freshCaseContext('declined-rid-wrong-item-pickup', 'Frustrated') as CaseState) };
    c = applyTurn(c, 'SDA collected another t-shirt instead of jogger').state;
    const r = applyTurn(c, 'Correction: SDA visited but collected neither item, no pickup happened');
    expect(r.state.conditions.physicallyCollected).toBe('no');
  });
  it('auto-task pending fixture: notes never claim approval (pending backend)', () => {
    const s = get('existing-complaint-followup');
    const c: CaseState = { ...mkState('existing-complaint-followup', { complaintStatus: 'auto-awaiting' }), completedActions: ['incidentChecked'] };
    const notes = generateSANotes(c, s);
    expect(notes).toContain('Existing WPR investigation pending.');
    expect(notes.split('\n')[2].toLowerCase()).not.toContain('approved');
  });
  it('seller script waits for promised date and says feedback WILL be taken', () => {
    const s = get('seller-contact');
    expect(s.scripts.hinglish).toMatch(/\[verified promised date\]/);
    expect(s.scripts.hinglish).toMatch(/feedback liya jayega/);
  });
  it('feedback incident exact tagging', () => {
    expect(get('general-feedback').incident?.l2).toBe('I have feedback for you');
    expect(get('general-feedback').incident?.l3).toBe('Suggestion');
  });
  it('quick scripts cover all 12 call moments incl. mandatory OTP + transfer (v3.0 §13)', () => {
    expect(QUICK_SCRIPTS.map((s) => s.id)).toEqual(expect.arrayContaining(['opening', 'apology', 'empathy', 'hold-request', 'hold-return', 'auth-guidance', 'pickup-otp', 'existing-followup', 'policy-explanation', 'warm-transfer', 'senior-assistance', 'closing']));
    const otpHits = searchQuickScripts('otp');
    expect(otpHits.map((s) => s.id)).toContain('pickup-otp');
    expect(otpHits.find((s) => s.id === 'pickup-otp')?.when).toMatch(/3PL/);
    expect(QUICK_SCRIPTS.every((s) => s.en && s.hinglish)).toBe(true);
  });
});

describe('KB DT0002 credit timelines kept separate', () => {
  it('credit rules present for card/UPI/MC wallet NEFT', () => {
    const byMethod = Object.fromEntries(CREDIT_RULES.map((r) => [r.method, r.credit]));
    expect(byMethod['Card']).toBe('5 days');
    expect(byMethod['UPI']).toBe('1 day');
    expect(byMethod['NEFT / IMPS']).toBe('1 day');
  });
  it('KB partner matrix rows present and caveated unverified', () => {
    const ids = TIMELINE_RULES.map((r) => r.id);
    expect(ids).toContain('nonapproved-ek-fkl-ob');
    expect(ids).toContain('nonapproved-xpressbees-cb');
    expect(TIMELINE_RULES.find((r) => r.id === 'nonapproved-shadowfax-kb')?.verified).toBe(false);
  });
});
