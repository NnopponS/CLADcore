import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from './scenes.ts';

test('parallel loops: wire waits and gets the last value, local misses values, queue keeps all', () => {
  assert.deepEqual(S.parallel('wire', 6).got, []);
  assert.deepEqual(new Set(S.parallel('wire', S.PAR_END).got), new Set([5]));
  assert.deepEqual(S.parallel('local', S.PAR_END).got, [1, 3, 5]);
  assert.deepEqual(S.parallel('queue', S.PAR_END).got, [0, 1, 2, 3, 4, 5]);
});

test('sampling: alias, code width, trigger window', () => {
  assert.equal(S.aliasOf(3, 10), 3);
  assert.equal(S.aliasOf(8, 10), -2);
  assert.equal(S.aliasOf(10, 10), 0);
  assert.equal(S.codeWidth(20, 3), 2.5);
  assert.deepEqual(S.captured('start', 20, 16, 6), [20, 35]);
  assert.deepEqual(S.captured('reference', 20, 16, 6), [14, 29]);
});

test('error chain, backlog and state machine', () => {
  assert.deepEqual(S.errorChain(['Create', 'Start', 'Read', 'Clear'], 1), ['ran', 'error', 'skipped', 'cleans up']);
  assert.deepEqual(S.backlog(1000, 100, 200, 1000, 20), { left: 1000, overflowAt: 10 });
  assert.deepEqual(S.backlog(1000, 200, 200, 1000, 50), { left: 0, overflowAt: null });
  assert.equal(S.nextState('Idle', false, false), 'Idle');
  assert.equal(S.nextState('Acquire', false, true), 'Shutdown');
  assert.equal(S.nextState('Shutdown', false, true), 'ended');
});
