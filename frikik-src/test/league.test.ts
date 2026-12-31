import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALAN, BOY, Mac } from '../src/shared/league/mac.js';
import { fixture, readSeason, record, WEEKS } from '../src/shared/league/season.ts';
import { FIKSTUR, puan } from '../src/shared/league/takim.js';
import { awayKit, teamKit, teamMarks } from '../src/client/view/kit.ts';

test('a season: my result goes to my side of the table, every team plays once a week, six weeks end it', () => {
  for (let t = 0; t < 4; t++) {
    let s = readSeason({ t, zor: 1, lig: [], oynadi: 1 }); const met = new Map<number, number>(); for (let w = 0; w < WEEKS; w++) { const f = fixture(s)!; assert.equal(f.week, w); assert.ok(f.home === t || f.away === t); met.set(f.rival, (met.get(f.rival) ?? 0) + 1); s = record(s, 2, 0, () => 0.5); }
    assert.equal(fixture(s), null); assert.deepEqual([...met.values()], [2, 2, 2]); const T = puan(s.lig); assert.equal(T[0]!.t, t); assert.equal(T[0]!.p, WEEKS * 3); assert.equal(T[0]!.a, 12); assert.ok(T.every(r => r.o === WEEKS)); assert.equal(record(s, 9, 0), s);
  }
});
test('a season left by the first version of the game goes on, a damaged one starts anew', () => {
  const old = readSeason({ t: 2, zor: 2, lig: [[[1, 0], [2, 2]]], oynadi: 1, pres: 1, sus: 1 }); assert.equal(old.lig.length, 1); assert.equal(old.zor, 2); assert.equal(fixture(old)!.week, 1);
  for (const bad of [null, 'x', { t: 7 }, { t: 1, lig: [[[1, 0]]] }, { t: 1, lig: [[[1, 'a'], [0, 0]]] }, { t: 1, lig: Array(9).fill([[0, 0], [0, 0]]) }]) assert.equal(readSeason(bad).lig.length, 0); assert.equal(readSeason({ t: 7 }).t, null); assert.equal(FIKSTUR.length, WEEKS);
});
test('kits: the two teams and their marks on the dark board can be told apart', () => {
  const rgb = (h: string): number[] => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), far = (a: string, b: string): number => { const p = rgb(a), q = rgb(b); return Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!); };
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if (a !== b) { const A = teamKit(a), B = teamKit(b, awayKit(a, b)), [p, q] = teamMarks(A, B); assert.ok(far(A.shirt, B.shirt) > 95, `${a}-${b} shirts ${A.shirt} ${B.shirt}`); assert.ok(far(p, q) > 90, `${a}-${b} marks ${p} ${q}`); assert.ok(far(p, '#0a0e14') > 90 && far(q, '#0a0e14') > 90, `${a}-${b} on the board ${p} ${q}`); }
});
test('a frame holds what the picture needs: speed, direction of a strike', () => {
  const M = new Mac({ zor: 1, oto: 2, tohum: 3, sure: 30 }), k = new Float32Array(BOY); for (let i = 0; i < 400; i++) M.adim(); M.yaz(k); M.o.forEach((p, n) => { const j = 3 + n * ALAN; assert.ok(Math.abs(k[j]! - p.x) < 1e-3 && Math.abs(k[j + 9]! - p.vx) < 1e-3 && Math.abs(k[j + 10]! - p.vz) < 1e-3 && Number.isFinite(k[j + 11]!)); });
});
