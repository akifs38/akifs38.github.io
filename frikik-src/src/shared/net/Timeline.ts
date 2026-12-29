import { Packer } from '../math.ts';
import { IDLE, type NetSim } from './adapters.ts';
import type { InputRow } from './protocol.ts';

/** oldest input, in ticks, that can still change the past: 200 ms */
export const WINDOW = 12;
const KEEP = 64;

/**
 * The authoritative clock of one simulation. Inputs carry the tick they were made for. One that arrives late rewinds the
 * simulation to that tick and plays it again (lag compensation); older ones are moved to the edge of the window.
 */
export class Timeline {
  private states = new Map<number, number[]>(); private inputs: [Map<number, InputRow>, Map<number, InputRow>] = [new Map(), new Map()]; private marks = new Map<number, () => void>(); private dirty = Infinity; private newest = [-1, -1];
  /** rewound ticks, for diagnostics */ replayed = 0;
  constructor(readonly net: NetSim) { this.save(); }
  get tick(): number { return this.net.tick; }
  private save(): void { const a: number[] = []; this.net.pack(new Packer(a, true)); this.states.set(this.net.tick, a); this.states.delete(this.net.tick - WINDOW - 2); }
  private row(p: 0 | 1, tick: number): InputRow { const m = this.inputs[p], r = m.get(tick); if (r) return r; for (let k = tick - 1; k > tick - KEEP; k--) { const q = m.get(k); if (q) return this.net.hold(q); } return IDLE; }

  input(p: 0 | 1, tick: number, rows: readonly InputRow[]): void {
    const now = this.net.tick, end = tick + rows.length - 1;
    // the client has set its clock back: what it had promised for later no longer holds
    if (rows.length && end < this.newest[p]!) { for (const k of [...this.inputs[p].keys()]) if (k >= end && k >= now) this.inputs[p].delete(k); this.newest[p] = end - 1; }
    rows.forEach((r, i) => {
      let t = tick + i; if (t <= this.newest[p]! || t > now + KEEP) return; this.newest[p] = t; if (t < now - WINDOW) { if (i < rows.length - 1 && !r[2]) return; t = now - WINDOW; }
      const was = this.row(p, t); this.inputs[p].set(t, r); if (t < now && was.some((v, k) => v !== r[k])) this.dirty = Math.min(this.dirty, t);
    });
  }
  /** one tick of real time; events are only wanted for ticks played for the first time */
  step(mute: (on: boolean) => void): void {
    const now = this.net.tick; if (this.dirty < now) { const from = Math.max(this.dirty, now - WINDOW), s = this.states.get(from); if (s) { mute(true); this.net.pack(new Packer(s, false)); while (this.net.tick < now) { this.play(); this.replayed++; } mute(false); } } this.dirty = Infinity;
    this.play(); for (const m of this.inputs) m.delete(this.net.tick - KEEP); for (const k of this.marks.keys()) if (k < this.net.tick - WINDOW - 2) this.marks.delete(k);
  }
  private play(): void { const t = this.net.tick; this.marks.get(t)?.(); this.net.step([this.row(0, t), this.row(1, t)]); this.save(); }
  /** Something that is not an input, such as a shot, happens before the current tick is played. A rewind that starts earlier must do it again,
   *  otherwise a late step of the goalkeeper would undo the shot. f has to be harmless when it runs twice. */
  mark(f: () => void): void { this.marks.set(this.net.tick, f); f(); }
}
