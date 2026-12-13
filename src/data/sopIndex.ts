export interface SopEntry {
  row: string; topic: string; exactTitle?: string; titleVerified: boolean;
  saLevel?: string; lob?: string; aliases: string[]; scenarioIds: string[]; note: string;
}
/**
 * Rebuilt from MYNTRA_AGENT_ASSIST_KNOWLEDGE_BASE.md §5 crosswalk (2026-12-13).
 * Backticked titles in that crosswalk are preserved verbatim as exactTitle;
 * range rows remain topic labels with titleVerified=false. This is NOT the complete
 * ~338-row official index and a row number is NOT an official article ID.
 */
const e = (row: string, topic: string, scenarioIds: string[], extra: Partial<SopEntry> = {}): SopEntry => ({
  row, topic, titleVerified: false, aliases: [], scenarioIds,
  note: 'Exact AA title not retained in supplied crosswalk — search by topic/row in current AA and validate.', ...extra,
});
const x = (row: string, exactTitle: string, scenarioIds: string[], extra: Partial<SopEntry> = {}): SopEntry => ({
  row, topic: exactTitle, exactTitle, titleVerified: true, aliases: [], scenarioIds,
  note: 'Literal title preserved from KB §5 crosswalk (2026-12-13 reconstruction) — verify in current AA before operational use.',
  ...extra,
});

export const SOP_INDEX: SopEntry[] = [
  x('2', 'AA_Delayed Delivery - [L1, L1.5, SM]', ['delivery-delayed'], { saLevel: 'Packet' }),
  e('3–4', 'Delayed delivery HC / Elixir', ['delivery-delayed']),
  e('5–8', 'Delayed packaging; L1 row 8', [], { saLevel: 'Item (8)' }),
  e('9–12', 'Delayed shipping; L1 row 11', ['delivery-delayed'], { saLevel: 'Packet (11)' }),
  e('13', 'Disputing delivery', ['delivery-delayed'], { saLevel: 'Packet' }),
  x('15', 'AA_Scheduled Pick Up Availibility - [L1 (C,E,IB),HC,SM]', ['pickup-timing'], { saLevel: 'Return/Item/Non-Order' }),
  x('16', 'AA_Kotak Myntra Credit Card - General Query', ['gift-card-credit-supercoins'], { saLevel: 'Non-Order/Order/Packet' }),
  e('17', 'Kotak Myntra Credit Card — technical query', ['gift-card-credit-supercoins']),
  x('18', 'AA_Dispute Handling - Bank/Partner/Wallet Offers - Global (All LOBs)', ['bank-offer-coupon', 'refund-transaction-failure']),
  e('19', 'Missing component reinvestigation', ['missing-component-imd'], { saLevel: 'Item' }),
  e('21', 'Incorrectly Marked Delivered L1', ['imd-marked-delivered'], { saLevel: 'Packet' }),
  x('22', 'AA_Re-investigation Incorrectly Marked Delivered', ['imd-marked-delivered', 'existing-complaint-followup'], { saLevel: 'Packet' }),
  e('23', 'Courier extra money', [], { saLevel: 'Packet' }),
  x('24', 'AA_General ICB Queries - Global (All LOBs)', ['icb-general']),
  e('25–27', 'ICB disputes: wrong-size post-pickup; no-pickup approved-return ICB; other ICB disputes', ['icb-general', 'icb-roh-goodwill']),
  x('28', 'AA_Platform charges General query - Global (All LOBs)', ['platform-fee'], { saLevel: 'Order/Non-Order' }),
  x('29', 'AA_Convenience charges Dispute - Global (All LOBs)', ['convenience-fee-dispute'], { saLevel: 'Order/Item/Return' }),
  e('30–32', 'Return fee enquiry / goodwill / dispute', ['platform-fee', 'convenience-fee-dispute']),
  x('33', 'AA_Price Validation - Fluctuation - Global (All LOBs)', ['platform-fee'], { saLevel: 'Item/Non-Order' }),
  e('35', 'Incorrect Return On-Hold L1… + Active RID customer disputing pickup attempt (row mapping ambiguous in retained index — verify original)', ['disputed-pickup', 'roh-tag-loop-missing'], { saLevel: 'Return' }),
  e('36–39', 'Active non-disputing; declined disputing; declined non-disputing; HC pickup branches', ['disputed-pickup'], { saLevel: 'Return' }),
  x('40', 'AA_Time taken for pickup - Global (All LOBs)', ['pickup-timing'], { saLevel: 'Return' }),
  x('41', 'AA_Delayed pickup - Global (All LOBs)', ['delayed-pickup'], { saLevel: 'Return' }),
  e('42', 'Delayed pickup Elixir', ['delayed-pickup']),
  e('43–45', 'Extra/wrong non-Myntra/free item picked; other scenarios; return B picked with/instead of A', ['declined-rid-wrong-item-pickup']),
  x('46', 'AA_Picked Up Refund Pending_Global [EK_E2E/FKL/EK Logistics {Open Box}]', ['physically-picked-status', 'refund-pending'], { saLevel: 'Return' }),
  x('47', 'AA_Picked Up Refund Pending_Global [3PL & Closed Box]', ['physically-picked-status', 'refund-pending'], { saLevel: 'Return' }),
  x('48', 'AA_Picked Up Refund Pending_RID Declined_Global', ['declined-rid-wrong-item-pickup', 'physically-picked-status'], { saLevel: 'Return' }),
  x('49', 'AA_Myntra Account Enable/Disable Notification - [L1 (C,E,IB),HC,SM,L1.5]', ['account-modification']),
  x('50', 'AA_Return Cancellation Request-[L1 (C,E,IB),HC,SM,L1.5]', ['return-cancellation'], { saLevel: 'Return' }),
  e('51–52', 'Critical SDA safety / non-critical SDA feedback', ['delivery-misconduct']),
  e('53–59', 'Agent/WH/seller feedback; content & catalog/PDP/sizing; MRP', ['general-feedback']),
  e('60–61', 'Unable to place order (RTO impact); AA_Unable to place order - Global (All LOBs)', [], { saLevel: 'Non-Order (61)' }),
  x('65', 'AA_Phone Number/Address Change/Size or Color change[Post placing order] Request - Global (All LOBs)', ['account-modification'], { saLevel: 'Order' }),
  x('67', 'AA_Delivery/Payment Options - Global (All LOBs)', ['product-enquiry'], { saLevel: 'Non-Order' }),
  x('68', 'AA_Unable to use coupon - [L1 (C,E,IB),HC,SM,L1.5]', ['bank-offer-coupon'], { saLevel: 'Order/Non-Order' }),
  e('69–70', 'Goodwill coupon; coupon policy awareness', ['bank-offer-coupon']),
  x('71', 'AA_Exchange Only Coupon /Noreturn Coupon policy - Global (All LOBs)', ['bank-offer-coupon'], { saLevel: 'Order/Non-Order' }),
  x('72', 'Exceptional Handling for “No Return coupon or Exchange Only Items”- All LOBs', ['bank-offer-coupon', 'non-returnable-window']),
  e('73–77', 'Gift wrap; EORS/BFF; monthly sale; flower delivery general/post-delivery', ['gift-wrap-missing']),
  e('78', 'Invoice request', ['invoice-request', 'gt-charges-invoice']),
  x('84', 'AA_Myntra App Issue-Unable to place order Cart Payment issue - [L1 (C,E,IB),HC,SM,L1.5]', ['password-reset-login']),
  x('85', 'AA_Myntra App Issue-Unable pay via Myntra Credit/Online - [L1 (C,E,IB),HC,SM,L1.5]', ['gift-card-credit-supercoins']),
  x('86', 'AA_Myntra App Issue-Unable to select the size while creating exchange - [L1 (C,E,IB),HC,SM,L1.5]', ['exchange-cancelled']),
  x('87', 'AA_Myntra App Issue-Return/Exchange/Pick up option is not available - [L1 (C,E,IB),HC,SM,L1.5]', ['return-creation-eligibility']),
  e('88–94', 'App crash/latency/website; feature unavailable; PDP review; device login; MRP mismatch by segment', ['password-reset-login']),
  e('95–99', 'Wrong size branches', ['wrong-size-color']),
  e('100–104', 'Wrong color/pattern; assorted; nonassorted flagged/unflagged', ['wrong-size-color', 'wrong-product-received']),
  e('108–109', 'Reactive/proactive price tag exchange', ['missing-price-tag']),
  x('110', 'AA_Proactive Price tag missing (for return) - (L1(C,E,IB,HC,SM,L1.5)', ['missing-price-tag'], { saLevel: 'Item/Return' }),
  e('111–114', 'Reactive price tag return; ROH flagged A3/A4; flagged A1/A2 excluding seal; magnetic tag', ['missing-price-tag', 'roh-tag-loop-missing']),
  e('115–120', 'Health safety; OBD general/missing/damaged', ['missing-component-imd']),
  e('121–130', 'BPC post-return/post-usage/warranty & variants; brand SOP', ['defective-post-usage']),
  e('131–133', 'Fraudulent transaction; fake job/prize; phishing/Anydesk', []),
  e('135–138', 'Self-ship policy/desk; WH update/receipt/charges', ['pickup-qc-tat-info']),
  x('141', 'AA_Guidelines - Return/Exchange Policy - Global (All LOBs)', ['return-creation-eligibility', 'outside-return-window'], { saLevel: 'Item/Non-Order/Return/Order' }),
  x('142', 'AA_Self-Serve Ret/Exc creation on App/Website - [L1 (C,E,IB),HC,SM,L1.5]', ['return-creation-eligibility'], { saLevel: 'Item' }),
  x('143', 'AA_Ret/Ex creation on SA | Non-Ret/Ex item within R/E window - [L1 (C,E,IB),HC,SM,L1.5]', ['return-creation-eligibility'], { saLevel: 'Item' }),
  e('144–151', 'Outside window (144); pickup address; refund modes; reshipment; QA-failed DC/WH; extra delivered; TWID — see KB §4.4 for AA 144 branch', ['outside-return-window', 'non-returnable-window']),
  e('152', 'Packed to delivered (status not updated)', ['packed-delivered-status'], { saLevel: 'Packet' }),
  e('153', 'Shipped to delivered (trainer example wait — verify)', ['packed-delivered-status']),
  e('154', 'RTO/lost to delivered', ['packed-delivered-status']),
  e('155', 'Cancelled but delivered (Scenario 3 image requirements)', ['packed-delivered-status'], { saLevel: 'Order/Packet' }),
  e('156–160', 'Proactive tag loop damaged/detached, detached unbroken, wrong/unreadable, unable-to-try', ['missing-price-tag']),
  e('161', 'Reactive missing/damaged/detached tag loop — A1 mature non-flagged ≤3 exceptions approval set (KB §4.6)', ['roh-tag-loop-missing'], { saLevel: 'Return' }),
  e('162', 'Detached-not-broken tag loop SOP', ['tag-loop-wrong']),
  e('163', 'Wrong/unreadable tag loop — Action A/B by brand/tenure/tier/flag (KB §4.6)', ['tag-loop-wrong'], { saLevel: 'Return' }),
  e('166–173', 'Exchange tag variants', ['exchange-cancelled']),
  e('174–175', 'Proactive seal tag missing return; parent non-ROH follow-up', ['missing-price-tag', 'existing-complaint-followup'], { saLevel: 'Item/Return' }),
  x('176', 'AA_Parent Task [ROH] Follow-UP SOP - [L1 (C,E,IB),HC,SM,L1.5]', ['existing-complaint-followup']),
  x('177', 'AA_Reinvestigation Task - Follow-UP SOP - [L1 (C,E,IB),HC,SM,L1.5]', ['existing-complaint-followup'], { saLevel: 'Item' }),
  x('179', 'AA_WRONG P.R. [Re-investigation] new_IMVT - [L1 (C,E,IB),HC,SM,L1.5]', ['existing-complaint-followup', 'wrong-product-received'], { saLevel: 'Item' }),
  e('178, 180–189', 'Reinvestigation variants: used/damaged/price-tag/seal/defective/OBD/HC', ['existing-complaint-followup']),
  e('192–196', 'Incorrect initial WPR reason; EOH; guided WPR exchange; UPR/DPR exchange', ['wrong-product-received', 'exchange-cancelled']),
  e('197', 'Customer order cancellation (packet-level rules, KB §4.9)', ['order-cancellation'], { saLevel: 'Packet' }),
  e('199–200', 'Gold coin; fine jewellery (cancellation/policy)', ['outside-return-window']),
  e('201–205', 'Password reset link; failed reset; post-reset; forgot password; don’t-remember email/password', ['password-reset-login'], { saLevel: 'Non-Order' }),
  e('206–211', 'Defective post-usage: BPC/wearables/SAFARI/Nike/other; reorder; awareness', ['defective-post-usage']),
  e('212', 'WPR customer-guided return (Profile > Orders > different product > images)', ['wrong-product-received'], { saLevel: 'Item/Return' }),
  e('213–215', 'WPR invoice interchange; nonreturnable/window/unable-create; SDA images & approved-return ROH', ['wrong-product-received']),
  e('216', 'Auto-task closed resolved', ['existing-complaint-followup']),
  e('217', 'Auto-task awaiting backend decision', ['existing-complaint-followup']),
  e('220', 'UPR/DPR handling (wrong-reason cancel/recreate; agent-created QI branch)', ['upr-dpr']),
  e('238–255', 'Online refund success/bank/wallet/TX-pending/failure/bank-details/source-closed/COD-NEFT/UTR-RRN disputes (Refund skill — transfer reference)', ['refund-transaction-failure', 'refund-pending']),
  e('259–263', 'Myntra Credit refund success/pending/failed branches (transfer reference)', ['refund-transaction-failure']),
  e('272', 'Refund task follow-up (transfer reference)', ['refund-pending']),
  e('305–307', 'NEFT/IMPS pending customer action / processing / failure (transfer reference)', ['refund-transaction-failure']),
  e('319', 'ARN dispute (transfer reference)', ['refund-transaction-failure']),
  e('329–332', 'Approved RID not picked first/second follow-up; non-approved L1; SM', ['existing-complaint-followup', 'pickup-timing']),
];

export function searchSop(q: string): SopEntry[] {
  const t = q.toLowerCase().trim();
  if (!t) return SOP_INDEX;
  return SOP_INDEX.filter((x) =>
    x.row.toLowerCase().includes(t) || x.topic.toLowerCase().includes(t) ||
    (x.exactTitle ?? '').toLowerCase().includes(t) || x.aliases.some((a) => a.includes(t) || t.includes(a)) ||
    x.scenarioIds.some((id) => id.includes(t)));
}
