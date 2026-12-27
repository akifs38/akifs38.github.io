import { BALL } from '../constants.ts';
import { clamp, type Rng, wrapAngle } from '../math.ts';
import { type Ball } from '../physics/PhysicsEngine.ts';
import type { PlayerController } from './PlayerController.ts';

/** Rolls or lifts the ball to a team-mate; a through ball leads him. */
export class PassingSystem {
  /** best receiver for a direction; distance matters little, direction a lot */
  static target(from: PlayerController, dir: number, mates: readonly PlayerController[]): PlayerController | null {
    let best: PlayerController | null = null, s = 1.35; for (const m of mates) { if (m === from) continue; const dx = m.x - from.x, dz = m.z - from.z, d = Math.hypot(dx, dz), v = Math.abs(wrapAngle(Math.atan2(dx, dz) - dir)) + Math.abs(d - 11) * 0.012; if (v < s) { s = v; best = m; } } return best;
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
