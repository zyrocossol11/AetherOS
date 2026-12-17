import React, { useEffect, useMemo, useState } from 'react';
import { FileCode2, FilePlus, Play, Save } from 'lucide-react';
import { useOS } from '../../os/kernel';
import { runJavaScriptSandbox, runPythonWasm, type PyodideStatus } from '../../os/runtimes';
import { vfs } from '../../os/vfsStorage';

export const CodeEditorApp: React.FC<{ initialFile?: string }> = ({ initialFile }) => {
  const { currentUser, vfsVersion, notify } = useOS();
  const [activePath, setActivePath] = useState<string>(
    initialFile || `${currentUser.homeDir}/Projects/fibonacci.js`
  );
  const [code, setCode] = useState<string>('');
  const [dirty, setDirty] = useState(false);
  const [stdout, setStdout] = useState<string>('');
  const [stderr, setStderr] = useState<string>('');
  const [running, setRunning] = useState(false);
  const [pyStatus, setPyStatus] = useState<PyodideStatus>('idle');
  const [newFilePrompt, setNewFilePrompt] = useState(false);
  const [newFileName, setNewFileName] = useState('');

  const projectFiles = useMemo(() => {
    void vfsVersion;
    return vfs.engine
      .listAllFiles()
      .filter((f) => !f.path.startsWith('/apps/'))
      .filter((f) => /\.(js|ts|py|html|css|json|md|txt)$/i.test(f.name))
      .sort((a, b) => a.path.localeCompare(b.path));
  }, [vfsVersion]);

  useEffect(() => {
    try {
      const content = vfs.engine.readText(activePath);
      setCode(content);
      setDirty(false);
    } catch {
      setCode('// File not found or empty\n');
    }
  }, [activePath]);

  const handleSave = () => {
    vfs.engine.writeFile(activePath, code, currentUser.username);
    vfs.notifyMutation();
    setDirty(false);
    notify('Saved', activePath, 'success');
  };

  const handleRun = async () => {
    handleSave();
    setRunning(true);
    setStdout('');
    setStderr('');

    if (activePath.endsWith('.py')) {
      const res = await runPythonWasm(code, `${currentUser.homeDir}/Projects`, setPyStatus);
      setStdout(res.stdout + (res.stdout || !res.stderr ? `\n[Finished in ${res.durationMs}ms]` : ''));
      setStderr(res.stderr);
    } else if (activePath.endsWith('.html')) {
      setStdout('HTML preview updated in right pane.');
    } else {
      const res = await runJavaScriptSandbox(code, `${currentUser.homeDir}/Projects`);
      setStdout(res.stdout + `\n[Finished in ${res.durationMs}ms]`);
      setStderr(res.stderr);
    }
    setRunning(false);
  };

  const handleCreateFile = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newFileName.trim();
    if (!clean) return;
    const path = `${currentUser.homeDir}/Projects/${clean}`;
    const starter = clean.endsWith('.py')
      ? '# Python WASM Script\nprint("Hello from AetherOS Python!")\n'
      : clean.endsWith('.html')
      ? '<!doctype html><html><body style="font-family:sans-serif;padding:24px;background:#0f172a;color:#fff"><h1>Hello AetherOS</h1></body></html>'
      : '// JavaScript Sandbox\nconsole.log("Hello from AetherOS JS Worker!");\n';
    vfs.engine.writeFile(path, starter, currentUser.username);
    vfs.notifyMutation();
    setActivePath(path);
    setNewFilePrompt(false);
    setNewFileName('');
  };

  const isHtml = activePath.endsWith('.html');
  const lineCount = code.split('\n').length;

  return (
    <div className="flex h-full text-xs">
      {/* File Explorer Sidebar (Desktop/Tablet) */}
      <aside className="hidden sm:flex w-44 md:w-48 shrink-0 border-r border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-slate-900/50 flex-col">
        <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-white/10">
          <span className="font-semibold text-[11px] text-slate-500 dark:text-slate-400">Workspace Files</span>
          <button
            type="button"
            onClick={() => setNewFilePrompt((v) => !v)}
            aria-label="New code file"
            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-white/10"
          >
            <FilePlus size={13} />
          </button>
        </div>

        {newFilePrompt && (
          <form onSubmit={handleCreateFile} className="p-2 border-b border-slate-200 dark:border-white/10 space-y-1.5">
            <input
              type="text"
              autoFocus
              value={newFileName}
              onChange={(e) => setNewFileName(e.target.value)}
              placeholder="app.py or index.js"
              className="w-full px-2 py-1 rounded bg-white dark:bg-slate-950 border border-slate-300 dark:border-white/15 text-xs focus:outline-none"
            />
            <button type="submit" className="w-full py-1 rounded bg-blue-600 text-white font-medium">
              Create
            </button>
          </form>
        )}

        <div className="flex-1 overflow-y-auto os-scroll p-1.5 space-y-0.5">
          {projectFiles.map((file) => (
            <button
              key={file.path}
              type="button"
              onClick={() => setActivePath(file.path)}
              className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left transition-colors ${
                file.path === activePath
                  ? 'bg-blue-600 text-white font-medium'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
              }`}
            >
              <FileCode2 size={13} className="shrink-0" />
              <span className="truncate">{file.name}</span>
            </button>
          ))}
        </div>
      </aside>

      {/* Editor + Output Split */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Toolbar */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <select
              aria-label="Select file"
              value={activePath}
              onChange={(e) => setActivePath(e.target.value)}
              className="sm:hidden px-2 py-1 rounded bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs max-w-[140px]"
            >
              {projectFiles.map((f) => (
                <option key={f.path} value={f.path}>{f.name}</option>
              ))}
            </select>
            <span className="hidden sm:inline font-mono text-[11px] truncate">{activePath}</span>
            {dirty && <span className="text-[11px] text-amber-500">· Unsaved</span>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/15 font-medium"
            >
              <Save size={12} />
              <span>Save</span>
            </button>
            <button
              type="button"
              onClick={handleRun}
              disabled={running}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium disabled:opacity-50"
            >
              <Play size={12} />
              <span>{running ? (pyStatus === 'loading' ? 'Loading Python...' : 'Running...') : isHtml ? 'Refresh Preview' : 'Run'}</span>
            </button>
          </div>
        </div>

        {/* Code Area */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          <div className="flex-1 min-h-0 flex bg-[#0B1120] text-slate-100 overflow-hidden">
            <div
              aria-hidden="true"
              className="w-10 py-3 pr-2 text-right font-mono text-[11px] leading-5 text-slate-600 select-none border-r border-white/5 bg-slate-950/40"
            >
              {Array.from({ length: lineCount }, (_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            <textarea
              aria-label="Code Editor"
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setDirty(true);
              }}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
                  e.preventDefault();
                  handleSave();
                }
              }}
              spellCheck={false}
              wrap="off"
              className="flex-1 h-full p-3 bg-transparent font-mono text-xs leading-5 text-slate-100 whitespace-pre overflow-auto resize-none focus:outline-none os-scroll"
            />
          </div>

          {/* Output / Preview Pane */}
          <div className="h-44 md:h-auto md:w-80 border-t md:border-t-0 md:border-l border-slate-200 dark:border-white/10 flex flex-col bg-slate-950 text-slate-100">
            <div className="px-3 py-1.5 border-b border-white/10 text-[11px] font-medium text-slate-400">
              {isHtml ? 'Live HTML Preview' : 'Runtime Console'}
            </div>
            {isHtml ? (
              <iframe title="HTML Preview" srcDoc={code} sandbox="allow-scripts" className="flex-1 w-full border-0 bg-white" />
            ) : (
              <pre className="flex-1 p-3 font-mono text-[11px] leading-relaxed overflow-auto os-scroll whitespace-pre-wrap">
                {stdout && <span className="text-emerald-400">{stdout}</span>}
                {stderr && <span className="text-rose-400">{stderr}</span>}
                {!stdout && !stderr && <span className="text-slate-500">Click Run to execute via JS Worker or Python WASM.</span>}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
