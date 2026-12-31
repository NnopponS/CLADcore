import { COURSE_LABEL, lessons, visuals } from '../data';
import { progress } from '../store';
import { useFile } from '../vault';
import { Head } from '../ui/bits';
import { Md } from '../ui/Md';
import { Results } from '../ui/Figure';
import { Picture } from '../ui/Picture';
import { QuickSheet } from '../ui/QuickSheet';
import type { Lesson } from '../types';

const COURSES: Lesson['course'][] = ['core1', 'core2', 'daqmx'];
const byNumber = (c: Lesson['course']) => lessons.filter((l) => l.course === c).sort((a, b) => a.number - b.number);

function PdfLink({ lang }: { lang: string }) {
  const url = useFile(`CLAD-cheat-sheet-${lang}.pdf`);
  return <a className="link" href={url ?? undefined} download={`CLAD-cheat-sheet-${lang}.pdf`}>PDF {lang.toUpperCase()}</a>;
}

/**
 * Every lesson on one long page, laid out like a hand-made revision sheet: highlighted lesson heads,
 * numbered topics, the picture first, a plain explanation, then the facts, traps as red pen notes. Printed, it is the cheat-sheet PDF.
 * `lang` in the route (#/sheet/th) fixes the language for the PDF export.
 */
export function Sheet({ lang: fixed }: { lang?: string }) {
  const stored = progress.use().lang;
  const lang = fixed === 'th' || fixed === 'en' ? fixed : stored;
  return (
    <div className="sheet">
      <div className="no-print">
        <Head title="Cheat sheet" back="sheet" />
        <p className="sub">
          Whole course on one sheet.{' '}
          {(['th', 'en'] as const).map((l) => (
            <PdfLink key={l} lang={l} />
          ))}{' '}
          <button type="button" className="link" onClick={() => print()}>Print</button>
        </p>
      </div>

      <QuickSheet lang={lang} />

      {COURSES.map((c) => (
        <section key={c} className="sheet-course">
          <h2 className="hl-course">{COURSE_LABEL[c]}</h2>
          {byNumber(c).map((l) => (
            <article key={l.id} className="sheet-lesson">
              <h3><mark>L{l.number}: {l.title[lang]}</mark></h3>
              {l.cards.map((card, i) => {
                const vs = (card.visual?.split(',') ?? []).filter((id) => id !== 'ni-core1-L05-17').map((id) => visuals.get(id)).filter((v) => !!v); // that one is a GIF whose still frame says nothing on paper
                // paper has room for three; the other case frames of a diagram stay in the lesson
                const shown = vs.filter((v) => !/^card-.*-f\d+$/.test(v.id)).slice(0, 3);
                return (
                  <div key={i} className="sheet-card">
                    <div className="sheet-top">
                      <h4><mark>{i + 1}. {card.title[lang]}</mark></h4>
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
              })}
              {l.traps.length > 0 && (
                <ul className="pen red">
                  {l.traps.map((t, i) => <li key={i}><Md>{t[lang]}</Md></li>)}
                </ul>
              )}
            </article>
          ))}
        </section>
      ))}
    </div>
  );
}

