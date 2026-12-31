import { useSyncExternalStore } from 'react';
import { emptyProgress, parseProgress, type Progress } from './logic/progress';

export interface Session {
  examId: string;
  qids?: string[];
  startedAt: number;
  endsAt: number;
  index: number;
  review: boolean;
  answers: Record<string, number[]>;
  struck: Record<string, number[]>;
  flagged: string[];
}

function cell<T>(key: string, read: (raw: string | null) => T) {
  let value = read(localStorage.getItem(key));
  const subs = new Set<() => void>();
  const emit = () => subs.forEach((f) => f());
  addEventListener('storage', (e) => {
    if (e.key === key) {
      value = read(e.newValue);
      emit();
    }
  });
  const get = () => value;
  const subscribe = (f: () => void) => {
    subs.add(f);
    return () => subs.delete(f);
  };
  return {
    get,
    set(next: T) {
      value = next;
      try {
        if (next === null) localStorage.removeItem(key);
        else localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Storage full or blocked: keep working from memory.
      }
      emit();
    },
    use: () => useSyncExternalStore(subscribe, get),
  };
}

export const progress = cell<Progress>('cladcore.progress', (raw) => (raw && parseProgress(raw, Date.now())) || emptyProgress(Date.now()));
export const update = (fn: (p: Progress) => Progress) => progress.set(fn(progress.get()));
// Persist the first-visit exam date so "days to exam" counts down instead of staying at 4.
progress.set(progress.get());

export const session = cell<Session | null>('cladcore.session', (raw) => {
  try {
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
});
