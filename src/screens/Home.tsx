import { Bit } from '../ui/Bit';
import { Md } from '../ui/Md';
import { useEffect, useRef, useState } from 'react';
import { DOMAIN_LABEL, examFor, exams, lessonById, lessons, pool, studyList } from '../data';
import { DOMAINS, WEIGHT, daysUntil, emptyProgress, estimate, nextAction, parseProgress, passed, tally, type Tally } from '../logic/progress';
import { progress, session, update } from '../store';
import { href } from '../router';
import { logout, missingOffline, saveOffline } from '../vault';
import { Dialog, DomainName, Meter, Wire } from '../ui/bits';
import { Today } from '../ui/Today';
import { examReady } from '../logic/plan';
import type { Domain } from '../types';

export function Home() {
  const p = progress.use();
  const s = session.use();
  const now = Date.now();
  const days = daysUntil(p.examDate, now);
  const live = examFor(s) ? s : null;
  const action = nextAction(p, studyList(p).map((l) => ({ id: l.id, cards: l.cards.length })), !!live, now);
  const byDomain = Object.fromEntries(DOMAINS.map((d) => [d, tally(p, pool[d].map((q) => q.id))])) as Record<Domain, Tally>;
  const overall = estimate(byDomain);
  // 5 per card read, 10 per question whose latest answer is right
  const xp = Object.values(p.seen).reduce((a, n) => a + n * 5, 0) + Object.values(p.last).filter(Boolean).length * 10;
  const weak = lessons
    .map((l) => ({ l, t: tally(p, l.questions.map((q) => q.id)) }))
    .filter(({ t }) => t.tried >= 3 && t.percent! < 80)
    .sort((a, b) => a.t.percent! - b.t.percent!)
    .slice(0, 5);

  // One trap a visit, from the weakest lesson, else the one you are on.
  const tipLesson = weak[0]?.l ?? lessons.find((l) => (p.seen[l.id] ?? 0) < l.cards.length) ?? lessons[0];
  const tip = tipLesson.traps[Math.floor(now / 3_600_000) % Math.max(1, tipLesson.traps.length)];

  const next = (() => {
    switch (action.kind) {
      case 'resume':
        return { to: 'run', verb: 'Resume exam', what: examFor(live)!.title };
      case 'wrong':
        return { to: 'review/wrong', verb: 'Fix wrong answers', what: `${action.count} questions in the queue` };
      case 'flash':
        return { to: 'review/cards', verb: 'Review flashcards', what: `${action.count} cards due` };
      case 'learn': {
        const l = lessonById.get(action.lesson)!;
        return { to: `learn/${l.id}/${action.step}`, verb: action.step ? 'Continue lesson' : 'Start lesson', what: l.title[p.lang] };
      }
      case 'quiz':
        return { to: `learn/${action.lesson}/quiz`, verb: 'Take the lesson quiz', what: lessonById.get(action.lesson)!.title[p.lang] };
      case 'exam': {
        const taken = new Set(p.attempts.map((a) => a.examId));
        const e = exams.find((x) => !taken.has(x.id)) ?? exams[0];
        return { to: `exam/${e?.id ?? ''}`, verb: 'Take a mock exam', what: e?.title ?? 'No exams in this build' };
      }
    }
  })();

  return (
    <>
      <div className="countdown">
        <span className="big-num">{Math.max(0, days)}</span>
        <span>
          {days > 1 ? 'days to exam' : days === 1 ? 'day to exam' : days === 0 ? 'exam is today' : 'exam date has passed'}
          <input
            type="date"
            aria-label="Exam date"
            value={p.examDate}
            onChange={(e) => e.target.value && update((x) => ({ ...x, examDate: e.target.value }))}
          />
        </span>
      </div>

      <a className="next" href={href(next.to)}>
        <span className="next-verb">{next.verb}</span>
        <span className="next-what">{next.what}</span>
        <span className="next-arrow" aria-hidden="true">→</span>
      </a>

      <Today all />

      {tip && (
        <a className="bit-says" href={href(`learn/${tipLesson.id}/${tipLesson.cards.length}`)}>
          <Bit size={88} />
          <span className="bubble"><Md>{tip[p.lang]}</Md></span>
        </a>
      )}

      <Ready check={examReady(p, lessons, byDomain)} />

      <ul className="chips">
        <li><strong>{xp}</strong><span>XP</span></li>
        <li><strong>{lessons.filter((l) => passed(p, l.id)).length}/{lessons.length}</strong><span>lessons passed</span></li>
        <li><strong>{p.attempts.length}</strong><span>exams taken</span></li>
      </ul>

      <h2>
        Readiness <span className="aside">{overall === null ? 'pass mark 70%' : `estimate ${overall}%, pass 70%`}</span>
      </h2>
      <ul className="rows">
        {DOMAINS.map((d) => {
          const t = byDomain[d];
          return (
            <li key={d}>
              <a href={href(`review/drill/${d}`)} className="readiness" aria-label={`Drill ${DOMAIN_LABEL[d]}`}>
                <DomainName domain={d} />
                <span className="num">{t.percent === null ? '–' : `${t.percent}%`}</span>
                <Meter percent={t.percent} domain={d} />
                <span className="sub">{WEIGHT[d]}% of exam · {t.tried}/{t.total} tried</span>
              </a>
            </li>
          );
        })}
      </ul>

      <h2>Weakest lessons</h2>
      {weak.length ? (
        <ul className="rows">
          {weak.map(({ l, t }) => (
            <li key={l.id}>
              <a href={href(`learn/${l.id}`)} className="row">
                <Wire domain={l.domain} />
                <span className="grow">{l.title[p.lang]}</span>
                <span className="num">{t.percent}%</span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">None yet. Lessons under 80% show here after 3 answers.</p>
      )}

      <Offline />
      <Backup />
    </>
  );
}

/** What still stands between you and the exam. */
function Ready({ check }: { check: ReturnType<typeof examReady> }) {
  const { high, mocks, weak } = check;
  const rows = [
    { ok: high.passed === high.total, to: 'learn', what: 'Pass every high-priority lesson', now: `${high.passed} of ${high.total}` },
    { ok: mocks.length === 2 && mocks.every((m) => m >= 80), to: 'exam', what: 'Score 80% on two mocks in a row', now: mocks.length ? mocks.map((m) => `${m}%`).join(', ') : 'none yet' },
    { ok: !weak.length, to: weak.length ? `review/drill/${weak[0]}` : 'review', what: 'Reach 70% in every domain', now: weak.length ? `${weak.length} to go` : 'done' },
  ];
  return (
    <section>
      <h2>Ready for the exam? <span className="aside">{check.ok ? 'yes, all three done' : `${rows.filter((r) => r.ok).length} of 3 done`}</span></h2>
      <ul className="rows tasks">
        {rows.map((r) => (
          <li key={r.what}>
            <a className="row" href={href(r.to)}>
              <span className={`tick-box ${r.ok ? 'on' : ''}`} aria-hidden="true">{r.ok ? '✓' : ''}</span>
              <span className="grow">{r.what}</span>
              <span className="sub">{r.now}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One tap puts every picture on this device, so lessons and exams work with no signal. */
function Offline() {
  const [left, setLeft] = useState<number | null>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  useEffect(() => { void missingOffline().then(setLeft); }, []);
  if (left === null) return null; // this browser cannot store files, or it is the dev server
  const save = async () => {
    setState('busy');
    setState(await saveOffline(setLeft) ? 'idle' : 'failed');
  };
  return (
    <section>
      <h2>Use without internet</h2>
      {left === 0 ? <p role="status">Saved on this device. Lessons, quizzes and mock exams work offline.</p> : (
        <>
          <p>{state === 'failed' ? `${left} files could not be saved. Check the connection and try again.` : 'Download once on Wi-Fi, then study anywhere. The PDF is not included.'}</p>
          <button type="button" className="btn primary" disabled={state === 'busy'} onClick={() => void save()}>{state === 'busy' ? `Saving, ${left} files left` : 'Save for offline (23 MB)'}</button>
        </>
      )}
    </section>
  );
}

function Backup() {
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const save = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(progress.get())], { type: 'application/json' }));
    a.download = 'cladcore-progress.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const load = async (f: File) => {
    const parsed = parseProgress(await f.text(), Date.now());
    if (parsed) progress.set(parsed);
    setMessage(parsed ? 'Progress imported.' : 'That file is not a CLADcore progress export.');
  };
  const erase = () => {
    session.set(null);
    progress.set(emptyProgress(Date.now()));
    setConfirmReset(false);
  };
  return (
    <>
      <h2>Progress file</h2>
      <p className="backup">
        <button type="button" className="link" onClick={save}>Export</button>
        <button type="button" className="link" onClick={() => file.current!.click()}>Import</button>
        <button type="button" className="link danger" onClick={() => setConfirmReset(true)}>Reset</button>
        <button type="button" className="link" onClick={() => void logout()}>Log out</button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void load(f);
            e.target.value = '';
          }}
        />
      </p>
      {message && <p role="status">{message}</p>}
      {confirmReset && (
        <Dialog title="Erase all progress?" onClose={() => setConfirmReset(false)}>
          <p>Answers, flashcard schedule and exam results on this device are deleted.</p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => setConfirmReset(false)}>Cancel</button>
            <button type="button" className="btn primary" onClick={erase}>Erase</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
