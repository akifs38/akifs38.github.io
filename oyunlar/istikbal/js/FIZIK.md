# Uçuş fiziği: varsayım ve parametreler

Dosyalar: `fizik.js` (kuvvet, moment, tekerlek, hareket denklemi), `ucuskontrol.js` (çubuktan yüzey açısına), `carpisma.js` (bina, cami, kaya, zemin dikmesi). Sınama: `node istikbal/test/ucus.mjs [uçak]`.

## Model
- Sabit adım 1/120 sn. Hız yarı örtük Euler; dönmede moment ve `w x (Iw)` açık, sönüm örtük.
- Dinamik basınç `q = 0,5 ρ V²`, `ρ = 1,225 e^(-h/9200)`. Moment: `L = q S b Cl`, `M = q S c Cm`, `N = q S b Cn`.
- İşaretler: p sağa yatış, q burun yukarı, r burun sağa artı. Kanatçık sağa yatırınca, istikamet burnu sağa çevirince artı; irtifa açısı artıyken burun iner (Cmde eksi).
- Taşıma: tutunmadan önce doğrusal, sonra düz levha (`1,05 sin 2α`); arada `ast` çevresinde yumuşak geçiş. Tutunma kaybı 0,11 sn gecikmeyle başlar, 0,25 sn gecikmeyle biter. Bütün hücum açıları geçerlidir (viril, kuyruk kayması).
- Kanat düşmesi: iki kanat ayrı hücum açısı görür, inen kanat önce tutunmayı bırakır. `asim` iki kanat arasındaki yapım farkı; yönü tohumdan gelir. `Cms` tutunma kaybında burnu indirir.
- Yer etkisi: 15 m altında taşıma %7'ye kadar artar, uyarılmış sürükleme %30'a kadar azalır. Kırlangıç'ta pervane akımı kuyruğu besler.
- Tekerlek kuvveti zeminin dikmesi boyunca. Burun tekerinin kırılması hızla azalır; istek devrilme sınırının yarısıdır.
- Ses hızı çevresinde sürükleme (`cdm`) ve yunuslama kararlılığı artar.

## Kontrol
- KOLAY: çubuk yönü gösterir (eski kural aynen), sonra moment denklemi tersine çözülüp yüzey açısı bulunur. Hücum açısı `ast - 4°`yi geçmez. Gaz kesik, tekerler açık, çubuk ortadayken 15 m altında kendisi yumuşak konar.
- GERÇEK jet ve KAAN (`fbw`): çubuk yük ve yatış hızı ister. Sınır `ast - 2,5°`. Çubuk sonda, hız `1,05 vr` altında 3 sn tutulursa sınır açılır, uçak tutunma kaybına girer.
- GERÇEK Kırlangıç (`dogrudan`): çubuk yüzeye bağlı. Yüksek hızda en çok açı, `gmax` ve `yat` değerlerine yeten kadardır (lövye kuvveti). Yunuslama dengesi (trim) kendiliğinden ayarlanır. Ters sapmayı pilot dümenle giderir.
- GERÇEK TB2 (`oto`): çubuk yatış (en çok 46°) ve tırmanış açısı (+14°, -17°) ister.
- Yüzey: açı sınırı `dm`, hız sınırı `dh`, 36 ms gecikme. `U.yuzey` = {kanatcik, irtifa, istikamet}, -1..1.

## Helikopter (rotor.js)
Uçaklarda kanat, helikopterde `rotorAdim` çalışır; yer teması, çarpışma ve hareket denklemi ortaktır. `U.t.rotor` varsa helikopterdir.
- **Pervane:** pala elemanı kuramı, `CT = σa/2 (θ/3 (1 + 1,5 μ²) - λ/2)`. İçinden geçen hava `U.vi` momentum kuramından, gecikmeli. Pala tutunma sınırı `ctm`. Yere yakınken yer etkisi (en çok %22), dik ve hızlı alçalınca halka girdabı `U.vrs` (`U.stol` olarak görünür).
- **Güç:** itki, pala sürtünmesi, gövde. `U.tork` = harcanan / eldeki; 1'i aşınca devir düşer. İnce havada tırmanma bu yüzden azalır (3.900 m'de 8,8, 6.500 m'de 3 m/sn).
- **Moment:** diskin eğimi (`a1`, `b1`) göbek sertliği ve göbek yüksekliği üzerinden gövdeyi eğer. Kuyruk pervanesi ana pervanenin tepkisini karşılar, sınırı `tk`.
- **Kumanda:** `i.x` sağa, `i.y` **ileri** artı (uçaktakinin tersi), `i.r` burun sağa, `i.gaz` kol 0-1. Kolay kip: çubuk hız ister (en çok 72 m/sn), bırakınca durup asılı kalır; kol .5'te yükseklik sabit, `kum.orta` kolu ortaya döndürür; ileride yamaç varsa tırmanır. `U.cek` doluysa ve kumanda boştaysa o noktaya yanaşır (vinç, üs). Gerçek kip: çubuk eğim ister, kol doğrudan pala açısıdır, .52 dolayında asılı kalır.
- **Yok sayılan:** palaların ayrı ayrı çırpması, otorotasyon inişi, geri giden palanın tutunma kaybı, halatın sallanması.
- **Değerler:** kurgusal, hafif çift motorlu kurtarma helikopteri sınıfından. Kütle 3.300 kg, yarıçap 5,6 m, pala ucu 215 m/sn, güç 1.150 kW; hepsi TAHMİN.
- Sınama: `test/heli.mjs` (fizik), `test/oyun.cjs heli` (pilot iki görevi baştan sona uçar).

## Kaynaklar
| | açıklanmış (herkese açık) | TAHMİN |
|---|---|---|
| KAAN | boy 21 m, açıklık 14 m, iki motor (F110 sınıfı, 131 kN art yakıcılı, 76 kN kuru), azami 1,8 Mak, +9/-3,5 g | uçuş kütlesi 22.500 kg, kanat alanı 65 m², eylemsizlik, bütün katsayılar, vr 74, vy 80 m/sn |
| TB2 | açıklık 12 m, boy 6,5 m, azami kalkış 700 kg, 100 bg itici pervane, seyir 36, azami 62 m/sn | uçuş kütlesi 650 kg, kanat alanı 9,8 m², eylemsizlik, katsayılar, +3/-1 g, vr 29, vy 31 m/sn |
| Şimşek, Kırlangıç | kurgusal uçaklar; kütle, alan, itki eski değerler | moment katsayıları benzer sınıftaki uçakların ders kitabı aralıklarından |

Modelden çıkan: KAAN 11.500 m'de 1,79 Mak; TB2 1.500 m'de 63,9 m/sn, tırmanış 6 m/sn (gerçeğinden iyi, oyun için).

## Çarpışma
- Bina: `VERI.kasaba.m` kutuları, tepe = zemin + kat x 3,05 + 0,9 m (depo 6 m), `sahne.js` ile aynı. Kırma çatı rastgele konduğu için sayılmaz; çatıya hafifçe girilebilir.
- Cami: gövde, kubbe ve minare. Kaya: `yahyali.js`in ağı 2 m'lik ızgaraya çevrilir, görüntüyle aynı kaynaktan.
- Yalnız uçağın bulunduğu 64 m'lik göz denetlenir. Kayseri, Erkilet ve Kapadokya yapıları, ağaçlar, direkler, park yapıları yoktur.

## Yok sayılanlar
Pervane torku, jiroskop etkisi, yakıtla azalan kütle, rüzgâr kesmesi, esneme, Ixz çarpım eylemsizliği.
