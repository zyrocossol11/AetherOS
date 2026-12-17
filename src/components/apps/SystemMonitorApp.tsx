import React, { useEffect, useRef, useState } from 'react';
import { HardDrive, Trash2, XCircle } from 'lucide-react';
import { useOS } from '../../os/kernel';
import { formatBytes } from '../../os/vfsCore';
import { vfs } from '../../os/vfsStorage';

export const SystemMonitorApp: React.FC = () => {
  const { windows, closeWindow, logs, vfsVersion } = useOS();
  const [tab, setTab] = useState<'processes' | 'storage' | 'logs'>('processes');
  const [fpsHistory, setFpsHistory] = useState<number[]>(Array(32).fill(60));
  const [quota, setQuota] = useState<{ usage: number; quota: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let frames = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const tick = () => {
      frames++;
      const now = performance.now();
      if (now - lastTime >= 1000) {
        const fps = Math.min(120, Math.round((frames * 1000) / (now - lastTime)));
        setFpsHistory((prev) => [...prev.slice(1), fps]);
        frames = 0;
        lastTime = now;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    if (navigator.storage?.estimate) {
      navigator.storage.estimate().then((est) => {
        setQuota({ usage: est.usage ?? 0, quota: est.quota ?? 0 });
      }).catch(() => {});
    }
  }, [vfsVersion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.15)';
    ctx.lineWidth = 1;
    for (let y = 20; y < h; y += 20) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#3B82F6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    fpsHistory.forEach((val, i) => {
      const x = (i / (fpsHistory.length - 1)) * w;
      const y = h - (Math.min(75, val) / 75) * (h - 10) - 5;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }, [fpsHistory]);

  const vfsBytes = vfs.engine.totalUsageBytes();
  const totalMemMb = windows.reduce((s, w) => s + w.memoryMb, 140);
  const currentFps = fpsHistory[fpsHistory.length - 1] ?? 60;

  return (
    <div className="flex flex-col h-full text-xs">
      {/* Header Metrics */}
      <div className="grid grid-cols-3 gap-3 p-4 border-b border-slate-200 dark:border-white/10">
        <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200 dark:border-white/10">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Active Processes</div>
          <div className="text-xl font-display font-semibold tabular-nums mt-0.5">{windows.length}</div>
        </div>
        <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200 dark:border-white/10">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Estimated Heap</div>
          <div className="text-xl font-display font-semibold tabular-nums mt-0.5">{totalMemMb} MB</div>
        </div>
        <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200 dark:border-white/10">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Compositor Rate</div>
          <div className="text-xl font-display font-semibold tabular-nums mt-0.5">{currentFps} FPS</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 px-4 py-2 border-b border-slate-200 dark:border-white/10">
        {(['processes', 'storage', 'logs'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-3 py-1 rounded-lg font-medium capitalize transition-colors ${
              tab === t
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto os-scroll p-4">
        {tab === 'processes' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-white/10 p-3 bg-slate-50/50 dark:bg-slate-900/40">
              <div className="flex items-center justify-between mb-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span>Frame Rate History</span>
                <span className="tabular-nums">{currentFps} Hz</span>
              </div>
              <canvas ref={canvasRef} width={640} height={80} className="w-full h-20" />
            </div>

            {windows.length === 0 ? (
              <div className="py-8 text-center text-slate-400">No active application windows besides Monitor.</div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/10 text-[11px] text-slate-500 dark:text-slate-400">
                    <th className="py-2 font-medium">PID</th>
                    <th className="py-2 font-medium">Application</th>
                    <th className="py-2 font-medium">Workspace</th>
                    <th className="py-2 font-medium text-right">Memory</th>
                    <th className="py-2 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/5">
                  {windows.map((w) => (
                    <tr key={w.pid} className="hover:bg-slate-100/70 dark:hover:bg-white/5">
                      <td className="py-2 font-mono tabular-nums">{w.pid}</td>
                      <td className="py-2 font-medium">{w.title}</td>
                      <td className="py-2 tabular-nums">WS {w.workspaceId}</td>
                      <td className="py-2 text-right font-mono tabular-nums">{w.memoryMb} MB</td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => closeWindow(w.pid)}
                          aria-label={`End Process ${w.title}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-rose-500 hover:bg-rose-500/15"
                        >
                          <XCircle size={12} />
                          <span>End</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {tab === 'storage' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 space-y-2">
              <div className="flex items-center gap-2 font-medium text-sm">
                <HardDrive size={16} className="text-blue-500" />
                <span>Virtual Disk Engine: {vfs.backend}</span>
              </div>
              <p className="text-slate-500 dark:text-slate-400">
                VFS Payload Size: <strong className="text-slate-900 dark:text-white tabular-nums">{formatBytes(vfsBytes)}</strong>
                {' · '}
                Files Tracked: <strong className="text-slate-900 dark:text-white tabular-nums">{vfs.engine.listAllFiles().length}</strong>
              </p>
              {quota && (
                <p className="text-slate-500 dark:text-slate-400 tabular-nums">
                  Browser Origin Storage: {formatBytes(quota.usage)} used of {formatBytes(quota.quota)} available
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                void vfs.resetDisk();
              }}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-rose-500/30 text-rose-500 hover:bg-rose-500/10"
            >
              <Trash2 size={14} />
              <span>Reset VFS to Factory Image</span>
            </button>
          </div>
        )}

        {tab === 'logs' && (
          <div className="font-mono text-[11px] space-y-1.5">
            {logs.map((log) => (
              <div key={log.id} className="flex items-start gap-3 py-1 border-b border-slate-200/50 dark:border-white/5">
                <span className="text-slate-400 tabular-nums shrink-0">
                  {new Date(log.timestamp).toLocaleTimeString()}
                </span>
                <span className="text-blue-500 w-16 shrink-0">[{log.subsystem}]</span>
                <span className="text-slate-700 dark:text-slate-200">{log.message}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
