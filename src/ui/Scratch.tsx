import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { progress } from '../store';

interface Stroke { erase: boolean; points: [number, number][] }

/** Kept while the site is open, so going back to a question brings its working back. Never written to storage. */
const pages = new Map<string, Stroke[]>();
/** Once a pencil is used, the hand resting on the screen must not draw. */
let pencil = false;

/** Hidden or shown, the same for every question and after a restart. Apart from the study progress. */
const HIDDEN = 'cladcore.scratch-hidden';
let hidden = false;
try { hidden = localStorage.getItem(HIDDEN) === '1'; } catch { /* storage blocked: shown */ }

function paint(c: CanvasRenderingContext2D, s: Stroke) {
  const [first, ...rest] = s.points;
  c.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
  c.lineWidth = s.erase ? 26 : 2.4;
  c.beginPath();
  c.moveTo(...first);
  c.lineTo(first[0] + 0.1, first[1]); // a tap leaves a dot
  for (const p of rest) c.lineTo(...p);
  c.stroke();
}

/** Paper to work out an answer on, with a finger, a pencil or the mouse. */
export function Scratch({ id, board }: { id: string; board?: boolean }) {
  const th = progress.use().lang === 'th';
  const ref = useRef<HTMLCanvasElement>(null);
  const strokes = useRef(pages.get(id) ?? []);
  const live = useRef<number | null>(null);
  const [open, setOpen] = useState(board || !hidden);
  const [erase, setErase] = useState(false);
  const [tall, setTall] = useState(false);
  const [count, setCount] = useState(strokes.current.length);

  const redraw = () => {
    const el = ref.current;
    const c = el?.getContext('2d');
    if (!el || !c) return;
    const dpr = devicePixelRatio || 1;
    el.width = el.clientWidth * dpr; // setting the size also clears the canvas
    el.height = el.clientHeight * dpr;
    c.scale(dpr, dpr);
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = '#1d4ed8';
    strokes.current.forEach((s) => paint(c, s));
  };
  useEffect(() => {
    const watch = new ResizeObserver(redraw);
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, []);

  const at = (e: { clientX: number; clientY: number }): [number, number] => {
    const box = ref.current!.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  };
  const down = (e: PointerEvent) => {
    if (e.pointerType === 'pen') pencil = true;
    if (live.current !== null || e.button !== 0 || (pencil && e.pointerType === 'touch')) return;
    live.current = e.pointerId;
    ref.current!.setPointerCapture(e.pointerId);
    strokes.current.push({ erase, points: [at(e)] });
    redraw();
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== live.current) return;
    const s = strokes.current[strokes.current.length - 1];
    const from = s.points.length - 1;
    const all = e.nativeEvent.getCoalescedEvents?.() ?? []; // the points a fast pencil made between two frames
    s.points.push(...(all.length ? all : [e]).map(at));
    paint(ref.current!.getContext('2d')!, { ...s, points: s.points.slice(from) });
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== live.current) return;
    live.current = null;
    keep(strokes.current);
  };
  const keep = (next: Stroke[]) => {
    strokes.current = next;
    pages.set(id, next);
    setCount(next.length);
    redraw();
  };

  const toggle = () => {
    hidden = open;
    setOpen(!open);
    try { localStorage.setItem(HIDDEN, open ? '1' : ''); } catch { /* remembered until the page closes */ }
  };

  return (
    <section className="scratch" aria-label={th ? 'กระดาษทด' : 'Scratch paper'}>
      <div className="scratch-bar">
        {!board && <button type="button" className="scratch-toggle" aria-expanded={open} onClick={toggle}>
          <strong>{th ? 'กระดาษทด' : 'Scratch paper'}</strong>
          <span>{open ? (th ? 'ซ่อน' : 'Hide') : (th ? 'แสดง' : 'Show')}</span>
        </button>}
        {open && <>
        <button type="button" aria-pressed={!erase} onClick={() => setErase(false)}>{th ? 'ปากกา' : 'Pen'}</button>
        <button type="button" aria-pressed={erase} onClick={() => setErase(true)}>{th ? 'ยางลบ' : 'Eraser'}</button>
        <button type="button" disabled={!count} onClick={() => keep(strokes.current.slice(0, -1))}>{th ? 'ย้อนกลับ' : 'Undo'}</button>
        <button type="button" disabled={!count} onClick={() => keep([])}>{th ? 'ล้าง' : 'Clear'}</button>
        <button type="button" aria-pressed={tall} onClick={() => setTall(!tall)}>{th ? 'ขยาย' : 'Taller'}</button>
        </>}
      </div>
      <div className={`scratch-body ${open ? 'open' : ''}`}>
        <div>
          <canvas ref={ref} className={tall ? 'tall' : ''} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
        </div>
      </div>
    </section>
  );
}
