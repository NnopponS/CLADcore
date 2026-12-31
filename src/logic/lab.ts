/** LabVIEW behaviour behind the lesson widgets. Pure, so the edge cases the exam asks about are tested. */

export const parseArray = (s: string): number[] =>
  s.split(/[,\s]+/).filter(Boolean).map(Number).filter((n) => Number.isFinite(n)).map(Math.trunc);

export type Tunnel = 'last' | 'index' | 'conditional' | 'concat';
export interface LoopStep {
  i: number;
  element: number;
  left: number; // left shift register terminal this iteration
  sum: number; // value wired to the right terminal and to the output tunnel
}
export interface LoopRun {
  steps: LoopStep[];
  sr: number;
  /** Output tunnel value once the loop has finished. */
  tunnel: number | number[] | number[][];
}

/**
 * For Loop auto-indexing `arr`; shift register starts at `init`; body is left + element.
 * Conditional keeps the sum when element > 0. Concatenating has the 1D array [i, sum] wired to the tunnel.
 */
export function runLoop(arr: number[], init: number, mode: Tunnel, upTo = arr.length): LoopRun {
  const steps: LoopStep[] = [];
  let sr = init;
  for (let i = 0; i < Math.min(upTo, arr.length); i++) {
    steps.push({ i, element: arr[i], left: sr, sum: sr + arr[i] });
    sr += arr[i];
  }
  const tunnel =
    mode === 'last' ? (steps.at(-1)?.sum ?? 0) // zero iterations: a last-value tunnel holds the type default
    : mode === 'index' ? steps.map((s) => s.sum)
    : mode === 'conditional' ? steps.filter((s) => s.element > 0).map((s) => s.sum)
    : steps.flatMap((s) => [s.i, s.sum]);
  return { steps, sr, tunnel };
}

export interface ArrayIn {
  a: number[];
  index: number;
  length: number;
  value: number;
}
export interface ArrayFn {
  name: string;
  uses: ('index' | 'length' | 'value')[];
  /** What the index / length / value boxes are wired to for this function. */
  labels?: Partial<Record<'index' | 'length' | 'value', string>>;
  run: (x: ArrayIn) => [string, number | number[] | number[][]][];
  trap: string;
}

const inside = (a: number[], i: number) => i >= 0 && i < a.length;

export const ARRAY_FNS: ArrayFn[] = [
  { name: 'Array Size', uses: [], run: ({ a }) => [['size', a.length]], trap: 'A 2D array returns a 1D array of sizes: [rows, columns].' },
  {
    name: 'Index Array', uses: ['index'],
    run: ({ a, index }) => [['element', inside(a, index) ? a[index] : 0]],
    trap: 'Index out of range returns the default of the data type (0), with no error.',
  },
  {
    name: 'Replace Array Subset', uses: ['index', 'value'], labels: { value: 'new element' },
    run: ({ a, index, value }) => [['output array', a.map((x, i) => (i === index ? value : x))]],
    trap: 'Index out of range: the array comes out unchanged. The size never changes.',
  },
  {
    name: 'Insert Into Array', uses: ['index', 'value'], labels: { value: 'new element' },
    run: ({ a, index, value }) => [['output array', index >= 0 && index <= a.length ? [...a.slice(0, index), value, ...a.slice(index)] : a]],
    trap: 'The array grows by one. Index = size appends; a larger index leaves the array unchanged.',
  },
  {
    name: 'Delete From Array', uses: ['index', 'length'],
    run: ({ a, index, length }) => {
      const ok = inside(a, index) && length > 0;
      return [
        ['array w/ subset deleted', ok ? [...a.slice(0, index), ...a.slice(index + length)] : a],
        ['deleted portion', ok ? a.slice(index, index + length) : []],
      ];
    },
    trap: 'Two outputs: the shortened array and the part that was removed.',
  },
  {
    name: 'Initialize Array', uses: ['value', 'length'], labels: { value: 'element', length: 'dimension size' },
    run: ({ value, length }) => [['initialized array', Array(Math.max(0, length)).fill(value)]],
    trap: 'Dimension size 0 gives an empty array. The array input is not used.',
  },
  {
    name: 'Build Array', uses: ['value'], labels: { value: 'second input [v, v]' },
    run: ({ a, value }) => {
      const b = [value, value];
      const w = Math.max(a.length, b.length);
      const pad = (r: number[]) => [...r, ...Array(w - r.length).fill(0)];
      return [
        ['Concatenate Inputs ON (1D)', [...a, ...b]],
        ['Concatenate Inputs OFF (2D)', [pad(a), pad(b)]],
      ];
    },
    trap: 'Two 1D inputs: concatenate gives one longer 1D array; otherwise a 2D array, short rows padded with 0.',
  },
  {
    name: 'Array Subset', uses: ['index', 'length'],
    run: ({ a, index, length }) => [['subarray', index >= 0 && length > 0 ? a.slice(index, index + length) : []]],
    trap: 'A length past the end is clipped. An index past the end returns an empty array.',
  },
  {
    name: 'Array Max & Min', uses: [],
    run: ({ a }) => {
      if (!a.length) return [['max value', 0], ['min value', 0]];
      const max = Math.max(...a);
      const min = Math.min(...a);
      return [['max value', max], ['max index', a.indexOf(max)], ['min value', min], ['min index', a.indexOf(min)]];
    },
    trap: 'A repeated max or min reports the index of its first occurrence.',
  },
  { name: 'Sort 1D Array', uses: [], run: ({ a }) => [['sorted array', [...a].sort((x, y) => x - y)]], trap: 'Always ascending. For descending, follow it with Reverse 1D Array.' },
  {
    name: 'Search 1D Array', uses: ['value', 'index'], labels: { value: 'element', index: 'start index' },
    run: ({ a, value, index }) => [['index of element', a.indexOf(value, Math.max(0, index))]],
    trap: 'Not found returns -1. Only the first match from start index is reported.',
  },
  {
    name: 'Split 1D Array', uses: ['index'],
    run: ({ a, index }) => {
      const i = Math.max(0, index);
      return [['first subarray', a.slice(0, i)], ['second subarray', a.slice(i)]];
    },
    trap: 'The element at index starts the second subarray.',
  },
];

export const MECH = [
  'Switch When Pressed',
  'Switch When Released',
  'Switch Until Released',
  'Latch When Pressed',
  'Latch When Released',
  'Latch Until Released',
] as const;
export type Mech = (typeof MECH)[number];

/**
 * When the control is TRUE as [from, to] (to = null: stays TRUE), for a control that starts FALSE.
 * `reads` are the times the VI reads the terminal, in ascending order.
 */
export function mechTrace(action: Mech, press: number, release: number, reads: number[]): [number, number | null] {
  const readAfter = (t: number) => reads.find((r) => r >= t) ?? null;
  switch (action) {
    case 'Switch When Pressed': return [press, null];
    case 'Switch When Released': return [release, null];
    case 'Switch Until Released': return [press, release];
    case 'Latch When Pressed': return [press, readAfter(press)];
    case 'Latch When Released': return [release, readAfter(release)];
    case 'Latch Until Released': {
      // Stays TRUE until the VI has read it once or the button is released, whichever is later.
      const r = readAfter(press);
      return [press, r === null ? null : Math.max(r, release)];
    }
  }
}

/** DAQmx task in the order the VIs must be wired. */
export const DAQMX_ORDER = ['Create Virtual Channel', 'Timing', 'Trigger', 'Start Task', 'Read / Write', 'Stop Task', 'Clear Task'];

/** N channels, N samples read as 2D DBL: one row per channel, one column per sample. */
export const daqmxMath = (rate: number, samples: number, channels: number) => ({
  seconds: rate > 0 ? samples / rate : 0,
  rows: channels,
  columns: samples,
  values: channels * samples,
});
