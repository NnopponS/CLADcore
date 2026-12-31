import { useEffect, useRef, useState } from 'react';
import { COURSE_LABEL, PRIORITIES, lessonById, lessons } from '../data';
import { tally } from '../logic/progress';
import { progress, update } from '../store';
import { go, href, swap } from '../router';
import { DomainName, Head } from '../ui/bits';
import { Md } from '../ui/Md';
import { VisualFigure } from '../ui/Figure';
import { Practice } from '../ui/Practice';
import { Bit, Finish } from '../ui/Bit';
import type { Lesson } from '../types';

const code = (l: Lesson) => `${COURSE_LABEL[l.course]} · L${l.number}`;
const PRIORITY_LABEL = { HIGH: 'Study first', MEDIUM: 'Then', LOW: 'If time allows' };

export function LearnList() {
  const p = progress.use();
  const current = lessons.find((l) => (p.seen[l.id] ?? 0) < l.cards.length)?.id;
  return (
    <>
      <Head title="Learn" />
      {!lessons.length && <p className="empty">No lessons are loaded in this build.</p>}
      {PRIORITIES.map((pr) => {
        const group = lessons.filter((l) => l.priority === pr);
        if (!group.length) return null;
        return (
          <section key={pr}>
            <h2>
              {PRIORITY_LABEL[pr]} <span className="aside">{group.length} lessons</span>
            </h2>
            <ol className="path">
              {group.map((l, n) => {
                const seen = Math.min(p.seen[l.id] ?? 0, l.cards.length);
                const t = tally(p, l.questions.map((q) => q.id));
                const read = seen === l.cards.length;
                const gold = read && t.tried >= 5 && t.percent! >= 80;
                return (
                  <li key={l.id}>
                    {n > 0 && <PathWire from={n - 1} state={read ? 'done' : l.id === current || group[n - 1].id === current ? 'flow' : ''} domain={l.domain} />}
                    <a className={`node-link lesson-row ${l.id === current ? 'current' : ''}`} href={href(`learn/${l.id}`)}>
                      <span
                        className={`node ${l.domain} ${gold ? 'gold' : read ? 'read' : ''}`}
                        style={{ '--ring': `${Math.round((seen / l.cards.length) * 360)}deg` } as React.CSSProperties}
                      >
                        <span>{gold ? '★' : read ? '✓' : `L${l.number}`}</span>
                      </span>
                      <span className="node-text">
                        {l.id === current && <span className="start-tag">{seen ? 'Continue' : 'Start'}</span>}
                        <strong>{l.title[p.lang]}</strong>
                        <span className="sub">
                          {code(l)} · {read ? 'read' : `${seen}/${l.cards.length} cards`}{t.percent === null ? '' : ` · ${t.percent}%`}
                        </span>
                      </span>
                    </a>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </>
  );
}

const INDENT = [0, 28, 56, 28];
/** Wire from the lesson above to this one. Data runs along it into the lesson you are on. */
function PathWire({ from, state, domain }: { from: number; state: string; domain: string }) {
  const [a, b] = [INDENT[from % 4] + 36, INDENT[(from + 1) % 4] + 36];
  const d = `M${a} 0V14H${b}V30`;
  return (
    <svg className={`path-wire ${state} ${domain}`} width="130" height="30" aria-hidden="true">
      <path d={d} />
      {state === 'flow' && <circle r="6" style={{ offsetPath: `path('${d}')` }} />}
    </svg>
  );
}

/** Steps: each card, then the traps, then the quick check. */
export function LessonView({ id, step }: { id: string; step: string | undefined }) {
  const p = progress.use();
  const lesson = lessonById.get(id);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const nCards = lesson?.cards.length ?? 0;
  const trapStep = lesson?.traps.length ? nCards : -1;
  const checkStep = nCards + (trapStep < 0 ? 0 : 1);
  const at = Math.min(checkStep, Math.max(0, Number(step) || 0));
  const before = useRef(at);
  const dir = at < before.current ? 'back' : 'fwd';
  useEffect(() => { before.current = at; }, [at]);
  const [cover, setCover] = useState(false);
  const move = (to: number) => {
    if (to >= 0 && to <= checkStep) swap(`learn/${id}/${to}`);
  };

  useEffect(() => {
    if (!lesson) return;
    const reached = Math.min(at + 1, nCards);
    if (reached > (progress.get().seen[id] ?? 0)) update((x) => ({ ...x, seen: { ...x.seen, [id]: reached } }));
    scrollTo(0, 0);
  }, [id, at, nCards, lesson]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (at === checkStep || document.querySelector('dialog[open]')) return;
      if (e.key === 'ArrowRight') move(at + 1);
      if (e.key === 'ArrowLeft') move(at - 1);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });

  if (!lesson) {
    return (
      <>
        <Head title="Lesson not available" back="learn" />
        <p className="empty">This lesson is not in this build yet.</p>
      </>
    );
  }
  const card = lesson.cards[at];
  return (
    <>
      <Head title={lesson.title[p.lang]} back="learn" />
      <p className="sub lesson-meta">
        {code(lesson)} <DomainName domain={lesson.domain} />
      </p>
      <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={checkStep} aria-valuenow={at} aria-label="Lesson progress">
        <span style={{ width: `${Math.max(6, (at / checkStep) * 100)}%` }} />
      </div>

      {at === checkStep ? (
        <Check key={id} lesson={lesson} />
      ) : (
        <div
          className="swipe"
          onTouchStart={(e) => {
            const scroller = (e.target as HTMLElement).closest('pre, .scroll-x');
            const t = e.touches[0];
            touch.current = scroller && scroller.scrollWidth > scroller.clientWidth ? null : { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={(e) => {
            if (!touch.current) return;
            const dx = e.changedTouches[0].clientX - touch.current.x;
            const dy = e.changedTouches[0].clientY - touch.current.y;
            if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) move(at - Math.sign(dx));
          }}
        >
          {card ? (
            <article key={at} className={`card enter-${dir}`}>
              <p className="count">{at + 1} / {nCards}</p>
              <h2>{card.title[p.lang]}</h2>
              <VisualFigure id={card.visual} />
              {card.body[p.lang].includes('|--') && (
                <button type="button" className="cover-toggle" aria-pressed={cover} onClick={() => setCover(!cover)}>
                  {cover ? (p.lang === 'th' ? 'แสดงคำตอบทั้งหมด' : 'Show all answers') : p.lang === 'th' ? 'ปิดคำตอบแล้วทายดู' : 'Hide answers and guess'}
                </button>
              )}
              <Md cover={cover}>{card.body[p.lang]}</Md>
            </article>
          ) : (
            <article key="traps" className={`card enter-${dir}`}>
              <Bit mood="think" size={72} />
              <p className="count">Traps</p>
              <h2>Where marks are lost</h2>
              <ul className="traps">
                {lesson.traps.map((t, i) => (
                  <li key={i}><Md>{t[p.lang]}</Md></li>
                ))}
              </ul>
            </article>
          )}
          <div className="pager">
            <button type="button" className="btn" disabled={at === 0} onClick={() => move(at - 1)}>Back</button>
            <button type="button" className="btn primary" onClick={() => move(at + 1)}>
              {at + 1 === checkStep ? 'Quick check' : 'Next'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

const ROUND = 5;

/** Five at a time: untried questions first, then missed ones. */
function Check({ lesson }: { lesson: Lesson }) {
  const [round, setRound] = useState(0);
  const pickRound = () => {
    const { last } = progress.get();
    const rank = (qid: string) => (!(qid in last) ? 0 : last[qid] ? 2 : 1);
    return [...lesson.questions].sort((a, b) => rank(a.id) - rank(b.id)).slice(0, ROUND);
  };
  const nextLesson = lessons[lessons.indexOf(lesson) + 1];
  return (
    <Practice
      key={round}
      questions={pickRound()}
      done={(right) => (
        <div className="done">
          <Finish right={right} total={Math.min(ROUND, lesson.questions.length)} />
          <div className="actions">
            {lesson.questions.length > ROUND && (
              <button type="button" className="btn" onClick={() => setRound(round + 1)}>5 more</button>
            )}
            <button type="button" className="btn primary" onClick={() => go(nextLesson ? `learn/${nextLesson.id}` : 'learn')}>
              {nextLesson ? 'Next lesson' : 'All lessons'}
            </button>
          </div>
        </div>
      )}
    />
  );
}
