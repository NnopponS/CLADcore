import { lazy, Suspense, useEffect } from 'react';
import { progress, update } from './store';
import { href, useRoute } from './router';
import { DOMAINS } from './logic/progress';
import type { Domain } from './types';
import { Home } from './screens/Home';
import { LearnList, LessonView } from './screens/Learn';
import { Cards, Drill, LessonDrill, ReviewHome, Wrong } from './screens/Review';
import { ExamList, Result } from './screens/Exams';
import { Runner } from './screens/Runner';
import { Sheet } from './screens/Sheet';

// The PDF engine is large, so it loads only when the sheet is opened.
const PdfView = lazy(() => import('./screens/PdfView'));

/** A PDF page is unreadable at this width, so phones get the web page first. */
const PHONE = matchMedia('(max-width: 700px)');

const TABS = [['', 'Home'], ['learn', 'Learn'], ['review', 'Review'], ['exam', 'Exam'], ['sheet', 'Sheet']] as const;

export function App() {
  const [a = '', b, c] = useRoute();
  const { lang } = progress.use();
  const page = `${a}/${b ?? ''}`;
  // Braces matter: scrollTo returns a promise in new browsers, which React would treat as a cleanup.
  useEffect(() => {
    scrollTo(0, 0);
  }, [page]);

  if (a === 'run') return <Runner />;

  const screen =
    a === 'learn' ? (b ? <LessonView key={b} id={b} step={c} /> : <LearnList />)
    : a === 'review' ? (
      b === 'cards' ? <Cards />
      : b === 'wrong' ? <Wrong />
      : b === 'drill' && DOMAINS.includes(c as Domain) ? <Drill key={c} domain={c as Domain} />
      : b === 'lessons' && c ? <LessonDrill key={c} ids={c.split(',')} />
      : <ReviewHome />
    )
    : a === 'exam' ? <ExamList key={b} open={b} />
    : a === 'sheet' ? (b === 'pdf' || (!b && !PHONE.matches) ? <Suspense fallback={null}><PdfView /></Suspense> : <Sheet lang={b} print={c === 'print'} />)
    : a === 'result' && b ? <Result key={b} id={b} />
    : <Home />;

  const tab = a === 'result' ? 'exam' : a;
  return (
    <>
      <header className="top">
        <a href={href('')} className="brand">CLADcore</a>
        <div className="lang" role="group" aria-label="Explanation language">
          {(['en', 'th'] as const).map((l) => (
            <button key={l} type="button" aria-pressed={lang === l} onClick={() => update((p) => ({ ...p, lang: l }))}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </header>
      <nav className="tabs" aria-label="Main">
        {TABS.map(([t, label]) => (
          <a key={t} href={href(t)} aria-current={tab === t ? 'page' : undefined}>{label}</a>
        ))}
      </nav>
      <main className="page">{screen}</main>
    </>
  );
}
