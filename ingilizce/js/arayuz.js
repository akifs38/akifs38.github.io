// Ortak arayüz parçaları
import { sahne, simge, kucuk } from './cizim.js?v=1'; import * as S from './ses.js?v=1'; import { kac, bilinen } from './metin.js?v=1'; import { veri, yaz, kartEkle, sureEkle } from './kayit.js?v=1';
export const $ = (s, k = document) => k.querySelector(s), $$ = (s, k = document) => [...k.querySelectorAll(s)];
export const ana = $('#ana');
// Akış: ekran değişince eski akışın beklemeleri hiç uyanmaz, yarım kalan ders kendiliğinden durur
let no = 0;
export function akis() {
  const n = ++no, ok = () => n === no, sar = p => new Promise((r, j) => Promise.resolve(p).then(x => ok() && r(x), e => ok() && j(e)));
  return {
    ok, sar, bekle: ms => sar(new Promise(r => setTimeout(r, ms))),
    tik: (kok, sec = 'button') => sar(new Promise(r => { const f = e => { const b = e.target.closest(sec); if (b && kok.contains(b) && !b.disabled) { kok.removeEventListener('click', f); r(b) } }; kok.addEventListener('click', f) }))
  };
}
const depo = new Map();
export const getir = ad => { if (!depo.has(ad)) depo.set(ad, fetch(`veri/${ad}.json`).then(r => { if (!r.ok) throw Error('veri ' + r.status); return r.json() }).catch(e => { depo.delete(ad); throw e })); return depo.get(ad) };
export let DZ, SZ; export const dizinYukle = async () => { DZ = await getir('dizin'); DZ.h = Object.fromEntries(DZ.sahne.map(s => [s.id, s])); return DZ }; export const sozlukYukle = async () => { SZ = await getir('sozluk'); bilinen.var = w => !!SZ.b[w]; return SZ };
export const DUZEY = { a1: ['A1', 'Başlangıç'], a2: ['A2', 'Temel'], b1: ['B1', 'Kendi başına'], b2: ['B2', 'Rahat konuşma'], c1: ['C1', 'İnce ayar'], c2: ['C2', 'Ana diline yakın'], m1: ['M1', 'İlk günler'], m2: ['M2', 'Güvenlik ve arıza'], m3: ['M3', 'Proje ve yazışma'], m4: ['M4', 'Sunum ve müzakere'] };
export const YOLLAR = { g: ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'], m: ['m1', 'm2', 'm3', 'm4'] };
export const duzeyi = id => id.slice(0, 2), sahneleri = d => DZ.sahne.filter(s => duzeyi(s.id) === d);
export const bittiMi = id => !!veri().sahne[id]?.b;
// Düzey açık mı: ilk düzey hep açık; sonrakiler bir öncekinin %70'i bitince ya da seviye testiyle açılır
export const acikMi = d => { const y = Object.values(YOLLAR).find(x => x.includes(d)), i = y.indexOf(d); if (!i || veri().ac[d]) return true; const o = sahneleri(y[i - 1]); return o.filter(s => bittiMi(s.id)).length >= Math.ceil(o.length * .7) };
export const siradakiSahne = (y = veri().yol) => { for (const d of YOLLAR[y]) { if (!acikMi(d)) continue; if (veri().ac[d + 'x']) continue; const s = sahneleri(d).find(s => !bittiMi(s.id)); if (s) return s } return DZ.sahne.find(s => YOLLAR[y].includes(duzeyi(s.id)) && !bittiMi(s.id)) || null };

// ---- tıklanabilir sözcükler ve sözlük kutusu
const sozcukler = t => t.replace(/Wi-Fi|[A-Za-zÀ-ÿ]+(?:['’][a-z]+)?|[^A-Za-zÀ-ÿ]+/g, x => { const b = x.toLowerCase().replace('’', "'"); return SZ?.b[b] && !(x.length === 1 && !/[aI]/.test(x)) ? `<button class="w" data-w="${kac(b)}">${kac(x)}</button>` : kac(x) });
// noktalama sözcüğünden ayrılıp alt satıra düşmesin
export const tikla = en => en.split(/(\s+)/).map(p => /^[A-Za-zÀ-ÿ’']+$|^\s*$/.test(p) || p.length > 18 ? sozcukler(p) : `<span class="nb">${sozcukler(p)}</span>`).join('');
const kutu = $('#kutu'); let don = null, perde = null;
export function kutuKapat() { if (kutu.hidden) return; kutu.hidden = true; perde?.remove(); perde = null; don?.focus?.({ preventScroll: true }); don = null }
export function kutuAc(html) { don = document.activeElement; kutu.innerHTML = html; kutu.hidden = false; if (!perde) { perde = document.createElement('div'); perde.className = 'perde'; perde.onclick = kutuKapat; document.body.append(perde) } const b = $('button,a,input', kutu); b?.focus({ preventScroll: true }); return kutu }
// cümle içindeki biçim: "used to" /juːst/, "close to" /kloʊs/ gibi yerlerde sözlükteki okunuş geçmez
const sade = c => ' ' + c.toLowerCase().replace(/’/g, "'").replace(/[^a-zà-ÿ' ]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
export const bicim = (b, cumle = '') => { const x = SZ.b[b], c = sade(cumle), o = cumle && SZ.oz.find(o => o[1] === b && c.includes(' ' + o[0] + ' ')); return o ? [x[0], o[2], o[3], 'oz', o[4]] : x };
export const sozcukCal = (b, hiz = 1, cumle = '') => { const [, , , y, i] = bicim(b, cumle); return S.cal('w-' + y, SZ.o[y], i, hiz) };
export const anlam = b => { const x = SZ.b[b]; return x ? x[0] ? SZ.d[x[0]] : SZ.k[b] : '' };
export async function sozcukAc(b, cumle = '') {
  await sozlukYukle(); if (!SZ.b[b]) return; const x = bicim(b, cumle), a = veri().ayar, c = sade(cumle), hd = cumle ? SZ.deyim.filter(([d]) => c.includes(' ' + d + ' ') && (' ' + d + ' ').includes(' ' + b + ' ')) : [], dy = hd.filter(([d]) => !hd.some(([q]) => q !== d && (' ' + q + ' ').includes(' ' + d + ' '))); // iç içe kalıplardan yalnız en uzunu
  const id = 'w:' + b, var_ = !!veri().kart[id];
  kutuAc(`<div class="ks"><button class="y koyu" data-i="cal" aria-label="Dinle">${simge('oynat')}</button><div><h2 id="kutub" lang="en">${kac(b === 'i' ? 'I' : b)}</h2>${x[0] && x[0] !== b ? `<span style="color:var(--y)">${kac(x[0])} sözcüğünden</span>` : ''}</div><button class="y" data-i="yavas" aria-label="Yavaş dinle" style="margin-left:auto">${simge('yavas')}</button></div>
<p class="oku">${a.okunus ? `<b>${kac(x[2])}</b> ` : ''}<span class="ipa">/${kac(x[1])}/</span></p><p class="an">${kac(anlam(b))}</p>${dy.map(([d, t]) => `<p class="dy"><b lang="en">${kac(d)}</b>: ${kac(t)}</p>`).join('')}
<div class="dg"><button class="d" data-i="ekle" ${var_ ? 'disabled' : ''}>${var_ ? 'Tekrarda' : 'Tekrara ekle'}</button><button class="d koyu" data-i="kapat">Tamam</button></div>`);
  kutu.onclick = e => { const i = e.target.closest('[data-i]'); if (!i) return; if (i.dataset.i === 'kapat') kutuKapat(); if (i.dataset.i === 'cal') sozcukCal(b, 1, cumle); if (i.dataset.i === 'yavas') sozcukCal(b, .7, cumle); if (i.dataset.i === 'ekle') { kartEkle(id); veri().kart[id].c = cumle; yaz(); i.disabled = true; i.textContent = 'Eklendi' } };
  sozcukCal(b, 1, cumle);
}
document.addEventListener('click', e => { const w = e.target.closest('.w'); if (w) { e.stopPropagation(); sozcukAc(w.dataset.w, w.closest('[data-c]')?.dataset.c || '') } }, true);
addEventListener('keydown', e => {
  if (e.key === 'Escape') return kutuKapat(); if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (!kutu.hidden) { if (e.key === 'Tab') { const f = $$('button:not(:disabled),a,input', kutu), i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0]?.focus() } } return }
  const y = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  if (e.key === 'Enter' && !/BUTTON|A/.test(document.activeElement?.tagName)) { const b = $('.anad:not(:disabled)'); if (b) { e.preventDefault(); b.click() } }
  if (!y && /^[1-4]$/.test(e.key)) { const b = $$('.sec button:not(:disabled)')[e.key - 1]; if (b) b.click() }
});

// ---- film karesi
export class Film {
  constructor(kok, s, sec) { this.k = kok; kok.className = 'film' + (sec?.beklet ? ' beklet' : ''); kok.innerHTML = sahne(s.mekan, s.kisi, sec) + '<div class="az"></div>'; this.a = $('.az', kok); this.s = s }
  kim(ad) { $$('.kisi', this.k).forEach(g => g.classList.toggle('konusuyor', g.dataset.kisi === ad)) }
  yazi(en, tr = '', sen = false) { this.a.innerHTML = en ? `<span class="t${sen ? ' sen' : ''}" lang="en">${kac(en)}</span>${tr ? `<small>${kac(tr)}</small>` : ''}` : tr ? `<small>${kac(tr)}</small>` : '' }
  async cal(ad, ses, i, kim, hiz = 1) { this.kim(kim); const r = await S.cal(ad, ses, i, hiz); this.kim(null); return r }
}
export const kulakYok = () => { if (!$('.sesyok')) ana.insertAdjacentHTML('afterbegin', '<p class="uyari sesyok" role="status">Ses yüklenemedi. İnternet bağlantını denetle; yazıyla sürdürebilirsin.</p>'); clearTimeout(kulakYok.z); kulakYok.z = setTimeout(() => $('.sesyok')?.remove(), 7e3) };
// ---- ders iskeleti
export function dersEkrani({ adimlar = 1, sade = false, cik = '#/', film = true }) {
  document.body.classList.add('dersde'); scrollTo(0, 0);
  ana.innerHTML = `<div class="ders${sade ? ' sade' : ''}"><div class="dust"><a class="kpt" href="${cik}" aria-label="Kapat">${simge('kapat')}</a><div class="ilr" aria-hidden="true">${'<i></i>'.repeat(adimlar)}</div><span class="ad"></span></div>${film ? '<div class="film"></div>' : ''}<section class="dis" aria-live="polite"></section><div class="dalt"></div></div>`;
  const k = $('.ders', ana), i = $$('.ilr i', k);
  return { k, film: $('.film', k), is: $('.dis', k), alt: $('.dalt', k), ad: t => { $('.ad', k).textContent = t }, ilerle(a, o = 0) { i.forEach((x, j) => x.style.setProperty('--o', j < a ? 1 : j === a ? o : 0)) }, dugme(t, c = 'koyu') { this.alt.innerHTML = `<button class="d ${c} tam anad">${t}</button>`; return this.alt } };
}
// çoktan seçmeli: doğru seçeneği döndürür. secenekler: [{h: html, d: doğru mu, n: açıklama}]
export async function sor(A, E, sec, { iki = false, karis = true, tekrar = null } = {}) {
  const L = karis ? [...sec].sort(() => Math.random() - .5) : sec, u = document.createElement('div'); u.className = 'sec' + (iki ? ' iki' : ''); u.innerHTML = L.map((x, i) => `<button data-n="${i}" data-no="${i + 1}">${x.h}</button>`).join(''); E.is.append(u);
  const b = await A.tik(u, '[data-n]'), s = L[b.dataset.n]; $$('button', u).forEach((x, i) => { x.disabled = true; x.classList.add(L[i].d ? 'iyi' : x === b ? 'kotu' : 'sol') }); S.tin(s.d); return s;
}
export const sonuc = (iyi, bas, ic) => `<div class="son ${iyi ? '' : 'kotu'}" role="status"><b class="bs">${bas}</b>${ic}</div>`;
export const sureSay = tur => { let t = Date.now(); const f = () => { sureEkle(tur, (Date.now() - t) / 1000); t = Date.now() }; return () => { f(); yaz() } };
export { simge, kucuk, sahne, kac, S };
