import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Question } from '../types';
import * as P from './progress.ts';

const now = Date.parse('2030-01-10T12:00:00');
const q = (id: string, domain: Question['domain'], correct: number[]): Question => ({
  id, domain, correct, lesson: 'core1-L01', stem: id, options: [{ text: 'a' }, { text: 'b' }], why: { en: 'x', th: 'x' },
});

test('a missed question leaves the queue after two correct answers in a row', () => {
  let p = P.recordAnswer(P.emptyProgress(now), 'a', false);
  p = P.recordAnswer(p, 'a', true);
  assert.equal(p.queue.a, 1);
  p = P.recordAnswer(p, 'a', false);
  assert.equal(p.queue.a, 0);
  p = P.recordAnswer(P.recordAnswer(p, 'a', true), 'a', true);
  assert.deepEqual(p.queue, {});
});

test('multi-select needs the exact set', () => {
  assert.equal(P.isCorrect({ correct: [0, 2] }, [2, 0]), true);
  assert.equal(P.isCorrect({ correct: [0, 2] }, [0]), false);
  assert.equal(P.isCorrect({ correct: [0] }, undefined), false);
});

test('flashcards space out when known and reset when missed', () => {
  let p = P.rateCard(P.emptyProgress(now), 'c', true, now);
  assert.equal(p.cards.c.box, 1);
  assert.ok(p.cards.c.due > now);
  assert.deepEqual(P.dueCards(p, ['c', 'd'], now), ['d']);
  assert.deepEqual(P.dueCards(p, ['d', 'c'], now + 86_400_000), ['c', 'd']);
  p = P.rateCard(p, 'c', false, now);
  assert.equal(p.cards.c.box, 0);
});

test('exam score counts blanks as wrong but does not queue them', () => {
  const qs = [q('1', 'fundamentals', [0]), q('2', 'hardware', [1]), q('3', 'hardware', [0])];
  const answers = { '1': [0], '2': [0] };
  const score = P.scoreExam(qs, answers);
  assert.equal(score.percent, 33);
  assert.deepEqual(score.domains.hardware, { correct: 0, total: 2 });
  const p = P.submitExam(P.emptyProgress(now), { id: 'x', examId: 'e', at: now, seconds: 1, answers, flagged: [], score }, qs);
  assert.deepEqual(Object.keys(p.queue), ['2']);
});

test('estimate waits for every domain, then weights by blueprint', () => {
  const t = (percent: number, tried = 10) => ({ right: 0, tried, total: 10, percent });
  const all = { fundamentals: t(80), environment: t(60), 'best-practices': t(100), hardware: t(50) };
  assert.equal(P.estimate(all), 75);
  assert.equal(P.estimate({ ...all, hardware: t(50, 1) }), null);
});

test('weak-spot picker: wrong first, then untried, weakest lesson first, capped per lesson', () => {
  const p = { ...P.emptyProgress(now), last: { a1: true, a2: true, b1: false, b2: true, c1: false } };
  const lessons = [{ qids: ['a1', 'a2', 'a3'] }, { qids: ['b1', 'b2', 'b3'] }, { qids: ['c1', 'c2', 'c3'] }];
  assert.deepEqual(P.pickWeak(p, lessons, 5), ['c1', 'b1', 'c2', 'c3', 'b3']);
  assert.deepEqual(P.pickWeak(p, lessons, 9, 1), ['c1', 'b1', 'a3']);
});

test('next action, days left and import', () => {
  const p = P.emptyProgress(now);
  assert.equal(p.examDate, '2027-01-03');
  const early = new Date(2026, 11, 30, 12).getTime(); // more than a day before the exam, so lessons come first
  assert.equal(P.daysUntil('2027-01-03', early), 4);
  const lessons = [{ id: 'l1', cards: 4 }];
  assert.deepEqual(P.nextAction(p, lessons, false, early), { kind: 'learn', lesson: 'l1', step: 0 });
  assert.equal(P.nextAction({ ...p, seen: { l1: 4 } }, lessons, false, now).kind, 'exam');
  assert.equal(P.nextAction(p, lessons, true, now).kind, 'resume');
  assert.equal(P.parseProgress('{"nope":1}', now), null);
  assert.deepEqual(P.parseProgress(JSON.stringify(p), now), p);
});
