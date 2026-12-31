/* Futbolcu gövdeleri: parçalar tek seferde çizilir (InstancedMesh), duruş eklem açılarından hesaplanır. Yüz +z'ye bakar. */
import * as T from '../lib/three.module.min.js';
import { KOD, ALAN, cl } from './mac.js?v=4';
import { NO, renk } from './takim.js?v=1';
export const BUY = 1.28; /* telefonda seçilsin diye gerçeğinden iri */
const uzuv = (r1, r2, l) => { const g = new T.CapsuleGeometry(1, 1, 3, 7); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = cl(.5 - y / 3 * 1, 0, 1), r = r1 + (r2 - r1) * t, u = y > .5 ? (y - .5) * r1 : y < -.5 ? -l + (y + .5) * r2 : -(.5 - y) * l; p.setXYZ(i, p.getX(i) * r, u, p.getZ(i) * r); } g.computeVertexNormals(); return g; };
const govde = () => { const g = new T.LatheGeometry([[.001, -.05], [.15, -.05], [.158, .05], [.182, .25], [.205, .4], [.19, .49], [.1, .55], [.06, .57], [.001, .575]].map(a => new T.Vector2(...a)), 14, Math.PI / 2); g.scale(1, 1, .68); return g; };
const ayak = () => { const g = new T.SphereGeometry(1, 8, 6); g.scale(.058, .05, .125); g.translate(0, -.045, .05); return g; };
const TEN = ['#e8b78f', '#c98f63', '#dba27a', '#8d5a3a', '#f0c8a4', '#b87b50'], SAC = ['#1b1512', '#3a2416', '#0f0f11', '#5b3a1e', '#24262b', '#8a5a2b'];

export function formaDoku(t, f, no) {
  const [a, b] = renk(t, f), c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), des = ['kusak', 'bant', 'halka', 'dalga'][t]; g.fillStyle = a; g.fillRect(0, 0, 256, 128); g.fillStyle = b;
  if (des === 'kusak') for (const x of [0, 128]) { g.beginPath(); g.moveTo(x + 18, 0); g.lineTo(x + 50, 0); g.lineTo(x + 112, 128); g.lineTo(x + 80, 128); g.fill(); }
  if (des === 'bant') g.fillRect(0, 34, 256, 30); if (des === 'halka') for (let y = 14; y < 128; y += 36) g.fillRect(0, y, 256, 17);
  if (des === 'dalga') { g.strokeStyle = b; g.lineWidth = 11; for (const y of [30, 54, 78]) { g.beginPath(); for (let x = 0; x <= 256; x += 4) g.lineTo(x, y + Math.sin(x / 256 * Math.PI * 16) * 7); g.stroke(); } }
  /* sırt ve göğüs numarası */ g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; for (const [x, p] of [[64, 74], [192, 40]]) { g.font = `800 ${p}px "Sofia Sans Extra Condensed","Arial Narrow",sans-serif`; g.save(); g.translate(x, p > 50 ? 66 : 52); g.scale(1.25, 1); const ac = t === 2 || f; g.strokeStyle = ac && f && t !== 2 ? a : t === 2 ? (f ? a : a) : a; g.lineWidth = p * .24; g.strokeText(no, 0, 0); g.fillStyle = f && t !== 2 ? b : t === 2 ? b : '#fff'; g.fillText(no, 0, 0); g.restore(); }
  const d = new T.CanvasTexture(c); d.colorSpace = T.SRGBColorSpace; d.anisotropy = 4; return d;
}
const E = new T.Euler(), Q = new T.Quaternion(), V = new T.Vector3(), B1 = new T.Vector3(1, 1, 1), kok = new T.Matrix4(), ek = new T.Matrix4(), m1 = new T.Matrix4(), m2 = new T.Matrix4(), S = new T.Matrix4();
const bag = (o, a, x, y, z, rx, ry, rz) => o.multiplyMatrices(a, ek.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), B1));
/* duruş: 0 kalça y, 1 öne eğim, 2 yana eğim, 3-6 sol kalça, diz, sağ kalça, diz, 7-9 sol kol (öne, yana, dirsek), 10-12 sağ kol, 13 bel dönüşü */
/* Vuruş, sağ ayak: süreler topun çıkışına göre. Gerilme, dizin açılması, topun içinden geçiş, savrulma, yere basış. Kollar bacakların tersine döner. */
const VT = [-.13, -.07, -.025, 0, .045, .11, .19, .31, .45], VURUS = [
  [.87, .86, .85, .86, .9, .93, .92, .89, .88], [.12, -.06, .02, .08, .02, -.1, -.06, .1, .16], [0, -.1, -.17, -.18, -.16, -.1, -.04, 0, 0],
  [-.5, -.55, -.35, -.16, .02, .2, .32, .25, -.1], [.5, .3, .34, .36, .26, .16, .22, .7, .8], [.4, .9, .35, -.32, -.95, -1.4, -1.2, -.5, -.2], [.6, 1.6, 1.35, .6, .1, .06, .45, .7, .4],
  [.5, .75, .35, -.05, -.6, -1.05, -.95, -.4, .1], [.55, .95, 1.05, .95, .75, .5, .38, .22, .14], [-.6, -.3, -.22, -.25, -.4, -.55, -.7, -.8, -.8], [-.5, -.6, -.15, .25, .6, .75, .55, .1, -.2], [-.28, -.4, -.52, -.6, -.66, -.58, -.4, -.2, -.14], [-.7, -.5, -.4, -.35, -.3, -.35, -.5, -.7, -.8],
  [.35, .55, .28, 0, -.28, -.45, -.34, -.1, 0]], DUZ = [.88, .1, 0, 0, .2, 0, .2, 0, .14, -.6, 0, -.14, -.6, 0], VK = new Float32Array(14), ES = [0, 1, 2, 5, 6, 3, 4, 10, 11, 12, 7, 8, 9, 13], EI = [1, 1, -1, 1, 1, 1, 1, 1, -1, 1, 1, -1, 1, -1];
const egim = (a, b, h, k) => a * b <= 0 ? 0 : (h + k) * 3 / ((2 * k + h) / a + (k + 2 * h) / b);
/* anahtarların içinden durmadan geçen eğri */
function vurusta(t) { let i = 0; while (i < VT.length - 2 && t >= VT[i + 1]) i++; const h = VT[i + 1] - VT[i], u = cl((t - VT[i]) / h, 0, 1), u2 = u * u, u3 = u2 * u; for (let n = 0; n < 14; n++) { const K = VURUS[n], a = K[i], b = K[i + 1], d = (b - a) / h, hl = i ? VT[i] - VT[i - 1] : 0, hr = i < VT.length - 2 ? VT[i + 2] - VT[i + 1] : 0, m = hl ? egim((a - K[i - 1]) / hl, d, hl, h) : d, e = hr ? egim(d, (K[i + 2] - b) / hr, h, hr) : d; VK[n] = (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * m + (3 * u2 - 2 * u3) * b + (u3 - u2) * h * e; } return VK; }
function durus(P, kod, kt, faz, hiz, vur, e) {
  const a = Math.min(1, hiz / 6.2), s = Math.sin(faz), c = Math.cos(faz), n = Math.sin(kt * 2.2) * .03; P[0] = .9 - a * .03 + Math.abs(s) * .05 * a; P[1] = .06 + a * .2; P[2] = 0; P[3] = -s * .95 * a - .1 * a; P[4] = .12 + Math.max(0, c) * 1.35 * a; P[5] = s * .95 * a - .1 * a; P[6] = .12 + Math.max(0, -c) * 1.35 * a; P[7] = s * .95 * a + n; P[8] = .14; P[9] = -.35 - a * 1; P[10] = -s * .95 * a - n; P[11] = -.14; P[12] = -.35 - a * 1; P[13] = s * .16 * a;
  if (vur < .45 && kod === 0) { const V = vurusta(vur + .03 /* yumuşatmanın payı */), g = cl(Math.abs(e), .4, 1), w = 1 - cl((vur - .27) / .18, 0, 1) ** 2, bacak = .45 + g * .55; for (let n = 0; n < 14; n++) { const j = e < 0 ? ES[n] : n, yon = e < 0 ? EI[n] : 1, d = DUZ[j], h = (d + (V[j] - d) * (n > 2 && n < 7 ? bacak : g)) * yon; P[n] += (h - P[n]) * w; } }
  if (kod === KOD.kay) { const k = Math.min(1, Math.max(0, (kt - .62) / .3)); P[0] = .26 + k * .6; P[1] = -1.08 * (1 - k); P[2] = .25 * (1 - k); P[3] = -.35 * (1 - k); P[4] = 1.5 * (1 - k); P[5] = -.45 * (1 - k); P[6] = .05; P[7] = .9; P[8] = .7; P[9] = -.3; P[10] = -.6; P[11] = -.9; P[12] = -.4; }
  if (kod === KOD.dus) { const k = Math.min(1, Math.max(0, (kt - .75) / .38)); P[0] = .24 + k * .6; P[1] = 1.42 * (1 - k); P[3] = .1; P[4] = .5 + k * .5; P[5] = -.35; P[6] = .9; P[7] = -2.1 * (1 - k); P[8] = .5; P[10] = -1.9 * (1 - k); P[11] = -.5; }
  if (kod === KOD.dal) { const y = Math.sign(e || 1), h = Math.abs(e) - 1, u = Math.min(1, kt / .2), k = Math.min(1, Math.max(0, (kt - .85) / .25)), ha = Math.max(.22, .3 + Math.sin(Math.min(1, kt / .62) * Math.PI) * (.25 + h * .42)); P[0] = .85 + (ha - .85) * u * (1 - k); P[1] = 0; P[2] = -y * 1.42 * u * (1 - k); P[3] = -.2; P[4] = .5; P[5] = .15; P[6] = .8; P[7] = P[10] = -2.95 * u * (1 - k); P[8] = .16; P[11] = -.16; P[9] = P[12] = -.1; }
  if (kod === KOD.sevin) { P[7] = P[10] = -2.8 + Math.sin(kt * 9) * .2; P[8] = .45; P[11] = -.45; P[9] = P[12] = -.15; P[0] += hiz < 1.2 ? Math.abs(Math.sin(kt * 7)) * .28 : 0; P[1] = -.05; }
  if (kod === KOD.tac) { P[7] = P[10] = -2.75; P[8] = .1; P[11] = -.1; P[9] = P[12] = -.5; }
  if (kod === KOD.el) { P[7] = P[10] = -.95; P[8] = -.05; P[11] = .05; P[9] = P[12] = -.75; }
  if (kod === KOD.kafa) { P[0] += Math.sin(Math.min(1, kt / .5) * Math.PI) * .42; P[1] = -.25 + kt * 1.3; P[3] = .5; P[4] = .9; P[5] = .3; P[6] = 1; P[7] = -.7; P[8] = .6; P[10] = -.7; P[11] = -.6; }
  return P;
}
export class Adamlar {
  constructor(sahne) {
    this.g = new T.Group(); sahne.add(this.g); const mal = () => new T.MeshLambertMaterial(), p = (geo, n) => { const m = new T.InstancedMesh(geo, mal(), n); m.castShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); this.g.add(m); return m; };
    const bas = new T.SphereGeometry(.152, 14, 10); bas.scale(.92, 1.08, .98); const sac = new T.SphereGeometry(.163, 14, 8, 0, 6.2832, 0, 1.45); sac.rotateX(-.42); sac.scale(.95, 1.08, 1); const kal = new T.CylinderGeometry(.155, .175, .2, 12); kal.scale(1, 1, .72);
    this.bas = p(bas, 12); this.sac = p(sac, 12); this.kal = p(kal, 12); this.sort = p(uzuv(.098, .1, .2), 24); this.but = p(uzuv(.075, .06, .41), 24); this.bal = p(uzuv(.062, .045, .4), 24); this.aya = p(ayak(), 24); this.kol = p(uzuv(.062, .055, .2), 24); this.on = p(uzuv(.043, .036, .24), 24); this.dir = p(uzuv(.047, .043, .24), 24);
    const g = govde(); this.gov = Array.from({ length: 12 }, () => { const m = new T.Mesh(g, mal()); m.castShadow = true; m.matrixAutoUpdate = false; m.frustumCulled = false; this.g.add(m); return m; }); this.P = Array.from({ length: 12 }, () => new Float32Array(14)); this.H = new Float32Array(14); this.taze = true;
  }
  giydir(t0, f0, t1, f1) { const c = new T.Color(); for (let i = 0; i < 12; i++) { const u = i < 6 ? 0 : 1, t = u ? t1 : t0, f = u ? f1 : f0, kl = i % 6 === 0, [a, b] = renk(t, f), kr = kl ? (u ? '#e8622c' : '#35b36a') : a, m = this.gov[i].material; m.map?.dispose(); if (kl) { m.map = kaleciDoku(kr); } else m.map = formaDoku(t, f, NO[i % 6]); m.needsUpdate = true; const ten = TEN[(i * 5 + t * 2) % 6], y = (o, k, r) => { o.setColorAt(k, c.set(r)); }; y(this.bas, i, ten); y(this.sac, i, SAC[(i * 7 + t) % 6]); y(this.kal, i, kl ? '#1d2422' : b); for (const s of [0, 1]) { const k = i * 2 + s; y(this.sort, k, kl ? '#1d2422' : b); y(this.but, k, ten); y(this.bal, k, kr); y(this.aya, k, i % 3 ? '#16181a' : '#f4f4f0'); y(this.kol, k, kr); y(this.dir, k, kl ? kr : ten); y(this.on, k, kl ? '#f4f4f0' : ten); } } for (const o of [this.bas, this.sac, this.kal, this.sort, this.but, this.bal, this.aya, this.kol, this.on, this.dir]) o.instanceColor.needsUpdate = true; }
  ciz(k, dt) {
    const H = this.H, taze = this.taze; this.taze = false; for (let i = 0; i < 12; i++) {
      const j = 3 + i * ALAN, P = this.P[i], vk = k[j + 7] < .4 && !k[j + 3], y = taze ? 1 : Math.min(1, dt * (vk ? 42 : 20)); /* vuruş hızlıdır, yumuşatma onu geciktirmesin */ durus(H, k[j + 3], k[j + 4], k[j + 5], k[j + 6], k[j + 7], k[j + 8]); for (let n = 0; n < 14; n++) P[n] += (H[n] - P[n]) * y;
      kok.compose(V.set(k[j], P[0] * BUY, k[j + 1]), Q.setFromEuler(E.set(P[1] * .45, k[j + 2], P[2], 'YXZ')), B1.set(BUY, BUY, BUY)); B1.set(1, 1, 1); E.order = 'XYZ';
      const gm = this.gov[i].matrix; bag(gm, kok, 0, .06, 0, P[1] * .55, P[13], 0); this.gov[i].matrixWorldNeedsUpdate = true; bag(m1, gm, 0, .72, .015, -P[1] * .5, -P[13], 0); this.bas.setMatrixAt(i, m1); this.sac.setMatrixAt(i, m1); bag(m1, kok, 0, -.03, 0, 0, 0, 0); this.kal.setMatrixAt(i, m1);
      for (const s of [0, 1]) { const n = i * 2 + s, q = s ? -1 : 1, a = 3 + s * 2, c = 7 + s * 3; bag(m1, kok, q * .092, -.06, 0, P[a], 0, 0); this.sort.setMatrixAt(n, m1); this.but.setMatrixAt(n, m1); bag(m2, m1, 0, -.42, 0, P[a + 1], 0, 0); this.bal.setMatrixAt(n, m2); bag(m1, m2, 0, -.39, 0, -.1, 0, 0); this.aya.setMatrixAt(n, m1); bag(m1, gm, q * .2, .455, 0, P[c], 0, P[c + 1]); this.kol.setMatrixAt(n, m1); this.dir.setMatrixAt(n, m1); bag(m2, m1, 0, -.25, 0, P[c + 2], 0, 0); this.on.setMatrixAt(n, m2); }
    } for (const o of [this.bas, this.sac, this.kal, this.sort, this.but, this.bal, this.aya, this.kol, this.on, this.dir]) o.instanceMatrix.needsUpdate = true;
  }
}
function kaleciDoku(r) { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = r; g.fillRect(0, 0, 256, 128); g.fillStyle = '#0003'; g.fillRect(0, 84, 256, 44); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; for (const [x, p] of [[64, 74], [192, 40]]) { g.font = `800 ${p}px "Sofia Sans Extra Condensed","Arial Narrow",sans-serif`; g.fillText('1', x, p > 50 ? 66 : 52); } const d = new T.CanvasTexture(c); d.colorSpace = T.SRGBColorSpace; return d; }
