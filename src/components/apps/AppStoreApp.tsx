import React, { useState } from 'react';
import { Box, Check, Code2, Play, Plus, Trash2 } from 'lucide-react';
import { STORE_CATALOG } from '../../os/apps';
import { useOS } from '../../os/kernel';
import type { AppId } from '../../types/os';

const STARTER_SDK_HTML = `<!doctype html>
<html>
<head>
<style>
  body { margin: 0; font-family: system-ui, sans-serif; background: #0f172a; color: #f8fafc; padding: 24px; }
  h1 { font-size: 1.25rem; margin-bottom: 8px; }
  p { color: #94a3b8; font-size: 0.875rem; margin-bottom: 16px; }
  button { padding: 8px 16px; border-radius: 8px; border: none; background: #3b82f6; color: white; cursor: pointer; font-weight: 500; }
</style>
</head>
<body>
  <h1>Custom AetherSDK Micro-App</h1>
  <p>This app runs in a sandboxed iframe and communicates with AetherOS over postMessage.</p>
  <button id="ping">Send OS Notification & Save Log</button>
  <script>
    document.getElementById('ping').onclick = async () => {
      window.AetherSDK.notify('Custom SDK App', 'Triggered from sandboxed micro-app!');
      await window.AetherSDK.writeFile('/home/alex/Documents/sdk_log.txt', 'Logged at ' + new Date().toISOString() + '\\n');
    };
  </script>
</body>
</html>`;

export const AppStoreApp: React.FC = () => {
  const { settings, installCustomApp, uninstallCustomApp, openApp } = useOS();
  const [tab, setTab] = useState<'store' | 'sdk'>('store');
  const [appName, setAppName] = useState('My Custom Tool');
  const [appDesc, setAppDesc] = useState('Custom sandboxed utility built with AetherSDK.');
  const [htmlCode, setHtmlCode] = useState(STARTER_SDK_HTML);

  const handleBuildAndInstall = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId =
      appName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || `custom-${Date.now()}`;
    installCustomApp({
      id: cleanId,
      name: appName.trim() || 'Custom App',
      description: appDesc.trim() || 'Custom AetherSDK application',
      category: 'Custom',
      version: '1.0.0',
      author: 'Local Developer',
      accentColor: '#3B82F6',
      htmlCode,
      installedAt: Date.now(),
    });
    openApp(`custom:${cleanId}` as AppId);
  };

  return (
    <div className="flex flex-col h-full text-xs">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-white/10">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/80 dark:bg-white/10">
          <button
            type="button"
            onClick={() => setTab('store')}
            className={`px-3 py-1 rounded-md font-medium ${
              tab === 'store' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'
            }`}
          >
            App Store
          </button>
          <button
            type="button"
            onClick={() => setTab('sdk')}
            className={`px-3 py-1 rounded-md font-medium ${
              tab === 'sdk' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'
            }`}
          >
            Custom App SDK
          </button>
        </div>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {settings.installedCustomApps.length} custom app(s) installed
        </span>
      </div>

      {tab === 'store' ? (
        <div className="flex-1 overflow-y-auto os-scroll p-4 space-y-6">
          <div>
            <h3 className="font-display text-sm font-semibold mb-3">Featured Sandboxed Applications</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {STORE_CATALOG.map((item) => {
                const isInstalled = settings.installedCustomApps.some((a) => a.id === item.id);
                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-slate-900/50 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-display font-semibold text-sm">
                          <span
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-white"
                            style={{ backgroundColor: item.accentColor }}
                          >
                            <Box size={15} />
                          </span>
                          <span>{item.name}</span>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {item.category} · v{item.version}
                        </span>
                      </div>
                      <p className="text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-white/5">
                      {isInstalled ? (
                        <>
                          <button
                            type="button"
                            onClick={() => openApp(`custom:${item.id}` as AppId)}
                            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium"
                          >
                            <Play size={12} />
                            <span>Open</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => uninstallCustomApp(item.id)}
                            aria-label={`Uninstall ${item.name}`}
                            className="p-1.5 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/15"
                          >
                            <Trash2 size={13} />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => installCustomApp(item)}
                          className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 font-medium"
                        >
                          <Plus size={13} />
                          <span>Install to Dock</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {settings.installedCustomApps.filter((a) => !STORE_CATALOG.some((c) => c.id === a.id)).length > 0 && (
            <div>
              <h3 className="font-display text-sm font-semibold mb-3">Your Custom SDK Apps</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {settings.installedCustomApps
                  .filter((a) => !STORE_CATALOG.some((c) => c.id === a.id))
                  .map((app) => (
                    <div
                      key={app.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-semibold">{app.name}</div>
                        <div className="text-[11px] text-slate-400">{app.description}</div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openApp(`custom:${app.id}` as AppId)}
                          className="px-3 py-1 rounded-lg bg-blue-600 text-white font-medium"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => uninstallCustomApp(app.id)}
                          aria-label={`Delete ${app.name}`}
                          className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleBuildAndInstall} className="flex-1 flex flex-col p-4 gap-3 min-h-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">App Name</label>
              <input
                type="text"
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                required
                className="w-full px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Description</label>
              <input
                type="text"
                value={appDesc}
                onChange={(e) => setAppDesc(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex-1 min-h-0 flex flex-col">
            <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
              <span className="flex items-center gap-1.5">
                <Code2 size={12} />
                <span>HTML + JS Source (has access to <code className="font-mono">window.AetherSDK</code>)</span>
              </span>
            </div>
            <textarea
              value={htmlCode}
              onChange={(e) => setHtmlCode(e.target.value)}
              spellCheck={false}
              className="flex-1 p-3 rounded-xl bg-slate-950 text-slate-100 border border-white/10 font-mono text-[11px] leading-5 resize-none focus:outline-none os-scroll"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium"
            >
              <Check size={14} />
              <span>Install & Launch App</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
