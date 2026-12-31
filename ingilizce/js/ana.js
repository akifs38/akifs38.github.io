// Giriş: yol çubuğu (#/...) ekranı seçer
import { $, $$, ana, akis, dizinYukle, sozlukYukle, simge, S, kutuKapat, kac } from './arayuz.js?v=1'; import { veri, siradaki, yaz } from './kayit.js?v=1'; import { ders } from './ders.js?v=1'; import { tekrar } from './tekrar.js?v=1'; import { oyun, OYUN } from './oyunlar.js?v=1'; import * as G from './genel.js?v=1'; import * as O from './olcum.js?v=1'; import { mikrofonBirak, tanimaDur } from './konus.js?v=1';
if ((navigator.deviceMemory || 8) <= 4) document.documentElement.classList.add('hafif');
$('#ayarb').innerHTML = simge('ayar', 26);
const GEZ = [['', 'Bugün', 'ev'], ['yol', 'Yol', 'yol'], ['oyun', 'Oyunlar', 'oyun'], ['sozluk', 'Sözlük', 'kitap'], ['ilerleme', 'İlerleme', 'grafik']];
const BASLIK = { '': 'Bugün', yol: 'Yol', oyun: 'Oyunlar', sozluk: 'Sözlük', ilerleme: 'İlerleme', ayar: 'Ayarlar', yontem: 'Yöntem', test: 'Seviye testi', tekrar: 'Tekrar' };
let ilk = true;
function git() {
  const [, y = '', a, b] = location.hash.split('/'); S.dur(); tanimaDur(); mikrofonBirak(); kutuKapat(); akis(); document.body.classList.remove('dersde'); ana.onclick = null;
  const n = siradaki().length; $('#gez').innerHTML = GEZ.map(([k, t, i]) => `<a href="#/${k}" ${k === y ? 'aria-current="page"' : ''}>${simge(i, 25)}<span>${t}</span>${!k && n ? `<i aria-label="${n} tekrar bekliyor">${n > 99 ? '99+' : n}</i>` : ''}</a>`).join('');
  document.title = (BASLIK[y] || OYUN[a]?.[0] || 'Sahne') + ' | Altyazısız';
  if (!veri().kur && !['yontem', 'ayar', 'test', 'sahne', 'hikaye', 'oyun', 'sozluk'].includes(y)) G.karsila();
  else ({ '': G.bugun, yol: () => G.yol(a), sahne: () => ders(a, b ? +b - 1 : -1), hikaye: () => G.hikaye(a), tekrar, oyun: () => a ? oyun(a, b) : oyun(), sozluk: G.sozluk, ilerleme: O.ilerleme, kontrol: O.kontrol, hiz: O.hizOlc, yontem: O.yontem, ayar: G.ayar, test: G.test }[y] || G.bugun)();
  scrollTo(0, 0); if (!ilk) ana.focus({ preventScroll: true }); ilk = false;
}
addEventListener('hashchange', git); addEventListener('pagehide', () => { mikrofonBirak(); S.dur() });
document.addEventListener('visibilitychange', () => { if (document.hidden) { S.dur(); mikrofonBirak() } });
dizinYukle().then(() => { git(); sozlukYukle().catch(() => { }); navigator.storage?.persist?.().catch(() => { }) }).catch(() => { ana.innerHTML = '<p class="yukleniyor">Dersler yüklenemedi. İnternet bağlantını denetleyip sayfayı yenile.</p>' });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => { });
