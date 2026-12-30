/* İki kişilik oyun: açık olanlar listesi, davet, düello, yarış ve birlikte uçuş.
   Her telefon yalnız kendi uçağını hesaplar. Karşının uçağı (Es) gelen paketlerin arasından çizilir, bu yüzden biraz geçmişte görünür.
   Kim karar verir: mermi isabetine atan (ne görüyorsa onu vurur), füzeden kaçışa ve cana hedef olan, yarış süresine herkes kendisi.
   ana.js kancaları: g.kur, g.bekle (başlamadan önce sayar), g.adim, g.kaza, g.hud, g.fuzeAtildi, g.temizle. */
import * as T from '../lib/three.module.min.js';
import { yukseklik, pistDunya } from './dunya.js?v=11';
import { FILO } from './filo.js?v=11';
import { GOREV as TEMEL, kapili, yonu, sure, PY } from './gorev.js?v=11';
import { SAAT, HAVA, MEV, DN, tamEkran } from './menu.js?v=11';
import { Santral, Hat } from './ag.js?v=11';
import { cokTank, tankOlay, rakipHazirla, CAN as TANK_CAN } from './tatbikat.js?v=11';
const $ = s => document.querySelector(s), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a, b) => x < a ? a : x > b ? b : x, simdi = () => performance.now(), Y = (x, k = 100) => Math.round(x * k) / k;
const CAN = 12, FUZE_HASAR = 8, KAC = 3 /* kaç düşüren kazanır */, EN_UZUN = 360, DAVET = 25;
export const KIP = {
  duello: { ad: 'Düello', soru: 'seni düelloya çağırıyor', kisa: 'Üç kez düşüren kazanır.' },
  tank: { ad: 'Tank düellosu', soru: 'seni tank düellosuna çağırıyor', kisa: 'Erciyes’in eteğinde iki tank. Üç kez vuran kazanır.' },
  erciyes: { ad: 'Erciyes yarışı', soru: 'seni Erciyes yarışına çağırıyor', kisa: 'Zirvenin çevresinde 12 kapı. İkiniz de senin seçtiğin uçakla uçarsınız.', yaris: 1 },
  yahyali: { ad: 'Kapuzbaşı yarışı', soru: 'seni Kapuzbaşı yarışına çağırıyor', kisa: 'Yahyalı’dan şelalelere 12 kapı. İkiniz de senin seçtiğin uçakla uçarsınız.', yaris: 1 },
  gezi: { ad: 'Birlikte uç', soru: 'seni birlikte uçmaya çağırıyor', kisa: 'Yarış yok, silah yok. Serbest uçuştaki başlangıç yerinden kalkarsınız.' }
};
const avci = u => FILO[u]?.avci ? u : 'jet', arac = (mod, u) => mod === 'tank' ? 'tank' : FILO[u]?.kara || !FILO[u] ? 'jet' : u;

/* ---- karşının uçağı. Paket: [t, x y z, q(4), v(3), kumanda x y r, gaz, bayrak, can, düşme, kapı, tur] ---- */
const HAZIR = 1, ATES = 2, OLU = 4, DURDU = 8, AB = 16, TAKIM = 32, FLAP = 64, BOY = 20;
const MODEL = {};
class Es {
  constructor(X, ad, ucak) { this.es = 1; this.X = X; this.ad = ad; this.ucak = ucak; this.r = 9; this.p = V(); this.o = V(); this.v = V(); this.q = new T.Quaternion; this.oq = new T.Quaternion; this.hata = V(); this.B = []; this.bayrak = 0; this.can = CAN; this.olum = this.kapi = 0; this.gec = 120; this.ara = 60; this.oyn = 0; this.k = { x: 0, y: 0, r: 0, gaz: .7 }; this.don = 0; this.gg = 0; this.s = { p: V(), v: V(), q: new T.Quaternion };
    /* ikinci bir uçak: aynı tür olsa da ayrı kurulur, hareketli parçaları kendine ait. Şimşek mavi kuyruklu gelir. Uzak ve yakın geçişte çizilir. */
    const m = this.m = MODEL[ucak] ||= (() => { const m = FILO[ucak].kur(ucak === 'jet' ? { vurgu: '#1f6fd0' } : ucak === 'tank' ? 'kum' : undefined); if (ucak === 'tank') return rakipHazirla(m); m.traverse(o => { o.layers.mask = 6; if (o.isMesh) o.castShadow = false; }); return m; })(); m.visible = false; X.C.sahne.add(m); m.isik.uniforms.uP.value = X.C.dpr * X.C.olcek; }
  get olu() { return !!(this.bayrak & OLU); }
  al(d) { const t = simdi(), s = this.B.at(-1), g = t - d[0]; if (s && d[0] <= s[0]) return; if (this.of === undefined) this.of = g; else { this.of = Math.min(g, this.of + (t - this.sonT) * .002); this.ara += (cl(t - this.sonT, 10, 900) - this.ara) * .08; this.tit = (this.tit || 0) + (g - this.of - (this.tit || 0)) * .08; this.gec = cl(this.ara * 1.15 + this.tit * 1.5 + 10, 50, 1000); } this.sonT = t;
    if (s && Math.hypot(d[1] - s[1], d[2] - s[2], d[3] - s[3]) > 150 + Math.hypot(...d.slice(8, 11)) * (d[0] - s[0]) / 400) { this.B.length = 0; this.atla = 1; } this.B.push(d); if (this.B.length > 40) this.B.shift(); const e = this.olu; this.bayrak = d[15]; this.can = d[16]; this.olum = d[17]; this.kapi = d[18]; if (this.olu && !e) this.dustu = 1; }
  /* z anındaki yer: iki paketin arasında eğri, sonrasında son hızla devam */
  yer(z) { const B = this.B, S = this.s; let i = B.length - 1; while (i > 0 && B[i][0] > z) i--; const a = B[i], b = B[i + 1];
    if (b && z >= a[0]) { const l = (b[0] - a[0]) / 1000, t = cl((z - a[0]) / 1000 / l, 0, 1), t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = (t3 - 2 * t2 + t) * l, h2 = 3 * t2 - 2 * t3, h3 = (t3 - t2) * l; S.p.set(...[1, 2, 3].map(k => a[k] * h0 + a[k + 7] * h1 + b[k] * h2 + b[k + 7] * h3)); S.v.set(...[8, 9, 10].map(k => a[k] + (b[k] - a[k]) * t)); S.q.set(...a.slice(4, 8)).slerp(Q1.set(...b.slice(4, 8)), t); this.d = a; }
    else { const t = cl((z - a[0]) / 1000, 0, 1.2), e = B[i - 1], iv = [0, 0, 0]; if (e && a[0] - e[0] > 20) for (let k = 0; k < 3; k++) iv[k] = cl((a[k + 8] - e[k + 8]) / (a[0] - e[0]) * 1000, -80, 80); const u = Math.min(t, .5); S.p.set(...[0, 1, 2].map(k => a[k + 1] + a[k + 8] * t + iv[k] * u * u / 2)); S.v.set(a[8], a[9], a[10]); S.q.set(...a.slice(4, 8)); this.d = a; } S.q.normalize(); return S; }
  tik(dt) { if (!this.B.length) return; this.o.copy(this.p); this.oq.copy(this.q); const h = simdi() - this.of - this.gec, e = h - (this.z ?? h); this.z = this.z === undefined || Math.abs(e) > 400 ? h : this.z + dt * 1000 + (e - dt * 1000) * Math.min(1, dt * 3); const S = this.yer(this.z);
    /* geç gelen paket yeri düzeltirse sıçramaz, fark yarım saniyede erir */ if (this.atla || !this.geldi) { this.hata.set(0, 0, 0); this.p.copy(S.p); this.o.copy(S.p); this.oq.copy(S.q); this.atla = 0; this.geldi = 1; } else { H1.copy(this.p).addScaledVector(this.v, dt).sub(S.p); if (H2.copy(H1).sub(this.hata).length() > 1.2) this.hata.copy(H1.length() < 400 ? H1 : H1.set(0, 0, 0)); else this.hata.multiplyScalar(Math.exp(-dt * 5)); /* erime sıçrama sayılmasın: yoksa büyük fark hiç kapanmaz */ this.p.copy(S.p).add(this.hata); } this.v.copy(S.v); this.q.copy(S.q);
    const d = this.d, k = this.k, f = Math.min(1, dt * 10); k.x += (d[11] - k.x) * f; k.y += (d[12] - k.y) * f; k.r += (d[13] - k.r) * f; k.gaz += (d[14] - k.gaz) * f; this.don -= this.v.length() * dt;
    if (d[15] & ATES && !this.olu) { this.gg -= dt; while (this.gg <= 0) { this.gg += 1 / 22; this.X.mermi.at(H1.set(Math.random() < .5 ? -.5 : .5, .1, -5.5).applyQuaternion(this.q).add(this.p), H2.set(0, 0, -980).applyQuaternion(this.q).add(this.v), 1); } } else this.gg = 0; }
  /* kare başına bir kez */
  ciz(t, a) { const m = this.m, b = this.bayrak; m.visible = !!this.geldi && !this.olu && !this.X.O.seyir; if (!m.visible) return; m.quaternion.slerpQuaternions(this.oq, this.q, a); const dt = cl(t - (this.st || t), 0, .1); this.st = t; this.X.oynat(m, { ...this.k, flap: b & FLAP ? .5 : 0, takim: b & TAKIM ? 1 : 0, tekerDon: b & TAKIM ? this.don : 0, ab: b & AB ? 1 : 0, fren: 0, dev: this.ucak === 'heli' ? 1 : this.k.gaz, dt, yay: null }, t); }
}
/* karşının tankı: paketteki kumanda yerleri kule ve namlu açısıdır. Kule gövdeyle aynı ana göre çizilir, yoksa gövde dönerken titrer */
const sar = a => a - 6.2831853 * Math.round(a / 6.2831853);
class EsTank extends Es {
  constructor(...a) { super(...a); this.kY = this.kP = this.oY = this.oP = this.tep = this.vt = this.sap_ = 0; this.yol = [0, 0]; this.gr = { kY: 0, kP: 0, tep: 0, yol: this.yol, yay: new Float32Array(12) }; }
  tik(dt) { super.tik(dt); if (!this.geldi) return; const B = this.B; let i = B.length - 1; while (i > 0 && B[i][0] > this.z) i--; const a = B[i], b = B[i + 1] || a, t = b === a ? 0 : cl((this.z - a[0]) / (b[0] - a[0]), 0, 1); this.oY = this.kY; this.oP = this.kP; this.kY = sar(a[11] + sar(b[11] - a[11]) * t); this.kP = a[12] + (b[12] - a[12]) * t; this.tep = Math.max(0, this.tep - dt * 1.9);
    /* paletler: ileri hız ve dönüşten */ H1.set(0, 0, -1).applyQuaternion(this.q); H2.set(0, 0, -1).applyQuaternion(this.oq); this.vt = this.v.dot(H1); const w = sar(Math.atan2(H1.x, -H1.z) - Math.atan2(H2.x, -H2.z)); if (this.olu) return; this.yol[0] += this.vt * dt + w * 1.42; this.yol[1] += this.vt * dt - w * 1.42; }
  ciz(t, a) { const m = this.m; m.visible = !!this.geldi && !this.X.O.seyir; if (!m.visible) return; m.position.lerpVectors(this.o, this.p, a); m.quaternion.slerpQuaternions(this.oq, this.q, a); const g = this.gr; g.kY = this.oY + sar(this.kY - this.oY) * a; g.kP = this.oP + (this.kP - this.oP) * a; g.tep = this.tep; m.oynat({ tank: g }, t); }
}
const Q1 = new T.Quaternion, H1 = V(), H2 = V();

let X, K, S, M = null, kart = null, panelAcik = false; const davet = new Map /* kime -> {n, mod, z} */, red = new Map, not = new Map;

/* ---- eşleşme ---- */
function esle(o) {
  for (const [k] of davet) if (k !== o.kim) iptal(k); davet.clear(); kartKapa(); panel(false); tamEkran();
  const m = M = { ...o, tur: 0, rov: 0, rRov: 0 }; m.ucak = arac(m.mod, m.ucak); m.rUcak = arac(m.mod, m.rUcak); m.es = new (m.mod === 'tank' ? EsTank : Es)(X, m.ad, m.rUcak);
  m.hat = new Hat({ santral: S, kim: m.kim, oda: m.n, kurucu: m.kurucu, sabir: 12000, yalnizSantral: window.SANTRAL, durum: () => durum(m), al: d => { if (d.length === BOY && d.every(Number.isFinite) && d[19] === m.tur) { m.es.al(d); m.rHazir = d[15] & HAZIR; } }, olay: (t, v) => olay(m, t, v), koptu: () => gitti(m, 'Bağlantı koptu') });
  if (m.kurucu) S.acele(); else S.acele(12); yeniTur(m);
}
function yeniTur(m) { m.tur++; m.rov = m.rRov = 0; m.basladi = m.rHazir = 0; m.geri = 3.2; m.can = m.mod === 'tank' ? TANK_CAN : CAN; m.olum = m.ek = m.vur = m.dog = m.koruma = m.flas = m.isb = 0; m.bitis = m.rBitis = m.karar = undefined; m.gelen = []; const e = m.es; Object.assign(e, { B: [], geldi: 0, bayrak: 0, can: CAN, olum: 0, kapi: 0, dustu: 0, z: undefined }); e.m.visible = false; X.uc({ g: gorev(m), sec: { ...K.sec, ...m.sec, ucak: m.ucak } }); }
/* giden paketin durum bölümü */
function durum(m) { const O = X.O, U = O?.U, t = simdi(), d = X.durum, ucuyor = d === 'uc' && m.basladi && !U?.bitti; if (d === 'ara' && m.basladi && m.dt) m.ek += (t - m.dt) / 1000; m.dt = t; if (!U || O.g?.m !== m) return Array(BOY).fill(0); const { p, q } = U, tank = !!U.t.tank, k = tank ? { x: Y(U.kY, 1e4), y: Y(U.kP, 1e4), r: 0, gaz: U.dev, ab: 0, takim: 0, flap: 0 } : U.k, v = ucuyor ? U.v : H0;
  return [Y(t, 1), Y(p.x), Y(p.y), Y(p.z), Y(q.x, 1e4), Y(q.y, 1e4), Y(q.z, 1e4), Y(q.w, 1e4), Y(v.x), Y(v.y), Y(v.z), tank ? k.x : Y(k.x), tank ? k.y : Y(k.y), Y(k.r), Y(k.gaz), HAZIR | (ucuyor && X.kum.ates && O.silah && !tank ? ATES : 0) | (U.bitti ? OLU : 0) | (d === 'ara' ? DURDU : 0) | (k.ab > .3 ? AB : 0) | (k.takim > .5 ? TAKIM : 0) | (k.flap > .2 ? FLAP : 0), Math.max(0, m.can), m.olum, O.i || 0, m.tur]; }
const H0 = V();
function olay(m, t, v) {
  if (m !== M) return; const O = X.O;
  if (m.mod === 'tank' && 'v fa fs b ta ti'.split(' ').includes(t)) { if (t[0] === 't') O.g?.gelen?.(O, t, v); return; }
  if (t === 'v') hasar(m, cl(+v || 0, 0, 6));
  else if (t === 'fa') { if (m.mod === 'duello' && O.g?.m === m && !O.U.bitti && m.es.geldi) { const f = X.fuzeYarat(X.G.fuze[0], m.es.p, m.es.q, m.es.v, m.ben, 9); m.gelen.push(f); } else m.hat.gonder('fs', 0); }
  else if (t === 'fs') { O.yaz(v ? 'Füze isabet etti.' : 'Füzeden kaçtı.', 1.8); if (v) m.isb = .35; }
  else if (t === 'b') { m.rBitis = +v; m.kal = 30; }
  else if (t === 'z' && Array.isArray(v)) duelloSon(m, v[1], v[0]);
  else if (t === 'r') { m.rRov = 1; if (m.rov) yeniTur(m); else kartAc(`${m.ad} rövanş istiyor`, [['Kabul', () => rovans(), 1], ['Olmaz', () => X.menu()]]); }
  else if (t === 'c') gitti(m, `${m.ad} ayrıldı`);
}
/* karşı taraf artık yok */
function gitti(m, ne) { if (m !== M) return; m.hat.kapat(); M = null; m.yok = 1; m.es.m.visible = false; kartKapa(); S.simdi(); const O = X.O; if (O.g?.m === m) { O.esler = []; O.dusman = []; for (const f of m.gelen) f.t = 99; if (X.durum === 'son') { sonDugme(ne); } else if (!m.basladi) { X.menu(); kartAc(ne, [['Tamam', () => { }, 1]], 6); } else if (m.mod === 'gezi') O.yaz(`${ne}. Sen uçmaya devam edebilirsin.`, 5); else if (!O.son) O.bitir(true, ne, 'Oyun yarıda kaldı.', []); } }
/* ben ayrılıyorum: ana.js menüye dönerken ya da başka uçuş açarken çağırır */
export function ayril() { const m = M; if (!m) return; M = null; m.yok = 1; m.hat.gonder('c'); m.hat.kapat(); m.es.m.visible = false; kartKapa(); S.simdi(); }
export function rovans() { const m = M; if (!m) return; kartKapa(); if (m.rov) return; m.rov = 1; m.hat.gonder('r'); if (m.rRov) yeniTur(m); else { const b = $('#tkr'); b.textContent = `${m.ad} bekleniyor`; b.disabled = true; } }
function sonDugme(ne) { const b = $('#tkr'); b.disabled = !!ne; b.textContent = ne || 'Rövanş'; }
export const sonuc = () => sonDugme(M ? '' : 'Rakip yok');

/* ---- oyun kuralları ---- */
function hasar(m, n) { const O = X.O; if (O.g?.m !== m || O.U.bitti || O.son || m.koruma > 0 || !m.basladi) return; m.can -= n; m.flas = .4; X.ses.patla(n > 2 ? .5 : .16); if (m.can <= 0) O.U.kaza(`${m.ad} seni düşürdü.`); }
function duelloSon(m, ben, o) { const O = X.O; if (O.son || O.g?.m !== m) return; const L = [[m.mod === 'tank' ? 'Senin vurduğun' : 'Senin düşürdüğün', o], [m.ad, ben]]; if (ben === o) O.bitir(true, 'Berabere', '', L); else O.bitir(ben < o, ben < o ? 'Kazandın' : 'Kaybettin', '', L); }
function dog(O, m) { /* düşenin yeniden havaya çıkması */ const U = O.U, jet = U.sinif === 'jet'; let x, y, z, yon, h = jet ? 190 : 105;
  if (m.mod === 'duello') { const e = m.es.geldi ? m.es.p : U.p, a = Math.random() * 6.283; x = cl(e.x + Math.sin(a) * 4000, -5e4, 5e4); z = e.z - Math.cos(a) * 4000; y = cl(e.y + 250, yukseklik(x, z) + 900, 7000); yon = yonu({ x, z }, e); }
  else if (KIP[m.mod].yaris) { const L = O.kapi.L; if (O.i) { const a = L[O.i - 1].position, b = L[Math.min(O.i, L.length - 1)].position; ({ x, y, z } = a); yon = yonu(a, b); } else ({ x, y, z, yon, h } = m.bas); }
  else { x = U.p.x; z = U.p.z; y = Math.max(U.p.y, yukseklik(x, z) + 700); yon = U.aci().yon; }
  U.koy(x, y, z, yon, h); O.ucusta(); O.indi = 0; O.pe = null; O.kcI = -1; O.kcY = 0; m.can = CAN; m.koruma = 3; if (O.silah) X.fuzeKoy(2); O.kes(); }
/* Isı fişeği: füze çarpmaya FISEK saniyeden az kala çubuk yana vurulursa fişek atılır, füze hedefi kaybeder. Önceden dönmeye başlamış olmak yetmez, o anda vurmak gerekir.
   Neden: gerçek uçuş fiziğiyle taramada yalnız dönerek kaçmak hiçbir füze ayarında işe yaramadı. */
const FISEK = 2.6;
function fisek(O, m, dt) { const U = O.U, x = Math.abs(U.i.x), vur = x > .7 && m.kurulu; if (x < .45) m.kurulu = 1; else if (x > .7) m.kurulu = 0; let yakin = 0, var_ = 0; if (U.bitti) return;
  for (const f of m.gelen) { if (f.vurdu || f.t >= f.om) continue; const r = H1.copy(U.p).sub(f.p), l = r.length(), k = H2.copy(f.v).sub(U.v).dot(r) / Math.max(1, l); f.sn = k > 1 ? l / k : 99; var_ = 1; if (f.sn > FISEK) continue; yakin = 1;
    if (vur) { f.vurdu = 1; f.h = {}; m.hat.gonder('fs', 0); for (let i = 0; i < 3; i++) X.patla.koy(H1.set((i - 1) * 5, -3 - i, 9 + i * 5).applyQuaternion(U.q).add(U.p), 1.6); O.yaz('Füzeyi şaşırttın.', 1.6); X.ses.kapi(); m.uy = 1; return; } }
  if (!var_) return; O.yaz(yakin ? 'Şimdi sert dön!' : 'Füze geliyor.', .3); if ((m.uy = (m.uy || 0) - dt) < 0) { m.uy = yakin ? .14 : .5; X.ses.tik(); } }
function gorev(m) {
  const kip = KIP[m.mod], duello = m.mod === 'duello', g = {
    id: 'cok-' + m.mod, cok: 1, m, ad: kip.ad, savas: duello ? 1 : 0,
    kur(O) { const U = O.U, yan = m.kurucu ? -1 : 1, e = m.es; X.C.sahne.add(e.m);
      if (duello) { const a = 155, r = a * Math.PI / 180, x = 17500 + (m.kurucu ? 0 : Math.sin(r) * 5000 + 260), z = -200 - (m.kurucu ? 0 : Math.cos(r) * 5000); U.koy(x, Math.max(3900, yukseklik(x, z) + 900), z, m.kurucu ? a : a + 180, 200); O.ucusta(); O.fuze = 2; m.ben = { p: U.p, v: U.v, r: 5, benim: 1, fuzeVur() { m.hat.gonder('fs', 1); hasar(m, FUZE_HASAR); } }; }
      else { TEMEL.find(g => g.id === (kip.yaris ? m.mod : 'serbest')).kur(O); if (U.hiz < 5) { if (!m.kurucu) { const [x, z] = pistDunya(-1290, 0); U.yerlestir(x, z, PY); } } else { U.p.add(V(yan * 30, 0, 0).applyQuaternion(U.q)); U.sakla(); } O.esler = [e]; }
      m.bas = { x: U.p.x, y: U.p.y, z: U.p.z, yon: U.aci().yon, h: U.hiz }; },
    /* iki taraf da sahneyi kurana kadar ve üçten geri sayarken fizik durur */
    bekle(O, dt) { if (m.basladi || m.yok) return false; m.es.tik(dt); if (m.rHazir) { const e = Math.ceil(m.geri); m.geri -= dt; if (Math.ceil(m.geri) !== e) X.ses.tik(); if (m.geri <= 0) { m.basladi = 1; X.ses.kapi(); X.kum.sifirla = true; } } return !m.basladi; },
    adim(O, dt) {
      if (m.yok) return; const e = m.es, U = O.U; e.tik(dt); m.koruma -= dt; m.flas -= dt; m.isb -= dt;
      if (e.dustu) { e.dustu = 0; X.patla.koy(e.p, 14); X.ses.patla(cl(1.2 - U.p.distanceTo(e.p) / 5000, .2, 1)); if (!O.son) O.yaz(`${m.ad} düştü.`, 2); }
      if (O.son) return; if (U.bitti) { m.dog -= dt; if (m.dog <= 0 && !(duello && m.olum >= KAC)) dog(O, m); }
      if (duello) { const v = e.geldi && !e.olu; if (v !== O.dusman.includes(e)) O.dusman = v ? [e] : []; if (m.vur && (m.vz = (m.vz || 0) + dt) > .08) { m.hat.gonder('v', m.vur); m.vur = m.vz = 0; }
        m.gelen = m.gelen.filter(f => { if (f.t < f.om && !f.vurdu) return true; /* ömrü bitti, çarptı ya da şaşırdı */ if (!f.vurdu) m.hat.gonder('fs', 0); return false; }); fisek(O, m, dt);
        O.sag = `${e.olum} : ${m.olum}`; O.sag2 = `Can %${Math.round(cl(m.can, 0, CAN) / CAN * 100)}`; if (m.kurucu && O.sure > EN_UZUN) { m.hat.gonder('z', [m.olum, e.olum]); return duelloSon(m, m.olum, e.olum); }
        if (e.olum >= KAC || m.olum >= KAC) { m.karar = (m.karar || 0) + dt; if (m.karar > .9) duelloSon(m, m.olum, e.olum); } }
      else if (kip.yaris) { const n = O.kapi.L.length, t = O.sure + m.ek; if (!U.bitti && O.i < n) { kapili(O, dt); if (O.i >= n) { m.bitis = +t.toFixed(2); m.hat.gonder('b', m.bitis); m.karar = 0; } } O.sag = sure(m.bitis ?? t); O.sag2 = `Kapı ${O.i}/${n}, rakip ${e.kapi}`;
        if (m.bitis !== undefined) { m.karar += dt; if (m.karar > .8) { const f = m.rBitis === undefined ? 1 : m.rBitis - m.bitis, L = [['Süre', sure(m.bitis)], [m.ad, m.rBitis === undefined ? 'Uçuyor' : sure(m.rBitis)]]; O.bitir(f > -.05, Math.abs(f) < .05 ? 'Berabere' : f > 0 ? 'Kazandın' : 'Kaybettin', '', L); } }
        else if (m.rBitis !== undefined) { m.kal -= dt; if (m.kal <= 0) O.bitir(false, 'Kaybettin', '', [[m.ad, sure(m.rBitis)], ['Sen', `Kapı ${O.i}/${n}`]]); else if (!(O.mt > 0)) O.yaz(`${m.ad} bitirdi. ${Math.ceil(m.kal)} saniyen var.`, .3); } }
    },
    kaza(O, n) { m.dog = 3; if (duello) { m.olum++; m.can = 0; } O.yaz(n, 2.8); },
    fuzeAtildi() { m.hat.gonder('fa'); },
    temizle() { m.es.m.visible = false; },
    hud(O, X) { const g = X.hudG, W = X.W, H = X.H, s = X.S; g.textAlign = 'center'; const yaz = (t, y, b, r = '#fff') => { g.font = `700 ${b * s}px "Saira Semi Condensed","Arial Narrow",Arial,sans-serif`; g.lineWidth = 5 * s; g.lineJoin = 'round'; g.strokeStyle = '#06111ecc'; g.strokeText(t, W / 2, y); g.fillStyle = r; g.fillText(t, W / 2, y); };
      if (!m.basladi && !m.yok) m.rHazir ? yaz(Math.max(1, Math.ceil(m.geri)), H * .44, 84) : yaz(`${m.ad} bekleniyor`, H * .42, 26); else if (O.sure < 1 && !O.son) yaz('Başla', H * .44, 64);
      if (m.isb > 0) { const x = W / 2, y = H * .42, a = 9 * s, b = 20 * s; g.beginPath(); for (const [p, q] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { g.moveTo(x + p * a, y + q * a); g.lineTo(x + p * b, y + q * b); } g.strokeStyle = '#06111ecc'; g.lineWidth = 6 * s; g.stroke(); g.strokeStyle = '#ffe14d'; g.lineWidth = 3 * s; g.stroke(); }
      if (m.flas > 0) { g.globalAlpha = Math.min(1, m.flas * 2.5); g.strokeStyle = '#e30a17'; g.lineWidth = 16 * s; g.strokeRect(0, 0, W, H); g.globalAlpha = 1; } g.textAlign = 'left'; g.lineWidth = 1; }
  };
  if (m.mod !== 'tank') return g;
  /* tank düellosu: kurallar tatbikat.js içinde, bekleme ve bağlantı burada */ const t = cokTank(m, (ben, o) => duelloSon(m, ben, o)); return { id: g.id, cok: 1, m, ad: g.ad, silah: 1, bekle: g.bekle, kur: O => t.kur(O, X), adim(O, dt) { if (m.yok) return; m.es.tik(dt); t.adim(O, dt, X); }, gelen: t.gelen, hud: t.hud, olay: tankOlay, kamera: (O, k, dt, x) => O.md.kamera(O, k, dt, x), ciz(O, x) { O.md.ciz(x); }, temizle(O) { m.es.m.visible = false; O.md?.temizle(X); } };
}
/* mermim karşının uçağına değdi (ana.js) */
export function vurdum() { const m = M; if (!m || m.es.olu) return; m.vur++; m.isb = .18; }

/* ---- davet ---- */
const kod = () => Math.random().toString(36).slice(2, 10);
function cagir(k, ad) { const mod = K.kip in KIP ? K.kip : 'duello', { saat, hava, mevsim, bas } = K.sec, d = { n: kod(), mod, ad, sec: { saat, hava, mevsim, bas }, ucak: mod === 'duello' ? avci(K.sec.ucak) : arac(mod, K.sec.ucak) }; d.z = setTimeout(() => { if (davet.get(k) === d) { davet.delete(k); S.at(k, { t: 'i', n: d.n }); bildir(k, 'Cevap yok'); } }, (DAVET + 4) * 1e3); davet.set(k, d); not.delete(k); S.at(k, { t: 'd', n: d.n, mod, sec: d.sec, ucak: d.ucak }); S.acele(DAVET); listeYaz(); }
function iptal(k) { const d = davet.get(k); if (!d) return; clearTimeout(d.z); davet.delete(k); S.at(k, { t: 'i', n: d.n }); listeYaz(); }
function bildir(k, m) { not.set(k, m); listeYaz(); setTimeout(() => { if (not.get(k) === m) { not.delete(k); listeYaz(); } }, 6000); }
function mesaj(k, ad, q) {
  if (q.t === 's') { if (M?.kim === k && q.n === M.n && q.s) M.hat.sdp(q.s); return; }
  if (q.t === 'd') { const s = q.sec || {}; if (typeof q.n !== 'string' || !(Object.hasOwn(KIP, q.mod)) || !Object.hasOwn(FILO, q.ucak) || !Object.hasOwn(SAAT, s.saat) || !Object.hasOwn(HAVA, s.hava) || !Object.hasOwn(MEV, s.mevsim) || !Object.hasOwn(DN.bas[1], s.bas)) return; const hayir = () => S.at(k, { t: 'h', n: q.n });
    /* aynı anda birbirini çağıranlar: küçük kimliğin daveti geçerli */ if (davet.has(k)) { if (S.ben < k) return; iptal(k); return kabul(k, ad, q); }
    if (M || kart || K.gizli || !K.adV || simdi() - (red.get(k) ?? -1e9) < 45e3) return hayir();
    X.ses.kapi(); try { navigator.vibrate?.([60, 60, 60]); } catch { } kartAc(`${ad} ${KIP[q.mod].soru}`, [['Kabul', () => kabul(k, ad, q), 1], ['Olmaz', () => { red.set(k, simdi()); hayir(); }]], DAVET, hayir); kart.n = q.n; return; }
  if (q.t === 'i') { if (kart?.n === q.n) kartKapa(); else if (M?.n === q.n && !M.basladi) gitti(M, 'Davet kapanmış'); return; }
  const d = davet.get(k); if (!d || d.n !== q.n) { if (q.t === 'k' && M?.n !== q.n) S.at(k, { t: 'i', n: q.n }); return; } clearTimeout(d.z); davet.delete(k);
  if (q.t === 'h') bildir(k, 'Şu an olmaz'); else if (q.t === 'k' && Object.hasOwn(FILO, q.ucak)) esle({ kim: k, ad, n: d.n, mod: d.mod, sec: d.sec, ucak: d.ucak, rUcak: q.ucak, kurucu: 1 });
}
function kabul(k, ad, q) { const u = KIP[q.mod].yaris ? q.ucak : q.mod === 'duello' ? avci(K.sec.ucak) : arac(q.mod, K.sec.ucak), { saat, hava, mevsim, bas } = q.sec; X.ses.ac(); S.at(k, { t: 'k', n: q.n, ucak: u }); esle({ kim: k, ad, n: q.n, mod: q.mod, sec: { saat, hava, mevsim, bas }, ucak: u, rUcak: q.ucak, kurucu: 0 }); }

/* ---- kart: davet her ekranda, uçarken de üstte çıkar ---- */
function kartAc(m, B, sn = 0, bitince) { kartKapa(); const e = $('#cag'); e.querySelector('p').textContent = m; e.querySelector('div').replaceChildren(...B.map(([ad, f, a]) => { const b = document.createElement('button'); b.textContent = ad; if (a) b.className = 'a'; b.onclick = () => { kartKapa(); f(); }; return b; })); e.style.setProperty('--sn', sn + 's'); e.classList.toggle('say', sn > 0); e.hidden = false; kart = { z: sn ? setTimeout(() => { kartKapa(); bitince?.(); }, sn * 1e3) : 0 }; }
function kartKapa() { if (!kart) return; clearTimeout(kart.z); kart = null; $('#cag').hidden = true; }

/* ---- liste ekranı ---- */
export function panel(v) { if (v === panelAcik) return; panelAcik = v; $('#ark').hidden = !v; if (v) { $('#menu').hidden = true; $('#ad').value = K.ad; kipYaz(); listeYaz(); S.simdi(); } else if (X.durum === 'menu') $('#menu').hidden = false; }
function kipYaz() { const k = K.kip in KIP ? K.kip : 'duello'; for (const b of document.querySelectorAll('#kip button')) b.setAttribute('aria-pressed', b.dataset.kip === k); $('#kipa').textContent = KIP[k].kisa; $('#giz').textContent = K.gizli ? 'Beni listede göster' : 'Beni listede gizle'; }
function sayiYaz() { const n = S.L.length; $('#cvr small').textContent = S.var_ === false ? 'Bağlantı yok' : S.var_ === null ? 'Bakılıyor' : n ? `${n} kişi açık` : 'Şu an kimse yok'; $('#cvr').classList.toggle('var', n > 0); }
/* 42 dk, 3 sa 5 dk */
const oynama = sn => { const d = sn / 60 | 0; return d < 60 ? `${d} dk` : `${d / 60 | 0} sa${d % 60 ? ` ${d % 60} dk` : ''}`; };
const once = sn => sn < 60 ? 'Az önce' : sn < 3600 ? `${sn / 60 | 0} dk önce` : sn < 86400 ? `${sn / 3600 | 0} saat önce` : `${sn / 86400 | 0} gün önce`;
const baslik = () => { const l = document.createElement('li'); l.className = 'bas'; l.textContent = 'Daha önce oynayanlar'; return l; };
const eskiSatir = o => { const l = document.createElement('li'), a = document.createElement('span'), i = document.createElement('b'), d = document.createElement('small'); l.className = 'eski'; i.textContent = o.a; d.textContent = `${once(o.s)} açıktı, ${o.t >= 60 ? oynama(o.t) : '1 dk’dan az'} oynadı`; a.append(i, d); l.append(a); return l; };
function listeYaz() {
  sayiYaz(); if (!panelAcik) return; const u = $('#acik'), odak = u.contains(document.activeElement) && document.activeElement.dataset.k, L = S.L, bos = $('#acikb'); bos.hidden = L.length > 0; $('#top').textContent = S.sure >= 60 ? `Toplam ${oynama(S.sure)} oynadın` : '';
  bos.textContent = S.var_ === false ? (/(^|\.)otomasyonakademi\.com$/.test(location.hostname) ? 'Sunucuya ulaşılamadı, yeniden deneniyor.' : 'Çevrimiçi oyun yalnız otomasyonakademi.com/istikbal adresinde çalışır.') : S.var_ === null ? 'Bakılıyor.' : 'Şu an başka kimse yok. Arkadaşın oyunu açınca adı burada çıkar.';
  u.replaceChildren(...L.map(o => { const li = document.createElement('li'), a = document.createElement('span'), i = document.createElement('b'), d = document.createElement('small'), b = document.createElement('button'), c = davet.has(o.k); i.textContent = o.ad ?? o.a; d.textContent = not.get(o.k) || (o.d === 'e' ? 'Oyunda' : o.d === 'u' ? 'Uçuyor' : 'Menüde') + (o.t >= 60 ? `, ${oynama(o.t)} oynadı` : ''); a.append(i, d); b.dataset.k = o.k; b.textContent = c ? 'Vazgeç' : 'Davet et'; if (!c) b.className = 'a'; else d.textContent = 'Cevap bekleniyor'; b.disabled = o.d === 'e' && !c; b.setAttribute('aria-label', `${o.a}: ${b.textContent}`); li.append(a, b); return li; }), ...(S.var_ && S.E.length ? [baslik(), ...S.E.map(eskiSatir)] : [])); if (odak) u.querySelector(`[data-k="${odak}"]`)?.focus({ preventScroll: true });
}

/* ---- ad: oyuna ilk girişte zorunlu, sonra saklanır (K.adV: oyuncu kendisi yazdı) ---- */
/* oynama süresi bu telefona yazılır: rastgele bir numara, kişiyle ilgisi yok */
const cihaz = () => { if (!/^[a-f0-9]{32}$/.test(K.no || '')) { K.no = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); X.yazK(); } return K.no; };
const adSuz = s => s.replace(/[^\p{L}\p{N} ._-]+/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14), adOlur = s => (s.match(/[\p{L}\p{N}]/gu) || []).length > 1;
/* yazarken oyun tuşları çalışmasın */
const yazi = (e, gir) => { for (const o of ['keydown', 'keyup']) e.addEventListener(o, q => { if (q.key === 'Enter') gir?.(); else if (q.key !== 'Tab') q.stopPropagation(); }); };
function isimSor(bitince) { const e = $('#isim'), a = $('#isa'); $('#menu').hidden = true; e.hidden = false; if (document.body.classList.contains('fare')) a.focus(); yazi(a); a.oninput = () => $('#isn').textContent = '';
  e.firstElementChild.onsubmit = q => { q.preventDefault(); const s = adSuz(a.value); if (!adOlur(s)) { $('#isn').textContent = 'En az iki harf yaz.'; a.focus(); return; } K.ad = s; K.adV = 1; X.yazK(); a.blur(); scrollTo(0, 0); X.ses.ac(); X.ses.tik(); e.hidden = true; $('#menu').hidden = false; bitince(); }; }

export function cokKur(x) {
  X = x; K = x.K;
  S = new Santral({ durum: () => ({ a: K.ad, d: M ? 'e' : X.durum === 'menu' ? 'm' : 'u', z: K.gizli || !K.adV ? 1 : 0, n: K.adV ? cihaz() : '', u: X.durum === 'uc' ? 1 : 0, h: panelAcik ? 1 : 0 }), ara: () => M ? 5000 : panelAcik ? 2000 : X.durum === 'menu' ? 3000 : 4500, liste: listeYaz, acik: listeYaz, mesaj, yok: k => { const d = davet.get(k); if (d) { clearTimeout(d.z); davet.delete(k); bildir(k, 'Ayrılmış'); } } });
  $('#kip').innerHTML = Object.entries(KIP).map(([k, q]) => `<button data-kip="${k}">${q.ad}</button>`).join('');
  $('#kip').onclick = e => { const b = e.target.closest('[data-kip]'); if (!b) return; X.ses.tik(); K.kip = b.dataset.kip; X.yazK(); kipYaz(); };
  $('#acik').onclick = e => { const b = e.target.closest('[data-k]'); if (!b || b.disabled) return; X.ses.ac(); X.ses.tik(); davet.has(b.dataset.k) ? iptal(b.dataset.k) : cagir(b.dataset.k, S.L.find(o => o.k === b.dataset.k)?.a || 'Pilot'); };
  $('#cvr').onclick = () => { X.ses.ac(); X.ses.tik(); panel(true); }; $('#arkg').onclick = () => panel(false); $('#giz').onclick = () => { K.gizli = !K.gizli; X.yazK(); kipYaz(); S.simdi(); };
  const ad = $('#ad'); ad.onchange = () => { const s = adSuz(ad.value); if (adOlur(s)) K.ad = s; ad.value = K.ad; X.yazK(); S.simdi(); }; yazi(ad, () => ad.blur());
  sayiYaz(); if (K.adV) S.simdi(); else isimSor(() => S.simdi()); window.COK = { get M() { return M; }, get S() { return S; }, vur: n => hasar(M, n), panel, cagir, rovans };
}
