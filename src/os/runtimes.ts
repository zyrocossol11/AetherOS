import { vfs } from './vfsStorage';
import { normalizePath } from './vfsCore';

export interface ExecutionResult {
  stdout: string;
  stderr: string;
  durationMs: number;
}

export async function runJavaScriptSandbox(code: string, cwd = '/home/alex'): Promise<ExecutionResult> {
  const start = performance.now();

  // Snapshot text files so sync fs helper inside worker can read them immediately
  const vfsSnapshot: Record<string, string> = {};
  for (const node of vfs.engine.listAllFiles()) {
    if (node.encoding !== 'dataurl') {
      vfsSnapshot[node.path] = node.content ?? '';
    }
  }

  const workerScript = `
    const __files = ${JSON.stringify(vfsSnapshot)};
    const __writes = [];
    const __logs = [];
    const __errs = [];
    const fmt = (args) => args.map(a => {
      if (typeof a === 'string') return a;
      try { return JSON.stringify(a, null, 2); } catch { return String(a); }
    }).join(' ');
    const console = {
      log: (...a) => __logs.push(fmt(a)),
      info: (...a) => __logs.push(fmt(a)),
      warn: (...a) => __logs.push('[warn] ' + fmt(a)),
      error: (...a) => __errs.push(fmt(a)),
    };
    const fs = {
      readFileSync: (p) => {
        const key = p.startsWith('/') ? p : '${cwd}/' + p;
        if (!(key in __files)) throw new Error('ENOENT: ' + key);
        return __files[key];
      },
      writeFileSync: (p, data) => {
        const key = p.startsWith('/') ? p : '${cwd}/' + p;
        __files[key] = String(data);
        __writes.push({ path: key, content: String(data) });
      }
    };
    self.onmessage = async (ev) => {
      try {
        const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;
        const fn = new AsyncFunction('console', 'fs', 'cwd', ev.data.code);
        const ret = await fn(console, fs, '${cwd}');
        if (ret !== undefined && __logs.length === 0) {
          __logs.push(typeof ret === 'string' ? ret : JSON.stringify(ret));
        }
        self.postMessage({ stdout: __logs.join('\\n') + (__logs.length ? '\\n' : ''), stderr: __errs.join('\\n') + (__errs.length ? '\\n' : ''), writes: __writes });
      } catch (err) {
        self.postMessage({ stdout: __logs.join('\\n') + (__logs.length ? '\\n' : ''), stderr: (__errs.length ? __errs.join('\\n') + '\\n' : '') + (err && err.stack ? err.stack : String(err)) + '\\n', writes: __writes });
      }
    };
  `;

  const blob = new Blob([workerScript], { type: 'application/javascript' });
  const url = URL.createObjectURL(blob);

  return new Promise((resolve) => {
    const worker = new Worker(url);
    const timeout = window.setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        stdout: '',
        stderr: 'Execution timed out after 5000ms.\n',
        durationMs: Math.round(performance.now() - start),
      });
    }, 5000);

    worker.onmessage = (ev) => {
      window.clearTimeout(timeout);
      worker.terminate();
      URL.revokeObjectURL(url);
      const { stdout, stderr, writes } = ev.data as {
        stdout: string;
        stderr: string;
        writes?: Array<{ path: string; content: string }>;
      };
      if (writes && writes.length > 0) {
        for (const w of writes) {
          vfs.engine.writeFile(normalizePath(w.path), w.content, 'alex');
        }
        vfs.notifyMutation();
      }
      resolve({
        stdout: stdout || '',
        stderr: stderr || '',
        durationMs: Math.round(performance.now() - start),
      });
    };

    worker.onerror = (err) => {
      window.clearTimeout(timeout);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        stdout: '',
        stderr: `${err.message}\n`,
        durationMs: Math.round(performance.now() - start),
      });
    };

    worker.postMessage({ code });
  });
}

// Singleton Pyodide WASM loader
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let pyodidePromise: Promise<any> | null = null;

export type PyodideStatus = 'idle' | 'loading' | 'ready' | 'error';

export async function getPyodideRuntime(onStatus?: (status: PyodideStatus) => void) {
  if (!pyodidePromise) {
    onStatus?.('loading');
    pyodidePromise = (async () => {
      const { loadPyodide } = await import('pyodide');
      const instance = await loadPyodide({
        indexURL: `${window.location.origin}/assets/pyodide/`,
      });
      onStatus?.('ready');
      return instance;
    })().catch((err) => {
      pyodidePromise = null;
      onStatus?.('error');
      throw err;
    });
  } else {
    onStatus?.('ready');
  }
  return pyodidePromise;
}

export async function runPythonWasm(
  code: string,
  cwd = '/home/alex',
  onStatus?: (status: PyodideStatus) => void
): Promise<ExecutionResult> {
  const start = performance.now();
  try {
    const pyodide = await getPyodideRuntime(onStatus);

    // Sync VFS text files into Pyodide FS
    const vfsFiles = vfs.engine.listAllFiles().filter((f) => f.encoding !== 'dataurl');
    const preSnapshot = new Map<string, string>();

    for (const file of vfsFiles) {
      const dir = file.path.slice(0, file.path.lastIndexOf('/')) || '/';
      try {
        pyodide.FS.mkdirTree(dir);
        pyodide.FS.writeFile(file.path, file.content ?? '');
        preSnapshot.set(file.path, file.content ?? '');
      } catch {
        // ignore read-only mount issues
      }
    }

    try {
      pyodide.FS.mkdirTree(cwd);
      pyodide.FS.chdir(cwd);
    } catch {
      // ignore
    }

    const stdoutLines: string[] = [];
    const stderrLines: string[] = [];
    pyodide.setStdout({
      batched: (msg: string) => stdoutLines.push(msg),
    });
    pyodide.setStderr({
      batched: (msg: string) => stderrLines.push(msg),
    });

    const result = await pyodide.runPythonAsync(code);
    if (result !== undefined && result !== null && stdoutLines.length === 0) {
      stdoutLines.push(String(result));
    }

    // Sync modified or newly written files in /home back to VFS
    const syncDirToVfs = (dirPath: string) => {
      try {
        const entries = pyodide.FS.readdir(dirPath) as string[];
        for (const name of entries) {
          if (name === '.' || name === '..') continue;
          const full = dirPath === '/' ? `/${name}` : `${dirPath}/${name}`;
          const stat = pyodide.FS.stat(full);
          if (pyodide.FS.isDir(stat.mode)) {
            syncDirToVfs(full);
          } else if (pyodide.FS.isFile(stat.mode)) {
            const content = pyodide.FS.readFile(full, { encoding: 'utf8' }) as string;
            if (preSnapshot.get(full) !== content) {
              vfs.engine.writeFile(normalizePath(full), content, 'alex');
            }
          }
        }
      } catch {
        // ignore
      }
    };
    syncDirToVfs('/home');
    vfs.notifyMutation();

    return {
      stdout: stdoutLines.join('\n') + (stdoutLines.length ? '\n' : ''),
      stderr: stderrLines.join('\n') + (stderrLines.length ? '\n' : ''),
      durationMs: Math.round(performance.now() - start),
    };
  } catch (err) {
    return {
      stdout: '',
      stderr: `${(err as Error).message || String(err)}\n`,
      durationMs: Math.round(performance.now() - start),
    };
  }
}
