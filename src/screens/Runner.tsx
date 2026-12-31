import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { examFor } from '../data';
import { scoreExam, submitExam, type Attempt } from '../logic/progress';
import { progress, session, update, type Session } from '../store';
import { go, swap } from '../router';
import { QuestionBody } from '../ui/Question';
import { Scratch } from '../ui/Scratch';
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

/** The proctor bar that floats over the real exam. Nothing here records: the picture is a drawing. */
function ProctorBar({ board, onBoard }: { board: boolean; onBoard: () => void }) {
  const [chat, setChat] = useState(false);
  return (
    <div className="vue-proctor">
      <span className="vue-cam" aria-label="Webcam picture, not recording in practice">
        <svg viewBox="0 0 64 48" aria-hidden="true"><rect width="64" height="48" fill="#cfd8df" /><circle cx="32" cy="19" r="9" fill="#7b8b97" /><path d="M13 48c0-12 9-18 19-18s19 6 19 18z" fill="#7b8b97" /></svg>
        <span>Practice</span>
      </span>
      <button type="button" onClick={() => setChat(true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 0 1 0 18H4l2-3.5A9 9 0 0 1 12 3z" fill="currentColor" /><path d="M8 10h8M8 14h8" stroke="#fff" strokeWidth="1.6" /></svg>
        Chat
      </button>
      <button type="button" aria-pressed={board} onClick={onBoard}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h13M3 5v14h17v-7M7 10h6M7 14h4M21 4l-7 8-1 3 3-1 6-8z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
        Whiteboard
      </button>
      {chat && (
        <Dialog title="Chat" onClose={() => setChat(false)}>
          <p>In the real exam you write to the proctor here. The proctor cannot stop the clock or explain a question.</p>
          <div className="actions"><button type="button" className="btn primary" onClick={() => setChat(false)}>Close</button></div>
        </Dialog>
      )}
    </div>
  );
}

/** Stays mounted while closed, so the work is still there when it opens again. */
function Whiteboard({ id, open, onClose }: { id: string; open: boolean; onClose: () => void }) {
  const [at, setAt] = useState({ x: 0, y: 0 });
  const from = useRef<{ x: number; y: number } | null>(null);
  const drag = (e: PointerEvent) => {
    if (!from.current) return;
    // The title bar must stay on the screen, or the window could not be moved back.
    const x = Math.min(Math.max(e.clientX - from.current.x, 80 - innerWidth), innerWidth - 80);
    setAt({ x, y: Math.min(Math.max(e.clientY - from.current.y, -110), innerHeight - 240) });
  };
  return (
    <section className="vue-board" hidden={!open} aria-label="Whiteboard" style={{ transform: `translate(${at.x}px, ${at.y}px)` }}>
      <div
        className="vue-board-bar"
        onPointerDown={(e) => {
          if ((e.target as Element).closest('button')) return;
          from.current = { x: e.clientX - at.x, y: e.clientY - at.y };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={drag}
        onPointerUp={() => { from.current = null; }}
        onPointerCancel={() => { from.current = null; }}
      >
        <strong>Whiteboard</strong>
        <button type="button" aria-label="Close whiteboard" onClick={onClose}>✕</button>
      </div>
      <textarea aria-label="Whiteboard text" placeholder="Type here" rows={3} spellCheck={false} />
      <Scratch id={id} board />
    </section>
  );
}

const Flag = ({ on }: { on: boolean }) => (
  <svg className="vue-flag" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 18V3c4-2 6 2 11 0v8c-5 2-7-2-11 0" fill={on ? '#ffd54a' : 'none'} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
);

/** Shown before the clock starts, as in the real exam. */
export function Intro({ exam, onBegin, onBack }: { exam: Exam; onBegin: () => void; onBack: () => void }) {
  const { lang } = progress.use();
  return (
    <div className="vue vue-intro">
      <header className="vue-top"><strong>{exam.title}</strong></header>
      <div className="vue-sub" />
      <main className="vue-page">
        <h1>Exam instructions</h1>
        <p>This exam has <b>{exam.questions.length} questions</b>. You have <b>{exam.minutes} minutes</b>. You need <b>{exam.passPercent}%</b> to pass.</p>
        <ul>
          <li>Select <b>Flag for Review</b> to mark a question you want to see again.</li>
          <li>Select <b>Navigator</b> to go to any question.</li>
          <li>Select <b>Whiteboard</b> for your working. It keeps the same notes for the whole exam.</li>
          <li>Tap × beside an answer to cross it out.</li>
          <li>After the last question, the review screen lists what is incomplete or flagged.</li>
          <li>An unanswered question counts as wrong, so answer every one.</li>
        </ul>
        <p>The clock starts when you select <b>Next</b>.</p>
        <div className="vue-note">
          {lang === 'th' ? (
            <><b>วันสอบจริงแบบออนไลน์</b><p>ต้องใช้คอมพิวเตอร์ที่มีจอเดียว ใช้ iPad หรือจอสัมผัสไม่ได้ ห้ามใช้กระดาษ ปากกา และเครื่องคิดเลขของตัวเอง ทดได้เฉพาะบน Whiteboard ซึ่งวาดด้วยเมาส์หรือ trackpad เท่านั้น เริ่ม check-in ก่อนเวลานัด 30 นาที</p></>
          ) : (
            <><b>On the real online exam day</b><p>You need a computer with one screen. An iPad or a touch screen is not allowed. Paper, pens and your own calculator are not allowed. The whiteboard works only with a mouse or trackpad. Start check-in 30 minutes early.</p></>
          )}
        </div>
      </main>
      <footer className="vue-bottom">
        <button type="button" onClick={onBack}>Cancel</button>
        <span className="vue-gap" />
        <button type="button" onClick={onBegin}>Next &gt;</button>
      </footer>
    </div>
  );
}

function Running({ s, exam }: { s: Session; exam: Exam }) {
  const [now, setNow] = useState(Date.now());
  const [hideTime, setHideTime] = useState(false);
  const [nav, setNav] = useState(false);
  const [board, setBoard] = useState(false);
  const [confirm, setConfirm] = useState<'submit' | 'leave' | null>(null);
  /** The questions that Previous and Next step through after "Review Incomplete" or "Review Flagged". */
  const [walk, setWalk] = useState<number[] | null>(null);
  const left = Math.max(0, Math.ceil((s.endsAt - now) / 1000));
  const total = exam.questions.length;
  const index = Math.min(s.index, total - 1);
  const q = exam.questions[index];
  const flagged = s.flagged.includes(q.id);
  const open = exam.questions.flatMap((x, i) => (s.answers[x.id]?.length ? [] : [i]));
  const marked = exam.questions.flatMap((x, i) => (s.flagged.includes(x.id) ? [i] : []));
  const path = walk ?? exam.questions.map((_, i) => i);
  const prev = path.filter((i) => i < index).at(-1);
  const next = path.find((i) => i > index);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  // The deadline is stored, so a reload or a closed tab cannot add time.
  useEffect(() => {
    if (left === 0) submit(exam);
  }, [left, exam]);

  const patch = (change: Partial<Session>) => session.set({ ...session.get()!, ...change });
  const goTo = (i: number) => {
    patch({ index: i, review: false });
    setNav(false);
    scrollTo(0, 0);
  };
  const review = (list: number[] | null) => {
    setWalk(list);
    goTo(list ? list[0] : 0);
  };
  const openReview = () => {
    setNav(false);
    setWalk(null);
    patch({ review: true });
    scrollTo(0, 0);
  };
  const choose = (picked: number[]) =>
    patch({
      answers: { ...s.answers, [q.id]: picked },
      struck: { ...s.struck, [q.id]: (s.struck[q.id] ?? []).filter((x) => !picked.includes(x)) },
    });
  const strike = (i: number) => {
    const cur = s.struck[q.id] ?? [];
    patch({ struck: { ...s.struck, [q.id]: cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i] } });
  };

  const list: ReactNode = (
    <ol className="vue-list">
      {exam.questions.map((item, i) => {
        const done = !!s.answers[item.id]?.length;
        const fl = s.flagged.includes(item.id);
        return (
          <li key={item.id}>
            <button type="button" aria-current={i === index && !s.review ? 'step' : undefined} onClick={() => { setWalk(null); goTo(i); }}>
              <span>Question {i + 1}</span>
              <span className={done ? '' : 'open'}>{done ? 'Complete' : 'Incomplete'}</span>
              {fl ? <span aria-label="Flagged for review"><Flag on /></span> : <span />}
            </button>
          </li>
        );
      })}
    </ol>
  );

  return (
    <div className="vue">
      <ProctorBar board={board} onBoard={() => setBoard(!board)} />
      <header className="vue-top">
        <strong>{exam.title}</strong>
        <button type="button" className={left < 300 ? 'low' : ''} onClick={() => setHideTime(!hideTime)} aria-label="Show or hide time">
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M10 5.5V10l3 2" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
          {!hideTime && <><span className="vue-wide">Time Remaining</span> {clock(left)}</>}
        </button>
        {!s.review && <span className="vue-count">{index + 1} of {total}</span>}
      </header>
      <div className="vue-sub">
        <button type="button" onClick={() => setConfirm('leave')}>Exit</button>
        {!s.review && (
          <button
            type="button"
            accessKey="f"
            aria-pressed={flagged}
            onClick={() => patch({ flagged: flagged ? s.flagged.filter((x) => x !== q.id) : [...s.flagged, q.id] })}
          >
            <Flag on={flagged} />Flag for Review
          </button>
        )}
      </div>

      <main className="vue-page">
        {s.review ? (
          <>
            <h1>Item Review Screen</h1>
            <p>Select a question to go back to it, or use the buttons below. {total - open.length} complete, {open.length} incomplete, {marked.length} flagged.</p>
            {list}
          </>
        ) : (
          <QuestionBody key={q.id} q={q} picked={s.answers[q.id] ?? []} onPick={choose} struck={s.struck[q.id] ?? []} onStrike={strike} />
        )}
      </main>

      <footer className="vue-bottom">
        {s.review ? (
          <>
            <button type="button" onClick={() => setConfirm('submit')}>End Exam</button>
            <span className="vue-gap" />
            <button type="button" onClick={() => review(null)}>Review All</button>
            <button type="button" disabled={!open.length} onClick={() => review(open)}>Review Incomplete</button>
            <button type="button" disabled={!marked.length} onClick={() => review(marked)}>Review Flagged</button>
          </>
        ) : (
          <>
            {walk && <button type="button" onClick={openReview}>Review Screen</button>}
            <span className="vue-gap" />
            <button type="button" accessKey="p" disabled={prev === undefined} onClick={() => goTo(prev!)}>&lt; Previous</button>
            <button type="button" accessKey="v" onClick={() => setNav(true)}>Navigator</button>
            <button type="button" accessKey="n" onClick={() => (next === undefined ? openReview() : goTo(next))}>Next &gt;</button>
          </>
        )}
      </footer>

      <Whiteboard id={`board-${s.startedAt}`} open={board} onClose={() => setBoard(false)} />

      {nav && (
        <Dialog title="Navigator" onClose={() => setNav(false)}>
          {list}
          <div className="actions">
            <button type="button" className="btn" onClick={openReview}>Review Screen</button>
            <button type="button" className="btn primary" onClick={() => setNav(false)}>Close</button>
          </div>
        </Dialog>
      )}
      {confirm === 'submit' && (
        <Dialog title="End exam?" onClose={() => setConfirm(null)}>
          <p>
            {total - open.length} of {total} answered.
            {open.length > 0 && <strong className="bad"> {open.length} unanswered will count as wrong.</strong>}
          </p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => setConfirm(null)}>Keep working</button>
            <button type="button" className="btn primary" onClick={() => submit(exam)}>End Exam</button>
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
