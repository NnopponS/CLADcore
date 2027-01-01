import { useEffect, useRef, useState } from 'react';
import { COURSE_LABEL, PRIORITIES, lessonById, lessons, studyList } from '../data';
import { QUIZ_PASS, QUIZ_SIZE, freshFirst, passed, recordQuiz, shuffle } from '../logic/progress';
import { progress, update } from '../store';
import { go, href, swap } from '../router';
import { DomainName, Head } from '../ui/bits';
import { Md } from '../ui/Md';
import { VisualFigure } from '../ui/Figure';
import { Practice } from '../ui/Practice';
import { Bit } from '../ui/Bit';
import { Today } from '../ui/Today';
import type { Lesson, Question } from '../types';

const code = (l: Lesson) => `${COURSE_LABEL[l.course]} · L${l.number}`;
const PRIORITY_LABEL = { HIGH: 'Study first', MEDIUM: 'Then', LOW: 'If time allows' };

export function LearnList() {
  const p = progress.use();
  const current = studyList(p).find((l) => !passed(p, l.id))?.id;
  return (
    <>
      <Head title="Learn" />
      <Today />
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
                const read = seen === l.cards.length;
                const gold = passed(p, l.id);
                const best = p.quiz[l.id]?.best;
                return (
                  <li key={l.id}>
                    {n > 0 && <PathWire from={n - 1} state={gold ? 'done' : l.id === current || group[n - 1].id === current ? 'flow' : ''} domain={l.domain} />}
                    <div className="node-row">
                    <a className={`node-link lesson-row ${l.id === current ? 'current' : ''}`} href={href(`learn/${l.id}`)}>
                      <span
                        className={`node ${l.domain} ${gold ? 'gold' : read ? 'read' : ''}`}
                        style={{ '--ring': `${Math.round((seen / l.cards.length) * 360)}deg` } as React.CSSProperties}
                      >
                        <span>{gold ? '★' : `L${l.number}`}</span>
                      </span>
                      <span className="node-text">
                        {l.id === current && <span className="start-tag">{seen ? 'Continue' : 'Start'}</span>}
                        <strong>{l.title[p.lang]}</strong>
                        <span className="sub">
                          {code(l)} · {gold ? 'passed' : read ? 'read, quiz next' : `${seen}/${l.cards.length} cards`}
                        </span>
                      </span>
                    </a>
                    <a className={`quiz-link ${best === undefined ? '' : gold ? 'good' : 'bad'}`} href={href(`learn/${l.id}/quiz`)} aria-label={`Quiz: ${l.title[p.lang]}`}>
                      Quiz{best !== undefined && <strong>{best}%</strong>}
                    </a>
                    </div>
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

/** Steps: each card with a check-in question after every third, then the traps, then the quiz. */
export function LessonView({ id, step }: { id: string; step: string | undefined }) {
  const p = progress.use();
  const lesson = lessonById.get(id);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const nCards = lesson?.cards.length ?? 0;
  const trapStep = lesson?.traps.length ? nCards : -1;
  const checkStep = nCards + (trapStep < 0 ? 0 : 1);
  const at = step === 'quiz' ? checkStep : Math.min(checkStep, Math.max(0, Number(step) || 0));
  const [ask, setAsk] = useState<{ at: number; q: Question } | null>(null);
  const asking = ask?.at === at ? ask.q : null;
  const before = useRef(at);
  const dir = at < before.current ? 'back' : 'fwd';
  useEffect(() => { before.current = at; }, [at]);
  const [cover, setCover] = useState(false);
  const move = (to: number) => {
    if (to < 0 || to > checkStep || asking) return;
    if (to === at + 1 && to % 3 === 0 && to < nCards) {
      // Recall beats rereading: one question on the last three cards, unless all of theirs are already right.
      const q = freshFirst(progress.get(), lesson!.questions.filter((x) => x.card !== undefined && x.card < to && x.card >= to - 3))[0];
      if (q && !progress.get().last[q.id]) {
        setAsk({ at, q });
        return scrollTo(0, 0);
      }
    }
    swap(`learn/${id}/${to}`);
  };

  useEffect(() => {
    if (!lesson) return;
    scrollTo(0, 0);
    if (at >= nCards) return; // opening the quiz directly does not count the cards as read
    const reached = Math.min(at + 1, nCards);
    if (reached > (progress.get().seen[id] ?? 0)) update((x) => ({ ...x, seen: { ...x.seen, [id]: reached } }));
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
      {at < checkStep && <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={checkStep} aria-valuenow={at} aria-label="Lesson progress">
        <span style={{ width: `${Math.max(6, (at / checkStep) * 100)}%` }} />
      </div>}

      {at === checkStep ? (
        <Quiz key={id} lesson={lesson} />
      ) : asking ? (
        <>
          <p className="quiz-rule"><Bit mood="think" size={56} /><span>Quick recall before you go on.</span></p>
          <Practice key={asking.id} questions={[asking]} endLabel="Continue" onEnd={() => { setAsk(null); swap(`learn/${id}/${at + 1}`); }} />
        </>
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
              {at + 1 === checkStep ? 'Start quiz' : 'Next'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

type Phase = { kind: 'ask' | 'fix'; questions: Question[] } | { kind: 'result'; right: number; total: number; missed: Question[]; fixed: boolean };

/** Ten questions, new ones first. 80% passes the lesson, and missed questions come back until they are right. */
function Quiz({ lesson }: { lesson: Lesson }) {
  const p = progress.use();
  const draw = (): Phase => ({ kind: 'ask', questions: freshFirst(progress.get(), shuffle(lesson.questions)).slice(0, QUIZ_SIZE) });
  const [phase, setPhase] = useState<Phase>(draw);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const [round, setRound] = useState(0); // the same missed question can come back alone, and must start fresh
  const total = Math.min(QUIZ_SIZE, lesson.questions.length);
  const need = Math.ceil((total * QUIZ_PASS) / 100);

  if (phase.kind !== 'result') {
    const fixing = phase.kind === 'fix';
    return (
      <>
        <p className="quiz-rule">
          <Bit mood="think" size={56} />
          <span>{fixing ? 'The ones you missed. They come back until you get them right.' : `Lesson quiz. Get ${need} of ${total} right to pass this lesson.`}</span>
        </p>
        <Practice
          key={round}
          questions={phase.questions}
          onEnd={(missed) => {
            scrollTo(0, 0);
            setRound(round + 1);
            if (fixing) return setPhase(missed.length ? { kind: 'fix', questions: shuffle(missed) } : { kind: 'result', ...score, missed, fixed: true });
            const right = total - missed.length;
            setScore({ right, total });
            update((x) => recordQuiz(x, lesson.id, right, total, Date.now()));
            setPhase({ kind: 'result', right, total, missed, fixed: false });
          }}
        />
      </>
    );
  }

  const ok = phase.right >= need;
  const nextLesson = studyList(p).find((l) => l !== lesson && !passed(p, l.id));
  return (
    <div className="done finish">
      <Bit mood={ok ? 'happy' : 'think'} size={132} />
      <p className={`big-num ${ok ? 'good' : ''}`}>{phase.right}/{phase.total}</p>
      <h2>{ok ? 'Lesson passed' : passed(p, lesson.id) ? 'Below 80% this time. The lesson stays passed.' : `Not yet. You need ${need} of ${total}.`}</h2>
      {phase.fixed && <p>Every missed question is now right.</p>}
      <p className="xp-pop">+{phase.right * 10} XP</p>
      <div className="actions">
        {phase.missed.length > 0 && (
          <button type="button" className="btn primary" onClick={() => setPhase({ kind: 'fix', questions: shuffle(phase.missed) })}>Fix {phase.missed.length} missed</button>
        )}
        <button type="button" className={`btn ${!ok && !phase.missed.length ? 'primary' : ''}`} onClick={() => setPhase(draw())}>{ok ? 'Quiz again' : 'Try again'}</button>
        <button type="button" className={`btn ${ok && !phase.missed.length ? 'primary' : ''}`} onClick={() => go(nextLesson ? `learn/${nextLesson.id}` : 'learn')}>
          {nextLesson ? 'Next lesson' : 'All lessons'}
        </button>
      </div>
    </div>
  );
}
