import { useEffect, useState, type ReactNode } from 'react';
import * as S from '../logic/scenes';
import { progress } from '../store';

const useT = () => {
  const { lang } = progress.use();
  return (en: string, th: string) => (lang === 'th' ? th : en);
};
/** Counts up to `end` while playing. */
function useTicks(end: number, ms: number) {
  const [tick, setTick] = useState(0);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return;
    if (tick >= end) return setOn(false);
    const id = setTimeout(() => setTick(tick + 1), ms);
    return () => clearTimeout(id);
  }, [on, tick, end, ms]);
  return { tick, on, play: () => { setTick(0); setOn(true); }, reset: () => { setTick(0); setOn(false); } };
}
const Choice = <T extends string>({ value, options, onPick }: { value: T; options: [T, string][]; onPick: (v: T) => void }) => (
  <div className="s-choice" role="group">
    {options.map(([v, text]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onPick(v)}>{text}</button>)}
  </div>
);
const Slide = ({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (n: number) => void }) => (
  <label className="s-slide"><span>{label}</span><input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} /></label>
);
const Say = ({ children }: { children: ReactNode }) => <p className="w-trap" aria-live="polite">{children}</p>;

function ParallelLoops() {
  const t = useT();
  const [link, setLink] = useState<S.Link>('wire');
  const { tick, on, play, reset } = useTicks(S.PAR_END, 550);
  const { a, aDone, got } = S.parallel(link, tick);
  const bOn = got.length > 0;
  const over = tick >= S.PAR_END;
  return (
    <div className="widget">
      <Choice value={link} onPick={(v) => { setLink(v); reset(); }} options={[['wire', t('Wire', 'สาย')], ['local', 'Local variable'], ['queue', 'Queue']]} />
      <svg viewBox="0 0 340 150" role="img" aria-label="Loop A sends numbers to loop B">
        {(['A', 'B'] as const).map((n, k) => {
          const x = k ? 210 : 10;
          const live = on && (k ? bOn : a !== null && !aDone);
          return (
            <g key={n}>
              <rect x={x} y="20" width="120" height="78" rx="4" className={`s-loop ${live ? 'live' : ''}`} />
              <text x={x + 8} y="38" className="w-svg-s">While {n}</text>
              <text x={x + 60} y="72" textAnchor="middle" className="s-big">{k ? got.at(-1) ?? '…' : a ?? '…'}</text>
              <text x={x + 60} y="90" textAnchor="middle" className="w-svg-s">
                {k ? (over ? t('stopped', 'หยุดแล้ว') : bOn ? t('running', 'กำลังรัน') : t('waiting', 'รออยู่')) : aDone ? t('stopped', 'หยุดแล้ว') : a === null ? t('ready', 'พร้อม') : t('running', 'กำลังรัน')}
              </text>
            </g>
          );
        })}
        <path d="M130 59H210" className={`s-wire ${link === 'wire' ? '' : 'dash'}`} />
        {on && (link === 'wire' ? aDone && !bOn : !aDone) && <circle r="6" className="s-ball" style={{ offsetPath: "path('M130 59H210')" }} />}
        <text x="10" y="126" className="w-svg-s">{t('B received', 'B ได้รับ')}</text>
        {got.map((v, i) => <g key={i} className="s-pop"><rect x={88 + i * 32} y="110" width="26" height="24" rx="5" className="s-item" /><text x={101 + i * 32} y="127" textAnchor="middle" className="w-svg">{v}</text></g>)}
      </svg>
      <button type="button" className="btn primary" disabled={on} onClick={play}>{over ? t('Play again', 'เล่นอีกครั้ง') : t('Run both loops', 'รันทั้งสอง loop')}</button>
      {over && <Say>{
        link === 'wire' ? t('B waited for A to stop and only ever saw the final value, 5. These loops are not parallel.', 'B ต้องรอ A หยุด และเห็นแค่ค่าสุดท้ายคือ 5 จึงไม่ใช่ loop ขนานกัน')
        : link === 'local' ? t('Both ran at once, but slower B read only the latest value and missed 0, 2 and 4.', 'รันพร้อมกัน แต่ B ที่ช้ากว่าอ่านได้แค่ค่าล่าสุด จึงพลาด 0, 2 และ 4')
        : t('Both ran at once and B got every value in order, even after A stopped.', 'รันพร้อมกัน และ B ได้ครบทุกค่าตามลำดับ แม้ A หยุดไปแล้ว')
      }</Say>}
    </div>
  );
}

function Dataflow() {
  const t = useT();
  const [done, setDone] = useState<string[]>([]);
  const [shake, setShake] = useState('');
  const N: Record<string, { x: number; y: number; sym: string; needs: string[]; out: number }> = {
    add: { x: 100, y: 30, sym: '+', needs: [], out: 5 },
    inc: { x: 100, y: 100, sym: '+1', needs: [], out: 8 },
    mul: { x: 210, y: 65, sym: '×', needs: ['add', 'inc'], out: 40 },
  };
  const tap = (k: string) => {
    if (done.includes(k)) return;
    if (N[k].needs.every((n) => done.includes(n))) { setDone([...done, k]); setShake(''); }
    else setShake(k + Date.now());
  };
  return (
    <div className="widget">
      <p className="label">{t('Tap the nodes. Which can run now?', 'แตะ node ตัวไหนรันได้ตอนนี้?')}</p>
      <svg viewBox="0 -12 340 150" role="img" aria-label="(2+3) times (7+1)">
        {[['2', 18], ['3', 46], ['7', 108]].map(([v, y]) => <g key={v}><rect x="20" y={+y - 12} width="24" height="22" className="s-item" /><text x="32" y={+y + 4} textAnchor="middle" className="w-svg">{v}</text></g>)}
        <path d="M44 18H70V24H84M44 46H70V38H84M44 108H84" className="s-wire done" />
        <path d="M118 31H160V58H194" className={`s-wire ${done.includes('add') ? 'done flow' : ''}`} />
        <path d="M118 101H160V74H194" className={`s-wire ${done.includes('inc') ? 'done flow' : ''}`} />
        <path d="M228 66H276" className={`s-wire ${done.includes('mul') ? 'done flow' : ''}`} />
        <rect x="276" y="50" width="48" height="32" rx="3" className="s-item" /><text x="300" y="71" textAnchor="middle" className="s-big">{done.includes('mul') ? 40 : ''}</text>
        {Object.entries(N).map(([k, n]) => (
          <g key={shake.startsWith(k) ? shake : k} className={`s-node ${done.includes(k) ? 'on' : ''} ${shake.startsWith(k) ? 'shake' : ''}`} role="button" tabIndex={0} aria-label={`Node ${n.sym}`}
            onClick={() => tap(k)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(k); } }}>
            <rect x={n.x - 18} y={n.y - 17} width="36" height="36" rx="4" /><text x={n.x} y={n.y + 7} textAnchor="middle">{n.sym}</text>
            {done.includes(k) && <text x={n.x} y={n.y - 22} textAnchor="middle" className="w-svg s-pop">{n.out}</text>}
          </g>
        ))}
      </svg>
      <Say>{shake ? t('× is still waiting: a node runs only when data has reached every input.', '× ยังรออยู่: node รันเมื่อข้อมูลมาถึงครบทุก input เท่านั้น')
        : done.length === 3 ? t('Done. + and +1 could run in either order; × always had to be last.', 'เสร็จ + กับ +1 รันก่อนหลังกันได้ แต่ × ต้องสุดท้ายเสมอ')
        : t('Position on the diagram does not matter, only the wires.', 'ตำแหน่งบน diagram ไม่มีผล ดูที่สายเท่านั้น')}</Say>
      {done.length > 0 && <button type="button" className="link" onClick={() => { setDone([]); setShake(''); }}>{t('Reset', 'เริ่มใหม่')}</button>}
    </div>
  );
}

function Aliasing() {
  const t = useT();
  const [f, setF] = useState(8);
  const [fs, setFs] = useState(10);
  const alias = S.aliasOf(f, fs);
  const wave = (hz: number) => Array.from({ length: 321 }, (_, i) => `${i ? 'L' : 'M'}${10 + i},${60 - 42 * Math.sin((2 * Math.PI * hz * i) / 320)}`).join('');
  const bad = f >= fs / 2;
  return (
    <div className="widget">
      <svg viewBox="0 0 340 120" role="img" aria-label="Signal and its samples over one second">
        <path d={wave(f)} fill="none" stroke="var(--rule-strong)" strokeWidth="1.5" />
        <path d={wave(alias)} fill="none" stroke={bad ? 'var(--bad)' : 'var(--good)'} strokeWidth="3" />
        {Array.from({ length: fs + 1 }, (_, n) => <circle key={n} cx={10 + (320 * n) / fs} cy={60 - 42 * Math.sin((2 * Math.PI * f * n) / fs)} r="4.5" fill="var(--ink)" />)}
      </svg>
      <Slide label={t(`Signal ${f} Hz`, `สัญญาณ ${f} Hz`)} value={f} min={1} max={20} onChange={setF} />
      <Slide label={`Sample rate ${fs} S/s`} value={fs} min={4} max={48} onChange={setFs} />
      <Say>{f * 2 === fs ? t('Exactly twice the signal: the samples can all land on zero. Go above 2×.', 'เท่ากับ 2 เท่าพอดี: sample อาจตกที่ศูนย์ทั้งหมด ต้องมากกว่า 2 เท่า')
        : bad ? t(`Aliased: the samples look like ${Math.abs(alias)} Hz. The rate must be above ${2 * f} S/s.`, `เกิด aliasing: sample ดูเหมือน ${Math.abs(alias)} Hz ต้องใช้ rate มากกว่า ${2 * f} S/s`)
        : t(`Correct frequency.${fs >= 10 * f ? ' Shape is good too (10× or more).' : ' For the shape, aim for about 10×.'}`, `ความถี่ถูกต้อง${fs >= 10 * f ? ' และรูปร่างดีด้วย (10 เท่าขึ้นไป)' : ' ถ้าต้องการรูปร่าง ใช้ประมาณ 10 เท่า'}`)}</Say>
    </div>
  );
}

function Resolution() {
  const t = useT();
  const [bits, setBits] = useState(3);
  const [range, setRange] = useState<'10' | '5' | '1'>('10');
  const span = 2 * Number(range);
  const w = S.codeWidth(span, bits);
  const y = (v: number) => 60 - (v / 10) * 50;
  const q = (v: number) => Math.max(-span / 2, Math.min(span / 2 - w, Math.round(v / w) * w));
  const pts = Array.from({ length: 161 }, (_, i) => 0.9 * Math.sin((2 * Math.PI * i) / 160));
  const line = (g: (v: number) => number, step: boolean) => pts.map((v, i) => `${i ? (step ? `H${10 + 2 * i}V` : `L${10 + 2 * i},`) : `M10,`}${y(g(v) * (10 / (span / 2)))}`).join('');
  return (
    <div className="widget">
      <p className="label">{t('A ±0.9 V signal, drawn against the full input range', 'สัญญาณ ±0.9 V เทียบกับช่วง input เต็ม')}</p>
      <svg viewBox="0 0 340 120" role="img" aria-label="Quantised signal">
        <path d={line((v) => v, false)} fill="none" stroke="var(--rule-strong)" strokeWidth="1.5" />
        <path d={line(q, true)} fill="none" stroke="var(--environment)" strokeWidth="2.5" />
      </svg>
      <Slide label={`${bits} bits = ${(2 ** bits).toLocaleString('en')} levels`} value={bits} min={3} max={16} onChange={setBits} />
      <Choice value={range} onPick={setRange} options={[['10', '±10 V'], ['5', '±5 V'], ['1', '±1 V']]} />
      <Say>{t('Code width', 'Code width')} = {span} V ÷ 2^{bits} = <strong>{w >= 0.01 ? `${+w.toFixed(3)} V` : `${+(w * 1000).toFixed(3)} mV`}</strong>. {t('More bits or a smaller range means a finer step.', 'bit มากขึ้นหรือ range แคบลง ขั้นจะละเอียดขึ้น')}</Say>
    </div>
  );
}

function Trigger() {
  const t = useT();
  const [mode, setMode] = useState<'start' | 'reference'>('start');
  const [pre, setPre] = useState(6);
  const at = 20, total = 16;
  const [from, to] = S.captured(mode, at, total, pre);
  const v = (i: number) => (i < at ? 88 + 3 * Math.sin(i * 1.7) : 30 + 40 * Math.exp(-(i - at) / 7) * Math.sin((i - at) * 1.1 + 1.6) * -1 + 20);
  return (
    <div className="widget">
      <Choice value={mode} onPick={setMode} options={[['start', 'Start trigger'], ['reference', 'Reference trigger']]} />
      <svg viewBox="0 0 340 130" role="img" aria-label="Samples kept around a trigger">
        <rect className="s-window" x={6 + from * 8} y="8" width={total * 8} height="100" rx="6" />
        <line x1={10 + at * 8 - 4} x2={10 + at * 8 - 4} y1="4" y2="112" stroke="var(--bad)" strokeWidth="2" strokeDasharray="5 4" />
        <text x={10 + at * 8} y="126" textAnchor="middle" className="w-svg-s">trigger</text>
        {Array.from({ length: 40 }, (_, i) => <circle key={i} cx={10 + i * 8} cy={v(i)} r={i >= from && i <= to ? 4 : 2.5} fill={i >= from && i <= to ? 'var(--fundamentals)' : 'var(--rule-strong)'} />)}
      </svg>
      {mode === 'reference' && <Slide label={`Pretrigger samples: ${pre}`} value={pre} min={2} max={14} onChange={setPre} />}
      <Say>{mode === 'start' ? t(`Acquisition begins at the trigger: 0 before, ${total} after.`, `เริ่มเก็บที่ trigger: ก่อน 0 หลัง ${total}`)
        : t(`The buffer was already filling: ${pre} before + ${total - pre} after = ${total}.`, `buffer เก็บอยู่ก่อนแล้ว: ก่อน ${pre} + หลัง ${total - pre} = ${total}`)}</Say>
    </div>
  );
}

function ErrorFlow() {
  const t = useT();
  const nodes = ['Create', 'Timing', 'Start', 'Read', 'Clear'];
  const [fail, setFail] = useState<number | null>(null);
  const st = S.errorChain(nodes, fail);
  const label = { ran: t('runs', 'ทำงาน'), error: 'ERROR', skipped: t('skipped', 'ข้าม'), 'cleans up': t('cleans up', 'คืนทรัพยากร') };
  return (
    <div className="widget">
      <p className="label">{t('Tap a VI to make it fail', 'แตะ VI เพื่อให้เกิด error')}</p>
      <div className="s-chain">
        {nodes.map((n, i) => (
          <button key={n} type="button" className={st[i].replace(' ', '-')} aria-pressed={fail === i} onClick={() => setFail(fail === i ? null : i)}>
            <strong>{n}</strong><span>{label[st[i]]}</span>
          </button>
        ))}
      </div>
      <Say>{fail === null ? t('No error: every VI does its work, in wire order.', 'ไม่มี error: ทุก VI ทำงานตามลำดับสาย')
        : t(`error out at the end reports the error from ${nodes[fail]}. The VIs in between pass it on without doing their work.`, `error out ปลายสายรายงาน error จาก ${nodes[fail]} ส่วน VI ระหว่างทางแค่ส่งต่อโดยไม่ทำงาน`)}</Say>
    </div>
  );
}

function BufferScene() {
  const t = useT();
  const size = 1000;
  const [perRead, setPerRead] = useState(100);
  const [loopMs, setLoopMs] = useState(200);
  const { tick, on, play, reset } = useTicks(20, 260);
  const { left, overflowAt } = S.backlog(1000, perRead, loopMs, size, tick);
  const need = loopMs; // 1000 S/s: samples arriving per iteration equals the loop time in ms
  return (
    <div className="widget">
      <p className="label">{t('DAQ fills the buffer at 1000 S/s; your loop empties it', 'DAQ เติม buffer ที่ 1000 S/s ส่วน loop ของคุณดึงออก')}</p>
      <div className={`s-tank ${overflowAt ? 'over' : ''}`} role="img" aria-label={`${left} of ${size} samples waiting`}>
        <span style={{ height: `${(left / size) * 100}%` }} /><b>{overflowAt ? 'OVERFLOW' : `${left} / ${size}`}</b>
      </div>
      <Slide label={t(`Samples per read: ${perRead}`, `จำนวนต่อการอ่าน: ${perRead}`)} value={perRead} min={50} max={500} step={50} onChange={(n) => { setPerRead(n); reset(); }} />
      <Slide label={t(`Loop time: ${loopMs} ms`, `เวลาต่อรอบ: ${loopMs} ms`)} value={loopMs} min={50} max={400} step={50} onChange={(n) => { setLoopMs(n); reset(); }} />
      <button type="button" className="btn primary" disabled={on} onClick={play}>{t('Run 20 iterations', 'รัน 20 รอบ')}</button>
      <Say>{overflowAt ? t(`Overflow at iteration ${overflowAt}: ${need} samples arrive per loop but only ${perRead} leave. Read more per loop or make the loop faster.`, `ล้นที่รอบ ${overflowAt}: เข้ามา ${need} ต่อรอบ แต่อ่านออกแค่ ${perRead} ให้อ่านมากขึ้นหรือทำ loop ให้เร็วขึ้น`)
        : perRead >= need ? t(`Keeps up: ${need} arrive per loop and Read can take ${perRead}.`, `ทัน: เข้ามา ${need} ต่อรอบ และอ่านได้ถึง ${perRead}`)
        : t(`${need} arrive per loop, ${perRead} are read. What will happen?`, `เข้ามา ${need} ต่อรอบ อ่านออก ${perRead} จะเกิดอะไรขึ้น?`)}</Say>
    </div>
  );
}

function StateMachine() {
  const t = useT();
  const [s, setS] = useState<S.State>('Init');
  const [n, setN] = useState(0);
  const [start, setStart] = useState(false);
  const [stop, setStop] = useState(false);
  const at: Record<string, [number, number]> = { Init: [50, 34], Idle: [170, 34], Acquire: [290, 34], Shutdown: [230, 106] };
  const step = () => { setS(S.nextState(s, start, stop)); setN(n + 1); setStart(false); };
  return (
    <div className="widget">
      <svg viewBox="0 0 340 140" role="img" aria-label={`Current state ${s}`}>
        <path d="M86 34H134M206 34H254M182 52L212 88M278 52L248 88" className="s-wire" />
        {Object.entries(at).map(([k, [x, y]]) => (
          <g key={k} className={`s-state ${s === k ? 'on' : ''}`}><rect x={x - 38} y={y - 17} width="76" height="34" rx="17" /><text x={x} y={y + 5} textAnchor="middle">{k}</text></g>
        ))}
        <text x="50" y="112" textAnchor="middle" className="w-svg-s">i = {n}</text>
      </svg>
      <div className="w-row">
        <button type="button" className="btn" aria-pressed={start} disabled={s === 'ended'} onClick={() => setStart(!start)}>Start: {start ? 'T' : 'F'}</button>
        <button type="button" className="btn danger" aria-pressed={stop} disabled={s === 'ended'} onClick={() => setStop(!stop)}>Stop: {stop ? 'T' : 'F'}</button>
        {s === 'ended'
          ? <button type="button" className="btn primary" onClick={() => { setS('Init'); setN(0); setStart(false); setStop(false); }}>{t('Run again', 'รันใหม่')}</button>
          : <button type="button" className="btn primary" onClick={step}>{t('Next iteration', 'รอบถัดไป')}</button>}
      </div>
      <Say>{s === 'ended' ? t('Shutdown sent TRUE to the stop terminal, so the loop ended after cleaning up.', 'Shutdown ส่ง TRUE ไปที่ stop terminal loop จึงจบหลังเก็บกวาดแล้ว')
        : t(`Case "${s}" runs now. It puts the next state (an enum) in the shift register: ${S.nextState(s, start, stop) === 'ended' ? 'loop stops' : S.nextState(s, start, stop)}.`, `case "${s}" รันอยู่ และใส่ state ถัดไป (enum) ลง shift register: ${S.nextState(s, start, stop) === 'ended' ? 'หยุด loop' : S.nextState(s, start, stop)}`)}</Say>
    </div>
  );
}

function Race() {
  const t = useT();
  const [g, setG] = useState(0);
  const [held, setHeld] = useState<Record<string, number | null>>({ A: null, B: null });
  const [log, setLog] = useState<string[]>([]);
  const did = (x: string) => log.includes(x);
  const read = (l: string) => { setHeld({ ...held, [l]: g }); setLog([...log, `${l}r`]); };
  const write = (l: string) => { setG(held[l]! + 1); setLog([...log, `${l}w`]); };
  const over = did('Aw') && did('Bw');
  return (
    <div className="widget">
      <p className="label">{t('Two loops each add 1 to the same global. You choose the order.', 'สอง loop บวก 1 ให้ global ตัวเดียวกัน คุณเลือกลำดับเอง')}</p>
      <div className="s-race">
        {['A', 'B'].map((l) => (
          <div key={l}>
            <strong>Loop {l}</strong>
            <button type="button" className="btn" disabled={did(`${l}r`)} onClick={() => read(l)}>{t('Read', 'อ่าน')}{held[l] !== null && `: ${held[l]}`}</button>
            <button type="button" className="btn" disabled={!did(`${l}r`) || did(`${l}w`)} onClick={() => write(l)}>{t('Write +1', 'เขียน +1')}</button>
          </div>
        ))}
        <output key={log.length} className="s-global"><span>Global</span><b>{g}</b></output>
      </div>
      <Say>{!over ? t('Can you make the total come out wrong?', 'ทำให้ผลรวมผิดได้ไหม?')
        : g === 2 ? t('2: correct, but only because one loop finished before the other read. Nothing in the code guarantees that. Try mixing them.', '2: ถูก แต่เพราะ loop หนึ่งทำเสร็จก่อนอีก loop อ่าน ไม่มีอะไรในโค้ดรับประกัน ลองสลับดู')
        : t('1: race condition. Both read 0, so one update was lost. A functional global variable keeps read and write together.', '1: race condition ทั้งคู่อ่านได้ 0 จึงหายไปหนึ่งครั้ง functional global variable ทำให้อ่านและเขียนเป็นก้อนเดียว')}</Say>
      {log.length > 0 && <button type="button" className="link" onClick={() => { setG(0); setHeld({ A: null, B: null }); setLog([]); }}>{t('Reset', 'เริ่มใหม่')}</button>}
    </div>
  );
}

function EventsScene() {
  const t = useT();
  const [queue, setQueue] = useState<{ id: number; name: string }[]>([]);
  const [last, setLast] = useState('');
  const [timeout, setTimeoutMode] = useState<'-1' | '100'>('-1');
  const [id, setId] = useState(0);
  const add = (name: string) => { setQueue([...queue, { id, name }].slice(-5)); setId(id + 1); setLast(''); };
  const run = () => { setLast(queue[0]?.name ?? (timeout === '-1' ? 'waiting' : 'Timeout')); setQueue(queue.slice(1)); };
  return (
    <div className="widget">
      <p className="label">{t('Act on the front panel, then run one loop iteration', 'กดบน front panel แล้วรันหนึ่งรอบ')}</p>
      <div className="w-row">{['Start', 'Gain', 'Panel Close?'].map((n) => <button key={n} type="button" className="btn" onClick={() => add(n)}>{n}</button>)}</div>
      <ol className="s-queue" aria-label="Event queue">{queue.length ? queue.map((q) => <li key={q.id}>{q.name}</li>) : <li className="none">{t('event queue is empty', 'event queue ว่าง')}</li>}</ol>
      <div className="s-case" key={last + id + queue.length}><b>Event Structure</b><span>{last === 'waiting' ? t('asleep, using no CPU', 'หลับอยู่ ไม่ใช้ CPU') : last ? `"${last}"${last === 'Timeout' ? '' : last.endsWith('?') ? ' (filter)' : ': Value Change'}` : '…'}</span></div>
      <Choice value={timeout} onPick={setTimeoutMode} options={[['-1', 'Timeout −1'], ['100', 'Timeout 100 ms']]} />
      <button type="button" className="btn primary" onClick={run}>{t('Run one iteration', 'รันหนึ่งรอบ')}</button>
      <Say>{last === 'Timeout' ? t('Nothing happened for 100 ms, so the Timeout case ran.', 'ไม่มีอะไรเกิดใน 100 ms จึงรัน Timeout case')
        : last === 'waiting' ? t('With −1 the structure waits forever for the next event.', 'ค่า −1 คือรอ event ถัดไปตลอด')
        : t('One iteration handles one event, oldest first.', 'หนึ่งรอบจัดการหนึ่ง event ตัวที่มาก่อนได้ก่อน')}</Say>
    </div>
  );
}

function DaqChain() {
  const t = useT();
  const S5 = [
    ['Sensor', t('turns a physical quantity into an electrical signal', 'แปลงปริมาณทางกายภาพเป็นสัญญาณไฟฟ้า'), '25 °C'],
    ['Conditioning', t('amplifies, filters, excites or isolates it', 'ขยาย กรอง จ่ายไฟกระตุ้น หรือแยกสัญญาณ'), '1 mV → 1 V'],
    ['ADC', t('samples it and turns each sample into a code', 'สุ่มสัญญาณและแปลงเป็นรหัสดิจิทัล'), '0110…'],
    ['NI-DAQmx', t('the driver moves the codes to the PC and scales them', 'driver ย้ายข้อมูลเข้า PC และแปลงเป็นหน่วยจริง'), 'buffer'],
    ['LabVIEW', t('analyzes, shows and saves the values', 'วิเคราะห์ แสดง และบันทึกค่า'), '25.0'],
  ];
  const [at, setAt] = useState(0);
  return (
    <div className="widget">
      <ol className="s-stations">{S5.map(([n], i) => <li key={n} className={i === at ? 'on' : i < at ? 'past' : ''}><button type="button" onClick={() => setAt(i)} aria-pressed={i === at}>{n}</button></li>)}</ol>
      <div className="s-case" key={at}><b>{S5[at][2]}</b><span>{S5[at][1]}</span></div>
      <button type="button" className="btn primary" onClick={() => setAt((at + 1) % 5)}>{at === 4 ? t('Follow another sample', 'ตาม sample ถัดไป') : t('Send it on', 'ส่งต่อ')}</button>
    </div>
  );
}

export const scenes: Record<string, () => ReactNode> = {
  's-parallel': () => <ParallelLoops />,
  's-dataflow': () => <Dataflow />,
  's-aliasing': () => <Aliasing />,
  's-resolution': () => <Resolution />,
  's-trigger': () => <Trigger />,
  's-error-flow': () => <ErrorFlow />,
  's-buffer': () => <BufferScene />,
  's-state-machine': () => <StateMachine />,
  's-race': () => <Race />,
  's-events': () => <EventsScene />,
  's-daq-chain': () => <DaqChain />,
};
