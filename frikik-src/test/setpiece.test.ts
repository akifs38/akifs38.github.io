import test from 'node:test';
import assert from 'node:assert/strict';
import { GOAL } from '../src/shared/constants.ts';
import { Packer, Rng } from '../src/shared/math.ts';
import { Phase, SetPieceSim, type SetPieceKind, type Spot } from '../src/shared/sim/SetPieceSim.ts';
import { LEVELS } from '../src/shared/systems/Keeper.ts';
import { neutralShot, type ShotCommand } from '../src/shared/systems/ShootingSystem.ts';
import { aimAt, overWall } from './lib/aim.ts';

export function play(kind: SetPieceKind, level: typeof LEVELS[number], seed: number, spot: Spot, c: ShotCommand) { const s = new SetPieceSim({ kind, level, seed, humanKeeper: false }); s.place(spot); for (let i = 0; i < 40; i++) s.step(); assert.ok(s.shoot(c)); let n = 0; while (s.phase !== Phase.Done && n++ < 700) s.step(); assert.ok(s.report, 'a shot always ends'); return s; }

const N = 160;
for (const level of LEVELS) test(`free kicks against a ${level} goalkeeper`, () => {
  const r = new Rng(9), o: Record<string, number> = {}, top: Record<string, number> = {};
  for (let i = 0; i < N; i++) { const spot = { x: r.range(-9, 9), z: r.range(18, 27), wall: 0 }; spot.wall = 4; const far = -Math.sign(spot.x || 1), corner = r.next() < 0.5, s = play('freekick', level, i * 7 + 1, spot, overWall(spot, (corner ? far : -far) * r.range(2.5, 3.3), r.range(1.3, 2.1), 'curve', (corner ? far : -far) * r.range(0.4, 1))), k = s.report!.outcome; o[k] = (o[k] ?? 0) + 1; top[k] = 1; }
  const g = (o.goal ?? 0) / N; console.log(`   ${level}: goal ${(g * 100).toFixed(0)} %`, JSON.stringify(o)); const [a, b] = ({ beginner: [0.4, 0.8], intermediate: [0.28, 0.65], advanced: [0.18, 0.5], professional: [0.1, 0.4] } as const)[level]; assert.ok(g >= a && g <= b, `${g}`);
});
for (const level of LEVELS) test(`penalties against a ${level} goalkeeper`, () => { const r = new Rng(4), o: Record<string, number> = {}; for (let i = 0; i < N; i++) { const spot = { x: 0, z: 11, wall: 0 }, side = r.next() < 0.5 ? -1 : 1, s = play('penalty', level, i * 13 + 5, spot, aimAt(spot, side * r.range(1.8, 3.2), r.range(0.3, 1.9), 'placed', 0, r.range(0.6, 0.95))), k = s.report!.outcome; o[k] = (o[k] ?? 0) + 1; } const g = (o.goal ?? 0) / N; console.log(`   ${level}: goal ${(g * 100).toFixed(0)} %`, JSON.stringify(o)); assert.ok(g > 0.55 && g < 0.95, `${g}`); });
test('lazy shots at the goalkeeper are saved', () => { let saved = 0; for (let i = 0; i < 60; i++) { const spot = { x: 0, z: 20, wall: 0 }, s = play('freekick', 'advanced', i + 3, spot, aimAt(spot, (i % 7 - 3) * 0.3, 1.2, 'placed', 0, 0.8)); if (s.report!.outcome === 'save') saved++; } console.log('   saved', saved, '/ 60'); assert.ok(saved > 50, `${saved}`); });
test('the wall blocks low shots through it', () => { let wall = 0; for (let i = 0; i < 40; i++) { const spot = { x: 5, z: 21, wall: 5 }, s = play('freekick', 'advanced', i, spot, aimAt(spot, 2.6, 0.7, 'power', 0, 0.9)); if (s.report!.outcome === 'wall' || (s as unknown as { touched: number }).touched & 4) wall++; } console.log('   blocked', wall, '/ 40'); assert.ok(wall > 28, `${wall}`); });
test('same seed and input give the same result, and a snapshot restores the state', () => {
  const spot = { x: -6, z: 23, wall: 4 }, c = aimAt(spot, 2.9, 1.9, 'curve', 1, 0.9), a = play('freekick', 'advanced', 77, spot, c), b = play('freekick', 'advanced', 77, spot, c); assert.deepEqual(a.report, b.report);
  const s = new SetPieceSim({ kind: 'freekick', level: 'advanced', seed: 3, humanKeeper: true }), q = new SetPieceSim({ kind: 'freekick', level: 'advanced', seed: 3, humanKeeper: true }); s.place(spot); q.place(spot); s.shoot(c); for (let i = 0; i < 80; i++) s.step({ x: 1, z: 0, dive: i === 70 ? { x: 2.5, y: 1.5 } : null }); const buf: number[] = []; s.pack(new Packer(buf, true)); q.pack(new Packer(new Float64Array(buf), false)); for (let i = 0; i < 90; i++) { s.step(); q.step(); } assert.ok(Math.abs(s.ball.p.x - q.ball.p.x) < 1e-9 && Math.abs(s.keeper.c.x - q.keeper.c.x) < 1e-9); console.log('   snapshot numbers:', buf.length);
});
test('bad commands are refused or limited', () => { const s = new SetPieceSim({ kind: 'freekick', level: 'advanced', seed: 1, humanKeeper: false }); for (const x of [null, {}, { technique: 'laser' }, { ...neutralShot(), power: NaN }, { ...neutralShot(), yaw: 'x' }]) assert.equal(s.shoot(x), false); assert.equal(s.shoot({ ...neutralShot(), power: 99 }), true); assert.equal(s.shot!.power, 1); assert.ok(GOAL.w > 7); });
