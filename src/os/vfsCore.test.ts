import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePath, resolvePath, VFSEngine } from './vfsCore';

test('normalizePath resolves relative segments cleanly', () => {
  assert.equal(normalizePath('/home/alex/../nova/./docs/'), '/home/nova/docs');
  assert.equal(normalizePath('/../../..'), '/');
  assert.equal(normalizePath(''), '/');
});

test('resolvePath handles ~ and relative targets', () => {
  assert.equal(resolvePath('/home/alex/Projects', '~/Documents/note.md', '/home/alex'), '/home/alex/Documents/note.md');
  assert.equal(resolvePath('/home/alex/Projects', '../Pictures', '/home/alex'), '/home/alex/Pictures');
  assert.equal(resolvePath('/home/alex', '/etc/hosts', '/home/alex'), '/etc/hosts');
});

test('VFSEngine supports write, read, copy, move, and recursive delete', () => {
  const engine = new VFSEngine();
  engine.mkdir('/home/alex/workspace', true);
  engine.writeFile('/home/alex/workspace/alpha.txt', 'hello world');
  assert.equal(engine.readText('/home/alex/workspace/alpha.txt'), 'hello world');

  engine.cp('/home/alex/workspace/alpha.txt', '/home/alex/workspace/beta.txt');
  assert.equal(engine.readText('/home/alex/workspace/beta.txt'), 'hello world');

  engine.mv('/home/alex/workspace/alpha.txt', '/home/alex/workspace/gamma.txt');
  assert.equal(engine.exists('/home/alex/workspace/alpha.txt'), false);
  assert.equal(engine.readText('/home/alex/workspace/gamma.txt'), 'hello world');

  assert.throws(() => engine.rm('/home/alex/workspace', false));
  engine.rm('/home/alex/workspace', true);
  assert.equal(engine.exists('/home/alex/workspace'), false);
});
