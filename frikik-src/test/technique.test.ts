import test from 'node:test';
import assert from 'node:assert/strict';
import { newBall, PhysicsEngine } from '../src/shared/physics/PhysicsEngine.ts';
import { SetPieceSim, type Spot } from '../src/shared/sim/SetPieceSim.ts';
import { aimAt, chipPower } from '../src/shared/systems/AimSolver.ts';
import { applyLaunch, footOf, kick, type TechniqueId } from '../src/shared/systems/ShootingSystem.ts';

const spot: Spot = { x: 0, z: 22, wall: 0 }, SIDE: Record<TechniqueId, number> = { power: 0, curve: -0.8, knuckle: 0, low: 0, chip: 0, outside: 0.8, placed: -0.5 }, POWER: Record<TechniqueId, number> = { power: 0.86, curve: 0.74, knuckle: 0.76, low: 0.72, chip: 0, outside: 0.74, placed: 0.7 };
/** the usual shot of a technique at the same point of the goal */
function fly(t: TechniqueId): { time: number; top: number; bend: number; yaw: number; speed: number } {
  const c = aimAt(spot, 2.8, t === 'low' ? 0.4 : 1.9, t, SIDE[t], t === 'chip' ? chipPower(spot, 2.8, 0) : POWER[t]), b = newBall(), e = new PhysicsEngine(), P: [number, number][] = []; b.p.z = 22; const l = kick(c, b); l.wake = 0; applyLaunch(b, l); let time = 0, top = 0; while (b.p.z > 0 && time < 5) { e.step(b, 1 / 60, []); time += 1 / 60; top = Math.max(top, b.p.y); P.push([b.p.x, b.p.z]); }
  const [ex, ez] = P[P.length - 1]!; let bend = 0; for (const [x, z] of P) { const d = x - ex * (22 - z) / (22 - ez); if (Math.abs(d) > Math.abs(bend)) bend = d; } return { time, top, bend, yaw: c.yaw * 57.3, speed: l.speed * 3.6 };
}
test('every technique sends the ball its own way to the same corner', () => {
  const f = Object.fromEntries((Object.keys(SIDE) as TechniqueId[]).map(t => [t, fly(t)])) as Record<TechniqueId, ReturnType<typeof fly>>; for (const [t, q] of Object.entries(f)) console.log(`   ${t.padEnd(8)} ${q.speed.toFixed(0)} km/h ${q.time.toFixed(2)} s top ${q.top.toFixed(1)} m bend ${q.bend.toFixed(2)} m starts at ${q.yaw.toFixed(1)}°`);
  assert.ok(f.curve.bend > 0.4 && f.outside.bend < -0.4 && f.curve.yaw - f.outside.yaw > 8, 'inside and outside of the foot bend to opposite sides'); assert.ok(f.placed.bend > 0.2 && f.placed.bend < f.curve.bend, 'a placed shot bends less than a curved one'); assert.ok(f.power.time < f.curve.time - 0.2 && f.curve.time < f.placed.time - 0.15, 'power, curve, placed: fast to slow'); assert.ok(f.low.top < 0.6 && f.chip.top > 4 && f.chip.time < 2.4, 'low stays low, a chip falls into the goal');
});
test('the run-up comes from the side the striking foot needs', () => {
  const side = (technique: TechniqueId, s: number): number => { const q = new SetPieceSim({ kind: 'freekick', level: 'advanced', seed: 1, humanKeeper: false }); q.place(spot); q.pose({ technique, side: s, run: 0, yaw: 0 }); return q.sx; };
  for (const t of Object.keys(SIDE) as TechniqueId[]) { assert.equal(footOf({ technique: t, side: SIDE[t] }), 1); assert.ok(side(t, SIDE[t]) < -0.4, `${t}: right foot, from the left`); }
  for (const t of ['curve', 'placed', 'outside'] as const) { assert.equal(footOf({ technique: t, side: -SIDE[t] }), -1); assert.ok(side(t, -SIDE[t]) > 0.4, `${t}: left foot, from the right`); }
});
