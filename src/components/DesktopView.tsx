import React, { useMemo, useState } from 'react';
import { FileText, Folder, X } from 'lucide-react';
import { WALLPAPERS } from '../os/apps';
import { getSnapBounds, useOS } from '../os/kernel';
import { vfs } from '../os/vfsStorage';
import type { AppId, SnapZone, WindowProcess } from '../types/os';
import { AppIcon, getAppTileStyle } from './AppIcon';
import { CommandPalette } from './CommandPalette';
import { Dock } from './Dock';
import { TopBar } from './TopBar';
import { WindowFrame } from './WindowFrame';

// App views (lazily or directly imported)
import { AppStoreApp } from './apps/AppStoreApp';
import { AudioStudioApp } from './apps/AudioStudioApp';
import { BrowserApp } from './apps/BrowserApp';
import { CalculatorApp } from './apps/CalculatorApp';
import { CalendarClockApp } from './apps/CalendarClockApp';
import { CodeEditorApp } from './apps/CodeEditorApp';
import { FileManagerApp } from './apps/FileManagerApp';
import { NotesApp } from './apps/NotesApp';
import { PaintMediaApp } from './apps/PaintMediaApp';
import { SettingsApp } from './apps/SettingsApp';
import { SystemMonitorApp } from './apps/SystemMonitorApp';
import { TerminalApp } from './apps/TerminalApp';

export const DesktopView: React.FC = () => {
  const {
    settings,
    currentUser,
    activeWorkspace,
    windows,
    openApp,
    notifications,
    dismissNotification,
    vfsVersion,
    notify,
  } = useOS();

  const [snapPreview, setSnapPreview] = useState<SnapZone>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);

  const wallpaper = WALLPAPERS.find((w) => w.id === settings.wallpaperId) ?? WALLPAPERS[0];

  const desktopFiles = useMemo(() => {
    void vfsVersion;
    const desktopDir = `${currentUser.homeDir}/Desktop`;
    try {
      return vfs.engine.exists(desktopDir) ? vfs.engine.readdir(desktopDir) : [];
    } catch {
      return [];
    }
  }, [currentUser.homeDir, vfsVersion]);

  const workspaceWindows = windows.filter((w) => w.workspaceId === activeWorkspace);

  const snapPreviewBounds = snapPreview ? getSnapBounds(snapPreview) : null;

  const renderAppContent = (win: WindowProcess) => {
    switch (win.appId) {
      case 'files':
        return <FileManagerApp initialPath={win.launchPath} />;
      case 'terminal':
        return <TerminalApp />;
      case 'editor':
        return <CodeEditorApp initialFile={win.launchPath} />;
      case 'notes':
        return <NotesApp initialFile={win.launchPath} />;
      case 'browser':
        return <BrowserApp initialUrl={win.launchPath} />;
      case 'paint':
        return <PaintMediaApp initialFile={win.launchPath} />;
      case 'audio':
        return <AudioStudioApp />;
      case 'calendar':
        return <CalendarClockApp />;
      case 'calculator':
        return <CalculatorApp />;
      case 'monitor':
        return <SystemMonitorApp />;
      case 'store':
        return <AppStoreApp />;
      case 'settings':
        return <SettingsApp />;
      default: {
        if (win.appId.startsWith('custom:')) {
          const customId = win.appId.slice('custom:'.length);
          const custom = settings.installedCustomApps.find((c) => c.id === customId);
          if (!custom) {
            return (
              <div className="p-6 text-sm text-slate-400">
                Custom application not found.
              </div>
            );
          }
          return <CustomSandboxRunner htmlCode={custom.htmlCode} title={custom.name} />;
        }
        return null;
      }
    }
  };

  const quickDesktopShortcuts: Array<{ appId: AppId; label: string }> = [
    { appId: 'files', label: 'Files' },
    { appId: 'terminal', label: 'Terminal' },
    { appId: 'editor', label: 'Code Editor' },
    { appId: 'notes', label: 'Notes' },
    { appId: 'store', label: 'App Store' },
  ];

  const handleDesktopContextMenu = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('section, header, nav')) return;
    e.preventDefault();
    setContextMenu({
      x: Math.min(e.clientX, window.innerWidth - 210),
      y: Math.min(e.clientY, window.innerHeight - 200),
    });
  };

  const createQuickFolder = () => {
    setContextMenu(null);
    const name = `Folder_${new Date().toTimeString().slice(0, 5).replace(':', '')}`;
    vfs.engine.mkdir(`${currentUser.homeDir}/Desktop/${name}`, true, currentUser.username);
    vfs.notifyMutation();
    notify('Folder Created', `${name} added to Desktop.`, 'success');
  };

  const createQuickNote = () => {
    setContextMenu(null);
    const path = `${currentUser.homeDir}/Desktop/QuickNote_${Date.now().toString().slice(-4)}.md`;
    vfs.engine.writeFile(path, '# Quick Note\n\nCreated from AetherOS Desktop.\n', currentUser.username);
    vfs.notifyMutation();
    openApp('notes', path);
  };

  return (
    <div
      className="fixed inset-0 overflow-hidden bg-slate-950"
      data-testid="desktop-workspace"
      onContextMenu={handleDesktopContextMenu}
      onClick={() => contextMenu && setContextMenu(null)}
    >
      {/* Wallpaper Backdrop */}
      <img
        src={wallpaper.url}
        alt={wallpaper.name}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
      />
      <div
        className={`absolute inset-0 pointer-events-none ${
          settings.theme === 'dark' ? 'bg-slate-950/20' : 'bg-white/10'
        }`}
      />

      <TopBar />

      {/* Desktop Shortcuts Grid */}
      <main className="relative z-10 w-full h-full pt-12 pb-20 px-4 pointer-events-none">
        <div className="flex flex-col flex-wrap content-start gap-3 h-full max-w-xs pointer-events-auto">
          {quickDesktopShortcuts.map((item) => (
            <button
              key={item.appId}
              type="button"
              onClick={() => openApp(item.appId)}
              className="w-20 flex flex-col items-center gap-1.5 p-2 rounded-xl hover:bg-white/15 backdrop-blur-sm transition-colors text-center group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <span
                className={`w-11 h-11 rounded-xl flex items-center justify-center shadow-lg transition-transform duration-150 group-hover:scale-105 ${getAppTileStyle(
                  item.appId
                )}`}
              >
                <AppIcon appId={item.appId} size={22} />
              </span>
              <span className="text-[11px] font-medium text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] truncate w-full">
                {item.label}
              </span>
            </button>
          ))}

          {desktopFiles.map((node) => (
            <button
              key={node.path}
              type="button"
              onClick={() => {
                if (node.type === 'dir') openApp('files', node.path);
                else if (node.name.endsWith('.md')) openApp('notes', node.path);
                else openApp('editor', node.path);
              }}
              className="w-20 flex flex-col items-center gap-1.5 p-2 rounded-xl hover:bg-white/15 backdrop-blur-sm transition-colors text-center group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <span className="w-11 h-11 rounded-xl bg-slate-900/65 border border-white/15 text-slate-100 flex items-center justify-center shadow-lg">
                {node.type === 'dir' ? <Folder size={20} className="text-sky-400" /> : <FileText size={20} />}
              </span>
              <span className="text-[11px] font-medium text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] truncate w-full">
                {node.name}
              </span>
            </button>
          ))}
        </div>

        {/* Snap Ghost Preview */}
        {snapPreviewBounds && (
          <div
            style={{
              transform: `translate3d(${snapPreviewBounds.x}px, ${snapPreviewBounds.y}px, 0)`,
              width: `${snapPreviewBounds.width}px`,
              height: `${snapPreviewBounds.height}px`,
            }}
            className="fixed top-0 left-0 z-20 rounded-2xl bg-blue-500/20 border-2 border-blue-400/70 backdrop-blur-md pointer-events-none transition-all duration-100"
          />
        )}

        {/* Active Workspace Windows */}
        <div className="pointer-events-auto">
          {workspaceWindows.map((win) => (
            <WindowFrame key={win.pid} win={win} onSnapPreview={setSnapPreview}>
              {renderAppContent(win)}
            </WindowFrame>
          ))}
        </div>
      </main>

      {/* Desktop Context Menu */}
      {contextMenu && (
        <div
          style={{ left: contextMenu.x, top: contextMenu.y }}
          className="fixed z-40 w-48 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200 dark:border-white/15 shadow-2xl py-1.5 text-xs text-slate-800 dark:text-slate-100"
        >
          <button
            type="button"
            onClick={createQuickFolder}
            className="w-full text-left px-3 py-1.5 hover:bg-blue-600 hover:text-white transition-colors"
          >
            New Desktop Folder
          </button>
          <button
            type="button"
            onClick={createQuickNote}
            className="w-full text-left px-3 py-1.5 hover:bg-blue-600 hover:text-white transition-colors"
          >
            New Quick Note
          </button>
          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              openApp('terminal');
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-blue-600 hover:text-white transition-colors"
          >
            Open Terminal Here
          </button>
          <div className="my-1 border-t border-slate-200 dark:border-white/10" />
          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              openApp('settings');
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-blue-600 hover:text-white transition-colors"
          >
            Change Wallpaper
          </button>
        </div>
      )}

      {/* OS Notification Toasts */}
      {notifications.length > 0 && (
        <div className="fixed top-12 right-4 z-40 flex flex-col gap-2 w-72 pointer-events-auto">
          {notifications.map((n) => (
            <div
              key={n.id}
              className="rounded-xl bg-white/92 dark:bg-slate-900/92 backdrop-blur-xl border border-slate-200 dark:border-white/15 p-3 shadow-xl flex items-start justify-between gap-2 text-xs"
            >
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">{n.title}</div>
                <div className="text-slate-600 dark:text-slate-300 mt-0.5">{n.body}</div>
              </div>
              <button
                type="button"
                onClick={() => dismissNotification(n.id)}
                aria-label="Dismiss notification"
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-white/10 text-slate-400"
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      <CommandPalette />
      <Dock />
    </div>
  );
};

// Sandboxed iframe runner with AetherSDK bridge
const CustomSandboxRunner: React.FC<{ htmlCode: string; title: string }> = ({ htmlCode, title }) => {
  const { notify, currentUser } = useOS();

  React.useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (!ev.data || ev.data.source !== 'aether-sdk') return;
      if (ev.data.type === 'notify') {
        notify(ev.data.title || title, ev.data.body || '', 'info');
      } else if (ev.data.type === 'writeFile' && ev.data.path) {
        vfs.engine.writeFile(ev.data.path, String(ev.data.content ?? ''), currentUser.username);
        vfs.notifyMutation();
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [notify, title, currentUser.username]);

  const bridgeScript = `<script>
    window.AetherSDK = {
      notify: (title, body) => parent.postMessage({ source: 'aether-sdk', type: 'notify', title, body }, '*'),
      writeFile: (path, content) => parent.postMessage({ source: 'aether-sdk', type: 'writeFile', path, content }, '*')
    };
  </script>`;

  const injected = htmlCode.includes('<head>')
    ? htmlCode.replace('<head>', `<head>${bridgeScript}`)
    : `${bridgeScript}${htmlCode}`;

  return (
    <iframe
      title={title}
      srcDoc={injected}
      sandbox="allow-scripts"
      className="w-full h-full border-0 bg-slate-950"
    />
  );
};
