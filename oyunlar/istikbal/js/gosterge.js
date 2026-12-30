/* Uçuş göstergesi. Üstte tek şerit (hız, yön, irtifa), solda harita, ortada hedef ve uçuş yolu. X: ana.js'in verdiği bağlam. Fiziğe hiç yazmaz.
   Ucuz tutmak için: gölge bulanıklığı yok, yazılar koyu levha üstünde, serbest çizgiler iki kez (altta koyu ve kalın). Değişmeyen parçalar (levha, birimler, pusula bandı)
   ayrı tuvale bir kez çizilir; harita saniyede 12 kez yenilenir. Bir görev O.hudYok = 1 yazarsa gösterge hiç çizilmez, yalnız görevin kendi hud'u kalır. */
import * as T from '../lib/three.module.min.js';
import { FILO } from './filo.js?v=11';
import { haritaCiz } from './kokpit.js?v=11';
import { kmh, yonu } from './gorev.js?v=11';
const cl = (x, a, b) => x < a ? a : x > b ? b : x, V = () => new T.Vector3, AD = '"Saira Semi Condensed","Avenir Next Condensed","Roboto Condensed","Arial Narrow",Arial,sans-serif', LEVHA = '#0a1b30b8', KOYU = '#06111eb0', KIRMIZI = '#ff4136', BUZ = '#dbe6ee', ES = '#7fd4ff';
let g, W, H, s, C, gp, L = null, yaziNo = 0, temiz = false; const pv = new T.Matrix4, qi = new T.Quaternion, q4 = new T.Vector4, v1 = V(), v2 = V(), az = matchMedia('(prefers-reduced-motion:reduce)');
const tuval = (w, h, d) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * d); c.height = Math.ceil(h * d); const b = c.getContext('2d'); b.scale(d, d); return [c, b]; };
const F = (b, w = 600, c = g) => { c.font = `${w} ${Math.max(13, b * s).toFixed(1)}px ${AD}`; }, Z = (m, x, y, r = '#fff', h = 'left', c = g) => { c.textAlign = h; c.fillStyle = r; c.fillText(m, x, y); };
/* serbest çizgi: aynı yol önce koyu ve kalın, sonra renkli */
const cift = (r, w) => { g.strokeStyle = KOYU; g.lineWidth = w + 2.4; g.stroke(); g.strokeStyle = r; g.lineWidth = w; g.stroke(); };
/* koyu levha üstünde kısa yazı, ortalı */
const etiket = (m, x, y, r = '#fff') => { const w = g.measureText(m).width + 10, h = Math.max(13, 13 * s) + 4; g.fillStyle = LEVHA; g.fillRect(x - w / 2, y - h + 4, w, h); Z(m, x, y, r, 'center'); };
/* dünya noktası ya da yönü ekranda nereye düşer: ix, iy; iv: önümüzde mi */
let ix = 0, iy = 0, iv = false; const izd = (p, yon) => { const k = C.kam.position; yon ? q4.set(p.x, p.y, p.z, 1) : q4.set(p.x - k.x, p.y - k.y, p.z - k.z, 1); q4.applyMatrix4(pv); iv = q4.w > 0; const m = q4.w * (iv ? 1 : -1) || 1e-6; ix = W / 2 + q4.x / m * .5 * W; iy = H / 2 - q4.y / m * .5 * H; };

/* yerleşim ve değişmeyen parçalar: ekran, yazı tipi ya da uçak değişince yeniden */
function kur(d, U) {
  const dik = W < H, k = [W, H, d, s, Ey.s, Ey.r, Ey.u, yaziNo, U.tur].join(); if (L?.k === k) return; const cx = W / 2, mr = Math.round(38 * s), y = Ey.u + (dik ? 2 * mr + 22 : 8), h = Math.round(46 * s), yar = Math.floor(dik ? cx - 10 - Math.max(Ey.s, Ey.r) : Math.min(cx - Ey.s - 12 - 2 * mr - 14, W - Ey.r - 126 - cx, 280 * s)), yan = Math.round(Math.min(118 * s, yar * .62)), eg = 9 * s, orta = yar - yan - eg / 2, pd = 3 * s;
  L = { k, d, dik, cx, mr, mx: Ey.s + 12 + mr, my: Ey.u + 10 + mr, y, h, yar, yan, orta, pd, hx: cx - yar + eg + Math.round(57 * s), ax: cx + yar - eg - 14 * s, bx: cx - yar + eg + 6 * s, bw: yan - eg - 12 * s, dar: yan < 108 * s, hz: -1, ht: 0 };
  const [c, b] = tuval(yar * 2, h, d), x0 = yar - orta, x1 = yar + orta; L.serit = c; b.fillStyle = LEVHA; b.beginPath(); b.moveTo(eg, 0); b.lineTo(yar * 2, 0); b.lineTo(yar * 2 - eg, h); b.lineTo(0, h); b.fill(); b.strokeStyle = '#ffffff3d'; b.lineWidth = 1; b.beginPath(); for (const x of [x0, x1]) { b.moveTo(x + eg / 2, 6 * s); b.lineTo(x - eg / 2, h - 6 * s); } b.stroke();
  F(13, 400, b); Z('km/sa', L.hx - cx + yar + 4, 22 * s, BUZ, 'left', b); Z('m', L.ax - cx + yar + 3, 22 * s, BUZ, 'left', b); b.fillStyle = '#fff'; b.beginPath(); b.moveTo(yar, 23 * s); b.lineTo(yar - 5 * s, 30 * s); b.lineTo(yar + 5 * s, 30 * s); b.fill();
  /* pusula bandı: 360 derece ve iki ucunda pay */ const pay = Math.ceil(orta / pd) + 4, bh = Math.round(24 * s), [tc, t] = tuval((360 + 2 * pay) * pd, bh, d); L.bant = tc; L.pay = pay; L.bh = bh; t.strokeStyle = '#ffffffd0'; t.lineWidth = 1.3; t.beginPath(); for (let a = pay % 5 - pay; a <= 360 + pay; a += 5) { const x = (a + pay) * pd, n = (a + 360) % 360; if (a % 15 === 0) { const ad = { 0: 'K', 45: 'KD', 90: 'D', 135: 'GD', 180: 'G', 225: 'GB', 270: 'B', 315: 'KB' }[n]; if (ad || n % 30 === 0) { F(13, ad ? 700 : 400, t); Z(ad || n, x, 14 * s, ad ? '#fff' : BUZ, 'center', t); } } t.moveTo(x, (a % 15 ? 20 : 17.5) * s); t.lineTo(x, 23.5 * s); } t.stroke();
  const [mc, m] = tuval(2 * mr + 4, 2 * mr + 4, d); L.harita = mc; L.hg = m;
}

/* göstergenin kapladığı dikdörtgenler [sol, üst, sağ, alt]: düğme sınaması bununla denetler */
export const hudYer = () => L && { harita: [L.mx - L.mr - 2, L.my - L.mr - 2, L.mx + L.mr + 2, L.my + L.mr + 2], 'üst şerit': [L.cx - L.yar, L.y, L.cx + L.yar, L.y + L.h], ...(L.sg && { 'görev sayacı': L.sg }) };

export function hudCiz(X) {
  const { O, durum, kamT, gq, K } = X; g = X.hudG; if (durum !== 'uc' || O.seyir || O.hudYok) { if (!temiz) g.clearRect(0, 0, X.W, X.H); temiz = !O?.hudYok; return; } temiz = false; W = X.W; H = X.H; s = X.S; C = X.C; gp = X.gp; const U = O.U, a = U.aci(gq), k = C.kam, t = X.sure_, d = g.canvas.width / W; g.clearRect(0, 0, W, H); kur(d, U); const { dik, cx, y } = L, ic = kamT === 1, son = v => az.matches || t % (2 * v) < v * 1.3; pv.makeRotationFromQuaternion(qi.copy(k.quaternion).invert()).premultiply(k.projectionMatrix);

  /* ---- üst şerit ---- */
  g.drawImage(L.serit, cx - L.yar, y, L.yar * 2, L.h); const yon = (a.yon % 360 + 360) % 360, sx = (yon + L.pay) * L.pd - L.orta + 6; g.drawImage(L.bant, sx * d, 0, (L.orta - 6) * 2 * d, L.bant.height, cx - L.orta + 6, y, (L.orta - 6) * 2, L.bh);
  if (O.hedef) { const f = ((yonu(gp, O.hedef) - yon + 540) % 360) - 180, u = L.orta - 12 * s, x = cx + cl(f * L.pd, -u, u), y1 = y + 17 * s; g.fillStyle = KIRMIZI; g.beginPath(); if (Math.abs(f * L.pd) <= u) { g.moveTo(x, y1); g.lineTo(x - 6 * s, y1 + 10 * s); g.lineTo(x + 6 * s, y1 + 10 * s); } else { const z = Math.sign(f), yy = y + 33 * s; g.moveTo(x + 6 * s * z, yy); g.lineTo(x - 5 * s * z, yy - 7 * s); g.lineTo(x - 5 * s * z, yy + 7 * s); } g.fill(); }
  const hizli = U.yerde || U.ias > U.t.vy * .9, inis = U.v.y < -2 ? -1 : U.v.y > 2 ? 1 : 0, yer = Math.max(0, Math.round(U.yuk - 1.6)), alcak = yer < 90 && !U.yerde && U.v.y < -8;
  F(25, 700); Z(kmh(U.ias), L.hx, y + 22 * s, hizli ? '#fff' : '#ffc9c2', 'right'); Z(Math.round(gp.y).toLocaleString('tr-TR'), L.ax, y + 22 * s, '#fff', 'right'); F(13); Z(Math.round(yon) % 360 + '°', cx, y + 42 * s, '#fff', 'center'); Z('yerden ' + yer.toLocaleString('tr-TR'), L.ax + 10 * s, y + 39 * s, alcak ? '#ffc9c2' : BUZ, 'right');
  if (inis) { const x = cx + L.yar - L.yan + 8 * s, z = y + 14 * s; g.fillStyle = BUZ; g.beginPath(); g.moveTo(x, z - 5 * s * inis); g.lineTo(x - 4.5 * s, z + 3 * s * inis); g.lineTo(x + 4.5 * s, z + 3 * s * inis); g.fill(); }
  if (K.kolay) { /* hız çubuğu: kırmızı uç tutunamayacağın hız */ const m = FILO[U.tur].sinir * 1.05, yy = y + 33 * s, n = L.bw * cl(U.ias / m, 0, 1); g.fillStyle = '#ffffff38'; g.fillRect(L.bx, yy, L.bw, 5 * s); g.fillStyle = hizli ? '#fff' : KIRMIZI; g.fillRect(L.bx, yy, n, 5 * s); g.fillStyle = KIRMIZI; g.fillRect(L.bx, yy + 5 * s, L.bw * U.t.vy * .9 / m, 2 * s); }
  else Z(`${L.dar ? '' : `Mak ${U.mak.toFixed(2).replace('.', ',')}  `}${U.g.toFixed(1).replace('.', ',')} g`, L.bx, y + 39 * s, U.g > 6 ? '#ffc9c2' : BUZ);

  /* ---- harita ---- */
  const { mx, my, mr } = L; if (t - L.ht > .08 || t < L.ht || !L.ht) { L.ht = t; const h = L.hg, m = mr + 2; h.clearRect(0, 0, 2 * m, 2 * m); h.save(); h.beginPath(); h.arc(m, m, mr, 0, 7); h.clip(); haritaCiz(h, m, m, mr, gp.x, gp.z, a.yon, cl(4000 + U.yuk * 2.5, 5000, 16000), [...O.isaret, ...(O.hedef ? [O.hedef] : []), ...O.dusman.map(d => ({ x: d.p.x, z: d.p.z, kare: 1, b: 4 })), ...O.esler.map(d => ({ x: d.p.x, z: d.p.z, kare: 1, b: 4, r: ES }))]); h.restore(); h.strokeStyle = '#ffffffd0'; h.lineWidth = 1.6; h.beginPath(); h.arc(m, m, mr, 0, 7); h.stroke(); } g.drawImage(L.harita, mx - mr - 2, my - mr - 2, 2 * mr + 4, 2 * mr + 4);
  /* görevin sayacı: yan tutuşta düğmelerin altında, dikte haritanın yanında */
  L.sg = null; if (O.sag) { const u = O.sag.length + O.sag2; if (L.su !== u) { L.su = u; F(22, 700); const w = g.measureText(O.sag).width; F(13); L.sw = Math.ceil(Math.max(w, g.measureText(O.sag2).width)) + 20 * s; } const w = L.sw, h = 43 * s, x = dik ? mx + mr + 10 : W - Ey.r - 12 - w, yy = dik ? my - h / 2 : Ey.u + 64, e = 6 * s, m = x + w - 10 * s; L.sg = [x, yy, x + w, yy + h]; g.fillStyle = LEVHA; g.beginPath(); g.moveTo(x + e, yy); g.lineTo(x + w, yy); g.lineTo(x + w - (dik ? e : 0), yy + h); g.lineTo(x, yy + h); g.fill(); F(22, 700); Z(O.sag, dik ? x + 11 * s : m, yy + 21 * s, '#fff', dik ? 'left' : 'right'); F(13); Z(O.sag2, dik ? x + 11 * s : m, yy + 37 * s, BUZ, dik ? 'left' : 'right'); }
  if (U.bitti) return bitir();

  /* ---- ufuk, uçuş yolu, nişan ---- */
  izd(v1.set(0, 0, -1).applyQuaternion(gq), 1); const bx = ix, by = iy, bv = iv, ye = ic ? '#9dffbd' : '#fff';
  if (kamT < 2 && bv) {
    const yn = a.yon / 57.2958, kol = (e, o) => { const r = e / 57.2958; izd(v2.set(Math.sin(yn + o) * Math.cos(r), Math.sin(r), -Math.cos(yn + o) * Math.cos(r)), 1); };
    const merdiven = (e, q, bo) => { for (const z of [-1, 1]) { kol(e, z * bo); const x = ix, y = iy, v = iv; kol(e, z * q); if (!v || !iv) continue; g.moveTo(x, y); g.lineTo(ix, iy); if (e && z > 0) YZ.push(Math.abs(e), ix + 5, iy + 4); } }; YZ.length = 0; g.save();
    if (ic) { /* yansıtıcı cam: yalnız bakılan yerin çevresi */ const gz = 74 * s * (dik ? 1.2 : 1.35), e0 = Math.round(a.eg / 10) * 10; g.beginPath(); g.rect(bx - gz, by - gz, gz * 2, gz * 1.5); g.clip(); g.beginPath(); for (let e = Math.max(0, e0 - 20); e <= Math.min(90, e0 + 20); e += 10) merdiven(e, e ? .075 : .2, e ? .026 : .035); cift(ye, 1.6 * s); if (e0 < 20) { g.setLineDash([6 * s, 4 * s]); g.beginPath(); for (let e = Math.max(-90, e0 - 20); e <= Math.min(-10, e0 + 20); e += 10) merdiven(e, .075, .026); cift(ye, 1.6 * s); g.setLineDash([]); } F(13); for (let i = 0; i < YZ.length; i += 3) { Z(YZ[i], YZ[i + 1] + 1, YZ[i + 2] + 1, KOYU); Z(YZ[i], YZ[i + 1], YZ[i + 2], ye); } }
    else { g.globalAlpha = .55; g.beginPath(); merdiven(0, .26, .10); cift(ye, 1.5 * s); g.globalAlpha = 1; } g.restore();
    g.beginPath(); if (U.hiz > 15) { izd(v2.copy(U.v).normalize(), 1); if (iv) { const r = 7 * s, x = ix, y = iy; g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); g.moveTo(x - r, y); g.lineTo(x - r * 2.4, y); g.moveTo(x + r, y); g.lineTo(x + r * 2.4, y); g.moveTo(x, y - r); g.lineTo(x, y - r * 1.9); } }
    /* burun işareti: silah varken ya da kokpitte */ if (ic || O.silah) for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(bx + p * 3 * s, by + q * 3 * s); g.lineTo(bx + p * 9 * s, by + q * 9 * s); } cift(ye, 1.6 * s);
  }

  /* ---- hedefler: görünüyorsa yerinde, görünmüyorsa ortadaki çemberde ok ---- */
  /* yaz: uzaklık yazılsın mı; metinse önüne ad gelir */ const isaret = (p, r, kare, yaz) => {
    izd(p); const l = gp.distanceTo(p), m = 26 * s, uz = l > 1000 ? (l / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(l / 10) * 10 + ' m', et = typeof yaz === 'string' ? yaz + '  ' + uz : uz; F(13);
    if (!iv || ix < m || ix > W - m || iy < y + L.h || iy > H - m) { let dx = ix - W / 2, dy = iy - H / 2; if (!iv) dy = Math.abs(dy) + 1; const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n; const rx = W * (dik ? .37 : .26), ry = H * (dik ? .2 : .27), q = 1 / Math.hypot(dx / rx, dy / ry), x = W / 2 + dx * q, z = H / 2 + dy * q, b = kare ? 10 * s : 15 * s; g.beginPath(); g.moveTo(x + dx * b, z + dy * b); g.lineTo(x - dx * b * .6 - dy * b * .75, z - dy * b * .6 + dx * b * .75); g.lineTo(x - dx * b * .2, z - dy * b * .2); g.lineTo(x - dx * b * .6 + dy * b * .75, z - dy * b * .6 - dx * b * .75); g.closePath(); g.strokeStyle = KOYU; g.lineWidth = 3; g.stroke(); g.fillStyle = r; g.fill(); if (yaz) etiket(et, x - dx * 30 * s, z - dy * 24 * s + 5); return; }
    const x = ix, z = iy, b = (kare ? 12 : 10) * s; g.beginPath(); kare ? g.rect(x - b, z - b, 2 * b, 2 * b) : (g.moveTo(x, z + b), g.lineTo(x - b * .7, z), g.lineTo(x, z - b), g.lineTo(x + b * .7, z), g.closePath()); cift(r, 2 * s); if (yaz) etiket(et, x, z + b + 16 * s);
  };
  if (O.hedef) isaret(O.hedef, KIRMIZI, 0, 1); if (O.dusman.length) { let en = O.kilit, u = 1e9; if (!en) for (const d of O.dusman) { const l = gp.distanceTo(d.p); if (l < u) { u = l; en = d; } } for (const d of O.dusman) isaret(d.p, d === O.kilit ? KIRMIZI : '#fff', 1, d.ad || d === en); } for (const d of O.esler) if (d.geldi && !d.olu) isaret(d.p, ES, 1, d.ad);
  if (O.silah && O.dusman.length && bv && !O.g.fuzeAt) {
    g.beginPath(); g.arc(bx, by, Math.tan(.25) / Math.tan(k.fov / 2 / 57.2958) * H / 2, 0, 7); g.globalAlpha = .6; cift('#fff', 1.1); g.globalAlpha = 1; const d = O.kilit;
    if (d) { izd(d.p); const x = ix, z = iy, b = 24 * s; if (O.kt > 1.1) { g.beginPath(); g.moveTo(x, z - b); g.lineTo(x + b, z); g.lineTo(x, z + b); g.lineTo(x - b, z); g.closePath(); cift(KIRMIZI, 2.5 * s); F(15, 700); etiket('KİLİT', x, z - 30 * s); }
      const l = gp.distanceTo(d.p); if (l < 1500 && FILO[U.tur].top) { const n = l / 980; v2.copy(d.v).sub(U.v).multiplyScalar(n).add(d.p); v2.y += 4.9 * n * n; izd(v2); if (iv) { g.beginPath(); g.arc(ix, iy, 11 * s, 0, 7); g.moveTo(ix + 2, iy); g.arc(ix, iy, 2, 0, 7); cift('#ffe14d', 2 * s); } } }
  }

  /* ---- uyarı ---- */
  const uy = U.t.rotor ? U.stol > .3 ? 'ÇÖKÜYORSUN, İLERİ GİT' : !U.yerde && U.yuk < 150 && U.v.y < -Math.max(5, U.yuk / 5) ? 'YÜKSEL' : '' : U.stol > .22 && !U.yerde ? 'BURNU İNDİR, HIZLAN' : U.yuk < 260 && U.v.y < -Math.max(16, U.yuk / 4) && U.k.takim < .5 ? 'YUKARI ÇEK' : ''; if (uy && son(.25)) { F(21, 700); const w = g.measureText(uy).width + 34 * s, h = 34 * s, x = cx - w / 2, z = H * (dik ? .36 : .64), e = 7 * s; g.fillStyle = '#d40813'; g.beginPath(); g.moveTo(x + e, z); g.lineTo(x + w, z); g.lineTo(x + w - e, z + h); g.lineTo(x, z + h); g.fill(); Z(uy, cx, z + 25 * s, '#fff', 'center'); }
  bitir();
}
const YZ = [];
/* görevlerin hud kancası bundan sonra çizer: durum temiz kalsın */
function bitir() { g.globalAlpha = 1; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.shadowBlur = 0; g.lineWidth = 1; g.fillStyle = g.strokeStyle = '#fff'; }
/* web yazı tipi sonradan gelirse değişmeyen parçalar yeniden çizilir */
document.fonts?.addEventListener?.('loadingdone', () => yaziNo++);
export const Ey = { s: 0, r: 0, u: 0, a: 0 }; { const e = document.createElement('div'); e.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0) env(safe-area-inset-right,0) env(safe-area-inset-bottom,0) env(safe-area-inset-left,0)'; document.body.append(e); const o = () => { const c = getComputedStyle(e); Ey.s = parseFloat(c.paddingLeft) || 0; Ey.r = parseFloat(c.paddingRight) || 0; Ey.u = parseFloat(c.paddingTop) || 0; Ey.a = parseFloat(c.paddingBottom) || 0; }; o(); addEventListener('resize', () => setTimeout(o, 60)); }
