import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveKey, open, seal } from './crypt.ts';

const salt = crypto.getRandomValues(new Uint8Array(16));
const text = new TextEncoder().encode('For Loop, N = 0');

test('the right login opens what it sealed, whatever the case or spaces around the username', async () => {
  const sealed = await seal(await deriveKey('Student', 'pass-one', salt, 1000), 'a.bin', text);
  assert.deepEqual(await open(await deriveKey(' student ', 'pass-one ', salt, 1000), 'a.bin', sealed), text);
});

test('a wrong username, password, file name or changed byte is refused', async () => {
  const key = await deriveKey('student', 'pass-one', salt, 1000);
  const sealed = await seal(key, 'a.bin', text);
  await assert.rejects(open(await deriveKey('student', 'pass-two', salt, 1000), 'a.bin', sealed));
  await assert.rejects(open(await deriveKey('other', 'pass-one', salt, 1000), 'a.bin', sealed));
  await assert.rejects(open(key, 'b.bin', sealed));
  sealed[20] ^= 1;
  await assert.rejects(open(key, 'a.bin', sealed));
});
