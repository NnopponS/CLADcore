import { useEffect, useState } from 'react';
import { deriveKey, open } from './logic/crypt';
import type { Exam, Lesson, Slide, Visual } from './types';

interface Core {
  lessons: Lesson[];
  exams: Exam[];
  visuals: Visual[];
  slides: Record<string, Slide[]>;
  /** path -> [encrypted file name, checksum] */
  files: Record<string, [string, string]>;
}

const DEV = import.meta.env.DEV;
const VAULT = `${import.meta.env.BASE_URL}vault/`;
let core: Core | undefined;
let key: CryptoKey | undefined;

/** Lessons, exams and pictures list. Only valid after a successful unlock. */
export const content = () => core!;

async function get(name: string, init?: RequestInit) {
  const res = await fetch(VAULT + name, init);
  if (!res.ok) throw new TypeError(`${name}: ${res.status}`);
  return res;
}
const bytes = async (r: Response) => new Uint8Array(await r.arrayBuffer());

async function load(k: CryptoKey) {
  const packed = await open(k, 'core.bin', await bytes(await get('core.bin', { cache: 'no-cache' })));
  core = await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  key = k;
}

/** The key is stored in a form the browser can use but nobody can read out. */
function store<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((ok, fail) => {
    const req = indexedDB.open('cladcore', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('login');
    req.onerror = () => fail(req.error);
    req.onsuccess = () => {
      const r = run(req.result.transaction('login', mode).objectStore('login'));
      r.onsuccess = () => { ok(r.result); req.result.close(); };
      r.onerror = () => fail(r.error);
    };
  });
}

/** 'ok', 'wrong' for a bad login, 'offline' when the files could not be fetched. */
export async function unlock(user: string, pass: string, remember: boolean): Promise<'ok' | 'wrong' | 'offline'> {
  try {
    const m = await (await get('key.json', { cache: 'no-cache' })).json();
    const k = await deriveKey(user, pass, Uint8Array.from(atob(m.salt), (c) => c.charCodeAt(0)), m.rounds);
    await load(k);
    // Private windows may refuse storage. The login still works, it is just not remembered.
    if (remember) await store('readwrite', (s) => s.put(k, 'key')).catch(() => {});
    return 'ok';
  } catch (e) {
    return e instanceof DOMException && e.name === 'OperationError' ? 'wrong' : 'offline';
  }
}

/** Opens with the remembered key. False means the login screen is needed. */
export async function resume(): Promise<boolean> {
  if (DEV) {
    core = await (await fetch('/__content/core.json')).json();
    return true;
  }
  try {
    const k = await store<CryptoKey | undefined>('readonly', (s) => s.get('key'));
    if (!k) return false;
    await load(k);
    return true;
  } catch {
    return false;
  }
}

export async function logout() {
  await store('readwrite', (s) => s.delete('key')).catch(() => {});
  location.reload();
}

const TYPE: Record<string, string> = { png: 'image/png', webp: 'image/webp', gif: 'image/gif', pdf: 'application/pdf' };
const urls = new Map<string, Promise<string>>();

function fileUrl(path: string): Promise<string> {
  let url = urls.get(path);
  if (!url) {
    url = (async () => {
      const entry = core!.files[path];
      if (!entry) throw new Error(`No file ${path}`);
      const data = await open(key!, entry[0], await bytes(await get(entry[0])));
      return URL.createObjectURL(new Blob([data], { type: TYPE[path.split('.').pop()!] }));
    })();
    url.catch(() => urls.delete(path)); // try again next time it is shown
    urls.set(path, url);
  }
  return url;
}

/** Address of a decrypted picture or PDF: undefined while it loads, null when it could not be loaded. */
export function useFile(path: string): string | null | undefined {
  const [got, setGot] = useState<{ path: string; url: string | null }>();
  useEffect(() => {
    if (DEV) return;
    let off = false;
    fileUrl(path).then((url) => !off && setGot({ path, url }), () => !off && setGot({ path, url: null }));
    return () => { off = true; };
  }, [path]);
  if (DEV) return `/__content/${path}`;
  return got?.path === path ? got.url : undefined;
}
