/* sözlük: Türkçe | İngilizce | Almanca | açıklama */
const SOZLUK=`Acil stop|Emergency stop|Not-Halt|Kırmızı mantar, sarı zemin. Basınca kilitlenir, elle kurtarılır. Kurtarmak makineyi başlatmaz, ayrıca start gerekir. EN ISO 13850.
Akış ölçer|Flow meter|Durchflussmesser|Debiyi ölçer. Manyetik tip yalnız iletken sıvıda, coriolis kütle debisinde kullanılır.
Aktüatör|Actuator|Aktor|Sinyali harekete çeviren eleman: motor, silindir, valf.
Analog giriş|Analog input|Analogeingang|0–10 V ya da 4–20 mA sinyali sayıya çevirir. S7-1200/1500’de anma aralığı 0–27648’dir.
AS-Interface|AS-Interface|AS-Interface|Sensör ve valfleri tek sarı yassı kabloyla toplayan basit ağ. Klasik sürümde 31 istasyon.
Aşırı yük|Overload|Überlast|Anma akımının uzun süre aşılması. Sargı ısınır, termik röle açar.
Basınç transmitteri|Pressure transmitter|Druckmessumformer|Basıncı 4–20 mA ya da 0–10 V olarak verir. 4 mA altı kablo kopuğu demektir.
Bilyalı vida|Ball screw|Kugelgewindetrieb|Dönmeyi düşük sürtünmeyle doğrusal harekete çevirir. Kendini kilitlemez, dikey eksende fren gerekir.
Bobin|Coil|Spule|Kontaktör, röle ya da valfi çeken elektromıknatıs. Uçları A1 ve A2.
Buton|Push button|Taster|Basılı tutuldukça kontak değiştirir. NO uçları 13–14, NC uçları 11–12 gibi numaralanır.
Çevrim süresi|Scan cycle time|Zykluszeit|PLC’nin girişleri okuyup programı çalıştırıp çıkışları yazdığı süre. Genelde birkaç milisaniye.
DIN rayı|DIN rail|Hutschiene|35 mm genişlikte pano montaj rayı.
Dişli oranı|Gear ratio|Übersetzung|Giriş devrinin çıkış devrine oranı, i. Tork kayıplar dışında i kadar artar.
Düşen kenar|Falling edge|Fallende Flanke|Sinyalin 1’den 0’a geçtiği an.
Enkoder|Encoder|Drehgeber|Milin konumunu ölçer. Artımsal tip darbe sayar, mutlak tip enerji kesilse de konumu bilir.
Endüktif sensör|Inductive sensor|Induktiver Sensor|Yalnız metali algılar. Anma mesafesi çelik içindir; alüminyum ve bakırda belirgin kısalır.
EtherNet/IP|EtherNet/IP|EtherNet/IP|Ethernet üzerinde CIP protokolü. Rockwell sistemlerinde yaygın.
Fonksiyon bloğu|Function block (FB)|Funktionsbaustein|Kendi hafızası (instance DB) olan program parçası.
Fotosel|Photoelectric sensor|Lichtschranke|Işıkla algılar. Karşılıklı, reflektörlü ve cisimden yansımalı tipleri vardır.
Frekans invertörü|Variable frequency drive|Frequenzumrichter|Motorun hızını frekans ve gerilimi birlikte değiştirerek ayarlar.
FRL|Filter regulator lubricator|Wartungseinheit|Havayı süzer, basıncını ayarlar, gerekiyorsa yağlar.
Güç faktörü|Power factor|Leistungsfaktor|Aktif gücün görünür güce oranı, cos φ. Motor boşta çalışınca düşer.
Güvenlik rölesi|Safety relay|Sicherheitsrelais|Çift kanallı girişi izler, kanal farkını ve yapışmış kontağı yakalar.
HMI|Human machine interface|Bedienpanel|Operatör ekranı.
IO-Link|IO-Link|IO-Link|Sensörle noktadan noktaya haberleşme. Değerin yanında parametre ve arıza bilgisi taşır.
IP sınıfı|IP rating|Schutzart|İlk rakam toza, ikinci rakam suya karşı koruma. IP67: toz geçirmez, geçici daldırmaya dayanır.
Kaçak akım rölesi|RCD|FI-Schutzschalter|Giden ve dönen akım farkında açar. İnsan koruması için 30 mA.
Kam|Cam|Nocken|Dönerken takipçiye belirli bir hareket veren profil.
Kapasitif sensör|Capacitive sensor|Kapazitiver Sensor|Metal dışını da algılar: sıvı, granül, plastik.
Karşılıklı kilitleme|Interlock|Verriegelung|İki kontaktörün birlikte çekmesini NC kontaklarla önler.
Kaplin|Coupling|Kupplung|İki mili uç uca bağlar, küçük eksen kaçıklığını karşılar.
Kısa devre|Short circuit|Kurzschluss|İki iletkenin yük olmadan birleşmesi. Akım kiloamperlere çıkar.
Kısma çek valf|Flow control valve|Drosselrückschlagventil|Bir yönde kısar, öbür yönde serbest geçirir.
Kontaktör|Contactor|Schütz|Bobinle çekilen güç anahtarı. Ana kontaklar yükü, yardımcı kontaklar kumandayı taşır.
Kremayer|Rack and pinion|Zahnstange|Dişli çark ve düz dişli çubuk. Uzun stroklu eksenlerde kullanılır.
LOTO|Lockout tagout|Wartungssicherung|Bakımda enerjiyi kesip kilitleme, etiketleme ve sıfır enerjiyi ölçerek doğrulama.
MCB|Miniature circuit breaker|Leitungsschutzschalter|Otomatik sigorta. B, C, D eğrisi ani açma akımını belirler.
Modbus|Modbus RTU / TCP|Modbus|Açık, basit haberleşme protokolü. RTU RS-485, TCP Ethernet üzerinde.
Motor koruma şalteri|Motor protection breaker|Motorschutzschalter|Aşırı yük ve kısa devre korumasını tek gövdede verir.
Mühürleme|Self-holding|Selbsthaltung|Kontaktörün kendi NO kontağıyla start butonunu köprülemesi.
NC kontak|Normally closed|Öffner|Dinlenirken kapalı kontak. Fonksiyon rakamları 1–2.
NO kontak|Normally open|Schließer|Dinlenirken açık kontak. Fonksiyon rakamları 3–4.
NPN|NPN (sinking)|NPN|Çıkışı algılayınca 0 V’a çeker. Yük +24 V ile çıkış arasındadır.
O-ring|O-ring|O-Ring|Sızdırmazlık halkası. Yağa NBR, yüksek sıcaklığa FKM.
Organizasyon bloğu|Organization block (OB)|Organisationsbaustein|İşletim sisteminin çağırdığı blok. OB1 ana çevrimdir.
Performans seviyesi|Performance level (PL)|Performance Level|Güvenlik fonksiyonunun güvenilirliği, a’dan e’ye. EN ISO 13849-1.
PID|PID controller|PID-Regler|Hatanın kendisine, birikimine ve değişim hızına bakarak çıkışı ayarlar.
PLC|Programmable logic controller|SPS|Girişleri okuyan, programı işleyen, çıkışları süren endüstriyel denetleyici.
PNP|PNP (sourcing)|PNP|Çıkışı algılayınca +24 V verir. Avrupa makinelerinde yaygın.
PROFIBUS DP|PROFIBUS DP|PROFIBUS DP|RS-485 tabanlı saha yolu, 12 Mbit/s’ye kadar. Yeni projede yerini PROFINET aldı.
PROFINET|PROFINET|PROFINET|Ethernet tabanlı endüstriyel ağ. S7-1200/1500’ün ana haberleşmesi.
PT100|RTD|Widerstandsthermometer|0 °C’de 100 Ω olan platin direnç. 100 °C’de yaklaşık 138,5 Ω.
PTC|PTC thermistor|Kaltleiter|Motor sargısındaki sıcaklık koruması. Isınınca direnci aniden artar.
Pnömatik silindir|Pneumatic cylinder|Pneumatikzylinder|Basınçlı havayla doğrusal kuvvet verir.
Redüktör|Gearbox|Getriebe|Devri düşürür, torku artırır.
Reed kontak|Reed switch|Reedkontakt|Silindir pistonundaki mıknatısla kapanan cam içi kontak.
Röle|Relay|Relais|Küçük akımla başka bir devreyi anahtarlar.
Rulman|Bearing|Wälzlager|Mil ile gövde arasındaki sürtünmeyi yuvarlanmaya çevirir.
SCADA|SCADA|SCADA|Birden çok PLC’yi merkezden izleme, kayıt ve alarm sistemi.
Servo sürücü|Servo drive|Servoantrieb|Enkoder geri beslemesiyle konum, hız ve torku kapalı çevrimde tutar.
SIL|Safety integrity level|Sicherheits-Integritätslevel|IEC 61508’de güvenlik bütünlüğü seviyesi, 1–4.
Softstarter|Soft starter|Sanftanlaufgerät|Gerilimi yavaş artırarak yumuşak kalkış verir. Hız ayarı yapmaz.
Solenoid valf|Solenoid valve|Magnetventil|Bobinle konum değiştiren valf.
Sonsuz vida|Worm gear|Schneckengetriebe|Tek kademede yüksek oran, düşük verim. Yüksek oranda geri dönmeyebilir ama fren sayılmaz.
Tekillik|Singularity|Singularität|Robotun bir yönde hareket yeteneğini kaybettiği duruş, örneğin kolun dümdüz açılması.
Termik röle|Thermal overload relay|Motorschutzrelais|Motor akımına ayarlanır. 95–96 NC kumandayı keser, 97–98 NO arızayı bildirir.
Termokupl|Thermocouple|Thermoelement|İki farklı metalin birleşiminde sıcaklık farkından gerilim üretir. K ve J tipi yaygın.
Topraklama|Protective earthing|Schutzerdung|Metal gövdenin yeşil-sarı iletkenle toprağa bağlanması.
Triger kayış|Timing belt|Zahnriemen|Dişli kayış. Kaymaz, konum korur.
Ultrasonik sensör|Ultrasonic sensor|Ultraschallsensor|Sesin gidip gelme süresinden mesafe ölçer. Yakınında kör bölge vardır.
Vakum ejektörü|Vacuum ejector|Vakuumejektor|Basınçlı havayla vakum üretir.
Veri bloğu|Data block (DB)|Datenbaustein|PLC’de değişkenlerin tutulduğu bellek alanı.
Yıldız-üçgen|Star-delta|Stern-Dreieck|Yıldızda hat akımı ve kalkış torku üçgendekinin yaklaşık üçte biridir.
Yükselen kenar|Rising edge|Steigende Flanke|Sinyalin 0’dan 1’e geçtiği an.
Zaman rölesi|Timer relay|Zeitrelais|Kontağını ayarlanan süre sonunda değiştirir. TON çekmede, TOF düşmede geciktirir.`.split('\n').map(s=>s.split('|'));
