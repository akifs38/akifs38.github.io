// Günün tekrarı: FSRS'nin çağırdığı kartlar, hep üreterek
import { akis, DZ, dersEkrani, S, kac, simge, sureSay, sozlukYukle, SZ, anlam, sonuc, sozcukCal, bicim, $ } from './arayuz.js?v=1'; import { uret, celdir } from './uret.js?v=1'; import { veri, siradaki, notla, kartSil, gunNo, yaz } from './kayit.js?v=1'; import { karistir } from './metin.js?v=1';
export const TUR = 20; // bir oturumda en çok
// kart -> sorulacak cümle. Kalıp kartı her seferinde başka örneğini sorar; ikinci başarıdan sonra derste hiç gösterilmemiş örnek bir kez ölçüm için sorulur
export function kartSoru(id) {
  const [s, k] = id.split(':'), h = DZ.h[s]; if (!h) return null; const n = +k.slice(1), e = veri().kart[id] || { n: 0, s: 0 };
  if (k[0] === 'b') { const b = h.b[n]; return b && { en: b[0], tr: b[1], ses: [s, h.o, b[2]], h } }
  const L = h.c.length / h.x.length, x = h.x[n]; if (!x) return null; if (veri().aktar[id] === undefined && e.n >= 2 && e.s > 3) return { en: x[0], tr: x[1], ses: [s, h.o, x[2]], h, yeni: 1 };
  const V = [...h.c.slice(n * L, n * L + L), ...(veri().aktar[id] !== undefined ? [x] : [])], c = V[(e.n + 1) % V.length]; return { en: c[0], tr: c[1], ses: [s, h.o, c[2]], h };
}
export async function tekrar() {
  const A = akis(); S.dur(); await A.sar(sozlukYukle()); const D = veri(), hep = siradaki(), L = hep.slice(0, TUR), E = dersEkrani({ adimlar: 1, sade: true, film: false }); E.ad('');
  if (!L.length) { const g = Object.values(D.kart).map(k => k.g).sort((a, b) => a - b)[0]; E.is.innerHTML = `<h2>Bugünlük tekrar yok</h2><p>${g ? `Sıradaki tekrar ${g - gunNo() === 1 ? 'yarın' : g - gunNo() + ' gün sonra'}. Erken çalışmak daha az işe yarar: unutmaya yaklaşınca hatırlamak daha çok iz bırakır.` : 'Bir sahneyi bitirince cümleleri buraya gelir.'}</p>`; E.alt.innerHTML = '<a class="d koyu tam anad" href="#/">Bugüne dön</a>'; return }
  const say = sureSay('tekrar'), q = L.map(id => [id, 0]); let bit = 0, gor = 0, dogru = 0, aktar = null, zor = [];
  while (q.length) {
    const [id, kez, ayni] = q.shift(); E.ilerle(0, bit / L.length); E.ad(kez ? 'Yeniden' : `${Math.min(++gor, L.length)} / ${L.length}`); let r, c;
    if (id.startsWith('w:')) { const b = id.slice(2); if (!SZ.b[b]) { kartSil(id); bit++; continue } r = await sozcuk(b, D.kart[id].c) }
    else { c = ayni || kartSoru(id); if (!c) { kartSil(id); bit++; continue } const havuz = c.h.c.map(x => x[0]); // dizerek yerleşmiş kısa cümle artık yazdırılır: sözcükler önünde dururken bilmek daha kolaydır. Üç kez dizmeye dönen öğrenciye bir daha dayatılmaz
      const ay = D.ayar, yuk = ay.kip === 'diz' && (ay.yuk || 0) < 3 && !kez && !c.yeni && D.kart[id].s >= 10 && c.en.split(' ').length <= 8; r = await uret(A, E, c, { ...(yuk ? { kip: 'yaz', yuk: 1 } : {}), bas: yuk ? 'Bunu dizerek biliyorsun. Şimdi yaz' : c.yeni ? 'Bu cümleyi hiç görmedin. Kalıbı biliyorsun.' : kez ? 'Bir daha' : 'İngilizce söyle', celdirici: celdir(c.en, havuz, 2) }); if (c.yeni && !kez) { const o = r.tur === 'o' ? null : r.n > 1 && r.tur !== 'h' ? 1 : 0; D.aktar[id] = [o, gunNo()]; if (o !== null) (aktar ||= []).push(!!o) } }
    if (!kez) { notla(id, r.n, r.sn, Date.now(), r.tur); if (r.n > 1) { dogru++; bit++ } else { zor.push(id); q.splice(Math.min(3, q.length), 0, [id, 1, c]) } } else if (r.n > 1 || kez > 2) bit++; else q.splice(Math.min(3, q.length), 0, [id, kez + 1, c]); say();
  }
  E.ilerle(1); E.ad(''); const kalan = siradaki().length; E.is.innerHTML = `<div class="bitti"><h2>Tekrar bitti</h2><ul class="madde"><li>${simge('tik')}<span>${L.length} karttan ${dogru} tanesini ilk denemede bildin.</span></li>${aktar ? `<li>${simge('tik')}<span>Hiç görmediğin ${aktar.length} cümleden ${aktar.filter(Boolean).length} tanesini kendin kurdun.</span></li>` : ''}${zor.length ? `<li>${simge('tekrar')}<span>Zorlandığın ${zor.length} kart yarın yeniden gelecek.</span></li>` : ''}</ul></div>`;
  E.alt.innerHTML = kalan ? `<div class="yan"><a class="d" href="#/">Yeter</a><button class="d koyu anad">${kalan} kart daha</button></div>` : '<a class="d koyu tam anad" href="#/">Bugüne dön</a>'; if (kalan) { await A.tik(E.alt, 'button'); return tekrar() }
  async function sozcuk(b, cumle) {
    const bas = performance.now(), v = cumle ? kac(cumle).replace(new RegExp(`\\b${b.replace("'", "(?:'|’)")}\\b`, 'i'), '_____') : ''; E.is.innerHTML = `<div class="uret"><p class="durum">Bu sözcüğün İngilizcesi neydi? Yüksek sesle söyle.</p><p class="soru">${kac(anlam(b))}</p>${v ? `<p lang="en" class="kalipb">${v}</p>` : ''}</div>`; E.dugme('Göster'); await A.tik(E.alt, '.anad'); const sn = (performance.now() - bas) / 1e3; const x = bicim(b, cumle);
    E.is.innerHTML = sonuc(true, 'Cevap', `<p class="en" lang="en">${kac(b)}</p><p>${kac(x[2])} <span class="ipa">/${kac(x[1])}/</span></p>${cumle ? `<p lang="en">${kac(cumle)}</p>` : ''}`); sozcukCal(b, 1, cumle); E.alt.innerHTML = '<div class="yan"><button class="d" data-n="1">Bilemedim</button><button class="d" data-n="2">Zor geldi</button><button class="d koyu" data-n="3">Bildim</button></div>'; const n = +(await A.tik(E.alt, '[data-n]')).dataset.n; return { n, sn, tur: 'k' };
  }
}
