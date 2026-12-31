import { COURSE_LABEL, lessons, visuals } from '../data';
import { ARRAY_FNS, DAQMX_ORDER, MECH, mechTrace } from '../logic/lab';
import { progress } from '../store';
import { useFile } from '../vault';
import { Head } from '../ui/bits';
import { Md } from '../ui/Md';
import type { Lesson } from '../types';

const span = ([on, off]: [number, number | null]) => (off === null ? `t${on} →  stays` : `t${on} → t${off}`);
const COURSES: Lesson['course'][] = ['core1', 'core2', 'daqmx'];
const byNumber = (c: Lesson['course']) => lessons.filter((l) => l.course === c).sort((a, b) => a.number - b.number);

function Picture({ path, alt }: { path: string; alt: string }) {
  const src = useFile(path);
  return src ? <img src={src} alt={alt} /> : null;
}
function PdfLink({ lang }: { lang: string }) {
  const url = useFile(`CLAD-cheat-sheet-${lang}.pdf`);
  return <a className="link" href={url ?? undefined} download={`CLAD-cheat-sheet-${lang}.pdf`}>PDF {lang.toUpperCase()}</a>;
}

/**
 * Every lesson on one long page, laid out like a hand-made revision sheet: highlighted lesson heads,
 * numbered topics, the picture first, traps as red pen notes. Printed, it is the cheat-sheet PDF.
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

      <section className="sheet-course">
        <h2 className="hl-course">CLAD · 40 Q · 60 min · pass 70% (28/40)</h2>
        <div className="sheet-lesson">
          <h3><mark>12 Array functions</mark></h3>
          <table><tbody>{ARRAY_FNS.map((f) => <tr key={f.name}><th>{f.name}</th><td className="pen">{f.trap}</td></tr>)}</tbody></table>
        </div>
        <div className="sheet-lesson">
          <h3><mark>DAQmx order</mark></h3>
          <p className="chain">{DAQMX_ORDER.map((s, i) => <span key={s}>{i > 0 && ' → '}<b>{s}</b></span>)}</p>
          <p className="pen">time = samples ÷ rate · 2D DBL = rows (channels) × columns (samples)</p>
          <p className="pen red">★ Finite: samples per channel = how many to acquire. Continuous: only the buffer size.</p>
        </div>
        <div className="sheet-lesson">
          <h3><mark>Mechanical action</mark> <span className="aside">press t2 · release t6 · VI reads t4, t8</span></h3>
          <table><tbody>{MECH.map((m) => <tr key={m}><th>{m}</th><td className="pen">TRUE {span(mechTrace(m, 2, 6, [4, 8]))}</td></tr>)}</tbody></table>
          <p className="pen red">★ Latch = resets after the VI reads it. No local variable on a latch.</p>
        </div>
      </section>

      {COURSES.map((c) => (
        <section key={c} className="sheet-course">
          <h2 className="hl-course">{COURSE_LABEL[c]}</h2>
          {byNumber(c).map((l) => (
            <article key={l.id} className="sheet-lesson">
              <h3><mark>L{l.number}: {l.title[lang]}</mark></h3>
              {l.cards.map((card, i) => {
                const vs = (card.visual?.split(',') ?? []).filter((id) => !id.startsWith('ni-')).map((id) => visuals.get(id)).filter((v) => !!v);
                return (
                  <div key={i} className="sheet-card">
                    <h4><mark>{i + 1}. {card.title[lang]}</mark></h4>
                    {vs.map((v) => <Picture key={v.id} path={v.png} alt={v.alt[lang]} />)}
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

