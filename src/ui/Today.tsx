import { lessonById, studyList, visuals } from '../data';
import { passed, QUIZ_PASS } from '../logic/progress';
import { planFor } from '../logic/plan';
import { progress } from '../store';
import { href } from '../router';
import { useFile } from '../vault';
import type { Lesson } from '../types';

export const lessonHref = (l: Lesson, seen: number) => href(seen < l.cards.length ? `learn/${l.id}/${seen}` : `learn/${l.id}/quiz`);

function Thumb({ path }: { path: string }) {
  const src = useFile(path);
  return src ? <img src={src} alt="" /> : null;
}

function Tile({ lesson }: { lesson: Lesson }) {
  const p = progress.use();
  const seen = p.seen[lesson.id] ?? 0;
  const done = passed(p, lesson.id);
  const best = p.quiz[lesson.id]?.best;
  const picture = lesson.cards.flatMap((c) => c.visual?.split(',') ?? []).map((id) => visuals.get(id)?.png).find(Boolean);
  return (
    <a className={`tile ${lesson.domain} ${done ? 'done-tile' : ''}`} href={done ? href(`learn/${lesson.id}`) : lessonHref(lesson, seen)}>
      <span className="tile-pic">{picture && <Thumb path={picture} />}</span>
      <strong>{lesson.title[p.lang]}</strong>
      <span className="sub">
        {done ? `✓ Passed, ${best}%` : best !== undefined ? `Quiz ${best}%, need ${QUIZ_PASS}%` : seen >= lesson.cards.length ? 'Quiz next' : seen ? `Card ${seen} of ${lesson.cards.length}` : `${lesson.cards.length} cards, then quiz`}
      </span>
    </a>
  );
}

/** Today's lessons, and with `all` the rest of the day's work. */
export function Today({ all = false }: { all?: boolean }) {
  const p = progress.use();
  const plan = planFor(p, studyList(p), Date.now());
  const list = plan.today.map((id) => lessonById.get(id)!);
  const left = list.filter((l) => !passed(p, l.id)).length;
  const wrong = Object.keys(p.queue).length;
  const tasks = [
    { to: 'exam', label: 'Full mock exam', done: plan.mocks.done >= plan.mocks.goal, text: `${plan.mocks.done} of ${plan.mocks.goal}`, show: plan.mocks.goal > 0 },
    { to: 'review/wrong', label: 'Fix wrong answers', done: !wrong, text: wrong ? `${wrong} left` : 'none left', show: true },
    { to: 'sheet', label: 'Read the cheat sheet once', done: false, text: 'Open', show: plan.sheet },
  ].filter((t) => t.show);
  if (!list.length && !all) return null;
  return (
    <section>
      <h2>
        Today <span className="aside">{plan.days === 0 ? 'keep it light' : left ? `${left} of ${list.length} lessons to pass` : 'all lessons passed'}</span>
      </h2>
      {list.length > 0 && (
        <div className="tiles" tabIndex={0} role="group" aria-label="Lessons for today">
          {[...list].sort((a, b) => Number(passed(p, a.id)) - Number(passed(p, b.id))).map((l) => <Tile key={l.id} lesson={l} />)}
        </div>
      )}
      {all && (
        <ul className="rows tasks">
          {tasks.map((t) => (
            <li key={t.to}>
              <a className="row" href={href(t.to)}>
                <span className={`tick-box ${t.done ? 'on' : ''}`} aria-hidden="true">{t.done ? '✓' : ''}</span>
                <span className="grow">{t.label}</span>
                <span className="sub">{t.text}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
