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
];

export function rulesFor(approved: string, partner: string): TimelineRule[] {
  const p = partner.toLowerCase();
  return TIMELINE_RULES.filter((r) => {
    if (approved && r.approved !== 'both' && r.approved !== approved) return false;
    if (!p) return true;
    return r.label.toLowerCase().includes(p) || r.id.includes(p.replace(/\s/g, '-'));
  });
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
