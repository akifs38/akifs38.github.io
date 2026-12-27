import { BALL, DT, G } from '../constants.ts';
import { approach, clamp, copy3, lerp, type Packer, set3, smooth, type V3, v3 } from '../math.ts';
import { type Ball, type Capsule, type Goal, Part } from '../physics/PhysicsEngine.ts';

export interface KeeperSkill { /** seconds before a shot is acted on */ reaction: number; /** arm reach from the shoulder, m */ reach: number; /** 0-1, how close to the ideal spot */ positioning: number; /** sideways launch speed, m/s */ dive: number; /** 0-1 */ handling: number; /** how much of the ball's bend is read, 0-1 */ reading: number }
export const LEVELS = ['beginner', 'intermediate', 'advanced', 'professional'] as const;
export type Level = typeof LEVELS[number];
export const KEEPER_SKILL: Record<Level, KeeperSkill> = {
  beginner: { reaction: 0.36, reach: 0.64, positioning: 0.45, dive: 3.7, handling: 0.45, reading: 0.15 },
  intermediate: { reaction: 0.28, reach: 0.68, positioning: 0.65, dive: 4.3, handling: 0.6, reading: 0.4 },
  advanced: { reaction: 0.22, reach: 0.71, positioning: 0.82, dive: 4.8, handling: 0.75, reading: 0.65 },
  professional: { reaction: 0.17, reach: 0.74, positioning: 0.94, dive: 5.3, handling: 0.87, reading: 0.85 },
};
/** a person plays with the body of an advanced goalkeeper; reactions are their own */
export const HUMAN_KEEPER: KeeperSkill = { reaction: 0, reach: 0.73, positioning: 1, dive: 5.1, handling: 0.75, reading: 0 };

export const Mode = { Set: 0, Push: 1, Air: 2, Ground: 3, Recover: 4, Hold: 5 } as const;
const HIP = 0.96, SHOULDER = 0.5, STAND_REACH = 2.2;

/**
 * The goalkeeper's body. It shuffles, pushes off, flies on a ballistic path, lands and gets up; the arms chase a target
 * within reach. Saves are nothing but the ball hitting these limbs in the physics engine.
 */
export class Keeper {
  /** feet on the ground */ x = 0; z = 0; vx = 0; vz = 0;
  /** pelvis */ c = v3(0, HIP, 0); cv = v3();
  /** lean of the trunk in the plane of the goal, + towards +x */ tilt = 0; tiltTo = 0;
  mode: number = Mode.Set; t = 0; wait = 0;
  hl = v3(); hr = v3(); /** where the hands want to go */ aim = v3(0, 1, 0); private from = v3();
  facing = 0; private need = 0; private vy = 0;
  readonly bodies: Capsule[];

  constructor(public goal: Goal, public skill: KeeperSkill, public owner = 100) {
    const cap = (r: number, part: number, e: number): Capsule => ({ a: v3(), b: v3(), r, v: v3(), owner, part, e });
    this.bodies = [cap(0.17, Part.Torso, 0.3), cap(0.12, Part.Head, 0.45), cap(0.11, Part.Leg, 0.4), cap(0.06, Part.Arm, 0.3), cap(0.06, Part.Arm, 0.3), cap(0.115, Part.Hand, 0.22), cap(0.115, Part.Hand, 0.22)];
    this.reset(0);
  }

  reset(x: number, out = 0.45): void { this.x = x; this.z = this.goal.z + this.goal.dir * out; this.vx = this.vz = 0; this.mode = Mode.Set; this.t = 0; this.tilt = this.tiltTo = 0; set3(this.c, this.x, HIP, this.z); set3(this.cv, 0, 0, 0); this.facing = this.goal.dir > 0 ? 0 : Math.PI; set3(this.aim, x, 1.05, this.z + this.goal.dir * 0.4); this.hands(1); this.colliders(); }
  get busy(): boolean { return this.mode !== Mode.Set; }

  /** ux, uz: wanted velocity share, −1 … 1 */
  move(ux: number, uz: number, fast = false): void { if (this.mode !== Mode.Set) return; const s = fast ? 5.2 : 3.1, a = (fast ? 11 : 13) * DT; this.vx = approach(this.vx, ux * s, a); this.vz = approach(this.vz, uz * s, a); }

  /** Goes for a point in the plane it stands in. Small distances are a step and a reach, large ones a dive. */
  dive(tx: number, ty: number): boolean {
    if (this.mode !== Mode.Set) return false;
    set3(this.aim, tx, clamp(ty, 0.12, 2.75), this.z + this.goal.dir * 0.12); copy3(this.from, this.c); this.mode = Mode.Push; this.t = 0;
    const d = tx - this.x, far = Math.abs(d), low = clamp((1.0 - ty) / 0.8, 0, 1), standing = ty > 0.5 && Math.hypot(d, Math.max(0, ty - 1.46)) < this.skill.reach + 0.12 || far < 0.3;
    // final lean: flat for low balls, about 45° for the top corners
    this.tiltTo = standing ? clamp(d * 0.35, -0.35, 0.35) : Math.sign(d) * clamp(0.35 + far * 0.42 + low * 0.45, 0.4, 1.62);
    this.need = standing ? 0 : 1; const u = SHOULDER + this.skill.reach, cx = tx - Math.sin(this.tiltTo) * u, cy = Math.max(0.24, this.aim.y - Math.cos(this.tiltTo) * u), dx = cx - this.x;
    const time = Math.max(0.16, Math.abs(dx) / this.skill.dive);
    this.cv.x = standing ? clamp(d * 1.6, -1.2, 1.2) : clamp(dx / time, -this.skill.dive, this.skill.dive);
    this.vy = standing ? (ty > STAND_REACH ? clamp(Math.sqrt(2 * G * Math.min(0.5, ty - STAND_REACH + 0.06)), 0, 3.1) : ty < 0.6 ? -1.6 : 0) : clamp((cy - HIP) / time + G * time / 2, -1.2, 3.3);
    this.wait = standing ? 0.05 : 0.13; return true;
  }

  /** late correction with the arms only */
  reach(x: number, y: number, z: number): void { const k = 0.35; this.aim.x = lerp(this.aim.x, x, k); this.aim.y = lerp(this.aim.y, Math.max(0.1, y), k); this.aim.z = lerp(this.aim.z, z, k); }
  hold(): void { this.mode = this.mode === Mode.Set || this.need === 0 ? Mode.Hold : this.mode; }

  step(ball: Ball | null): void {
    this.t += DT; const { c, cv } = this;
    if (this.mode === Mode.Set || this.mode === Mode.Hold) {
      if (this.mode === Mode.Hold) { this.vx = approach(this.vx, 0, 10 * DT); this.vz = approach(this.vz, 0, 10 * DT); }
      this.x += this.vx * DT; this.z += this.vz * DT; const crouch = this.mode === Mode.Hold ? 0 : 0.1; c.x = this.x; c.z = this.z; c.y = approach(c.y, HIP - crouch, 1.6 * DT); this.tilt = approach(this.tilt, clamp(this.vx * 0.03, -0.12, 0.12), 2 * DT);
    } else if (this.mode === Mode.Push) {
      // loading the near leg: the hips drop and start sideways
      const k = smooth(this.t / this.wait); c.x += cv.x * k * DT; c.y = lerp(this.from.y, HIP - 0.16, k); this.tilt = approach(this.tilt, this.tiltTo * 0.3, 3.5 * DT);
      if (this.t >= this.wait) { this.mode = Mode.Air; this.t = 0; cv.y = this.vy; cv.z = this.vz * 0.3; }
    } else if (this.mode === Mode.Air) {
      cv.y -= G * DT; c.x += cv.x * DT; c.y += cv.y * DT; c.z += cv.z * DT; this.tilt = approach(this.tilt, this.tiltTo, 5.2 * DT);
      const floor = this.need ? Math.max(0.17, 0.92 * Math.abs(Math.cos(this.tilt)) * 0.95) : HIP - 0.42;
      if (c.y < floor) { c.y = floor; if (cv.y < 0) { cv.y = 0; this.mode = Mode.Ground; this.t = 0; } }
    } else if (this.mode === Mode.Ground) {
      cv.x *= 1 - 7 * DT; cv.z *= 1 - 7 * DT; c.x += cv.x * DT; c.z += cv.z * DT; this.tilt = approach(this.tilt, this.need ? Math.sign(this.tiltTo) * 1.55 : 0, 3.2 * DT); c.y = this.need ? Math.max(0.17, 0.87 * Math.abs(Math.cos(this.tilt))) : approach(c.y, HIP, 1.8 * DT);
      if (this.t > (this.need ? 0.55 : 0.22)) { this.mode = Mode.Recover; this.t = 0; copy3(this.from, c); }
    } else if (this.mode === Mode.Recover) {
      const T = this.need ? 0.75 : 0.15, k = smooth(this.t / T); c.y = lerp(this.from.y, HIP, k); this.tilt *= 1 - 5 * DT; if (this.t > T) { this.mode = Mode.Set; this.x = c.x; this.z = c.z; this.vx = this.vz = 0; this.tilt = 0; }
    }
    if (this.mode !== Mode.Set && this.mode !== Mode.Hold) { this.x = c.x; this.z = c.z; }
    if (this.mode === Mode.Set) { const f = this.goal.dir; set3(this.aim, this.x, 1.0, this.z + 0.42 * f); if (ball) { const d = Math.hypot(ball.p.x - this.x, ball.p.z - this.z); this.facing = Math.atan2(ball.p.x - this.x, ball.p.z - this.z); if (d < 1.6 && ball.p.y < 2.6) set3(this.aim, ball.p.x, ball.p.y, ball.p.z); } }
    if (this.mode === Mode.Hold) set3(this.aim, this.x + Math.sin(this.facing) * 0.34, 1.18, this.z + Math.cos(this.facing) * 0.34);
    if (this.mode === Mode.Recover && !this.need) set3(this.aim, this.x, 1, this.z + 0.4 * this.goal.dir);
    this.hands(this.mode === Mode.Set || this.mode === Mode.Recover ? 6 * DT : 11 * DT); this.colliders();
  }

  /** both hands run to the aim, 22 cm apart, never further from the shoulders than the arms allow */
  private hands(max: number): void {
    const s = Math.sin(this.tilt), k = Math.cos(this.tilt), sx = this.c.x + s * SHOULDER, sy = this.c.y + k * SHOULDER, sz = this.c.z, r = this.skill.reach, air = this.mode === Mode.Air || this.mode === Mode.Push || this.mode === Mode.Ground;
    let ax = this.aim.x - sx, ay = this.aim.y - sy, az = this.aim.z - sz; const d = Math.hypot(ax, ay, az) || 1; if (d > r) { ax *= r / d; ay *= r / d; az *= r / d; }
    // hands sit side by side across the direction of the reach
    const n = Math.hypot(ax, ay) || 1, w = this.mode === Mode.Hold ? 0.13 : air ? 0.11 : 0.2, px = air ? -ay / n : 1, py = air ? ax / n : 0;
    this.go(this.hl, sx + ax + px * w, sy + ay + py * w, sz + az, max); this.go(this.hr, sx + ax - px * w, sy + ay - py * w, sz + az, max);
  }
  private go(h: V3, x: number, y: number, z: number, max: number): void { y = Math.max(0.09, y); const dx = x - h.x, dy = y - h.y, dz = z - h.z, d = Math.hypot(dx, dy, dz), k = d > max ? max / d : 1; h.x += dx * k; h.y += dy * k; h.z += dz * k; }

  private colliders(): void {
    const { c, hl, hr } = this, s = Math.sin(this.tilt), k = Math.cos(this.tilt), [torso, headC, leg, al, ar, L, Rr] = this.bodies as [Capsule, Capsule, Capsule, Capsule, Capsule, Capsule, Capsule], sx = c.x + s * SHOULDER, sy = c.y + k * SHOULDER;
    set3(torso.a, c.x, c.y, c.z); set3(torso.b, sx, sy, c.z); set3(headC.a, c.x + s * 0.72, c.y + k * 0.72, c.z); copy3(headC.b, headC.a); const foot = Math.max(0.1, c.y - k * 0.86); set3(leg.a, c.x, c.y, c.z); set3(leg.b, c.x - s * 0.86, foot, c.z);
    set3(al.a, sx, sy, c.z); copy3(al.b, hl); set3(ar.a, sx, sy, c.z); copy3(ar.b, hr); copy3(L.a, hl); copy3(L.b, hl); copy3(Rr.a, hr); copy3(Rr.b, hr);
    for (const q of this.bodies) set3(q.v, this.mode === Mode.Set ? this.vx : this.cv.x, this.cv.y * 0.5, 0);
  }
  /** middle of the gloves */
  grip(o: V3): V3 { return set3(o, (this.hl.x + this.hr.x) / 2, (this.hl.y + this.hr.y) / 2, (this.hl.z + this.hr.z) / 2 + this.goal.dir * BALL.r * 0.6); }

  pack(k: Packer): void { this.x = k.n(this.x); this.z = k.n(this.z); this.vx = k.n(this.vx); this.vz = k.n(this.vz); k.v(this.c); k.v(this.cv); this.tilt = k.n(this.tilt); this.tiltTo = k.n(this.tiltTo); this.mode = k.n(this.mode); this.t = k.n(this.t); this.wait = k.n(this.wait); k.v(this.hl); k.v(this.hr); k.v(this.aim); k.v(this.from); this.facing = k.n(this.facing); this.need = k.n(this.need); this.vy = k.n(this.vy); if (!k.writing) this.colliders(); }
}
