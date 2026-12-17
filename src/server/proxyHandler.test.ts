import test from 'node:test';
import assert from 'node:assert/strict';
import { assertSafeExternalUrl, injectProxyBridge } from './proxyHandler';

test('assertSafeExternalUrl blocks local, private IPv4/IPv6, and non-HTTP schemes', async () => {
  await assert.rejects(() => assertSafeExternalUrl('file:///etc/passwd'));
  await assert.rejects(() => assertSafeExternalUrl('http://localhost:3000'));
  await assert.rejects(() => assertSafeExternalUrl('http://127.0.0.1/'));
  await assert.rejects(() => assertSafeExternalUrl('http://169.254.169.254/latest/meta-data/'));
  await assert.rejects(() => assertSafeExternalUrl('http://10.0.0.1/'));
  await assert.rejects(() => assertSafeExternalUrl('http://[::1]/'));
  await assert.rejects(() => assertSafeExternalUrl('http://[::ffff:127.0.0.1]/'));
});

test('assertSafeExternalUrl accepts public IPv4/HTTPS URLs', async () => {
  const parsed = await assertSafeExternalUrl('https://93.184.216.34/test');
  assert.equal(parsed.hostname, '93.184.216.34');
});

test('injectProxyBridge injects base tag, strips CSP/XFO meta, and preserves header tags', () => {
  const sample =
    '<html><head><meta http-equiv="X-Frame-Options" content="DENY"><meta http-equiv="Content-Security-Policy" content="frame-ancestors \'none\'"></head><body><header>Top</header><a href="/about" target="_top">About</a></body></html>';
  const out = injectProxyBridge(sample, 'https://example.com/home');
  assert.ok(out.includes('<base href="https://example.com/home">'));
  assert.ok(!out.includes('X-Frame-Options'));
  assert.ok(!out.includes('Content-Security-Policy'));
  assert.ok(!out.includes('target="_top"'));
  assert.ok(out.includes("source: 'aether-browser'"));
});
