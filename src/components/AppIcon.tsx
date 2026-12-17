import React from 'react';
import {
  Activity,
  AudioWaveform,
  Box,
  Calculator,
  Calendar,
  Code2,
  FileText,
  FolderOpen,
  Globe,
  Palette,
  Settings,
  ShoppingBag,
  Terminal,
} from 'lucide-react';
import type { AppId } from '../types/os';

interface AppIconProps {
  appId: AppId;
  size?: number;
  className?: string;
}

export const AppIcon: React.FC<AppIconProps> = ({ appId, size = 20, className = '' }) => {
  const map: Record<string, React.ReactNode> = {
    files: <FolderOpen size={size} className={className} />,
    terminal: <Terminal size={size} className={className} />,
    editor: <Code2 size={size} className={className} />,
    notes: <FileText size={size} className={className} />,
    browser: <Globe size={size} className={className} />,
    paint: <Palette size={size} className={className} />,
    audio: <AudioWaveform size={size} className={className} />,
    calendar: <Calendar size={size} className={className} />,
    calculator: <Calculator size={size} className={className} />,
    monitor: <Activity size={size} className={className} />,
    store: <ShoppingBag size={size} className={className} />,
    settings: <Settings size={size} className={className} />,
  };

  return <>{map[appId] ?? <Box size={size} className={className} />}</>;
};

export function getAppTileStyle(appId: AppId, customAccent?: string): string {
  switch (appId) {
    case 'files':
      return 'bg-gradient-to-br from-sky-500 to-blue-600 text-white';
    case 'terminal':
      return 'bg-gradient-to-br from-slate-800 to-slate-950 text-emerald-400 border border-white/15';
    case 'editor':
      return 'bg-gradient-to-br from-indigo-500 to-blue-700 text-white';
    case 'notes':
      return 'bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950';
    case 'browser':
      return 'bg-gradient-to-br from-cyan-500 to-blue-600 text-white';
    case 'paint':
      return 'bg-gradient-to-br from-rose-500 to-pink-600 text-white';
    case 'audio':
      return 'bg-gradient-to-br from-violet-500 to-indigo-600 text-white';
    case 'calendar':
      return 'bg-gradient-to-br from-red-500 to-rose-600 text-white';
    case 'calculator':
      return 'bg-gradient-to-br from-slate-600 to-slate-800 text-white';
    case 'monitor':
      return 'bg-gradient-to-br from-teal-500 to-emerald-600 text-white';
    case 'store':
      return 'bg-gradient-to-br from-blue-600 to-indigo-700 text-white';
    case 'settings':
      return 'bg-gradient-to-br from-slate-500 to-slate-700 text-white';
    default:
      return customAccent
        ? 'bg-gradient-to-br from-slate-700 to-slate-900 text-white border border-white/15'
        : 'bg-gradient-to-br from-blue-600 to-slate-800 text-white';
  }
}
