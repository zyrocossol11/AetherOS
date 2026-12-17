import test from 'node:test';
import assert from 'node:assert/strict';
import { executeShellLine, tokenizeCommand, type ShellContext } from './shell';
import { VFSEngine } from './vfsCore';

function makeCtx(): ShellContext {
  return {
    vfs: new VFSEngine(),
    cwd: '/home/alex',
    env: {
      USER: 'alex',
      HOME: '/home/alex',
      PWD: '/home/alex',
      PATH: '/bin:/usr/bin',
    },
    processes: [
      {
        pid: 101,
        appId: 'terminal',
        title: 'Terminal',
        workspaceId: 1,
        bounds: { x: 80, y: 80, width: 700, height: 460 },
        mode: 'normal',
        zIndex: 10,
        startedAt: Date.now(),
        memoryMb: 42,
      },
    ],
  };
}

test('tokenizeCommand respects quotes, escapes, and pipes', () => {
  const tokens = tokenizeCommand('echo "hello $USER" | grep alex', { USER: 'alex' });
  assert.deepEqual(tokens, ['echo', 'hello alex', '|', 'grep', 'alex']);
});

test('executeShellLine supports redirection, cat, grep pipes, and cd', async () => {
  const ctx = makeCtx();
  await executeShellLine('mkdir -p ~/testdir && cd ~/testdir', ctx);
  assert.equal(ctx.cwd, '/home/alex/testdir');

  await executeShellLine('echo "alpha line" > log.txt && echo "beta line" >> log.txt', ctx);
  const res = await executeShellLine('cat log.txt | grep beta', ctx);
  assert.equal(res.stdout.trim(), 'beta line');
  assert.equal(res.exitCode, 0);

  const wcRes = await executeShellLine('wc log.txt', ctx);
  assert.ok(wcRes.stdout.startsWith('2  4  '));
});
