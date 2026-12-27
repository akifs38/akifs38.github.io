import { type Camera, type Object3D, Vector3 } from 'three';
import { BALL, DT } from '../../shared/constants.ts';
import { clamp, lerp, smooth, wrapAngle } from '../../shared/math.ts';
import type { Look } from '../../shared/net/protocol.ts';
import type { Ball } from '../../shared/physics/PhysicsEngine.ts';
import { type MatchSim, MPhase } from '../../shared/sim/MatchSim.ts';
import { Phase, type SetPieceSim } from '../../shared/sim/SetPieceSim.ts';
import { type Keeper, Mode } from '../../shared/systems/Keeper.ts';
import { Act } from '../../shared/systems/PlayerController.ts';
import type { ActionName, Motion } from './AnimationController.ts';
import { type AthleteAssets, AthleteView } from './AthleteView.ts';
import type { Stance } from './rig.ts';

const HIP = 0.987, look = new Vector3(), hl = new Vector3(), hr = new Vector3(), foot = new Vector3(), lf = new Vector3(), rf = new Vector3(), M: Motion = { fwd: 0, side: 0, spin: 0, look: null };
const ACTS: Record<number, ActionName> = { [Act.Kick]: 'kick', [Act.Pass]: 'pass', [Act.Tackle]: 'tackle', [Act.Slide]: 'slide', [Act.Stumble]: 'stumble', [Act.Header]: 'header', [Act.Rise]: 'rise' };
/** what a body does with its velocity, seen from its own heading */
function motion(vx: number, vz: number, face: number, last: { f: number }, dt: number): Motion { const s = Math.sin(face), c = Math.cos(face); M.fwd = vx * s + vz * c; M.side = vx * c - vz * s; M.spin = dt > 0 ? wrapAngle(face - last.f) / dt : 0; last.f = face; return M; }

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
    B.anim.play('free'); const roll = -k.tilt * dir, push = k.mode === Mode.Push, side = Math.sign(k.tiltTo) * dir || 1, flat = Math.abs(k.tiltTo) > 0.4, cy = k.c.y / B.height - HIP;
    B.update(dt, m, { hands, custom: (s: Stance) => {
      const e = clamp(Math.abs(k.tilt) / 1.2, 0, 1); Object.assign(s, { x: 0, y: cy, z: 0, p: 0.12, t: side * 0.12 * e, r: roll, sp: 0.1, st: 0, sr: roll * 0.12, np: -0.1, nt: 0, nr: -roll * 0.25, lp: 0.2, rp: 0.2, lt: 0.15, rt: -0.15, e: 0.1, f: 0, jaw: 0.35 }); const c = Math.cos(roll), q = Math.sin(roll);
      const leg = (o: Vector3, sg: number): Vector3 => { const lead = sg === side; if (push) return o.set(sg * 0.27 - (lead ? 0 : side * 0.12), 0.092 + (lead ? 0.02 : 0), lead ? 0.02 : -0.05); if (!flat) return o.set(sg * 0.2 + roll * 0.1, 0.092 + Math.max(0, cy) * 0.9, -0.02); const lx = sg * 0.12 - side * (lead ? 0.02 : 0.1), ly = lead ? -0.84 : -0.62, lz = lead ? -0.1 : 0.26 * e; return o.set(lx * c - ly * q, Math.max(0.09, HIP + cy + lx * q + ly * c), lz); };
      if (flat && !push) { s.lp = 0.7; s.rp = 0.7; } return { l: leg(lf, 1), r: leg(rf, -1) };
    } });
  }
}

export class SetPieceCast {
  readonly shooter: AthleteView; readonly keeper: KeeperView; readonly wall: AthleteView[] = []; private faces = Array.from({ length: 8 }, () => ({ f: 0 })); private dance: ActionName = 'fists'; private seen = 0;
  constructor(A: AthleteAssets, readonly parent: Object3D, looks: { shooter: Look; keeper: Look; wall: Look }, size: number) { this.shooter = new AthleteView(A, looks.shooter, false, 1, size); this.keeper = new KeeperView(A, looks.keeper, size); parent.add(this.shooter.root, this.keeper.body.root); for (let i = 0; i < 6; i++) { const w = new AthleteView(A, { ...looks.wall, skin: [2, 0, 1, 3, 1, 0][i]!, hair: (looks.wall.hair + i) % 5, tint: ['#17100c', '#3a2718', '#2b1d14', '#0f0c0a', '#4a3120', '#1d140e'][i]!, number: [4, 5, 6, 8, 9, 11][i]! }, false, [1.0, 1.03, 0.98, 1.01, 1.04, 0.99][i]!, size > 512 ? 512 : 256); this.wall.push(w); parent.add(w.root); } }
  update(dt: number, s: SetPieceSim, lag: number, cam: Camera): void {
    const b = s.ball, S = this.shooter, goal = s.outcome === 1, T = s.runTime;
    // ---- shooter
    if (s.phase === Phase.Aim) this.seen = 0; const x = s.sx - Math.sin(s.sf) * s.sv * lag, z = s.sz - Math.cos(s.sf) * s.sv * lag, m0 = this.faces[0]!, c = s.shot; let face = s.sf; if (c && s.phase >= Phase.RunUp) { const to = Math.PI - c.yaw, k = s.phase === Phase.RunUp ? smooth((s.t - T + 0.22) / 0.22) * 0.45 : lerp(0.45, 1, smooth(s.t / 0.5)); face += wrapAngle(to - face) * k; } S.place(x, 0, z, face);
    const m = motion(Math.sin(s.sf) * s.sv, Math.cos(s.sf) * s.sv, face, m0, dt); m.spin = 0; S.toModel(b.p.x, b.p.y, b.p.z, look); m.look = look;
    if (s.phase === Phase.Aim) { const wait = Math.sin(performance.now() / 1700) > 0.45; if (wait) S.toModel(0, 1.4, 0, look); S.anim.play('aim', 0); S.update(dt, m); }
    else { const kt = s.phase === Phase.RunUp ? s.t - T + 0.17 : s.t + 0.17; if (kt < 0) { S.anim.play(null); S.update(dt, m); } else if (kt < 0.62) { S.anim.play('kick', kt); let g: Vector3 | null = null; if (Math.abs(kt - 0.17) < 0.06 && s.phase === Phase.RunUp) { S.toModel(b.p.x, b.p.y, b.p.z, foot); foot.y = 0.13; foot.z -= BALL.r + 0.12; foot.x += 0.01; g = foot; } S.update(dt, m, { foot: g }); }
      else if (s.phase === Phase.Done && s.t > 0.25) { if (!this.seen) { this.seen = 1; this.dance = goal ? (Math.random() < 0.6 ? 'fists' : 'wings') : 'hands'; } S.anim.play(this.dance, undefined, dt); S.update(dt, m); } else { S.anim.play(null); S.update(dt, m); } }
    S.distanceDetail(cam);
    // ---- goalkeeper and wall
    this.keeper.update(dt, s.keeper, b, lag, s.phase === Phase.Done && s.t > 0.9 ? (goal ? -1 : s.outcome === 2 ? 1 : 0) : 0); this.keeper.body.distanceDetail(cam);
    this.wall.forEach((v, i) => { const w = s.wall.wall[i]; v.root.visible = !!w; if (!w) return; v.place(w.x, Math.max(0, w.y - w.vy * lag), w.z, w.facing); const q = motion(0, 0, w.facing, this.faces[i + 1]!, dt); v.toModel(b.p.x, b.p.y, b.p.z, look); q.look = look; if (w.hit < 0.5) { v.anim.play('hit', w.hit); v.update(dt, q); } else if (s.phase === Phase.Done && s.t > 1 + i * 0.13) { v.anim.play(goal ? 'hips' : i % 3 ? null : 'fists', goal ? 0 : undefined, dt); v.update(dt, q); } else { v.anim.play('wall', 0); const up = w.y > 0.02; v.update(dt, q, up ? { custom: t => { t.lp = t.rp = 0.55; t.np = 0.12; const lift = Math.min(0.12, w.y * 0.35); t.ly = t.ry = lift * 0.4; t.lz = t.rz = -lift; } } : undefined); } v.distanceDetail(cam); });
  }
  dispose(): void { this.shooter.dispose(); this.keeper.body.dispose(); this.wall.forEach(w => w.dispose()); }
}

export class MatchCast {
  readonly players: AthleteView[]; readonly keepers: (KeeperView | null)[]; private faces: { f: number }[]; private dance = new Map<number, ActionName>();
  constructor(A: AthleteAssets, parent: Object3D, s: MatchSim, looks: [Look, Look], keeperLooks: [Look, Look], size: number) {
    this.players = s.players.map((p, i) => { const l = looks[p.team as 0 | 1], first = s.team(p.team)[0] === p, v = new AthleteView(A, first ? l : { ...l, skin: (l.skin + 1 + i) % 4, hair: (l.hair + 2) % 5, number: l.number === 7 ? 9 : 7 }, false, [1, 1.02, 0.985, 1.01][i % 4]!, size); parent.add(v.root); return v; }); this.faces = this.players.map(() => ({ f: 0 })); this.keepers = s.keepers.map((k, i) => { if (!k) return null; const v = new KeeperView(A, keeperLooks[i as 0 | 1], size); parent.add(v.body.root); return v; });
  }
  update(dt: number, s: MatchSim, lag: number, cam: Camera, offsets?: { x: number; z: number }[]): void {
    const b = s.ball; s.players.forEach((p, i) => { const v = this.players[i]!, o = offsets?.[i]; v.place(p.x - p.vx * lag + (o?.x ?? 0), Math.max(0, p.y - p.vy * lag), p.z - p.vz * lag + (o?.z ?? 0), p.face); const m = motion(p.vx, p.vz, p.face, this.faces[i]!, dt); v.toModel(b.p.x, b.p.y, b.p.z, look); m.look = look; v.detail(v.root.position.distanceTo(cam.position) > 24);
      if (s.phase === MPhase.Goal || s.phase === MPhase.End) { const won = s.phase === MPhase.Goal ? p.team !== s.kickoff : s.score[p.team]! > s.score[1 - p.team]!; if (!this.dance.has(i)) this.dance.set(i, won ? (Math.random() < 0.5 ? 'fists' : 'wings') : 'hands'); const a = this.dance.get(i)!; v.anim.play(a, undefined, dt); v.update(dt, m, { upper: a === 'wings' && p.speed > 0.5 ? 0 : 1 }); return; } this.dance.delete(i);
      const a = ACTS[p.act]; if (a) { v.anim.play(a, p.at); let g: Vector3 | null = null; if (a === 'kick' && Math.abs(p.at - 0.17) < 0.05) { v.toModel(b.p.x, b.p.y, b.p.z, foot); if (foot.length() < 1.1) { foot.z -= 0.2; foot.y = Math.max(0.12, foot.y); g = foot; } } v.update(dt, m, { foot: g }); } else { v.anim.play(null); v.update(dt, m); } });
    this.keepers.forEach((v, i) => { const k = s.keepers[i]; if (v && k) { v.update(dt, k, b, lag, 0); v.body.detail(v.body.root.position.distanceTo(cam.position) > 24); } });
  }
  dispose(): void { this.players.forEach(p => p.dispose()); this.keepers.forEach(k => k?.body.dispose()); }
}
export const frameLag = (alpha: number): number => DT * (1 - alpha);
