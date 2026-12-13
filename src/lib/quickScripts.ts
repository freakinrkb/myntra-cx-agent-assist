/**
 * Quick Scripts (replaces the removed QA Coaching space, spec §13).
 * Short, speakable, situation-specific lines. Mandatory statements stay tied to
 * their condition (e.g. doorstep OTP only for applicable 3PL pickups).
 */
export interface QuickScript {
  id: string; title: string; when: string;
  en: string; hinglish: string; scenarioId?: string;
  mandatory?: boolean;
}

export const QUICK_SCRIPTS: QuickScript[] = [
  { id: 'opening', title: 'Opening', when: 'Start of call',
    en: 'Good afternoon, welcome to Myntra Help Desk. How may I assist you today?',
    hinglish: 'Good afternoon, Myntra Help Desk mein aapka swagat hai. Main aapki kaise help kar sakta hoon?', scenarioId: 'warm-transfer' },
  { id: 'apology', title: 'Apology', when: 'Once, when something went wrong — do not repeat it',
    en: 'I’m sorry this has happened — let me check what went wrong and sort out the next step.',
    hinglish: 'Is inconvenience ke liye sorry hoon. Main check karke next step confirm karta hoon.', scenarioId: 'disputed-pickup' },
  { id: 'empathy', title: 'Empathy', when: 'Customer has contacted us repeatedly',
    en: 'I understand that having to contact us again about the same pickup is frustrating. Let me check your existing complaint and give you the applicable update.',
    hinglish: 'Main samajh sakta hoon ki pickup complete nahi hone ki wajah se aapko baar-baar contact karna pad raha hai. Main aapki existing complaint check karke applicable update provide karta hoon.', scenarioId: 'existing-complaint-followup' },
  { id: 'hold-request', title: 'Requesting hold', when: 'Before putting the customer on hold',
    en: 'Please stay on the line for a moment while I check this for you — I’ll update you as soon as I have the verified status.',
    hinglish: 'Kripya ek minute line par bani rahiye, main verified status check karke batata hoon.', scenarioId: 'call-redial' },
  { id: 'hold-return', title: 'Returning from hold', when: 'Coming back after hold',
    en: 'Thank you for waiting. Here is what I have verified so far, and the next step is this.',
    hinglish: 'Wait karne ke liye thank you. Maine jo verified kiya hai woh yeh hai, aur next step yeh rahega.', scenarioId: 'pickup-qc-tat-info' },
  { id: 'auth-guidance', title: 'Authentication guidance', when: 'Account verification needed (official workflow only)',
    en: 'For your account’s security, please complete the verification shown in our official support flow. I’ll never ask you for a payment OTP or your password.',
    hinglish: 'Aapke account ki security ke liye official support flow mein jo verification dikhe, woh complete kijiye. Main aapse payment OTP ya password kabhi nahi maangunga.', scenarioId: 'otp-authentication' },
  { id: 'pickup-otp', title: 'Mandatory pickup OTP communication', when: 'Applicable 3PL pickups ONLY (not ML/FKL/Ekart) — even if history has no OTP remark',
    en: 'Please share the pickup OTP only when the pickup executive is physically present at your doorstep. Do not share it over an advance phone call.',
    hinglish: 'Sir, OTP sirf tabhi share kijiye jab pickup executive physically aapke doorstep par present ho; advance call par share mat kijiye.',
    scenarioId: 'disputed-pickup', mandatory: true },
  { id: 'existing-followup', title: 'Existing complaint follow-up', when: 'Complaint/task already exists — update, never duplicate',
    en: 'Your existing complaint is already registered, so there’s no need to raise a new one. I’ve reviewed its current status, and the verified update timeline is [actual task TAT].',
    hinglish: 'Aapki complaint pehle se registered hai, isliye nayi complaint ki zaroorat nahi hai. Maine current status review kiya hai, verified update timeline [actual task TAT] hai.', scenarioId: 'existing-complaint-followup' },
  { id: 'policy-explanation', title: 'Policy explanation', when: 'Explaining a policy-based decline or limit',
    en: 'I understand this isn’t the outcome you hoped for. As per the applicable policy for this case, [specific verified reason]. What I can do next is [verified next step].',
    hinglish: 'Main samajh sakta hoon ki yeh woh outcome nahi hai jo aap chahte the. Applicable policy ke hisaab se [verified reason]. Main jo next step kar sakta hoon woh hai [verified next step].', scenarioId: 'non-returnable-window' },
  { id: 'warm-transfer', title: 'Warm transfer', when: 'Delivery / Exchange / Refund skill transfer',
    en: 'Ma’am, I understand your concern. Let me connect you with our dedicated Exchange team, who will review your previous request and assist you further.',
    hinglish: 'Ma’am, main aapki concern samajh sakta hoon. Main aapko dedicated Exchange team se connect karta hoon, woh aapki pichhli request review karke aage help karenge.', scenarioId: 'exchange-cancelled', mandatory: true },
  { id: 'senior-assistance', title: 'Senior assistance requested', when: 'Customer specifically asks for a senior',
    en: 'I understand you’d like to speak with a senior. Let me first note your exact concern so it’s shared correctly, and follow the applicable escalation process.',
    hinglish: 'Main samajh sakta hoon aap senior se baat karna chahte hain. Pehle aapki exact concern note kar leta hoon taaki woh sahi se share ho, phir applicable escalation process follow karta hoon.', scenarioId: 'senior-agent-request' },
  { id: 'closing', title: 'Closing', when: 'Normal close — NOT after a warm transfer',
    en: 'Is there anything else I can assist you with today? Thank you for shopping with Myntra. Have a wonderful day ahead!',
    hinglish: 'Iske alawa main aur kuch help kar sakta hoon? Myntra se shopping karne ke liye thank you, ma’am. Aapka din shubh ho!', scenarioId: 'warm-transfer' },
];

export function searchQuickScripts(q: string): QuickScript[] {
  const t = q.toLowerCase().trim();
  if (!t) return QUICK_SCRIPTS;
  return QUICK_SCRIPTS.filter((s) => `${s.title} ${s.when} ${s.en} ${s.hinglish}`.toLowerCase().includes(t));
}
