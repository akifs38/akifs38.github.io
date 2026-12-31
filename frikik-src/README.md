# Atkı Ligi

Tarayıcıda oynanan 3 boyutlu futbol, tek oyun: 6'ya 6 lig ve dostluk maçı, Frikik (yedi teknikli serbest vuruş, penaltı), 1'e 1, antrenman ve gerçek çevrimiçi oyun.
Bütün oyunlar aynı oyuncuları, stadı, kamerayı ve düğmeleri kullanır. Klasörün ve bazı kayıt anahtarlarının adı oyunun ilk adından kalmadır (`frikik.*`, `atki-ligi-1`); değiştirilirse oyuncuların kayıtları kaybolur.
Takım, arma, reklam ve oyuncu adları uydurmadır. **Gerçek kulüp adı, arması, lakabı ya da oyuncusu eklenmez.**

| | |
|---|---|
| Kaynak | bu klasör (`/frikik-src`) |
| Yayındaki sayfa | `/oyunlar/atki-ligi` (derleme çıktısı, elle değiştirilmez) |

## Çalıştırma

```bash
npm install
npm run dev            # sayfa: http://localhost:5199
npm run server         # oyun sunucusu: 8080
                       # ikisini birlikte denemek için: http://localhost:5199/?server=ws://localhost:8080/
npm test               # fizik, duran top, maç, lig ve ağ sınamaları
npm run test:league    # 6'ya 6 maçın dengesi: bilgisayar bilgisayara oynar
node test-lig/akis.cjs 390 844 oyun     # telefonda parmakla oynanan lig maçı (oyun | sonuc), Playwright ister
npm run typecheck
npm run build          # dist/ + dist-server/server.cjs
npm run release        # sayfayı ../oyunlar/atki-ligi klasörüne derler
```

## Yayına alma

**1. Düz web alanı (cPanel, PHP).** `oyunlar/atki-ligi/` klasörünü yükle, başka ayar yok. `config.json` içinde `directory: "cevrim.php"` yazar:
oyuncular PHP rehberinden birbirini bulur, maç iki tarayıcı arasında (WebRTC) oynanır, bağlanamazlarsa paketler PHP üzerinden geçer.
Hakem, daveti gönderenin tarayıcısıdır; yani bu yolda **davet edene güvenilir** ve ortak sıralama kapalıdır.

**2. Node sunucusu (yetkili sunucu, ortak sıralama).** Herhangi bir Node 18+ ortamı ya da `Dockerfile`:

```bash
docker build -t atki-ligi . && docker run -p 8080:8080 -v atki-ligi:/data atki-ligi
# ya da
npm ci && npm run build && STATIC_DIR=dist node dist-server/server.cjs
```

Sayfa düz web alanında kalıp yalnız sunucu başka yerde çalışacaksa `config.json` dosyasına adresi yaz ve sunucuda `ALLOWED_ORIGINS` ver:

```json
{ "server": "wss://sunucu-adresi/", "directory": "cevrim.php" }
```

Değişkenler `.env.example` dosyasında açıklanır: `PORT`, `HOST`, `STATIC_DIR`, `ALLOWED_ORIGINS`, `DATA_FILE`, `MAX_PLAYERS`, `LOG_LEVEL`. Sağlık denetimi: `GET /health`. Günlükler satır başına bir JSON.

## Mimari

```
src/shared   kurallar ve fizik; ekran, ağ, saat bilmez. Tarayıcıda ve sunucuda aynı dosyalar çalışır
  physics/PhysicsEngine      top, zemin, direk, file, gövde çarpışmaları
  systems/ShootingSystem     ayak-top teması: teknik, güç, temas noktası, koşu -> ilk hız ve dönüş
          PassingSystem     plan(): pasın kime, hangi yoldan, ne hızla gideceği; sahadaki işaret de aynı hesabı kullanır
          BallController  PlayerController  FreeKickController  Keeper  GoalkeeperAI  AimSolver
  sim/    SetPieceSim (duran top)   MatchSim (1'e 1)   Challenge (on vuruş)
  league/ mac.js (6'ya 6 kurallar ve top)  akil.js (yapay zekâ)  takim.js (takımlar, fikstür)  season.ts (lig kaydı)
  net/    protocol  adapters  Timeline (geri sarma)  Session (maç yönetimi)  Hub (oda, davet, eşleştirme)  Predictor
src/server   WebSocket ucu ve sıralama deposu
src/client
  engine/ GameEngine  InputManager  AudioManager  ReplayRecorder  ShotAim
          modes/ LeagueMode  SetPieceMode  MatchMode  NetMode      net/ MultiplayerManager  Directory (PHP + WebRTC)
  view/   GameView  Stadium  Pitch  GoalView  BallView  AthleteView  Cast  LeagueCast  AnimationController  StrikePose  strikes  CameraController  AimView
  ui/     React ekranları, maç göstergeleri, dokunmatik kumanda
```

Belgede istenen adların karşılığı: MatchManager = `Session`, RoomManager = `Hub`, UIManager = `ui/` + `store.ts`.
React yalnız arayüzü ve tuvalin döngüsünü (React Three Fiber) yönetir; saniyede 60 kez değişen hiçbir şey React'tan geçmez.

### Belgeden bilerek ayrılan iki seçim

- **Rapier yerine kendi top çözücümüz.** Topun davranışını belirleyen şeyler (Magnus, hıza bağlı sürükleme, dönmeyen topun yalpalaması, falsolu sekme, esnek file) Rapier'de yoktur, yine elle yazılacaktı. Kendi çözücümüz nişan çizgisi için bir karede yüzlerce adım ileri hesaplayabilir, sunucuda ve telefonda aynı sonucu verir ve telefona 2 MB'lık WASM indirtmez.
- **Socket.IO yerine yalın WebSocket (`ws`).** Anlık görüntüler ikili ve fark kodludur; düello ~1,7 kB/sn, maç ~5,6 kB/sn.

### Fizik

Sabit adım 1/60 sn; top 1/240 sn, direk ve gövde yakınında dört kat ince. Birimler metre, saniye, kilogram, radyan.
Kuvvetler: yerçekimi, sürükleme (kritik hız geçişiyle), Magnus, dönmeyen topta yavaş değişen yan kuvvet. Sekmede normal ve teğet tepki ayrı hesaplanır, dönüş hıza ve hız dönüşe aktarılır. Nişan çizgisi ayrı bir formül değil, **aynı çözücünün ileri çalıştırılmasıdır**. Hiçbir yörünge önceden yazılı değildir.
Kaleci topun gideceği yeri bilmez: gecikmeli ve hatalı gözlemlerden tahmin eder, uzanma ve sıçrama hızı sınırlıdır.

### Eşzamanlama

- Yetkili taraf 60 Hz çalışır, 20 Hz anlık görüntü gönderir. İstemci yalnız girdi yollar; top yeri, gol, puan, sonuç yollanamaz.
- İstemci kendi girdisini hemen uygular, görüntü gelince gerçeği alıp aradaki girdileri yeniden oynatır; fark ekranda yumuşatılır.
- Geç gelen girdi için yetkili taraf en çok 12 adım (200 ms) geri sarar. Sonuç, bu pencere kapanınca kesinleşir.
- Kaleciye geçen oyuncunun cihazına, vuruş yapılmadan hiçbir şut bilgisi gönderilmez.
- Kopan oyuncunun yeri 25 saniye saklanır; dönmezse hükmen biter.
- "On vuruş" puanını sunucu, tohum ve on vuruş komutunu yeniden oynatarak kendisi hesaplar.

### Başta belirlenen riskler ve karşılığı

| Risk | Karşılık |
|---|---|
| Telefonda 60 kare | tek geçişte çizim, seyircilerin örnekli resim olması, üç kalite, kare hızına göre çözünürlük |
| İstemci ile sunucunun ayrışması | aynı kod, tohumlu rastgelelik, her görüntüde tam düzeltme, sınamalarda 40/120/320 ms gecikme |
| Gerçekçi insan modeli ve lisansı | CC0 MakeHuman verisi, serbest CMU hareket kaydı |
| Sunucusuz barındırma | aynı `Hub` tarayıcıda çalışır, PHP yalnız rehber ve son çare aktarıcı |

## Sınama

`npm test`: fizik (sürükleme, Magnus yönü, sekme, direk, file), yedi tekniğin ayrı davranışı, kaleci düzeyleri, baraj, maç kuralları, gecikme, kopma, hile girişimleri, gerçek WebSocket sunucusu.

Vuruşa göz atmak için `npm run dev` açıkken `/dev/strike.html?l=power,curve,match&cam=side` film şeridini, `/dev/strike-check.html` ölçümleri (ayak-top uzaklığı, ayak hızı, destek ayağının kayması) gösterir. Atkı Ligi'nin şeridi `dev/lig-kick.html`: klasörü düz bir dosya sunucusuyla açın.

## Kaynaklar

- İnsan modeli: MakeHuman verisi, CC0. `tools/build_athlete.py` ile düzenlendi.
- Hareketler: The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. Kesitler ara3d (MIT) paketinden.
- Yazı tipi: Sofia Sans Extra Condensed, SIL OFL (`public/font/OFL.txt`).
- Model çözücü: meshoptimizer (MIT) paketinin düz JavaScript hali, `src/client/lib`. WebAssembly sürümü bilerek kullanılmaz; bazı güvenlik kuralları onu engeller.
- Sesler dosya değildir, çalışırken üretilir.
