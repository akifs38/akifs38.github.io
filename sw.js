/* Otomasyon Akademi service worker.
   Yalnız kök sayfa, /egitim/, /ingilizce/ (sesler ancak dinlenince saklanır), /3b/ (listesi), /kuslar/, /kimlik/, /araclar/, OYUN listesindeki sayfalar, /yazi/ ve /gorsel/ ile ilgilenir. /stok, /kaplama ve
   öbür projelere hiç dokunmaz. /oyunlar/ altında yalnız liste ile Frikik saklanır; İstikbal ve yeni oyunlar büyük olabilir, saklanmaz. Hep önce ağ: yeni yayın hemen görünür, internet yoksa son kopya açılır. */
const DEPO = 'oa-pano-12';
const OYUN = ['kapmaca', 'duello', 'terazi', 'kum', 'laterna', 'pasta', 'islik', 'tabela', 'hayalet'];
const DOSYA = ['/', '/manifest.json', '/yazi/yazi.css', '/egitim/', '/egitim/stil.css', '/ingilizce/', '/ingilizce/stil.css', '/ingilizce/veri/dizin.json', '/ingilizce/veri/sozluk.json', '/ingilizce/veri/oyun.json', '/kuslar/', '/kuslar/manifest.json', '/kimlik/', '/kimlik/tara.js', '/kimlik/sayfa.js', '/araclar/', ...OYUN.map(a => `/${a}/`), '/oyunlar/', '/oyunlar/frikik/', '/oyunlar/frikik/lig/', '/duello/kural.js', '/islik/modem.js',
  ...['ana', 'arayuz', 'cizim', 'ders', 'genel', 'kayit', 'konus', 'metin', 'olcum', 'oyunlar', 'ses', 'tekrar', 'uret'].map(a => `/ingilizce/js/${a}.js`),
  ...['cekirdek', 'tezgah', 'kumanda', 'hava', 'plc', 'robot', 'icerik', 'ders', 'giris'].map(a => `/egitim/${a}.js`),
  ...['barlow-latin-400', 'barlow-latin-600', 'barlow-latin-ext-400', 'barlow-latin-ext-600', 'barlow-condensed-latin-500', 'barlow-condensed-latin-600', 'barlow-condensed-latin-ext-500', 'barlow-condensed-latin-ext-600'].map(a => `/yazi/${a}-normal.woff2`)];
const bizim = p => p === '/' || p === '/index.html' || p === '/manifest.json' || p === '/3b/' || /^\/(egitim|ingilizce|kuslar|kimlik|araclar|yazi|gorsel)\//.test(p) || OYUN.includes(p.split('/')[1]) || p === '/oyunlar/' || p.startsWith('/oyunlar/frikik/');
self.addEventListener('install', e => e.waitUntil(caches.open(DEPO).then(c => Promise.allSettled(DOSYA.map(d => c.add(new Request(d, { cache: 'reload' }))))).then(() => self.skipWaiting())));
/* eski sürümün depoları (oa-v…) silinir; başka uygulamaların deposuna karışılmaz */
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(a => /^oa-/.test(a) && a !== DEPO).map(a => caches.delete(a)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !bizim(u.pathname)) return;
  e.respondWith(fetch(e.request, e.request.mode === 'navigate' ? undefined : { cache: 'no-cache' }).then(r => { if (r.ok && r.status === 200) { const k = r.clone(); e.waitUntil(caches.open(DEPO).then(c => c.put(u.pathname, k))) } return r })
    .catch(() => caches.match(u.pathname).then(r => r || (e.request.mode === 'navigate' ? caches.match('/') : Response.error()))));
});
