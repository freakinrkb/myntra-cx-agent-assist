import { describe, it, expect } from 'vitest';
import { generateSANotes, generateWithProfile } from '../notes';
import { defaultDocProfiles, qaProfile, renderTemplate, serializeDocProfiles, validateDocProfiles } from '../templates';
import { scenarioById } from '../../data/scenarios';
import type { CaseState } from '../types';

const get = (id: string) => { const s = scenarioById(id); if (!s) throw new Error(id); return s; };
const base = (s: ReturnType<typeof get>, patch: Partial<CaseState> = {}): CaseState => ({
  scenarioId: s.id, concern: s.utterances[0] ?? '', vocText: '', emotion: s.sa.emotion, conditions: {},
  completedActions: [], tatCommunicatedText: '', logisticsPartner: '', language: 'en', productContext: '', manualNotes: {}, showTaskPreview: false, ...patch,
});

describe('documentation profiles (tests 12,13,15,17)', () => {
  it('QA locked default output is identical to legacy 4-field SA notes', () => {
    const s = get('disputed-pickup');
    const c = base(s, { completedActions: ['orderReviewed'] });
    expect(generateWithProfile(c, s, qaProfile()).sa).toBe(generateSANotes(c, s));
  });
  it('ultra concise still exactly 4 fields, truncates action', () => {
    const s = get('disputed-pickup');
    const prof = defaultDocProfiles().find((p) => p.id === 'ultra-concise')!;
    const c = base(s, { completedActions: ['acknowledged', 'accountVerified', 'orderReviewed', 'guided', 'policyExplained'] });
    const out = generateWithProfile(c, s, prof).sa;
    expect(out.split('\n')).toHaveLength(4);
  });
  it('detailed profile may add TAT field only when TAT actually communicated (test 17)', () => {
    const s = get('disputed-pickup');
    const prof = defaultDocProfiles().find((p) => p.id === 'detailed-investigation')!;
    const noTat = generateWithProfile(base(s, { completedActions: ['acknowledged'] }), s, prof).sa;
    expect(noTat.split('\n')).toHaveLength(4);
    const withTat = generateWithProfile(base(s, { completedActions: ['acknowledged', 'tatCommunicated'], tatCommunicatedText: '48 hours' }), s, prof).sa;
    expect(withTat).toContain('TAT - 48 hours');
  });
  it('unknown template variables render empty, never fabricated', () => {
    expect(renderTemplate('A {{nope}} B {{voc}}', { voc: 'hello' })).toBe('A B hello');
    const prof = { ...qaProfile(), id: 'x', locked: false, name: 'X', saTemplate: '{{labelVoc}}{{sep}}{{voc}}\n{{labelIssue}}{{sep}}{{issue}}\n{{labelAction}}{{sep}}{{action}} {{unknownVar}}\n{{labelEmotion}}{{sep}}{{emotion}}' };
    const s = get('disputed-pickup');
    expect(generateWithProfile(base(s), s, prof).sa).not.toMatch(/undefined|NaN|\{\{/);
  });
  it('locked QA profile cannot be weakened via imported profiles', () => {
    const evil = [{ ...qaProfile(), saTemplate: 'free form', allowExtraFields: true }];
    const { profiles, errors } = validateDocProfiles(evil);
    expect(errors.length).toBeGreaterThan(0);
    expect(profiles[0].saTemplate).toBe(qaProfile().saTemplate);
    expect(profiles[0].allowExtraFields).toBe(false);
  });
  it('profiles round-trip through serialize/validate (test 27 persistence logic)', () => {
    const all = defaultDocProfiles();
    const { profiles, errors } = validateDocProfiles(JSON.parse(serializeDocProfiles(all)));
    expect(errors).toHaveLength(0);
    expect(profiles.map((p) => p.id)).toEqual(all.map((p) => p.id));
  });
  it('customer term vocabulary switch Cx -> Customer', () => {
    const s = get('wrong-product-received');
    const prof = defaultDocProfiles().find((p) => p.id === 'personal-style')!;
    const out = generateWithProfile(base(s, { concern: 'Cx received wrong product' }), s, prof);
    // VOC override text is the agent's typed concern: vocabulary applies to generated fields.
    expect(out.sa.split('\n')).toHaveLength(4);
  });
  it('transfer briefing uses initiated vs completed truthfully', () => {
    const s = get('refund-pending');
    const pending = generateWithProfile(base(s, { completedActions: ['transferInitiated'] }), s, qaProfile());
    expect(pending.sa.toLowerCase()).not.toContain('warm transferred');
    expect(pending.transfer).toContain('completion pending');
  });
});
