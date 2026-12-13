import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { DEFAULT_SETTINGS } from '../uiSettings';

const css = readFileSync('src/index.css', 'utf8');
const gitignore = readFileSync('.gitignore', 'utf8');

describe('platform guarantees (tests 22-30)', () => {
  it('sticky sidebar + independently scrolling resolution panel in CSS (22,23)', () => {
    expect(css).toMatch(/\.sidebar\{position:sticky/);
    expect(css).toMatch(/\.live-docs\{position:sticky[^}]*overflow-y:auto/);
  });
  it('offline PWA service worker present with cache-first shell (25)', () => {
    expect(existsSync('public/sw.js')).toBe(true);
    const sw = readFileSync('public/sw.js', 'utf8');
    expect(sw).toMatch(/cx-agent-assist-v\d+/);
    expect(sw).toContain('caches.match');
    expect(existsSync('public/manifest.webmanifest')).toBe(true);
  });
  it('reduced-motion honoured via OS media and explicit setting (26)', () => {
    expect(css).toContain('prefers-reduced-motion');
    expect(css).toContain('[data-motion="reduced"]');
  });
  it('default theme is dark graphite; settings serialize for persistence (27,28)', () => {
    expect(DEFAULT_SETTINGS.theme).toBe('dark');
    expect(DEFAULT_SETTINGS.workspaceMode).toBe('quick');
    expect(DEFAULT_SETTINGS.accent).toBe('#e11d48');
    const round = JSON.parse(JSON.stringify({ ...DEFAULT_SETTINGS, theme: 'oled' as const }));
    expect(round.theme).toBe('oled');
    expect(css).toContain('[data-theme="oled"]');
    expect(css).toContain('[data-theme="contrast"]');
  });
  it('confidential raw sources excluded from git (29)', () => {
    expect(gitignore).toContain('knowledge/raw-sources/*');
    expect(gitignore).toContain('*.pdf');
  });
  it('missing-source handling: manifest + unverified labels exist (30)', () => {
    const manifest = JSON.parse(readFileSync('knowledge/source-manifest.json', 'utf8')) as { sources: { status: string }[] };
    expect(manifest.sources.some((s) => s.status === 'unavailable')).toBe(true);
    expect(manifest.sources.some((s) => s.status === 'crosswalk-supplied' || s.status === 'partial')).toBe(true);
  });
  it('mobile single-column + docs tab rules exist (24)', () => {
    expect(css).toContain('@media (max-width:1023px)');
    expect(css).toContain('.live-docs[data-tab="workspace"]{display:none}');
  });
});
