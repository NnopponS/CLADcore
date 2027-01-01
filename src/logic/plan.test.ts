import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byNeed, examReady, planFor, weakestIn, type PlanLesson } from './plan.ts';
import { emptyProgress, recordQuiz, type Attempt, type Tally } from './progress.ts';
import type { Domain } from '../types';

const day = (d: number, h = 12) => new Date(2026, 11, d, h).getTime(); // December 2026; the exam is on 3 January
const lessons: PlanLesson[] = Array.from({ length: 32 }, (_, i) => ({ id: `l${i}`, priority: i < 20 ? 'HIGH' : i < 26 ? 'MEDIUM' : 'LOW' }));
const p0 = emptyProgress(day(31));

test('32 lessons over three days: 11 today, and the list keeps its size while you pass them', () => {
  const plan = planFor(p0, lessons, day(31));
  assert.deepEqual([plan.days, plan.today.length, plan.today[0], plan.mocks.goal, plan.sheet], [3, 11, 'l0', 1, false]);
  let p = p0;
  for (let i = 0; i < 4; i++) p = recordQuiz(p, `l${i}`, 9, 10, day(31));
  assert.deepEqual(planFor(p, lessons, day(31)).today, plan.today);
});

test('falling behind moves lessons to the days left, exam day has none', () => {
  let p = p0;
  for (let i = 0; i < 4; i++) p = recordQuiz(p, `l${i}`, 9, 10, day(31));
  assert.deepEqual([planFor(p, lessons, day(32)).today.length, planFor(p, lessons, day(32)).today[0]], [14, 'l4']);
  const last = planFor(p, lessons, day(33));
  assert.deepEqual([last.today.length, last.mocks.goal, last.sheet], [28, 2, true]);
  assert.deepEqual(planFor(p, lessons, day(34)).today, []);
});

test('last two days: mistakes first, low priority only where there are mistakes', () => {
  const p = { ...p0, last: { 'l22-q1': false, 'l22-q2': false, 'l30-q1': false, 'l3-q1': true } };
  const lessonOf = (q: string) => q.split('-')[0];
  assert.deepEqual(byNeed(p, lessons, lessonOf, day(31)), lessons);
  const list = byNeed(p, lessons, lessonOf, day(32)).map((l) => l.id);
  assert.deepEqual([list.length, ...list.slice(0, 4)], [27, 'l22', 'l30', 'l0', 'l1']);
});

test('ready only when high lessons, two mocks and every domain are good', () => {
  const t = (percent: number, tried = 9): Tally => ({ right: 0, tried, total: 9, percent });
  const good = { fundamentals: t(90), environment: t(75), 'best-practices': t(80), hardware: t(70) } as Record<Domain, Tally>;
  const mock = (percent: number, qids?: string[]) => ({ at: day(31), score: { percent }, qids }) as unknown as Attempt;
  let p = p0;
  for (let i = 0; i < 20; i++) p = recordQuiz(p, `l${i}`, 10, 10, day(31));
  assert.equal(examReady({ ...p, attempts: [mock(60), mock(85), mock(80)] }, lessons, good).ok, true);
  assert.equal(examReady({ ...p, attempts: [mock(85), mock(90, ['x'])] }, lessons, good).ok, false); // weak-spot exam does not count
  assert.deepEqual(examReady({ ...p, attempts: [mock(85), mock(80)] }, lessons, { ...good, hardware: t(60) }).weak, ['hardware']);
  assert.equal(examReady({ ...p0, attempts: [mock(85), mock(80)] }, lessons, good).ok, false);
});

test('weakest lessons in one exam', () => {
  const q = (lesson: string, ok: boolean) => ({ lesson, ok });
  assert.deepEqual(weakestIn([q('a', false), q('b', false), q('b', false), q('c', true)]), ['b', 'a']);
});
