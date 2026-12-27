import { BALL, DT, G, WALL_DISTANCE } from '../constants.ts';
import { clamp, type Packer, type Rng, set3, v3 } from '../math.ts';
import { type Ball, type Capsule, type Goal, Part } from '../physics/PhysicsEngine.ts';

export interface WallPlayer { x: number; z: number; y: number; vy: number; delay: number; jump: number; tall: number; /** seconds since the ball hit him, 9 = never */ hit: number; facing: number }

/** The defensive wall: sets itself between ball and near post, jumps when the ball is struck, blocks with real bodies. */
export class FreeKickController {
  wall: WallPlayer[] = []; bodies: Capsule[] = [];
  constructor(private goal: Goal) { }

  /** players a goalkeeper would ask for, by distance and angle */
  static advised(goal: Goal, x: number, z: number): number { const d = Math.hypot(x, z - goal.z), open = Math.abs(Math.atan2(x, Math.abs(z - goal.z))); return clamp(Math.round(6.4 - (d - 16) * 0.17 - open * 2.6), 1, 6); }

  build(ball: Ball, n: number, rng: Rng, jumps = true): void {
    this.wall = []; this.bodies = []; if (n < 1) return; const { p } = ball, half = this.goal.size.w / 2, near = (Math.abs(p.x) < 0.8 ? (rng.next() < 0.5 ? -1 : 1) : Math.sign(p.x)) * half;
    // outer man lines up a little outside the near post
    const tx = near + Math.sign(near) * 0.35 - p.x, tz = this.goal.z - p.z, d = Math.hypot(tx, tz), ux = tx / d, uz = tz / d, wd = Math.min(WALL_DISTANCE, d - 1.2), sx = -uz, sz = ux, inw = Math.sign(sx * -near) || 1, gap = 0.5;
    for (let i = 0; i < n; i++) {
      const o = i * gap * inw, x = p.x + ux * wd + sx * o, z = p.z + uz * wd + sz * o;
      this.wall.push({ x, z, y: 0, vy: 0, delay: rng.range(0.08, 0.24), jump: jumps ? rng.range(2.2, 2.9) : 0, tall: rng.range(0.97, 1.04), hit: 9, facing: Math.atan2(p.x - x, p.z - z) });
      for (const [r, part, e] of [[0.13, Part.Leg, 0.42], [0.2, Part.Torso, 0.34], [0.115, Part.Head, 0.5]] as const) this.bodies.push({ a: v3(), b: v3(), r, v: v3(), owner: 200 + i, part, e });
    }
    this.place();
  }
  /** x at the goal line that the wall protects, for the keeper */
  get covers(): number | null { const w = this.wall[0]; return w && this.wall.length > 1 ? Math.sign(w.x - (this.wall[this.wall.length - 1]!.x)) || 1 : null; }

  step(t: number, struck: boolean): void {
    for (const w of this.wall) {
      w.hit = Math.min(9, w.hit + DT); if (struck && w.jump && w.vy === 0 && w.y === 0 && t >= w.delay && t < w.delay + DT * 1.5) w.vy = w.jump;
      if (w.y > 0 || w.vy > 0) { w.vy -= G * DT; w.y += w.vy * DT; if (w.y <= 0) { w.y = 0; w.vy = 0; } }
    }
    this.place();
  }
  private place(): void { this.wall.forEach((w, i) => { const [l, t, h] = this.bodies.slice(i * 3, i * 3 + 3) as [Capsule, Capsule, Capsule], k = w.tall; set3(l.a, w.x, w.y + 0.12, w.z); set3(l.b, w.x, w.y + 0.82 * k, w.z); set3(t.a, w.x, w.y + 0.95 * k, w.z); set3(t.b, w.x, w.y + 1.38 * k, w.z); set3(h.a, w.x, w.y + 1.69 * k, w.z); set3(h.b, w.x, w.y + 1.69 * k, w.z); for (const q of [l, t, h]) set3(q.v, 0, w.vy, 0); }); }
  /** true when the wall hides the ball from the point */
  hides(ball: Ball, x: number, z: number): boolean { const { p } = ball; return this.wall.some(w => { const t = (w.z - p.z) / (z - p.z || 1), X = p.x + (x - p.x) * t; return t > 0 && t < 1 && Math.abs(X - w.x) < 0.3 + BALL.r; }); }
  pack(k: Packer): void { for (const w of this.wall) { w.y = k.n(w.y); w.vy = k.n(w.vy); w.hit = k.n(w.hit); } if (!k.writing) this.place(); }
}
