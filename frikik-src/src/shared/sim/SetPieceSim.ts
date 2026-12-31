import { BALL, DT, GOAL, PITCH, TICK } from '../constants.ts';
import { clamp, DEG, len3, type Packer, packInt, Rng, set3, v3 } from '../math.ts';
import { type Ball, type Contact, type Goal, newBall, packBall, Part, PhysicsEngine } from '../physics/PhysicsEngine.ts';
import { FreeKickController } from '../systems/FreeKickController.ts';
import { GoalkeeperAI } from '../systems/GoalkeeperAI.ts';
import { HUMAN_KEEPER, Keeper, KEEPER_SKILL, type Level, Mode } from '../systems/Keeper.ts';
import { footOf, applyLaunch, kick, sanitizeShot, type ShotCommand, TECH, TECHNIQUES } from '../systems/ShootingSystem.ts';

export type SetPieceKind = 'freekick' | 'penalty';
export interface Spot { x: number; z: number; wall: number }
export interface SetPieceConfig { kind: SetPieceKind; humanKeeper: boolean; level: Level; /** secret on a server: decides kicking errors and catches */ seed: number; /** public: wall and starting positions */ layout?: number; wallJumps?: boolean; /** a client that follows a server: it never rolls dice for the kick */ follower?: boolean }
export const Phase = { Aim: 0, RunUp: 1, Flight: 2, Done: 3 } as const;
export const OUTCOMES = ['none', 'goal', 'save', 'post', 'wall', 'wide', 'timeout'] as const;
export type Outcome = typeof OUTCOMES[number];
export interface ShotReport { outcome: Outcome; /** km/h */ speed: number; /** turns per second */ spin: number; /** metres */ distance: number; /** launch angle, degrees */ angle: number; /** 0-100: how close to a corner the ball crossed the line */ placement: number; onTarget: boolean; points: number; savePoints: number }
export interface KeeperInput { x: number; z: number; /** dive target in the goal, or null */ dive: { x: number; y: number } | null }
export type SimEvent = { t: 'kick'; power: number } | { t: 'contact'; c: Contact } | { t: 'catch' } | { t: 'result'; r: ShotReport };

const RUN: Record<SetPieceKind, number> = { freekick: 3.3, penalty: 3.6 }, ACC = 5.6;
/** distance from hips to ball at the touch, speed left at the touch, and the time in which the last stride brakes the run */
export const REACH = 0.32; const V_HIT = 2.1, BRAKE = 0.28;
export const SWING = 0.3;

/** One dead ball: a shooter, a goalkeeper and, for free kicks, a wall. The same class runs on the server and in the browser. */
export class SetPieceSim {
  readonly engine = new PhysicsEngine(); readonly goal: Goal = { z: 0, dir: 1, size: GOAL }; readonly ball: Ball = newBall(); readonly keeper: Keeper; readonly ai: GoalkeeperAI | null; readonly wall: FreeKickController;
  phase: number = Phase.Aim; /** seconds in this phase */ t = 0; tick = 0; spot: Spot = { x: 0, z: 22, wall: 4 }; rng: Rng;
  shot: ShotCommand | null = null; outcome = 0; report: ShotReport | null = null; on: ((e: SimEvent) => void) | null = null; held = 0;
  /** shooter: feet position, speed along the run-up, facing */ sx = 0; sz = 0; sv = 0; sf = 0;
  private start = v3(); private launchSpeed = 0; private launchSpin = 0; private launchAngle = 0; private crossX = 0; private crossY = 0; private crossed = 0; private touched = 0; private dice = 0; private readonly grip = v3();

  constructor(readonly cfg: SetPieceConfig) {
    this.engine.goals = [this.goal]; this.rng = new Rng(cfg.seed); this.keeper = new Keeper(this.goal, cfg.humanKeeper ? HUMAN_KEEPER : KEEPER_SKILL[cfg.level]); this.ai = cfg.humanKeeper ? null : new GoalkeeperAI(this.keeper, cfg.seed ^ 0x5bd1e995); this.wall = new FreeKickController(this.goal);
    this.place(cfg.kind === 'penalty' ? { x: 0, z: PITCH.spot, wall: 0 } : this.spot);
  }
  static clampSpot(kind: SetPieceKind, s: Spot): Spot {
    if (kind === 'penalty') return { x: 0, z: PITCH.spot, wall: 0 };
    const z = clamp(s.z, 6, 38), x = clamp(s.x, -26, 26), inBox = z < PITCH.boxL + 0.8 && Math.abs(x) < PITCH.boxW / 2 + 0.3; return { x, z: inBox ? PITCH.boxL + 0.8 : z, wall: Math.round(clamp(s.wall, 0, 6)) };
  }
  place(s: Spot): void {
    this.rng = new Rng(this.cfg.seed); this.dice = this.rng.s; this.spot = SetPieceSim.clampSpot(this.cfg.kind, s); const b = this.ball; Object.assign(b, newBall()); b.p.x = this.spot.x; b.p.z = this.spot.z; this.phase = Phase.Aim; this.t = 0; this.shot = null; this.outcome = 0; this.report = null; this.held = 0; this.crossed = 0; this.touched = 0;
    this.wall.build(b, this.spot.wall, new Rng((this.cfg.layout ?? this.cfg.seed) ^ 0x2545f491), this.cfg.wallJumps !== false); this.ai?.ready(b, this.wall.covers); this.keeper.reset(this.ai ? this.ai.startX : 0, this.cfg.kind === 'penalty' ? 0.12 : 0.5); this.pose({ technique: 'curve', side: 0, run: 0, yaw: Math.atan2(-b.p.x, b.p.z) } as ShotCommand);
  }
  /** where the shooter waits, for a given aim: a right-footed strike starts left of the ball, a left-footed one right of it */
  pose(c: Pick<ShotCommand, 'technique' | 'run' | 'yaw' | 'side'>): void { if (this.phase !== Phase.Aim) return; const a = c.yaw + (footOf(c) * TECH[c.technique].run - c.run * 24) * DEG, d = RUN[this.cfg.kind], { p } = this.ball; this.sx = p.x - Math.sin(a) * d; this.sz = p.z + Math.cos(a) * d; this.sf = Math.atan2(p.x - this.sx, p.z - this.sz); this.sv = 0; set3(this.start, this.sx, 0, this.sz); }

  shoot(raw: unknown): boolean {
    if (this.phase !== Phase.Aim) return false; const c = sanitizeShot(raw as ShotCommand); if (!c) return false; this.pose(c); this.shot = c; this.phase = Phase.RunUp; this.t = 0; return true;
  }
  /** seconds from the start of the run-up to the strike, a whole number of steps */
  get runTime(): number { return Math.ceil(Math.sqrt(2 * RUN[this.cfg.kind] / ACC) / DT) * DT - 1e-5; }

  /** speed of the shooter and metres run, seconds after the start: he speeds up, and the last long stride turns the run into the swing */
  pace(t: number): { v: number; s: number } { const T = this.runTime, a = T - BRAKE, top = (RUN[this.cfg.kind] - REACH - V_HIT * BRAKE / 2) / (a / 2 + BRAKE / 2); t = Math.min(t, T); if (t <= a) return { v: top * t / a, s: top * t * t / a / 2 }; const k = t - a, v = top + (V_HIT - top) * k / BRAKE; return { v, s: top * a / 2 + (top + v) / 2 * k }; }

  step(k?: KeeperInput | null): void {
    this.tick++; this.t += DT; const b = this.ball, kp = this.keeper, live = this.phase === Phase.Flight || this.phase === Phase.Done;
    if (this.phase === Phase.RunUp) this.runUp();
    if (k && this.cfg.humanKeeper && this.held === 0) {
      // the keeper may shuffle on the line but not leave it before the ball is struck
      const line = this.cfg.kind === 'penalty' ? 0.12 : 0.5, lim = GOAL.w / 2 - 0.4, x = clamp(k.x, -1, 1), z = live ? clamp(k.z, -1, 1) : clamp((line - kp.z) * 4, -1, 1);
      kp.move((x > 0 && kp.x > lim) || (x < 0 && kp.x < -lim) ? 0 : x, live ? z : 0); if (k.dive && this.phase !== Phase.Aim) kp.dive(clamp(k.dive.x, -4.2, 4.2), clamp(k.dive.y, 0.1, 2.7));
    }
    this.ai?.step(b, live); kp.step(b);
    this.wall.step(this.t, this.phase === Phase.Flight);
    if (this.held) { kp.grip(this.grip); set3(b.v, (this.grip.x - b.p.x) / DT, (this.grip.y - b.p.y) / DT, (this.grip.z - b.p.z) / DT); set3(b.p, this.grip.x, Math.max(BALL.r, this.grip.y), this.grip.z); set3(b.w, 0, 0, 0); if (this.phase === Phase.Flight) this.judge(); return; }
    if (!live) return;
    if (this.sv > 0) { this.sv = Math.max(0, this.sv - 4.2 * DT); this.sx += Math.sin(this.sf) * this.sv * DT; this.sz += Math.cos(this.sf) * this.sv * DT; }
    const oz = b.p.z, ox = b.p.x, oy = b.p.y; this.engine.step(b, DT, [...this.wall.bodies, ...kp.bodies], this.contact);
    if (!this.crossed && oz > 0 && b.p.z <= 0) { const f = oz / (oz - b.p.z || 1); this.crossed = 1; this.crossX = ox + (b.p.x - ox) * f; this.crossY = oy + (b.p.y - oy) * f; }
    if (this.phase === Phase.Flight) this.judge();
  }

  private runUp(): void {
    const c = this.shot, T = this.runTime, { v, s } = this.pace(this.t); this.sv = v; this.sx = this.start.x + Math.sin(this.sf) * s; this.sz = this.start.z + Math.cos(this.sf) * s;
    if (this.t < T) return;
    // a follower that is not the shooter waits for the server; the shooter sees the error-free kick until the real one arrives
    if (!c) { this.t = T; return; }
    const b = this.ball, l = kick(c, b, this.cfg.follower ? undefined : this.rng); applyLaunch(b, l); this.launchSpeed = l.speed; this.launchSpin = len3(l.w) / (2 * Math.PI); this.launchAngle = Math.atan2(l.v.y, Math.hypot(l.v.x, l.v.z)) / DEG; this.phase = Phase.Flight; this.t = 0;
    if (this.ai) { if (this.cfg.kind === 'penalty') { const right = l.v.x > 0 ? 1 : -1, r = this.rng.next(), read = 0.18 + 0.2 * this.keeper.skill.reading; this.ai.anticipate(r < read ? right : r < 0.84 ? -right : 0); } else if (this.wall.hides(b, this.keeper.x, this.keeper.z)) this.ai.screened(0.07); this.ai.shot(b); }
    this.on?.({ t: 'kick', power: c.power });
  }

  private readonly contact = (c: Contact): void => {
    this.on?.({ t: 'contact', c });
    if (c.kind === 'post') this.touched |= 2;
    if (c.kind === 'body' && c.owner >= 200) { this.touched |= 4; const w = this.wall.wall[c.owner - 200]; if (w) w.hit = 0; }
    if (c.kind === 'body' && c.owner === 100) {
      this.touched |= 1; const b = this.ball, k = this.keeper, goalward = b.p.z < 0.05;
      if (c.part === Part.Hand && !goalward && this.held === 0) {
        // both gloves have to be behind the ball and it must not be too quick
        const gap = Math.hypot(k.hl.x - k.hr.x, k.hl.y - k.hr.y), mid = Math.hypot((k.hl.x + k.hr.x) / 2 - b.p.x, (k.hl.y + k.hr.y) / 2 - b.p.y), p = k.skill.handling * clamp(1.25 - (c.speed - 11) / 17, 0, 1) * clamp(1.5 - mid / 0.13, 0, 1);
        if (gap < 0.45 && this.rng.next() < p) { this.held = 1; k.hold(); this.on?.({ t: 'catch' }); return; }
        // otherwise push it away from the goal, wide if possible
        const s = Math.sign(b.p.x) || 1; b.v.z = Math.max(b.v.z, 1.5 + c.speed * 0.12); b.v.x += s * (1 + c.speed * 0.06); if (b.p.y > 1.6) b.v.y = Math.max(b.v.y, 2.2);
      }
    }
  };

  private judge(): void {
    const b = this.ball, sp = len3(b.v), inGoal = b.net === 1 && b.p.z < -BALL.r; let o = 0;
    if (inGoal) o = 1; else if (this.held) o = 2;
    else if (this.t > 6 || (this.t > 0.5 && sp < 0.35 && b.p.y < 0.15) || b.p.z < -4 || Math.abs(b.p.x) > 36 || b.p.z > 45 || (this.crossed && b.p.z < -0.3 && !b.net) || (this.touched && b.v.z > 0.5 && b.p.z > 9 && this.t > 1.4)) o = this.touched & 1 ? 2 : this.touched & 2 ? 3 : this.touched & 4 ? 4 : 5;
    if (!o) return; this.outcome = o; this.phase = Phase.Done; this.t = 0; this.report = this.score(OUTCOMES[o]!); this.on?.({ t: 'result', r: this.report });
  }
  private score(outcome: Outcome): ShotReport {
    const half = GOAL.w / 2, d = Math.hypot(this.spot.x, this.spot.z), goal = outcome === 'goal', on = goal || outcome === 'save';
    const placement = this.crossed && goal ? Math.round(100 * clamp(1 - Math.min(half - Math.abs(this.crossX), 3.2) / 3.2, 0, 1) * 0.6 + 100 * clamp(Math.abs(this.crossY - 1.1) / 1.2, 0, 1) * 0.4) : 0, speed = this.launchSpeed * 3.6;
    const far = this.cfg.kind === 'penalty' ? 0 : clamp((d - 16) * 4, 0, 80), points = goal ? Math.round(100 + placement * 0.6 + far + clamp((speed - 70) * 0.5, 0, 25) + clamp(this.launchSpin * 2, 0, 20)) : outcome === 'post' ? 25 : outcome === 'save' ? 15 : 0;
    return { outcome, speed: Math.round(speed), spin: Math.round(this.launchSpin * 10) / 10, distance: Math.round(d * 10) / 10, angle: Math.round(this.launchAngle * 10) / 10, placement, onTarget: on, points, savePoints: outcome === 'save' ? (this.held ? 120 : 100) : 0 };
  }

  /** Everything that changes from tick to tick. The layout must stay the same on both ends of the wire. */
  pack(k: Packer): void {
    this.phase = k.n(this.phase); this.t = k.n(this.t); this.tick = packInt(k, this.tick); this.outcome = k.n(this.outcome); this.held = k.n(this.held); this.touched = k.n(this.touched); this.crossed = k.n(this.crossed); this.sx = k.n(this.sx); this.sz = k.n(this.sz); this.sv = k.n(this.sv); this.sf = k.n(this.sf); this.start.x = k.n(this.start.x); this.start.z = k.n(this.start.z); const open = this.phase >= Phase.Flight; const r = packInt(k, open ? this.rng.s : 0); if (!k.writing && (open || !this.cfg.follower)) this.rng.s = open ? r : this.dice; packBall(k, this.ball); this.keeper.pack(k); this.wall.pack(k);
  }
  /** the shot as numbers, for the wire and for replays kept on the server */
  static encode(c: ShotCommand): number[] { return [TECHNIQUES.indexOf(c.technique), c.power, c.yaw, c.elev, c.side, c.lift, c.run].map(v => Math.round(v * 1e5) / 1e5); }
  static decode(a: unknown): ShotCommand | null { return Array.isArray(a) && a.length === 7 ? sanitizeShot({ technique: TECHNIQUES[a[0] as number], power: a[1], yaw: a[2], elev: a[3], side: a[4], lift: a[5], run: a[6] } as ShotCommand) : null; }
  get idle(): boolean { return this.phase === Phase.Done && this.keeper.mode === Mode.Set; }
  static readonly aimTicks = 25 * TICK;
}
