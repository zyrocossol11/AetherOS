import React, { useEffect, useState } from 'react';
import {
  Download,
  Lock,
  Moon,
  Search,
  Sun,
  WifiOff,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { useOS } from '../os/kernel';
import { vfs } from '../os/vfsStorage';

export const TopBar: React.FC = () => {
  const {
    currentUser,
    settings,
    setTheme,
    activeWorkspace,
    setActiveWorkspace,
    windows,
    focusedPid,
    snapWindow,
    moveWindowToWorkspace,
    openApp,
    lockScreen,
    setCommandPaletteOpen,
    notify,
    getAppDef,
  } = useOS();

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [now, setNow] = useState(() => new Date());
  const [osMenuOpen, setOsMenuOpen] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const focusedWindow = windows.find((w) => w.pid === focusedPid);
  const focusedApp = focusedWindow ? getAppDef(focusedWindow.appId) : null;

  const handleExportZip = async () => {
    setOsMenuOpen(false);
    const blob = await vfs.exportZipBlob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aetheros-disk-${new Date().toISOString().slice(0, 10)}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Disk Snapshot Exported', 'Saved complete VFS archive as ZIP.', 'success');
  };

  return (
    <>
      <header className="fixed top-0 inset-x-0 z-30 h-9 px-2 sm:px-3 flex items-center justify-between gap-2 sm:gap-4 bg-white/75 dark:bg-slate-950/75 backdrop-blur-xl border-b border-slate-900/10 dark:border-white/10 text-slate-900 dark:text-slate-100 text-xs">
        {/* Left: OS Menu + Active App + Window Snap Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <div className="relative">
            <button
              type="button"
              onClick={() => setOsMenuOpen((o) => !o)}
              aria-label="AetherOS Menu"
              aria-expanded={osMenuOpen}
              className="flex items-center gap-1.5 px-2 py-1 rounded-md font-display font-semibold hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
            >
              <span className="w-4 h-4 rounded bg-blue-600 text-white flex items-center justify-center text-[10px] font-bold">
                A
              </span>
              <span className="hidden sm:inline">AetherOS</span>
            </button>

            {osMenuOpen && (
              <div
                className="absolute left-0 top-8 w-52 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200 dark:border-white/15 shadow-xl py-1.5 z-50"
                onMouseLeave={() => setOsMenuOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => {
                    setOsMenuOpen(false);
                    openApp('monitor');
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-blue-600 hover:text-white transition-colors"
                >
                  System Monitor
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOsMenuOpen(false);
                    openApp('settings');
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-blue-600 hover:text-white transition-colors"
                >
                  System Settings
                </button>
                <button
                  type="button"
                  onClick={handleExportZip}
                  className="w-full text-left px-3 py-1.5 hover:bg-blue-600 hover:text-white transition-colors"
                >
                  Export Disk ZIP Snapshot
                </button>
                <div className="my-1 border-t border-slate-200 dark:border-white/10" />
                <button
                  type="button"
                  onClick={() => {
                    setOsMenuOpen(false);
                    lockScreen();
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-blue-600 hover:text-white transition-colors flex items-center gap-2"
                >
                  <Lock size={12} />
                  <span>Lock Screen</span>
                </button>
              </div>
            )}
          </div>

          <span className="hidden sm:inline text-slate-400 dark:text-slate-600" aria-hidden="true">
            /
          </span>
          <span className="hidden sm:inline font-medium truncate max-w-[160px]">
            {focusedApp ? focusedApp.name : 'Desktop'}
          </span>

          {focusedWindow && (
            <div className="hidden lg:flex items-center gap-1 ml-2 text-[11px] text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => snapWindow(focusedWindow.pid, 'left')}
                className="px-2 py-0.5 rounded hover:bg-slate-900/10 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Tile Left
              </button>
              <button
                type="button"
                onClick={() => snapWindow(focusedWindow.pid, 'right')}
                className="px-2 py-0.5 rounded hover:bg-slate-900/10 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Tile Right
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextWs = (activeWorkspace % 4) + 1;
                  moveWindowToWorkspace(focusedWindow.pid, nextWs);
                  setActiveWorkspace(nextWs);
                }}
                className="px-2 py-0.5 rounded hover:bg-slate-900/10 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Move to WS {(activeWorkspace % 4) + 1}
              </button>
            </div>
          )}
        </div>

        {/* Center: Virtual Workspaces */}
        <nav aria-label="Virtual Workspaces" className="flex items-center gap-1 bg-slate-900/5 dark:bg-white/5 p-0.5 rounded-lg border border-slate-900/10 dark:border-white/10">
          {[1, 2, 3, 4].map((ws) => {
            const count = windows.filter((w) => w.workspaceId === ws).length;
            const active = activeWorkspace === ws;
            return (
              <button
                key={ws}
                type="button"
                onClick={() => setActiveWorkspace(ws)}
                aria-label={`Workspace ${ws}`}
                aria-current={active ? 'page' : undefined}
                className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-900/10 dark:hover:bg-white/10'
                }`}
              >
                {ws}
                {count > 0 ? ` · ${count}` : ''}
              </button>
            );
          })}
        </nav>

        {/* Right: Search, PWA Install, Offline, Theme, User, Clock */}
        <div className="flex items-center gap-2 shrink-0">
          {!isOnline && (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[11px] font-medium whitespace-nowrap">
              <WifiOff size={12} />
              Offline
            </span>
          )}

          {!isInstalled && (isInstallable || isIOS) && (
            <button
              type="button"
              onClick={() => {
                if (isInstallable) {
                  void install();
                } else {
                  setShowIOSGuide(true);
                }
              }}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Download size={12} />
              <span>Install OS</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="Open Command Palette"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900/5 dark:bg-white/10 hover:bg-slate-900/10 dark:hover:bg-white/15 transition-colors whitespace-nowrap shrink-0"
          >
            <Search size={12} />
            <span className="hidden md:inline">Search</span>
            <kbd className="hidden md:inline text-[10px] opacity-70 font-mono">⌘K</kbd>
          </button>

          <button
            type="button"
            onClick={() => setTheme(settings.theme === 'dark' ? 'light' : 'dark')}
            aria-label="Toggle color theme"
            className="p-1.5 rounded-md hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors"
          >
            {settings.theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
          </button>

          <button
            type="button"
            onClick={lockScreen}
            aria-label={`Lock session (${currentUser.displayName})`}
            className="hidden sm:flex items-center gap-1.5 px-2 py-0.5 rounded-md hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
          >
            <img
              src={currentUser.avatar}
              alt={currentUser.displayName}
              referrerPolicy="no-referrer"
              className="w-4 h-4 rounded-full object-cover"
            />
            <span className="hidden lg:inline">{currentUser.username}</span>
          </button>

          <time className="font-mono text-[11px] tabular-nums whitespace-nowrap pl-1">
            {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </time>
        </div>
      </header>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-white/15 p-6 text-slate-100 shadow-2xl">
            <h3 className="font-display text-lg font-semibold">Install AetherOS on iOS</h3>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">
              1. Tap the <strong>Share</strong> icon in Safari.
              <br />
              2. Select <strong>Add to Home Screen</strong> for full-screen standalone mode.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
};
