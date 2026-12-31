import { useState, type ReactNode } from 'react';
import type { Question } from '../types';
import { isCorrect, recordAnswer } from '../logic/progress';
import { update } from '../store';
import { QuestionBody } from './Question';
import { Bit } from './Bit';

/** One question at a time with instant feedback. The list is fixed when the round starts. */
export function Practice({ questions, done, note }: { questions: Question[]; done: (right: number) => ReactNode; note?: (q: Question) => ReactNode }) {
  const [list] = useState(questions);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [right, setRight] = useState(0);
  const [run, setRun] = useState(0); // right answers in a row
  const q = list[i];
  if (!q) return <>{done(right)}</>;

  const check = (answer: number[]) => {
    const ok = isCorrect(q, answer);
    setRevealed(true);
    if (ok) setRight((n) => n + 1);
    setRun(ok ? run + 1 : 0);
    update((p) => recordAnswer(p, q.id, ok));
  };
  const next = () => {
    setI(i + 1);
    setPicked([]);
    setRevealed(false);
    scrollTo(0, 0);
  };
  return (
    <section>
      <div className="bar" aria-hidden="true"><span style={{ width: `${Math.max(6, ((i + (revealed ? 1 : 0)) / list.length) * 100)}%` }} /></div>
      <p className="count">{i + 1} / {list.length}</p>
      <QuestionBody
        key={q.id}
        q={q}
        picked={picked}
        revealed={revealed}
        onPick={(answer) => {
          setPicked(answer);
          if (q.correct.length === 1) check(answer);
        }}
      />
      {revealed && note?.(q)}
      <div className={`actions ${revealed ? `feedback ${isCorrect(q, picked) ? 'right' : 'wrong'}` : ''}`}>
        {revealed && <Bit mood={isCorrect(q, picked) ? 'happy' : 'sad'} size={60} />}
        {revealed && <strong className="feedback-text" role="status">{!isCorrect(q, picked) ? 'Not quite' : run > 1 ? `${run} in a row` : 'Correct'}</strong>}
        {revealed ? (
          <button type="button" className="btn primary" onClick={next}>
            {i + 1 < list.length ? 'Next question' : 'See result'}
          </button>
        ) : (
          q.correct.length > 1 && (
            <button type="button" className="btn primary" disabled={!picked.length} onClick={() => check(picked)}>Check</button>
          )
        )}
      </div>
    </section>
  );
}
