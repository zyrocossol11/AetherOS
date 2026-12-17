import React, { useEffect, useState } from 'react';
import { Delete } from 'lucide-react';

export const CalculatorApp: React.FC = () => {
  const [expr, setExpr] = useState('0');
  const [history, setHistory] = useState<string[]>([]);
  const [scientific, setScientific] = useState(false);

  const append = (val: string) => {
    setExpr((prev) => (prev === '0' && /[0-9.(]/.test(val) ? val : prev + val));
  };

  const evaluate = () => {
    try {
      const sanitized = expr
        .replace(/π/g, 'Math.PI')
        .replace(/√\(/g, 'Math.sqrt(')
        .replace(/sin\(/g, 'Math.sin(')
        .replace(/cos\(/g, 'Math.cos(')
        .replace(/tan\(/g, 'Math.tan(')
        .replace(/log\(/g, 'Math.log10(')
        .replace(/\^/g, '**');
      const fn = new Function(`return (${sanitized})`);
      const res = fn();
      if (typeof res === 'number' && Number.isFinite(res)) {
        const formatted = Number(res.toFixed(10)).toString();
        setHistory((h) => [`${expr} = ${formatted}`, ...h.slice(0, 7)]);
        setExpr(formatted);
      } else {
        setExpr('Error');
      }
    } catch {
      setExpr('Error');
    }
  };

  const backspace = () => {
    setExpr((prev) => (prev.length <= 1 || prev === 'Error' ? '0' : prev.slice(0, -1)));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') return;
      if (/^[0-9+\-*/().%]$/.test(e.key)) {
        append(e.key);
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        evaluate();
      } else if (e.key === 'Backspace') {
        backspace();
      } else if (e.key === 'Escape') {
        setExpr('0');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const keys = [
    ['C', '(', ')', '/'],
    ['7', '8', '9', '*'],
    ['4', '5', '6', '-'],
    ['1', '2', '3', '+'],
    ['0', '.', '⌫', '='],
  ];

  const sciKeys = ['sin(', 'cos(', 'tan(', '√(', 'log(', '^', 'π', '%'];

  return (
    <div className="flex flex-col h-full p-4 gap-3 bg-slate-50/60 dark:bg-slate-950/60">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setScientific((s) => !s)}
          className="text-xs px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-white/10 hover:bg-blue-600 hover:text-white transition-colors"
        >
          {scientific ? 'Standard' : 'Scientific'}
        </button>
        <span className="text-[11px] text-slate-400">Keyboard ready</span>
      </div>

      {/* History Tape */}
      {history.length > 0 && (
        <div className="max-h-16 overflow-y-auto os-scroll text-right font-mono text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5 tabular-nums">
          {history.map((item, i) => (
            <div key={i}>{item}</div>
          ))}
        </div>
      )}

      {/* Display */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-right font-mono text-2xl font-semibold tabular-nums overflow-x-auto os-scroll">
        {expr}
      </div>

      {scientific && (
        <div className="grid grid-cols-4 gap-1.5">
          {sciKeys.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => append(k)}
              className="py-2 rounded-lg bg-slate-200/80 dark:bg-slate-800 hover:bg-blue-600 hover:text-white text-xs font-mono transition-colors"
            >
              {k}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-4 gap-2 flex-1">
        {keys.flat().map((k) => {
          const isOp = ['/', '*', '-', '+', '='].includes(k);
          return (
            <button
              key={k}
              type="button"
              onClick={() => {
                if (k === 'C') setExpr('0');
                else if (k === '=') evaluate();
                else if (k === '⌫') backspace();
                else append(k);
              }}
              aria-label={k === '⌫' ? 'Backspace' : k === 'C' ? 'Clear' : k}
              className={`rounded-xl font-display font-medium text-base flex items-center justify-center transition-colors ${
                k === '='
                  ? 'bg-blue-600 hover:bg-blue-500 text-white'
                  : isOp
                  ? 'bg-blue-500/15 text-blue-500 dark:text-blue-400 hover:bg-blue-500/25'
                  : 'bg-white dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-white/10'
              }`}
            >
              {k === '⌫' ? <Delete size={16} /> : k}
            </button>
          );
        })}
      </div>
    </div>
  );
};
