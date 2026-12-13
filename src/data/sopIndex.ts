export interface SopEntry {
  row: string; topic: string; exactTitle?: string; titleVerified: boolean;
  saLevel?: string; lob?: string; aliases: string[]; scenarioIds: string[]; note: string;
}
/**
 * Index rows come ONLY from the master prompt §14 ranges and the deployed handbook.
 * Exact article titles were not supplied for these rows, so `exactTitle` stays unset
 * and `titleVerified` is false. An index row number is NOT an official internal article ID.
 */
const e = (row: string, topic: string, scenarioIds: string[], extra: Partial<SopEntry> = {}): SopEntry => ({
  row, topic, titleVerified: false, aliases: [], scenarioIds,
  note: 'Exact AA title not in supplied source — search by topic/row in current AA and validate.', ...extra,
});

export const SOP_INDEX: SopEntry[] = [
  e('18', 'Bank / Partner / Wallet offer disputes', ['bank-offer-coupon', 'refund-transaction-failure'], { aliases: ['bank offer', 'wallet offer', 'partner offer'] }),
  e('24', 'ICB enquiry/dispute (row 24 of 24–27 range)', ['icb-general'], { aliases: ['icb'] }),
  e('25', 'ICB enquiry/dispute (row 25 of 24–27 range)', ['icb-general', 'icb-roh-goodwill'], { aliases: ['icb'] }),
  e('26', 'ICB enquiry/dispute (row 26 of 24–27 range)', ['icb-general'], { aliases: ['icb'] }),
  e('27', 'ICB enquiry/dispute (row 27 of 24–27 range)', ['icb-roh-goodwill'], { aliases: ['icb'] }),
  e('28–33', 'Platform, convenience, return fee and price enquiries', ['platform-fee', 'gift-card-credit-supercoins'], { aliases: ['platform fee', 'convenience fee', 'return fee'] }),
  e('35–38', 'Disputed / non-disputed pickup branches', ['disputed-pickup'], { aliases: ['disputed pickup', 'ndr'] }),
  e('40', 'Time taken for pickup', ['pickup-timing'], { aliases: ['pickup timing', 'pickup promise'], exactTitle: 'Time taken for Pickup', saLevel: 'Return', note: 'Handbook p.10 uses “Time taken for Pickup” as incident L3; validate as article title in current AA.' }),
  e('41', 'Delayed pickup', ['delayed-pickup'], { aliases: ['delayed pickup', 'pickup late'] }),
  e('43–48', 'Wrong item and physical pickup discrepancies', ['declined-rid-wrong-item-pickup', 'physically-picked-status'], { aliases: ['wrong item pickup', 'physical pickup'] }),
  e('49', 'Account enable / disable', ['account-modification'], { aliases: ['enable disable account'] }),
  e('50', 'Return cancellation', ['return-cancellation'], { aliases: ['cancel return'] }),
  e('65', 'Address, phone, size or color modification', ['account-modification'], { aliases: ['modify address', 'change phone'] }),
  e('67', 'Delivery / Payment Options', ['product-enquiry'], { aliases: ['delivery options', 'payment options'] }),
  e('68–72', 'Coupons and exceptional handling', ['bank-offer-coupon'], { aliases: ['coupon'] }),
  e('73', 'Gift wrap', ['gift-wrap-missing'], { aliases: ['gift wrapping'] }),
  e('78', 'Invoice request', ['invoice-request', 'gt-charges-invoice'], { aliases: ['invoice'] }),
  e('83–91', 'Account and application issues (incl. OTP authentication)', ['otp-authentication', 'password-reset-login'], { aliases: ['account issues', 'login', 'otp'] }),
  e('95–104', 'Wrong size, color and assorted product branches', ['wrong-size-color', 'wrong-product-received'], { aliases: ['wrong size', 'wrong colour'] }),
  e('108–114', 'Price tag and Return-on-Hold branches', ['missing-price-tag', 'roh-tag-loop-missing'], { aliases: ['price tag', 'roh'] }),
  e('141–146', 'Return/exchange policy, creation and related enquiries', ['return-creation-eligibility', 'non-returnable-window'], { aliases: ['return policy', 'create return'] }),
  e('156–174', 'Proactive and reactive tag-related scenarios', ['roh-tag-loop-missing', 'tag-loop-wrong', 'missing-price-tag'], { aliases: ['tag loop', 'tag'] }),
  e('163', 'Tag-loop Article 163 — Action A / Action B branches (per prompt §15)', ['tag-loop-wrong'], { aliases: ['article 163', 'tag loop galat'], note: 'Prompt names Article 163 and Action A/B; full text not supplied. Validate in current AA.' }),
  e('175–184', 'Existing parent task and reinvestigation', ['existing-complaint-followup'], { aliases: ['parent task', 'reinvestigation'] }),
  e('197–205', 'Cancellation and password-related scenarios', ['password-reset-login'], { aliases: ['password', 'cancel'] }),
  e('206–209', 'Defective post-usage cases', ['defective-post-usage', 'upr-dpr'], { aliases: ['defective'] }),
  e('212–217', 'WPR handling and auto-task follow-up', ['wrong-product-received', 'existing-complaint-followup'], { aliases: ['wpr'] }),
  e('220', 'UPR / DPR handling', ['upr-dpr'], { aliases: ['upr', 'dpr'] }),
  e('329–332', 'Approved and non-approved pickup follow-up scenarios', ['existing-complaint-followup', 'pickup-timing'], { aliases: ['approved pickup', 'non-approved pickup'] }),
];

export function searchSop(q: string): SopEntry[] {
  const t = q.toLowerCase().trim();
  if (!t) return SOP_INDEX;
  return SOP_INDEX.filter((x) =>
    x.row.toLowerCase().includes(t) || x.topic.toLowerCase().includes(t) ||
    (x.exactTitle ?? '').toLowerCase().includes(t) || x.aliases.some((a) => a.includes(t) || t.includes(a)));
}
