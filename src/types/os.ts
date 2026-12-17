export type VFSNodeType = 'file' | 'dir';

export interface VFSNode {
  path: string;
  name: string;
  type: VFSNodeType;
  mimeType: string;
  permissions: string;
  owner: string;
  size: number;
  createdAt: number;
  updatedAt: number;
  content?: string; // UTF-8 text or base64 data URL for binary
  encoding?: 'utf8' | 'dataurl';
}

export type AppId =
  | 'files'
  | 'terminal'
  | 'editor'
  | 'notes'
  | 'calculator'
  | 'monitor'
  | 'browser'
  | 'paint'
  | 'audio'
  | 'calendar'
  | 'store'
  | 'settings'
  | `custom:${string}`;

export type WindowMode = 'normal' | 'minimized' | 'maximized' | 'snapped-left' | 'snapped-right' | 'snapped-top-left' | 'snapped-top-right' | 'snapped-bottom-left' | 'snapped-bottom-right';

export type SnapZone =
  | 'left'
  | 'right'
  | 'maximize'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | null;

export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WindowProcess {
  pid: number;
  appId: AppId;
  title: string;
  workspaceId: number; // 1..4
  bounds: WindowBounds;
  restoreBounds?: WindowBounds;
  mode: WindowMode;
  zIndex: number;
  startedAt: number;
  memoryMb: number;
  launchPath?: string;
}

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  role: 'Admin' | 'Standard';
  avatar: string;
  pin?: string;
  homeDir: string;
}

export interface CustomAppManifest {
  id: string;
  name: string;
  description: string;
  category: string;
  version: string;
  author: string;
  accentColor: string;
  htmlCode: string;
  installedAt: number;
}

export interface CalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  title: string;
  category: 'Work' | 'Personal' | 'System';
}

export interface WallpaperOption {
  id: string;
  name: string;
  url: string;
  tone: 'dark' | 'light';
}

export interface SystemSettings {
  theme: 'dark' | 'light';
  wallpaperId: string;
  dockPinned: AppId[];
  installedCustomApps: CustomAppManifest[];
  calendarEvents: CalendarEvent[];
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  timestamp: number;
  type: 'info' | 'success' | 'warning' | 'error';
}

export interface KernelLogEntry {
  id: string;
  timestamp: number;
  level: 'INFO' | 'WARN' | 'ERROR';
  subsystem: string;
  message: string;
}

export interface AppDefinition {
  id: AppId;
  name: string;
  shortName: string;
  description: string;
  category: 'System' | 'Developer' | 'Productivity' | 'Creative' | 'Custom';
  defaultWidth: number;
  defaultHeight: number;
  singleton?: boolean;
  accent: string;
}
