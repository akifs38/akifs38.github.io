#!/usr/bin/env bash
# oyunlar/ klasörünü canlı siteye FTPS ile yükler: yalnız değişen dosyalar gider, hiçbir şey silinmez.
# FTP hesabı doğrudan sitedeki oyunlar klasörüne açılmalı; başka klasöre açılırsa hiçbir şey yüklemeden durur.
# Dosya önce .yeni adıyla gider, bitince yer değiştirir: oynayan kimse yarım dosya almaz. index.html ve index.php en son gider.
set -euo pipefail
SITE=${SITE:-https://otomasyonakademi.com/oyunlar}
if [ -z "${FTP_SUNUCU:-}" ] || [ -z "${FTP_KULLANICI:-}" ] || [ -z "${FTP_SIFRE:-}" ]; then echo "::notice::FTP bilgileri henüz girilmemiş, yükleme atlandı."; exit 0; fi
SUNUCU=${FTP_SUNUCU#ftp://}; SUNUCU=${SUNUCU%%/*}
AYAR=$(mktemp); chmod 600 "$AYAR"; trap 'rm -f "$AYAR" "$AYAR.c"' EXIT
k() { printf '%s' "$1" | sed 's/[\\"]/\\&/g'; }
printf 'user = "%s:%s"\n' "$(k "$FTP_KULLANICI")" "$(k "$FTP_SIFRE")" > "$AYAR"
ftp() { curl -sS --ssl-reqd --connect-timeout 20 --max-time 300 --retry 2 ${CURL_EK:-} -K "$AYAR" "$@"; }

L=$(ftp -l "ftp://$SUNUCU/" | tr -d '\r') || { echo "::error::FTP'ye bağlanılamadı. Sunucu adresini, kullanıcı adını ve şifreyi kontrol et."; exit 1; }
for f in index.php istikbal frikik; do grep -qxE "(\./)?$f" <<< "$L" || { echo "::error::FTP hesabı oyunlar klasörüne açılmıyor ($f yok). Hiçbir şey yüklenmedi. Hesabın klasörü public_html/oyunlar olmalı."; exit 1; }; done
if grep -qxE '(\./)?(index\.html|sw\.js)' <<< "$L"; then echo "::error::FTP hesabı bütün siteye açılıyor. Hiçbir şey yüklenmedi. Hesabın klasörü public_html/oyunlar olmalı."; exit 1; fi

canli() { curl -sSf --max-time 120 --retry 2 -H 'Cache-Control: no-cache' "$SITE/$1?x=$RANDOM$RANDOM" -o "$AYAR.c" 2>/dev/null && cmp -s "$AYAR.c" "oyunlar/$1"; }
H=$(git ls-files oyunlar | sed 's#^oyunlar/##' | grep -vE '(^|/)test/|\.md$')
S='(^|/)index\.(html|php)$'
mapfile -t D < <(grep -vE "$S" <<< "$H"; grep -E "$S" <<< "$H")
Y=()
# php sitede çalışır, içeriği karşılaştırılamaz: hep gönderilir
for f in "${D[@]}"; do if [[ $f == *.php ]] || ! canli "$f"; then Y+=("$f"); fi; done
echo "Gidecek dosya: ${#Y[@]}"
for f in "${Y[@]}"; do a=${f##*/}; echo "  $f"; ftp --ftp-create-dirs -T "oyunlar/$f" "ftp://$SUNUCU/$f.yeni" -Q "-RNFR $a.yeni" -Q "-RNTO $a" -o /dev/null; done

B=0
for f in "${D[@]}"; do [[ $f == *.php ]] || canli "$f" || { echo "::error::Canlıda farklı kaldı: $f"; B=1; }; done
c() { curl -sS --max-time 30 "$SITE/$1" | grep -q "$2" || { echo "::error::$1 cevap vermiyor"; B=1; }; }
c istikbal/cevrim.php '"santral":1'; c frikik/cevrim.php '"frikik":1'; c '' '</html>'
[ $B = 0 ] && echo "Canlı site güncel."
exit $B
