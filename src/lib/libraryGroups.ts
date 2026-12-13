import type { Scenario } from './types';

/* Groups follow actual customer concerns (§9), not technical labels. */
const GROUP_SETS: Record<string, string[]> = {
  'Account & authentication': ['otp-authentication', 'password-reset-login'],
  'Return creation': ['return-creation-eligibility', 'wrong-size-color'],
  'Pickup issues': ['pickup-timing', 'delayed-pickup', 'disputed-pickup', 'physically-picked-status', 'declined-rid-wrong-item-pickup', 'pickup-qc-tat-info'],
  'Return on Hold': ['roh-tag-loop-missing', 'tag-loop-wrong', 'missing-price-tag'],
  'Wrong, used or damaged product': ['wrong-product-received', 'upr-dpr', 'defective-post-usage', 'non-returnable-window'],
  'Existing complaint follow-up': ['existing-complaint-followup'],
  'Cancellation & modification': ['return-cancellation', 'order-cancellation', 'account-modification'],
  'Offers & charges': ['icb-general', 'icb-roh-goodwill', 'bank-offer-coupon', 'gift-card-credit-supercoins', 'convenience-fee-dispute', 'platform-fee', 'gift-wrap-missing', 'gt-charges-invoice', 'invoice-request'],
  'Customer feedback': ['general-feedback', 'seller-contact', 'product-enquiry'],
};
export const LIBRARY_GROUPS = ['All', 'General enquiries', ...Object.keys(GROUP_SETS), 'Delivery transfers', 'Exchange transfers', 'Refund transfers', 'Escalation & special situations'];
export function libraryGroupOf(s: Scenario): string {
  if (s.handling === 'transfer-delivery') return 'Delivery transfers';
  if (s.handling === 'transfer-exchange') return 'Exchange transfers';
  if (s.handling === 'transfer-refund') return 'Refund transfers';
  for (const [g, ids] of Object.entries(GROUP_SETS)) if (ids.includes(s.id)) return g;
  if (s.category === 'Escalation') return 'Escalation & special situations';
  if (s.id === 'grievance-officer' || s.id === 'senior-agent-request' || s.id === 'warm-transfer') return 'Escalation & special situations';
  if (s.id === 'packed-delivered-status') return 'Pickup issues';
  return 'General enquiries';
}

