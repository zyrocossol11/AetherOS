import type { AppId, WindowProcess } from '../types/os';
import { formatBytes, normalizePath, resolvePath, VFSEngine } from './vfsCore';

export interface ShellContext {
  vfs: VFSEngine;
  onMutate?: () => void;
  cwd: string;
  env: Record<string, string>;
  processes: WindowProcess[];
  onOpenApp?: (appId: AppId, launchPath?: string) => void;
  onKillPid?: (pid: number) => boolean;
  onRunJS?: (code: string, cwd: string) => Promise<{ stdout: string; stderr: string }>;
  onRunPython?: (code: string, cwd: string) => Promise<{ stdout: string; stderr: string }>;
}

export interface ShellResult {
  stdout: string;
  stderr: string;
  clear?: boolean;
  exitCode: number;
  cwd: string;
}

export function tokenizeCommand(input: string, env: Record<string, string>): string[] {
  const tokens: string[] = [];
  let current = '';
  let inSingle = false;
  let inDouble = false;
  let hasToken = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '\\' && !inSingle && i + 1 < input.length) {
      current += input[++i];
      hasToken = true;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      hasToken = true;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      hasToken = true;
      continue;
    }
    if (!inSingle && !inDouble && (ch === ' ' || ch === '\t')) {
      if (hasToken) {
        tokens.push(current);
        current = '';
        hasToken = false;
      }
      continue;
    }
    if (!inSingle && !inDouble && (ch === '|' || ch === '>')) {
      if (hasToken) {
        tokens.push(current);
        current = '';
        hasToken = false;
      }
      if (ch === '>' && input[i + 1] === '>') {
        tokens.push('>>');
        i++;
      } else {
        tokens.push(ch);
      }
      continue;
    }
    if (!inSingle && ch === '$') {
      const match = input.slice(i + 1).match(/^[A-Za-z_][A-Za-z0-9_]*/);
      if (match) {
        current += env[match[0]] ?? '';
        i += match[0].length;
        hasToken = true;
        continue;
      }
    }
    current += ch;
    hasToken = true;
  }

  if (hasToken) {
    tokens.push(current);
  }
  return tokens;
}

export function splitStatements(line: string): Array<{ cmd: string; op: ';' | '&&' | null }> {
  const statements: Array<{ cmd: string; op: ';' | '&&' | null }> = [];
  let buf = '';
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === ';') {
        if (buf.trim()) statements.push({ cmd: buf.trim(), op: ';' });
        buf = '';
        continue;
      }
      if (ch === '&' && line[i + 1] === '&') {
        if (buf.trim()) statements.push({ cmd: buf.trim(), op: '&&' });
        buf = '';
        i++;
        continue;
      }
    }
    buf += ch;
  }
  if (buf.trim()) statements.push({ cmd: buf.trim(), op: null });
  return statements;
}

export async function executeShellLine(rawLine: string, ctx: ShellContext): Promise<ShellResult> {
  const trimmed = rawLine.trim();
  if (!trimmed || trimmed.startsWith('#')) {
    return { stdout: '', stderr: '', exitCode: 0, cwd: ctx.cwd };
  }

  const stmts = splitStatements(trimmed);
  let outAll = '';
  let errAll = '';
  let lastCode = 0;
  let clearFlag = false;

  for (const stmt of stmts) {
    const res = await executePipeline(stmt.cmd, ctx);
    if (res.clear) clearFlag = true;
    outAll += res.stdout;
    errAll += res.stderr;
    lastCode = res.exitCode;
    ctx.cwd = res.cwd;
    if (stmt.op === '&&' && res.exitCode !== 0) {
      break;
    }
  }

  return {
    stdout: outAll,
    stderr: errAll,
    clear: clearFlag,
    exitCode: lastCode,
    cwd: ctx.cwd,
  };
}

async function executePipeline(statement: string, ctx: ShellContext): Promise<ShellResult> {
  const tokens = tokenizeCommand(statement, ctx.env);
  if (tokens.length === 0) {
    return { stdout: '', stderr: '', exitCode: 0, cwd: ctx.cwd };
  }

  // Split by pipe '|'
  const segments: string[][] = [];
  let currentSeg: string[] = [];
  for (const tok of tokens) {
    if (tok === '|') {
      segments.push(currentSeg);
      currentSeg = [];
    } else {
      currentSeg.push(tok);
    }
  }
  segments.push(currentSeg);

  let stdin = '';
  let stderr = '';
  let exitCode = 0;
  let clear = false;

  for (let idx = 0; idx < segments.length; idx++) {
    let seg = segments[idx];
    let redirectMode: '>' | '>>' | null = null;
    let redirectTarget: string | null = null;

    const redirIdx = seg.findIndex((t) => t === '>' || t === '>>');
    if (redirIdx !== -1) {
      redirectMode = seg[redirIdx] as '>' | '>>';
      redirectTarget = seg[redirIdx + 1] ?? null;
      seg = seg.slice(0, redirIdx);
    }

    if (seg.length === 0) continue;

    const res = await runBuiltin(seg, stdin, ctx);
    if (res.clear) clear = true;
    stderr += res.stderr;
    exitCode = res.exitCode;

    if (redirectMode && redirectTarget) {
      const targetPath = resolvePath(ctx.cwd, redirectTarget, ctx.env.HOME || '/home/alex');
      if (redirectMode === '>') {
        ctx.vfs.writeFile(targetPath, res.stdout, ctx.env.USER || 'alex');
      } else {
        ctx.vfs.appendFile(targetPath, res.stdout, ctx.env.USER || 'alex');
      }
      ctx.onMutate?.();
      stdin = '';
    } else {
      stdin = res.stdout;
    }
  }

  return {
    stdout: stdin,
    stderr,
    clear,
    exitCode,
    cwd: ctx.cwd,
  };
}

async function runBuiltin(
  args: string[],
  stdin: string,
  ctx: ShellContext
): Promise<{ stdout: string; stderr: string; exitCode: number; clear?: boolean }> {
  const cmd = args[0];
  const rest = args.slice(1);
  const home = ctx.env.HOME || '/home/alex';
  const user = ctx.env.USER || 'alex';

  const fail = (msg: string) => ({ stdout: '', stderr: `${cmd}: ${msg}\n`, exitCode: 1 });

  switch (cmd) {
    case 'help': {
      return {
        stdout: [
          'AetherOS POSIX Shell — Available Commands:',
          '  Navigation   : pwd, cd, ls [-la], find [dir] [query], tree',
          '  Files        : cat, touch, mkdir [-p], rm [-r], cp [-r], mv, head, tail, wc',
          '  Text & Pipes : echo, grep <pattern> [file], | (pipe), > / >> (redirect)',
          '  System       : whoami, uname [-a], date, env, export K=V, ps, kill <pid>, clear',
          '  Runtimes     : node <file.js> | node -e "code", python <file.py> | python -c "code"',
          '  Desktop      : open <app|file>',
          '',
        ].join('\n'),
        stderr: '',
        exitCode: 0,
      };
    }

    case 'clear':
      return { stdout: '', stderr: '', exitCode: 0, clear: true };

    case 'pwd':
      return { stdout: `${ctx.cwd}\n`, stderr: '', exitCode: 0 };

    case 'whoami':
      return { stdout: `${user}\n`, stderr: '', exitCode: 0 };

    case 'date':
      return { stdout: `${new Date().toString()}\n`, stderr: '', exitCode: 0 };

    case 'uname': {
      const all = rest.includes('-a');
      return {
        stdout: all
          ? 'AetherOS aether-workstation 6.1.0-wasm #1 SMP WebAssembly x86_64/wasm32\n'
          : 'AetherOS\n',
        stderr: '',
        exitCode: 0,
      };
    }

    case 'env':
      return {
        stdout: Object.entries(ctx.env)
          .map(([k, v]) => `${k}=${v}`)
          .join('\n') + '\n',
        stderr: '',
        exitCode: 0,
      };

    case 'export': {
      for (const item of rest) {
        const eq = item.indexOf('=');
        if (eq > 0) {
          ctx.env[item.slice(0, eq)] = item.slice(eq + 1);
        }
      }
      return { stdout: '', stderr: '', exitCode: 0 };
    }

    case 'echo':
      return { stdout: rest.join(' ') + '\n', stderr: '', exitCode: 0 };

    case 'cd': {
      const target = rest[0] || home;
      const resolved = resolvePath(ctx.cwd, target, home);
      const node = ctx.vfs.stat(resolved);
      if (!node) return fail(`no such file or directory: ${target}`);
      if (node.type !== 'dir') return fail(`not a directory: ${target}`);
      ctx.cwd = resolved;
      ctx.env.PWD = resolved;
      return { stdout: '', stderr: '', exitCode: 0 };
    }

    case 'ls': {
      const flags = rest.filter((a) => a.startsWith('-')).join('');
      const long = flags.includes('l');
      const all = flags.includes('a');
      const targets = rest.filter((a) => !a.startsWith('-'));
      const target = targets[0] ? resolvePath(ctx.cwd, targets[0], home) : ctx.cwd;
      const stat = ctx.vfs.stat(target);
      if (!stat) return fail(`cannot access '${targets[0] || target}': No such file or directory`);
      const items = stat.type === 'dir' ? ctx.vfs.readdir(target) : [stat];
      const filtered = all ? items : items.filter((i) => !i.name.startsWith('.'));
      if (long) {
        const lines = filtered.map((item) => {
          const dt = new Date(item.updatedAt).toISOString().slice(0, 16).replace('T', ' ');
          const sizeStr = formatBytes(item.size).padStart(8);
          return `${item.permissions}  ${item.owner.padEnd(6)} ${sizeStr}  ${dt}  ${item.name}${item.type === 'dir' ? '/' : ''}`;
        });
        return { stdout: lines.join('\n') + (lines.length ? '\n' : ''), stderr: '', exitCode: 0 };
      }
      const names = filtered.map((i) => (i.type === 'dir' ? `${i.name}/` : i.name));
      return { stdout: names.join('  ') + (names.length ? '\n' : ''), stderr: '', exitCode: 0 };
    }

    case 'tree': {
      const target = rest[0] ? resolvePath(ctx.cwd, rest[0], home) : ctx.cwd;
      if (!ctx.vfs.exists(target)) return fail(`no such directory: ${target}`);
      const nodes = ctx.vfs.find(target);
      const lines = nodes.map((n) => {
        if (n.path === target) return target;
        const rel = n.path.slice(target === '/' ? 1 : target.length + 1);
        const depth = rel.split('/').length - 1;
        return `${'  '.repeat(depth)}├─ ${n.name}${n.type === 'dir' ? '/' : ''}`;
      });
      return { stdout: lines.join('\n') + '\n', stderr: '', exitCode: 0 };
    }

    case 'cat': {
      if (rest.length === 0) return { stdout: stdin, stderr: '', exitCode: 0 };
      let out = '';
      for (const file of rest) {
        const p = resolvePath(ctx.cwd, file, home);
        try {
          out += ctx.vfs.readText(p);
          if (!out.endsWith('\n')) out += '\n';
        } catch (err) {
          return fail((err as Error).message);
        }
      }
      return { stdout: out, stderr: '', exitCode: 0 };
    }

    case 'touch': {
      if (rest.length === 0) return fail('missing file operand');
      for (const file of rest) {
        const p = resolvePath(ctx.cwd, file, home);
        if (!ctx.vfs.exists(p)) {
          ctx.vfs.writeFile(p, '', user);
        } else {
          const existing = ctx.vfs.stat(p);
          if (existing && existing.type === 'file') {
            ctx.vfs.writeFile(p, existing.content ?? '', user, existing.encoding ?? 'utf8');
          }
        }
      }
      ctx.onMutate?.();
      return { stdout: '', stderr: '', exitCode: 0 };
    }

    case 'mkdir': {
      const recursive = rest.includes('-p');
      const dirs = rest.filter((a) => !a.startsWith('-'));
      if (dirs.length === 0) return fail('missing operand');
      for (const dir of dirs) {
        const p = resolvePath(ctx.cwd, dir, home);
        try {
          ctx.vfs.mkdir(p, recursive, user);
        } catch (err) {
          return fail((err as Error).message);
        }
      }
      ctx.onMutate?.();
      return { stdout: '', stderr: '', exitCode: 0 };
    }

    case 'rm': {
      const recursive = rest.some((a) => a.startsWith('-') && (a.includes('r') || a.includes('R')));
      const targets = rest.filter((a) => !a.startsWith('-'));
      if (targets.length === 0) return fail('missing operand');
      for (const target of targets) {
        const p = resolvePath(ctx.cwd, target, home);
        try {
          ctx.vfs.rm(p, recursive);
        } catch (err) {
          return fail((err as Error).message);
        }
      }
      ctx.onMutate?.();
      return { stdout: '', stderr: '', exitCode: 0 };
    }

    case 'cp': {
      const recursive = rest.some((a) => a.startsWith('-') && (a.includes('r') || a.includes('R')));
      const paths = rest.filter((a) => !a.startsWith('-'));
      if (paths.length < 2) return fail('missing destination file operand');
      try {
        ctx.vfs.cp(resolvePath(ctx.cwd, paths[0], home), resolvePath(ctx.cwd, paths[1], home), recursive, user);
        ctx.onMutate?.();
        return { stdout: '', stderr: '', exitCode: 0 };
      } catch (err) {
        return fail((err as Error).message);
      }
    }

    case 'mv': {
      const paths = rest.filter((a) => !a.startsWith('-'));
      if (paths.length < 2) return fail('missing destination file operand');
      try {
        ctx.vfs.mv(resolvePath(ctx.cwd, paths[0], home), resolvePath(ctx.cwd, paths[1], home), user);
        ctx.onMutate?.();
        return { stdout: '', stderr: '', exitCode: 0 };
      } catch (err) {
        return fail((err as Error).message);
      }
    }

    case 'find': {
      const dirArg = rest[0] ? resolvePath(ctx.cwd, rest[0], home) : ctx.cwd;
      const query = rest[1];
      try {
        const matches = ctx.vfs.find(dirArg, query);
        return {
          stdout: matches.map((m) => m.path).join('\n') + (matches.length ? '\n' : ''),
          stderr: '',
          exitCode: 0,
        };
      } catch (err) {
        return fail((err as Error).message);
      }
    }

    case 'grep': {
      const ignoreCase = rest.includes('-i');
      const positional = rest.filter((a) => !a.startsWith('-'));
      const pattern = positional[0];
      if (!pattern) return fail('missing search pattern');
      let sourceText = stdin;
      if (positional[1]) {
        try {
          sourceText = ctx.vfs.readText(resolvePath(ctx.cwd, positional[1], home));
        } catch (err) {
          return fail((err as Error).message);
        }
      }
      const regex = new RegExp(pattern, ignoreCase ? 'i' : '');
      const matched = sourceText
        .split('\n')
        .filter((line) => regex.test(line));
      return {
        stdout: matched.join('\n') + (matched.length ? '\n' : ''),
        stderr: '',
        exitCode: matched.length ? 0 : 1,
      };
    }

    case 'head':
    case 'tail': {
      const nIdx = rest.indexOf('-n');
      const count = nIdx !== -1 && rest[nIdx + 1] ? parseInt(rest[nIdx + 1], 10) || 10 : 10;
      const fileArg = rest.find((a, i) => !a.startsWith('-') && (nIdx === -1 || i !== nIdx + 1));
      let text = stdin;
      if (fileArg) {
        try {
          text = ctx.vfs.readText(resolvePath(ctx.cwd, fileArg, home));
        } catch (err) {
          return fail((err as Error).message);
        }
      }
      const lines = text.replace(/\n$/, '').split('\n');
      const sliced = cmd === 'head' ? lines.slice(0, count) : lines.slice(-count);
      return { stdout: sliced.join('\n') + '\n', stderr: '', exitCode: 0 };
    }

    case 'wc': {
      let text = stdin;
      const fileArg = rest.find((a) => !a.startsWith('-'));
      if (fileArg) {
        try {
          text = ctx.vfs.readText(resolvePath(ctx.cwd, fileArg, home));
        } catch (err) {
          return fail((err as Error).message);
        }
      }
      const lines = text === '' ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
      const words = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
      const bytes = new TextEncoder().encode(text).length;
      return { stdout: `${lines}  ${words}  ${bytes}${fileArg ? ' ' + fileArg : ''}\n`, stderr: '', exitCode: 0 };
    }

    case 'chmod': {
      if (rest.length < 2) return fail('missing operand');
      try {
        ctx.vfs.chmod(resolvePath(ctx.cwd, rest[1], home), rest[0]);
        ctx.onMutate?.();
        return { stdout: '', stderr: '', exitCode: 0 };
      } catch (err) {
        return fail((err as Error).message);
      }
    }

    case 'ps': {
      const header = 'PID    WS   MEM      APP         TITLE';
      const rows = ctx.processes.map(
        (p) =>
          `${String(p.pid).padEnd(6)} ${String(p.workspaceId).padEnd(4)} ${String(p.memoryMb + 'MB').padEnd(8)} ${String(p.appId).padEnd(11)} ${p.title}`
      );
      return { stdout: [header, ...rows].join('\n') + '\n', stderr: '', exitCode: 0 };
    }

    case 'kill': {
      const pid = parseInt(rest[0], 10);
      if (isNaN(pid)) return fail('invalid PID');
      const ok = ctx.onKillPid?.(pid);
      if (!ok) return fail(`(${pid}) - No such process`);
      return { stdout: `Terminated process ${pid}\n`, stderr: '', exitCode: 0 };
    }

    case 'open': {
      const target = rest[0];
      if (!target) return fail('specify an app id or file path');
      const appNames: Record<string, AppId> = {
        files: 'files',
        terminal: 'terminal',
        code: 'editor',
        editor: 'editor',
        notes: 'notes',
        calc: 'calculator',
        calculator: 'calculator',
        monitor: 'monitor',
        browser: 'browser',
        paint: 'paint',
        audio: 'audio',
        calendar: 'calendar',
        store: 'store',
        settings: 'settings',
      };
      if (appNames[target]) {
        ctx.onOpenApp?.(appNames[target]);
        return { stdout: `Opened ${target}\n`, stderr: '', exitCode: 0 };
      }
      const resolved = resolvePath(ctx.cwd, target, home);
      const node = ctx.vfs.stat(resolved);
      if (!node) return fail(`no such app or file: ${target}`);
      if (node.type === 'dir') {
        ctx.onOpenApp?.('files', resolved);
      } else if (node.name.endsWith('.md')) {
        ctx.onOpenApp?.('notes', resolved);
      } else if (/\.(png|jpg|jpeg|svg)$/i.test(node.name)) {
        ctx.onOpenApp?.('paint', resolved);
      } else {
        ctx.onOpenApp?.('editor', resolved);
      }
      return { stdout: `Opened ${resolved}\n`, stderr: '', exitCode: 0 };
    }

    case 'node':
    case 'js': {
      if (!ctx.onRunJS) return fail('JS runtime unavailable');
      let code = '';
      if (rest[0] === '-e') {
        code = rest.slice(1).join(' ');
      } else if (rest[0]) {
        const p = resolvePath(ctx.cwd, rest[0], home);
        try {
          code = ctx.vfs.readText(p);
        } catch (err) {
          return fail((err as Error).message);
        }
      } else if (stdin) {
        code = stdin;
      } else {
        return fail('usage: node <file.js> | node -e "code"');
      }
      const res = await ctx.onRunJS(code, ctx.cwd);
      return {
        stdout: res.stdout,
        stderr: res.stderr,
        exitCode: res.stderr ? 1 : 0,
      };
    }

    case 'python':
    case 'python3':
    case 'py': {
      if (!ctx.onRunPython) return fail('Python WASM runtime unavailable');
      let code = '';
      if (rest[0] === '-c') {
        code = rest.slice(1).join(' ');
      } else if (rest[0]) {
        const p = resolvePath(ctx.cwd, rest[0], home);
        try {
          code = ctx.vfs.readText(p);
        } catch (err) {
          return fail((err as Error).message);
        }
      } else if (stdin) {
        code = stdin;
      } else {
        return fail('usage: python <file.py> | python -c "code"');
      }
      const res = await ctx.onRunPython(code, ctx.cwd);
      return {
        stdout: res.stdout,
        stderr: res.stderr,
        exitCode: res.stderr ? 1 : 0,
      };
    }

    default:
      return { stdout: '', stderr: `${cmd}: command not found (type 'help' for commands)\n`, exitCode: 127 };
  }
}

export function getAutocompleteCandidates(prefix: string, cwd: string, vfs: VFSEngine, home = '/home/alex'): string[] {
  const builtins = [
    'help', 'clear', 'pwd', 'whoami', 'date', 'uname', 'env', 'export', 'echo',
    'cd', 'ls', 'tree', 'cat', 'touch', 'mkdir', 'rm', 'cp', 'mv', 'find',
    'grep', 'head', 'tail', 'wc', 'chmod', 'ps', 'kill', 'open', 'node', 'python',
  ];
  const parts = prefix.split(/\s+/);
  if (parts.length <= 1) {
    return builtins.filter((b) => b.startsWith(prefix)).sort();
  }
  const last = parts[parts.length - 1];
  const dirPart = last.includes('/') ? last.slice(0, last.lastIndexOf('/') + 1) : '';
  const namePart = last.includes('/') ? last.slice(last.lastIndexOf('/') + 1) : last;
  const targetDir = dirPart ? resolvePath(cwd, dirPart, home) : normalizePath(cwd);
  try {
    return vfs
      .readdir(targetDir)
      .filter((n) => n.name.startsWith(namePart))
      .map((n) => dirPart + n.name + (n.type === 'dir' ? '/' : ''));
  } catch {
    return [];
  }
}
