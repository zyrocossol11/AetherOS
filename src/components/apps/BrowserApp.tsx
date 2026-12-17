import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Globe, RotateCw, Send } from 'lucide-react';
import { useOS } from '../../os/kernel';
import { vfs } from '../../os/vfsStorage';

export const BrowserApp: React.FC<{ initialUrl?: string }> = ({ initialUrl }) => {
  const { currentUser, vfsVersion } = useOS();
  const defaultVfsUrl = `vfs://${currentUser.homeDir}/Projects/hello_web.html`;
  const [mode, setMode] = useState<'browser' | 'api'>('browser');
  const [urlInput, setUrlInput] = useState(initialUrl || defaultVfsUrl);
  const [activeUrl, setActiveUrl] = useState(initialUrl || defaultVfsUrl);
  const [history, setHistory] = useState<string[]>([initialUrl || defaultVfsUrl]);
  const [histIdx, setHistIdx] = useState(0);

  // API Tester state
  const [method, setMethod] = useState<'GET' | 'POST' | 'PUT' | 'DELETE'>('GET');
  const [apiUrl, setApiUrl] = useState('https://jsonplaceholder.typicode.com/todos/1');
  const [headersText, setHeadersText] = useState('{\n  "Content-Type": "application/json"\n}');
  const [bodyText, setBodyText] = useState('{\n  "title": "AetherOS Test"\n}');
  const [apiResponse, setApiResponse] = useState<{ status: number; timeMs: number; body: string } | null>(null);
  const [apiError, setApiError] = useState('');
  const [loadingApi, setLoadingApi] = useState(false);

  const navigate = (raw: string) => {
    let target = raw.trim();
    if (!target) return;
    if (!target.startsWith('vfs://') && !target.startsWith('http://') && !target.startsWith('https://')) {
      target = target.startsWith('/') ? `vfs://${target}` : `https://${target}`;
    }
    setUrlInput(target);
    setActiveUrl(target);
    const nextHist = [...history.slice(0, histIdx + 1), target];
    setHistory(nextHist);
    setHistIdx(nextHist.length - 1);
  };

  const vfsHtmlContent = useMemo(() => {
    void vfsVersion;
    if (!activeUrl.startsWith('vfs://')) return null;
    const path = activeUrl.slice('vfs://'.length);
    try {
      return vfs.engine.readText(path);
    } catch {
      return `<html><body style="font-family:sans-serif;padding:32px;background:#0f172a;color:#f8fafc"><h2>404 — VFS File Not Found</h2><p>${path}</p></body></html>`;
    }
  }, [activeUrl, vfsVersion]);

  const sendApiRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingApi(true);
    setApiError('');
    setApiResponse(null);
    const t0 = performance.now();
    try {
      const headers = headersText.trim() ? (JSON.parse(headersText) as Record<string, string>) : {};
      const res = await fetch(apiUrl, {
        method,
        headers,
        body: method === 'POST' || method === 'PUT' ? bodyText : undefined,
      });
      const text = await res.text();
      let formatted = text;
      try {
        formatted = JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        // leave plain text
      }
      setApiResponse({
        status: res.status,
        timeMs: Math.round(performance.now() - t0),
        body: formatted,
      });
    } catch (err) {
      setApiError((err as Error).message || 'Request failed (CORS or offline)');
    } finally {
      setLoadingApi(false);
    }
  };

  return (
    <div className="flex flex-col h-full text-xs">
      {/* Mode Switcher */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-slate-900/50">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/80 dark:bg-white/10">
          <button
            type="button"
            onClick={() => setMode('browser')}
            className={`px-3 py-1 rounded-md font-medium ${mode === 'browser' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'}`}
          >
            Web Browser
          </button>
          <button
            type="button"
            onClick={() => setMode('api')}
            className={`px-3 py-1 rounded-md font-medium ${mode === 'api' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'}`}
          >
            REST API Lab
          </button>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <button
            type="button"
            onClick={() => {
              setMode('browser');
              navigate(defaultVfsUrl);
            }}
            className="hover:text-blue-500"
          >
            Local VFS Page
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => {
              setMode('browser');
              navigate('https://example.com');
            }}
            className="hover:text-blue-500"
          >
            example.com
          </button>
        </div>
      </div>

      {mode === 'browser' ? (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigate(urlInput);
            }}
            className="flex items-center gap-2 px-3 py-2 border-b border-slate-200 dark:border-white/10"
          >
            <button
              type="button"
              disabled={histIdx <= 0}
              onClick={() => {
                const prev = history[histIdx - 1];
                setHistIdx((i) => i - 1);
                setUrlInput(prev);
                setActiveUrl(prev);
              }}
              aria-label="Back"
              className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-30"
            >
              <ArrowLeft size={14} />
            </button>
            <button
              type="button"
              disabled={histIdx >= history.length - 1}
              onClick={() => {
                const nxt = history[histIdx + 1];
                setHistIdx((i) => i + 1);
                setUrlInput(nxt);
                setActiveUrl(nxt);
              }}
              aria-label="Forward"
              className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-30"
            >
              <ArrowRight size={14} />
            </button>
            <button
              type="button"
              onClick={() => setActiveUrl(activeUrl)}
              aria-label="Reload"
              className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10"
            >
              <RotateCw size={14} />
            </button>

            <div className="relative flex-1">
              <Globe size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                aria-label="Address bar"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 font-mono text-xs focus:outline-none focus:border-blue-500"
              />
            </div>

            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium"
            >
              Go
            </button>
          </form>

          <div className="flex-1 min-h-0 relative bg-white">
            {vfsHtmlContent !== null ? (
              <iframe title="Local VFS Page" srcDoc={vfsHtmlContent} sandbox="allow-scripts" className="w-full h-full border-0" />
            ) : (
              <iframe
                title="Web Viewport"
                src={activeUrl}
                sandbox="allow-scripts allow-same-origin allow-forms"
                className="w-full h-full border-0"
              />
            )}
          </div>
          <div className="px-3 py-1 border-t border-slate-200 dark:border-white/10 text-[11px] text-slate-500 dark:text-slate-400">
            Supports local <code className="font-mono">vfs://</code> HTML files and iframe-permissive sites (sites setting X-Frame-Options block embedding).
          </div>
        </>
      ) : (
        <div className="flex-1 flex flex-col p-4 gap-3 overflow-y-auto os-scroll">
          <form onSubmit={sendApiRequest} className="flex items-center gap-2">
            <select
              aria-label="HTTP Method"
              value={method}
              onChange={(e) => setMethod(e.target.value as 'GET' | 'POST' | 'PUT' | 'DELETE')}
              className="px-2.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 font-mono font-semibold"
            >
              <option>GET</option>
              <option>POST</option>
              <option>PUT</option>
              <option>DELETE</option>
            </select>
            <input
              type="url"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              placeholder="https://api.example.com/endpoint"
              className="flex-1 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 font-mono focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={loadingApi}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium disabled:opacity-50"
            >
              <Send size={13} />
              <span>{loadingApi ? 'Sending...' : 'Send'}</span>
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Headers (JSON)</label>
              <textarea
                value={headersText}
                onChange={(e) => setHeadersText(e.target.value)}
                rows={4}
                className="w-full p-2.5 rounded-lg bg-slate-950 text-slate-100 border border-white/10 font-mono text-[11px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Body (JSON)</label>
              <textarea
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                rows={4}
                className="w-full p-2.5 rounded-lg bg-slate-950 text-slate-100 border border-white/10 font-mono text-[11px]"
              />
            </div>
          </div>

          <div className="flex-1 min-h-40 rounded-xl bg-slate-950 border border-white/10 p-3 flex flex-col">
            <div className="flex items-center justify-between text-[11px] text-slate-400 pb-2 border-b border-white/10">
              <span>Response</span>
              {apiResponse && (
                <span className="tabular-nums">
                  Status <strong className="text-emerald-400">{apiResponse.status}</strong> · {apiResponse.timeMs} ms
                </span>
              )}
            </div>
            <pre className="flex-1 pt-2 font-mono text-[11px] text-slate-200 overflow-auto os-scroll whitespace-pre-wrap">
              {apiError ? (
                <span className="text-rose-400">{apiError}</span>
              ) : apiResponse ? (
                apiResponse.body
              ) : (
                <span className="text-slate-500">Click Send to inspect live HTTP response.</span>
              )}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
