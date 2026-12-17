import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calculator, FileText, Lock, Moon, Search, Sun, Terminal } from 'lucide-react';
import { useOS } from '../os/kernel';
import { vfs } from '../os/vfsStorage';
import { AppIcon, getAppTileStyle } from './AppIcon';

interface PaletteItem {
  id: string;
  label: string;
  detail: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

function tryEvalMath(query: string): string | null {
  const cleaned = query.replace(/^=/, '').trim();
  if (!cleaned || !/^[0-9+\-*/().%\s^]+$/.test(cleaned)) return null;
  try {
    const expr = cleaned.replace(/\^/g, '**');
    const fn = new Function(`return (${expr})`);
    const val = fn();
    if (typeof val === 'number' && Number.isFinite(val)) {
      return String(val);
    }
  } catch {
    return null;
  }
  return null;
}

export const CommandPalette: React.FC = () => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    allApps,
    openApp,
    settings,
    setTheme,
    setActiveWorkspace,
    lockScreen,
    vfsVersion,
  } = useOS();

  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('');
      setSelectedIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [commandPaletteOpen]);

  const items = useMemo<PaletteItem[]>(() => {
    if (!commandPaletteOpen) return [];
    const q = query.trim().toLowerCase();
    const list: PaletteItem[] = [];

    const mathAns = tryEvalMath(query);
    if (mathAns !== null) {
      list.push({
        id: 'math-result',
        label: `= ${mathAns}`,
        detail: `Calculator · ${query.replace(/^=/, '').trim()}`,
        icon: <Calculator size={16} className="text-blue-400" />,
        onSelect: () => {
          navigator.clipboard?.writeText(mathAns).catch(() => {});
          setCommandPaletteOpen(false);
        },
      });
    }

    for (const app of allApps) {
      if (!q || app.name.toLowerCase().includes(q) || app.description.toLowerCase().includes(q)) {
        list.push({
          id: `app-${app.id}`,
          label: app.name,
          detail: `${app.category} · ${app.description}`,
          icon: (
            <span className={`w-6 h-6 rounded-md flex items-center justify-center ${getAppTileStyle(app.id, app.accent)}`}>
              <AppIcon appId={app.id} size={13} />
            </span>
          ),
          onSelect: () => {
            openApp(app.id);
            setCommandPaletteOpen(false);
          },
        });
      }
    }

    // VFS files
    void vfsVersion;
    const files = vfs.engine.listAllFiles();
    for (const file of files) {
      if (q && (file.name.toLowerCase().includes(q) || file.path.toLowerCase().includes(q))) {
        list.push({
          id: `file-${file.path}`,
          label: file.name,
          detail: file.path,
          icon: <FileText size={16} className="text-slate-400" />,
          onSelect: () => {
            if (file.name.endsWith('.md')) openApp('notes', file.path);
            else if (/\.(png|jpg|jpeg|svg)$/i.test(file.name)) openApp('paint', file.path);
            else openApp('editor', file.path);
            setCommandPaletteOpen(false);
          },
        });
      }
    }

    // System actions
    const actions: PaletteItem[] = [
      {
        id: 'act-theme',
        label: settings.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        detail: 'System Appearance',
        icon: settings.theme === 'dark' ? <Sun size={16} className="text-amber-400" /> : <Moon size={16} className="text-blue-500" />,
        onSelect: () => {
          setTheme(settings.theme === 'dark' ? 'light' : 'dark');
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'act-ws2',
        label: 'Switch to Workspace 2',
        detail: 'Virtual Desktops',
        icon: <Terminal size={16} className="text-emerald-400" />,
        onSelect: () => {
          setActiveWorkspace(2);
          setCommandPaletteOpen(false);
        },
      },
      {
        id: 'act-lock',
        label: 'Lock Workstation',
        detail: 'Security & Profiles',
        icon: <Lock size={16} className="text-rose-400" />,
        onSelect: () => {
          setCommandPaletteOpen(false);
          lockScreen();
        },
      },
    ];

    for (const act of actions) {
      if (!q || act.label.toLowerCase().includes(q) || act.detail.toLowerCase().includes(q)) {
        list.push(act);
      }
    }

    return list.slice(0, 14);
  }, [commandPaletteOpen, query, allApps, openApp, setCommandPaletteOpen, settings.theme, setTheme, setActiveWorkspace, lockScreen, vfsVersion]);

  if (!commandPaletteOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setCommandPaletteOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((i) => Math.min(items.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && items[selectedIdx]) {
      e.preventDefault();
      items[selectedIdx].onSelect();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-24 px-4 bg-slate-950/45 backdrop-blur-sm"
      onClick={() => setCommandPaletteOpen(false)}
      role="dialog"
      aria-label="Global Command Palette"
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200 dark:border-white/15 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-white/10">
          <Search size={17} className="text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIdx(0);
            }}
            placeholder="Search apps, files, math (= 12 * 4), or system commands..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(false)}
            className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400"
          >
            ESC
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto os-scroll p-2 space-y-0.5">
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No matching apps, files, or actions found.
            </div>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={item.onSelect}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left transition-colors ${
                  idx === selectedIdx
                    ? 'bg-blue-600 text-white'
                    : 'hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-slate-200'
                }`}
              >
                <span className="shrink-0">{item.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium truncate">{item.label}</div>
                  <div
                    className={`text-xs truncate ${
                      idx === selectedIdx ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {item.detail}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
