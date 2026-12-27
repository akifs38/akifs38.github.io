import { BALL } from '../constants.ts';
import { clamp, wrapAngle } from '../math.ts';
import type { Ball } from '../physics/PhysicsEngine.ts';
import type { PlayerController, PlayerInput } from './PlayerController.ts';

/** Dribbling and first touch: the ball is never attached to a player. It is pushed ahead by single touches when a foot can reach it. */
export class BallController {
  /** where a comfortable next touch happens, relative to the body */
  static ahead(p: PlayerController, i: PlayerInput): number { return i.control ? 0.42 : 0.5 + 0.075 * p.speed; }
  static reachable(p: PlayerController, b: Ball, extra = 0): boolean { return b.p.y < 0.75 + p.y && Math.hypot(b.p.x - p.x, b.p.z - p.z) < 0.78 + 0.05 * p.speed + extra; }

  /** returns the quality of the touch (0-1) when the foot met the ball, otherwise −1 */
  static dribble(p: PlayerController, b: Ball, i: PlayerInput, owner: boolean): number {
    if (p.cool > 0 || p.down || p.act === 5 || p.y > 0.05 || !BallController.reachable(p, b)) return -1;
    const dx = b.p.x - p.x, dz = b.p.z - p.z, d = Math.hypot(dx, dz), fx = Math.sin(p.face), fz = Math.cos(p.face), front = d > 0.05 ? (dx * fx + dz * fz) / d : 1, sp = p.speed, rel = Math.hypot(b.v.x - p.vx, b.v.z - p.vz), ahead = BallController.ahead(p, i), moving = Math.hypot(i.mx, i.mz) > 0.1;
    if (owner) {
      // a touch comes when the ball is about to be overtaken, drifts off line, or the player turns
      const along = dx * fx + dz * fz, across = Math.abs(dx * fz - dz * fx), bs = Math.hypot(b.v.x, b.v.z), turn = bs > 0.8 ? Math.abs(wrapAngle(Math.atan2(b.v.x, b.v.z) - p.face)) : 0;
      if (!(along < ahead * 0.72 || across > 0.24 || (turn > 0.35 && sp > 1) || (!moving && bs > 0.5))) return -1;
    }
    let q = 1; if (!owner) q = clamp(1.15 - rel / 24 - (front < 0 ? 0.25 : 0) - b.p.y * 0.25, 0.25, 1);
    // aim for a point ahead of the next step; a poor touch lets the ball run
    const go = moving || sp > 0.6, loose = (1 - q) * 2.4, push = go ? sp + (i.control ? 0.15 : 0.3) + loose * 0.8 : 0, tx = p.x + fx * ahead, tz = p.z + fz * ahead, k = go ? 2.6 : 5.5;
    b.v.x = fx * push + (tx - b.p.x) * k * q + b.v.x * 0.08 * loose; b.v.z = fz * push + (tz - b.p.z) * k * q + b.v.z * 0.08 * loose; b.v.y = b.p.y > 0.3 ? -1.2 : b.v.y > 0 ? b.v.y * 0.15 : 0;
    b.w.x = b.v.z / BALL.r; b.w.y = 0; b.w.z = -b.v.x / BALL.r; b.wake = 0; p.cool = owner ? (i.control ? 0.12 : 0.2) : 0.24; return q;
  }
}
