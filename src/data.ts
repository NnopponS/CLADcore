import type { Domain, Exam, Lesson, Question, Text, Visual } from './types';
import { DOMAINS } from './logic/progress';
import { content } from './vault';

const raw = content();

const PLACEHOLDER = /^Option [A-Z] \(see diagram above\)$/;

/** The converted classic exams carry filler options and source citations. Drop both before display. */
function clean(q: Question): Question {
  // Drop the filler only when nothing on screen could hold those choices and real options remain.
  const filler = (o: Question['options'][number]) => !o.image && PLACEHOLDER.test(o.text);
  const padded =
    !q.image && !q.visual && q.options.filter((o) => !filler(o)).length >= 2 && !q.correct.some((c) => filler(q.options[c]));
  const keep = q.options.map((o, i) => ({ o, i })).filter(({ o }) => !padded || !filler(o));
  const trim = (s: string) => s.replace(/\[Topic:[^\]]*\]\s*/g, '').replace(/\s*References?:[\s\S]*$/, '');
  return {
    ...q,
    options: keep.map(({ o }) => (o.image && PLACEHOLDER.test(o.text) ? { ...o, text: '' } : o)),
    correct: q.correct.map((c) => keep.findIndex((k) => k.i === c)),
    why: { en: trim(q.why.en), th: trim(q.why.th) },
  };
}

export const PRIORITIES = ['HIGH', 'MEDIUM', 'LOW'] as const;
const COURSES = ['core1', 'core2', 'daqmx'];
export const COURSE_LABEL: Record<Lesson['course'], string> = { core1: 'Core 1', core2: 'Core 2', daqmx: 'DAQmx' };
export const DOMAIN_LABEL: Record<Domain, string> = {
  fundamentals: 'Fundamentals',
  environment: 'Environment',
  'best-practices': 'Best practices',
  hardware: 'Hardware',
};

/** Study order: priority, then course, then lesson number. */
export const lessons: Lesson[] = raw.lessons
  .map((l) => ({ ...l, cards: l.cards ?? [], traps: l.traps ?? [], flash: l.flash ?? [], questions: (l.questions ?? []).map(clean) }))
  .sort(
    (a, b) =>
      PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) ||
      COURSES.indexOf(a.course) - COURSES.indexOf(b.course) ||
      a.number - b.number,
  );
export const lessonById = new Map(lessons.map((l) => [l.id, l]));

export const exams: Exam[] = raw.exams
  .map((e) => ({ ...e, questions: e.questions.map(clean) }))
  .sort((a, b) => (a.kind === b.kind ? a.id.localeCompare(b.id) : a.kind === 'new' ? -1 : 1));
export const examById = new Map(exams.map((e) => [e.id, e]));

export const WEAK_ID = 'weak';
/** A fixed exam, or the generated weak-spot exam rebuilt from its question ids. */
export function examFor(x: { examId: string; qids?: string[] } | null | undefined): Exam | undefined {
  if (!x) return undefined;
  if (!x.qids) return examById.get(x.examId);
  const questions = x.qids.map((id) => questionById.get(id)).filter((q): q is Question => !!q);
  return { id: WEAK_ID, title: 'Weak-spot exam', kind: 'new', minutes: Math.ceil(questions.length * 1.5), passPercent: 70, questions };
}

export const questionById = new Map<string, Question>(
  [...lessons.flatMap((l) => l.questions), ...exams.flatMap((e) => e.questions)].map((q) => [q.id, q]),
);

/** Practice pool per domain. Exam questions are used only while no lesson covers a domain, so mocks stay fresh. */
export const pool = Object.fromEntries(
  DOMAINS.map((d) => {
    const fromLessons = lessons.flatMap((l) => l.questions).filter((q) => q.domain === d);
    if (fromLessons.length) return [d, fromLessons];
    const unique = new Map(
      exams.flatMap((e) => e.questions).filter((q) => q.domain === d).map((q) => [q.stem + JSON.stringify(q.options), q]),
    );
    return [d, [...unique.values()]];
  }),
) as Record<Domain, Question[]>;

export const visuals = new Map<string, Visual>(raw.visuals.map((v) => [v.id, v]));

export interface Flash {
  id: string;
  lesson: string;
  q: Text;
  a: Text;
}
export const flashcards: Flash[] = lessons.flatMap((l) => l.flash.map((f) => ({ ...f, lesson: l.id })));

/** Card to open when a question points back to its lesson. */
export function cardFor(q: Question): number {
  const cards = lessonById.get(q.lesson)?.cards ?? [];
  const i = q.visual ? cards.findIndex((c) => c.visual === q.visual) : -1;
  return Math.max(0, i);
}
