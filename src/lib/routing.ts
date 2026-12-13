import type { RoutingDecision, RoutingProfile, Scenario } from './types';

export const SBR_TRANSFER = {
  incident: { l1: 'Other', l2: 'I need to talk to a supervisor', l3: 'Resolution pending' },
  campaign: 'TechM_Noida_IB_L1_Xpert',
  transferType: 'WARM_TRANSFER',
} as const;

/** Current profile for this agent: General + Returns only. */
export const DEFAULT_PROFILE: RoutingProfile = { skills: ['General', 'Returns'] };

export function routingFor(s: Scenario, profile: RoutingProfile = DEFAULT_PROFILE): RoutingDecision {
  const skillFor = (cat: string): string =>
    cat === 'Delivery' ? 'Delivery' : cat === 'Exchange' ? 'Exchange' : cat === 'Refund' ? 'Refund' : cat;

  if (s.handling.startsWith('transfer-')) {
    const skill = s.handling.replace('transfer-', '');
    const skillName = skill === 'delivery' ? 'Delivery' : skill === 'exchange' ? 'Exchange' : 'Refund';
    if (profile.skills.includes(skillName)) {
      return { outcome: 'HANDLE', label: `Handle — ${skillName} is in your skill profile`, skill: skillName,
        note: 'Your configured profile includes this skill. Verify current AA before acting.' };
    }
    return {
      outcome: 'TRANSFER',
      label: `Transfer to L1-Xpert (${skillName})`,
      skill: skillName,
      campaign: SBR_TRANSFER.campaign,
      transferType: SBR_TRANSFER.transferType,
      incident: { ...SBR_TRANSFER.incident },
      orderOrNonOrder: s.hasOrder === false ? 'Non-Order' : 'Order',
      note: 'Standard SBR warm transfer. Share authentication, facts checked, actual action and verified TAT. No closing / iSAT pitch after a completed warm transfer.',
    };
  }
  // Handle scenarios: only handle if the mapped skill is in profile; Returns sub-scenarios map to Returns.
  const mapped = s.category === 'Account' || s.category === 'Customer Feedback' || s.category === 'General'
    ? 'General'
    : s.category === 'Escalation' ? 'General'
    : 'Returns';
  if (!profile.skills.includes(mapped) && !profile.skills.includes(s.category)) {
    return { outcome: 'TRANSFER', label: `Transfer — ${mapped} not in your skill profile`, skill: mapped,
      campaign: SBR_TRANSFER.campaign, transferType: SBR_TRANSFER.transferType,
      incident: { ...SBR_TRANSFER.incident }, orderOrNonOrder: s.hasOrder === false ? 'Non-Order' : 'Order',
      note: 'Skill not in configured profile.' };
  }
  void skillFor;
  return { outcome: 'HANDLE', label: `Handle in ${mapped}`, skill: mapped,
    note: 'Handle within General & Returns skill scope. Verify current AA for the live branch.' };
}

/** Intent-first disambiguation. Returns a clarifying question when routing hinges on one fact. */
export function disambiguationQuestion(concern: string): string | null {
  const t = concern.toLowerCase();
  const collected = /(collected|picked up|handover|handed over|collection ho|pickup ho gaya|le gaya|took the)/.test(t);
  const refundMention = /(refund|money back|paisa)/.test(t);
  const pickupMention = /(pickup|pick up|return)/.test(t);
  if (collected && refundMention && pickupMention) return 'Has the executive already physically collected the product?';
  if (/(delivered|delivery)/.test(t) && /(village|gaon|pin|service)/.test(t) && /(suggest|improve|better|hona chahiye|should)/.test(t))
    return 'Is the customer suggesting a service improvement, or reporting an active delivery complaint?';
  return null;
}
