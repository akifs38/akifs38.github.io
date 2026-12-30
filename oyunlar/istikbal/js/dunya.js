/* Dünya: yükseklik verisi, arazi, atmosfer, bulutlar, son görüntü.
   Birim metre. X doğu, Y yukarı (deniz seviyesinden), Z güney. Başlangıç noktası 35,2° D 38,625° K. */
import * as T from '../lib/three.module.min.js';
import { Golge } from './golge.js?v=11';
export const BOLGE = { ic: { x: 22600, z: -400, s: 20480, n: 1281, q: .125, t: 600 }, kap: { x: -30000, z: -3400, s: 10240, n: 641, q: .125, t: 600 }, yah: { x: 7680, z: 76500, s: 21504, n: 1345, q: .5, t: 200 }, dis: { x: 0, z: 24640, s: 81920, n: 1025, q: .25, t: 200 } };
/* t: yükseklik dosyasının sıfırı, q: basamağı (m). ic Erciyes, kap Kapadokya, yah Yahyalı ve Aladağlar, dis hepsinin çevresi. Ayrıntılı bölgeler birbirine değmez. */
const AYR = ['ic', 'kap', 'yah'];
export const PIST = { x: 25698.8, z: -16195.3, ux: .97228, uz: -.23382, boy: 3000, en: 45, kot: 1052.15, egim: .0016246 };
export const pistYerel = (x, z) => { const a = x - PIST.x, b = z - PIST.z; return [a * PIST.ux + b * PIST.uz, -a * PIST.uz + b * PIST.ux]; };
export const pistDunya = (u, v) => [PIST.x + u * PIST.ux - v * PIST.uz, PIST.z + u * PIST.uz + v * PIST.ux];
/* hazır malzemeler de alfa kanalına uzaklık yazsın */
T.ShaderChunk.opaque_fragment = T.ShaderChunk.opaque_fragment + '\n#if defined(OPAQUE)&&defined(STANDARD)\ngl_FragColor.a=length(vViewPosition)*.001;\n#endif\n';
const cl = (x, a, b) => x < a ? a : x > b ? b : x, ya = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

/* ---- veri ---- */
async function resim(yol, o) { const r = await fetch(yol); if (!r.ok) throw new Error(yol); const b = await r.blob(); try { return await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none', ...o }); } catch { const i = new Image(); i.src = URL.createObjectURL(b); await i.decode(); return i; } }
async function piksel(yol) { const i = await resim(yol), c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height); i.close?.(); return d; }
export const AYAR = {}; /* seçilen görüntü kademesi; Cizer kurulurken dolar */
export const VERI = { h: {}, n: {}, c: {}, sat: {} };
/* Yükseklikler tuvalden okunmaz: bazı tarayıcılar gizlilik için getImageData sonucuna gürültü katar, dağlar bozulur.
   Bunun yerine 8 bitlik PNG burada elle açılır. Eski tarayıcıda tuval yoluna döner. */
async function pngOku(yol) {
  const b = new Uint8Array(await (await fetch(yol)).arrayBuffer()), v = new DataView(b.buffer); if (v.getUint32(0) !== 0x89504e47) throw 0; let o = 8, w = 0, h = 0, k = 3; const P = [];
  while (o < b.length) { const n = v.getUint32(o), t = String.fromCharCode(b[o + 4], b[o + 5], b[o + 6], b[o + 7]); if (t === 'IHDR') { w = v.getUint32(o + 8); h = v.getUint32(o + 12); if (b[o + 16] !== 8 || b[o + 20]) throw 0; k = { 2: 3, 6: 4 }[b[o + 17]]; if (!k) throw 0; } else if (t === 'IDAT') P.push(b.subarray(o + 8, o + 8 + n)); o += 12 + n; }
  const d = new Uint8Array(await new Response(new Blob(P).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), s = w * k, c = new Uint8Array(s * h); if (d.length !== (s + 1) * h) throw 0;
  for (let y = 0; y < h; y++) { const f = d[y * (s + 1)], i0 = y * (s + 1) + 1, c0 = y * s; for (let x = 0; x < s; x++) { const A = x >= k ? c[c0 + x - k] : 0, B = y ? c[c0 + x - s] : 0; let e = 0; if (f === 1) e = A; else if (f === 2) e = B; else if (f === 3) e = (A + B) >> 1; else if (f === 4) { const C = x >= k && y ? c[c0 + x - s - k] : 0, q = A + B - C, pa = Math.abs(q - A), pb = Math.abs(q - B), pc = Math.abs(q - C); e = pa <= pb && pa <= pc ? A : pb <= pc ? B : C; } c[c0 + x] = d[i0 + x] + e; } }
  return { width: w, height: h, data: c, k };
}
export async function veriYukle(ilerle, buyuk) {
  const is = []; let bit = 0; const top = 17, say = p => p.then(v => { ilerle(++bit / top); return v; });
  for (const a in BOLGE) {
    is.push(say(pngOku(`veri/h_${a}.png?v=3`).catch(() => piksel(`veri/h_${a}.png?v=3`))).then(d => { const h = new Float32Array(d.width * d.height), p = d.data, q = BOLGE[a].q, t0 = BOLGE[a].t, k = d.k || 4; for (let i = 0; i < h.length; i++) h[i] = t0 + (p[i * k] * 256 + p[i * k + 1]) * q; VERI.h[a] = h; }));
    is.push(say(piksel(`veri/n_${a}.webp?v=3`)).then(d => { VERI.n[a] = new Uint8Array(d.data.buffer); }));
    is.push(say(resim(`veri/${a}.webp?v=3`, !buyuk && (a === 'ic' || a === 'yah') ? { resizeWidth: a === 'ic' ? 2048 : 1344, resizeHeight: a === 'ic' ? 2048 : 1344, resizeQuality: 'high' } : {})).then(i => { VERI.sat[a] = i; }));
    if (a !== 'dis') is.push(say(piksel(`veri/c_${a}.png?v=3`)).then(d => { VERI.c[a] = d; }));
  }
  /* Yahyalı ile şelale köylerinin gerçek bina ve yolları: © OpenStreetMap katkıcıları, ODbL */
  is.push(say(fetch('veri/kasaba.json?v=3').then(r => { if (!r.ok) throw new Error('kasaba'); return r.json(); })).then(d => { const m = new Map, [ox, oz] = d.o; for (let i = 0; i < d.b.length; i += d.n) { const x = ox + d.b[i] / 10, z = oz + d.b[i + 1] / 10, k = Math.floor(x / 800) + ',' + Math.floor(z / 800); if (!m.has(k)) m.set(k, []); m.get(k).push([x, z, d.b[i + 2] / 10, d.b[i + 3] / 10, d.b[i + 4] / 100, d.b[i + 5], d.b[i + 6]]); } VERI.kasaba = { m, cami: d.cami, oto: d.oto, direk: d.direk, rota: d.rota, bahce: d.bahce }; }));
  is.push(say(piksel(`veri/yol.png?v=3`)).then(d => { VERI.yol = d; }));
  await Promise.all(is);
}
function ikiDogrusal(a, x, z) { const b = BOLGE[a], h = VERI.h[a], n = b.n, u = cl((x - b.x + b.s) / (2 * b.s) * (n - 1), 0, n - 1.001), v = cl((z - b.z + b.s) / (2 * b.s) * (n - 1), 0, n - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * n + i; return (h[k] * (1 - f) + h[k + 1] * f) * (1 - g) + (h[k + n] * (1 - f) + h[k + n + 1] * f) * g; }
const icinde = (b, x, z) => ya(1, .965, Math.max(Math.abs(x - b.x), Math.abs(z - b.z)) / b.s);
/* tatbikat alanı (alan.js): açıkken gerçek arazinin üstüne binen ince yükseklik, 'ic' bölgesinin içinde */
export const ALAN = { acik: 0, x: 0, z: 0, s: 0, n: 0, h: null, f: 1.5 /* ayrıntı uzaklığı katı */ };
function alanEk(x, z) { const s = ALAN.s, n = ALAN.n, u = (x - ALAN.x + s) / (2 * s) * (n - 1), v = (z - ALAN.z + s) / (2 * s) * (n - 1); if (!(u >= 0 && v >= 0 && u < n - 1 && v < n - 1)) return 0; const h = ALAN.h, i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * n + i; return (h[k] * (1 - f) + h[k + 1] * f) * (1 - g) + (h[k + n] * (1 - f) + h[k + n + 1] * f) * g; }
export const yukseklik = (x, z) => ALAN.acik ? asil(x, z) + alanEk(x, z) : asil(x, z);
function asil(x, z) { for (const b of AYR) { const a = icinde(BOLGE[b], x, z); if (a >= 1) return ikiDogrusal(b, x, z); if (a > 0) { const d = ikiDogrusal('dis', x, z); return d + (ikiDogrusal(b, x, z) - d) * a; } } return ikiDogrusal('dis', x, z); }
export function sinif(x, z, kanal) { for (const a of AYR) { const b = BOLGE[a], u = (x - b.x + b.s) / (2 * b.s), v = (z - b.z + b.s) / (2 * b.s); if (u >= 0 && v >= 0 && u < 1 && v < 1) { const d = VERI.c[a]; return d.data[((v * d.height | 0) * d.width + (u * d.width | 0)) * 4 + kanal] / 255; } } return 0; }

export const YOL = { x: 13750, z: 58300, s: 1280 };
export function yolda(x, z) { const d = VERI.yol, u = (x - YOL.x + YOL.s) / (2 * YOL.s), v = (z - YOL.z + YOL.s) / (2 * YOL.s); if (u < 0 || v < 0 || u >= 1 || v >= 1) return false; const i = ((v * d.height | 0) * d.width + (u * d.width | 0)) * 4; return d.data[i] + d.data[i + 1] + d.data[i + 2] > 30; }

/* ---- gürültü dokuları ---- */
export const rast = t => () => { t |= 0; t = t + 0x6D2B79F5 | 0; let r = Math.imul(t ^ t >>> 15, 1 | t); r = r + Math.imul(r ^ r >>> 7, 61 | r) ^ r; return ((r ^ r >>> 14) >>> 0) / 4294967296; };
function deger2(n, p, tohum) { const R = rast(tohum), g = new Float32Array(p * p).map(R), o = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * p, v = y / n * p, i = u | 0, j = v | 0; let f = u - i, h = v - j; f = f * f * (3 - 2 * f); h = h * h * (3 - 2 * h); const a = g[j * p + i], b = g[j * p + (i + 1) % p], c = g[(j + 1) % p * p + i], d = g[(j + 1) % p * p + (i + 1) % p]; o[y * n + x] = (a + (b - a) * f) * (1 - h) + (c + (d - c) * f) * h; } return o; }
function fbm2(n, p, k, t, srt) { const o = new Float32Array(n * n); let a = .5, s = 0; for (let i = 0; i < k; i++) { const g = deger2(n, p << i, t + i); for (let j = 0; j < o.length; j++) o[j] += a * (srt ? 1 - Math.abs(g[j] * 2 - 1) : g[j]); s += a; a *= .5; } for (let j = 0; j < o.length; j++) o[j] /= s; return o; }
const gerdir = o => { let a = 9, b = -9; for (const v of o) { if (v < a) a = v; if (v > b) b = v; } return o.map(v => (v - a) / (b - a)); };
function doku2(k, n) { const d = new Uint8Array(n * n * 4); k.forEach((o, c) => { for (let i = 0; i < n * n; i++) d[i * 4 + c] = o[i] * 255; }); const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }
/* Yakın zemin dokusu, 512 karede: R ot, G toprak ve çakıl, B çatlaklı kaya, A seyrek çalı. Kenarları birbirine oturur. */
function zeminDoku(n = 512) { const R = rast(91), O = () => new Float32Array(n * n), m = n - 1, ot = O(), tas = O(), ca = O(), f1 = gerdir(fbm2(n, 16, 5, 51)), f2 = gerdir(fbm2(n, 6, 6, 61, true)), f3 = gerdir(fbm2(n, 40, 3, 71));
  for (let i = 0; i < 11000; i++) { let x = R() * n, y = R() * n, a = R() * 6.283, b = .35 + .65 * R(); const l = 7 + R() * 15 | 0, e = (R() - .5) * .12; for (let j = 0; j < l; j++) { const k = (y & m) * n + (x & m), v = b * (.35 + .65 * j / l); if (v > ot[k]) ot[k] = v; a += e; x += Math.cos(a); y += Math.sin(a); if (x < 0) x += n; if (y < 0) y += n; } }
  const tane = (o, x, y, r, h, puruz) => { for (let j = -r - 1 | 0; j <= r + 1; j++) for (let i = -r - 1 | 0; i <= r + 1; i++) { const k = ((y + j) & m) * n + ((x + i) & m), d = Math.hypot(i, j) / r + (f1[k] - .5) * puruz; if (d < 1) o[k] = Math.max(o[k], h * Math.sqrt(1 - d * d)); } };
  for (let i = 0; i < 1500; i++) tane(tas, R() * n | 0, R() * n | 0, 1.5 + R() ** 4 * 9, .45 + .55 * R(), .5); for (let i = 0; i < 95; i++) { const x = R() * n | 0, y = R() * n | 0, r = 5 + R() * R() * 13; for (let q = 0; q < 3; q++) tane(ca, x + (R() - .5) * r * 1.6 | 0, y + (R() - .5) * r * 1.6 | 0, r * (.5 + .5 * R()), 1.1 + .5 * R(), 1.3); }
  const p = 9, N = Array.from({ length: p * p * 2 }, R), kaya = O(); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = y * n + x, u = x / n * p + (f1[k] - .5) * 1.2, v = y / n * p + (f3[k] - .5) * .5, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) { const o = (((j + q) % p + p) % p * p + ((i + r) % p + p) % p) * 2, d = Math.hypot(i + r + N[o] - u, j + q + N[o + 1] - v); if (d < a) { b = a; a = d; } else if (d < b) b = d; } kaya[k] = cl(.18 + .5 * f2[k] + .3 * f3[k] - .45 * (1 - ya(0, .09, b - a)) + .12 * (1 - a), 0, 1); }
  return doku2([ot.map((v, k) => cl(v * .75 + f1[k] * .35 - .05, 0, 1)), tas.map((v, k) => cl(Math.max(v * .9, .20 + .42 * f3[k] * f1[k] + .16 * f1[k]), 0, 1)), kaya, ca.map(v => cl(v, 0, 1))], n); }
function bulutDoku(n = 64) { /* R: iri kabartı, G: ince kabarcık; üç yönde döşenir */
  const hucre = (p, t) => { const R = rast(t), q = new Float32Array(p * p * p * 3).map(R); return (x, y, z) => { x *= p; y *= p; z *= p; const i = x | 0, j = y | 0, k = z | 0; let m = 9; for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const I = (i + a + p) % p, J = (j + b + p) % p, K = (k + c + p) % p, o = (K * p * p + J * p + I) * 3, dx = i + a + q[o] - x, dy = j + b + q[o + 1] - y, dz = k + c + q[o + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; } return 1 - Math.sqrt(m); }; };
  const dg = (p, t) => { const R = rast(t), g = new Float32Array(p * p * p).map(R), s = f => f * f * (3 - 2 * f); return (x, y, z) => { x *= p; y *= p; z *= p; const i = x | 0, j = y | 0, k = z | 0, f = s(x - i), h = s(y - j), l = s(z - k), G = (a, b, c) => g[((k + c) % p * p + (j + b) % p) * p + (i + a) % p], L = (a, b, t) => a + (b - a) * t; return L(L(L(G(0, 0, 0), G(1, 0, 0), f), L(G(0, 1, 0), G(1, 1, 0), f), h), L(L(G(0, 0, 1), G(1, 0, 1), f), L(G(0, 1, 1), G(1, 1, 1), f), h), l); }; };
  const w1 = hucre(4, 1), w2 = hucre(8, 2), w3 = hucre(14, 3), v1 = dg(4, 4), v2 = dg(8, 5), v3 = dg(16, 6), d = new Uint8Array(n * n * n * 2); let q = 0;
  for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / n, y = j / n, z = k / n, W = w1(x, y, z) * .6 + w2(x, y, z) * .4, P = v1(x, y, z) * .55 + v2(x, y, z) * .3 + v3(x, y, z) * .15; d[q++] = cl((P * .55 + W * .62 - .28) * 1.55, 0, 1) * 255; d[q++] = cl(w2(x, y, z) * .55 + w3(x, y, z) * .5, 0, 1) * 255; }
  const t = new T.Data3DTexture(d, n, n, n); t.format = T.RGFormat; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }

/* ---- atmosfer: tek saçılma, işlemcide tablo ---- */
const BR = [5.8e-6, 13.5e-6, 33.1e-6], BM = 4.2e-6, RY = 6371000, HR = 8000, HM = 1400, TUST = 60000, EGUN = 9.6;
export const isik = { yon: new T.Vector3(), gun: new T.Vector3(), amb: new T.Vector3(), yer: new T.Vector3() };
function derinlik(h, mu, o) { /* h'den gökyüzü sonuna mu yönünde optik derinlik */ const r = RY + h, b = r * mu, L = -b + Math.sqrt(Math.max(0, b * b + (TUST - h) * (2 * RY + h + TUST))), n = 7; let a = 0, m = 0, t0 = 0; for (let i = 0; i < n; i++) { const t1 = L * ((i + 1) / n) ** 2, t = (t0 + t1) / 2, hh = Math.sqrt(r * r + t * t + 2 * r * t * mu) - RY; if (hh < -200) { a = m = 1e9; break; } a += Math.exp(-hh / HR) * (t1 - t0); m += Math.exp(-hh / HM) * (t1 - t0); t0 = t1; } o[0] = a; o[1] = m; }
const od = [0, 0];
/* Bir bakış yüksekliği için ışın boyunca toplamlar. Güneşe göre yön yalnız faz çarpanına girer, bu yüzden bir satırın bütün sütunları tek toplamı paylaşır. */
const TP = new Float64Array(12);
function topla(dy, h0, gy, pus) { h0 -= 900; const r = RY + h0, b = r * dy, D = b * b - (r * r - RY * RY); let L = -b + Math.sqrt(Math.max(0, b * b + (TUST - h0) * (2 * RY + h0 + TUST))); if (dy < 0 && D > 0) L = Math.max(1, -b - Math.sqrt(D)); L = Math.min(L, 420000);
  const n = 18, bm = BM * pus; let oa = 0, om = 0, t0 = 0; TP.fill(0);
  for (let i = 0; i < n; i++) { const t1 = L * ((i + 1) / n) ** 2, dt = t1 - t0, t = (t0 + t1) / 2; t0 = t1; const h = Math.max(0, Math.sqrt(r * r + t * t + 2 * r * t * dy) - RY), a = Math.exp(-h / HR) * dt, m = Math.exp(-h / HM) * dt; oa += a * .5; om += m * .5; derinlik(h, gy, od); const M = bm * 1.1 * (om + od[1]), M2 = bm * .5 * (om + od[1]);
    for (let q = 0; q < 3; q++) { const e = Math.exp(-(BR[q] * (oa + od[0]) + M)), c2 = Math.exp(-(BR[q] * (oa + od[0] * .35) + M2)) * .042, k = q * 4; TP[k] += BR[q] * a * e; TP[k + 1] += BR[q] * a * c2; TP[k + 2] += bm * m * e; TP[k + 3] += bm * m * c2; } oa += a * .5; om += m * .5; } }
function faz(cosG, out) { const pr = .0596831 * (1 + cosG * cosG), g = .78, pm = .1193662 * ((1 - g * g) * (1 + cosG * cosG)) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * cosG, 1.5)); for (let q = 0; q < 3; q++) { const k = q * 4; out[q] = (pr * TP[k] + TP[k + 1] + pm * TP[k + 2] + TP[k + 3]) * EGUN; } }
const LW = 64, LH = 128;
class Gok { constructor() { this.v = new Uint16Array(LW * LH * 4); this.t = new T.DataTexture(this.v, LW, LH, T.RGBAFormat, T.HalfFloatType); this.t.magFilter = this.t.minFilter = T.LinearFilter; this.t.needsUpdate = true; this.sat = LH; }
  satir(j) { const e = j / (LH - 1) * 2 - 1, el = Math.sign(e) * e * e * Math.PI / 2, dy = Math.sin(el), c = Math.cos(el), gy = isik.yon.y, gc = Math.hypot(isik.yon.x, isik.yon.z), o = [0, 0, 0]; topla(dy, this.h, gy, this.pus); for (let i = 0; i < LW; i++) { const az = i / (LW - 1) * Math.PI; faz(cl(dy * gy + c * gc * Math.cos(az), -1, 1), o); const k = (j * LW + i) * 4; for (let q = 0; q < 3; q++) this.v[k + q] = T.DataUtils.toHalfFloat(o[q]); this.v[k + 3] = 15360; } }
  kur(h, pus) { this.h = h; this.pus = pus; for (let j = 0; j < LH; j++) this.satir(j); this.sat = LH; this.t.needsUpdate = true; const gy = isik.yon.y, o = [0, 0, 0]; derinlik(200, gy, od); const s = BR.map(b => Math.exp(-(b * od[0] + BM * pus * 1.1 * od[1])) * EGUN / Math.PI); isik.gun.set(...s);
    const a = [0, 0, 0]; let w = 0; for (let e = 0; e < 6; e++) { const el = (e + .5) / 6 * Math.PI / 2, dy = Math.sin(el); topla(dy, 1100, gy, pus); for (let q = 0; q < 8; q++) { const az = (q + .5) / 8 * Math.PI, k = Math.cos(el) * dy; faz(dy * gy + Math.cos(el) * Math.hypot(isik.yon.x, isik.yon.z) * Math.cos(az), o); for (let i = 0; i < 3; i++) a[i] += o[i] * k; w += k; } } const lm = (a[0] + a[1] + a[2]) / 3; isik.amb.set(a[0] * .62 + lm * .38, a[1] * .62 + lm * .38, a[2] * .62 + lm * .38).multiplyScalar(1.8 / w); }
  guncelle(h) { if (this.sat >= LH) { if (Math.abs(h - this.h) < 180) return; this.h = h; this.sat = 0; } for (let i = 0; i < 3 && this.sat < LH; i++) this.satir(this.sat++); if (this.sat >= LH) this.t.needsUpdate = true; } }

/* ---- ortak GLSL ---- */
export const U = { uGun: { value: isik.yon }, uGunR: { value: isik.gun }, uAmb: { value: isik.amb }, uKam: { value: new T.Vector3() }, uGok: { value: null }, uPus: { value: 1 }, uSure: { value: 0 }, uHarita: { value: null }, uKapal: { value: .5 }, uRuzgar: { value: new T.Vector2() }, uKar: { value: 2600 }, uDet: { value: null },
  /* gölge haritaları (golge.js): uTemC tepeden haritanın ortası x, z, 1/yarı boy, açık mı */ uTem: { value: null }, uTemC: { value: new T.Vector4() }, uKG0: { value: null }, uKG1: { value: null }, uKM0: { value: new T.Matrix4() }, uKM1: { value: new T.Matrix4() } };
/* seçilen gölge yolunun derleme tanımı */
export const golgeTanim = () => AYAR.golge === 'kaskad' ? { KASKAD: 1 } : AYAR.golge === 'temas' ? { TEMAS: 1 } : {};
export const GLSL = `
#define PI 3.14159265
uniform vec3 uGun,uGunR,uAmb,uKam;uniform sampler2D uGok,uHarita,uDet;uniform float uPus,uSure,uKapal,uKar;uniform vec2 uRuzgar;
vec3 gok(vec3 d){float az=acos(clamp(dot(normalize(d.xz+vec2(1e-5,0.)),normalize(uGun.xz)),-1.,1.))/PI,e=asin(clamp(d.y,-1.,1.));
 return texture2D(uGok,vec2(mix(.5/64.,1.-.5/64.,az),mix(.5/128.,1.-.5/128.,.5+.5*sign(e)*sqrt(abs(e)/(PI*.5))))).rgb;}
vec3 hava(vec3 c,vec3 r){float d=length(r);vec3 y=r/d;float h=uKam.y-900.;vec2 H=vec2(8000.,1400.),k=vec2(r.y)/H;
 vec2 o=d*exp(-max(h,0.)/H)*vec2(abs(k.x)<1e-3?1.:(1.-exp(-k.x))/k.x,abs(k.y)<1e-3?1.:(1.-exp(-k.y))/k.y);
 vec3 T=exp(-(vec3(5.8e-6,13.5e-6,33.1e-6)*o.x+4.6e-6*uPus*o.y));y.y=max(y.y,0.)+.012;return c*T+gok(normalize(y))*(1.-T);}
float bulutGolge(vec3 w){vec2 p=w.xz+uGun.xz/max(uGun.y,.08)*(3000.-w.y);float c=texture2D(uHarita,p/36000.+uRuzgar).r;return 1.-.62*smoothstep(1.-uKapal,1.-uKapal+.22,c)*step(w.y,3600.);}
`;
/* yalnız parça gölgelendiricisine eklenir */
export const KGLSL = `
#ifdef KASKAD
uniform highp sampler2DShadow uKG0,uKG1;uniform mat4 uKM0,uKM1;
/* r: kameraya göre yer, n: yüzey yönü. Yakın harita, biterse uzak harita, o da biterse gölgesiz. */
float kas(highp sampler2DShadow t,vec3 c,float y){float g=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)g+=texture(t,vec3(c.xy+vec2(i,j)*y,c.z))*float((2-i*i)*(2-j*j));return g/16.;}
float esyaGolge(vec3 r,vec3 n){vec3 a=(uKM0*vec4(r+n*.42,1.)).xyz,b=(uKM1*vec4(r+n*2.6,1.)).xyz;vec2 q=abs(a.xy-.5),s=abs(b.xy-.5);float ka=smoothstep(.5,.44,max(q.x,q.y)),kb=smoothstep(.5,.42,max(s.x,s.y));
 float u=ka<1.&&kb>0.?mix(1.,kas(uKG1,b-vec3(0.,0.,.0003),.00055),kb):1.;return ka>0.?mix(u,kas(uKG0,a-vec3(0.,0.,.00004),.00065),ka):u;}
#endif
`;

/* ---- arazi ----
   Dörtlü ağaç yamaları. Her yama, değdiği yükseklik bölgesine göre kendi gölgelendiricisine gider: tek bölge içindeki yama tek yükseklik, tek fotoğraf ve tek yüzey dokusu okur,
   yalnız bölge sınırındaki yamalar (karma) hepsini okur. Uzak geçişte görünmeyecek ince ayrıntılar da derlenmez. */
const KD = 2.55, KOK = 163840, YAPRAK = 640, NB = KOK / YAPRAK, OX = BOLGE.dis.x - KOK / 2, OZ = BOLGE.dis.z - KOK / 2, COK = 8000;
/* arazi üstüne çizilen özel yerler: pist (ic) ve Yahyalı sokakları (yah). Yarı boylar. */
const OZEL = { ic: [PIST.x, PIST.z, 2210, 1180], yah: [YOL.x, YOL.z, YOL.s, YOL.s] };
export class Arazi {
  constructor(sahne, kalite) { this.N = kalite; const tex = (d, n, f, t, fl) => { const x = new T.DataTexture(d, n, n, f, t); x.magFilter = fl; x.minFilter = fl; x.needsUpdate = true; return x; }; const u = { ...U, uN: { value: this.N }, uK: { value: KD }, uAlt: { value: 0 }, uGolH: { value: null }, uGolM: { value: new T.Matrix4() }, uGolV: { value: 0 }, uPist: { value: null }, uYak: { value: 1 }, uZem: { value: Object.assign(zeminDoku(), { anisotropy: AYAR.golge === 'kaskad' ? 4 : 2 }) } }, ani = AYAR.ani || 8;
    for (const a in BOLGE) { const b = BOLGE[a]; u['h_' + a] = { value: tex(VERI.h[a], b.n, T.RedFormat, T.FloatType, T.NearestFilter) }; const s = new T.Texture(VERI.sat[a]); s.flipY = false; s.colorSpace = T.SRGBColorSpace; s.generateMipmaps = true; s.minFilter = T.LinearMipmapLinearFilter; s.anisotropy = window.ANI ?? ani; s.needsUpdate = true; if (a !== 'dis') s.onUpdate = () => { s.onUpdate = null; VERI.sat[a]?.close?.(); VERI.sat[a] = null; }; /* ekran kartına geçti: ana bellekte 100 MB'a varan ikinci kopya durmasın */ u['s_' + a] = { value: s }; const n = new T.DataTexture(VERI.n[a], b.n, b.n); n.magFilter = T.LinearFilter; n.minFilter = T.LinearMipmapLinearFilter; n.generateMipmaps = true; n.anisotropy = Math.min(4, ani); this['n' + a] = n; u['n_' + a] = { value: n }; }
    u.uPist.value = pistDoku(); this.u = u; { const d = VERI.yol, y = new T.DataTexture(new Uint8Array(d.data.buffer), d.width, d.height); y.magFilter = T.LinearFilter; y.minFilter = T.LinearMipmapLinearFilter; y.generateMipmaps = true; y.anisotropy = 8; y.needsUpdate = true; u.uYol = { value: y }; }
    const g = new T.PlaneGeometry(1, 1, this.N, this.N), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + .5, .5 - p.getY(i), 0);
    /* K: 'ic1' gibi bir ad, 0 yakın geçiş, 1 uzak, 2 çok uzak; sonda + varsa özel yer */
    this.K = {}; this.ag = []; const kur = this.kur = (ad, a, uz, ek, ozel) => { const b = BOLGE[a], m = new T.ShaderMaterial({ defines: { ...(ozel ? { ALANLI: 1 } : {}), ...(uz ? { UZAK: 1 } : {}), ...(uz > 1 ? { COK: 1 } : {}), ...(b ? { TEK: 1 } : {}), ...(a === 'dis' ? { DIS: 1 } : {}), ...(ek ? { EK: 1 } : {}), ...(uz ? {} : golgeTanim()) }, uniforms: b ? { ...u, uH: u['h_' + a], uS: u['s_' + a], uYn: u['n_' + a], uB: { value: new T.Vector4(b.x, b.z, b.s, b.n) }, uLod: { value: a === 'yah' ? 2.5 : 3 }, ...ozel } : u, vertexShader: AV, fragmentShader: AF });
      const q = new T.InstancedBufferGeometry(); q.index = g.index; q.attributes.position = g.attributes.position; const y = new T.InstancedBufferAttribute(new Float32Array(3 * 400), 3).setUsage(T.DynamicDrawUsage); q.setAttribute('aYer', y); const o = new T.Mesh(q, m); o.frustumCulled = false; o.layers.mask = 0; o.renderOrder = -5; sahne.add(o); this.ag.push(o); this.K[ad] = { o, y, n: 0, kat: uz ? 2 : 4 }; };
    for (const a of ['dis', ...AYR]) for (const z of [0, 1, 2]) kur(a + z, a, z); for (const a of ['ic', 'yah']) for (const z of [0, 1]) kur(a + z + '+', a, z, 1); for (const z of [0, 1]) kur('karma' + z, 'karma', z, z);
    this.F = new T.Frustum(); this.M = new T.Matrix4(); this.kt = new T.Box3(); this.sinirlar(); }
  /* tatbikat alanının yamaları: h yükseklik, n eğim (rg), çıplak toprak (b), gölge (a) */
  alanKur(h, n) { this.kur('ic0*', 'ic', 0, 0, { uAlH: { value: h }, uAlN: { value: n }, uAlB: { value: new T.Vector4(ALAN.x, ALAN.z, ALAN.s, ALAN.n) }, uAlF: { value: ALAN.f } }); }
  /* her ağaç düğümünün en alçak ve en yüksek yeri: görüş dışı yamalar kesin ayıklanır */
  sinirlar() { let n = NB; const A = new Float32Array(n * n).fill(9e3), B = new Float32Array(n * n).fill(-9e3); for (const a in BOLGE) { const b = BOLGE[a], h = VERI.h[a], c = 2 * b.s / (b.n - 1), S = [b.x - b.s - OX, b.z - b.s - OZ].map(o => Array.from({ length: b.n }, (_, i) => { const t = (o + i * c) / YAPRAK, k = Math.floor(t); return [Math.min(n - 1, k), t === k && k ? k - 1 : Math.min(n - 1, k)]; })); for (let j = 0, k = 0; j < b.n; j++) for (let i = 0; i < b.n; i++, k++) { const v = h[k], [x0, x1] = S[0][i], [z0, z1] = S[1][j]; for (let z = z1; z <= z0; z++) for (let x = x1; x <= x0; x++) { const q = z * n + x; if (v < A[q]) A[q] = v; if (v > B[q]) B[q] = v; } } }
    this.S = [[A, B]]; while (n > 1) { const [a, b] = this.S.at(-1), m = n / 2, c = new Float32Array(m * m), d = new Float32Array(m * m); for (let z = 0; z < m; z++) for (let x = 0; x < m; x++) { const q = 2 * z * n + 2 * x; c[z * m + x] = Math.min(a[q], a[q + 1], a[q + n], a[q + n + 1]) ; d[z * m + x] = Math.max(b[q], b[q + 1], b[q + n], b[q + n + 1]); } this.S.push([c, d]); n = m; } }
  golge() { /* güneşe doğru ufuk süpürmesi: arazinin kendi gölgesi */ const g = isik.yon; for (const a in BOLGE) { const b = BOLGE[a], n = b.n, h = VERI.h[a], c = 2 * b.s / (n - 1), S = new Float32Array(h), ax = Math.abs(g.x) > Math.abs(g.z), dx = g.x / (ax ? Math.abs(g.x) : Math.abs(g.z)), dz = g.z / (ax ? Math.abs(g.x) : Math.abs(g.z)), dus = Math.hypot(dx, dz) * c * Math.max(.02, g.y) / Math.hypot(g.x, g.z), N = VERI.n[a];
      const sx = dx > 0 ? -1 : 1, sz = dz > 0 ? -1 : 1; for (let q = 1; q < n; q++) for (let r = 0; r < n; r++) { let i, j, y; if (ax) { i = sx < 0 ? n - 1 - q : q; j = r; const jj = cl(j + dz, 0, n - 1.001), j0 = jj | 0, f = jj - j0, ii = i - sx; y = S[j0 * n + ii] * (1 - f) + S[(j0 + 1) * n + ii] * f; } else { j = sz < 0 ? n - 1 - q : q; i = r; const ii = cl(i + dx, 0, n - 1.001), i0 = ii | 0, f = ii - i0, jj = j - sz; y = S[jj * n + i0] * (1 - f) + S[jj * n + i0 + 1] * f; } const k = j * n + i; y -= dus; if (y > S[k]) S[k] = y; }
      const yu = Math.max(6, c * .35); for (let k = 0; k < S.length; k++) N[k * 4 + 3] = 255 * cl(1 - (S[k] - h[k]) / yu, 0, 1); this['n' + a].needsUpdate = true; } }
  /* yama hangi bölgede: tam içinde ise adı, hiç değmiyorsa dis, sınırdaysa karma */
  bolge(x, z, s) { for (const a of AYR) { const b = BOLGE[a], d = Math.max(Math.abs(x - b.x), Math.abs(z - b.z)); if (d >= b.s + s / 2) continue; return d + s / 2 <= .965 * b.s ? a : 'karma'; } return 'dis'; }
  sec(kam, yakin, uzak) { const cx = kam.position.x, cy = kam.position.y, cz = kam.position.z, alt = Math.max(0, (cy - yukseklik(cx, cz)) * .8), K = this.K, kt = this.kt, N = this.N; this.u.uAlt.value = alt; this.M.multiplyMatrices(kam.projectionMatrix, kam.matrixWorldInverse); this.F.setFromProjectionMatrix(this.M); for (const k in K) K[k].n = 0; let sira = 0, n0 = 0, n1 = 0;
    const koy = (ad, x, z, s) => { const k = K[ad]; if (k.n >= 400) return; if (!k.n) k.o.renderOrder = -5 + ++sira * .01; k.y.setXYZ(k.n++, x - s / 2 - cx, z - s / 2 - cz, s); };
    const gez = (x, z, s, l) => { const dx = Math.max(Math.abs(x - cx) - s / 2, 0), dz = Math.max(Math.abs(z - cz) - s / 2, 0), dy = Math.hypot(dx, dz), d = Math.hypot(dy, alt), fy = Math.hypot(Math.abs(x - cx) + s / 2, Math.abs(z - cz) + s / 2), q = Math.max(0, l), m = NB >> q, i = Math.min(m - 1, (x - OX) * m / KOK | 0) + Math.min(m - 1, (z - OZ) * m / KOK | 0) * m, al = ALAN.acik && Math.abs(x - ALAN.x) < ALAN.s + s / 2 && Math.abs(z - ALAN.z) < ALAN.s + s / 2, a = this.S[q][0][i] - fy * fy / 12742000 - (al ? 5 : 1), u = this.S[q][1][i] - dy * dy / 12742000 + (al ? 11 : 1);
      kt.min.set(x - s / 2, a, z - s / 2); kt.max.set(x + s / 2, u, z + s / 2); if (!this.F.intersectsBox(kt)) return; const b = this.bolge(x, z, s);
      /* dis verisi 160 m aralıklı: ondan sık ağ aynı yüzeyi çizer. Ayrıntılı bölgede yakında 10 m'ye iner; binalar, yollar ve örtüler yüzeye tam oturur. */
      if (s > (b === 'dis' ? 160 : al ? 2.5 : 10) * N && d < s * KD * (al ? ALAN.f : 1)) { const h = s / 4, p = cx < x ? -h : h, r = cz < z ? -h : h; gez(x + p, z + r, s / 2, l - 1); gez(x - p, z + r, s / 2, l - 1); gez(x + p, z - r, s / 2, l - 1); gez(x - p, z - r, s / 2, l - 1); return; }
      const e = OZEL[b], ek = e && Math.abs(x - e[0]) < e[2] + s / 2 && Math.abs(z - e[1]) < e[3] + s / 2 ? '+' : '', en = Math.hypot(dy, Math.max(0, cy - u, a - cy)), ux = Math.hypot(fy, Math.max(cy - a, u - cy));
      if (en < uzak) { n1++; koy(b + 0 + (al && b === 'ic' ? '*' : ek), x, z, s); } if (ux > yakin) { n0++; koy(b + (en > COK && b !== 'karma' && !ek ? 2 : 1) + ek, x, z, s); } }; gez(BOLGE.dis.x, BOLGE.dis.z, KOK, Math.log2(NB));
    for (const k in K) { const q = K[k]; q.o.layers.mask = q.n ? q.kat : 0; q.o.geometry.instanceCount = q.n; if (q.n) { q.y.clearUpdateRanges(); q.y.addUpdateRange(0, q.n * 3); q.y.needsUpdate = true; } } this.say = [n0, n1]; } }
function pistDoku() { /* pist numaraları: 07 ve 25, tek kanal */ const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 118px "Arial Narrow",Arial,sans-serif'; ['07', '25'].forEach((s, i) => { g.save(); g.translate(64 + 128 * i, 68); g.scale(.9, 1); g.fillText(s, 0, 0); g.restore(); }); const t = new T.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; return t; }
const f1 = v => v.toFixed(5), BG = a => `vec3(${f1(BOLGE[a].x)},${f1(BOLGE[a].z)},${f1(BOLGE[a].s)})`;
const AV = GLSL + `
precision highp sampler2D;attribute vec3 aYer;
#ifdef TEK
uniform sampler2D uH;uniform vec4 uB;
#else
uniform sampler2D h_ic,h_kap,h_yah,h_dis;
#endif
uniform float uN,uK,uAlt;varying vec3 vR;varying float vH;
float bl(sampler2D t,vec2 w,vec3 b,int n){vec2 u=clamp((w-b.xy+b.z)/(2.*b.z)*float(n-1),0.,float(n)-1.001);ivec2 i=ivec2(u);vec2 f=u-vec2(i);
 return mix(mix(texelFetch(t,i,0).r,texelFetch(t,i+ivec2(1,0),0).r,f.x),mix(texelFetch(t,i+ivec2(0,1),0).r,texelFetch(t,i+ivec2(1,1),0).r,f.x),f.y);}
#ifdef TEK
#ifdef ALANLI
uniform sampler2D uAlH;uniform vec4 uAlB;uniform float uAlF;
float yuk(vec2 w){vec2 a=abs(w-uAlB.xy);return bl(uH,w,uB.xyz,int(uB.w))+(max(a.x,a.y)<uAlB.z?bl(uAlH,w,uAlB.xyz,int(uAlB.w)):0.);}
#else
float yuk(vec2 w){return bl(uH,w,uB.xyz,int(uB.w));}
#endif
#else
float ic(vec2 w,vec3 b){vec2 a=abs(w-b.xy)/b.z;return smoothstep(1.,.965,max(a.x,a.y));}
float yuk(vec2 w){float a=ic(w,${BG('ic')});if(a>=1.)return bl(h_ic,w,${BG('ic')},1281);float k=ic(w,${BG('kap')});if(k>=1.)return bl(h_kap,w,${BG('kap')},641);float y=ic(w,${BG('yah')});if(y>=1.)return bl(h_yah,w,${BG('yah')},1345);
 float d=bl(h_dis,w,${BG('dis')},1025);if(a>0.)d=mix(d,bl(h_ic,w,${BG('ic')},1281),a);if(k>0.)d=mix(d,bl(h_kap,w,${BG('kap')},641),k);if(y>0.)d=mix(d,bl(h_yah,w,${BG('yah')},1345),y);return d;}
#endif
void main(){float s=aYer.z,ad=s/uN;vec2 g=position.xy,r=aYer.xy+g*s;float d=length(vec3(r,uAlt)),kk=uK;
#ifdef ALANLI
 {vec2 a=abs(r+uKam.xz-uAlB.xy)/uAlB.z;kk*=mix(uAlF,1.,smoothstep(.92,.99,max(a.x,a.y)));}
#endif
 float m=clamp((d/(s*kk)-1.5)/.42,0.,1.);
 vec2 o=step(.25,fract(floor(g*uN+.5)*.5));r-=o*ad*m;float h=yuk(r+uKam.xz);vH=h;vR=vec3(r.x,h-uKam.y,r.y);vec3 q=vR;q.y-=dot(r,r)/12742000.;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*q,1.);}`;
const AF = GLSL + KGLSL + `
varying vec3 vR;varying float vH;
#ifdef TEK
uniform sampler2D uS,uYn;uniform vec4 uB;uniform float uLod;
#else
uniform sampler2D s_ic,s_kap,s_yah,s_dis,n_ic,n_kap,n_yah,n_dis;
#endif
#ifdef ALANLI
uniform sampler2D uAlN;uniform vec4 uAlB;
#endif
#ifdef EK
uniform sampler2D uPist,uYol;
#endif
#ifndef UZAK
uniform sampler2D uZem;
#ifdef TEMAS
uniform sampler2D uTem;uniform vec4 uTemC;
#endif
uniform sampler2D uGolH;uniform mat4 uGolM;uniform float uGolV;
#endif
float ic(vec2 w,vec3 b){vec2 a=abs(w-b.xy)/b.z;return smoothstep(1.,.965,max(a.x,a.y));}
vec2 uvS(vec2 w,vec3 b){return (w-b.xy+b.z)/(2.*b.z);}vec2 uvN(vec2 w,vec3 b,float n){return (uvS(w,b)*(n-1.)+.5)/n;}
float kutu(vec2 p,vec2 c,vec2 y,float f){vec2 d=abs(p-c)-y;return 1.-smoothstep(-f,f,max(d.x,d.y));}
float unp(vec4 v){return dot(v,vec4(1./(256.*256.*256.),1./(256.*256.),1./256.,1.)*(255./256.));}
void main(){vec2 w=vR.xz+uKam.xz;float d=length(vR);vec2 dx=dFdx(w),dy=dFdy(w);vec3 W=vec3(w.x,vH,w.y);
 /* iri gürültü küçük gürültünün yerini kaydırır: döşeme ızgarası uzaktan belli olmaz */
 vec4 e3=texture2D(uDet,w/1700.);vec2 kay=(e3.ab-.5)*1.3;vec4 e2=texture2D(uDet,w/83.+kay);float yo=exp(-d/5200.);
#ifdef UZAK
 vec4 e1=vec4(.5);float yk=0.;
#else
 vec4 e1=texture2D(uDet,w/9.);float yk=exp(-d/700.);
#endif
 vec2 wq=w+((e2.rg-.5)*11.+(e1.ba-.5)*3.5)*yo;vec3 al;vec4 n;
#ifdef TEK
 al=texture2D(uS,uvS(wq,uB.xyz)).rgb;n=texture2D(uYn,uvN(w,uB.xyz,uB.w));
#if !defined(DIS)&&!defined(COK)
 vec3 bl=textureLod(uS,uvS(w,uB.xyz),uLod).rgb;
#endif
#else
 float a=ic(w,${BG('ic')}),k=ic(w,${BG('kap')}),ya=ic(w,${BG('yah')});
 if(a<1.&&k<1.&&ya<1.){al=textureGrad(s_dis,uvS(wq,${BG('dis')}),dx/163840.,dy/163840.).rgb;n=textureGrad(n_dis,uvN(w,${BG('dis')},1025.),dx/163840.,dy/163840.);}
 if(a>0.){vec3 q=textureGrad(s_ic,uvS(wq,${BG('ic')}),dx/40960.,dy/40960.).rgb;vec4 m=textureGrad(n_ic,uvN(w,${BG('ic')},1281.),dx/40960.,dy/40960.);al=a>=1.?q:mix(al,q,a);n=a>=1.?m:mix(n,m,a);}
 if(k>0.){vec3 q=textureGrad(s_kap,uvS(wq,${BG('kap')}),dx/20480.,dy/20480.).rgb;vec4 m=textureGrad(n_kap,uvN(w,${BG('kap')},641.),dx/20480.,dy/20480.);al=k>=1.?q:mix(al,q,k);n=k>=1.?m:mix(n,m,k);}
 if(ya>0.){vec3 q=textureGrad(s_yah,uvS(wq,${BG('yah')}),dx/43008.,dy/43008.).rgb;vec4 m=textureGrad(n_yah,uvN(w,${BG('yah')},1345.),dx/43008.,dy/43008.);al=ya>=1.?q:mix(al,q,ya);n=ya>=1.?m:mix(n,m,ya);}
 vec3 bl=a>.5?textureLod(s_ic,uvS(w,${BG('ic')}),3.).rgb:k>.5?textureLod(s_kap,uvS(w,${BG('kap')}),3.).rgb:ya>.5?textureLod(s_yah,uvS(w,${BG('yah')}),2.5).rgb:al;
#endif
 vec3 N=vec3(n.r*2.-1.,0.,n.g*2.-1.);N.y=sqrt(max(.04,1.-dot(N.xz,N.xz)));float su=smoothstep(.30,.16,n.b),ao=max(n.b,su),gol=n.a,eg=1.-N.y;
#if !defined(DIS)&&!defined(COK)
 al=clamp(al+(al-bl)*.5*exp(-d/6000.)*smoothstep(8000.,6000.,d),al*.65,al*1.22);
#endif
#ifdef ALANLI
 {vec4 a=texture2D(uAlN,((w-uAlB.xy+uAlB.z)/(2.*uAlB.z)*(uAlB.w-1.)+.5)/uAlB.w);vec2 e=(a.rg*255.-127.5)/127.*1.2;N=normalize(vec3(N.x/N.y-e.x,1.,N.z/N.y-e.y));gol*=a.a;eg=1.-N.y;ao*=.72+.28*a.a;
  float t=a.b*smoothstep(.15,.6,a.b+(e1.b-.5)*.5+(e2.g-.5)*.4);al=mix(al,vec3(.255,.196,.135)*(.72+.5*e2.b),t*.88);}
#endif
 float yesil=clamp((al.g-max(al.r,al.b)*.96)*14.,0.,1.);
 al*=mix(1.,.62+.76*e2.b,yo*.8)*(.88+.24*e3.a);
#ifndef COK
 vec4 e4=texture2D(uDet,w.yx/27.+kay.yx*.9);al*=mix(1.,.74+.52*e4.a*(.6+.8*e4.r),exp(-d/2200.)*.75);
#endif
#ifndef UZAK
 al*=mix(1.,.55+.9*mix(e1.r,e1.g,clamp(eg*5.,0.,1.)),yk*.9);
 /* bozkır çalıları: yamaçta ve öbek öbek */
 float ky=smoothstep(.07,.24,eg+(e1.g-.5)*.10),ca=texture2D(uZem,vec2(.8*w.x-.6*w.y,.6*w.x+.8*w.y)/57.).a*smoothstep(.34,.56,e2.g*.55+e2.a*.45)*(.30+.70*smoothstep(.004,.04,eg))*exp(-d/1800.)*(1.-su);
 al=mix(al,al*vec3(.34,.44,.26),min(ca*1.2,1.));
 /* yakın zemin: ot, toprak ve çakıl, kaya. İki farklı açı ve boyda örnek, gürültüyle karışır ki döşeme belli olmasın */
 float zk=exp(-d/75.),zh=.45;if(d<220.){mat2 M=mat2(.799,.602,-.602,.799);vec2 a1=w/3.1,a2=M*w/4.7+.37;float q=smoothstep(.40,.60,e1.b*.55+e4.a*.45);vec4 z=mix(textureGrad(uZem,a1,dx/3.1,dy/3.1),textureGrad(uZem,a2,M*dx/4.7,M*dy/4.7),q);
  float ot=clamp(yesil*1.2+smoothstep(.42,.60,e1.a*.5+e4.r*.5),0.,1.)*(1.-ky),tp=(1.-ot)*(1.-ky);zh=z.r*ot+z.g*tp+z.b*ky;float zi=zh;if(d<95.)zi=dot(vec3(ot,tp,ky),q>.5?textureGrad(uZem,a2+M*uGun.xz*.007,M*dx/4.7,M*dy/4.7).rgb:textureGrad(uZem,a1+uGun.xz*.009,dx/3.1,dy/3.1).rgb);
  al*=mix(vec3(1.),(ot*vec3(.86,1.,.74)+tp*vec3(1.10,1.,.88)+ky*vec3(1.))*(.42+1.28*zh)*clamp(1.+(zh-zi)*2.2,.5,1.7),zk);}
 al*=mix(1.,.8+.45*smoothstep(.25,.8,e1.b*e2.r*2.),yk*yesil);
#endif
 N=normalize(N+vec3(e1.r-e1.b,0.,e1.g-e1.a)*(.5*yk+.0)+vec3(e2.r-e2.b,0.,e2.g-e2.a)*(.32+eg)*yo*(1.-su)*.8);
 float pz=.0;
#ifdef EK
#ifdef UZAK
 float zp=1.;
#else
 /* asfalt ve betonun ince çakılı */ float zp=1.;if(d<120.)zp=mix(1.,.70+.68*textureGrad(uZem,w/1.7,dx/1.7,dy/1.7).g,exp(-d/30.));
#endif
 /* havaalanı */
 vec2 ph=w-vec2(${f1(PIST.x)},${f1(PIST.z)});vec2 p=vec2(ph.x*${f1(PIST.ux)}+ph.y*(${f1(PIST.uz)}),-ph.x*(${f1(PIST.uz)})+ph.y*${f1(PIST.ux)});
 if(max(abs(p.x)/2100.,abs(p.y)/700.)<1.&&d<30000.){float f=max(fwidth(p.x)+fwidth(p.y),.02)*.5;vec2 q=vec2(abs(p.x),p.y);
  float tk=kutu(p,vec2(0.,-160.),vec2(1700.,11.5),f);for(int i=0;i<5;i++){float x=i==0?-1489.:i==1?-829.:i==2?-285.:i==3?925.:1489.;tk=max(tk,kutu(p,vec2(x,-124.),vec2(11.5,125.),f));}
  float apr=max(kutu(p,vec2(-1235.,-319.),vec2(420.,65.),f),kutu(p,vec2(755.,-319.),vec2(870.,75.),f));apr=max(apr,kutu(p,vec2(-1235.,181.),vec2(200.,55.),f));tk=max(tk,max(kutu(p,vec2(-1311.,75.),vec2(12.,60.),f),kutu(p,vec2(-1055.,75.),vec2(12.,60.),f)));
  float ps=kutu(p,vec2(0.),vec2(1560.,30.),f),as=kutu(p,vec2(0.),vec2(1500.,22.5),f);
  vec2 jo=abs(fract(p/7.5)-.5)*7.5;float jn=smoothstep(3.75-.05-f,3.75,max(jo.x,jo.y))*exp(-f*1.6);
  vec3 bet=vec3(.42,.415,.395)*zp*(.84+.3*e2.b)*(.92+.16*e1.r)*(1.-.35*jn)*(1.-.22*smoothstep(.55,.85,e2.r*e2.g*2.4));
  vec3 asf=vec3(.082,.083,.087)*(.75+.5*e1.r)*(.8+.4*e2.b)*zp;
  al=mix(al,bet,apr);al=mix(al,asf*1.35,tk);
  float ts=kutu(vec2(p.x,p.y),vec2(0.,-160.),vec2(1690.,.12+f*.35),f)*min(1.,.24/(f*2.+.24)*2.);al=mix(al,vec3(.62,.42,.03),ts*.85);
  al=mix(al,asf*1.5,ps);
  float lst=exp(-pow(p.y/6.5,2.))*exp(-pow((q.x-1130.)/330.,2.));vec3 pa=asf*(1.-.5*lst)*(.93+.14*step(.5,fract(p.x/60.)));
  float bz=0.;bz=max(bz,kutu(vec2(mod(p.x,60.)-30.,p.y),vec2(0.),vec2(15.,.45),f)*step(q.x,1390.));bz=max(bz,step(20.6,abs(p.y))*step(abs(p.y),21.5));
  float bk=mod(abs(p.y)-1.8,3.6);bz=max(bz,kutu(vec2(q.x,bk),vec2(1470.,1.8),vec2(15.,.9),f)*step(abs(p.y),20.)*step(1.8,abs(p.y)));
  bz=max(bz,kutu(vec2(q.x,abs(p.y)),vec2(1100.,8.),vec2(30.,3.),f));for(int i=0;i<3;i++){float y=abs(p.y);bz=max(bz,(kutu(vec2(q.x,y),vec2(1350.-float(i)*300.*step(.5,float(i)),4.6),vec2(11.,.9),f)+kutu(vec2(q.x,y),vec2(1350.-float(i)*300.*step(.5,float(i)),7.6),vec2(11.,.9),f)*step(float(i),1.5)));}
  vec2 nu=vec2(p.y*(p.x>0.?-1.:1.)/11.+.5,(1441.-q.x)/18.);if(nu.x>0.&&nu.x<1.&&nu.y>0.&&nu.y<1.)bz=max(bz,texture2D(uPist,vec2((nu.x+(p.x>0.?1.:0.))*.5,nu.y)).r);
  pa=mix(pa,vec3(.62)*(.72+.4*e1.r)*(1.-.45*lst),clamp(bz,0.,1.)*.92);al=mix(al,pa,as);pz=max(max(as,ps),max(tk,apr));
  vec2 gz=vec2(p.x,p.y);float ci=(1.-pz)*step(max(abs(p.x)-1700.,abs(p.y+90.)-330.),0.);al=mix(al,vec3(.135,.150,.070)*(.6+.8*e1.r)*(.75+.5*e2.b),ci*.55);
  N=normalize(mix(N,vec3(0.,1.,0.)+vec3(e1.r-e1.b,0.,e1.g-e1.a)*.05*yk,pz));ao=mix(ao,1.,pz);}
 /* Yahyalı sokakları: r asfalt, g taş döşeme, b çizgi (düşük değer: bina altı) */
 {vec2 u=(w-vec2(${f1(YOL.x)},${f1(YOL.z)}))/${f1(2 * YOL.s)}+.5;if(max(abs(u.x-.5),abs(u.y-.5))<.499&&d<16000.){vec3 y=textureGrad(uYol,u,dx/${f1(2 * YOL.s)},dy/${f1(2 * YOL.s)}).rgb;vec2 jo=abs(fract(w/2.4)-.5);float jn=smoothstep(.44,.5,max(jo.x,jo.y))*exp(-d/160.);
  al=mix(al,vec3(.33,.305,.27)*(.8+.35*e1.r)*(.85+.3*e2.b)*(1.-.35*jn),y.g*.92);al=mix(al,vec3(.092,.092,.096)*(.75+.5*e1.r)*(.8+.4*e2.b),smoothstep(.1,.8,y.r)*.94);al=mix(al,vec3(.58),smoothstep(.35,.95,y.b)*.8);}}
#endif
 /* kar */
 float kr=smoothstep(uKar-170.,uKar+230.,vH+(e3.r-.5)*620.+(e2.a-.5)*170.*yo-eg*900.+N.z*-120.)*(1.-smoothstep(.34,.52,eg+(e2.g-.5)*.18*yo))*(1.-pz)*(1.-su);
 al=mix(al,vec3(.80,.83,.87)*(.94+.1*e2.b)
#ifndef UZAK
  *mix(1.,.82+.36*e1.g,yk)*(1.+(zh-.45)*.22*zk)
#endif
  ,kr);
 float bg=bulutGolge(W),gs=gol*bg;
#ifndef UZAK
 if(uGolV>.5&&d<400.){vec4 s=uGolM*vec4(vR,1.);vec3 c=s.xyz/s.w;if(c.x>0.&&c.x<1.&&c.y>0.&&c.y<1.){float g=0.;vec2 t=vec2(1./1024.);float ra=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)*6.283;for(int i=0;i<8;i++){float q=ra+float(i)*2.4;vec2 o=vec2(cos(q),sin(q))*sqrt((float(i)+.5)/8.)*2.4;g+=step(min(c.z,.9999)-.0015,unp(texture2D(uGolH,c.xy+o*t)));}gs*=g*.125;}}
#endif
#ifndef UZAK
#ifdef KASKAD
 if(d<3200.)gs*=esyaGolge(vR,vec3(0.,1.,0.));
#endif
#ifdef TEMAS
 if(uTemC.w>0.){vec2 t=(w-uTemC.xy)*uTemC.z*.5+.5;float g=texture2D(uTem,t).r,y=texture2D(uTem,t,3.2).r,k=uTemC.w*smoothstep(.5,.40,max(abs(t.x-.5),abs(t.y-.5)));gs*=1.-.88*g*k;ao*=1.-.5*y*k;}
#endif
#endif
 vec3 V=-vR/d;float nl=max(dot(N,uGun),0.);vec3 am=uAmb*ao*(.55+.45*N.y)+uGunR*al*.10*(1.-N.y)*gs;
 vec3 c=al*(uGunR*nl*gs+am);
 vec3 hf=normalize(V+uGun);float nh=max(dot(N,hf),0.);c+=uGunR*gs*nl*(kr*.10*pow(nh,24.)+pz*.055*pow(nh,40.));
 if(su>.01){vec2 t=uSure*vec2(.03,.021);vec3 sn=normalize(vec3((texture2D(uDet,w/23.+t).rg+texture2D(uDet,w/61.-t*.6).ba-1.)*.14*exp(-d/9000.),1.).xzy);vec3 R=reflect(-V,sn);R.y=abs(R.y);float fr=.02+.98*pow(1.-max(dot(sn,V),0.),5.);
  float gl=pow(max(dot(R,uGun),0.),mix(900.,160.,exp(-d/6000.)));vec3 sc=vec3(.012,.034,.036)*(uGunR*.6+uAmb)*1.1+gok(R)*fr+uGunR*gl*9.*bg*gol*fr*8.;c=mix(c,sc,su);}
 c=hava(c,vR);gl_FragColor=vec4(c,d*.001);}`;

/* ---- gökyüzü küresi (tam ekran) ---- */
const TV = `varying vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,.99999,1.);}`;
const GF = GLSL + `varying vec2 vU;uniform mat4 uTers;uniform float uSirrus;
void main(){vec4 q=uTers*vec4(vU*2.-1.,1.,1.);vec3 d=normalize(q.xyz);vec3 c=gok(d);float s=dot(d,uGun),ep=max(0.,d.y);
 if(d.y>.015&&uSirrus>.01){float t=(9200.-uKam.y)/d.y;vec2 p=(uKam.xz+d.xz*t);float a=texture2D(uDet,p/vec2(74000.,31000.)+uRuzgar*.6).a,b=texture2D(uDet,(p+vec2(a*2600.))/vec2(21000.,5200.)).b,e=texture2D(uDet,p/vec2(6400.,1900.)).r;float ci=smoothstep(.62,1.12,a*.80+b*.34+e*.14)*uSirrus*smoothstep(.015,.14,d.y);c=mix(c,uGunR*.55*(1.+2.2*pow(max(s,0.),18.))+uAmb*.8,ci*.62);}
 float dk=smoothstep(.999945,.999972,s);c+=uGunR*(dk*260.+pow(max(s,0.),1400.)*3.+pow(max(s,0.),90.)*.10)*smoothstep(-.02,.01,d.y);gl_FragColor=vec4(c,900.);}`;

/* ---- hacimsel bulut ---- */
export const BT = { alt: 2650, ust: 4150 };
const CF = GLSL + `precision highp sampler3D;varying vec2 vU;uniform mat4 uTers,uEskiPV;uniform sampler2D uSahne,uEski;uniform sampler3D uG3;uniform float uKare,uAdim,uKaris;uniform vec3 uEskiK;
const float A=${BT.alt}.,B=${BT.ust}.;
float yog(vec3 p,float lod){float h=(p.y-A)/(B-A);if(h<=0.||h>=1.)return 0.;vec2 q=p.xz/36000.+uRuzgar;vec4 m=texture2D(uHarita,q);float ct=1.-uKapal,cv=smoothstep(ct,ct+.26,m.r);if(cv<=.001)return 0.;
 float us=mix(.32,1.,m.g*cv),pr=smoothstep(0.,.07,h)*smoothstep(us,us*.45,h);vec3 r=p/vec3(3900.,3300.,3900.)+vec3(uRuzgar.x*6.,0.,uRuzgar.y*6.);float b=texture(uG3,r).r;float y=clamp((b-(1.-cv*pr*1.05))/max(cv,.15)*1.5,0.,1.);if(y<=0.)return 0.;
 if(lod<.5){float e=texture(uG3,p/vec3(720.)+vec3(0.,uSure*.004,0.)).g;y=clamp(y-(1.-e)*.42*(1.-y)*mix(1.2,.7,h),0.,1.);}return y*(.55+.9*h);}
float hg(float c,float g){return (1.-g*g)/(12.566*pow(1.+g*g-2.*g*c,1.5));}
void main(){vec4 q4=uTers*vec4(vU*2.-1.,1.,1.);vec3 d=normalize(q4.xyz);float mz=texture2D(uSahne,vU).a*1000.;if(mz<250.)mz=9e5;
 float t0,t1;if(abs(d.y)<1e-4)d.y=1e-4;float a=(A-uKam.y)/d.y,b=(B-uKam.y)/d.y;t0=max(min(a,b),0.);t1=max(a,b);t1=min(t1,min(mz,t0+34000.));t1=min(t1,60000.);
 vec4 o=vec4(0.,0.,0.,1.);float od=t0;
 if(t1>t0){float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy+uKare*5.588238,vec2(.06711056,.00583715))));
  float cs=dot(d,uGun),fz=mix(hg(cs,.72),hg(cs,-.22),.38)+.5*hg(cs,.95)*.25;float t=t0,ts=0.,tw=0.;vec3 L=vec3(0.);float Tr=1.;float ad=max((t1-t0)/uAdim,70.);t+=ad*ig;
  for(int i=0;i<72;i++){if(t>t1||Tr<.02)break;vec3 p=uKam+d*t;float s=max(ad*.55,t*.012+55.);float y=yog(p,0.);
   if(y>.002){float se=y*.0125;float g=0.,l=60.;vec3 lp=p;for(int j=0;j<4;j++){lp+=uGun*l;g+=yog(lp,1.)*l;l*=1.9;}g*=.0125;
    float h=clamp((p.y-A)/(B-A),0.,1.),be=exp(-g)*1.15+.62*exp(-g*.24)+.26*exp(-g*.06),pw=1.-exp(-se*260.);
    vec3 S=uGunR*3.1416*be*fz*mix(1.,pw,.4)*2.7+uAmb*(.62+.85*h)*1.15;float dt=exp(-se*s);L+=Tr*(1.-dt)*S;float wq=Tr*(1.-dt);ts+=t*wq;tw+=wq;Tr*=dt;t+=s;}
   else t+=s*(texture2D(uHarita,p.xz/36000.+uRuzgar).r<1.-uKapal-.05?2.6:1.25);}
  if(tw>0.){od=ts/tw;L=hava(L/tw,d*od)*tw;float son=smoothstep(56000.,30000.,od);L*=son;Tr=mix(1.,Tr,son);}
  o=vec4(L,Tr);}
 vec3 wp=uKam+d*max(od,800.);vec4 e=uEskiPV*vec4(wp-uEskiK,1.);vec2 eu=e.xy/e.w*.5+.5;if(e.w>0.&&eu.x>0.&&eu.x<1.&&eu.y>0.&&eu.y<1.){vec4 es=texture2D(uEski,eu);float f=uKaris*(1.-min(1.,abs(es.a-o.a)*.35));o=mix(o,es,f);}
 gl_FragColor=o;}`;

/* ---- parlama ve son görüntü ---- */
const PF = `varying vec2 vU;uniform sampler2D uT;uniform vec2 uP;uniform float uE;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=(vec2(i&1,i>>1)-.5)*2.;c+=min(texture2D(uT,vU+o*uP).rgb,vec3(60.));}c*=.25;if(uE>0.){float l=max(c.r,max(c.g,c.b));c*=max(0.,l-uE)/max(l,1e-4);}gl_FragColor=vec4(c,1.);}`;
const YF = `varying vec2 vU;uniform sampler2D uT,uA;uniform vec2 uP;void main(){vec3 c=vec3(0.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)c+=texture2D(uT,vU+vec2(i,j)*uP).rgb*(i==0?2.:1.)*(j==0?2.:1.);gl_FragColor=vec4(texture2D(uA,vU).rgb+c/16.*.85,1.);}`;
const SF = `varying vec2 vU;uniform sampler2D uS,uB,uC;uniform vec2 uCP,uGE,uSP;uniform float uPoz,uG,uKr,uSure,uSis,uKirmizi;uniform vec3 uSisR,uGR;
vec3 ton(vec3 x){const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(b*x,0.,1.);}
void main(){vec4 s=texture2D(uS,vU);vec4 k=vec4(0.);for(int i=0;i<4;i++)k+=texture2D(uC,vU+(vec2(i&1,i>>1)-.5)*uCP);k*=.25;vec3 c=s.rgb;
 vec3 n=(texture2D(uS,vU+vec2(uSP.x,0.)).rgb+texture2D(uS,vU-vec2(uSP.x,0.)).rgb+texture2D(uS,vU+vec2(0.,uSP.y)).rgb+texture2D(uS,vU-vec2(0.,uSP.y)).rgb)*.25;c=max(c+clamp((c-n)*.22,-.12,.12),0.);
 if(s.a>.25)c=c*k.a+k.rgb;c=mix(c,uSisR,uSis*smoothstep(.0,.35,s.a));c+=texture2D(uB,vU).rgb*.055;
 if(uGE.x>-9.){vec2 h=vU-uGE;h.x*=uSP.y/uSP.x;float r=length(h);c+=uGR*(.055/(1.+r*r*60.)+.03*exp(-abs(h.y)*60.)*exp(-abs(h.x)*3.5));vec2 g=(.5-uGE)*2.;for(int i=0;i<4;i++){float f=.55+float(i)*.42;vec2 q=vU-(uGE+g*f);q.x*=uSP.y/uSP.x;float z=.018+.022*float(i&1)+.03*step(2.5,float(i));c+=uGR*vec3(.5+.3*float(i&1),.7,.55+.2*float(i>>1))*.006*smoothstep(z,z*.8,length(q));}}
 c=ton(c*uPoz*1.0);vec2 v=vU-.5;float r=dot(v,v);c*=1.-r*.42;float gr=smoothstep(1.-uG*1.25,1.15-uG*.75,r*2.2+.12);c=mix(c,vec3(dot(c,vec3(.33)))*.5,uG>.01?gr*.6:0.);c*=uG>.01?1.-gr*min(1.,uG*1.1):1.;c=mix(c,vec3(.45,.02,.02),uKirmizi*smoothstep(.05,.5,r));
 c=mix(1.055*pow(c,vec3(1./2.4))-.055,12.92*c,step(c,vec3(.0031308)));float z=fract(sin(dot(gl_FragCoord.xy+uSure*61.,vec2(12.9898,78.233)))*43758.5453);c+=(z-.5)*.016;c*=uKr;gl_FragColor=vec4(c,1.);}`;

export class Cizer {
  constructor(tuval, ayar) { const r = this.r = new T.WebGLRenderer({ canvas: tuval, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false, alpha: false }); r.autoClear = false; r.outputColorSpace = T.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.info.autoReset = false; this.ayar = ayar; Object.assign(AYAR, ayar); const gl = r.getContext(); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); let ms = 0; try { const s = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES); ms = s && s.length ? Math.max(...s) : 0; } catch { } this.ms = Math.min(4, ms);
    this.sahne = new T.Scene(); this.kam = new T.PerspectiveCamera(60, 1, 1, 1000); this.gok = new Gok(); U.uGok.value = this.gok.t;
    U.uDet.value = doku2([gerdir(fbm2(512, 32, 4, 11)), gerdir(fbm2(512, 12, 5, 21, true)), gerdir(fbm2(512, 9, 5, 31)), gerdir(fbm2(512, 5, 6, 41))], 512); { const a = gerdir(fbm2(256, 5, 5, 77)), b = gerdir(fbm2(256, 7, 3, 99)); U.uHarita.value = doku2([a, b, b, a], 256); }
    const M = (f, u, v = TV) => new T.ShaderMaterial({ uniforms: u, vertexShader: v, fragmentShader: f, depthTest: false, depthWrite: false }); this.uTers = { value: new T.Matrix4() }; const ucgen = new T.BufferGeometry(); ucgen.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.gm = M(GF, { ...U, uTers: this.uTers, uSirrus: { value: .25 } }); this.gm.depthTest = true; /* gök, araziden sonra: yalnız açık kalan yerde hesaplanır */ const g = new T.Mesh(ucgen, this.gm); g.frustumCulled = false; g.renderOrder = -1; g.layers.set(1); this.sahne.add(g);
    this.cm = M(CF, { ...U, uTers: this.uTers, uEskiPV: { value: new T.Matrix4() }, uEskiK: { value: new T.Vector3() }, uSahne: { value: null }, uEski: { value: null }, uG3: { value: bulutDoku() }, uKare: { value: 0 }, uAdim: { value: 40 }, uKaris: { value: .86 } });
    this.pm = M(PF, { uT: { value: null }, uP: { value: new T.Vector2() }, uE: { value: 0 } }); this.ym = M(YF, { uT: { value: null }, uA: { value: null }, uP: { value: new T.Vector2() } }); this.sm = M(SF, { uS: { value: null }, uB: { value: null }, uC: { value: null }, uCP: { value: new T.Vector2() }, uSP: { value: new T.Vector2() }, uGE: { value: new T.Vector2(-10, 0) }, uGR: { value: new T.Vector3() }, uPoz: { value: 1 }, uG: { value: 0 }, uKr: { value: 1 }, uSure: U.uSure, uSis: { value: 0 }, uSisR: { value: new T.Vector3() }, uKirmizi: { value: 0 } });
    this.tam = new T.Mesh(ucgen, this.sm); this.tam.frustumCulled = false; this.ts = new T.Scene(); this.ts.add(this.tam); this.tk = new T.Camera(); this.olcek = 1; this.kare = 0; this.pv = new T.Matrix4(); this.isikKur(); this.gecisKur(); this.golge = new Golge(r, this.sahne); }
  /* Karo tabanlı ekran kartında uzak, yakın ve gölge geçişleri hedefi boşuna bellekle alıp vermesin: gölge baştan çizilir, ara çözme atlanır, derinlik belleğe yazılmaz.
     three r160 her render() sonunda çok örnekli hedefi renk ve derinliğiyle çözer; bu yüzden ilk geçişte örnek sayısı gizlenir. */
  gecisKur() { const r = this.r, g = r.shadowMap, asil = g.render; g.render = (L, s, k) => { const m = k.layers.mask; if (this.golgeSira) { const rt = this.rt; this.golgeSec(s); k.layers.mask = 5; g.needsUpdate = true; rt.samples = this.rtMs; asil.call(g, L, s, k); rt.samples = 0; k.layers.mask = m; r.setClearColor(0, 1); r.clear(true, true, false); r.getContext().depthRange(.5, 1); } }; }
  /* Uçağın gölge haritasına yalnız iz bırakacak kadar büyük parçalar çizilir. Her uçak bir kez taranır. */
  golgeSec(s) { const L = this.taranan ||= new WeakSet, e = this.ayar.golgeEsik ?? .4; for (const o of s.children) if (!L.has(o)) { L.add(o); if (o.isGroup) o.traverse(m => { if (!m.isMesh || !m.castShadow) return; const g = m.geometry; g.boundingSphere || g.computeBoundingSphere(); if (g.boundingSphere.radius * m.scale.x < e) m.castShadow = false; }); } }
  isikKur() { const l = this.gunIsik = new T.DirectionalLight(0xffffff, 1); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); const c = l.shadow.camera; c.left = c.bottom = -11; c.right = c.top = 11; c.near = 1; c.far = 120; l.shadow.bias = -.0006; l.shadow.normalBias = .03; l.layers.enableAll(); this.sahne.add(l, l.target); }
  boyut(w, h, dpr) { this.W = w; this.H = h; this.dpr = dpr; const s = this.olcek * dpr, W = Math.max(16, Math.round(w * s)), H = Math.max(16, Math.round(h * s)); this.r.setPixelRatio(1); this.r.setSize(Math.round(w * dpr), Math.round(h * dpr), false); const R = (a, b, o = {}) => new T.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: false, ...o }); for (const x of this.hed || []) x.dispose(); this.rt = R(W, H, { depthBuffer: true, samples: this.ayar.msaa ? this.ms : 0 }); const k = this.ayar.bulutOlcek; this.c0 = R(W / k, H / k); this.c1 = R(W / k, H / k); { const B = this.ayar.parlama || [2, 4, 8, 16, 32]; this.b = B.map(q => R(W / q, H / q)); this.b2 = B.slice(0, -1).map(q => R(W / q, H / q)); } this.hed = [this.rt, this.c0, this.c1, ...this.b, ...this.b2]; this.kam.aspect = w / h; this.ilk = true; }
  /* Gölgelendiriciler yükleme ekranında, tarayıcının arka planında derlenir. Yapılmazsa hepsi ilk karede derlenir ve oyun saniyelerce donar. */
  async isit() { const r = this.r, s = new T.Scene, L = [this.cm, this.pm, this.ym, this.sm]; for (const m of L) s.add(new T.Mesh(this.tam.geometry, m)); this.isindi = 1; await Promise.race([Promise.all([r.compileAsync(this.sahne, this.kam), r.compileAsync(s, this.tk)]), new Promise(b => setTimeout(b, 2e4))]); s.clear(); }
  gunes(yuk, az, pus) { const e = yuk * Math.PI / 180, a = az * Math.PI / 180; isik.yon.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); U.uPus.value = pus; this.gok.kur(1500, pus); const l = this.gunIsik; const m = Math.max(isik.gun.x, isik.gun.y, isik.gun.z); l.color.setRGB(isik.gun.x / m, isik.gun.y / m, isik.gun.z / m, T.LinearSRGBColorSpace); l.intensity = m * Math.PI; this.poz = .92 / Math.pow(Math.max(.10, isik.gun.y * Math.max(.18, isik.yon.y) * .33 + isik.amb.y * .55), .62) * .62; }
  gecir(m, h) { this.tam.material = m; this.r.setRenderTarget(h); this.r.render(this.ts, this.tk); }
  ciz(yakin, sure, o) { const r = this.r, k = this.kam; if (!this.isindi) { this.isindi = 1; r.compile(this.sahne, k); /* gölgelendiriciler oyun başlamadan derlenir, uçarken takılma olmaz */ } r.info.reset(); k.updateMatrixWorld(); this.golge.guncelle(k, AYAR.surum || 0); U.uSure.value = sure; U.uKam.value.copy(k.position); this.gok.guncelle(k.position.y); const P = (n, f) => { k.near = n; k.far = f; k.updateProjectionMatrix(); }; k.updateMatrixWorld();
    P(yakin, 3e5); const V = k.matrixWorldInverse.clone(); V.elements[12] = V.elements[13] = V.elements[14] = 0; const pv = this.pv.clone().multiplyMatrices(k.projectionMatrix, V); this.uTers.value.copy(pv).invert(); { const th = Math.tan(k.fov * Math.PI / 360); /* ekran köşesi merkezden daha uzağı görür: yakın geçiş oraya kadar yetişmeli, yoksa arada delik kalır */ o.arazi.sec(k, 2600, 2600 * Math.sqrt(1 + th * th * (1 + k.aspect * k.aspect)) + 120); } o.hazirla?.();
    /* uzak geçiş derinliğin arka yarısına, yakın geçiş ön yarısına yazar; arada temizlik gerekmez */
    const gl = r.getContext(), rt = this.rt, ms = this.rtMs = rt.samples; r.setRenderTarget(rt); if (ms) r.properties.get(rt).__ignoreDepthValues = true; rt.samples = 0; k.layers.set(1); P(2600, 3e5); r.shadowMap.autoUpdate = false; this.golgeSira = 1; r.render(this.sahne, k); this.golgeSira = 0;
    rt.samples = ms; k.layers.set(2); k.layers.enable(0); P(yakin, 2720); gl.depthRange(0, .5); r.render(this.sahne, k); gl.depthRange(0, 1);
    if (this.ayar.bulut && U.uKapal.value > .03) { const u = this.cm.uniforms; u.uSahne.value = this.rt.texture; u.uEski.value = this.c1.texture; u.uKare.value = this.kare % 64; u.uKaris.value = this.ilk ? 0 : .87; u.uAdim.value = this.ayar.bulutAdim; this.gecir(this.cm, this.c0); u.uEskiPV.value.copy(pv); u.uEskiK.value.copy(k.position); const t = this.c0; this.c0 = this.c1; this.c1 = t; this.ilk = false; } else if (!this.bos) { r.setRenderTarget(this.c1); r.setClearColor(0, 1); }
    if (!this.parlamaKapali) { const u = this.pm.uniforms; let s = this.rt; u.uE.value = 1.6; for (const h of this.b) { u.uT.value = s.texture; { const q = s.width / h.width > 3 ? 1 : .5; u.uP.value.set(q / s.width, q / s.height); } this.gecir(this.pm, h); s = h; u.uE.value = 0; } const y = this.ym.uniforms; for (let i = this.b2.length - 1; i >= 0; i--) { y.uT.value = s.texture; y.uA.value = this.b[i].texture; y.uP.value.set(1 / s.width, 1 / s.height); this.gecir(this.ym, this.b2[i]); s = this.b2[i]; } }
    const u = this.sm.uniforms; u.uS.value = this.rt.texture; u.uB.value = this.b2[0].texture; u.uC.value = this.c1.texture; u.uCP.value.set(1 / this.c1.width, 1 / this.c1.height); u.uSP.value.set(1 / this.rt.width, 1 / this.rt.height); u.uPoz.value = this.poz * (o.poz || 1); const g = new T.Vector4(isik.yon.x, isik.yon.y, isik.yon.z, 1).applyMatrix4(pv); if (g.w > 0 && o.gunesGorunur > .01 && Math.abs(g.x / g.w) < 1.3 && Math.abs(g.y / g.w) < 1.3) { u.uGE.value.set(g.x / g.w * .5 + .5, g.y / g.w * .5 + .5); u.uGR.value.copy(isik.gun).multiplyScalar(o.gunesGorunur); } else u.uGE.value.x = -10; this.gecir(this.sm, null); this.kare++; }
}
/* bulut yoğunluğu: işlemcide yaklaşık, uçağın bulutta olup olmadığı için */
export function haritaOku(x, z) { const t = U.uHarita.value.image, n = t.width, u = ((x / 36000 + U.uRuzgar.value.x) % 1 + 1) % 1, v = ((z / 36000 + U.uRuzgar.value.y) % 1 + 1) % 1; return t.data[((v * n | 0) * n + (u * n | 0)) * 4] / 255; }
