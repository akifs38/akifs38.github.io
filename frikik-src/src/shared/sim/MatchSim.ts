import { ARENA, BALL, DT, SMALL_GOAL } from '../constants.ts';
import { approach, clamp, DEG, len3, type Packer, packInt, Rng, set3, v3, wrapAngle } from '../math.ts';
import { type Ball, type Capsule, type Contact, type Goal, newBall, packBall, Part, PhysicsEngine } from '../physics/PhysicsEngine.ts';
import { BallController } from '../systems/BallController.ts';
import { GoalkeeperAI } from '../systems/GoalkeeperAI.ts';
import { Keeper, KEEPER_SKILL, type Level, Mode } from '../systems/Keeper.ts';
import { type Foe, PassingSystem, type PassPlan, REACT } from '../systems/PassingSystem.ts';
import { Act, ACT_HIT, PlayerController, type PlayerInput } from '../systems/PlayerController.ts';
import { applyLaunch, kick, type ShotCommand } from '../systems/ShootingSystem.ts';

export interface MatchInput extends PlayerInput { /** held to charge, released to shoot */ shoot: boolean; pass: boolean; through: boolean; tackle: boolean; slide: boolean; swap: boolean; jump: boolean; /** held: the steered man runs at the ball and goes for it, his team-mate joins in */ press: boolean }
export const noInput = (): MatchInput => ({ mx: 0, mz: 0, sprint: false, control: false, ax: NaN, az: NaN, shoot: false, pass: false, through: false, tackle: false, slide: false, swap: false, jump: false, press: false });
export type Side = 'human' | 'ai' | 'none';
export interface MatchConfig { seed: number; seconds: number; level: Level; /** who steers each team */ sides: [Side, Side]; perTeam: number; keepers: [boolean, boolean]; /** practice: no clock, no kick-offs, ball comes back */ practice?: boolean }
export const MPhase = { Kickoff: 0, Play: 1, Goal: 2, Restart: 3, End: 4 } as const;
export interface TeamStats { shots: number; onTarget: number; saves: number; passes: number; tackles: number; fouls: number; best: number }
export type MatchEvent = { t: 'kick'; power: number; id: number } | { t: 'touch'; id: number } | { t: 'pass'; id: number } | { t: 'tackle'; id: number; won: boolean } | { t: 'foul'; id: number } | { t: 'contact'; c: Contact } | { t: 'catch'; team: number } | { t: 'goal'; team: number; speed: number } | { t: 'phase'; phase: number };
const CHARGE = 0.85, RANK: Record<Level, number> = { beginner: 0, intermediate: 1, advanced: 2, professional: 3 }, /** a ball this far from the man who has it can be picked up without a tackle, metres; weak computer players guard it badly */ LOOSE = 1.35, LOOSE_AI = [0.45, 0.6, 0.8, 1.1], PACE = [0.82, 0.91, 0.98, 1.02], /** shot error of the computer's players */ WILD = [2.2, 1.5, 1.1, 1];

/** 1 v 1 on a small walled pitch: each side steers one of its field players at a time, the other and the goalkeeper act on their own. */
export class MatchSim {
  readonly engine = new PhysicsEngine(); readonly goals: [Goal, Goal]; readonly ball: Ball = newBall(); readonly players: PlayerController[] = []; readonly keepers: (Keeper | null)[] = []; private readonly ais: (GoalkeeperAI | null)[] = [];
  score: [number, number] = [0, 0]; clock: number; phase: number = MPhase.Kickoff; t = 0; tick = 0; rng: Rng; kickoff = 0; golden = 0;
  /** steered player of each team */ active: [number, number] = [0, 0]; owner = -1; lastTouch = -1; charge: [number, number] = [0, 0]; held = -1; heldT = 0;
  stats: [TeamStats, TeamStats]; on: ((e: MatchEvent) => void) | null = null;
  private prev: [number, number] = [0, 0]; private pend: [number, number, number, number, number][] = []; private bodies: Capsule[] = []; private all: Capsule[] = []; private shotTeam = -1; private shotOn = 0; private stuck = 0; private rest: [number, number] = [0, 0]; private readonly grip = v3(); private aiT: number[] = []; private aiD: number[] = []; /** the team is told to press, this tick */ private hunt: [boolean, boolean] = [false, false];
  /** the man a pass is on its way to, −1 none, and how long he goes for it */ recv: [number, number] = [-1, -1]; private recvT: [number, number] = [0, 0]; /** seconds since the last pass left a foot */ private fresh = 9; /** a button pressed while the ball was still coming: 1 pass, 2 through, 3 shot; power; seconds it stays valid */ private want: [[number, number, number], [number, number, number]] = [[0, 0, 0], [0, 0, 0]]; /** where each steered man points, for the mark on the pitch */ private aimAt: [number, number] = [Math.PI, 0];

  constructor(readonly cfg: MatchConfig) {
    const hz = ARENA.l / 2; this.goals = [{ z: hz, dir: -1, size: SMALL_GOAL }, { z: -hz, dir: 1, size: SMALL_GOAL }]; this.engine.goals = [...this.goals]; this.engine.boards = { hx: ARENA.w / 2, hz, h: ARENA.wall }; this.rng = new Rng(cfg.seed); this.clock = cfg.seconds;
    const st = (): TeamStats => ({ shots: 0, onTarget: 0, saves: 0, passes: 0, tackles: 0, fouls: 0, best: 0 }); this.stats = [st(), st()];
    // team 0 defends goals[0] (+z) and attacks towards −z
    for (let t = 0; t < 2; t++) { for (let i = 0; i < (cfg.sides[t] === 'none' ? 0 : cfg.perTeam); i++) { const p = new PlayerController(this.players.length, t); if (cfg.sides[t] === 'ai') p.pace = PACE[this.rank(t)]!; this.players.push(p); for (const [r, part, e] of [[0.13, Part.Leg, 0.35], [0.2, Part.Torso, 0.3], [0.115, Part.Head, 0.5]] as const) this.bodies.push({ a: v3(), b: v3(), r, v: v3(), owner: p.id, part, e }); this.aiT.push(0); this.aiD.push(0); } const k = cfg.keepers[t] ? new Keeper(this.goals[t]!, KEEPER_SKILL[this.levelOf(t)], 100 + t) : null; this.keepers.push(k); this.ais.push(k ? new GoalkeeperAI(k, cfg.seed ^ (t * 7919 + 13)) : null); }
    this.pend = this.players.map(() => [0, 0, 0, 0, 0]); this.lineUp(0);
  }
  /** the chosen level belongs to the computer's team; the men and the goalkeeper on the player's side are always good */
  private levelOf(t: number): Level { return this.cfg.sides[t] === 'human' && this.cfg.sides[1 - t] === 'ai' ? 'advanced' : this.cfg.level; }
  private rank(t: number): number { return RANK[this.levelOf(t)]; }
  team(t: number): PlayerController[] { return this.players.filter(p => p.team === t); }
  /** z of the goal the team attacks */
  target(t: number): number { return t === 0 ? -ARENA.l / 2 : ARENA.l / 2; }

  lineUp(first: number): void {
    this.phase = MPhase.Kickoff; this.t = 0; this.kickoff = first; Object.assign(this.ball, newBall()); this.owner = -1; this.held = -1; this.charge = [0, 0]; this.stuck = 0; this.recv = [-1, -1]; this.fresh = 9; this.want.forEach(w => w.fill(0)); this.pend.forEach(p => p.fill(0));
    for (let t = 0; t < 2; t++) { const L = this.team(t), s = t === 0 ? 1 : -1; L.forEach((p, i) => { const taker = i === 0 && (t === first || this.cfg.practice); p.place(taker ? 0 : i === 0 ? 0 : i % 2 ? 4.5 : -4.5, taker ? s * 0.75 : s * (i === 0 ? 5.5 : 7.5), t === 0 ? Math.PI : 0); }); if (L[0]) this.active[t] = L[0].id; const k = this.keepers[t]; k?.reset(0, 0.9); }
    this.colliders(); this.on?.({ t: 'phase', phase: this.phase });
  }

  step(inputs: readonly [MatchInput | null, MatchInput | null]): void {
    this.tick++; this.t += DT; const live = this.phase === MPhase.Play || (this.phase === MPhase.Kickoff && this.t > (this.cfg.practice ? 0 : 1.6));
    if (this.phase === MPhase.Goal && this.t > 3.6) { if (this.golden && !this.cfg.practice) this.finish(); else this.lineUp(this.cfg.practice ? 0 : this.kickoff); }
    if (this.phase === MPhase.Play && !this.cfg.practice) { this.clock = Math.max(0, this.clock - DT); if (this.clock <= 0 && !this.golden && this.held < 0) { if (this.score[0] === this.score[1]) { this.golden = 1; this.clock = 0; } else this.finish(); } else if (this.golden && this.t > 90) this.finish(); }
    this.fresh = Math.min(9, this.fresh + DT); for (let t = 0; t < 2; t++) {
      if (this.recv[t]! >= 0 && ((this.recvT[t]! -= DT) <= 0 || this.held >= 0 || this.owner >= 0)) this.recv[t] = -1; const h = inputs[t], L = this.team(t); if (!L.length) continue; const human = this.cfg.sides[t] === 'human';
      if (human) this.choose(t, h ?? noInput()); this.hunt[t] = human && !!h?.press && this.held < 0 && this.players[this.owner]?.team !== t;
      for (const p of L) { const mine = human && p.id === this.active[t], i = mine ? this.receive(p, this.chase(p, this.clean(h))) : this.think(p, !human && p.id === this.active[t]); if (!live) { i.mx = i.mz = 0; } p.step(i, this.owner === p.id); if (live) { if (mine || !human) this.buttons(p, i, mine ? t : -1); this.touch(p, i); } this.contain(p); if (this.phase === MPhase.Kickoff && p.team !== this.kickoff && !this.cfg.practice) { /* outside the circle until the ball is in play */ const d = Math.hypot(p.x, p.z); if (d < 4.2) { const k = 4.2 / (d || 1); p.x *= k; p.z = d ? p.z * k : this.target(p.team) < 0 ? 4.2 : -4.2; } } }
      if (!human) this.active[t] = this.nearest(L).id;
    }
    this.separate(); this.colliders(); this.keep(live); this.resolvePending(live);
    if (this.held >= 0) this.carry(); else { this.all.length = 0; for (const c of this.bodies) if (c.owner !== this.owner && c.owner !== this.lastTouch || this.ball.v.y > 2.5 && this.ball.air > 0.25) this.all.push(c); for (const k of this.keepers) if (k) this.all.push(...k.bodies); this.engine.step(this.ball, DT, this.all, this.contact); }
    if (this.phase === MPhase.Kickoff && live && (this.cfg.practice ? len3(this.ball.v) > 0.3 : Math.hypot(this.ball.p.x, this.ball.p.z) > 0.95 || this.t > 9)) { this.phase = MPhase.Play; this.t = 0; this.on?.({ t: 'phase', phase: this.phase }); }
    this.referee();
  }
  private finish(): void { if (this.phase === MPhase.End) return; this.phase = MPhase.End; this.t = 0; this.on?.({ t: 'phase', phase: this.phase }); }
  private clean(i: MatchInput | null): MatchInput { if (!i) return noInput(); const n = (v: number): number => Number.isFinite(v) ? clamp(v, -1, 1) : 0; return { ...i, mx: n(i.mx), mz: n(i.mz) }; }
  private nearest(L: PlayerController[]): PlayerController { const b = this.ball; let q = L[0]!, d = 1e9; for (const p of L) { const e = Math.hypot(b.p.x + b.v.x * 0.35 - p.x, b.p.z + b.v.z * 0.35 - p.z) + (p.down ? 4 : 0); if (e < d) { d = e; q = p; } } return q; }

  /** which player is steered: the one with the ball, otherwise the one switched to */
  private choose(t: number, i: MatchInput): void {
    const bits = (i.swap ? 1 : 0), was = this.prev[t]! & 1, L = this.team(t), o = this.players[this.owner]; if (o && o.team === t) this.active[t] = o.id;
    else if (bits && !was && L.length > 1) { const s = L.filter(p => p.id !== this.active[t]); this.active[t] = this.nearest(s).id; }
    // a press starts with the man who can get there, unless the steered one is already on the ball
    else if (i.press && !(this.prev[t]! & 128) && L.length > 1) { const a = this.players[this.active[t]!]!, q = this.nearest(L), d = (p: PlayerController): number => Math.hypot(this.ball.p.x - p.x, this.ball.p.z - p.z); if (q !== a && d(a) > 2 && d(a) - d(q) > 1.5) this.active[t] = q.id; }
  }

  private buttons(p: PlayerController, i: MatchInput, t: number): void {
    if (t < 0) return; const was = this.prev[t]!, now = (i.swap ? 1 : 0) | (i.shoot ? 2 : 0) | (i.pass ? 4 : 0) | (i.through ? 8 : 0) | (i.tackle ? 16 : 0) | (i.slide ? 32 : 0) | (i.jump ? 64 : 0) | (i.press ? 128 : 0), down = now & ~was, up = was & ~now; this.prev[t] = now;
    const near = this.owner === p.id || BallController.reachable(p, this.ball, 0.5), dir = Number.isFinite(i.ax) && Number.isFinite(i.az) ? Math.atan2(i.ax - p.x, i.az - p.z) : Math.hypot(i.mx, i.mz) > 0.2 ? Math.atan2(i.mx, i.mz) : p.face, coming = this.recv[t] === p.id, W = this.want[t]!; this.aimAt[t] = dir;
    if (W[0] && (W[2] -= DT) <= 0) W[0] = 0; if (W[0] && this.owner === p.id && p.free) { this.queue(p, W[0] === 3 ? Act.Kick : Act.Pass, dir, W[0] === 3 ? W[1] : W[0] - 1); W[0] = 0; return; }
    if (coming && !near) { if (down & 4) W.splice(0, 3, 1, 0, 0.7); else if (down & 8) W.splice(0, 3, 2, 0, 0.7); else if (up & 2) W.splice(0, 3, 3, Math.max(0.12, this.charge[t]!), 0.7); }
    if (i.shoot) this.charge[t] = Math.min(1, this.charge[t]! + DT / CHARGE); if (up & 2) { if (near && p.free) this.queue(p, Act.Kick, dir, Math.max(0.12, this.charge[t]!)); this.charge[t] = 0; } if (!i.shoot && !(up & 2)) this.charge[t] = 0;
    if (near && p.free && down & 4) this.queue(p, Act.Pass, dir, 0); if (near && p.free && down & 8) this.queue(p, Act.Pass, dir, 1);
    if (this.owner !== p.id && p.free) { if (down & 32 && p.speed > 2) this.lunge(p, Act.Slide); else if (down & 16 && !(i.press && Math.hypot(this.ball.p.x - p.x, this.ball.p.z - p.z) > 2)) { this.lunge(p, Act.Tackle); this.aiT[p.id] = 0.7; } if (down & 64) { p.jump(); } }
  }
  /** The man a pass is meant for goes to meet it; a stick that is still held from before the pass only bends his way a little. Close to the ball it decides where the first touch goes. */
  private receive(p: PlayerController, i: MatchInput): MatchInput {
    if (this.recv[p.team] !== p.id || this.hunt[p.team]) return i; const b = this.ball; if (b.p.y < 0.8 && Math.hypot(b.p.x - p.x, b.p.z - p.z) < 1.15) return i;
    const q = PassingSystem.meet(p, b), dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), k = Math.min(1, d / 0.7), n = Math.hypot(i.mx, i.mz) > 0.3 ? 0.18 : 0; let mx = d > 0.12 ? dx / d * k : 0, mz = d > 0.12 ? dz / d * k : 0; mx += i.mx * n; mz += i.mz * n; const l = Math.max(1, Math.hypot(mx, mz)); return { ...i, mx: mx / l, mz: mz / l, control: false, sprint: d > 1.2 };
  }
  /** the pass the steered man of a team would play now */
  passPlan(t: number, through = false): PassPlan | null { const p = this.players[this.active[t]!]; if (!p || this.held >= 0 || this.owner !== p.id && !(this.owner < 0 && this.fresh > REACT && BallController.reachable(p, this.ball, 0.5))) return null; return this.planFor(p, this.aimAt[t]!, through); }
  private planFor(p: PlayerController, dir: number, through: boolean): PassPlan | null { const k = this.keepers[1 - p.team], F: Foe[] = this.players.filter(q => q.team !== p.team && !q.down); if (k) F.push({ x: k.x, z: k.z, vx: k.vx, vz: k.vz, arm: 1.6 }); return PassingSystem.plan(p, this.ball, dir, this.team(p.team), F, through, this.target(p.team) < 0 ? -1 : 1); }
  private lunge(p: PlayerController, a: number): void { p.start(a); const v = a === Act.Slide ? Math.max(p.speed, 6.4) : Math.max(p.speed, 3.6), fx = Math.sin(p.face), fz = Math.cos(p.face); p.vx += clamp(fx * v - p.vx, -2.4, 2.4); p.vz += clamp(fz * v - p.vz, -2.4, 2.4); }
  /** power of the shot a player is taking or has just taken, 0-1 */
  power(id: number): number { return this.pend[id]?.[2] ?? 0; }
  /** heading of the kick or pass a player is playing */
  heading(id: number): number { return this.pend[id]?.[1] ?? 0; }
  private queue(p: PlayerController, a: number, dir: number, v: number): void { p.start(this.ball.p.y > 1.25 && a === Act.Kick ? Act.Header : a); this.pend[p.id] = [a, dir, v, 1, 0]; }

  /** kicks happen when the swinging foot arrives, and only if the ball is still there */
  private resolvePending(live: boolean): void {
    for (const p of this.players) {
      const q = this.pend[p.id]!; if (p.act === Act.Tackle || p.act === Act.Slide) { if (live) this.challenge(p); continue; } if (!q[3]) continue; if (p.at < (ACT_HIT[p.act] ?? 0) && p.act) continue; q[3] = 0; const b = this.ball; if (!live || this.held >= 0 || !p.act || Math.hypot(b.p.x - p.x, b.p.z - p.z) > 1.35 || b.p.y > 2.4 + p.y) continue;
      const mates = this.team(p.team), pressure = this.players.some(o => o.team !== p.team && Math.hypot(o.x - p.x, o.z - p.z) < 1.2) ? 1.6 : 1; p.cool = 0.35; this.owner = -1; this.lastTouch = p.id;
      if (q[0] === Act.Pass) { this.stats[p.team]!.passes++; const thr = q[2] === 1, plan = this.cfg.sides[p.team] === 'human' ? this.planFor(p, q[1], thr) : null, m = PassingSystem.target(p, q[1], mates); if (plan) { PassingSystem.play(b, plan, this.rng, 0.012 * pressure); this.active[p.team] = plan.to; this.recv[p.team] = plan.to; this.recvT[p.team] = plan.time + 1.4; } else if (m) { const to = PassingSystem.lead(m, b, thr ? 2.5 : 4.2, thr, this.target(p.team)); PassingSystem.release(b, clamp(to.x, -ARENA.w / 2 + 0.6, ARENA.w / 2 - 0.6), clamp(to.z, -ARENA.l / 2 + 0.8, ARENA.l / 2 - 0.8), thr ? 2.5 : 4.2, this.rng, 0.022 * pressure); if (this.cfg.sides[p.team] === 'human') this.active[p.team] = m.id; } else PassingSystem.release(b, p.x + Math.sin(q[1]) * 9, p.z + Math.cos(q[1]) * 9, 3, this.rng, 0.03); this.fresh = 0; this.on?.({ t: 'pass', id: p.id }); }
      else this.strike(p, q[1], q[2], pressure * (this.cfg.sides[p.team] === 'ai' ? WILD[this.rank(p.team)]! : 1), p.act === Act.Header);
    }
  }
  private strike(p: PlayerController, dir: number, power: number, pressure: number, header: boolean): void {
    const b = this.ball, gz = this.target(p.team), half = SMALL_GOAL.w / 2, dist = Math.abs(gz - b.p.z), toGoal = Math.atan2(clamp(b.p.x + Math.tan(wrapAngle(dir - (gz < 0 ? Math.PI : 0))) * (gz < 0 ? -1 : 1) * dist * 0, -half, half) - b.p.x, gz - b.p.z), off = wrapAngle(dir - toGoal);
    // the direction held is kept; towards the goal it is guided to the inside of the nearest post
    let a = dir; if (Math.abs(off) < 0.75) { const tx = clamp(b.p.x + Math.sin(dir) / Math.max(0.2, Math.abs(Math.cos(dir))) * dist, -half - 1.2, half + 1.2), side = Math.abs(tx) < 0.5 ? tx : Math.sign(tx) * clamp(Math.abs(tx), 0.5, half - 0.45); a = Math.atan2(side - b.p.x, gz - b.p.z); this.stats[p.team]!.shots++; this.shotTeam = p.team; this.shotOn = 0; this.ais[1 - p.team]?.shot(b); }
    const c: ShotCommand = { technique: power > 0.8 ? 'power' : 'placed', power: header ? power * 0.4 : clamp(0.25 + power * 0.72, 0.1, 1), yaw: 0, elev: clamp((2 + power * 15) * (dist > 6 ? 1 : 0.55), 1, 20) * DEG, side: 0, lift: 0, run: clamp(wrapAngle(p.face - a) / 1.6, -1, 1) };
    // a shot is defined looking along −z; turn the frame to the wanted heading
    c.yaw = Math.PI - a; const l = kick(c, b, this.rng, 0.62 / pressure * (1 - 0.03 * p.speed)); l.v.x += p.vx * 0.25; l.v.z += p.vz * 0.25; applyLaunch(b, l); const v = len3(l.v) * 3.6; this.stats[p.team]!.best = Math.max(this.stats[p.team]!.best, Math.round(v)); if (this.shotTeam === p.team) this.ais[1 - p.team]?.shot(b); this.on?.({ t: 'kick', power, id: p.id });
  }

  private challenge(p: PlayerController): void {
    const b = this.ball, slide = p.act === Act.Slide, fx = Math.sin(p.face), fz = Math.cos(p.face), r = slide ? 1.15 : 0.95, tx = p.x + fx * (slide ? 0.75 : 0.5), tz = p.z + fz * (slide ? 0.75 : 0.5), o = this.players[this.owner]; if (p.at < ACT_HIT[p.act]! || p.at > (slide ? 0.5 : 0.24) || this.pend[p.id]![4]) { if (p.at < 0.03) this.pend[p.id]![4] = 0; return; }
    // sliding in from behind, the legs of the man on the ball are in the way
    const through = slide && !!o && o.team !== p.team && Math.sin(o.face) * (o.x - p.x) + Math.cos(o.face) * (o.z - p.z) > 0.8 * Math.hypot(o.x - p.x, o.z - p.z) && Math.hypot(o.x - p.x, o.z - p.z) < Math.hypot(b.p.x - p.x, b.p.z - p.z);
    if (!through && b.p.y < 0.6 && Math.hypot(b.p.x - tx, b.p.z - tz) < r * 0.8 && this.held < 0) {
      // the man on the ball shields it: from behind the chance is small
      const back = o ? clamp((Math.sin(o.face) * (o.x - p.x) + Math.cos(o.face) * (o.z - p.z)) / (Math.hypot(o.x - p.x, o.z - p.z) || 1), -1, 1) : -1, win = this.rng.next() < (slide ? 0.78 : 0.66) - Math.max(0, back) * 0.3; this.pend[p.id]![4] = 1;
      if (win) { this.owner = -1; this.lastTouch = p.id; const k = slide ? 6.5 : 3.4; b.v.x = fx * k + this.rng.gauss(0.8); b.v.z = fz * k + this.rng.gauss(0.8); b.v.y = slide ? 0.8 : 0.2; if (o) { o.cool = 0.5; if (slide || this.rng.next() < 0.3) o.start(Act.Stumble); } if (!slide) p.cool = 0.12; this.stats[p.team]!.tackles++; }
      this.on?.({ t: 'tackle', id: p.id, won: win }); return;
    }
    // reaching the man and not the ball is a foul
    if (o && o.team !== p.team && !o.down && Math.hypot(o.x - p.x - fx * 0.4, o.z - p.z - fz * 0.4) < (slide ? 0.5 : 0.36) && p.at > 0.2) { this.pend[p.id]![4] = 1; o.start(Act.Stumble); this.stats[p.team]!.fouls++; this.on?.({ t: 'foul', id: p.id }); this.restart(o, p); }
  }
  /** free possession for the fouled side */
  private restart(o: PlayerController, by: PlayerController): void { const b = this.ball; set3(b.v, 0, 0, 0); set3(b.w, 0, 0, 0); b.p.y = BALL.r; this.owner = o.id; this.lastTouch = o.id; by.cool = 1.6; by.start(Act.Rise); for (const p of this.players) if (p.team === by.team) p.cool = Math.max(p.cool, 1.3); }

  private touch(p: PlayerController, i: MatchInput): void {
    // nobody traps a ball in the instant it is struck next to him; his legs can still block it
    if (this.held >= 0 || this.pend[p.id]![3]) return; if (this.fresh < REACT && this.players[this.lastTouch]?.team !== p.team) return; const o = this.players[this.owner];
    // shielding: a man who has the ball within reach keeps it; it must be won by a tackle or because his touch ran too far
    if (o && o !== p) { const od = Math.hypot(this.ball.p.x - o.x, this.ball.p.z - o.z), pd = Math.hypot(this.ball.p.x - p.x, this.ball.p.z - p.z); if (o.team === p.team || (!o.down && (od < (this.cfg.sides[o.team] === 'ai' ? LOOSE_AI[this.rank(o.team)]! : LOOSE) || pd > od * 0.6))) return; }
    const q = BallController.dribble(p, this.ball, i, this.owner === p.id); if (q < 0) { if (this.owner === p.id && Math.hypot(this.ball.p.x - p.x, this.ball.p.z - p.z) > 2.6) this.owner = -1; return; } this.owner = p.id; this.lastTouch = p.id; this.shotTeam = -1; this.on?.({ t: 'touch', id: p.id });
  }

  // ------------------------------------------------------------------ pressing
  /** a step towards a point: full speed until he is close, a sprint when it is far */
  private runTo(p: PlayerController, i: MatchInput, x: number, z: number, near: number, sprint: number): number { const dx = clamp(x, -ARENA.w / 2 + 0.8, ARENA.w / 2 - 0.8) - p.x, dz = clamp(z, -ARENA.l / 2 + 0.8, ARENA.l / 2 - 0.8) - p.z, d = Math.hypot(dx, dz); if (d > near) { const k = Math.min(1, d / 1.1); i.mx = dx / d * k; i.mz = dz / d * k; i.sprint = d > sprint && p.stamina > 0.12; } return d; }
  /** goes for the ball: arrives between ball and own goal when the man has it, and puts the foot in when it can be reached */
  private hound(p: PlayerController, i: MatchInput, wait: number): void {
    const b = this.ball, own = -this.target(p.team), o = this.players[this.owner], d = Math.hypot(b.p.x - p.x, b.p.z - p.z), t = clamp(d / 8, 0, 0.7), gx = -b.p.x * 0.6, gz = own - b.p.z, gl = Math.hypot(gx, gz) || 1, behind = o ? clamp((b.p.z - p.z) * Math.sign(own) + 0.6, 0, 1.6) : 0;
    // a man who has been passed runs for the path of the ball, not for its shadow
    this.runTo(p, i, b.p.x + b.v.x * t + gx / gl * behind, b.p.z + b.v.z * t + gz / gl * behind, 0.1, 1.5); this.aiT[p.id]! -= DT;
    if (o && this.aiT[p.id]! <= 0 && p.free && d < 1.2 && b.p.y < 0.6 && Math.abs(wrapAngle(Math.atan2(b.p.x - p.x, b.p.z - p.z) - p.face)) < 0.8) { this.aiT[p.id] = wait * this.rng.range(0.85, 1.25); this.lunge(p, Act.Tackle); }
  }
  /** the press button on the steered man; a stick pushed clearly the other way wins */
  private chase(p: PlayerController, i: MatchInput): MatchInput { if (!this.hunt[p.team]) return i; const q = { ...i, control: false }; this.hound(p, q, 0.8); const m = Math.hypot(i.mx, i.mz); return m > 0.4 && (i.mx * q.mx + i.mz * q.mz) / m < -0.35 ? i : q; }
  /** the man of a person's team who is not being steered: he marks, steps in when the other one is beaten, joins a press and makes runs */
  private mate(p: PlayerController): MatchInput {
    const i = noInput(), b = this.ball, o = this.players[this.owner], L = this.team(p.team), a = this.players[this.active[p.team]], dir = this.target(p.team) < 0 ? -1 : 1, own = -this.target(p.team), s = Math.sign(own);
    if (this.phase === MPhase.Kickoff && this.kickoff !== p.team && !this.cfg.practice) return i;
    if (o && o.team === p.team) {
      // three kinds of run, changing every two and a half seconds: in behind, short, wide
      const k = Math.floor((this.tick + p.id * 97) / 150) % 3, side = p.x >= o.x ? 1 : -1, foe = this.players.find(q => q.team !== p.team && Math.abs(wrapAngle(Math.atan2(q.x - o.x, q.z - o.z) - Math.atan2(p.x - o.x, p.z - o.z))) < 0.22 && Math.hypot(q.x - o.x, q.z - o.z) < Math.hypot(p.x - o.x, p.z - o.z));
      let x = o.x + side * [4.5, 5.5, 7.5][k]!, z = o.z + dir * [9, 1.5, 5][k]!; if (foe) x += (p.x >= foe.x ? 1 : -1) * 2.4; if (Math.abs(x) > ARENA.w / 2 - 1.6) x = o.x - side * 5.5; this.runTo(p, i, clamp(x, -ARENA.w / 2 + 1.6, ARENA.w / 2 - 1.6), clamp(z, -ARENA.l / 2 + 4, ARENA.l / 2 - 4), 0.5, 3); return i;
    }
    // he has just passed: give and go, not after his own ball
    const r = this.players[this.recv[p.team]!]; if (r && r !== p) { this.runTo(p, i, clamp(p.x + (p.x >= r.x ? 1 : -1) * 1.5, -ARENA.w / 2 + 1.6, ARENA.w / 2 - 1.6), clamp(p.z + dir * 6, -ARENA.l / 2 + 4, ARENA.l / 2 - 4), 0.5, 2); return i; }
    const d = Math.hypot(b.p.x - p.x, b.p.z - p.z), ad = a && a !== p ? Math.hypot(b.p.x - a.x, b.p.z - a.z) : 99, hunt = this.hunt[p.team]!;
    if (this.held >= 0) { this.runTo(p, i, clamp(p.x, -6, 6), this.held === p.team ? own * 0.35 : own * 0.15, 0.8, 5); return i; }
    if (!o) { if (this.nearest(L) === p || ad > 6) { this.hound(p, i, 0.9); return i; } }
    // the man on the ball has nobody in front of him, or the whole team presses and this one is near enough
    const beaten = !a || a.down || (a.z - b.p.z) * s < -0.2 || ad > 5; if (o && (hunt ? d < 9 || beaten : beaten)) { if (hunt || d < 1.5) this.hound(p, i, hunt ? 0.95 : 1.5); else { const gx = -b.p.x, gz = own - b.p.z, l = Math.hypot(gx, gz) || 1, g = clamp(d * 0.35, 1, 3); this.runTo(p, i, b.p.x + b.v.x * 0.3 + gx / l * g, b.p.z + b.v.z * 0.3 + gz / l * g, 0.25, 2); } return i; }
    // otherwise stay with the free opponent, on the side of the own goal and in the way of the pass
    const f = this.players.filter(q => q.team !== p.team && q !== o).sort((x, y) => Math.abs(own - x.z) - Math.abs(own - y.z))[0], cx = b.p.x * 0.5, cz = b.p.z + (own - b.p.z) * 0.4; if (!f) { this.runTo(p, i, cx, cz, 0.5, 3); return i; }
    const deep = clamp(1 - Math.abs(own - f.z) / ARENA.l, 0.35, 0.9), mx = f.x + (b.p.x - f.x) * 0.22, mz = f.z + (own - f.z) * 0.14 + (b.p.z - f.z) * 0.12; this.runTo(p, i, mx * deep + cx * (1 - deep), mz * deep + cz * (1 - deep), 0.35, 2.5); return i;
  }

  // ------------------------------------------------------------------ team-mates and computer opponents
  private think(p: PlayerController, lead: boolean): MatchInput {
    if (this.cfg.sides[p.team] === 'human' && this.owner !== p.id && !this.cfg.practice) return this.mate(p);
    const i = noInput(), b = this.ball, dir = this.target(p.team) < 0 ? -1 : 1, lv = this.rank(p.team), ai = this.cfg.sides[p.team] !== 'human', L = this.team(p.team), o = this.players[this.owner], go = (x: number, z: number, s = 1, near = 0.4): void => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > near) { const k = Math.min(1, d / 1.6) * s; i.mx = dx / d * k; i.mz = dz / d * k; } };
    this.aiT[p.id]! -= DT; const turn = this.aiT[p.id]! <= 0; if (turn) { this.aiT[p.id] = [0.42, 0.3, 0.21, 0.15][lv]! * this.rng.range(0.8, 1.3); this.aiD[p.id] = this.rng.next(); } const luck = this.aiD[p.id]!;
    if (this.phase === MPhase.Kickoff && this.kickoff !== p.team && !this.cfg.practice) return i;
    if (this.owner === p.id) {
      const gz = this.target(p.team), dist = Math.hypot(p.x, gz - p.z), foe = this.players.filter(q => q.team !== p.team).reduce((m, q) => Math.min(m, Math.hypot(q.x - p.x, q.z - p.z)), 99), ahead = this.players.find(q => q.team !== p.team && (q.z - p.z) * dir > 0 && (q.z - p.z) * dir < 4 && Math.abs(q.x - p.x) < 1.8);
      let x = p.x * (dist < 14 ? 0.55 : 0.8), z = p.z + dir * 4; if (ahead) x = p.x + (p.x > ahead.x ? 1 : -1) * 3.2 * (Math.abs(p.x) > ARENA.w / 2 - 4 && (p.x > ahead.x) === (p.x > 0) ? -1 : 1); go(clamp(x, -ARENA.w / 2 + 1.2, ARENA.w / 2 - 1.2), clamp(z, -ARENA.l / 2 + 2, ARENA.l / 2 - 2)); i.sprint = foe > 3 && !ahead; i.control = foe < 1.3;
      if (ai && turn && p.free) {
        const open = [0.34, 0.46, 0.6, 0.75][lv]!; if (dist < 9 + lv * 1.2 + luck * 8 && Math.abs(p.x) < 9.5 && luck < open) { const k = this.keepers[1 - p.team], s = k ? (k.x > 0.1 ? -1 : k.x < -0.1 ? 1 : luck > 0.4 ? 1 : -1) : 1, tx = s * (0.5 + 0.35 * lv) + this.rng.gauss(0.9 - 0.2 * lv); this.queue(p, Act.Kick, Math.atan2(tx - p.x, gz - p.z), clamp(0.22 + dist * 0.03 + this.rng.gauss(0.07), 0.22, 0.85)); }
        else { const m = L.find(q => q !== p), safe = m && !this.players.some(q => q.team !== p.team && Math.abs(wrapAngle(Math.atan2(q.x - p.x, q.z - p.z) - Math.atan2(m.x - p.x, m.z - p.z))) < 0.25 && Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(m.x - p.x, m.z - p.z)); if (m && safe && (foe < 1.9 || (m.z - p.z) * dir > 3) && luck < 0.3 + lv * 0.14) this.queue(p, Act.Pass, Math.atan2(m.x - p.x, m.z - p.z), (m.z - p.z) * dir > 2 && luck < 0.2 ? 1 : 0); }
      } return i;
    }
    const mine = o && o.team === p.team, own = -this.target(p.team);
    if (mine) { const s = p.x >= o.x ? 1 : -1; go(clamp(o.x + s * 6.5, -ARENA.w / 2 + 2, ARENA.w / 2 - 2), clamp(o.z + dir * 4.5, -ARENA.l / 2 + 4.5, ARENA.l / 2 - 4.5), 1, 0.7); i.sprint = Math.abs(p.z - o.z) > 8; return i; }
    const L2 = L.filter(q => !q.down), first = this.cfg.sides[p.team] === 'human' ? !L.some(q => q !== p && q.id === this.active[p.team]) || (this.owner < 0 && this.nearest(L) === p) : this.nearest(L2.length ? L2 : L) === p || lead && !o;
    if (first && this.held < 0) {
      // run to where the ball will be; press the man on the ball from the goal side
      const t = o ? 0.25 : clamp(Math.hypot(b.p.x - p.x, b.p.z - p.z) / 7, 0, 1), d = Math.hypot(b.p.x - p.x, b.p.z - p.z), gap = o ? [0.9, 0.7, 0.45, 0.25][lv]! : 0, gx = -b.p.x, gz2 = own - b.p.z, gl = Math.hypot(gx, gz2) || 1; go(b.p.x + b.v.x * t + gx / gl * gap, b.p.z + b.v.z * t + gz2 / gl * gap, 1, 0.12); i.sprint = d > 3 && luck < 0.45 + lv * 0.18;
      if (ai && o && turn && p.free && d < [1.4, 1.35, 1.3, 1.3][lv]! && luck < [0.34, 0.5, 0.72, 0.9][lv]!) this.lunge(p, Act.Tackle); return i;
    }
    // cover: between the ball and the own goal
    const near = ai ? [0.5, 0.45, 0.32, 0.24][lv]! : 0.4, mid = ai ? [0.45, 0.55, 0.72, 0.8][lv]! : 0.6; go(clamp(b.p.x * mid + (p.id % 2 ? 1 : -1) * (1.7 - lv * 0.35), -8, 8), clamp(b.p.z + (own - b.p.z) * near, -ARENA.l / 2 + 4, ARENA.l / 2 - 4), 0.95, 0.6); return i;
  }

  private keep(live: boolean): void {
    for (let t = 0; t < 2; t++) {
      const k = this.keepers[t], a = this.ais[t]; if (!k || !a) continue; this.rest[t] = Math.max(0, this.rest[t]! - DT); const b = this.ball, g = this.goals[t]!, dist = (b.p.z - g.z) * g.dir, shot = this.shotTeam === 1 - t && this.owner < 0;
      if (shot) a.step(b, true); else if (this.held !== t && k.mode === Mode.Set && live) {
        // stay on the line between ball and goal centre, further out when the ball is close
        const out = clamp(2.6 - dist * 0.06, 0.7, 2.2), hz = clamp(b.p.x * out / Math.max(dist, 1.2), -SMALL_GOAL.w / 2 + 0.3, SMALL_GOAL.w / 2 - 0.3), loose = this.rest[t] === 0 && this.owner < 0 && dist < 5 && Math.abs(b.p.x) < 5 && len3(b.v) < 9 && !this.players.some(p => Math.hypot(p.x - b.p.x, p.z - b.p.z) < Math.hypot(k.x - b.p.x, k.z - b.p.z) * 0.8), wx = loose ? b.p.x : hz, wz = loose ? b.p.z : g.z + g.dir * out; k.move(clamp((wx - k.x) * 3, -1, 1), clamp((wz - k.z) * 3, -1, 1), loose);
        if (this.rest[t] === 0 && dist > 0 && b.p.y < 0.6 && Math.hypot(b.p.x - k.x, b.p.z - k.z) < 0.95 && len3(b.v) < 11 && (this.owner < 0 || Math.hypot(b.p.x - k.x, b.p.z - k.z) < 0.6)) this.grab(t);
      }
      k.step(b);
    }
  }
  private grab(t: number): void { const k = this.keepers[t]!; this.held = t; this.heldT = 0; this.owner = -1; if (this.shotTeam === 1 - t) { this.stats[t]!.saves++; if (!this.shotOn) this.stats[1 - t]!.onTarget++; } this.shotTeam = -1; k.hold(); this.on?.({ t: 'catch', team: t }); }
  private carry(): void {
    const t = this.held, k = this.keepers[t]!, b = this.ball; this.heldT += DT; k.grip(this.grip); set3(b.p, this.grip.x, Math.max(BALL.r, this.grip.y), this.grip.z); set3(b.v, 0, 0, 0); set3(b.w, 0, 0, 0); if (k.mode === Mode.Set) k.hold(); if (k.mode !== Mode.Hold || this.heldT < 1.1) return;
    // roll it out to the freer man
    const L = this.team(t), free = (p: PlayerController): number => this.players.filter(q => q.team !== t).reduce((m, q) => Math.min(m, Math.hypot(q.x - p.x, q.z - p.z)), 9); const m = L.sort((x, y) => free(y) - free(x))[0]; k.mode = Mode.Set; this.held = -1; this.rest[t] = 1.2; b.p.y = 0.5; b.p.z = k.z + k.goal.dir * 0.75; b.p.x = k.x; this.lastTouch = 100 + t;
    if (m) { PassingSystem.release(b, m.x, m.z, 4, this.rng, 0.03, Math.hypot(m.x - k.x, m.z - k.z) > 13); if (this.cfg.sides[t] === 'human') this.active[t] = m.id; } else PassingSystem.release(b, 0, 0, 3, this.rng, 0.05); this.on?.({ t: 'pass', id: 100 + t });
  }

  private readonly contact = (c: Contact): void => {
    this.on?.({ t: 'contact', c }); if (c.kind !== 'body') return;
    if (c.owner >= 100) { const t = c.owner - 100, k = this.keepers[t]!, b = this.ball; if (this.shotTeam === 1 - t && !this.shotOn) { this.shotOn = 1; this.stats[1 - t]!.onTarget++; this.stats[t]!.saves++; } if (c.part === Part.Hand && this.held < 0 && this.rest[t] === 0 && (b.p.z - k.goal.z) * k.goal.dir > 0.1) { if (this.rng.next() < k.skill.handling * clamp(1.25 - (c.speed - 9) / 15, 0, 1)) this.grab(t); else { b.v.x += (Math.sign(b.p.x - k.x) || 1) * (1.2 + c.speed * 0.08); b.v.z = k.goal.dir * Math.max(Math.abs(b.v.z), 2); } } this.lastTouch = c.owner; }
    else { this.lastTouch = c.owner; if (c.speed > 1.5) this.owner = -1; }
  };

  private referee(): void {
    const b = this.ball; if (this.phase === MPhase.Play || this.phase === MPhase.Kickoff) for (let t = 0; t < 2; t++) { const g = this.goals[t]!; if (b.net === 1 && (b.p.z - g.z) * g.dir < -BALL.r && Math.abs(b.p.z - g.z) < 3) { const s = 1 - t; this.score[s]!++; if (this.shotTeam === s && !this.shotOn) this.stats[s]!.onTarget++; this.phase = MPhase.Goal; this.t = 0; this.kickoff = t; this.owner = -1; this.held = -1; const p = this.players[this.lastTouch]; if (p && p.team === s) p.start(Act.Celebrate); this.shotTeam = -1; this.on?.({ t: 'goal', team: s, speed: this.stats[s]!.best }); return; } }
    if (this.shotTeam >= 0 && (this.owner >= 0 || len3(b.v) < 3)) this.shotTeam = -1;
    // a ball that nobody can play goes back to the centre
    const out = Math.abs(b.p.x) > ARENA.w / 2 + 1 || Math.abs(b.p.z) > ARENA.l / 2 + 4 || !Number.isFinite(b.p.x); this.stuck = this.owner < 0 && this.held < 0 && len3(b.v) < 0.25 ? this.stuck + DT : 0; if (this.phase === MPhase.Play && (out || this.stuck > (this.cfg.practice ? 60 : 8))) { Object.assign(b, newBall()); this.stuck = 0; }
  }
  private contain(p: PlayerController): void { const hx = ARENA.w / 2 - 0.3, hz = ARENA.l / 2 - 0.3; if (Math.abs(p.x) > hx) { p.x = Math.sign(p.x) * hx; p.vx = 0; } if (Math.abs(p.z) > hz) { p.z = Math.sign(p.z) * hz; p.vz = 0; } }
  private separate(): void { const L = this.players; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i]!, b = L[j]!, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d < 0.62 && d > 1e-4 && a.act !== Act.Slide && b.act !== Act.Slide) { const k = (0.62 - d) / 2 / d, wa = this.owner === a.id ? 0.6 : 1.4, wb = this.owner === b.id ? 0.6 : 1.4; a.x -= dx * k * wa; a.z -= dz * k * wa; b.x += dx * k * wb; b.z += dz * k * wb; const v = ((b.vx - a.vx) * dx + (b.vz - a.vz) * dz) / d; if (v < 0) { const q = v * 0.45 / d; a.vx += dx * q; a.vz += dz * q; b.vx -= dx * q; b.vz -= dz * q; } } } }
  private colliders(): void { for (const p of this.players) { const [l, t, h] = this.bodies.slice(p.id * 3, p.id * 3 + 3) as [Capsule, Capsule, Capsule], low = p.down ? 0.35 : 1, y = p.y; set3(l.a, p.x, y + 0.12, p.z); set3(l.b, p.x, y + 0.82 * low, p.z); set3(t.a, p.x, y + 0.95 * low, p.z); set3(t.b, p.x, y + 1.38 * low, p.z); set3(h.a, p.x, y + 1.69 * low, p.z); set3(h.b, p.x, y + 1.69 * low, p.z); for (const q of [l, t, h]) set3(q.v, p.vx, p.vy, p.vz); } }
  /** practice helper: ball back to the feet of the steered player */
  recall(): void { const p = this.players[this.active[0]]; if (!p) return; Object.assign(this.ball, newBall()); this.held = -1; this.owner = p.id; this.lastTouch = p.id; this.shotTeam = -1; for (const k of this.keepers) if (k?.mode === Mode.Hold) k.mode = Mode.Set; this.phase = MPhase.Play; this.ball.p.x = clamp(p.x + Math.sin(p.face) * 0.6, -ARENA.w / 2 + 0.4, ARENA.w / 2 - 0.4); this.ball.p.z = clamp(p.z + Math.cos(p.face) * 0.6, -ARENA.l / 2 + 0.4, ARENA.l / 2 - 0.4); }

  pack(k: Packer): void {
    this.phase = k.n(this.phase); this.t = k.n(this.t); this.tick = packInt(k, this.tick); this.clock = k.n(this.clock); this.score[0] = k.n(this.score[0]); this.score[1] = k.n(this.score[1]); this.kickoff = k.n(this.kickoff); this.golden = k.n(this.golden); this.active[0] = k.n(this.active[0]); this.active[1] = k.n(this.active[1]); this.owner = k.n(this.owner); this.lastTouch = k.n(this.lastTouch); this.charge[0] = k.n(this.charge[0]); this.charge[1] = k.n(this.charge[1]); this.held = k.n(this.held); this.heldT = k.n(this.heldT); this.prev[0] = k.n(this.prev[0]); this.prev[1] = k.n(this.prev[1]); this.fresh = k.n(this.fresh); for (let t = 0; t < 2; t++) { this.recv[t] = k.n(this.recv[t]!); this.recvT[t] = k.n(this.recvT[t]!); this.aimAt[t] = k.n(this.aimAt[t]!); const w = this.want[t]!; for (let n = 0; n < 3; n++) w[n] = k.n(w[n]!); } this.rest[0] = k.n(this.rest[0]); this.rest[1] = k.n(this.rest[1]); this.shotTeam = k.n(this.shotTeam); this.shotOn = k.n(this.shotOn); this.rng.s = packInt(k, this.rng.s); packBall(k, this.ball);
    for (const p of this.players) { p.pack(k); const q = this.pend[p.id]!; for (let n = 0; n < 5; n++) q[n] = k.n(q[n]!); this.aiT[p.id] = k.n(this.aiT[p.id]!); this.aiD[p.id] = k.n(this.aiD[p.id]!); } for (const g of this.keepers) g?.pack(k); for (const a of this.ais) a?.pack(k); if (!k.writing) this.colliders();
  }
}
export { approach };
