import React, { useRef, useState } from 'react';
import { Archive, Download, KeyRound, Moon, Palette, RefreshCw, Shield, Sun, Upload, UserPlus } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';
import { KEYBOARD_SHORTCUTS, WALLPAPERS } from '../../os/apps';
import { useOS } from '../../os/kernel';
import { vfs } from '../../os/vfsStorage';

export const SettingsApp: React.FC = () => {
  const {
    settings,
    setTheme,
    setWallpaper,
    users,
    currentUser,
    createUser,
    updateUserPin,
    notify,
  } = useOS();

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [section, setSection] = useState<'appearance' | 'users' | 'disk' | 'shortcuts'>('appearance');
  const [newName, setNewName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPin, setNewPin] = useState('');
  const [myPin, setMyPin] = useState(currentUser.pin || '');
  const zipInputRef = useRef<HTMLInputElement>(null);

  const handleExportZip = async () => {
    const blob = await vfs.exportZipBlob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aetheros-backup-${new Date().toISOString().slice(0, 10)}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Backup Exported', 'Virtual disk downloaded as ZIP.', 'success');
  };

  const handleImportZip = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const count = await vfs.importZipFile(file, currentUser.username);
    notify('Backup Restored', `Restored ${count} file(s) from archive.`, 'success');
    e.target.value = '';
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newUsername.trim()) return;
    createUser(newName, newUsername, newPin);
    setNewName('');
    setNewUsername('');
    setNewPin('');
  };

  return (
    <div className="flex h-full text-xs">
      <aside className="w-44 shrink-0 border-r border-slate-200 dark:border-white/10 p-3 space-y-1 bg-slate-50/70 dark:bg-slate-900/50">
        {[
          { id: 'appearance', label: 'Appearance', icon: <Palette size={14} /> },
          { id: 'users', label: 'Users & Security', icon: <Shield size={14} /> },
          { id: 'disk', label: 'Disk & PWA', icon: <Archive size={14} /> },
          { id: 'shortcuts', label: 'Shortcuts', icon: <KeyRound size={14} /> },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSection(item.id as typeof section)}
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left transition-colors ${
              section === item.id
                ? 'bg-blue-600 text-white font-medium'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </aside>

      <div className="flex-1 overflow-y-auto os-scroll p-5 space-y-6">
        {section === 'appearance' && (
          <>
            <div>
              <h3 className="font-display text-sm font-semibold mb-3">Theme Mode</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl border transition-colors ${
                    settings.theme === 'dark'
                      ? 'bg-blue-600 text-white border-blue-500'
                      : 'border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5'
                  }`}
                >
                  <Moon size={14} />
                  <span>Dark Glass</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl border transition-colors ${
                    settings.theme === 'light'
                      ? 'bg-blue-600 text-white border-blue-500'
                      : 'border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5'
                  }`}
                >
                  <Sun size={14} />
                  <span>Light Mist</span>
                </button>
              </div>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold mb-3">Desktop Wallpapers</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {WALLPAPERS.map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => setWallpaper(wp.id)}
                    className={`group rounded-xl overflow-hidden border text-left transition-all ${
                      settings.wallpaperId === wp.id
                        ? 'border-blue-500 ring-2 ring-blue-500/40'
                        : 'border-slate-200 dark:border-white/10'
                    }`}
                  >
                    <div className="aspect-video bg-slate-900 overflow-hidden">
                      <img
                        src={wp.url}
                        alt={wp.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="px-2.5 py-2 font-medium">{wp.name}</div>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {section === 'users' && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-sm font-semibold mb-2">Active Profile PIN</h3>
              <div className="flex items-center gap-2 max-w-sm">
                <input
                  type="password"
                  value={myPin}
                  onChange={(e) => setMyPin(e.target.value)}
                  placeholder="Optional PIN (leave blank for none)"
                  className="flex-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10"
                />
                <button
                  type="button"
                  onClick={() => updateUserPin(currentUser.id, myPin)}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-medium"
                >
                  Save PIN
                </button>
              </div>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold mb-2">Workstation Users</h3>
              <div className="space-y-2 mb-4">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-white/10"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={u.avatar}
                        alt={u.displayName}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover"
                      />
                      <div>
                        <div className="font-semibold">{u.displayName}</div>
                        <div className="text-[11px] text-slate-400">
                          {u.username} · {u.role} · {u.homeDir}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {u.pin ? 'PIN Protected' : 'No PIN'}
                    </span>
                  </div>
                ))}
              </div>

              <form onSubmit={handleCreateUser} className="p-4 rounded-xl border border-slate-200 dark:border-white/10 space-y-3">
                <div className="font-semibold flex items-center gap-1.5">
                  <UserPlus size={14} />
                  <span>Create New Profile</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Display Name"
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10"
                  />
                  <input
                    type="text"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="username"
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10"
                  />
                  <input
                    type="password"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="Optional PIN"
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10"
                  />
                </div>
                <button type="submit" className="px-4 py-1.5 rounded-lg bg-blue-600 text-white font-medium">
                  Add User
                </button>
              </form>
            </div>
          </div>
        )}

        {section === 'disk' && (
          <div className="space-y-6">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 space-y-3">
              <h3 className="font-display text-sm font-semibold">Virtual Disk Backup (OPFS + IndexedDB)</h3>
              <p className="text-slate-500 dark:text-slate-400">
                Active backend: <strong className="text-slate-900 dark:text-white">{vfs.backend}</strong>. Export your entire virtual disk as a portable ZIP or restore a saved snapshot.
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleExportZip}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white font-medium"
                >
                  <Download size={13} />
                  <span>Export Disk ZIP</span>
                </button>
                <button
                  type="button"
                  onClick={() => zipInputRef.current?.click()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-white/10 font-medium"
                >
                  <Upload size={13} />
                  <span>Import Disk ZIP</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void vfs.resetDisk();
                    notify('Disk Reset', 'Restored default filesystem.', 'info');
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
                >
                  <RefreshCw size={13} />
                  <span>Reset Factory Disk</span>
                </button>
                <input ref={zipInputRef} type="file" accept=".zip" onChange={handleImportZip} className="hidden" />
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 space-y-2">
              <h3 className="font-display text-sm font-semibold">Progressive Web App & Offline Mode</h3>
              <p className="text-slate-500 dark:text-slate-400">
                Connectivity: <strong>{isOnline ? 'Online' : 'Offline Mode (Cached)'}</strong> · Install Status:{' '}
                <strong>{isInstalled ? 'Installed (Standalone)' : 'Browser Tab'}</strong>
              </p>
              {!isInstalled && isInstallable && (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="mt-2 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white font-medium"
                >
                  <Download size={13} />
                  <span>Install AetherOS App</span>
                </button>
              )}
              {!isInstalled && isIOS && (
                <p className="text-[11px] text-slate-400">
                  On iOS Safari, tap Share then Add to Home Screen to install AetherOS.
                </p>
              )}
            </div>
          </div>
        )}

        {section === 'shortcuts' && (
          <div>
            <h3 className="font-display text-sm font-semibold mb-3">System Keyboard Shortcuts</h3>
            <div className="divide-y divide-slate-200 dark:divide-white/10 border border-slate-200 dark:border-white/10 rounded-xl">
              {KEYBOARD_SHORTCUTS.map((s) => (
                <div key={s.keys} className="flex items-center justify-between px-4 py-3">
                  <span>{s.action}</span>
                  <kbd className="px-2 py-0.5 rounded bg-slate-200/80 dark:bg-white/10 font-mono text-[11px]">
                    {s.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
