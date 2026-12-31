// Kayıt (yalnız bu cihazda) ve FSRS-5 tekrar zamanlayıcısı
const AD = 'altyazisiz-1', GUN = 864e5;
const BOS = () => ({ v: 1, yol: 'g', kur: 0, ac: {}, sahne: {}, hikaye: {}, kart: {}, log: [], kulak: {}, oyun: {}, hiz: [], yhiz: [], aktar: {}, kontrol: [], sure: {}, ayar: { kip: 'diz', soz: null, yavas: 0, tr: 1, okunus: 1 } });
let D;
const oku = () => { try { const o = JSON.parse(localStorage.getItem(AD)); if (o && o.v === 1) { const b = BOS(); return { ...b, ...o, ayar: { ...b.ayar, ...o.ayar } } } } catch { } return BOS() };
D = oku();
export const veri = () => D;
export let yazilamadi = false;
export function yaz() { if (D.log.length > 6000) D.log.splice(0, D.log.length - 6000); try { localStorage.setItem(AD, JSON.stringify(D)); yazilamadi = false } catch { yazilamadi = true } }
// ikinci sekme açıksa onun yazdıklarını al; ders ekranının tuttuğu nesneler yerinde güncellensin diye üstüne kopyalanır
const aktarma = (e, y, sil) => { for (const k in y) { const a = e[k], b = y[k]; if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) Array.isArray(a) ? a.splice(0, a.length, ...b) : aktarma(a, b, k === 'kart'); else e[k] = b } if (sil) for (const k in e) if (!(k in y)) delete e[k] };
if (typeof addEventListener === 'function') addEventListener('storage', e => { if (e.key !== AD && e.key !== null) return; const y = oku(); if (D.kur && !y.kur) return location.reload(); aktarma(D, y) });
export const sifirla = () => { D = BOS(); yaz() };
export const disari = () => JSON.stringify(D);
export function iceri(t) { const o = JSON.parse(t); const b = BOS(), nesne = x => !!x && typeof x === 'object' && !Array.isArray(x); if (!nesne(o) || o.v !== 1 || !nesne(o.kart) || !Array.isArray(o.log)) throw Error('biçim'); for (const k in b) if (k in o && (Array.isArray(b[k]) !== Array.isArray(o[k]) || nesne(b[k]) !== nesne(o[k]))) throw Error('biçim'); if (!Object.values(o.kart).every(k => nesne(k) && Number.isFinite(k.g)) || !o.log.every(l => Array.isArray(l) && l.length >= 6)) throw Error('biçim'); D = { ...b, ...o, ayar: { ...b.ayar, ...o.ayar } }; yaz() }
export const bugun = (t = Date.now()) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() };
export const gunNo = (t = Date.now()) => Math.round((bugun(t) - new Date(2024, 0, 1).getTime()) / GUN);
export const sureEkle = (tur, sn) => { const g = gunNo(), s = D.sure[g] ||= {}; s[tur] = Math.round(((s[tur] || 0) + Math.min(sn, 600)) * 10) / 10 };

// ---- FSRS-5, varsayılan ağırlıklar (open-spaced-repetition). Hedef hatırlama %90
const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
const F = 19 / 81, kis = (x, a, b) => Math.min(b, Math.max(a, x)), D0 = n => kis(W[4] - Math.exp(W[5] * (n - 1)) + 1, 1, 10);
export const hatirlama = (gun, s) => Math.pow(1 + F * gun / s, -.5);
// not: 1 bilemedi, 2 zorlandı/yardımla, 3 bildi, 4 hemen bildi
export function fsrs(k, n, simdi) {
  if (!k || !k.s) return { s: Math.max(W[n - 1], .1), d: D0(n), t: simdi, n: 1, h: n === 1 ? 1 : 0 };
  const gun = Math.max(0, gunNo(simdi) - gunNo(k.t)), r = hatirlama(gun, k.s); let s;
  const d1 = k.d - W[6] * (n - 3) * (10 - k.d) / 9, d = kis(W[7] * D0(4) + (1 - W[7]) * d1, 1, 10);
  if (gun < 1) s = k.s * Math.exp(W[17] * (n - 3 + W[18]));
  else if (n === 1) s = Math.min(k.s / Math.exp(W[17] * W[18]), W[11] * Math.pow(k.d, -W[12]) * (Math.pow(k.s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)));
  else s = k.s * (Math.exp(W[8]) * (11 - k.d) * Math.pow(k.s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * (n === 2 ? W[15] : n === 4 ? W[16] : 1) + 1);
  return { s: kis(s, .1, 3650), d, t: simdi, n: k.n + 1, h: k.h + (n === 1 ? 1 : 0) };
}
const aralik = (s, g) => { const a = kis(Math.round(s), 1, 365); return a < 3 ? a : Math.max(2, Math.round(a * (.95 + .1 * ((g * 7919) % 97) / 97))) }; // küçük kaydırma: aynı gün eklenenler hep aynı güne yığılmasın
// kart kimliği: "a1-01:c3" (cümle) ya da "w:kitap" (sözcük)
// tur: 'd' dizerek, 'y' yazarak, 's' sesi tanınarak, 'k' kendi karşılaştırarak; 'h' ipucuyla, 'o' "benimki de olur"
export function notla(id, n, sn = 0, simdi = Date.now(), tur = '') {
  const e = D.kart[id], ara = e?.s ? gunNo(simdi) - gunNo(e.t) : 0, k = fsrs(e, n, simdi);
  k.g = gunNo(simdi) + (n === 1 ? (ara < 1 ? 1 : 1) : aralik(k.s, k.n + id.length)); D.kart[id] = k;
  D.log.push([gunNo(simdi), id, n, ara, Math.round(sn * 10) / 10, e?.s ? Math.round(hatirlama(ara, e.s) * 100) : 0, tur]); yaz(); return k;
}
export const kartEkle = (id, g = gunNo() + 1) => { if (!D.kart[id]) { D.kart[id] = { s: 0, d: 0, t: 0, n: 0, h: 0, g }; yaz() } };
export const kartSil = id => { delete D.kart[id]; yaz() };
// zamanı gelenler: unutulmaya en yakın olan önce
export const siradaki = (g = gunNo()) => Object.entries(D.kart).filter(([, k]) => k.g <= g).sort((a, b) => (a[1].s ? hatirlama(g - gunNo(a[1].t), a[1].s) : .5) - (b[1].s ? hatirlama(g - gunNo(b[1].t), b[1].s) : .5)).map(x => x[0]);
