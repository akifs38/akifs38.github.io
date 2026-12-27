<?php
/* Çevrimiçi oyunun santrali: kim açık, kime ne mesaj var. Uçuş verisi telefonlar arasında doğrudan gider;
   doğrudan bağlanamayan iki oyuncunun paketleri de buradan geçer (r isteği).
   Veritabanı yok: hepsi birkaç küçük dosyada ve saniyeler içinde silinir. Kalıcı kayıt tutulmaz.
   İstek (JSON): g gizli anahtar (32 onaltılık, sekmeye özel). Herkesin gördüğü kimlik bunun özetidir, bu yüzden başkasının kutusu okunamaz.
     yoklama:  {g, a ad, d durum, z 1 ise listede görünme, m [[kime, içerik]...]}  ->  {ben, L [[kimlik, ad, durum]...], m [[kimden, ad, içerik]...], yok [kimlik...]}
     aktarma:  {g, r kime, p paket}  ->  {p karşının son paketi ya da null}
     çıkış:    {g, c 1} */
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const SURE = 16;        /* bu kadar saniye ses çıkarmayan listeden düşer */
const MESAJ_SURE = 30;  /* okunmayan mesajın ömrü */
const EN_COK = 100;     /* aynı anda açık oyuncu */
const AYNI_ADRES = 20;  /* tek internet adresinden */

function son($v, $kod = 200) { http_response_code($kod); echo json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE); exit; }

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') son(['santral' => 1]);
/* yalnız kendi sayfamızdan */
if (!empty($_SERVER['HTTP_ORIGIN']) && parse_url($_SERVER['HTTP_ORIGIN'], PHP_URL_HOST) !== parse_url('http://' . ($_SERVER['HTTP_HOST'] ?? ''), PHP_URL_HOST)) son(['hata' => 'kaynak'], 403);
$ham = file_get_contents('php://input', false, null, 0, 40001);
if ($ham === false || strlen($ham) > 40000) son(['hata' => 'boy'], 413);
$q = json_decode($ham, true, 8);
if (!is_array($q) || !is_string($q['g'] ?? null) || !preg_match('/^[a-f0-9]{32}$/', $q['g'])) son(['hata' => 'istek'], 400);
$ben = substr(hash('sha256', 'gok:' . $q['g']), 0, 12);
$kimlik = function ($k) { return is_string($k) && preg_match('/^[a-f0-9]{12}$/', $k) === 1; };

/* yazılabilen klasör: önce sunucunun geçici alanı, olmazsa oyunun yanında web'e kapalı klasör */
function yer() {
  $t = rtrim(sys_get_temp_dir(), '/') . '/gok-cevrim-' . substr(md5(__DIR__), 0, 10);
  if ((@is_dir($t) || @mkdir($t, 0700)) && @is_writable($t)) return $t;
  $t = __DIR__ . '/cevrim-veri';
  if (!@is_dir($t)) { if (!@mkdir($t, 0700)) return null; @file_put_contents($t . '/.htaccess', "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n"); @file_put_contents($t . '/index.html', ''); }
  return @is_writable($t) ? $t : null;
}
$yer = yer();
if (!$yer) son(['hata' => 'yer'], 500);
$simdi = microtime(true);
$dosya = $yer . '/acik.json';

/* listeyi kilitli oku, istenirse yaz */
$f = @fopen($dosya, 'c+');
if (!$f) son(['hata' => 'dosya'], 500);
$aktar = isset($q['r']);
flock($f, $aktar ? LOCK_SH : LOCK_EX);
$L = json_decode((string) stream_get_contents($f), true);
if (!is_array($L)) $L = [];

if ($aktar) {
  flock($f, LOCK_UN); fclose($f);
  $k = $q['r'];
  if (!$kimlik($k) || !isset($L[$ben], $L[$k])) son(['p' => null]);
  if (is_string($q['p'] ?? null) && strlen($q['p']) <= 6000) @file_put_contents("$yer/r_{$ben}_$k", $q['p'], LOCK_EX);
  $o = "$yer/r_{$k}_$ben"; $p = null;
  clearstatcache();
  if (is_file($o) && $simdi - filemtime($o) < 10) { $h = @fopen($o, 'r'); if ($h) { flock($h, LOCK_SH); $p = stream_get_contents($h); flock($h, LOCK_UN); fclose($h); if ($p === '' || $p === false) $p = null; } }
  son(['p' => $p]);
}

foreach ($L as $k => $o) if ($simdi - $o['s'] > SURE) unset($L[$k]);
$cevap = ['ben' => $ben, 'L' => [], 'm' => [], 'yok' => []];
if (!empty($q['c'])) unset($L[$ben]);
else {
  $ip = substr(hash('sha256', 'gok-ip:' . date('Ymd') . ($_SERVER['REMOTE_ADDR'] ?? '')), 0, 10);
  if (!isset($L[$ben])) {
    $n = 0; foreach ($L as $o) if ($o['i'] === $ip) $n++;
    if (count($L) >= EN_COK || $n >= AYNI_ADRES) { flock($f, LOCK_UN); fclose($f); son(['hata' => 'dolu'], 503); }
    $L[$ben] = ['m' => []];
  }
  $ad = is_string($q['a'] ?? null) ? $q['a'] : '';
  $ad = trim((string) preg_replace('/[^\p{L}\p{N} ._-]+/u', '', $ad));
  $ad = preg_match('/^.{1,14}/u', $ad, $e) ? trim($e[0]) : '';
  $d = in_array($q['d'] ?? '', ['m', 'u', 'e'], true) ? $q['d'] : 'm';
  $L[$ben] = ['a' => $ad !== '' ? $ad : 'Pilot', 'd' => $d, 'z' => empty($q['z']) ? 0 : 1, 's' => $simdi, 'i' => $ip, 'm' => $L[$ben]['m']];
  foreach (array_slice(is_array($q['m'] ?? null) ? $q['m'] : [], 0, 8) as $m) {
    if (!is_array($m) || !$kimlik($m[0] ?? null) || !is_string($m[1] ?? null) || strlen($m[1]) > 9000) continue;
    if (!isset($L[$m[0]]) || $m[0] === $ben) { $cevap['yok'][] = $m[0]; continue; }
    /* bir kişi başkasının kutusunu dolduramaz */
    $say = 0; foreach ($L[$m[0]]['m'] as $e) if ($e[0] === $ben) $say++;
    if ($say < 10 && count($L[$m[0]]['m']) < 40) $L[$m[0]]['m'][] = [$ben, $L[$ben]['a'], $m[1], $simdi];
  }
  foreach ($L[$ben]['m'] as $m) if ($simdi - $m[3] < MESAJ_SURE) $cevap['m'][] = [$m[0], $m[1], $m[2]];
  $L[$ben]['m'] = [];
  foreach ($L as $k => $o) if ((string) $k !== $ben && !$o['z']) $cevap['L'][] = [(string) $k, $o['a'], $o['d']];
}
rewind($f); ftruncate($f, 0); fwrite($f, json_encode($L ?: new stdClass, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE)); fflush($f);
flock($f, LOCK_UN); fclose($f);
/* arada bir eski aktarma dosyalarını sil */
if (random_int(1, 60) === 1) foreach (glob("$yer/r_*") ?: [] as $e) if ($simdi - @filemtime($e) > 60) @unlink($e);
son($cevap);
