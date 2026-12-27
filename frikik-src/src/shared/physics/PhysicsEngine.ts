import { AIR, BALL, G, type GoalSize } from '../constants.ts';
import { clamp, len3, type Packer, packInt, type V3, v3 } from '../math.ts';

/**
 * Ball physics. One solver is used by the server, by client prediction and by the aiming preview.
 *
 * Forces in flight: gravity, drag with the drag crisis of a real ball, Magnus force from the spin vector and,
 * for a ball that hardly spins, the slowly wandering side force that makes a knuckleball move.
 * Contacts are impulses with Coulomb friction, so spin changes the bounce and the bounce changes the spin.
 */
export interface Ball { p: V3; v: V3; w: V3; /** seconds since the last kick */ air: number; /** phase seed of the wake */ wake: number; /** 1 while inside a goal */ net: number; /** visual only: compression of the ball at the last hard contact, 0-1 */ squash: number }
export const newBall = (): Ball => ({ p: v3(0, BALL.r, 0), v: v3(), w: v3(), air: 9, wake: 0, net: 0, squash: 0 });
export const packBall = (k: Packer, b: Ball): void => { k.v(b.p); k.v(b.v); k.v(b.w); b.air = k.n(b.air); b.wake = packInt(k, b.wake); b.net = k.n(b.net); b.squash = k.n(b.squash); };

export const Part = { Leg: 0, Torso: 1, Head: 2, Arm: 3, Hand: 4 } as const;
export interface Capsule { a: V3; b: V3; r: number; /** velocity of the body part */ v: V3; owner: number; part: number; /** bounciness */ e: number }
export type ContactKind = 'ground' | 'post' | 'net' | 'body' | 'board';
export interface Contact { kind: ContactKind; /** closing speed along the normal */ speed: number; owner: number; part: number; p: V3 }
export type OnContact = (c: Contact) => void;
/** dir: +1 when the field lies on the +z side of the goal line */
export interface Goal { z: number; dir: 1 | -1; size: GoalSize }
export interface Boards { hx: number; hz: number; h: number }

const RHO = 0.5 * AIR * BALL.area / BALL.m, SUB = 240, INV_M = 1 / BALL.m, R = BALL.r, K = BALL.m * R * R / BALL.inertia;

/** drag coefficient against speed: high for a slow ball, low past the drag crisis at about 12 m/s */
export const dragCoefficient = (speed: number, spin: number): number => 0.17 + 0.28 / (1 + Math.exp((speed - 11.5) / 1.6)) + 0.1 * Math.min(spin, 1);
/** lift coefficient against spin ratio S = r·ω / v */
export const liftCoefficient = (s: number): number => 0.95 * s / (1 + 1.6 * s);

export class PhysicsEngine {
  goals: Goal[] = [];
  boards: Boards | null = null;
  private hit: Contact = { kind: 'ground', speed: 0, owner: -1, part: -1, p: v3() };
  /** cosmetic: one net contact is reported once, not for every substep */ private rustle = -1;
  private cx = 0; private cy = 0; private cz = 0;

  /** advances the ball by dt; bodies are held still during the step except for their surface velocity */
  step(b: Ball, dt: number, bodies: readonly Capsule[], on?: OnContact): void {
    const n = Math.max(1, Math.round(dt * SUB)), h = dt / n;
    b.squash = Math.max(0, b.squash - dt * 14);
    for (let i = 0; i < n; i++) {
      const fast = len3(b.v) > 6 && this.near(b, bodies) ? 4 : 1;
      for (let j = 0; j < fast; j++) this.sub(b, h / fast, bodies, on);
    }
  }

  private near(b: Ball, bodies: readonly Capsule[]): boolean {
    for (const g of this.goals) if (Math.abs(b.p.z - g.z) < 2.8 && Math.abs(b.p.x) < g.size.w / 2 + 1) return true;
    for (const c of bodies) { const x = (c.a.x + c.b.x) / 2 - b.p.x, y = (c.a.y + c.b.y) / 2 - b.p.y, z = (c.a.z + c.b.z) / 2 - b.p.z; if (x * x + y * y + z * z < 2.2) return true; }
    return false;
  }

  private sub(b: Ball, h: number, bodies: readonly Capsule[], on?: OnContact): void {
    const { p, v, w } = b, speed = len3(v); let ax = 0, ay = -G, az = 0; b.air += h;
    const air = p.y > R + 0.004 || v.y > 0.05;
    if (speed > 0.3) {
      const spin = len3(w), s = R * spin / speed, q = RHO * speed, cd = q * dragCoefficient(speed, s);
      ax -= cd * v.x; ay -= cd * v.y; az -= cd * v.z;
      if (air && spin > 0.5) { const m = q * liftCoefficient(s) / spin; ax += m * (w.y * v.z - w.z * v.y); ay += m * (w.z * v.x - w.x * v.z); az += m * (w.x * v.y - w.y * v.x); }
      if (air && b.wake && s < 0.09 && speed > 13) {
        // unsteady wake: two slow, seeded oscillations across the flight direction
        const a = b.wake & 1023, c = (b.wake >>> 10) & 1023, d = (b.wake >>> 20) & 1023, t = b.air, amp = RHO * speed * speed * 0.36 * (1 - s / 0.09) * Math.min(1, t * 5) * Math.min(1, (speed - 13) / 6);
        const lx = amp * (Math.sin(t * (7.5 + a * 0.005) + c) * 0.75 + Math.sin(t * (13 + d * 0.006) + a) * 0.45), ly = amp * 0.6 * (Math.sin(t * (6.5 + c * 0.005) + d) * 0.8 + Math.sin(t * (12 + a * 0.005) + c * 2) * 0.4), hs = Math.hypot(v.x, v.z) || 1;
        ax += lx * v.z / hs; az -= lx * v.x / hs; ay += ly;
      }
    }
    v.x += ax * h; v.y += ay * h; v.z += az * h;
    const decay = 1 - h * (0.02 + 0.006 * speed); w.x *= decay; w.y *= decay; w.z *= decay;
    const oz = p.z; p.x += v.x * h; p.y += v.y * h; p.z += v.z * h;
    if (p.y < R) this.ground(b, h, on);
    for (const g of this.goals) this.goal(b, g, oz, h, on);
    if (this.boards) this.board(b, this.boards, on);
    for (const c of bodies) this.body(b, c, on);
  }

  private report(on: OnContact | undefined, kind: ContactKind, speed: number, b: Ball, owner = -1, part = -1): void {
    if (!on) return; const c = this.hit; c.kind = kind; c.speed = speed; c.owner = owner; c.part = part; c.p.x = b.p.x; c.p.y = b.p.y; c.p.z = b.p.z; on(c);
  }

  /** impulse along unit normal n (pointing to the ball) with friction mu; surface moves with s. Returns the closing speed. */
  private impulse(b: Ball, nx: number, ny: number, nz: number, e: number, mu: number, sx: number, sy: number, sz: number): number {
    const { v, w } = b, rx = v.x - sx, ry = v.y - sy, rz = v.z - sz, vn = rx * nx + ry * ny + rz * nz; if (vn >= 0) return 0;
    const jn = -(1 + e) * vn;
    // velocity of the contact point: v + ω × (−R n)
    const px = rx - R * (w.y * nz - w.z * ny), py = ry - R * (w.z * nx - w.x * nz), pz = rz - R * (w.x * ny - w.y * nx), pn = px * nx + py * ny + pz * nz, tx = px - pn * nx, ty = py - pn * ny, tz = pz - pn * nz, slip = Math.hypot(tx, ty, tz);
    v.x += jn * nx; v.y += jn * ny; v.z += jn * nz;
    if (slip > 1e-5) {
      const jt = Math.min(mu * jn, slip / (1 + K)) / slip, fx = -jt * tx, fy = -jt * ty, fz = -jt * tz, k = -R * BALL.m / BALL.inertia;
      v.x += fx; v.y += fy; v.z += fz; w.x += k * (ny * fz - nz * fy); w.y += k * (nz * fx - nx * fz); w.z += k * (nx * fy - ny * fx);
    }
    if (-vn > 6) b.squash = Math.max(b.squash, clamp((-vn - 4) / 26, 0, 1));
    return -vn;
  }

  private ground(b: Ball, h: number, on?: OnContact): void {
    const { p, v, w } = b; p.y = R;
    if (v.y < -0.55) { const s = this.impulse(b, 0, 1, 0, clamp(0.68 - 0.012 * -v.y, 0.45, 0.66), 0.42, 0, 0, 0); this.report(on, 'ground', s, b); return; }
    if (v.y < 0) v.y = 0;
    // rolling on grass: slip dies quickly, then rolling resistance takes over
    const sx = v.x + R * w.z, sz = v.z - R * w.x, slip = Math.hypot(sx, sz);
    if (slip > 0.02) { const j = Math.min(0.45 * G * h, slip / (1 + K)) / slip, fx = -j * sx, fz = -j * sz; v.x += fx; v.z += fz; w.z += fx * K / R; w.x -= fz * K / R; }
    const sp = Math.hypot(v.x, v.z), d = (1.05 + 0.03 * sp) * h, f = sp > d ? 1 - d / sp : 0; v.x *= f; v.z *= f; w.x *= f; w.z *= f; w.y *= 1 - 2.2 * h;
  }

  private goal(b: Ball, g: Goal, oz: number, h: number, on?: OnContact): void {
    const { p, v } = b, s = (p.z - g.z) * g.dir; if (s > 1 || s < -4 || Math.abs(p.x) > g.size.w / 2 + 1.5) return;
    const q = g.size, hw = q.w / 2 + q.post, bar = q.h + q.post, rr = R + q.post;
    // frame
    for (const sx of [-1, 1]) if (p.y < bar + rr) this.rod(b, sx * hw, Math.min(p.y, bar), g.z, rr, on);
    if (Math.abs(p.x) < hw + rr) this.rod(b, clamp(p.x, -hw, hw), bar, g.z, rr, on);
    // net
    const os = (oz - g.z) * g.dir, inside = Math.abs(p.x) < q.w / 2 && p.y < q.h;
    if (!b.net && os >= 0 && s < 0 && inside) b.net = 1; else if (b.net && s > 0) b.net = 0;
    if (s >= 0) return;
    const depth = q.bottom + (q.top - q.bottom) * clamp(p.y / q.h, 0, 1); let nx = 0, ny = 0, nz = 0, pen = 0;
    if (b.net) {
      const back = -s + R * 0.5 - depth, side = Math.abs(p.x) + R * 0.5 - q.w / 2, top = p.y + R * 0.5 - q.h;
      if (back > 0) { nz = g.dir; pen = back; } if (side > pen) { nz = 0; nx = -Math.sign(p.x); pen = side; } if (top > pen) { nx = nz = 0; ny = -1; pen = top; }
      if (pen > 0) this.cord(b, nx, ny, nz, pen, h, 1, on);
    } else {
      const back = depth + s + R, side = q.w / 2 + R - Math.abs(p.x), top = q.h + R - p.y; if (back <= 0 || side <= 0 || top <= 0) return;
      if (side <= back && side <= top) { nx = Math.sign(p.x); pen = side; } else if (top <= back) { ny = 1; pen = top; } else { nz = -g.dir; pen = back; }
      this.cord(b, nx, ny, nz, Math.min(pen, 0.6), h, 1.6, on);
    }
    if (Math.abs(v.x) + Math.abs(v.y) + Math.abs(v.z) < 0.01) return;
  }

  /** the net gives way like a soft spring and swallows most of the energy */
  private cord(b: Ball, nx: number, ny: number, nz: number, pen: number, h: number, k: number, on?: OnContact): void {
    const { v, w } = b, vn = v.x * nx + v.y * ny + v.z * nz, a = (vn < 0 ? 700 * k * pen - 15 * vn : Math.max(0, 90 * k * pen - 14 * vn)) * h, f = 1 - Math.min(0.9, 5.5 * h);
    if (vn < -2 && Math.abs(b.air - this.rustle) > 0.3) { this.rustle = b.air; this.report(on, 'net', -vn, b); }
    v.x = v.x * f + nx * a; v.y = v.y * f + ny * a; v.z = v.z * f + nz * a; w.x *= f; w.y *= f; w.z *= f;
  }

  /** nearest point of a post or the bar */
  private rod(b: Ball, x: number, y: number, z: number, rr: number, on?: OnContact): void {
    const { p } = b, dx = p.x - x, dy = p.y - y, dz = p.z - z, d = Math.hypot(dx, dy, dz); if (d >= rr || d < 1e-6) return;
    const nx = dx / d, ny = dy / d, nz = dz / d; p.x = x + nx * rr; p.y = y + ny * rr; p.z = z + nz * rr;
    const s = this.impulse(b, nx, ny, nz, 0.66, 0.25, 0, 0, 0); if (s > 0.4) { b.wake = 0; this.report(on, 'post', s, b); }
  }

  private board(b: Ball, q: Boards, on?: OnContact): void {
    const { p } = b, open = this.goals[0]?.size;
    if (Math.abs(p.x) > q.hx - R) { const n = -Math.sign(p.x); p.x = -n * (q.hx - R); const s = this.impulse(b, n, 0, 0, p.y > q.h ? 0.2 : 0.62, 0.3, 0, 0, 0); if (s > 0.5) this.report(on, 'board', s, b); }
    // the end walls are open where the goals stand
    if (Math.abs(p.z) > q.hz - R && !b.net && !(open && Math.abs(p.x) < open.w / 2 + open.post * 2 && p.y < open.h + open.post * 2)) { const n = -Math.sign(p.z); p.z = -n * (q.hz - R); const s = this.impulse(b, 0, 0, n, p.y > q.h ? 0.2 : 0.62, 0.3, 0, 0, 0); if (s > 0.5) this.report(on, 'board', s, b); }
  }

  private body(b: Ball, c: Capsule, on?: OnContact): void {
    const { p } = b, dx = c.b.x - c.a.x, dy = c.b.y - c.a.y, dz = c.b.z - c.a.z, l = dx * dx + dy * dy + dz * dz, t = l < 1e-9 ? 0 : clamp(((p.x - c.a.x) * dx + (p.y - c.a.y) * dy + (p.z - c.a.z) * dz) / l, 0, 1);
    this.cx = p.x - c.a.x - dx * t; this.cy = p.y - c.a.y - dy * t; this.cz = p.z - c.a.z - dz * t; const d = Math.hypot(this.cx, this.cy, this.cz), rr = c.r + R; if (d >= rr || d < 1e-6) return;
    const nx = this.cx / d, ny = this.cy / d, nz = this.cz / d; p.x += nx * (rr - d); p.y = Math.max(R, p.y + ny * (rr - d)); p.z += nz * (rr - d);
    const s = this.impulse(b, nx, ny, nz, c.e, 0.35, c.v.x, c.v.y, c.v.z); if (s > 0.15) { b.wake = 0; this.report(on, 'body', s, b, c.owner, c.part); }
  }
}
/** effective mass is folded into the impulses above; exported for tests */
export const kineticEnergy = (b: Ball): number => 0.5 / INV_M * (b.v.x ** 2 + b.v.y ** 2 + b.v.z ** 2) + 0.5 * BALL.inertia * (b.w.x ** 2 + b.w.y ** 2 + b.w.z ** 2);
