// Encrypts content/ into public/vault/ with the login in .login.local. Unchanged files keep their encrypted copy.
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { ROUNDS, deriveKey, open, seal } from '../src/logic/crypt.ts';
import { core, dir, files, root } from './content.mjs';

execFileSync(process.execPath, [path.join(root, 'scripts/validate.mjs')], { stdio: 'inherit' });

const loginFile = path.join(root, '.login.local');
if (!fs.existsSync(loginFile)) {
  // 20 letters and digits without look-alikes: about 99 bits, safe even though the encrypted files are public.
  const set = 'abcdefghjkmnpqrstuvwxyz23456789';
  const chars = [];
  while (chars.length < 20) { const b = randomBytes(1)[0]; if (b < 248) chars.push(set[b % 31]); }
  fs.writeFileSync(loginFile, `username=clad\npassword=${chars.join('').match(/.{5}/g).join('-')}\n`);
  console.log('New login written to .login.local');
}
const login = Object.fromEntries(fs.readFileSync(loginFile, 'utf8').split(/\r?\n/).filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
if (!login.username || (login.password ?? '').length < 16) throw new Error('.login.local needs username= and a password= of at least 16 characters');

const vault = path.join(root, 'public/vault');
fs.mkdirSync(vault, { recursive: true });
const at = (name) => path.join(vault, name);
const read = (p) => new Uint8Array(fs.readFileSync(p));

let key, salt, old = {};
try {
  const m = JSON.parse(fs.readFileSync(at('key.json'), 'utf8'));
  salt = m.salt;
  key = await deriveKey(login.username, login.password, new Uint8Array(Buffer.from(salt, 'base64')), m.rounds);
  old = JSON.parse(gunzipSync(await open(key, 'core.bin', read(at('core.bin'))))).files;
} catch {
  // First run, or the login changed: new salt, everything encrypted again.
  salt = randomBytes(16).toString('base64');
  key = await deriveKey(login.username, login.password, new Uint8Array(Buffer.from(salt, 'base64')));
  old = {};
}

const map = {};
let fresh = 0;
for (const f of files()) {
  const data = read(path.join(dir, 'files', f));
  const sha = createHash('sha256').update(data).digest('hex').slice(0, 16);
  if (old[f]?.[1] === sha && fs.existsSync(at(old[f][0]))) { map[f] = old[f]; continue; }
  const name = `${randomBytes(9).toString('hex')}.bin`;
  fs.writeFileSync(at(name), await seal(key, name, data));
  map[f] = [name, sha];
  fresh += 1;
}
const plain = Buffer.from(JSON.stringify({ ...core(), files: map }));
fs.writeFileSync(at('core.bin'), await seal(key, 'core.bin', new Uint8Array(gzipSync(plain, { level: 9 }))));
fs.writeFileSync(at('key.json'), JSON.stringify({ salt, rounds: ROUNDS }));

const keep = new Set(['core.bin', 'key.json', ...Object.values(map).map(([n]) => n)]);
for (const n of fs.readdirSync(vault)) if (!keep.has(n)) fs.unlinkSync(at(n));

// Self-check: everything written opens again and matches its source.
if (!gunzipSync(await open(key, 'core.bin', read(at('core.bin')))).equals(plain)) throw new Error('core.bin does not match');
for (const [f, [name]] of Object.entries(map)) if (!Buffer.from(await open(key, name, read(at(name)))).equals(fs.readFileSync(path.join(dir, 'files', f)))) throw new Error(`${f} does not match`);
console.log(`Locked ${Object.keys(map).length} files (${fresh} new), all checked.`);
