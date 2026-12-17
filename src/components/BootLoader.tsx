import React, { useEffect, useState } from 'react';
import { useOS } from '../os/kernel';

export const BootLoader: React.FC = () => {
  const { setPhase, vfsReady } = useOS();
  const [progress, setProgress] = useState(18);
  const [stage, setStage] = useState('Initializing WebKernel...');

  useEffect(() => {
    const t1 = window.setTimeout(() => {
      setProgress(52);
      setStage('Mounting Origin Private File System...');
    }, 220);
    const t2 = window.setTimeout(() => {
      setProgress(86);
      setStage('Preparing Glass Compositor & Runtimes...');
    }, 460);
    const t3 = window.setTimeout(() => {
      setProgress(100);
      setPhase('locked');
    }, 760);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [setPhase]);

  return (
    <main
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0B1120] text-slate-100 px-6"
      data-testid="boot-screen"
    >
      <div className="flex flex-col items-center max-w-sm w-full">
        <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-white/10 flex items-center justify-center shadow-2xl mb-6">
          <svg viewBox="0 0 64 64" className="w-10 h-10" aria-hidden="true">
            <circle cx="32" cy="32" r="22" fill="none" stroke="#3B82F6" strokeWidth="4" />
            <path d="M32 16 L44 44 L38 44 L32 30 L26 44 L20 44 Z" fill="#F8FAFC" />
            <circle cx="32" cy="39" r="3" fill="#60A5FA" />
          </svg>
        </div>

        <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
          AetherOS
        </h1>
        <p className="mt-2 text-xs text-slate-400 tabular-nums">
          {vfsReady ? 'VFS Mounted · Ready' : stage}
        </p>

        <div className="w-56 h-1.5 bg-slate-800 rounded-full overflow-hidden mt-6">
          <div
            className="h-full bg-blue-500 transition-all duration-300 ease-out rounded-full"
            style={{ width: `${progress}%` }}
          />
        </div>

        <button
          type="button"
          onClick={() => setPhase('locked')}
          className="mt-8 text-xs text-slate-400 hover:text-slate-200 transition-colors px-3 py-1.5 rounded-lg"
        >
          Skip Boot
        </button>
      </div>
    </main>
  );
};
