/* Maçın kendisi: saha, top, oyuncular, kurallar. Ekran bilmez, tarayıcısız da çalışır (test-lig/mac.mjs).
   Metre ve saniye. x sahanın eni, z boyu; 0. takım (oyuncunun takımı) -z yönüne, yani ekranda yukarı hücum eder. Sabit adım: DT. */
import { topsuz, toplu, kaleci } from './akil.js';
export const W = 34, L = 58, KG = 3.3, KY = 2.4, CX = 9.5, CZ = 9.5, PEN = 7.5, R = .14, DT = 1 / 60, ALAN = 12, BOY = 3 + 12 * ALAN;
export const KOD = { kos: 0, kay: 1, dus: 2, dal: 3, sevin: 4, tac: 5, el: 6, kafa: 7, uz: 8 };
export const cl = (x, a, b) => x < a ? a : x > b ? b : x, uz = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const acFark = (a, b) => { let d = (b - a) % 6.283185; return d > 3.141593 ? d - 6.283185 : d < -3.141593 ? d + 6.283185 : d; };
const G = 9.8;
/* hiz koşu, karar düşünme süresi (sn), hata isabetsizlik, kap top kapma, ref kaleci tepkisi (sn), uzan kalecinin yetişme payı */
export const ZOR = [
  { ad: 'Kolay', hiz: .87, karar: .55, hata: 1.6, kap: .4, ref: .4, uzan: .78, hucum: .75 },
  { ad: 'Orta', hiz: .95, karar: .3, hata: 1.1, kap: .7, ref: .34, uzan: .88, hucum: .78 },
  { ad: 'Zor', hiz: 1.01, karar: .18, hata: .8, kap: 1.15, ref: .23, uzan: 1.03, hucum: 1.15 }];
/* oyuncunun kendi takım arkadaşları ve kalecisi */
const BIZ = { hiz: 1, karar: .25, hata: 1, kap: 1, ref: .27, uzan: .97, hucum: 1 };
/* diziliş: x payı, ileri payı (-1 kendi kalemiz, 1 rakip kale) */
export const DIZ = [[0, -.97], [-.42, -.56], [.42, -.56], [0, -.1], [-.52, .4], [.52, .4]];

/* Pas yolları: arkadaşın yanına kaç metre, ileri kaç metre, varış hızı (0: havadan) */
const YOL = [[0, 0, 5], [0, 0, 8], [1.6, 0, 6], [-1.6, 0, 6], [3.2, .5, 7], [-3.2, .5, 7], [0, 2.5, 6], [0, -2, 6], [2, 2.5, 6], [-2, 2.5, 6], [0, 0, 0], [2, 1, 0], [-2, 1, 0]], UZUN = [[0, 0, 0], [0, 3, 0], [2.5, 1, 0], [-2.5, 1, 0], [2, 4, 0], [-2, 4, 0], [0, -2.5, 0]];
/* yerdeki top: v' = -(1,1 + 0,6 v) */
const SU = 1.1 / .6, giden = (v, t) => (v + SU) * (1 - Math.exp(-.6 * t)) / .6 - SU * t, sureSi = (d, v) => { let t = d / v; for (let k = 0; k < 4; k++) t += (d - giden(v, t)) / Math.max(1, (v + SU) * Math.exp(-.6 * t) - SU); return cl(t, .05, 5); }, hizSi = (d, son) => { let v = son + d * .62; for (let k = 0; k < 4; k++) { const t = sureSi(d, v); v += (son - ((v + SU) * Math.exp(-.6 * t) - SU)) * .95; } return cl(v, 6, 24); };
/* yeni vurulan topa rakibin tepki süresi; o ana kadar ancak bacağına çarparsa keser */
const TEPKI = .24;

export function topAdim(b, dt) {
  b.vy -= G * dt; const h = 1 - .1 * dt; b.vx = b.vx * h + b.e * dt; b.vz *= h; b.e *= 1 - 1.2 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  if (b.y < R) { b.y = R; if (b.vy < -1.3) { b.sek = -b.vy; b.vy *= -.52; b.vx *= .86; b.vz *= .86; } else b.vy = 0; b.e *= .8; }
  if (b.y < R + .02 && b.vy < .3) { const s = Math.hypot(b.vx, b.vz); if (s > 0) { const k = Math.max(0, s - (.5 * s + 1.1) * dt) / s; b.vx *= k; b.vz *= k; } }
}

/* gerilme süresi, saniye */
const GER = { sut: .13, uzun: .1, pas: .07 };
/* koşarken geride kalan bacak vurur: 1 sağ, -1 sol */
const ayakSec = p => Math.sin(p.faz) >= 0 ? 1 : -1;

export class Mac {
  /* oto: 0. takımı da bilgisayar oynatır; olay(tür, veri): düdük, vuruş, gol... */
  constructor({ zor = 1, tohum = 1, sure = 90, oto = false, olay = () => { } } = {}) {
    Object.assign(this, { oto, olay, sure, s: tohum >>> 0 || 1, z: [oto === 2 ? ZOR[zor] : BIZ, ZOR[zor]], t: 0, devre: 1, skor: [0, 0], goller: [], ist: [0, 1].map(() => ({ sut: 0, isabet: 0, top: 0, kurtaris: 0, faul: 0 })), faz: 'dur', girdi: { x: 0, z: 0, pres: false }, tampon: null, gel: [], gelT: 0 });
    this.b = { x: 0, y: R, z: 0, vx: 0, vy: 0, vz: 0, e: 0, sek: 0 }; this.sahip = null; this.son = null; this.vuran = null; this.elde = false;
    this.o = []; for (let t = 0; t < 2; t++) for (let i = 0; i < 6; i++) this.o.push({ t, i, n: t * 6 + i, x: 0, z: 0, vx: 0, vz: 0, yon: 0, kod: 0, kt: 0, faz: this.r() * 6, k: 0, vur: 9, kur: null, yn: 0, ek: 0, koru: 0, sers: 0, dus: this.r(), hx: 0, hz: 0, hh: 0 });
    this.aktif = this.o[4]; this.degT = 0; this.alici = null; this.taze = 9; this.isaret = null; this.isaretT = 0; this.santra(this.r() < .5 ? 0 : 1);
  }
  r() { this.s = this.s + 0x6D2B79F5 >>> 0; let t = this.s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  g() { return (this.r() + this.r() + this.r() - 1.5) * 1.15; } /* yaklaşık normal dağılım */
  yon(t) { return t ? 1 : -1; } /* takımın hücum yönü (z) */
  takim(t) { return this.o.slice(t * 6, t * 6 + 6); }
  insan(p) { return !this.oto && p === this.aktif; }
  dk() { return Math.min(this.devre * 45, (this.devre - 1) * 45 + this.t / this.sure * 45); }

  /* ---- duran toplar ---- */
  santra(t) {
    for (const p of this.o) { const y = this.yon(p.t), d = DIZ[p.i]; p.x = d[0] * W / 2; p.z = y * Math.min(d[1] * .8, -.14) * L / 2; p.vx = p.vz = p.k = p.koru = p.sers = 0; p.kod = 0; p.kt = 0; p.vur = 9; p.kur = null; p.yon = y > 0 ? 0 : Math.PI; if (p.t !== t && Math.hypot(p.x, p.z) < 6) p.z = -y * 6.2; }
    const a = this.o[t * 6 + 4]; a.x = 0; a.z = -this.yon(t) * .7; const b = this.o[t * 6 + 3]; b.x = 2.5; b.z = -this.yon(t) * 5; this.dur('santra', t, 0, 0, a); this.d.t = 1;
  }
  dur(tur, tk, x, z, al) {
    if (!al) { let m = 1e9; for (const p of this.takim(tk)) { if (tur === 'aut' ? p.i : !p.i) continue; const d = Math.hypot(p.x - x, p.z - z); if (d < m) { m = d; al = p; } } }
    this.faz = 'dur'; this.d = { tur, tk, x, z, al, t: 0, hazir: 0 }; this.birak(); this.sahip = null; this.alici = null; this.tampon = null; Object.assign(this.b, { vx: 0, vy: 0, vz: 0, e: 0 }); if (tk === 0) this.sec(al); else if (tur !== 'santra') this.enYakin(); if (tur !== 'santra') this.olay('dur', { tur, tk });
  }
  birak() { if (this.elde && this.sahip) this.sahip.kod = 0; this.elde = false; }
  duranTop(dt) {
    const d = this.d, b = this.b, p = d.al; d.t += dt; if (d.t < .55 && d.tur !== 'santra') return; b.x = d.x; b.z = d.z; b.y = R; b.vx = b.vy = b.vz = 0;
    const yy = d.tur === 'tac' ? Math.sign(d.x) * .1 : 0, hz = d.tur === 'korner' ? Math.sign(d.z) * .3 : -this.yon(d.tk) * .75, hx = d.tur === 'korner' ? Math.sign(d.x) * .75 : d.tur === 'tac' ? yy : 0, zz = d.tur === 'tac' ? 0 : hz, m = Math.hypot(d.x + hx - p.x, d.z + zz - p.z);
    if (m > .12 && (d.yol = (d.yol || 0) + dt) < 6) /* altı saniyede varamadıysa yerine konur */ this.git(p, d.x + hx, d.z + zz, m > 3 ? 9.5 : 5, dt); else { p.vx = p.vz = 0; p.x = d.x + hx; p.z = d.z + zz; d.hazir += dt; const in_ = this.insan(p) && Math.hypot(this.girdi.x, this.girdi.z) > .25, h = in_ ? Math.atan2(this.girdi.x, this.girdi.z) : d.tur === 'tac' ? -Math.sign(d.x) * Math.PI / 2 : d.tur === 'korner' ? Math.atan2(-d.x, this.yon(d.tk) * -6) : this.yon(d.tk) > 0 ? 0 : Math.PI; p.yon += acFark(p.yon, h) * Math.min(1, dt * 9); if (d.tur === 'tac') { p.kod = KOD.tac; b.x = p.x; b.z = p.z; b.y = 2.05; } }
    if (!d.hazir || p.kur) return; const vur = (tur, guc = 0, nis = 0) => { if (d.tur === 'tac') return this.pas(p, tur === 'uzun'); this.ger(p, tur, guc, nis); }, pen = d.tur === 'penalti', bek = pen ? 1.3 : d.tur === 'santra' ? .6 : .8;
    if (this.insan(p)) { if (this.tampon) { const q = this.tampon; this.tampon = null; if (pen) vur('sut', q.tur === 'sut' ? q.guc : .45, this.girdi.x); else if (q.tur === 'sut' && d.tur !== 'tac' && d.tur !== 'santra') vur('sut', q.guc, this.girdi.x); else vur(q.tur === 'uzun' || q.tur === 'sut' ? 'uzun' : 'pas'); } else if (d.hazir > (pen ? 9 : 5)) pen ? vur('sut', .5, this.g()) : vur(d.tur === 'korner' || d.tur === 'aut' ? 'uzun' : 'pas'); }
    else if (d.hazir > bek + p.dus * .5) { if (pen || d.tur === 'serbest' && Math.abs(d.z - this.yon(d.tk) * L / 2) < 17 && Math.abs(d.x) < 11) vur('sut', .35 + this.r() * .35, this.r() < .5 ? -.85 : .85); else vur(d.tur === 'korner' || d.tur === 'aut' && this.r() < .6 ? 'uzun' : 'pas'); }
  }

  /* ---- top: vurma ---- */
  /* Vuruştan önce gerilir: gövde hedefe döner, bacak geriye gider; top, sayaç (p.vur) sıfıra gelince çıkar. p.ek: işareti ayak (+ sağ), büyüklüğü savuruş. */
  ger(p, tur, guc = 0, nis = 0, m = null, sure = GER[tur]) {
    if (p.kur) return; const b = this.b, i = this.girdi, y = this.yon(p.t), n = Math.hypot(i.x, i.z), ben = this.insan(p), q = m || (this.isaret?.p === p && this.isaret.m); p.yn = tur === 'sut' ? (ben && n > .4 && i.z * y < -.45 ? Math.atan2(i.x, i.z) : Math.atan2(nis * KG - b.x, y * L / 2 - b.z)) : q ? Math.atan2(q.x - p.x, q.z - p.z) : ben && n > .25 ? Math.atan2(i.x, i.z) : p.yon;
    p.kur = { tur, guc, nis, m }; p.vur = -sure; p.koru = Math.max(p.koru, sure + .03); p.ek = ayakSec(p) * (tur === 'pas' ? .45 : tur === 'uzun' ? .6 : .7 + guc * .3);
  }
  gerili(p) { const q = p.kur, dur = this.faz === 'dur' && this.d.al === p; if (dur) p.kod = 0; else if (this.sahip !== p || this.elde || p.kod || this.faz !== 'oyun') { p.kur = null; p.vur = 9; return; } if (p.vur < -1e-6) return; p.kur = null; p.vur = 0; if (q.tur === 'sut') this.sut(p, q.guc, q.nis); else this.pas(p, q.tur === 'uzun', q.m || undefined); }
  vurus(p, vx, vy, vz, e = 0) { const b = this.b; p.yn = Math.atan2(vx, vz); if (p.vur > .3) p.ek = ayakSec(p) * cl(Math.hypot(vx, vz) / 26, .4, 1); if (b.y > 1.6 && p.kod === KOD.tac) b.y = 1.9; this.birak(); this.sahip = null; b.vx = vx; b.vy = vy; b.vz = vz; b.e = e; p.k = .45; p.vur = 0; if (p.kod === KOD.tac || p.kod === KOD.el) p.kod = 0; this.son = p; this.faz = this.faz === 'dur' ? 'oyun' : this.faz; this.gelT = 0; this.sutCanli = false; }
  /* nişana en uygun arkadaş */
  hedef(p, ax, az, uzun) {
    let en = null, s = -1e9; for (const m of this.takim(p.t)) {
      if (m === p || m.kod === KOD.dus) continue; const dx = m.x + m.vx * .5 - p.x, dz = m.z + m.vz * .5 - p.z, d = Math.hypot(dx, dz); if (d < 2.5) continue; const a = Math.acos(cl((dx * ax + dz * az) / d, -1, 1)); let q = -a * 2.4 - Math.abs(d - (uzun ? 24 : 12)) * (uzun ? .035 : .03) - (m.i ? 0 : 1.1);
      if (!uzun) q -= this.kapali(p, m) * .5; if (q > s) { s = q; en = m; }
    } return en;
  }
  /* Oyuncunun pası: kime, nereye, ne hızla, yerden mi havadan mı. En az rakibin yetişeceği yol seçilir. Ekrandaki işaret de bunu gösterir. */
  plan(p, uzun, kime) {
    const i = this.girdi, n = Math.hypot(i.x, i.z), yon = n > .25, ax = yon ? i.x / n : Math.sin(p.yon), az = yon ? i.z / n : Math.cos(p.yon), b = this.b, y = this.yon(p.t), R_ = this.takim(1 - p.t).filter(o => o.kod !== KOD.dus); let en = null, iyi = -1e9;
    for (const m of this.takim(p.t)) {
      if (m === p || m.kod === KOD.dus || kime && m !== kime) continue; const mx = m.x - p.x, mz = m.z - p.z, md = Math.hypot(mx, mz); if (!kime && (md < 2.5 || uzun && md < 9)) continue; const aci = Math.acos(cl((mx * ax + mz * az) / md, -1, 1)), temel = -aci * (yon ? 2.2 : 1) - Math.abs(md - (uzun ? 24 : 11)) * (uzun ? .035 : .03) - (m.i ? 0 : 1.1) + (this.isaret?.m === m ? .22 : 0); if (temel < iyi) continue;
      for (const [yan, ileri, son] of uzun ? UZUN : YOL) {
        if (!son && md < 8) continue; let x = m.x, z = m.z, d = md, v = 0, t = 0; for (let k = 0; k < 3; k++) { d = Math.hypot(x - b.x, z - b.z); if (son) { v = hizSi(d, son); t = sureSi(d, v); } else t = Math.max(1.6, .75 + d / 17); const o = Math.min(t, 1.3) * .85; x = cl(m.x + m.vx * o + yan, -W / 2 + 1.2, W / 2 - 1.2); z = cl(m.z + m.vz * o + y * ileri, -L / 2 + 1.5, L / 2 - 1.5); }
        d = Math.hypot(x - b.x, z - b.z) || 1; const ux = (x - b.x) / d, uz_ = (z - b.z) / d, gec = Math.max(0, Math.hypot(m.x + m.vx * .2 - x, m.z + m.vz * .2 - z) / 6.8 - t); let pay = 9;
        for (const o of R_) for (let q = .03; q <= t + .25; q += .09) { if (!son && G / 2 * q * (t - q) > (q < .5 ? 1.75 : 2.15)) continue; const s = Math.min(d, son ? giden(v, q) : d * q / t), qx = b.x + ux * s, qz = b.z + uz_ * s, bac = cl((.55 - Math.hypot(o.x + o.vx * q * .6 - qx, o.z + o.vz * q * .6 - qz)) / .25, 0, 1); pay = Math.min(pay, TEPKI + Math.max(0, Math.hypot(o.x + o.vx * TEPKI - qx, o.z + o.vz * TEPKI - qz) - (o.i ? .8 : 1.6)) / 6.9 - q, .4 - 1.1 * bac); }
        const kotu = Math.max(0, .6 - pay * 1.5), q = temel - kotu * 1.5 - gec * 2 - Math.hypot(yan, ileri) * .04 - (son || uzun ? 0 : .25) - t * .05; if (q > iyi) { iyi = q; en = { m, x, z, v, t, hava: !son, risk: Math.min(1, kotu) }; }
      }
    } return en;
  }
  /* ekrandaki işaret: şu an basılsa pas kime gider; acik yol boş mu */
  isaretle(dt, uzun = false) { const p = this.aktif, s = this.faz === 'dur' ? this.d.al === p && this.d.hazir && this.d.tur !== 'penalti' : this.faz === 'oyun' && this.sahip === p; if (this.oto || !s) return this.isaret = null; if ((this.isaretT -= dt) > 0 && this.isaret && this.isaret.p === p && this.isaret.uzun === uzun) return this.isaret; this.isaretT = .08; const q = this.plan(p, uzun), a = this.isaret; return this.isaret = q && { p, m: q.m, uzun, acik: q.risk < (a?.m === q.m && a.acik ? .75 : .6) }; }
  /* pas yolunda rakip: 0 açık, 1 kapalı */
  kapali(p, m) { const dx = m.x - p.x, dz = m.z - p.z, d2 = dx * dx + dz * dz, d = Math.sqrt(d2); let k = 0; for (const o of this.takim(1 - p.t)) { const t = ((o.x - p.x) * dx + (o.z - p.z) * dz) / d2; if (t < .08 || t > 1.05) continue; const y = Math.hypot(p.x + dx * t - o.x, p.z + dz * t - o.z), e = 1 + d * t * .09; k = Math.max(k, cl((e + .7 - y) / 1.2, 0, 1)); } return k; }
  pas(p, uzun, m) {
    const i = this.girdi, n = Math.hypot(i.x, i.z), ben = this.insan(p), ax = ben && n > .25 ? i.x / n : Math.sin(p.yon), az = ben && n > .25 ? i.z / n : Math.cos(p.yon), I = this.isaret, P = ben && !m && p.kod !== KOD.tac ? (I && I.p === p && I.uzun === !!uzun && this.plan(p, uzun, I.m)) || this.plan(p, uzun) : null; if (P) return this.pasla(p, P); m = m || this.hedef(p, ax, az, uzun); const b = this.b, tac = p.kod === KOD.tac;
    if (!m) { this.vurus(p, ax * 14, 3, az * 14); return; }
    const z = this.z[p.t], hata = ben ? .35 : z.hata; let tx = m.x, tz = m.z, t = 0, d = 0, v = 0; for (let k = 0; k < 3; k++) { d = Math.hypot(tx - b.x, tz - b.z); if (uzun) t = .55 + d / 21; else { v = Math.min(23, 5.5 + .62 * d + d * .07); t = d / (v * .74); } const o = Math.min(t, 1.5) * (uzun ? .95 : .85); tx = cl(m.x + m.vx * o, -W / 2 + 1, W / 2 - 1); tz = cl(m.z + m.vz * o, -L / 2 + 1, L / 2 - 1); }
    tx += this.g() * d * .045 * hata; tz += this.g() * d * .045 * hata; const dx = tx - b.x, dz = tz - b.z; d = Math.hypot(dx, dz) || 1; if (tac) { t = .35 + d / 17; uzun = true; v = 0; }
    if (uzun) { const h = d / t * (1 + .05 * t); this.vurus(p, dx / d * h, G * t / 2 - (b.y - R) / t * .9, dz / d * h); } else this.vurus(p, dx / d * v, v > 15 ? .9 : .3, dz / d * v);
    this.taze = 0; this.alici = m; m.koru = 0; if (p.t === 0) this.sec(m); this.olay('vurus', { p, g: uzun ? .6 : .35 });
  }
  pasla(p, P) {
    const b = this.b, k = .012, dx = P.x + this.g() * P.t * k * 8 - b.x, dz = P.z + this.g() * P.t * k * 8 - b.z, d = Math.hypot(dx, dz) || 1; if (P.hava) { const h = d / P.t * (1 + .05 * P.t); this.vurus(p, dx / d * h, G * P.t / 2 - (b.y - R) / P.t * .9, dz / d * h); } else this.vurus(p, dx / d * P.v, .3, dz / d * P.v);
    this.taze = 0; this.alici = P.m; P.m.koru = 0; this.isaret = null; this.sec(P.m); this.olay('vurus', { p, g: P.hava ? .6 : .35 });
  }
  /* guc 0-1, nisan -1..1: kalenin neresine */
  sut(p, guc, nisan, kafa) {
    const b = this.b, y = this.yon(p.t), gz = y * L / 2, d = Math.hypot(b.x, gz - b.z), ben = this.insan(p), z = this.z[p.t], i = this.girdi;
    if (ben && !kafa && (d > 34 || Math.hypot(i.x, i.z) > .4 && i.z * y < -.45)) { const n = Math.hypot(i.x, i.z) || 1, h = 13 + guc * 10; this.vurus(p, (n > .25 ? i.x / n : Math.sin(p.yon)) * h, 4 + guc * 4, (n > .25 ? i.z / n : Math.cos(p.yon)) * h); this.olay('vurus', { p, g: .8 }); return; }
    const bas = this.o.some(o => o.t !== p.t && o.i && uz(o, p) < 1.7) ? .45 : 0, h = kafa ? 12.5 : 15.5 + guc * 12, sp = (.3 + d * .06 + bas) * (ben ? .85 : z.hata), asiri = Math.max(0, guc - .82);
    const tx = cl(nisan, -1, 1) * (KG - .4) + this.g() * sp, ty = Math.max(.15, .2 + guc ** 1.5 * 1.75 + asiri * 7 + this.g() * sp * .8), dx = tx - b.x, dz = gz - b.z, dd = Math.hypot(dx, dz), t = dd / (h * .955), e = kafa ? 0 : cl(-dx * .12 + (nisan > 0 ? -2.2 : 2.2) * Math.min(1, d / 14), -4, 4);
    this.vurus(p, dx / t - e * t * .5 * .85, (ty - b.y) / t + G * t / 2, dz / t * 1.02, e); this.ist[p.t].sut++; this.sutCanli = true; this.vuran = p; this.isabetSay = false; this.olay('sut', { p, g: guc });
  }

  /* ---- oyuncu seçimi ---- */
  sec(p) { if (this.oto || p === this.aktif) return; this.aktif = p; this.degT = 0; }
  enYakin(haric) { if (this.oto) return; let m = 1e9, en = this.aktif; for (const p of this.o.slice(1, 6)) { if (p === haric || p.kod === KOD.dus) continue; const h = this.varis(p), d = Math.hypot(h.x - p.x, h.z - p.z) + (p.z < this.b.z ? 2.5 : 0); if (d < m) { m = d; en = p; } } this.sec(en); }
  degis() { this.enYakin(this.aktif); }
  /* Pres (basılı tutulur): oyuncumuz topa koşar, en yakın arkadaşı öbür yandan sıkıştırır, kalanlar pas yollarına yaklaşır. Arkada boşluk kalır. */
  presVar() { return !this.oto && this.girdi.pres && this.faz === 'oyun' && !this.elde && !this.hucum(); }
  presBasla() { if (!this.presVar()) return; const a = this.aktif, u = p => { const h = this.varis(p); return Math.hypot(h.x - p.x, h.z - p.z) + h.t * 3 + (this.sahip && p.z < this.sahip.z - .5 ? 2 : 0); }; let en = a, m = a.kod === KOD.dus ? 1e9 : u(a) - 1.5; for (const p of this.o.slice(1, 6)) { if (p === a || p.kod === KOD.dus) continue; const d = u(p); if (d < m) { m = d; en = p; } } this.sec(en); }
  /* basan ikinci oyuncu */
  yardimci() { if (!this.presVar()) return null; const b = this.b; let en = null, m = 1e9; for (const p of this.o.slice(1, 6)) { if (p === this.aktif || p.kod === KOD.dus) continue; const d = uz(p, b) + (p.z < b.z ? 1.5 : 0) - (p === this.yard ? 1 : 0); if (d < m) { m = d; en = p; } } return this.yard = m < 16 ? en : null; }
  bas(tur, guc = 0) { /* oyuncunun düğmesi */
    if (this.faz === 'dur') { if (this.d.al === this.aktif) this.tampon = { tur, guc, t: 9 }; return; }
    if (this.faz !== 'oyun') return; const p = this.aktif;
    if (this.sahip === p) { if (!this.elde) this.ger(p, tur, guc, this.nisan()); else tur === 'sut' ? this.sut(p, guc, this.nisan()) : this.pas(p, tur === 'uzun'); }
    else if (this.sahip?.t === 0 || this.alici === p || !this.sahip && this.son?.t === 0) this.tampon = { tur, guc, t: .7 };
    else if (tur === 'sut') this.kay(p); else this.degis();
  }
  nisan() { const i = this.girdi; return Math.abs(i.x) > .18 ? cl(i.x * 1.35, -1, 1) : cl(-this.b.x / 9, -.75, .75); }
  hucum() { return this.faz === 'dur' ? this.d.tk === 0 : this.sahip ? this.sahip.t === 0 : (this.alici || this.son)?.t === 0; }
  kay(p) { if (p.kod || p.k > .3) return; const h = Math.hypot(p.vx, p.vz), i = this.girdi, n = Math.hypot(i.x, i.z); if (this.insan(p) && n > .3) p.yon = Math.atan2(i.x, i.z); p.kod = KOD.kay; p.kt = 0; p.vx = Math.sin(p.yon) * Math.max(8.6, h + 1.5); p.vz = Math.cos(p.yon) * Math.max(8.6, h + 1.5); p.deg = 0; this.olay('kay', { p }); }

  /* topun önümüzdeki yolu, saniyede 20 nokta */
  yol() { if (this.gelT > 0 && this.gel.length) return this.gel; const b = { ...this.b }; this.gel = []; for (let i = 0; i < 50; i++) { this.gel.push({ x: b.x, y: b.y, z: b.z }); topAdim(b, .025); topAdim(b, .025); } this.gelT = .1; return this.gel; }
  /* oyuncunun topa en erken yetişeceği yer */
  varis(p, hiz = 7) { if (this.sahip) { const s = this.sahip; return { x: s.x + s.vx * .25, z: s.z + s.vz * .25, t: 0 }; } const Y = this.yol(); for (let i = 0; i < Y.length; i++) { const q = Y[i]; if (q.y < 1.25 && Math.hypot(q.x - p.x, q.z - p.z) < hiz * i * .05 + .5) return { x: q.x, z: q.z, t: i * .05 }; } const q = Y[Y.length - 1]; return { x: q.x, z: q.z, t: 2.5 }; }

  /* ---- hareket ---- */
  git(p, x, z, hiz, dt) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < .08) return this.hareket(p, 0, 0, 0, dt); this.hareket(p, dx / d, dz / d, Math.min(hiz, d * 4.5), dt); }
  hareket(p, dx, dz, hiz, dt) {
    if (p.sers > 0) hiz *= .45; if (p.vur < .2) hiz *= p.vur < 0 ? .85 : .6; const iv = (this.sahip === p ? 21 : 27) * dt, ax = dx * hiz - p.vx, az = dz * hiz - p.vz, a = Math.hypot(ax, az), k = a > iv ? iv / a : 1; p.vx += ax * k; p.vz += az * k; p.x += p.vx * dt; p.z += p.vz * dt; const v = Math.hypot(p.vx, p.vz);
    const vk = p.vur < .28, h = vk ? p.yn : v > .7 ? Math.atan2(p.vx, p.vz) : Math.atan2(this.b.x - p.x, this.b.z - p.z); if (vk || v > .7 || this.sahip !== p) p.yon += cl(acFark(p.yon, h), -11 * dt, 11 * dt); p.faz += v * dt * 1.75; p.x = cl(p.x, -W / 2 - 1.5, W / 2 + 1.5); p.z = cl(p.z, -L / 2 - 1.2, L / 2 + 1.2);
  }
  insanOyna(p, dt) {
    const i = this.girdi, n = Math.min(1, Math.hypot(i.x, i.z)), b = this.b; if (this.elde && this.sahip === p) { p.vx = p.vz = 0; if (n > .3) p.yon += acFark(p.yon, Math.atan2(i.x, i.z)) * Math.min(1, dt * 10); if (this.tampon) { const q = this.tampon; this.tampon = null; this.pas(p, q.tur !== 'pas'); } return; }
    if (!this.sahip && this.alici === p) { const h = this.varis(p), dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 1, s = Math.min(1, d * 1.6), k = n > .3 ? .3 : 0; const vx = dx / d * s * (1 - k) + i.x * k, vz = dz / d * s * (1 - k) + i.z * k, m = Math.hypot(vx, vz) || 1; return this.hareket(p, vx / m, vz / m, Math.min(1, m) * 7.4, dt); }
    if (this.presVar()) { const s = this.sahip, h = this.varis(p), u = Math.hypot(b.x - p.x, b.z - p.z), k = cl(u / 8, .06, .45), arka = s ? cl(b.z - p.z + .5, 0, 1.4) : 0, hx = (s ? b.x + s.vx * k : h.x) - p.x, hz = (s ? b.z + s.vz * k + arka : h.z) - p.z, d = Math.hypot(hx, hz) || 1; /* çubuk açıkça ters yöne itilirse çubuk kazanır */ if (n < .4 || (i.x * hx + i.z * hz) / (n * d) > -.35) return this.hareket(p, hx / d, hz / d, Math.min(7.6, d * 6), dt); }
    if (n < .2) { if (this.sahip === p) return this.hareket(p, 0, 0, 0, dt); return topsuz(this, p, dt); }
    this.hareket(p, i.x / n, i.z / n, (n > .82 ? 7.5 : 2.6 + n * 4) * (this.sahip === p ? .93 : 1), dt);
  }

  /* ---- topa sahip olma ---- */
  al(p) { const eski = this.son; this.sahip = p; p.koru = .45; this.alici = null; this.elde = false; this.sutCanli = false; if (eski && eski.t !== p.t) this.olay('kap', { p }); this.son = p; p.hh = 0; if (p.t === 0 && !this.oto) { this.sec(p); const q = this.tampon; if (q && p.i) { this.tampon = null; /* gelişine */ this.ger(p, q.tur, q.guc, this.nisan(), null, .05); } } else if (!this.oto && p.t === 1) { this.tampon = null; if (uz(this.aktif, p) > 7) this.enYakin(); } }
  tut(p) { this.al(p); if (this.sahip !== p) return; this.elde = true; p.kod = p.kod === KOD.dal ? KOD.dal : KOD.el; p.bekle = 0; }
  indirir(p) { return p === this.alici && p.t === 0 && !this.oto && !this.tampon; }
  sahipsiz() {
    const b = this.b; let en = null, m = 1e9; for (const p of this.o) { if (p.k > 0 || p.kod && p.kod !== KOD.kafa || !p.i && this.sutCanli && this.vuran.t !== p.t) continue; const d = Math.hypot(b.x - p.x, b.z - p.z) - (p === this.alici ? .15 : 0); if (this.taze < TEPKI && this.son && p.t !== this.son.t && d > .34 || this.taze < .5 && b.y > 1.9 && p.t !== this.son?.t) continue;
      /* havadan gelen pası oyuncumuz kafayla sektirmez: boştaysa inmesini bekler, sıkışıksa göğsüyle indirir */ if (this.indirir(p) && b.y > 1.5 && (b.vy > 0 || !this.takim(1).some(o => uz(o, p) < 1))) continue; if (d < (b.y < 1.15 ? .8 : .75) && b.y < 2.3 && d < m) { m = d; en = p; } }
    if (!en) return; const p = en, h = Math.hypot(b.vx - p.vx, b.vz - p.vz); if (!p.i && Math.abs(p.x) < CX && Math.abs(p.z - -this.yon(p.t) * L / 2) < CZ) return this.tut(p);
    if (b.y > 1.15 && !(this.indirir(p) && b.y < 1.5)) { p.kod = KOD.kafa; p.kt = 0; const y = this.yon(p.t), g = Math.hypot(b.x, y * L / 2 - b.z), q = this.insan(p) && this.tampon; if (g < 11 && (q ? q.tur === 'sut' : p.t || this.oto || g < 8)) { this.tampon = null; this.sut(p, .1 + this.r() * .3, this.insan(p) ? this.nisan() : this.r() < .5 ? -.7 : .7, true); } else { const m = p.t === 0 && !this.oto ? this.takim(0).filter(o => o !== p && o.i && o.kod !== KOD.dus && uz(o, p) > 3 && uz(o, p) < 16).map(o => [o, this.kapali(p, o) * 6 + uz(o, p) * .25 - (o.z - p.z) * y * .08]).sort((a, c) => a[1] - c[1])[0]?.[0] ?? null : this.hedef(p, 0, y, false), dx = m ? m.x - b.x : 0, dz = m ? m.z - b.z : y, d = Math.hypot(dx, dz) || 1, v = Math.min(11, 5 + d * .4); this.vurus(p, dx / d * v, 1.5, dz / d * v); this.alici = m; if (p.t === 0 && m) this.sec(m); this.olay('vurus', { p, g: .3 }); } return; }
    if (h > 17 && p !== this.alici) { b.vx = b.vx * -.18 + this.g() * 4; b.vz = b.vz * -.18 + this.g() * 3; b.vy = 1 + this.r() * 3; b.e = 0; p.k = .3; this.son = p; this.sutCanli = false; this.gelT = 0; this.olay('vurus', { p, g: .5 }); return; }
    this.al(p);
  }
  kapma(dt) {
    const s = this.sahip, b = this.b; if (!s || this.elde || s.koru > 0) return;
    const pres = this.presVar(); for (const o of this.takim(1 - s.t)) { if (o.k > 0 || o.kod || !o.i && Math.abs(o.z) < L / 2 - CZ) continue; const d = Math.hypot(b.x - o.x, b.z - o.z); if (d > 1.15) continue; const on = (Math.sin(s.yon) * (o.x - s.x) + Math.cos(s.yon) * (o.z - s.z)) / (uz(o, s) || 1), hiz = (on > .4 ? 3.4 : on > -.2 ? 1.7 : .5) * this.z[o.t].kap * (this.insan(o) ? 1.35 : 1) * (pres && !o.t ? 1.12 : 1) * (o.i ? 1 : 2.5); if (this.r() < hiz * dt) { s.k = .6; s.sers = .5; this.son = o; if (!o.i) return this.tut(o); if (this.r() < .55) return this.al(o); this.birak(); this.sahip = null; const a = o.yon + this.g() * .8; b.vx = Math.sin(a) * 5; b.vz = Math.cos(a) * 5; b.vy = .8; b.e = 0; this.gelT = 0; this.olay('vurus', { p: o, g: .25 }); return; } }
  }
  kayma(p, dt) {
    const b = this.b, y = Math.max(0, 1 - dt * 2.6), ux = Math.sin(p.yon), uz_ = Math.cos(p.yon); p.vx *= y; p.vz *= y; p.x += p.vx * dt; p.z += p.vz * dt; if (p.kt > .95) { p.kod = 0; p.k = Math.max(p.k, .1); return; } if (p.kt > .5 || this.faz !== 'oyun' || this.elde) return;
    if (!p.deg && b.y < .8 && Math.hypot(b.x - p.x - ux * .6, b.z - p.z - uz_ * .6) < .95) { const s = this.sahip; p.deg = 1; if (s && s.t !== p.t) { s.k = .8; s.kod = KOD.dus; s.kt = 0; } this.sahip = null; this.alici = null; this.son = p; b.vx = ux * 6.5 + this.g() * 2.5; b.vz = uz_ * 6.5 + this.g() * 2.5; b.vy = 1.5; b.e = 0; this.gelT = 0; this.olay('kapti', { p }); return; }
    if (!p.deg) for (const o of this.takim(1 - p.t)) if (!o.kod && Math.hypot(o.x - p.x - ux * .3, o.z - p.z - uz_ * .3) < .62) { p.deg = 1; o.kod = KOD.dus; o.kt = 0; if (this.sahip === o || uz(o, b) < 2.5) { this.ist[p.t].faul++; const k = -this.yon(p.t) * L / 2, ic = Math.abs(o.x) < CX && Math.abs(k - o.z) < CZ; this.olay('faul', { p, o, pen: ic }); if (ic) this.dur('penalti', o.t, 0, k - Math.sign(k) * PEN); else this.dur('serbest', o.t, cl(o.x, -W / 2 + .5, W / 2 - .5), cl(o.z, -L / 2 + 1, L / 2 - 1)); } return; }
  }
  /* oyuncular birbirinin içinden geçmez */
  ayir() { const O = this.o, al = this.faz === 'dur' ? this.d.al : null; /* duran topu kullanacak olan itilmez, yol verilir */ for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) { const a = O[i], c = O[j]; if (a.kod === 2 || c.kod === 2) continue; const dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz); if (d < .72 && d > .001) { const k = (.72 - d) / d, u = a === al ? 0 : c === al ? 1 : .5; a.x -= dx * k * u; a.z -= dz * k * u; c.x += dx * k * (1 - u); c.z += dz * k * (1 - u); } } }

  /* ---- direk, gol, çizgi ---- */
  cizgi(oz) {
    const b = this.b, s = Math.sign(b.z), gz = s * L / 2;
    for (const y of [-1, 1]) { const dx = b.x - y * KG, dz = b.z - gz, d = Math.hypot(dx, dz); if (d < R + .08 && b.y < KY + .1 && d > 0) { const n = (b.vx * dx + b.vz * dz) / d; if (n < 0) { b.vx -= 1.6 * n * dx / d; b.vz -= 1.6 * n * dz / d; b.x = y * KG + dx / d * (R + .09); b.z = gz + dz / d * (R + .09); b.e = 0; this.gelT = 0; this.olay('direk', { h: -n }); } } }
    { const dy = b.y - KY, dz = b.z - gz, d = Math.hypot(dy, dz); if (Math.abs(b.x) < KG && d < R + .08 && d > 0) { const n = (b.vy * dy + b.vz * dz) / d; if (n < 0) { b.vy -= 1.6 * n * dy / d; b.vz -= 1.6 * n * dz / d; b.y = KY + dy / d * (R + .09); b.z = gz + dz / d * (R + .09); this.gelT = 0; this.olay('direk', { h: -n }); } } }
    if (Math.abs(b.z) > L / 2 + R) { const t = s > 0 ? 1 : 0; /* o kaleye hücum eden */ if (Math.abs(b.x) < KG && b.y < KY && Math.abs(oz) <= L / 2 + R + .3) return this.gol(t); const sv = this.son?.t; if (sv === t) this.dur('aut', 1 - t, cl(b.x, -1, 1) * 3 || 2, gz - s * 4.5); else this.dur('korner', t, Math.sign(b.x || 1) * (W / 2 - .3), gz - s * .3); this.olay('auta', { yakin: Math.abs(b.x) < KG + 2 && b.y < 4 }); return; }
    if (Math.abs(b.x) > W / 2 + R) this.dur('tac', 1 - (this.son?.t ?? 0), Math.sign(b.x) * (W / 2 + .1), cl(b.z, -L / 2 + 1, L / 2 - 1));
  }
  gol(t) { const v = this.vuran && this.vuran.t === t && (this.sutCanli || this.son.t !== t) ? this.vuran : this.son, kk = v.t !== t; if (!this.isabetSay && !kk && this.ist[t].sut) { this.ist[t].isabet++; } this.isabetSay = true; this.skor[t]++; const g = { t, p: v, kk, dk: Math.max(1, Math.ceil(this.dk())) }; this.goller.push(g); this.faz = 'gol'; this.golT = 0; this.golcu = kk ? this.takim(t).slice(1).sort((a, c) => uz(a, this.b) - uz(c, this.b))[0] : v; this.sahip = null; this.alici = null; this.olay('gol', g); }
  file(dt) { const b = this.b, s = Math.sign(b.z), dz = Math.abs(b.z) - L / 2; if (dz > 0 && dz < 3) { if (dz > 1.5) { b.z = s * (L / 2 + 1.5); b.vz *= -.12; b.vx *= .3; } if (Math.abs(b.x) > KG - R) { b.x = Math.sign(b.x) * (KG - R); b.vx *= -.15; } if (b.y > KY - .1 - dz * .35) { b.y = KY - .1 - dz * .35; b.vy = Math.min(b.vy, 0); } } }

  adim(dt = DT) {
    const b = this.b; b.sek = 0; this.degT += dt; this.gelT -= dt; this.taze += dt; if (this.tampon && (this.tampon.t -= dt) < 0) this.tampon = null;
    for (const p of this.o) { p.k -= dt; p.koru -= dt; p.sers -= dt; p.vur += dt; p.kt += dt; if (p.kur) this.gerili(p); if (p.kod === KOD.dus && p.kt > 1.15 || p.kod === KOD.kafa && p.kt > .55) { p.kod = 0; p.kt = 0; } }
    if (this.faz === 'bitti' || this.faz === 'devre') { for (const p of this.o) this.hareket(p, 0, 0, 0, dt); return; }
    if (this.faz === 'gol') { this.golT += dt; topAdim(b, dt); this.file(dt); const g = this.golcu, y = this.yon(g.t); for (const p of this.o) { if (p.kod === KOD.dal || p.kod === KOD.kay || p.kod === KOD.dus) { p.vx *= .95; p.vz *= .95; p.x += p.vx * dt; p.z += p.vz * dt; if (p.kod === KOD.dal && p.kt > 1.4) p.kod = 0; continue; } if (p === g) { p.kod = KOD.sevin; this.git(p, Math.sign(p.x || 1) * (W / 2 - 4), y * (L / 2 - 5), 6.5, dt); } else if (p.t === g.t && p.i) { if (uz(p, g) < 4) p.kod = KOD.sevin; this.git(p, g.x + (p.i - 3) * .9, g.z - y * 1.4, 7, dt); } else this.git(p, p.x, p.z + this.yon(p.t) * -.5, 1.2, dt); } this.ayir(); if (this.oto && this.golT > 3) this.golSonu(); return; }
    /* süre: devam eden akın biter, sonra düdük */
    this.t += dt; if (this.t >= this.sure && (this.faz === 'dur' && this.d.tur !== 'penalti' || this.t > this.sure + 7 || !this.sutCanli && Math.abs(b.z) < L / 2 - 17)) { this.faz = this.devre === 1 ? 'devre' : 'bitti'; this.birak(); this.olay(this.faz); if (this.oto && this.faz === 'devre') this.ikinci(); return; }
    if (this.sahip) this.ist[this.sahip.t].top += dt;
    if (this.faz === 'dur') this.duranTop(dt);
    if (this.girdi.pres && !this.presOn) this.presBasla(); this.presOn = this.girdi.pres;
    if (!this.oto && this.faz === 'oyun' && this.degT > 1.1 && this.sahip?.t !== 0 && this.alici?.t !== 0) { const h = this.varis(this.aktif); if (this.aktif.kod === KOD.dus || Math.hypot(h.x - this.aktif.x, h.z - this.aktif.z) > 9) this.enYakin(); }
    for (const p of this.o) {
      if (this.faz === 'dur' && p === this.d.al) continue; if (p.kod === KOD.kay) { this.kayma(p, dt); if (this.faz === 'dur') continue; continue; } if (p.kod === KOD.dus) { p.vx *= .9; p.vz *= .9; p.x += p.vx * dt; p.z += p.vz * dt; continue; }
      if (!p.i) { kaleci(this, p, dt); continue; } if (this.insan(p) && this.faz === 'oyun') { this.insanOyna(p, dt); continue; } if (this.sahip === p) toplu(this, p, dt); else topsuz(this, p, dt);
    }
    if (this.faz !== 'oyun') { this.ayir(); return; }
    this.ayir(); const s = this.sahip, oz = b.z;
    if (s) { if (this.elde) { const k = s.kod === KOD.dal ? .7 : .42; b.x = s.x + Math.sin(s.yon) * k; b.z = s.z + Math.cos(s.yon) * k; b.y = s.kod === KOD.dal ? .4 : 1.15; b.vx = b.vy = b.vz = 0; } else { const v = Math.hypot(s.vx, s.vz), u = s.kur ? .5 : .5 + v * .035 + Math.sin(s.faz * 1) * .07 * Math.min(1, v / 4), tx = s.x + Math.sin(s.yon) * u, tz = s.z + Math.cos(s.yon) * u, k = Math.min(1, dt * 16), ox = b.x, oz_ = b.z; b.x += (tx - b.x) * k + s.vx * dt * (1 - k); b.z += (tz - b.z) * k + s.vz * dt * (1 - k); b.vx = (b.x - ox) / dt; b.vz = (b.z - oz_) / dt; b.y += (R - b.y) * k; b.vy = 0; b.e = 0; } this.kapma(dt); }
    else { topAdim(b, dt); if (b.sek > 2) this.olay('sek', { h: b.sek }); this.sahipsiz(); }
    if (this.faz === 'oyun' && !this.elde) this.cizgi(oz);
  }
  golSonu() { for (const p of this.o) p.kod = 0; this.santra(1 - this.goller.at(-1).t); }
  ikinci() { this.devre = 2; this.t = 0; this.ilk ??= 0; this.santra(this.goller.length % 2 ? 0 : 1); }
  /* çizim için: top xyz, sonra her oyuncu ALAN sayı */
  yaz(k = new Float32Array(BOY)) { const b = this.b; k[0] = b.x; k[1] = b.y; k[2] = b.z; let i = 3; for (const p of this.o) { k[i] = p.x; k[i + 1] = p.z; k[i + 2] = p.yon; k[i + 3] = p.kod; k[i + 4] = p.kt; k[i + 5] = p.faz; k[i + 6] = Math.hypot(p.vx, p.vz); k[i + 7] = p.vur; k[i + 8] = p.ek; k[i + 9] = p.vx; k[i + 10] = p.vz; k[i + 11] = p.yn; i += ALAN; } return k; }
}
