import { type PerspectiveCamera, Vector3 } from 'three';
import { L as LL, W as LW } from '../../shared/league/mac.js';
import { clamp, lerp, smooth } from '../../shared/math.ts';
import { type MatchSim, MPhase } from '../../shared/sim/MatchSim.ts';
import { Phase, type SetPieceSim } from '../../shared/sim/SetPieceSim.ts';

export const CAMERAS = ['behind', 'side', 'broadcast', 'keeper', 'cinema'] as const;
export type CameraName = typeof CAMERAS[number];
export const CAMERA_NAMES: Record<CameraName, string> = { behind: 'Topun arkası', side: 'Yandan', broadcast: 'Yayın', keeper: 'Kaleci', cinema: 'Sinema' };

/** Cameras describe where they want to be; one critically damped spring moves the lens there, independent of the frame rate. */
export class CameraController {
  name: CameraName = 'behind'; private p = new Vector3(0, 3, 30); private vp = new Vector3(); private t = new Vector3(); private vt = new Vector3(); private fov = 40; private vf = 0; private wantP = new Vector3(); private wantT = new Vector3(); private wantF = 40; private stiff = 5; private snap = true; private orbit = 0; private shake = 0; private side = 1; /** the lens stands on the other side of the ball than the shooter */ private away = 1; private ball = new Vector3();
  constructor(readonly cam: PerspectiveCamera) { }
  cut(): void { this.snap = true; } use(n: CameraName, cut = false): void { if (n !== this.name || cut) { this.name = n; if (cut) this.snap = true; } } kick(v: number): void { this.shake = Math.max(this.shake, v); }
  /** vertical field of view that keeps `width` metres visible at `d` metres on narrow screens */
  private fit(base: number, width: number, d: number): number { const h = 2 * Math.atan(width / 2 / d) * 180 / Math.PI, a = this.cam.aspect; return clamp(Math.max(base, 2 * Math.atan(Math.tan(h * Math.PI / 360) / a) * 180 / Math.PI), 12, 74); }

  setPiece(s: SetPieceSim, ball: Vector3, yaw: number, dt: number, top: number): void {
    const { p } = s.ball, bx = s.spot.x, bz = s.spot.z, d = Math.hypot(bx, bz), P = this.wantP, T = this.wantT, tall = this.cam.aspect < 1, fly = s.phase >= Phase.Flight, dx = -Math.sin(yaw), dz = Math.cos(yaw), pen = s.cfg.kind === 'penalty'; this.ball.lerp(ball, Math.min(1, dt * 14)); this.stiff = 5; this.orbit += dt;
    if (this.name === 'behind') {
      // aiming: the ball sits low, the goal and the wall fill the upper half; the lens follows part of the aim
      const back = tall ? (pen ? 5.4 : 6.1) : pen ? 6.6 : 8.2, gx = -bx / d, gz = -bz / d, ax = lerp(gx, -dx, 0.55), az = lerp(gz, -dz, 0.55), l = Math.hypot(ax, az); if (s.phase === Phase.Aim) this.away = (s.sx - bx) * -az + (s.sz - bz) * ax > 0 ? -1 : 1; const side = (tall ? 0.45 : 0.8) * this.away; P.set(bx - ax / l * back - az / l * side, tall ? 2.05 : 1.65, bz - az / l * back + ax / l * side); T.set(bx + ax / l * d * 0.8, tall ? 0.55 : 1.0, bz + az / l * d * 0.8); this.wantF = this.fit(tall ? 34 : pen ? 31 : 27, clamp(9.4 - top, 8.4, 9.4), d + back);
      // the ball stands clear of the controls at the lower edge
      if (!fly) { const down = Math.atan2(P.y - 0.11, back), pitch = down - Math.atan((tall ? 0.2 : 0.4) * Math.tan(this.wantF * Math.PI / 360)); T.y = P.y - Math.hypot(T.x - P.x, T.z - P.z) * Math.tan(pitch); }
      if (fly) { const k = smooth(s.t / 1.1); P.x = lerp(P.x, p.x * 0.55, k * 0.3); P.z = lerp(P.z, Math.max(P.z * 0.72, 8), k); P.y += k * 0.5; T.lerp(this.ball, 0.55); T.y = Math.max(0.7, T.y); this.wantF = lerp(this.wantF, this.fit(30, 9.4, Math.max(9, P.z)), k); this.stiff = 4; }
    } else if (this.name === 'side') { const sg = bx > 1 ? -1 : 1, mid = bz * 0.5; P.set(sg * (d * 0.62 + 7), 2.6, mid + 1); T.set(fly ? this.ball.x * 0.5 : bx * 0.5, 1.4, fly ? lerp(mid, this.ball.z, 0.55) : mid); this.wantF = this.fit(30, d * 0.85, d * 0.62 + 7); if (tall) { P.x *= 1.25; this.wantF = this.fit(34, d * 0.72, d * 0.78 + 7); } }
    else if (this.name === 'broadcast') { P.set(37, 15.5, 19 + bz * 0.25); T.set(this.ball.x * 0.35, 0.6, lerp(bz * 0.42, this.ball.z, fly ? 0.45 : 0.1)); this.wantF = this.fit(20, d * 0.95 + 5, 40); }
    else if (this.name === 'keeper') { const kx = s.keeper.c.x; P.set(tall ? kx * 0.12 : clamp(kx * 0.5, -1.4, 1.4), tall ? 4.4 : 2.15, tall ? -11.5 : pen ? -3.6 : -3.9); T.set(tall ? kx * 0.12 : lerp(bx, this.ball.x, 0.3) * 0.75, fly ? clamp(this.ball.y * 0.6, 0.9, 2) + (tall ? 2.2 : 0) : tall ? 3.2 : 1.0, tall ? 5 : bz * 0.7); this.wantF = tall ? this.fit(40, 8.4, 11.5) : this.fit(46, 6.4, 5.2); this.stiff = 6; }
    else {
      if (s.phase === Phase.Aim) { const a = this.orbit * 0.16 + 0.6; P.set(s.sx + Math.sin(a) * 3.1, 1.25, s.sz + Math.cos(a) * 3.1); T.set(s.sx, 1.32, s.sz); this.wantF = this.fit(36, 1.7, 3.1); } else if (s.phase === Phase.RunUp) { const c = s.shot?.yaw ?? 0; P.set(bx + Math.cos(c) * 2.4 - Math.sin(c) * 1.4, 0.45, bz + Math.sin(c) * 2.4 - Math.cos(c) * -1.4 - 2.4); T.set(bx, 0.75, bz + 0.8); this.wantF = this.fit(42, 2.6, 3.4); this.stiff = 9; }
      else if (s.phase === Phase.Flight) { const v = s.ball.v, h = Math.hypot(v.x, v.z) || 1; P.set(this.ball.x - v.x / h * 3.4, Math.max(0.5, this.ball.y * 0.7 + 0.35), this.ball.z - v.z / h * 3.4); if (p.z < 7) P.set(this.side * 3.4, 0.7, 7.2); T.copy(this.ball); this.wantF = this.fit(44, 4, 5); this.stiff = 8; }
      else { const a = this.orbit * 0.35; if (s.outcome === 1) { P.set(s.sx + Math.sin(a) * 3.4, 1.1, s.sz + Math.cos(a) * 3.4); T.set(s.sx, 1.35, s.sz); this.wantF = this.fit(38, 2.2, 3.4); } else { P.set(s.keeper.c.x + 2.8, 1.1, 5); T.set(s.keeper.c.x, 0.9, 0.4); this.wantF = this.fit(38, 2.8, 5); } }
    }
    this.move(dt);
  }
  private mx = 0; private mz = 0; private mw = 0;
  /** 1 v 1: behind the own half, so that "up" on the stick is always towards the goal */
  match(s: MatchSim, me: number, ball: Vector3, dt: number): void {
    const p = s.players[s.active[me as 0 | 1]], dir = s.target(me) < 0 ? -1 : 1, tall = this.cam.aspect < 1; this.ball.lerp(ball, Math.min(1, dt * 5)); const fx = lerp(this.ball.x, p?.x ?? 0, 0.35), fz = lerp(this.ball.z, p?.z ?? 0, 0.35), h = tall ? 9.6 : 6.4, back = tall ? 11.2 : 12.6; this.stiff = 3.4;
    // with the ball the picture opens towards the team-mate, so that there is somebody to pass to
    const own = s.owner >= 0 ? s.players[s.owner]!.team === me : s.recv[me as 0 | 1] >= 0, mate = own && s.phase === MPhase.Play ? s.players.find(q => q.team === me && q !== p) : undefined, gx = mate && p ? clamp(mate.x - p.x, -13, 13) : 0, gz = mate && p ? (mate.z - p.z) * dir : 0, base = tall ? 10.5 : 16, u = Math.min(1, dt * 2.6);
    this.mx = lerp(this.mx, gx * (tall ? 0.46 : 0.25), u); this.mz = lerp(this.mz, clamp(gz < 0 ? gz * 0.55 : gz * 0.12, -4, 1), u); this.mw = lerp(this.mw || base, mate ? clamp(Math.abs(gx) + (tall ? 3.6 : 6), base, tall ? 15 : 19) : base, u);
    const lift = Math.max(0, this.mw - base) * (tall ? 0.45 : 0.2); this.wantP.set(fx * 0.72 + this.mx, h + lift, fz - dir * (back + lift * 0.6 - this.mz)); this.wantT.set(fx * 0.82 + this.mx, 0.3, fz + dir * ((tall ? 5.2 : 5.6) - lift * 0.5 + this.mz)); this.wantF = this.fit(tall ? 44 : 34, this.mw, 14 + lift);
    if (s.phase === MPhase.Goal && s.t > 0.7) { const w = s.players.find(q => q.act === 7); if (w) { this.orbit += dt * 0.5; this.wantP.set(w.x + Math.sin(this.orbit) * 3.8, 1.3, w.z + Math.cos(this.orbit) * 3.8); this.wantT.set(w.x, 1.25, w.z); this.wantF = this.fit(38, 2.6, 3.8); } } this.move(dt);
  }
  /** 6-a-side: high enough behind the own half to see who is free, low enough to see the players' faces and kicks */
  league(x: number, z: number, dt: number): void {
    const tall = this.cam.aspect < 1, wide = clamp(this.cam.aspect / 1.9, 0.85, 1.2), fx = clamp(x * (tall ? 0.9 : 0.62), -(LW / 2 - (tall ? 5 : 7)), LW / 2 - (tall ? 5 : 7)), fz = clamp(z, -LL / 2 + (tall ? 11 : 9), LL / 2 - (tall ? 10 : 8)); this.stiff = 3.6;
    if (tall) { this.wantP.set(fx * 0.92, 17, fz + 16.5); this.wantT.set(fx, 0, fz - 3.2); this.wantF = this.fit(47, 13.2, 21.5); } else { this.wantP.set(fx * 0.9, 10.5 * wide, fz + 18.5); this.wantT.set(fx, 0, fz - 3.4); this.wantF = this.fit(33, 24, 21); } this.move(dt);
  }
  /** a goal: round the scorer */
  scorer(x: number, z: number, dt: number): void { this.orbit += dt * 0.4; this.wantP.set(x + Math.sin(this.orbit) * 4.6, 1.5, z + Math.abs(Math.cos(this.orbit)) * 4.6); this.wantT.set(x, 1.2, z); this.wantF = this.fit(38, 3, 4.6); this.stiff = 3; this.move(dt); }
  /** the goal again, from one of three places; s: the end it was scored at, ±1 */
  again(n: number, s: number, b: Vector3, dt: number): void {
    const g = s * LL / 2, tall = this.cam.aspect < 1, P = this.wantP, T = this.wantT; if (n === 0) { P.set(b.x * 0.3 + 5, 2.6, g + s * 4.6); T.set(b.x * 0.8, 0.9, b.z * 0.8 + g * 0.2); this.wantF = tall ? 62 : 40; } else if (n === 1) { P.set(tall ? b.x + 13 : LW / 2 + 1.5, tall ? 5.5 : 3, b.z * 0.7 + g * 0.3 - s * 2); T.set(b.x, tall ? 0 : 0.9, b.z); this.wantF = tall ? 52 : 34; } else { P.set(b.x * 0.55, 3.6, b.z - s * 9); T.set(b.x * 0.7, 1, b.z * 0.5 + g * 0.5); this.wantF = tall ? 60 : 40; }
    this.stiff = 5; this.move(dt);
  }
  /** the menu backdrop: a slow walk past the goal */
  idle(dt: number): void { this.orbit += dt; const a = Math.sin(this.orbit * 0.07) * 0.5; this.wantP.set(Math.sin(a) * 13 + 2, 1.5 + Math.sin(this.orbit * 0.11) * 0.4, 17 + Math.cos(a) * 3); this.wantT.set(-1.2, 2.6, -4); this.wantF = this.cam.aspect < 1 ? 56 : 40; this.stiff = 1.2; this.move(dt); }
  free(p: Vector3, t: Vector3, f: number, dt: number, stiff = 5): void { this.wantP.copy(p); this.wantT.copy(t); this.wantF = f; this.stiff = stiff; this.move(dt); }

  private move(dt: number): void {
    // a lens is never below the turf, inside the goal net or outside the bowl
    this.wantP.y = Math.max(0.22, this.wantP.y); if (this.snap) { this.snap = false; this.p.copy(this.wantP); this.t.copy(this.wantT); this.fov = this.wantF; this.vp.set(0, 0, 0); this.vt.set(0, 0, 0); this.vf = 0; } else { const w = this.stiff, e = Math.exp(-w * dt); for (const [x, v, g] of [[this.p, this.vp, this.wantP], [this.t, this.vt, this.wantT]] as const) for (const k of ['x', 'y', 'z'] as const) { const q = x[k] - g[k], u = (v[k] + w * q) * dt; v[k] = (v[k] - w * u) * e; x[k] = g[k] + (q + u) * e; } const q = this.fov - this.wantF, u = (this.vf + w * q) * dt; this.vf = (this.vf - w * u) * e; this.fov = this.wantF + (q + u) * e; }
    this.shake *= Math.exp(-dt * 7); const n = performance.now() / 1000, c = this.cam; c.position.copy(this.p); if (this.shake > 0.002) { c.position.x += Math.sin(n * 61) * this.shake * 0.05; c.position.y += Math.sin(n * 73) * this.shake * 0.04; } c.lookAt(this.t); if (Math.abs(c.fov - this.fov) > 0.01) { c.fov = this.fov; } c.updateProjectionMatrix();
  }
}
