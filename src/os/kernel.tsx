import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppDefinition,
  AppId,
  CalendarEvent,
  CustomAppManifest,
  KernelLogEntry,
  NotificationItem,
  SnapZone,
  SystemSettings,
  UserProfile,
  WindowBounds,
  WindowMode,
  WindowProcess,
} from '../types/os';
import { BUILTIN_APPS, DEFAULT_USERS, STORE_CATALOG, WALLPAPERS } from './apps';
import { vfs } from './vfsStorage';

export type BootPhase = 'booting' | 'locked' | 'desktop';

interface OSContextValue {
  phase: BootPhase;
  setPhase: (p: BootPhase) => void;
  vfsReady: boolean;
  vfsVersion: number;
  users: UserProfile[];
  currentUser: UserProfile;
  switchUser: (userId: string, pin?: string) => boolean;
  unlockWithPin: (pin: string) => boolean;
  createUser: (displayName: string, username: string, pin?: string) => void;
  updateUserPin: (userId: string, pin: string) => void;
  lockScreen: () => void;
  settings: SystemSettings;
  setTheme: (theme: 'dark' | 'light') => void;
  setWallpaper: (wallpaperId: string) => void;
  pinAppToDock: (appId: AppId) => void;
  unpinAppFromDock: (appId: AppId) => void;
  installCustomApp: (manifest: CustomAppManifest) => void;
  uninstallCustomApp: (id: string) => void;
  addCalendarEvent: (ev: Omit<CalendarEvent, 'id'>) => void;
  removeCalendarEvent: (id: string) => void;
  activeWorkspace: number;
  setActiveWorkspace: (ws: number) => void;
  windows: WindowProcess[];
  focusedPid: number | null;
  openApp: (appId: AppId, launchPath?: string) => number;
  closeWindow: (pid: number) => void;
  focusWindow: (pid: number) => void;
  minimizeWindow: (pid: number) => void;
  toggleMaximizeWindow: (pid: number) => void;
  snapWindow: (pid: number, zone: SnapZone) => void;
  moveWindow: (pid: number, bounds: WindowBounds) => void;
  moveWindowToWorkspace: (pid: number, ws: number) => void;
  updateWindowTitle: (pid: number, title: string) => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean | ((prev: boolean) => boolean)) => void;
  notifications: NotificationItem[];
  notify: (title: string, body: string, type?: NotificationItem['type']) => void;
  dismissNotification: (id: string) => void;
  logs: KernelLogEntry[];
  addLog: (subsystem: string, message: string, level?: KernelLogEntry['level']) => void;
  allApps: AppDefinition[];
  getAppDef: (appId: AppId) => AppDefinition | undefined;
}

const DEFAULT_SETTINGS: SystemSettings = {
  theme: 'dark',
  wallpaperId: WALLPAPERS[0].id,
  dockPinned: ['files', 'terminal', 'editor', 'notes', 'browser', 'paint', 'audio', 'calendar', 'calculator', 'monitor', 'store', 'settings'],
  installedCustomApps: [],
  calendarEvents: [
    {
      id: 'ev-1',
      date: new Date().toISOString().slice(0, 10),
      time: '10:00',
      title: 'Kernel Telemetry Review',
      category: 'Work',
    },
    {
      id: 'ev-2',
      date: new Date().toISOString().slice(0, 10),
      time: '15:30',
      title: 'Ship Static Build to Vercel',
      category: 'System',
    },
  ],
};

const OSContext = createContext<OSContextValue | null>(null);

export function getSnapBounds(zone: Exclude<SnapZone, null>): WindowBounds {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const topOffset = 38;
  const dockSpace = 78;
  const availH = Math.max(320, vh - topOffset - dockSpace);
  const halfW = Math.floor(vw / 2);
  const halfH = Math.floor(availH / 2);

  switch (zone) {
    case 'maximize':
      return { x: 8, y: topOffset + 4, width: vw - 16, height: availH - 4 };
    case 'left':
      return { x: 8, y: topOffset + 4, width: halfW - 12, height: availH - 4 };
    case 'right':
      return { x: halfW + 4, y: topOffset + 4, width: halfW - 12, height: availH - 4 };
    case 'top-left':
      return { x: 8, y: topOffset + 4, width: halfW - 12, height: halfH - 4 };
    case 'top-right':
      return { x: halfW + 4, y: topOffset + 4, width: halfW - 12, height: halfH - 4 };
    case 'bottom-left':
      return { x: 8, y: topOffset + halfH + 4, width: halfW - 12, height: halfH - 8 };
    case 'bottom-right':
      return { x: halfW + 4, y: topOffset + halfH + 4, width: halfW - 12, height: halfH - 8 };
  }
}

export const OSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [phase, setPhase] = useState<BootPhase>(autostart ? 'desktop' : 'booting');
  const [vfsReady, setVfsReady] = useState(false);
  const [vfsVersion, setVfsVersion] = useState(0);
  const [users, setUsers] = useState<UserProfile[]>(DEFAULT_USERS);
  const [currentUserId, setCurrentUserId] = useState<string>('alex');
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [activeWorkspace, setActiveWorkspace] = useState<number>(1);
  const [windows, setWindows] = useState<WindowProcess[]>([]);
  const [focusedPid, setFocusedPid] = useState<number | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [logs, setLogs] = useState<KernelLogEntry[]>([]);

  const nextPidRef = useRef(1001);
  const nextZRef = useRef(20);

  const addLog = useCallback((subsystem: string, message: string, level: KernelLogEntry['level'] = 'INFO') => {
    setLogs((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
        level,
        subsystem,
        message,
      },
      ...prev.slice(0, 149),
    ]);
  }, []);

  const notify = useCallback((title: string, body: string, type: NotificationItem['type'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setNotifications((prev) => [{ id, title, body, timestamp: Date.now(), type }, ...prev.slice(0, 4)]);
    window.setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, 4500);
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  // Initialize VFS and persistent KV state
  useEffect(() => {
    let active = true;
    const unsub = vfs.subscribe(() => {
      if (active) setVfsVersion((v) => v + 1);
    });

    (async () => {
      await vfs.init();
      const savedSettings = await vfs.getKV<SystemSettings>('system_settings');
      const savedUsers = await vfs.getKV<UserProfile[]>('system_users');
      const savedUserId = await vfs.getKV<string>('current_user_id');

      if (!active) return;
      if (savedSettings) setSettings({ ...DEFAULT_SETTINGS, ...savedSettings });
      if (savedUsers && savedUsers.length > 0) setUsers(savedUsers);
      if (savedUserId) setCurrentUserId(savedUserId);
      setVfsReady(true);
      addLog('kernel', `Mounted VFS (${vfs.backend})`);
    })();

    return () => {
      active = false;
      unsub();
    };
  }, [addLog]);

  // Sync HTML .dark class and theme-color meta
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', settings.theme === 'dark' ? '#0B1120' : '#F1F5F9');
    }
  }, [settings.theme]);

  const persistSettings = useCallback((updater: (prev: SystemSettings) => SystemSettings) => {
    setSettings((prev) => {
      const next = updater(prev);
      void vfs.setKV('system_settings', next);
      return next;
    });
  }, []);

  const currentUser = useMemo(
    () => users.find((u) => u.id === currentUserId) ?? users[0],
    [users, currentUserId]
  );

  const allApps = useMemo<AppDefinition[]>(() => {
    const customDefs: AppDefinition[] = settings.installedCustomApps.map((c) => ({
      id: `custom:${c.id}` as AppId,
      name: c.name,
      shortName: c.name.slice(0, 10),
      description: c.description,
      category: 'Custom',
      defaultWidth: 680,
      defaultHeight: 480,
      accent: c.accentColor || '#3B82F6',
    }));
    return [...BUILTIN_APPS, ...customDefs];
  }, [settings.installedCustomApps]);

  const getAppDef = useCallback(
    (appId: AppId) => allApps.find((a) => a.id === appId),
    [allApps]
  );

  const openApp = useCallback(
    (appId: AppId, launchPath?: string): number => {
      const def = allApps.find((a) => a.id === appId);
      const title = launchPath
        ? `${def?.name ?? 'App'} — ${launchPath.split('/').pop()}`
        : def?.name ?? 'Application';

      const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
      const isCompact = vw < 768;

      const pid = nextPidRef.current++;
      const z = ++nextZRef.current;

      const defaultW = Math.min(def?.defaultWidth ?? 760, vw - 24);
      const defaultH = Math.min(def?.defaultHeight ?? 500, vh - 126);
      const cascade = ((windows.length % 6) * 26);

      const bounds: WindowBounds = isCompact
        ? { x: 8, y: 42, width: vw - 16, height: Math.max(320, vh - 124) }
        : {
            x: Math.max(16, Math.min(vw - defaultW - 16, Math.floor((vw - defaultW) / 2) + cascade - 40)),
            y: Math.max(44, Math.min(vh - defaultH - 86, Math.floor((vh - defaultH) / 2) + cascade - 30)),
            width: defaultW,
            height: defaultH,
          };

      const proc: WindowProcess = {
        pid,
        appId,
        title,
        workspaceId: activeWorkspace,
        bounds,
        mode: 'normal',
        zIndex: z,
        startedAt: Date.now(),
        memoryMb: appId === 'terminal' ? 38 : appId === 'editor' ? 64 : appId === 'browser' ? 88 : 28,
        launchPath,
      };

      setWindows((prev) => [...prev, proc]);
      setFocusedPid(pid);
      addLog('wm', `Spawned PID ${pid} (${appId}) on workspace ${activeWorkspace}`);
      return pid;
    },
    [allApps, activeWorkspace, windows.length, addLog]
  );

  const closeWindow = useCallback((pid: number) => {
    setWindows((prev) => prev.filter((w) => w.pid !== pid));
    setFocusedPid((prev) => (prev === pid ? null : prev));
    addLog('wm', `Closed PID ${pid}`);
  }, [addLog]);

  const focusWindow = useCallback((pid: number) => {
    const z = ++nextZRef.current;
    setWindows((prev) =>
      prev.map((w) =>
        w.pid === pid
          ? { ...w, zIndex: z, mode: w.mode === 'minimized' ? 'normal' : w.mode }
          : w
      )
    );
    setFocusedPid(pid);
  }, []);

  const minimizeWindow = useCallback((pid: number) => {
    setWindows((prev) =>
      prev.map((w) => (w.pid === pid ? { ...w, mode: 'minimized' } : w))
    );
    setFocusedPid((prev) => (prev === pid ? null : prev));
  }, []);

  const toggleMaximizeWindow = useCallback((pid: number) => {
    const z = ++nextZRef.current;
    setWindows((prev) =>
      prev.map((w) => {
        if (w.pid !== pid) return w;
        if (w.mode === 'maximized') {
          return {
            ...w,
            mode: 'normal',
            bounds: w.restoreBounds ?? w.bounds,
            zIndex: z,
          };
        }
        return {
          ...w,
          mode: 'maximized',
          restoreBounds: w.mode === 'normal' ? w.bounds : w.restoreBounds ?? w.bounds,
          bounds: getSnapBounds('maximize'),
          zIndex: z,
        };
      })
    );
    setFocusedPid(pid);
  }, []);

  const snapWindow = useCallback((pid: number, zone: SnapZone) => {
    if (!zone) return;
    const z = ++nextZRef.current;
    const modeMap: Record<Exclude<SnapZone, null>, WindowMode> = {
      maximize: 'maximized',
      left: 'snapped-left',
      right: 'snapped-right',
      'top-left': 'snapped-top-left',
      'top-right': 'snapped-top-right',
      'bottom-left': 'snapped-bottom-left',
      'bottom-right': 'snapped-bottom-right',
    };
    setWindows((prev) =>
      prev.map((w) =>
        w.pid === pid
          ? {
              ...w,
              mode: modeMap[zone],
              restoreBounds: w.mode === 'normal' ? w.bounds : w.restoreBounds ?? w.bounds,
              bounds: getSnapBounds(zone),
              zIndex: z,
            }
          : w
      )
    );
    setFocusedPid(pid);
  }, []);

  const moveWindow = useCallback((pid: number, bounds: WindowBounds) => {
    setWindows((prev) =>
      prev.map((w) =>
        w.pid === pid
          ? { ...w, mode: 'normal', bounds }
          : w
      )
    );
  }, []);

  const moveWindowToWorkspace = useCallback((pid: number, ws: number) => {
    setWindows((prev) =>
      prev.map((w) => (w.pid === pid ? { ...w, workspaceId: ws } : w))
    );
  }, []);

  const updateWindowTitle = useCallback((pid: number, title: string) => {
    setWindows((prev) =>
      prev.map((w) => (w.pid === pid ? { ...w, title } : w))
    );
  }, []);

  // Clamp windows on viewport resize (ensures responsive desktop -> mobile reflow)
  useEffect(() => {
    const onResize = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isCompact = vw < 768;
      setWindows((prev) =>
        prev.map((w) => {
          if (w.mode === 'maximized') {
            return { ...w, bounds: getSnapBounds('maximize') };
          }
          if (isCompact) {
            return {
              ...w,
              bounds: {
                x: 8,
                y: 42,
                width: Math.max(280, vw - 16),
                height: Math.max(280, vh - 124),
              },
            };
          }
          const clampedW = Math.min(w.bounds.width, vw - 16);
          const clampedH = Math.min(w.bounds.height, vh - 120);
          const clampedX = Math.max(8, Math.min(vw - clampedW - 8, w.bounds.x));
          const clampedY = Math.max(40, Math.min(vh - clampedH - 76, w.bounds.y));
          return {
            ...w,
            bounds: { x: clampedX, y: clampedY, width: clampedW, height: clampedH },
          };
        })
      );
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'desktop') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((o) => !o);
      } else if (e.altKey && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        setActiveWorkspace(Number(e.key));
      } else if (e.altKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setPhase('locked');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase]);

  const switchUser = useCallback(
    (userId: string, pin?: string): boolean => {
      const target = users.find((u) => u.id === userId);
      if (!target) return false;
      if (target.pin && target.pin !== pin) return false;
      setCurrentUserId(target.id);
      void vfs.setKV('current_user_id', target.id);
      vfs.engine.ensureDir(target.homeDir, target.username);
      vfs.notifyMutation();
      setPhase('desktop');
      addLog('auth', `User ${target.username} signed in`);
      return true;
    },
    [users, addLog]
  );

  const unlockWithPin = useCallback(
    (pin: string): boolean => {
      if (currentUser.pin && currentUser.pin !== pin) return false;
      setPhase('desktop');
      addLog('auth', `Unlocked session for ${currentUser.username}`);
      return true;
    },
    [currentUser, addLog]
  );

  const createUser = useCallback(
    (displayName: string, username: string, pin?: string) => {
      const cleanUser = username.toLowerCase().replace(/[^a-z0-9_]/g, '') || `user${users.length + 1}`;
      const newProfile: UserProfile = {
        id: cleanUser,
        username: cleanUser,
        displayName: displayName.trim() || cleanUser,
        role: 'Standard',
        avatar: DEFAULT_USERS[0].avatar,
        pin: pin?.trim() || undefined,
        homeDir: `/home/${cleanUser}`,
      };
      setUsers((prev) => {
        const next = [...prev, newProfile];
        void vfs.setKV('system_users', next);
        return next;
      });
      vfs.engine.ensureDir(newProfile.homeDir, cleanUser);
      vfs.engine.ensureDir(`${newProfile.homeDir}/Documents`, cleanUser);
      vfs.engine.writeFile(
        `${newProfile.homeDir}/Documents/welcome.txt`,
        `Welcome ${newProfile.displayName} to AetherOS.\n`,
        cleanUser
      );
      vfs.notifyMutation();
      notify('User Created', `Profile ${newProfile.displayName} is ready.`, 'success');
    },
    [users.length, notify]
  );

  const updateUserPin = useCallback((userId: string, pin: string) => {
    setUsers((prev) => {
      const next = prev.map((u) => (u.id === userId ? { ...u, pin: pin || undefined } : u));
      void vfs.setKV('system_users', next);
      return next;
    });
    notify('Security Updated', pin ? 'PIN protection enabled.' : 'PIN protection removed.', 'info');
  }, [notify]);

  const lockScreen = useCallback(() => {
    setPhase('locked');
    addLog('auth', `Locked session for ${currentUser.username}`);
  }, [currentUser.username, addLog]);

  const setTheme = useCallback(
    (theme: 'dark' | 'light') => {
      persistSettings((prev) => ({ ...prev, theme }));
    },
    [persistSettings]
  );

  const setWallpaper = useCallback(
    (wallpaperId: string) => {
      const wp = WALLPAPERS.find((w) => w.id === wallpaperId);
      persistSettings((prev) => ({
        ...prev,
        wallpaperId,
        theme: wp ? wp.tone : prev.theme,
      }));
    },
    [persistSettings]
  );

  const pinAppToDock = useCallback(
    (appId: AppId) => {
      persistSettings((prev) => ({
        ...prev,
        dockPinned: prev.dockPinned.includes(appId) ? prev.dockPinned : [...prev.dockPinned, appId],
      }));
    },
    [persistSettings]
  );

  const unpinAppFromDock = useCallback(
    (appId: AppId) => {
      persistSettings((prev) => ({
        ...prev,
        dockPinned: prev.dockPinned.filter((id) => id !== appId),
      }));
    },
    [persistSettings]
  );

  const installCustomApp = useCallback(
    (manifest: CustomAppManifest) => {
      const appId = `custom:${manifest.id}` as AppId;
      persistSettings((prev) => {
        const filtered = prev.installedCustomApps.filter((a) => a.id !== manifest.id);
        return {
          ...prev,
          installedCustomApps: [...filtered, { ...manifest, installedAt: Date.now() }],
          dockPinned: prev.dockPinned.includes(appId) ? prev.dockPinned : [...prev.dockPinned, appId],
        };
      });
      vfs.engine.writeFile(`/apps/${manifest.id}.json`, JSON.stringify(manifest, null, 2), currentUser.username);
      vfs.notifyMutation();
      notify('App Installed', `${manifest.name} added to Dock & Launcher.`, 'success');
    },
    [persistSettings, currentUser.username, notify]
  );

  const uninstallCustomApp = useCallback(
    (id: string) => {
      const appId = `custom:${id}` as AppId;
      persistSettings((prev) => ({
        ...prev,
        installedCustomApps: prev.installedCustomApps.filter((a) => a.id !== id),
        dockPinned: prev.dockPinned.filter((d) => d !== appId),
      }));
      setWindows((prev) => prev.filter((w) => w.appId !== appId));
      if (vfs.engine.exists(`/apps/${id}.json`)) {
        vfs.engine.rm(`/apps/${id}.json`);
        vfs.notifyMutation();
      }
      notify('App Removed', 'Application uninstalled from AetherOS.', 'info');
    },
    [persistSettings, notify]
  );

  const addCalendarEvent = useCallback(
    (ev: Omit<CalendarEvent, 'id'>) => {
      persistSettings((prev) => ({
        ...prev,
        calendarEvents: [...prev.calendarEvents, { ...ev, id: `ev-${Date.now()}` }],
      }));
    },
    [persistSettings]
  );

  const removeCalendarEvent = useCallback(
    (id: string) => {
      persistSettings((prev) => ({
        ...prev,
        calendarEvents: prev.calendarEvents.filter((e) => e.id !== id),
      }));
    },
    [persistSettings]
  );

  // Pre-seed store catalog check if needed
  void STORE_CATALOG;

  const value: OSContextValue = {
    phase,
    setPhase,
    vfsReady,
    vfsVersion,
    users,
    currentUser,
    switchUser,
    unlockWithPin,
    createUser,
    updateUserPin,
    lockScreen,
    settings,
    setTheme,
    setWallpaper,
    pinAppToDock,
    unpinAppFromDock,
    installCustomApp,
    uninstallCustomApp,
    addCalendarEvent,
    removeCalendarEvent,
    activeWorkspace,
    setActiveWorkspace,
    windows,
    focusedPid,
    openApp,
    closeWindow,
    focusWindow,
    minimizeWindow,
    toggleMaximizeWindow,
    snapWindow,
    moveWindow,
    moveWindowToWorkspace,
    updateWindowTitle,
    commandPaletteOpen,
    setCommandPaletteOpen,
    notifications,
    notify,
    dismissNotification,
    logs,
    addLog,
    allApps,
    getAppDef,
  };

  return <OSContext.Provider value={value}>{children}</OSContext.Provider>;
};

export function useOS(): OSContextValue {
  const ctx = useContext(OSContext);
  if (!ctx) throw new Error('useOS must be used within OSProvider');
  return ctx;
}
