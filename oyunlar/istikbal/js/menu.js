/* Menü, uçak ve koşul seçimi, duraklatma ayarları, ilk uçuş notu, sonuç ekranının düzeni.
   X: ana.js'in verdiği bağlam (K kayıt, ses, kum, O, GOREV, durum, uc, devam, menu, sahne, yazK, elde). */
import { FILO } from './filo.js?v=11';
import { sure } from './gorev.js?v=11';
import { rovans } from './cok.js?v=11';
const $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s); let X, K, ses;
export const menuBagla = x => { X = x; K = x.K; ses = x.ses; };
export const SAAT = { safak: ['Şafak', 5.5, 98, 1.5], sabah: ['Sabah', 17, 118, 1.25], ogle: ['Öğle', 41, 232, 1.05], aksam: ['Akşam', 6.5, 262, 1.7] }, HAVA = { acik: ['Açık', .40, .15], parcali: ['Parçalı', .56, .3], bulutlu: ['Bulutlu', .72, .5] }, MEV = { yaz: ['Yaz', 3350], bahar: ['Bahar', 2550], kis: ['Kış', 1350] }, UCAK = Object.fromEntries(Object.entries(FILO).map(([k, f]) => [k, [f.ad]])), BAS = { pist: ['Erkilet pisti'], erciyes: ['Erciyes'], kapadokya: ['Kapadokya'], yahyali: ['Yahyalı'], derebag: ['Derebağ'], kapuzbasi: ['Kapuzbaşı'] };
export const DN = { ucak: ['Uçak', UCAK], bas: ['Başlangıç', BAS], saat: ['Saat', SAAT], hava: ['Hava', HAVA], mevsim: ['Mevsim', MEV] };

/* üstten görünüş: sağ yarının köşeleri (burun yukarı, 48 birim), sol yarı aynası. ek: ayrı parçalar. Listede olmayan uçak jet çizimini alır. */
const BICIM = {
  jet: [[[0, 1], [1, 5], [2, 12], [3.4, 17], [15, 27], [15, 30], [3.6, 29.5], [3.4, 35], [9.5, 41], [9.5, 43.5], [2.4, 42.5], [2, 45], [0, 45]]],
  pervane: [[[0, 5], [1.6, 6], [2.6, 10], [2.7, 17], [21, 19], [21, 22.5], [2.6, 25], [1.3, 38], [8.5, 40], [8.5, 43], [0, 44]], 'M15 3.5h18v2H15z'],
  kaan: [[[0, 1], [1.2, 5], [2, 10], [4, 14.5], [4.4, 18], [17, 29.5], [17, 32], [5.6, 34.5], [5.4, 37], [11.5, 42], [11.5, 44.5], [4.8, 43], [4.4, 45.5], [.9, 45.5], [0, 43]]],
  heli: [[[0, 6], [2.6, 8], [4.6, 13], [4.8, 21], [3, 26], [1.3, 29], [1, 40], [6, 40.5], [6, 43], [1, 43], [1, 46], [0, 46]], 'M23.2 17.500L7.600 1.900 5.900 3.600 21.500 19.200zM24.800 17.500L40.400 1.900 42.100 3.600 26.500 19.200zM23.200 20.500L7.600 36.100 5.900 34.400 21.500 18.800zM24.800 20.500L40.400 36.100 42.100 34.400 26.500 18.800z'],
  tank: [[[0, 12], [9.5, 12], [9.5, 9], [16, 9], [16, 45], [9.5, 45], [9.5, 43], [0, 43]], 'M22.600 0h2.800v13h-2.800z'],
  tb2: [[[0, 10], [2, 12], [2.6, 19], [23.5, 21.5], [23.5, 23.5], [2.6, 25.5], [2, 30], [0, 30]], 'M17 24h1.800v13H17zM29.2 24H31v13h-1.800zM16.5 37L24 33.5 31.5 37v2.5L24 36.2 16.5 39.5z']
};
const cizim = k => { const [P, ek = ''] = BICIM[k] || BICIM.jet, y = [...P.map(([x, y]) => [24 + x, y]), ...P.slice().reverse().map(([x, y]) => [24 - x, y])]; return `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M${y.map(q => q.join(' ')).join('L')}z${ek}"/></svg>`; };

/* bu göreve girebilen uçaklar */
export const secenek = g => Object.keys(FILO).filter(k => g.yalniz ? g.yalniz.includes(k) : !FILO[k].kara && !g.haric?.includes(k) && (!g.savas || FILO[k].avci));
export function uygunUcak() { const L = secenek(secG()); if (!L.includes(K.sec.ucak)) K.sec.ucak = L[0]; }
export const secG = () => X.GOREV.find(g => g.id === K.gorev) || X.GOREV[0];
export const rAd = g => g.id + (g.birim && !(g.savas && K.sec.ucak === 'jet') ? FILO[K.sec.ucak]?.rekor || '' : '');
export const rekorYaz = g => { const r = K.rekor[rAd(g)]; return r === undefined ? '' : g.birim === 'puan' ? r + ' puan' : g.birim ? sure(r) : 'Tamam'; };
/* giremeyen uçağın nedeni */
const karaMi = g => !!g.yalniz?.some(k => FILO[k].kara), neden = (g, k) => karaMi(g) ? 'Tank düellosu yalnız Kangal ile oynanır' : FILO[k].kara ? `${FILO[k].ad} uçmaz. Tank düellosu görevini seç` : g.yalniz ? `Bu görev yalnız ${g.yalniz.map(a => FILO[a]?.ad).filter(Boolean).join(' ve ')} ile uçulur` : g.haric?.includes(k) ? `${FILO[k].ad} piste gerek duymaz, bu görev uçaklar için` : `${FILO[k].ad} giremez, avcı uçak gerekir`;

/* kaydırılabilen kutunun hangi ucu devam ediyor (css solduruyor) */
const kayar = e => { const o = () => { const b = e.scrollHeight - e.clientHeight; e.dataset.kay = b < 4 ? '' : (e.scrollTop > 3 ? 'u' : '') + (e.scrollTop < b - 3 ? 'a' : ''); }; e.addEventListener('scroll', o, { passive: true }); new ResizeObserver(o).observe(e); e.dataset.kay = ''; return o; };
let gorKay, ayKay, notT;

/* sahne pahalı olabilir (uçak ilk kez kurulur, ışık değişir): önce yazı ekrana gelsin, sahne ardından */
let sahneT; const sahneSonra = () => { clearTimeout(sahneT); sahneT = setTimeout(() => X.durum === 'menu' && X.sahne(), 30); };
const sec = () => { ses.ac(); ses.tik(); };
function ucakSec(k, y) { const g = secG(); if (!secenek(g).includes(k)) { sec(); clearTimeout(notT); $('#ucad p').textContent = neden(g, k); notT = setTimeout(yazi, 2600); return; } if (k === K.sec.ucak) return; sec(); const L = Object.keys(FILO), e = $('#ucad'); y ||= Math.sign(L.indexOf(k) - L.indexOf(K.sec.ucak)); K.sec.ucak = k; X.yazK(); delete e.dataset.gel; yazi(); void e.offsetWidth; e.dataset.gel = y; sahneSonra(); }
function ucakGec(y) { const L = secenek(secG()); if (L.length > 1) ucakSec(L[(L.indexOf(K.sec.ucak) + y + L.length) % L.length], y); else { const d = Object.keys(FILO).find(k => !L.includes(k)); if (d) ucakSec(d); } }

export function menuKur() {
  $('#gor').innerHTML = X.GOREV.map(g => `<li><button data-g="${g.id}"><b>${g.ad}</b><small>${g.kisa}</small><em></em></button></li>`).join(''); gorKay = kayar($('#gor')); ayKay = kayar($('#ayar'));
  $('#gor').onclick = e => { const b = e.target.closest('[data-g]'); if (!b || b.dataset.g === K.gorev) return; sec(); K.gorev = b.dataset.g; Object.assign(K.sec, secG().oner); uygunUcak(); X.yazK(); yazi(); b.scrollIntoView({ block: 'nearest' }); sahneSonra(); };
  $('#sec').dataset.k = 'ucak'; $('#sec').innerHTML = Object.keys(FILO).map(k => `<button data-v="${k}" aria-label="${FILO[k].ad}">${cizim(k)}</button>`).join(''); $('#sec').onclick = e => { const b = e.target.closest('[data-v]'); if (b) ucakSec(b.dataset.v); };
  $('#ok').onclick = e => { const b = e.target.closest('[data-y]'); if (b) ucakGec(+b.dataset.y); };
  $('#dn').innerHTML = Object.keys(DN).filter(k => k !== 'ucak').map(k => `<button data-d="${k}"></button>`).join(''); $('#dn').onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; sec(); const k = b.dataset.d, a = Object.keys(DN[k][1]); K.sec[k] = a[(a.indexOf(K.sec[k]) + 1) % a.length]; X.yazK(); yazi(); if (k !== 'bas') sahneSonra(); };
  /* uçağın üstünde yana kaydırma */ let s = null, kaydi = -1e3; const M = $('#menu'); M.addEventListener('click', e => { if (performance.now() - kaydi < 350) { e.stopPropagation(); e.preventDefault(); } }, true); M.addEventListener('pointerdown', e => { kaydi = -1e3; s = e.target.closest('#gor,.alt') ? null : [e.pointerId, e.clientX, e.clientY]; }); M.addEventListener('pointerup', e => { if (!s || e.pointerId !== s[0]) return; const x = e.clientX - s[1], y = e.clientY - s[2]; s = null; if (Math.abs(x) > 44 && Math.abs(x) > Math.abs(y) * 1.4) { kaydi = performance.now(); ucakGec(x < 0 ? 1 : -1); } }); M.addEventListener('pointercancel', () => s = null);
  $('#kay').onclick = () => { const p = $('#kayp'); p.hidden = !p.hidden; $('#kay').setAttribute('aria-expanded', !p.hidden); }; M.addEventListener('pointerdown', e => { if (!e.target.closest('.alt') && !$('#kayp').hidden) $('#kay').click(); });
  $('#uc').onclick = () => { ses.ac(); if (nasB[K.sec.ucak] ? !K[nasB[K.sec.ucak]] : !K.nas && !Object.keys(K.rekor).length) nasil('#menu'); else kalk(); };
  $('#dvm').onclick = X.devam; $('#yen').onclick = () => X.uc(); $('#tkr').onclick = () => X.O?.g?.cok ? rovans() : X.uc(); $('#cik').onclick = $('#mnu').onclick = X.menu; $('#nsl').onclick = () => nasil('#ara');
  $('#nst').onclick = () => { const a = nasG; $('#nas').hidden = true; if (a === '#menu') { K[nasB[K.sec.ucak] || 'nas'] = 1; X.yazK(); kalk(); } else $(a).hidden = false; };
  /* uçuş ya da menü başka yoldan açılırsa (tuş, oyun kolu) not kapanır */ new MutationObserver(() => { if (X.durum !== nasD) $('#nas').hidden = true; }).observe($('#oyun'), { attributeFilter: ['hidden'] });
  new MutationObserver(() => { if (!$('#son').hidden) sonDuzen(); }).observe($('#son'), { attributeFilter: ['hidden'] });
  addEventListener('pointerdown', () => ses.ac(), { once: true });
}
/* parmakla dokununca: eğme izni ve tam ekran yalnız burada istenebilir */
export function tamEkran() { if (K.egme && !X.kum.egik) X.kum.egmeAc().then(v => { if (v) X.kum.sifirla = true; }); if (X.elde && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => { })).catch(() => { }); }
function kalk() { tamEkran(); X.uc(); }

function yazi() {
  clearTimeout(notT); const g = secG(), L = secenek(g), f = FILO[K.sec.ucak];
  for (const b of $$('[data-g]')) { const q = X.GOREV.find(q => q.id === b.dataset.g), s = b.dataset.g === K.gorev, r = rekorYaz(q); b.setAttribute('aria-current', s); b.lastElementChild.textContent = s && q.birim ? r ? 'Rekor ' + r : 'Rekor yok' : r; }
  $('#uc').textContent = karaMi(g) ? 'Başla' : 'Uç'; $('#ucad h2').textContent = f.ad; $('#ucad p').textContent = f.tanim;
  for (const b of $$('#sec [data-v]')) { const k = b.dataset.v, v = L.includes(k); b.setAttribute('aria-pressed', k === K.sec.ucak); v ? b.removeAttribute('aria-disabled') : b.setAttribute('aria-disabled', 'true'); b.title = v ? FILO[k].ad : neden(g, k); }
  for (const b of $$('#dn button')) { const [ad, D] = DN[b.dataset.d], a = Object.keys(D), k = K.sec[b.dataset.d]; b.innerHTML = `<small>${ad}</small>${b.dataset.d === 'bas' && k === 'pist' ? 'Erkilet' : D[k][0]}<i>${a.map(q => `<u${q === k ? ' class="on"' : ''}></u>`).join('')}</i>`; b.setAttribute('aria-label', `${ad}: ${D[k][0]}. Değiştir`); b.hidden = b.dataset.d === 'bas' && K.gorev !== 'serbest'; }
  gorKay?.();
}
export function menuYaz() { yazi(); X.sahne(); }

/* ---- nasıl uçulur: ilk uçuştan önce bir kez, sonra yalnız istenince ---- */
let nasG = '#menu', nasD; const nasB = { heli: 'nasH', tank: 'nasT' } /* bu araçların notu ayrı gösterilir */;
function nasil(g) {
  nasG = g; nasD = X.durum; const yuk = K.kolay ? K.yk : K.yg, fare = document.body.classList.contains('fare');
  const heli = g === '#menu' ? K.sec.ucak === 'heli' : !!X.O?.U?.t.rotor, tank = g === '#menu' ? K.sec.ucak === 'tank' : !!X.O?.U?.t.tank, L = tank ? fare ? [['W, A, S, D', K.kolay ? 'Tank baktığın yöne göre gider.' : 'İleri, geri; sola, sağa döner.'], ['Fare', 'Nişan alır. Sol tuş atar, sağ tuş dürbünü açar.'], ['Halka', 'Namlunun baktığı yer. Artının üstüne oturup küçülünce at.'], ['Zırh', 'Önü kalın, yanı zayıf, arkası en zayıf yeridir.']]
    : [['Çubuk', `${K.sagel ? 'Sağ' : 'Sol'} başparmağın. ${K.kolay ? 'Tank ittiğin yöne gider.' : 'Yukarı ileri, aşağı geri; yana itince döner.'}`], ['Nişan', `${K.sagel ? 'Sol' : 'Sağ'} yanı kaydır. Ateş’e basılıyken de kayar.`], ['Halka', 'Namlunun baktığı yer. Artının üstüne oturup küçülünce at.'], ['Zırh', 'Önü kalın, yanı zayıf, arkası en zayıf yeridir.']]
    : heli ? fare ? [['Ok tuşları', 'İleri, geri git; sağa, sola dön. Bırakınca durur.'], ['Shift, Ctrl', K.kolay ? 'Yüksel, alçal. Bırakınca yüksekliğini korur.' : 'Pala açısını artırır, azaltır.'], ['Q, E', K.kolay ? 'Dönmeden yana kayar.' : 'Kuyruk pervanesi: burnu çevirir.'], ['C, Esc', 'Kamera, duraklatma.']]
    : [['Çubuk', K.egme ? 'Telefonu öne eğince ileri gider, yana eğince döner.' : `${K.sagel ? 'Sağ' : 'Sol'} başparmağın. Yukarı itince ileri gider, yana itince döner. Bırakınca durur.`], ['Kol', `${K.sagel ? 'Sol' : 'Sağ'} kenarda. ${K.kolay ? 'Üstüne basınca yükselir, altına basınca alçalır. Bırakınca olduğu yükseklikte kalır.' : 'Yukarı sürdükçe pala daha çok taşır.'}`], ['İniş', 'Düz bir yerin üstünde dur, yavaşça alçal. Piste gerek yok.'], ['Hedef', 'Kırmızı işaret. Ekranda değilse ok yönüne dön.']]
    : fare ? [['Ok tuşları', `${yuk ? 'Yukarı ok kaldırır, aşağı ok indirir' : 'Aşağı ok kaldırır, yukarı ok indirir'}. Yan oklar döndürür.`], ['Shift, Ctrl', 'Gazı artırır, gazı kısar.'], ['Kırmızı işaret', 'Hedefin orada. Ekranda değilse ok yönüne dön.'], ['C, Boşluk, Esc', 'Kamera, ateş, duraklatma.']]
    : [['Çubuk', `${K.egme ? 'Telefonu eğerek uçarsın.' : `${K.sagel ? 'Sağ' : 'Sol'} başparmağın. ${yuk ? 'Yukarı itince yükselir' : 'Aşağı çekince yükselir'}, yana itince döner.`}`], ['Gaz', `${K.sagel ? 'Sol' : 'Sağ'} kenardaki kol. Yukarı sürünce hızlanır.`], ['Hedef', 'Kırmızı işaret. Ekranda değilse ok yönüne dön.'], ['Hız', 'Düşerse burnu indir ve gaz ver.']];
  $('#nas dl').innerHTML = L.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); $('#nas p').textContent = g === '#menu' ? secG().ad : ''; $('#nash').textContent = tank ? 'Nasıl oynanır' : 'Nasıl uçulur'; $('#nst').textContent = g === '#menu' ? tank ? 'Anladım, başla' : 'Anladım, uç' : 'Geri'; $(g).hidden = true; $('#nas').hidden = false;
}

/* ---- sonuç: yazıları ana.js koyar, burada asıl değer büyütülür, rekor işaretlenir ---- */
function sonDuzen() {
  const s = X.O?.son; if (!s) return; const g = X.O.g, e = $('#son'), P = [...e.querySelectorAll('dl dt')].map(t => [t.textContent, t.nextElementSibling?.textContent || '']); e.dataset.ok = s.ok ? 1 : 0;
  const yeni = P.some(([a, b]) => a === 'Rekor' && b === 'yeni'), ilk = s.ok && g.birim && !yeni && !P.some(([a]) => a === 'Rekorun'), ad = g.birim === 'puan' ? 'Puan' : 'Süre', A = s.ok ? P.find(([a]) => a === ad) : null, div = (a, b, c = '', ek = '') => { const d = document.createElement('div'), t = document.createElement('dt'), v = document.createElement('dd'); d.className = c; t.textContent = a; v.textContent = b; if (ek) { const r = document.createElement('span'); r.className = 'rk'; r.textContent = ek; v.append(r); } d.append(t, v); return d; };
  const R = P.filter(q => q !== A && !(q[0] === 'Rekor' && q[1] === 'yeni')).map(q => div(...q)); if (A) R.unshift(div(...A, 'ana', yeni ? 'Yeni rekor' : ilk ? 'İlk rekorun' : '')); e.querySelector('dl').replaceChildren(...R); e.querySelector('dl').hidden = !R.length;
}

/* ---- duraklatma ayarları: en çok kullanılan önce ---- */
export function ayarKur() {
  const a = $('#ayar'), O = X.O, odak = a.contains(document.activeElement) && document.activeElement.dataset.a, s = (k, L) => `<div role="group" aria-label="${k}"><span>${k}</span><div class="sec">${L.map(([id, ad, on]) => `<button data-a="${id}" aria-pressed="${!!on}">${ad}</button>`).join('')}</div></div>`; if (O?.g) $('#arag').textContent = O.g.ad + (O.sag2 ? ', ' + O.sag2 : '');
  const tank = !!O?.U?.t.tank; $('#nsl').textContent = tank ? 'Nasıl oynanır' : 'Nasıl uçulur'; a.innerHTML = s(tank ? 'Sürüş' : 'Uçuş', [['kolay', 'Kolay', K.kolay], ['gercek', 'Gerçek', !K.kolay]]) + s('Kumanda', [['parmak', 'Parmak', !K.egme], ['egme', 'Telefonu eğ', K.egme]]) + (O?.U?.t.rotor || tank ? '' : s('Yukarı itince', [['yuksel', 'Yüksel', K.kolay ? K.yk : K.yg], ['alcal', 'Alçal', !(K.kolay ? K.yk : K.yg)]])) + s('Çubuk yeri', [['solda', 'Sol', !K.sagel], ['sagda', 'Sağ', K.sagel]]) + `<label>Ses<input type="range" id="sv" min="0" max="100" value="${K.ses}"></label><label>Müzik<input type="range" id="mv" min="0" max="100" value="${K.muz}"></label>` + s('Görüntü', [['dusuk', 'Düşük', K.kalite === 'dusuk'], ['orta', 'Orta', K.kalite === 'orta'], ['yuksek', 'Yüksek', K.kalite === 'yuksek']]);
  $('#sv').oninput = e => { K.ses = +e.target.value; ses.ses = K.ses / 100; X.yazK(); }; $('#mv').oninput = e => { K.muz = +e.target.value; ses.muz = K.muz / 100; X.yazK(); };
  a.onclick = async e => {
    const d = e.target.closest('[data-a]'), i = d?.dataset.a; if (!i) return; if (i === 'yuksel' || i === 'alcal') K[K.kolay ? 'yk' : 'yg'] = i === 'yuksel'; else if (i === 'solda' || i === 'sagda') K.sagel = i === 'sagda'; else if (i === 'kolay' || i === 'gercek') { K.kolay = i === 'kolay'; if (X.O?.U) X.O.U.kolay = K.kolay; } else if (i === 'parmak') K.egme = false; else if (i === 'egme') { K.egme = await X.kum.egmeAc(); if (!K.egme) { d.textContent = 'Eğme izni yok'; return; } X.kum.sifirla = true; }
    else if (K.kalite !== i) { /* oyunu yeniden açar, uçuş biter: ikinci dokunuş ister */ if (!d.dataset.on) { d.parentNode.querySelectorAll('[data-on]').forEach(q => { q.textContent = q.dataset.on; delete q.dataset.on; }); d.dataset.on = d.textContent; d.textContent = 'Yeniden aç'; d.closest('[role]').firstElementChild.textContent = X.O?.U?.t.tank ? 'Görüntü: bu oyun biter' : 'Görüntü: bu uçuş biter'; return; } K.kalite = i; K.kaliteS = 1; X.yazK(); location.reload(); return; }
    X.yazK(); ayarKur(); duzen();
  }; if (odak) a.querySelector(`[data-a=${odak}]`)?.focus({ preventScroll: true }); ayKay?.();
}
/* çubuk ve düğmelerin düzeni */
export function duzen() { const b = document.body.classList; b.toggle('kolay', !!K.kolay); $('#oyun').dir = K.sagel ? 'rtl' : 'ltr'; const y = K.kolay ? K.yk : K.yg, c = $('#cub'), U = X.O?.U, h = !!U?.t.rotor && X.durum !== 'menu', m = X.kum, tk = !!U?.t.tank && X.durum !== 'menu', ig = h || tk; b.toggle('heli', h); b.toggle('tank', tk); if (m && m.nisan !== tk) m.nisan = tk; c.dataset.u = ig ? 'İleri' : y ? 'Yüksel' : 'Alçal'; c.dataset.a = ig ? 'Geri' : y ? 'Alçal' : 'Yüksel';
  /* kolay kipte kol ortaya döner; uçarken gerçeğe geçince kol o anki pala açısından devam eder */ const o = h && !!K.kolay; if (m && m.orta !== o) { const ilk = m.orta === null; m.orta = o; if (h && !o && !ilk) { const r = U.t.rotor; m.gazKoy(Math.min(1, Math.max(0, (U.th - r.t0) / (r.t1 - r.t0)))); } if (h) { U.hy = null; if (!ilk) U.k.gaz = U.i.gaz = m.gaz; } } }
