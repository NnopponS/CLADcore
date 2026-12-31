import { useState, type ReactNode } from 'react';
import * as L from '../logic/lab';

const show = (v: number | number[] | number[][]): string =>
  Array.isArray(v) ? `[${(v as (number | number[])[]).map((x) => show(x as number)).join(', ')}]` : String(v);

function Num({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label className="w-field">
      <span className="label">{label}</span>
      <input type="number" inputMode="numeric" value={value} onChange={(e) => onChange(Math.trunc(Number(e.target.value) || 0))} />
    </label>
  );
}

function Pick<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <label className="w-field wide">
      <span className="label">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  );
}

const Out = ({ label, children }: { label: string; children: ReactNode }) => (
  <p className="w-out"><span className="label">{label}</span><code>{children}</code></p>
);

const TUNNELS = [
  ['last', 'Last Value'],
  ['index', 'Indexing'],
  ['conditional', 'Indexing + Conditional (element > 0)'],
  ['concat', 'Concatenating ([i, sum] wired in)'],
] as const;

/** For Loop with a shift register, one iteration per tap. */
function LoopLab({ tunnels = false }: { tunnels?: boolean }) {
  const [text, setText] = useState('2, -1, 5, -3, 4');
  const [mode, setMode] = useState<L.Tunnel>(tunnels ? 'index' : 'last');
  const [at, setAt] = useState(0);
  const arr = L.parseArray(text);
  const done = at >= arr.length;
  const run = L.runLoop(arr, 0, mode, at);
  const cur = run.steps.at(-1);
  return (
    <div className="widget">
      <p className="label">For Loop: auto-indexed input, shift register initialized to 0, body = left + element</p>
      <label className="w-field wide">
        <span className="label">Input array (empty = zero iterations)</span>
        <input value={text} onChange={(e) => { setText(e.target.value); setAt(0); }} />
      </label>
      {tunnels && <Pick label="Output tunnel" value={mode} options={TUNNELS} onChange={setMode} />}
      <svg viewBox="0 0 320 120" role="img" aria-label="For Loop with shift register and output tunnel">
        <rect x="60" y="14" width="200" height="92" fill="none" stroke="currentColor" strokeWidth="2" />
        <text x="66" y="30" className="w-svg-s">N = {arr.length}</text>
        <text x="66" y="100" className="w-svg-s">i = {cur ? cur.i : '-'}</text>
        <rect x="52" y="46" width="16" height="16" className="w-sr" /><text x="56" y="58" className="w-svg-s">▼</text>
        <rect x="252" y="46" width="16" height="16" className="w-sr" /><text x="256" y="58" className="w-svg-s">▲</text>
        <text x="46" y="58" textAnchor="end" className="w-svg">{cur ? cur.left : 0}</text>
        <text x="160" y="58" textAnchor="middle" className="w-svg">{cur ? `${cur.left} + ${cur.element} = ${cur.sum}` : 'not run yet'}</text>
        <line x1="70" y1="54" x2="250" y2="54" stroke="var(--fundamentals)" strokeWidth="1" strokeDasharray="2 3" />
        <rect x="254" y="78" width="12" height="12" fill={mode === 'last' ? 'var(--fundamentals)' : 'var(--sheet)'} stroke="var(--fundamentals)" strokeWidth="2" />
        <text x="274" y="58" className="w-svg">{run.sr}</text>
        <text x="274" y="89" className="w-svg-s">{mode === 'last' ? 'last' : mode === 'concat' ? '[ ]+' : mode === 'conditional' ? '[ ]?' : '[ ]'}</text>
      </svg>
      <div className="w-row">
        <button type="button" className="btn primary" disabled={done} onClick={() => setAt(at + 1)}>Step</button>
        <button type="button" className="btn" disabled={done} onClick={() => setAt(arr.length)}>Run to end</button>
        <button type="button" className="btn" onClick={() => setAt(0)}>Reset</button>
      </div>
      <Out label={done ? 'Shift register after the loop' : `Shift register after ${at} of ${arr.length}`}>{run.sr}</Out>
      <Out label={done ? 'Output tunnel after the loop' : 'Output tunnel so far (readable only after the loop ends)'}>{show(run.tunnel)}</Out>
      {done && !arr.length && <p className="w-trap">Zero iterations: the shift register passes its initial value; a Last Value tunnel gives the type default; an indexing tunnel gives an empty array.</p>}
    </div>
  );
}

function ArrayLab() {
  const [name, setName] = useState('Index Array');
  const [text, setText] = useState('4, 7, 1, 9, 1');
  const [x, setX] = useState({ index: 2, length: 2, value: 5 });
  const f = L.ARRAY_FNS.find((a) => a.name === name)!;
  return (
    <div className="widget">
      <Pick label="Array function (the 12 on the CLAD)" value={name} options={L.ARRAY_FNS.map((a) => [a.name, a.name] as const)} onChange={setName} />
      <label className="w-field wide">
        <span className="label">array</span>
        <input value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <div className="w-row">
        {f.uses.map((k) => <Num key={k} label={f.labels?.[k] ?? k} value={x[k]} onChange={(n) => setX({ ...x, [k]: n })} />)}
      </div>
      {f.run({ a: L.parseArray(text), ...x }).map(([label, v]) => <Out key={label} label={label}>{show(v)}</Out>)}
      <p className="w-trap">{f.trap}</p>
    </div>
  );
}

function DaqmxLab() {
  const [shuffled] = useState(() => [4, 1, 6, 0, 3, 5, 2].map((i) => L.DAQMX_ORDER[i]));
  const [placed, setPlaced] = useState(0);
  const [miss, setMiss] = useState('');
  const [m, setM] = useState({ rate: 1000, samples: 500, channels: 3 });
  const r = L.daqmxMath(m.rate, m.samples, m.channels);
  const tap = (s: string) => (s === L.DAQMX_ORDER[placed] ? (setPlaced(placed + 1), setMiss('')) : setMiss(s));
  return (
    <div className="widget">
      <p className="label">Tap the DAQmx VIs in wiring order</p>
      <ol className="w-chain">
        {L.DAQMX_ORDER.slice(0, placed).map((s) => <li key={s}>{s}</li>)}
      </ol>
      <div className="w-row">
        {shuffled.filter((s) => L.DAQMX_ORDER.indexOf(s) >= placed).map((s) => (
          <button key={s} type="button" className={`btn ${miss === s ? 'danger' : ''}`} onClick={() => tap(s)}>{s}</button>
        ))}
        {placed > 0 && <button type="button" className="link" onClick={() => { setPlaced(0); setMiss(''); }}>Start over</button>}
      </div>
      {miss && <p className="w-trap">Not yet: {miss} comes later. Configure first, start, do the I/O, then stop and clear.</p>}
      {placed === L.DAQMX_ORDER.length && <p className="w-trap">Read / Write sits in the loop; the rest run once. Clear Task releases the hardware even after an error.</p>}
      <p className="label w-gap">Sample maths: finite acquisition, N channels N samples (2D DBL)</p>
      <div className="w-row">
        <Num label="rate (Hz)" value={m.rate} onChange={(rate) => setM({ ...m, rate })} />
        <Num label="samples per channel" value={m.samples} onChange={(samples) => setM({ ...m, samples })} />
        <Num label="channels" value={m.channels} onChange={(channels) => setM({ ...m, channels })} />
      </div>
      <Out label="Acquisition time = samples / rate">{r.seconds} s</Out>
      <Out label="2D array = rows (channels) x columns (samples)">{r.rows} x {r.columns} = {r.values} values</Out>
    </div>
  );
}

function MechLab() {
  const [action, setAction] = useState<L.Mech>('Latch When Released');
  const press = 2, release = 6, reads = [4, 8], end = 10;
  const [on, off] = L.mechTrace(action, press, release, reads);
  const x = (t: number) => 70 + t * 24;
  const trace = (from: number, to: number, y: number) =>
    `M${x(0)},${y} H${x(from)} V${y - 16} H${x(to)} V${y} H${x(end)}`;
  return (
    <div className="widget">
      <Pick label="Boolean mechanical action" value={action} options={L.MECH.map((a) => [a, a] as const)} onChange={setAction} />
      <svg viewBox="0 0 320 120" role="img" aria-label={`${action}: control value over time`}>
        <text x="4" y="34" className="w-svg-s">mouse</text>
        <path d={trace(press, release, 38)} fill="none" stroke="currentColor" strokeWidth="1.5" />
        <text x="4" y="74" className="w-svg-s">control</text>
        <path d={trace(on, off ?? end, 78)} fill="none" stroke="var(--best-practices)" strokeWidth="2.5" />
        {reads.map((t) => (
          <g key={t}>
            <line x1={x(t)} y1="14" x2={x(t)} y2="92" stroke="var(--rule-strong)" strokeDasharray="3 3" />
            <text x={x(t)} y="106" textAnchor="middle" className="w-svg-s">VI reads</text>
          </g>
        ))}
      </svg>
      <Out label="Control is TRUE">{off === null ? `from t=${on} and stays TRUE` : `from t=${on} to t=${off}`}</Out>
      <p className="w-trap">
        {action.startsWith('Latch')
          ? 'Latch: resets to the default after the VI reads it once. Latch actions cannot be used with a local variable.'
          : 'Switch: the VI reading the terminal changes nothing; only the mouse changes the value.'}
      </p>
    </div>
  );
}

export const widgets: Record<string, () => ReactNode> = {
  'w-loop-stepper': () => <LoopLab />,
  'w-tunnels': () => <LoopLab tunnels />,
  'w-array-lab': () => <ArrayLab />,
  'w-daqmx-order': () => <DaqmxLab />,
  'w-mechanical-action': () => <MechLab />,
};
