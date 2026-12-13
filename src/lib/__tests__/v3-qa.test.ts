import { describe, it, expect } from 'vitest';
import { answerQaQuestion, preResolutionChecklist, QA_TOPICS } from '../qa';
import { scenarioById } from '../../data/scenarios';
import { DEFAULT_PROFILE } from '../routing';
import type { CaseState } from '../types';

const get = (id: string) => { const s = scenarioById(id); if (!s) throw new Error(id); return s; };
const base = (s: ReturnType<typeof get>, patch: Partial<CaseState> = {}): CaseState => ({
  scenarioId: s.id, concern: '', vocText: '', emotion: 'Concerned', conditions: {}, completedActions: [],
  tatCommunicatedText: '', logisticsPartner: '', language: 'en', productContext: '', manualNotes: {}, showTaskPreview: false, ...patch,
});

describe('QA coach (test 18 family + §13 topics)', () => {
  it('covers all 10 training topics', () => {
    expect(QA_TOPICS.map((t) => t.id)).toEqual(expect.arrayContaining(['false-assurance', 'mandatory-probing', 'sop-adherence', 'incorrect-tagging', 'documentation', 'hold-aht', 'empathy', 'escalation', 'ownership', 'otp-disclaimer']));
  });
  it('answers in Hinglish for known topics, admits unknown instead of fabricating', () => {
    const known = answerQaQuestion('false assurance kaise avoid karein?');
    expect(known.topic?.id).toBe('false-assurance');
    expect(known.answer).toMatch(/verified/i);
    const unknown = answerQaQuestion('what is the refund credit date policy for march?');
    expect(unknown.topic).toBeUndefined();
    expect(unknown.answer).toMatch(/verified topic|unverified/i);
  });
  it('checklist flags missing facts + duplicate risk + unverified SOP (tests 7,18,19)', () => {
    const s = get('roh-tag-loop-missing');
    const checks = preResolutionChecklist(base(s), s, DEFAULT_PROFILE);
    const byId = Object.fromEntries(checks.map((c) => [c.id, c]));
    expect(byId.facts.status).toBe('warn');
    expect(byId.duplicate.status).toBe('warn');
    expect(byId['notes-claims'].status).toBe('pass');
  });
  it('checklist fails unsupported approval and false manual claims', () => {
    const s = get('delayed-pickup');
    const c = base(s, { completedActions: ['returnApproved'], manualNotes: { sa: 'VOC - x\nIssue - y\nAction - Warm transferred to L1-Xpert.\nEmotion - z' } });
    const byId = Object.fromEntries(preResolutionChecklist(c, s, DEFAULT_PROFILE).map((x) => [x.id, x]));
    expect(byId.approval.status).toBe('fail');
    expect(byId['notes-claims'].status).toBe('fail');
  });
  it('checklist handles 3PL OTP vs non-OTP (tests 10,11)', () => {
    const s = get('disputed-pickup');
    const otp3pl = preResolutionChecklist(base(s, { logisticsPartner: 'Shadowfax' }), s, DEFAULT_PROFILE).find((c) => c.id === 'otp')!;
    expect(otp3pl.status).toBe('pass'); expect(otp3pl.detail).toMatch(/doorstep/i);
    const otpFk = preResolutionChecklist(base(s, { logisticsPartner: 'FKL' }), s, DEFAULT_PROFILE).find((c) => c.id === 'otp')!;
    expect(otpFk.status).toBe('na');
  });
});
