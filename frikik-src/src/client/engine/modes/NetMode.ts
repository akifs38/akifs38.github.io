import { TICK } from '../../../shared/constants.ts';
import { clamp } from '../../../shared/math.ts';
import { IDLE, keeperToRow, MatchNet, matchToRow, SetPieceNet } from '../../../shared/net/adapters.ts';
import { Predictor, quality } from '../../../shared/net/Predictor.ts';
import type { InputRow, Look, Result, ServerMsg } from '../../../shared/net/protocol.ts';
import { type MatchEvent, MatchSim, MPhase } from '../../../shared/sim/MatchSim.ts';
import { Phase, SetPieceSim, type ShotReport, type SimEvent } from '../../../shared/sim/SetPieceSim.ts';
import type { ShotCommand } from '../../../shared/systems/ShootingSystem.ts';
import { app, hud, online, profile, settings } from '../../ui/store.ts';
import { KEEPER_LOOK, KITS, RIVAL_LOOK } from '../../view/kit.ts';
import type { CameraName } from '../../view/CameraController.ts';
import type { GameEngine } from '../GameEngine.ts';
import type { Action, Pointer } from '../InputManager.ts';
import { ShotAim } from '../ShotAim.ts';
import { matchHud, readMatch } from './MatchMode.ts';
import { type Command, Play } from './Play.ts';
import { KeeperHands, OUTCOME_TEXT, sameColour } from './SetPieceMode.ts';

type Begin = Extract<ServerMsg, { t: 'begin' }>;
/**
 * An online game as one player sees it. The local simulation is only a forecast: it reacts to the own hands at once, and every
 * snapshot replaces it with the truth. Score, outcome and speed on the display always come from messages of the authority.
 */
export class NetMode extends Play {
  sim!: SetPieceSim | MatchSim; readonly you: 0 | 1; private pred: Predictor | null = null; private aim = new ShotAim(); private hands = new KeeperHands(); private shooter = -1; private muted = false; /** the own shot until the authority shows it; repeated until it is confirmed */ private fire: { c: ShotCommand; n: number[]; tick: number; at: number; sent: number; ok: boolean } | null = null; private turn = -1; private quiet = false; private deadline = 0; private offs: { x: number; z: number }[] = []; private was: { x: number; z: number }[] = []; private left = 0; private kicked = 0; private phase = 0; private looks: [Look, Look]; private over = false; private froze = 0; private done = 0; private reported: ShotReport | null = null;
  constructor(e: GameEngine, readonly m: Begin) {
    super(e); this.you = m.you as 0 | 1; const seats = online.get().room?.seats ?? [], mine = profile.get().look; let other = seats[1 - this.you]?.look ?? RIVAL_LOOK; if (sameColour(mine.shirt, other.shirt)) { const k = KITS.find(q => !sameColour(q.look.shirt, mine.shirt))!; other = { ...other, ...k.look }; } this.looks = this.you === 0 ? [mine, other] : [other, mine]; const name = (i: number): string => seats[i]?.name ?? 'Oyuncu';
    e.input.context = m.mode === 'match' ? 'match' : 'set'; hud.set({ kind: m.mode === 'match' ? 'match' : 'set', online: true, title: { duel: 'Frikik düellosu', penalty: 'Penaltılar', match: '1’e 1' }[m.mode], names: [name(this.you), name(1 - this.you)], colors: [this.looks[this.you].shirt, this.looks[(1 - this.you) as 0 | 1].shirt], marks: m.mode === 'penalty' ? [[], []] : null, need: m.options.shots, shots: m.options.shots * 2, net: 3 });
    if (m.mode === 'match') { const n = new MatchNet(m.seed, m.options.seconds); this.start(n, m.tick); n.sim.on = this.matchEvent; e.view.showMatch(n.sim, this.looks); e.view.lens.cut(); e.audio.whistle(); }
  }
  private start(n: SetPieceNet | MatchNet, tick: number): void { this.sim = n.sim; if (this.pred) this.pred.swap(n, tick); else this.pred = new Predictor(n, this.you, b => this.e.net.binary(b), on => { this.muted = on; }, () => this.corrected()); this.e.rec.begin(this.sim); }

  message(m: ServerMsg): void {
    switch (m.t) {
      case 'pong': this.pred?.pong(m.c, m.tick, performance.now()); this.e.net.heard(Math.round(this.pred?.rtt ?? 0)); break;
      case 'round': this.round(m); break;
      case 'shotTaken': if (this.fire) this.fire.ok = true; break;
      case 'report': this.report(m); break;
      case 'event': if (m.k === 'pause') { this.froze = performance.now() + (m.left ?? 25) * 1000; hud.set({ waiting: m.away ? 'Rakibin ekrandan ayrıldı, dönmesi bekleniyor' : 'Rakibin bağlantısı koptu, dönmesi bekleniyor' }); } else if (m.k === 'resume') { this.froze = 0; this.pred?.resync(); hud.set({ waiting: '', left: 0 }); } else if (m.k === 'goal') { const mine = m.team === this.you, { audio: a, view: v } = this.e; a.crowd('goal'); a.whistle(); v.stadium.cheer(1); hud.set({ banner: 'GOL!', sub: mine ? '' : 'Rakip buldu' }); setTimeout(() => hud.set({ banner: '', sub: '' }), 2200); } break;
      case 'end': this.finish(m.result); break; case 'error': if (m.code === 'lost' && !this.over) { this.over = true; hud.set({ waiting: '', end: { title: 'Bağlantı koptu', score: '', sub: 'Oyuna geri dönülemedi', rows: [], names: null, rematch: '', online: true } }); } break; default: break;
    }
  }
  private round(m: Extract<ServerMsg, { t: 'round' }>): void {
    this.stopReplay(); this.shooter = m.shooter; this.turn = m.n; const kind = this.m.mode === 'penalty' ? 'penalty' as const : 'freekick' as const, n = new SetPieceNet(kind, 0, m.layout, m.spot, m.shooter, m.tick, true), mine = m.shooter === this.you, S = this.looks[m.shooter as 0 | 1], K = this.looks[(1 - m.shooter) as 0 | 1]; this.start(n, m.tick); n.sim.on = this.setEvent; this.fire = null; this.done = 0; this.reported = null; this.phase = 0; this.deadline = m.tick + m.aim * TICK;
    this.e.view.showSetPiece(n.sim, { shooter: S, keeper: { ...KEEPER_LOOK, skin: K.skin, hair: K.hair, tint: K.tint }, wall: K }); this.aim.reset(n.sim.spot); this.e.view.lens.use(mine ? settings.get().camera : 'keeper', true); const T = m.tally, me = T[this.you], it = T[(1 - this.you) as 0 | 1];
    hud.set({ role: mine ? 'shooter' : 'keeper', phase: 0, report: null, analysis: false, distance: Math.round(Math.hypot(m.spot.x, m.spot.z) * 10) / 10, wall: n.sim.spot.wall, camera: this.e.view.lens.name, shot: m.n + 1, banner: '', sub: '', canReplay: false, score: this.m.mode === 'duel' ? [me.points, it.points] : [me.goals, it.goals], marks: this.m.mode === 'penalty' ? [[...me.marks], [...it.marks]] : null });
  }
  private report(m: Extract<ServerMsg, { t: 'report' }>): void {
    const r = m.r, mine = this.shooter === this.you, me = m.tally[this.you], it = m.tally[(1 - this.you) as 0 | 1]; this.reported = r; this.count(r, this.m.mode === 'penalty' ? 'penalty' : 'freekick', mine); this.cheer(r, mine); hud.set({ banner: OUTCOME_TEXT[r.outcome], sub: this.m.mode === 'duel' && (mine ? r.points : r.savePoints) ? `+${mine ? r.points : r.savePoints} puan` : '', score: this.m.mode === 'duel' ? [me.points, it.points] : [me.goals, it.goals], marks: this.m.mode === 'penalty' ? [[...me.marks], [...it.marks]] : null }); this.done = 0.001;
  }
  private finish(r: Result): void {
    if (this.over) return; this.over = true; const y = this.you, o = (1 - y) as 0 | 1, won = r.winner === y, A = r.tally[y], B = r.tally[o], pct = (g: number, n: number): string => n ? `%${Math.round(g / n * 100)}` : '-'; this.played(won, true); online.set({ result: r }); this.e.audio.whistle(true); if (won) { this.e.audio.crowd('goal'); this.e.view.stadium.cheer(1); }
    const rows: [string, string, string][] = r.mode === 'match' && r.match ? [['Şut', String(r.match[y].shots), String(r.match[o].shots)], ['İsabetli', String(r.match[y].onTarget), String(r.match[o].onTarget)], ['Kurtarış', String(r.match[y].saves), String(r.match[o].saves)], ['Kapılan top', String(r.match[y].tackles), String(r.match[o].tackles)], ['En sert şut', `${r.match[y].best}`, `${r.match[o].best}`]] : [['Gol', `${A.goals}/${A.shots}`, `${B.goals}/${B.shots}`], ['Kurtarış', String(A.saves), String(B.saves)], ['İsabet', pct(A.onTarget, A.shots), pct(B.onTarget, B.shots)], ['En sert vuruş', `${A.bestSpeed} km/sa`, `${B.bestSpeed} km/sa`], ['Köşeye yakınlık', A.goals ? String(Math.round(A.placement / A.goals)) : '-', B.goals ? String(Math.round(B.placement / B.goals)) : '-']];
    setTimeout(() => { if (this.e.mode === this) hud.set({ waiting: '', banner: '', sub: '', end: { title: r.winner < 0 ? 'Berabere' : won ? 'Kazandın' : 'Kaybettin', score: `${r.score[y]} - ${r.score[o]}`, sub: r.reason === 'left' ? 'Rakip oyundan ayrıldı' : r.mode === 'duel' ? 'Toplam puan' : 'Maç sonu', names: hud.get().names, rows, rematch: r.reason === 'left' ? '' : 'Odaya dön', online: true } }); }, r.reason === 'left' ? 200 : 1300);
  }
  private setEvent = (ev: SimEvent): void => { if (this.muted || ev.t === 'result') return; if (ev.t === 'kick') this.kicked = performance.now(); this.onSet(ev); }; private matchEvent = (ev: MatchEvent): void => { if (!this.muted && ev.t !== 'goal') this.onMatch(ev); };

  binary(b: ArrayBuffer): void { this.pred?.receive(b, performance.now()); }
  /** the newest snapshot goes in once per picture, however many arrived */
  private correct(now: number): void {
    const p = this.pred, s = this.sim, v = this.e.view; if (!p?.waiting || !s) return; const o = v.ball.offset, x = s.ball.p.x + o.x, y = s.ball.p.y + o.y, z = s.ball.p.z + o.z, ph = s.phase; this.was = s instanceof MatchSim ? s.players.map((q, i) => ({ x: q.x + (this.offs[i]?.x ?? 0), z: q.z + (this.offs[i]?.z ?? 0) })) : [];
    if (!p.apply(now)) return; o.set(x - s.ball.p.x, y - s.ball.p.y, z - s.ball.p.z); if (o.length() > 2.6 || (ph !== s.phase && s instanceof MatchSim && s.phase === MPhase.Kickoff)) { o.set(0, 0, 0); v.ball.clearTrail(); } if (s instanceof MatchSim) s.players.forEach((q, i) => { const w = this.was[i]!, d = { x: w.x - q.x, z: w.z - q.z }; this.offs[i] = Math.hypot(d.x, d.z) > 2.5 ? { x: 0, z: 0 } : d; });
  }
  /** right after a correction: put back what the authority has not heard of yet */
  private corrected(): void { const f = this.fire, s = this.sim; if (!f || !(s instanceof SetPieceSim) || s.phase !== Phase.Aim) return; if (performance.now() - f.at > 8000) { this.fire = null; return; } if (s.shoot(f.c)) s.t = clamp((s.tick - f.tick) / TICK, 0, s.runTime - 0.05); }

  press(a: Action): void { const s = this.sim; if (this.replaying) { if (a === 'camera') this.nextCamera(); else this.stopReplay(); return; } if (!(s instanceof SetPieceSim)) return; if (this.shooter === this.you) { if (a === 'shoot' && s.phase === Phase.Aim && !this.fire) this.aim.start(); if (s.phase === Phase.Aim && (a === 'techNext' || a === 'techPrev')) this.aim.step(a === 'techNext' ? 1 : -1); if (a === 'camera') this.nextCamera(); } else if (a === 'shoot') this.hands.key(this.e.input); if (a === 'replay') this.command({ c: 'replay' }); }
  release(a: Action): void { const s = this.sim; if (a !== 'shoot' || !(s instanceof SetPieceSim) || this.shooter !== this.you) return; const raw = this.aim.release(); if (!raw || s.phase !== Phase.Aim || this.fire) return; const n = SetPieceSim.encode(raw), c = SetPieceSim.decode(n); if (!c) return; const now = performance.now(); this.e.net.send({ t: 'shot', s: n, n: this.turn }); this.fire = { c, n, tick: s.tick, at: now, sent: now, ok: false }; s.shoot(c); this.e.view.aim.hide(); }
  override tap(p: Pointer): void { if (this.shooter >= 0 && this.shooter !== this.you && !this.replaying) this.hands.tap(this.e, p); }
  override command(c: Command): void { const s = this.sim, aiming = s instanceof SetPieceSim && s.phase === Phase.Aim && this.shooter === this.you; if (c.c === 'technique' && aiming) this.aim.technique(c.id); else if (c.c === 'spin' && aiming) this.aim.spin(c.side, c.lift); else if (c.c === 'run' && aiming) this.aim.run(c.v); else if (c.c === 'camera') this.nextCamera(c.id); else if (c.c === 'replay') { if (this.replaying) this.stopReplay(); else if (hud.get().canReplay) { this.back = 2.2; this.startReplay(['side']); } } else if (c.c === 'next' && this.replaying) this.stopReplay(); }
  protected override liveCamera(): CameraName { return this.shooter === this.you ? settings.get().camera : 'keeper'; }

  private hand(): InputRow { const s = this.sim, i = this.e.input; if (this.over) return IDLE; if (s instanceof MatchSim) return matchToRow(readMatch(i, this.e, this.you)); return this.shooter === this.you ? IDLE : keeperToRow(this.hands.take(i, s.keeper.x)); }
  frame(dt: number): void {
    const { view: v, input: i, rec } = this.e, p = this.pred, s = this.sim, now = performance.now(); if (!p || !s) return; let ticks = 0; this.correct(now); const F = this.fire; if (F && !F.ok && !this.froze && now - F.sent > 700 && now - F.at < 8000) { F.sent = now; this.e.net.send({ t: 'shot', s: F.n, n: this.turn }); }
    // never a silent standstill: say what is being waited for, and give up when nothing comes back
    if (!this.froze && !this.over) { const q = p.silence(now) > 1800; if (q !== this.quiet) { this.quiet = q; hud.set({ waiting: q ? 'Bağlantı bekleniyor' : '' }); if (!q) p.resync(); } } if (this.froze && !this.over && now > this.froze + 6000) this.message({ t: 'error', code: 'lost' });
    if (!this.froze) { if (s instanceof MatchSim) { const q = s.players[s.active[(1 - this.you) as 0 | 1]]; if (q) { const k = Math.max(5.4, q.speed); p.assume([q.vx / k, q.vz / k, q.speed > 5.8 ? 1 : 0, 0, 0]); } } p.advance(now, () => { ticks++; v.beforeTick(s); const live = s instanceof SetPieceSim ? s.phase !== Phase.Aim && (s.phase !== Phase.Done || s.t < 1) : s.phase === MPhase.Play; if (live && !this.replaying) rec.record(s); return this.hand(); }); if (ticks) i.ticked(); } else hud.set({ left: Math.max(0, Math.ceil((this.froze - now) / 1000)) });
    const f = p.serverTick(now) + p.lead, alpha = this.froze ? 1 : clamp(f - Math.floor(f), 0, 1), k = Math.exp(-dt * 11); v.ball.offset.multiplyScalar(k); for (const o of this.offs) { o.x *= k; o.z *= k; }
    if (this.replaying) { v.aim.pass(null, 0, v.camera, 0); i.takeDrag(); this.frameReplay(dt); } else if (s instanceof MatchSim) { i.takeDrag(); v.update(dt, s, alpha, this.offs); v.lens.match(s, this.you, v.ballPos, dt); v.aim.rings(s, this.you, [this.looks[0].shirt, this.looks[1].shirt], this.offs); v.aim.pass(s, this.you, v.camera, dt, this.offs); const me = s.players[s.active[this.you]]; if (me) this.steps(dt, me.x, me.z, me.speed); }
    else {
      const aiming = this.shooter === this.you && s.phase === Phase.Aim && !this.over && !this.fire; if (aiming) { this.aim.update(dt, i); s.pose(this.aim.cmd); } else i.takeDrag(); v.update(dt, s, alpha); v.lens.setPiece(s, v.ballPos, (s.shot ?? this.aim.cmd).yaw, dt, 0); if (aiming && settings.get().aim !== 'off') v.aim.show(s, this.aim.cmd, 0.5, v.camera.position, now / 1000); else v.aim.hide(); if (s.phase === Phase.RunUp) this.steps(dt, s.sx, s.sz, s.sv);
      if (s.phase !== this.phase) { if (this.phase < Phase.Flight && s.phase === Phase.Flight && now - this.kicked > 400) { this.kicked = now; this.onSet({ t: 'kick', power: clamp(Math.hypot(s.ball.v.x, s.ball.v.z) / 32, 0.2, 1) }); } this.phase = s.phase; hud.set({ phase: s.phase }); if (s.phase !== Phase.Aim && this.aim.charging) this.aim.cancel(); } if (this.done) { this.done += dt; if (this.done > 0.7 && !hud.get().analysis) hud.set({ report: this.reported, analysis: true, canReplay: true, banner: '', sub: '' }); }
    }
    this.left -= dt; if (this.left <= 0) { this.left = 0.1; const bars = quality(p.rtt, p.jitter, p.snapshots ? p.quiet : 0); hud.set({ net: bars, rtt: Math.round(p.rtt) }); if (s instanceof MatchSim) { matchHud(s, this.you); hud.set({ score: [s.score[this.you], s.score[(1 - this.you) as 0 | 1]] }); } else hud.set({ clock: s.phase === Phase.Aim ? String(Math.max(0, Math.ceil((this.deadline - s.tick) / TICK))) : '' }); }
  }
  protected override afterReplay(): void { hud.set({ report: this.reported, analysis: true, canReplay: false }); }
  override dispose(): void { super.dispose(); if (app.get().screen === 'game') app.set({ screen: online.get().room ? 'room' : 'online' }); }
}
