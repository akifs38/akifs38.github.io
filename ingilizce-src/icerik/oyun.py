# Oyunların elle yazılmış verisi
# Kulak: Türkçede olmayan ya da birbirine karışan ses çiftleri. (kimlik, ad, nasıl çıkarılır, çiftler)
KULAK=[
('ii','ship / sheep','Birincisi kısa ve gevşek: ağız "ı" ile "i" arasında. İkincisi uzun ve gergin: gülümser gibi dudakları ger. Fark yalnızca süre değil, ağzın gerginliği.',
 'ship sheep|live leave|fill feel|sit seat|bit beat|hit heat|chip cheap|slip sleep|rich reach|pitch peach'),
('ae','bad / bed','Birincisinde çeneni iyice aç, "a" ile "e" arası bir ses çıkar. İkincisi bildiğin "e".',
 'bad bed|man men|sat set|had head|sad said|pan pen|bag beg|land lend|gas guess|dad dead'),
('au','cat / cut','Birincisinde ağız geniş ve açık. İkincisi kısa, ağzın gevşek: "a"yı yutar gibi.',
 'cat cut|cap cup|bag bug|match much|ran run|hat hut|fan fun|track truck|lack luck|bad bud'),
('wv','west / vest','West: dudaklarını öpücük verir gibi yuvarla, dişin dudağa değmesin. Vest: üst dişler alt dudağa değsin.',
 'west vest|wine vine|wet vet|while vile|worse verse|went vent|wheel veal|whale veil'),
('tht','three / tree','Three: dilinin ucunu dişlerinin arasına koy, hava üfle. Tree: bildiğin "t".',
 'three tree|thin tin|thank tank|thought taught|path pat|both boat|bath bat|math mat|thick tick|theme team'),
('ths','think / sink','Think: dil dişlerin arasında. Sink: dil dişlerin arkasında, bildiğin "s".',
 'think sink|thick sick|mouth mouse|path pass|worth worse|thumb some|faith face|thing sing'),
('dhd','they / day','They: dil dişlerin arasında ve sesin titreşiyor. Day: bildiğin "d".',
 'they day|then den|those doze|there dare|though dough|breathe breed|than Dan|worthy wordy'),
('ng','thing / thin','Thing: ses genizden biter, sonunda "g" patlatma. Thin: dil ucu damağa değer.',
 'thing thin|wing win|sing sin|rang ran|bang ban|sung sun|fang fan|king kin'),
('uu','full / fool','Full kısa ve gevşek. Fool uzun, dudaklar öne büzülü.',
 'full fool|pull pool|look Luke|could cooed|should shooed|stood stewed|soot suit'),
('son','back / bag','Türkçede sözcük sonunda b, d, g sertleşir; İngilizcede sertleşmez. Bag derken önündeki sesli uzar: baaag.',
 'back bag|seat seed|cap cab|bet bed|rice rise|price prize|leaf leave|safe save|cart card|pick pig'),
('er','work / walk','Work: "ö" gibi başla, dili geri çek. Walk: "o" gibi, l okunmaz.',
 'work walk|word ward|bird board|shirt short|first forced|burn born|worm warm|were wore|firm form|turn torn'),
('ty','thirteen / thirty','-teen sonda vurgulu ve uzun: thirTEEN. -ty başta vurgulu ve kısa: THIRty. Telefonda para kaybettiren fark bu.',
 'thirteen thirty|fourteen forty|fifteen fifty|sixteen sixty|seventeen seventy|eighteen eighty|nineteen ninety'),
]
# Eriyen sesler: (tam yazılış, kulağa gelen, ses dizisi, Türkçesi, açıklama, çeldirici, çeldirici)
ERIYEN=[
("What do you want to do?","Whaddaya wanna do?","wˌʌɾəjə wˈɑnə dˈu?","Ne yapmak istersin?","what do you → whaddaya, want to → wanna","What did you want to do?","What do you need to do?"),
("I'm going to call you.","I'm gonna call ya.","ˌIm ɡənə kˈɔl jə.","Seni arayacağım.","going to → gonna. Yer bildiren going to (going to school) erimez.","I'm not going to call you.","I'm glad to call you."),
("Did you eat yet?","Didja eat yet?","dˌɪʤə ˈit jˈɛt?","Yemek yedin mi?","did you → didja: d ile y birleşip c olur.","Do you eat yet?","Did he eat yet?"),
("Could you help me?","Cudja help me?","kˌʊʤə hˈɛlp mi?","Bana yardım eder misin?","could you → cudja","Can you help me?","Could he help me?"),
("Don't you like it?","Doncha like it?","dˈOnʧə lˈIk ɪt?","Beğenmedin mi?","don't you → doncha: t ile y birleşip ç olur.","Do you like it?","Did you like it?"),
("I've got to go.","I've gotta go.","ˌIv ɡˈɑɾə ɡˈO.","Gitmem lazım.","got to → gotta","I got a dog.","I'd like to go."),
("Let me see.","Lemme see.","lˈɛmi sˈi.","Bir bakayım.","let me → lemme","Tell me, see?","Let him see."),
("Give me a minute.","Gimme a minute.","ɡˈɪmi ɐ mˈɪnət.","Bana bir dakika ver.","give me → gimme","Give him a minute.","Get me a minute."),
("I don't know.","I dunno.","ˌI dənˈO.","Bilmiyorum.","don't know → dunno","I didn't know.","I know."),
("I'm kind of tired.","I'm kinda tired.","ˌIm kˈIndə tˈIəɹd.","Biraz yorgunum.","kind of → kinda: of'un v sesi yutulur.","I'm kind and tired.","I'm not tired."),
("A lot of people came.","A lotta people came.","ɐ lˈɑɾə pˈipᵊl kˈAm.","Çok kişi geldi.","a lot of → a lotta","A lot of people can.","Not a lot of people came."),
("We're out of time.","We're outta time.","wɪɹ ˈWɾə tˈIm.","Vaktimiz bitti.","out of → outta","We're on time.","We're out at nine."),
("I should have called.","I shoulda called.","ˌI ʃˈʊɾə kˈɔld.","Aramalıydım.","should have → shoulda. Yazarken hep should have.","I should call.","I shouldn't have called."),
("What are you doing?","Whatcha doing?","wˌʌʧə dˈuɪn?","Ne yapıyorsun?","what are you → whatcha","What did you do?","What were you doing?"),
("Is he coming?","Izzy coming?","ˌɪzi kˈʌmɪŋ?","O geliyor mu?","Cümle ortasındaki he, h'sini kaybeder.","Is it coming?","Is she coming?"),
("Tell him I called.","Tell'im I called.","tˈɛl ɪm ˌI kˈɔld.","Aradığımı ona söyle.","him → 'im","Tell them I called.","Tell me who called."),
("Get them out of here.","Get'em outta here.","ɡˈɛɾəm ˈWɾə hˈɪɹ.","Onları buradan çıkar.","them → 'em, out of → outta","Get him out of here.","Get out of here."),
("Do you want a cup of tea?","Jawanna cuppa tea?","ʤə wˈɑnə kˈʌpə tˈi?","Bir fincan çay ister misin?","want a da want to gibi wanna olur; ardından isim geliyorsa want a.","Do you want two cups of tea?","Did you want coffee or tea?"),
("Do you want to come?","D'ya wanna come?","ʤə wˈɑnə kˈʌm?","Gelmek ister misin?","do you → d'ya","Did you want him to come?","Do you know when to come?"),
("Would you like some?","Wudja like some?","wˌʊʤə lˈIk səm?","Biraz ister misin?","would you → wudja","What do you like?","Do you like some?"),
("Can I get it?","Kəna geddit?","kən ˌI ɡˈɛɾɪt?","Onu alabilir miyim?","İki sesli arasında t, Türkçedeki r'ye benzeyen kısa bir d olur.","Can't I get it?","Can he get it?"),
("Pick it up.","Pickidup.","pˈɪkɪɾˈʌp.","Onu yerden al.","Sözcükler zincirlenir: pi-ki-dap.","Pick a cup.","Pack it up."),
("Turn it off.","Turnidoff.","tˈɜɹnɪɾˈɔf.","Onu kapat.","Zincir: tör-ni-dof.","Turn it up.","Turn it on."),
("Not at all.","Nodadall.","nˌɑɾəɾˈɔl.","Hiç önemli değil.","Üç sözcük tek nefeste.","Not that tall.","Not at home."),
("Check it out.","Checkidout.","ʧˈɛkɪɾˈWt.","Şuna bir bak.","Zincir: çe-ki-daut.","Check it now.","Chuck it out."),
("Where did you go?","Where'dja go?","wˈɛɹʤə ɡˈO?","Nereye gittin?","did you → 'dja","Where do you go?","Where did he go?"),
("How did he do it?","How'dee do it?","hˈWdi dˈuɪt?","Bunu nasıl yaptı?","did he → 'dee","How do you do it?","How does he do it?"),
("I would have told you.","I would'a told ya.","ˌI wˈʊdə tˈOld jə.","Sana söylerdim.","would have → woulda","I will have told you.","I would tell you."),
("I'm trying to help.","I'm tryna help.","ˌIm tɹˈInə hˈɛlp.","Yardım etmeye çalışıyorum.","trying to → tryna","I'm trained to help.","I tried to help."),
("She called last night.","She called las night.","ʃi kˈɔld lˈæs nˈIt.","Dün gece aradı.","Üç ünsüz yan yana gelince ortadaki t düşer.","She calls at night.","She called at nine."),
("I'll see you next week.","I'll see ya neks week.","ˌIl sˈi jə nˈɛks wˈik.","Haftaya görüşürüz.","next week → neks week","I'll see you this week.","I saw you next week."),
("It's got to be here.","It's gotta be here.","ɪts ɡˈɑɾə bi hˈɪɹ.","Burada olmalı.","got to → gotta: güçlü tahmin.","It's going to be here.","It's not here."),
]
# Tanıdık mı, tuzak mı? (İngilizce, Türkçede benzeyen, asıl anlam) tuzaklar
TUZAK=[('actual','aktüel','gerçek, asıl'),('eventually','eventüel','sonunda'),('sympathetic','sempatik','anlayışlı, halden anlayan'),('apartment','apartman','daire'),('fabric','fabrika','kumaş'),('personal','personel','kişisel'),('pension','pansiyon','emekli maaşı'),('recipe','reçete','yemek tarifi'),('physician','fizikçi','doktor'),('patron','patron','müşteri, destekçi'),('moral','moral (keyif)','ahlaki; ders'),('stage','staj','sahne; aşama'),('collar','kolye','yaka'),('smoking','smokin','sigara içme'),('ordinary','ordinaryüs','sıradan'),('prospect','prospektüs','olasılık'),('pathetic','patetik','acınası'),('marmalade','marmelat','portakal reçeli')]
TANIDIK=[('radio','radyo'),('taxi','taksi'),('hotel','otel'),('police','polis'),('problem','problem'),('system','sistem'),('motor','motor'),('sensor','sensör'),('robot','robot'),('energy','enerji'),('technology','teknoloji'),('project','proje'),('report','rapor'),('doctor','doktor'),('museum','müze'),('music','müzik'),('chocolate','çikolata'),('passport','pasaport'),('restaurant','restoran'),('station','istasyon'),('signal','sinyal'),('generator','jeneratör'),('compressor','kompresör'),('automatic','otomatik'),('electronic','elektronik'),('telephone','telefon'),('photograph','fotoğraf'),('university','üniversite'),('economy','ekonomi'),('politics','politika'),('yogurt','yoğurt'),('garage','garaj'),('vitamin','vitamin'),('orchestra','orkestra'),('theater','tiyatro'),('film','film')]
# Vurgu: heceler nokta ile, vurgulu hece büyük
VURGU='en.gi.NEER|ho.TEL|PHO.to|pho.TO.gra.pher|TEL.e.phone|im.POR.tant|a.PART.ment|RES.taurant|MA.chine>ma.CHINE|a.GO|to.DAY|TEA.cher|HOS.pi.tal|com.PU.ter|PRES.sure|TEM.pera.ture|VOL.tage|main.te.nance>MAIN.te.nance|e.LEC.tri.cal|me.CHAN.i.cal|au.to.MA.tion|au.to.MAT.ic|pro.DUC.tion|SCHED.ule|EN.er.gy|ho.RI.zon|de.VEL.op|de.LIV.er.y|e.MER.gen.cy|SEN.sor|CA.ble|e.QUIP.ment|com.PRES.sor|con.VEY.or|di.REC.tor|un.der.STAND|re.MEM.ber|to.MOR.row|YES.ter.day|SAT.ur.day|DIF.fi.cult|FA.vor.ite|FAM.i.ly|re.SPON.si.ble|re.spon.si.BIL.i.ty|pre.sen.TA.tion|in.for.MA.tion|ed.u.CA.tion|u.ni.VER.si.ty|in.TER.pret|sug.GEST|JA.nu.ar.y|ex.PE.ri.ence|ne.ces.sar.y>NEC.es.sar.y|PER.cent>per.CENT|re.PAIR|re.PORT|con.TROL|SYS.tem|PROB.lem'
# Refleks: (düzey, duyulan, doğal cevap, olmaz, olmaz)
REFLEKS=[
('A1',"How are you?","Good, thanks. You?","I'm Deniz.","You're welcome."),
('A1',"Thank you!","You're welcome.","Yes, please.","Nice to meet you."),
('A1',"See you tomorrow!","See you!","I see you.","Good morning."),
('A1',"Would you like some tea?","Yes, please.","Yes, I am.","I like."),
('A1',"Sorry I'm late.","No problem.","You're welcome.","Yes, sorry."),
('A1',"Where are you from?","I'm from Turkey.","I'm fine.","I'm here."),
('A1',"What time is it?","It's half past three.","It's Monday.","I have time."),
('A1',"Happy birthday!","Thank you!","You too!","I'm happy."),
('A1',"Is this your bag?","No, it isn't.","No, I'm not.","No, I don't."),
('A1',"Have a nice day!","You too!","Yes, I have.","It's Friday."),
('A2',"How was your trip?","It was amazing.","It's by plane.","I trip."),
('A2',"I got the job!","Congratulations!","I'm sorry to hear that.","Good luck!"),
('A2',"I have an exam tomorrow.","Good luck!","Congratulations!","Get well soon."),
('A2',"I'm not feeling well.","Oh no. Get some rest.","That's great!","Me too, thanks."),
('A2',"Can I borrow your pen?","Sure, here you go.","No, I can't.","Yes, borrow."),
('A2',"Do you mind if I sit here?","Not at all.","Yes, sit.","I don't have mind."),
('A2',"What's taking so long?","Sorry, I'm almost done.","It's two meters.","I take it."),
('A2',"How long have you lived here?","For two years.","Since two years.","Two years ago."),
('A2',"You look tired.","I didn't sleep well.","Yes, I look.","You look too."),
('A2',"Could you turn it down a bit?","Sure, sorry about that.","I didn't turn.","It's down."),
('B1',"I can't find my keys anywhere.","Have you checked your coat?","I found you.","They're lost, yes."),
('B1',"What do you say we order pizza?","Sounds good to me.","I say pizza.","We ordered, yes."),
('B1',"I'm thinking of quitting my job.","Really? What happened?","Good job!","I think too."),
('B1',"You should've seen his face!","I wish I had!","I should.","Yes, I've seen it tomorrow."),
('B1',"Any luck with the apartment?","Not yet, still looking.","Good luck!","It's lucky."),
('B1',"I owe you one.","Don't mention it.","One what?","You owe two."),
('B1',"Do you want me to pick you up?","That would be great.","I'm heavy.","Yes, pick it."),
('B1',"It's freezing in here.","I'll close the window.","It's a freezer.","Yes, I'm cold blood."),
('B2',"I hate to ask, but could you cover for me?","Of course. When?","I hate it too.","Cover what?"),
('B2',"No offense, but that's a bad idea.","None taken. What would you do?","Thank you.","Offense is good."),
('B2',"Long time no see!","I know! It's been ages.","I see you now.","No, I saw."),
('B2',"I'm swamped this week.","Let me know if I can help.","Where's the swamp?","Take a shower."),
('B2',"That's easier said than done.","True, but let's try.","I said it.","It's done, yes."),
('B2',"You must be exhausted.","I am. It's been a long day.","I must.","No, you must."),
('C1',"I'm on the fence about the offer.","What's holding you back?","Get down!","Which fence?"),
('C1',"Let's not get ahead of ourselves.","Fair. One step at a time.","I'm behind you.","Yes, let's run."),
('C1',"He's a tough act to follow.","He is, but I'll do it my way.","I'll follow him.","He acts well."),
('C1',"I'll play devil's advocate for a second.","Go ahead, I'm listening.","That's evil.","I don't play."),
('C2',"I wouldn't say no to a coffee.","Coming right up.","So you don't want one.","I didn't say no."),
('C2',"With friends like that, who needs enemies?","Ouch. What did he do?","I need friends.","Nobody needs."),
]
# Seviye testi: düzey | cümle (___ boşluk) | doğru | yanlış | yanlış | yanlış ;  *: dinleyerek (cümle okunur, anlamı sorulur)
SEVIYE='''A1|Where ___ you from?|are|is|do|be
A1|I ___ a coffee, please.|'d like|like to|want to|am
A1|She ___ in a hospital.|works|work|working|is work
A1|There ___ two chairs in the room.|are|is|have|has
A1*|Can you say that again, please?|Tekrar söyler misin?|Bana yardım eder misin?|Yine gelir misin?|Adını söyler misin?
A1*|The bus stop is next to the bank.|Durak bankanın yanında.|Durak bankanın arkasında.|Banka otobüsün içinde.|Sonraki durak banka.
A1|We meet ___ Monday ___ seven.|on / at|in / at|at / on|on / in
A1*|How much is this one?|Bu ne kadar?|Bu kaç tane?|Bu ne kadar uzun?|Bu hangisi?
A2|What ___ you do last night?|did|do|were|have
A2|This bag is ___ than that one.|cheaper|more cheap|cheap|cheapest
A2|Don't worry, I ___ there by eight tomorrow.|'ll be|was|been|be
A2*|I haven't had lunch yet.|Daha yemek yemedim.|Öğle yemeğini yedim.|Öğle yemeği yemem.|Yemeği beğenmedim.
A2|You ___ bring food, but you can if you want.|don't have to|mustn't|can't|haven't
A2*|The shower doesn't work. Could you send someone?|Duş bozuk, birini gönderir misiniz?|Duşa giriyorum, sonra gelin.|Duş çalışıyor, teşekkürler.|Birisi duşta, bekler misiniz?
A2|I've never ___ to London.|been|went|gone there|be
A2*|We're running late because of traffic.|Trafik yüzünden gecikiyoruz.|Trafikte koşuyoruz.|Trafik geç başladı.|Trafik bitti, geliyoruz.
B1|If I ___ you, I'd wait.|were|am|be|would be
B1|I ___ here since 2020.|'ve worked|work|am working|worked
B1|I was cooking when the lights ___ out.|went|were going|go|have gone
B1*|You shouldn't have to put up with that noise.|O gürültüye katlanmak zorunda kalmamalısın.|O gürültüyü sen çıkarmamalısın.|O gürültüyü artırmamalısın.|O gürültüyü duymamış olmalısın.
B1|She told me ___ worry.|not to|don't|to not to|no
B1|My phone ___ repaired at the moment.|is being|being|has|was being
B1*|I ended up walking home.|Sonunda eve yürüdüm.|Yürüyüşü evde bitirdim.|Eve yürümekten vazgeçtim.|Yürüyüş bitti, evdeyim.
B1|I'm looking forward to ___ you.|seeing|see|have seen|saw
B2|I wish I ___ more time yesterday.|'d had|have|had have|would have
B2|By the time we arrived, the film ___.|had started|started|has started|was start
B2*|He's bound to find out sooner or later.|Er ya da geç mutlaka öğrenecek.|Er ya da geç bağlanacak.|Belki bir gün öğrenir.|Öğrenmesi artık imkânsız.
B2|I'm not used to ___ up this early.|getting|get|got|have got
B2|She asked me where ___.|I had been|had I been|have I been|was I
B2*|You could have at least let me know.|Bari bana haber verseydin.|En azından beni tanıyabilirdin.|Bana en az bir kere izin verdin.|Haber verdiğin için sağ ol.
B2|___ the rain, the match went ahead.|Despite|Although|However|Because
B2|The meeting has been put ___ until Friday.|off|out|down|over
C1|Not only ___ late, but he also forgot the tickets.|was he|he was|he is|did he
C1*|I take it you're not entirely convinced.|Anlaşılan tam ikna olmadın.|İkna ettiğin için kabul ediyorum.|Seni tamamen ikna edeceğim.|İkna olmanı istemiyorum.
C1|It's not so much the price ___ the quality.|as|than|but|like
C1|He's proposing that the plan ___ postponed.|be|is|will|has
C1*|That's easier said than done.|Söylemesi kolay, yapması zor.|Daha kolay anlatılabilirdi.|Dedim ve yaptım.|Söylendiği kadar kolay.
C1|You'd better ___ it in writing.|get|to get|getting|got
C1|She has a tendency to ___ to conclusions.|jump|run|arrive|fall
C1*|He didn't exactly jump at the chance.|Fırsata pek hevesli görünmedi.|Fırsatı görünce havaya sıçradı.|Fırsatı tam zamanında yakaladı.|Fırsat ona hiç verilmedi.
C2|___ I known, I'd have acted differently.|Had|If|Would|Should have
C2|His argument doesn't ___ water.|hold|carry|keep|take
C2*|I wouldn't put it past him.|Ondan beklenir, yapar mı yapar.|Onun geçmişini karıştırmam.|Ona geçmişi hatırlatmam.|Bunu ona asla vermem.
C2|The less ___ about it, the better.|said|say|saying|been said
C2|It ___ on one crucial assumption.|hinges|consists|bases|contains
C2*|She has a way of making herself scarce when there's work to do.|İş çıkınca ortadan kaybolur.|İş olunca herkesi korkutur.|İşi kendi yöntemiyle yapar.|İş azalınca kendini gösterir.
C2|He's nothing if not ___.|persistent|persist|persistence|persisting
C2|So ___ was the damage that they rebuilt it.|extensive|extensively|extent|extending'''
# Telsiz: (mesaj, soru, doğru, yanlış, yanlış, yanlış) düzey sırasıyla
TELSIZ=[
("Pump one is running.","Hangi pompa çalışıyor?","1","7","9","2"),
("Close valve three.","Ne yapacaksın?","3 numaralı vanayı kapat","3 numaralı vanayı aç","3 numaralı pompayı durdur","13 numaralı vanayı kapat"),
("Pressure is four point two bar.","Basınç kaç bar?","4,2","42","4,02","2,4"),
("Stop the conveyor. Stop the conveyor now.","Komut ne?","Konveyörü durdur","Konveyörü başlat","Konveyörü yavaşlat","Konveyörü temizle"),
("Motor temperature is ninety degrees.","Sıcaklık kaç derece?","90","19","9","99"),
("Tank two is at fifteen percent.","İkinci tankın seviyesi?","%15","%50","%5","%55"),
("Tank four is at seventy percent.","Dördüncü tankın seviyesi?","%70","%17","%7","%75"),
("Open valve twelve slowly.","Ne yapacaksın?","12 numaralı vanayı yavaşça aç","12 numaralı vanayı yavaşça kapat","20 numaralı vanayı yavaşça aç","12 numaralı vanayı hızlıca aç"),
("Reduce the speed to thirteen hundred RPM.","Yeni devir kaç?","1300","3000","30000","1330"),
("Reduce the pressure by two bar.","Basınç 6 bar. Kaça inecek?","4","2","8","6"),
("Reduce the pressure to two bar.","Basınç 6 bar. Kaça inecek?","2","4","8","6"),
("Do not open the panel. I repeat, do not open the panel.","Komut ne?","Panoyu açma","Panoyu aç","Panoyu kapat","Panoyu kontrol et"),
("The flow rate is eighteen liters per minute.","Debi kaç L/dk?","18","80","8","88"),
("Line two is down. Line three is still running.","Hangi hat durmuş?","2","3","İkisi de","Hiçbiri"),
("Start pump B first, then open valve A.","Önce ne yapılacak?","B pompasını başlat","A vanasını aç","A pompasını başlat","B vanasını aç"),
("Before you start pump two, make sure valve five is open.","Önce ne yapılacak?","5 numaralı vananın açık olduğuna bak","2 numaralı pompayı başlat","5 numaralı vanayı kapat","2 numaralı vanayı aç"),
("The voltage is three hundred and eighty-five volts.","Gerilim kaç volt?","385","358","380","350"),
("Hold the pressure at zero point six bar for ten minutes.","Basınç ve süre?","0,6 bar, 10 dakika","6 bar, 10 dakika","0,6 bar, 2 dakika","0,6 bar, 10 saat"),
("Someone is working on motor six. Keep it locked out.","6 numaralı motor?","Kilitli kalacak","Çalıştırılacak","Değiştirilecek","Hızlandırılacak"),
("We're losing about thirty liters an hour. I think there's a leak near filter two.","Kaçak nerede?","2 numaralı filtrenin yanında","30 numaralı filtrede","2 numaralı tankta","Filtrenin içinde"),
("The technician will be there at quarter to four, not quarter past.","Teknisyen kaçta gelecek?","15.45","16.15","16.45","15.15"),
("Replace the fuse with a sixteen amp one, not a sixty.","Hangi sigorta?","16 A","60 A","6 A","66 A"),
("Unless the temperature drops below seventy, don't restart the oven.","Fırın ne zaman başlatılabilir?","70'in altına inince","70'in üstüne çıkınca","Hemen","17'nin altına inince"),
("The alarm cleared by itself, but keep an eye on it until the end of the shift.","Ne yapacaksın?","Vardiya sonuna kadar gözle","Alarmı sıfırla","Vardiyayı bitir","Hattı durdur"),
("Tolerance is plus or minus zero point zero five, not zero point five.","Tolerans kaç?","±0,05","±0,5","±0,005","±5"),
("If the level falls under twenty percent, switch to the standby pump.","Yedek pompaya ne zaman geçilir?","Seviye %20'nin altına inince","Seviye %20'yi geçince","Seviye %12'ye inince","Pompa arızalanınca"),
("We've had two trips since midnight, both on the same breaker.","Gece yarısından beri kaç kez atmış?","2","12","1","20"),
("Swap the red and blue wires, then measure again.","Ne yapacaksın?","Kırmızı ve mavinin yerini değiştir","Kırmızıyı mavi ile uzat","Kırmızıyı kes","Maviyi ölç"),
("It's not the sensor that's faulty, it's the cable.","Arızalı olan ne?","Kablo","Sensör","İkisi de","Hiçbiri"),
("Had you waited two more minutes, it would've cooled down on its own.","Ne demek istiyor?","İki dakika beklesen kendisi soğurdu","İki dakika bekledin, soğudu","İki dakika sonra soğutacak","Soğuması iki saat sürer"),
]
# Vardiya devri: (düzey, konuşma, [makine, ne oldu, ne yapıldı, sıradaki iş] her biri doğru|yanlış|yanlış)
DEVIR=[
("Hi, quick handover. The packing machine stopped at three o'clock. The belt was loose. I tightened it, and it's running now. Please check it again in one hour.",
 "Paketleme makinesi|Dolum makinesi|Forklift","Kayış gevşemiş|Motor yanmış|Sensör kirlenmiş","Kayışı sıktım|Kayışı değiştirdim|Makineyi kapattım","Bir saat sonra kontrol et|Hemen durdur|Kayış sipariş et"),
("Morning. We had a small leak on pump two last night. I put a bucket under it and closed the valve. It's not fixed yet. Someone from maintenance is coming at eight.",
 "2 numaralı pompa|2 numaralı kompresör|8 numaralı pompa","Kaçak var|Ses yapıyor|Hiç çalışmıyor","Vanayı kapattım|Pompayı değiştirdim|Suyu boşalttım","Sekizde bakım gelecek|Sekizde pompayı aç|Kovayı kaldır"),
("Line one is fine. The problem is the robot on line two. It lost its position twice. I restarted it and wrote down the error code. If it happens again, call Emma.",
 "İkinci hattaki robot|Birinci hattaki robot|İkinci hattaki kamera","Konumunu iki kez kaybetti|Bir kez düştü|Programı silindi","Yeniden başlattım, hatayı yazdım|Yeni program yükledim|Emma'yı aradım","Tekrar olursa Emma'yı ara|Robotu kapalı tut|Hata kodunu sil"),
("The oven is running, but the temperature keeps dropping by about ten degrees every hour. I've checked the door seal, and it's fine. We think it's one of the heaters. Don't open the door more than you have to.",
 "Fırın|Soğutucu|Kazan","Sıcaklık saatte on derece düşüyor|Sıcaklık on dereceye indi|Sıcaklık çok yükseliyor","Kapı contasına baktım, sağlam|Isıtıcıyı değiştirdim|Kapıyı tamir ettim","Kapıyı gereksiz açma|Kapıyı açık bırak|Fırını kapat"),
("Heads up about the compressor. The filter is almost blocked, so the pressure's a bit low. I couldn't change it because we're out of spares. New ones arrive tomorrow morning. Until then, keep the pressure under six bar.",
 "Kompresör|Pompa|Vinç","Filtre tıkanmak üzere|Filtre kaybolmuş|Basınç çok yüksek","Yedek olmadığı için değiştiremedim|Filtreyi temizledim|Filtreyi söktüm","Basıncı 6 barın altında tut|Basıncı 6 barın üstüne çıkar|Yarın kompresörü değiştir"),
("We changed the sensor on tank four, but the reading still jumps around. It turned out the cable runs next to the big motor. I've ordered a shielded one. In the meantime, don't trust the level on the screen. Check it by eye every two hours.",
 "4 numaralı tank|Büyük motor|2 numaralı tank","Seviye değeri zıplıyor|Tank taşıyor|Sensör sökülmüş","Ekranlı kablo sipariş ettim|Motoru taşıdım|Tankı boşalttım","İki saatte bir gözle bak|Ekrana güven|Sensörü yine değiştir"),
("Good news first: the filling line hit its target for the first time this month. The bad news is that we got there by skipping the lunchtime cleaning. So before you speed it up again, flush the nozzles. Otherwise, you'll have blockages by midnight.",
 "Dolum hattı|Paketleme hattı|Yemekhane","Öğle temizliği atlandı|Hedef tutmadı|Hat gece yarısı durdu","Hedefi tuttuk|Memeleri değiştirdik|Hattı yavaşlattık","Hızlandırmadan önce memeleri yıka|Hemen hızlandır|Gece yarısını bekle"),
("The drive on conveyor three tripped again, the third time this week. I'm fairly sure it's not the motor, because the current looks normal. My guess is the cooling fan. I've left the cabinet door open as a temporary fix, which isn't ideal, so keep people away from it and get the fan replaced first thing.",
 "3 numaralı konveyörün sürücüsü|3 numaralı pompanın motoru|Kabin fanının kapısı","Bu hafta üçüncü kez attı|Üç gündür kapalı|Akımı çok yüksek","Geçici olarak pano kapısını açık bıraktım|Fanı değiştirdim|Motoru söktüm","Önce fanı değiştirt, kimseyi yaklaştırma|Motoru değiştir|Kapıyı kapatıp hızlandır"),
]
