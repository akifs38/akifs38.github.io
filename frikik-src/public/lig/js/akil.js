/* Bilgisayarın oynadığı futbolcular: toplu, topsuz, kaleci. Mac'ın içindeki işlevlerle konuşur, durumu orada durur. */
import { W, L, KG, KY, CX, CZ, R, DIZ, KOD, cl, uz, acFark } from './mac.js?v=4';
const yakin = (M, p, t) => { let m = 1e9, en = null; for (const o of M.takim(t)) { const d = uz(o, p); if (d < m) { m = d; en = o; } } return [m, en]; };

/* dizilişteki yeri: topla birlikte kayar */
function yer(M, p, hucum) { const y = M.yon(p.t), [dx, du] = DIZ[p.i], bu = M.b.z * y / (L / 2), u = cl(du * .62 + bu * .55 + (hucum ? .14 : -.12), -.86, .84), en = hucum ? 1.12 : .8; return { x: cl(dx * W / 2 * en + M.b.x * (hucum ? .25 : .42), -W / 2 + 2, W / 2 - 2), z: u * y * L / 2 }; }

export function topsuz(M, p, dt) {
  const z = M.z[p.t], b = M.b, y = M.yon(p.t), s = M.sahip, kos = 7.1 * z.hiz, biz = M.faz === 'dur' ? M.d.tk === p.t : s ? s.t === p.t : M.alici ? M.alici.t === p.t : M.son?.t === p.t;
  if (M.faz === 'dur') { const d = M.d, h = yer(M, p, biz); if (d.tur === 'santra') return M.git(p, p.x, p.z, 1, dt); if (d.tur === 'penalti') { h.z = d.z - Math.sign(d.z) * (4.5 + p.i * .8); h.x = (p.i - 3) * 3.4 + (p.t ? 1.2 : -1.2); } else if (d.tur === 'korner') { const g = Math.sign(d.z), k = p.i + (biz ? 0 : .4); h.x = -Math.sign(d.x) * ([0, 9, -3, 4, -1, 1.8][p.i] + (biz ? 0 : .7)); h.z = g * (L / 2 - (biz ? [0, 24, 17, 9, 5, 7.5][p.i] : [0, 3.5, 5, 7, 4, 13][p.i])); if (k > 5.4) h.z = g * 8; } if (!biz) { const m = Math.hypot(h.x - d.x, h.z - d.z); if (m < 5.5) { const k = 5.5 / (m || 1); h.x = d.x + (h.x - d.x || .1) * k; h.z = d.z + (h.z - d.z) * k; } const n = uz(p, d); if (n < 4.5) { h.x = p.x + (p.x - d.x) / (n || 1) * 3; h.z = p.z + (p.z - d.z) / (n || 1) * 3; } } return M.git(p, cl(h.x, -W / 2 + 1, W / 2 - 1), cl(h.z, -L / 2 + 1, L / 2 - 1), 6, dt); }
  /* boştaki top: takımın en erken yetişeni koşar */
  if (!s) { if (M.alici === p) { const h = M.varis(p, kos); return M.git(p, h.x, h.z, kos * 1.04, dt); } let en = null, m = 1e9; for (const o of M.takim(p.t)) { if (!o.i || o.kod === KOD.dus) continue; const h = M.varis(o, kos), q = h.t + Math.hypot(h.x - o.x, h.z - o.z) * .02; if (q < m) { m = q; en = o; } } if (en === p && !(M.alici && M.alici.t === p.t)) { const h = M.varis(p, kos); return M.git(p, h.x, h.z, kos, dt); } }
  const h = yer(M, p, biz);
  if (biz) { /* boşa çık: rakipten uzaklaş, ileride olan kaleye koşu yapsın */ const [d, o] = yakin(M, p, 1 - p.t); if (d < 3.5 && o) { h.x += (p.x - o.x) / (d || 1) * 2.4; h.z += y * 1.2; } if (p.i > 3 && b.z * y > -4) { const dal = Math.sin(M.t * .7 + p.i * 2.6 + p.t) > .1; if (dal) { h.z = y * Math.min(L / 2 - 5, Math.abs(b.z * y > 0 ? b.z : 0) + 13); h.x *= .55; } } return M.git(p, h.x, h.z, kos * (uz(p, h) > 5 ? 1 : .72), dt); }
  if (!s) return M.git(p, h.x, h.z, kos * .85, dt);
  /* savunma: en yakın basar, ikinci arkasını kapatır, kalanlar adam tutar */
  const kz = -y * L / 2, sira = M.takim(p.t).filter(o => o.i && o.kod !== KOD.dus).map(o => ({ o, d: uz(o, s) + (Math.abs(o.z - kz) > Math.abs(s.z - kz) + .5 ? 3 : 0) })).sort((a, c) => a.d - c.d).findIndex(q => q.o === p), gx = -s.x, gz = kz - s.z, gd = Math.hypot(gx, gz) || 1;
  if (M.elde) return M.git(p, h.x, h.z, kos * .7, dt);
  const pr = !p.t && M.presVar(); if (pr && M.yardimci() === p) { /* preste ikinci adam: topun, ilk basana göre öbür yanına */ const a = M.aktif, ax = b.x - a.x, az = b.z - a.z, ad = Math.hypot(ax, az) || 1, d = uz(p, s), k = d < 2 ? .15 : .75; return M.git(p, b.x + s.vx * .3 + ax / ad * k, b.z + s.vz * .3 + az / ad * k * .5 + (d < 2 ? 0 : .5), kos * 1.04, dt); }
  if (sira === 0 && !(pr && uz(p, s) > 3)) { const d = uz(p, s), on = p.t && !M.oto ? cl(1.5 - z.kap, .1, 1.1) : .35; if (d < 2.1 && d > 1 && p.k <= 0 && M.r() < .75 * z.kap * dt * (Math.abs(p.z - kz) < CZ + 2 ? .3 : 1)) { p.yon = Math.atan2(b.x + s.vx * .2 - p.x, b.z + s.vz * .2 - p.z); return M.kay(p); } return M.git(p, b.x + s.vx * .22 + gx / gd * on, b.z + s.vz * .22 + gz / gd * on, kos * 1.02, dt); }
  if (sira === 1) return M.git(p, s.x + gx / gd * 4.2, s.z + gz / gd * 4.2, kos, dt);
  let en = null, m = 9; for (const o of M.takim(1 - p.t)) { if (!o.i || o === s) continue; const d = Math.hypot(o.x - h.x, o.z - h.z); if (d < m) { m = d; en = o; } } if (en) { const ax = -en.x, az = kz - en.z, ad = Math.hypot(ax, az) || 1; const sik = pr ? .85 : .6, ara = pr ? 1.2 : 1.8; h.x = h.x * (1 - sik) + (en.x + ax / ad * ara) * sik; h.z = h.z * (1 - sik) + (en.z + az / ad * ara) * sik; } M.git(p, h.x, h.z, kos * (uz(p, h) > 4 ? 1 : .8), dt);
}

export function toplu(M, p, dt) {
  const z = M.z[p.t], y = M.yon(p.t), gz = y * L / 2, d = Math.hypot(p.x, gz - p.z), [bas, en] = yakin(M, p, 1 - p.t); p.dus -= dt;
  if (p.dus < 0 && p.koru < .1 && !p.kur) {
    p.dus = z.karar * (.7 + M.r() * .7); const aci = Math.atan2(KG, d) * Math.abs(gz - p.z) / d, sutP = d < 7 ? .95 : d < 19 ? (aci * 2.7 - .36) * z.hucum + (bas < 2 ? .08 : 0) : 0;
    if (M.r() < sutP && acFark(p.yon, Math.atan2(-p.x, gz - p.z)) ** 2 < 2.2) { const kl = M.o[(1 - p.t) * 6]; return M.ger(p, 'sut', cl(.2 + d * .022 + M.g() * .1, .1, .8), (kl.x > p.x * .1 ? -1 : 1) * (.55 + M.r() * .4)); }
    let iyi = null, s = bas < 2.2 ? .2 : 1.02; for (const m of M.takim(p.t)) { if (m === p || !m.i && bas > 1.5) continue; const u = uz(m, p); if (u < 4 || u > 27) continue; const bos = Math.min(5, yakin(M, m, 1 - p.t)[0]), q = bos * .16 + (m.z - p.z) * y * .035 - M.kapali(p, m) * 1.1 - (m.i ? 0 : .8) - Math.abs(u - 12) * .015 + (Math.abs(m.z - gz) < 14 ? .25 : 0); if (q > s) { s = q; iyi = m; } }
    if (iyi && M.r() < .8) { const k = M.kapali(p, iyi) > .5 || uz(iyi, p) > 21; return M.ger(p, k ? 'uzun' : 'pas', 0, 0, iyi); }
  }
  /* sür: kaleye doğru, önündekinin yanından */
  let dx = -p.x * (d < 20 ? 1 : .25), dz = gz - p.z; const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n; for (const o of M.takim(1 - p.t)) { const ox = p.x - o.x, oz = p.z - o.z, m = Math.hypot(ox, oz); if (m < 5 && (o.x - p.x) * dx + (o.z - p.z) * dz > -.5) { const k = (5 - m) / 5 * 1.3, yan = ox * dz - oz * dx > 0 ? 1 : -1; dx += dz * yan * k; dz += -dx * yan * k * .4; } } if (Math.abs(p.x) > W / 2 - 2.5) dx -= Math.sign(p.x) * .9; const m = Math.hypot(dx, dz) || 1; M.hareket(p, dx / m, dz / m, 6.75 * z.hiz * (bas > 6 ? 1.02 : 1), dt);
}

export function kaleci(M, p, dt) {
  const z = M.z[p.t], b = M.b, y = M.yon(p.t), kz = -y * L / 2, s = M.sahip;
  if (p.kod === KOD.dal) { const k = p.kt < .5 ? 1 : .86; p.vx *= k; p.x += p.vx * dt; if (p.kt < .62) dokun(M, p); if (p.kt > 1.05) { p.kod = s === p ? KOD.el : 0; p.kt = 0; p.bekle = 0; } return; }
  if (s === p) { if (!M.elde) M.tut(p); p.vx = p.vz = 0; p.kod = KOD.el; p.bekle = (p.bekle || 0) + dt; const ben = M.insan(p); if (ben) { M.insanOyna(p, dt); if (s !== M.sahip) return; } else p.yon += acFark(p.yon, y > 0 ? 0 : Math.PI) * Math.min(1, dt * 6); if (p.bekle > (ben ? 3.5 : 1.3)) { let en = null, q = -1e9; for (const m of M.takim(p.t)) { if (!m.i) continue; const v = Math.min(6, yakin(M, m, 1 - p.t)[0]) - M.kapali(p, m) * 3 - Math.abs(uz(m, p) - 14) * .08; if (v > q) { q = v; en = m; } } M.pas(p, q < 2.5 || uz(en, p) > 20, en); } return; }
  p.kod = 0;
  if (M.faz === 'dur') { const pn = M.d.tur === 'penalti' && M.d.tk !== p.t; p.tep = null; if (pn) p.pen = 1; return M.git(p, pn ? 0 : cl(b.x * .12, -1.5, 1.5), kz + y * (pn ? .15 : 1.4), 5, dt); }
  /* üstüne gelen şut */
  const g = b.vz * -y; if (!s && g > 6 && (b.z - p.z) * y > -.2) {
    if (p.tep == null) { p.tep = z.ref * (.75 + M.r() * .6); if (p.pen) { p.tep = .12; const i = M.girdi.x; p.taraf = !p.t && !M.oto && Math.abs(i) > .3 ? Math.sign(i) : M.r() < .45 ? Math.sign(b.vx || 1) : M.r() < .5 ? -1 : 1; } }
    p.tep -= dt; const Y = M.yol(); let h = null, t = 0; for (let i = 0; i < Y.length; i++) if ((Y[i].z - p.z) * y <= 0) { h = Y[i]; t = i * .05; break; }
    if (dokun(M, p)) return; if (h && Math.abs(h.x) < KG + 1 && h.y < KY + .5) { if (p.tep <= 0) { const dx = h.x - p.x; if (p.pen && Math.sign(dx) !== p.taraf && Math.abs(dx) > .9) { p.pen = 0; return dal(p, p.taraf * 4.5, h.y); } if (Math.abs(dx) > .85 && t < .62) { p.pen = 0; return dal(p, cl(dx / Math.max(.16, t), -4.7 * z.uzan, 4.7 * z.uzan), h.y); } return M.hareket(p, Math.sign(dx), 0, Math.min(4.2 * z.uzan, Math.abs(dx) * 6), dt); } return M.hareket(p, 0, 0, 0, dt); }
  } else { p.tep = null; if (s) p.pen = 0; }
  /* boş topa çık */
  if (!s && Math.abs(b.x) < CX && Math.abs(b.z - kz) < CZ - .5 && !(M.alici && M.alici.t === p.t && Math.abs(b.z - kz) > 5)) { const h = M.varis(p, 6.5); let e = 9; for (const o of M.takim(1 - p.t)) e = Math.min(e, M.varis(o, 7).t); if (h.t < e + .05 && Math.abs(h.x) < CX && Math.abs(h.z - kz) < CZ) return M.git(p, h.x, h.z, 7, dt); }
  /* açıyı daralt */
  const d = Math.hypot(b.x, b.z - kz), karsi = s && s.t !== p.t && d < 11 ? cl((11 - d) * .55, 0, 3.4) : 0, c = cl(.9 + d * .03 + karsi, .9, Math.max(.9, d - 1.4)); M.git(p, b.x / (d || 1) * c, kz + (b.z - kz) / (d || 1) * c, 5.2 * z.uzan, dt);
}
function dal(p, v, h) { p.kod = KOD.dal; p.kt = 0; p.vx = v; p.vz = 0; p.ek = Math.sign(v || 1) * (1 + cl(h, 0, 2.4)); }
/* eli topa değdi mi */
function dokun(M, p) {
  const b = M.b, y = M.yon(p.t), z = M.z[p.t], d = p.kod === KOD.dal, s = Math.sign(p.vx || 1), ox = b.x - p.x - (d ? s * .5 : 0), er = (d ? .78 : .6) * (.75 + z.uzan * .25); if (M.sahip || M.faz !== 'oyun' || Math.abs(b.z - p.z) > .55 || Math.abs(ox) > er || b.y > (d ? 2.3 : 2.45)) return false;
  const h = Math.hypot(b.vx, b.vz), ucta = Math.abs(ox) / er; if (M.sutCanli && !M.isabetSay && Math.abs(b.x) < KG + .3) { M.isabetSay = true; M.ist[1 - p.t].isabet++; M.ist[p.t].kurtaris++; }
  if (h < 13 || M.r() < 1.12 - ucta * .75 - h * .026) { M.olay('tuttu', { p }); M.tut(p); return true; }
  /* parmak ucuyla: yön değişir, arkaya gider (korner); gövdeyle: öne seker */ if (ucta > .5) { b.vz = -y * (3 + M.r() * 3); b.vx = Math.sign(b.x || 1) * (9 + M.r() * 5); } else { b.vz = Math.abs(b.vz) * y * (.1 + M.r() * .2); b.vx = (ox > 0 ? 1 : -1) * (4 + M.r() * 6); } b.vy = 1.5 + M.r() * 3.5; b.e = 0; M.son = p; p.k = .5; M.sutCanli = false; M.alici = null; M.gelT = 0; M.olay('celdi', { p }); return true;
}
