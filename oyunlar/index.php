<?php
/* Oyun listesi. Bu klasöre konan her oyun kendiliğinden görünür: içinde index.html ya da index.php olan alt klasör yeter.
   İsteğe bağlı: oyun.json {"ad", "aciklama", "renk": "#rrggbb", "gizli": true ise listede çıkmaz} ve kapak.jpg (1200x630, webp ve png de olur).
   oyun.json yoksa ad ve açıklama oyunun kendi sayfasından alınır. En son güncellenen en üstte durur. */
ini_set('display_errors', '0');
date_default_timezone_set('Europe/Istanbul');
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
header('X-Content-Type-Options: nosniff');

function e($s) { return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function giris($k) { foreach (['index.html', 'index.php'] as $f) if (is_file("$k/$f")) return "$k/$f"; return null; }
function altlar($k) { return array_values(array_filter(@scandir($k) ?: [], function ($a) use ($k) { return $a[0] !== '.' && is_dir("$k/$a"); })); }
function tarih($t) { $ay = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']; return date('j ', $t) . $ay[date('n', $t) - 1] . date(' Y, H:i', $t); }

$L = [];
foreach (altlar(__DIR__) as $ad) {
  $yol = $ad;
  if (!giris(__DIR__ . "/$ad")) { /* zip bir kat içeriye açılmışsa: yeni/yeni/index.html */
    $ic = array_values(array_filter(altlar(__DIR__ . "/$ad"), function ($a) use ($ad) { return giris(__DIR__ . "/$ad/$a") !== null; }));
    if (count($ic) !== 1) continue;
    $yol = "$ad/$ic[0]";
  }
  $k = __DIR__ . "/$yol"; $g = giris($k);
  $b = is_file("$k/oyun.json") ? json_decode((string) @file_get_contents("$k/oyun.json"), true) : null;
  if (!is_array($b)) $b = [];
  if (($b['gizli'] ?? false) === true) continue; /* taşınmış bir oyunun yönlendirmesi */
  $s = (string) @file_get_contents($g, false, null, 0, 8192);
  $al = function ($r) use ($s) { return preg_match($r, $s, $m) ? trim(html_entity_decode(strip_tags($m[1]), ENT_QUOTES | ENT_HTML5, 'UTF-8')) : ''; };
  $isim = is_string($b['ad'] ?? null) ? $b['ad'] : (explode(' | ', $al('~<title[^>]*>(.*?)</title>~is'))[0] ?: $ad);
  $not = is_string($b['aciklama'] ?? null) ? $b['aciklama'] : $al('~<meta\s+name=["\']description["\']\s+content="([^"]*)"~i');
  $renk = preg_match('/^#[0-9a-f]{6}$/i', (string) (is_string($b['renk'] ?? null) ? $b['renk'] : '')) ? $b['renk'] : '#1b5ea6';
  $adres = implode('/', array_map('rawurlencode', explode('/', $yol))) . '/';
  $kapak = null; foreach (['kapak.jpg', 'kapak.webp', 'kapak.png'] as $f) if (is_file("$k/$f")) { $kapak = $adres . $f . '?' . filemtime("$k/$f"); break; }
  $L[] = ['isim' => $isim, 'not' => $not, 'renk' => $renk, 'adres' => $adres, 'kapak' => $kapak, 't' => (int) filemtime($g)];
}
/* Kökte duran küçük oyunlar; adresleri eskiden beri orada, kapakları /gorsel/ içinde */
$K = array_filter(['kapmaca' => ['Harf kapmaca', '2 kişi, 1 telefon'], 'duello' => ['Robot düellosu', '2 kişi, bağlantıyla'], 'terazi' => ['Terazi', '2 kişi, 1 bilye'], 'kum' => ['Kum', 'Eğince adın akar'], 'kuslar' => ['Kuşlar', 'Adını göğe yazar'], 'laterna' => ['Laterna', 'Yazını çalar'], 'pasta' => ['Pasta', 'Mumlarını üfle'], 'islik' => ['Islık', 'Sesle mesaj yollar'], 'tabela' => ['Dev tabela', 'Telefonlar yan yana'], 'hayalet' => ['Hayalet yazı', 'Resimde çıkmaz']], function ($a) { return giris(__DIR__ . "/../$a") !== null; }, ARRAY_FILTER_USE_KEY);
usort($L, function ($a, $b) { return $b['t'] <=> $a['t'] ?: strcmp($a['adres'], $b['adres']); });
?><!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Oyunlar | Otomasyon Akademi</title><meta name="description" content="Telefonda ve bilgisayarda, tarayıcıda oynanan oyunlar.">
<meta name="theme-color" content="#d8dad5">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<link rel="canonical" href="https://otomasyonakademi.com/oyunlar/">
<meta property="og:type" content="website"><meta property="og:url" content="https://otomasyonakademi.com/oyunlar/"><meta property="og:title" content="Oyunlar"><meta property="og:description" content="Kurulum yok, tarayıcıda açılır."><meta property="og:image" content="https://otomasyonakademi.com/gorsel/paylasim.png"><meta property="og:locale" content="tr_TR"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../gorsel/ikon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="../gorsel/ikon-180.png"><link rel="stylesheet" href="../yazi/yazi.css">
<style>
:root{color-scheme:light;--levha:#2a3238;--murek:#1b2227;--dar:"Barlow Condensed","Arial Narrow",sans-serif}
*{box-sizing:border-box;min-width:0}html{height:100%;background:#b9bdb7}
body{margin:0;min-height:100%;font:17px/1.4 Barlow,"Segoe UI",sans-serif;color:var(--murek);display:grid;-webkit-tap-highlight-color:transparent}
a{color:inherit;text-decoration:none}:focus-visible{outline:4px solid #1b5ea6;outline-offset:5px;border-radius:12px}
/* aynı pano, bu kez üstünde ekranlar var */
main{width:100%;max-width:1080px;margin:0 auto;min-height:100svh;padding:calc(16px + env(safe-area-inset-top)) calc(18px + env(safe-area-inset-right)) calc(28px + env(safe-area-inset-bottom)) calc(18px + env(safe-area-inset-left));background:linear-gradient(100deg,#e2e4df,#d6d9d3 45%,#cdd0ca)}
header{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:20px}
h1{margin:0;padding:8px 20px 10px;font:600 clamp(30px,8.6vw,46px)/1 var(--dar);background:var(--levha);color:#fff;border-radius:4px;box-shadow:inset 0 0 0 1px #0006,inset 0 0 0 2px #ffffff30,0 1px 0 #fff}
header a{font:600 20px/1 var(--dar);padding:14px 4px;border-bottom:0;text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:5px;text-decoration-color:#1b222766}
ul{list-style:none;margin:0;padding:0;display:grid;gap:22px;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))}
.o{display:block;touch-action:manipulation}
.cam{display:block;border-radius:14px;padding:7px;background:conic-gradient(from 215deg,#7f8885,#f7f8f5 18%,#a6adaa 38%,#5f6765 56%,#c9cecb 78%,#7f8885);box-shadow:0 5px 9px #0005,0 1px 0 #fff}
.cam>*{display:grid;width:100%;height:auto;aspect-ratio:1200/630;border-radius:8px;border:5px solid #161b1e;object-fit:cover;background:#161b1e}
.yok{place-content:center;padding:14px;text-align:center;color:#fff;font:600 clamp(32px,10vw,52px)/1 var(--dar);background:linear-gradient(160deg,var(--r),color-mix(in srgb,var(--r) 45%,#000));overflow-wrap:anywhere}
.o:active .cam{transform:translateY(2px);box-shadow:0 1px 3px #0006}
.ad{display:block;margin:12px 4px 0;font:600 32px/1.05 var(--dar)}.not{display:block;margin:3px 4px 0;text-wrap:pretty}.gun{display:block;margin:4px 4px 0;font-size:15px;color:#4c575d}
.bos{margin:30px 4px;font-size:19px}
h2{margin:38px 4px 14px;font:600 32px/1 var(--dar)}.kc{gap:18px 14px;grid-template-columns:repeat(auto-fill,minmax(min(46%,210px),1fr))}.kc .cam{padding:5px;border-radius:11px}.kc .cam>*{border-width:3px}.kc .ad{font-size:24px;margin-top:9px}.kc .not{font-size:16px}
@media (hover:hover){.o:hover .ad{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:5px}}
</style></head><body><main>
<header><h1>Oyunlar</h1><a href="../">Ana sayfa</a></header>
<?php if (!$L): ?><p class="bos">Henüz oyun yok.</p>
<?php else: ?><ul>
<?php foreach ($L as $i => $o): ?>
<li><a class="o" href="<?= e($o['adres']) ?>" style="--r:<?= e($o['renk']) ?>"><span class="cam"><?php if ($o['kapak']): ?><img src="<?= e($o['kapak']) ?>" alt="" width="1200" height="630"<?= $i > 1 ? ' loading="lazy"' : '' ?>><?php else: ?><span class="yok" aria-hidden="true"><?= e($o['isim']) ?></span><?php endif ?></span><strong class="ad"><?= e($o['isim']) ?></strong><?php if ($o['not'] !== ''): ?><span class="not"><?= e($o['not']) ?></span><?php endif ?><span class="gun">Güncellendi: <?= tarih($o['t']) ?></span></a></li>
<?php endforeach ?></ul>
<?php endif ?>
<?php if ($K): ?><h2>Küçük oyunlar</h2><ul class="kc">
<?php foreach ($K as $a => $o): ?>
<li><a class="o" href="../<?= $a ?>/"><span class="cam"><img src="../gorsel/<?= $a ?>.<?= $a === 'kuslar' ? 'jpg' : 'png' ?>" alt="" width="1200" height="630" loading="lazy" decoding="async"></span><strong class="ad"><?= e($o[0]) ?></strong><span class="not"><?= e($o[1]) ?></span></a></li>
<?php endforeach ?></ul><?php endif ?>
</main></body></html>
