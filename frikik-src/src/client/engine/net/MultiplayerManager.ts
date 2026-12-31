import { TICK } from '../../../shared/constants.ts';
import { Hub } from '../../../shared/net/Hub.ts';
import type { ClientMsg, OnlineMode, RoomOptions, ServerMsg } from '../../../shared/net/protocol.ts';
import { PROTOCOL } from '../../../shared/net/protocol.ts';
import { app, online, profile, settings, toast } from '../../ui/store.ts';
import { Directory, type Entry, Peer, type Signal } from './Directory.ts';

export interface GameSide { begin(m: Extract<ServerMsg, { t: 'begin' }>): void; message(m: ServerMsg): void; binary(b: ArrayBuffer): void; playing(): boolean }
interface Line { send(m: ClientMsg): void; bin(b: ArrayBuffer): void; close(): void }
const ERRORS: Record<string, string> = { version: 'Oyunun yeni sürümü var, sayfayı yenile', full: 'Sunucu şu an dolu', noroom: 'Bu kodla açık oda yok', roomfull: 'Oda dolu', gone: 'Bu oyuncu artık açık değil', busy: 'Bu oyuncu şu an maçta', notready: 'Rakip henüz hazır değil', server: 'Sunucuda bir sorun oldu, oda kapandı' };
const rnd = (n: number): string => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');

/**
 * The player's side of everything online. With a game server it talks to that; without one (plain web hosting) it finds people
 * through the PHP directory, and the inviter's browser runs the very same Hub that the server would run.
 */
export class MultiplayerManager {
  private line: Line | null = null; private url = ''; private dir: Directory | null = null; private token = ''; private retry = 0; private want = false; private timer = 0; private hub: Hub | null = null; private hubAcc = 0; private hubAt = 0; private hubTimer = 0; private guests = new Map<string, Peer>(); private link: Peer | null = null; private host = ''; private code = ''; private expecting = 0; private pings = 0; private asked = new Map<string, { to: string; mode: OnlineMode }>(); private solo: ((seed: number | null) => void) | null = null; private roomMode: OnlineMode = 'duel'; private leaving = false;
  constructor(private readonly g: GameSide) { this.pings = window.setInterval(() => this.ping(), 1000); document.addEventListener('visibilitychange', this.vis); settings.sub(() => this.dir?.poke()); }

  /** called once the player has a name; safe to call again */
  async connect(): Promise<void> {
    if (this.want) return; this.want = true; online.set({ state: 'connecting' }); let c: { server?: string; directory?: string } = {}; try { const r = await fetch('config.json', { cache: 'no-store' }); if (r.ok) c = await r.json() as typeof c; } catch { /* no config: nothing to connect to */ }
    const over = new URLSearchParams(location.search).get('server'); if (over !== null && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) c.server = over;
    if (c.server) { online.set({ via: 'server' }); this.url = c.server === 'self' ? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/` : c.server; this.socket(); } else if (c.directory) { online.set({ via: 'peer' }); this.directory(new URL(c.directory, location.href).href); } else online.set({ state: 'failed' });
  }
  /** a hidden page cannot play, and a hidden host stops the game for both: the game waits instead */
  private vis = (): void => { if (this.g.playing()) this.send({ t: 'away', on: document.hidden }); };
  dispose(): void { document.removeEventListener('visibilitychange', this.vis); clearInterval(this.pings); clearTimeout(this.timer); this.closeHub(); this.link?.close(); this.dir?.stop(); this.line?.close(); }
  get authoritative(): boolean { return online.get().via === 'server'; }

  // ------------------------------------------------------------------ a real server
  private socket(): void {
    let ws: WebSocket; try { ws = new WebSocket(this.url); } catch { online.set({ state: 'failed' }); return; } ws.binaryType = 'arraybuffer'; const line: Line = { send: m => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); }, bin: b => { if (ws.readyState === 1 && ws.bufferedAmount < 65536) ws.send(b); }, close: () => ws.close() };
    ws.onopen = () => { this.line = line; this.hello(line); }; ws.onmessage = e => { if (typeof e.data === 'string') { let m: ServerMsg; try { m = JSON.parse(e.data) as ServerMsg; } catch { return; } this.on(m); } else this.g.binary(e.data as ArrayBuffer); };
    ws.onclose = () => { if (this.line === line) this.line = null; if (!this.want) return; this.retry++; online.set({ state: this.retry > 4 ? 'failed' : 'connecting', people: [] }); this.timer = window.setTimeout(() => this.socket(), Math.min(15000, 500 * 2 ** this.retry)); };
  }
  private hello(l: Line): void { const p = profile.get(); l.send({ t: 'hello', v: PROTOCOL, name: p.name, token: this.token || undefined, look: p.look, hidden: settings.get().hidden } as ClientMsg); }

  private on(m: ServerMsg): void {
    switch (m.t) {
      case 'welcome': this.token = m.token; this.retry = 0; if (this.authoritative) online.set({ state: 'on', me: m.id }); else online.set({ me: m.id }); if (this.link && !online.get().room) this.line?.send({ t: 'join', code: this.code }); break;
      case 'error': toast(ERRORS[m.code] ?? 'Bir şey ters gitti'); if (m.code === 'version') this.want = false; if (m.code === 'gone' || m.code === 'busy') online.set({ asked: '' }); break;
      case 'people': if (this.authoritative) online.set({ people: m.list }); break; case 'invited': online.set({ invite: { id: m.id, name: m.name, mode: m.mode } }); break; case 'declined': online.set({ asked: '' }); toast(`${m.name} şimdi oynayamıyor`); break; case 'searching': online.set({ searching: m.mode }); break;
      case 'room': { const was = online.get().room; online.set({ room: m.room, asked: '' }); if (m.room) { this.code = m.room.code; this.roomMode = m.room.mode; if (!was && !this.g.playing()) app.set({ screen: 'room' }); const full = m.room.seats.length === 2; if (!this.authoritative) { this.dir?.poke(); if (full && this.auto && !m.room.playing) { this.auto = false; this.line?.send({ t: 'ready', on: true }); this.autoStart = !!this.hub; } if (this.autoStart && full && m.room.seats.every(s => s.ready)) { this.autoStart = false; this.line?.send({ t: 'start' }); } } } else if (was) { if (app.get().screen === 'room') app.set({ screen: 'online' }); if (!this.authoritative) this.endPeer(); } break; }
      case 'begin': online.set({ invite: null, searching: null, asked: '' }); this.g.begin(m); break; case 'ranks': online.set({ ranks: m.ranks }); break; case 'solo': this.solo?.(m.seed); this.solo = null; break; case 'soloResult': toast(`Sunucu onayladı: ${m.score} puan, sıran ${m.rank}`, 5000); break;
      default: this.g.message(m);
    }
  }
  private auto = false; private autoStart = false; private rtt = 0;
  heard(rtt: number): void { this.rtt = rtt; }
  private ping(): void { if (this.line && (online.get().room || this.authoritative)) this.line.send({ t: 'ping', c: performance.now(), rtt: this.rtt }); }

  // ------------------------------------------------------------------ what the player does
  send(m: ClientMsg): void { this.line?.send(m); } binary(b: ArrayBuffer): void { this.line?.bin(b); }
  invite(id: string, name: string, mode: OnlineMode): void { online.set({ asked: name }); if (this.authoritative) { this.send({ t: 'invite', to: id, mode }); return; } const k = rnd(4); this.asked.set(k, { to: id, mode }); this.dir?.send(id, { k: 'inv', id: k, mode }); setTimeout(() => { if (this.asked.delete(k)) { if (online.get().asked === name) online.set({ asked: '' }); toast(`${name} yanıt vermedi`); } }, 45000); }
  answer(yes: boolean): void { const i = online.get().invite; if (!i) return; online.set({ invite: null }); if (this.authoritative) { this.send({ t: 'answer', id: i.id, yes }); return; } const from = this.inviteFrom; if (!from) return; if (yes) { this.expect(from); online.set({ asked: i.name }); this.dir?.send(from, { k: 'yes', id: i.id }); /* the other side may have given up meanwhile */ setTimeout(() => { if (online.get().asked === i.name && !online.get().room && !this.g.playing()) { online.set({ asked: '' }); toast(`${i.name} ile bağlantı kurulamadı`); } }, 26000); } else this.dir?.send(from, { k: 'no', id: i.id }); }
  create(mode: OnlineMode, options?: Partial<RoomOptions>, open = false): void { if (!this.authoritative) this.openHub(); this.auto = false; this.line?.send({ t: 'create', mode, options, open } as ClientMsg); }
  async join(code: string): Promise<void> { const c = code.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 4) { toast('Kod dört karakter olmalı'); return; } if (this.authoritative) { this.send({ t: 'join', code: c }); return; } online.set({ asked: `${c} odası` }); const id = await this.dir?.find(c); if (!id) { online.set({ asked: '' }); toast(ERRORS.noroom!); return; } this.expect(id); this.dir?.send(id, { k: 'join', code: c }); setTimeout(() => { if (online.get().asked === `${c} odası`) { online.set({ asked: '' }); toast('Odaya bağlanılamadı'); } }, 25000); }
  quick(mode: OnlineMode): void { if (this.authoritative) { this.send({ t: 'quick', mode }); return; } this.leave(); online.set({ searching: mode }); this.dir?.hurry(60); }
  leave(): void { online.set({ searching: null, asked: '' }); this.leaving = true; if (this.line) this.line.send({ t: 'leave' }); if (!this.authoritative) this.endPeer(); online.set({ room: null }); this.leaving = false; this.dir?.poke(); }
  ready(on: boolean): void { this.send({ t: 'ready', on }); } start(): void { this.send({ t: 'start' }); } setOptions(mode: OnlineMode, options: Partial<RoomOptions>): void { this.send({ t: 'options', mode, options }); }
  askRanks(): void { if (this.authoritative) this.send({ t: 'ranks' }); }
  /** a seed for the ranked run, or null when no server can check the result */
  soloSeed(): Promise<number | null> { if (!this.authoritative || online.get().state !== 'on') return Promise.resolve(null); this.send({ t: 'solo' }); return new Promise(r => { this.solo = r; setTimeout(() => { if (this.solo === r) { this.solo = null; r(null); } }, 2500); }); }
  /** the profile changed: tell the others */
  refresh(): void { if (this.authoritative) { if (this.line) this.hello(this.line); } else this.dir?.poke(); }

  // ------------------------------------------------------------------ plain web hosting: directory, calls, and a Hub in this page
  private inviteFrom = '';
  private directory(url: string): void {
    this.dir = new Directory(url, {
      me: () => ({ name: profile.get().name, hidden: settings.get().hidden, status: this.g.playing() ? 'u' : online.get().searching ? `q:${online.get().searching}` : this.hub && online.get().room?.seats.length === 1 ? `o:${this.code}:${this.roomMode}` : 'm' }), state: on => online.set({ state: on ? 'on' : 'failed', people: [] }), missing: id => { if (id === this.expected || [...this.asked.values()].some(a => a.to === id)) { online.set({ asked: '' }); toast(ERRORS.gone!); } },
      list: (L: Entry[]) => { online.set({ people: L.map(e => ({ id: e.id, name: e.name, busy: e.status === 'u' })) }); const q = online.get().searching; if (q) { const o = L.filter(e => e.status === `q:${q}`).sort((a, b) => a.id < b.id ? -1 : 1)[0]; if (o && this.dir!.id < o.id) { online.set({ searching: null }); this.call(o.id, q); } else if (o) this.expect(o.id); this.dir?.hurry(8); } }, signal: (from, name, s) => this.signal(from, name, s),
    }); this.dir.poke();
  }
  private expected = ''; private expect(id: string): void { this.expected = id; this.expecting = performance.now() + 30000; }
  private signal(from: string, name: string, s: Signal): void {
    const peer = this.guests.get(from) ?? (this.link?.to === from ? this.link : null); switch (s.k) {
      case 'inv': if (this.g.playing() || online.get().room || online.get().invite) { this.dir?.send(from, { k: 'no', id: s.id }); break; } this.inviteFrom = from; online.set({ invite: { id: s.id, name, mode: s.mode as OnlineMode } }); setTimeout(() => { if (online.get().invite?.id === s.id) online.set({ invite: null }); }, 28000); break;
      case 'no': if (this.asked.delete(s.id)) { online.set({ asked: '' }); toast(`${name} şimdi oynayamıyor`); } break; case 'yes': { const a = this.asked.get(s.id); if (!a || a.to !== from) break; this.asked.delete(s.id); this.call(from, a.mode); break; }
      case 'join': { const r = online.get().room; if (!this.hub || !r || s.code !== this.code) break; if (r.seats.length > 1 && !this.guests.has(from) && !r.seats.some(x => !x.online)) { this.dir?.send(from, { k: 'full' }); break; } this.dial(from, false); break; }
      case 'offer': if (from !== this.expected || performance.now() > this.expecting) break; this.answerCall(from, s); break; case 'answer': if (peer?.sid === s.sid) void peer.described(s.s); break; case 'relay': if (peer?.sid === s.sid) peer.fallBack(true); break; case 'full': online.set({ asked: '' }); toast(ERRORS.roomfull!); break; case 'bye': break;
    }
  }
  /** host side */
  private call(to: string, mode: OnlineMode): void { this.leaveQuietly(); this.openHub(); this.auto = true; this.line?.send({ t: 'create', mode }); /* the room and its code exist one step later */ setTimeout(() => { if (this.hub && this.code) this.dial(to, true); }, 0); }
  private dial(to: string, auto: boolean): void {
    const hub = this.hub; if (!hub) return; this.guests.get(to)?.close(); let end: ReturnType<Hub['connect']> | null = null; const p: Peer = new Peer(this.dir!, to, rnd(4), true, {
      open: () => { end = hub.connect({ send: m => p.text(JSON.stringify(m)), sendBin: b => p.bin(b), close: () => p.close() }); }, text: s => { try { end?.message(JSON.parse(s)); } catch { /* not ours */ } }, bin: b => end?.binary(b), closed: () => { end?.closed(); if (this.guests.get(to) === p) this.guests.delete(to); },
    }, { code: this.code, auto }); this.guests.set(to, p); this.dir?.hurry(20);
  }
  private openHub(): void {
    this.closeHub(); const hub = this.hub = new Hub({ log: (m, x) => { if (m.includes('failed')) console.warn(m, x); } }, { members: 8, rooms: 1 }); this.token = ''; const end = hub.connect({ send: m => { const c = structuredClone(m); queueMicrotask(() => this.on(c)); }, sendBin: b => queueMicrotask(() => this.g.binary(b)), close: () => { } });
    this.line = { send: m => end.message(structuredClone(m)), bin: b => end.binary(b), close: () => end.closed() }; this.hello(this.line); this.hubAt = performance.now(); this.hubAcc = 0; this.hubTimer = window.setInterval(() => this.pump(), 50);
  }
  /** the page's own clock drives the Hub; a hidden page catches up in larger steps */
  pump(): void { const h = this.hub; if (!h) return; const t = performance.now(); this.hubAcc += Math.min(1.6, (t - this.hubAt) / 1000) * TICK; this.hubAt = t; while (this.hubAcc >= 1 && this.hub === h) { this.hubAcc--; h.step(); } }
  private closeHub(): void { clearInterval(this.hubTimer); if (this.hub) { this.hub = null; this.line = null; } for (const p of this.guests.values()) p.close(); this.guests.clear(); }
  /** guest side */
  private answerCall(from: string, s: Extract<Signal, { k: 'offer' }>): void {
    this.closeHub(); this.link?.close(); this.host = from; this.code = s.code; this.auto = s.auto; this.expecting = 0; online.set({ searching: null }); const p: Peer = new Peer(this.dir!, from, s.sid, false, {
      open: () => { this.line = { send: m => p.text(JSON.stringify(m)), bin: b => p.bin(b), close: () => p.close() }; this.hello(this.line); }, text: t => { try { this.on(JSON.parse(t) as ServerMsg); } catch { /* damaged */ } }, bin: b => this.g.binary(b),
      closed: () => { if (this.link !== p) return; this.line = null; if (this.leaving) return; if (this.g.playing()) this.redial(); else { this.endPeer(); online.set({ room: null }); if (app.get().screen === 'room') app.set({ screen: 'online' }); toast('Oda kapandı'); } },
    }); this.link = p; if (s.s) void p.described(s.s); else p.fallBack(true); this.dir?.hurry(20);
  }
  /** the line dropped in the middle of a game: the seat stays reserved for a while */
  private redial(): void { const end = performance.now() + 22000, go = (): void => { if (!this.g.playing() || this.line) return; if (performance.now() > end) { this.endPeer(); online.set({ room: null }); this.g.message({ t: 'error', code: 'lost' }); return; } this.expect(this.host); this.dir?.send(this.host, { k: 'join', code: this.code }); this.timer = window.setTimeout(go, 6000); }; this.g.message({ t: 'event', k: 'pause', left: 22 }); go(); }
  private endPeer(): void { const l = this.link; this.link = null; l?.close(); if (this.hub) { const h = this.hub; h.step(); setTimeout(() => { if (this.hub === h) this.closeHub(); }, 300); } this.line = this.hub ? this.line : null; this.host = ''; this.token = ''; clearTimeout(this.timer); }
  private leaveQuietly(): void { this.link?.close(); this.link = null; this.closeHub(); this.token = ''; online.set({ room: null }); }
}
