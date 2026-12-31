import { FIKSTUR } from './takim.js';

/** What the league remembers. The field names are those of the first version of the game, so that a season begun there goes on here. */
export interface Season { /** my team, 0-3, or null before one is chosen */ t: number | null; /** opponent: 0 easy, 1 medium, 2 hard */ zor: number; /** lig[week][match] = [home goals, away goals] */ lig: [number, number][][]; /** a match has been played: no first lessons */ oynadi: number; /** the lesson about pressing has been shown */ pres: number }
export const NEW_SEASON: Season = { t: null, zor: 0, lig: [], oynadi: 0, pres: 0 };
export const WEEKS = FIKSTUR.length;
/** anything may stand in the storage of a browser */
export function readSeason(v: unknown): Season {
  const s = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, team = typeof s.t === 'number' && Number.isInteger(s.t) && s.t >= 0 && s.t < 4 ? s.t : null, score = (x: unknown): x is [number, number] => Array.isArray(x) && x.length === 2 && x.every(n => Number.isInteger(n) && n >= 0);
  return { t: team, zor: s.zor === 1 || s.zor === 2 ? s.zor : 0, lig: team !== null && Array.isArray(s.lig) && s.lig.length <= WEEKS && s.lig.every(w => Array.isArray(w) && w.length === 2 && w.every(score)) ? s.lig as Season['lig'] : [], oynadi: s.oynadi ? 1 : 0, pres: s.pres ? 1 : 0 };
}
/** my match of the running week, or null when the season is over */
export function fixture(s: Season): { week: number; index: number; home: number; away: number; rival: number } | null { const week = s.lig.length; if (s.t === null || week >= WEEKS) return null; const index = FIKSTUR[week]!.findIndex(m => m.includes(s.t!)), [home, away] = FIKSTUR[week]![index]!; return { week, index, home, away, rival: home === s.t ? away : home }; }
/** writes my result (mine first) and plays the other match of the week */
export function record(s: Season, mine: number, other: number, random: () => number = Math.random): Season { const f = fixture(s); if (!f) return s; const goals = (): number => { const x = random(); return [0.24, 0.58, 0.82, 0.94].filter(e => x > e).length; }, week: [number, number][] = [[0, 0], [0, 0]]; week[f.index] = f.home === s.t ? [mine, other] : [other, mine]; week[1 - f.index] = [goals(), goals()]; return { ...s, lig: [...s.lig, week] }; }
