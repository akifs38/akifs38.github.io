/* Uçuş kontrolü: kumandayı yüzey açısına çevirir. Kuvvet ve momentlere karışmaz; uçağı yalnız kanatçık, irtifa ve istikamet açısıyla yönetir.
   KOLAY kip   her uçakta: çubuk gidilecek yönü gösterir, bırakınca düz uçar, hücum açısı sınırı aşılamaz.
   GERÇEK kip  'fbw' (jet, KAAN): çubuk yük ve yatış hızı ister, yumuşak sınırlayıcı. 'dogrudan' (Kırlangıç): çubuk yüzeye bağlı. 'oto' (TB2): çubuk yatış ve tırmanış açısı ister.
   H (fizik.js doldurur): n1 düz uçuşta gereken yük; p, q, r yatış, yunuslama, sapma hızı (sağa, yukarı, sağa artı); L0, M0, N0 yüzeyler ortadayken moment; La, Lr, Mb, Na, Nr yüzeylerin radyan başına momenti; Dp, Dq, Dr sönüm. */
const cl = (x, a, b) => x < a ? a : x > b ? b : x;
export const ISTEK = { da: 0, de: 0, dr: 0 };
/* istenen açısal ivmeyi veren yüzey açısı: moment denklemi tersine çözülür, açı sınırı aşılmaz */
function yuzeyeCevir(U, H, pn, qn, rn) { const [Ix, Iy, Iz] = U.t.I, m = U.dm, s = ISTEK; if (H.al > 1.2 || H.al < -1.2) { s.da = s.de = s.dr = 0; return; } /* akış tersse yüzeyler ortada bekler */ /* I: yunuslama, sapma, yatış */
  s.de = cl((Ix * qn - (Iy - Iz) * H.p * H.r + H.Dq * H.q - H.M0) / Math.min(H.Mb, -1), -m[1], m[1]);
  s.da = cl((Iz * pn - (Ix - Iy) * H.q * H.r + H.Dp * H.p - H.L0 - H.Lr * U.yz[2]) / Math.max(H.La, 1), -m[0], m[0]);
  s.dr = cl((Iy * rn - (Iz - Ix) * H.p * H.q + H.Dr * H.r - H.N0 - H.Na * s.da) / Math.max(H.Nr, 1), -m[2], m[2]); }

/* çubuktan istenen yatış (kf) ve yük (kn): KOLAY kip ve TB2'nin otomatik pilotu aynı yolu izler */
const YOL = { kf: 0, kn: 0 };
function yol(U, H, oto) { const t = U.t, k = U.k, hs = Math.max(28, U.v.length()), gm = Math.asin(cl(U.v.y / hs, -1, 1)), c = Math.cos(gm), el = H.qb * t.S * 1.2 / (t.m * 9.81), nM = Math.max(1.12, Math.min(t.gmax * .75, el * .85)), al_ = U.yuk < 15, yt = H.yt; let kz = 1.5, hh, nh, gT;
  if (oto) { gT = k.y > 0 ? k.y * .24 : k.y * .3; nh = Math.tan(.87); hh = Math.tan(cl(k.x, -1, 1) * .8); } else { gT = k.y > 0 ? k.y * .96 : k.y * .8; nh = Math.sqrt(Math.max(.2, Math.min(nM, t.kg) ** 2 - 1)); hh = cl(k.x * 1.1, -1, 1) * nh; }
  /* hız azsa tırmanış kısılır, tutunma hızına yaklaşırken burun iner */ const vo = U.ias / t.vr; gT = Math.min(gT, Math.max(al_ ? 0 : -.1 - cl((.9 - vo) * 1.5, 0, .2), (vo - 1) * 1.6 + .05)); if (al_ && k.gaz < .2 && k.takim > .9 && Math.abs(k.y) < .1) gT = -(.35 + U.yuk * .13) / hs; /* gaz kesik, tekerler açık: yumuşak konar */
  if (!oto && U.nis && Math.hypot(k.x, k.y) < .8) { /* top basılıyken burun öne tutma noktasına gider */ const n = U.nis; let e = Math.atan2(n.x, -n.z) - Math.atan2(U.v.x, -U.v.z); e = Math.atan2(Math.sin(e), Math.cos(e)); hh = cl(e * 2.2 * hs / 9.81, -nh, nh); gT = Math.asin(cl(n.y, -1, 1)); kz = 2.4; }
  const nv = cl(c + hs * cl((gT - gm) * kz, -.3, .32) / 9.81, -1.2, nM), en = .12 + Math.max(0, U.yuk - 2) * .05; YOL.kf = cl(Math.atan2(hh, Math.max(.35, nv)), -en, en); YOL.kn = Math.abs(yt) > 1.7 ? .4 : cl(nv * Math.cos(yt) + hh * Math.sin(yt), t.gmin, nM); }

export function kontrol(U, H, dt) { const t = U.t, k = U.k, m = U.dm, s = ISTEK, kol = U.kolay, tur = kol ? 'kolay' : t.kum, et = H.et;
  if (U.yerde && U.hiz < t.vr * 1.25) { /* yerde: çubuk doğrudan irtifa dümeni, kuyruk değmeden burun durdurulur; yatışı tekerlekler tutar, istikamet devrilme sınırının yarısını istemez */ s.de = cl(-m[1] * k.y * (k.y > 0 ? cl((U.tetB - H.tet) / .09, 0, 1) : 1) + H.q * (k.y > 0 ? .5 : .25), -m[1], m[1]); s.da = cl(k.x * m[0] - H.p * .2, -m[0], m[0]); s.dr = cl(cl((k.r * t.yanA / Math.max(6, U.hiz) - H.r) * 2, -1, 1) * m[2], -m[2], m[2]); U.israr = 0; return s; }
  if (tur === 'dogrudan') { /* Kırlangıç: çubuk yüzeye bağlı. Yüksek hızda lövye ağırlaşır: pilotun verebildiği açı gmax yüküne ve yat yatış hızına yeten kadardır. Düzeltme kanatçığı düz uçuş dengesini kendi tutar. */
    const qS = Math.max(1, H.qb * t.S), ag = t.m * 9.81 / (qS * t.cla), bos = Math.abs(k.y) < .04, dn = n => { const a = n * ag; return -(t.Cma * a * .97 + t.Cmq * t.c * 9.81 * n / (2 * H.V * H.V)) / t.Cmde; }; const denge = cl(-(t.Cm0 + t.Cmf * k.flap + t.Cma * cl(H.n1 * ag - U.F * H.al / (qS * t.cla) - t.a0 - k.flap * t.flapCL / t.cla, -.1, .2)) / t.Cmde, -.2, .2) + (U.ayar = cl((U.ayar || 0) + (bos && U.stol < .1 ? (H.gy - H.g1y) * dt * .012 : -(U.ayar || 0) * dt * .3), -.04, .04)), kad = k.y >= 0 ? Math.max(-m[1], dn(t.gmax * .86 - 1)) : Math.min(m[1], dn(t.gmin - 1));
    s.de = cl(denge + (k.y >= 0 ? k.y * kad : -k.y * kad), -m[1], m[1]); s.da = k.x * Math.min(m[0], -t.Clp * t.yat * t.b / (2 * Math.max(20, H.V)) / t.Clda); s.dr = k.r * m[2] * Math.min(1, t.qr / Math.max(1, H.qb)); return s; }
  const gv = 9.81 / Math.max(H.V, 28), oto = tur === 'oto', yn = kol || oto; if (yn) yol(U, H, oto);
  /* yunuslama: istenen yük, yerçekiminin gövdeye düşen payı üstünden dönme hızına çevrilir */
  const ist = yn ? YOL.kn : k.y >= 0 ? H.g1y + k.y * (t.gmax - 1) * Math.min(1, H.qb * t.S * 1.25 / (t.m * 9.81 * t.gmax)) : H.g1y + k.y * (1 - t.gmin); let q = cl((ist - H.g1y) * gv + cl(ist - H.gy, -2, 2) * .055, -t.yuk, t.yuk);
  /* hücum açısı sınırı. GERÇEK kipte çubuk sonda tutulup hız da kaybedilirse sınır yavaşça açılır: uçak uyarıya rağmen tutunma kaybına sokulabilir. */
  let ust = t.ast - (yn ? 4 : 2.5); if (!yn) { U.israr = cl((U.israr || 0) + (k.y > .85 && H.al > (ust - 4) / 57.3 && U.ias < t.vr * 1.05 ? dt / 3 : -dt), 0, 2.2); ust += 14 * Math.max(0, U.israr - 1); }
  const yq = (H.gy - H.g1y) * gv; q = Math.min(q, 2.6 * (ust / 57.3 - H.al) + yq); q = Math.max(q, 2.6 * (-(t.ast - 7) / 57.3 - H.al) + yq); if (yn && U.yuk < 5 && !U.nis) q = Math.min(q, (U.tetB - H.tet) * 2.5);
  /* yatış ve sapma */
  let p = yn ? cl((YOL.kf - H.yt) * 2.8, -t.yat * .8, t.yat * .8) : k.x * t.yat * Math.min(1, .35 + et * .75) * cl((.75 - H.al) * 3, .2, 1); if (!yn) p += -H.be * .4 * et * (H.al < .35 ? 1 : 0);
  const r = k.r * t.sap * (yn ? .5 : 1) - H.g1x * gv + H.be * 1.6 * et + p * Math.tan(cl(H.al, -.2, .4)) * .8;
  const b = (4.2 + (U.sinif === 'jet' ? 2.2 : 0)) * et + .25; yuzeyeCevir(U, H, (p - H.p) * b * 2, (q - H.q) * b * 1.4, (r - H.r) * b * 1.2); return s; }
