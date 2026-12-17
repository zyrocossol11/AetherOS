import React, { useRef, useState } from 'react';
import { Maximize2, Minimize2, Minus, X } from 'lucide-react';
import { useOS } from '../os/kernel';
import type { SnapZone, WindowProcess } from '../types/os';
import { AppIcon } from './AppIcon';

interface WindowFrameProps {
  win: WindowProcess;
  onSnapPreview: (zone: SnapZone) => void;
  children: React.ReactNode;
}

function detectSnapZone(clientX: number, clientY: number): SnapZone {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const edge = 20;
  const corner = 72;

  if (clientY <= 44) {
    if (clientX <= corner) return 'top-left';
    if (clientX >= vw - corner) return 'top-right';
    return 'maximize';
  }
  if (clientX <= edge) {
    if (clientY <= corner + 40) return 'top-left';
    if (clientY >= vh - corner - 60) return 'bottom-left';
    return 'left';
  }
  if (clientX >= vw - edge) {
    if (clientY <= corner + 40) return 'top-right';
    if (clientY >= vh - corner - 60) return 'bottom-right';
    return 'right';
  }
  return null;
}

export const WindowFrame: React.FC<WindowFrameProps> = ({ win, onSnapPreview, children }) => {
  const {
    focusedPid,
    focusWindow,
    closeWindow,
    minimizeWindow,
    toggleMaximizeWindow,
    moveWindow,
    snapWindow,
  } = useOS();

  const isFocused = focusedPid === win.pid;
  const [dragging, setDragging] = useState(false);
  const dragOriginRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  if (win.mode === 'minimized') return null;

  const handleTitlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    focusWindow(win.pid);
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = win.bounds.x;
    const origY = win.bounds.y;
    dragOriginRef.current = { startX, startY, origX, origY };
    setDragging(true);

    let lastZone: SnapZone = null;

    const onMove = (ev: PointerEvent) => {
      if (!dragOriginRef.current) return;
      const dx = ev.clientX - dragOriginRef.current.startX;
      const dy = ev.clientY - dragOriginRef.current.startY;
      const nextY = Math.max(38, Math.min(window.innerHeight - 90, dragOriginRef.current.origY + dy));
      const nextX = Math.max(-win.bounds.width + 120, Math.min(window.innerWidth - 120, dragOriginRef.current.origX + dx));

      moveWindow(win.pid, {
        ...win.bounds,
        x: nextX,
        y: nextY,
      });

      const zone = detectSnapZone(ev.clientX, ev.clientY);
      if (zone !== lastZone) {
        lastZone = zone;
        onSnapPreview(zone);
      }
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setDragging(false);
      onSnapPreview(null);
      dragOriginRef.current = null;

      const finalZone = detectSnapZone(ev.clientX, ev.clientY);
      if (finalZone) {
        snapWindow(win.pid, finalZone);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    focusWindow(win.pid);
    const startX = e.clientX;
    const startY = e.clientY;
    const origW = win.bounds.width;
    const origH = win.bounds.height;

    const onMove = (ev: PointerEvent) => {
      const nextW = Math.max(320, Math.min(window.innerWidth - win.bounds.x - 8, origW + (ev.clientX - startX)));
      const nextH = Math.max(260, Math.min(window.innerHeight - win.bounds.y - 72, origH + (ev.clientY - startY)));
      moveWindow(win.pid, {
        ...win.bounds,
        width: nextW,
        height: nextH,
      });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <section
      aria-label={win.title}
      data-testid={`window-${win.appId}`}
      onPointerDown={() => {
        if (!isFocused) focusWindow(win.pid);
      }}
      style={{
        transform: `translate3d(${win.bounds.x}px, ${win.bounds.y}px, 0)`,
        width: `${win.bounds.width}px`,
        height: `${win.bounds.height}px`,
        zIndex: win.zIndex,
      }}
      className={`fixed top-0 left-0 flex flex-col rounded-2xl overflow-hidden backdrop-blur-2xl border transition-shadow duration-150 ${
        dragging ? 'select-none' : ''
      } ${
        isFocused
          ? 'bg-white/92 dark:bg-slate-900/88 border-slate-300/80 dark:border-white/20 shadow-2xl'
          : 'bg-white/80 dark:bg-slate-900/72 border-slate-200/70 dark:border-white/10 shadow-lg opacity-95'
      }`}
    >
      {/* Window Titlebar */}
      <div
        onPointerDown={handleTitlePointerDown}
        onDoubleClick={() => toggleMaximizeWindow(win.pid)}
        className="h-10 px-3.5 flex items-center justify-between gap-3 border-b border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-slate-950/40 shrink-0 cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => closeWindow(win.pid)}
            aria-label={`Close ${win.title}`}
            className="w-3.5 h-3.5 rounded-full bg-rose-500 hover:bg-rose-400 text-rose-950 flex items-center justify-center transition-colors group"
          >
            <X size={9} className="opacity-0 group-hover:opacity-100" />
          </button>
          <button
            type="button"
            onClick={() => minimizeWindow(win.pid)}
            aria-label={`Minimize ${win.title}`}
            className="w-3.5 h-3.5 rounded-full bg-amber-400 hover:bg-amber-300 text-amber-950 flex items-center justify-center transition-colors group"
          >
            <Minus size={9} className="opacity-0 group-hover:opacity-100" />
          </button>
          <button
            type="button"
            onClick={() => toggleMaximizeWindow(win.pid)}
            aria-label={`Maximize ${win.title}`}
            className="w-3.5 h-3.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-emerald-950 flex items-center justify-center transition-colors group"
          >
            {win.mode === 'maximized' ? (
              <Minimize2 size={8} className="opacity-0 group-hover:opacity-100" />
            ) : (
              <Maximize2 size={8} className="opacity-0 group-hover:opacity-100" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-2 min-w-0">
          <AppIcon appId={win.appId} size={14} className="text-slate-500 dark:text-slate-400 shrink-0" />
          <h2 className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
            {win.title}
          </h2>
        </div>

        <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
          PID {win.pid}
        </span>
      </div>

      {/* Window Content */}
      <div className="flex-1 min-h-0 overflow-hidden relative bg-white/60 dark:bg-slate-950/45 text-slate-900 dark:text-slate-100">
        {children}
      </div>

      {/* Resize Handle */}
      {win.mode !== 'maximized' && (
        <div
          onPointerDown={handleResizePointerDown}
          aria-hidden="true"
          className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize"
        />
      )}
    </section>
  );
};
