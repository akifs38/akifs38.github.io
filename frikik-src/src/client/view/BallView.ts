import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DataTexture, DoubleSide, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, NoColorSpace, Quaternion, RGBAFormat, SphereGeometry, SRGBColorSpace, Vector3, type Camera } from 'three';
import { BALL } from '../../shared/constants.ts';
import type { Ball } from '../../shared/physics/PhysicsEngine.ts';

export const BALLS = ['Klasik', 'Turnuva', 'Neon'] as const;
/** the 32-panel ball: every texel looks up its panel among 12 pentagons and 20 hexagons */
function paint(style: number, w = 1024, h = 512): { map: DataTexture; bump: DataTexture } {
  const f = (1 + Math.sqrt(5)) / 2, P: Vector3[] = [], H: Vector3[] = []; for (const a of [-1, 1]) for (const b of [-f, f]) P.push(new Vector3(0, a, b).normalize(), new Vector3(a, b, 0).normalize(), new Vector3(b, 0, a).normalize());
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (P[i]!.dot(P[j]!) > 0.4 && P[j]!.dot(P[k]!) > 0.4 && P[i]!.dot(P[k]!) > 0.4) H.push(new Vector3().add(P[i]!).add(P[j]!).add(P[k]!).normalize());
  const L = [...P, ...H], ad = L.map((_, i) => i < 12 ? 0.9393 : 0.9341).map(v => Math.acos(v)), D = new Uint8Array(w * h * 4), B = new Uint8Array(w * h * 4), col = [['#f5f6f4', '#17191c', '#17191c'], ['#f6f7f8', '#d3213a', '#1c49c9'], ['#d8ff4a', '#14202b', '#ff5a36']][style]!.map(c => new Color().setStyle(c)), out = new Color();
  for (let y = 0; y < h; y++) { const t = (y + 0.5) / h * Math.PI, st = Math.sin(t), ct = Math.cos(t); for (let x = 0; x < w; x++) {
    const a = (x + 0.5) / w * Math.PI * 2, X = -Math.cos(a) * st, Y = ct, Z = Math.sin(a) * st; let m1 = -9, m2 = -9, n = 0; for (let i = 0; i < 32; i++) { const q = L[i]!, d = q.x * X + q.y * Y + q.z * Z, e = i < 12 ? d * 1.0 : d * 0.9945 + 0.0; if (e > m1) { m2 = m1; m1 = e; n = i; } else if (e > m2) m2 = e; } const seam = Math.min(1, (m1 - m2) / 0.022), k = (y * w + x) * 4, pent = n < 12; let c = pent ? col[1]! : col[0]!;
    if (style === 1) { const g = L[n]!, u = Math.atan2(Y - g.y, X - g.x + (Z - g.z) * 0.7), s = Math.sin(u * 3 + n) > 0.62 && Math.acos(Math.min(1, m1)) > ad[n]! * 0.15; c = pent ? (n % 2 ? col[1]! : col[2]!) : s ? (n % 2 ? col[2]! : col[1]!) : col[0]!; } if (style === 2 && !pent && n % 3 === 0) c = col[2]!;
    out.copy(c).multiplyScalar(0.45 + 0.55 * seam); out.convertLinearToSRGB(); D[k] = out.r * 255; D[k + 1] = out.g * 255; D[k + 2] = out.b * 255; D[k + 3] = 255; const v = 120 + 135 * Math.sqrt(seam); B[k] = B[k + 1] = B[k + 2] = v; B[k + 3] = 255;
  } }
  const mk = (d: Uint8Array, s: boolean): DataTexture => { const q = new DataTexture(d, w, h, RGBAFormat); q.colorSpace = s ? SRGBColorSpace : NoColorSpace; q.generateMipmaps = true; q.minFilter = LinearMipmapLinearFilter; q.magFilter = LinearFilter; q.anisotropy = 4; q.flipY = false; q.needsUpdate = true; return q; }; return { map: mk(D, true), bump: mk(B, false) };
}
const N = 26;
export class BallView {
  readonly group = new Group(); readonly mesh: Mesh; private readonly mat = new MeshStandardMaterial({ roughness: 0.34, metalness: 0 }); private readonly spin = new Quaternion(); private readonly dq = new Quaternion(); private readonly axis = new Vector3(); private trail: Mesh; private readonly pts: Vector3[] = []; private readonly tp: Float32Array; private readonly ta: Float32Array; readonly offset = new Vector3(); private style = -1;
  constructor() {
    this.mesh = new Mesh(new SphereGeometry(BALL.r, 40, 28), this.mat); this.mesh.castShadow = true; const g = new BufferGeometry(); this.tp = new Float32Array(N * 6); this.ta = new Float32Array(N * 6); g.setAttribute('position', new BufferAttribute(this.tp, 3)); g.setAttribute('color', new BufferAttribute(this.ta, 3)); const ix: number[] = []; for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
    this.trail = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false })); this.trail.frustumCulled = false; this.group.add(this.mesh, this.trail);
  }
  dress(style: number): void { if (style === this.style) return; this.style = style; this.mat.map?.dispose(); this.mat.bumpMap?.dispose(); const t = paint(style); this.mat.map = t.map; this.mat.bumpMap = t.bump; this.mat.bumpScale = 0.9; this.mat.needsUpdate = true; }
  clearTrail(): void { this.pts.length = 0; this.trail.visible = false; }
  update(dt: number, b: Ball, cam: Camera): void {
    const { mesh: m } = this; m.position.set(b.p.x + this.offset.x, Math.max(BALL.r, b.p.y + this.offset.y), b.p.z + this.offset.z); const w = Math.hypot(b.w.x, b.w.y, b.w.z); if (w > 0.01) { this.axis.set(b.w.x / w, b.w.y / w, b.w.z / w); this.spin.premultiply(this.dq.setFromAxisAngle(this.axis, w * dt)); }
    // contact flattens the ball along its flight for a few frames
    const v = Math.hypot(b.v.x, b.v.y, b.v.z), q = b.squash; if (q > 0.02 && v > 1) { this.axis.set(b.v.x / v, b.v.y / v, b.v.z / v); m.quaternion.setFromUnitVectors(UP, this.axis); m.scale.set(1 + q * 0.13, 1 - q * 0.24, 1 + q * 0.13); } else { m.quaternion.copy(this.spin); m.scale.setScalar(1); }
    this.pts.unshift(m.position.clone()); if (this.pts.length > N) this.pts.length = N; const on = v > 9 && this.pts.length > 3; this.trail.visible = on; if (!on) return; const e = cam.position, k = Math.min(1, (v - 9) / 16) * 0.2;
    for (let i = 0; i < N; i++) { const p = this.pts[Math.min(i, this.pts.length - 1)]!, n = this.pts[Math.min(i + 1, this.pts.length - 1)]!, dx = p.x - n.x, dy = p.y - n.y, dz = p.z - n.z, ex = e.x - p.x, ey = e.y - p.y, ez = e.z - p.z; let sx = dy * ez - dz * ey, sy = dz * ex - dx * ez, sz = dx * ey - dy * ex; const l = Math.hypot(sx, sy, sz) || 1, r = BALL.r * 0.72 * (1 - i / N) / l; sx *= r; sy *= r; sz *= r; const c = k * (1 - i / N) ** 1.6; this.tp.set([p.x + sx, p.y + sy, p.z + sz, p.x - sx, p.y - sy, p.z - sz], i * 6); this.ta.fill(c, i * 6, i * 6 + 6); }
    this.trail.geometry.attributes.position!.needsUpdate = true; this.trail.geometry.attributes.color!.needsUpdate = true;
  }
}
const UP = new Vector3(0, 1, 0);
