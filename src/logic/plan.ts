// Spreads what is left over the days before the exam. Recomputed on every visit, so it follows you when you are ahead or behind.
import { DOMAINS, daysUntil, localDate, passed, type Progress, type Tally } from './progress.ts';
import type { Domain } from '../types';

export interface PlanLesson {
  id: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface Plan {
  /** study days left, today included, exam day not */
  days: number;
  /** lessons for today, passed ones included, in study order */
  today: string[];
  mocks: { done: number; goal: number };
  sheet: boolean;
}

/** Full mocks only. The weak-spot exam has its own question list. */
export const mocksOf = (p: Progress) => p.attempts.filter((a) => !a.qids);

/**
 * In the last two days: lessons you got questions wrong in come first, and low-priority lessons
 * you have no mistakes in are left out. Before that, the normal study order.
 */
export function byNeed<T extends PlanLesson>(p: Progress, lessons: T[], lessonOf: (qid: string) => string | undefined, now: number): T[] {
  if (daysUntil(p.examDate, now) > 2) return lessons;
  const missed = new Map<string | undefined, number>();
  for (const [qid, ok] of Object.entries(p.last)) if (!ok) missed.set(lessonOf(qid), (missed.get(lessonOf(qid)) ?? 0) + 1);
  const n = (l: T) => missed.get(l.id) ?? 0;
  return lessons.filter((l) => l.priority !== 'LOW' || n(l)).sort((a, b) => n(b) - n(a));
}

/** `lessons` arrives in study order. */
export function planFor(p: Progress, lessons: PlanLesson[], now: number): Plan {
  const days = Math.max(0, daysUntil(p.examDate, now));
  const isToday = (at?: number) => at !== undefined && localDate(at) === localDate(now);
  const doneToday = lessons.filter((l) => isToday(p.quiz[l.id]?.passedAt));
  const left = lessons.filter((l) => !passed(p, l.id));
  const goal = days ? Math.ceil((left.length + doneToday.length) / days) : 0;
  const next = left.slice(0, Math.max(0, goal - doneToday.length));
  const ids = new Set([...doneToday, ...next].map((l) => l.id));
  return {
    days,
    today: lessons.filter((l) => ids.has(l.id)).map((l) => l.id),
    mocks: { done: mocksOf(p).filter((a) => isToday(a.at)).length, goal: days === 0 ? 0 : days <= 2 ? 2 : 1 },
    sheet: days <= 1,
  };
}

export interface Check {
  ok: boolean;
  high: { passed: number; total: number };
  /** latest two full mocks, newest first */
  mocks: number[];
  /** domains under 70%, or with too few answers to tell */
  weak: Domain[];
}

export function examReady(p: Progress, lessons: PlanLesson[], byDomain: Record<Domain, Tally>): Check {
  const high = lessons.filter((l) => l.priority === 'HIGH');
  const mocks = mocksOf(p).slice(-2).reverse().map((a) => a.score.percent);
  const weak = DOMAINS.filter((d) => byDomain[d].tried < 5 || byDomain[d].percent! < 70);
  const done = high.filter((l) => passed(p, l.id)).length;
  return { ok: done === high.length && mocks.length === 2 && mocks.every((m) => m >= 80) && !weak.length, high: { passed: done, total: high.length }, mocks, weak };
}

/** Lessons that lost the most marks in one exam. */
export function weakestIn(questions: { lesson: string; ok: boolean }[], n = 3): string[] {
  const missed = new Map<string, number>();
  for (const q of questions) if (!q.ok) missed.set(q.lesson, (missed.get(q.lesson) ?? 0) + 1);
  return [...missed].sort((a, b) => b[1] - a[1]).slice(0, n).map(([id]) => id);
}
