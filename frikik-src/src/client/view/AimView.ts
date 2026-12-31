import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Path, type PerspectiveCamera, PlaneGeometry, Quaternion, RingGeometry, ShaderMaterial, Shape, ShapeGeometry, Vector3 } from 'three';
import type { Ball } from '../../shared/physics/PhysicsEngine.ts';
import type { SetPieceSim } from '../../shared/sim/SetPieceSim.ts';
import { predictPath, type ShotCommand } from '../../shared/systems/ShootingSystem.ts';
import { MatchSim } from '../../shared/sim/MatchSim.ts';

export interface Spot { x: number; z: number; color: string; size: number }
const MAX = 90;
/** a triangle that points down, its tip at the origin */
const tri = (w: number, h: number, y: number): [number, number][] => [[0, y], [w, y + h], [-w, y + h]];
const flat = (color: string, order: number): MeshBasicMaterial => { const m = new MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false, side: DoubleSide, fog: false, toneMapped: false }); m.userData.order = order; return m; };
/** Aiming help: the path is computed by the same solver that will fly the ball, without the shooter's own error. */
export class AimView {
  readonly group = new Group(); private readonly line: Mesh; private readonly pos = new Float32Array(MAX * 6); private readonly a = new Float32Array(MAX * 2); private path: number[] = []; private readonly mark: Mesh; private key = ''; /** where the untouched ball would cross the goal line */ readonly target = new Vector3(); valid = false; topAtWall = 0; private readonly spots: InstancedMesh; private readonly arrow: Mesh;
  constructor() {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(this.pos, 3)); g.setAttribute('aK', new BufferAttribute(this.a, 1)); const ix: number[] = []; for (let i = 0; i < MAX - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
    this.line = new Mesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uC: { value: new Color('#c8f560') }, uT: { value: 0 } }, vertexShader: 'attribute float aK; varying float vK; void main(){ vK=aK; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float vK; uniform vec3 uC; uniform float uT; void main(){ float d=fract(vK*16.-uT*1.1); float a=(1.-vK)*smoothstep(0.,.05,vK)*(.34+.5*smoothstep(.55,.5,abs(d-.5)*1.6)); gl_FragColor=vec4(uC,a*.8);\n#include <colorspace_fragment>\n }' })); this.line.frustumCulled = false; this.line.renderOrder = 5;
    this.mark = new Mesh(new RingGeometry(0.16, 0.2, 40), new MeshBasicMaterial({ color: '#c8f560', transparent: true, opacity: 0.85, depthTest: false, side: DoubleSide, fog: false, toneMapped: false })); this.mark.renderOrder = 6; const c = new RingGeometry(0.42, 0.5, 40); c.rotateX(-Math.PI / 2); this.spots = new InstancedMesh(c, new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false, fog: false, blending: AdditiveBlending }), 4); this.spots.count = 0; this.spots.frustumCulled = false; this.arrow = new Mesh(new PlaneGeometry(1.7, 0.42).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#c8f560', transparent: true, opacity: 0.55, depthWrite: false, fog: false, toneMapped: false })); this.arrow.visible = false; this.group.add(this.line, this.mark, this.spots, this.arrow); this.hide();
  }
  // ---- who gets the pass: a small triangle over his head, full when the way is free, hollow when somebody can cut it out
  private readonly to = new Group(); private full!: Mesh; private open!: Mesh; private readonly way = new Group(); private planAt = 0; private who = -1; private clear = true; private shown = 0;
  private marker(): void {
    const sh = (p: [number, number][]): Shape => { const s = new Shape(); p.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; }, back = sh(tri(0.4, 0.48, -0.08)), body = sh(tri(0.27, 0.33, 0)), ring = sh(tri(0.27, 0.33, 0)), hole = new Path(); tri(0.13, 0.16, 0.11).reverse().forEach(([x, y], i) => i ? hole.lineTo(x, y) : hole.moveTo(x, y)); hole.closePath(); ring.holes.push(hole);
    const make = (s: Shape, c: string, o: number): Mesh => { const m = new Mesh(new ShapeGeometry(s), flat(c, o)); m.renderOrder = o; return m; }, dark = make(back, '#0c1410', 8); (dark.material as MeshBasicMaterial).opacity = 0.75; this.full = make(body, '#c8f560', 9); this.open = make(ring, '#ffb03a', 9); this.to.add(dark, this.full, this.open);
    // when he is outside the picture the same triangle lies in front of the man on the ball and points at him
    const dart = (w: number, tip: number, tail: number, n: number): Shape => sh([[0, tip], [w, tail], [0, tail - n], [-w, tail]]), lie = (s: Shape, c: string, o: number): Mesh => { const m = make(s, c, o); m.geometry.rotateX(Math.PI / 2); return m; }; this.way.add(lie(dart(0.3, -0.16, 0.76, 0.16), '#0c1410', 8), lie(dart(0.19, 0, 0.64, 0.17), '#c8f560', 9)); this.to.visible = this.way.visible = false; this.group.add(this.to, this.way);
  }
  /** `dt` in seconds; offsets: the smoothing of the online view */
  pass(s: MatchSim | null, me: number, cam: PerspectiveCamera, dt: number, offsets?: { x: number; z: number }[]): void {
    this.planAt -= dt; if (!s) { this.who = -1; this.shown = 0; } else if (this.planAt <= 0) { this.planAt = 0.09; const q = s.passPlan(me); this.who = q ? q.to : -1; if (q) this.clear = q.risk < (this.clear ? 0.75 : 0.6); }
    const m = s && this.who >= 0 ? s.players[this.who] : undefined, p = s?.players[s.active[me as 0 | 1]]; if (!m || !p || m === p) { this.mate(null, null, this.clear, cam, dt); return; } const o = offsets?.[m.id], u = offsets?.[p.id]; this.mate({ x: m.x + (o?.x ?? 0), y: m.y, z: m.z + (o?.z ?? 0) }, { x: p.x + (u?.x ?? 0), z: p.z + (u?.z ?? 0) }, this.clear, cam, dt);
  }
  /** marks the man who would get the pass from `p`; clear: nobody is likely to cut it out */
  mate(m: { x: number; y: number; z: number } | null, p: { x: number; z: number } | null, clear: boolean, cam: PerspectiveCamera, dt: number): void {
    if (!this.full) this.marker(); this.shown = m && p ? Math.min(1, this.shown + dt * 9) : 0; if (!m || !p || !this.shown) { this.to.visible = this.way.visible = false; return; }
    const { x, z } = m; Vv.set(x, 2.12 + m.y, z); const far = Vv.distanceTo(cam.position), n = Vv.clone().project(cam), out = Math.abs(n.x) > 0.94 || n.y > 0.8 || n.y < -0.96 || n.z > 1; this.to.visible = !out; this.way.visible = out;
    if (!out) { this.to.position.copy(Vv); this.to.quaternion.copy(cam.quaternion); this.to.scale.setScalar(this.shown * Math.max(0.7, far * 0.052)); this.full.visible = clear; this.open.visible = !clear; }
    else { const a = Math.atan2(x - p.x, z - p.z); this.way.position.set(p.x + Math.sin(a) * 1.9, 0.06, p.z + Math.cos(a) * 1.9); this.way.rotation.y = a + Math.PI; this.way.scale.setScalar(this.shown * 1.7); (this.way.children[1] as Mesh<BufferGeometry, MeshBasicMaterial>).material.color.set(clear ? '#c8f560' : '#ffb03a'); }
  }
  hide(): void { this.line.visible = this.mark.visible = false; this.key = ''; this.valid = false; }
  /** reach: how much of the flight is shown, 0-1 */
  show(s: SetPieceSim, c: ShotCommand, reach: number, eye: Vector3, now: number): void {
    const k = [c.technique, c.power, c.yaw, c.elev, c.side, c.lift, c.run, s.spot.x, s.spot.z].join(); if (k !== this.key) { this.key = k; predictPath(s.engine, s.ball as Ball, c, 150, 1, this.path); this.measure(s); } const n = this.path.length / 3; (this.line.material as ShaderMaterial).uniforms.uT!.value = now; let end = 1; while (end < n - 1 && end < 140 && this.path[end * 3 + 2]! > 0 && this.path[end * 3 + 5]! < this.path[end * 3 + 2]!) end++; const last = Math.max(2, end * reach), f = new Vector3(), p = new Vector3(), q = new Vector3(), r = new Vector3();
    for (let i = 0; i < MAX; i++) { const u = i / (MAX - 1), x = Math.min(n - 1.001, u * last), j = Math.floor(x), w = x - j, at = (o: Vector3, m: number): Vector3 => o.set(this.path[m * 3]!, this.path[m * 3 + 1]!, this.path[m * 3 + 2]!); at(p, j).lerp(at(q, Math.min(n - 1, j + 1)), w); f.copy(q).sub(at(r, j)); q.copy(eye).sub(p); f.cross(q).normalize().multiplyScalar(0.012 + q.length() * 0.0011); this.pos.set([p.x + f.x, p.y + f.y, p.z + f.z, p.x - f.x, p.y - f.y, p.z - f.z], i * 6); this.a[i * 2] = this.a[i * 2 + 1] = u; }
    this.line.geometry.attributes.position!.needsUpdate = true; this.line.geometry.attributes.aK!.needsUpdate = true; this.line.visible = true; this.mark.visible = this.valid && reach > 0.8; if (this.mark.visible) { this.mark.position.copy(this.target); this.mark.position.z = 0.02; this.mark.scale.setScalar(1 + Math.sin(now * 5) * 0.05); }
  }
  private measure(s: SetPieceSim): void { const P = this.path; this.valid = false; this.topAtWall = 0; for (let i = 3; i < P.length; i += 3) { const z = P[i + 2]!, w = P[i - 1]!; if (!this.topAtWall && Math.hypot(P[i]! - s.spot.x, z - s.spot.z) > 9.15) this.topAtWall = P[i + 1]!; if (w > 0 && z <= 0) { const k = w / (w - z); this.target.set(P[i - 3]! + (P[i]! - P[i - 3]!) * k, P[i - 2]! + (P[i + 1]! - P[i - 2]!) * k, 0); this.valid = true; return; } } }
  /** marks the next gate of the dribbling course */
  goals(p: { x: number; z: number } | null): void { this.arrow.visible = !!p; if (p) this.arrow.position.set(p.x, 0.04, p.z); }
  /** rings under the steered players */
  rings(s: MatchSim | null, me: number, colors: [string, string], offsets?: { x: number; z: number }[]): void { const L: Spot[] = []; if (s) for (const t of [0, 1]) { if (s.cfg.sides[t as 0 | 1] === 'none') continue; const p = s.players[s.active[t as 0 | 1]]; if (!p) continue; const o = offsets?.[p.id]; L.push({ x: p.x + (o?.x ?? 0), z: p.z + (o?.z ?? 0), color: t === me ? '#c8f560' : colors[t as 0 | 1], size: t === me ? 1 : 0.8 }); } this.circles(L); }
  /** rings on the grass, four at most */
  circles(L: Spot[]): void { L.slice(0, 4).forEach((p, n) => { Mx.compose(Vv.set(p.x, 0.03, p.z), Qq.identity(), Ss.setScalar(p.size)); this.spots.setMatrixAt(n, Mx); this.spots.setColorAt(n, Cc.set(p.color)); }); this.spots.count = Math.min(4, L.length); this.spots.instanceMatrix.needsUpdate = true; if (this.spots.instanceColor) this.spots.instanceColor.needsUpdate = true; }
}
const Mx = new Matrix4(), Vv = new Vector3(), Qq = new Quaternion(), Ss = new Vector3(), Cc = new Color();
