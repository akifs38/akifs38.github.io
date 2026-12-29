import { TICK } from '../constants.ts';
import { Packer, Rng } from '../math.ts';
import { type MatchSim, MPhase } from '../sim/MatchSim.ts';
import { Phase, SetPieceSim, type ShotReport, type Spot } from '../sim/SetPieceSim.ts';
import { FreeKickController } from '../systems/FreeKickController.ts';
import { MatchNet, type NetSim, SetPieceNet } from './adapters.ts';
import type { InputRow, OnlineMode, PlayerTally, Result, RoomOptions, ServerMsg } from './protocol.ts';
import { SnapshotEncoder } from './protocol.ts';
import { Timeline, WINDOW } from './Timeline.ts';

export interface Player { send(m: ServerMsg): void; /** false: the line is too busy and the packet was thrown away */ sendBin(b: ArrayBuffer): boolean | void }
const tally = (): PlayerTally => ({ goals: 0, shots: 0, onTarget: 0, saves: 0, points: 0, bestSpeed: 0, placement: 0, marks: [] });
export const AIM_SECONDS = 30, PAUSE_SECONDS = 25, SNAPSHOT_EVERY = 3;

/**
 * MatchManager of an online game: owns the only simulation that counts, the score and the order of shots.
 * Clients send wishes (inputs, a shot command); goals, saves, speeds and points are read from this simulation.
 */
export class Session {
  net!: NetSim; private line!: Timeline; private enc = [new SnapshotEncoder(), new SnapshotEncoder()] as const; private rng: Rng; tally: [PlayerTally, PlayerTally] = [tally(), tally()]; round = -1; shooter = 0; private deadline = 0; private doneAt = 0; private soon = false; private reported = false; private goals = 0; private roundMsg: ServerMsg | null = null; private taken = 0;
  over = false; paused = 0; private readonly begin: { seed: number };
  constructor(readonly mode: OnlineMode, readonly options: RoomOptions, readonly players: [Player, Player], seed: number, private readonly end: (r: Result) => void) {
    this.rng = new Rng(seed); this.begin = { seed: Math.floor(this.rng.next() * 2 ** 31) };
    if (mode === 'match') { this.net = new MatchNet(this.begin.seed, options.seconds); this.line = new Timeline(this.net); }
    players.forEach((p, i) => p.send(this.beginMsg(i))); if (mode !== 'match') this.nextRound(0);
  }
  private beginMsg(you: number): ServerMsg { return { t: 'begin', mode: this.mode, you, options: this.options, seed: this.mode === 'match' ? this.begin.seed : 0, tick: this.net?.tick ?? 0 }; }
  private all(m: ServerMsg): void { for (const p of this.players) p.send(m); }

  // ------------------------------------------------------------------ rounds of the duel and the shoot-out
  private spotFor(n: number): Spot {
    if (this.mode === 'penalty') return { x: 0, z: 11, wall: 0 };
    // both players get the same place: a new one every full exchange, mirrored for the second player
    const pair = Math.floor(n / 2 / this.options.turn) * this.options.turn + (n % this.options.turn), r = new Rng(this.begin.seed + pair * 977), z = r.range(18.5, 27), x = r.range(-13, 13) * (n % (2 * this.options.turn) >= this.options.turn ? -1 : 1); return { x, z, wall: FreeKickController.advised({ z: 0, dir: 1, size: { w: 7.32, h: 2.44, post: 0.06, top: 0.9, bottom: 2 } }, x, z) };
  }
  private nextRound(tick: number): void {
    this.round++; this.shooter = Math.floor(this.round / this.options.turn) % 2; const layout = Math.floor(this.rng.next() * 2 ** 31), seed = Math.floor(this.rng.next() * 2 ** 31), spot = this.spotFor(this.round);
    this.net = new SetPieceNet(this.mode === 'penalty' ? 'penalty' : 'freekick', seed, layout, spot, this.shooter, tick, false); this.line = new Timeline(this.net); this.reported = false; this.doneAt = 0; this.taken = 0; this.deadline = tick + AIM_SECONDS * TICK; this.enc.forEach(e => e.reset());
    this.roundMsg = { t: 'round', n: this.round, shooter: this.shooter, spot, layout, tick, aim: AIM_SECONDS, tally: this.tally }; this.all(this.roundMsg); this.soon = true;
  }
  /** the shoot-out stops as soon as one side cannot be caught; a tie goes to sudden death */
  private decided(): boolean {
    const [a, b] = this.tally, n = this.options.shots; if (this.mode === 'duel') return a.shots >= n && b.shots >= n && (a.shots === b.shots) && (a.points !== b.points || a.shots >= n + 3);
    const la = Math.max(0, n - a.shots), lb = Math.max(0, n - b.shots); if (a.shots < n || b.shots < n) return a.goals > b.goals + lb || b.goals > a.goals + la; return a.shots === b.shots && a.goals !== b.goals;
  }

  input(p: 0 | 1, tick: number, rows: readonly InputRow[]): void { if (!this.over && !this.paused && this.line) this.line.input(p, tick, rows); }
  /** n: the round the shot was made for; the client repeats a shot until it is confirmed */
  shot(p: 0 | 1, raw: unknown, n?: unknown): void {
    if (this.over || this.paused || this.reported || !(this.net instanceof SetPieceNet) || p !== this.shooter || (n !== undefined && n !== this.round)) return; const c = SetPieceSim.decode(raw), s = this.net.sim; if (!c || s.phase !== Phase.Aim) return; this.line.mark(() => { s.shoot(c); }); this.taken = this.net.tick; this.all({ t: 'shotTaken', tick: this.net.tick }); this.soon = true;
  }

  /** called 60 times a second */
  step(): void {
    if (this.over || this.paused) return; const s = this.net.sim, was = s instanceof SetPieceSim ? s.phase : 0; this.line.step(() => { });
    if (s instanceof SetPieceSim) {
      if (s.phase === Phase.Aim && !this.reported && s.tick > this.deadline) { this.finishShot({ outcome: 'timeout', speed: 0, spin: 0, distance: 0, angle: 0, placement: 0, onTarget: false, points: 0, savePoints: 0 }); }
      if (s.phase !== was) this.soon = true; if (s.phase === Phase.Done) this.doneAt ||= s.tick; else this.doneAt = 0;
      // results become final once no late input can change them any more
      if (this.doneAt && !this.reported && s.tick > this.doneAt + WINDOW && s.report) this.finishShot(s.report);
      if (this.reported && s.tick > this.deadline) { if (this.decided()) this.finish(this.mode === 'duel' ? [this.tally[0].points, this.tally[1].points] : [this.tally[0].goals, this.tally[1].goals]); else this.nextRound(s.tick); return; }
    } else this.watch(s);
    if (this.soon || s.tick % SNAPSHOT_EVERY === 0) { this.soon = false; this.snapshot(); }
  }
  private watch(s: MatchSim): void { const g = s.score[0] + s.score[1]; if (g > this.goals && s.phase === MPhase.Goal && s.t > WINDOW / TICK) { this.goals = g; this.all({ t: 'event', k: 'goal', team: 1 - s.kickoff }); } if (s.phase === MPhase.End && s.t > 0.5) { this.tally.forEach((t, i) => { const q = s.stats[i]!; t.goals = s.score[i]!; t.shots = q.shots; t.onTarget = q.onTarget; t.saves = q.saves; t.bestSpeed = q.best; }); this.finish([s.score[0], s.score[1]]); } }
  private finishShot(r: ShotReport): void {
    this.reported = true; const s = this.tally[this.shooter]!, k = this.tally[1 - this.shooter]!; s.shots++; s.points += r.points; k.points += r.savePoints; if (r.onTarget) s.onTarget++; if (r.outcome === 'goal') { s.goals++; s.placement += r.placement; } if (r.outcome === 'save') k.saves++; s.bestSpeed = Math.max(s.bestSpeed, r.speed); s.marks.push(r.outcome === 'goal' ? 1 : 0);
    this.deadline = this.net.tick + Math.round(3.4 * TICK); this.all({ t: 'report', n: this.round, r, tally: this.tally });
  }
  private snapshot(): void { const a: number[] = []; this.net.pack(new Packer(a, true)); const f = Float32Array.from(a); this.players.forEach((p, i) => { const e = this.enc[i]!; if (p.sendBin(e.encode(this.net.tick, f)) === false) e.reset(); }); }

  private finish(score: [number, number], winner = score[0] === score[1] ? -1 : score[0] > score[1] ? 0 : 1, reason: Result['reason'] = 'finished'): void { if (this.over) return; this.over = true; this.snapshot(); const r: Result = { mode: this.mode, winner, score, tally: this.tally, match: this.net.sim instanceof SetPieceSim ? null : this.net.sim.stats, reason }; this.all({ t: 'end', result: r }); this.end(r); }
  /** a player is gone for good */
  forfeit(p: number): void { const s = this.net.sim; this.finish(this.mode === 'duel' ? [this.tally[0].points, this.tally[1].points] : this.mode === 'penalty' ? [this.tally[0].goals, this.tally[1].goals] : [...(s as MatchSim).score], 1 - p, 'left'); }
  pause(seconds: number, away = false): void { this.paused = seconds; this.all({ t: 'event', k: 'pause', left: seconds, away }); }
  resume(): void { this.paused = 0; this.all({ t: 'event', k: 'resume' }); }
  /** everything a returning player needs */
  rejoin(p: 0 | 1): void { const q = this.players[p]; q.send(this.beginMsg(p)); if (this.roundMsg) q.send(this.roundMsg); if (this.taken) q.send({ t: 'shotTaken', tick: this.taken }); this.enc[p].reset(); const a: number[] = []; this.net.pack(new Packer(a, true)); q.sendBin(this.enc[p].encode(this.net.tick, Float32Array.from(a))); }
}
