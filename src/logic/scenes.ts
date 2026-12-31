/** Behaviour behind the animated scenes. Pure, so what they teach can be tested. */

export type Link = 'wire' | 'local' | 'queue';
export const A_LAST = 5;
export const PAR_END = 13;
/**
 * Loop A sends i = 0..5, one per tick, then stops. Loop B needs two ticks per iteration.
 * wire: B cannot start until A ends and gets the final value. local: B sees the latest value. queue: B gets every value.
 */
export function parallel(link: Link, tick: number) {
  const aDone = tick > A_LAST + 1;
  const a = tick < 1 ? null : Math.min(tick - 1, A_LAST);
  const got: number[] = [];
  for (let t = 1; t <= tick; t++) {
    if (link === 'wire' ? t > A_LAST + 1 && t % 2 === 1 : t % 2 === 0) {
      if (link === 'wire') got.push(A_LAST);
      else if (link === 'local') { if (t <= A_LAST + 1) got.push(t - 1); }
      else if (got.length <= A_LAST) got.push(got.length);
    }
  }
  return { a, aDone, got };
}

/** Signed frequency that samples of a sine at `f` appear to have. */
export const aliasOf = (f: number, fs: number) => f - fs * Math.round(f / fs);

export const codeWidth = (span: number, bits: number) => span / 2 ** bits;

/** Sample indexes kept for a trigger at `at`. A reference trigger keeps `pre` of the total from before it. */
export function captured(mode: 'start' | 'reference', at: number, total: number, pre: number): [number, number] {
  const from = mode === 'start' ? at : at - pre;
  return [from, from + total - 1];
}

/** DAQmx-style chain: nodes after the first error are skipped, except Clear, which still runs. */
export function errorChain(nodes: string[], fail: number | null): ('ran' | 'error' | 'skipped' | 'cleans up')[] {
  return nodes.map((n, i) =>
    fail === null || i < fail ? 'ran' : i === fail ? 'error' : n.startsWith('Clear') ? 'cleans up' : 'skipped');
}

/** Unread samples after each loop iteration. Read waits when too few are there, so the backlog never goes below 0. */
export function backlog(rate: number, perRead: number, loopMs: number, size: number, iterations: number) {
  let left = 0;
  for (let i = 1; i <= iterations; i++) {
    left += (rate * loopMs) / 1000;
    if (left > size) return { left: size, overflowAt: i };
    left = Math.max(0, left - perRead);
  }
  return { left, overflowAt: null };
}

export type State = 'Init' | 'Idle' | 'Acquire' | 'Shutdown' | 'ended';
export function nextState(s: State, start: boolean, stop: boolean): State {
  if (s === 'Shutdown' || s === 'ended') return 'ended';
  if (s === 'Init') return 'Idle';
  if (stop) return 'Shutdown';
  return s === 'Idle' ? (start ? 'Acquire' : 'Idle') : 'Acquire';
}
