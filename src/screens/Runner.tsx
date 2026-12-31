import { useEffect, useState } from 'react';
import { examFor } from '../data';
import { scoreExam, submitExam, type Attempt } from '../logic/progress';
import { session, update, type Session } from '../store';
import { go, swap } from '../router';
import { QuestionBody } from '../ui/Question';
import { Dialog } from '../ui/bits';
import type { Exam } from '../types';

const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export function Runner() {
  const s = session.use();
  const exam = examFor(s);
  useEffect(() => {
    // Read live state: submitting clears the session just before the result route opens.
    if (!session.get() && location.hash.startsWith('#/run')) swap('exam');
  }, [s]);
  if (!s || !exam) return null;
  return <Running s={s} exam={exam} />;
}

function submit(exam: Exam) {
  const s = session.get();
  if (!s) return;
  const at = Math.min(Date.now(), s.endsAt);
  const attempt: Attempt = {
    id: `a${s.startedAt}`,
    examId: exam.id,
    qids: s.qids,
    at,
    seconds: Math.round((at - s.startedAt) / 1000),
    answers: s.answers,
    flagged: s.flagged,
    score: scoreExam(exam.questions, s.answers),
  };
  update((p) => submitExam(p, attempt, exam.questions));
  session.set(null);
  swap(`result/${attempt.id}`);
}

function Running({ s, exam }: { s: Session; exam: Exam }) {
  const [now, setNow] = useState(Date.now());
  const [hideTime, setHideTime] = useState(false);
  const [grid, setGrid] = useState(false);
  const [confirm, setConfirm] = useState<'submit' | 'leave' | null>(null);
  const [filter, setFilter] = useState<'all' | 'open' | 'flagged'>('all');
  const left = Math.max(0, Math.ceil((s.endsAt - now) / 1000));
  const total = exam.questions.length;
  const index = Math.min(s.index, total - 1);
  const q = exam.questions[index];
  const flagged = s.flagged.includes(q.id);
  const answered = exam.questions.filter((x) => s.answers[x.id]?.length).length;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  // The deadline is stored, so a reload or a closed tab cannot add time.
  useEffect(() => {
    if (left === 0) submit(exam);
  }, [left, exam]);

  const patch = (next: Partial<Session>) => session.set({ ...session.get()!, ...next });
  const goTo = (i: number) => {
    patch({ index: i, review: false });
    setGrid(false);
    scrollTo(0, 0);
  };
  const openReview = () => {
    setGrid(false);
    patch({ review: true });
    scrollTo(0, 0);
  };
  const choose = (next: number[]) =>
    patch({
      answers: { ...s.answers, [q.id]: next },
      struck: { ...s.struck, [q.id]: (s.struck[q.id] ?? []).filter((x) => !next.includes(x)) },
    });
  const strike = (i: number) => {
    const cur = s.struck[q.id] ?? [];
    patch({ struck: { ...s.struck, [q.id]: cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i] } });
  };

  const items = exam.questions.map((item, i) => ({ item, i }));
  const shown = items.filter(({ item }) =>
    filter === 'open' ? !s.answers[item.id]?.length : filter === 'flagged' ? s.flagged.includes(item.id) : true,
  );
  const cells = (list: typeof items) => (
    <>
      <div className="grid">
        {list.map(({ item, i }) => {
          const done = !!s.answers[item.id]?.length;
          const fl = s.flagged.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              className={[done && 'answered', fl && 'flagged', i === index && !s.review && 'current'].filter(Boolean).join(' ')}
              aria-label={`Question ${i + 1}, ${done ? 'answered' : 'unanswered'}${fl ? ', flagged' : ''}`}
              onClick={() => goTo(i)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <p className="legend">
        <span className="k answered">answered</span>
        <span className="k">open</span>
        <span className="k flagged">flagged</span>
      </p>
    </>
  );

  return (
    <div className="runner">
      <header className="runner-top">
        <button type="button" className="link" onClick={() => setConfirm('leave')}>Exit</button>
        <button type="button" className={`timer ${left < 300 ? 'low' : ''}`} onClick={() => setHideTime(!hideTime)} aria-label="Show or hide time">
          {hideTime ? 'show time' : clock(left)}
        </button>
        <span className="count">{s.review ? 'Review' : `${index + 1} / ${total}`}</span>
      </header>

      <main className="page">
        {s.review ? (
          <>
            <h1>Review before submitting</h1>
            <div className="segmented">
              <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>All {total}</button>
              <button type="button" aria-pressed={filter === 'open'} onClick={() => setFilter('open')}>Unanswered {total - answered}</button>
              <button type="button" aria-pressed={filter === 'flagged'} onClick={() => setFilter('flagged')}>Flagged {s.flagged.length}</button>
            </div>
            {shown.length ? cells(shown) : <p className="empty">No questions in this filter.</p>}
          </>
        ) : (
          <QuestionBody key={q.id} q={q} picked={s.answers[q.id] ?? []} onPick={choose} struck={s.struck[q.id] ?? []} onStrike={strike} />
        )}
      </main>

      <footer className="runner-bottom">
        {s.review ? (
          <>
            <button type="button" className="btn" onClick={() => patch({ review: false })}>Back to question</button>
            <button type="button" className="btn primary" onClick={() => setConfirm('submit')}>Submit exam</button>
          </>
        ) : (
          <>
            <button
              type="button"
              className={`btn flag ${flagged ? 'on' : ''}`}
              aria-pressed={flagged}
              onClick={() => patch({ flagged: flagged ? s.flagged.filter((x) => x !== q.id) : [...s.flagged, q.id] })}
            >
              {flagged ? 'Flagged' : 'Flag'}
            </button>
            <button type="button" className="btn" onClick={() => setGrid(true)}>Grid</button>
            <button type="button" className="btn" disabled={index === 0} onClick={() => goTo(index - 1)}>Prev</button>
            {index < total - 1 ? (
              <button type="button" className="btn primary" onClick={() => goTo(index + 1)}>Next</button>
            ) : (
              <button type="button" className="btn primary" onClick={openReview}>Review</button>
            )}
          </>
        )}
      </footer>

      {grid && (
        <Dialog title={`${answered} of ${total} answered`} onClose={() => setGrid(false)}>
          {cells(items)}
          <div className="actions">
            <button type="button" className="btn" onClick={() => setGrid(false)}>Close</button>
            <button type="button" className="btn primary" onClick={openReview}>Review screen</button>
          </div>
        </Dialog>
      )}
      {confirm === 'submit' && (
        <Dialog title="Submit exam?" onClose={() => setConfirm(null)}>
          <p>
            {answered} of {total} answered.
            {total - answered > 0 && <strong className="bad"> {total - answered} unanswered will count as wrong.</strong>}
          </p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => setConfirm(null)}>Keep working</button>
            <button type="button" className="btn primary" onClick={() => submit(exam)}>Submit</button>
          </div>
        </Dialog>
      )}
      {confirm === 'leave' && (
        <Dialog title="Leave the exam?" onClose={() => setConfirm(null)}>
          <p>Your answers are saved. The clock keeps running.</p>
          <div className="actions stack">
            <button type="button" className="btn primary" onClick={() => setConfirm(null)}>Stay</button>
            <button type="button" className="btn" onClick={() => go('')}>Leave, resume later</button>
            <button type="button" className="btn danger" onClick={() => { session.set(null); swap('exam'); }}>Discard this attempt</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
