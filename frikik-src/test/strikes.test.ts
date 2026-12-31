import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STRIKES, FIELDS, START, END, sampleStrike, newStrike, type StrikeId } from '../src/client/view/strikes.ts';
import { TECHNIQUES } from '../src/shared/systems/ShootingSystem.ts';

const ids = Object.keys(STRIKES) as StrikeId[], at = (id: StrikeId, u: number) => ({ ...sampleStrike(newStrike(), id, u) });

test('every technique has its own complete strike', () => {
  for (const k of TECHNIQUES) assert.ok(k in STRIKES, k);
  for (const id of ids) for (const f of FIELDS) { assert.equal(STRIKES[id][f].length, 12, `${id}.${f}`); assert.ok(STRIKES[id][f].every(Number.isFinite), `${id}.${f}`); }
});

test('the knee is bent before the touch, snaps open through the ball, and the leg rises after it', () => {
  for (const id of ids) {
    const back = at(id, -0.07), hit = at(id, 0), after = at(id, 0.06);
    assert.ok(back.kn > hit.kn + 15, `${id}: knee ${back.kn} → ${hit.kn}`); assert.ok(hit.kn > after.kn, `${id}: knee still opening at the touch`); assert.ok(hit.hf > back.hf && after.hf > hit.hf, `${id}: thigh swings forward`);
  }
});

test('no joint jumps from one frame to the next', () => {
  const most = 34; /* degrees in 1/60 s: 2000 °/s, a hard kick opens the knee at about 1500 */
  for (const id of ids) { let a = at(id, START); for (let u = START + 1 / 60; u <= END; u += 1 / 60) { const b = at(id, u); for (const f of FIELDS) { const d = Math.abs(b[f] - a[f]), m = /^[xy]$|^[AB]/.test(f) ? 0.2 : most; assert.ok(d <= m, `${id}.${f} at ${u.toFixed(2)}: ${d.toFixed(2)}`); } a = b; } }
});
