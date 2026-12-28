/* Ağ katmanı. Santral: kim açık, davet ve bağlantı mesajları (cevrim.php'yi yoklar). Hat: iki oyuncu arasındaki uçuş verisi.
   Hat hemen santral üstünden başlar (saniyede 4-5 paket), telefonlar birbirine doğrudan bağlanabilirse saniyede 20 pakete çıkar, o kapanırsa santrale döner. Oyun hangisinin çalıştığını bilmez.
   Paket: {n sıra, k aldığım son olay, o [[no, tür, değer]...], d durum}. Olaylar karşıdan onay gelene kadar her pakette yinelenir: kaybolan paket olay kaybettirmez. */
const URL_ = new URL('../cevrim.php', import.meta.url), BUZ = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const yolla = (v, ek = {}) => fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v), cache: 'no-store', ...ek });

export class Santral {
  /* durum(): {a ad, d 'm' menüde | 'u' uçuyor | 'e' eşli, z gizli, n cihaz, u uçuyor, h defteri de iste}; E eski oyuncular, sure benim toplam sürem (sn); liste(L), mesaj(kimden, ad, içerik), yok(kimlik), acik(evet mi) */
  constructor(o) { Object.assign(this, o); this.kutu = []; this.L = []; this.E = []; this.sure = 0; this.ben = ''; this.var_ = null; this.hata = 0; this.hizli = 0; let g; try { g = sessionStorage.getItem('gok-anahtar'); } catch { } if (!/^[a-f0-9]{32}$/.test(g || '')) { g = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); try { sessionStorage.setItem('gok-anahtar', g); } catch { } } this.g = g;
    document.addEventListener('visibilitychange', () => document.hidden ? this.cik() : this.simdi()); addEventListener('pagehide', () => this.cik()); addEventListener('pageshow', e => e.persisted && this.simdi()); }
  at(k, v) { this.kutu.push([k, JSON.stringify(v)]); this.simdi(); }
  /* bağlantı kurulurken sık yokla */
  acele(sn = 15) { this.hizli = performance.now() + sn * 1e3; this.simdi(); }
  simdi() { clearTimeout(this.z); if (!this.is) this.z = setTimeout(() => this.tur(), 30); else this.yine = 1; }
  cik() { clearTimeout(this.z); if (this.var_) navigator.sendBeacon?.(URL_, JSON.stringify({ g: this.g, c: 1 })); }
  async tur() {
    if (this.is || document.hidden) return; this.is = 1; this.yine = 0; const m = this.kutu.splice(0, 8);
    try { const s = AbortSignal.timeout?.(9000), c = await yolla({ g: this.g, ...this.durum(), m }, { signal: s }); if (!c.ok) throw c.status; const v = await c.json(); if (!Array.isArray(v.L)) throw 0; this.hata = 0; this.ben = v.ben; this.L = v.L.map(([k, a, d, t]) => ({ k, a, d, t: +t || 0 })); this.sure = +v.sure || 0; if (Array.isArray(v.E)) this.E = v.E.map(([a, s, t]) => ({ a, s: +s || 0, t: +t || 0 })); if (!this.var_) { this.var_ = true; this.acik(true); } this.liste(this.L); for (const k of v.yok) this.yok(k); for (const [k, a, i] of v.m) { let q; try { q = JSON.parse(i); } catch { continue; } if (q && typeof q === 'object') this.mesaj(k, a, q); } }
    catch { this.kutu.unshift(...m); if (this.kutu.length > 24) this.kutu.length = 0; if (++this.hata > 1 && this.var_ !== false) { this.var_ = false; this.L = []; this.acik(false); } }
    this.is = 0; if (document.hidden) return; clearTimeout(this.z); this.z = setTimeout(() => this.tur(), this.yine || this.kutu.length ? 60 : this.hata ? Math.min(6e4, 4000 * 2 ** this.hata) : performance.now() < this.hizli ? 600 : this.ara());
  }
}

export class Hat {
  /* kurucu: daveti eden, doğrudan bağlantıyı o başlatır. al(durum), olay(tür, değer), koptu() */
  constructor(o) { Object.assign(this, o); this.n = 0; this.gelenN = -1; this.no = 0; this.gelenNo = 0; this.bekle = []; this.son = performance.now(); this.rs = 0; this.z = setInterval(() => this.tik(), 50); if (!this.yalnizSantral && 'RTCPeerConnection' in window) this.dogrudan().catch(() => { }); }
  get tur() { return this.dcTaze() ? 'doğrudan' : 'santral'; }
  dcTaze() { return this.dc?.readyState === 'open' && performance.now() - this.dcSon < 3000; }
  gonder(tur, deger) { this.bekle.push([++this.no, tur, deger]); }
  paket() { return JSON.stringify({ n: ++this.n, k: this.gelenNo, o: this.bekle.slice(0, 12), d: this.durum() }); }
  ac(m) { let q; try { q = JSON.parse(m); } catch { return; } if (!q || !(q.n > this.gelenN)) return; this.gelenN = q.n; this.son = performance.now(); this.bekle = this.bekle.filter(o => o[0] > q.k); if (Array.isArray(q.d)) this.al(q.d); for (const o of Array.isArray(q.o) ? q.o : []) if (o[0] === this.gelenNo + 1) { this.gelenNo++; this.olay(o[1], o[2]); if (this.bitti) return; } }
  tik() { if (this.bitti) return; const t = performance.now(); if (this.dc?.readyState === 'open' && this.dc.bufferedAmount < 20000) try { this.dc.send(this.paket()); } catch { } if (!this.dcTaze()) this.aktar(t); if (t - this.son > this.sabir) { this.kapat(); this.koptu(); } }
  async aktar(t) { if (this.is || t - this.rs < 200 || document.hidden) return; this.is = 1; this.rs = t; try { const c = await yolla({ g: this.santral.g, r: this.kim, p: this.paket() }, { signal: AbortSignal.timeout?.(5000) }), v = await c.json(); if (v.p && !this.bitti) this.ac(v.p); } catch { this.rs += 600; } this.is = 0; }
  async dogrudan() { const p = this.pc = new RTCPeerConnection({ iceServers: BUZ }), kur = d => { this.dc = d; d.onopen = () => this.dcSon = performance.now(); d.onmessage = e => { this.dcSon = performance.now(); if (typeof e.data === 'string') this.ac(e.data); }; }; p.ondatachannel = e => kur(e.channel); if (this.kurucu) { kur(p.createDataChannel('u', { ordered: false, maxRetransmits: 0 })); await p.setLocalDescription(await p.createOffer()); await this.adaylar(); this.santral.at(this.kim, { t: 's', n: this.oda, s: p.localDescription }); } }
  adaylar() { const p = this.pc; return new Promise(r => { if (p.iceGatheringState === 'complete') return r(); p.addEventListener('icegatheringstatechange', () => p.iceGatheringState === 'complete' && r()); setTimeout(r, 1500); }); }
  async sdp(s) { const p = this.pc; if (!p || this.bitti) return; try { await p.setRemoteDescription(s); if (!this.kurucu) { await p.setLocalDescription(await p.createAnswer()); await this.adaylar(); this.santral.at(this.kim, { t: 's', n: this.oda, s: p.localDescription }); } } catch { } }
  /* son olaylar (ayrıldım gibi) yola çıksın diye kapanmadan bir paket daha */
  kapat() { if (this.bitti) return; const m = this.paket(); if (this.dc?.readyState === 'open') try { for (let i = 0; i < 3; i++) this.dc.send(m); } catch { } if (!this.dcTaze()) yolla({ g: this.santral.g, r: this.kim, p: m }, { keepalive: true }).catch(() => { }); this.bitti = 1; clearInterval(this.z); setTimeout(() => this.pc?.close(), 400); }
}
