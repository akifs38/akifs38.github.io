/* Penaltılar takılmadan bitiyor mu, kaçı gol:  node frikik-src/test-lig/penalti.mjs */
import { Mac } from '../public/lig/js/mac.js?v=3';
let kotu = 0;
for (const t of [0, 1]) { let gol = 0, biten = 0; const N = 60; for (let i = 0; i < N; i++) { const M = new Mac({ zor: 1, tohum: 77 + i * 7919 }); M.santra(0); for (let j = 0; j < 120; j++) M.adim(); M.dur('penalti', t, 0, t ? 21.5 : -21.5); const s0 = M.skor[t]; let vurdu = false;
  for (let j = 0; j < 60 * 14; j++) { M.girdi.x = [-.9, 0, .9][i % 3]; M.girdi.z = t ? 0 : -.5; if (t === 0 && M.faz === 'dur' && M.d.al === M.aktif && M.d.hazir > .6 && !vurdu) { M.bas('sut', .35 + (i % 4) * .1); } M.adim(); if (M.faz === 'oyun') vurdu = true; if (M.faz === 'gol') { vurdu = true; break; } if (vurdu && M.faz === 'dur') break; } if (vurdu) biten++; if (M.skor[t] > s0) gol++; }
  const o = gol / N, d = biten === N && o >= .4 && o <= .95; if (!d) kotu++; console.log(`${d ? 'tamam' : 'HATA '} ${t ? 'rakibin' : 'bizim'} penaltımız: ${biten}/${N} kullanıldı, %${Math.round(o * 100)} gol`); }
process.exit(kotu ? 1 : 0);
