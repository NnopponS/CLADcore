import type { Question } from '../types';
import { progress } from '../store';
import { isCorrect } from '../logic/progress';
import { Stem, Md } from './Md';
import { VisualFigure, Zoomable } from './Figure';
import { SeeCard } from './SeeCard';
import { Scratch } from './Scratch';

export const letter = (i: number) => String.fromCharCode(65 + i);

interface Props {
  q: Question;
  picked: number[];
  onPick?: (next: number[]) => void;
  /** Show which options are right, plus the explanation. */
  revealed?: boolean;
  struck?: number[];
  onStrike?: (i: number) => void;
}

export function QuestionBody({ q, picked, onPick, revealed, struck = [], onStrike }: Props) {
  const { lang } = progress.use();
  const multi = q.correct.length > 1;
  const ok = isCorrect(q, picked);
  // As in the real exam: once the diagram is a picture, its description waits behind a tap.
  const [ask, words] = q.image ? q.stem.split('Block diagram, described:') : [q.stem];
  const pick = (i: number) => {
    if (!multi) return onPick?.([i]);
    onPick?.(picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i].sort());
  };
  return (
    <div className="question">
      <Stem text={ask} />
      {q.image && (
        <div className="frames">
          {q.image.split(',').map((path) => (
            <figure key={path} className="figure">
              <Zoomable path={path} alt="Question diagram" />
            </figure>
          ))}
        </div>
      )}
      <VisualFigure id={q.visual} />
      {words && (
        <details className="words">
          <summary>{lang === 'th' ? 'อ่าน diagram เป็นข้อความ' : 'Read the diagram in words'}</summary>
          <Md>{words}</Md>
        </details>
      )}
      {multi && <p className="label">Select all that apply</p>}
      <ol className="options">
        {q.options.map((o, i) => {
          const on = picked.includes(i);
          const right = revealed && q.correct.includes(i);
          const wrong = revealed && on && !q.correct.includes(i);
          const state = [on && 'on', right && 'right', wrong && 'wrong', struck.includes(i) && 'struck'].filter(Boolean).join(' ');
          return (
            <li key={i} className={state}>
              <button
                type="button"
                className="option"
                aria-pressed={on}
                disabled={revealed}
                onClick={() => pick(i)}
                onContextMenu={(e) => {
                  if (onStrike) {
                    e.preventDefault();
                    onStrike(i);
                  }
                }}
              >
                <span className={`key ${multi ? 'square' : ''}`}>{letter(i)}</span>
                <span className="option-text">{o.text}</span>
                {(right || wrong) && <span className="verdict">{right ? (on ? 'Correct' : 'Answer') : 'Yours'}</span>}
              </button>
              {o.image && <Zoomable key={o.image} path={o.image} alt={`Option ${letter(i)}`} className="option-image" />}
              {onStrike && (
                <button type="button" className="strike" aria-label={`Cross out option ${letter(i)}`} aria-pressed={struck.includes(i)} onClick={() => onStrike(i)}>
                  ×
                </button>
              )}
            </li>
          );
        })}
      </ol>
      {revealed && (
        <div className={`why ${ok ? 'right' : 'wrong'}`} role="status">
          <strong>{ok ? 'Correct' : picked.length ? 'Not correct' : 'Not answered'}</strong>
          <Md>{q.why[lang]}</Md>
          {q.after && <Zoomable path={q.after} alt="Answer diagram" />}
          <SeeCard key={q.id} q={q} />
        </div>
      )}
      {onPick && !onStrike /* the exam has one whiteboard instead */ && <Scratch key={q.id} id={q.id} />}
    </div>
  );
}
