import { Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, wrapAngle } from '../../shared/math.ts';
import { type Clip, Pose, type Rig, sampleKeys, Solver, stance, type Stance, STAND, forward, lowest } from './rig.ts';
import { type StrikeGoals, StrikePose } from './StrikePose.ts';

/** What the view tells the animator each frame. All of it comes from the simulation; nothing here moves the body in the world. */
export interface Motion { /** speed along and across the body, m/s */ fwd: number; side: number; /** turn rate, rad/s */ spin: number; /** where the eyes look, model space, or null */ look: Vector3 | null }
export type ActionName = 'tackle' | 'slide' | 'stumble' | 'rise' | 'header' | 'fists' | 'wings' | 'hands' | 'wall' | 'hit' | 'ready' | 'aim' | 'hips' | 'hold';
type Key = [number, Stance];
const S = stance;
const HIGH = { Lx: 0.18, Ly: 0.42, Lz: 0.05, Rx: -0.18, Ry: 0.42, Rz: 0.05 };
/** keys in seconds from the start of the action */
const ACTIONS: Record<ActionName, Key[]> = {
  tackle: [[0, S({ y: -0.14, p: 0.1, sp: 0.2, lz: -0.2, lp: 0.4, rz: 0.2, ry: 0.1, e: 0.1, Lx: 0.36, Ly: -0.2, Rx: -0.36, Ry: -0.2 })], [0.13, S({ y: -0.24, p: 0.05, sp: 0.2, lz: -0.32, lp: 0.55, rx: -0.1, rz: 0.66, ry: 0.05, rt: -0.6, Lx: 0.44, Ly: -0.14, Lz: 0, Rx: -0.44, Ry: -0.16, Rz: -0.05, jaw: 0.2 })], [0.42, S({ y: -0.08, lz: -0.12, rz: 0.15 })]],
  slide: [[0, S({ y: -0.35, p: -0.3, sp: 0.2, lz: -0.1, ly: 0.05, rz: 0.4, ry: 0.1, Lx: 0.3, Ly: -0.3, Lz: -0.3, Rx: -0.4, Ry: -0.1, Rz: 0.1 })], [0.14, S({ y: -0.76, z: -0.1, p: -0.72, t: 0.35, sp: 0.35, np: 0.3, lx: 0.24, ly: 0.02, lz: 0.12, lp: 0.9, lt: 0.9, rx: -0.06, ry: 0.1, rz: 0.92, rp: -0.3, Lx: 0.3, Ly: -0.34, Lz: -0.34, Rx: -0.52, Ry: 0.08, Rz: 0.1, jaw: 0.35 })], [0.75, S({ y: -0.78, z: -0.1, p: -0.78, t: 0.4, sp: 0.45, np: 0.3, lx: 0.26, ly: 0.02, lz: 0.1, lp: 0.9, lt: 0.9, rx: -0.08, ry: 0.03, rz: 0.9, rp: -0.2, Lx: 0.28, Ly: -0.4, Lz: -0.3, Rx: -0.42, Ry: -0.2, Rz: 0.1, jaw: 0.1 })]],
  rise: [[0, S({ y: -0.7, z: -0.05, p: -0.4, sp: 0.4, lx: 0.2, lz: 0.1, lp: 0.6, rx: -0.1, rz: 0.6, Lx: 0.2, Ly: -0.42, Lz: -0.2, Rx: -0.3, Ry: -0.3 })], [0.24, S({ y: -0.42, p: 0.25, sp: 0.35, lx: 0.18, lz: 0.16, rx: -0.14, rz: -0.24, rp: 0.7, Lx: 0.12, Ly: -0.36, Lz: 0.28, Rx: -0.2, Ry: -0.44, Rz: 0.1 })], [0.45, S({ y: -0.04 })]],
  stumble: [[0, S({ y: -0.05, p: 0.2, sp: 0.2 })], [0.16, S({ y: -0.24, p: 0.55, sp: 0.35, np: -0.4, r: 0.1, lx: 0.16, lz: 0.4, rx: -0.12, ry: 0.14, rz: -0.36, rp: 0.9, Lx: 0.4, Ly: 0.05, Lz: 0.34, Rx: -0.4, Ry: -0.05, Rz: 0.3, f: 0, jaw: 0.5 })], [0.4, S({ y: -0.3, p: 0.6, sp: 0.3, np: -0.4, lx: 0.14, lz: -0.2, lp: 0.6, ly: 0.05, rx: -0.14, rz: 0.36, Lx: 0.3, Ly: -0.2, Lz: 0.42, Rx: -0.3, Ry: -0.2, Rz: 0.42, f: 0, jaw: 0.3 })], [0.7, S({ y: -0.05, p: 0.05 })]],
  header: [[0, S({ y: -0.2, sp: -0.1, lz: 0.05, rz: -0.1, rp: 0.3, Lx: 0.2, Ly: -0.4, Lz: -0.3, Rx: -0.2, Ry: -0.4, Rz: -0.3 })], [0.13, S({ y: 0.02, p: -0.1, sp: -0.35, np: -0.35, lz: -0.2, ly: 0.1, lp: 0.7, rz: -0.25, ry: 0.14, rp: 0.7, Lx: 0.42, Ly: 0.05, Lz: 0.2, Rx: -0.42, Ry: 0.05, Rz: 0.2, jaw: 0.1 })], [0.22, S({ y: 0.02, p: 0.12, sp: 0.4, np: 0.35, lz: -0.05, ly: 0.08, lp: 0.6, rz: 0.05, ry: 0.1, rp: 0.6, Lx: 0.4, Ly: -0.2, Lz: -0.24, Rx: -0.4, Ry: -0.2, Rz: -0.24, jaw: 0.3 })], [0.5, S({ y: -0.12 })]],
  fists: [[0, S({ y: -0.1 })], [0.3, S({ y: -0.2, sp: 0.35, np: 0.2, lx: 0.24, rx: -0.24, Lx: 0.14, Ly: -0.2, Lz: 0.36, Rx: -0.14, Ry: -0.2, Rz: 0.36, f: 1, jaw: 0.6 })], [0.55, S({ y: -0.02, sp: -0.18, np: -0.25, lx: 0.24, rx: -0.24, ...HIGH, f: 1, jaw: 1 })], [0.9, S({ y: -0.1, sp: -0.05, np: -0.15, lx: 0.24, rx: -0.24, Lx: 0.2, Ly: 0.2, Lz: 0.16, Rx: -0.2, Ry: 0.2, Rz: 0.16, f: 1, jaw: 0.8 })], [1.2, S({ y: 0, sp: -0.2, np: -0.3, lx: 0.24, rx: -0.24, ...HIGH, f: 1, jaw: 1 })], [1.6, S({ y: -0.08, sp: -0.05, lx: 0.24, rx: -0.24, Lx: 0.22, Ly: 0.22, Lz: 0.14, Rx: -0.22, Ry: 0.22, Rz: 0.14, f: 1, jaw: 0.7 })], [2.1, S({ sp: -0.18, np: -0.3, lx: 0.24, rx: -0.24, ...HIGH, f: 1, jaw: 0.9 })], [3, S({ sp: -0.05, lx: 0.2, rx: -0.2, ...HIGH, f: 0.6, jaw: 0.4 })]],
  wings: [[0, S({})], [0.35, S({ sp: -0.1, np: -0.15, r: 0.1, Lx: 0.54, Ly: 0.06, Lz: 0, Rx: -0.54, Ry: 0.02, Rz: 0, f: 0, jaw: 0.8 })], [3, S({ sp: -0.1, np: -0.15, r: -0.1, Lx: 0.54, Ly: 0.02, Lz: 0, Rx: -0.54, Ry: 0.08, Rz: 0, f: 0, jaw: 0.6 })]],
  hands: [[0, S({})], [0.5, S({ y: -0.03, sp: 0.1, np: 0.3, Lx: 0.1, Ly: 0.32, Lz: 0.08, Rx: -0.1, Ry: 0.32, Rz: 0.08, e: 0.5, f: 0.3, jaw: 0.3 })], [2.6, S({ y: -0.03, sp: 0.16, np: 0.42, Lx: 0.08, Ly: 0.32, Lz: 0.06, Rx: -0.08, Ry: 0.32, Rz: 0.06, e: 0.5, f: 0.3, jaw: 0.1 })], [3.4, S({ sp: 0.1, np: 0.3 })]],
  wall: [[0, S({ y: -0.04, sp: 0.08, np: -0.05, lx: 0.1, rx: -0.1, lt: 0.05, rt: -0.05, Lx: -0.15, Ly: -0.47, Lz: 0.2, Rx: 0.13, Ry: -0.49, Rz: 0.17, f: 0.2 })]],
  hit: [[0, S({ y: -0.04, sp: 0.08, lx: 0.1, rx: -0.1, Lx: -0.15, Ly: -0.47, Lz: 0.2, Rx: 0.13, Ry: -0.49, Rz: 0.17 })], [0.08, S({ y: -0.14, p: 0.12, t: 0.5, sp: 0.4, st: 0.5, np: 0.35, nt: 0.4, lx: 0.12, lz: -0.05, rx: -0.12, rz: 0.12, Lx: -0.05, Ly: -0.24, Lz: 0.36, Rx: 0.02, Ry: -0.26, Rz: 0.34, f: 0.7, jaw: 0.5 })], [0.5, S({ y: -0.06, sp: 0.12, np: 0.1, lx: 0.12, rx: -0.12, Lx: -0.05, Ly: -0.4, Lz: 0.22, Rx: 0.05, Ry: -0.42, Rz: 0.2 })]],
  ready: [[0, S({ y: -0.13, p: 0.16, sp: 0.22, np: -0.22, lx: 0.3, rx: -0.3, lt: 0.3, rt: -0.3, lp: 0.05, rp: 0.05, Lx: 0.14, Ly: -0.3, Lz: 0.34, Rx: -0.14, Ry: -0.3, Rz: 0.34, f: 0.05 })]],
  aim: [[0, S({ y: -0.03, sp: 0.03, np: 0.06, lx: 0.25, rx: -0.25, lt: 0.22, rt: -0.22, Lx: 0.2, Ly: -0.47, Lz: 0.05, Rx: -0.2, Ry: -0.47, Rz: 0.05, f: 0.4 })]],
  hips: [[0, S({ y: -0.02, lx: 0.2, rx: -0.2, lt: 0.25, rt: -0.25, Lx: 0.02, Ly: -0.42, Lz: 0.04, Rx: -0.02, Ry: -0.42, Rz: 0.04, e: 1.4, f: 0.5 })]],
  hold: [[0, S({ y: -0.03, sp: 0.1, np: 0.1, lx: 0.15, rx: -0.15, Lx: -0.06, Ly: -0.2, Lz: 0.32, Rx: 0.06, Ry: -0.2, Rz: 0.32, f: 0.3 })]],
};
const LOWER = ['LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToe', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToe'];

/** Chooses and blends movement: motion capture for getting about, solved postures for everything a footballer does with the ball. */
export class AnimationController {
  readonly pose: Pose; private readonly loco: Pose; private readonly tmp: Pose; private readonly act: Pose; private readonly from: Pose; private fade = 0; private fadeT = 1; private readonly solver: Solver; private readonly st = stance({}); private readonly lower: number[];
  private phase = Math.random(); private name: ActionName | 'free' | 'strike' | null = null; private readonly strikes: StrikePose; /** where in the stride each foot leaves the ground */ private readonly off: readonly [number, number]; private live = false; /** a strike is on screen or is being blended out */ private swung = false; private time = 0; private blinkIn = 2 + Math.random() * 3; blink = 0; private lean = 0; private breath = Math.random() * 6; private yaw = 0; private pitch = 0; eyeYaw = 0; eyePitch = 0; private accel = 0; private lastFwd = 0;
  constructor(private readonly rig: Rig, private readonly clips: Record<string, Clip>) { const n = rig.names.length; this.pose = new Pose(n); this.loco = new Pose(n); this.tmp = new Pose(n); this.act = new Pose(n); this.from = new Pose(n); this.solver = new Solver(rig); this.strikes = new StrikePose(rig, this.solver); this.off = toeOff(rig, clips.run!); this.lower = LOWER.map(b => rig.index[b]!); this.solver.solve(this.pose, STAND); }

  /** starts blending from the posture on screen */
  private cut(seconds: number): void { this.from.copy(this.pose); this.fade = this.fadeT = seconds; }
  /** time inside the action comes from the simulation when it has one, otherwise from the frame clock */
  play(a: ActionName | 'free' | 'strike' | null, t?: number, dt = 0): void { if (a !== this.name) { this.live = a === 'strike' && this.name === null; this.swung = a === 'strike' || this.name === 'strike'; this.cut(a === null ? 0.22 : a === 'slide' || a === 'hit' ? 0.08 : a === 'strike' ? 0.12 : 0.2); this.name = a; this.time = 0; } else this.time += dt; if (t !== undefined) this.time = t; }

  private sampleAction(k: Key[], t: number): Stance { return sampleKeys(this.st, k, t); }

  update(dt: number, m: Motion, o: { strike?: StrikeGoals | null; hands?: { l: Vector3; r: Vector3 } | null; custom?: ((s: Stance) => { l?: Vector3 | null; r?: Vector3 | null } | void) | null; upper?: number } = {}): void {
    const sp = Math.hypot(m.fwd, m.side), running = this.live && this.fade > 0; this.breath += dt * (1.4 + sp * 0.25); this.fade = Math.max(0, this.fade - dt); this.accel = lerp(this.accel, clamp((m.fwd - this.lastFwd) / Math.max(dt, 1e-3), -12, 12), Math.min(1, dt * 8)); this.lastFwd = m.fwd;
    // ---- locomotion: stride length grows with speed, so the feet do not slide
    if (this.name === null || running || (o.upper ?? 1) < 1) {
      const idle = 1 - ramp(sp, 0.05, 0.55), run = ramp(sp, 2.0, 3.8), sw = sp > 0.1 ? ramp(Math.abs(m.side) / sp, 0.45, 0.85) * (1 - run) : 0, W = this.clips.walk!, R = this.clips.run!, L = m.side > 0 ? this.clips.strafeL! : this.clips.strafeR!, len = this.stride(sp, lerp(W.length, L.length, sw));
      this.phase = (this.phase + dt * sp / len * (m.fwd < -0.2 && sw < 0.5 ? -1 : 1) + 1) % 1; W.sample(this.loco, this.phase * W.dur); if (sw > 0) { L.sample(this.tmp, this.phase * L.dur); this.loco.mix(this.tmp, sw); } if (run > 0) { R.sample(this.tmp, (this.phase + 0.02) % 1 * R.dur); this.loco.mix(this.tmp, run); }
      if (idle > 0) { const s = this.sampleAction([[0, STAND]], 0); this.breathe(s, 1); this.solver.solve(this.tmp, s); this.loco.mix(this.tmp, idle); }
      // lean into turns and accelerations around the hips
      this.lean = lerp(this.lean, clamp(-m.spin * sp * 0.045, -0.3, 0.3), Math.min(1, dt * 7)); Q.setFromAxisAngle(ZZ, this.lean); Q2.setFromAxisAngle(XX, clamp(this.accel * 0.018, -0.2, 0.16) + run * 0.06); this.loco.q[0]!.premultiply(Q).premultiply(Q2);
    }
    if (this.name === 'strike') { if (o.strike) this.strikes.solve(this.act, o.strike); this.pose.copy(this.act); }
    else if (this.name !== null) {
      const s = this.name === 'free' ? this.st : this.sampleAction(ACTIONS[this.name], this.time); if (this.name === 'wall' || this.name === 'aim' || this.name === 'hips' || this.name === 'ready' || this.name === 'hold') this.breathe(s, this.name === 'aim' ? 1.8 : 1); const f = o.custom?.(s) ?? null;
      this.solver.solve(this.act, s, o.hands, { l: f?.l, r: f?.r }); if ((o.upper ?? 1) < 1) { this.pose.copy(this.loco); this.pose.mix(this.act, 1, this.upperOnly()); this.pose.jaw = this.act.jaw; } else this.pose.copy(this.act);
    } else this.pose.copy(this.loco);
    const old = 1 - smooth(1 - this.fade / this.fadeT); if (running) this.pose.mix(this.loco, old); this.gaze(dt, m.look); if (this.fade > 0 && !running) this.pose.mix(this.from, old);
    // halfway between a run and a strike neither foot is where it belongs: keep the lower one on the turf
    if (this.fade > 0 && this.swung) { const l = lowest(this.rig, this.pose); if (l < 0) this.pose.hip.y -= l; }
    this.blinkIn -= dt; if (this.blinkIn < 0) this.blinkIn = 1.8 + Math.random() * 4; this.blink = this.blinkIn < 0.12 ? Math.sin(this.blinkIn / 0.12 * Math.PI) : 0;
  }
  /** ground covered by two steps */
  private stride(sp: number, walk = this.clips.walk!.length): number { return lerp(walk * lerp(0.75, 1.25, ramp(sp, 0.5, 2.6)), this.clips.run!.length * lerp(0.72, 1.18, ramp(sp, 3, 7.4)), ramp(sp, 2.0, 3.8)); }
  /** times the steps of a run so that the kicking foot leaves the ground exactly when the strike begins */
  runUp(speed: (t: number) => number, seconds: number, foot: number): void { let n = 0; for (let t = 0; t < seconds; t += 1 / 60) { const v = speed(t); n += v / 60 / this.stride(v); } this.phase = ((this.off[foot > 0 ? 0 : 1] - n) % 1 + 1) % 1; }
  /** the foot that is behind now and swings next: 1 right, −1 left */
  get trailing(): number { return Math.cos((this.phase - this.off[0]) * 2 * Math.PI) >= 0 ? 1 : -1; }
  /** after a strike the kicking foot has just taken the weight */
  land(foot: number): void { this.phase = (this.off[foot > 0 ? 0 : 1] + 0.82) % 1; }
  private upper?: number[]; private upperOnly(): number[] { return this.upper ??= this.rig.names.map((_, i) => i).filter(i => i > 0 && !this.lower.includes(i)); }
  private breathe(s: Stance, k: number): void { const b = Math.sin(this.breath) * 0.012 * k; s.sp -= b * 1.2; s.y += b * 0.15; s.Ly += b; s.Ry += b; s.x += Math.sin(this.breath * 0.31) * 0.012; s.nt += Math.sin(this.breath * 0.23) * 0.06; }

  /** the head turns first, the eyes cover the rest */
  private gaze(dt: number, to: Vector3 | null): void {
    let y = 0, p = 0; if (to) { const h = this.rig.rest[this.rig.index.Head!]!; y = Math.atan2(to.x, to.z); p = -Math.atan2(to.y - h.y, Math.max(0.6, Math.hypot(to.x, to.z))); if (Math.abs(y) > 2.2) { y = 0; p = 0; } } const w = Math.min(1, dt * 7); this.yaw = lerp(this.yaw, clamp(wrapAngle(y), -1.15, 1.15), w); this.pitch = lerp(this.pitch, clamp(p, -0.6, 0.6), w);
    const i = this.rig.index; Q.setFromAxisAngle(YY, this.yaw * 0.36).multiply(Q2.setFromAxisAngle(XX, this.pitch * 0.34)); this.pose.q[i.Neck!]!.premultiply(Q); this.pose.q[i.Head!]!.premultiply(Q); this.eyeYaw = clamp(y - this.yaw * 0.72, -0.4, 0.4); this.eyePitch = clamp(p - this.pitch * 0.68, -0.25, 0.25);
  }
}
const Q = new Quaternion(), Q2 = new Quaternion(), XX = new Vector3(1, 0, 0), YY = new Vector3(0, 1, 0), ZZ = new Vector3(0, 0, 1);
/** phase of the run in which the right and the left foot are furthest behind the hips */
const OFF = new WeakMap<Clip, readonly [number, number]>();
function toeOff(rig: Rig, run: Clip): readonly [number, number] {
  const had = OFF.get(run); if (had) return had; const p = new Pose(rig.names.length), best: [number, number] = [0, 0], z = [9, 9]; for (let i = 0; i < 48; i++) { run.sample(p, (i / 48 + 0.02) % 1 * run.dur); const { pos } = forward(rig, p); ['RightFoot', 'LeftFoot'].forEach((n, k) => { const d = pos[rig.index[n]!]!.z - p.hip.z; if (d < z[k]!) { z[k] = d; best[k] = i / 48; } }); } OFF.set(run, best); return best;
}
