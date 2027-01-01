import { useEffect, useState } from 'react';
import { deriveKey, open } from './logic/crypt';
import type { Exam, Lesson, Visual } from './types';

interface Core {
  lessons: Lesson[];
  exams: Exam[];
  visuals: Visual[];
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

/** Same name as in public/sw.js, which answers from this cache. */
const CACHE = 'cladcore';
const pictures = () => Object.entries(core!.files).filter(([path]) => !path.endsWith('.pdf')).map(([, [name]]) => new URL(VAULT + name, location.href).href);
const cached = async (c: Cache) => new Set((await c.keys()).map((r) => r.url));

/** How many pictures are not on this device yet. Null where offline use is not possible. */
export async function missingOffline(): Promise<number | null> {
  if (DEV || !('caches' in window) || !navigator.serviceWorker) return null;
  try {
    const have = await cached(await caches.open(CACHE));
    return pictures().filter((u) => !have.has(u)).length;
  } catch {
    return null; // private window
  }
}

/** Stores the app and every picture, still encrypted. False when some are missing; a second call gets only those. */
export async function saveOffline(onLeft: (n: number) => void): Promise<boolean> {
  const c = await caches.open(CACHE);
  await navigator.storage?.persist?.();
  const have = await cached(c);
  const want = pictures();
  // The files of the app itself were fetched before the service worker could see them.
  const app = ['./', `${VAULT}core.bin`, `${VAULT}key.json`, ...performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/assets/'))];
  const todo = [...app, ...want.filter((u) => !have.has(u))];
  let left = todo.length;
  let ok = true;
  const worker = async () => {
    for (let u = todo.pop(); u; u = todo.pop()) {
      try { await c.add(u); onLeft(--left); } catch { ok = false; }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  // Pictures from an older version of the lessons.
  const keep = new Set(want);
  if (ok) for (const u of have) if (/\/vault\/[0-9a-f]{18}\.bin$/.test(u) && !keep.has(u)) await c.delete(u);
  onLeft((await missingOffline()) ?? left);
  return ok;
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
