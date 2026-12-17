import type { AppDefinition, CustomAppManifest, UserProfile, WallpaperOption } from '../types/os';

export const WALLPAPERS: WallpaperOption[] = [
  {
    id: 'alpine-obsidian',
    name: 'Alpine Twilight',
    url: '/src/assets/images/wallpaper_alpine_obsidian_1797504877514.jpg',
    tone: 'dark',
  },
  {
    id: 'cobalt-dunes',
    name: 'Cobalt Glass',
    url: '/src/assets/images/wallpaper_cobalt_dunes_1797504879036.jpg',
    tone: 'dark',
  },
  {
    id: 'alabaster-horizon',
    name: 'Alabaster Horizon',
    url: '/src/assets/images/wallpaper_alabaster_horizon_1797504877985.jpg',
    tone: 'light',
  },
];

export const DEFAULT_USERS: UserProfile[] = [
  {
    id: 'alex',
    username: 'alex',
    displayName: 'Alex Mercer',
    role: 'Admin',
    avatar: '/src/assets/images/avatar_alex_mercer_1797504878411.jpg',
    homeDir: '/home/alex',
  },
  {
    id: 'nova',
    username: 'nova',
    displayName: 'Nova Lin',
    role: 'Standard',
    avatar: '/src/assets/images/avatar_nova_lin_1797504877126.jpg',
    pin: '1234',
    homeDir: '/home/nova',
  },
];

export const BUILTIN_APPS: AppDefinition[] = [
  {
    id: 'files',
    name: 'File Manager',
    shortName: 'Files',
    description: 'Browse, edit, upload, and export your persistent OPFS disk.',
    category: 'System',
    defaultWidth: 860,
    defaultHeight: 540,
    accent: '#3B82F6',
  },
  {
    id: 'terminal',
    name: 'Terminal',
    shortName: 'Terminal',
    description: 'POSIX shell with xterm.js, pipes, JavaScript, and Python WASM.',
    category: 'Developer',
    defaultWidth: 780,
    defaultHeight: 500,
    accent: '#10B981',
  },
  {
    id: 'editor',
    name: 'Code Editor',
    shortName: 'Code',
    description: 'Multi-tab IDE with JS Worker and Python WASM execution.',
    category: 'Developer',
    defaultWidth: 920,
    defaultHeight: 580,
    accent: '#6366F1',
  },
  {
    id: 'notes',
    name: 'Notes Studio',
    shortName: 'Notes',
    description: 'Markdown notebook synced directly with your home directory.',
    category: 'Productivity',
    defaultWidth: 800,
    defaultHeight: 520,
    accent: '#F59E0B',
  },
  {
    id: 'browser',
    name: 'Web & API Lab',
    shortName: 'Browser',
    description: 'Tabbed VFS/web browser combined with a live REST API tester.',
    category: 'Developer',
    defaultWidth: 920,
    defaultHeight: 580,
    accent: '#0EA5E9',
  },
  {
    id: 'paint',
    name: 'Pixel Paint & Media',
    shortName: 'Studio',
    description: 'Canvas pixel & brush drawing tool paired with VFS media viewer.',
    category: 'Creative',
    defaultWidth: 880,
    defaultHeight: 560,
    accent: '#EC4899',
  },
  {
    id: 'audio',
    name: 'Audio Synth & Player',
    shortName: 'Audio',
    description: 'Web Audio polyphonic synthesizer, step sequencer, and FFT visualizer.',
    category: 'Creative',
    defaultWidth: 820,
    defaultHeight: 540,
    accent: '#8B5CF6',
  },
  {
    id: 'calendar',
    name: 'Calendar & Clock',
    shortName: 'Calendar',
    description: 'Monthly event planner, world clocks, stopwatch, and timer.',
    category: 'Productivity',
    defaultWidth: 780,
    defaultHeight: 520,
    accent: '#EF4444',
  },
  {
    id: 'calculator',
    name: 'Calculator',
    shortName: 'Calc',
    description: 'Scientific calculator with expression tape and keyboard support.',
    category: 'Productivity',
    defaultWidth: 380,
    defaultHeight: 520,
    accent: '#64748B',
  },
  {
    id: 'monitor',
    name: 'System Monitor',
    shortName: 'Monitor',
    description: 'Live process manager, OPFS storage telemetry, and kernel logs.',
    category: 'System',
    defaultWidth: 840,
    defaultHeight: 540,
    accent: '#14B8A6',
  },
  {
    id: 'store',
    name: 'App Store & SDK',
    shortName: 'Store',
    description: 'Install curated apps or build sandboxed apps with AetherSDK.',
    category: 'System',
    defaultWidth: 860,
    defaultHeight: 560,
    accent: '#2563EB',
  },
  {
    id: 'settings',
    name: 'System Settings',
    shortName: 'Settings',
    description: 'Appearance, profiles, disk ZIP snapshots, PWA install, and shortcuts.',
    category: 'System',
    defaultWidth: 820,
    defaultHeight: 540,
    accent: '#475569',
  },
];

export const STORE_CATALOG: CustomAppManifest[] = [
  {
    id: 'pomodoro-focus',
    name: 'Focus Timer',
    description: 'Distraction-free 25/5 Pomodoro timer with OS notifications.',
    category: 'Productivity',
    version: '1.2.0',
    author: 'Aether Labs',
    accentColor: '#EF4444',
    installedAt: 0,
    htmlCode: `<!doctype html>
<html>
<head>
<style>
  body { margin: 0; font-family: system-ui, sans-serif; background: #0f172a; color: #f8fafc; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; gap: 16px; }
  .time { font-size: 56px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
  .mode { font-size: 13px; color: #94a3b8; }
  .row { display: flex; gap: 10px; }
  button { padding: 8px 18px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.14); background: #1e293b; color: #f8fafc; cursor: pointer; font-weight: 500; }
  button.primary { background: #2563eb; border-color: #3b82f6; }
</style>
</head>
<body>
  <div class="mode" id="mode">Focus Session</div>
  <div class="time" id="display">25:00</div>
  <div class="row">
    <button class="primary" id="toggle">Start</button>
    <button id="reset">Reset</button>
    <button id="switch">Break (5m)</button>
  </div>
  <script>
    let seconds = 25 * 60;
    let running = false;
    let timer = null;
    const el = document.getElementById('display');
    const toggle = document.getElementById('toggle');
    function render() {
      const m = String(Math.floor(seconds / 60)).padStart(2, '0');
      const s = String(seconds % 60).padStart(2, '0');
      el.textContent = m + ':' + s;
    }
    toggle.onclick = () => {
      running = !running;
      toggle.textContent = running ? 'Pause' : 'Start';
      if (running) {
        timer = setInterval(() => {
          if (seconds > 0) { seconds--; render(); }
          else {
            clearInterval(timer); running = false; toggle.textContent = 'Start';
            window.AetherSDK?.notify('Focus Timer', 'Session complete!');
          }
        }, 1000);
      } else { clearInterval(timer); }
    };
    document.getElementById('reset').onclick = () => {
      clearInterval(timer); running = false; toggle.textContent = 'Start';
      seconds = 25 * 60; document.getElementById('mode').textContent = 'Focus Session'; render();
    };
    document.getElementById('switch').onclick = () => {
      clearInterval(timer); running = false; toggle.textContent = 'Start';
      seconds = 5 * 60; document.getElementById('mode').textContent = 'Short Break'; render();
    };
  </script>
</body>
</html>`,
  },
  {
    id: 'json-workbench',
    name: 'JSON Workbench',
    description: 'Format, minify, and validate JSON payloads offline.',
    category: 'Developer',
    version: '1.0.4',
    author: 'Aether Labs',
    accentColor: '#10B981',
    installedAt: 0,
    htmlCode: `<!doctype html>
<html>
<head>
<style>
  body { margin: 0; font-family: system-ui, sans-serif; background: #0f172a; color: #f8fafc; display: flex; flex-direction: column; height: 100vh; padding: 14px; box-sizing: border-box; gap: 10px; }
  .bar { display: flex; gap: 8px; align-items: center; }
  button { padding: 6px 14px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.12); background: #1e293b; color: #f8fafc; cursor: pointer; font-size: 13px; }
  button.primary { background: #10b981; color: #052e16; font-weight: 600; border: none; }
  textarea { flex: 1; background: #020617; color: #e2e8f0; border: 1px solid rgba(255,255,255,0.12); border-radius: 8px; padding: 12px; font-family: monospace; font-size: 13px; resize: none; }
  .status { font-size: 12px; color: #94a3b8; }
</style>
</head>
<body>
  <div class="bar">
    <button class="primary" id="fmt">Format</button>
    <button id="min">Minify</button>
    <button id="save">Save to VFS</button>
    <span class="status" id="status">Ready</span>
  </div>
  <textarea id="input">{"os":"AetherOS","storage":"OPFS","runtimes":["JS","Pyodide"]}</textarea>
  <script>
    const input = document.getElementById('input');
    const status = document.getElementById('status');
    document.getElementById('fmt').onclick = () => {
      try { input.value = JSON.stringify(JSON.parse(input.value), null, 2); status.textContent = 'Valid JSON formatted'; }
      catch (e) { status.textContent = 'Error: ' + e.message; }
    };
    document.getElementById('min').onclick = () => {
      try { input.value = JSON.stringify(JSON.parse(input.value)); status.textContent = 'Minified'; }
      catch (e) { status.textContent = 'Error: ' + e.message; }
    };
    document.getElementById('save').onclick = async () => {
      if (!window.AetherSDK) return;
      await window.AetherSDK.writeFile('/home/alex/Documents/formatted.json', input.value);
      window.AetherSDK.notify('JSON Workbench', 'Saved /home/alex/Documents/formatted.json');
      status.textContent = 'Saved to VFS';
    };
  </script>
</body>
</html>`,
  },
  {
    id: 'snake-arcade',
    name: 'Grid Snake',
    description: 'Classic 60fps canvas arcade game with high-score saving.',
    category: 'Games',
    version: '1.1.0',
    author: 'Aether Arcade',
    accentColor: '#F59E0B',
    installedAt: 0,
    htmlCode: `<!doctype html>
<html>
<head>
<style>
  body { margin: 0; background: #090d16; color: #f8fafc; font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; gap: 10px; }
  canvas { border: 1px solid rgba(255,255,255,0.16); border-radius: 8px; background: #0f172a; }
  .hud { display: flex; gap: 20px; font-size: 13px; color: #cbd5e1; font-variant-numeric: tabular-nums; }
  button { padding: 6px 14px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.15); background: #1e293b; color: #fff; cursor: pointer; }
</style>
</head>
<body>
  <div class="hud">
    <span>Score: <strong id="score">0</strong></span>
    <span>Use Arrow Keys</span>
    <button id="restart">Restart</button>
  </div>
  <canvas id="c" width="320" height="320"></canvas>
  <script>
    const ctx = document.getElementById('c').getContext('2d');
    const grid = 16;
    let snake = [{x:8,y:8},{x:7,y:8}];
    let dir = {x:1,y:0};
    let food = {x:12,y:8};
    let score = 0;
    function reset() {
      snake = [{x:8,y:8},{x:7,y:8}]; dir = {x:1,y:0}; score = 0;
      document.getElementById('score').textContent = '0';
      food = {x: Math.floor(Math.random()*20), y: Math.floor(Math.random()*20)};
    }
    document.getElementById('restart').onclick = reset;
    window.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' && dir.y === 0) dir = {x:0,y:-1};
      if (e.key === 'ArrowDown' && dir.y === 0) dir = {x:0,y:1};
      if (e.key === 'ArrowLeft' && dir.x === 0) dir = {x:-1,y:0};
      if (e.key === 'ArrowRight' && dir.x === 0) dir = {x:1,y:0};
    });
    setInterval(() => {
      const head = {x: (snake[0].x + dir.x + 20) % 20, y: (snake[0].y + dir.y + 20) % 20};
      if (snake.some(s => s.x === head.x && s.y === head.y)) { reset(); return; }
      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        score += 10; document.getElementById('score').textContent = String(score);
        food = {x: Math.floor(Math.random()*20), y: Math.floor(Math.random()*20)};
      } else { snake.pop(); }
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0,0,320,320);
      ctx.fillStyle = '#f59e0b'; ctx.fillRect(food.x*grid+2, food.y*grid+2, grid-4, grid-4);
      ctx.fillStyle = '#3b82f6';
      snake.forEach((s, i) => { ctx.fillStyle = i === 0 ? '#60a5fa' : '#3b82f6'; ctx.fillRect(s.x*grid+1, s.y*grid+1, grid-2, grid-2); });
    }, 115);
  </script>
</body>
</html>`,
  },
];

export const KEYBOARD_SHORTCUTS = [
  { keys: 'Ctrl / Cmd + K', action: 'Open Global Command Palette' },
  { keys: 'Alt + 1 .. 4', action: 'Switch Virtual Desktop Workspace' },
  { keys: 'Alt + L', action: 'Lock Workstation Screen' },
  { keys: 'Drag Window to Edge', action: 'Snap Half or Maximize Window' },
  { keys: 'Double-Click Titlebar', action: 'Toggle Window Maximize' },
];
