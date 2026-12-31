// Bir sahnenin dersi: 7 adım. Kaldığın adımdan sürer.
import { $, $$, akis, getir, DZ, sozlukYukle, dersEkrani, Film, sor, sonuc, tikla, simge, kucuk, kac, S, sureSay, kulakYok, siradakiSahne } from './arayuz.js?v=1';
import { uret, celdir } from './uret.js?v=1'; import { taslar, karistir } from './metin.js?v=1'; import { veri, yaz, kartEkle, gunNo, notla } from './kayit.js?v=1';
export const ADIM = ['Tahmin', 'Altyazısız', 'Altyazılı', 'Yakala', 'Kur', 'Konuş', 'Hızlan'];
// tekrara giren kartlar: her kalıp bir kart (her seferinde başka örneği sorulur) ve en çok 3 replik
export const replikler = s => s.b.map((b, i) => [i, taslar(b[0]).length]).filter(x => x[1] >= 4 && x[1] <= 13).slice(0, 3).map(x => x[0]);
const KALIP_N = s => s.x.length;
export const kartlari = s => [...Array.from({ length: KALIP_N(s) }, (_, i) => `${s.id}:k${i}`), ...replikler(s).map(i => `${s.id}:b${i}`)];
// işlev sözcükleri: hızlı konuşmada eriyip duyulmayanlar
const ERIR = "a an the to of for in on at is are am was were be been do does did can could will would have has had and or but from with as than that you your i'm you're it's he's she's we're they're i'll you'll we'll i'd you'd i've don't doesn't didn't isn't can't won't there it him her them his us my me if so just some any up out off".split(' ');
const GRUP = ['a an the', 'in on at to for from of with by', 'is are am was were be been', "do does did don't doesn't didn't", 'can could will would should', 'have has had', "i'm i'll i'd i've", "you're you'll you'd you", "it's he's she's we're they're", 'him her them us me', 'and or but so if', 'up out off on', 'that this there than', 'just still already never', 'it that this them', 'my your his her our', 'some any the more', 'not now never', 'me you him her us', 'as so if when', "isn't wasn't aren't don't", "can't can couldn't could", "won't will wouldn't would", 'there here where then', "doesn't didn't don't isn't"];
function celdirici(b) { const g = GRUP.filter(x => x.split(' ').includes(b)).flatMap(x => x.split(' ')).filter(x => x !== b); return karistir([...new Set(g.length > 2 ? g : [...g, ...ERIR])].filter(x => x !== b)).slice(0, 3) }
export async function ders(id, zorla = -1) {
  const A = akis(); S.dur(); const s0 = DZ.h[id]; if (!s0) return location.replace('#/');
  const E = dersEkrani({ adimlar: 7, cik: '#/yol/' + id.slice(0, 2) }), d = veri().sahne[id] ||= { a: 0 }, film = new Film(E.film, s0); E.is.innerHTML = '<p class="yukleniyor" style="padding:20vh 0">Sahne hazırlanıyor</p>';
  let s; try { [s] = await A.sar(Promise.all([getir(id), sozlukYukle()])) } catch { E.is.innerHTML = sonuc(false, 'Sahne açılamadı', '<p>İnternet bağlantını denetleyip yeniden dene.</p>'); E.dugme('Yeniden dene'); await A.tik(E.alt, '.anad'); return ders(id, zorla) }
  S.paket(id).catch(kulakYok); const say = sureSay('ders'), dus = setInterval(() => { A.ok() ? say() : clearInterval(dus) }, 20e3);
  let a = zorla >= 0 ? zorla : d.a >= 7 ? 0 : d.a; const F = [tahmin, altyazisiz, altyazili, yakala, kur, konus, hizlan];
  const basta = a; for (; a < 7; a++) {
    if (a === 4 && !d.b && basta < 4) { E.ad(''); E.ilerle(4); film.kim(null); film.yazi('', ''); E.is.innerHTML = '<h2>Yarısı tamam</h2><p>Dinlemeyi bitirdin. Kalan üç adımda cümleleri sen kuracaksın.</p><p class="ack">Vaktin yoksa burada bırak, yarın buradan sürer. Araya bir gün girmesi zarar vermez, hatırlamaya yarar.</p>'; E.alt.innerHTML = '<div class="yan"><a class="d" href="#/">Yarın sürdür</a><button class="d koyu anad">Devam et</button></div>'; await A.tik(E.alt, '.anad') }
    E.ad(ADIM[a]); E.ilerle(a, .06); film.kim(null); E.film.hidden = false; E.k.classList.remove('sade'); E.is.innerHTML = ''; E.alt.innerHTML = ''; scrollTo(0, 0); await F[a](a); say(); if (!d.b || a + 1 > d.a) d.a = Math.max(d.a, a + 1); yaz() }
  clearInterval(dus); const ilk = !d.b; d.b = d.b || Date.now(); d.k = (d.k || 0) + 1; if (ilk) kartlari(s0).forEach((k, i) => kartEkle(k, gunNo() + 1)); yaz(); await bitti(ilk);

  async function satirCal(i, hiz) { const [k, , , n] = s.satir[i]; const r = await A.sar(film.cal(id, s.ses, n, k, hiz)); if (r === null) { kulakYok(); await A.bekle(900) } return r }
  // 1. Önce dene, sonra öğren: yanlış tahmin bile öğrenmeyi kolaylaştırır
  async function tahmin(a) {
    film.yazi('', s.durum); const p = s.kalip[0].v[0], p2 = s.kalip[1].v[0];
    E.is.innerHTML = `<h2>${kac(s.ad)}</h2><p>Bu sahnenin sonunda: <b>${kac(s.hedef)}</b></p><p class="ack">Önce iki cümleyi bildiğin kadarıyla dene. Yanlış olması sorun değil; denemek, sonra duyduğunu daha akılda kalıcı yapar.</p>`; E.dugme('Deneyelim'); await A.tik(E.alt, '.anad');
    let n = 0; for (const c of [p, p2]) { E.ilerle(a, .3 + .35 * n++); await uret(A, E, { en: c[0], tr: c[1], ses: [id, s.ses, c[3]] }, { kip: 'diz', bas: 'Tahmin et', celdirici: celdir(c[0], [p[0], p2[0]], 1) }) }
  }
  // 2. Yazı yok: önce kulak
  async function altyazisiz(a) {
    film.yazi('', ''); const oy = async () => { E.is.innerHTML = '<h2>Şimdi izle, yazı yok</h2><p class="ack">Her sözcüğü yakalaman gerekmiyor. Kim, ne istiyor? Ona bak.</p><div class="sayac"><i></i></div>'; E.alt.innerHTML = '<button class="d tam" data-gec>Durdur, soruya geç</button>'; const c = $('.sayac i', E.is); let gec = false; E.alt.onclick = e => { if (e.target.closest('[data-gec]')) { gec = true; S.dur() } }; for (let i = 0; i < s.satir.length && !gec; i++) { c.style.transform = `scaleX(${i / s.satir.length})`; await satirCal(i); if (!gec) await A.bekle(260) } E.alt.onclick = null; film.kim(null) };
    E.is.innerHTML = '<h2>Altyazısız izle</h2><p class="ack">Sahneyi baştan sona, yazı olmadan dinleyeceksin. Sonra tek soru var.</p>'; E.dugme('Oynat', 'sari'); await A.tik(E.alt, '.anad');
    for (let k = 0; k < 3; k++) {
      await oy(); E.ilerle(a, .7); E.alt.innerHTML = ''; E.is.innerHTML = `<h2>${kac(s.soru[0])}</h2>`; const r = await sor(A, E, s.soru.slice(1).map((h, i) => ({ h: kac(h), d: !i })));
      if (k === 0) d.dk = r.d ? 1 : 0; if (r.d || k === 2) { E.dugme(r.d ? 'Şimdi altyazılı' : 'Altyazıyla bakalım'); await A.tik(E.alt, '.anad'); return }
      E.is.insertAdjacentHTML('beforeend', '<p>Bir daha dinle, bu kez soruyu bilerek.</p>'); E.dugme('Yeniden oynat', 'sari'); await A.tik(E.alt, '.anad');
    }
  }
  // 3. Altyazı açık: dinle, sözcüğe dokun, arkasından tekrarla
  async function altyazili(a) {
    const ay = veri().ayar; let hiz = 1, i = 0, oto = null; E.is.innerHTML = `<div style="display:flex;gap:9px;align-items:center"><h2 style="margin-right:auto">Altyazılı</h2><button class="y" data-i="tr" aria-pressed="${!!ay.tr}" aria-label="Türkçesini göster ya da gizle">${simge(ay.tr ? 'goz' : 'gizle')}</button><button class="y" data-i="yavas" aria-pressed="false" aria-label="Yavaş çal">${simge('yavas')}</button></div><p class="ack">Bilmediğin sözcüğe dokun. Her satırı dinleyince aynı tonla arkasından söyle.</p><div class="stl ${ay.tr ? '' : 'gizli'}">${s.satir.map(([k, en, tr], i) => `<div class="st ${k === 'Sen' ? 'ben' : ''}" data-s="${i}">${kucuk(k, 40)}<div><p class="en" lang="en" data-c="${kac(en)}">${tikla(en)}</p><p class="tr">${kac(tr)}</p></div><button class="y" data-cal="${i}" aria-label="${i + 1}. satırı dinle">${simge('oynat', 20)}</button></div>`).join('')}</div><div class="ipk"><h3>${kac(s.ipucu[0])}</h3><p>${kac(s.ipucu[1])}</p></div>`;
    const goster = async i => { $$('.st', E.is).forEach((x, j) => x.classList.toggle('simdi', j === i)); const [k, en, tr] = s.satir[i]; film.yazi(en, ay.tr ? tr : '', k === 'Sen'); await satirCal(i, hiz) };
    E.is.onclick = e => { const b = e.target.closest('[data-cal],[data-i]'); if (!b) return; if (b.dataset.cal) { oto = null; goster(+b.dataset.cal) } if (b.dataset.i === 'tr') { ay.tr = ay.tr ? 0 : 1; yaz(); $('.stl', E.is).classList.toggle('gizli', !ay.tr); b.innerHTML = simge(ay.tr ? 'goz' : 'gizle'); b.setAttribute('aria-pressed', !!ay.tr) } if (b.dataset.i === 'yavas') { hiz = hiz === 1 ? .75 : 1; b.classList.toggle('etkin', hiz < 1); b.setAttribute('aria-pressed', hiz < 1) } };
    E.alt.innerHTML = '<div class="yan"><button class="d" data-oyn>Hepsini oynat</button><button class="d koyu anad">Anladım</button></div>';
    E.alt.onclick = async e => { if (!e.target.closest('[data-oyn]')) return; const o = oto = {}; for (i = 0; i < s.satir.length; i++) { if (oto !== o) return; $(`[data-s="${i}"]`, E.is).scrollIntoView({ block: 'center', behavior: 'smooth' }); await goster(i); await A.bekle(350) } };
    await A.tik(E.alt, '.anad'); oto = null; S.dur(); E.alt.onclick = E.is.onclick = null; film.yazi('');
  }
  // 4. Eriyen küçük sözcükleri kulakla yakala
  async function yakala(a) {
    const kucuk_ = en => en.split(/(\s+)/).map((p, j) => [p.toLowerCase().replace(/[^a-z']/g, ''), j]).filter(([b, j]) => j && ERIR.includes(b)), adaylar = karistir(s.satir.map((x, i) => i).filter(i => taslar(s.satir[i][1]).length >= 4 && kucuk_(s.satir[i][1]).length)).slice(0, 5).sort((x, y) => x - y); let k = 0, dg = 0; E.is.innerHTML = '<h2>Kulağınla yakala</h2><p class="ack">Hızlı konuşmada en çok küçük sözcükler erir. Boşlukta ne dediğini bul.</p>'; E.dugme('Başla'); await A.tik(E.alt, '.anad');
    for (const i of adaylar) {
      E.ilerle(a, k++ / adaylar.length); const [kim, en, tr] = s.satir[i], P = en.split(/(\s+)/), ay = kucuk_(en), [b, j] = ay[Math.random() * ay.length | 0];
      const bos = P.map((p, q) => q === j ? '_____' + p.replace(/^[A-Za-z']+/, '') : p).join(''); film.yazi(bos, '', kim === 'Sen'); E.alt.innerHTML = ''; E.is.innerHTML = `<div style="display:flex;gap:12px;align-items:center"><button class="y koyu" data-cal aria-label="Yeniden dinle">${simge('oynat')}</button><h2 lang="en" style="flex:1">${kac(bos)}</h2></div>`; $('[data-cal]', E.is).onclick = () => satirCal(i); satirCal(i);
      const r = await sor(A, E, [b, ...celdirici(b)].map((w, q) => ({ h: `<span lang="en">${kac(w === 'i' ? 'I' : w.startsWith("i'") ? 'I' + w.slice(1) : w)}</span>`, d: !q }))); if (r.d) dg++; film.yazi(en, tr, kim === 'Sen'); E.is.insertAdjacentHTML('beforeend', `<p><b lang="en" data-c="${kac(en)}">${tikla(en)}</b><br>${kac(tr)}</p>`); E.dugme('Devam'); if (!r.d) satirCal(i, .8); await A.tik(E.alt, '.anad'); S.dur();
    }
    d.yk = [dg, adaylar.length];
  }
  // 5. Kalıp: gör, hemen kendin kur; sonra karışık sırayla, bellekten
  async function kur(a) {
    film.yazi(''); E.film.hidden = true; E.k.classList.add('sade'); const top = s.kalip.length * 2, havuz = s.kalip.flatMap(p => p.v.slice(0, 2).map(v => v[0])); let k = 0; const gor = c => ({ en: c[0], tr: c[1], ses: [id, s.ses, c[3]] });
    if (d.kr >= s.kalip.length) d.kr = 0; for (const p of s.kalip) {
      if (k < (d.kr || 0)) { k++; continue } E.ilerle(a, k++ / top); /* yarım bırakılırsa kaldığı kalıptan sürer */ const v = p.v[0], [x, y] = p.k.split('___'); E.is.innerHTML = `<p class="ack">Kalıp ${k} / ${s.kalip.length}</p><p class="kalipb" lang="en">${kac(x)}<u>${kac(v[2])}</u>${kac(y || '')}</p><p>${kac(v[1])}</p><div style="display:flex;gap:10px"><button class="y koyu" data-cal aria-label="Dinle">${simge('oynat')}</button><button class="y" data-yv aria-label="Yavaş dinle">${simge('yavas')}</button></div><p class="ack">Dinle, aynısını sesli söyle. Sarı yer değişecek.</p>`; const c = h => S.cal(id, s.ses, v[3], h); $('[data-cal]', E.is).onclick = () => c(1); $('[data-yv]', E.is).onclick = () => c(.72); c(1); E.dugme('Şimdi ben kurayım'); await A.tik(E.alt, '.anad');
      await uret(A, E, gor(p.v[1]), { kip: 'diz', bas: 'Aynı kalıpla kur', celdirici: celdir(p.v[1][0], havuz, 1) }); d.kr = k; yaz();
    }
    E.is.innerHTML = '<h2>Şimdi karışık</h2><p>Kalıba bakmadan, bellekten. Konuşarak, dizerek ya da yazarak yapabilirsin. Dizmek kolay başlangıçtır; asıl konuşarak ya da yazarak yerleşir.</p>'; E.dugme('Başla'); await A.tik(E.alt, '.anad');
    const sira = karistir(s.kalip.map((p, i) => [p.v[p.v.length > 3 ? 2 : 0], i])); let yan = 0; for (let i = 0; i < sira.length; i++) { E.ilerle(a, Math.min(.96, k++ / top)); const [v] = sira[i], r = await uret(A, E, gor(v), { bas: sira[i][2] ? 'Bir daha' : 'İngilizce söyle', celdirici: celdir(v[0], havuz, 2) }); if (r.n === 1 && yan++ < 4) sira.push([v, sira[i][1], 1]) } d.kr = 0;
  }
  // 6. Rol: önce seçerek, sonra yalnız ipucuyla
  async function konus(a) {
    const n = s.rol.length * 2; let k = 0; E.is.innerHTML = '<h2>Sıra sende</h2><p class="ack">Karşındaki konuşacak. En doğal cevabı seç; ikinci turda seçenek yok.</p>'; E.dugme('Başla'); await A.tik(E.alt, '.anad');
    const soyle = async r => { film.yazi(''); const c = await A.sar(film.cal(id, s.ses, r.ses, r.kim)); if (c === null) kulakYok(); film.yazi(r.en) };
    for (const r of s.rol) {
      E.ilerle(a, k++ / n); E.alt.innerHTML = ''; E.is.innerHTML = `<div style="display:flex;gap:10px;align-items:center"><h2 style="flex:1">Ne dersin?</h2><button class="y" data-cal aria-label="Yeniden dinle">${simge('tekrar')}</button></div>`; $('[data-cal]', E.is).onclick = () => film.cal(id, s.ses, r.ses, r.kim); await soyle(r);
      const c = await sor(A, E, [{ h: `<span lang="en">${kac(r.iyi[0])}</span>`, d: true, n: r.iyi[1] }, ...r.kotu.map(([t, n]) => ({ h: `<span lang="en">${kac(t)}</span>`, n }))]);
      E.is.insertAdjacentHTML('beforeend', c.d ? sonuc(true, 'Doğal', `<p>${kac(c.n)}</p>`) : sonuc(false, 'Neden olmaz', `<p>${kac(c.n)}</p>`)); E.dugme('Devam'); $('.son', E.is).scrollIntoView({ block: 'nearest', behavior: 'smooth' }); film.yazi(r.iyi[0], r.iyi[1], true); film.cal(id, s.ses, r.iyi[2], 'Sen'); await A.tik(E.alt, '.anad'); S.dur();
    }
    E.is.innerHTML = '<h2>Seçeneksiz</h2><p>Aynı konuşma, bu kez cevabı sen üretiyorsun.</p>'; E.dugme('Hazırım'); await A.tik(E.alt, '.anad');
    for (const r of s.rol) { E.ilerle(a, k++ / n); E.is.innerHTML = ''; E.alt.innerHTML = ''; await soyle(r); await uret(A, E, { en: r.iyi[0], tr: r.iyi[1], ses: [id, s.ses, r.iyi[2]] }, { bas: 'Şunu söyle', celdirici: celdir(r.iyi[0], s.rol.map(q => q.iyi[0]), 2) }) }
  }
  // 7. Aynı içerik, üç tur, kısalan süre
  async function hizlan(a) {
    E.film.hidden = true; E.k.classList.add('sade'); const L = [...s.kalip.map(p => p.v[0]), ...s.rol.slice(0, 1).map(r => [r.iyi[0], r.iyi[1], '', r.iyi[2]])], kel = L.reduce((t, c) => t + taslar(c[0]).length, 0), T = [];
    E.is.innerHTML = `<h2>Üç tur, aynı ${L.length} cümle</h2><p>Türkçesini gör, İngilizcesini hemen yüksek sesle söyle, sonra düğmeye bas. Her turda süre kısalır. Aynı şeyi yeniden söylemek konuşmayı akıcı yapar.</p><p class="ack">Doğrusunu 1. turda her cümlenin ardından duyacaksın.</p>`; E.dugme('1. tura başla'); await A.tik(E.alt, '.anad');
    for (let t = 0; t < 3; t++) {
      const sn = c => (1.6 + taslar(c[0]).length / [1.1, 1.6, 2.2][t]); let top = 0, gec = 0; const sira = t ? karistir(L) : L;
      for (let i = 0; i < sira.length; i++) {
        const c = sira[i], su = sn(c) * 1e3; E.ilerle(a, (t * L.length + i) / (3 * L.length)); E.is.innerHTML = `<p class="ack">${t + 1}. tur, ${i + 1} / ${L.length}</p><div class="sayac"><i></i></div><p class="buyuk" style="font-size:clamp(27px,8vw,40px);text-wrap:balance">${kac(c[1])}</p>`; E.dugme('Söyledim');
        $('.sayac i', E.is).animate?.([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: su, fill: 'forwards' }); const b = performance.now(); await A.tik(E.alt, '.anad'); const g = (performance.now() - b) / 1e3; top += g; if (g * 1e3 > su) gec++;
        if (!t) { E.is.insertAdjacentHTML('beforeend', `<p class="en" lang="en" style="text-align:center;font-weight:600;font-size:21px">${kac(c[0])}</p>`); E.dugme('Sıradaki'); await Promise.race([A.sar(S.cal(id, s.ses, c[3])).then(() => A.bekle(500)), A.tik(E.alt, '.anad')]); S.dur() }
      }
      T.push(top); E.ilerle(a, (t + 1) / 3.05); E.is.innerHTML = `<h2>${t + 1}. tur: ${top.toFixed(0)} saniye</h2><p>${gec ? `${gec} cümlede süreyi aştın.` : 'Hepsi süresinde.'} ${t && T[t] < T[t - 1] ? `Önceki turdan ${(T[t - 1] - T[t]).toFixed(1)} saniye hızlı.` : ''}</p>${t === 1 ? '<p class="ack">Takıldığın cümle varsa şimdi yüksek sesle bir kez söyle.</p>' : ''}`; if (t < 2) { E.dugme(`${t + 2}. tura başla`); await A.tik(E.alt, '.anad') }
    }
    veri().hiz.push([gunNo(), id, Math.round(T[0] * 10) / 10, Math.round(T[2] * 10) / 10, kel, d.b ? 1 : 0]); d.hz = [T[0], T[2]].map(x => Math.round(x)); E.dugme('Sahneyi bitir'); await A.tik(E.alt, '.anad');
  }
  async function bitti(ilk) {
    E.ilerle(7); E.ad(''); E.film.hidden = false; E.k.classList.remove('sade'); const n = siradakiSahne(id[0] === 'm' ? 'm' : 'g'); film.yazi(s.satir[s.satir.length - 1][1], '', s.satir[s.satir.length - 1][0] === 'Sen');
    E.is.innerHTML = `<div class="bitti"><h2>Sahne tamam</h2><ul class="madde"><li>${simge('tik')}<span>Bu sahnede çalıştığın: ${kac(s.hedef[0].toLocaleLowerCase('tr') + s.hedef.slice(1))}</span></li>${d.hz ? `<li>${simge('tik')}<span>Aynı cümleleri 1. turda ${d.hz[0]}, 3. turda ${d.hz[1]} saniyede söyledin.</span></li>` : ''}${ilk ? `<li>${simge('tekrar')}<span>${kartlari(s0).length} cümle yarın tekrar için gelecek. Asıl kalıcı olan o tekrarlar.</span></li>` : ''}</ul><div class="ipk"><h3>Bugün gerçek hayatta</h3><p>${kac(s.gorev)}</p></div></div>`;
    E.alt.innerHTML = `<div class="yan"><a class="d" href="#/">Bugüne dön</a>${n ? `<a class="d koyu" href="#/sahne/${n.id}">Sonraki sahne</a>` : ''}</div>`;
  }
}
