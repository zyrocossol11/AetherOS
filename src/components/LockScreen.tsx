import React, { useEffect, useState } from 'react';
import { ArrowRight, Lock, ShieldCheck } from 'lucide-react';
import { WALLPAPERS } from '../os/apps';
import { useOS } from '../os/kernel';

export const LockScreen: React.FC = () => {
  const { users, currentUser, switchUser, settings, setPhase } = useOS();
  const [selectedId, setSelectedId] = useState(currentUser.id);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const selectedUser = users.find((u) => u.id === selectedId) ?? currentUser;
  const wallpaper = WALLPAPERS.find((w) => w.id === settings.wallpaperId) ?? WALLPAPERS[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = switchUser(selectedUser.id, pin);
    if (!ok) {
      setError('Incorrect PIN (hint for Nova: 1234)');
      setPin('');
    } else {
      setError('');
      setPin('');
    }
  };

  return (
    <main
      className="fixed inset-0 z-40 flex flex-col items-center justify-between py-12 px-6 bg-slate-950 text-white"
      data-testid="lock-screen"
    >
      <img
        src={wallpaper.url}
        alt="Desktop wallpaper"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover scale-105 opacity-75"
      />
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-xl" />

      <div className="relative z-10 text-center mt-4">
        <div className="text-6xl font-display font-semibold tracking-tight tabular-nums text-white">
          {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
        <div className="mt-2 text-sm text-slate-300">
          {now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-sm rounded-2xl bg-slate-900/70 backdrop-blur-2xl border border-white/15 p-6 shadow-2xl flex flex-col items-center"
      >
        <div className="w-20 h-20 rounded-full overflow-hidden border border-white/20 bg-slate-800 mb-3">
          <img
            src={selectedUser.avatar}
            alt={selectedUser.displayName}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <h2 className="font-display text-lg font-semibold text-white">
          {selectedUser.displayName}
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          {selectedUser.username} · {selectedUser.role}
        </p>

        {selectedUser.pin ? (
          <div className="w-full mt-5">
            <label htmlFor="lock-pin" className="sr-only">
              Enter PIN
            </label>
            <div className="relative flex items-center">
              <Lock size={14} className="absolute left-3 text-slate-400" />
              <input
                id="lock-pin"
                type="password"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  setError('');
                }}
                placeholder="Enter PIN (1234)"
                className="w-full pl-9 pr-10 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 tabular-nums"
              />
              <button
                type="submit"
                aria-label="Unlock workstation"
                className="absolute right-1.5 p-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors"
              >
                <ArrowRight size={15} />
              </button>
            </div>
            {error && <p className="mt-2 text-xs text-rose-400 text-center">{error}</p>}
          </div>
        ) : (
          <button
            type="submit"
            className="mt-5 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors"
          >
            <ShieldCheck size={16} />
            Sign In to Workstation
          </button>
        )}

        <div className="w-full border-t border-white/10 mt-5 pt-4 flex items-center justify-center gap-2 flex-wrap">
          {users.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => {
                setSelectedId(u.id);
                setPin('');
                setError('');
              }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                selectedUser.id === u.id
                  ? 'bg-white/15 text-white border border-white/20'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <img
                src={u.avatar}
                alt={u.displayName}
                referrerPolicy="no-referrer"
                className="w-4 h-4 rounded-full object-cover"
              />
              <span>{u.displayName}</span>
            </button>
          ))}
        </div>
      </form>

      <div className="relative z-10 flex items-center gap-4 text-xs text-slate-400">
        <span>OPFS + IndexedDB Disk Ready</span>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => setPhase('desktop')}
          className="hover:text-white transition-colors"
        >
          Quick Guest Entry
        </button>
      </div>
    </main>
  );
};
