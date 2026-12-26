/* Uçuş fiziği sınaması. Tarayıcı istemez:  node istikbal/test/ucus.mjs
   Düz bir zeminde uçurur; sınırların dışına çıkan her değer hata verir. */
globalThis.self ??= globalThis;
const { Ucus, TIP, ADIM } = await import('../js/fizik.js?v=5'), { VERI, BOLGE } = await import('../js/dunya.js?v=5');
for (const a in BOLGE) VERI.h[a] = new Float32Array(BOLGE[a].n ** 2).fill(1000);
let kotu = 0; const f = (x, n = 1) => +(+x).toFixed(n);
const bak = (ad, x, alt, ust, birim = '') => { const ok = x >= alt && x <= ust; if (!ok) kotu++; console.log(`${ok ? 'tamam' : 'HATA '}  ${ad}: ${f(x, 3)} ${birim}  [${alt} … ${ust}]`); };
const yeni = (t, h, v, gaz, tohum = 1) => { const U = new Ucus(t, tohum); U.tur_ = 0; U.koy(0, h, 24640, 0, v); U.k.takim = U.i.takim = 0; U.k.gaz = U.i.gaz = U.dev = gaz; return U; };
const uc = (U, sn, is) => { for (let i = 0, n = Math.round(sn / ADIM); i < n && !U.bitti; i++) { is?.(U, i * ADIM); U.adim(ADIM); } return U; };
for (const t of ['jet', 'pervane']) {
  const v0 = t === 'jet' ? 180 : 100, ad = TIP[t].ad;
  { const U = uc(yeni(t, 4000, v0, .6), 120), a = U.aci(); bak(`${ad} eller serbest, irtifa kayması`, U.p.y - 4000, -150, 200, 'm'); bak(`${ad} eller serbest, yatış`, a.yat, -.5, .5, '°'); bak(`${ad} eller serbest, yük`, U.g, .97, 1.03, 'g'); }
  { const a = yeni(t, 4000, v0, .3), b = yeni(t, 4000, v0, 1); uc(a, 20); uc(b, 20); bak(`${ad} gaz hızı artırır`, b.hiz - a.hiz, 10, 200, 'm/sn'); }
  { const U = yeni(t, 4000, v0, .7); let m = 0; uc(U, 1.5, U => { U.i.x = 1; m = Math.max(m, -U.w.z); }); bak(`${ad} yatış hızı`, m * 57.3, 90, 220, '°/sn'); }
  { const U = yeni(t, 3000, t === 'jet' ? 300 : 150, 1); let m = 0; uc(U, 4, U => { U.i.y = 1; m = Math.max(m, U.g); }); bak(`${ad} en çok yük`, m, TIP[t].gmax * .6, TIP[t].gmax + .3, 'g'); }
  { const U = yeni(t, 5000, v0 * .6, 0); let e = Infinity, art = 0; uc(U, 40, (U, s) => { U.i.x = Math.sin(s) * .5; U.i.y = .2; const n = .5 * U.v.lengthSq() + 9.81 * U.p.y; art += Math.max(0, n - e); e = n; }); bak(`${ad} motor boşta enerji artışı`, art, 0, .5, 'J/kg'); }
  { const U = yeni(t, 5000, v0 * .6, 0); let en = 0; uc(U, 40, (U, s) => { U.i.y = s < 14 ? 1 : 0; U.i.gaz = s < 14 ? 0 : 1; en = Math.max(en, U.stol); }); bak(`${ad} yavaşlatınca stol uyarısı`, en, .22, 1); bak(`${ad} stoldan sonra toparlanma, hücum`, U.alfa, -5, 8, '°'); }
  { const U = new Ucus(t); U.tur_ = 0; U.yerlestir(0, 24640, 90); const p = U.p.clone(); uc(U, 30); bak(`${ad} yerde kayma`, U.p.distanceTo(p), 0, .5, 'm'); bak(`${ad} yerde duruş`, U.bitti ? 1 : 0, 0, 0); }
  { /* aynı tohum aynı uçuş, başka tohum başka türbülans */ const k = (U, s) => { U.tur_ = .3; U.i.x = Math.sin(s) * .4; U.i.y = .15; }, a = uc(yeni(t, 4000, v0, .7, 5), 40, k), b = uc(yeni(t, 4000, v0, .7, 5), 40, k), c = uc(yeni(t, 4000, v0, .7, 6), 40, k); bak(`${ad} aynı tohum, fark`, a.p.distanceTo(b.p), 0, 0, 'm'); bak(`${ad} başka tohum, fark`, a.p.distanceTo(c.p), .1, 3000, 'm'); }
}
console.log(kotu ? `\n${kotu} HATA` : '\nHepsi tamam'); process.exit(kotu ? 1 : 0);
