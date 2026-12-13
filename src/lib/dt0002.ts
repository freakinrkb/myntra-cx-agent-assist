/**
 * DT0002 timeline reference — only rules present in the supplied handbook (p.15, p.10)
 * and the master prompt are encoded. Anything not in those sources is returned as
 * "Verify in current AA" rather than invented.
 */
export interface TimelineRule {
  id: string; label: string; approved: 'approved' | 'non-approved' | 'both';
  pickup?: string; qc?: string; initiation?: string; credit?: string; source: string; verified: boolean;
}

export const TIMELINE_RULES: TimelineRule[] = [
  { id: 'approved-fkl-ekart', label: 'Approved return — FKL / Ekart', approved: 'approved',
    pickup: '3 days from approval', qc: 'No QC for approved returns', initiation: 'Verify in current AA', credit: 'Verify in current AA',
    source: 'Handbook p.10: Approved FKL/Ekart: 3 days from approval.', verified: true },
  { id: 'approved-3pl', label: 'Approved return — listed 3PL', approved: 'approved',
    pickup: '7 days (listed 3PL)', qc: 'No QC for approved returns', initiation: 'Verify in current AA', credit: 'Verify in current AA',
    source: 'Handbook p.10: listed 3PL: 7 days.', verified: true },
  { id: 'nonapproved-fkl-ekart-closed', label: 'Non-approved — FKL / Ekart, closed box', approved: 'non-approved',
    pickup: 'Share the SA promise date', qc: 'QC + refund initiation may take up to 8 business days', initiation: 'Included in the 8-business-day window above (verify split in AA)', credit: 'Verify in current AA',
    source: 'Handbook p.15: FKL/Ekart closed: 8 business days.', verified: true },
  { id: 'nonapproved-deo-open', label: 'Non-approved — DEO, open box', approved: 'non-approved',
    pickup: 'Share the SA promise date', qc: 'Within 48 hours', initiation: 'Verify in current AA', credit: 'Verify in current AA',
    source: 'Handbook p.15: DEO open: within 48h.', verified: true },
  { id: 'nonapproved-ecom-open', label: 'Non-approved — ECom, open box', approved: 'non-approved',
    pickup: 'Share the SA promise date', qc: '48 hours', initiation: 'Verify in current AA', credit: 'Verify in current AA',
    source: 'Handbook p.15: ECom open: 48h.', verified: true },
  { id: 'nonapproved-ecom-closed', label: 'Non-approved — ECom, closed box', approved: 'non-approved',
    pickup: 'Share the SA promise date', qc: 'Up to 7 business days', initiation: 'Verify in current AA', credit: 'Verify in current AA',
    source: 'Handbook p.15: ECom closed: 7 business days.', verified: true },
  { id: 'nonapproved-selfship', label: 'Non-approved — self-ship', approved: 'non-approved',
    pickup: 'Customer ships; timeline runs from WH receipt', qc: '3 business days from WH receipt', initiation: 'Verify in current AA', credit: 'Verify in current AA',
    source: 'Handbook p.15: self-ship: 3 business days from WH receipt.', verified: true },
  { id: 'shadowfax-demo', label: 'Shadowfax closed-box (training demo value)', approved: 'both',
    pickup: 'Verify partner + SA promise', qc: '48h from handover was a training demo figure', initiation: 'Verify in current AA', credit: 'Verify in current AA',
    source: 'Handbook p.12 labels the Shadowfax figure a demo. Verify the live partner rule before quoting.', verified: false },
  // KB §4.12 / Appendix A p.26 partner matrix (conversation-derived — verify live partner code)
  { id: 'nonapproved-ek-fkl-ob', label: 'Non-approved — EK/EK_E2E/Ekart Large/FKL open box', approved: 'non-approved',
    pickup: 'Share the SA promise date', qc: 'QC+WH+initiation: instant after pickup, delay up to 24h', initiation: 'Included above (verify split in AA)', credit: 'See credit timelines below',
    source: 'KB §4.12: EK/EK_E2E/Ekart Large/FKL OB instant after pickup, delay 24h.', verified: false },
  { id: 'nonapproved-delhivery-cb', label: 'Non-approved — Delhivery DE closed box', approved: 'non-approved',
    pickup: 'Share the SA promise date', qc: '8 business days', initiation: 'Verify in current AA', credit: 'See credit timelines below',
    source: 'KB §4.12: Delhivery DE CB 8bd.', verified: false },
  { id: 'nonapproved-deo-e2e-ob', label: 'Non-approved — DEO / DE_E2E open box (incl. volumetric OB)', approved: 'non-approved',
    pickup: 'Share the SA promise date', qc: '48 hours', initiation: 'Verify in current AA', credit: 'See credit timelines below',
    source: 'KB §4.12: DEO OB 48h; DE_E2E OB 48h; volumetric OB 48h.', verified: false },
  { id: 'nonapproved-volumetric-cb', label: 'Non-approved — volumetric closed box', approved: 'non-approved',
    pickup: 'Share the SA promise date', qc: '8 business days', initiation: 'Verify in current AA', credit: 'See credit timelines below',
    source: 'KB §4.12: volumetric CB 8bd.', verified: false },
  { id: 'nonapproved-xpressbees-cb', label: 'Non-approved — Xpressbees closed box', approved: 'non-approved',
    pickup: 'Share the SA promise date', qc: '8 business days', initiation: 'Verify in current AA', credit: 'See credit timelines below',
    source: 'KB §4.12: Xpressbees CB 8bd.', verified: false },
  { id: 'nonapproved-shadowfax-kb', label: 'Non-approved — Shadowfax OB/CB (KB matrix)', approved: 'non-approved',
    pickup: 'Share the SA promise date', qc: '8 business days (OB/CB)', initiation: 'Verify in current AA', credit: 'See credit timelines below',
    source: 'KB §4.12: Shadowfax OB/CB 8bd. Supersedes the older handbook demo figure for this reference — verify live.', verified: false },
  { id: 'nonapproved-bdrvp-cb', label: 'Non-approved — BDRVP/Bluedart OB/CB, Nilkamal CB', approved: 'non-approved',
    pickup: 'Share the SA promise date', qc: '8 business days', initiation: 'Verify in current AA', credit: 'See credit timelines below',
    source: 'KB §4.12: BDRVP/Bluedart OB/CB 8bd; Nilkamal CB 8bd.', verified: false },
];

/**
 * Refund credit after initiation (KB §4.12, initiation day = day 1 reference).
 * Kept strictly separate from QC/initiation durations — never add them into one
 * guaranteed date. Conversation-derived: verify in current AA.
 */
export interface CreditRule { method: string; credit: string; note?: string }
export const CREDIT_RULES: CreditRule[] = [
  { method: 'Card', credit: '5 days' },
  { method: 'Netbanking', credit: '7 days' },
  { method: 'UPI', credit: '1 day', note: 'COD refunds may go to bank via UPI or Myntra Credit as applicable.' },
  { method: 'Myntra Credit / SuperCoins / Gift Card / LP', credit: '2 hours (delay: 2 days)' },
  { method: 'Wallet', credit: '1 day (delay: 2 days)' },
  { method: 'PayLater', credit: '3–5 working days' },
  { method: 'Simpl', credit: 'Instant (delay: 5 days)' },
  { method: 'LazyPay', credit: 'Instant (delay: 5 days)' },
  { method: 'EMI', credit: '7 days' },
  { method: 'NEFT / IMPS', credit: '1 day' },
];
export const CREDIT_CAVEAT =
  'Reference counts from initiation (day 1). Do NOT combine QC duration with bank credit duration into a single guaranteed date — quote each stage separately and use the actual SA promise for the live case. EORS/BFF/event guidelines override standard timelines.';

export function rulesFor(approved: string, partner: string): TimelineRule[] {
  const p = partner.toLowerCase();
  return TIMELINE_RULES.filter((r) => {
    if (approved && r.approved !== 'both' && r.approved !== approved) return false;
    if (!p) return true;
    return r.label.toLowerCase().includes(p) || r.id.includes(p.replace(/\s/g, '-'));
  });
}

/** Local YYYY-MM-DD (toISOString is UTC and shifts the date in IST — never use it for display). */
export function formatLocalDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Business days per source convention: Saturday counts, Sunday and listed holidays do not. */
export function addBusinessDays(start: Date, days: number, holidays: string[] = []): Date {
  const d = new Date(start); let remaining = days;
  const holidaySet = new Set(holidays);
  while (remaining > 0) {
    d.setDate(d.getDate() + 1);
    const iso = d.toISOString().slice(0, 10);
    if (d.getDay() === 0 || holidaySet.has(iso)) continue; // Sunday excluded, Saturday included
    remaining--;
  }
  return d;
}

export const HOLIDAY_LIMITATION =
  'No official public-holiday calendar was supplied with the source material, so holiday exclusion uses only dates you enter. Saturdays count as business days; Sundays do not (handbook p.15 convention). Event-specific guidelines (e.g. EORS/BFF) override these standard timelines where applicable — check current AA.';
