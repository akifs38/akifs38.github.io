/* Çarpışma: Yahyalı ve köylerinin binaları, camileri, minareleri; Kapuzbaşı ve Derebağ kaya duvarları; zemin eğimi.
   Ölçüler sahne.js ve yahyali.js içindeki kuruluştan türetilir (FIZIK.md). Her adımda yalnız uçağın bulunduğu 64 m'lik göze bakılır. */
import * as T from '../lib/three.module.min.js';
import { yukseklik, VERI } from './dunya.js?v=10';
import { selaleler } from './yahyali.js?v=10';
const GOZ = 64, KAT = 65536, PAY = 11 /* uçağın yarı boyu kadar pay: göz listesi kanat ucunu da kapsar */, no = (x, z) => Math.floor(x / GOZ) * KAT + Math.floor(z / GOZ);
/* zeminin yukarı bakan birim dikmesi */
export function egim(x, z, o, e = 2) { const a = yukseklik(x - e, z) - yukseklik(x + e, z), b = yukseklik(x, z - e) - yukseklik(x, z + e), n = 1 / Math.sqrt(a * a + b * b + 4 * e * e); o[0] = a * n; o[1] = 2 * e * n; o[2] = b * n; return o; }

/* ---- binalar: dönük kutu [x, z, cos, sin, yarı en, yarı boy, tepe] ya da silindir (yarı boy = -1) ---- */
let goz = null, gozV = null;
function binaKur() { goz = new Map; gozV = VERI.kasaba; const koy = (x, z, c, s, u, v, h, ad) => { const r = v < 0 ? u : Math.hypot(u, v), o = { x, z, c, s, u, v, h, ad }; for (let i = Math.floor((x - r - PAY) / GOZ); i <= Math.floor((x + r + PAY) / GOZ); i++) for (let j = Math.floor((z - r - PAY) / GOZ); j <= Math.floor((z + r + PAY) / GOZ); j++) { const k = i * KAT + j, L = goz.get(k); L ? L.push(o) : goz.set(k, [o]); } };
  /* kat yüksekliği sahne.js ile aynı: kat*3,05 + 0,9; depo 6 m. Kırma çatı rastgele konduğu için sayılmaz. */
  for (const L of gozV.m.values()) for (const [x, z, u, v, a, kat, t] of L) if (z > 50000) koy(x, z, Math.cos(a), Math.sin(a), u / 2, v / 2, yukseklik(x, z) + (t ? 6 : kat * 3.05 + .9), 'Binaya çarptın.');
  for (const [x, z, u, v, a, kb] of gozV.cami) { const c = Math.cos(a), s = Math.sin(a), y = yukseklik(x, z), mi = (p, q, r, h) => koy(x + c * p - s * q, z + s * p + c * q, 1, 0, r, -1, h, 'Minareye çarptın.'); if (kb) { koy(x, z, c, s, u / 2, v / 2, y + 7, 'Camiye çarptın.'); mi(u / 2 + 1.5, v / 2 - 2, 1.7, y + 28); continue; } const q = Math.min(u, v) / 25, y0 = y - 1.5; koy(x, z, c, s, u / 2, v / 2, y0 + 10 * q, 'Camiye çarptın.'); koy(x, z, c, s, 12 * q, 12 * q, y0 + 13 * q, 'Camiye çarptın.'); koy(x, z, 1, 0, 9 * q, -1, y0 + 23 * q, 'Camiye çarptın.'); mi(13.6 * q, 11 * q, 1.7 * q, y0 + 40 * q); }
}

/* ---- kaya duvarları: yahyali.js'in kurduğu ağın yükseklik ızgarası (2 m) ---- */
const IZ = 2, YERI = [[16793, 94838], [16562, 95347], [8129, 63886]]; let kaya = null;
/* ag: UCURUM malzemeli ağlar. Verilmezse yahyali.js'in kurucusu görüntüsüz çalıştırılır (bir kez, yaklaşık 0,1 sn). */
export function kayaKur(ag) { if (!ag) { ag = []; const kk = {}, g = new T.BufferGeometry, bos = () => { }; g.setAttribute('position', new T.BufferAttribute(new Float32Array(3), 3)); try { selaleler({ kk, ag: g, og: g, tek: bos, sis: bos, su: bos, ekle(m) { if (m.material === kk && ag.push(m) === YERI.length) throw kk; return m; } }); } catch (e) { if (e !== kk && !ag.length) console.warn('kaya', e); } }
  kaya = ag.map(m => { const p = m.geometry.attributes.position, I = m.geometry.index.array, o = m.position; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + o.x, z = p.getZ(i) + o.z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const n = Math.ceil((x1 - x0) / IZ) + 1, h = new Float32Array(n * (Math.ceil((z1 - z0) / IZ) + 1)).fill(-1e6);
    for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]], ax = (p.getX(a) + o.x - x0) / IZ, az = (p.getZ(a) + o.z - z0) / IZ, bx = (p.getX(b) + o.x - x0) / IZ, bz = (p.getZ(b) + o.z - z0) / IZ, cx = (p.getX(c) + o.x - x0) / IZ, cz = (p.getZ(c) + o.z - z0) / IZ, d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) continue; const ya = p.getY(a) + o.y, yb = p.getY(b) + o.y, yc = p.getY(c) + o.y; for (let k = Math.ceil(Math.min(az, bz, cz)); k <= Math.max(az, bz, cz); k++) for (let j = Math.ceil(Math.min(ax, bx, cx)); j <= Math.max(ax, bx, cx); j++) { const u = ((bz - cz) * (j - cx) + (cx - bx) * (k - cz)) / d, v = ((cz - az) * (j - cx) + (ax - cx) * (k - cz)) / d; if (u < -.01 || v < -.01 || u + v > 1.01) continue; const y = u * ya + v * yb + (1 - u - v) * yc, q = k * n + j; if (y > h[q]) h[q] = y; } }
    return { x0, z0, x1, z1, n, h }; }); }
export function kayaYuk(x, z) { let y = -1e6; for (const k of kaya || []) if (x > k.x0 && x < k.x1 && z > k.z0 && z < k.z1) y = Math.max(y, k.h[((z - k.z0) / IZ + .5 | 0) * k.n + ((x - k.x0) / IZ + .5 | 0)]); return y; }
/* Uçak kayalığa yakın bir yere konunca kayalar hazırlanır; uçuşun ortasında duraksama olmaz. */
export function hazirla(x, z) { if (!VERI.kasaba) return; if (gozV !== VERI.kasaba) binaKur(); if (!kaya && z > 45000) kayaKur(); }

/* N: uçağın dünyadaki denetim noktaları [x, y, z, ...], n: nokta sayısı. Çarpan yoksa null. */
export function carpan(x, z, yuk, N, n) { if (z < 50000 || yuk > 170 || !VERI.kasaba) return null; if (gozV !== VERI.kasaba) binaKur();
  if (yuk < 60) { const L = goz.get(no(x, z)); if (L) for (const b of L) for (let i = 0; i < n; i += 3) { if (N[i + 1] > b.h) continue; const dx = N[i] - b.x, dz = N[i + 2] - b.z; if (b.v < 0 ? dx * dx + dz * dz < b.u * b.u : Math.abs(dx * b.c + dz * b.s) < b.u && Math.abs(dz * b.c - dx * b.s) < b.v) return b.ad; } }
  for (const [kx, kz] of YERI) if (Math.abs(x - kx) < 330 && Math.abs(z - kz) < 330) { if (!kaya) kayaKur(); for (let i = 0; i < n; i += 3) if (N[i + 1] < kayaYuk(N[i], N[i + 2]) - .3) return 'Kayaya çarptın.'; }
  return null; }
