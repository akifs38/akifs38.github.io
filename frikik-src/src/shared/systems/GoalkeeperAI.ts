import { DT, G } from '../constants.ts';
import { clamp, lerp, type Packer, packInt, ramp, Rng, set3, v3 } from '../math.ts';
import type { Ball } from '../physics/PhysicsEngine.ts';
import { type Keeper, Mode } from './Keeper.ts';

/**
 * Decides for a goalkeeper. It only sees the ball a moment late and with an error, assumes a plain flight with gravity and drag,
 * and reads the bend it has already watched to the extent of its skill. It never looks at the real future path.
 */
export class GoalkeeperAI {
  private rng: Rng; private since = -1; private seen = v3(); private sv = v3(); private bend = 0; private px = 0; private py = 0; private pt = 9; private errX = 0; private errY = 0; private look = 0; private guess = 0; private spot = 0; private extra = 0;
  constructor(private k: Keeper, private readonly seed: number) { this.rng = new Rng(seed); }

  /** new situation: choose the starting spot. cover: x of the goal area that the wall already hides, or null */
  ready(ball: Ball, cover: number | null): void { /* the same start every time: a replay must not depend on how long the player aimed */ this.rng = new Rng(this.seed);
    const { goal, skill } = this.k, z = (ball.p.z - goal.z) * goal.dir, half = goal.size.w / 2; this.since = -1; this.pt = 9; this.guess = 0; this.extra = 0;
    // middle of the angle the shooter sees, shifted to the side the wall leaves open
    const mid = ball.p.x * clamp(0.9 / Math.max(z, 1), 0, 0.3), shift = cover === null ? 0 : -Math.sign(cover) * 0.55, off = this.rng.gauss((1 - skill.positioning) * 0.9);
    this.spot = clamp(mid + shift + off, -half + 0.7, half - 0.7);
  }
  get startX(): number { return this.spot; }
  /** the shot is hidden behind bodies for a moment */
  screened(seconds: number): void { this.extra = seconds; }
  /** the keeper reads the shooter's hips: + right of the goal, − left, 0 waits */
  anticipate(side: number): void { this.guess = side; }

  shot(ball: Ball): void { const s = this.k.skill; this.since = 0; this.look = 0; set3(this.seen, ball.p.x, ball.p.y, ball.p.z); set3(this.sv, ball.v.x, ball.v.y, ball.v.z); this.bend = 0; const e = 1.15 - s.positioning; this.errX = this.rng.gauss(0.55 * e); this.errY = this.rng.gauss(0.35 * e); this.extra += this.rng.range(-0.02, 0.05); }

  step(ball: Ball, live: boolean): void {
    const k = this.k, s = k.skill;
    if (this.since < 0 || !live) { if (k.mode === Mode.Set) { const d = this.spot - k.x; k.move(clamp(d * 3, -0.7, 0.7), 0); } return; }
    this.since += DT; this.look += DT; const wait = s.reaction + this.extra;
    if (this.guess && this.since < wait) { if (k.mode === Mode.Set && this.since > wait * 0.35) k.dive(k.x + this.guess * 2.2, this.rng.range(0.4, 1.3)); return; }
    if (this.since < wait) return;
    // look again every 50 ms: velocity change between two looks is the bend it can see
    if (this.look >= 0.05) {
      const dt = this.look; this.look = 0; const ax = (ball.v.x - this.sv.x) / Math.max(dt, this.since > wait + 0.06 ? 0.05 : this.since); this.bend = lerp(this.bend, ax, 0.6); set3(this.seen, ball.p.x, ball.p.y, ball.p.z); set3(this.sv, ball.v.x, ball.v.y, ball.v.z);
      this.errX *= 0.8; this.errY *= 0.8; this.estimate();
    }
    this.pt -= DT;
    if (k.mode === Mode.Set) {
      if (this.pt > 3 || this.pt < -0.4) return; const half = k.goal.size.w / 2, d = this.px - k.x, far = Math.max(0, Math.abs(d) - s.reach * 0.9), need = 0.14 + Math.max(far / s.dive, Math.max(0, this.py - 2.0) / 3.2);
      const wide = Math.abs(this.px) > half + 0.45 || this.py > k.goal.size.h + 0.4;
      if (!wide && this.pt <= need + 0.05) k.dive(this.px, this.py); else k.move(clamp(d * 4, -1, 1) * (wide ? 0.4 : 1), 0);
    } else if (k.mode === Mode.Air || k.mode === Mode.Push) { const near = Math.abs(ball.p.z - k.z) < 3.5; k.reach(lerp(this.px, ball.p.x, near ? 0.3 * s.handling : 0), lerp(this.py, ball.p.y, near ? 0.3 * s.handling : 0), k.z + k.goal.dir * 0.12); }
  }

  /** where the ball should cross the keeper's plane, by the keeper's own simple picture of flight */
  private estimate(): void {
    const { seen: p, sv: v } = this, k = this.k, dz = (k.z + k.goal.dir * 0.15) - p.z; if (v.z * dz <= 0.5) { this.pt = 9; return; }
    let t = 0, x = p.x, y = p.y, z = p.z, vx = v.x, vy = v.y, vz = v.z; const a = this.bend * k.skill.reading, h = 0.04;
    while (t < 2.5 && (z - k.z) * -Math.sign(dz) > 0) { const d = 1 - 0.0125 * Math.hypot(vx, vz) * h; vx = vx * d + a * h; vz *= d; vy = vy * d - G * h; x += vx * h; y += vy * h; z += vz * h; if (y < 0.11) { y = 0.11; vy = Math.abs(vy) * 0.55; } t += h; }
    const far = ramp(t, 0.1, 0.7); this.pt = t; this.px = x + this.errX * far; this.py = Math.max(0.11, y + this.errY * far);
  }
  pack(k: Packer): void { this.rng.s = packInt(k, this.rng.s); this.since = k.n(this.since); k.v(this.seen); k.v(this.sv); this.bend = k.n(this.bend); this.px = k.n(this.px); this.py = k.n(this.py); this.pt = k.n(this.pt); this.errX = k.n(this.errX); this.errY = k.n(this.errY); this.look = k.n(this.look); this.guess = k.n(this.guess); this.spot = k.n(this.spot); this.extra = k.n(this.extra); }
}
