import { useSyncExternalStore } from 'react';
import { NEW_SEASON, readSeason, type Season } from '../../shared/league/season.ts';
import type { Look, OnlineMode, Ranking, Result, RoomInfo } from '../../shared/net/protocol.ts';
import type { ShotReport } from '../../shared/sim/SetPieceSim.ts';
import type { Level } from '../../shared/systems/Keeper.ts';
import type { TechniqueId } from '../../shared/systems/ShootingSystem.ts';
import type { CameraName } from '../view/CameraController.ts';
import { DEFAULT_LOOK, KITS } from '../view/kit.ts';
import type { Quality, Venue } from '../view/quality.ts';

/** A store small enough to read in one go: set() merges, use() re-renders only when the selected value changed. */
export class Store<T extends object> {
  private subs = new Set<() => void>(); constructor(private s: T) { }
  get(): T { return this.s; }
  set(p: Partial<T> | ((s: T) => Partial<T>)): void { const q = typeof p === 'function' ? p(this.s) : p; let same = true; for (const k in q) if (!Object.is(q[k as keyof T], this.s[k as keyof T])) { same = false; break; } if (same) return; this.s = { ...this.s, ...q }; for (const f of [...this.subs]) f(); }
  sub = (f: () => void): (() => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  use<R>(sel: (s: T) => R): R { return useSyncExternalStore(this.sub, () => sel(this.s)); }
}
export function load<T extends object>(key: string, d: T): T { try { const v = JSON.parse(localStorage.getItem(`frikik.${key}`) ?? 'null') as Partial<T> | null; return v && typeof v === 'object' ? { ...d, ...v } : { ...d }; } catch { return { ...d }; } }
export function save(key: string, v: unknown): void { try { localStorage.setItem(`frikik.${key}`, JSON.stringify(v)); } catch { /* private window: settings last for this visit */ } }

// ------------------------------------------------------------------ things that are remembered on the device
export interface Settings { quality: 'auto' | Quality['name']; venue: Venue; sound: number; crowd: number; aim: 'full' | 'short' | 'off'; sensitivity: number; vibrate: boolean; hidden: boolean; level: Level; camera: CameraName; replay: boolean; binds: Record<string, string[]> | null }
export const settings = new Store<Settings>(load('settings', { quality: 'auto', venue: 'night', sound: 0.8, crowd: 0.7, aim: 'full', sensitivity: 1, vibrate: true, hidden: false, level: 'intermediate', camera: 'behind', replay: false, binds: null }));
export interface Stats { shots: number; goals: number; onTarget: number; saves: number; bestSpeed: number; fkShots: number; fkGoals: number; penShots: number; penGoals: number; played: number; won: number; onlinePlayed: number; onlineWon: number; best: { score: number; goals: number; at: number }[] }
export const stats = new Store<Stats>(load('stats', { shots: 0, goals: 0, onTarget: 0, saves: 0, bestSpeed: 0, fkShots: 0, fkGoals: 0, penShots: 0, penGoals: 0, played: 0, won: 0, onlinePlayed: 0, onlineWon: 0, best: [] }));
/** the league; its key is older than the name of this app */
const SEASON = 'atki-ligi-1'; export const season = new Store<Season>((() => { try { return readSeason(JSON.parse(localStorage.getItem(SEASON) ?? 'null')); } catch { return { ...NEW_SEASON }; } })());
export interface Profile { name: string; look: Look; ball: number; /** the team this kit was last matched to, -1: none */ team: number }
/** A new team brings its own kit; a kit picked by hand stays until the team changes. Someone who had a team before kits followed it only loses the untouched default kit. */
export function followTeam(p: Profile, t: number | null): Profile { if (t === null || p.team === t) return p; const d = DEFAULT_LOOK, l = p.look, own = p.team < 0 && (l.shirt !== d.shirt || l.trim !== d.trim || l.pattern !== d.pattern); return { ...p, team: t, look: own ? l : { ...l, ...KITS[t]!.look } }; }
export const profile = new Store<Profile>(followTeam(load('profile', { name: '', look: DEFAULT_LOOK, ball: 0, team: -1 }), season.get().t));
/** another team starts another season */
export function chooseTeam(t: number): void { if (season.get().t === t) return; season.set({ t, lig: [] }); const p = profile.get(); profile.set(followTeam({ ...p, team: Math.max(0, p.team) === t ? -1 : Math.max(0, p.team) }, t)); }
season.sub(() => { try { localStorage.setItem(SEASON, JSON.stringify(season.get())); } catch { /* private window */ } });
settings.sub(() => save('settings', settings.get())); profile.sub(() => save('profile', profile.get())); stats.sub(() => save('stats', stats.get()));

// ------------------------------------------------------------------ where we are and what the head-up display shows
export type Screen = 'load' | 'name' | 'menu' | 'league' | 'team' | 'friendly' | 'frikik' | 'match' | 'practice' | 'online' | 'room' | 'settings' | 'look' | 'stats' | 'ranks' | 'game';
export interface Toast { id: number; text: string }
export interface App { screen: Screen; ready: boolean; fail: string; toasts: Toast[]; fps: number; quality: Quality['name'] }
export const app = new Store<App>({ screen: 'load', ready: false, fail: '', toasts: [], fps: 0, quality: 'medium' });
let toastId = 0; export function toast(text: string, ms = 3200): void { const id = ++toastId; app.set(s => ({ toasts: [...s.toasts.slice(-2), { id, text }] })); setTimeout(() => app.set(s => ({ toasts: s.toasts.filter(t => t.id !== id) })), ms); }

export interface EndCard { title: string; score: string; sub: string; rows: [string, string, string][]; names: [string, string] | null; rematch: string; online: boolean; goals?: { text: string; color: string }[]; /** what the first button does instead of playing again */ act?: () => void; /** text of the second button; none: there is only one */ leave?: string | null }
export interface Hud {
  kind: 'none' | 'set' | 'match'; role: 'shooter' | 'keeper' | 'watch'; /** 0 aim 1 run-up 2 flight 3 done */ phase: number; title: string; names: [string, string]; score: [number, number]; colors: [string, string]; clock: string; marks: [number[], number[]] | null; need: number;
  technique: TechniqueId; side: number; lift: number; run: number; charging: boolean; distance: number; wall: number; camera: CameraName; report: ShotReport | null; analysis: boolean; shot: number; shots: number; points: number; combo: number; gained: number;
  hasBall: boolean; sprint: boolean; practice: boolean; editable: boolean; spot: { x: number; z: number }; banner: string; sub: string; paused: boolean; replay: boolean; canReplay: boolean; net: number; rtt: number; online: boolean; waiting: string; left: number; end: EndCard | null; device: 'touch' | 'mouse' | 'pad'; steps: string[] | null; lessons: string; swapped: boolean; /** 6-a-side */ league: 'no' | 'league' | 'friendly'; tip: string;
}
export const HUD0: Hud = { kind: 'none', role: 'shooter', phase: 0, title: '', names: ['', ''], score: [0, 0], colors: ['#c8f560', '#b01525'], clock: '', marks: null, need: 5, technique: 'curve', side: 0, lift: 0, run: 0, charging: false, distance: 0, wall: 0, camera: 'behind', report: null, analysis: false, shot: 0, shots: 0, points: 0, combo: 0, gained: 0, hasBall: false, sprint: false, practice: false, editable: false, spot: { x: 0, z: 22 }, banner: '', sub: '', paused: false, replay: false, canReplay: false, net: 3, rtt: 0, online: false, waiting: '', left: 0, end: null, device: 'touch', steps: null, lessons: '', swapped: false, league: 'no', tip: '' };
export const hud = new Store<Hud>(HUD0);

export interface Online { state: 'off' | 'connecting' | 'on' | 'failed'; via: 'server' | 'peer'; me: string; people: { id: string; name: string; busy: boolean }[]; room: RoomInfo | null; invite: { id: string; name: string; mode: OnlineMode } | null; asked: string; searching: OnlineMode | null; ranks: Ranking | null; result: Result | null }
export const online = new Store<Online>({ state: 'off', via: 'peer', me: '', people: [], room: null, invite: null, asked: '', searching: null, ranks: null, result: null });
