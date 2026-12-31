import { ConeGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Raycaster, Vector2 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ARENA } from '../../../shared/constants.ts';
import { type MatchEvent, type MatchInput, MatchSim, MPhase, noInput } from '../../../shared/sim/MatchSim.ts';
import type { Level } from '../../../shared/systems/Keeper.ts';
import { hud, profile, stats } from '../../ui/store.ts';
import { KITS, RIVAL_LOOK } from '../../view/kit.ts';
import type { GameEngine } from '../GameEngine.ts';
import type { Action, InputManager } from '../InputManager.ts';
import { type Command, Play } from './Play.ts';
import { sameColour } from './SetPieceMode.ts';

export type Lesson = 'dribble' | 'shoot' | 'pass';
export interface MatchOptions { level: Level; seconds: number; lesson?: Lesson }
const ray = new Raycaster(), ndc = new Vector2();
export const clockText = (s: number): string => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
/** the hands of a player for one tick, in world terms; me decides which way is up on the screen */
export function readMatch(i: InputManager, e: GameEngine, me: number): MatchInput { const m = i.move(), k = me === 0 ? 1 : -1, o = noInput(); o.mx = m.x * k; o.mz = -m.y * k; for (const a of ['sprint', 'control', 'shoot', 'pass', 'through', 'tackle', 'slide', 'swap', 'jump'] as const) o[a] = i.hit(a); /** a tap tackles, holding it hunts the ball */ o.press = o.tackle; if (i.device === 'mouse' && performance.now() - i.mouse.seen < 2500) { ndc.set(i.mouse.x * 2 - 1, 1 - i.mouse.y * 2); ray.setFromCamera(ndc, e.view.camera); const { origin: q, direction: d } = ray.ray; if (d.y < -0.02) { const t = -q.y / d.y; o.ax = q.x + d.x * t; o.az = q.z + d.z * t; } else { o.ax = q.x + d.x * 60; o.az = q.z + d.z * 60; } } return o; }
export function matchHud(s: MatchSim, me: number): void { const p = s.players[s.active[me as 0 | 1]], o = s.owner; document.documentElement.style.setProperty('--power', s.charge[me as 0 | 1].toFixed(3)); hud.set({ clock: s.cfg.practice ? '' : s.golden ? 'Altın gol' : clockText(s.clock), /* the buttons stay while the own pass is on its way, so the next pass or shot can be pressed early */ hasBall: o >= 0 ? s.players[o]!.team === me : s.recv[me as 0 | 1] >= 0, charging: s.charge[me as 0 | 1] > 0, sprint: (p?.speed ?? 0) > 6 }); }

/** 1 v 1 against the computer, and the training ground. */
export class MatchMode extends Play {
  readonly sim: MatchSim; private over = false; private goalAt = 0; private left = 0; private gate = 0; private laps = 0; private best = 0; private clock = 0; private cones: Group | null = null; private gates: { x: number; z: number }[] = []; private passes = 0; private lastTeamTouch = -1; private tries = 0;
  constructor(e: GameEngine, readonly o: MatchOptions) {
    super(e); e.input.context = 'match'; const L = o.lesson, look = profile.get().look, away = sameColour(look.shirt, RIVAL_LOOK.shirt) ? { ...RIVAL_LOOK, ...KITS[1]!.look } : RIVAL_LOOK;
    this.sim = new MatchSim({ seed: (Math.random() * 2 ** 31) | 0, seconds: o.seconds, level: o.level, sides: ['human', L ? 'none' : 'ai'], perTeam: L === 'dribble' ? 1 : 2, keepers: L ? [false, L !== 'dribble'] : [true, true], practice: !!L }); this.sim.on = this.event; e.view.showMatch(this.sim, [look, away]); e.view.lens.cut(); e.rec.begin(this.sim); this.back = 4.6;
    hud.set({ kind: 'match', title: L ? { dribble: 'Top sürme', shoot: 'Şut çalışması', pass: 'Pas çalışması' }[L] : '1’e 1', names: [profile.get().name || 'Sen', 'Rakip'], colors: [look.shirt, away.shirt], practice: !!L, score: [0, 0], lessons: L ? { dribble: 'Kapılardan sırayla geç, topu ayağından kaçırma.', shoot: 'Şut düğmesini basılı tut, bırakınca vurur.', pass: 'Takım arkadaşını bul: kısa pas ya da koşu yoluna ara pas.' }[L] : '' }); if (L === 'dribble') this.course(); e.audio.whistle();
  }
  private course(): void { const pts: [number, number][] = [[-5, 8], [5, 3.5], [-5, -1], [5, -5.5], [-4, -10], [4, -13], [8, -4], [-8, 4]]; this.gates = pts.map(([x, z]) => ({ x, z })); const g = mergeGeometries([new ConeGeometry(0.13, 0.42, 14).translate(0, 0.23, 0), new CylinderGeometry(0.19, 0.2, 0.03, 14).translate(0, 0.015, 0)])!, m = new InstancedMesh(g, new MeshStandardMaterial({ color: '#ff6a1f', roughness: 0.6 }), pts.length * 2), M = new Matrix4(); pts.forEach(([x, z], i) => { m.setMatrixAt(i * 2, M.makeTranslation(x - 1, 0, z)); m.setMatrixAt(i * 2 + 1, M.makeTranslation(x + 1, 0, z)); }); m.castShadow = true; this.cones = new Group(); this.cones.add(m); this.e.view.scene.add(this.cones); this.e.view.aim.goals(this.gates[0]!); }
  private event = (ev: MatchEvent): void => {
    this.onMatch(ev); const { audio: a, view: v } = this.e, s = this.sim; if (ev.t === 'goal') { a.crowd('goal'); v.stadium.cheer(1); if (!s.cfg.practice) a.whistle(); const mine = ev.team === 0; if (mine) stats.set(q => ({ goals: q.goals + 1 })); this.goalAt = 0.001; hud.set({ score: [...s.score], banner: 'GOL!', sub: mine ? '' : 'Rakip buldu', canReplay: false }); }
    if (ev.t === 'kick' && s.players[ev.id]?.team === 0) { stats.set(q => ({ shots: q.shots + 1, bestSpeed: Math.max(q.bestSpeed, s.stats[0].best) })); this.tries++; } if (ev.t === 'phase' && ev.phase === MPhase.Kickoff && !s.cfg.practice) hud.set({ banner: '', sub: '', canReplay: false }); if (ev.t === 'foul') { const mine = s.players[ev.id]?.team === 0; hud.set({ sub: mine ? 'Faul yaptın' : 'Faul kazandın' }); setTimeout(() => { if (hud.get().sub.startsWith('Faul')) hud.set({ sub: '' }); }, 1500); }
    if (this.o.lesson === 'pass') { if (ev.t === 'pass' && ev.id < 100) this.lastTeamTouch = ev.id; if (ev.t === 'touch' && this.lastTeamTouch >= 0 && ev.id !== this.lastTeamTouch) { this.lastTeamTouch = -1; this.passes++; hud.set({ sub: `${this.passes} isabetli pas` }); } }
    if (ev.t === 'phase' && ev.phase === MPhase.End) this.finish();
  };
  private finish(): void { if (this.over) return; this.over = true; const s = this.sim, [a, b] = s.score, won = a > b, q = s.stats; this.e.audio.whistle(true); this.played(won, false); setTimeout(() => hud.set({ banner: '', sub: '', end: { title: a === b ? 'Berabere' : won ? 'Kazandın' : 'Kaybettin', score: `${a} - ${b}`, sub: s.golden ? 'Altın golle' : 'Maç sonu', names: hud.get().names, rows: [['Şut', String(q[0].shots), String(q[1].shots)], ['İsabetli', String(q[0].onTarget), String(q[1].onTarget)], ['Kurtarış', String(q[0].saves), String(q[1].saves)], ['Pas', String(q[0].passes), String(q[1].passes)], ['Kapılan top', String(q[0].tackles), String(q[1].tackles)], ['En sert şut', `${q[0].best}`, `${q[1].best}`]], rematch: 'Rövanş', online: false } }), 1400); }

  press(a: Action): void { if (this.replaying) { this.stopReplay(); return; } if (a === 'replay') this.command({ c: 'replay' }); if (a === 'next' && this.o.lesson) this.command({ c: 'recall' }); } release(): void { }
  override command(c: Command): void { if (c.c === 'replay') { if (this.replaying) this.stopReplay(); else if (hud.get().canReplay) this.startReplay(['side']); } else if (c.c === 'recall' && this.o.lesson) { this.sim.recall(); this.e.view.ball.clearTrail(); } else if (c.c === 'next' && this.replaying) this.stopReplay(); }
  protected override afterReplay(): void { hud.set({ canReplay: false }); this.goalAt = 0; }

  frame(dt: number): void {
    const { view: v, input: i, rec } = this.e, s = this.sim; i.takeDrag(); if (this.replaying) { v.aim.pass(null, 0, v.camera, 0); this.frameReplay(dt); return; } if (this.goalAt) { this.goalAt += dt; if (this.goalAt > 0.9 && !hud.get().canReplay && s.phase === MPhase.Goal) hud.set({ canReplay: true, banner: '' }); if (s.phase !== MPhase.Goal) { this.goalAt = 0; hud.set({ canReplay: false, banner: '' }); } }
    const alpha = this.advance(dt, () => { const h = this.over ? noInput() : readMatch(i, this.e, 0); v.beforeTick(s); s.step([h, null]); if (s.phase !== MPhase.Goal || s.t < 1) rec.record(s); }), me = s.players[s.active[0]]; v.update(dt, s, alpha); v.lens.match(s, 0, v.ballPos, dt); v.aim.rings(s, 0, [profile.get().look.shirt, '#ff5a4d']); v.aim.pass(s, 0, v.camera, dt); if (me) this.steps(dt, me.x, me.z, me.speed); this.left -= dt; if (this.left <= 0) { this.left = 0.1; matchHud(s, 0); }
    if (this.o.lesson) this.train(dt);
  }
  private train(dt: number): void {
    const s = this.sim, b = s.ball.p, p = s.players[0]!; if (this.o.lesson === 'dribble') { const g = this.gates[this.gate]!; if (this.gate > 0 || this.clock > 0) this.clock += dt; if (Math.hypot(b.x - g.x, b.z - g.z) < 1.05 && s.owner === 0) { if (this.gate === 0 && !this.clock) this.clock = 0.001; this.e.audio.ui(); this.gate++; if (this.gate === this.gates.length) { this.gate = 0; this.laps++; this.best = this.best ? Math.min(this.best, this.clock) : this.clock; hud.set({ banner: `${this.clock.toFixed(1)} sn`, sub: `En iyin ${this.best.toFixed(1)} sn` }); setTimeout(() => hud.set({ banner: '' }), 1800); this.clock = 0; } this.e.view.aim.goals(this.gates[this.gate]!); } hud.set({ clock: this.clock ? `${this.clock.toFixed(1)} sn` : 'Hazır' }); if (Math.hypot(b.x - p.x, b.z - p.z) > 9) s.recall(); }
    else { const far = s.phase === MPhase.Play && s.owner < 0 && s.held < 0 && Math.hypot(s.ball.v.x, s.ball.v.z) < 0.4 && Math.min(...s.players.map(q => Math.hypot(q.x - b.x, q.z - b.z))) > 5; this.idle = far ? this.idle + dt : 0; if (this.idle > 1.5 || Math.abs(b.z) > ARENA.l / 2 + 2) { this.idle = 0; s.recall(); } if (this.o.lesson === 'shoot') hud.set({ clock: `${s.score[0]} gol, ${this.tries} şut` }); else hud.set({ clock: `${this.passes} pas` }); }
  }
  private idle = 0;
  override dispose(): void { super.dispose(); if (this.cones) { this.cones.removeFromParent(); for (const c of this.cones.children) { const m = c as InstancedMesh; m.geometry.dispose(); (m.material as MeshStandardMaterial).dispose(); } } this.e.view.aim.goals(null); }
}
