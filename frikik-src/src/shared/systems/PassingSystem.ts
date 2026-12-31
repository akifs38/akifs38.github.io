import { ARENA, BALL } from '../constants.ts';
import { clamp, type Rng, wrapAngle } from '../math.ts';
import { type Ball } from '../physics/PhysicsEngine.ts';
import type { PlayerController } from './PlayerController.ts';

/** A pass worked out in advance. The mark on the pitch and the kick use the same one, so the ball goes where the mark was. */
export interface PassPlan { /** receiver */ to: number; /** where the ball should meet him */ x: number; z: number; /** kicking speed */ v: number; lob: boolean; /** 0 nobody can reach the lane, 1 surely cut out */ risk: number; /** seconds until it arrives */ time: number }
/** an opponent; arm: how far he reaches, more for a goalkeeper */
export interface Foe { x: number; z: number; vx: number; vz: number; arm?: number }
/** rolling ball on this grass, fitted to the solver: v' = −(0.75 + 0.24 v), after a short skid */
const B = 0.24, U = 0.75 / B, SKID = 0.92, LIFT = 0.66;
export const rolled = (v: number, t: number): number => (v * SKID + U) * (1 - Math.exp(-B * t)) / B - U * t;
/** seconds before an opponent can react to a kicked ball; until then only his legs are in the way */
export const REACT = 0.24;
/** options tried around the receiver: metres to the side, metres on, pace at arrival (0 = lifted) */
const FEET: readonly [number, number, number][] = [[0, 0, 4], [0, 0, 7], [1.6, 0, 5], [-1.6, 0, 5], [3, 0.5, 6], [-3, 0.5, 6], [4.5, 0, 6], [-4.5, 0, 6], [0, 2, 6], [0, -2, 6], [0, 0, 0], [2, 0, 0], [-2, 0, 0], [0, 2, 0], [0, -2, 0]], SPACE: readonly [number, number, number][] = [[0, 3, 3], [0, 5, 3.5], [1.5, 4, 3.5], [-1.5, 4, 3.5], [3, 3.5, 4], [-3, 3.5, 4], [0, 1.5, 4], [0, 4, 0], [2, 3, 0], [-2, 3, 0], [0, 2, 0]];

/** Rolls or lifts the ball to a team-mate; a through ball leads him. */
export class PassingSystem {
  /** best receiver for a direction; distance matters little, direction a lot */
  static target(from: PlayerController, dir: number, mates: readonly PlayerController[]): PlayerController | null {
    let best: PlayerController | null = null, s = 1.35; for (const m of mates) { if (m === from) continue; const dx = m.x - from.x, dz = m.z - from.z, d = Math.hypot(dx, dz), v = Math.abs(wrapAngle(Math.atan2(dx, dz) - dir)) + Math.abs(d - 11) * 0.012; if (v < s) { s = v; best = m; } } return best;
  }
  /** Chooses receiver, spot, pace and height: the way that the fewest opponents can reach. `dir` is where the stick points, `on` the way of attack (±1). */
  static plan(from: PlayerController, b: Ball, dir: number, mates: readonly PlayerController[], foes: readonly Foe[], through: boolean, on: number): PassPlan | null {
    let best: PassPlan | null = null, top = -1e9; for (const m of mates) {
      if (m === from || m.down) continue; const mx = m.x - b.p.x, mz = m.z - b.p.z, off = Math.abs(wrapAngle(Math.atan2(mx, mz) - dir)) * 0.9; for (const [side, fwd, end] of through ? SPACE : FEET) {
        const lob = end === 0; let x = m.x, z = m.z, d = 0, v = 0, t = 0; if (lob && Math.hypot(mx, mz) < 6.5) continue;
        for (let k = 0; k < 3; k++) { d = Math.hypot(x - b.p.x, z - b.p.z); if (lob) { v = clamp(Math.sqrt(d * 11.2), 7.5, 17); t = v * 0.128; } else { v = PassingSystem.paceFor(d, end); t = PassingSystem.timeFor(d, v); } const run = Math.min(t, 1.1) * 0.8; x = clamp(m.x + m.vx * run + side, -ARENA.w / 2 + 0.9, ARENA.w / 2 - 0.9); z = clamp(m.z + m.vz * run + on * fwd, -ARENA.l / 2 + 1.6, ARENA.l / 2 - 1.6); }
        d = Math.hypot(x - b.p.x, z - b.p.z) || 1; const ux = (x - b.p.x) / d, uz = (z - b.p.z) / d, late = Math.max(0, PassingSystem.reach(m, x, z, 0.5) - t - 0.05); let gap = 9;
        for (const f of foes) for (let q = 0.03; q <= t + 0.3; q += 0.08) { const u = q / t, h = lob ? 9.81 * t * t / 2 * u * (1 - u) : 0; if (h > 1.9) continue; const s = Math.min(d, lob ? d * Math.min(1, u) : rolled(v, q)), px = b.p.x + ux * s, pz = b.p.z + uz * s, leg = clamp((0.55 - Math.hypot(f.x + f.vx * q * 0.6 - px, f.z + f.vz * q * 0.6 - pz)) / 0.25, 0, 1); gap = Math.min(gap, PassingSystem.cut(f, px, pz) - q, 0.4 - 1.1 * leg); }
        const bad = Math.max(0, 0.62 - gap * 1.5), risk = Math.min(1, bad), score = -bad * 2.4 - late * 2.2 - off - Math.hypot(side, fwd) * (through ? 0 : 0.05) - t * 0.12 - (lob ? 0.3 : 0) + (through ? fwd * 0.08 : 0); if (score > top) { top = score; best = { to: m.id, x, z, v, lob, risk, time: t }; }
      }
    } return best;
  }
  /** seconds a runner needs to be within `arm` metres of a point, his own momentum included */
  static reach(p: { x: number; z: number; vx: number; vz: number }, x: number, z: number, arm: number): number { const d = Math.hypot(p.x + p.vx * 0.22 - x, p.z + p.vz * 0.22 - z) - arm; return d <= 0 ? 0 : 0.14 + d / 6.4; }
  /** seconds after the kick at which an opponent can have the ball at this point */
  static cut(f: Foe, x: number, z: number): number { return REACT + Math.max(0, Math.hypot(f.x + f.vx * REACT - x, f.z + f.vz * REACT - z) - (f.arm ?? 0.8)) / 6.4; }
  static timeFor(d: number, v: number): number { let t = d / (v * 0.9); for (let k = 0; k < 4; k++) { const w = Math.max(0.8, (v * SKID + U) * Math.exp(-B * t) - U); t += (d - rolled(v, t)) / w; } return clamp(t, 0.05, 4); }
  /** kicking speed for a ball that still rolls at `end` after d metres */
  static paceFor(d: number, end: number): number { let v = end + d * B * 1.05; for (let k = 0; k < 4; k++) { const t = PassingSystem.timeFor(d, v), w = (v * SKID + U) * Math.exp(-B * t) - U; v += (end - w) * 0.95; } return clamp(v, 6, 20); }
  static play(b: Ball, q: PassPlan, rng: Rng, error: number): void { const a = Math.atan2(q.x - b.p.x, q.z - b.p.z) + rng.gauss(error), c = q.lob ? Math.cos(LIFT) : 1; b.v.x = Math.sin(a) * q.v * c; b.v.z = Math.cos(a) * q.v * c; b.v.y = q.lob ? q.v * Math.sin(LIFT) : 0.35; b.w.x = (q.lob ? -0.5 : 0.75) * b.v.z / BALL.r; b.w.z = (q.lob ? 0.5 : -0.75) * b.v.x / BALL.r; b.w.y = 0; b.wake = 0; b.air = 0; }
  /** the earliest point of the ball's way that the runner can get to */
  static meet(p: PlayerController, b: Ball): { x: number; z: number; t: number } {
    let x = b.p.x, z = b.p.z, y = b.p.y, vx = b.v.x, vz = b.v.z, vy = b.v.y; const h = 0.05; for (let t = 0; t < 2.4; t += h) { if (y < 0.75 && PassingSystem.reach(p, x, z, 0.45) <= t) return { x, z, t }; if (y > 0.13 || vy > 0.4) { vy -= 9.81 * h; y += vy * h; const k = 1 - 0.035 * h * Math.hypot(vx, vz) * 0.4; vx *= k; vz *= k; if (y < BALL.r) { y = BALL.r; vy *= vy < -1 ? -0.55 : 0; vx *= 0.78; vz *= 0.78; } } else { const s = Math.hypot(vx, vz), k = s > 0 ? Math.max(0, s - (0.75 + B * s) * h) / s : 0; vx *= k; vz *= k; } x += vx * h; z += vz * h; if (Math.abs(x) > ARENA.w / 2 - BALL.r) { x = Math.sign(x) * (ARENA.w / 2 - BALL.r); vx *= -0.6; } }
    return { x, z, t: 2.4 };
  }
  /** starting speed so that the ball arrives at about `end` m/s on grass */
  static speedFor(d: number, end: number): number { return clamp(Math.sqrt(end * end + 2 * 1.35 * d) + d * 0.12 + 1.2, 6, 21); }
  static release(b: Ball, x: number, z: number, end: number, rng: Rng, error: number, lob = false): void {
    const dx = x - b.p.x, dz = z - b.p.z, d = Math.hypot(dx, dz) || 1, a = Math.atan2(dx, dz) + rng.gauss(error), v = lob ? clamp(Math.sqrt(d * 11.5), 7, 19) : PassingSystem.speedFor(d, end), c = lob ? Math.cos(0.66) : 1; b.v.x = Math.sin(a) * v * c; b.v.z = Math.cos(a) * v * c; b.v.y = lob ? v * Math.sin(0.66) : 0.35; b.w.x = (lob ? -0.5 : 0.75) * b.v.z / BALL.r; b.w.z = (lob ? 0.5 : -0.75) * b.v.x / BALL.r; b.w.y = 0; b.wake = 0; b.air = 0;
  }
  static lead(p: PlayerController, from: Ball, end: number, through: boolean, goalZ: number): { x: number; z: number } {
    let x = p.x, z = p.z; for (let k = 0; k < 3; k++) { const t = Math.hypot(x - from.p.x, z - from.p.z) / (PassingSystem.speedFor(Math.hypot(x - from.p.x, z - from.p.z), end) * 0.82); x = p.x + p.vx * t; z = p.z + p.vz * t; }
    if (through) { const dx = -x * 0.25, dz = goalZ - z, d = Math.hypot(dx, dz) || 1, r = Math.min(5.5, d * 0.4); x += dx / d * r; z += dz / d * r; } return { x, z };
  }
}
