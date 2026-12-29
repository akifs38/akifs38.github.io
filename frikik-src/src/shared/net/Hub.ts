import { TICK } from '../constants.ts';
import { cleanLook, cleanName, type ClientMsg, decodeInputs, DEFAULT_OPTIONS, type Look, ONLINE_MODES, type OnlineMode, PROTOCOL, type Result, type RoomInfo, type RoomOptions, type ServerMsg } from './protocol.ts';
import { PAUSE_SECONDS, Session } from './Session.ts';

/** One end of a connection, whatever carries it: a WebSocket, a WebRTC channel or a loop inside the page. */
export interface Wire { send(m: ServerMsg): void; /** false: thrown away */ sendBin(b: ArrayBuffer): boolean | void; close(): void }
export interface Member { id: string; token: string; name: string; look: Look | null; hidden: boolean; wire: Wire | null; room: Room | null; seeking: OnlineMode | null; ping: number; ready: boolean; gone: number; budget: number; solo: number; /** his page is hidden */ away: boolean; /** seconds the game still waits for him */ patience: number }
export interface HubHooks { log?(m: string, x?: object): void; finished?(r: Result, names: [string, string]): void; solo?(m: Member, seed: number, shots: number[][]): Extract<ServerMsg, { t: 'soloResult' }> | null; ranks?(m: Member): Extract<ServerMsg, { t: 'ranks' }> | null; random?(): number }
const isMode = (m: unknown): m is OnlineMode => ONLINE_MODES.includes(m as OnlineMode);
const ABC = 'ABCDEFGHJKLMNPRSTUVYZ23456789';

export class Room {
  members: Member[] = []; session: Session | null = null; options: RoomOptions = { ...DEFAULT_OPTIONS }; /** listed for quick matches */ open = false;
  constructor(readonly code: string, public mode: OnlineMode) { }
  info(): RoomInfo { return { code: this.code, mode: this.mode, open: this.open, options: this.options, host: this.members[0]?.id ?? '', playing: !!this.session, seats: this.members.map(m => ({ id: m.id, name: m.name, ready: m.ready, online: !!m.wire, ping: m.ping, look: m.look })) }; }
}

/** RoomManager: who is here, invitations, rooms, ready checks, quick matches, reconnection. Knows nothing about sockets or files. */
export class Hub {
  members = new Map<string, Member>(); rooms = new Map<string, Room>(); invites = new Map<string, { from: Member; to: Member; mode: OnlineMode; at: number }>(); private now = 0; private peopleDirty = false; private readonly rnd: () => number;
  constructor(private readonly hooks: HubHooks = {}, private readonly limits = { members: 500, rooms: 200 }) { this.rnd = hooks.random ?? Math.random; }
  private hex(n: number): string { let s = ''; while (s.length < n) s += Math.floor(this.rnd() * 16).toString(16); return s; }
  private log(m: string, x?: object): void { this.hooks.log?.(m, x); }

  /** returns the handlers for a new connection */
  connect(wire: Wire): { message(m: unknown): void; binary(b: ArrayBuffer): void; closed(): void } {
    let me: Member | null = null; return {
      message: raw => { const m = raw as ClientMsg; if (!m || typeof m !== 'object' || typeof m.t !== 'string') return; if (!me) { if (m.t === 'hello') me = this.hello(wire, m); return; } if (me.wire !== wire || --me.budget < 0) return; try { this.handle(me, m); } catch (e) { this.log('message failed', { kind: m.t, error: String(e) }); } },
      binary: b => { if (!me || me.wire !== wire || !me.room?.session || --me.budget < 0) return; const i = decodeInputs(b); if (i) me.room.session.input(me.room.members.indexOf(me) as 0 | 1, i.tick, i.rows); },
      closed: () => { if (me && me.wire === wire) this.lost(me); },
    };
  }
  private hello(wire: Wire, m: Extract<ClientMsg, { t: 'hello' }>): Member | null {
    if (m.v !== PROTOCOL) { wire.send({ t: 'error', code: 'version' }); wire.close(); return null; }
    let q = typeof m.token === 'string' ? [...this.members.values()].find(x => x.token === m.token) : undefined;
    if (!q) { if (this.members.size >= this.limits.members) { wire.send({ t: 'error', code: 'full' }); wire.close(); return null; } q = { id: this.hex(12), token: this.hex(32), name: '', look: null, hidden: false, wire: null, room: null, seeking: null, ping: 0, ready: false, gone: 0, budget: 200, solo: 0, away: false, patience: 0 }; this.members.set(q.id, q); }
    if (q.wire && q.wire !== wire) q.wire.close(); q.wire = wire; q.gone = 0; q.away = false; q.name = cleanName(m.name) || 'Oyuncu'; q.look = cleanLook(m.look); q.hidden = m.hidden === true; wire.send({ t: 'welcome', id: q.id, token: q.token, v: PROTOCOL }); this.peopleDirty = true;
    const r = q.room; if (r) { this.tell(r); const s = r.session; if (s) { s.rejoin(r.members.indexOf(q) as 0 | 1); this.go(r); } } this.log('hello', { id: q.id, back: !!r }); return q;
  }
  /** goes on as soon as everybody is back, or when the patience with the absent one is used up */
  private go(r: Room): void { const s = r.session; if (s && s.paused && !s.over && r.members.every(x => x.wire && (!x.away || x.patience <= 0))) s.resume(); }
  private lost(m: Member): void { m.wire = null; m.gone = this.now; m.seeking = null; this.peopleDirty = true; const r = m.room; if (!r) { this.members.delete(m.id); return; } if (r.session && !r.session.over) { r.session.pause(PAUSE_SECONDS); this.tell(r); } else this.leave(m); }

  private handle(m: Member, q: ClientMsg): void {
    const r = m.room; switch (q.t) {
      case 'ping': m.ping = typeof q.rtt === 'number' && q.rtt >= 0 ? Math.min(999, Math.round(q.rtt)) : m.ping; m.wire?.send({ t: 'pong', c: Number(q.c) || 0, tick: r?.session?.net?.tick ?? 0 }); break;
      case 'create': if (isMode(q.mode)) { const x = this.open(m, q.mode, q.options); if (x) { x.open = q.open === true; this.tell(x); } } break;
      case 'join': { const x = this.rooms.get(String(q.code).toUpperCase().trim()); if (!x) m.wire?.send({ t: 'error', code: 'noroom' }); else this.enter(m, x); break; }
      case 'quick': if (isMode(q.mode)) this.quick(m, q.mode); break;
      case 'leave': m.seeking = null; m.wire?.send({ t: 'searching', mode: null }); this.leave(m); break;
      case 'invite': { const to = this.members.get(String(q.to)); if (!to || to === m || !to.wire || !isMode(q.mode)) { m.wire?.send({ t: 'error', code: 'gone' }); break; } if (to.room?.session) { m.wire?.send({ t: 'error', code: 'busy' }); break; } if ([...this.invites.values()].filter(i => i.from === m).length > 4) break; const id = this.hex(8); this.invites.set(id, { from: m, to, mode: q.mode, at: this.now }); to.wire.send({ t: 'invited', id, from: m.id, name: m.name, mode: q.mode }); break; }
      case 'answer': { const i = this.invites.get(String(q.id)); if (!i || i.to !== m) { if (q.yes) m.wire?.send({ t: 'error', code: 'gone' }); break; } this.invites.delete(q.id); if (!q.yes) { i.from.wire?.send({ t: 'declined', name: m.name }); break; } if (!i.from.wire || i.from.room?.session || r?.session) { m.wire?.send({ t: 'error', code: 'gone' }); break; } let x = i.from.room; if (!x || x.members.length > 1 || x.mode !== i.mode) x = this.open(i.from, i.mode); if (x) { this.enter(m, x); i.from.ready = m.ready = true; this.tell(x); this.start(x); } break; }
      case 'options': if (r && r.members[0] === m && !r.session) { if (isMode(q.mode)) r.mode = q.mode; this.setOptions(r, q.options); r.members.forEach(x => { x.ready = false; }); this.tell(r); } break;
      case 'ready': if (r && !r.session) { m.ready = q.on === true; this.tell(r); } break;
      case 'start': if (r && r.members[0] === m && !r.session && r.members.length === 2 && r.members.every(x => x.ready || x === m)) this.start(r); else m.wire?.send({ t: 'error', code: 'notready' }); break;
      case 'shot': if (r?.session) r.session.shot(r.members.indexOf(m) as 0 | 1, q.s, q.n); break;
      case 'away': m.away = q.on === true; if (r?.session && !r.session.over) { if (!m.away) this.go(r); else if (!r.session.paused && m.patience > 0) r.session.pause(Math.ceil(m.patience), true); } break;
      case 'solo': m.solo = Math.floor(this.rnd() * 2 ** 31); m.wire?.send({ t: 'solo', seed: m.solo }); break;
      case 'soloEnd': if (m.solo && q.seed === m.solo && Array.isArray(q.shots)) { m.solo = 0; const a = this.hooks.solo?.(m, q.seed, q.shots); if (a) m.wire?.send(a); } break;
      case 'ranks': { const a = this.hooks.ranks?.(m); if (a) m.wire?.send(a); break; }
    }
  }
  private setOptions(r: Room, o?: Partial<RoomOptions>): void { if (!o) return; const pick = (v: unknown, L: number[], d: number): number => L.includes(v as number) ? v as number : d; r.options = { shots: pick(o.shots, [3, 5, 10], r.options.shots), turn: pick(o.turn, [1, 3, 5], r.options.turn), seconds: pick(o.seconds, [120, 180, 300], r.options.seconds) }; r.options.turn = Math.min(r.options.turn, r.options.shots); }
  private open(m: Member, mode: OnlineMode, o?: Partial<RoomOptions>): Room | null { this.leave(m); if (this.rooms.size >= this.limits.rooms) { m.wire?.send({ t: 'error', code: 'full' }); return null; } let code = ''; do { code = ''; while (code.length < 4) code += ABC[Math.floor(this.rnd() * ABC.length)]; } while (this.rooms.has(code)); const r = new Room(code, mode); this.setOptions(r, o); this.rooms.set(code, r); r.members.push(m); m.room = r; m.ready = false; m.seeking = null; this.peopleDirty = true; return r; }
  private enter(m: Member, r: Room): void { if (m.room === r) return; if (r.members.length > 1 || r.session) { m.wire?.send({ t: 'error', code: 'roomfull' }); return; } this.leave(m); r.members.push(m); m.room = r; m.ready = false; m.seeking = null; this.peopleDirty = true; this.tell(r); }
  private quick(m: Member, mode: OnlineMode): void {
    const o = [...this.members.values()].find(x => x !== m && x.seeking === mode && x.wire) ?? [...this.rooms.values()].find(r => r.open && r.mode === mode && r.members.length === 1 && !r.session && r.members[0] !== m)?.members[0]; if (!o) { this.leave(m); m.seeking = mode; m.wire?.send({ t: 'searching', mode }); return; }
    const r = o.room ?? this.open(o, mode); if (!r) return; for (const x of [o, m]) { x.seeking = null; x.wire?.send({ t: 'searching', mode: null }); } this.enter(m, r); o.ready = m.ready = true; this.tell(r); this.start(r);
  }
  private leave(m: Member): void { const r = m.room; if (!r) return; m.room = null; m.ready = false; const i = r.members.indexOf(m); if (r.session && !r.session.over) r.session.forfeit(i); r.members.splice(i, 1); m.wire?.send({ t: 'room', room: null }); if (!r.members.length) this.rooms.delete(r.code); else { r.members.forEach(x => { x.ready = false; }); this.tell(r); } this.peopleDirty = true; if (!m.wire) this.members.delete(m.id); }
  private tell(r: Room): void { const room = r.info(); for (const m of r.members) m.wire?.send({ t: 'room', room }); }
  private start(r: Room): void {
    if (r.members.length !== 2 || r.session) return; const L = [...r.members] as [Member, Member], names: [string, string] = [L[0].name, L[1].name], p = (m: Member) => ({ send: (x: ServerMsg) => m.wire?.send(x), sendBin: (b: ArrayBuffer) => m.wire?.sendBin(b) });
    this.log('start', { room: r.code, mode: r.mode }); r.members.forEach(x => { x.ready = false; x.away = false; x.patience = PAUSE_SECONDS; });
    r.session = new Session(r.mode, r.options, [p(L[0]), p(L[1])], Math.floor(this.rnd() * 2 ** 31), res => { this.log('end', { room: r.code, score: res.score, reason: res.reason }); this.hooks.finished?.(res, names); queueMicrotask(() => { r.session = null; this.peopleDirty = true; this.tell(r); }); }); this.peopleDirty = true; this.tell(r);
  }

  /** one simulation tick for every running game */
  step(): void {
    this.now += 1 / TICK; const second = Math.floor(this.now) !== Math.floor(this.now - 1 / TICK);
    for (const r of this.rooms.values()) { const s = r.session; if (!s) continue; try { s.step(); } catch (e) { this.log('session failed', { room: r.code, error: String(e) }); r.session = null; for (const m of [...r.members]) { m.wire?.send({ t: 'error', code: 'server' }); this.leave(m); } } }
    if (!second) return;
    for (const m of [...this.members.values()]) { m.budget = Math.min(300, m.budget + 120); if (m.away && m.wire && m.room?.session?.paused) { m.patience--; this.go(m.room); } if (!m.wire && m.gone && this.now - m.gone > PAUSE_SECONDS) this.leave(m); }
    for (const [k, i] of this.invites) if (this.now - i.at > 30) this.invites.delete(k); if (this.peopleDirty) { this.peopleDirty = false; this.people(); }
  }
  private people(): void { const L = [...this.members.values()].filter(m => m.wire && !m.hidden).slice(0, 60).map(m => ({ id: m.id, name: m.name, busy: !!m.room?.session })); for (const m of this.members.values()) if (!m.room?.session) m.wire?.send({ t: 'people', list: L.filter(x => x.id !== m.id) }); }
}
