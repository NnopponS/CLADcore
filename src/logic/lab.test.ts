import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from './lab.ts';

const fn = (name: string, x: Partial<L.ArrayIn>) =>
  L.ARRAY_FNS.find((f) => f.name === name)!.run({ a: [4, 7, 1, 9, 1], index: 0, length: 0, value: 0, ...x }).map((r) => r[1]);

test('loop tunnels and the zero-iteration case', () => {
  const a = [2, -1, 5];
  assert.equal(L.runLoop(a, 0, 'last').tunnel, 6);
  assert.deepEqual(L.runLoop(a, 0, 'index').tunnel, [2, 1, 6]);
  assert.deepEqual(L.runLoop(a, 0, 'conditional').tunnel, [2, 6]);
  assert.deepEqual(L.runLoop(a, 0, 'concat').tunnel, [0, 2, 1, 1, 2, 6]);
  const none = L.runLoop([], 7, 'last');
  assert.deepEqual([none.sr, none.tunnel], [7, 0]); // shift register keeps its initial value, tunnel gets the default
  assert.deepEqual(L.runLoop([], 7, 'index').tunnel, []);
});

test('array function edge cases', () => {
  assert.deepEqual(fn('Index Array', { index: 9 }), [0]);
  assert.deepEqual(fn('Replace Array Subset', { index: 9, value: 5 }), [[4, 7, 1, 9, 1]]);
  assert.deepEqual(fn('Insert Into Array', { index: 5, value: 5 }), [[4, 7, 1, 9, 1, 5]]);
  assert.deepEqual(fn('Delete From Array', { index: 1, length: 2 }), [[4, 9, 1], [7, 1]]);
  assert.deepEqual(fn('Array Subset', { index: 3, length: 9 }), [[9, 1]]);
  assert.deepEqual(fn('Array Max & Min', {}), [9, 3, 1, 2]);
  assert.deepEqual(fn('Search 1D Array', { value: 8 }), [-1]);
  assert.deepEqual(fn('Search 1D Array', { value: 1, index: 3 }), [4]);
  assert.deepEqual(fn('Split 1D Array', { index: 2 }), [[4, 7], [1, 9, 1]]);
  assert.deepEqual(fn('Build Array', { value: 3 })[1], [[4, 7, 1, 9, 1], [3, 3, 0, 0, 0]]);
  assert.equal(L.ARRAY_FNS.length, 12);
});

test('mechanical actions and DAQmx maths', () => {
  const t = (m: L.Mech) => L.mechTrace(m, 2, 6, [4, 8]);
  assert.deepEqual(L.MECH.map(t), [[2, null], [6, null], [2, 6], [2, 4], [6, 8], [2, 6]]);
  assert.deepEqual(L.mechTrace('Latch Until Released', 2, 3, [4]), [2, 4]);
  assert.deepEqual(L.daqmxMath(1000, 500, 3), { seconds: 0.5, rows: 3, columns: 500, values: 1500 });
});
