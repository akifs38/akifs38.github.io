<?php
/* Notlar: tek kişilik, şifreli defterin sunucu tarafı. Bu klasördeki kod herkese açık depoda durur; notlar, resimler ve şifre
   depoda DEĞİL, yalnız sunucudadır (veri() neresi olduğunu seçer). Yükleme işi o klasöre dokunmaz.

   Kurulum: şifreyi defterin sahibi kendisi koyar. Bunun için bir kez geçen bir bağlantı gerekir (/notlar/#kur=...); burada yalnız onun
   özeti durur. Şifre unutulursa yeni bir özet konur, yeni bağlantıyla yeni şifre seçilir; notlar yerinde kalır, eski oturumlar kapanır.

   İstek: POST, JSON, X-Not başlığı.  {is: durum | kur | gir | cik | sifre | liste | ekle | degis | sil | gorunum, ...}
          POST ?resim=KİMLİK  gövde resmin kendisi      GET ?resim=KİMLİK  resim */
const KURULUM = '528b31b0f519ce43d4026a41a932b77356619c5a56f2a065b8509459698a3051';
const KURULUM_SON = '2027-01-31';     /* kullanılmayan bağlantı bu günden sonra geçmez */
const OTURUM_SURE = 180 * 86400;
const DENEME_SURE = 900;              /* saniye */
const DENEME_ADRES = 6;               /* bu sürede tek adresten */
const DENEME_TOPLAM = 40;             /* bu sürede toplam */
const EN_KISA = 8;
const YAZI_BOY = 4000;
const RESIM_BOY = 8 * 1024 * 1024;
const NOT_COK = 5000;
const BAS = "<?php exit; ?>\n";       /* her dosyanın başı: klasör yanlışlıkla web'e açılsa bile içerik görünmez */

ini_set('display_errors', '0');
header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow');
header('Cross-Origin-Resource-Policy: same-origin');
header('Referrer-Policy: no-referrer');

function son($v, $kod = 200) {
  http_response_code($kod); header('Content-Type: application/json; charset=utf-8');
  echo json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE); exit;
}

/* Notların yeri: önce web klasörünün dışı, orası yazılamıyorsa bu klasörün içinde web'e kapalı bir klasör. Bir kez kurulduysa hep orası. */
function veri() {
  static $yer = null;
  if ($yer !== null) return $yer;
  $kok = realpath($_SERVER['DOCUMENT_ROOT'] ?? '') ?: dirname(__DIR__);
  $aday = getenv('NOT_VERI') ? [getenv('NOT_VERI')] : [dirname($kok) . '/oa-notlar', __DIR__ . '/veri'];
  foreach ($aday as $a) if (@is_file($a . '/giris.php')) return $yer = $a;
  foreach ($aday as $a) {
    if (!@is_dir($a) && !@mkdir($a, 0700)) continue;
    if (@file_put_contents($a . '/.htaccess', "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n") === false) continue;
    @file_put_contents($a . '/index.html', '');
    return $yer = $a;
  }
  son(['hata' => 'yer'], 500);
}
function oku($ad) { $s = @file_get_contents(veri() . "/$ad.php"); return $s === false ? null : substr($s, strlen(BAS)); }
function okuj($ad) { $s = oku($ad); $v = $s === null ? null : json_decode($s, true); return is_array($v) ? $v : null; }
function yaz($ad, $ic) {
  $d = veri() . "/$ad.php"; $g = $d . '.' . bin2hex(random_bytes(4)) . '.gecici.php';
  if (@file_put_contents($g, BAS . $ic) !== strlen(BAS) + strlen($ic) || !@chmod($g, 0600) || !@rename($g, $d)) { @unlink($g); son(['hata' => 'yazilamadi'], 500); }
}
function yazj($ad, $v) { yaz($ad, json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE)); }
/* aynı anda tek yazan */
function kilitle() { static $k; if (!$k) { $k = @fopen(veri() . '/kilit.php', 'c'); if (!$k || !flock($k, LOCK_EX)) son(['hata' => 'yer'], 500); } }

/* ---- oturum: tarayıcıda rastgele bir anahtar, sunucuda yalnız özeti */
function yerel() { return preg_match('/^(localhost|127\.0\.0\.1)(:\d+)?$/', $_SERVER['HTTP_HOST'] ?? '') === 1; }
function cerez($deger, $bitis) {
  setcookie('oa_not', $deger, ['expires' => $bitis, 'path' => rtrim(dirname($_SERVER['SCRIPT_NAME'] ?? '/notlar/api.php'), '/') . '/', 'secure' => !yerel(), 'httponly' => true, 'samesite' => 'Strict']);
}
function cerezozet() { $c = $_COOKIE['oa_not'] ?? ''; return is_string($c) && preg_match('/^[a-f0-9]{64}$/', $c) ? hash('sha256', $c) : null; }
function girisli() {
  $o = cerezozet(); $g = $o ? okuj('giris') : null;
  return $g && isset($g['oturum'][$o]) && $g['oturum'][$o] > time();
}
function oturumac(&$g) {
  $c = bin2hex(random_bytes(32)); $son = time() + OTURUM_SURE;
  $g['oturum'] = array_filter($g['oturum'] ?? [], function ($t) { return $t > time(); });
  $g['oturum'][hash('sha256', $c)] = $son;
  arsort($g['oturum']); $g['oturum'] = array_slice($g['oturum'], 0, 20, true);
  cerez($c, $son);
}

/* ---- şifre denemesi: önce sayılır, sonra bakılır; aynı anda yüz istek atmak da işe yaramaz */
function deneme() {
  kilitle();
  $simdi = time(); $ben = substr(hash('sha256', 'not:' . ($_SERVER['REMOTE_ADDR'] ?? '')), 0, 16);
  $l = array_values(array_filter(okuj('deneme') ?? [], function ($d) use ($simdi) { return $d[0] > $simdi - DENEME_SURE; }));
  $benim = array_values(array_filter($l, function ($d) use ($ben) { return $d[1] === $ben; }));
  if (count($benim) >= DENEME_ADRES) son(['hata' => 'bekle', 'sn' => $benim[0][0] + DENEME_SURE - $simdi], 429);
  if (count($l) >= DENEME_TOPLAM) son(['hata' => 'bekle', 'sn' => $l[0][0] + DENEME_SURE - $simdi], 429);
  $l[] = [$simdi, $ben]; yazj('deneme', $l);
  return $ben;
}
function denemesil($ben) { yazj('deneme', array_values(array_filter(okuj('deneme') ?? [], function ($d) use ($ben) { return $d[1] !== $ben; }))); }
function sifreal($s) {
  if (!is_string($s) || strlen($s) > 400 || preg_match_all('/./us', $s) < EN_KISA) son(['hata' => 'kisa'], 400);
  return password_hash(base64_encode(hash('sha384', $s, true)), PASSWORD_DEFAULT);   /* bcrypt 72 bayttan sonrasına bakmaz, önce özetlenir */
}
function sifretutar($s, $o) { return is_string($s) && strlen($s) <= 400 && password_verify(base64_encode(hash('sha384', $s, true)), $o); }

$kimlik = function ($k) { return is_string($k) && preg_match('/^[a-z0-9]{6,12}-[a-z0-9]{6}$/', $k) === 1; };
$gun = function ($t) { return is_string($t) && preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,3})?Z$/', $t) === 1 && strtotime($t) !== false; };
$metin = function ($t) { if (!is_string($t) || preg_match('//u', $t) !== 1 || preg_match_all('/./us', $t) > YAZI_BOY) son(['hata' => 'yazi'], 400); return $t; };
$yontem = $_SERVER['REQUEST_METHOD'] ?? '';

/* ---- resim göster */
if ($yontem === 'GET') {
  if (!girisli()) son(['hata' => 'giris'], 401);
  $k = $_GET['resim'] ?? ''; if (!$kimlik($k)) son(['hata' => 'istek'], 400);
  $r = oku("r-$k"); if ($r === null) son(['hata' => 'yok'], 404);
  $b = @getimagesizefromstring($r); if (!$b || !in_array($b['mime'], ['image/png', 'image/jpeg', 'image/webp'], true)) son(['hata' => 'yok'], 404);
  header('Content-Type: ' . $b['mime']); header('Content-Length: ' . strlen($r)); header("Content-Security-Policy: default-src 'none'; sandbox"); echo $r; exit;
}
if ($yontem !== 'POST') son(['hata' => 'istek'], 405);
/* yalnız kendi sayfamızdan */
if (($_SERVER['HTTP_X_NOT'] ?? '') !== '1') son(['hata' => 'kaynak'], 403);
if (!empty($_SERVER['HTTP_ORIGIN']) && parse_url($_SERVER['HTTP_ORIGIN'], PHP_URL_HOST) !== parse_url('http://' . ($_SERVER['HTTP_HOST'] ?? ''), PHP_URL_HOST)) son(['hata' => 'kaynak'], 403);

/* ---- geçici sınama: gönderilen resim bozulmadan saklanıp geri okunuyor mu; notlara dokunmaz */
if (isset($_GET['sina'])) {
  if (!is_string($_GET['sina']) || !hash_equals('6c575314f4b7db6a7270af857b8a5bdff13cb7aaf50804f564121c6928240174', hash('sha256', $_GET['sina']))) son(['hata' => 'istek'], 400);
  $r = file_get_contents('php://input', false, null, 0, RESIM_BOY + 1); $b = @getimagesizefromstring($r); yaz('s-sina', $r); $o = oku('s-sina'); @unlink(veri() . '/s-sina.php');
  son(['geldi' => strlen($r), 'tur' => $b['mime'] ?? null, 'ayni' => $o === $r, 'sinir' => ini_get('post_max_size'), 'bellek' => ini_get('memory_limit')]);
}

/* ---- resim al */
if (isset($_GET['resim'])) {
  if (!girisli()) son(['hata' => 'giris'], 401);
  $k = $_GET['resim']; if (!$kimlik($k)) son(['hata' => 'istek'], 400);
  $r = file_get_contents('php://input', false, null, 0, RESIM_BOY + 1);
  if ($r === false || strlen($r) > RESIM_BOY) son(['hata' => 'boy'], 413);
  $b = @getimagesizefromstring($r); if (!$b || !in_array($b['mime'], ['image/png', 'image/jpeg', 'image/webp'], true)) son(['hata' => 'resim', 'geldi' => strlen($r)], 400);
  if (!empty((okuj("n-$k") ?? [])['image'])) son(['hata' => 'var'], 409);   /* resimsiz bir nota sonradan resim konabilir */
  yaz("r-$k", $r); son(['tamam' => 1]);
}

$ham = file_get_contents('php://input', false, null, 0, 65537);
if ($ham === false || strlen($ham) > 65536) son(['hata' => 'boy'], 413);
$q = json_decode($ham, true, 8); if (!is_array($q) || !is_string($q['is'] ?? null)) son(['hata' => 'istek'], 400);

switch ($q['is']) {
  case 'durum':
    $g = okuj('giris');
    son(['kurulu' => (bool)$g, 'giris' => girisli()]);

  case 'kur':
    $ben = deneme(); $g = okuj('giris');
    if (!is_string($q['anahtar'] ?? null) || !hash_equals(KURULUM, hash('sha256', $q['anahtar'])) || time() > strtotime(KURULUM_SON . ' 23:59:59 UTC') || ($g && ($g['kurulum'] ?? '') === KURULUM)) son(['hata' => 'anahtar'], 403);
    $g = ['sifre' => sifreal($q['sifre'] ?? null), 'kurulum' => KURULUM, 'oturum' => []];
    oturumac($g); yazj('giris', $g); denemesil($ben); son(['tamam' => 1]);

  case 'gir':
    $g = okuj('giris'); if (!$g) son(['hata' => 'kurulmadi'], 403);
    $ben = deneme(); $g = okuj('giris');
    if (!sifretutar($q['sifre'] ?? null, $g['sifre'])) son(['hata' => 'sifre'], 403);
    oturumac($g); yazj('giris', $g); denemesil($ben); son(['tamam' => 1]);
}

if (!girisli()) son(['hata' => 'giris'], 401);
switch ($q['is']) {
  case 'cik':
    kilitle(); $g = okuj('giris'); unset($g['oturum'][cerezozet()]); yazj('giris', $g); cerez('', 1); son(['tamam' => 1]);

  case 'sifre':      /* eski şifre doğruysa yenisi geçer; öbür cihazların oturumu kapanır */
    $ben = deneme(); $g = okuj('giris');
    if (!sifretutar($q['eski'] ?? null, $g['sifre'])) son(['hata' => 'sifre'], 403);
    $g['sifre'] = sifreal($q['yeni'] ?? null); $g['oturum'] = []; oturumac($g); yazj('giris', $g); denemesil($ben); son(['tamam' => 1]);

  case 'liste':
    kilitle(); $g = okuj('giris'); $o = cerezozet();   /* kullanıldıkça uzar */
    if ($g['oturum'][$o] < time() + OTURUM_SURE - 7 * 86400) { $g['oturum'][$o] = time() + OTURUM_SURE; yazj('giris', $g); cerez($_COOKIE['oa_not'], $g['oturum'][$o]); }
    $l = [];
    foreach (glob(veri() . '/n-*.php') ?: [] as $d) if (!strpos($d, '.gecici') && ($n = okuj(basename($d, '.php')))) $l[] = $n;
    son(['notlar' => $l, 'gorunum' => (object)(okuj('gorunum') ?? [])]);

  case 'ekle':
    $n = $q['not'] ?? null; if (!is_array($n) || !$kimlik($n['id'] ?? null) || !$gun($n['createdAt'] ?? null)) son(['hata' => 'istek'], 400);
    kilitle(); $id = $n['id'];
    if (count(glob(veri() . '/n-*.php') ?: []) >= NOT_COK) son(['hata' => 'dolu'], 409);
    if (oku("n-$id") !== null) son(['hata' => 'var'], 409);
    $v = ['id' => $id, 'createdAt' => $n['createdAt'], 'kind' => 'note', 'text' => $metin($n['text'] ?? ''), 'image' => null];
    if (($n['kind'] ?? '') === 'screenshot') {
      $r = oku("r-$id"); $b = $r === null ? null : @getimagesizefromstring($r); if (!$b) son(['hata' => 'resim'], 400);
      $v['kind'] = 'screenshot'; $v['image'] = $id; $v['width'] = $b[0]; $v['height'] = $b[1];
    } elseif (trim($v['text']) === '') son(['hata' => 'bos'], 400);
    yazj("n-$id", $v); son(['not' => $v]);

  case 'degis':
    if (!$kimlik($q['id'] ?? null)) son(['hata' => 'istek'], 400);
    kilitle(); $v = okuj('n-' . $q['id']); if (!$v) son(['hata' => 'yok'], 404);
    if (isset($q['text'])) $v['text'] = $metin($q['text']);
    if (isset($q['createdAt'])) { if (!$gun($q['createdAt'])) son(['hata' => 'istek'], 400); $v['createdAt'] = $q['createdAt']; }
    if (!empty($q['resim']) && empty($v['image'])) {
      $r = oku('r-' . $q['id']); $b = $r === null ? null : @getimagesizefromstring($r); if (!$b) son(['hata' => 'resim'], 400);
      $v['kind'] = 'screenshot'; $v['image'] = $q['id']; $v['width'] = $b[0]; $v['height'] = $b[1];
    }
    yazj('n-' . $q['id'], $v); son(['not' => $v]);

  case 'sil':
    if (!$kimlik($q['id'] ?? null)) son(['hata' => 'istek'], 400);
    kilitle(); foreach (['n', 'r'] as $t) { $d = veri() . "/$t-" . $q['id'] . '.php'; if (is_file($d) && !@unlink($d)) son(['hata' => 'yazilamadi'], 500); }
    son(['tamam' => 1]);

  case 'gorunum':    /* defterin adı, kapağı, sayfası: bütün cihazlarda aynı */
    $v = []; foreach (['name' => 28, 'cover' => 10, 'rule' => 10, 'hand' => 40] as $k => $boy) if (is_string($q[$k] ?? null) && preg_match('//u', $q[$k]) && preg_match_all('/./us', $q[$k]) <= $boy) $v[$k] = $q[$k];
    $v['welcomed'] = true; kilitle(); yazj('gorunum', $v); son(['tamam' => 1]);
}
son(['hata' => 'istek'], 400);
