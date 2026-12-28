import { BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BALL } from '../../shared/constants.ts';
import type { Ball, Goal } from '../../shared/physics/PhysicsEngine.ts';
import { canvasTexture } from './Pitch.ts';

interface Panel { nx: number; ny: number; p: Float32Array; o: Float32Array; home: Float32Array; pin: Uint8Array; rx: number; ry: number; geo: BufferGeometry }
/** Goal frame and a net made of four hanging sheets of cloth (Verlet). The ball in the physics engine pushes them; they never push back. */
export class GoalView {
  readonly group = new Group(); private panels: Panel[] = []; private awake = 0;
  constructor(private readonly goal: Goal) {
    const { size: q, dir, z } = goal, hw = q.w / 2, r = q.post, white = new MeshStandardMaterial({ color: '#f4f6f6', roughness: 0.28, metalness: 0.05 }), post = (x: number): BufferGeometry => new CylinderGeometry(r, r, q.h + r * 2, 20).translate(x, (q.h + r * 2) / 2, 0), bar = new CylinderGeometry(r, r, q.w + r * 4, 20).rotateZ(Math.PI / 2).translate(0, q.h + r, 0);
    const frame = new Mesh(mergeGeometries([post(-hw - r), post(hw + r), bar])!, white); frame.castShadow = frame.receiveShadow = true; const grey = new MeshStandardMaterial({ color: '#8d959b', roughness: 0.5, metalness: 0.6 }), rod = (a: [number, number, number], b: [number, number, number], rr = 0.02): BufferGeometry => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz), g = new CylinderGeometry(rr, rr, l, 8); g.rotateX(Math.PI / 2); g.lookAt(new Vector3(dx, dy, dz)); return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
    const T = -q.top * dir, B = -q.bottom * dir, back = new Mesh(mergeGeometries([-1, 1].flatMap(s => [rod([s * (hw + r), q.h, 0], [s * (hw + r), q.h, T]), rod([s * (hw + r), q.h, T], [s * (hw + r), 0.03, B]), rod([s * (hw + r), 0.03, 0], [s * (hw + r), 0.03, B])]).concat(rod([-hw, 0.03, B], [hw, 0.03, B])))!, grey); back.castShadow = true;
    const cell = 0.12, tex = canvasTexture(64, 64, g => { g.clearRect(0, 0, 64, 64); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 5); g.fillRect(0, 0, 5, 64); }); tex.wrapS = tex.wrapT = RepeatWrapping; tex.colorSpace = SRGBColorSpace; tex.anisotropy = 8; const cloth = new MeshStandardMaterial({ map: tex, color: '#eef2f2', transparent: true, side: DoubleSide, roughness: 0.9, depthWrite: false, alphaTest: 0.02 });
    const make = (nx: number, ny: number, f: (u: number, v: number) => [number, number, number], pin: (i: number, j: number) => boolean, w: number, h: number): void => { const n = (nx + 1) * (ny + 1), p = new Float32Array(n * 3), uv = new Float32Array(n * 2), pn = new Uint8Array(n), idx: number[] = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = j * (nx + 1) + i; p.set(f(i / nx, j / ny), k * 3); uv[k * 2] = i / nx * w / cell; uv[k * 2 + 1] = j / ny * h / cell; pn[k] = pin(i, j) ? 1 : 0; if (i < nx && j < ny) idx.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1); } const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(p, 3)); geo.setAttribute('uv', new BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); geo.computeBoundingSphere(); geo.boundingSphere!.radius += 1; const m = new Mesh(geo, cloth); m.renderOrder = 2; this.group.add(m); this.panels.push({ nx, ny, p, o: p.slice(), home: p.slice(), pin: pn, rx: w / nx, ry: h / ny, geo }); };
    const slope = Math.hypot(q.h, q.bottom - q.top); make(30, 10, (u, v) => [-hw + u * q.w, q.h * (1 - v), T + (B - T) * v], (i, j) => j === 0 && i % 3 === 0 || j === 10 || i === 0 || i === 30, q.w, slope); make(24, 4, (u, v) => [-hw + u * q.w, q.h + 0.02 - Math.sin(v * Math.PI) * 0.05, T * v], (i, j) => j === 0 || i === 0 || i === 24 || (j === 4 && i % 3 === 0), q.w, q.top);
    for (const s of [-1, 1]) make(8, 8, (u, v) => [s * (hw + r * 0.5), q.h * (1 - v), (T + (B - T) * v) * u], (i, j) => i === 0 || j === 0 || j === 8 || i === 8, (q.top + q.bottom) / 2, q.h);
    this.group.add(frame, back); this.group.position.z = z;
  }
  step(dt: number, b: Ball): void {
    const { goal: g } = this, bz = b.p.z - g.z, d = bz * g.dir, near = d < 0.35 && d > -3 && Math.abs(b.p.x) < g.size.w / 2 + 1 && b.p.y < g.size.h + 1, sp = Math.abs(b.v.x) + Math.abs(b.v.y) + Math.abs(b.v.z); if (near && sp > 0.4) this.awake = 2.4; if (this.awake <= 0) return; this.awake -= dt; const h = Math.min(dt, 1 / 40), R = BALL.r + 0.035;
    for (const P of this.panels) {
      const { p, o, home, pin, nx, ny } = P, W = nx + 1; for (let i = 0; i < pin.length; i++) { if (pin[i]) continue; const k = i * 3; for (let a = 0; a < 3; a++) { const v = (p[k + a]! - o[k + a]!) * 0.965; o[k + a] = p[k + a]!; p[k + a]! += v + (home[k + a]! - p[k + a]!) * 34 * h * h; } p[k + 1]! -= 1.6 * h * h; }
      for (let it = 0; it < 3; it++) {
        const link = (a: number, c: number, r: number): void => { const A = a * 3, C = c * 3, x = p[C]! - p[A]!, y = p[C + 1]! - p[A + 1]!, z = p[C + 2]! - p[A + 2]!, l = Math.hypot(x, y, z); if (l <= r * 1.02) return; const k = (l - r) / l / 2, wa = pin[a] ? 0 : pin[c] ? 2 : 1, wc = pin[c] ? 0 : pin[a] ? 2 : 1; p[A]! += x * k * wa; p[A + 1]! += y * k * wa; p[A + 2]! += z * k * wa; p[C]! -= x * k * wc; p[C + 1]! -= y * k * wc; p[C + 2]! -= z * k * wc; };
        for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = j * W + i; if (i < nx) link(k, k + 1, P.rx * 1.045); if (j < ny) link(k, k + W, P.ry * 1.045); }
        if (near) for (let i = 0; i < pin.length; i++) { if (pin[i]) continue; const k = i * 3, x = p[k]! - b.p.x, y = p[k + 1]! - b.p.y, z = p[k + 2]! - bz, l = Math.hypot(x, y, z), rr = R + Math.max(P.rx, P.ry) * 0.45; if (l < rr && l > 1e-4) { const f = (rr - l) / l; p[k]! += x * f; p[k + 1]! += y * f; p[k + 2]! += z * f; } }
      }
      P.geo.attributes.position!.needsUpdate = true; P.geo.computeVertexNormals();
    }
  }
  reset(): void { for (const P of this.panels) { P.p.set(P.home); P.o.set(P.home); P.geo.attributes.position!.needsUpdate = true; } this.awake = 0.1; }
  dispose(): void { this.group.removeFromParent(); const seen = new Set<object>(); this.group.traverse(o => { const m = o as Mesh; if (!m.isMesh) return; m.geometry.dispose(); const a = m.material as MeshStandardMaterial; if (seen.has(a)) return; seen.add(a); a.map?.dispose(); a.alphaMap?.dispose(); a.dispose(); }); }
}
