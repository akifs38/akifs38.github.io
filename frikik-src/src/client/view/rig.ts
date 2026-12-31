import { Matrix4, Quaternion, Vector3 } from 'three';

/** Bone order of the model; parents always come first. */
export interface Rig { names: string[]; parent: number[]; /** joint positions in the rest pose, model space */ rest: Vector3[]; local: Vector3[]; index: Record<string, number> }
/** Local rotations of all bones plus the position of the hips. */
export class Pose { q: Quaternion[]; hip = new Vector3(); jaw = 0; constructor(n: number) { this.q = Array.from({ length: n }, () => new Quaternion()); }
  copy(p: Pose): this { p.q.forEach((q, i) => this.q[i]!.copy(q)); this.hip.copy(p.hip); this.jaw = p.jaw; return this; }
  mix(p: Pose, w: number, only?: readonly number[]): this { if (w <= 0) return this; if (only) for (const i of only) this.q[i]!.slerp(p.q[i]!, w); else { for (let i = 0; i < this.q.length; i++) this.q[i]!.slerp(p.q[i]!, w); this.hip.lerp(p.hip, w); this.jaw += (p.jaw - this.jaw) * w; } return this; } }

interface ClipMeta { dur: number; loop: boolean; travel: number[]; frames: number; at: number }
export interface Moves { bones: string[]; clips: Record<string, ClipMeta> }
/** Motion-capture clip with 16-bit keys. */
export class Clip {
  private map: number[]; private lift = 0; readonly dur: number; readonly length: number;
  constructor(private readonly rig: Rig, private readonly m: ClipMeta, bones: string[], private readonly d: Int16Array) { this.dur = m.dur; this.length = Math.hypot(m.travel[0]!, m.travel[2]!) * m.dur; this.map = bones.map(b => rig.index[b]!); const p = new Pose(rig.names.length); let low = 9; for (let f = 0; f < m.frames; f += 2) { this.sample(p, f / (m.frames - 1) * m.dur); low = Math.min(low, lowest(rig, p)); } this.lift = -low; }
  sample(o: Pose, t: number): void {
    const { m, d, map } = this, n = map.length, f = (m.loop ? ((t / m.dur) % 1 + 1) % 1 : Math.min(1, Math.max(0, t / m.dur))) * (m.frames - 1), i = Math.min(m.frames - 2, Math.floor(f)), k = f - i, a = m.at + i * n * 4, b = a + n * 4, h = m.at + m.frames * n * 4 + i * 3, r = this.rig.rest[0]!, H = r.y / 1e4;
    for (let j = 0; j < n; j++) { const x = a + j * 4, y = b + j * 4; o.q[map[j]!]!.set(d[x]! + (d[y]! - d[x]!) * k, d[x + 1]! + (d[y + 1]! - d[x + 1]!) * k, d[x + 2]! + (d[y + 2]! - d[x + 2]!) * k, d[x + 3]! + (d[y + 3]! - d[x + 3]!) * k).normalize(); }
    o.hip.set(r.x + (d[h]! + (d[h + 3]! - d[h]!) * k) * H, (d[h + 1]! + (d[h + 4]! - d[h + 1]!) * k) * H + this.lift, r.z + (d[h + 2]! + (d[h + 5]! - d[h + 2]!) * k) * H); o.jaw = 0;
  }
}
const WP: Vector3[] = [], WQ: Quaternion[] = [];
/** forward kinematics into shared scratch arrays */
export function forward(rig: Rig, p: Pose): { pos: Vector3[]; rot: Quaternion[] } { for (let i = 0; i < rig.names.length; i++) { const w = WP[i] ??= new Vector3(), q = WQ[i] ??= new Quaternion(), a = rig.parent[i]!; if (a < 0) { w.copy(p.hip); q.copy(p.q[i]!); } else { w.copy(rig.local[i]!).applyQuaternion(WQ[a]!).add(WP[a]!); q.copy(WQ[a]!).multiply(p.q[i]!); } } return { pos: WP, rot: WQ }; }
/** height of the lowest sole: ankles stand 9 cm, toe joints 2 cm above the ground */
export function lowest(rig: Rig, p: Pose): number { const { pos } = forward(rig, p); let l = 9; for (const s of ['Left', 'Right']) l = Math.min(l, pos[rig.index[`${s}Foot`]!]!.y - rig.rest[rig.index[`${s}Foot`]!]!.y, pos[rig.index[`${s}Toe`]!]!.y - rig.rest[rig.index[`${s}Toe`]!]!.y); return l; }

/** A posture written as goals: where hips, feet and hands are and how the trunk bends. Limbs are solved with two-bone IK. */
export interface Stance {
  /** hip offset from standing */ x: number; y: number; z: number; /** hip rotation: forward pitch, turn, lean to the left */ p: number; t: number; r: number;
  /** trunk relative to the hips */ sp: number; st: number; sr: number; /** head relative to the trunk */ np: number; nt: number; nr: number;
  /** ankles in model space, foot pitch (+ toes down) and turn */ lx: number; ly: number; lz: number; lp: number; lt: number; rx: number; ry: number; rz: number; rp: number; rt: number;
  /** wrists relative to the shoulder in trunk space */ Lx: number; Ly: number; Lz: number; Rx: number; Ry: number; Rz: number;
  /** elbows: + out, − in */ e: number; /** fingers 0 open, 1 fist */ f: number; jaw: number;
}
export const STAND: Stance = { x: 0, y: -0.015, z: 0, p: 0, t: 0, r: 0, sp: 0.02, st: 0, sr: 0, np: 0, nt: 0, nr: 0, lx: 0.13, ly: 0, lz: 0, lp: 0, lt: 0.16, rx: -0.13, ry: 0, rz: 0, rp: 0, rt: -0.16, Lx: 0.1, Ly: -0.5, Lz: 0.06, Rx: -0.1, Ry: -0.5, Rz: 0.06, e: 0, f: 0.35, jaw: 0 };
export const stance = (o: Partial<Stance>, base: Stance = STAND): Stance => ({ ...base, ...o });
const KEYS = Object.keys(STAND) as (keyof Stance)[];
/** speed of one value at a key: that of the neighbours when it keeps going the same way, none where it turns round */
export const slope = (l: number, r: number, hl: number, hr: number): number => l * r <= 0 ? 0 : (hl + hr) * 3 / ((2 * hr + hl) / l + (hr + 2 * hl) / r);
/** Posture at time t of a list of keys. It runs through the keys without stopping at them and never overshoots (monotone cubic). */
export function sampleKeys(o: Stance, k: readonly (readonly [number, Stance])[], t: number): Stance {
  let i = 0; while (i < k.length - 2 && t >= k[i + 1]![0]) i++; const a = k[i]!, b = k[i + 1]; if (!b) return Object.assign(o, a[1]); const h = b[0] - a[0], u = Math.min(1, Math.max(0, (t - a[0]) / h)), z = k[i - 1], y = k[i + 2], hz = z ? a[0] - z[0] : 0, hy = y ? y[0] - b[0] : 0, u2 = u * u, u3 = u2 * u, ha = 2 * u3 - 3 * u2 + 1, hm = (u3 - 2 * u2 + u) * h, hb = 3 * u2 - 2 * u3, hn = (u3 - u2) * h;
  for (const n of KEYS) { const p = a[1][n], q = b[1][n], d = (q - p) / h, m = z ? slope((p - z[1][n]) / hz, d, hz, h) : d, e = y ? slope(d, (y[1][n] - q) / hy, h, hy) : 0; o[n] = ha * p + hm * m + hb * q + hn * e; } return o;
}

const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), qa = new Quaternion(), qb = new Quaternion(), qc = new Quaternion(), d1 = new Vector3(), d2 = new Vector3(), d3 = new Vector3(), mA = new Matrix4(), mB = new Matrix4(), goal = new Vector3(), pole = new Vector3(), from = new Vector3(), v = new Vector3();
export const euler = (o: Quaternion, p: number, t: number, r: number): Quaternion => o.setFromAxisAngle(Y, t).multiply(qa.setFromAxisAngle(X, p)).multiply(qa.setFromAxisAngle(Z, r));
/** rotation that carries one (direction, side) pair onto another */
function frame(o: Quaternion, dirA: Vector3, sideA: Vector3, dirB: Vector3, sideB: Vector3): void {
  d1.copy(dirA).normalize(); d2.copy(sideA).addScaledVector(d1, -sideA.dot(d1)).normalize(); d3.crossVectors(d1, d2); mA.makeBasis(d1, d2, d3); d1.copy(dirB).normalize(); d2.copy(sideB).addScaledVector(d1, -sideB.dot(d1)).normalize(); d3.crossVectors(d1, d2); mB.makeBasis(d1, d2, d3); o.setFromRotationMatrix(mB.multiply(mA.transpose()));
}

/** a leg given directly: ankle, direction the knee points to, rotation of the foot and bend of the toes */
export interface Leg { to: Vector3; bend: Vector3; rot: Quaternion; toe: number }
export class Solver {
  private readonly i: Record<string, number>; private W: Quaternion[] = []; private P: Vector3[] = []; private readonly curl: Vector3[];
  constructor(private readonly rig: Rig) { this.i = rig.index; for (let k = 0; k < rig.names.length; k++) { this.W.push(new Quaternion()); this.P.push(new Vector3()); }
    // fingers bend towards the palm, which faces the thigh in the rest pose
    this.curl = ['Left', 'Right'].map((S, k) => new Vector3().copy(rig.local[rig.index[`${S}Fingers`]!]!).normalize().cross(new Vector3(k ? 0.8 : -0.8, -0.55, 0)).normalize()); }
  private put(o: Pose, n: string, w: Quaternion): void { const i = this.i[n]!, a = this.rig.parent[i]!; this.W[i]!.copy(w); if (a >= 0) { o.q[i]!.copy(qb.copy(this.W[a]!).invert().multiply(w)); this.P[i]!.copy(this.rig.local[i]!).applyQuaternion(this.W[a]!).add(this.P[a]!); } else { o.q[i]!.copy(w); this.P[i]!.copy(o.hip); } }
  private follow(o: Pose, n: string): void { const i = this.i[n]!, a = this.rig.parent[i]!; this.put(o, n, qc.copy(this.W[a]!).multiply(o.q[i]!)); }

  /** root of the chain a → b → c is already placed; writes the rotations of a and b so that c reaches the goal */
  limb(o: Pose, a: string, b: string, c: string, to: Vector3, bend: Vector3, restBend: Vector3): void {
    const { rig, i } = this, A = i[a]!, B = i[b]!, C = i[c]!, pa = rig.parent[A]!; this.P[A]!.copy(rig.local[A]!).applyQuaternion(this.W[pa]!).add(this.P[pa]!); from.copy(this.P[A]!); const l1 = rig.local[B]!.length(), l2 = rig.local[C]!.length();
    v.copy(to).sub(from); const d = Math.min(Math.max(v.length(), Math.abs(l1 - l2) + 0.02), (l1 + l2) * 0.997); v.normalize(); const ca = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    const side = pole.copy(bend).addScaledVector(v, -bend.dot(v)).normalize(), u = new Vector3().copy(v).multiplyScalar(ca).addScaledVector(side, sa), mid = new Vector3().copy(from).addScaledVector(u, l1), low = new Vector3().copy(from).addScaledVector(v, d).sub(mid), q = new Quaternion(), s2 = side.clone();
    frame(q, rig.local[B]!, restBend, u, s2); this.put(o, a, q); frame(q, rig.local[C]!, restBend, low, s2); this.put(o, b, q);
  }

  /** hands may be given in model space instead of the stance's own goals */
  solve(o: Pose, s: Stance, hands?: { l: Vector3; r: Vector3 } | null, feet?: { l?: Vector3 | null; r?: Vector3 | null }, legs?: { l: Leg; r: Leg }): void {
    const { rig, i } = this, r0 = rig.rest[0]!; o.hip.set(r0.x + s.x, r0.y + s.y, r0.z + s.z); o.jaw = s.jaw; const w = new Quaternion(); euler(w, s.p, s.t, s.r); this.put(o, 'Hips', w);
    for (const [n, k] of [['Spine', 0.3], ['Spine1', 0.35], ['Spine2', 0.35]] as const) { euler(o.q[i[n]!]!, s.sp * k, s.st * k, s.sr * k); this.follow(o, n); }
    for (const n of ['Neck', 'Head']) { euler(o.q[i[n]!]!, s.np * 0.5, s.nt * 0.5, s.nr * 0.5); this.follow(o, n); }
    const chest = this.W[i.Spine2!]!;
    for (const [S, sg] of [['Left', 1], ['Right', -1]] as const) {
      const L = S === 'Left', H = hands ? (L ? hands.l : hands.r) : null, gx = L ? s.Lx : s.Rx, gy = L ? s.Ly : s.Ry, gz = L ? s.Lz : s.Rz;
      // the shoulder girdle follows a raised or reaching arm
      const sh = i[`${S}Shoulder`]!; o.q[sh]!.identity(); this.follow(o, `${S}Shoulder`); if (H) goal.copy(H); else goal.set(gx, gy, gz).applyQuaternion(chest).add(v.copy(rig.local[i[`${S}Arm`]!]!).applyQuaternion(this.W[sh]!).add(this.P[sh]!));
      const up = v.copy(goal).sub(this.P[sh]!).applyQuaternion(qb.copy(chest).invert()).normalize(); euler(o.q[sh]!, 0, -sg * Math.max(0, up.z) * 0.18, sg * Math.max(0, up.y + 0.1) * 0.42); this.follow(o, `${S}Shoulder`);
      pole.set(sg * (0.55 + s.e), -0.55, -0.75).applyQuaternion(chest); if (up.y > 0.4) pole.set(sg * (1 + s.e), 0.1, -0.5).applyQuaternion(chest); this.limb(o, `${S}Arm`, `${S}ForeArm`, `${S}Hand`, goal.clone(), pole.clone(), REST_ELBOW);
      const lower = this.W[i[`${S}ForeArm`]!]!; this.put(o, `${S}Hand`, qc.copy(lower)); o.q[i[`${S}Fingers`]!]!.setFromAxisAngle(this.curl[L ? 0 : 1]!, s.f * 1.35);
      if (legs) { const g = L ? legs.l : legs.r; this.limb(o, `${S}UpLeg`, `${S}Leg`, `${S}Foot`, g.to, g.bend, Z); this.put(o, `${S}Foot`, g.rot); o.q[i[`${S}Toe`]!]!.setFromAxisAngle(X, g.toe); continue; }
      const F = feet?.[L ? 'l' : 'r'], ft = rig.rest[i[`${S}Foot`]!]!, fx = L ? s.lx : s.rx, fy = L ? s.ly : s.ry, fz = L ? s.lz : s.rz, fp = L ? s.lp : s.rp, ftn = L ? s.lt : s.rt; if (F) goal.copy(F); else goal.set(fx, ft.y + fy, ft.z + fz);
      pole.set(Math.sin(ftn * 0.8 + s.t * 0.5), 0.1, Math.cos(ftn * 0.8 + s.t * 0.5)); const hipw = this.W[0]!; if (Math.abs(s.p) + Math.abs(s.r) > 0.5) pole.set(sg * 0.12, 0, 1).applyQuaternion(hipw); this.limb(o, `${S}UpLeg`, `${S}Leg`, `${S}Foot`, goal.clone(), pole.clone(), Z);
      // sole follows the shin a little when it is off the ground
      const free = Math.min(1, Math.max(0, (goal.y - ft.y) * 3)); euler(w, fp, ftn, 0); w.slerp(qc.copy(this.W[i[`${S}Leg`]!]!).multiply(qa.setFromAxisAngle(X, fp + 0.35)), free); this.put(o, `${S}Foot`, w); o.q[i[`${S}Toe`]!]!.setFromAxisAngle(X, free > 0.05 ? 0.1 : Math.min(0, -fp) * 0.9);
    }
  }
}
const REST_ELBOW = new Vector3(0, 0, -1);
