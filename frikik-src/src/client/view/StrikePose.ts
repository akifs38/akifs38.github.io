import { Quaternion, Vector3 } from 'three';
import { clamp, DEG, lerp, smooth } from '../../shared/math.ts';
import { euler, type Leg, Pose, type Rig, type Solver, stance, type Stance } from './rig.ts';
import { newStrike, sampleStrike, type Strike, type StrikeId } from './strikes.ts';

/** What a strike has to meet in the world. Model space of the player; the ball as it lies at the touch, seen from where he will be then. */
export interface StrikeGoals {
  id: StrikeId; /** seconds from the touch, negative before it */ u: number; /** 1 right foot, −1 left */ foot: number;
  ball: Vector3; /** heading the ball leaves with */ dir: number; /** 0-1: 0 when the ball is out of reach */ reach: number;
  /** ankle of the standing foot now, its heading, and how firmly it stands there */ plant: Vector3; plantTurn: number; plantWeight: number;
}
/** where boot and ball meet for a right foot: point of the boot from the ankle (left, up, ahead) · point of the ball from its centre (to the kicking side, up, behind) */
const MEET: Record<StrikeId, readonly [readonly [number, number, number], readonly [number, number, number]]> = {
  power: [[0, -0.02, 0.1], [0, -0.005, 0.108]], curve: [[0.035, -0.04, 0.085], [0.045, -0.02, 0.095]], knuckle: [[0.01, -0.02, 0.095], [0, 0, 0.108]], low: [[0, -0.02, 0.1], [0, 0.02, 0.105]],
  chip: [[0, -0.055, 0.165], [0, -0.065, 0.085]], outside: [[-0.035, -0.03, 0.09], [-0.045, 0, 0.098]], placed: [[0.04, -0.045, 0.055], [0.02, -0.01, 0.106]], pass: [[0.04, -0.045, 0.055], [0, 0, 0.108]],
};
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), q = new Quaternion(), v = new Vector3(), TIP = new Vector3(0, -0.075, 0.2), BALL = new Vector3(0, -0.085, 0.13), HEEL = new Vector3(0, -0.085, -0.04);
interface LegState { ankle: Vector3; bend: Vector3; rot: Quaternion }
const legState = (): LegState => ({ ankle: new Vector3(), bend: new Vector3(), rot: new Quaternion() });
/** height of the lowest point of a boot above the turf */
function sole(a: Vector3, r: Quaternion): number { let l = 9; for (const p of [TIP, BALL, HEEL]) l = Math.min(l, a.y + v.copy(p).applyQuaternion(r).y); return l - 0.007; }

/** Turns the joint angles of a strike into a posture: standing foot fixed to the turf, boot led to the ball, everything else as written. */
export class StrikePose {
  private readonly k = newStrike(); private readonly k0 = newStrike(); private readonly st: Stance = stance({}); private readonly kick = legState(); private readonly at0 = legState(); private readonly stand = legState(); private readonly hip = new Vector3(); private readonly W = new Quaternion(); private readonly err = new Vector3();
  private readonly legs: { l: Leg; r: Leg } = { l: { to: new Vector3(), bend: new Vector3(), rot: new Quaternion(), toe: 0 }, r: { to: new Vector3(), bend: new Vector3(), rot: new Quaternion(), toe: 0 } }; private readonly l1: number; private readonly l2: number; private readonly mates: [number, number][];
  constructor(private readonly rig: Rig, private readonly solver: Solver) { const { index: i, local: L, names } = rig; this.l1 = L[i.LeftLeg!]!.length(); this.l2 = L[i.LeftFoot!]!.length(); this.mates = names.map((n, a): [number, number] => [a, i[n.startsWith('Left') ? n.replace('Left', 'Right') : n.startsWith('Right') ? n.replace('Right', 'Left') : n] ?? a]); }

  private pelvis(k: Strike): void { const r = this.rig.rest[0]!; this.hip.set(r.x + k.x, r.y + k.y, r.z); euler(this.W, k.p * DEG, k.t * DEG, k.r * DEG); }
  /** hip joint in model space */
  private joint(o: Vector3, n: string): Vector3 { return o.copy(this.rig.local[this.rig.index[n]!]!).applyQuaternion(this.W).add(this.hip); }
  private chain(o: LegState, knee: number, ankle: number): void { v.set(0, -this.l1, 0).applyQuaternion(o.rot); o.ankle.add(v); o.bend.copy(Z).applyQuaternion(o.rot); o.rot.multiply(q.setFromAxisAngle(X, knee * DEG)); v.set(0, -this.l2, 0).applyQuaternion(o.rot); o.ankle.add(v); o.rot.multiply(q.setFromAxisAngle(X, ankle * DEG)); }
  private swing(o: LegState, k: Strike): void { this.joint(o.ankle, 'RightUpLeg'); o.rot.copy(this.W).multiply(q.setFromAxisAngle(Z, -k.ho * DEG)).multiply(q.setFromAxisAngle(X, -k.hf * DEG)).multiply(q.setFromAxisAngle(Y, -k.hr * DEG)); this.chain(o, k.kn, k.an); }

  /** posture of a right-footed strike, mirrored for the left foot */
  solve(o: Pose, g: StrikeGoals): void {
    const { k, k0, st, kick, at0, stand, hip, err, legs } = this, f = g.foot, u = g.u; sampleStrike(k, g.id, u); sampleStrike(k0, g.id, 0);
    // how far the written swing misses the ball at the touch
    this.pelvis(k0); this.swing(at0, k0); const [boot, ball] = MEET[g.id], d = g.dir * f, s = Math.sin(d), c = Math.cos(d); v.set(...boot).applyQuaternion(at0.rot); err.set(g.ball.x * f - c * ball[0] - s * ball[2] - v.x, g.ball.y + ball[1] - v.y, g.ball.z + s * ball[0] - c * ball[2] - v.z).sub(at0.ankle).clampLength(0, 0.5);
    const w = g.reach * (u < 0 ? smooth((u + 0.17) / 0.14) : 1 - smooth((u - 0.03) / 0.12)), pw = g.plantWeight;
    this.pelvis(k); this.swing(kick, k); this.joint(stand.ankle, 'LeftUpLeg'); const hx = stand.ankle.x, hy = stand.ankle.y, hz = stand.ankle.z; stand.rot.setFromAxisAngle(Y, k.t * 0.4 * DEG).multiply(q.setFromAxisAngle(Z, 0.04)).multiply(q.setFromAxisAngle(X, -k.sf * DEG)); this.chain(stand, k.sk, k.sh);
    // standing foot: the heel comes down, later it lifts and the foot rolls over its ball
    const a = k.sh * DEG, turn = g.plantTurn * f, lift = a > 0 ? 0.13 * Math.sin(a) : -0.04 * Math.sin(a), roll = a > 0 ? 0.13 * (1 - Math.cos(a)) : 0, px = g.plant.x * f + Math.sin(turn) * roll, py = g.plant.y + lift, pz = g.plant.z + Math.cos(turn) * roll;
    // the hips sink as far as the standing leg needs to reach its spot
    let dy = 0; if (pw > 0) { const far = (this.l1 + this.l2) * 0.988, h = Math.min(far * 0.75, Math.hypot(px - hx, pz - hz)), max = py + Math.sqrt(far * far - h * h); dy = clamp(max - hy, -0.12, 0) * pw; }
    const low = Math.min(sole(kick.ankle, kick.rot), sole(stand.ankle, stand.rot)) + dy, down = (u < 0 ? 1 - smooth((u + 0.27) / 0.14) : smooth((u - 0.26) / 0.16)) * (1 - pw); dy += low < 0 ? -low * (1 - pw) : -low * down;
    hip.y += dy; kick.ankle.y += dy; stand.ankle.y += dy; kick.ankle.addScaledVector(err, w); const deep = sole(kick.ankle, kick.rot); if (deep < 0) kick.ankle.y -= deep;
    if (pw > 0) { stand.ankle.lerp(v.set(px, py, pz), pw); const y = turn * 0.7; stand.bend.lerp(v.set(Math.sin(y), 0.05, Math.cos(y)), pw); stand.rot.slerp(q.setFromAxisAngle(Y, turn), pw * (a === 0 ? 1 : 0)); if (a !== 0) stand.rot.slerp(TURN.setFromAxisAngle(Y, turn).multiply(q.setFromAxisAngle(X, a)), pw); }
    // the rest feet point a little inwards
    legs.r.to.copy(kick.ankle); legs.r.bend.copy(kick.bend); legs.r.rot.copy(kick.rot).multiply(q.setFromAxisAngle(Y, -0.2)); legs.r.toe = 0.08; legs.l.to.copy(stand.ankle); legs.l.bend.copy(stand.bend); legs.l.rot.copy(stand.rot).multiply(q.setFromAxisAngle(Y, 0.2)); legs.l.toe = a > 0 ? -a * 0.8 * Math.max(pw, down) : 0;
    st.x = hip.x - this.rig.rest[0]!.x; st.y = hip.y - this.rig.rest[0]!.y; st.z = 0; st.p = k.p * DEG; st.t = k.t * DEG; st.r = k.r * DEG; st.sp = k.sp * DEG; st.st = k.st * DEG; st.sr = k.sr * DEG; st.np = k.np * DEG; st.nt = -(k.t + k.st) * 0.5 * DEG; st.nr = -(k.r + k.sr) * 0.6 * DEG;
    st.Lx = k.Ax; st.Ly = k.Ay; st.Lz = k.Az; st.Rx = k.Bx; st.Ry = k.By; st.Rz = k.Bz; st.e = 0.1; st.f = lerp(0.45, 0.2, smooth((u + 0.3) / 0.2)); st.jaw = k.jaw; this.solver.solve(o, st, null, undefined, legs); if (f < 0) this.mirror(o);
  }
  private readonly tmp: Quaternion[] = [];
  private mirror(o: Pose): void { const t = this.tmp; for (const [a, b] of this.mates) { const p = o.q[b]!; (t[a] ??= new Quaternion()).set(p.x, -p.y, -p.z, p.w); } o.q.forEach((p, i) => p.copy(t[i]!)); o.hip.x = -o.hip.x; }
}
const TURN = new Quaternion();
