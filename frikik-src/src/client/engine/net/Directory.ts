/** The PHP phone book: presence, invitations and the first words of a WebRTC call. Polled, because plain web hosting has no sockets. */
export interface Entry { id: string; name: string; status: string }
export type Signal = { k: 'inv'; id: string; mode: string } | { k: 'no'; id: string } | { k: 'yes'; id: string } | { k: 'join'; code: string } | { k: 'offer'; sid: string; s: RTCSessionDescriptionInit | null; code: string; auto: boolean } | { k: 'answer'; sid: string; s: RTCSessionDescriptionInit } | { k: 'relay'; sid: string } | { k: 'full' } | { k: 'bye'; sid: string };
export interface DirectoryHooks { me(): { name: string; status: string; hidden: boolean }; list(l: Entry[]): void; signal(from: string, name: string, s: Signal): void; missing(id: string): void; state(on: boolean): void }
export class Directory {
  id = ''; private key: string; private box: [string, string][] = []; private timer = 0; private busy = false; private again = false; private bad = 0; private fast = 0; private seek = ''; private found: ((id: string | null) => void) | null = null; private seekUntil = 0; private on: boolean | null = null; private stopped = false; slow = 3500;
  constructor(readonly url: string, private readonly h: DirectoryHooks) {
    let g = ''; try { g = sessionStorage.getItem('frikik.key') ?? ''; } catch { /* no storage */ } if (!/^[a-f0-9]{32}$/.test(g)) { g = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); try { sessionStorage.setItem('frikik.key', g); } catch { /* new key next time */ } } this.key = g;
    addEventListener('pagehide', this.bye); document.addEventListener('visibilitychange', this.vis);
  }
  private bye = (): void => { if (this.on) navigator.sendBeacon?.(this.url, JSON.stringify({ g: this.key, c: 1 })); }; private vis = (): void => { if (!document.hidden) this.poke(); };
  stop(): void { this.stopped = true; clearTimeout(this.timer); this.bye(); removeEventListener('pagehide', this.bye); document.removeEventListener('visibilitychange', this.vis); }
  send(to: string, s: Signal): void { this.box.push([to, JSON.stringify(s)]); this.hurry(); }
  /** poll often while a call is being set up */ hurry(seconds = 14): void { this.fast = performance.now() + seconds * 1000; this.poke(); }
  poke(): void { if (this.stopped) return; clearTimeout(this.timer); if (this.busy) this.again = true; else this.timer = window.setTimeout(() => void this.round(), 25); }
  find(code: string): Promise<string | null> { this.found?.(null); this.seek = code; this.seekUntil = performance.now() + 6000; this.hurry(); return new Promise(r => { this.found = r; }); }
  post(v: object, ms = 9000): Promise<Response> { return fetch(this.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ g: this.key, ...v }), cache: 'no-store', signal: AbortSignal.timeout?.(ms) ?? null }); }

  private async round(): Promise<void> {
    if (this.busy || this.stopped) return; this.busy = true; this.again = false; const m = this.box.splice(0, 8), me = this.h.me();
    try {
      const r = await this.post({ a: me.name, d: me.status, z: me.hidden ? 1 : 0, m, ...(this.seek ? { j: this.seek } : {}) }); if (!r.ok) throw new Error(String(r.status)); const v = await r.json() as { ben: string; L: [string, string, string][]; ev: string | null; m: [string, string, string][]; yok: string[] }; if (!Array.isArray(v.L)) throw new Error('shape'); if (this.stopped) return;
      this.bad = 0; this.id = v.ben; if (this.on !== true) { this.on = true; this.h.state(true); } this.h.list(v.L.map(([id, name, status]) => ({ id, name, status }))); for (const k of v.yok) this.h.missing(k); if (this.seek && (v.ev || performance.now() > this.seekUntil)) { const f = this.found; this.seek = ''; this.found = null; f?.(v.ev); }
      for (const [from, name, raw] of v.m) { let s: Signal; try { s = JSON.parse(raw) as Signal; } catch { continue; } if (s && typeof s === 'object') this.h.signal(from, name, s); }
    } catch { this.box.unshift(...m); if (this.box.length > 24) this.box.length = 0; if (++this.bad > 1 && this.on !== false) { this.on = false; this.h.state(false); this.found?.(null); this.found = null; this.seek = ''; } }
    this.busy = false; if (this.stopped) return; clearTimeout(this.timer); this.timer = window.setTimeout(() => void this.round(), this.again || this.box.length ? 60 : this.bad ? Math.min(6e4, 3000 * 2 ** this.bad) : document.hidden ? 9000 : performance.now() < this.fast ? 550 : this.slow);
  }
}

const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const b64 = (b: ArrayBuffer): string => { let s = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]!); return btoa(s); }, unb64 = (s: string): ArrayBuffer => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u.buffer; };
/**
 * A reliable ordered line between two browsers. First choice is a WebRTC data channel; when the networks do not allow one,
 * the same messages travel through the PHP relay, every packet repeating what the other side has not confirmed yet.
 */
export class Peer {
  private pc: RTCPeerConnection | null = null; private dc: RTCDataChannel | null = null; private relay = false; private out: [number, 0 | 1, string][] = []; private seq = 0; private got = 0; private last = performance.now(); private closed = false; private opened = false; private wait = 0; private beat = 0; private quiet = 0;
  constructor(private readonly d: Directory, readonly to: string, readonly sid: string, private readonly first: boolean, private readonly ev: { open(): void; text(s: string): void; bin(b: ArrayBuffer): void; closed(): void }, private readonly extra: { code: string; auto: boolean } = { code: '', auto: false }) {
    if ('RTCPeerConnection' in window) void this.direct().catch(() => this.fallBack()); else this.fallBack(); if (first && !('RTCPeerConnection' in window)) this.d.send(to, { k: 'offer', sid, s: null, ...extra }); this.wait = window.setTimeout(() => { if (!this.opened) this.fallBack(); }, 9000);
  }
  get kind(): 'direct' | 'relay' { return this.relay ? 'relay' : 'direct'; }
  private async direct(): Promise<void> {
    const p = this.pc = new RTCPeerConnection({ iceServers: ICE }), take = (c: RTCDataChannel): void => { this.dc = c; c.binaryType = 'arraybuffer'; c.onopen = () => this.open(); c.onmessage = e => { this.quiet = 0; if (typeof e.data === 'string') this.ev.text(e.data); else this.ev.bin(e.data as ArrayBuffer); }; c.onclose = () => { if (!this.relay) this.shut(); }; }; p.ondatachannel = e => take(e.channel); p.onconnectionstatechange = () => { if (p.connectionState === 'failed') { if (this.opened) this.shut(); else this.fallBack(); } };
    if (this.first) { take(p.createDataChannel('game', { ordered: true })); await p.setLocalDescription(await p.createOffer()); await this.gathered(); if (!this.closed) this.d.send(this.to, { k: 'offer', sid: this.sid, s: p.localDescription!.toJSON() as RTCSessionDescriptionInit, ...this.extra }); }
  }
  private gathered(): Promise<void> { const p = this.pc!; return new Promise(r => { if (p.iceGatheringState === 'complete') { r(); return; } p.addEventListener('icegatheringstatechange', () => { if (p.iceGatheringState === 'complete') r(); }); setTimeout(r, 1500); }); }
  async described(s: RTCSessionDescriptionInit): Promise<void> { const p = this.pc; if (!p || this.closed || this.relay) return; try { await p.setRemoteDescription(s); if (!this.first) { await p.setLocalDescription(await p.createAnswer()); await this.gathered(); if (!this.closed) this.d.send(this.to, { k: 'answer', sid: this.sid, s: p.localDescription!.toJSON() as RTCSessionDescriptionInit }); } } catch { this.fallBack(); } }
  private open(): void { if (this.opened || this.closed) return; this.opened = true; clearTimeout(this.wait); this.last = performance.now(); this.beat = window.setInterval(() => this.watch(), 1000); this.ev.open(); }
  /** Both ends say something every second. A browser needs up to half a minute to notice a dead line; this counts its own seconds, so a page that was asleep does not blame the line. */
  private watch(): void { if (this.relay || document.hidden) return; if (++this.quiet > (this.pc?.connectionState === 'connected' ? 25 : 7)) this.shut(); }
  /** both ends end up here: the one that notices tells the other */
  fallBack(told = false): void { if (this.relay || this.closed || this.opened) return; this.relay = true; if (!told) this.d.send(this.to, { k: 'relay', sid: this.sid }); try { this.pc?.close(); } catch { /* never opened */ } void this.pump(); }
  private async pump(): Promise<void> { while (!this.closed) { const t = performance.now(); let size = 0; const q = this.out.filter(o => (size += o[2].length + 16) < 40000); try { const r = await this.d.post({ r: this.to, p: JSON.stringify({ s: this.sid, a: this.got, q }) }, 5000), v = await r.json() as { p: string | null }; if (v.p) this.packet(v.p); } catch { /* next round */ } if (performance.now() - this.last > 20000) { this.shut(); return; } await new Promise(r => setTimeout(r, Math.max(30, 90 - (performance.now() - t)))); } }
  private packet(raw: string): void { let v: { s: string; a: number; q: [number, 0 | 1, string][] }; try { v = JSON.parse(raw) as typeof v; } catch { return; } if (v.s !== this.sid || !Array.isArray(v.q)) return; this.last = performance.now(); this.open(); this.out = this.out.filter(o => o[0] > v.a); for (const [n, bin, d] of v.q) if (n === this.got + 1) { this.got = n; if (bin) this.ev.bin(unb64(d)); else this.ev.text(d); if (this.closed) return; } }
  text(s: string): void { if (this.closed) return; if (this.relay) this.out.push([++this.seq, 0, s]); else if (this.dc?.readyState === 'open') this.dc.send(s); }
  /** false when the line cannot keep up: old positions are worth nothing, the next packet will carry everything */
  bin(b: ArrayBuffer): boolean { if (this.closed) return false; if (this.relay) { if (this.out.length > 24) return false; this.out.push([++this.seq, 1, b64(b)]); return true; } if (this.dc?.readyState !== 'open' || this.dc.bufferedAmount > 32000) return false; this.dc.send(b); return true; }
  close(): void { if (this.closed) return; this.closed = true; clearTimeout(this.wait); clearInterval(this.beat); const p = this.pc; setTimeout(() => { try { p?.close(); } catch { /* gone */ } }, 250); }
  private shut(): void { if (this.closed) return; this.close(); this.ev.closed(); }
}
