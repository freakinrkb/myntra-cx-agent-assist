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
  theme: 'dark', accent: '#8b7cf6', fontSize: 15, density: 'comfortable',
  reducedMotion: false, navCollapsed: false, docsWidth: 408, workspaceMode: 'detailed',
};
export const ACCENTS = ['#8b7cf6', '#c21847', '#0e7a55', '#d97706', '#2563eb', '#db2777'];
