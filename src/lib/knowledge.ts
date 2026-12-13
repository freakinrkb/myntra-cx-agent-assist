/**
 * Knowledge ingestion: typed records, runtime validation, import parsing (JSON/CSV/MD/TXT),
 * and redaction checks. Imported material is NEVER trusted blindly — records without
 * evidence/verification are flagged, and records containing apparent customer identifiers
 * are blocked from activation until sanitised.
 */
import type { Verification } from './types';

export interface KnowledgeRecord {
  id: string;
  title: string;
  row?: string;
  saLevel?: string;
  lob?: string;
  verification: Verification;
  sourceId: string;
  effectiveDate?: string;
  incident?: { l1?: string; l2?: string; l3?: string; selector?: string };
  task?: { l1?: string; l2?: string; l3?: string; queue?: string; status?: string };
  summary: string;
  version: number;
  history: { version: number; date: string; note: string }[];
}

export const VERIFICATIONS: Verification[] = ['Verified', 'Trainer Clarified', 'Training Example', 'Needs Verification'];

const PII_PATTERNS: { name: string; re: RegExp }[] = [
  { name: 'mobile number', re: /\b[6-9]\d{9}\b/ },
  { name: 'email address', re: /[\w.+-]+@[\w-]+\.[\w.]+/ },
  { name: 'order-like identifier', re: /\b(?:order|awb|packet|rid)[-\s]?#?\d{5,}\b/i },
  { name: 'card-like number', re: /\b(?:\d[ -]?){13,19}\b/ },
  { name: 'OTP value', re: /\botp(?:\s*code)?\s*(?:is|:|=)\s*\d{4,8}\b/i },
];

export function redactionCheck(text: string): { clean: boolean; findings: string[] } {
  const findings = PII_PATTERNS.filter((p) => p.re.test(text)).map((p) => p.name);
  return { clean: findings.length === 0, findings };
}

export interface ImportResult { records: KnowledgeRecord[]; errors: string[]; blocked: { title: string; findings: string[] }[] }

export function validateKnowledgeRecord(raw: unknown, idx: number): { record?: KnowledgeRecord; error?: string } {
  if (!raw || typeof raw !== 'object') return { error: `Record ${idx}: not an object` };
  const r = raw as Record<string, unknown>;
  const title = typeof r.title === 'string' ? r.title.trim() : '';
  if (!title) return { error: `Record ${idx}: missing title (never invent titles)` };
  const sourceId = typeof r.sourceId === 'string' && r.sourceId.trim() ? r.sourceId.trim() : '';
  if (!sourceId) return { error: `Record ${idx} (${title}): missing sourceId — every rule needs evidence` };
  const verification = (VERIFICATIONS.includes(r.verification as Verification) ? r.verification : 'Needs Verification') as Verification;
  const str = (k: string) => (typeof r[k] === 'string' && (r[k] as string).trim() ? (r[k] as string).trim() : undefined);
  const tag = (k: string) => {
    const v = r[k];
    if (!v || typeof v !== 'object') return undefined;
    const o = v as Record<string, unknown>;
    const g = (kk: string) => (typeof o[kk] === 'string' ? (o[kk] as string) : undefined);
    return { l1: g('l1'), l2: g('l2'), l3: g('l3'), selector: g('selector'), queue: g('queue'), status: g('status') };
  };
  return {
    record: {
      id: str('id') ?? `import-${idx}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}`,
      title, row: str('row'), saLevel: str('saLevel'), lob: str('lob'), verification, sourceId,
      effectiveDate: str('effectiveDate'), incident: tag('incident'), task: tag('task'),
      summary: str('summary') ?? '',
      version: typeof r.version === 'number' ? r.version : 1,
      history: Array.isArray(r.history) ? (r.history as KnowledgeRecord['history']) : [{ version: 1, date: str('effectiveDate') ?? 'unknown', note: 'Imported' }],
    },
  };
}

function splitCsvLine(line: string): string[] {
  const out: string[] = []; let cur = ''; let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else inQ = false; } else cur += ch; }
    else if (ch === '"') inQ = true;
    else if (ch === ',') { out.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  out.push(cur.trim()); return out;
}

export function parseKnowledgeImport(text: string, formatHint = ''): ImportResult {
  const errors: string[] = []; const records: KnowledgeRecord[] = []; const blocked: ImportResult['blocked'] = [];
  const finish = (rawList: unknown[]) => {
    rawList.forEach((raw, i) => {
      const { record, error } = validateKnowledgeRecord(raw, i + 1);
      if (error) { errors.push(error); return; }
      if (!record) return;
      const check = redactionCheck(JSON.stringify(record));
      if (!check.clean) { blocked.push({ title: record.title, findings: check.findings }); return; }
      records.push(record);
    });
  };
  const fmt = formatHint.toLowerCase();
  try {
    if (fmt.includes('json') || text.trim().startsWith('{') || text.trim().startsWith('[')) {
      const parsed = JSON.parse(text) as unknown;
      finish(Array.isArray(parsed) ? parsed : [parsed]);
    } else if (fmt.includes('csv') || (text.split('\n')[0]?.includes(',') && /title/i.test(text.split('\n')[0]))) {
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      const HEADER_ALIAS: Record<string, string> = { sourceid: 'sourceId', salenel: 'saLevel', salevel: 'saLevel', effectivedate: 'effectiveDate' };
      const header = splitCsvLine(lines[0]).map((h) => { const l = h.toLowerCase(); return HEADER_ALIAS[l] ?? l; });
      const rows = lines.slice(1).map((line) => {
        const cells = splitCsvLine(line); const obj: Record<string, string> = {};
        header.forEach((h, i) => { obj[h] = cells[i] ?? ''; });
        return obj;
      });
      finish(rows);
    } else {
      // Markdown / plain text: headings or "Row <n>: <title>" lines become unverified records.
      const raws: unknown[] = [];
      for (const line of text.split(/\r?\n/)) {
        const m = line.match(/^#{1,4}\s+(.+)/) ?? line.match(/^\s*(?:row\s*)?#?(\d{1,3})\s*[:\-–]\s*(.+)/i);
        if (m) {
          const isRow = /^\d/.test(m[1]);
          raws.push({ title: isRow ? m[2].trim() : m[1].trim(), row: isRow ? m[1] : undefined, sourceId: 'text-import', verification: 'Needs Verification', summary: 'Imported from text — structure/evidence to be reviewed before activation.' });
        }
      }
      if (!raws.length) errors.push('No recognisable records found. JSON array, CSV with a title column, or Markdown headings / "row: title" lines are supported.');
      finish(raws);
    }
  } catch (e) { errors.push(`Parse failed: ${e instanceof Error ? e.message : String(e)}`); }
  return { records, errors, blocked };
}

/** Apply a correction as a new version (rollback = re-apply an earlier snapshot via history). */
export function applyCorrection(rec: KnowledgeRecord, patch: Partial<KnowledgeRecord>, note: string, date: string): KnowledgeRecord {
  const version = rec.version + 1;
  return { ...rec, ...patch, version, history: [...rec.history, { version, date, note }] };
}

/* ---------- IndexedDB pack store (authorised knowledge only; graceful fallback) ---------- */
const DB = 'cx-agent-assist-kb'; const STORE = 'packs';
function idbOpen(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') { resolve(null); return; }
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE, { keyPath: 'id' }); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}
const memFallback = new Map<string, unknown[]>();
export async function saveKnowledgePack(id: string, records: KnowledgeRecord[]): Promise<boolean> {
  const db = await idbOpen();
  if (!db) { memFallback.set(id, records as unknown[]); return false; }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put({ id, records });
    tx.oncomplete = () => resolve(true); tx.onerror = () => resolve(false);
  });
}
export async function loadKnowledgePacks(): Promise<{ id: string; records: KnowledgeRecord[] }[]> {
  const db = await idbOpen();
  if (!db) return [...memFallback.entries()].map(([id, records]) => ({ id, records: records as KnowledgeRecord[] }));
  return new Promise((resolve) => {
    const out: { id: string; records: KnowledgeRecord[] }[] = [];
    const req = db.transaction(STORE).objectStore(STORE).openCursor();
    req.onsuccess = () => { const cur = req.result; if (cur) { out.push(cur.value as { id: string; records: KnowledgeRecord[] }); cur.continue(); } else resolve(out); };
    req.onerror = () => resolve([]);
  });
}
