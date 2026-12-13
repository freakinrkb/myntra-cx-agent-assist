import type { WorkspaceMode } from '../components/views';

export interface UiSettings {
  theme: 'dark' | 'light' | 'oled' | 'contrast';
  accent: string;
  fontSize: number;
  density: 'comfortable' | 'compact';
  reducedMotion: boolean;
  navCollapsed: boolean;
  docsWidth: number;
  workspaceMode: WorkspaceMode;
}
export const DEFAULT_SETTINGS: UiSettings = {
  theme: 'dark', accent: '#e11d48', fontSize: 15, density: 'comfortable',
  reducedMotion: false, navCollapsed: false, docsWidth: 408, workspaceMode: 'quick',
};
export const ACCENTS = ['#e11d48', '#2563eb', '#0e7a55', '#6d4bd8', '#d97706', '#db2777'];
