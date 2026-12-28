import { Rng } from '../math.ts';
import { FreeKickController } from '../systems/FreeKickController.ts';
import type { Level } from '../systems/Keeper.ts';
import { GOAL } from '../constants.ts';
import { Phase, SetPieceSim, type ShotReport, type Spot } from './SetPieceSim.ts';

/** The ranked free-kick run: ten shots, each harder than the last. Seed and shots are enough to replay it on the server. */
export const CHALLENGE_SHOTS = 10;
export interface ChallengeStep { spot: Spot; level: Level; seed: number }
export function challengeStep(seed: number, n: number): ChallengeStep {
  const r = new Rng(seed + n * 7331), hard = n / (CHALLENGE_SHOTS - 1), z = 17.5 + hard * 8 + r.range(0, 2.5), x = r.range(-6 - hard * 9, 6 + hard * 9), spot = { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, wall: 0 };
  spot.wall = Math.max(2, FreeKickController.advised({ z: 0, dir: 1, size: GOAL }, spot.x, spot.z) - (n < 3 ? 1 : 0)); return { spot, level: n < 3 ? 'beginner' : n < 6 ? 'intermediate' : n < 9 ? 'advanced' : 'professional', seed: Math.floor(r.next() * 2 ** 31) };
}
/** consecutive goals are worth more: +15 % each, up to +60 % */
export const comboFactor = (streak: number): number => 1 + Math.min(4, Math.max(0, streak - 1)) * 0.15;
export function challengeSim(seed: number, n: number): SetPieceSim { const c = challengeStep(seed, n), s = new SetPieceSim({ kind: 'freekick', humanKeeper: false, level: c.level, seed: c.seed }); s.place(c.spot); return s; }
/** ticks the ball always rests before a shot is accepted, so that the replay does not depend on how long the player aimed */
export function settle(s: SetPieceSim): void { s.place(s.spot); }
export function replayChallenge(seed: number, shots: readonly number[][]): { score: number; goals: number; reports: ShotReport[] } {
  let score = 0, goals = 0, streak = 0; const reports: ShotReport[] = []; shots.slice(0, CHALLENGE_SHOTS).forEach((raw, n) => { const c = SetPieceSim.decode(raw), s = challengeSim(seed, n); settle(s); if (!c || !s.shoot(c)) { streak = 0; return; } let k = 0; while (s.phase !== Phase.Done && k++ < 900) s.step(); const r = s.report; if (!r) return; streak = r.outcome === 'goal' ? streak + 1 : 0; if (r.outcome === 'goal') goals++; score += Math.round(r.points * comboFactor(streak)); reports.push(r); }); return { score, goals, reports };
}
