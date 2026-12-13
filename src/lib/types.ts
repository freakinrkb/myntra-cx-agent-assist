export type Verification = 'Verified' | 'Trainer Clarified' | 'Training Example' | 'Needs Verification';
export type Handling = 'handle' | 'transfer-delivery' | 'transfer-exchange' | 'transfer-refund' | 'reference-handle';
export type Category =
  | 'General' | 'Returns' | 'Delivery' | 'Exchange' | 'Refund' | 'Account'
  | 'Escalation' | 'Return on Hold' | 'Wrong Product Received' | 'Pickup Dispute'
  | 'Existing Complaint' | 'Task Follow-up' | 'Customer Feedback';

export interface Tagging {
  l1?: string; l2?: string; l3?: string; selector?: string; queue?: string; status?: string; saLevel?: string;
  note?: string;
}
export interface AaRef { row?: string; title?: string; level?: string; titleVerified: boolean; note?: string }
export interface DecisionQuestion {
  id: string; label: string; options: { value: string; label: string }[]; help?: string;
}
export interface Scenario {
  id: string;
  name: string;
  category: Category;
  subcategory: string;
  intent: string;
  utterances: string[];
  aliases: string[];
  abbreviations: string[];
  handling: Handling;
  hasOrder?: boolean;
  probes: string[];
  saConditions: string[];
  exceptions: string[];
  aaRefs: AaRef[];
  steps: string[];
  incident?: Tagging;
  task?: Tagging;
  hasTask?: boolean;
  tat: { text: string; verified: boolean; source?: string };
  scripts: { en: string; hinglish: string; shortEn?: string; shortHinglish?: string; irateEn?: string; irateHinglish?: string; followupEn?: string; followupHinglish?: string; transferEn?: string; transferHinglish?: string };
  sa: { voc: string; issue: string; emotion: string; guideActionPhrase?: string; transferSkillLabel?: string };
  udialIssue: string;
  taskNotesHint?: string;
  qaWarnings: string[];
  prohibited: string[];
  decisionQuestions?: DecisionQuestion[];
  treeId?: string;
  pickupRelated?: boolean;
  expectsComplaint?: boolean;
  expectsReturnCreation?: boolean;
  sourceRefs: string[];
  verification: Verification;
  lastVerified: string;
}

export type ActionId =
  | 'acknowledged' | 'accountVerified' | 'orderReviewed' | 'incidentChecked' | 'taskUpdated'
  | 'guided' | 'policyExplained' | 'complaintCreated' | 'returnCreated' | 'returnApproved'
  | 'transferInitiated' | 'transferCompleted' | 'callbackArranged' | 'tatCommunicated'
  | 'callDisconnected' | 'redialAttempted';

export type TurnKind = 'new-case' | 'information' | 'correction' | 'intent-change' | 'action-completed' | 'action-requested' | 'question' | 'trainer' | 'qa-feedback';
export interface CaseTurn {
  id: string; kind: TurnKind; text: string;
  extracted: Record<string, string>;
  addedActions: string[];
  prevConditions: Record<string, string>;
  prevActions: ActionId[];
  prevScenarioId: string;
}
export interface CaseState {
  scenarioId: string;
  concern: string;
  vocText: string;
  emotion: string;
  conditions: Record<string, string>;
  completedActions: ActionId[];
  tatCommunicatedText: string;
  logisticsPartner: string;
  language: 'en' | 'hinglish';
  productContext: string;
  manualNotes: { sa?: string; udial?: string; task?: string };
  showTaskPreview: boolean;
  /** v3 multi-turn context (optional for backward-compatible literals). */
  turns?: CaseTurn[];
  facts?: Record<string, string>;
  uncertainFacts?: string[];
}

export interface RoutingProfile { skills: string[] } // e.g. ['General','Returns']
export interface RoutingDecision {
  outcome: 'HANDLE' | 'TRANSFER' | 'VERIFY';
  label: string; skill: string;
  campaign?: string; transferType?: string;
  incident?: Tagging; orderOrNonOrder?: 'Order' | 'Non-Order';
  note: string;
}
