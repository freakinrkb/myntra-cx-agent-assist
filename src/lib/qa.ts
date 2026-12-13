/**
 * QA Coach knowledge + pre-resolution checklist (v3 §13).
 * Answers are deterministic templates grounded in scenario knowledge. When no topic
 * matches, the coach says so instead of inventing an answer. No historical scores
 * are fabricated — the coach never claims a QA evaluation happened.
 */
import type { CaseState, RoutingProfile, Scenario } from './types';
import { routingFor } from './routing';
import { otpGuidance } from './notes';
import { evaluateTree } from './decision';

export interface QaTopic { id: string; title: string; keywords: string[]; hinglish: string; scenarioId?: string }

export const QA_TOPICS: QaTopic[] = [
  { id: 'false-assurance', title: 'False assurance', keywords: ['false assurance', 'guarantee', 'promise kar diya', 'will definitely', 'pakka'],
    hinglish: 'Sir, humein sirf wahi commitment deni hai jo system/SOP mein verified ho. Pickup, delivery ya refund ki guarantee tab tak mat dijiye jab tak current AA branch usko support na kare. Agar timeline confirmed nahi hai, toh clearly boliye ki main verified update check karke batata hoon — customer ko galat ummeed dena QA mein false assurance mana jata hai.', scenarioId: 'pickup-qc-tat-info' },
  { id: 'mandatory-probing', title: 'Mandatory probing', keywords: ['mandatory probing', 'probe', 'kya poochna', 'questions to ask', 'sawal'],
    hinglish: 'Pehle mandatory probes poochiye, phir solution suggest kijiye. Pickup cases mein poochiye: product abhi aapke paas hai kya, physical collection hua tha kya, aur visit/call hua tha kya? Yeh teen jawab hi branch decide karte hain — bina inke aage badhna SOP deviation hai.', scenarioId: 'disputed-pickup' },
  { id: 'sop-adherence', title: 'SOP adherence', keywords: ['sop adherence', 'sop follow', 'process follow', 'shortcut'],
    hinglish: 'SOP ko current AA mein verify karke follow kijiye, purani yaad par nahi. Agar branch clear nahi hai toh pehle AA article kholiye, phir action lijiye. Shortcut lene se approval nahi badhta, QA deduction badhta hai.', scenarioId: 'incident-notes-format' },
  { id: 'incorrect-tagging', title: 'Incorrect tagging', keywords: ['tagging', 'tag galat', 'incident tagging', 'task tagging', 'L1 L2 L3'],
    hinglish: 'Incident aur task tagging hamesha alag-alag check kijiye. Pehle incident ka L1-L2-L3 aur selector confirm kijiye, phir task ka queue/status. Dono ko mix kar dena sabse common tagging error hai — copy karne se pehle ek baar display se match kar lijiye.', scenarioId: 'disputed-pickup' },
  { id: 'documentation', title: 'Documentation quality', keywords: ['documentation', 'notes quality', 'SA notes', 'UDial', 'notes mein kya'],
    hinglish: 'SA Notes mein sirf wahi action likhiye jo actual mein complete hua hai. Agar complaint abhi create nahi hui toh “creation pending” likhiye. UDial remarks short aur factual rakhiye — greeting/apology notes mein nahi aati, action aata hai.', scenarioId: 'incident-notes-format' },
  { id: 'hold-aht', title: 'Unnecessary hold & AHT', keywords: ['hold time', 'AHT', 'hold par', 'unnecessary hold'],
    hinglish: 'Customer ko hold par tabhi rakhiye jab SOP action ke liye zaroori ho, aur hold par jaane se pehle reason bata dijiye. Parallel mein AA check karte rakhiye taaki hold dobara na lena pade — yahi AHT bhi bachata hai aur experience bhi.', scenarioId: 'call-redial' },
  { id: 'empathy', title: 'Customer empathy', keywords: ['empathy', 'empathetic', 'customer gussa', 'irate'],
    hinglish: 'Empathy generic “sorry” se nahi banti. Customer ki exact situation repeat karke acknowledge kijiye — jaise “main samajh sakta hoon ki visit hue bina attempt dikhna frustrate karta hai” — phir turant verified next step batayein. Repeated apology bina action ke QA mein negative jata hai.', scenarioId: 'disputed-pickup' },
  { id: 'escalation', title: 'Appropriate escalation', keywords: ['escalation', 'supervisor ko kab', 'L1.5', 'senior ko kab dena'],
    hinglish: 'Har gusse wale customer ko supervisor par transfer karna sahi escalation nahi hai. Pehle concern ko apne skill scope mein handle kijiye; sirf verified eligibility branch par hi escalation process follow kijiye. Gussa dekh kar auto-escalate karna ownership weak karta hai.', scenarioId: 'senior-agent-request' },
  { id: 'ownership', title: 'Call ownership', keywords: ['ownership', 'call ownership', 'transfer kab karein', 'own the call'],
    hinglish: 'Ownership ka matlab hai: jab tak transfer zaroori na ho, call aapki zimmedari hai. Facts check kijiye, action lijiye, phir agar concern skill ke bahar hai toh warm transfer mein saari details share kijiye taaki customer ko repeat na karna pade.', scenarioId: 'warm-transfer' },
  { id: 'qa-feedback-response', title: 'Responding to QA feedback', keywords: ['qa feedback', 'qa ne bola', 'audit feedback', 'false assurance bola'],
    hinglish: 'Sir, mera intention customer ki frustration reduce karna tha, but I understand empathy aur false assurance mein difference hai. Going forward, main verified information aur applicable TAT hi communicate karunga. (Trainer/QA response template, KB §3.8 — natural aur accountable rakhein, koi performance metric invent na karein.)', scenarioId: 'incident-notes-format' },
  { id: 'otp-disclaimer', title: 'Mandatory pickup OTP communication', keywords: ['otp disclaimer', 'pickup otp', 'otp communication', 'doorstep otp'],
    hinglish: 'Applicable 3PL pickups mein OTP communication mandatory hai: “OTP sirf tabhi share kijiye jab pickup executive physically doorstep par present ho, advance call par kabhi nahi.” Lekin yeh rule ML, FKL aur Ekart par apply nahi hota — partner pehle confirm kijiye, phir disclaimer dijiye.', scenarioId: 'disputed-pickup' },
];

export function answerQaQuestion(q: string): { topic?: QaTopic; answer: string } {
  const t = q.toLowerCase();
  let best: QaTopic | undefined; let bestScore = 0;
  for (const topic of QA_TOPICS) {
    const score = topic.keywords.reduce((acc, k) => acc + (t.includes(k.toLowerCase()) ? 1 : 0), 0);
    if (score > bestScore) { bestScore = score; best = topic; }
  }
  if (best && bestScore > 0) return { topic: best, answer: best.hinglish };
  return { answer: 'Is sawal ke liye mere paas koi verified topic-based answer nahi hai. Galat answer dene se behtar hai ki main isko unverified bataun — aap Scenario Library mein related scenario search kijiye, ya current AA mein exact article verify kijiye. (QA Coach historical scores fabricate nahi karta.)' };
}

export type QaStatus = 'pass' | 'warn' | 'fail' | 'na';
export interface QaCheck { id: string; label: string; status: QaStatus; detail: string }

export function preResolutionChecklist(c: CaseState, s: Scenario, profile: RoutingProfile): QaCheck[] {
  const out: QaCheck[] = [];
  const routing = routingFor(s, profile);
  const branch = evaluateTree(c, s);
  // 1 missing mandatory facts
  if (s.decisionQuestions?.length) {
    const missing = branch?.missing ?? [];
    out.push(missing.length
      ? { id: 'facts', label: 'Mandatory facts complete', status: 'warn', detail: `${missing.length} fact(s) still unknown: ${missing.join(', ')}. Ask only the most decision-critical question.` }
      : { id: 'facts', label: 'Mandatory facts complete', status: 'pass', detail: 'All decision-tree inputs captured.' });
  } else out.push({ id: 'facts', label: 'Mandatory facts complete', status: 'na', detail: 'No decision tree for this scenario; complete the mandatory probes.' });
  // 2 routing
  out.push({ id: 'routing', label: 'Routing matches skill profile', status: routing.outcome === 'HANDLE' ? 'pass' : 'warn',
    detail: routing.outcome === 'HANDLE' ? `Handle in ${routing.skill}.` : `${routing.label} required — do not attempt to resolve outside scope.` });
  // 3 duplicate risk
  if (s.expectsComplaint || s.hasTask) {
    const checked = c.completedActions.includes('incidentChecked') || c.conditions.existingComplaint === 'yes' || c.completedActions.includes('taskUpdated');
    out.push(checked
      ? { id: 'duplicate', label: 'Duplicate complaint risk checked', status: 'pass', detail: 'Existing incident/task state was checked before creation.' }
      : { id: 'duplicate', label: 'Duplicate complaint risk checked', status: 'warn', detail: 'Check existing incidents/tasks before creating anything new.' });
  } else out.push({ id: 'duplicate', label: 'Duplicate complaint risk checked', status: 'na', detail: 'No complaint/task expected for this scenario.' });
  // 4 unsupported approval
  const treeIncomplete = Boolean(branch && branch.missing.length);
  out.push(c.completedActions.includes('returnApproved') && treeIncomplete
    ? { id: 'approval', label: 'No unsupported approval', status: 'fail', detail: 'Return marked approved while mandatory facts are still unknown.' }
    : { id: 'approval', label: 'No unsupported approval', status: 'pass', detail: 'Approval is claimed only with complete verified inputs.' });
  // 5 OTP disclaimer
  if (s.pickupRelated) {
    const og = otpGuidance(c, s);
    out.push(og === 'mandatory'
      ? { id: 'otp', label: 'Doorstep OTP disclaimer (3PL)', status: 'pass', detail: 'Communicate: share pickup OTP only when the executive is physically at the doorstep — never on an advance call.' }
      : og === 'not-applicable'
        ? { id: 'otp', label: 'Doorstep OTP disclaimer (3PL)', status: 'na', detail: `${c.logisticsPartner} is in the verified non-OTP mapping.` }
        : { id: 'otp', label: 'Doorstep OTP disclaimer (3PL)', status: 'warn', detail: 'Logistics partner unknown — confirm it; if 3PL, the doorstep-OTP communication is mandatory.' });
  } else out.push({ id: 'otp', label: 'Doorstep OTP disclaimer (3PL)', status: 'na', detail: 'Not a pickup scenario.' });
  // 6 TAT
  if (c.completedActions.includes('tatCommunicated') && !c.tatCommunicatedText.trim())
    out.push({ id: 'tat', label: 'TAT matches SA', status: 'fail', detail: '“TAT communicated” is ticked but no verified TAT text is entered.' });
  else if (!s.tat.verified)
    out.push({ id: 'tat', label: 'TAT matches SA', status: 'warn', detail: `Timeline unverified (${s.tat.text}) — quote only what current AA/task shows.` });
  else out.push({ id: 'tat', label: 'TAT matches SA', status: 'pass', detail: `Source-stated timeline: ${s.tat.text}` });
  // 7 notes claiming incomplete actions (scan manual text only; generated text is action-aware by construction)
  const manualText = [c.manualNotes.sa ?? '', c.manualNotes.udial ?? ''].join('\n');
  const claimsTransfer = /warm transferred/i.test(manualText) && !c.completedActions.includes('transferCompleted');
  const claimsComplaint = /(complaint raised|raised applicable complaint)/i.test(manualText) && !c.completedActions.includes('complaintCreated');
  out.push(claimsTransfer || claimsComplaint
    ? { id: 'notes-claims', label: 'Notes do not claim incomplete actions', status: 'fail', detail: `${claimsTransfer ? 'Manual notes say “warm transferred” but transfer is not completed. ' : ''}${claimsComplaint ? 'Manual notes say complaint raised but creation is not ticked.' : ''}` }
    : { id: 'notes-claims', label: 'Notes do not claim incomplete actions', status: 'pass', detail: 'No manual note text contradicts the completed-action ticks.' });
  // 8 task info
  if (s.hasTask)
    out.push(c.productContext.trim() || Object.keys(c.conditions).length
      ? { id: 'task-info', label: 'Task information present', status: 'pass', detail: 'Case conditions/context captured for task notes.' }
      : { id: 'task-info', label: 'Task information present', status: 'warn', detail: 'Add product/context or decision-tree conditions for task notes.' });
  else out.push({ id: 'task-info', label: 'Task information present', status: 'na', detail: 'No task for this scenario.' });
  // 9 SA level
  out.push(s.incident?.saLevel
    ? { id: 'sa-level', label: 'SA level correct', status: 'pass', detail: `SA level: ${s.incident.saLevel}` }
    : { id: 'sa-level', label: 'SA level correct', status: 'warn', detail: 'SA level not in supplied source for this scenario — verify in current AA.' });
  // 10 unverified SOP
  out.push(s.verification === 'Needs Verification' || !s.tat.verified
    ? { id: 'unverified', label: 'Verified SOP usage', status: 'warn', detail: `Scenario is ${s.verification}; verify the live AA branch before acting.` }
    : { id: 'unverified', label: 'Verified SOP usage', status: 'pass', detail: `Scenario status: ${s.verification}.` });
  return out;
}
