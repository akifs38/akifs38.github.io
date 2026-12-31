import type { ShotReport, Spot } from '../sim/SetPieceSim.ts';
import type { TeamStats } from '../sim/MatchSim.ts';

/** Control messages are JSON, simulation data is binary (Float32). Version changes when either side of the wire changes. */
export const PROTOCOL = 3;
export const ONLINE_MODES = ['duel', 'penalty', 'match'] as const;
export type OnlineMode = typeof ONLINE_MODES[number];
export interface RoomOptions { /** shots per player */ shots: number; /** shots before the roles change */ turn: number; /** match length, seconds */ seconds: number }
export const DEFAULT_OPTIONS: RoomOptions = { shots: 5, turn: 1, seconds: 180 };
export interface Look { shirt: string; trim: string; shorts: string; socks: string; boots: string; pattern: number; skin: number; hair: number; tint: string; number: number }
export interface Seat { id: string; name: string; ready: boolean; online: boolean; ping: number; look: Look | null }
export interface RoomInfo { code: string; mode: OnlineMode; open: boolean; options: RoomOptions; host: string; seats: Seat[]; playing: boolean }
export interface PlayerTally { goals: number; shots: number; onTarget: number; saves: number; points: number; bestSpeed: number; placement: number; marks: number[] }
export interface Result { mode: OnlineMode; winner: number; score: [number, number]; tally: [PlayerTally, PlayerTally]; match: [TeamStats, TeamStats] | null; reason: 'finished' | 'left' }
export interface RankRow { name: string; value: number; me?: boolean }
export interface Ranking { global: RankRow[]; weekly: RankRow[]; freekick: RankRow[]; wins: RankRow[] }

export type ClientMsg =
  | { t: 'hello'; v: number; name: string; token?: string; look?: Look; hidden?: boolean }
  | { t: 'create'; mode: OnlineMode; options?: Partial<RoomOptions>; open?: boolean } | { t: 'join'; code: string } | { t: 'quick'; mode: OnlineMode } | { t: 'leave' }
  | { t: 'invite'; to: string; mode: OnlineMode } | { t: 'answer'; id: string; yes: boolean }
  | { t: 'options'; mode?: OnlineMode; options?: Partial<RoomOptions> } | { t: 'ready'; on: boolean } | { t: 'start' }
  | { t: 'shot'; s: number[]; /** round */ n?: number } | /** the page is hidden: the game waits a while */ { t: 'away'; on: boolean } | { t: 'ping'; c: number; rtt?: number } | { t: 'solo' } | { t: 'soloEnd'; seed: number; shots: number[][] } | { t: 'ranks' };
export type ServerMsg =
  | { t: 'welcome'; id: string; token: string; v: number } | { t: 'error'; code: string } | { t: 'people'; list: { id: string; name: string; busy: boolean }[] }
  | { t: 'room'; room: RoomInfo | null } | { t: 'invited'; id: string; from: string; name: string; mode: OnlineMode } | { t: 'declined'; name: string } | { t: 'searching'; mode: OnlineMode | null }
  | { t: 'begin'; mode: OnlineMode; you: number; options: RoomOptions; seed: number; tick: number }
  | { t: 'round'; n: number; shooter: number; spot: Spot; layout: number; tick: number; aim: number; tally: [PlayerTally, PlayerTally] }
  | { t: 'shotTaken'; tick: number } | { t: 'report'; n: number; r: ShotReport; tally: [PlayerTally, PlayerTally] }
  | { t: 'event'; k: 'goal' | 'pause' | 'resume'; team?: number; left?: number; away?: boolean } | { t: 'end'; result: Result }
  | { t: 'pong'; c: number; tick: number } | { t: 'solo'; seed: number } | { t: 'soloResult'; score: number; best: number; rank: number } | { t: 'ranks'; ranks: Ranking };

/** One player's input for one tick, five numbers in every mode. */
export type InputRow = [number, number, number, number, number];
export const BIN = { Snapshot: 1, Input: 2 } as const;
export const HISTORY = 4;

/** [type, first tick hi, lo, count, rows…] */
export function encodeInputs(tick: number, rows: readonly InputRow[]): ArrayBuffer { const a = new Float32Array(4 + rows.length * 5); a[0] = BIN.Input; a[1] = tick >>> 16; a[2] = tick & 65535; a[3] = rows.length; rows.forEach((r, i) => a.set(r, 4 + i * 5)); return a.buffer; }
export function decodeInputs(b: ArrayBuffer): { tick: number; rows: InputRow[] } | null {
  if (b.byteLength % 4 || b.byteLength < 16 || b.byteLength > 16 + HISTORY * 2 * 20) return null; const a = new Float32Array(b), n = a[3]!; if (a[0] !== BIN.Input || !(n >= 0) || b.byteLength !== 16 + n * 20) return null; const rows: InputRow[] = [];
  for (let i = 0; i < n; i++) { const r = Array.from(a.subarray(4 + i * 5, 9 + i * 5)) as InputRow; if (r.some((v, k) => !Number.isFinite(v) && k < 3)) return null; rows.push(r); } return { tick: a[1]! * 65536 + a[2]!, rows };
}

/**
 * Snapshots carry only the numbers that changed since the previous one sent on the same ordered link.
 * [type, tick hi, lo, flags(1 = full), length, changed count | bit mask bytes | changed floats]
 */
export class SnapshotEncoder {
  private last: Float32Array | null = null;
  reset(): void { this.last = null; }
  encode(tick: number, values: Float32Array): ArrayBuffer {
    const n = values.length, base = this.last && this.last.length === n ? this.last : null, mask = Math.ceil(n / 8), pad = (4 - (mask % 4)) % 4, ch: number[] = []; for (let i = 0; i < n; i++) if (!base || base[i] !== values[i]) ch.push(i);
    const b = new ArrayBuffer(24 + mask + pad + ch.length * 4), h = new Float32Array(b, 0, 6), m = new Uint8Array(b, 24, mask), v = new Float32Array(b, 24 + mask + pad); h[0] = BIN.Snapshot; h[1] = tick >>> 16; h[2] = tick & 65535; h[3] = base ? 0 : 1; h[4] = n; h[5] = ch.length; ch.forEach((i, k) => { m[i >> 3]! |= 1 << (i & 7); v[k] = values[i]!; }); this.last = values.slice(); return b;
  }
}
export class SnapshotDecoder {
  private last: Float32Array | null = null;
  decode(b: ArrayBuffer): { tick: number; values: Float32Array } | null {
    if (b.byteLength < 24) return null; const h = new Float32Array(b, 0, 6), n = h[4]!, mask = Math.ceil(n / 8), pad = (4 - (mask % 4)) % 4; if (h[0] !== BIN.Snapshot || b.byteLength !== 24 + mask + pad + h[5]! * 4) return null; const full = h[3] === 1; if (!full && this.last?.length !== n) return null;
    const o = full ? new Float32Array(n) : this.last!.slice(), m = new Uint8Array(b, 24, mask), v = new Float32Array(b, 24 + mask + pad); let k = 0; for (let i = 0; i < n; i++) if (m[i >> 3]! & (1 << (i & 7))) o[i] = v[k++]!; this.last = o; return { tick: h[1]! * 65536 + h[2]!, values: o };
  }
}
export const cleanName = (s: unknown): string => typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16) : '';
export function cleanLook(l: unknown): Look | null {
  if (!l || typeof l !== 'object') return null; const o = l as Record<string, unknown>, col = (v: unknown, d: string): string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d, int = (v: unknown, m: number): number => typeof v === 'number' && Number.isFinite(v) ? Math.min(m, Math.max(0, Math.round(v))) : 0;
  return { shirt: col(o.shirt, '#c41e2a'), trim: col(o.trim, '#f7ab1b'), shorts: col(o.shorts, '#c41e2a'), socks: col(o.socks, '#c41e2a'), boots: col(o.boots, '#f3f2ed'), pattern: int(o.pattern, 5), skin: int(o.skin, 3), hair: int(o.hair, 4), tint: col(o.tint, '#2a1c14'), number: Math.max(1, int(o.number, 99)) };
}
