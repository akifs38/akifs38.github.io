import { Raycaster, Vector2, Vector3 } from 'three';
import { DEG, Rng } from '../../../shared/math.ts';
import { cleanLook } from '../../../shared/net/protocol.ts';
import { CHALLENGE_SHOTS, challengeSim, comboFactor, settle } from '../../../shared/sim/Challenge.ts';
import { type KeeperInput, Phase, SetPieceSim, type ShotReport, type Spot } from '../../../shared/sim/SetPieceSim.ts';
import { overWall } from '../../../shared/systems/AimSolver.ts';
import { FreeKickController } from '../../../shared/systems/FreeKickController.ts';
import type { Level } from '../../../shared/systems/Keeper.ts';
import type { ShotCommand } from '../../../shared/systems/ShootingSystem.ts';
import { hud, profile, settings, stats } from '../../ui/store.ts';

import type { CameraName } from '../../view/CameraController.ts';
import { KEEPER_LOOK, KITS, RIVAL_LOOK } from '../../view/kit.ts';
import type { GameEngine } from '../GameEngine.ts';
import type { Action, InputManager, Pointer } from '../InputManager.ts';
import { ShotAim } from '../ShotAim.ts';
import { type Command, Play } from './Play.ts';

export const OUTCOME_TEXT: Record<ShotReport['outcome'], string> = { none: '', goal: 'GOL!', save: 'KURTARDI', post: 'DİREK!', wall: 'BARAJDA', wide: 'DIŞARIDA', timeout: 'SÜRE DOLDU' };
export interface SetOptions { game: 'training' | 'challenge' | 'shootout'; kind: 'freekick' | 'penalty'; level: Level; spot?: Spot; /** a ranked run gets its seed from the server */ seed?: number; keeperOnly?: boolean }
const ray = new Raycaster(), ndc = new Vector2(), hit = new Vector3();

/** Where a finger or the mouse points in the mouth of the goal. */
export class KeeperHands {
  private dive: { x: number; y: number } | null = null; private last = 0;
  tap(e: GameEngine, p: Pointer): void { this.last = performance.now(); ndc.set(p.x * 2 - 1, 1 - p.y * 2); ray.setFromCamera(ndc, e.view.camera); const { origin: o, direction: d } = ray.ray; if (Math.abs(d.z) < 1e-4) return; hit.copy(o).addScaledVector(d, (0.45 - o.z) / d.z); this.dive = { x: Math.max(-4.2, Math.min(4.2, hit.x)), y: Math.max(0.1, Math.min(2.7, hit.y)) }; }
  /** seen from behind the goal, right on the screen is −x on the pitch */
  key(i: InputManager): void { if (performance.now() - this.last < 60) return; const m = i.move(); this.dive = { x: -m.x * 3, y: m.y > 0.4 ? 2.1 : m.y < -0.4 ? 0.25 : 1.05 }; if (Math.abs(m.x) < 0.2) this.dive.x = 0; }
  take(i: InputManager, x: number): KeeperInput { const m = i.move(), d = this.dive; this.dive = null; return { x: -m.x, z: m.y * 0.6, dive: d ? { x: Math.abs(d.x) < 0.01 ? x : d.x, y: d.y } : null }; }
}
export function aiShot(spot: Spot, level: Level, r: Rng): ShotCommand { const q = { beginner: 0, intermediate: 1, advanced: 2, professional: 3 }[level], s = r.next() < 0.5 ? -1 : 1, pen = spot.z < 12 && !spot.wall, tx = s * r.range(1.6 + q * 0.35, 2.4 + q * 0.32), ty = r.next() < 0.45 ? r.range(0.25, 0.7) : r.range(1, 1.5 + q * 0.22), c = overWall(spot, tx, ty, pen ? 'placed' : 'curve', pen ? 0 : s * 0.6); const e = (3 - q) * 0.45 * DEG; c.yaw += r.gauss(e); c.elev += r.gauss(e); if (pen) c.power = Math.min(1, 0.62 + r.next() * 0.3); return c; }

/** Free kicks and penalties on this device: training, the ranked ten-shot run, and the shoot-out against the computer. */
export class SetPieceMode extends Play {
  sim!: SetPieceSim; private readonly aim = new ShotAim(); private readonly hands = new KeeperHands(); private role: 'shooter' | 'keeper' = 'shooter'; private round = 0; private wait = 0; private rng = new Rng((Math.random() * 2 ** 31) | 0); private spot: Spot; private score: [number, number] = [0, 0]; private marks: [number[], number[]] = [[], []]; private points = 0; private streak = 0; private goals = 0; private seed: number; private shots: number[][] = []; private aiAt = 0; private over = false; private level: Level; private shown = false; private autoWall = true;
  constructor(e: GameEngine, readonly o: SetOptions) {
    super(e); e.input.context = 'set'; this.level = o.level; this.seed = o.seed ?? (Math.random() * 2 ** 31) | 0; this.spot = o.spot ?? { x: -4, z: 22, wall: 4 }; hud.set({ kind: 'set', title: o.game === 'challenge' ? 'On vuruş' : o.game === 'shootout' ? 'Penaltılar' : o.kind === 'penalty' ? 'Penaltı çalışması' : 'Serbest vuruş', names: [profile.get().name || 'Sen', 'Rakip'], colors: [profile.get().look.shirt, RIVAL_LOOK.shirt], shots: o.game === 'challenge' ? CHALLENGE_SHOTS : 0, marks: o.game === 'shootout' ? [[], []] : null, need: 5, editable: o.game === 'training' && o.kind === 'freekick' }); this.setUp();
  }
  private setUp(): void {
    const { o } = this, { view: v } = this.e, look = profile.get().look; this.shown = false; this.wait = 0; this.role = o.keeperOnly || (o.game === 'shootout' && this.round % 2 === 1) ? 'keeper' : 'shooter'; const human = this.role === 'keeper';
    if (o.game === 'challenge') { this.sim = challengeSim(this.seed, this.round); this.level = this.sim.cfg.level; } else { this.sim = new SetPieceSim({ kind: o.kind, humanKeeper: human, level: this.level, seed: (this.rng.next() * 2 ** 31) | 0 }); this.sim.place(o.kind === 'penalty' ? { x: 0, z: 11, wall: 0 } : this.spot); }
    this.sim.on = this.onSet; this.spot = this.sim.spot; const mine = { ...look }, away = cleanLook({ ...RIVAL_LOOK, ...(sameColour(look.shirt, RIVAL_LOOK.shirt) ? KITS[1]!.look : {}) })!;
    v.showSetPiece(this.sim, human ? { shooter: away, keeper: { ...KEEPER_LOOK, skin: look.skin, hair: look.hair, tint: look.tint }, wall: mine } : { shooter: mine, keeper: KEEPER_LOOK, wall: away }); this.aim.reset(this.sim.spot); this.aiAt = 1.6 + Math.random() * 1.6; v.lens.use(human ? 'keeper' : settings.get().camera, true); this.e.rec.begin(this.sim);
    hud.set({ role: this.role, phase: 0, report: null, analysis: false, distance: Math.round(Math.hypot(this.sim.spot.x, this.sim.spot.z) * 10) / 10, wall: this.sim.spot.wall, spot: { x: this.sim.spot.x, z: this.sim.spot.z }, camera: v.lens.name, shot: this.round + 1, points: this.points, combo: this.streak, score: [...this.score], marks: hud.get().marks ? [[...this.marks[0]], [...this.marks[1]]] : null, banner: '', sub: '', canReplay: false, gained: 0 });
  }
  protected override liveCamera(): CameraName { return this.role === 'keeper' ? 'keeper' : settings.get().camera; }

  press(a: Action): void {
    if (this.replaying) { if (a === 'camera') this.nextCamera(); else if (a === 'next' || a === 'shoot' || a === 'replay') this.stopReplay(); return; } const s = this.sim;
    if (a === 'shoot') { if (this.role === 'keeper') { if (s.phase !== Phase.Done) this.hands.key(this.e.input); else if (s.t > 0.6) this.next(); } else if (s.phase === Phase.Aim) this.aim.start(); else if (s.phase === Phase.Done && s.t > 0.6) this.next(); }
    else if (a === 'techNext' || a === 'techPrev') { if (s.phase === Phase.Aim && this.role === 'shooter') this.aim.step(a === 'techNext' ? 1 : -1); } else if (a === 'camera') { if (this.role === 'shooter') this.nextCamera(); } else if (a === 'next') { if (s.phase === Phase.Done) this.next(); } else if (a === 'replay') this.command({ c: 'replay' });
  }
  release(a: Action): void { if (a !== 'shoot' || this.role === 'keeper') return; const c = this.aim.release(); if (c && this.sim.phase === Phase.Aim) this.fire(c); }
  private fire(c: ShotCommand): void { const s = this.sim, raw = SetPieceSim.encode(c), q = SetPieceSim.decode(raw); if (!q) return; if (this.o.game === 'challenge') { settle(s); this.shots.push(raw); } if (s.shoot(q)) { this.e.view.aim.hide(); this.e.rec.begin(s); } }
  override tap(p: Pointer): void { if (this.role === 'keeper' && !this.replaying && this.sim.phase !== Phase.Done) this.hands.tap(this.e, p); }
  override command(c: Command): void {
    const aiming = this.sim.phase === Phase.Aim && this.role === 'shooter'; switch (c.c) {
      case 'technique': if (aiming) this.aim.technique(c.id); break; case 'spin': if (aiming) this.aim.spin(c.side, c.lift); break; case 'run': if (aiming) this.aim.run(c.v); break; case 'camera': this.nextCamera(c.id); break; case 'next': if (this.replaying) this.stopReplay(); else if (this.sim.phase === Phase.Done) this.next(); break;
      case 'replay': if (this.replaying) this.stopReplay(); else if (this.sim.phase === Phase.Done && this.sim.t > 0.5) this.startReplay(this.role === 'keeper' ? ['behind', 'side'] : ['side', 'keeper']); break;
      case 'spot': if (hud.get().editable && this.sim.phase === Phase.Aim) { const wall = this.autoWall ? FreeKickController.advised(this.sim.goal, c.x, c.z) : this.spot.wall; this.move({ x: c.x, z: c.z, wall }); } break; case 'wall': if (hud.get().editable && this.sim.phase === Phase.Aim) { this.autoWall = false; this.move({ ...this.spot, wall: c.n }); } break; default: break;
    }
  }
  private move(s: Spot): void { this.sim.place(s); this.spot = this.sim.spot; this.aim.reset(this.spot); this.e.view.resetSetPiece(this.sim); hud.set({ distance: Math.round(Math.hypot(this.spot.x, this.spot.z) * 10) / 10, wall: this.spot.wall, spot: { x: this.spot.x, z: this.spot.z } }); }

  protected override result(r: ShotReport): void {
    const mine = this.role === 'shooter', g = r.outcome === 'goal'; this.count(r, this.o.kind, mine); this.cheer(r, mine); let gained = 0;
    if (this.o.game === 'challenge') { this.streak = g ? this.streak + 1 : 0; gained = Math.round(r.points * comboFactor(this.streak)); this.points += gained; if (g) this.goals++; } else if (this.o.game === 'shootout') { const i = mine ? 0 : 1; this.marks[i].push(g ? 1 : 0); if (g) this.score[i]++; } else if (mine) { if (g) this.goals++; this.points += r.points; } else if (r.outcome === 'save') this.goals++;
    hud.set({ banner: OUTCOME_TEXT[r.outcome], sub: gained && g && this.streak > 1 ? `${this.streak} gol üst üste` : '', points: this.points, combo: this.streak, gained, score: this.o.game === 'shootout' ? [...this.score] : [this.goals, this.round + 1], marks: hud.get().marks ? [[...this.marks[0]], [...this.marks[1]]] : null });
  }
  private decided(): boolean { const [a, b] = this.marks, n = 5, [x, y] = this.score, la = Math.max(0, n - a.length), lb = Math.max(0, n - b.length); if (a.length < n || b.length < n) return x > y + lb || y > x + la; return a.length === b.length && x !== y; }
  private next(): void {
    if (this.over) return; this.stopReplay(); this.round++;
    if (this.o.game === 'challenge' && this.round >= CHALLENGE_SHOTS) { this.over = true; const was = stats.get().best[0]?.score ?? 0, best = [...stats.get().best, { score: this.points, goals: this.goals, at: Date.now() }].sort((a, b) => b.score - a.score).slice(0, 10); stats.set({ best }); hud.set({ end: { title: this.points > was ? 'Yeni rekor!' : 'Seri bitti', score: String(this.points), sub: `${CHALLENGE_SHOTS} vuruşta ${this.goals} gol`, rows: [['En iyin', String(Math.max(was, this.points)), '']], names: null, rematch: 'Yeniden dene', online: false }, banner: '' }); this.e.ranked?.(this.seed, this.shots); return; }
    if (this.o.game === 'shootout' && this.decided()) { this.over = true; const won = this.score[0] > this.score[1]; this.played(won, false); this.e.audio.whistle(true); if (won) { this.e.audio.crowd('goal'); this.e.view.stadium.cheer(1); } hud.set({ end: { title: won ? 'Kazandın' : 'Kaybettin', score: `${this.score[0]} - ${this.score[1]}`, sub: 'Penaltı atışları', rows: [], names: hud.get().names, rematch: 'Rövanş', online: false }, banner: '' }); return; }
    this.setUp();
  }

  frame(dt: number): void {
    const { view: v, input: i, rec } = this.e, s = this.sim; if (this.replaying) { this.frameReplay(dt); return; }
    const aiming = this.role === 'shooter' && s.phase === Phase.Aim && !this.over; if (aiming) { this.aim.update(dt, i); s.pose(this.aim.cmd); } else i.takeDrag();
    if (this.role === 'keeper' && s.phase === Phase.Aim) { this.aiAt -= dt; if (this.aiAt <= 0) { s.shoot(aiShot(s.spot, this.level, this.rng)); rec.begin(s); } }
    const alpha = this.advance(dt, () => { v.beforeTick(s); s.step(this.role === 'keeper' ? this.hands.take(i, s.keeper.x) : null); if (s.phase !== Phase.Aim && (s.phase !== Phase.Done || s.t < 1.6)) rec.record(s); });
    v.update(dt, s, alpha); v.lens.setPiece(s, v.ballPos, (s.shot ?? this.aim.cmd).yaw, dt, 0); if (s.phase === Phase.RunUp) this.steps(dt, s.sx, s.sz, s.sv);
    if (aiming) { const m = settings.get().aim, reach = this.o.game === 'challenge' ? Math.min(0.5, m === 'off' ? 0 : 0.5) : m === 'full' ? 1 : m === 'short' ? 0.45 : 0; if (reach) v.aim.show(s, this.aim.cmd, reach, v.camera.position, performance.now() / 1000); else v.aim.hide(); }
    if (s.phase !== hud.get().phase) hud.set({ phase: s.phase }); if (s.phase === Phase.Done && !this.over) { this.wait += dt; if (!this.shown && this.wait > 0.85) { this.shown = true; hud.set({ report: s.report, analysis: true, canReplay: true, banner: '', sub: '' }); if (settings.get().replay && s.outcome === 1) this.startReplay(['side', 'keeper']); } if (this.wait > (this.o.game === 'training' ? 5 : 4.4)) this.next(); }
  }
  protected override afterReplay(): void { this.wait = 1; hud.set({ report: this.sim.report, analysis: true }); }
}
export const sameColour = (a: string, b: string): boolean => { const p = (h: string): number[] => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return Math.hypot(x[0]! - y[0]!, x[1]! - y[1]!, x[2]! - y[2]!) < 95; };

