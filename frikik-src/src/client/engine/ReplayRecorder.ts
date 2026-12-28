import { DT } from '../../shared/constants.ts';
import { Packer } from '../../shared/math.ts';
import { MatchSim } from '../../shared/sim/MatchSim.ts';
import { SetPieceSim } from '../../shared/sim/SetPieceSim.ts';

/** Keeps the packed state of the last seconds and plays it back into a second simulation object: a replay is the real thing, not a re-enactment. */
export class ReplayRecorder {
  private frames: Float64Array[] = []; private list: number[] = []; ghost: SetPieceSim | MatchSim | null = null; private at = 0; private source: SetPieceSim | MatchSim | null = null; private max = 60 * 7;
  get length(): number { return this.frames.length; } get seconds(): number { return this.frames.length * DT; }
  begin(s: SetPieceSim | MatchSim): void { this.source = s; this.frames.length = 0; this.ghost = null; }
  /** once per tick */
  record(s: SetPieceSim | MatchSim): void { if (s !== this.source) this.begin(s); this.list.length = 0; s.pack(new Packer(this.list, true)); const old = this.frames.length >= this.max ? this.frames.shift()! : null, f = old && old.length === this.list.length ? old : new Float64Array(this.list.length); f.set(this.list); this.frames.push(f); }
  /** from seconds before the end */
  play(back: number): SetPieceSim | MatchSim | null { const s = this.source; if (!s || this.frames.length < 30) return null; if (s instanceof SetPieceSim) { const g = new SetPieceSim({ ...s.cfg, follower: true }); g.place(s.spot); g.shot = s.shot; this.ghost = g; } else this.ghost = new MatchSim(s.cfg); this.at = Math.max(0, this.frames.length - Math.round(back / DT)); this.load(); return this.ghost; }
  private load(): void { const f = this.frames[Math.min(this.frames.length - 1, Math.floor(this.at))]!; this.ghost?.pack(new Packer(f, false)); }
  /** advances; before() is called ahead of every restored tick so that the view keeps the previous ball position. Returns false at the end. */
  step(dt: number, before: () => void): boolean { const was = Math.floor(this.at); this.at += dt / DT; const now = Math.min(this.frames.length - 1, Math.floor(this.at)); for (let i = was + 1; i <= now; i++) { before(); this.ghost?.pack(new Packer(this.frames[i]!, false)); } return this.at < this.frames.length - 1; }
  get alpha(): number { return Math.min(1, this.at - Math.floor(this.at)); } get left(): number { return (this.frames.length - this.at) * DT; }
}
