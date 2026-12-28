import { BALL } from '../constants.ts';
import { clamp, DEG, type Rng, type V3, v3 } from '../math.ts';
import { type Ball, newBall, PhysicsEngine } from '../physics/PhysicsEngine.ts';

/**
 * A shot is a foot hitting the ball at a point. The foot gives an impulse along the launch direction; because the impulse
 * does not pass through the centre of the ball, it also sets the spin: ω = (r × J) / I. Nothing after that is scripted.
 */
export const TECHNIQUES = ['power', 'curve', 'knuckle', 'low', 'chip', 'outside', 'placed'] as const;
export type TechniqueId = typeof TECHNIQUES[number];
export interface Technique {
  /** ball speed at 5 % and 100 % power, m/s */ min: number; max: number;
  /** launch elevation limits, degrees */ elev: [number, number];
  /** largest sideways contact offset as a share of the ball radius, and the offset that is there even with the control centred */ side: number; bias: number;
  /** vertical offset: + strikes under the centre (backspin) */ lift: number; liftBias: number;
  /** how much of the ideal spin the boot really transfers */ grip: number;
  /** 1-sigma direction error in degrees, speed error as a share */ error: number; speedError: number;
  /** wandering flight */ wake: boolean;
  /** natural run-up angle, degrees from straight */ run: number;
}
export const TECH: Record<TechniqueId, Technique> = {
  power: { min: 15, max: 35, elev: [2, 26], side: 0.16, bias: 0, lift: 0.1, liftBias: 0.03, grip: 0.42, error: 0.62, speedError: 0.02, wake: false, run: 22 },
  curve: { min: 14, max: 30.5, elev: [4, 32], side: 0.42, bias: 0.05, lift: 0.14, liftBias: 0.04, grip: 0.4, error: 0.55, speedError: 0.02, wake: false, run: 38 },
  knuckle: { min: 17, max: 32, elev: [4, 24], side: 0.015, bias: 0, lift: 0.015, liftBias: 0, grip: 0.4, error: 0.6, speedError: 0.02, wake: true, run: 12 },
  low: { min: 14, max: 33, elev: [0, 5], side: 0.14, bias: 0, lift: 0.05, liftBias: -0.1, grip: 0.38, error: 0.45, speedError: 0.02, wake: false, run: 24 },
  chip: { min: 8, max: 20, elev: [18, 52], side: 0.16, bias: 0, lift: 0.12, liftBias: 0.3, grip: 0.5, error: 0.5, speedError: 0.025, wake: false, run: 16 },
  outside: { min: 14, max: 31, elev: [3, 26], side: 0.38, bias: 0.06, lift: 0.1, liftBias: 0.03, grip: 0.38, error: 0.78, speedError: 0.03, wake: false, run: 16 },
  placed: { min: 11, max: 25.5, elev: [1, 28], side: 0.34, bias: 0.04, lift: 0.1, liftBias: 0.02, grip: 0.4, error: 0.3, speedError: 0.012, wake: false, run: 30 },
};

export interface ShotCommand {
  technique: TechniqueId;
  /** 0-1 */ power: number;
  /** launch direction in world space: 0 looks along −z, + turns towards +x */ yaw: number;
  /** radians above the ground */ elev: number;
  /** −1 … 1: + bends the ball to the right, − to the left */ side: number;
  /** −1 … 1: + backspin, − topspin */ lift: number;
  /** −1 … 1 around the natural run-up of the technique */ run: number;
}
/**
 * The foot that strikes: 1 right, −1 left. The inside of the right foot bends the ball to the left and its outside bends it to
 * the right, so a bend the right foot cannot give is struck with the left one. Everything else is struck with the right.
 */
export const footOf = (c: Pick<ShotCommand, 'technique' | 'side'>): 1 | -1 => c.technique === 'outside' ? (c.side < -0.05 ? -1 : 1) : c.technique === 'curve' || c.technique === 'placed' ? (c.side > 0.05 ? -1 : 1) : 1;
export const neutralShot = (): ShotCommand => ({ technique: 'curve', power: 0.75, yaw: 0, elev: 14 * DEG, side: 0, lift: 0, run: 0 });

/** Limits a command to what a player can do. Used by the server on everything a client sends. */
export function sanitizeShot(c: Partial<ShotCommand> | null | undefined): ShotCommand | null {
  if (!c || typeof c !== 'object' || !TECHNIQUES.includes(c.technique as TechniqueId)) return null;
  const n = (v: unknown, a: number, b: number): number => typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : NaN, t = TECH[c.technique as TechniqueId];
  const o: ShotCommand = { technique: c.technique as TechniqueId, power: n(c.power, 0.05, 1), yaw: n(c.yaw, -1.4, 1.4), elev: n(c.elev, t.elev[0] * DEG, t.elev[1] * DEG), side: n(c.side, -1, 1), lift: n(c.lift, -1, 1), run: n(c.run, -1, 1) };
  return Object.values(o).some(v => typeof v === 'number' && Number.isNaN(v)) ? null : o;
}

export interface Launch { v: V3; w: V3; wake: number; speed: number; /** contact point on the ball, in radii: + right, + below centre */ cx: number; cy: number }

/** Velocity and spin the ball gets. Without rng the result is the intended, error-free kick used by the preview. */
export function kick(c: ShotCommand, ball: Ball, rng?: Rng, skill = 1): Launch {
  const t = TECH[c.technique], over = Math.max(0, c.power - 0.88) / 0.12;
  // striking off centre costs speed; a run-up that does not suit the technique costs both speed and precision
  const sx = clamp(-(c.side * t.side + Math.sign(c.side || 0) * t.bias), -0.48, 0.48), sy = clamp(c.lift * t.lift + t.liftBias, -0.4, 0.45), off = Math.hypot(sx, sy), odd = Math.abs(c.run);
  let speed = (t.min + (t.max - t.min) * c.power) * (1 - 0.35 * off * off) * (1 - 0.05 * odd), yaw = c.yaw, elev = c.elev;
  if (rng) { const e = t.error * DEG * (1 + 1.5 * over + 0.7 * odd * odd) / skill; yaw += rng.gauss(e); elev += rng.gauss(e * 0.8); speed *= 1 + rng.gauss(t.speedError); }
  const ce = Math.cos(elev), dx = Math.sin(yaw) * ce, dy = Math.sin(elev), dz = -Math.cos(yaw) * ce, rx = Math.cos(yaw), rz = Math.sin(yaw);
  // up vector of the launch frame = right × forward
  const ux = -rz * dy, uy = rz * dx - rx * dz, uz = rx * dy, along = -Math.sqrt(Math.max(0, 1 - sx * sx - sy * sy)), r = BALL.r;
  const px = r * (dx * along + rx * sx - ux * sy), py = r * (dy * along - uy * sy), pz = r * (dz * along + rz * sx - uz * sy);
  const J = BALL.m * speed * t.grip / BALL.inertia, w = v3((py * dz - pz * dy) * J, (pz * dx - px * dz) * J, (px * dy - py * dx) * J);
  // what is left of the ball's own motion after the strike
  const v = v3(dx * speed + ball.v.x * 0.16, dy * speed + Math.max(0, ball.v.y) * 0.1, dz * speed + ball.v.z * 0.16);
  return { v, w, wake: t.wake ? (rng ? Math.floor(rng.next() * 0x3fffffff) | 1 : 0) : 0, speed, cx: sx, cy: sy };
}

export function applyLaunch(b: Ball, l: Launch): void { Object.assign(b.v, l.v); Object.assign(b.w, l.w); b.wake = l.wake; b.air = 0; b.squash = clamp((l.speed - 6) / 26, 0, 1); }

/** Runs the real solver ahead of time. Returns points every `every` ticks until the ball has dropped or `ticks` ran out. */
export function predictPath(engine: PhysicsEngine, from: Ball, c: ShotCommand, ticks: number, every = 2, out: number[] = []): number[] {
  const b = newBall(); Object.assign(b.p, from.p); Object.assign(b.v, from.v); out.length = 0; applyLaunch(b, kick(c, b)); out.push(b.p.x, b.p.y, b.p.z);
  for (let i = 1; i <= ticks; i++) { engine.step(b, 1 / 60, []); if (i % every === 0) out.push(b.p.x, b.p.y, b.p.z); }
  return out;
}
