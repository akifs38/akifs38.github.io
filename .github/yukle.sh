#!/usr/bin/env bash
# Canlı siteye FTPS ile yükler: yalnız değişen dosyalar gider, hiçbir şey silinmez.
#   HEDEF=oyunlar  oyunlar/ klasörü, FTP hesabı public_html/oyunlar klasörüne açılır
#   HEDEF=site     ana sayfa ve aşağıdaki listedeki klasörler, FTP hesabı public_html klasörüne açılır
# Hesap beklenen klasöre açılmıyorsa hiçbir şey yüklemeden durur.
# Dosya önce .yeni adıyla gider, bitince yer değiştirir: siteyi açan kimse yarım dosya almaz. index.html ve index.php en son gider.
set -euo pipefail
HEDEF=${HEDEF:-oyunlar}
case $HEDEF in
  oyunlar) SITE=${SITE:-https://otomasyonakademi.com/oyunlar}; ONEK=oyunlar/; KLASOR=public_html/oyunlar; OLMALI='index.php istikbal frikik'; OLMAMALI='index\.html|sw\.js|public_html'; LISTE=(oyunlar);;
  # Depoda siteye ait olmayan projeler de var. Sitede yalnız bu listedekiler durur; yeni bir sayfa eklenince buraya da yazılır.
  site) SITE=${SITE:-https://otomasyonakademi.com}; ONEK=; KLASOR=public_html; OLMALI='index.html sw.js egitim oyunlar'; OLMAMALI='public_html'
    LISTE=(index.html sw.js manifest.json gorsel yazi egitim eski 3b kuslar kimlik kapmaca duello terazi kum laterna pasta islik tabela hayalet istikbal frikik futbol);;
  *) echo "::error::Bilinmeyen hedef: $HEDEF"; exit 1;;
esac
if [ -z "${FTP_SUNUCU:-}" ] || [ -z "${FTP_KULLANICI:-}" ] || [ -z "${FTP_SIFRE:-}" ]; then echo "::notice::FTP bilgileri henüz girilmemiş, yükleme atlandı."; exit 0; fi
kirp() { printf '%s' "$1" | tr -d '\r\n\t ' ; }
SUNUCU=$(kirp "$FTP_SUNUCU"); SUNUCU=${SUNUCU#*://}; SUNUCU=${SUNUCU#*@}; SUNUCU=${SUNUCU%%/*}
[[ $SUNUCU == *:21 ]] && SUNUCU=${SUNUCU%:21}
KENDI=${SITE#*://}; KENDI=${KENDI%%/*}; KENDI=${FTP_YEDEK:-${KENDI%%:*}}
AYAR=$(mktemp); chmod 600 "$AYAR"; trap 'rm -f "$AYAR"' EXIT
k() { printf '%s' "$1" | tr -d '\r\n' | sed 's/[\\"]/\\&/g'; }
printf 'user = "%s:%s"\n' "$(k "$(kirp "$FTP_KULLANICI")")" "$(k "$FTP_SIFRE")" > "$AYAR"
BAG=()
ftp() { curl -sS --ssl-reqd --connect-timeout 20 --max-time 300 --retry 2 ${CURL_EK:-} "${BAG[@]}" -K "$AYAR" "$@"; }

# Barındırma sunucusunun FTP sertifikası sitenin adına değil *.prod.sxb1.secureserver.net adına kesilmiştir.
# Bu yüzden siteye bağlanılır, kimlik bu ada göre denetlenir. Sertifika denetimi hiç kapatılmaz. Site başka sunucuya taşınırsa burası değişir.
SERT=${FTP_SERTIFIKA:-sunucu.prod.sxb1.secureserver.net}
KAPI=21; [[ $KENDI == *:* ]] && KAPI=${KENDI##*:}
# Sırayla: yazılan ad, sertifika adıyla site, sitenin kendi adı
L=; R=1
for h in "$SUNUCU" sert "$KENDI"; do
  BAG=(); [ "$h" = sert ] && { h=$SERT:$KAPI; BAG=(--connect-to "$h:${KENDI%%:*}:$KAPI"); }
  R=0; L=$(ftp --max-time 45 --retry 1 -l "ftp://$h/") || R=$?
  L=$(tr -d '\r' <<< "$L"); SUNUCU=$h
  case $R in 0|67) break;; esac
  echo "::notice::Sunucu denemesi olmadı (curl $R)."
done
case $R in
  0) ;;
  67) echo "::error::Sunucu bulundu ama kullanıcı adı ya da şifre kabul edilmedi."; exit 1;;
  6) echo "::error::FTP sunucusunun adı bulunamadı."; exit 1;;
  60|35) AD=$(timeout 25 openssl s_client -starttls ftp -connect "${KENDI%%:*}:$KAPI" -servername "${KENDI%%:*}" </dev/null 2>/dev/null | openssl x509 -noout -subject -ext subjectAltName 2>/dev/null | tr -s '\n ' ' ' || true)
    echo "::error::Sunucunun sertifikası bu adla tutmuyor. Hiçbir şey yüklenmedi. Sertifikadaki ad: ${AD:-okunamadı}"; exit 1;;
  *) echo "::error::FTP sunucusu cevap vermiyor (curl $R)."; exit 1;;
esac
for f in $OLMALI; do grep -qxE "(\./)?$f" <<< "$L" || { echo "::error::FTP hesabı doğru klasöre açılmıyor ($f yok). Hiçbir şey yüklenmedi. Hesabın klasörü $KLASOR olmalı."; exit 1; }; done
if grep -qxE "(\./)?($OLMAMALI)" <<< "$L"; then echo "::error::FTP hesabı bir üst klasöre açılıyor. Hiçbir şey yüklenmedi. Hesabın klasörü $KLASOR olmalı."; exit 1; fi

echo "$(date -u +%T) Bağlandı, canlıdaki dosyalarla karşılaştırılıyor."
# verilen dosyalardan canlıdakiyle aynı olmayanları yazar; sekizi birlikte denetlenir
export SITE ONEK
bak1() { local t; t=$(mktemp); curl -sSf --connect-timeout 10 --max-time 60 --retry 1 -H 'Cache-Control: no-cache' "$SITE/$1?x=$RANDOM$RANDOM" -o "$t" 2>/dev/null && cmp -s "$t" "$ONEK$1" || printf '%s\n' "$1"; rm -f "$t"; }
export -f bak1
farkli() { grep -v '\.php$' | xargs -r -d '\n' -P 8 -n 1 bash -c 'bak1 "$1"' _; }
H=$(git ls-files "${LISTE[@]}" | sed "s#^$ONEK##" | grep -vE '(^|/)test/|\.md$')
S='(^|/)index\.(html|php)$|^sw\.js$'
mapfile -t D < <(grep -vE "$S" <<< "$H"; grep -E "$S" <<< "$H")
Y=()
# php sitede çalışır, içeriği karşılaştırılamaz: hep gönderilir
F=$(printf '%s\n' "${D[@]}" | farkli)
for f in "${D[@]}"; do if [[ $f == *.php ]] || grep -qxF -- "$f" <<< "$F"; then Y+=("$f"); fi; done
echo "$(date -u +%T) Gidecek dosya: ${#Y[@]}"
for f in "${Y[@]}"; do a=${f##*/}; echo "  $f"; ftp --ftp-create-dirs -T "$ONEK$f" "ftp://$SUNUCU/$f.yeni" -Q "-RNFR $a.yeni" -Q "-RNTO $a" -o /dev/null; done

echo "$(date -u +%T) Gönderildi, canlı site denetleniyor."
B=0
F=$(printf '%s\n' "${D[@]}" | farkli)
if [ -n "$F" ]; then sed 's/^/::error::Canlıda farklı kaldı: /' <<< "$F"; B=1; fi
c() { curl -sS --max-time 30 "$SITE/$1" | grep -q "$2" || { echo "::error::$1 cevap vermiyor"; B=1; }; }
c '' '</html>'
if [ $HEDEF = oyunlar ]; then c istikbal/cevrim.php '"santral":1'; c frikik/cevrim.php '"frikik":1'; else c egitim/ '</html>'; c oyunlar/ '</html>'; fi
[ $B = 0 ] && echo "Canlı site güncel."
exit $B
