import { useState } from 'react';
import { examById, examFor, exams, lessonById, lessons, WEAK_ID } from '../data';
import { weakestIn } from '../logic/plan';
import { DOMAINS, isCorrect, localDate, pickWeak } from '../logic/progress';
import { progress, session } from '../store';
import { go, href } from '../router';
import { Dialog, DomainName, Head, Meter } from '../ui/bits';
import { QuestionBody } from '../ui/Question';
import { Bit } from '../ui/Bit';
import { Intro } from './Runner';
import type { Exam } from '../types';

function start(exam: Exam, qids?: string[]) {
  const now = Date.now();
  session.set({
    examId: exam.id,
    qids,
    startedAt: now,
    endsAt: now + exam.minutes * 60_000,
    index: 0,
    review: false,
    answers: {},
    struck: {},
    flagged: [],
  });
  go('run');
}

/** Shuffled so questions from one lesson do not arrive in a block. */
function weakExam(): Exam {
  const qids = pickWeak(progress.get(), lessons.map((l) => ({ qids: l.questions.map((q) => q.id) })), 20).sort(() => Math.random() - 0.5);
  return examFor({ examId: WEAK_ID, qids })!;
}

/** `open` goes straight to the instructions of that exam. */
export function ExamList({ open }: { open?: string }) {
  const p = progress.use();
  const s = session.use();
  const live = examFor(s);
  const [ask, setAsk] = useState<Exam | null>(null);
  const [intro, setIntro] = useState<Exam | null>((!live && open && examById.get(open)) || null);
  const groups = [
    { title: 'New mock exams', list: exams.filter((e) => e.kind === 'new') },
    { title: 'Converted sample exams', list: exams.filter((e) => e.kind === 'classic') },
  ];
  if (intro) return <Intro exam={intro} onBack={() => setIntro(null)} onBegin={() => start(intro, intro.id === WEAK_ID ? intro.questions.map((q) => q.id) : undefined)} />;
  return (
    <>
      <Head title="Exam" />
      {live && (
        <a className="next" href={href('run')}>
          <span className="next-verb">Resume exam</span>
          <span className="next-what">{live.title}</span>
          <span className="next-arrow" aria-hidden="true">→</span>
        </a>
      )}
      <section>
        <h2>Built from your results</h2>
        <ul className="rows">
          <li>
            <button type="button" className="row tall" onClick={() => (live ? setAsk : setIntro)(weakExam())}>
              <span className="grow">
                <span>Weak-spot exam</span>
                <span className="sub">20 questions · 30 min · wrong and untried questions from your lowest lessons</span>
              </span>
              <span className="go">Start</span>
            </button>
          </li>
        </ul>
      </section>
      {groups.map(
        (g) =>
          g.list.length > 0 && (
            <section key={g.title}>
              <h2>{g.title}</h2>
              <ul className="rows">
                {g.list.map((e) => {
                  const tries = p.attempts.filter((a) => a.examId === e.id);
                  const latest = tries.at(-1);
                  return (
                    <li key={e.id}>
                      <button type="button" className="row tall" onClick={() => (live ? setAsk : setIntro)(e)}>
                        <span className="grow">
                          <span>{e.title}</span>
                          <span className="sub">{e.questions.length} questions · {e.minutes} min · pass {e.passPercent}%</span>
                        </span>
                        <span className="go">Start</span>
                      </button>
                      {latest && (
                        <a className="row last" href={href(`result/${latest.id}`)}>
                          <span className="grow sub">
                            Result of {localDate(latest.at)}
                            {tries.length > 1 ? ` · ${tries.length} tries` : ''}
                          </span>
                          <span className={`num ${latest.score.percent >= e.passPercent ? 'good' : 'bad'}`}>{latest.score.percent}%</span>
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ),
      )}
      {ask && (
        <Dialog title="Discard the exam in progress?" onClose={() => setAsk(null)}>
          <p>{live?.title} has not been submitted. Starting another exam deletes its answers.</p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => setAsk(null)}>Cancel</button>
            <button type="button" className="btn primary" onClick={() => { setIntro(ask); setAsk(null); }}>Start new</button>
          </div>
        </Dialog>
      )}
    </>
  );
}

export function Result({ id }: { id: string }) {
  const p = progress.use();
  const [all, setAll] = useState(false);
  const attempt = p.attempts.find((a) => a.id === id);
  const exam = examFor(attempt);
  if (!attempt || !exam) {
    return (
      <>
        <Head title="Result not found" back="exam" />
        <p className="empty">This result is not on this device.</p>
      </>
    );
  }
  const passed = attempt.score.percent >= exam.passPercent;
  const weak = weakestIn(exam.questions.map((q) => ({ lesson: q.lesson, ok: isCorrect(q, attempt.answers[q.id]) }))).filter((l) => lessonById.has(l));
  const items = exam.questions.map((q, n) => ({ q, n })).filter(({ q }) => all || !isCorrect(q, attempt.answers[q.id]));
  return (
    <>
      <Head title={exam.title} back="exam" />
      <div className="score">
        <Bit mood={passed ? 'happy' : 'think'} size={96} />
        <span className={`big-num ${passed ? 'good' : 'bad'}`}>{attempt.score.percent}%</span>
        <span>
          <strong>{passed ? 'Pass' : 'Below pass mark'}</strong>
          <span className="sub">
            {attempt.score.correct}/{attempt.score.total} correct · need {exam.passPercent}%
          </span>
          <span className="sub">
            {Math.floor(attempt.seconds / 60)} min {attempt.seconds % 60} s used
          </span>
        </span>
      </div>
      <ul className="rows">
        {DOMAINS.map((d) => {
          const s = attempt.score.domains[d];
          if (!s.total) return null;
          return (
            <li key={d} className="readiness">
              <DomainName domain={d} />
              <span className="num">{s.correct}/{s.total}</span>
              <Meter percent={Math.round((s.correct / s.total) * 100)} domain={d} />
            </li>
          );
        })}
      </ul>
      {weak.length > 0 && (
        <>
          <h2>Where you lost the most marks</h2>
          <ul className="rows">
            {weak.map((l) => (
              <li key={l}><a className="row" href={href(`learn/${l}`)}><span className="grow">{lessonById.get(l)!.title[p.lang]}</span><span className="go">Read</span></a></li>
            ))}
          </ul>
          <div className="actions"><a className="btn primary" href={href(`review/lessons/${weak.join(',')}`)}>Drill these {weak.length}</a></div>
        </>
      )}
      <h2>Answers</h2>
      <div className="segmented">
        <button type="button" aria-pressed={!all} onClick={() => setAll(false)}>Wrong ({attempt.score.total - attempt.score.correct})</button>
        <button type="button" aria-pressed={all} onClick={() => setAll(true)}>All ({attempt.score.total})</button>
      </div>
      {!items.length && <p className="empty">Every answer was correct.</p>}
      {items.map(({ q, n }) => {
        return (
          <article key={q.id} className="answer">
            <p className="count">Question {n + 1}{attempt.flagged.includes(q.id) ? ' · flagged' : ''}</p>
            <QuestionBody q={q} picked={attempt.answers[q.id] ?? []} revealed />
          </article>
        );
      })}
    </>
  );
}
