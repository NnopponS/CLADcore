// All study state and the rules that change it. Pure: no DOM, no storage, time is passed in.
import type { Domain, Question } from '../types';

export const DOMAINS: Domain[] = ['fundamentals', 'environment', 'best-practices', 'hardware'];
export const WEIGHT: Record<Domain, number> = { fundamentals: 50, environment: 25, 'best-practices': 15, hardware: 10 };

const DAY = 86_400_000;
/** Flashcard boxes. Short on purpose: the exam is days away, not months. */
const GAPS = [10 * 60_000, DAY / 2, DAY, 2 * DAY, 4 * DAY];
export const CLEAR_STREAK = 2;
export const QUIZ_SIZE = 10;
export const QUIZ_PASS = 80;

export interface Score {
  correct: number;
  total: number;
  percent: number;
  domains: Record<Domain, { correct: number; total: number }>;
}

export interface Attempt {
  id: string;
  examId: string;
  /** set only for a generated exam (weak-spot), whose questions are not a fixed list */
  qids?: string[];
  at: number;
  seconds: number;
  answers: Record<string, number[]>;
  flagged: string[];
  score: Score;
}

export interface Progress {
  v: 1;
  lang: 'en' | 'th';
  examDate: string;
  cards: Record<string, { box: number; due: number }>;
  /** wrong-answer queue: question id -> correct answers in a row since the miss */
  queue: Record<string, number>;
  /** latest result per question */
  last: Record<string, boolean>;
  /** lesson id -> number of cards reached */
  seen: Record<string, number>;
  attempts: Attempt[];
  /** lesson id -> best quiz score in percent, and when it was first passed */
  quiz: Record<string, { best: number; passedAt?: number }>;
}

export function localDate(ms: number): string {
  const d = new Date(ms);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

export function emptyProgress(_now: number): Progress {
  return { v: 1, lang: 'en', examDate: '2027-01-03', cards: {}, queue: {}, last: {}, seen: {}, attempts: [], quiz: {} };
}

/** Accepts stored or imported JSON. Returns null when it is not a CLADcore progress file. */
export function parseProgress(json: string, now: number): Progress | null {
  try {
    const raw = JSON.parse(json);
    if (!raw || raw.v !== 1 || !Array.isArray(raw.attempts)) return null;
    const base = emptyProgress(now);
    const obj = (x: unknown) => !!x && typeof x === 'object' && !Array.isArray(x);
    return {
      v: 1,
      lang: raw.lang === 'th' ? 'th' : 'en',
      examDate: typeof raw.examDate === 'string' ? raw.examDate : base.examDate,
      cards: obj(raw.cards) ? raw.cards : {},
      queue: obj(raw.queue) ? raw.queue : {},
      last: obj(raw.last) ? raw.last : {},
      seen: obj(raw.seen) ? raw.seen : {},
      quiz: obj(raw.quiz) ? raw.quiz : {},
      attempts: raw.attempts.filter((a: Attempt) => a?.id && a.score?.domains && a.answers && a.flagged),
    };
  } catch {
    return null;
  }
}

export function isCorrect(q: Pick<Question, 'correct'>, picked: number[] | undefined): boolean {
  return !!picked && picked.length === q.correct.length && q.correct.every((i) => picked.includes(i));
}

export function recordAnswer(p: Progress, qid: string, ok: boolean): Progress {
  const queue = { ...p.queue };
  if (!ok) queue[qid] = 0;
  else if (qid in queue) {
    queue[qid] += 1;
    if (queue[qid] >= CLEAR_STREAK) delete queue[qid];
  }
  return { ...p, queue, last: { ...p.last, [qid]: ok } };
}

export const passed = (p: Progress, lesson: string) => p.quiz[lesson]?.passedAt !== undefined;

export function recordQuiz(p: Progress, lesson: string, right: number, total: number, now: number): Progress {
  const old = p.quiz[lesson];
  const percent = total ? Math.round((right / total) * 100) : 0;
  const passedAt = old?.passedAt ?? (percent >= QUIZ_PASS ? now : undefined);
  return { ...p, quiz: { ...p.quiz, [lesson]: { best: Math.max(percent, old?.best ?? 0), ...(passedAt !== undefined && { passedAt }) } } };
}

export const shuffle = <T,>(list: T[]) => list.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

/** Never tried first, then missed, then right. Order inside each group is kept. */
export function freshFirst<T extends { id: string }>(p: Progress, questions: T[]): T[] {
  const rank = (id: string) => (!(id in p.last) ? 0 : p.last[id] ? 2 : 1);
  return [...questions].sort((a, b) => rank(a.id) - rank(b.id));
}

export function rateCard(p: Progress, id: string, good: boolean, now: number): Progress {
  const box = good ? Math.min(GAPS.length - 1, (p.cards[id]?.box ?? 0) + 1) : 0;
  return { ...p, cards: { ...p.cards, [id]: { box, due: now + GAPS[box] } } };
}

/** Overdue cards first (oldest first), then cards never rated, in the order given. */
export function dueCards(p: Progress, ids: string[], now: number): string[] {
  const due = ids.filter((id) => p.cards[id] && p.cards[id].due <= now).sort((a, b) => p.cards[a].due - p.cards[b].due);
  return [...due, ...ids.filter((id) => !p.cards[id])];
}

export function scoreExam(questions: Question[], answers: Record<string, number[]>): Score {
  const domains = Object.fromEntries(DOMAINS.map((d) => [d, { correct: 0, total: 0 }])) as Score['domains'];
  let correct = 0;
  for (const q of questions) {
    domains[q.domain].total += 1;
    if (isCorrect(q, answers[q.id])) {
      domains[q.domain].correct += 1;
      correct += 1;
    }
  }
  const total = questions.length;
  return { correct, total, percent: total ? Math.round((correct / total) * 100) : 0, domains };
}

/** Unanswered questions score zero but stay out of the wrong-answer queue. */
export function submitExam(p: Progress, attempt: Attempt, questions: Question[]): Progress {
  let next = p;
  for (const q of questions) {
    const picked = attempt.answers[q.id];
    if (picked?.length) next = recordAnswer(next, q.id, isCorrect(q, picked));
  }
  return { ...next, attempts: [...next.attempts, attempt] };
}

export interface Tally {
  right: number;
  tried: number;
  total: number;
  percent: number | null;
}

export function tally(p: Progress, qids: string[]): Tally {
  let right = 0;
  let tried = 0;
  for (const id of qids) {
    if (id in p.last) {
      tried += 1;
      if (p.last[id]) right += 1;
    }
  }
  return { right, tried, total: qids.length, percent: tried ? Math.round((right / tried) * 100) : null };
}

/**
 * Questions for a weak-spot exam: last answered wrong first, then never tried, then right;
 * inside each group the lowest-scoring lessons first. At most `perLesson` from one lesson so it stays mixed.
 */
export function pickWeak(p: Progress, lessons: { qids: string[] }[], n: number, perLesson = 4): string[] {
  const rank = (id: string) => (p.last[id] === false ? 0 : id in p.last ? 2 : 1);
  return lessons
    .map((l) => ({ pct: tally(p, l.qids).percent ?? 50, qids: [...l.qids].sort((a, b) => rank(a) - rank(b)).slice(0, perLesson) }))
    .sort((a, b) => a.pct - b.pct)
    .flatMap((l, li) => l.qids.map((id) => ({ id, key: rank(id) * 1000 + li })))
    .sort((a, b) => a.key - b.key)
    .slice(0, n)
    .map((x) => x.id);
}

/** Blueprint-weighted estimate. Null until every domain has a few answers. */
export function estimate(byDomain: Record<Domain, Tally>, minTried = 5): number | null {
  if (DOMAINS.some((d) => byDomain[d].tried < minTried)) return null;
  return Math.round(DOMAINS.reduce((sum, d) => sum + (byDomain[d].percent! * WEIGHT[d]) / 100, 0));
}

export function daysUntil(date: string, now: number): number {
  const ms = Date.parse(`${date}T00:00:00`) - Date.parse(`${localDate(now)}T00:00:00`);
  return Number.isNaN(ms) ? 0 : Math.round(ms / DAY);
}

export interface LessonRef {
  id: string;
  cards: number;
}

export type NextAction =
  | { kind: 'resume' }
  | { kind: 'wrong'; count: number }
  | { kind: 'flash'; count: number }
  | { kind: 'learn'; lesson: string; step: number }
  | { kind: 'quiz'; lesson: string }
  | { kind: 'exam' };

/** The single thing to do now. `lessons` arrives in study order. */
export function nextAction(p: Progress, lessons: LessonRef[], hasSession: boolean, now: number): NextAction {
  if (hasSession) return { kind: 'resume' };
  const queued = Object.keys(p.queue).length;
  if (queued >= 8) return { kind: 'wrong', count: queued };
  const due = Object.values(p.cards).filter((c) => c.due <= now).length;
  if (due >= 10) return { kind: 'flash', count: due };
  // The day before and the day of the exam: rehearse instead of reading new material.
  if (daysUntil(p.examDate, now) <= 1 && !p.attempts.some((a) => now - a.at < DAY)) return { kind: 'exam' };
  const open = lessons.find((l) => !passed(p, l.id));
  if (open) {
    const seen = p.seen[open.id] ?? 0;
    return seen < open.cards ? { kind: 'learn', lesson: open.id, step: seen } : { kind: 'quiz', lesson: open.id };
  }
  if (queued) return { kind: 'wrong', count: queued };
  return { kind: 'exam' };
}
