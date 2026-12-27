import test from 'node:test';
import assert from 'node:assert/strict';
import { BALL, DT, GOAL } from '../src/shared/constants.ts';
import { DEG, len3, Rng } from '../src/shared/math.ts';
import { kineticEnergy, newBall, PhysicsEngine } from '../src/shared/physics/PhysicsEngine.ts';
import { applyLaunch, kick, neutralShot, type ShotCommand } from '../src/shared/systems/ShootingSystem.ts';

const engine = () => { const e = new PhysicsEngine(); e.goals = [{ z: 0, dir: 1, size: GOAL }]; return e; };
const fly = (c: Partial<ShotCommand>, z = 25, until = 0) => { const e = engine(), b = newBall(); b.p.z = z; applyLaunch(b, kick({ ...neutralShot(), ...c }, b)); let t = 0, top = 0; while (b.p.z > until && t < 4) { e.step(b, DT, []); t += DT; top = Math.max(top, b.p.y); } return { x: b.p.x, y: b.p.y, t, top, speed: len3(b.v), b }; };

test('a dropped ball bounces to 40-60 % of its height and comes to rest', () => {
  const e = new PhysicsEngine(), b = newBall(); b.p.y = 2; let low = false, high = 0, t = 0; while (t < 12) { e.step(b, DT, []); t += DT; if (b.v.y > 0) low = true; else if (low && high > 0.3) break; if (low) high = Math.max(high, b.p.y); }
  assert.ok(high > 0.7 && high < 1.2, `bounce ${high}`); for (let i = 0; i < 900; i++) e.step(b, DT, []); assert.ok(kineticEnergy(b) < 0.01 && Math.abs(b.p.y - BALL.r) < 0.01);
});
test('a rolling ball loses speed as on grass', () => { const e = new PhysicsEngine(), b = newBall(); b.v.z = -10; b.w.x = -10 / BALL.r; for (let i = 0; i < 60 * 14; i++) e.step(b, DT, []); assert.ok(-b.p.z > 16 && -b.p.z < 46, `rolled ${-b.p.z}`); assert.ok(len3(b.v) < 0.05); });
test('side spin bends the ball by a believable amount and to the right side', () => {
  const r = fly({ technique: 'curve', side: 1, power: 0.85, elev: 16 * DEG }), l = fly({ technique: 'curve', side: -1, power: 0.85, elev: 16 * DEG }), n = fly({ technique: 'curve', side: 0, power: 0.85, elev: 16 * DEG });
  console.log(`   curve over 25 m: ${r.x.toFixed(2)} m in ${r.t.toFixed(2)} s, spin ${(len3(r.b.w) / 6.283).toFixed(1)} rev/s`);
  assert.ok(r.x > 1.6 && r.x < 5, `bend ${r.x}`); assert.ok(Math.abs(r.x + l.x) < 0.01); assert.ok(Math.abs(n.x) < 0.02);
});
test('backspin carries, topspin dips', () => { const a = fly({ technique: 'power', lift: 1, elev: 12 * DEG }), b = fly({ technique: 'power', lift: -1, elev: 12 * DEG }); assert.ok(a.y > b.y + 0.3, `${a.y} ${b.y}`); });
test('a knuckleball wanders, differs by seed and is repeatable', () => {
  const run = (s: number) => { const e = engine(), b = newBall(); b.p.z = 27; applyLaunch(b, kick({ ...neutralShot(), technique: 'knuckle', elev: 13 * DEG }, b)); b.wake = s; while (b.p.z > 0) e.step(b, DT, []); return b.p.x; };
  const L = [11111, 9254321, 77345671, 500331, 32112345].map(run); console.log('   knuckle sideways:', L.map(v => v.toFixed(2)).join(' ')); assert.ok(Math.max(...L) - Math.min(...L) > 0.4 && Math.max(...L.map(Math.abs)) < 2.5); assert.equal(run(11111), L[0]);
});
test('techniques differ', () => { const T = (['power', 'curve', 'knuckle', 'low', 'chip', 'outside', 'placed'] as const).map(technique => { const e = technique === 'chip' ? 38 : technique === 'low' ? 2 : 13, r = fly({ technique, power: 0.85, side: 0.8, elev: e * DEG }); console.log('  ', technique.padEnd(8), `t ${r.t.toFixed(2)} x ${r.x.toFixed(2)} y ${r.y.toFixed(2)} top ${r.top.toFixed(2)} v ${r.speed.toFixed(1)}`); return r.t.toFixed(2) + r.x.toFixed(1); }); assert.equal(new Set(T).size, 7); });
test('post and bar send the ball back, the net keeps it', () => {
  const e = engine(), shoot = (x: number, y: number, v: number) => { const b = newBall(); b.p.z = 6; b.p.x = x; b.p.y = y; b.v.z = -v; b.v.y = 9.81 * 6 / v / 2; let post = 0, net = 0; for (let i = 0; i < 150; i++) e.step(b, DT, [], c => { if (c.kind === 'post') post++; if (c.kind === 'net') net++; }); return { b, post, net }; };
  const p = shoot(GOAL.w / 2 + 0.06, 1, 30); assert.ok(p.post > 0 && p.b.p.z > 0, 'post'); const m = shoot(1, 1, 34); assert.ok(m.net > 0 && m.b.p.z < -0.3 && m.b.p.z > -2.9 && m.b.net === 1, `net ${m.b.p.z}`);
  const r = new Rng(5); for (let i = 0; i < 400; i++) { const q = shoot(r.range(-4.2, 4.2), r.range(0.2, 2.4), r.range(15, 45)); if (q.b.net) assert.ok(q.b.p.z > -3 && Math.abs(q.b.p.x) < 4.3, `through the net at ${q.b.p.x} ${q.b.p.z}`); }
  const side = newBall(); side.p.x = 6; side.p.z = -1; side.p.y = 0.5; side.v.x = -25; for (let i = 0; i < 90; i++) e.step(side, DT, []); assert.ok(side.p.x > GOAL.w / 2 - 0.4, 'side net from outside');
});
test('energy never grows by itself', () => { const e = engine(), r = new Rng(3); for (let k = 0; k < 60; k++) { const b = newBall(); b.p.y = 3; b.p.z = r.range(-3, 6); b.p.x = r.range(-6, 6); b.v.x = r.range(-20, 20); b.v.z = r.range(-30, 30); b.w.y = r.range(-80, 80); let E = kineticEnergy(b) + BALL.m * 9.81 * b.p.y; const E0 = E; for (let i = 0; i < 300; i++) { e.step(b, DT, []); E = kineticEnergy(b) + BALL.m * 9.81 * b.p.y; assert.ok(E < E0 * 1.02 + 0.5, `${E0} → ${E}`); } } });
