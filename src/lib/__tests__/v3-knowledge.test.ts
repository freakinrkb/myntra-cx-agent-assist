import { describe, it, expect } from 'vitest';
import { parseKnowledgeImport, validateKnowledgeRecord, redactionCheck, applyCorrection } from '../knowledge';
import manifest from '../../../knowledge/source-manifest.json';

describe('knowledge import (test 20, 29, 30)', () => {
  it('parses JSON records and keeps verification', () => {
    const r = parseKnowledgeImport(JSON.stringify([{ title: 'Delayed pickup', row: '41', sourceId: 'aa-index-import', verification: 'Verified', saLevel: 'Return' }]), 'json');
    expect(r.records).toHaveLength(1); expect(r.records[0].verification).toBe('Verified'); expect(r.errors).toHaveLength(0);
  });
  it('rejects records without evidence or title — never manufactures', () => {
    expect(validateKnowledgeRecord({ title: 'X' }, 1).error).toBeTruthy();
    expect(validateKnowledgeRecord({ sourceId: 's' }, 1).error).toBeTruthy();
    const r = parseKnowledgeImport('[]', 'json'); expect(r.records).toHaveLength(0);
  });
  it('parses CSV with title column', () => {
    const csv = 'title,row,sourceId,verification\nDelayed pickup,41,aa-import,Needs Verification';
    const r = parseKnowledgeImport(csv, 'csv');
    expect(r.records).toHaveLength(1); expect(r.records[0].row).toBe('41');
  });
  it('parses Markdown rows as Needs Verification', () => {
    const r = parseKnowledgeImport('# Delayed pickup\n41: Time taken for pickup', 'md');
    expect(r.records.length).toBeGreaterThanOrEqual(1);
    expect(r.records.every((x) => x.verification === 'Needs Verification')).toBe(true);
  });
  it('blocks records containing customer identifiers (redaction)', () => {
    const r = parseKnowledgeImport(JSON.stringify([{ title: 'Call 9876543210 about order 123456', sourceId: 'x' }]), 'json');
    expect(r.records).toHaveLength(0); expect(r.blocked.length).toBe(1);
    expect(redactionCheck('otp is 4821').clean).toBe(false);
  });
  it('corrections create new versions with history (rollback trail)', () => {
    const base = parseKnowledgeImport(JSON.stringify([{ title: 'T', sourceId: 's', verification: 'Needs Verification' }]), 'json').records[0];
    const v2 = applyCorrection(base, { verification: 'Verified' }, 'Trainer correction', '2026-12-13');
    expect(v2.version).toBe(2); expect(v2.history).toHaveLength(2);
  });
  it('source manifest records unavailable sources honestly', () => {
    const ids = manifest.sources.map((s) => s.id);
    expect(ids).toContain('aa-index-complete-338');
    expect(manifest.sources.find((s) => s.id === 'live-call-guide-pdf')?.status).toBe('unavailable');
    expect(manifest.conflicts.some((c) => c.id === 'ARTICLE-163-ACTION-AB')).toBe(true);
  });
});
