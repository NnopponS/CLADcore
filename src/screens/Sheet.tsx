import { useState } from 'react';
import { COURSE_LABEL, lessons, visuals } from '../data';
import { progress } from '../store';
import { href } from '../router';
import { Head } from '../ui/bits';
import { Md } from '../ui/Md';
import { Results } from '../ui/Figure';
import { Picture } from '../ui/Picture';
import { QuickSheet } from '../ui/QuickSheet';
import type { Card, Lesson } from '../types';

type Lang = 'en' | 'th';
const COURSES: Lesson['course'][] = ['core1', 'core2', 'daqmx'];
const byNumber = (c: Lesson['course']) => lessons.filter((l) => l.course === c).sort((a, b) => a.number - b.number);
const MAX_HITS = 15;

function SheetCard({ card, n, lang }: { card: Card; n: number; lang: Lang }) {
  const vs = (card.visual?.split(',') ?? []).filter((id) => id !== 'ni-core1-L05-17').map((id) => visuals.get(id)).filter((v) => !!v); // that one is a GIF whose still frame says nothing on paper
  // paper has room for three; the other case frames of a diagram stay in the lesson
  const shown = vs.filter((v) => !/^card-.*-f\d+$/.test(v.id)).slice(0, 3);
  return (
    <div className="sheet-card">
      <div className="sheet-top">
        <h4><mark>{n}. {card.title[lang]}</mark></h4>
        {shown.map((v) => (
          <div key={v.id}>
            <Picture path={v.png} alt={v.alt[lang]} />
            {v.result && <Results text={v.result} />}
          </div>
        ))}
        {card.explain && <Md className="say">{card.explain[lang]}</Md>}
      </div>
      <Md>{card.body[lang]}</Md>
    </div>
  );
}

function LessonBody({ l, lang }: { l: Lesson; lang: Lang }) {
  return (
    <>
      {l.cards.map((card, i) => <SheetCard key={i} card={card} n={i + 1} lang={lang} />)}
      {l.traps.length > 0 && (
        <ul className="pen red">
          {l.traps.map((t, i) => <li key={i}><Md>{t[lang]}</Md></li>)}
        </ul>
      )}
    </>
  );
}

/** Closed until tapped: all 32 lessons at once are 470 pictures, too many for a phone. */
function Fold({ l, lang }: { l: Lesson; lang: Lang }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="sheet-lesson" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary><mark>L{l.number}: {l.title[lang]}</mark></summary>
      {open && <LessonBody l={l} lang={lang} />}
    </details>
  );
}

function Hits({ find, lang }: { find: string; lang: Lang }) {
  const words = find.toLowerCase().split(/\s+/);
  const hits = lessons.flatMap((l) => l.cards.map((card, i) => ({ l, card, i }))).filter(({ card: { title, body } }) => {
    const text = `${title.en} ${title.th} ${body.en} ${body.th}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
  return (
    <>
      <p role="status" className="sub">{hits.length > MAX_HITS ? `First ${MAX_HITS} of ${hits.length} cards. Add a word to narrow it down.` : `${hits.length} cards`}</p>
      {hits.slice(0, MAX_HITS).map(({ l, card, i }) => <SheetCard key={`${l.id}-${i}`} card={card} n={i + 1} lang={lang} />)}
    </>
  );
}

/**
 * The revision sheet: highlighted lesson heads, numbered topics, the picture first, a plain explanation,
 * then the facts, traps as red pen notes. On screen each lesson opens with a tap.
 * #/sheet/th/print shows everything at once in a fixed language, for the PDF export.
 */
export function Sheet({ lang: fixed, print }: { lang?: string; print: boolean }) {
  const stored = progress.use().lang;
  const lang = fixed === 'th' || fixed === 'en' ? fixed : stored;
  const [find, setFind] = useState('');
  const term = find.trim();
  return (
    <div className="sheet">
      {!print && (
        <>
          <Head title="Cheat sheet"><a className="link" href={href('sheet/pdf')}>PDF</a></Head>
          <input className="sheet-find" type="search" value={find} onChange={(e) => setFind(e.target.value)} aria-label="Search the cards" placeholder={lang === 'th' ? 'ค้นหา เช่น shift register' : 'Search, e.g. shift register'} />
        </>
      )}

      {term.length > 1 ? <Hits find={term} lang={lang} /> : (
        <>
          <QuickSheet lang={lang} />
          {COURSES.map((c) => (
            <section key={c} className="sheet-course">
              <h2 className="hl-course">{COURSE_LABEL[c]}</h2>
              {byNumber(c).map((l) => print ? (
                <article key={l.id} className="sheet-lesson">
                  <h3><mark>L{l.number}: {l.title[lang]}</mark></h3>
                  <LessonBody l={l} lang={lang} />
                </article>
              ) : <Fold key={l.id} l={l} lang={lang} />)}
            </section>
          ))}
        </>
      )}
    </div>
  );
}
