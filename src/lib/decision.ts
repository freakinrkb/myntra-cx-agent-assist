import type { CaseState, Scenario } from './types';

export interface BranchResult {
  title: string; guidance: string; approvalAllowed: boolean; missing: string[];
  /** v3: why this branch was selected, and why alternatives were rejected. */
  why?: string[]; rejected?: string[];
}

/** Explanation layer: derives reasons from the actual captured facts (never invented). */
export function explainDecision(c: CaseState, s: Scenario, b: BranchResult): { why: string[]; rejected: string[] } {
  const g = c.conditions; const why: string[] = [...(b.why ?? [])]; const rejected: string[] = [...(b.rejected ?? [])];
  const has = (k: string, v: string) => g[k] === v;
  if (has('physicallyCollected', 'yes')) { why.push('Physical collection confirmed → physical-pickup/status branch is in play.'); rejected.push('Ordinary no-pickup / disputed-pickup branch rejected: a completed handover cannot be a disputed non-visit.'); }
  if (has('physicallyCollected', 'no')) { why.push('Product not physically collected → pickup-side branches remain applicable.'); rejected.push('Refund-pending branch rejected unless the actual intent is a refund claim after collection.'); }
  if (has('existingComplaint', 'yes')) { why.push('Existing complaint/task present → follow-up branch.'); rejected.push('Fresh complaint creation rejected: duplicate risk; update the existing task instead.'); }
  if (g.complaintStatus === 'approved') rejected.push('Treating approval as pickup completion rejected: approval ≠ physical pickup.');
  if (g.complaintStatus === 'declined') rejected.push('Automatic reversal rejected: check reinvestigation eligibility in current AA first.');
  if (s.treeId === 'tag-wrong' && g.productWithCustomer === 'yes') rejected.push('Missing-tag-loop exception-count rule not imported into the wrong-tag branch (prompt §15).');
  if (b.missing.length) why.push(`Blocked from approval: ${b.missing.length} mandatory fact(s) unknown — asking only the most decision-critical questions.`);
  if (!b.approvalAllowed && !b.missing.length) why.push('This tool captures inputs and routes to the live AA branch; it never approves or declines on keyword matching alone.');
  return { why, rejected };
}

const NEED_MORE = 'Additional verification required before approval.';

function answered(c: CaseState, keys: string[]): string[] {
  return keys.filter((k) => !c.conditions[k]);
}

/** Delayed pickup tree (prompt §15). */
export function evaluateDelayedPickup(c: CaseState): BranchResult {
  const k = ['returnActive', 'physicallyCollected', 'promiseBreached', 'attemptOccurred', 'disputing', 'existingComplaint'];
  const missing = answered(c, k);
  const g = c.conditions;
  if (g.physicallyCollected === 'yes') {
    return { title: 'Physical pickup / status discrepancy', approvalAllowed: false, missing,
      guidance: 'Product was physically collected, so this is not an ordinary no-pickup. Check the physical pickup SOP and the actual customer intent (status update vs refund) before deciding ownership. Do not raise a disputed-pickup task for a completed handover.' };
  }
  if (missing.length) return { title: 'Branch not yet determined', approvalAllowed: false, missing, guidance: NEED_MORE };
  if (g.existingComplaint === 'yes')
    return { title: 'Existing complaint follow-up', approvalAllowed: false, missing: [], guidance: 'Update the existing task and communicate its verified TAT. Do not create a duplicate complaint.' };
  if (g.disputing === 'yes' && g.attemptOccurred === 'yes')
    return { title: 'Disputed pickup', approvalAllowed: false, missing: [], guidance: 'Use the disputed pickup branch: incident Return/Exchange → I do not agree with your Pick up attempt → No Pick Up Attempt; task Pick-Up → Disputed pickup → Disputing pick up attempt, where the AA branch applies.' };
  if (g.promiseBreached === 'yes')
    return { title: 'Delayed pickup', approvalAllowed: false, missing: [], guidance: 'Use the delayed pickup branch (AA row 41 topic). Share the applicable promise / task TAT from current AA only.' };
  if (g.returnActive === 'no')
    return { title: 'Return not active', approvalAllowed: false, missing: [], guidance: 'Return is not active. Check return status / hold reason in AA before any pickup action.' };
  return { title: 'Time taken for pickup', approvalAllowed: false, missing: [], guidance: 'Pickup is within promise. Use the informational “time taken for pickup” branch and share the SA promise date.' };
}

const SPECIAL_BRANDS = ['nike', 'birkenstock', 'adidas', 'adidas originals', 'mli'];
export function isSpecialBrand(brand: string | undefined): boolean {
  if (!brand) return false;
  const b = brand.toLowerCase();
  return SPECIAL_BRANDS.some((x) => b.includes(x));
}

/**
 * Tag-loop trees per KB §4.6 (conversation-derived, verify in current AA):
 * - AA 161 missing/damaged/detached: A1 + mature + non-flagged + relevant exceptions <= 3
 *   -> approve under supported branch; otherwise task branch.
 * - AA 163 wrong/unreadable: special brands (Nike/Birkenstock/Adidas/MLI) -> Action A
 *   directly (raise task, no direct approval). Attached: Early/New -> A; Mature A2/A3 -> A;
 *   Mature A1 flagged -> A; Mature A1 non-flagged -> Action B (create/close task, approve
 *   claim/RID as authorised). Detached -> AA 162 / damaged-detached branches, not 163 A/B.
 * The <=3 exception-count rule from 161 must NOT be imported into 163.
 */
export function evaluateTagLoop(c: CaseState, variant: 'missing' | 'wrong'): BranchResult {
  const g = c.conditions;
  const base = ['productWithCustomer', 'tagState', 'customerTenure', 'customerTier', 'pinFlagged', 'existingTask'];
  const k = variant === 'missing' ? [...base, 'prevExceptions'] : [...base, 'brandGroup'];
  const missing = answered(c, k);
  if (g.productWithCustomer === 'no')
    return { title: 'Physical pickup discrepancy', approvalAllowed: false, missing,
      guidance: 'Product is no longer with the customer. Use the picked-up mismatch / physical pickup branch, not the reactive ROH approval branch.' };
  if (g.existingTask === 'yes')
    return { title: 'Existing parent task follow-up', approvalAllowed: false, missing,
      guidance: 'An existing incident/task exists. Follow the existing-task branch; do not create a duplicate approval request.' };
  if (variant === 'wrong' && g.tagState === 'detached')
    return { title: 'Detached tag — not Article 163 Action A/B', approvalAllowed: false, missing,
      guidance: 'Tag is detached. Use AA 162 (detached-not-broken) or the reactive damaged/detached branch per current AA — do not apply 163 Action A/B.' };
  if (missing.length)
    return { title: 'Additional verification required', approvalAllowed: false, missing, guidance: NEED_MORE };

  if (variant === 'missing') {
    const eligible = g.customerTier === 'A1' && g.customerTenure === 'mature' && g.pinFlagged === 'no' && g.prevExceptions === 'le3';
    return eligible
      ? { title: 'AA 161 — approve under supported branch', approvalAllowed: true, missing: [],
          guidance: 'A1, mature, non-flagged PIN and relevant exception count ≤ 3: approve under the supported AA 161 branch (verify recorded SA hold status matches the actual complaint). Incident: Return/Exchange → Why is my return rejected/put on hold? → Tag Loop Missing; task RETURN → Return/Exchange Request → Tag Loop Missing.',
          why: ['AA 161 eligibility inputs all satisfied (A1 + mature + non-flagged + exceptions ≤3).'], rejected: ['Task-only branch rejected: source branch supports approval for this exact input set.'] }
      : { title: 'AA 161 — task branch', approvalAllowed: false, missing: [],
          guidance: 'Inputs do not meet the AA 161 approval set: raise/route the applicable task and communicate its actual TAT. Incident: Return/Exchange → Why is my return rejected/put on hold? → Tag Loop Missing; task RETURN → Return/Exchange Request → Tag Loop Missing. Verify queue/status in current AA.',
          why: ['At least one AA 161 approval input (A1 / mature / non-flagged / exceptions ≤3) is not met.'], rejected: ['Direct approval rejected: approval branch conditions not satisfied.'] };
  }

  // variant === 'wrong' (AA 163)
  const special = isSpecialBrand(g.brandGroup) || g.brandSpecial === 'yes';
  let action: 'A' | 'B';
  if (special) action = 'A';
  else if (g.customerTenure === 'early') action = 'A';
  else if (g.customerTier === 'A2' || g.customerTier === 'A3') action = 'A';
  else if (g.customerTier === 'A1' && g.pinFlagged === 'yes') action = 'A';
  else action = 'B'; // Mature A1 non-flagged, non-special brand
  return action === 'A'
    ? { title: 'AA 163 — Action A (raise task)', approvalAllowed: false, missing: [],
        guidance: `Action ${special ? 'A directly for the listed special brands (Nike/Birkenstock/Adidas/Adidas Originals/MLI)' : 'A for this input set'}: raise the task and communicate its actual TAT — no direct approval. Incident: Return/Exchange → Why is my return rejected/put on hold? → Tag Loop Wrong/Unreadable; task RETURN → Return/Exchange Request → Tag Loop Wrong/Unreadable. Generic-policy branch (if applicable): Return/Exchange → Pickup/Exchange serviceability/policy → Return/Exchange serviceability/policy (Item).`,
        why: ['AA 163 Action A input set (special brand, or Early/New, or Mature A2/A3, or Mature A1 flagged).'],
        rejected: ['Action B approval rejected for Action A inputs.', 'AA 161 exception-count (≤3) rule not imported into AA 163.'] }
    : { title: 'AA 163 — Action B', approvalAllowed: true, missing: [],
        guidance: 'Mature A1, non-flagged PIN, non-special brand: Action B — create and close the task, approve the claim/RID (or create RID then approve) only as authorised in current AA, and communicate pickup/refund DT0002 timelines (stages kept separate). Incident: Return/Exchange → Why is my return rejected/put on hold? → Tag Loop Wrong/Unreadable; task RETURN → Return/Exchange Request → Tag Loop Wrong/Unreadable.',
        why: ['AA 163 Action B input set (Mature A1 non-flagged, non-special brand, tag attached).'],
        rejected: ['Task-only Action A rejected: source Action B branch applies to this exact input set.', 'AA 161 exception-count rule not imported.'] };
}

/** Return cancellation tree (status-driven, from handbook p.14). */
export function evaluateReturnCancellation(c: CaseState): BranchResult {
  const g = c.conditions; const missing = answered(c, ['returnStatus']);
  if (missing.length) return { title: 'Return status needed', approvalAllowed: false, missing, guidance: 'Check the live return status in SA first. ' + NEED_MORE };
  const st = g.returnStatus;
  if (st === 'ofp-not-on-hold') return { title: 'Out for pickup (not on hold)', approvalAllowed: false, missing: [], guidance: 'Do not hand over the product if the courier arrives; ask the customer to decline handover. Then follow the AA cancellation branch.' };
  if (st === 'self-ship-shipped') return { title: 'Self-ship already shipped', approvalAllowed: false, missing: [], guidance: 'A shipped self-ship return cannot be cancelled through this flow. Explain the verified next step from current AA.' };
  if (['rfr', 'queued', 'lpi'].includes(st)) return { title: 'Cancellation attempt branch', approvalAllowed: false, missing: [], guidance: 'Attempt cancellation in SA for this status. If unable, raise the applicable task and share its actual TAT.' };
  return { title: 'On hold / other status', approvalAllowed: false, missing: [], guidance: 'Return is on hold or in another status. Resolve the hold reason in AA before attempting cancellation.' };
}

/** Existing complaint follow-up tree. */
export function evaluateExistingComplaint(c: CaseState): BranchResult {
  const g = c.conditions; const missing = answered(c, ['complaintStatus']);
  if (missing.length) return { title: 'Complaint status needed', approvalAllowed: false, missing, guidance: NEED_MORE };
  const st = g.complaintStatus;
  if (st === 'open' || st === 'pending' || st === 'updated' || st === 'reopened')
    return { title: 'Open complaint — follow up, do not duplicate', approvalAllowed: false, missing: [], guidance: 'Review the existing task, update VOC, and communicate the verified task TAT. Timeline extensions (e.g. additional hours) apply only where the specific follow-up SOP states them — there is no universal extension rule.' };
  if (st === 'approved')
    return { title: 'Claim approved ≠ pickup completed', approvalAllowed: false, missing: [], guidance: 'Approval is not pickup. Check the live pickup status and share the SA promise / applicable pickup timeline separately.' };
  if (st === 'declined')
    return { title: 'Declined — check reinvestigation eligibility', approvalAllowed: false, missing: [], guidance: 'Check current AA for reinvestigation eligibility for this exact parent task. Do not promise a reversal.' };
  if (st === 'auto-awaiting')
    return { title: 'Auto-generated task awaiting decision', approvalAllowed: false, missing: [], guidance: 'Do not manually approve or close an auto-generated task without a supported SOP branch. Update VOC and communicate the verified task TAT.' };
  return { title: 'Resolved / closed', approvalAllowed: false, missing: [], guidance: 'Complaint is resolved/closed. Verify the outcome with the customer; if the concern persists, use the fresh-concern branch per current AA.' };
}

/** Village/PIN: suggestion vs active complaint. */
export function evaluateServiceability(c: CaseState): BranchResult {
  const g = c.conditions; const missing = answered(c, ['intent']);
  if (missing.length) return { title: 'Intent needed', approvalAllowed: false, missing, guidance: NEED_MORE };
  if (g.intent === 'suggestion')
    return { title: 'General feedback (handle)', approvalAllowed: false, missing: [], guidance: 'Actual intent is a service suggestion. Acknowledge as general feedback; this is not an active delivery complaint and does not go to Delivery transfer.' };
  return { title: 'Active delivery complaint (transfer)', approvalAllowed: false, missing: [], guidance: 'Actual intent is resolution of an active delivery issue. Route to the Delivery transfer workflow.' };
}

export function evaluateTree(c: CaseState, s: Scenario): BranchResult | null {
  switch (s.treeId) {
    case 'delayed-pickup': return evaluateDelayedPickup(c);
    case 'tag-missing': return evaluateTagLoop(c, 'missing');
    case 'tag-wrong': return evaluateTagLoop(c, 'wrong');
    case 'return-cancellation': return evaluateReturnCancellation(c);
    case 'existing-complaint': return evaluateExistingComplaint(c);
    case 'serviceability': return evaluateServiceability(c);
    default: return null;
  }
}
