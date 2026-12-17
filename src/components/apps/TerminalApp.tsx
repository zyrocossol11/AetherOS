import React, { useEffect, useRef, useState } from 'react';
import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';
import { Plus, Trash2, X } from 'lucide-react';
import { useOS } from '../../os/kernel';
import { runJavaScriptSandbox, runPythonWasm, type PyodideStatus } from '../../os/runtimes';
import { executeShellLine, getAutocompleteCandidates, type ShellContext } from '../../os/shell';
import { vfs } from '../../os/vfsStorage';

interface TermTab {
  id: string;
  label: string;
  cwd: string;
}

export const TerminalApp: React.FC = () => {
  const { currentUser, windows, openApp, closeWindow, notify } = useOS();
  const [tabs, setTabs] = useState<TermTab[]>([
    { id: 't1', label: 'zsh — ~/home', cwd: currentUser.homeDir },
  ]);
  const [activeTabId, setActiveTabId] = useState('t1');
  const [pyStatus, setPyStatus] = useState<PyodideStatus>('idle');

  const containerRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const termInstances = useRef<Record<string, { term: Terminal; fit: FitAddon }>>({});

  // Keep latest kernel callbacks in refs for long-lived terminal listeners
  const latestRef = useRef({ windows, openApp, closeWindow, notify, currentUser });
  latestRef.current = { windows, openApp, closeWindow, notify, currentUser };

  const tabIdsKey = tabs.map((t) => t.id).join(',');
  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;

  useEffect(() => {
    const tab = tabsRef.current.find((t) => t.id === activeTabId);
    if (!tab) return;
    const container = containerRefs.current[tab.id];
    if (!container) return;

    if (termInstances.current[tab.id]) {
      window.setTimeout(() => {
        termInstances.current[tab.id]?.fit.fit();
        termInstances.current[tab.id]?.term.focus();
      }, 15);
      return;
    }

    const term = new Terminal({
      cursorBlink: true,
      fontFamily: '"JetBrains Mono", ui-monospace, monospace',
      fontSize: 13,
      lineHeight: 1.35,
      theme: {
        background: '#090E1A',
        foreground: '#E2E8F0',
        cursor: '#60A5FA',
        selectionBackground: 'rgba(59, 130, 246, 0.35)',
        green: '#34D399',
        blue: '#60A5FA',
        cyan: '#38BDF8',
        red: '#F87171',
        yellow: '#FBBF24',
      },
    });

    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(container);
    fit.fit();
    term.focus();

    const shellCtx: ShellContext = {
      vfs: vfs.engine,
      onMutate: () => vfs.notifyMutation(),
      cwd: tab.cwd,
      env: {
        USER: latestRef.current.currentUser.username,
        HOME: latestRef.current.currentUser.homeDir,
        PWD: tab.cwd,
        PATH: '/bin:/usr/bin',
        SHELL: '/bin/aethersh',
      },
      processes: latestRef.current.windows,
      onOpenApp: (appId, launchPath) => latestRef.current.openApp(appId, launchPath),
      onKillPid: (pid) => {
        const exists = latestRef.current.windows.some((w) => w.pid === pid);
        if (exists) {
          latestRef.current.closeWindow(pid);
          return true;
        }
        return false;
      },
      onRunJS: async (code, cwd) => runJavaScriptSandbox(code, cwd),
      onRunPython: async (code, cwd) => runPythonWasm(code, cwd, setPyStatus),
    };

    const writePrompt = () => {
      const shortCwd = shellCtx.cwd.startsWith(shellCtx.env.HOME)
        ? '~' + shellCtx.cwd.slice(shellCtx.env.HOME.length) || '~'
        : shellCtx.cwd;
      term.write(`\r\n\x1b[32m${shellCtx.env.USER}@aether\x1b[0m:\x1b[34m${shortCwd}\x1b[0m$ `);
    };

    term.writeln('\x1b[1;34mAetherOS POSIX Shell\x1b[0m  ·  JS Worker & Python WASM Ready');
    term.writeln("Type \x1b[36mhelp\x1b[0m for commands, \x1b[36mpython ~/Projects/matrix_stats.py\x1b[0m, or \x1b[36mnode ~/Projects/fibonacci.js\x1b[0m");
    writePrompt();

    let line = '';
    const history: string[] = [];
    let historyIdx = -1;
    let busy = false;

    const runLine = async (cmdText: string) => {
      busy = true;
      shellCtx.processes = latestRef.current.windows;
      try {
        const res = await executeShellLine(cmdText, shellCtx);
        if (res.clear) {
          term.clear();
        }
        if (res.stdout) {
          term.write(res.stdout.replace(/\n/g, '\r\n'));
        }
        if (res.stderr) {
          term.write(`\x1b[31m${res.stderr.replace(/\n/g, '\r\n')}\x1b[0m`);
        }
        setTabs((prev) =>
          prev.map((t) =>
            t.id === tab.id ? { ...t, cwd: shellCtx.cwd, label: `zsh — ${shellCtx.cwd.split('/').pop() || '/'}` } : t
          )
        );
      } finally {
        busy = false;
        writePrompt();
      }
    };

    const disposeData = term.onData((data) => {
      if (busy) {
        if (data === '\x03') {
          term.write('^C\r\n');
          busy = false;
          writePrompt();
        }
        return;
      }

      if (data === '\x1b[A') {
        if (history.length > 0 && historyIdx < history.length - 1) {
          historyIdx++;
          const nextCmd = history[history.length - 1 - historyIdx];
          term.write('\r\x1b[K');
          const shortCwd = shellCtx.cwd.startsWith(shellCtx.env.HOME)
            ? '~' + shellCtx.cwd.slice(shellCtx.env.HOME.length) || '~'
            : shellCtx.cwd;
          term.write(`\x1b[32m${shellCtx.env.USER}@aether\x1b[0m:\x1b[34m${shortCwd}\x1b[0m$ ${nextCmd}`);
          line = nextCmd;
        }
        return;
      }
      if (data === '\x1b[B') {
        term.write('\r\x1b[K');
        const shortCwd = shellCtx.cwd.startsWith(shellCtx.env.HOME)
          ? '~' + shellCtx.cwd.slice(shellCtx.env.HOME.length) || '~'
          : shellCtx.cwd;
        if (historyIdx > 0) {
          historyIdx--;
          line = history[history.length - 1 - historyIdx];
        } else {
          historyIdx = -1;
          line = '';
        }
        term.write(`\x1b[32m${shellCtx.env.USER}@aether\x1b[0m:\x1b[34m${shortCwd}\x1b[0m$ ${line}`);
        return;
      }

      for (let i = 0; i < data.length; i++) {
        const ch = data[i];
        const code = ch.charCodeAt(0);

        if (ch === '\r') {
          term.write('\r\n');
          const submitted = line.trim();
          if (submitted) {
            history.push(submitted);
            historyIdx = -1;
            line = '';
            void runLine(submitted);
            return;
          }
          line = '';
          writePrompt();
        } else if (code === 127 || code === 8) {
          if (line.length > 0) {
            line = line.slice(0, -1);
            term.write('\b \b');
          }
        } else if (ch === '\t') {
          const candidates = getAutocompleteCandidates(line, shellCtx.cwd, vfs.engine, shellCtx.env.HOME);
          if (candidates.length === 1) {
            const parts = line.split(/\s+/);
            const last = parts[parts.length - 1] || '';
            const suffix = candidates[0].slice(last.length);
            line += suffix;
            term.write(suffix);
          } else if (candidates.length > 1) {
            term.write('\r\n' + candidates.join('  '));
            writePrompt();
            term.write(line);
          }
        } else if (code === 3) {
          line = '';
          term.write('^C');
          writePrompt();
        } else if (code === 12) {
          term.clear();
          writePrompt();
          term.write(line);
        } else if (code >= 32) {
          line += ch;
          term.write(ch);
        }
      }
    });

    const ro = new ResizeObserver(() => {
      try {
        fit.fit();
      } catch {
        // ignore resize errors during unmount
      }
    });
    ro.observe(container);

    termInstances.current[tab.id] = { term, fit };

    return () => {
      ro.disconnect();
      disposeData.dispose();
    };
  }, [activeTabId, tabIdsKey]);

  // Cleanup all instances on full unmount
  useEffect(() => {
    const instances = termInstances.current;
    return () => {
      for (const inst of Object.values(instances)) {
        inst.term.dispose();
      }
    };
  }, []);

  const addTab = () => {
    const id = `t-${Date.now()}`;
    setTabs((prev) => [...prev, { id, label: 'zsh — ~', cwd: currentUser.homeDir }]);
    setActiveTabId(id);
  };

  const closeTab = (id: string) => {
    if (tabs.length === 1) return;
    termInstances.current[id]?.term.dispose();
    delete termInstances.current[id];
    const remaining = tabs.filter((t) => t.id !== id);
    setTabs(remaining);
    if (activeTabId === id) {
      setActiveTabId(remaining[remaining.length - 1].id);
    }
  };

  const clearCurrent = () => {
    termInstances.current[activeTabId]?.term.clear();
  };

  return (
    <div className="flex flex-col h-full bg-[#090E1A] text-slate-200">
      {/* Terminal Tab Bar */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-slate-900/90 border-b border-white/10 text-xs shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto os-scroll">
          {tabs.map((tab) => (
            <div
              key={tab.id}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors ${
                tab.id === activeTabId
                  ? 'bg-slate-800 text-white border border-white/10'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <button
                type="button"
                onClick={() => setActiveTabId(tab.id)}
                className="font-mono text-[11px] whitespace-nowrap"
              >
                {tab.label}
              </button>
              {tabs.length > 1 && (
                <button
                  type="button"
                  onClick={() => closeTab(tab.id)}
                  aria-label={`Close ${tab.label}`}
                  className="hover:text-rose-400"
                >
                  <X size={11} />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={addTab}
            aria-label="New Terminal Tab"
            className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
          >
            <Plus size={13} />
          </button>
        </div>

        <div className="flex items-center gap-3 shrink-0 text-[11px] text-slate-400">
          <span>
            Python WASM:{' '}
            <strong className={pyStatus === 'ready' ? 'text-emerald-400' : pyStatus === 'loading' ? 'text-amber-400' : 'text-slate-300'}>
              {pyStatus === 'idle' ? 'On-Demand' : pyStatus === 'loading' ? 'Loading...' : pyStatus === 'ready' ? 'Ready' : 'Error'}
            </strong>
          </span>
          <button
            type="button"
            onClick={clearCurrent}
            aria-label="Clear terminal"
            className="flex items-center gap-1 px-2 py-0.5 rounded hover:bg-white/10 hover:text-white"
          >
            <Trash2 size={11} />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Xterm Containers */}
      <div className="flex-1 min-h-0 relative">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            ref={(el) => {
              containerRefs.current[tab.id] = el;
            }}
            data-testid={`terminal-pane-${tab.id}`}
            className={`absolute inset-0 ${tab.id === activeTabId ? 'block' : 'hidden'}`}
          />
        ))}
      </div>
    </div>
  );
};
