export interface V3 { x: number; y: number; z: number }
export const v3 = (x = 0, y = 0, z = 0): V3 => ({ x, y, z });
export const set3 = (o: V3, x: number, y: number, z: number): V3 => { o.x = x; o.y = y; o.z = z; return o; };
export const copy3 = (o: V3, a: V3): V3 => { o.x = a.x; o.y = a.y; o.z = a.z; return o; };
export const len3 = (a: V3): number => Math.hypot(a.x, a.y, a.z);
export const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (t: number): number => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** 0 → 1 as v goes from a to b, clamped */
export const ramp = (v: number, a: number, b: number): number => clamp((v - a) / (b - a), 0, 1);
export const wrapAngle = (a: number): number => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };
export const turnTo = (a: number, b: number, max: number): number => a + clamp(wrapAngle(b - a), -max, max);
export const approach = (a: number, b: number, d: number): number => a < b ? Math.min(b, a + d) : Math.max(b, a - d);
export const DEG = Math.PI / 180;

/** Small seeded generator. The state is one integer, so it travels with a snapshot. */
export class Rng {
  s: number;
  constructor(seed = 1) { this.s = seed >>> 0; }
  next(): number { this.s = (this.s + 0x6d2b79f5) >>> 0; let t = this.s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  /** normal distribution, cut at 2.5 sigma */
  gauss(sigma = 1): number { const u = Math.sqrt(-2 * Math.log(1 - this.next())) * Math.cos(6.283185307179586 * this.next()); return clamp(u, -2.5, 2.5) * sigma; }
}

/** Sequential number buffer used for snapshots: the same list of fields is written and read in one place. */
export class Packer {
  i = 0;
  constructor(public a: number[] | Float32Array | Float64Array, public writing: boolean) { }
  n(v: number): number { if (this.writing) { (this.a as number[])[this.i++] = v; return v; } return this.a[this.i++]!; }
  v(o: V3): void { o.x = this.n(o.x); o.y = this.n(o.y); o.z = this.n(o.z); }
}
/** 32-bit integers do not fit a float32; send them as two 16-bit halves */
export const packInt = (p: Packer, v: number): number => { const hi = p.n(v >>> 16), lo = p.n(v & 65535); return ((hi << 16) | lo) >>> 0; };
