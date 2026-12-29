# Otomasyon Akademi

Kumanda devresi, PLC, pnömatik ve robotu telefonda kurup çalıştırarak öğreten site.
Canlı: [otomasyonakademi.com](https://otomasyonakademi.com) ve [akifs38.github.io](https://akifs38.github.io)

Derleme yok, kütüphane yok. Dosyayı değiştir, yükle.

## Klasörler

| Yol | Ne |
|---|---|
| `index.html` | Ana sayfa. Stili ve betiği kendi içindedir, öbür sayfaları etkilemez. Görselleri `gorsel/ana/` altındadır; dördü `egitim/` ekranlarından alınmıştır. Açılıştaki örnek makine `adim()` ile yürür, çizim `ciz()` içinde aynı mantıktan üretilir. Görev yolu `oa-egitim-v3` kaydını yalnız okur. Yeni bir araç eklemek için `.lst`, oyun için `.kucuk` listesine bir `<li>` ekle. |
| `egitim/` | Eğitim bölümü |
| `3b/` | STL üreten sayfalar: iki yüzlü isim, gölge lambası, yüz vazosu |
| `kuslar/` | Adını göğe yazan kuş sürüsü (WebGL). `?ad=AYŞE` ile istenen ad açılır, adsız hâli AKİF yazar. |
| `kimlik/` | Kimlik tarama: ön ve arka yüz fotoğrafından gerçek boyutlu A4 PDF. `tara.js` kenar bulma, düzeltme ve PDF; `sayfa.js` arayüz. Görüntü tarayıcıdan çıkmaz, CSP ağ isteğini kapatır. Açılışta KVKK metni ve onayı; metin değişince `sayfa.js` içindeki `SURUM` artırılır. |
| `kapmaca/` | İki kişilik harf kapma oyunu, tek telefonda karşılıklı |
| `duello/` | Sırayla oynanan robot düellosu. Hamleler bağlantının içinde taşınır; kurallar `kural.js` |
| `terazi/` | İki kişi bir çubuğun uçlarını kaldırır, bilyeyi harflere götürür |
| `kum/` | Telefonu eğince akan kum yazı |
| `laterna/` | Yazıdan delikli şerit ve kolu çevrilen müzik kutusu |
| `pasta/` | Mikrofona üfleyince mumları sönen doğum günü pastası |
| `islik/` | Yazıyı ıslık sesiyle telefondan telefona yollar; `modem.js` ses kodlama |
| `tabela/` | Yan yana duran telefonları tek kayan yazıya çevirir |
| `hayalet/` | Yalnız hareket ederken okunan yazı |
| `yazi/` | Barlow yazı tipi (OFL) |
| `gorsel/` | Simge ve paylaşım görselleri |
| `sw.js` | Çevrimdışı kopya. Yalnız kök, `/egitim/`, `/3b/`, `/kuslar/`, `/kimlik/`, `/yazi/`, `/gorsel/` ve `OYUN` listesindeki sayfalar |
| `eski/` | Önceki sürüm: üyelik, yönetici sayfası, mekanik kartlar, 3B pano ve robot |

`/stok` ve `/kaplama` yalnız otomasyonakademi.com sunucusundadır, bu depoda yoktur.

`oyunlar/`: oyunların toplandığı klasör. `index.php` listeyi kendisi çıkarır: içinde `index.html` olan her alt klasör görünür, son güncellenen en üstte durur. Yeni oyun için `oyunlar/<ad>/` yeter; istenirse yanına `oyun.json` (`ad`, `aciklama`, `renk`) ve `kapak.jpg` (1200x630) konur. PHP çalışmayan adreste liste açılmaz, oyunların kendi adresleri açılır.

`oyunlar/istikbal/`: uçuş oyunu. Benzetim 120 Hz sabit adımla ilerler (`js/fizik.js`, `js/ana.js` içindeki `tik`); görüntü son iki adımın arasını çizer ve fiziğe yazmaz. Uçuş sınaması: `node oyunlar/istikbal/test/ucus.mjs`. Bütün oyun: `node oyunlar/istikbal/test/oyun.cjs`, düğmeler: `dugme.cjs`, sesler: `ses.cjs`, kamera: `kamera.mjs`. Uçaklar `js/filo.js` içinde, fizik varsayımları `js/FIZIK.md` içinde. Telefonda ölçüm: adresin sonuna `?olcum`.

Siteye yükleme: değişiklik gönderilince `.github/yukle.py` yalnız değişen dosyaları FTPS ile canlıya yükler, hiçbir şey silmez. `oyunlar/` için `oyun-yukle.yml` (gizli bilgiler `FTP_SUNUCU`, `FTP_KULLANICI`, `FTP_SIFRE`; hesap `public_html/oyunlar` klasörüne açılır), sitenin kalanı için `site-yukle.yml` (`SITE_KULLANICI`, `SITE_SIFRE`; hesap `public_html` klasörüne açılır). Siteye giden klasörlerin listesi betiğin başındadır; depodaki öbür projeler canlıya gitmez.

İki kişilik oyun: `oyunlar/istikbal/cevrim.php` kimin açık olduğunu ve davetleri tutar (PHP 7.3 ya da yenisi, veritabanı yok). Son görülme ve oynama süresi sunucuda `oyunlar/istikbal/cevrim-veri/oyuncular.php` içinde durur, 90 gün gelmeyen silinir; bu klasör silinirse süreler sıfırlanır, `js/ag.js` bağlantı, `js/cok.js` davet ekranı ve kurallar. Uçuş verisi telefonlar arasında doğrudan gider, olmazsa `cevrim.php` üstünden. PHP çalışmayan adreste (GitHub Pages) yalnız bu bölüm kapalı kalır. Sınama: `node oyunlar/istikbal/test/cok.cjs`, sunucu üstünden denemek için `SANTRAL=1`.

## Eğitim bölümü

| Dosya | İçerik | Yeni görev nereye |
|---|---|---|
| `cekirdek.js` | İlerleme kaydı, sayfa geçişi, buton ve lambalar | |
| `tezgah.js` | Dokunarak bağlama ve otomatik kablo yolu | |
| `kumanda.js` | 16 kumanda devresi, elektrik çözücü | `GOREV` |
| `hava.js` | 8 pnömatik devre, hava çözücü | `HG` |
| `plc.js` | Merdiven editörü, 20 ms tarama, 6 süreç | `SENARYO` |
| `robot.js` | İki eksenli kol, PTP ve LIN | `RG` |
| `ders.js`, `icerik.js` | Kısa dersler, sözlük | `DERS`, `SOZLUK` |
| `giris.js` | Eğitim ana sayfası | |

Her görevin kendi sınavı ve çözümü vardır. İlerleme ziyaretçinin tarayıcısında durur (`oa-egitim-v3`).

## Ayrı Araçlar

- 📋 **[Proje Yönetimi](https://akifs38.github.io/proje/)** — müşteri, ekip, görev ataması, proje maliyeti ve kârı, hazır kalem ve şablonlarla A4/PDF fiyat teklifi; veriler tarayıcıda (`proje/`)
- 📏 **[Silindir Sağ–Sol Seviye Eşitleme](https://akifs38.github.io/silindir-seviye/)** — 2× ERTL 4–20 mA cetvel, DVP28SV + DVP04AD-S, DOP-107EV ekran simülasyonu; [mobil doküman](https://akifs38.github.io/silindir-seviye/dokuman.html) (`silindir-seviye/`)
- 🐢 **[Vesikalık Anahtarlık · Dalyan](https://akifs38.github.io/vesikalik-cerceve/)** — 35×45 mm fotoğraflı, klipsli, vidasız 3D baskı anahtarlık; Caretta, bulut, mavi yengeç, kaya mezarı, güneş…, arka yazı, tarayıcıda STL (`vesikalik-cerceve/`)

## Frikik (`oyunlar/frikik/`, kaynağı `frikik-src/`)

Tarayıcıda 3 boyutlu serbest vuruş, penaltı, 1'e 1, çevrimiçi düello ve 6'ya 6 Atkı Ligi; hepsi tek menüden seçilir. TypeScript + Vite projesidir: değişiklik `frikik-src/` içinde yapılır, `npm run release` çıktıyı `oyunlar/frikik/` klasörüne yazar; orası elle değiştirilmez. Mimari, fizik, eşzamanlama ve sunucu kurulumu `frikik-src/README.md` dosyasındadır.

### Atkı Ligi (`oyunlar/frikik/lig/`, kaynağı `frikik-src/public/lig/`)

Telefonda dik oynanan 3 boyutlu, altışar kişilik futbol. Derleme yok. `js/mac.js` kurallar ve top (ekrandan bağımsız, 1/60 sn sabit adım), `js/akil.js` yapay zekâ, `js/sahne.js` ve `js/adam.js` görüntü, `js/atki.js` örgü yazılar, `js/takim.js` takımlar ve fikstür. Takım adları, formalar ve oyuncular uydurmadır; gerçek kulüp adı, arması, lakabı ya da oyuncusu eklenmez. JS ya da CSS değişince `?v=` numarası her dosyada birlikte artar. Sınama: `node frikik-src/test-lig/mac.mjs` (denge) ve `node frikik-src/test-lig/oyun.cjs` (tarayıcı). Frikik menüsünden açılır, “Ana menü” ile geri dönülür. `futbol/`, `frikik/` ve kökteki `istikbal/` yalnız yönlendirme sayfalarıdır.
