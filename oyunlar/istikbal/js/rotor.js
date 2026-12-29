/* Helikopter fiziği ve kumandası. fizik.js her adımda uçaklar için kanat, helikopter için bu dosyayı çalıştırır; yer teması, çarpışma ve hareket denklemi ortaktır.
   Pervane: pala elemanı kuramı (itki palanın açısına ve içinden geçen havaya bağlı) + gecikmeli momentum akışı. Eksen: burun -Z, sağ +X, yukarı +Y; SI. Varsayımlar: FIZIK.md
   Kumanda i: x sağa, y ileri artı (uçaktakinin tersi: burun aşağı), r burun sağa, gaz sağdaki kol 0-1.
   KOLAY: çubuk hız ister, bırakınca durup asılı kalır; kol .5'te yüksekliği korur. GERÇEK: çubuk gövdenin eğimini ister, bırakınca düzelir ama kayma sürer; kol doğrudan pala açısıdır. */
const cl = (x, a, b) => x < a ? a : x > b ? b : x, G = 9.81;
export const CIK = { fx: 0, fy: 0, fz: 0, L: 0, M: 0, N: 0, Dp: 0, Dq: 0, Dr: 0, sg: 0, sars: 0 };
/* t.rotor: R yarıçap, uc pala ucu hızı, dol doluluk, a taşıma eğimi, h göbeğin ağırlık merkezinden yüksekliği, kat göbek sertliği (Nm/rad), guc motor (W), tk kuyruk momenti sınırı (Nm), cyc çevrimsel sınır (rad), t0 t1 kolun pala açısı aralığı (rad), alan ön, yan, üst sürükleme alanları (m²) */
export function rotorSifirla(U, havada) { U.vi = havada ? 11 : 0; U.th = havada ? U.t.rotor.t0 + .6 * (U.t.rotor.t1 - U.t.rotor.t0) : U.t.rotor.t0; U.a1 = U.b1 = U.tn = 0; U.motor = U.dev = havada ? 1 : 0; U.hy = null; U.tork = 0; U.vrs = 0; }

/* b: gövde ekseninde hava hızı; d: dönme matrisinin sütunları (sağ a, yukarı b, arka c); on: ilerideki en yüksek zemin */
export function rotorAdim(U, dt, ro, bx, by, bz, a1, b1, c0, c1, c2, p, q, r, on) {
  const t = U.t, T = t.rotor, k = U.k, C = CIK, W = t.m * G, A = Math.PI * T.R * T.R, [Iq, Ir, Ip] = t.I, kol = U.kolay, yuk = U.yuk;
  k.takim = 1; k.flap = k.fren = k.ab = 0;
  /* motor: kol kalkınca çalışır, sonra devri kendi korur; güç yetmezse devir düşer */
  if (!U.motor && (kol || k.gaz > .08)) U.motor = 1; const hd = U.motor ? cl(1 - .3 * (U.tork - 1), .72, 1) : 0; U.dev += cl(hd - U.dev, -.22 * dt, (U.dev < .9 ? .38 : .8) * dt);
  const dv = U.dev, uc = Math.max(20, T.uc * dv), mu = cl(Math.hypot(bx, bz) / uc, 0, .5), yat = Math.hypot(bx, bz);

  /* ---- kumanda: istenen tutum, dönme hızı ve pala açısı ---- */
  const oy = Math.hypot(c0, c2) || 1e-3, ix = -c0 / oy, iz = -c2 / oy /* burnun yatay yönü */, u = U.v.x * ix + U.v.z * iz, s = -U.v.x * iz + U.v.z * ix, eg = Math.asin(cl(-c1, -1, 1)), yt = Math.atan2(-a1, b1), hazir = dv > .88; let pd, qd, rd, th;
  if (kol) {
    const kalk = !U.yerde || k.gaz > .56, hz = Math.hypot(u, s), ac = cl((on + 14 - U.p.y) / 45, 0, .9) /* yamaç tırmanıştan hızlı yükseliyorsa yavaşlar */, ck = U.cek && Math.abs(k.y) + Math.abs(k.x) + Math.abs(k.r) < .05 /* görev bir noktaya yanaşmayı istiyorsa ve kumanda boştaysa */, cx = ck ? U.cek.x - U.p.x : 0, cz = ck ? U.cek.z - U.p.z : 0, ist = (k.y > 0 ? Math.min(1, k.y * 1.12) * T.hiz * (1 - ac) : k.y * 11) + cl((cx * ix + cz * iz) * .4, -4, 4), f = cl((Math.abs(u) - 7) / 8, 0, 1), f1 = 1 - f;
    /* yavaşken çubuk yana burnu çevirir, yatış yan kaymayı durdurur; hızlanınca uçak gibi yatıp döner, burun havanın geldiği yöne bakar */
    const w = k.x * .95, ai = cl((ist - u) * .5, -4.4, 3.8 * Math.max(.1, 1 - 1.3 * Math.abs(yt)) * cl((1.08 - U.tork) * 5, .1, 1)) /* yatarken ve motor zorlanırken hızlanma beklesin */ + Math.sign(u) * .5 * ro * u * u * T.alan[0] / t.m, as = cl(w * u + (k.r * 9 + cl((cz * ix - cx * iz) * .4, -4, 4) - s) * .7, -7, 7), v1 = Math.max(12, Math.abs(u));
    const egi = U.yerde ? 0 : cl(-Math.atan(ai / G), -.36, .34 - .06 * cl((Math.abs(u) - 25) / 30, 0, 1)), yti = U.yerde ? 0 : Math.atan(as / G) * f1 + cl(k.x * .75 + k.r * .15, -.75, .75) * f, kz = yuk < 3 ? .5 : 1;
    qd = cl((egi - eg) * 2.6 * kz, -.7, .7) + f * G * Math.tan(cl(yt, -1, 1)) * Math.sin(yt) / v1; pd = cl((yti - yt) * 3 * kz, -1.3, 1.3); rd = U.yerde && !kalk ? 0 : w * f1 + f * (G * Math.sin(yt) / v1 + 1.4 * cl(bx / v1, -.4, .4));
    const c = (k.gaz - .5) * 2, alc = Math.min(7.5, .7 + Math.max(0, yuk - 1.6) * .24); let vy = c > .06 ? c * T.tir : c < -.06 ? Math.max(c * 7.5, -alc) : 0; if (vy) U.hy = null; else { U.hy ??= U.p.y + U.v.y * .6; vy = cl((U.hy - U.p.y) * .9, -3, 3); }
    /* ileri giderken araziye yapışmaz: hız arttıkça pay büyür, yavaşken istediği yere konar */ const pay = on + cl((hz - 6) * .8, 0, 26); if (hz > 6 && U.p.y < pay + 4) { const g = cl((pay - U.p.y) * .8, -2, T.tir + Math.abs(u) * .3) /* hızını yüksekliğe çevirir */; if (g > vy) { vy = g; U.hy = null; } }
    const ay = cl((vy - U.v.y) * 1.7, -4.5, 3.6), dik = Math.max(.55, b1); if (U.yerde && !kalk || !hazir) th = T.t0; else { const CT = t.m * (G + ay) / dik / (ro * A * uc * uc * yerEt(U, T, yat)), la = (by + U.vi) / uc; th = 3 / (1 + 1.5 * mu * mu) * (2 * CT / (T.dol * T.a) + la / 2); }
  } else {
    /* çubuk tutum ister: ileri en çok 30, yana 50 derece. Hızı, yüksekliği ve yönü pilot tutar */ const e = U.yerde ? .2 : 1, f = cl((yat - 12) / 12, 0, 1), v1 = Math.max(12, yat); qd = cl((-k.y * .52 * e - eg) * 2.4, -.8, .8) + f * G * Math.tan(cl(yt, -1, 1)) * Math.sin(yt) / v1; pd = cl((k.x * .87 * e - yt) * 2.8, -1.4, 1.4); rd = k.r * 1.1 + f * G * Math.sin(yt) / v1; th = hazir ? T.t0 + k.gaz * (T.t1 - T.t0) : T.t0; U.hy = null;
  }
  th = cl(th, T.t0, T.t1); U.th += cl((th - U.th) * Math.min(1, dt * 14), -.5 * dt, .5 * dt);

  /* ---- pervane ---- */
  const Vn = by, vi = U.vi, la = (Vn + vi) / uc;
  /* halka girdabı: dik ve hızlı alçalırken pervane kendi rüzgârına girer, ileri gidince geçer */ const vh = Math.sqrt(W / (2 * ro * A)), gir = cl((-Vn / vh - .55) * 3, 0, 1) * cl(1 - yat / 9, 0, 1) * (yuk > 6 ? 1 : 0); U.vrs += (gir - U.vrs) * Math.min(1, dt * 1.6);
  let CT = T.dol * T.a / 2 * (U.th / 3 * (1 + 1.5 * mu * mu) - la / 2); const cs = CT / T.dol, sin = T.ctm; /* pala tutunma sınırı */ if (cs > sin * .85) CT = T.dol * (sin * .85 + sin * .15 * Math.tanh((cs - sin * .85) / (sin * .15))); CT = Math.max(CT, -.002);
  const F = CT * ro * A * uc * uc * yerEt(U, T, yat) * (1 - .24 * U.vrs); U.F = Math.max(0, F);
  const kars = 2 * ro * A * Math.sqrt(yat * yat + (Vn + vi) * (Vn + vi) + 4); U.vi += (Math.min(1.7 * vh, Math.max(0, F) / kars) - vi) * Math.min(1, dt * 9);
  const guc = Math.max(0, F * (Vn + vi)) + T.dol * .011 / 8 * ro * A * uc ** 3 * (1 + 4.6 * mu * mu) + .5 * ro * yat ** 3 * T.alan[0] * .35; U.tork += (guc / (T.guc * Math.min(1, ro / 1.0)) - U.tork) * Math.min(1, dt * 4);

  /* ---- momentler: disk eğimi göbeği ve gövdeyi eğer; disk dönmeye direnir (sönüm) ---- */
  const Kb = Math.max(0, F) * T.h + T.kat * dv * dv, om = Math.max(8, uc / T.R), so = 16 / (7.5 * om) * Kb, qs = .5 * ro * yat * Math.max(0, -bz);
  C.Dp = so + 300; C.Dq = so * 1.1 + qs * 4 + 900; C.Dr = 2600 * dv + qs * 9;
  const cyc = T.cyc, on_ = cl((Iq * (qd - q) * 4.2 + C.Dq * q) / Math.max(4e4, Kb), -cyc, cyc), ya = cl((Ip * (pd - p) * 7 + C.Dp * p) / Math.max(4e4, Kb), -cyc, cyc), ge = Math.min(1, dt * 16); U.a1 += (on_ - U.a1) * ge; U.b1 += (ya - U.b1) * ge;
  /* kuyruk pervanesi: ana pervanenin tepkisini de karşılar. Kol sert oynatılınca burun bir an savrulur */ const Q = guc / om, tn = cl(Ir * (rd - r) * 4 + C.Dr * r - Q - fin(qs, bx, bz), -T.tk, T.tk) * dv; U.tn += (tn - U.tn) * Math.min(1, dt * 11);
  C.M = Kb * U.a1; C.L = Kb * U.b1; C.N = U.tn + Q * dv + fin(qs, bx, bz);
  /* ---- kuvvetler: itki diske dik; gövde sürüklemesi üç eksende ---- */ const h5 = .5 * ro;
  C.fx = F * Math.sin(U.b1) - h5 * Math.abs(bx) * bx * T.alan[1]; C.fz = F * Math.sin(U.a1) - h5 * Math.abs(bz) * bz * T.alan[0]; C.fy = F * Math.cos(U.a1) * Math.cos(U.b1) - h5 * Math.abs(by) * by * T.alan[2];
  /* yerde duruyor: kızağın durgun sürtünmesi yamaçta kaymayı önler */ if (U.yerde && F < W * .45 && U.v.length() < 1 && Math.abs(c1) < .5 && Math.abs(a1) < .5) { U.v.multiplyScalar(.2); U.w.multiplyScalar(.6); }
  C.sg = 0; U.stol = U.vrs > .3 && !U.yerde ? U.vrs : 0; C.sars = Math.max(U.vrs * .9, (U.yerde ? .12 : .05) * dv, cl((yat - T.hiz) / 30, 0, .4)); }
/* kuyruk dikmesi: burnu gidiş yönüne çevirir */
const fin = (qs, bx, bz) => qs > 1 ? qs * (11 * cl(bx / Math.max(6, Math.abs(bz)), -.5, .5) - 5 /* dikme biraz dönük: hızlıyken kuyruk pervanesinin yükünü alır */) : 0;
/* yer etkisi: pervane yere yakınken aynı güçle daha çok taşır */
const yerEt = (U, T, yat) => { const z = Math.max(T.R * .45, U.yuk + T.h), e = T.R / (4 * z); return 1 + (Math.min(1.22, 1 / (1 - e * e)) - 1) * cl(1 - yat / 18, 0, 1); };
