import { useState } from 'react';
import { DOMAIN_LABEL, flashcards, lessonById, pool, questionById } from '../data';
import { DOMAINS, dueCards, rateCard, tally } from '../logic/progress';
import { progress, update } from '../store';
import { go, href } from '../router';
import { DomainName, Head } from '../ui/bits';
import { Md } from '../ui/Md';
import { Practice } from '../ui/Practice';
import { Bit, Finish } from '../ui/Bit';
import type { Domain, Question } from '../types';

const ROUND = 10;
const CARD_ROUND = 20;

/** Cards from lessons you opened; before that, the whole deck in study order. */
function deck() {
  const { seen } = progress.get();
  const opened = flashcards.filter((f) => seen[f.lesson]);
  return (opened.length ? opened : flashcards).map((f) => f.id);
}

const queuedIds = () => Object.keys(progress.get().queue).filter((id) => questionById.has(id));

const shuffle = <T,>(list: T[]) => list.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

export function ReviewHome() {
  const p = progress.use();
  const queued = queuedIds().length;
  const due = dueCards(p, deck(), Date.now()).length;
  return (
    <>
      <Head title="Review" />
      <ul className="rows">
        <li>
          <a className="row tall" href={href('review/cards')}>
            <span className="grow"><span>Flashcards</span><span className="sub">due now or new</span></span>
            <span className="num">{due}</span>
          </a>
        </li>
        <li>
          <a className="row tall" href={href('review/wrong')}>
            <span className="grow"><span>Wrong answers</span><span className="sub">leave after 2 correct in a row</span></span>
            <span className="num">{queued}</span>
          </a>
        </li>
      </ul>
      <h2>Drill by domain <span className="aside">{ROUND} questions</span></h2>
      <ul className="rows">
        {DOMAINS.map((d) => {
          const t = tally(p, pool[d].map((q) => q.id));
          return (
            <li key={d}>
              <a className="row tall" href={href(`review/drill/${d}`)}>
                <span className="grow"><DomainName domain={d} /><span className="sub">{t.tried}/{t.total} tried</span></span>
                <span className="num">{t.percent === null ? '–' : `${t.percent}%`}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function Cards() {
  const p = progress.use();
  const [queue, setQueue] = useState(() => dueCards(progress.get(), deck(), Date.now()).slice(0, CARD_ROUND));
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(0);
  const card = flashcards.find((f) => f.id === queue[0]);
  const rate = (good: boolean) => {
    update((x) => rateCard(x, card!.id, good, Date.now()));
    // A missed card comes back at the end of this round.
    setQueue((q) => (good ? q.slice(1) : [...q.slice(1), q[0]]));
    if (good) setDone((n) => n + 1);
    setShown(false);
  };
  return (
    <>
      <Head title="Flashcards" back="review">{card && <span className="count">{queue.length} left</span>}</Head>
      {card ? (
        <>
          <div key={`${card.id}${shown}`} className={`flash ${shown ? 'turned' : ''}`}>
            <p className="sub">{lessonById.get(card.lesson)?.title[p.lang]}</p>
            <Md className="flash-q">{card.q[p.lang]}</Md>
            {shown && <Md className="flash-a">{card.a[p.lang]}</Md>}
          </div>
          <div className="pager">
            {shown ? (
              <>
                <button type="button" className="btn" onClick={() => rate(false)}>Again</button>
                <button type="button" className="btn primary" onClick={() => rate(true)}>Got it</button>
              </>
            ) : (
              <button type="button" className="btn primary wide" onClick={() => setShown(true)}>Show answer</button>
            )}
          </div>
        </>
      ) : (
        <div className="done">
          <Bit mood="happy" size={120} />
          <p className="big-num">{done}</p>
          <p>{flashcards.length ? 'cards done. Nothing else due in this round.' : 'No flashcards are loaded in this build.'}</p>
          <div className="actions"><button type="button" className="btn primary" onClick={() => go('review')}>Back to review</button></div>
        </div>
      )}
    </>
  );
}

const lessonNote = (q: Question) => {
  const l = lessonById.get(q.lesson);
  return l ? <p><a className="link" href={href(`learn/${l.id}`)}>Lesson: {l.title[progress.get().lang]}</a></p> : null;
};

export function Wrong() {
  const [round, setRound] = useState(0);
  const list = () => shuffle(queuedIds()).slice(0, ROUND).map((id) => questionById.get(id)!);
  return (
    <>
      <Head title="Wrong answers" back="review" />
      <Practice key={round} questions={list()} note={lessonNote} done={(right) => <WrongDone right={right} again={() => setRound(round + 1)} />} />
    </>
  );
}

function WrongDone({ right, again }: { right: number; again: () => void }) {
  progress.use();
  const left = queuedIds().length;
  return (
    <div className="done">
      <p className="big-num">{right}</p>
      <p>correct this round. {left ? `${left} still in the queue.` : 'The queue is empty.'}</p>
      <div className="actions">
        {left > 0 && <button type="button" className="btn" onClick={again}>Another round</button>}
        <button type="button" className="btn primary" onClick={() => go('review')}>Back to review</button>
      </div>
    </div>
  );
}

export function Drill({ domain }: { domain: Domain }) {
  const [round, setRound] = useState(0);
  const list = () => {
    const { last } = progress.get();
    const rank = (q: Question) => (!(q.id in last) ? 0 : last[q.id] ? 2 : 1);
    return shuffle(pool[domain]).sort((a, b) => rank(a) - rank(b)).slice(0, ROUND);
  };
  return (
    <>
      <Head title={`${DOMAIN_LABEL[domain]} drill`} back="review" />
      <Practice
        key={round}
        questions={list()}
        note={lessonNote}
        done={(right) => (
          <div className="done">
            {pool[domain].length ? <Finish right={right} total={Math.min(ROUND, pool[domain].length)} /> : <p>No questions for this domain yet.</p>}
            <div className="actions">
              {pool[domain].length > 0 && <button type="button" className="btn" onClick={() => setRound(round + 1)}>Another round</button>}
              <button type="button" className="btn primary" onClick={() => go('review')}>Back to review</button>
            </div>
          </div>
        )}
      />
    </>
  );
}
