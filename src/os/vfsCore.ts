import type { VFSNode } from '../types/os';

export function normalizePath(rawPath: string): string {
  if (!rawPath || rawPath.trim() === '') return '/';
  const parts = rawPath.replace(/\\/g, '/').split('/');
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      stack.pop();
    } else {
      stack.push(part);
    }
  }
  return '/' + stack.join('/');
}

export function resolvePath(cwd: string, target: string, homeDir = '/home/alex'): string {
  if (!target || target === '~') return normalizePath(homeDir);
  if (target.startsWith('~/')) {
    return normalizePath(homeDir + '/' + target.slice(2));
  }
  if (target.startsWith('/')) {
    return normalizePath(target);
  }
  return normalizePath(cwd.replace(/\/$/, '') + '/' + target);
}

export function parentPath(path: string): string {
  const norm = normalizePath(path);
  if (norm === '/') return '/';
  const idx = norm.lastIndexOf('/');
  return idx <= 0 ? '/' : norm.slice(0, idx);
}

export function baseName(path: string): string {
  const norm = normalizePath(path);
  if (norm === '/') return '/';
  const idx = norm.lastIndexOf('/');
  return norm.slice(idx + 1);
}

export function guessMimeType(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  switch (ext) {
    case 'txt':
    case 'log':
    case 'env':
    case 'conf':
      return 'text/plain';
    case 'md':
      return 'text/markdown';
    case 'js':
    case 'mjs':
      return 'application/javascript';
    case 'ts':
    case 'tsx':
      return 'application/typescript';
    case 'py':
      return 'text/x-python';
    case 'json':
      return 'application/json';
    case 'html':
    case 'htm':
      return 'text/html';
    case 'css':
      return 'text/css';
    case 'svg':
      return 'image/svg+xml';
    case 'png':
      return 'image/png';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'wav':
      return 'audio/wav';
    case 'mp3':
      return 'audio/mpeg';
    case 'zip':
      return 'application/zip';
    default:
      return 'text/plain';
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function computeByteSize(content: string, encoding: 'utf8' | 'dataurl' = 'utf8'): number {
  if (encoding === 'dataurl') {
    const commaIdx = content.indexOf(',');
    if (commaIdx !== -1) {
      const b64 = content.slice(commaIdx + 1);
      return Math.floor((b64.length * 3) / 4);
    }
  }
  return new TextEncoder().encode(content).length;
}

export function createInitialNodes(now = Date.now()): Record<string, VFSNode> {
  const nodes: Record<string, VFSNode> = {};

  const addDir = (path: string, owner = 'root', permissions = 'drwxr-xr-x') => {
    const norm = normalizePath(path);
    nodes[norm] = {
      path: norm,
      name: baseName(norm),
      type: 'dir',
      mimeType: 'inode/directory',
      permissions,
      owner,
      size: 0,
      createdAt: now,
      updatedAt: now,
    };
  };

  const addFile = (
    path: string,
    content: string,
    owner = 'alex',
    permissions = '-rw-r--r--',
    encoding: 'utf8' | 'dataurl' = 'utf8'
  ) => {
    const norm = normalizePath(path);
    const name = baseName(norm);
    nodes[norm] = {
      path: norm,
      name,
      type: 'file',
      mimeType: guessMimeType(name),
      permissions,
      owner,
      size: computeByteSize(content, encoding),
      createdAt: now,
      updatedAt: now,
      content,
      encoding,
    };
  };

  addDir('/', 'root');
  addDir('/bin', 'root');
  addDir('/etc', 'root');
  addDir('/tmp', 'root', 'drwxrwxrwt');
  addDir('/apps', 'root');
  addDir('/home', 'root');
  addDir('/home/alex', 'alex');
  addDir('/home/alex/Desktop', 'alex');
  addDir('/home/alex/Documents', 'alex');
  addDir('/home/alex/Documents/Notes', 'alex');
  addDir('/home/alex/Projects', 'alex');
  addDir('/home/alex/Pictures', 'alex');
  addDir('/home/alex/Music', 'alex');
  addDir('/home/nova', 'nova');
  addDir('/home/nova/Documents', 'nova');
  addDir('/home/nova/Projects', 'nova');

  addFile('/etc/os-release', 'NAME="AetherOS"\nVERSION="1.0.0"\nKERNEL="WebKernel-6.1"\nARCH="wasm32-browser"\n', 'root');
  addFile('/etc/hostname', 'aether-workstation\n', 'root');
  addFile('/etc/hosts', '127.0.0.1 localhost\n127.0.0.1 aether.local\n', 'root');

  addFile(
    '/home/alex/Documents/welcome.txt',
    'Welcome to AetherOS.\n\nYour files are persisted in Origin Private File System (OPFS) + IndexedDB.\nTry opening Terminal and running:\n  ls -la ~/Projects\n  node ~/Projects/fibonacci.js\n  python ~/Projects/matrix_stats.py\n',
    'alex'
  );

  addFile(
    '/home/alex/Documents/Notes/System Architecture.md',
    '# AetherOS Architecture Notes\n\n## Core Subsystems\n- **VFS Engine**: Persistent OPFS + IndexedDB virtual filesystem with ZIP snapshots.\n- **POSIX Shell**: Supports pipes (`|`), redirection (`>`, `>>`), environment variables, and scripts.\n- **Runtimes**: Isolated JS Web Worker sandbox and lazy-loaded CPython WebAssembly (Pyodide).\n\n## Keyboard Shortcuts\n- `Ctrl/Cmd + K` — Global Command Palette\n- `Alt + 1..4` — Switch Virtual Workspaces\n- Drag window to screen edges to snap half or quarter screen.\n',
    'alex'
  );

  addFile(
    '/home/alex/Documents/Notes/Release Checklist.md',
    '# Vercel Release Checklist\n\n- [x] Static SPA rewrite rules in `vercel.json`\n- [x] Workbox PWA precaching and offline indicator\n- [x] Self-hosted Pyodide WASM runtime assets\n- [x] Multi-workspace window manager\n',
    'alex'
  );

  addFile(
    '/home/alex/Projects/fibonacci.js',
    '// Run with: node ~/Projects/fibonacci.js or click Run in Code Editor\nfunction fib(n) {\n  let a = 0, b = 1;\n  const seq = [];\n  for (let i = 0; i < n; i++) {\n    seq.push(a);\n    [a, b] = [b, a + b];\n  }\n  return seq;\n}\n\nconsole.log("Fibonacci(12):", fib(12).join(", "));\n',
    'alex'
  );

  addFile(
    '/home/alex/Projects/matrix_stats.py',
    '# Run with: python ~/Projects/matrix_stats.py or click Run in Code Editor\nimport math\nimport statistics\n\nsamples = [14.2, 18.7, 16.4, 22.1, 19.8, 25.3, 17.9]\nprint(f"Samples: {len(samples)}")\nprint(f"Mean: {statistics.mean(samples):.3f}")\nprint(f"Stdev: {statistics.stdev(samples):.3f}")\nprint(f"Hypotenuse(3, 4): {math.hypot(3, 4)}")\n',
    'alex'
  );

  addFile(
    '/home/alex/Projects/hello_web.html',
    '<!doctype html>\n<html>\n<head>\n  <style>\n    body { font-family: system-ui, sans-serif; background: #0f172a; color: #f8fafc; display: grid; place-items: center; height: 100vh; margin: 0; }\n    .card { padding: 2rem; border: 1px solid rgba(255,255,255,0.12); border-radius: 16px; background: rgba(30,41,59,0.7); text-align: center; }\n    h1 { margin: 0 0 0.5rem; font-size: 1.5rem; }\n    p { color: #94a3b8; margin: 0; }\n  </style>\n</head>\n<body>\n  <div class="card">\n    <h1>Local AetherOS Web Page</h1>\n    <p>Rendered directly from vfs:///home/alex/Projects/hello_web.html</p>\n  </div>\n</body>\n</html>\n',
    'alex'
  );

  addFile(
    '/home/alex/Pictures/aether_emblem.svg',
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">\n  <rect width="400" height="300" fill="#0f172a"/>\n  <circle cx="200" cy="150" r="84" fill="none" stroke="#3b82f6" stroke-width="14"/>\n  <path d="M200 84 L256 200 L226 200 L200 144 L174 200 L144 200 Z" fill="#f8fafc"/>\n  <circle cx="200" cy="176" r="10" fill="#60a5fa"/>\n</svg>\n',
    'alex'
  );

  addFile(
    '/home/alex/Desktop/README.txt',
    'AetherOS Desktop\nRight-click anywhere on the desktop to create folders, notes, or open Terminal.\nPress Ctrl/Cmd + K to launch the Global Command Palette.\n',
    'alex'
  );

  addFile(
    '/home/nova/Documents/architecture.txt',
    'Nova Systems Lab\nPrivate workspace for kernel telemetry and WASM experiments.\n',
    'nova'
  );

  return nodes;
}

export class VFSEngine {
  private nodes: Record<string, VFSNode>;

  constructor(initial?: Record<string, VFSNode>) {
    this.nodes = initial ? { ...initial } : createInitialNodes();
  }

  public snapshot(): Record<string, VFSNode> {
    return { ...this.nodes };
  }

  public loadSnapshot(nodes: Record<string, VFSNode>): void {
    this.nodes = { ...nodes };
    if (!this.nodes['/']) {
      this.nodes['/'] = {
        path: '/',
        name: '/',
        type: 'dir',
        mimeType: 'inode/directory',
        permissions: 'drwxr-xr-x',
        owner: 'root',
        size: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
    }
  }

  public exists(path: string): boolean {
    return Boolean(this.nodes[normalizePath(path)]);
  }

  public stat(path: string): VFSNode | null {
    return this.nodes[normalizePath(path)] ?? null;
  }

  public readdir(dirPath: string): VFSNode[] {
    const norm = normalizePath(dirPath);
    const dir = this.nodes[norm];
    if (!dir || dir.type !== 'dir') {
      throw new Error(`Not a directory: ${norm}`);
    }
    const prefix = norm === '/' ? '/' : norm + '/';
    return Object.values(this.nodes)
      .filter((node) => {
        if (node.path === norm) return false;
        if (!node.path.startsWith(prefix)) return false;
        const rest = node.path.slice(prefix.length);
        return !rest.includes('/');
      })
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }

  public readText(filePath: string): string {
    const norm = normalizePath(filePath);
    const node = this.nodes[norm];
    if (!node) throw new Error(`No such file: ${norm}`);
    if (node.type === 'dir') throw new Error(`Is a directory: ${norm}`);
    return node.content ?? '';
  }

  public writeFile(
    filePath: string,
    content: string,
    owner = 'alex',
    encoding: 'utf8' | 'dataurl' = 'utf8'
  ): VFSNode {
    const norm = normalizePath(filePath);
    if (norm === '/') throw new Error('Cannot overwrite root directory');
    const parent = parentPath(norm);
    this.ensureDir(parent, owner);
    const existing = this.nodes[norm];
    if (existing && existing.type === 'dir') {
      throw new Error(`Is a directory: ${norm}`);
    }
    const now = Date.now();
    const name = baseName(norm);
    const node: VFSNode = {
      path: norm,
      name,
      type: 'file',
      mimeType: guessMimeType(name),
      permissions: existing?.permissions ?? '-rw-r--r--',
      owner: existing?.owner ?? owner,
      size: computeByteSize(content, encoding),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      content,
      encoding,
    };
    this.nodes[norm] = node;
    return node;
  }

  public appendFile(filePath: string, text: string, owner = 'alex'): VFSNode {
    const norm = normalizePath(filePath);
    const existing = this.nodes[norm];
    const current = existing && existing.type === 'file' ? existing.content ?? '' : '';
    return this.writeFile(norm, current + text, owner, 'utf8');
  }

  public ensureDir(dirPath: string, owner = 'alex'): VFSNode {
    const norm = normalizePath(dirPath);
    if (this.nodes[norm]) {
      if (this.nodes[norm].type !== 'dir') {
        throw new Error(`File exists where directory expected: ${norm}`);
      }
      return this.nodes[norm];
    }
    const parts = norm.split('/').filter(Boolean);
    let current = '';
    const now = Date.now();
    for (const part of parts) {
      current += '/' + part;
      if (!this.nodes[current]) {
        this.nodes[current] = {
          path: current,
          name: part,
          type: 'dir',
          mimeType: 'inode/directory',
          permissions: 'drwxr-xr-x',
          owner,
          size: 0,
          createdAt: now,
          updatedAt: now,
        };
      }
    }
    return this.nodes[norm];
  }

  public mkdir(dirPath: string, recursive = false, owner = 'alex'): VFSNode {
    const norm = normalizePath(dirPath);
    if (this.nodes[norm]) {
      if (recursive && this.nodes[norm].type === 'dir') return this.nodes[norm];
      throw new Error(`File exists: ${norm}`);
    }
    const parent = parentPath(norm);
    if (!recursive && !this.nodes[parent]) {
      throw new Error(`No such directory: ${parent}`);
    }
    return this.ensureDir(norm, owner);
  }

  public rm(targetPath: string, recursive = false): void {
    const norm = normalizePath(targetPath);
    if (norm === '/') throw new Error('Cannot remove root directory');
    const node = this.nodes[norm];
    if (!node) throw new Error(`No such file or directory: ${norm}`);
    if (node.type === 'dir') {
      const children = this.readdir(norm);
      if (children.length > 0 && !recursive) {
        throw new Error(`Directory not empty: ${norm}`);
      }
      const prefix = norm + '/';
      for (const key of Object.keys(this.nodes)) {
        if (key === norm || key.startsWith(prefix)) {
          delete this.nodes[key];
        }
      }
    } else {
      delete this.nodes[norm];
    }
  }

  public mv(srcPath: string, destPath: string, owner = 'alex'): void {
    const src = normalizePath(srcPath);
    let dest = normalizePath(destPath);
    const srcNode = this.nodes[src];
    if (!srcNode) throw new Error(`No such file or directory: ${src}`);
    if (src === '/') throw new Error('Cannot move root directory');

    const destNode = this.nodes[dest];
    if (destNode && destNode.type === 'dir') {
      dest = normalizePath(dest + '/' + srcNode.name);
    }

    this.cp(src, dest, true, owner);
    this.rm(src, true);
  }

  public cp(srcPath: string, destPath: string, recursive = false, owner = 'alex'): void {
    const src = normalizePath(srcPath);
    let dest = normalizePath(destPath);
    const srcNode = this.nodes[src];
    if (!srcNode) throw new Error(`No such file or directory: ${src}`);

    const destNode = this.nodes[dest];
    if (destNode && destNode.type === 'dir') {
      dest = normalizePath(dest + '/' + srcNode.name);
    }

    if (srcNode.type === 'file') {
      this.writeFile(dest, srcNode.content ?? '', owner, srcNode.encoding ?? 'utf8');
      return;
    }

    if (!recursive) {
      throw new Error(`Omitting directory: ${src}`);
    }

    this.ensureDir(dest, owner);
    const prefix = src === '/' ? '/' : src + '/';
    for (const node of Object.values(this.nodes)) {
      if (node.path.startsWith(prefix)) {
        const rel = node.path.slice(prefix.length);
        const newPath = normalizePath(dest + '/' + rel);
        if (node.type === 'dir') {
          this.ensureDir(newPath, owner);
        } else {
          this.writeFile(newPath, node.content ?? '', owner, node.encoding ?? 'utf8');
        }
      }
    }
  }

  public chmod(targetPath: string, permissions: string): void {
    const norm = normalizePath(targetPath);
    const node = this.nodes[norm];
    if (!node) throw new Error(`No such file or directory: ${norm}`);
    node.permissions = permissions;
    node.updatedAt = Date.now();
  }

  public find(baseDir: string, query?: string): VFSNode[] {
    const norm = normalizePath(baseDir);
    const base = this.nodes[norm];
    if (!base) throw new Error(`No such directory: ${norm}`);
    const prefix = norm === '/' ? '/' : norm + '/';
    const lowerQ = query?.toLowerCase();
    return Object.values(this.nodes)
      .filter((n) => n.path === norm || n.path.startsWith(prefix))
      .filter((n) => !lowerQ || n.name.toLowerCase().includes(lowerQ) || n.path.toLowerCase().includes(lowerQ))
      .sort((a, b) => a.path.localeCompare(b.path));
  }

  public listAllFiles(): VFSNode[] {
    return Object.values(this.nodes).filter((n) => n.type === 'file');
  }

  public totalUsageBytes(): number {
    return Object.values(this.nodes).reduce((sum, n) => sum + (n.size || 0), 0);
  }
}
