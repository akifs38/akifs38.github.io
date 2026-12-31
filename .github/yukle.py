#!/usr/bin/env python3
"""Canlı siteye FTPS ile yükler: yalnız değişen dosyalar gider, hiçbir şey silinmez.

HEDEF=oyunlar  oyunlar/ klasörü; FTP hesabı public_html/oyunlar klasörüne açılır
HEDEF=site     ana sayfa ve aşağıdaki listedeki klasörler; FTP hesabı public_html klasörüne açılır

Hesap beklenen klasöre açılmıyorsa hiçbir şey yüklemeden durur. Dosya önce .yeni adıyla gider, bitince yer
değiştirir: siteyi açan kimse yarım dosya almaz. index.html, index.php ve sw.js en son gider.
Karşılaştırma web'den değil FTP'den, az sayıda bağlantıyla yapılır: sunucu GitHub'dan art arda gelen istekleri engelliyor.
"""
import ftplib, io, os, re, socket, ssl, subprocess, sys, threading, time, urllib.error, urllib.request

HEDEFLER = {
    'oyunlar': dict(site='https://otomasyonakademi.com/oyunlar', onek='oyunlar/', klasor='public_html/oyunlar',
                    olmali=['index.php', 'istikbal', 'frikik'], olmamali=['index.html', 'sw.js', 'public_html'], liste=['oyunlar']),
    # Depoda siteye ait olmayan projeler de var. Sitede yalnız bu listedekiler durur; yeni bir sayfa eklenince buraya da yazılır.
    'site': dict(site='https://otomasyonakademi.com', onek='', klasor='public_html',
                 olmali=['index.html', 'sw.js', 'egitim', 'oyunlar'], olmamali=['public_html'],
                 liste='index.html sw.js manifest.json gorsel yazi egitim ingilizce eski 3b araclar kuslar kimlik kapmaca duello terazi kum '
                       'laterna pasta islik tabela hayalet notlar istikbal frikik futbol'.split()),
}
# Barındırma sunucusunun FTP sertifikası sitenin adına değil *.prod.sxb1.secureserver.net adına kesilmiştir. Siteye bağlanılır,
# kimlik bu ada göre denetlenir. Sertifika denetimi hiç kapatılmaz. Site başka sunucuya taşınırsa bu ad değişir.
SERTIFIKA = os.environ.get('FTP_SERTIFIKA') or 'sunucu.prod.sxb1.secureserver.net'
BAGLANTI = 3   # karşılaştırırken aynı anda açılan bağlantı
SURE = 40      # saniye; cevap gelmezse bağlantı bırakılır


def yaz(s): print(time.strftime('%H:%M:%S', time.gmtime()), s, flush=True)
def dur(s): print('::error::' + s, flush=True); sys.exit(1)
def not_dus(s): print('::notice::' + s, flush=True)


class Ftp(ftplib.FTP_TLS):
    """kapi: bağlanılacak (ad, kapı); kimlik: sertifikada aranacak ad"""
    def __init__(self, kapi, kimlik, ad, sifre):
        super().__init__(context=ssl.create_default_context(cafile=os.environ.get('FTP_CA') or None), timeout=SURE)
        self.connect(*kapi); self.host = kimlik
        self.login(ad, sifre)   # önce TLS kurulur ve kimlik denetlenir, şifre ondan sonra gider
        self.prot_p()

    def aktar(self, komut, veri=None):
        """veri varsa yükler, yoksa indirip döndürür"""
        self.voidcmd('TYPE I'); al = io.BytesIO()
        with self.transfercmd(komut) as c:
            if veri is None:
                while b := c.recv(65536): al.write(b)
            else: c.sendall(veri)
            try: c.unwrap()   # bazı sunucular TLS'i kapatırken cevap vermez; dosya zaten sonradan denetlenir
            except (OSError, ValueError): pass
        self.voidresp()
        return al.getvalue()


def baglan(adaylar, ad, sifre):
    """İlk çalışan adayı ve açık bağlantıyı döndürür"""
    son = None
    for kapi, kimlik in adaylar:
        for deneme in range(2):
            try: return (kapi, kimlik), Ftp(kapi, kimlik, ad, sifre)
            except ftplib.error_perm: dur('Sunucu bulundu ama kullanıcı adı ya da şifre kabul edilmedi.')
            except (ssl.SSLCertVerificationError, socket.gaierror) as e: son = e; break
            except (OSError, EOFError, ftplib.Error) as e: son = e; time.sleep(3)
        not_dus(f'Sunucu denemesi olmadı ({type(son).__name__}).')
    if isinstance(son, ssl.SSLCertVerificationError):
        h, k = adaylar[0][0]
        r = subprocess.run(f'timeout 20 openssl s_client -starttls ftp -connect {h}:{k} </dev/null 2>/dev/null | openssl x509 -noout -subject',
                           shell=True, capture_output=True, text=True)
        dur(f'Sunucunun sertifikası beklenen adla tutmuyor. Hiçbir şey yüklenmedi. Sertifikadaki ad: {r.stdout.strip() or "okunamadı"}')
    if isinstance(son, socket.gaierror): dur('FTP sunucusunun adı bulunamadı.')
    dur('FTP sunucusu cevap vermiyor. Hiçbir şey yüklenmedi.')


def main():
    hedef = os.environ.get('HEDEF', '')
    if hedef not in HEDEFLER: dur(f'Bilinmeyen hedef: {hedef}')
    H = HEDEFLER[hedef]; site = os.environ.get('SITE') or H['site']; onek = H['onek']
    sunucu, ad, sifre = (os.environ.get(k, '') for k in ('FTP_SUNUCU', 'FTP_KULLANICI', 'FTP_SIFRE'))
    if not (sunucu and ad and sifre): not_dus('FTP bilgileri henüz girilmemiş, yükleme atlandı.'); return
    ad = re.sub(r'\s', '', ad); sifre = sifre.strip('\r\n')
    sunucu = re.sub(r'\s', '', sunucu).split('://')[-1].split('@')[-1].split('/')[0]
    ayir = lambda s: (s.rsplit(':', 1)[0], int(s.rsplit(':', 1)[1])) if re.search(r':\d+$', s) else (s, 21)
    kendi = ayir(os.environ.get('FTP_YEDEK') or re.sub(r':\d+$', '', site.split('://')[-1].split('/')[0]))
    yazilan = ayir(sunucu)
    aday, f = baglan([(kendi, SERTIFIKA), (yazilan, yazilan[0]), (kendi, kendi[0])], ad, sifre)

    # Hesap doğru klasöre mi açılıyor?
    var = {x.removeprefix('./') for x in f.nlst()}
    eksik = [x for x in H['olmali'] if x not in var]
    if eksik: dur(f"FTP hesabı doğru klasöre açılmıyor ({eksik[0]} yok). Hiçbir şey yüklenmedi. Hesabın klasörü {H['klasor']} olmalı.")
    if var & set(H['olmamali']): dur(f"FTP hesabı bir üst klasöre açılıyor. Hiçbir şey yüklenmedi. Hesabın klasörü {H['klasor']} olmalı.")

    dosyalar = subprocess.run(['git', 'ls-files', '-z', '--', *H['liste']], capture_output=True, check=True).stdout.decode().split('\0')
    dosyalar = [d[len(onek):] for d in dosyalar if d and not re.search(r'(^|/)test/|\.md$', d)]
    dosyalar.sort(key=lambda d: (bool(re.search(r'(^|/)index\.(html|php)$|^sw\.js$', d)), d))
    yerel = lambda d: open(onek + d, 'rb').read()

    def farkli(liste, n):
        """Canlıda bulunmayan ya da içeriği farklı dosyalar"""
        sira, kilit, fark, hata = list(liste), threading.Lock(), set(), []
        def isci(b):
            try:
                while True:
                    with kilit:
                        if not sira: break
                        d = sira.pop()
                    for deneme in range(3):
                        try:
                            b = b or Ftp(*aday, ad, sifre)
                            try: ayni = b.aktar('RETR ' + d) == yerel(d)
                            except ftplib.error_perm: ayni = False   # canlıda yok
                            break
                        except (OSError, EOFError, ftplib.Error) as e:
                            if b: b.close()
                            b = None
                            if deneme == 2: raise
                            time.sleep(2 + 3 * deneme)
                    if not ayni:
                        with kilit: fark.add(d)
            except Exception as e: hata.append(type(e).__name__)
            finally:
                if b: b.close()
        T = [threading.Thread(target=isci, args=(None,)) for _ in range(min(n, len(sira)))]
        [t.start() for t in T]; [t.join() for t in T]
        if hata: dur(f'Canlıdaki dosyalar okunamadı ({hata[0]}). İş yeniden çalışınca tamamlar.')
        return [d for d in liste if d in fark]

    yaz(f'Bağlandı, {len(dosyalar)} dosya canlıdakiyle karşılaştırılıyor.')
    f.close()
    gidecek = farkli(dosyalar, BAGLANTI)
    if not gidecek: yaz('Canlı site zaten güncel, gidecek dosya yok.'); return
    yaz(f'Gidecek dosya: {len(gidecek)}')
    for d in gidecek: print('  ' + d)

    f, hazir = None, set()
    for d in gidecek:
        for deneme in range(3):
            try:
                f = f or Ftp(*aday, ad, sifre)
                p = d.split('/')[:-1]
                for i in range(1, len(p) + 1):
                    k = '/'.join(p[:i])
                    if k not in hazir:
                        try: f.mkd(k)
                        except ftplib.error_perm: pass   # zaten var
                        hazir.add(k)
                f.aktar(f'STOR {d}.yeni', yerel(d)); f.rename(d + '.yeni', d)
                break
            except (OSError, EOFError, ftplib.Error) as e:
                if f: f.close()
                f = None
                if deneme == 2 or isinstance(e, ftplib.error_perm):
                    dur(f'{d} yüklenemedi ({type(e).__name__}). Site eski dosyalarla çalışmaya devam ediyor; iş yeniden çalışınca tamamlar.')
                time.sleep(2 + 3 * deneme)
    if f: f.close()

    yaz('Gönderildi, canlıdan geri okunup denetleniyor.')
    kalan = farkli(gidecek, 1)
    if kalan: dur('Canlıda farklı kaldı: ' + ', '.join(kalan[:10]))
    yaz('Canlı site güncel.')
    # Sayfa açılıyor mu? Sunucu GitHub'ı engellerse yalnız not düşülür, dosyalar yukarıda denetlendi.
    try: kod = urllib.request.urlopen(site + '/', timeout=20).status
    except urllib.error.HTTPError as e: kod = e.code
    except (OSError, ValueError): kod = 0
    if kod >= 500: dur(f'Site açılırken hata veriyor ({kod}).')
    if kod != 200: not_dus(f'Sayfanın açıldığı GitHub makinesinden görülemedi ({kod}); dosyalar yerinde.')


if __name__ == '__main__': main()
