import { type Camera, type Object3D, Vector3 } from 'three';
import { DT } from '../../shared/constants.ts';
import { clamp, lerp, smooth, wrapAngle } from '../../shared/math.ts';
import type { Look } from '../../shared/net/protocol.ts';
import type { Ball } from '../../shared/physics/PhysicsEngine.ts';
import { type MatchSim, MPhase } from '../../shared/sim/MatchSim.ts';
import { Phase, REACH, type SetPieceSim } from '../../shared/sim/SetPieceSim.ts';
import { type Keeper, Mode } from '../../shared/systems/Keeper.ts';
import { ACT_HIT, Act, type PlayerController } from '../../shared/systems/PlayerController.ts';
import { footOf } from '../../shared/systems/ShootingSystem.ts';
import type { ActionName, Motion } from './AnimationController.ts';
import { type AthleteAssets, AthleteView } from './AthleteView.ts';
import type { Stance } from './rig.ts';
import type { StrikeGoals } from './StrikePose.ts';
import { END, START, type StrikeId } from './strikes.ts';

export const HIP = 0.987; const look = new Vector3(), hl = new Vector3(), hr = new Vector3(), lf = new Vector3(), rf = new Vector3(), M: Motion = { fwd: 0, side: 0, spin: 0, look: null };
const G: StrikeGoals = { id: 'power', u: 0, foot: 1, ball: new Vector3(), dir: 0, reach: 1, plant: new Vector3(), plantTurn: 0, plantWeight: 0 };
/** the standing foot: beside the ball and a little behind it */
const BESIDE = 0.28, BEHIND = 0.05, ANKLE = 0.092;
/** the ball at (x, y, z) in the world as a player sees it who stands at (px, pz) looking along `face` */
function seen(o: Vector3, x: number, y: number, z: number, px: number, pz: number, face: number): void { const dx = x - px, dz = z - pz, s = Math.sin(face), c = Math.cos(face); o.set(dx * c - dz * s, y, dx * s + dz * c); }
const ACTS: Record<number, ActionName> = { [Act.Tackle]: 'tackle', [Act.Slide]: 'slide', [Act.Stumble]: 'stumble', [Act.Header]: 'header', [Act.Rise]: 'rise' };
/** what a body does with its velocity, seen from its own heading */
export function motion(vx: number, vz: number, face: number, last: { f: number }, dt: number): Motion { const s = Math.sin(face), c = Math.cos(face); M.fwd = vx * s + vz * c; M.side = vx * c - vz * s; M.spin = dt > 0 ? wrapAngle(face - last.f) / dt : 0; last.f = face; return M; }

/** Dresses a simulation in people. Reads the simulation, never writes to it. */
class KeeperView {
  readonly body: AthleteView; private face = { f: 0 }; private calm = 0;
  constructor(A: AthleteAssets, l: Look, size: number) { this.body = new AthleteView(A, l, true, 1.04, size); }
  update(dt: number, k: Keeper, b: Ball, lag: number, mood: number): void {
    const B = this.body, dir = k.goal.dir, set = k.mode === Mode.Set || k.mode === Mode.Hold, vx = set ? k.vx : k.cv.x, vz = set ? k.vz : k.cv.z, x = k.c.x - vx * lag, z = k.c.z - vz * lag; const still = Math.hypot(k.vx, k.vz) < 0.35, face = set ? k.facing : dir > 0 ? 0 : Math.PI; let f = this.face.f; f += wrapAngle(face - f) * Math.min(1, dt * 9); B.place(x, 0, z, f); const m = motion(vx, vz, f, this.face, dt); B.toModel(b.p.x, b.p.y, b.p.z, look); m.look = look;
    B.toModel(k.hl.x - vx * lag, k.hl.y, k.hl.z, hl); B.toModel(k.hr.x - vx * lag, k.hr.y, k.hr.z, hr); if (hl.x < hr.x) { const t = hl.x; hl.x = hr.x; hr.x = t; const u = hl.y; hl.y = hr.y; hr.y = u; const w = hl.z; hl.z = hr.z; hr.z = w; } const hands = { l: hl, r: hr };
    if (mood && set && k.mode !== Mode.Hold) { this.calm += dt; B.anim.play(mood > 0 ? 'fists' : 'hands', undefined, dt); B.update(dt, m); return; } this.calm = 0;
    if (k.mode === Mode.Hold) { B.anim.play('hold', 0); B.update(dt, m, { hands }); return; }
    if (k.mode === Mode.Set) { B.anim.play('ready', 0); const near = Math.hypot(b.p.x - k.x, b.p.z - k.z) < 1.8; B.update(dt, m, { upper: still ? 1 : 0, hands: near ? hands : null }); return; }
    if (k.mode === Mode.Recover) { const flat = Math.abs(k.tiltTo) > 0.4; B.anim.play(flat ? 'rise' : 'ready', flat ? clamp(k.t / 0.75, 0, 1) * 0.45 : 0); B.update(dt, m); return; }
    // push, flight and landing: hips and lean come straight from the simulated body, legs trail behind it
    B.anim.play('free'); B.update(dt, m, { hands, custom: divePose(-k.tilt * dir, k.c.y / B.height - HIP, Math.sign(k.tiltTo) * dir || 1, k.mode === Mode.Push, Math.abs(k.tiltTo) > 0.4) });
  }
}
/** A keeper in the air. roll: lean of the body (+ to his left), cy: hips against standing, side: where he dives (+ his left), push: still on the ground, flat: a full dive. */
export function divePose(roll: number, cy: number, side: number, push: boolean, flat: boolean): (s: Stance) => { l: Vector3; r: Vector3 } {
  return s => {
      const e = clamp(Math.abs(roll) / 1.2, 0, 1); Object.assign(s, { x: 0, y: cy, z: 0, p: 0.12, t: side * 0.12 * e, r: roll, sp: 0.1, st: 0, sr: roll * 0.12, np: -0.1, nt: 0, nr: -roll * 0.25, lp: 0.2, rp: 0.2, lt: 0.15, rt: -0.15, e: 0.1, f: 0, jaw: 0.35 }); const c = Math.cos(roll), q = Math.sin(roll);
      const leg = (o: Vector3, sg: number): Vector3 => { const lead = sg === side; if (push) return o.set(sg * 0.27 - (lead ? 0 : side * 0.12), 0.092 + (lead ? 0.02 : 0), lead ? 0.02 : -0.05); if (!flat) return o.set(sg * 0.2 + roll * 0.1, 0.092 + Math.max(0, cy) * 0.9, -0.02); const lx = sg * 0.12 - side * (lead ? 0.02 : 0.1), ly = lead ? -0.84 : -0.62, lz = lead ? -0.1 : 0.26 * e; return o.set(lx * c - ly * q, Math.max(0.09, HIP + cy + lx * q + ly * c), lz); };
      if (flat && !push) { s.lp = 0.7; s.rp = 0.7; } return { l: leg(lf, 1), r: leg(rf, -1) };
  };
}

/** share of the turn from the run to the target that is done at the touch */
const HALF = 0.5;
/** What a simulation tells about a strike out of play. Seconds are counted from the touch, negative before it. */
export interface Kick { /** a new strike begins in this frame */ start: boolean; /** the simulation still counts the time */ live: boolean; /** another action ends the swing */ cut: boolean; at: number; lag: number; /** length of the swing before the touch */ hit: number; /** speed of the drawn swing before the touch */ lead: number; id: StrikeId; /** where the ball will go */ to: number; x: number; z: number; vx: number; vz: number; face: number; speed: number; /** the ball at the touch */ bx: number; by: number; bz: number }
/** A kick or pass out of play: the player steps into the ball with the foot that comes next in his stride. */
export class Swing {
  on = false; u = 0; at = 0; /** shift and turn of the drawn body against the simulated one */ x = 0; z = 0; turn = 0;
  private foot = 1; private id: StrikeId = 'pass'; private to = 0; private want = 0; private readonly ball = new Vector3(); private readonly plant = new Vector3(); private planted = false; private dx = 0; private dz = 0; private rx = 0; private rz = 0; private reach = 1; private fast = 0;
  follow(dt: number, K: Kick, v: AthleteView): void {
    if (K.start) { this.on = true; this.foot = K.speed > 0.8 ? v.anim.trailing : 1; this.planted = false; this.dx = this.dz = 0; this.id = K.id; this.at = K.at; }
    if (!this.on) { const k = Math.exp(-dt * 12); this.x *= k; this.z *= k; this.turn *= k; return; }
    // the simulation gives the swing until the touch; the follow-through goes on when the player is free again
    if (K.live) this.at = K.at; else this.at += dt; const t = this.at - K.lag; if (K.cut || t > END / OUT) { this.on = false; if (t > 0.2) v.anim.land(this.foot); return; } this.u = t < 0 ? t * K.lead : t * OUT;
    if (this.at < -DT / 2) {
      const w = -this.at; this.to = K.to; this.want = clamp(wrapAngle(this.to - K.face), -1.15, 1.15); const f = K.face + this.want * 0.8, X = this.rx = K.x + K.vx * w, Z = this.rz = K.z + K.vz * w; this.ball.set(K.bx, clamp(K.by, 0.11, 0.9), K.bz); this.fast = K.speed;
      // a ball that is a little too far ahead is reached with a longer leg, the rest by stepping into it
      const x = this.ball.x - Math.sin(f) * REACH - X, z = this.ball.z - Math.cos(f) * REACH - Z, l = Math.hypot(x, z), step = clamp(l - STRETCH, 0, 0.32), far = clamp(l - step, 0, STRETCH), n = 1 / (l || 1); this.dx = x * n * step; this.dz = z * n * step; this.reach = 1 - smooth((l - 0.62) / 0.3);
      if (!this.planted) { const fx = Math.sin(this.to), fz = Math.cos(this.to), miss = Math.max(0, l - step - STRETCH) + far * 0.9, late = BEHIND + clamp((K.speed - 2) * 0.035, 0, 0.12); this.plant.set(this.ball.x - x * n * miss + fz * BESIDE * this.foot - fx * late, ANKLE, this.ball.z - z * n * miss - fx * BESIDE * this.foot - fz * late); this.planted = this.u > -0.09; }
    }
    const k = t < 0 ? smooth((t + K.hit) / K.hit) : 1 - smooth((t - 0.05) / 0.3); this.x = this.dx * k; this.z = this.dz * k; this.turn = this.want * 0.8 * k;
  }
  /** fills the goals of the strike for a body that has been placed */
  aim(v: AthleteView, o?: { x: number; z: number }): StrikeGoals {
    const f = v.root.rotation.y, at = f - this.turn + this.want * 0.8; G.id = this.id; G.u = this.u; G.foot = this.foot; G.reach = this.reach; seen(G.ball, this.ball.x, this.ball.y, this.ball.z, this.rx + this.dx, this.rz + this.dz, at); G.dir = wrapAngle(this.to - at);
    v.toModel(this.plant.x + (o?.x ?? 0), ANKLE, this.plant.z + (o?.z ?? 0), G.plant); G.plantTurn = wrapAngle(this.to - f) * 0.8; const free = clamp(0.4 / (this.fast + 0.5), 0.05, 0.16); G.plantWeight = this.u < 0 ? smooth((this.u + 0.16) / 0.11) : 1 - smooth((this.u - free) / 0.1); return G;
  }
}
/** metres the leg may stretch beyond its natural distance to the ball */
const STRETCH = 0.2;
/** the follow-through out of play is quicker than that of a set piece */
const OUT = 1.35;

export class SetPieceCast {
  readonly shooter: AthleteView; readonly keeper: KeeperView; readonly wall: AthleteView[] = []; private faces = Array.from({ length: 8 }, () => ({ f: 0 })); private dance: ActionName = 'fists'; private seen = 0; /** the shooter as drawn: he walks to a new mark instead of appearing there */ private at: { x: number; z: number } | null = null; private off = { x: 0, z: 0 }; /** seconds from the touch; runs on when the simulation starts a new clock at the result */ private u = -9; private ran = false;
  constructor(A: AthleteAssets, readonly parent: Object3D, looks: { shooter: Look; keeper: Look; wall: Look }, size: number) { this.shooter = new AthleteView(A, looks.shooter, false, 1, size); this.keeper = new KeeperView(A, looks.keeper, size); parent.add(this.shooter.root, this.keeper.body.root); for (let i = 0; i < 6; i++) { const w = new AthleteView(A, { ...looks.wall, skin: [2, 0, 1, 3, 1, 0][i]!, hair: (looks.wall.hair + i) % 5, tint: ['#17100c', '#3a2718', '#2b1d14', '#0f0c0a', '#4a3120', '#1d140e'][i]!, number: [4, 5, 6, 8, 9, 11][i]! }, false, [1.0, 1.03, 0.98, 1.01, 1.04, 0.99][i]!, size > 512 ? 512 : 256); this.wall.push(w); parent.add(w.root); } }
  update(dt: number, s: SetPieceSim, lag: number, cam: Camera): void {
    const b = s.ball, S = this.shooter, goal = s.outcome === 1, T = s.runTime;
    // ---- shooter
    const x = s.sx - Math.sin(s.sf) * s.sv * lag, z = s.sz - Math.cos(s.sf) * s.sv * lag, m0 = this.faces[0]!, c = s.shot, O = this.off; let face = s.sf, wx = 0, wz = 0;
    if (s.phase === Phase.Aim) {
      this.seen = 0; this.ran = false; const a = this.at ??= { x, z }, dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz); if (d > 7) { a.x = x; a.z = z; } else if (d > 0.004 && dt > 0) { const go = Math.min(d, Math.min(4.6, 0.25 + d * 3.2) * dt); wx = dx / d * go / dt; wz = dz / d * go / dt; a.x += dx / d * go; a.z += dz / d * go; } O.x = a.x - x; O.z = a.z - z; face = Math.atan2(b.p.x - a.x, b.p.z - a.z);
    } else { this.at = null; const k = s.phase === Phase.RunUp ? Math.exp(-dt * 6) * (s.t > T - 0.35 ? 0.8 : 1) : 0; O.x *= k; O.z *= k; }
    const u = this.u = s.phase === Phase.Aim ? -9 : s.phase === Phase.RunUp ? s.t - T - lag : s.phase === Phase.Flight ? s.t - lag : this.u + dt, foot = c ? footOf(c) : 1;
    // the run bends round towards the target during the last stride
    const to = Math.PI - (c?.yaw ?? 0), bend = wrapAngle(to - s.sf); if (c && s.phase >= Phase.RunUp) face += bend * (u < 0 ? smooth((u + 0.3) / 0.3) * HALF : lerp(HALF, 1, smooth(u / 0.5))); S.place(x + O.x, 0, z + O.z, face);
    const m = motion(Math.sin(s.sf) * s.sv + wx, Math.cos(s.sf) * s.sv + wz, face, m0, dt); m.spin = 0; S.toModel(b.p.x, b.p.y, b.p.z, look); m.look = look;
    if (s.phase === Phase.Aim) { const wait = Math.sin(performance.now() / 1700) > 0.45; if (wait) S.toModel(0, 1.4, 0, look); S.anim.play(Math.hypot(wx, wz) > 0.3 ? null : 'aim', 0); S.update(dt, m); }
    else { if (!this.ran) { this.ran = true; if (s.phase === Phase.RunUp) S.anim.runUp(t => s.pace(s.t + t).v, T + START - s.t, foot); } if (u < START) { S.anim.play(null); S.update(dt, m); } else if (u < END) {
      const fx = Math.sin(to), fz = Math.cos(to), at = s.sf + bend * HALF, { x: bx, z: bz } = s.spot; G.id = c?.technique ?? 'power'; G.u = u; G.foot = foot; seen(G.ball, bx, 0.11, bz, bx - Math.sin(s.sf) * REACH, bz - Math.cos(s.sf) * REACH, at); G.dir = wrapAngle(to - at); G.reach = 1;
      S.toModel(bx + fz * BESIDE * foot - fx * BEHIND, ANKLE, bz - fx * BESIDE * foot - fz * BEHIND, G.plant); G.plantTurn = wrapAngle(to - face) + 0.12 * foot; G.plantWeight = u < 0 ? smooth((u + 0.19) / 0.09) : 1 - smooth((u - 0.12) / 0.1); S.toModel(b.p.x, b.p.y, b.p.z, look); S.anim.play('strike', u); S.update(dt, m, { strike: G }); if (u + dt >= END) S.anim.land(foot); }
      else if (s.phase === Phase.Done && s.t > 0.25) { if (!this.seen) { this.seen = 1; this.dance = goal ? (Math.random() < 0.6 ? 'fists' : 'wings') : 'hands'; } S.anim.play(this.dance, undefined, dt); S.update(dt, m); } else { S.anim.play(null); S.update(dt, m); } }
    S.distanceDetail(cam);
    // ---- goalkeeper and wall
    this.keeper.update(dt, s.keeper, b, lag, s.phase === Phase.Done && s.t > 0.9 ? (goal ? -1 : s.outcome === 2 ? 1 : 0) : 0); this.keeper.body.distanceDetail(cam);
    this.wall.forEach((v, i) => { const w = s.wall.wall[i]; v.root.visible = !!w; if (!w) return; v.place(w.x, Math.max(0, w.y - w.vy * lag), w.z, w.facing); const q = motion(0, 0, w.facing, this.faces[i + 1]!, dt); v.toModel(b.p.x, b.p.y, b.p.z, look); q.look = look; if (w.hit < 0.5) { v.anim.play('hit', w.hit); v.update(dt, q); } else if (s.phase === Phase.Done && s.t > 1 + i * 0.13) { v.anim.play(goal ? 'hips' : i % 3 ? null : 'fists', goal ? 0 : undefined, dt); v.update(dt, q); } else { v.anim.play('wall', 0); const up = w.y > 0.02; v.update(dt, q, up ? { custom: t => { t.lp = t.rp = 0.55; t.np = 0.12; const lift = Math.min(0.12, w.y * 0.35); t.ly = t.ry = lift * 0.4; t.lz = t.rz = -lift; } } : undefined); } v.distanceDetail(cam); });
  }
  dispose(): void { this.shooter.dispose(); this.keeper.body.dispose(); this.wall.forEach(w => w.dispose()); }
}

export class MatchCast {
  readonly players: AthleteView[]; private readonly kicks: Swing[]; private readonly acts: number[] = []; readonly keepers: (KeeperView | null)[]; private faces: { f: number }[]; private dance = new Map<number, ActionName>();
  constructor(A: AthleteAssets, parent: Object3D, s: MatchSim, looks: [Look, Look], keeperLooks: [Look, Look], size: number) {
    this.players = s.players.map((p, i) => { const l = looks[p.team as 0 | 1], first = s.team(p.team)[0] === p, v = new AthleteView(A, first ? l : { ...l, skin: (l.skin + 1 + i) % 4, hair: (l.hair + 2) % 5, number: l.number === 7 ? 9 : 7 }, false, [1, 1.02, 0.985, 1.01][i % 4]!, size); parent.add(v.root); return v; }); this.faces = this.players.map(() => ({ f: 0 })); this.kicks = this.players.map(() => new Swing()); this.keepers = s.keepers.map((k, i) => { if (!k) return null; const v = new KeeperView(A, keeperLooks[i as 0 | 1], size); parent.add(v.body.root); return v; });
  }
  update(dt: number, s: MatchSim, lag: number, cam: Camera, offsets?: { x: number; z: number }[]): void {
    const b = s.ball; s.players.forEach((p, i) => { const v = this.players[i]!, o = offsets?.[i], k = this.kicks[i]!; this.kick(dt, s, p, lag, v, k); v.place(p.x - p.vx * lag + (o?.x ?? 0) + k.x, Math.max(0, p.y - p.vy * lag), p.z - p.vz * lag + (o?.z ?? 0) + k.z, p.face + k.turn); const m = motion(p.vx, p.vz, p.face + k.turn, this.faces[i]!, dt); v.toModel(b.p.x, b.p.y, b.p.z, look); m.look = look; v.detail(v.root.position.distanceTo(cam.position) > 24);
      if (s.phase === MPhase.Goal || s.phase === MPhase.End) { const won = s.phase === MPhase.Goal ? p.team !== s.kickoff : s.score[p.team]! > s.score[1 - p.team]!; if (!this.dance.has(i)) this.dance.set(i, won ? (Math.random() < 0.5 ? 'fists' : 'wings') : 'hands'); const a = this.dance.get(i)!; v.anim.play(a, undefined, dt); v.update(dt, m, { upper: a === 'wings' && p.speed > 0.5 ? 0 : 1 }); return; } this.dance.delete(i);
      if (k.on) { k.aim(v, o); v.toModel(b.p.x, b.p.y, b.p.z, look); v.anim.play('strike', k.u); v.update(dt, m, { strike: G }); return; }
      const a = ACTS[p.act]; if (a) { v.anim.play(a, p.at); v.update(dt, m); } else { v.anim.play(null); v.update(dt, m); } });
    this.keepers.forEach((v, i) => { const k = s.keepers[i]; if (v && k) { v.update(dt, k, b, lag, 0); v.body.detail(v.body.root.position.distanceTo(cam.position) > 24); } });
  }
  private kick(dt: number, s: MatchSim, p: PlayerController, lag: number, v: AthleteView, k: Swing): void {
    const on = p.act === Act.Kick || p.act === Act.Pass, hit = Math.ceil(ACT_HIT[on ? p.act : this.acts[p.id] ?? Act.Kick]! / DT) * DT, at = p.at - hit, start = on && (!k.on || p.act !== this.acts[p.id] || at < k.at - 0.05), w = Math.max(0, -at), b = s.ball; if (on) this.acts[p.id] = p.act; const pass = this.acts[p.id] === Act.Pass;
    k.follow(dt, { start, live: on, cut: !!p.act && !on, at, lag, hit, lead: pass ? 1.6 : 1.2, id: pass ? 'pass' : s.power(p.id) > 0.8 ? 'power' : 'placed', to: s.heading(p.id), x: p.x, z: p.z, vx: p.vx, vz: p.vz, face: p.face, speed: p.speed, bx: b.p.x + b.v.x * w, by: b.p.y + b.v.y * w, bz: b.p.z + b.v.z * w }, v);
  }
  dispose(): void { this.players.forEach(p => p.dispose()); this.keepers.forEach(k => k?.body.dispose()); }
}
export const frameLag = (alpha: number): number => DT * (1 - alpha);
