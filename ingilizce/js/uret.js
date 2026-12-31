// Cümleyi kendin üret: konuşarak, taşlarla dizerek ya da yazarak
import { $, $$, simge, kac, S, tikla, kutuAc, kutuKapat } from './arayuz.js?v=1'; import { karsilastir, taslar, karistir } from './metin.js?v=1'; import { veri, yaz } from './kayit.js?v=1'; import * as K from './konus.js?v=1';
export const izinIste = A => new Promise(r => {
  const a = veri().ayar; if (a.soz !== null || !K.tanimaVar) return r(a.soz === true);
  const k = kutuAc(`<h2 id="kutub">Sesini yazıya çevirelim mi?</h2><p style="margin-top:10px">Söylediğin cümleyi tarayıcın tanır. Bunun için sesin tarayıcının sahibine (Google, Apple ya da Microsoft) gidebilir. Bu site sesini kaydetmez ve hiçbir yere göndermez.</p><p style="margin-top:10px;color:var(--y)">İstemezsen de konuşarak çalışırsın: söyler, doğrusunu dinler, kendin karşılaştırırsın. Ayarlardan değiştirebilirsin.</p><div class="dg"><button class="d" data-v="0">Kendim karşılaştırırım</button><button class="d koyu" data-v="1">Tanısın</button></div>`);
  k.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; a.soz = b.dataset.v === '1'; yaz(); kutuKapat(); r(a.soz) };
});
const KIP = { diz: ['dizi', 'Dizerek'], yaz: ['klavye', 'Yazarak'], soz: ['mikrofon', 'Konuşarak'] };
const farkli = (en, r) => { let i = 0; return en.split(/(\s+)/).map(p => { if (!/[a-z0-9]/i.test(p)) return kac(p); const n = karsilastir(p, '').h.length, v = r.var_.slice(i, i + n); i += n; return v.every(Boolean) ? kac(p) : `<s>${kac(p)}</s>` }).join('') };
/* c: {en, tr, ses:[paket, sınırlar, sıra]}
   s: {kip, celdirici[], bas, ust, sinav (yardım ve düzeltme yok), hizli} -> {n: 1-4, dogru, sn, kip, tur} (tur: kayit.js notla) */
export async function uret(A, E, c, s = {}) {
  let kip = s.kip || veri().ayar.kip, yardim = 0, bas = performance.now(), sure = 0, kez = 0, sonra = null; const cal = h => c.ses && S.cal(...c.ses, h), kelime = taslar(c.en);
  const bitir = async (n, r, ek = '') => {
    const iyi = n > 1, yardimli = yardim && r?.dogru; S.tin(iyi || yardimli); const tur = yardim ? 'h' : { diz: 'd', yaz: 'y', soz: 's' }[kip]; if (n === 3 && !s.sinav && kip === 'soz' && sure < 1.6 + .5 * kelime.length) n = 4;
    if (s.sinav) { E.is.innerHTML = ''; return { n, dogru: iyi, sn: sure, kip, tur } }
    E.is.querySelector('.uret')?.remove(); E.is.insertAdjacentHTML('beforeend', `<div class="uret"><p class="soru">${kac(c.tr)}</p>${sonuc_(n, r, ek)}</div>`); E.dugme('Devam'); $('.son [data-cal]', E.is)?.addEventListener('click', () => cal(1)); $('.son [data-yavas]', E.is)?.addEventListener('click', () => cal(.72)); /* Türkçesine uyan başka bir İngilizce cümle de olabilir: son söz öğrencinin; kart yine sık gelsin diye not 'zor' olur, ölçümlere de girmez */ if (n === 1 && ek && !r?.dogru) E.alt.innerHTML = '<div class="yan"><button class="d" data-olur>Benimki de olur</button><button class="d koyu anad">Devam</button></div>';
    cal(1); const q = await A.tik(E.alt, 'button'); S.dur(); if ('olur' in q.dataset) return { n: 2, dogru: true, sn: sure, kip, tur: 'o' }; return { n, dogru: iyi, sn: sure, kip, tur };
  };
  const sonuc_ = (n, r, ek) => `<div class="son ${n > 1 || r?.dogru ? '' : 'kotu'}" role="status"><div class="sr"><div><b class="bs">${n === 1 && r?.dogru ? 'Yardımla oldu' : n === 1 ? 'Doğrusu' : n === 2 ? 'Oldu' : n === 4 ? 'Hemen geldi' : 'Doğru'}</b><p class="en fark" lang="en" data-c="${kac(c.en)}">${r && n === 1 && !r.dogru ? farkli(c.en, r) : tikla(c.en)}</p>${ek ? `<p class="tr">${ek}</p>` : ''}</div><button class="y" data-cal aria-label="Dinle">${simge('oynat')}</button><button class="y" data-yavas aria-label="Yavaş dinle">${simge('yavas')}</button></div></div>`;
  const ciz = () => {
    K.tanimaDur(); E.is.innerHTML = `<div class="uret">${s.ust || ''}<p class="durum">${s.bas || 'İngilizce söyle'}</p><p class="soru">${kac(c.tr)}</p><div class="yer"></div></div>`;
    const y = $('.yer', E.is); y.style.cssText = 'display:flex;flex-direction:column;gap:14px;flex:1';
    const kipler = s.kipSabit ? '' : `<div class="kipler" role="group" aria-label="Cevap biçimi"><span>${KIP[kip][1]}</span>${Object.entries(KIP).map(([k, [i, t]]) => `<button class="y ${k === kip ? 'etkin' : ''}" data-kip="${k}" aria-pressed="${k === kip}" aria-label="${t}">${simge(i, 22)}</button>`).join('')}</div>`;
    return [y, kipler];
  };
  return A.sar(new Promise(cozum => {
    // bir ipucu 'zor', daha çoğu 'bilemedi' sayılır: cümleyi ipucu kurmuşsa hatırlanmış değildir
    const notu = r => [yardim > 1 ? 1 : yardim ? 2 : 3, r, yardim > 1 ? 'Birden çok ipucu aldın, yakında yeniden sorulacak.' : r.baska ? 'Seninki de doğru. Derste geçen söyleyiş bu.' : r.yanlisYazim ? 'Yazımına dikkat: küçük bir harf farkı var.' : ''];
    const bit = (...a) => { if (!sure) sure = (performance.now() - bas) / 1000; cozum(bitir(...a)) };
    const kur = () => {
      const [y, kipler] = ciz(); const yard = s.sinav ? '<button class="d" data-i="gec">Bilmiyorum</button>' : '<button class="d" data-i="ipucu">İpucu</button>';
      const degis = e => { const b = e.target.closest('[data-kip]'); if (!b || b.dataset.kip === kip) return; kip = b.dataset.kip; if (s.yuk) { veri().ayar.yuk = (veri().ayar.yuk || 0) + 1; yaz() } else if (!s.kip) { veri().ayar.kip = kip; yaz() } if (kip === 'soz' && K.tanimaVar && veri().ayar.soz === null) izinIste(A).then(() => A.ok() && kur()); else kur() };
      if (kip === 'diz') {
        const T = karistir([...kelime, ...(s.celdirici || [])].map((w, i) => ({ w, i })));
        if (T.map(t => t.w).join() === kelime.join() && T.length > 1) T.push(T.shift());
        y.innerHTML = `<div class="cevap bos" data-bos="Sözcüklere sırayla dokun" aria-label="Cevabın"></div><div class="tasl">${T.map((t, i) => `<button class="ts" lang="en" data-t="${i}">${kac(t.w)}</button>`).join('')}</div>${kipler}`;
        E.alt.innerHTML = `<div class="yan">${yard}<button class="d koyu anad" data-i="bak" disabled>Kontrol et</button></div>`; const C = $('.cevap', y), D = [], bak = $('[data-i=bak]', E.alt);
        const tz = () => { C.innerHTML = D.map(i => `<button class="ts" lang="en" data-g="${i}">${kac(T[i].w)}</button>`).join(''); C.classList.toggle('bos', !D.length); $$('.tasl .ts', y).forEach((b, i) => { b.classList.toggle('yok', D.includes(i)); b.disabled = D.includes(i) }); bak.disabled = !D.length };
        y.onclick = e => { const t = e.target.closest('[data-t]'), g = e.target.closest('[data-g]'); if (t) { D.push(+t.dataset.t); tz() } else if (g) { D.splice(D.indexOf(+g.dataset.g), 1); tz() } else degis(e) };
        E.alt.onclick = e => {
          const b = e.target.closest('[data-i]')?.dataset.i; if (b === 'gec') { E.alt.onclick = null; return bit(1) }
          if (b === 'ipucu') { yardim++; let i = 0; while (i < D.length && T[D[i]].w === kelime[i]) i++; D.length = i; const j = T.findIndex((t, q) => t.w === kelime[i] && !D.includes(q)); if (j >= 0) D.push(j); tz() }
          if (b === 'bak') { if (!sure) sure = (performance.now() - bas) / 1000; const v = D.map(i => T[i].w).join(' '), r = karsilastir(c.en, v, 'diz'); if (r.dogru) { E.alt.onclick = null; bit(...notu(r)) } else { E.alt.onclick = null; bit(1, r, `Senin dizdiğin: <span lang="en">${kac(v)}</span>`) } }
        };
      } else if (kip === 'yaz') {
        y.innerHTML = `<input class="yazk" lang="en" autocapitalize="sentences" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="İngilizcesini yaz" placeholder="İngilizcesini yaz">${kipler}`; const g = $('input', y);
        E.alt.innerHTML = `<div class="yan">${yard}<button class="d koyu" data-i="bak">Kontrol et</button></div>`; g.focus({ preventScroll: true }); y.onclick = degis;
        const bak = () => { const v = g.value.trim(); if (!v) return g.focus(); if (!sure) sure = (performance.now() - bas) / 1000; const r = karsilastir(c.en, v, 'yaz'); E.alt.onclick = null; r.dogru ? bit(...notu(r)) : bit(1, r, `Senin yazdığın: <span lang="en">${kac(v)}</span>`) };
        g.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); bak() } }; E.alt.onclick = e => { const b = e.target.closest('[data-i]')?.dataset.i; if (b === 'bak') bak(); if (b === 'gec') { E.alt.onclick = null; bit(1) } if (b === 'ipucu') { yardim++; g.value = kelime.slice(0, yardim).join(' ') + ' '; g.focus() } };
      } else {
        const tani = K.tanimaVar && veri().ayar.soz === true && !s.elle;
        if (tani) {
          y.innerHTML = `<button class="mik" aria-label="Söylemek için dokun">${simge('mikrofon', 44)}</button><p class="duyulan" role="status">Dokun ve söyle</p>${kipler}`; E.alt.innerHTML = `<div class="yan">${yard}<button class="d" data-i="goster">Göster</button></div>`;
          const m = $('.mik', y), d = $('.duyulan', y); let acik = false;
          const soyle = async () => {
            if (acik) return K.tanimaDur(); acik = true; S.dur(); m.classList.add('acik'); d.textContent = 'Dinliyorum'; let ilk = 0; const tm = performance.now();
            const o = await K.dinle({ ara: t => { ilk ||= performance.now(); d.textContent = t }, yeter: t => karsilastir(c.en, t, 'soz').oran === 1 }); if (!A.ok() || !m.isConnected) return; acik = false; m.classList.remove('acik');
            if (o.hata) { if (/not-allowed|service|yok|audio-capture|language/.test(o.hata)) { d.textContent = ''; s.elle = true; kur(); return $('.duyulan', E.is).textContent = 'Tarayıcı sesi tanıyamadı. Söyle, sonra kendin karşılaştır.' } d.textContent = o.hata === 'network' ? 'Tanıma için internet gerekiyor.' : 'Duyamadım, bir daha dener misin?'; return }
            sure ||= Math.max(.3, (tm - bas) / 1000); const R = o.metinler.map(t => [t, karsilastir(c.en, t, 'soz')]).sort((a, b) => b[1].dogru - a[1].dogru || b[1].oran - a[1].oran), [t, r] = R[0]; kez++;
            if (r.dogru) { E.alt.onclick = null; const [n, , ek] = notu(r); return bit(kez > 1 ? Math.min(n, 2) : n, r, ek || (r.var_.every(Boolean) ? '' : `Duyduğum: <span lang="en">${kac(t)}</span>`)) }
            d.innerHTML = `Duyduğum: <b lang="en">${kac(t)}</b>`; E.alt.innerHTML = `<div class="yan"><button class="d" data-i="olmadi">Doğrusunu göster</button><button class="d" data-i="dogruydu">Doğru söyledim</button></div>`; E.alt.dataset.r = '1'; sonra = r;
          };
          y.onclick = e => e.target.closest('.mik') ? soyle() : degis(e);
          E.alt.onclick = e => { const b = e.target.closest('[data-i]')?.dataset.i; if (!b) return; if (b === 'ipucu') { yardim++; $('.duyulan', y).innerHTML = `<b lang="en">${kac(kelime.slice(0, yardim).join(' '))}</b> …`; return } K.tanimaDur(); E.alt.onclick = null; b === 'dogruydu' ? bit(2) : bit(1, sonra) };
        } else {
          y.innerHTML = `<p class="duyulan" role="status">Yüksek sesle söyle, sonra dinleyip karşılaştır.</p>${kipler}`; y.onclick = degis;
          E.alt.innerHTML = `<div class="yan">${s.sinav ? '' : '<button class="d" data-i="ipucu">İpucu</button>'}<button class="d koyu anad" data-i="soyledim">Söyledim</button></div>`;
          E.alt.onclick = async e => { const b = e.target.closest('[data-i]')?.dataset.i; if (b === 'ipucu') { yardim++; $('.duyulan', y).innerHTML = `<b lang="en">${kac(kelime.slice(0, yardim).join(' '))}</b> …` } if (b === 'soyledim') { sure ||= (performance.now() - bas) / 1000; y.innerHTML = sonuc_(3, null, 'Seninki nasıldı?').replace('Doğru</b>', 'Doğrusu</b>'); $('[data-cal]', y).onclick = () => cal(1); $('[data-yavas]', y).onclick = () => cal(.72); y.onclick = null; cal(1); E.alt.onclick = null; E.alt.innerHTML = `<div class="yan"><button class="d" data-n="1">Söyleyemedim</button><button class="d" data-n="2">Biraz farklı</button><button class="d koyu" data-n="3">Aynısı</button></div>`; const q = await A.tik(E.alt, '[data-n]'); S.dur(); const n = Math.min(+q.dataset.n, yardim > 1 ? 1 : yardim ? 2 : 3); E.alt.innerHTML = ''; cozum({ n: n === 3 && sure < 1.6 + .5 * kelime.length ? 4 : n, dogru: n > 1, sn: sure, kip, tur: yardim ? 'h' : 'k' }) } };
        }
      }
    };
    (kip === 'soz' && K.tanimaVar && veri().ayar.soz === null ? A.sar(izinIste(A)) : Promise.resolve()).then(() => { bas = performance.now(); kur() });
  }));
}
// aynı sahnedeki öbür cümlelerden, bu cümlede geçmeyen 1-2 çeldirici sözcük
export const celdir = (en, havuz, n) => { const v = new Set(taslar(en).map(x => x.toLowerCase())), H = [...new Set(havuz.flatMap(taslar))].filter(w => !v.has(w.toLowerCase()) && !/^[A-Z]/.test(w) && !w.includes("'")); return karistir(H).slice(0, n) };
