import { Vector3 } from 'three';
import { DT } from '../../../shared/constants.ts';
import type { Look } from '../../../shared/net/protocol.ts';
import type { Contact } from '../../../shared/physics/PhysicsEngine.ts';
import { type MatchEvent, MatchSim } from '../../../shared/sim/MatchSim.ts';
import type { ShotReport, SimEvent } from '../../../shared/sim/SetPieceSim.ts';
import { SetPieceSim } from '../../../shared/sim/SetPieceSim.ts';
import type { TechniqueId } from '../../../shared/systems/ShootingSystem.ts';
import { hud, HUD0, settings, stats } from '../../ui/store.ts';
import { CAMERAS, type CameraName } from '../../view/CameraController.ts';
import type { GameEngine } from '../GameEngine.ts';
import type { Action, Pointer } from '../InputManager.ts';

/** What the on-screen controls may ask for. */
export type Command = { c: 'technique'; id: TechniqueId } | { c: 'spin'; side: number; lift: number } | { c: 'run'; v: number } | { c: 'camera'; id?: CameraName } | { c: 'next' } | { c: 'replay' } | { c: 'spot'; x: number; z: number } | { c: 'wall'; n: number } | { c: 'recall' } | { c: 'mirror' } | { c: 'again' };
export const vibrate = (p: number | number[]): void => { if (settings.get().vibrate && hud.get().device === 'touch') try { navigator.vibrate?.(p); } catch { /* not allowed here */ } };
const P = new Vector3();

/** What every game shares: the fixed-step clock, sounds and shakes for simulation events, instant replay, cameras. */
export abstract class Play {
  protected acc = 0; protected cams: CameraName[] | null = null; private camAt = 0; private feet = 0; paused = false; protected back = 4.2;
  constructor(protected readonly e: GameEngine) { hud.set({ ...HUD0, device: e.input.device, camera: settings.get().camera }); }
  abstract readonly sim: SetPieceSim | MatchSim; abstract frame(dt: number): void; abstract press(a: Action): void; abstract release(a: Action): void; command(_c: Command): void { } tap(_p: Pointer): void { } resume(): void { } dispose(): void { this.stopReplay(); }
  get replaying(): boolean { return this.cams !== null; }

  protected onSet = (ev: SimEvent): void => {
    const { audio: a, view: v } = this.e, b = this.sim.ball; switch (ev.t) {
      case 'kick': a.kick(b.p, ev.power); v.lens.kick(ev.power * 0.5); vibrate(18); a.crowd('build'); break; case 'contact': this.contact(ev.c); break; case 'catch': a.gloves(b.p, 14); vibrate(20); break; case 'result': this.result(ev.r); break;
    }
  };
  protected result(_r: ShotReport): void { }
  protected onMatch = (ev: MatchEvent): void => {
    const { audio: a, view: v } = this.e, b = this.sim.ball; switch (ev.t) { case 'kick': a.kick(b.p, 0.35 + ev.power * 0.65); if (ev.power > 0.5) { v.lens.kick(ev.power * 0.5); a.crowd('build'); } vibrate(14); break; case 'pass': a.kick(b.p, 0.3); break; case 'touch': a.kick(b.p, 0.12); break; case 'tackle': a.body(b.p, ev.won ? 12 : 7); if (ev.won) vibrate(16); break; case 'foul': a.whistle(); break; case 'contact': this.contact(ev.c); break; case 'catch': a.gloves(b.p, 12); a.crowd('save'); break; default: break; }
  };
  private contact(c: Contact): void { const { audio: a, view: v } = this.e, p = this.sim.ball.p; if (c.kind === 'ground') a.bounce(p, c.speed); else if (c.kind === 'post') { a.post(p, c.speed); v.lens.kick(0.8); a.crowd('near'); vibrate([10, 20, 30]); } else if (c.kind === 'net') a.net(p, c.speed); else if (c.kind === 'board') a.body(p, c.speed); else if (c.kind === 'body') { if (c.owner >= 100 && c.owner < 200 && c.speed > 3) a.gloves(p, c.speed); else if (c.speed > 2) a.body(p, c.speed); } }
  /** footsteps follow the strides that are really drawn: one per 1.1-2 m */
  protected steps(dt: number, x: number, z: number, speed: number): void { if (speed < 1) { this.feet = 0.6; return; } this.feet += dt * speed / (0.75 + speed * 0.14); if (this.feet >= 1) { this.feet -= 1; this.e.audio.footstep({ x, y: 0, z }, speed); } }

  protected count(r: ShotReport, kind: 'freekick' | 'penalty', mine: boolean): void { if (r.outcome === 'timeout') return; if (!mine) { if (r.outcome === 'save') stats.set(s => ({ saves: s.saves + 1 })); return; } const g = r.outcome === 'goal' ? 1 : 0, fk = kind === 'freekick' ? 1 : 0; stats.set(s => ({ shots: s.shots + 1, goals: s.goals + g, onTarget: s.onTarget + (r.onTarget ? 1 : 0), bestSpeed: Math.max(s.bestSpeed, r.speed), fkShots: s.fkShots + fk, fkGoals: s.fkGoals + g * fk, penShots: s.penShots + 1 - fk, penGoals: s.penGoals + g * (1 - fk) })); }
  protected played(won: boolean, online: boolean): void { stats.set(s => ({ played: s.played + 1, won: s.won + (won ? 1 : 0), onlinePlayed: s.onlinePlayed + (online ? 1 : 0), onlineWon: s.onlineWon + (online && won ? 1 : 0) })); }
  protected cheer(r: ShotReport, mine: boolean): void { const { audio: a, view: v } = this.e; if (r.outcome === 'goal') { a.crowd('goal'); v.stadium.cheer(1); vibrate(mine ? [30, 40, 60] : 20); } else if (r.outcome === 'save') { a.crowd('save'); v.stadium.cheer(0.45); } else if (r.outcome === 'post') a.crowd('near'); else a.crowd('away'); }

  // ------------------------------------------------------------------ replay
  startReplay(cams: CameraName[]): void { if (this.replaying || !this.e.rec.play(this.back)) return; this.cams = cams; this.camAt = 0; this.e.view.lens.use(cams[0]!, true); this.e.view.ball.clearTrail(); this.e.view.aim.hide(); hud.set({ replay: true, camera: cams[0]!, report: null }); }
  stopReplay(): void { if (!this.replaying) return; this.cams = null; const c = settings.get().camera; this.e.view.ball.clearTrail(); this.e.view.lens.use(this.liveCamera(), true); hud.set({ replay: false, camera: c }); this.afterReplay(); }
  protected afterReplay(): void { } protected liveCamera(): CameraName { return settings.get().camera; }
  protected frameReplay(dt: number): void {
    const { rec, view: v } = this.e, g = rec.ghost!, more = rec.step(dt * 0.42, () => v.beforeTick(g)); v.update(dt * 0.42, g, rec.alpha); this.camAt += dt; if (this.cams!.length > 1 && this.camAt > this.back / 0.42 / this.cams!.length) { this.camAt = 0; this.cams!.push(this.cams!.shift()!); v.lens.use(this.cams![0]!, true); hud.set({ camera: this.cams![0]! }); }
    if (g instanceof SetPieceSim) v.lens.setPiece(g, v.ballPos, g.shot?.yaw ?? 0, dt * 0.7, 0); else { const b = g.ball.p, z = Math.sign(b.z) || 1; P.set(b.x + 6.5, 1.9, b.z - z * 5.5); v.lens.free(P, v.ballPos, v.camera.aspect < 1 ? 58 : 40, dt, 3); } if (!more) this.stopReplay();
  }
  protected nextCamera(id?: CameraName): void { const L = CAMERAS, now = this.replaying ? this.cams![0]! : this.e.view.lens.name, n = id ?? L[(L.indexOf(now) + 1) % L.length]!; if (this.replaying) { this.cams = [n]; this.e.view.lens.use(n); } else { settings.set({ camera: n }); this.e.view.lens.use(n); } hud.set({ camera: n }); }

  /** runs whole ticks of 1/60 s; what is left over becomes the drawing position between two ticks */
  protected advance(dt: number, tick: () => void): number { this.acc += Math.min(dt, 0.1); let n = 0; while (this.acc >= DT) { this.acc -= DT; tick(); n++; } if (n) this.e.input.ticked(); return this.acc / DT; }
}
export type { Look };
