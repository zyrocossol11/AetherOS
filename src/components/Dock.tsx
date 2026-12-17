import React from 'react';
import { Search } from 'lucide-react';
import { useOS } from '../os/kernel';
import type { AppId } from '../types/os';
import { AppIcon, getAppTileStyle } from './AppIcon';

export const Dock: React.FC = () => {
  const {
    settings,
    allApps,
    windows,
    activeWorkspace,
    openApp,
    focusWindow,
    setActiveWorkspace,
    setCommandPaletteOpen,
  } = useOS();

  const dockIds = Array.from(
    new Set<AppId>([
      ...settings.dockPinned,
      ...windows.map((w) => w.appId),
    ])
  );

  const handleDockClick = (appId: AppId) => {
    const matching = windows.filter((w) => w.appId === appId);
    const onCurrentWs = matching.find((w) => w.workspaceId === activeWorkspace);
    if (onCurrentWs) {
      focusWindow(onCurrentWs.pid);
      return;
    }
    if (matching.length > 0) {
      setActiveWorkspace(matching[0].workspaceId);
      focusWindow(matching[0].pid);
      return;
    }
    openApp(appId);
  };

  return (
    <nav
      aria-label="Application Dock"
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 max-w-[95vw] overflow-x-auto os-scroll px-2.5 py-2 rounded-2xl bg-white/75 dark:bg-slate-900/75 backdrop-blur-2xl border border-slate-900/10 dark:border-white/15 shadow-2xl flex items-center gap-1.5"
    >
      <button
        type="button"
        onClick={() => setCommandPaletteOpen(true)}
        aria-label="Open Application Launcher"
        title="Launcher (Ctrl/Cmd+K)"
        className="group relative flex flex-col items-center justify-center w-10 h-10 rounded-xl bg-slate-900/10 dark:bg-white/10 hover:bg-blue-600 hover:text-white text-slate-700 dark:text-slate-200 transition-transform duration-150 hover:-translate-y-1 shrink-0"
      >
        <Search size={18} />
      </button>

      <div className="w-px h-7 bg-slate-900/10 dark:bg-white/10 mx-0.5 shrink-0" />

      {dockIds.map((appId) => {
        const def = allApps.find((a) => a.id === appId);
        if (!def) return null;
        const runningCount = windows.filter((w) => w.appId === appId).length;
        const isCurrentWs = windows.some((w) => w.appId === appId && w.workspaceId === activeWorkspace);

        return (
          <button
            key={appId}
            type="button"
            onClick={() => handleDockClick(appId)}
            aria-label={`Launch ${def.name}`}
            title={def.name}
            className="group relative flex flex-col items-center justify-center shrink-0 focus:outline-none"
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm transition-transform duration-150 group-hover:-translate-y-1.5 group-hover:scale-105 ${getAppTileStyle(
                appId,
                def.accent
              )}`}
            >
              <AppIcon appId={appId} size={19} />
            </div>
            {runningCount > 0 && (
              <span
                className={`mt-1 w-1.5 h-1 rounded-full ${
                  isCurrentWs ? 'bg-blue-500' : 'bg-slate-400'
                }`}
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </nav>
  );
};
