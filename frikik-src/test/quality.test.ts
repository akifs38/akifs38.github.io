import test from 'node:test';
import assert from 'node:assert/strict';
import { dprRange, QUALITY } from '../src/client/view/quality.ts';

const px = (d: number, w: number, h: number): number => d * d * w * h;
test('a large tablet never draws more than the pixel budget', () => {
  for (const [w, h, d] of [[1250, 780, 2], [1000, 624, 2.5], [1180, 820, 2], [1366, 1024, 2]] as const) for (const q of ['low', 'medium', 'high'] as const) { const [floor, top] = dprRange(q, w, h, d); assert.ok(px(top, w, h) <= QUALITY[q].pixels + 1, `${q} ${w}x${h}`); assert.ok(floor <= top); }
});
test('phones keep the sharpness they had', () => {
  for (const [w, h, d] of [[844, 390, 3], [390, 844, 3], [734, 315, 3], [360, 740, 3]] as const) { assert.equal(dprRange('low', w, h, d)[1], 1.25); assert.equal(dprRange('medium', w, h, d)[1], 1.75); }
});
test('only the low level may go under one pixel per CSS pixel', () => { assert.equal(dprRange('low', 1250, 780, 2)[0], 0.7); assert.equal(dprRange('medium', 1250, 780, 2)[0], 1); });
