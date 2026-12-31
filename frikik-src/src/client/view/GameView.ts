import { Group, type PerspectiveCamera, type Scene, Vector3, type WebGLRenderer } from 'three';
import { ARENA, GOAL } from '../../shared/constants.ts';
import type { Look } from '../../shared/net/protocol.ts';
import { MatchSim } from '../../shared/sim/MatchSim.ts';
import type { SetPieceSim } from '../../shared/sim/SetPieceSim.ts';
import { AimView } from './AimView.ts';
import type { AthleteAssets } from './AthleteView.ts';
import { BallView } from './BallView.ts';
import { CameraController } from './CameraController.ts';
import { frameLag, MatchCast, SetPieceCast } from './Cast.ts';
import { GoalView } from './GoalView.ts';
import { KEEPER_LOOK } from './kit.ts';
import { Pitch } from './Pitch.ts';
import type { Quality, Venue } from './quality.ts';
import { Stadium } from './Stadium.ts';

export interface Looks { me: Look; rival: Look }
/** The picture of the running simulation. Holds everything that is drawn; owns no rules. */
export class GameView {
  readonly stadium: Stadium; readonly pitch = new Pitch(); readonly ball = new BallView(); readonly aim = new AimView(); readonly lens: CameraController; private readonly cast = new Group(); private goals: GoalView[] = []; private set: SetPieceCast | null = null; private match: MatchCast | null = null; private readonly dir = new Vector3(); private readonly prev = new Vector3(); private quality: Quality; private time = 0;
  constructor(readonly gl: WebGLRenderer, readonly scene: Scene, readonly camera: PerspectiveCamera, private readonly A: AthleteAssets, q: Quality, venue: Venue) { this.quality = q; this.stadium = new Stadium(gl, scene, A); this.stadium.apply(venue); this.stadium.people(q); this.pitch.grass(q.blades); this.lens = new CameraController(camera); scene.add(this.pitch.group, this.ball.group, this.cast, this.aim.group); camera.near = 0.1; camera.far = 700; }
  setQuality(q: Quality): void { if (q.name === this.quality.name) return; const o = this.quality; this.quality = q; if (q.crowd !== o.crowd || q.shadow !== o.shadow) this.stadium.people(q); if (q.blades !== o.blades) this.pitch.grass(q.blades); }
  private clear(): void { this.set?.dispose(); this.match?.dispose(); this.set = null; this.match = null; for (const g of this.goals) g.dispose(); this.goals = []; this.ball.clearTrail(); this.ball.offset.set(0, 0, 0); this.aim.hide(); this.aim.rings(null, 0, ['#fff', '#fff']); this.aim.pass(null, 0, this.camera, 0); }

  showSetPiece(sim: SetPieceSim, l: { shooter: Look; keeper: Look; wall: Look }): void { const same = this.set !== null; if (!same) { this.clear(); this.stadium.layout('full'); this.pitch.set('full'); const g = new GoalView({ z: 0, dir: 1, size: GOAL }), far = new GoalView({ z: 105, dir: -1, size: GOAL }); this.goals = [g]; this.cast.add(g.group, far.group); this.goals.push(far); } this.set?.dispose(); this.match?.dispose(); this.match = null; this.set = new SetPieceCast(this.A, this.cast, l, this.quality.kit); this.newBall(sim.ball.p); this.stadium.focus(0, sim.spot.z / 2, Math.max(15, sim.spot.z / 2 + 6)); }
  /** same people, new place */
  resetSetPiece(sim: SetPieceSim): void { this.newBall(sim.ball.p); this.stadium.focus(sim.spot.x / 2, sim.spot.z / 2, Math.max(13, Math.hypot(sim.spot.x, sim.spot.z) / 2 + 5)); }
  showMatch(sim: MatchSim, looks: [Look, Look]): void { this.clear(); this.stadium.layout('arena'); this.pitch.set('arena'); this.goals = sim.goals.map(g => new GoalView(g)); this.goals.forEach(g => this.cast.add(g.group)); this.match = new MatchCast(this.A, this.cast, sim, looks, [KEEPER_LOOK, { ...KEEPER_LOOK, shirt: '#e8791e', shorts: '#1b1d22', socks: '#e8791e', trim: '#1b1d22', skin: 1, hair: 1 }], this.quality.kit); this.newBall(sim.ball.p); this.stadium.focus(0, 0, Math.max(ARENA.l, ARENA.w) / 2 + 2); }
  private newBall(p: { x: number; y: number; z: number }): void { this.prev.set(p.x, p.y, p.z); this.ball.clearTrail(); this.ball.offset.set(0, 0, 0); this.goals.forEach(g => g.reset()); }
  /** called before each physics tick; the drawn ball lies between the last two ticks */
  beforeTick(s: SetPieceSim | MatchSim): void { const { p } = s.ball; this.prev.set(p.x, p.y, p.z); }

  update(dt: number, sim: SetPieceSim | MatchSim | null, alpha: number, offsets?: { x: number; z: number }[]): void {
    this.time += dt; if (sim) { const { p } = sim.ball, o = this.ball.offset, k = 1 - alpha, jump = Math.hypot(this.prev.x - p.x, this.prev.z - p.z) > 1.6; const bx = o.x, by = o.y, bz = o.z; if (!jump) o.set(bx + (this.prev.x - p.x) * k, by + (this.prev.y - p.y) * k, bz + (this.prev.z - p.z) * k); this.ball.update(dt, sim.ball, this.camera); o.set(bx, by, bz); for (const g of this.goals) g.step(dt, sim.ball); if (sim instanceof MatchSim) this.match?.update(dt, sim, frameLag(alpha), this.camera, offsets); else this.set?.update(dt, sim, frameLag(alpha), this.camera); }
    this.camera.getWorldDirection(this.dir); this.pitch.update(this.time, this.camera.position, this.dir); this.stadium.update(dt, this.camera.position);
  }
  get ballPos(): Vector3 { return this.ball.mesh.position; }
  get shooterView(): SetPieceCast['shooter'] | undefined { return this.set?.shooter; }
}
