import { DT, G } from '../constants.ts';
import { approach, clamp, type Packer, turnTo, wrapAngle } from '../math.ts';

/** What a player wants this tick. Buttons are levels, not edges; the controllers find the edges themselves. */
export interface PlayerInput { /** wanted direction, length 0-1 */ mx: number; mz: number; sprint: boolean; /** close control: slower, ball kept tight */ control: boolean; /** aim point on the pitch, NaN when unused */ ax: number; az: number }
export const Act = { None: 0, Kick: 1, Pass: 2, Tackle: 3, Slide: 4, Stumble: 5, Header: 6, Celebrate: 7, Rise: 8 } as const;
/** duration of an action and the moment the foot meets the ball */
export const ACT_TIME: Record<number, number> = { 1: 0.52, 2: 0.36, 3: 0.42, 4: 0.75, 5: 0.7, 6: 0.55, 7: 3, 8: 0.45 };
export const ACT_HIT: Record<number, number> = { 1: 0.17, 2: 0.11, 3: 0.12, 4: 0.08, 6: 0.2 };
export const WALK = 1.7, RUN = 5.4, SPRINT = 7.6;

/** A running person: limited acceleration, wider turns at speed, no change of direction without shedding momentum. */
export class PlayerController {
  x = 0; z = 0; y = 0; vx = 0; vz = 0; vy = 0; /** body heading, 0 looks along +z */ face = 0;
  act: number = Act.None; at = 0; stamina = 1; /** metres run, drives the stride */ stride = 0; /** seconds until he may touch the ball again */ cool = 0;
  /** share of the normal top speed */ pace = 1;
  constructor(public id: number, public team: number) { }
  place(x: number, z: number, face: number): void { this.x = x; this.z = z; this.y = this.vx = this.vz = this.vy = 0; this.face = face; this.act = 0; this.at = 0; this.cool = 0; }
  get speed(): number { return Math.hypot(this.vx, this.vz); }
  get free(): boolean { return this.act === Act.None; }
  get down(): boolean { return this.act === Act.Slide || this.act === Act.Stumble || this.act === Act.Rise; }
  start(a: number): void { this.act = a; this.at = 0; }
  jump(): void { if (this.y === 0 && this.free) this.vy = 3.0; }

  step(i: PlayerInput, hasBall: boolean): void {
    this.cool = Math.max(0, this.cool - DT); if (this.act) { this.at += DT; if (this.at >= ACT_TIME[this.act]!) { this.act = this.act === Act.Slide ? Act.Rise : Act.None; this.at = 0; } }
    let m = Math.hypot(i.mx, i.mz); const mx = m > 0.05 ? i.mx / m : 0, mz = m > 0.05 ? i.mz / m : 0; m = clamp(m, 0, 1); if (m < 0.05) m = 0;
    const sprint = i.sprint && m > 0.6 && this.stamina > 0.05 && !i.control; this.stamina = clamp(this.stamina + (sprint ? -0.085 : 0.05) * DT, 0, 1);
    let top = (i.control ? 3.2 : m < 0.45 ? WALK + (RUN - WALK) * m / 0.45 * 0.5 : RUN) * (m < 0.45 && i.control ? 0.6 : 1); if (sprint) top = SPRINT * (0.86 + 0.14 * this.stamina); if (hasBall) top *= 0.9; top *= this.pace;
    const locked = this.act !== Act.None, sp = this.speed;
    if (this.act === Act.Slide) { const d = Math.max(0, sp - 7.5 * DT); if (sp > 0) { this.vx *= d / sp; this.vz *= d / sp; } }
    else if (this.act === Act.Stumble || this.act === Act.Rise || this.act === Act.Celebrate) { this.vx = approach(this.vx, 0, 7 * DT); this.vz = approach(this.vz, 0, 7 * DT); }
    else {
      if (locked) top *= this.act === Act.Tackle ? 0.75 : 0.5; if (this.y > 0) top = 0;
      const want = m ? top : 0;
      // heading: the faster he runs the wider the arc
      if (m) { const to = Math.atan2(mx, mz), off = Math.abs(wrapAngle(to - this.face)); this.face = turnTo(this.face, to, (sp < 1.2 ? 11 : clamp(24 / sp, 3.4, 9) * (off > 2.2 ? 0.8 : 1)) * DT); }
      if (this.y === 0) {
        const fx = Math.sin(this.face), fz = Math.cos(this.face), align = m ? clamp(fx * mx + fz * mz, 0.1, 1) : 0, f = this.vx * fx + this.vz * fz, s = this.vx * fz - this.vz * fx;
        // forward: strong push at low speed, weak near top speed; braking is stronger; sideways grip bends the path
        const goal = want * align, acc = goal > f ? Math.max(1.6, 9.2 * (1 - f / (SPRINT * 1.12))) : m ? 8.5 : 9.5, nf = approach(f, goal, acc * DT), ns = approach(s, 0, 13 * DT); this.vx = fx * nf + fz * ns; this.vz = fz * nf - fx * ns;
      }
    }
    if (this.vy || this.y) { this.vy -= G * DT; this.y += this.vy * DT; if (this.y <= 0) { this.y = 0; this.vy = 0; } }
    this.x += this.vx * DT; this.z += this.vz * DT; this.stride += this.speed * DT;
  }
  pack(k: Packer): void { this.x = k.n(this.x); this.z = k.n(this.z); this.y = k.n(this.y); this.vx = k.n(this.vx); this.vz = k.n(this.vz); this.vy = k.n(this.vy); this.face = k.n(this.face); this.act = k.n(this.act); this.at = k.n(this.at); this.stamina = k.n(this.stamina); this.stride = k.n(this.stride); this.cool = k.n(this.cool); }
}
