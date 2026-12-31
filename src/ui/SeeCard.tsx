import { useState } from 'react';
import { lessonById } from '../data';
import { progress } from '../store';
import type { Question } from '../types';
import { Dialog } from './bits';
import { VisualFigure } from './Figure';
import { Md } from './Md';

/** Opens the lesson card behind a question without leaving the quiz. The neighbours are one tap away. */
export function SeeCard({ q }: { q: Question }) {
  const { lang } = progress.use();
  const [at, setAt] = useState<number | null>(null);
  const lesson = lessonById.get(q.lesson);
  if (!lesson) return null;
  const card = at === null ? null : lesson.cards[at];
  return (
    <>
      {!q.image && !q.visual && !q.after && <VisualFigure id={lesson.cards[q.card ?? 0]?.visual} />}
      <button type="button" className="link" onClick={() => setAt(q.card ?? 0)}>Show me the card</button>
      {card && (
        <Dialog title={card.title[lang]} onClose={() => setAt(null)}>
          <p className="sub">{lesson.title[lang]}</p>
          <VisualFigure key={at} id={card.visual} />
          <Md>{card.body[lang]}</Md>
          <div className="peek-bar">
            <button type="button" className="btn small" aria-label="Previous card" disabled={at === 0} onClick={() => setAt(at! - 1)}>‹</button>
            <span className="count">{at! + 1} / {lesson.cards.length}</span>
            <button type="button" className="btn small" aria-label="Next card" disabled={at === lesson.cards.length - 1} onClick={() => setAt(at! + 1)}>›</button>
            <button type="button" className="btn primary" onClick={() => setAt(null)}>Close</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
