import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Ranking, RankRow } from '../shared/net/protocol.ts';

/** Leaderboards in one JSON file. Players are known by a random device token hash and the name they chose. */
interface Entry { name: string; points: number; best: number; wins: number; week: string; weekly: number; seen: number }
export const weekOf = (d = new Date()): string => { const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7)); const y = t.getUTCFullYear(); return `${y}-${Math.ceil(((+t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)}`; };
export class Store {
  private d: Record<string, Entry> = {}; private timer: NodeJS.Timeout | null = null;
  constructor(private readonly file: string, private readonly warn: (m: string, x?: object) => void) { if (!file) return; try { this.d = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Entry>; } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') warn('leaderboard unreadable, starting empty', { error: String(e) }); } }
  private at(key: string, name: string): Entry { const w = weekOf(), e = this.d[key] ??= { name, points: 0, best: 0, wins: 0, week: w, weekly: 0, seen: 0 }; if (e.week !== w) { e.week = w; e.weekly = 0; } e.name = name; e.seen = Date.now(); this.save(); return e; }
  points(key: string, name: string, n: number): void { const e = this.at(key, name); e.points += n; e.weekly += n; }
  win(key: string, name: string): void { this.at(key, name).wins++; }
  freekick(key: string, name: string, score: number): { best: number; rank: number } { const e = this.at(key, name); e.best = Math.max(e.best, score); return { best: e.best, rank: 1 + Object.values(this.d).filter(x => x.best > e.best).length }; }
  ranks(me: string): Ranking { const w = weekOf(), top = (f: (e: Entry) => number): RankRow[] => Object.entries(this.d).map(([k, e]) => ({ name: e.name, value: f(e), ...(k === me ? { me: true } : {}) })).filter(r => r.value > 0).sort((a, b) => b.value - a.value).slice(0, 50); return { global: top(e => e.points), weekly: top(e => e.week === w ? e.weekly : 0), freekick: top(e => e.best), wins: top(e => e.wins) }; }
  private save(): void { if (this.file) this.timer ??= setTimeout(() => this.flush(), 2000); }
  flush(): void { if (this.timer) clearTimeout(this.timer); this.timer = null; if (!this.file) return; try { mkdirSync(dirname(this.file), { recursive: true }); const old = Date.now() - 180 * 864e5; for (const [k, e] of Object.entries(this.d)) if (e.seen < old) delete this.d[k]; writeFileSync(`${this.file}.tmp`, JSON.stringify(this.d)); renameSync(`${this.file}.tmp`, this.file); } catch (e) { this.warn('leaderboard not saved', { error: String(e) }); } }
}
