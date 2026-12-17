import type { IncomingMessage, ServerResponse } from 'node:http';
import { lookup } from 'node:dns/promises';
import net from 'node:net';

function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
  const [a, b] = parts;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function isPrivateIPv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === '::1' || lower === '::') return true;
  if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) return true;
  if (lower.startsWith('::ffff:')) {
    return isPrivateIPv4(lower.slice(7));
  }
  return false;
}

export async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https protocols are allowed');
  }

  const rawHost = parsed.hostname.toLowerCase();
  const host = rawHost.startsWith('[') && rawHost.endsWith(']') ? rawHost.slice(1, -1) : rawHost;
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    throw new Error('Access to internal/local hosts is blocked');
  }

  if (net.isIPv4(host) && isPrivateIPv4(host)) {
    throw new Error('Access to private IPv4 addresses is blocked');
  }
  if (net.isIPv6(host) && isPrivateIPv6(host)) {
    throw new Error('Access to private IPv6 addresses is blocked');
  }

  if (net.isIP(host) === 0) {
    const records = await lookup(host, { all: true });
    for (const rec of records) {
      if (rec.family === 4 && isPrivateIPv4(rec.address)) {
        throw new Error('Resolved to blocked private IPv4 address');
      }
      if (rec.family === 6 && isPrivateIPv6(rec.address)) {
        throw new Error('Resolved to blocked private IPv6 address');
      }
    }
  }

  return parsed;
}

export function injectProxyBridge(html: string, finalUrl: string): string {
  const safeBase = finalUrl.replace(/"/g, '&quot;');
  const baseTag = `<base href="${safeBase}">`;
  const bridgeScript = `<script>
(function(){
  var BASE = ${JSON.stringify(finalUrl)};
  function abs(u) {
    try { return new URL(u, BASE).href; } catch (e) { return u; }
  }
  function submitGetForm(form) {
    var action = abs(form.getAttribute('action') || BASE);
    var u = new URL(action);
    var fd = new FormData(form);
    fd.forEach(function(v, k) {
      if (typeof v === 'string') u.searchParams.set(k, v);
    });
    window.parent.postMessage({ source: 'aether-browser', type: 'navigate', url: u.href }, '*');
  }
  try {
    Object.defineProperty(document, 'cookie', {
      configurable: true,
      get: function() { return ''; },
      set: function() {}
    });
  } catch (e) {}
  try {
    var origSubmit = HTMLFormElement.prototype.submit;
    HTMLFormElement.prototype.submit = function() {
      var method = (this.getAttribute('method') || 'GET').toUpperCase();
      if (method === 'GET') {
        submitGetForm(this);
        return;
      }
      return origSubmit.apply(this, arguments);
    };
    if (HTMLFormElement.prototype.requestSubmit) {
      var origRequestSubmit = HTMLFormElement.prototype.requestSubmit;
      HTMLFormElement.prototype.requestSubmit = function() {
        var method = (this.getAttribute('method') || 'GET').toUpperCase();
        if (method === 'GET') {
          submitGetForm(this);
          return;
        }
        return origRequestSubmit.apply(this, arguments);
      };
    }
  } catch (e) {}
  try {
    window.open = function(url) {
      if (url) {
        window.parent.postMessage({ source: 'aether-browser', type: 'navigate', url: abs(url) }, '*');
      }
      return null;
    };
  } catch (e) {}
  document.addEventListener('click', function(e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var href = a.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
    e.preventDefault();
    var resolved = abs(href);
    window.parent.postMessage({ source: 'aether-browser', type: 'navigate', url: resolved }, '*');
  }, true);
  document.addEventListener('submit', function(e) {
    var form = e.target;
    if (!form || !form.tagName || form.tagName !== 'FORM') return;
    var method = (form.getAttribute('method') || 'GET').toUpperCase();
    if (method !== 'GET') return;
    e.preventDefault();
    submitGetForm(form);
  }, true);
})();
</script>`;

  let out = html
    .replace(/<meta[^>]+http-equiv=["']?(Content-Security-Policy|X-Frame-Options)["']?[^>]*>/gi, '')
    .replace(/\s+target=["']_top["']/gi, '');

  if (/<head\b[^>]*>/i.test(out)) {
    out = out.replace(/<head\b[^>]*>/i, (m) => `${m}\n${baseTag}\n${bridgeScript}`);
  } else {
    out = `${baseTag}\n${bridgeScript}\n${out}`;
  }
  return out;
}

export async function handleProxyRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const reqUrl = new URL(req.url || '/', 'http://localhost');
  const targetRaw = reqUrl.searchParams.get('url');
  const rawMode = reqUrl.searchParams.get('raw') === '1';

  if (!targetRaw) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Missing ?url= parameter' }));
    return;
  }

  let targetUrl: URL;
  try {
    targetUrl = await assertSafeExternalUrl(targetRaw);
  } catch (err) {
    res.statusCode = 403;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(
      `<!doctype html><html><body style="font-family:system-ui,sans-serif;background:#0f172a;color:#f8fafc;padding:32px"><h2>Blocked URL</h2><p>${String((err as Error).message)}</p></body></html>`
    );
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const method = rawMode && req.method ? req.method : 'GET';
    let bodyBuf: Buffer | undefined;
    if (rawMode && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      if (chunks.length > 0) bodyBuf = Buffer.concat(chunks);
    }

    const upstream = await fetch(targetUrl.href, {
      method,
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: rawMode
          ? 'application/json, text/plain, */*'
          : 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      body: bodyBuf ? new Uint8Array(bodyBuf) : undefined,
    });

    const contentType = upstream.headers.get('content-type') || 'text/html; charset=utf-8';

    if (rawMode) {
      const text = await upstream.text();
      res.statusCode = upstream.status;
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'no-store');
      res.end(text);
      return;
    }

    if (contentType.includes('text/html') || contentType.includes('application/xhtml+xml')) {
      const html = await upstream.text();
      const rewritten = injectProxyBridge(html, upstream.url || targetUrl.href);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(rewritten);
      return;
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.statusCode = upstream.status;
    res.setHeader('Content-Type', contentType);
    res.end(buf);
  } catch (err) {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(
      `<!doctype html><html><body style="font-family:system-ui,sans-serif;background:#0f172a;color:#f8fafc;padding:32px"><h2>Unable to Load Page</h2><p style="color:#94a3b8">${String((err as Error).message)}</p></body></html>`
    );
  } finally {
    clearTimeout(timeout);
  }
}
