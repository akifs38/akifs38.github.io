import { DEG } from '../math.ts';
import { newBall, PhysicsEngine } from '../physics/PhysicsEngine.ts';
import type { Spot } from '../sim/SetPieceSim.ts';
import { applyLaunch, kick, neutralShot, type ShotCommand, TECH, type TechniqueId } from './ShootingSystem.ts';

/** finds an aim that sends an undisturbed ball to a point of the goal, as a practised player would */
export function aimAt(spot: Spot, tx: number, ty: number, technique: TechniqueId, side: number, power: number): ShotCommand {
  const e = new PhysicsEngine(), c: ShotCommand = { ...neutralShot(), technique, side, power, yaw: Math.atan2(tx - spot.x, spot.z), elev: 12 * DEG }, lim = TECH[technique].elev;
  for (let i = 0; i < 14; i++) { const b = newBall(); b.p.x = spot.x; b.p.z = spot.z; const l = kick(c, b); l.wake = 0; applyLaunch(b, l); let t = 0; while (b.p.z > 0 && t < 4) { e.step(b, 1 / 60, []); t += 1 / 60; } c.yaw += Math.atan2(tx - b.p.x, spot.z) * 0.8; c.elev = Math.min(lim[1] * DEG, Math.max(lim[0] * DEG, c.elev + Math.atan2(ty - b.p.y, spot.z) * 0.8)); }
  return c;
}
/** where an undisturbed ball crosses the goal line */
export function crossing(spot: Spot, c: ShotCommand): number { const e = new PhysicsEngine(), b = newBall(); b.p.x = spot.x; b.p.z = spot.z; const l = kick(c, b); l.wake = 0; applyLaunch(b, l); for (let t = 0; b.p.z > 0 && t < 3; t += 1 / 60) e.step(b, 1 / 60, []); return b.p.x; }
/** a practised player lowers the power until the ball clears the jumping wall */
export function overWall(spot: Spot, tx: number, ty: number, technique: TechniqueId, side: number): ShotCommand {
  const e = new PhysicsEngine(); let c = aimAt(spot, tx, ty, technique, side, 0.9);
  for (let p = 0.9; p > 0.4; p -= 0.04) { c = aimAt(spot, tx, ty, technique, side, p); const b = newBall(); b.p.x = spot.x; b.p.z = spot.z; const l = kick(c, b); l.wake = 0; applyLaunch(b, l); while (Math.hypot(b.p.x - spot.x, b.p.z - spot.z) < 9.15) e.step(b, 1 / 60, []); if (b.p.y > 2.42) break; }
  return c;
}
