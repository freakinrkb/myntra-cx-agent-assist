import type { ActionId, CaseState, Scenario } from './types';
import { applyVocabulary, qaProfile, renderTemplate, type DocProfile, type VarBag } from './templates';

export const ACTION_LABELS: Record<ActionId, string> = {
  acknowledged: 'Concern acknowledged',
  accountVerified: 'Account verified',
  orderReviewed: 'Order details reviewed',
  incidentChecked: 'Existing incident checked',
  taskUpdated: 'Existing task updated',
  guided: 'Customer guided',
  policyExplained: 'Policy explained',
  complaintCreated: 'Complaint created',
  returnCreated: 'Return request created',
  returnApproved: 'Return approved',
  transferInitiated: 'Transfer initiated',
  transferCompleted: 'Transfer completed',
  callbackArranged: 'Callback arranged',
  tatCommunicated: 'TAT communicated',
  callDisconnected: 'Call disconnected',
  redialAttempted: 'Redial attempted',
};
export const ALL_ACTIONS = Object.keys(ACTION_LABELS) as ActionId[];

const sentence = (s: string) => (s ? s : '');

export function actionPhrases(c: CaseState, s: Scenario): string[] {
  const done = new Set(c.completedActions);
  const out: string[] = [];
  if (done.has('acknowledged')) out.push('Acknowledged concern');
  if (done.has('accountVerified')) out.push('verified account');
  if (done.has('orderReviewed')) out.push('reviewed order details');
  if (done.has('incidentChecked')) out.push('checked existing incident');
  if (done.has('taskUpdated')) out.push('updated existing task');
  if (done.has('guided')) out.push(s.sa.guideActionPhrase ?? 'guided customer');
  if (done.has('policyExplained')) out.push('explained applicable policy');
  if (done.has('returnApproved')) out.push('return approved');
  if (done.has('returnCreated')) out.push('created return request');
  if (done.has('callbackArranged')) out.push('arranged callback');
  if (done.has('tatCommunicated'))
    out.push(c.tatCommunicatedText.trim() ? `communicated verified TAT: ${c.tatCommunicatedText.trim()}` : 'communicated verified TAT');
  if (done.has('redialAttempted')) out.push('attempted redial');
  if (done.has('callDisconnected')) out.push('call disconnected');

  // Transfer: never claim completion unless transferCompleted is selected.
  if (done.has('transferCompleted')) {
    const skill = s.sa.transferSkillLabel ?? transferSkillFromScenario(s);
    out.push(`warm transferred to L1-Xpert (${skill})`);
  } else if (done.has('transferInitiated')) {
    out.push('transfer initiated; completion pending');
  }
  // Complaint: never claim raised unless selected.
  if (done.has('complaintCreated')) out.push('raised applicable complaint');
  else if (s.expectsComplaint && (done.has('orderReviewed') || done.has('incidentChecked') || done.has('acknowledged') || done.has('guided')))
    out.push('applicable complaint creation pending');

  return out;
}

function transferSkillFromScenario(s: Scenario): string {
  if (s.handling === 'transfer-delivery') return 'Delivery';
  if (s.handling === 'transfer-exchange') return 'Exchange';
  if (s.handling === 'transfer-refund') return 'Refund';
  return 'applicable skill';
}

function joinPhrases(parts: string[]): string {
  if (!parts.length) return 'Reviewed concern; applicable action pending.';
  const first = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
  const rest = parts.slice(1);
  let text = first + (rest.length ? ', ' + rest.join(', ') : '');
  text = text.charAt(0).toLowerCase() === text.charAt(0) ? text : text;
  return sentence(text.endsWith('.') ? text : text + '.');
}

/** SA Notes: EXACTLY four fields, in order. No name, TAT heading, resolution, agent, bullets. */
export function generateSANotes(c: CaseState, s: Scenario): string {
  const voc = (c.vocText.trim() || c.concern.trim() || s.sa.voc).replace(/\s+/g, ' ').trim();
  const vocClean = voc.endsWith('.') ? voc : voc + '.';
  const action = joinPhrases(actionPhrases(c, s));
  return [
    `VOC - ${vocClean}`,
    `Issue - ${s.sa.issue}`,
    `Action - ${action}`,
    `Emotion - ${c.emotion || s.sa.emotion}`,
  ].join('\n');
}

export function generateUDial(c: CaseState, s: Scenario): string {
  const done = new Set(c.completedActions);
  let tail = '';
  if (done.has('transferCompleted')) tail = `Warm transferred to L1-Xpert (${s.sa.transferSkillLabel ?? transferSkillFromScenario(s)}).`;
  else if (done.has('transferInitiated')) tail = 'Transfer initiated; completion pending.';
  else if (done.has('complaintCreated')) tail = 'Applicable complaint raised' + (done.has('tatCommunicated') && c.tatCommunicatedText.trim() ? ` and verified TAT communicated (${c.tatCommunicatedText.trim()}).` : '.');
  else if (done.has('taskUpdated')) tail = 'Existing task reviewed and updated' + (done.has('tatCommunicated') ? '; verified TAT communicated.' : '.');
  else if (done.has('returnCreated')) tail = 'Return request created.';
  else if (done.has('guided')) tail = 'Customer guided.';
  else if (s.expectsComplaint) tail = 'Applicable complaint creation pending.';
  else tail = 'Concern reviewed.';
  const head = s.udialIssue.replace(/\.$/, '');
  return `${head}. ${tail}`;
}

export function generateTaskNotes(c: CaseState, s: Scenario): string {
  const lines: string[] = [];
  lines.push(`Concern: ${c.vocText.trim() || c.concern.trim() || s.sa.voc}`);
  if (c.productContext.trim()) lines.push(`Context: ${c.productContext.trim()}`);
  const cond = Object.entries(c.conditions).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`);
  if (cond.length) lines.push(`Case conditions — ${cond.join('; ')}`);
  if (s.taskNotesHint) lines.push(`Required investigation: ${s.taskNotesHint}`);
  if (c.completedActions.includes('taskUpdated')) lines.push('Action: Updated existing task; do not create a duplicate.');
  else if (c.completedActions.includes('complaintCreated')) lines.push('Action: Complaint/task raised as per applicable SOP.');
  if (c.completedActions.includes('tatCommunicated') && c.tatCommunicatedText.trim())
    lines.push(`Communicated verified TAT: ${c.tatCommunicatedText.trim()}`);
  return lines.join('\n');
}

/** Manual edits win. If generated changed underneath a manual edit, keep manual and flag a draft. */
export function resolvePanelText(manual: string | undefined, generated: string): { text: string; isDraft: boolean; hasManual: boolean } {
  if (manual !== undefined && manual !== generated) return { text: manual, isDraft: true, hasManual: true };
  return { text: manual ?? generated, isDraft: false, hasManual: manual !== undefined };
}

/* ---------- Documentation Studio profiles (v3) ---------- */
export interface DocOutputs { sa: string; udial: string; task: string; transfer: string; callback: string; escalation: string }

export function buildVars(c: CaseState, s: Scenario, p: DocProfile): VarBag {
  const phrases = actionPhrases(c, s);
  const styled = p.actionStyle === 'concise' ? phrases.slice(0, 2)
    : p.actionStyle === 'detailed' ? phrases
    : phrases;
  let action = styled.length ? styled.join(p.actionStyle === 'detailed' ? '; ' : ', ') : 'Reviewed concern; applicable action pending.';
  action = action.charAt(0).toUpperCase() + action.slice(1);
  if (!action.endsWith('.')) action += '.';
  action = applyVocabulary(action, p);
  const vocRaw = (c.vocText.trim() || c.concern.trim() || s.sa.voc).replace(/\s+/g, ' ').trim();
  const voc = applyVocabulary(vocRaw.endsWith('.') ? vocRaw : vocRaw + '.', p);
  const udialFull = generateUDial(c, s);
  const head = s.udialIssue.replace(/\.$/, '');
  const actionShort = udialFull.startsWith(head + '. ') ? udialFull.slice(head.length + 2) : udialFull;
  const tat = c.completedActions.includes('tatCommunicated') && c.tatCommunicatedText.trim() ? c.tatCommunicatedText.trim() : '';
  const upper = p.capitalisation === 'upper-labels';
  return {
    voc, issue: applyVocabulary(s.sa.issue, p), action, actionShort,
    emotion: c.emotion || p.defaultEmotion || s.sa.emotion,
    sep: p.separator, customer: p.customerTerm, tat,
    taskStatus: c.conditions.complaintStatus ?? '',
    transferSkill: s.sa.transferSkillLabel ?? transferSkillFromScenario(s),
    scenarioName: s.name, category: s.category, logisticsPartner: c.logisticsPartner,
    productContext: c.productContext.trim(),
    conditions: Object.entries(c.conditions).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('; '),
    verification: s.verification,
    labelVoc: upper ? 'VOC' : 'Voc', labelIssue: upper ? 'Issue' : 'Issue',
    labelAction: upper ? 'Action' : 'Action', labelEmotion: upper ? 'Emotion' : 'Emotion',
  };
}

/** Generate all document types through a profile. Default (QA locked) == legacy output exactly. */
export function generateWithProfile(c: CaseState, s: Scenario, p: DocProfile = qaProfile()): DocOutputs {
  const vars = buildVars(c, s, p);
  // Drop label-only lines (e.g. an empty optional TAT line) instead of showing blanks.
  const saRendered = renderTemplate(p.saTemplate, vars);
  const sepCore = p.separator.trim();
  let sa = saRendered.split('\n').filter((l) => {
    const idx = l.indexOf(sepCore);
    return idx < 0 ? true : l.slice(idx + sepCore.length).trim().length > 0;
  }).join('\n');
  if (!p.allowExtraFields) {
    const lines = sa.split('\n').filter(Boolean);
    sa = lines.slice(0, 4).join('\n');
  }
  const cleanTask = renderTemplate(p.taskTemplate, vars).split('\n').filter((l) => !/:\s*$/.test(l)).join('\n');
  return {
    sa,
    udial: p.udialTemplate.trim() ? renderTemplate(p.udialTemplate, vars) : generateUDial(c, s),
    task: cleanTask,
    transfer: renderTemplate(p.transferTemplate, vars),
    callback: renderTemplate(p.callbackTemplate, vars),
    escalation: renderTemplate(p.escalationTemplate, vars),
  };
}

export function shouldShowTaskNotes(c: CaseState, s: Scenario): boolean {
  if (c.showTaskPreview) return true; // agent-requested preview (prompt §11)
  if (!s.hasTask) return false;
  const taskish: ActionId[] = ['complaintCreated', 'taskUpdated', 'returnCreated'];
  return c.completedActions.some((a) => taskish.includes(a));
}

/* ---------- QA guardrails ---------- */
export const NON_OTP_PARTNERS = ['ML', 'FKL', 'Ekart'];
export const OTP_PARTNERS_3PL = ['Shadowfax', 'Delhivery', 'ECom', 'DTDC', '3PL', 'Other 3PL'];

export type OtpGuidance = 'mandatory' | 'not-applicable' | 'confirm-partner' | 'n/a-scenario';

export function otpGuidance(c: CaseState, s: Scenario): OtpGuidance {
  if (!s.pickupRelated) return 'n/a-scenario';
  const p = c.logisticsPartner.trim();
  if (!p) return 'confirm-partner';
  if (NON_OTP_PARTNERS.some((x) => p.toLowerCase() === x.toLowerCase())) return 'not-applicable';
  return 'mandatory';
}

export const PICKUP_OTP_EN =
  'Please share the pickup OTP only when the pickup executive is physically present at your doorstep. Do not share it over an advance phone call.';
export const PICKUP_OTP_HINGLISH =
  'Sir, OTP sirf tabhi share kijiye jab pickup executive physically aapke doorstep par present ho. Advance call par OTP share mat kijiye.';

export function qaWarningsFor(c: CaseState, s: Scenario): string[] {
  const out: string[] = [...s.qaWarnings];
  const og = otpGuidance(c, s);
  if (og === 'mandatory')
    out.unshift(`Mandatory 3PL pickup OTP communication — EN: “${PICKUP_OTP_EN}” Hinglish: “${PICKUP_OTP_HINGLISH}”`);
  else if (og === 'confirm-partner' && s.pickupRelated)
    out.unshift('Confirm the logistics partner. If this is a 3PL pickup (other than ML, FKL or Ekart), the doorstep-only pickup OTP communication is mandatory even if the history does not mention OTP.');
  if (c.conditions['existingComplaint'] === 'yes' || c.conditions['taskStatus'])
    out.push('Existing complaint/task present: check before creating anything new. Update the existing task where the SOP requires follow-up instead of duplicating.');
  if (c.completedActions.includes('tatCommunicated') && !c.tatCommunicatedText.trim())
    out.push('TAT communicated is selected but no verified TAT text is entered. Enter only the actual applicable TAT before copying notes.');
  if (!s.tat.verified)
    out.push(`Timeline is unverified for this scenario (${s.tat.text}). Do not quote a numeric TAT unless the current AA / actual task shows it.`);
  return out;
}
