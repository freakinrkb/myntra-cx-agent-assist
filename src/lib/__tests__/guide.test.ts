import { describe, it, expect } from 'vitest';
import { GUIDE_STEPS } from '../guideSteps';

describe('getting-started guide content', () => {
  it('has a complete beginner path: welcome -> concern -> follow-ups -> routing -> probes -> actions -> copy', () => {
    const ids = GUIDE_STEPS.map((s) => s.id);
    expect(ids).toEqual(['welcome', 'concern', 'followups', 'routing', 'probes', 'actions', 'copy']);
    for (const s of GUIDE_STEPS) { expect(s.title).toBeTruthy(); expect(s.body.length).toBeGreaterThanOrEqual(2); }
  });
  it('ids are unique (dots/keyboard navigation safe)', () => {
    expect(new Set(GUIDE_STEPS.map((s) => s.id)).size).toBe(GUIDE_STEPS.length);
  });
  it('teaches privacy, shortcuts and truthful notes', () => {
    const all = GUIDE_STEPS.map((s) => `${s.title} ${s.body.join(' ')} ${s.tip ?? ''}`).join('\n');
    expect(all).toMatch(/Never paste real customer/);
    expect(all).toMatch(/Alt\+1/);
    expect(all).toMatch(/Ctrl\/⌘ K/);
    expect(all).toMatch(/only claim what you ticked|only.*actually/i);
  });
});
