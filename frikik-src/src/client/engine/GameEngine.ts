import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { Vector3 } from 'three';
import { SetPieceSim } from '../../shared/sim/SetPieceSim.ts';
import { app, hud, HUD0, online, profile, type Screen, settings } from '../ui/store.ts';
import type { AthleteAssets } from '../view/AthleteView.ts';
import { GameView } from '../view/GameView.ts';
import { KEEPER_LOOK, KITS, RIVAL_LOOK } from '../view/kit.ts';
import { QUALITY, type Quality } from '../view/quality.ts';
import { AudioManager } from './AudioManager.ts';
import { DEFAULT_BINDS, InputManager } from './InputManager.ts';
import { LeagueMode, type LeagueOptions } from './modes/LeagueMode.ts';
import { MatchMode, type MatchOptions } from './modes/MatchMode.ts';
import { NetMode } from './modes/NetMode.ts';
import type { Command, Play } from './modes/Play.ts';
import { type SetOptions, SetPieceMode } from './modes/SetPieceMode.ts';
import { MultiplayerManager } from './net/MultiplayerManager.ts';
import { ReplayRecorder } from './ReplayRecorder.ts';

/** Owns the systems and passes the frame through them in a fixed order: input, simulation, picture, sound. */
export class GameEngine {
  readonly input = new InputManager(); readonly audio = new AudioManager(); readonly rec = new ReplayRecorder(); readonly view: GameView; readonly net: MultiplayerManager; mode: Play | null = null; private last: (() => void) | null = null; /** the page a game goes back to */ private from: Screen = 'menu'; private idle: SetPieceSim | null = null; private offs: (() => void)[] = []; private pos = new Vector3(); private tgt = new Vector3(); private turn = 0; private wake = (): void => this.audio.wake(); /** the ranked run is over: hand it to the server for checking */ ranked: ((seed: number, shots: number[][]) => void) | null = null; frames = 0; private lock: { release(): Promise<void> } | null = null;
  constructor(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, A: AthleteAssets, el: HTMLElement, quality: Quality['name']) {
    this.view = new GameView(gl, scene, camera, A, QUALITY[quality], settings.get().venue); this.view.ball.dress(profile.get().ball); const i = this.input; i.attach(el); const b = settings.get().binds; if (b) i.binds = { ...DEFAULT_BINDS, ...b } as typeof i.binds; i.onAny = this.wake; i.onPress = a => { if (a === 'pause') { this.pause(!hud.get().paused); return; } if (hud.get().paused || hud.get().end) return; this.mode?.press(a); }; i.onRelease = a => { if (!hud.get().paused) this.mode?.release(a); }; i.onTap = p => { if (!hud.get().paused && !hud.get().end) this.mode?.tap(p); }; i.onDevice = d => hud.set({ device: d });
    this.net = new MultiplayerManager({ playing: () => this.mode instanceof NetMode, begin: m => { this.start(() => { this.mode = new NetMode(this, m); }, false); }, message: m => { if (this.mode instanceof NetMode) this.mode.message(m); else if (m.t === 'end') return; }, binary: x => { if (this.mode instanceof NetMode) this.mode.binary(x); } });
    const S = settings.get(); this.audio.volumes(S.sound, S.crowd); let seen = S; this.offs.push(settings.sub(() => { const n = settings.get(); if (n.venue !== seen.venue) this.view.stadium.apply(n.venue); if (n.sound !== seen.sound || n.crowd !== seen.crowd) this.audio.volumes(n.sound, n.crowd); if (n.binds !== seen.binds) i.binds = { ...DEFAULT_BINDS, ...(n.binds ?? {}) } as typeof i.binds; seen = n; })); let look = profile.get(); this.offs.push(profile.sub(() => { const n = profile.get(); if (n.ball !== look.ball) this.view.ball.dress(n.ball); if (n.look !== look.look && this.idle) this.backdrop(false); if (n.look !== look.look || n.name !== look.name) this.net.refresh(); look = n; }));
    const vis = (): void => { if (document.hidden) { this.audio.sleep(); if (this.mode && !(this.mode instanceof NetMode)) this.pause(true); } else { if (this.mode || this.idle) this.audio.wake(); if (this.mode) this.awake(true); } }; document.addEventListener('visibilitychange', vis); this.offs.push(() => document.removeEventListener('visibilitychange', vis)); this.ranked = (seed, shots) => { if (this.net.authoritative) this.net.send({ t: 'soloEnd', seed, shots }); }; this.backdrop(true);
  }
  quality(q: Quality['name']): void { this.view.setQuality(QUALITY[q]); }

  // ------------------------------------------------------------------ games
  private start(make: () => void, again = true): void { this.mode?.dispose(); this.mode = null; this.idle = null; const s = app.get().screen; if (s !== 'game') this.from = s === 'league' || s === 'friendly' || s === 'frikik' || s === 'practice' ? s : 'menu'; app.set({ screen: 'game' }); hud.set({ ...HUD0, device: this.input.device }); this.input.clear(); this.audio.wake(); this.awake(true); make(); if (again) this.last = () => this.start(make); else this.last = null; }
  /** Aiming or waiting for the other one means not touching the screen, and a phone that goes to sleep takes an online game down with it. */
  private awake(on: boolean): void { const l = this.lock; this.lock = null; void l?.release().catch(() => { }); if (!on) return; const w = (navigator as { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock; w?.request('screen').then(x => { if (this.mode) this.lock = x; else void x.release(); }).catch(() => { }); }
  setPiece(o: SetOptions): void { if (o.game !== 'challenge') { this.start(() => { this.mode = new SetPieceMode(this, o); }); return; } const go = (): void => { void this.net.soloSeed().then(seed => { this.start(() => { this.mode = new SetPieceMode(this, { ...o, seed: seed ?? undefined }); }, false); this.last = go; }); }; go(); }
  match(o: MatchOptions): void { this.start(() => { this.mode = new MatchMode(this, o); }); }
  league(o: LeagueOptions): void { this.start(() => { this.mode = new LeagueMode(this, o); }); }
  again(): void { if (this.mode instanceof NetMode) { this.leaveGame('room'); return; } this.last?.(); }
  command(c: Command): void { if (!hud.get().paused) this.mode?.command(c); }
  pause(on: boolean): void { if (!this.mode || hud.get().end) return; hud.set({ paused: on }); this.input.clear(); this.mode.paused = on; if (on) this.audio.ui(false); }
  /** back to a menu; leaving an online game gives it up */
  leaveGame(to: 'menu' | 'room'): void { const n = this.mode instanceof NetMode; if (n && to === 'menu' ) this.net.leave(); this.mode?.dispose(); this.mode = null; this.awake(false); this.input.context = 'off'; this.input.clear(); this.view.aim.hide(); hud.set({ ...HUD0, device: this.input.device }); app.set({ screen: n && to === 'room' && online.get().room ? 'room' : n ? 'online' : this.from }); this.backdrop(true); }

  /** the picture behind the menus: the own player with the ball, in the empty light of the stadium */
  private backdrop(cut: boolean): void { const s = new SetPieceSim({ kind: 'freekick', humanKeeper: false, level: 'intermediate', seed: 4 }); s.place({ x: -3.5, z: 20, wall: 4 }); this.idle = s; const l = profile.get().look; this.view.showSetPiece(s, { shooter: l, keeper: KEEPER_LOOK, wall: l.shirt === RIVAL_LOOK.shirt ? { ...RIVAL_LOOK, ...KITS[1]!.look } : RIVAL_LOOK }); if (cut) this.view.lens.cut(); }
  spinLook(d: number): void { this.turn += d; }

  frame(raw: number): void {
    const dt = Math.min(raw, 0.1); this.frames++; this.input.poll(); this.net.pump(); const m = this.mode, H = hud.get();
    if (m) { if (H.paused && !(m instanceof NetMode)) this.view.update(0, null, 1); else m.frame(dt); this.audio.update(this.view.camera, m.replaying ? null : m.sim?.ball ?? null, this.view.stadium.buzz, dt); return; }
    const s = this.idle; if (!s) return; const v = this.view, look = app.get().screen === 'look' || app.get().screen === 'name', tall = v.camera.aspect < 1, sh = v.shooterView; v.update(dt, s, 1); if (sh && look) sh.root.rotation.y += this.turn; const x = s.sx, z = s.sz;
    // the player stands beside the menu: to the right on wide screens, above it on tall ones
    const a = look ? 0.35 : 0.62 + Math.sin(performance.now() / 9000) * 0.12, d = look ? (tall ? 3.9 : 3.5) : tall ? 5.4 : 4.4, side = tall ? 0 : look ? 0.75 : 0.95; this.pos.set(x + Math.sin(a) * d, look ? 1.25 : 1.05, z - Math.cos(a) * d); this.tgt.set(x + Math.cos(a) * side, tall ? (look ? 0.55 : 0.25) : look ? 0.95 : 1.05, z + Math.sin(a) * side); v.lens.free(this.pos, this.tgt, tall ? 46 : 33, dt, 2.6); this.audio.update(v.camera, null, 0, dt);
  }
  dispose(): void { this.mode?.dispose(); this.mode = null; this.awake(false); this.net.dispose(); this.input.detach(); this.offs.forEach(f => f()); this.audio.sleep(); }
}
