import { type Camera, type Object3D, Vector3 } from 'three';
import { ALAN, KOD } from '../../shared/league/mac.js';
import { clamp, lerp, smooth } from '../../shared/math.ts';
import type { Look } from '../../shared/net/protocol.ts';
import type { ActionName } from './AnimationController.ts';
import { type AthleteAssets, AthleteView } from './AthleteView.ts';
import { divePose, HIP, motion, Swing } from './Cast.ts';
import type { Stance } from './rig.ts';
import type { StrikeId } from './strikes.ts';

const look = new Vector3(), hl = new Vector3(), hr = new Vector3(), TIRED: ActionName = 'hands';
/** how hard the sim says a ball is hit (mac.js, ger): pass, long ball, shot */
const strikeOf = (k: number): StrikeId => { const e = Math.abs(k); return e < 0.52 ? 'pass' : e < 0.68 ? 'chip' : e < 0.86 ? 'placed' : 'power'; };
/** slides and dives end on the ground; the last part of their time is used to get up */
const SLIDE = 0.6, DIVE = 0.76;

/** one of the twelve, driven by the numbers mac.js writes for him */
class Player {
  private readonly face = { f: 0 }; readonly swing = new Swing(); private kod = 0; private vur = 9; private hit = 0.1; private id: StrikeId = 'pass'; /** seconds since the ball left his hands */ private threw = 9; private both = false; private dance: ActionName | null = null; private still = 1;
  constructor(readonly v: AthleteView, readonly keeper: boolean) { }
  /** k: a frame, j: where this player begins in it, lag: seconds between the last tick and the picture; mood: 1 celebrates, -1 has lost, 0 plays */
  update(dt: number, k: Float32Array, j: number, lag: number, b: { x: number; y: number; z: number }, mood: number, cam: Camera): void {
    const { v, swing: S } = this, x = k[j]!, z = k[j + 1]!, yon = k[j + 2]!, kt = Math.max(0, k[j + 4]! - lag), /* the rules leave a keeper in his dive until a goal kick is taken */ kod = k[j + 3] === KOD.dal && kt > 1.3 ? KOD.kos : k[j + 3]!, speed = k[j + 6]!, vur = k[j + 7]!, ek = k[j + 8]!, vx = k[j + 9]!, vz = k[j + 10]!, was = this.kod; this.kod = kod;
    if ((was === KOD.tac || was === KOD.el) && kod === KOD.kos && vur < 0.1) { this.threw = 0; this.both = was === KOD.tac; } else this.threw += dt;
    // ---- a strike: the simulation counts down to the touch and on from it
    const start = vur < this.vur - 0.05 && vur < 0.12 && kod === KOD.kos && this.threw > 0.3; this.vur = vur; if (start) { this.id = strikeOf(ek); this.hit = Math.max(0.05, -vur); }
    const w = Math.max(0, -vur), to = k[j + 11]!, turn = clamp(Math.atan2(Math.sin(to - yon), Math.cos(to - yon)), -11 * w, 11 * w), px = x + vx * w, pz = z + vz * w; S.follow(dt, { start, live: vur < 5, cut: kod !== KOD.kos || vur > 5, at: vur, lag, hit: this.hit, lead: this.id === 'pass' ? 2.4 : 1.7, id: this.id, to, x, z, vx, vz, face: yon, speed, bx: px + Math.sin(yon + turn) * 0.5, by: 0.11, bz: pz + Math.cos(yon + turn) * 0.5 }, v);
    v.place(x + S.x, 0, z + S.z, yon + S.turn); const m = motion(vx, vz, yon + S.turn, this.face, dt); v.toModel(b.x, b.y, b.z, look); m.look = look; v.detail(v.root.position.distanceTo(cam.position) > 13);
    this.still = lerp(this.still, speed < 0.35 ? 1 : 0, Math.min(1, dt * 8)); const A = v.anim;
    if (mood && kod !== KOD.dal && kod !== KOD.kay && kod !== KOD.dus || kod === KOD.sevin) { const glad = mood > 0 || kod === KOD.sevin; this.dance ??= glad ? (Math.random() < 0.5 ? 'fists' : 'wings') : TIRED; const run = speed > 0.6; A.play(run && glad ? 'wings' : this.dance, undefined, dt); v.update(dt, m, { upper: run ? 0 : 1 }); return; } this.dance = null;
    if (S.on) { const G = S.aim(v); A.play('strike', S.u); v.update(dt, m, { strike: G }); return; }
    if (kod === KOD.kay) { if (kt < SLIDE) A.play('slide', kt); else A.play('rise', (kt - SLIDE) * 1.25); v.update(dt, m); return; }
    if (kod === KOD.dus) { if (kt < 0.7) A.play('stumble', kt); else A.play('rise', kt - 0.7); v.update(dt, m); return; }
    if (kod === KOD.kafa) { A.play('header', kt); v.update(dt, m); return; }
    if (kod === KOD.dal) { this.dive(dt, m, kt, ek, b, yon); return; }
    if (kod === KOD.tac) { this.hold(b); A.play('free'); v.update(dt, m, { hands: { l: hl, r: hr }, custom: s => { Object.assign(s, STANDING, { y: -0.03, p: -0.04, sp: -0.14, np: 0.1, lx: 0.16, lz: 0.16, rx: -0.14, rz: -0.14, rp: 0.25, Lx: 0.02, Ly: 0.5, Lz: -0.02, Rx: -0.02, Ry: 0.5, Rz: -0.02, e: 0.4, f: 0.2 }); } }); return; }
    if (kod === KOD.el) { this.hold(b); A.play('hold', 0); v.update(dt, m, { hands: { l: hl, r: hr } }); return; }
    if (this.threw < 0.42) { const u = smooth(this.threw / 0.16), d = 1 - smooth((this.threw - 0.2) / 0.22), two = this.both; A.play('free'); v.update(dt, m, { custom: s => { Object.assign(s, STANDING, { y: -0.05 * u, p: 0.1 * u, sp: lerp(-0.12, 0.34, u) * d, np: -0.1, lx: 0.14, lz: 0.2, rx: -0.14, rz: -0.24, rp: 0.7 * u, Rx: -0.06, Ry: lerp(0.46, -0.05, u) * d - 0.4 * (1 - d), Rz: lerp(-0.12, 0.5, u) * d, Lx: two ? 0.06 : 0.3, Ly: (two ? lerp(0.46, -0.05, u) : -0.1) * d - 0.4 * (1 - d), Lz: (two ? lerp(-0.12, 0.5, u) : 0.2) * d, f: 0 }); } }); return; }
    if (this.keeper && this.still > 0.05 && Math.hypot(b.x - x, b.z - z) < 24) { A.play('ready', 0); v.update(dt, m, { upper: this.still > 0.6 ? 1 : 0 }); return; }
    A.play(null); v.update(dt, m);
  }
  /** both hands on the ball */
  private hold(b: { x: number; y: number; z: number }): void { this.v.toModel(b.x, b.y, b.z, hl); hr.copy(hl); hl.x += 0.115; hr.x -= 0.115; }
  /** The sim gives the time and the side; the curve of the body follows from the height at which the ball will pass. */
  private dive(dt: number, m: ReturnType<typeof motion>, t: number, ek: number, b: { x: number; y: number; z: number }, yon: number): void {
    const { v } = this, A = v.anim; if (t > DIVE) { A.play('rise', (t - DIVE) * 1.5); v.update(dt, m); return; }
    const h = Math.max(0, Math.abs(ek) - 1), side = Math.sign(ek) * (Math.cos(yon) > 0 ? 1 : -1), top = clamp(h - 0.4, 0.42, 1.35), cy = t < 0.09 ? lerp(0.95, 0.84, t / 0.09) : t < 0.3 ? lerp(0.84, top, smooth((t - 0.09) / 0.21)) : lerp(top, 0.2, clamp((t - 0.3) / 0.32, 0, 1) ** 1.7), tilt = lerp(0, h > 1.8 ? 1.15 : 1.42, smooth(t / 0.28)), roll = -side * tilt, far = lerp(0.5, 0.98, smooth(t / 0.22)), sx = Math.sin(tilt) * side, sy = Math.cos(tilt);
    // arms along the body until the ball is there, then on the ball
    hl.set(sx * far + 0.12 * sy, cy + 0.3 * (1 - far) + sy * far, 0.22); hr.set(sx * far - 0.12 * sy, cy + 0.3 * (1 - far) + sy * far, 0.22); v.toModel(b.x, b.y, b.z, look); const near = 1 - smooth((Math.hypot(look.x - sx * far, look.y - cy - sy * far, look.z - 0.2) - 0.25) / 0.7); if (near > 0) { hl.lerp(tmp.set(look.x + 0.11, look.y, look.z), near); hr.lerp(tmp.set(look.x - 0.11, look.y, look.z), near); } hl.y = Math.max(0.08, hl.y); hr.y = Math.max(0.08, hr.y); if (hl.x < hr.x) { tmp.copy(hl); hl.copy(hr); hr.copy(tmp); }
    A.play('free'); v.update(dt, m, { hands: { l: hl, r: hr }, custom: divePose(roll, cy - HIP, side, t < 0.1, true) });
  }
}
const tmp = new Vector3(), STANDING: Partial<Stance> = { x: 0, y: 0, z: 0, p: 0, t: 0, r: 0, sp: 0, st: 0, sr: 0, np: 0, nt: 0, nr: 0, lx: 0.13, ly: 0, lz: 0, lp: 0, lt: 0.1, rx: -0.13, ry: 0, rz: 0, rp: 0, rt: -0.1, e: 0, f: 0.3, jaw: 0 };

/** Twelve players from the frames of the 6-a-side engine, live or replayed. Reads numbers, owns no rules. */
export class LeagueCast {
  readonly players: Player[];
  constructor(A: AthleteAssets, parent: Object3D, looks: Look[], size: number) { this.players = looks.map((l, n) => { const g = n % 6 === 0, v = new AthleteView(A, l, g, g ? 1.04 : [1, 1.02, 0.985, 1.01, 1, 0.99][n % 6]!, size); parent.add(v.root); return new Player(v, g); }); }
  update(dt: number, k: Float32Array, lag: number, b: { x: number; y: number; z: number }, mood: (team: 0 | 1) => number, cam: Camera): void { this.players.forEach((p, n) => p.update(dt, k, 3 + n * ALAN, lag, b, mood(n < 6 ? 0 : 1), cam)); }
  dispose(): void { this.players.forEach(p => p.v.dispose()); }
}
