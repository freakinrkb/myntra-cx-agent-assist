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

/** Tag-loop tree (prompt §15, Article 163 Action A/B — details unverified in supplied source). */
export function evaluateTagLoop(c: CaseState, variant: 'missing' | 'wrong'): BranchResult {
  const k = variant === 'missing'
    ? ['productWithCustomer', 'tagState', 'customerTenure', 'customerTier', 'pinFlagged', 'existingTask', 'brandSpecial']
    : ['productWithCustomer', 'tagState', 'customerTenure', 'customerTier', 'pinFlagged', 'existingTask', 'brandSpecial'];
  const missing = answered(c, k);
  const g = c.conditions;
  if (g.productWithCustomer === 'no')
    return { title: 'Physical pickup discrepancy', approvalAllowed: false, missing,
      guidance: 'Product is no longer with the customer. Use the picked-up mismatch / physical pickup branch, not the reactive ROH approval branch.' };
  if (g.existingTask === 'yes')
    return { title: 'Existing parent task follow-up', approvalAllowed: false, missing,
      guidance: 'An existing incident/task exists. Follow the existing-task branch; do not create a duplicate approval request.' };
  if (missing.length)
    return { title: 'Additional verification required', approvalAllowed: false, missing, guidance: NEED_MORE };
  return {
    title: variant === 'missing' ? 'Missing tag loop — inputs captured for AA branch' : 'Wrong / unreadable tag loop — Article 163 Action A/B inputs captured',
    approvalAllowed: false, missing: [],
    guidance: `All captured inputs are present. Open the current AA article and apply its Action A / Action B branch exactly as written there${
      variant === 'wrong' ? '. Do not import the missing-tag-loop exception-count rule automatically into this branch' : ''}. This tool does not approve the claim.`,
  };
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
