// AES-256-GCM with a key made from the login. Shared by the browser and scripts/lock.mjs.
export const ROUNDS = 600_000;
const enc = new TextEncoder();
type Bytes = Uint8Array<ArrayBuffer>;

export async function deriveKey(user: string, pass: string, salt: Bytes, rounds = ROUNDS): Promise<CryptoKey> {
  const secret = await crypto.subtle.importKey('raw', enc.encode(`${user.trim().toLowerCase()}\n${pass.trim()}`), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, secret, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** `name` is bound to the data, so one encrypted file cannot be passed off as another. */
export async function seal(key: CryptoKey, name: string, data: Bytes): Promise<Bytes> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(name) }, key, data));
  const out = new Uint8Array(12 + body.length);
  out.set(iv);
  out.set(body, 12);
  return out;
}

/** Throws when the login is wrong or the data was changed. */
export async function open(key: CryptoKey, name: string, sealed: Bytes): Promise<Bytes> {
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: sealed.subarray(0, 12), additionalData: enc.encode(name) }, key, sealed.subarray(12)));
}
