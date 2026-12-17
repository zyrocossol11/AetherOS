import React, { useEffect, useState } from 'react';
import { Calendar as CalIcon, Clock, Plus, Trash2 } from 'lucide-react';
import { useOS } from '../../os/kernel';

export const CalendarClockApp: React.FC = () => {
  const { settings, addCalendarEvent, removeCalendarEvent, notify } = useOS();
  const [tab, setTab] = useState<'calendar' | 'clock'>('calendar');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('14:00');
  const [now, setNow] = useState(() => new Date());

  // Stopwatch & Timer
  const [swMs, setSwMs] = useState(0);
  const [swRunning, setSwRunning] = useState(false);
  const [timerSec, setTimerSec] = useState(120);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!swRunning) return;
    const id = window.setInterval(() => setSwMs((m) => m + 100), 100);
    return () => window.clearInterval(id);
  }, [swRunning]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSec((s) => {
        if (s <= 1) {
          setTimerRunning(false);
          notify('Timer Complete', 'Your countdown timer has finished.', 'info');
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, notify]);

  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = new Date(year, month, 1).getDay();

  const dayEvents = settings.calendarEvents.filter((e) => e.date === selectedDate);

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addCalendarEvent({ date: selectedDate, time, title: title.trim(), category: 'Work' });
    setTitle('');
  };

  const zones = [
    { label: 'Local', tz: undefined },
    { label: 'UTC', tz: 'UTC' },
    { label: 'London', tz: 'Europe/London' },
    { label: 'Tokyo', tz: 'Asia/Tokyo' },
  ];

  return (
    <div className="flex flex-col h-full text-xs">
      <div className="flex items-center gap-2 px-4 py-2 border-b border-slate-200 dark:border-white/10">
        <button
          type="button"
          onClick={() => setTab('calendar')}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-medium ${tab === 'calendar' ? 'bg-blue-600 text-white' : 'hover:bg-slate-200/70 dark:hover:bg-white/10'}`}
        >
          <CalIcon size={13} />
          <span>Calendar</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('clock')}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-medium ${tab === 'clock' ? 'bg-blue-600 text-white' : 'hover:bg-slate-200/70 dark:hover:bg-white/10'}`}
        >
          <Clock size={13} />
          <span>World Clock & Timer</span>
        </button>
      </div>

      {tab === 'calendar' ? (
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 min-h-0">
          <div className="p-4 border-b md:border-b-0 md:border-r border-slate-200 dark:border-white/10">
            <div className="font-display font-semibold text-sm mb-3">
              {today.toLocaleDateString([], { month: 'long', year: 'numeric' })}
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-slate-400 mb-1">
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: firstDay }, (_, i) => (
                <div key={`e-${i}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const day = i + 1;
                const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const hasEv = settings.calendarEvents.some((e) => e.date === iso);
                const selected = iso === selectedDate;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setSelectedDate(iso)}
                    className={`h-9 rounded-lg flex flex-col items-center justify-center tabular-nums transition-colors ${
                      selected
                        ? 'bg-blue-600 text-white font-semibold'
                        : 'hover:bg-slate-200/70 dark:hover:bg-white/10'
                    }`}
                  >
                    <span>{day}</span>
                    {hasEv && <span className={`w-1 h-1 rounded-full ${selected ? 'bg-white' : 'bg-blue-500'}`} />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-4 flex flex-col min-h-0">
            <div className="font-display font-semibold text-sm mb-3 tabular-nums">
              Schedule · {selectedDate}
            </div>
            <form onSubmit={handleAddEvent} className="flex items-center gap-2 mb-4">
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 font-mono tabular-nums"
              />
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="New event title..."
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 focus:outline-none"
              />
              <button type="submit" aria-label="Add event" className="p-2 rounded-lg bg-blue-600 text-white hover:bg-blue-500">
                <Plus size={14} />
              </button>
            </form>

            <div className="flex-1 overflow-y-auto os-scroll space-y-2">
              {dayEvents.length === 0 ? (
                <div className="text-slate-400 py-8 text-center">No events scheduled for {selectedDate}.</div>
              ) : (
                dayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-slate-900/50"
                  >
                    <div>
                      <div className="font-medium">{ev.title}</div>
                      <div className="text-[11px] text-slate-400 font-mono tabular-nums">{ev.time} · {ev.category}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCalendarEvent(ev.id)}
                      aria-label={`Remove ${ev.title}`}
                      className="p-1 text-rose-400 hover:bg-rose-500/15 rounded"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 p-4 space-y-5 overflow-y-auto os-scroll">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {zones.map((z) => (
              <div key={z.label} className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-slate-900/50">
                <div className="text-[11px] text-slate-400">{z.label}</div>
                <div className="text-lg font-mono font-semibold tabular-nums mt-1">
                  {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: z.tz })}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 space-y-3">
              <div className="font-semibold">Stopwatch</div>
              <div className="text-3xl font-mono font-semibold tabular-nums">
                {(swMs / 1000).toFixed(1)}s
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSwRunning((r) => !r)}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-medium"
                >
                  {swRunning ? 'Pause' : 'Start'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSwRunning(false);
                    setSwMs(0);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-white/10"
                >
                  Reset
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 space-y-3">
              <div className="font-semibold">Countdown Timer</div>
              <div className="text-3xl font-mono font-semibold tabular-nums">
                {String(Math.floor(timerSec / 60)).padStart(2, '0')}:{String(timerSec % 60).padStart(2, '0')}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setTimerRunning((r) => !r)}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-medium"
                >
                  {timerRunning ? 'Pause' : 'Start'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSec(120);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-white/10"
                >
                  Reset 2m
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
