import { type Level } from '../systems/Keeper.ts';
import { Packer } from '../math.ts';
import { type MatchInput, MatchSim, noInput } from '../sim/MatchSim.ts';
import { type KeeperInput, SetPieceSim, type SetPieceKind, type Spot } from '../sim/SetPieceSim.ts';
import type { InputRow } from './protocol.ts';

/** What the netcode needs from a simulation, whichever game it plays. The server and the client use the same adapters. */
export interface NetSim { readonly sim: SetPieceSim | MatchSim; tick: number; step(rows: readonly (InputRow | null)[]): void; pack(k: Packer): void; /** a missing input is guessed from the previous one */ hold(r: InputRow | null): InputRow }
export const IDLE: InputRow = [0, 0, 0, 0, 0];
const B = { sprint: 1, control: 2, shoot: 4, pass: 8, through: 16, tackle: 32, slide: 64, swap: 128, jump: 256, aim: 512, press: 1024 } as const;

export const matchToRow = (i: MatchInput): InputRow => { const aim = Number.isFinite(i.ax) && Number.isFinite(i.az); let b = aim ? B.aim : 0; for (const k of ['sprint', 'control', 'shoot', 'pass', 'through', 'tackle', 'slide', 'swap', 'jump', 'press'] as const) if (i[k]) b |= B[k]; return [Math.fround(i.mx), Math.fround(i.mz), b, aim ? Math.fround(i.ax) : 0, aim ? Math.fround(i.az) : 0]; };
export const rowToMatch = (r: InputRow | null): MatchInput => { if (!r) return noInput(); const b = r[2] | 0, h = (k: number): boolean => (b & k) !== 0; return { mx: r[0], mz: r[1], sprint: h(B.sprint), control: h(B.control), shoot: h(B.shoot), pass: h(B.pass), through: h(B.through), tackle: h(B.tackle), slide: h(B.slide), swap: h(B.swap), jump: h(B.jump), press: h(B.press), ax: h(B.aim) ? r[3] : NaN, az: h(B.aim) ? r[4] : NaN }; };
export const keeperToRow = (k: KeeperInput): InputRow => [Math.fround(k.x), Math.fround(k.z), k.dive ? 1 : 0, k.dive ? Math.fround(k.dive.x) : 0, k.dive ? Math.fround(k.dive.y) : 0];
export const rowToKeeper = (r: InputRow | null): KeeperInput => r ? { x: r[0], z: r[1], dive: r[2] === 1 ? { x: r[3], y: r[4] } : null } : { x: 0, z: 0, dive: null };

export class SetPieceNet implements NetSim {
  readonly sim: SetPieceSim;
  constructor(kind: SetPieceKind, seed: number, layout: number, spot: Spot, public shooter: number, tick: number, follower: boolean) { this.sim = new SetPieceSim({ kind, humanKeeper: true, level: 'advanced', seed, layout, follower }); this.sim.place(spot); this.sim.tick = tick; }
  get tick(): number { return this.sim.tick; } set tick(v: number) { this.sim.tick = v; }
  step(rows: readonly (InputRow | null)[]): void { this.sim.step(rowToKeeper(rows[1 - this.shooter] ?? null)); }
  pack(k: Packer): void { this.sim.pack(k); }
  hold(r: InputRow | null): InputRow { return r ? [r[0], r[1], 0, 0, 0] : IDLE; }
}
export class MatchNet implements NetSim {
  readonly sim: MatchSim;
  constructor(seed: number, seconds: number, level: Level = 'intermediate') { this.sim = new MatchSim({ seed, seconds, level, sides: ['human', 'human'], perTeam: 2, keepers: [true, true] }); }
  get tick(): number { return this.sim.tick; } set tick(v: number) { this.sim.tick = v; }
  step(rows: readonly (InputRow | null)[]): void { this.sim.step([rowToMatch(rows[0] ?? null), rowToMatch(rows[1] ?? null)]); }
  pack(k: Packer): void { this.sim.pack(k); }
  hold(r: InputRow | null): InputRow { return r ?? IDLE; }
}
