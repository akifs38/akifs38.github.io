<?php
header('Cache-Control: no-store, private');
header('X-Robots-Tag: noindex, nofollow');
header('X-Frame-Options: DENY');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
$tek = base64_encode(random_bytes(16));
header("Content-Security-Policy: default-src 'none'; script-src 'self' 'nonce-$tek'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data: blob:; connect-src 'self' blob:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
/* yeni sürüm telefonda hemen görünsün: dosyanın tarihi adrese eklenir */
$s = function ($d) { return $d . '?v=' . (@filemtime(__DIR__ . '/' . $d) ?: 1); };
$harita = []; foreach (glob(__DIR__ . '/js/*.js') as $d) { $a = basename($d); $harita["./js/$a"] = './' . $s("js/$a"); }
?><!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<title>Notlar</title>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#1a2032">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black">
<meta name="apple-mobile-web-app-title" content="Notlar"><link rel="icon" href="ikon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="ikon-180.png">
<link rel="stylesheet" href="../yazi/yazi.css"><link rel="stylesheet" href="<?= $s('stil.css') ?>">
</head>
<body class="is-shut">
<div id="desk">
  <div id="dim"></div>
  <div id="hint" class="hit" role="status"></div>
  <div id="book" class="hit" tabindex="0" role="button" aria-label="Defteri aç"><div id="lift"></div></div>
  <div id="stamp" class="stamp"></div>
  <div id="flat">
    <div id="base"><div id="slotR" class="pslot right"></div></div>
    <div id="tailPlain"></div>
    <div id="tailOpen"></div>
    <div id="tailHit" role="button" aria-label="Son sayfaya git" title="son sayfa"></div>
    <div id="ribR"></div>
    <div id="tailShut"></div>
    <div id="leaf"><div id="front"><div id="stampFlat" class="stamp"></div></div><div id="back"><div id="slotL" class="pslot left"></div></div></div>
    <div id="pre"></div>
    <div id="turn">
      <div id="tCur"><div id="tCurPaper" class="paper"></div></div>
      <div id="tRib"><div id="tRibG"></div></div>
      <div id="tCast"><div id="tCastG"></div></div>
      <div id="tDrop"><div id="tFlap"><div id="tFlapPaper" class="paper"></div></div></div>
      <div id="tCurl"><div id="tCurlG"></div></div>
    </div>
    <div id="look" hidden></div>
  </div>
</div>
<div id="bar" hidden><button id="bShut" type="button">kapat</button><button id="bNew" type="button">yeni not</button><button id="bLook" type="button">ayarlar</button></div>
<div id="fx"></div>
<div id="haber" role="status"></div>
<div id="zoom" class="hit" hidden>
  <div id="zDim"></div>
  <div id="zCard"><img id="zImg" alt="" draggable="false"></div>
  <div id="zNote">
    <textarea id="zField" rows="2" maxlength="4000" placeholder="not ekle" aria-label="Not"></textarea>
    <div id="zBar"><input id="zDate" type="date" aria-label="Notun günü"><span id="zCount"></span><button id="zAdd" type="button">+ resim</button><button id="zDel" type="button">yırt at</button><span id="zSure" hidden>silinsin mi? <button id="zYes" type="button">evet</button> <button id="zNo" type="button">hayır</button></span><button id="zOk" type="button">tamam</button></div>
  </div>
</div>
<div id="write" class="hit" hidden>
  <div id="wCard">
    <div id="wTitle">yeni not</div>
    <img id="wPic" alt="Eklenecek resim" hidden>
    <textarea id="wField" rows="5" maxlength="4000" aria-label="Yeni not"></textarea>
    <p id="wHata" role="alert"></p>
    <div id="wBar"><button id="wAdd" type="button">resim ekle</button><button id="wNo" type="button">vazgeç</button><button id="wOk" type="button">sakla</button></div>
  </div>
</div>
<div id="hello" class="hit" hidden>
  <div id="hTitle">merhaba.</div>
  <p>Bu defter yalnız senin. Aklına geleni yaz, ekran görüntüsü ya da fotoğraf yapıştır.</p>
  <label class="hrow"><span>adı</span><input id="hName" maxlength="28" placeholder="notlarım" autocomplete="off" spellcheck="false"></label>
  <div class="hrow"><span>kapak</span><div id="hCovers" class="hopts"></div></div>
  <div class="hrow"><span>yazı</span><div id="hFonts" class="lfonts"></div></div>
  <p id="hWhere">Notların şifrenin arkasında, sitenin sunucusunda durur. Telefondan da bilgisayardan da aynı defteri açarsın.</p>
  <div id="hGo"><button id="hMain" type="button">defteri aç</button></div>
</div>
<div id="kilit" class="hit" hidden>
  <div id="kBaslik">notlar</div>
  <p id="kYazi"></p>
  <form id="kForm" method="post" action="./">
    <input type="text" name="username" value="notlar" autocomplete="username" hidden>
    <div class="ks"><input id="kSifre" name="password" type="password" placeholder="şifre" aria-label="Şifre" maxlength="100" required autocapitalize="none" autocorrect="off" spellcheck="false"><button id="kGoz" type="button" aria-pressed="false">göster</button></div>
    <input id="kTekrar" type="password" placeholder="bir daha yaz" aria-label="Şifreyi bir daha yaz" maxlength="100" autocomplete="new-password" autocapitalize="none" autocorrect="off" spellcheck="false" hidden>
    <button id="kAc" type="submit">aç</button>
  </form>
  <p id="kHata" role="alert"></p>
</div>
<input id="pick" type="file" accept=".json,application/json" hidden>
<input id="pics" type="file" accept="image/*" multiple hidden>
<input id="wPick" type="file" accept="image/*" hidden>
<input id="zPick" type="file" accept="image/*" hidden>
<noscript>Defter için tarayıcıda JavaScript açık olmalı.</noscript>
<script type="importmap" nonce="<?= $tek ?>"><?= json_encode(['imports' => $harita], JSON_UNESCAPED_SLASHES) ?></script>
<script type="module" src="<?= $s('js/kilit.js') ?>"></script>
</body>
</html>
