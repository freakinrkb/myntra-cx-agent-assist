/**
 * Documentation Studio template engine (v3 §6).
 * The QA Compliant profile is LOCKED: exactly VOC/Issue/Action/Emotion, default order
 * and separator. Custom profiles may change wording/separators/order and may explicitly
 * permit extra fields. Variables resolve only from actual case state — missing values
 * render empty, never fabricated.
 */
export interface DocProfile {
  id: string; name: string; locked?: boolean;
  saTemplate: string; udialTemplate: string; taskTemplate: string;
  transferTemplate: string; callbackTemplate: string; escalationTemplate: string;
  separator: string;
  customerTerm: 'Cx' | 'Customer';
  execTerm: 'pickup executive' | 'SDA';
  actionStyle: 'concise' | 'standard' | 'detailed';
  capitalisation: 'upper-labels' | 'sentence-labels';
  allowExtraFields: boolean;
  defaultEmotion: string;
}

export const TEMPLATE_VARIABLES = [
  'voc', 'issue', 'action', 'actionShort', 'emotion', 'sep', 'customer', 'tat',
  'taskStatus', 'transferSkill', 'scenarioName', 'category', 'logisticsPartner',
  'productContext', 'conditions', 'verification', 'labelVoc', 'labelIssue', 'labelAction', 'labelEmotion',
] as const;

const QA_SA = '{{labelVoc}}{{sep}}{{voc}}\n{{labelIssue}}{{sep}}{{issue}}\n{{labelAction}}{{sep}}{{action}}\n{{labelEmotion}}{{sep}}{{emotion}}';

export function defaultDocProfiles(): DocProfile[] {
  const base = {
    separator: ' - ', customerTerm: 'Cx' as const, execTerm: 'pickup executive' as const,
    actionStyle: 'standard' as const, capitalisation: 'upper-labels' as const,
    allowExtraFields: false, defaultEmotion: 'Concerned',
    udialTemplate: '{{issue}}. {{actionShort}}',
    taskTemplate: 'Concern: {{voc}}\nContext: {{productContext}}\nConditions: {{conditions}}\nAction: {{action}}\nTAT: {{tat}}',
    transferTemplate: 'Warm transfer to L1-Xpert ({{transferSkill}}). Concern: {{voc}} Issue: {{issue}} Facts checked: {{action}}',
    callbackTemplate: 'Callback for {{issue}}. Concern: {{voc}} Next update: {{tat}}',
    escalationTemplate: 'Escalation — {{issue}}. Concern: {{voc}} Actions so far: {{action}}',
  };
  return [
    { ...base, id: 'qa-compliant', name: 'QA Compliant', locked: true, saTemplate: QA_SA },
    { ...base, id: 'ultra-concise', name: 'Ultra Concise', saTemplate: QA_SA, actionStyle: 'concise', defaultEmotion: 'Neutral' },
    { ...base, id: 'detailed-investigation', name: 'Detailed Investigation', saTemplate: QA_SA + '\nTAT{{sep}}{{tat}}', actionStyle: 'detailed', allowExtraFields: true },
    { ...base, id: 'transfer-only', name: 'Transfer Only', saTemplate: QA_SA, transferTemplate: 'TRANSFER {{transferSkill}} — {{issue}}. {{voc}} Checked: {{action}} TAT: {{tat}}' },
    { ...base, id: 'personal-style', name: 'Personal Style', saTemplate: QA_SA, customerTerm: 'Customer' },
    { ...base, id: 'trainer-specific', name: 'Trainer-Specific', saTemplate: QA_SA, execTerm: 'SDA' },
  ];
}
export const qaProfile = (): DocProfile => defaultDocProfiles()[0];

export interface VarBag { [k: string]: string }

/** Safe render: unknown/missing variables become empty strings (never fabricated). */
export function renderTemplate(tpl: string, vars: VarBag): string {
  return tpl.replace(/\{\{\s*([a-zA-Z]+)\s*\}\}/g, (_m, k: string) => (k in vars ? vars[k] : ''))
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/^[ \t]+|[ \t]+$/gm, '')
    .split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').trim();
}

export function validateDocProfiles(raw: unknown): { profiles: DocProfile[]; errors: string[] } {
  const errors: string[] = [];
  if (!Array.isArray(raw)) return { profiles: [], errors: ['Profiles payload must be a JSON array.'] };
  const profiles: DocProfile[] = [];
  raw.forEach((item, i) => {
    if (!item || typeof item !== 'object') { errors.push(`Profile ${i + 1}: not an object.`); return; }
    const p = item as Partial<DocProfile>;
    if (!p.id || !p.name || typeof p.saTemplate !== 'string') { errors.push(`Profile ${i + 1}: needs id, name and saTemplate.`); return; }
    const prof: DocProfile = {
      id: String(p.id), name: String(p.name), locked: p.id === 'qa-compliant' ? true : Boolean(p.locked),
      saTemplate: String(p.saTemplate), udialTemplate: String(p.udialTemplate ?? ''), taskTemplate: String(p.taskTemplate ?? ''),
      transferTemplate: String(p.transferTemplate ?? ''), callbackTemplate: String(p.callbackTemplate ?? ''), escalationTemplate: String(p.escalationTemplate ?? ''),
      separator: typeof p.separator === 'string' && p.separator ? p.separator : ' - ',
      customerTerm: p.customerTerm === 'Customer' ? 'Customer' : 'Cx',
      execTerm: p.execTerm === 'SDA' ? 'SDA' : 'pickup executive',
      actionStyle: p.actionStyle === 'concise' || p.actionStyle === 'detailed' ? p.actionStyle : 'standard',
      capitalisation: p.capitalisation === 'sentence-labels' ? 'sentence-labels' : 'upper-labels',
      allowExtraFields: Boolean(p.allowExtraFields), defaultEmotion: String(p.defaultEmotion ?? 'Concerned'),
    };
    if (prof.locked) {
      const qa = qaProfile();
      if (prof.saTemplate !== qa.saTemplate || prof.separator !== qa.separator || prof.allowExtraFields) {
        errors.push('QA Compliant profile is locked: exactly 4 fields, default order/separator. Resetting it to defaults.');
        profiles.push(qa); return;
      }
    }
    profiles.push(prof);
  });
  if (!profiles.some((p) => p.id === 'qa-compliant')) profiles.unshift(qaProfile());
  return { profiles, errors };
}

export function serializeDocProfiles(profiles: DocProfile[]): string {
  return JSON.stringify(profiles, null, 2);
}

/** Apply vocabulary preferences to generated action text. */
export function applyVocabulary(text: string, p: DocProfile): string {
  let out = text;
  if (p.customerTerm === 'Customer') out = out.replace(/\bCx\b/g, 'Customer');
  if (p.execTerm === 'SDA') out = out.replace(/pickup executive/gi, 'SDA');
  return out;
}
