"""Derleyici: icerik/ -> ../ingilizce/veri/*.json ve ../ingilizce/ses/*.bin
   ses üretimi ayrı çalışır: önce `yap.py liste`, sonra ses.py (scratch), sonra `yap.py paket`"""
import sys,os,re,json,hashlib,collections
K=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[K,K+'/icerik',os.environ['ING']]
from oku import sahneler,doldur;import oyun,sesbilgi
CIK=K+'/../ingilizce';ON=os.environ['ING']+'/onbellek';os.makedirs(ON,exist_ok=True)
SES={'Tom':'am_michael','Maya':'af_bella','James':'bm_george','Emma':'bf_emma','Ryan':'am_fenrir','Kate':'af_kore','Oliver':'bm_fable','Grace':'bf_isabella'}
HIZ={'a1':.9,'a2':.95,'b1':1.,'b2':1.04,'c1':1.07,'c2':1.08,'m1':.92,'m2':.97,'m3':1.,'m4':1.04}
KSES=['af_heart','am_michael','bf_emma','am_puck']
EK={"deckchairs":"dˈɛkʧˌɛɹz","d'you":"djə","that'll":"ðˈæɾᵊl","ryan":"ɹˈIən","harris":"hˈæɹɪs","luke":"lˈuk","would've":"wˈʊdəv","should've":"ʃˈʊdəv","could've":"kˈʊdəv","deniz":"dənˈiz","touché":"tuʃˈA","izmir":"ɪzmˈɪɹ","ankara":"ˈæŋkəɹə","ece":"ˈAʤA","kaya":"kˈIə","plcs":"pˌiˌɛlsˈiz","plc":"pˌiˌɛlsˈi","café":"kæfˈA","rpm":"ˌɑɹpˌiˈɛm","swimmingly":"swˈɪmɪŋli"}
from misaki import en
_G={b:en.G2P(trf=False,british=b,fallback=None) for b in (False,True)}
def fonem(t,brit=False):
    ph,tok=_G[brit](t.replace('’',"'"))
    if '❓' in ph:
        o='';son=''
        for w in tok:
            p=w.phonemes
            if p is None or '❓' in p:
                p=EK.get(w.text.lower())
                if p is None:EKSIK.setdefault(w.text,t);p=''
            o+=p+w.whitespace
        ph=o
    assert '❓' not in ph,(t,ph)
    return ph
IS={};EKSIK={}
def klip(ph,ses,hiz,kb=40,metin=''):
    h=hashlib.sha1(f'{ph}|{ses}|{hiz}|{kb}'.encode()).hexdigest()[:16];IS[h]=[ph,ses,hiz,kb,metin];return h
# ses tanımayla denetlenince anlaşılmayan cümleler: biraz yavaş söylenir
AGIR={'I nearly studied law.':.9,'To top it all off, my boss called.':.93}
def soyle(t,ses,hiz,kb=40):return klip(fonem(t,ses[0]=='b'),ses,round(hiz*AGIR.get(t,1),3),kb,t)
def sozluk():
    D={}
    for p in open(K+'/icerik/sozluk.txt',encoding='utf-8').read().replace('\n','').split('|'):
        a,b=p.split('=',1);D.setdefault(a.strip(),b.strip())
    return D
def deyimler():
    return [p.split('=',1) for p in open(K+'/icerik/deyim.txt',encoding='utf-8').read().replace('\n','').split('|')]
def hikayeler():
    L=[]
    for x in open(K+'/icerik/hikaye.txt',encoding='utf-8'):
        x=x.strip()
        if not x:continue
        if x[:2]=='==':a,b,c,d=[q.strip() for q in x[3:].split('|')];L.append(dict(id=a,duz=b,ad=c,ses=d,satir=[],soru=[]))
        elif x[0]=='?':L[-1]['soru'].append([q.strip() for q in x[1:].split('|')])
        else:L[-1]['satir'].append(x.split(' = '))
    return L
KIS=dict(p.split('=') for p in """uncle's=amcanın, dayının; amcasınınki|aunt's=teyzenin, halanın|brother's=erkek kardeşin|sister's=kız kardeşin|father's=babanın|devil's=şeytanın; play devil's advocate: tartışma olsun diye karşı çıkmak|pressure's=pressure is: basınç ...|o'clock=saat (tam)|i'm=ben ... -im (I am)|i've=I have: -dim, -mişim; sahibim|i'll=I will: -eceğim, -irim|i'd=I would / I had: -erdim; isterim|you're=you are: sen ... -sin|you've=you have: -mişsin; sahipsin|you'll=you will: -eceksin|you'd=you would / had|he's=he is / he has|she's=she is / she has|it's=it is: o ... -dir; it has|it'll=it will: -ecek|it'd=it would|we're=we are: biz ... -iz|we've=we have: -dik; sahibiz|we'll=we will: -eceğiz|we'd=we would / had|they're=they are: onlar ...|they've=they have|they'll=they will|they'd=they would / had|he'll=he will|he'd=he would / had|she'll=she will|she'd=she would / had|that's=that is: bu, o ... -dir|that'll=that will|there's=there is: var|here's=here is: işte|what's=what is: ne|where's=where is: nerede|who's=who is: kim|how's=how is: nasıl|when's=when is: ne zaman|let's=hadi ... -elim (let us)|don't=yapma; -mez (do not)|doesn't=-mez (does not)|didn't=-medi (did not)|isn't=değil (is not)|aren't=değil (are not)|wasn't=değildi (was not)|weren't=değildi (were not)|can't=-emez (cannot)|couldn't=-emedi; -emezdi (could not)|won't=-meyecek (will not)|wouldn't=-mezdi (would not)|shouldn't=-memeli (should not)|haven't=-medi, -memiş (have not)|hasn't=-medi, -memiş (has not)|hadn't=-memişti (had not)|mustn't=-memeli, yasak (must not)|would've=would have: -erdi|should've=should have: -meliydi|could've=could have: -ebilirdi|might've=might have: -miş olabilir|d'you=do you: soru|how'd=how did|everyone's=everyone is / herkesin|everything's=everything is: her şey|someone's=someone is / has|nobody's=nobody is|something's=something is|one's=one is / birinin|today's=bugünün|yesterday's=dünün|tomorrow's=yarının|grandfather's=dedenin|cat's=kedinin|month's=ayın|week's=haftanın|cousin's=kuzenin|mother's=annenin|meeting's=meeting is|venue's=venue is""".split('|'))
def topla():
    """bütün klipleri IS'e yazar, veri iskeletini döndürür"""
    V=dict(sahne=[],oyun={},hikaye=[])
    for no,s in enumerate(sahneler()):
        hz=HIZ[s['id'][:2]];sen='af_heart' if no%2==0 else 'am_puck'
        o=dict(id=s['id'],ad=s['ad'],alt=s['alt'],mekan=s['mekan'],kisi=s['kisi'],durum=s['durum'],hedef=s['hedef'],soru=s['soru'],ipucu=s['ipucu'],gorev=s['gorev'])
        o['satir']=[[k,e,t,soyle(e,sen if k=='Sen' else SES[k],hz)] for k,e,t in s['satir']]
        o['kalip']=[dict(k=p['k'],v=[[doldur(p['k'],v),t,v,soyle(doldur(p['k'],v),KSES[(no+i+j)%4],hz)] for j,(v,t) in enumerate(p['v'])]) for i,p in enumerate(s['kalip'])]
        o['rol']=[dict(kim=r['kim'],en=r['en'],tr=r['tr'],ses=soyle(re.sub(r'\s*\(.*?\)','',r['en']),SES[r['kim']],hz),iyi=[*r['iyi'],soyle(r['iyi'][0],sen,hz)],kotu=r['sec']) for r in s['rol']]
        V['sahne'].append(o)
    for h in hikayeler():
        h['satir']=[[e,t,soyle(e,h['ses'],{'A1':.88,'A2':.93,'B1':.98,'B2':1.02,'C1':1.05,'C2':1.05}.get(h['duz'],.92))] for e,t in h['satir']];V['hikaye'].append(h)
    G=V['oyun'];EGIT=['af_heart','am_michael','bf_emma','bm_george','af_bella','am_fenrir'];SINAV=['af_kore','am_puck']
    G['kulak']=[dict(id=a,ad=b,nasil=c,cift=[[dict(s=w,ses=[soyle(w+'.',v,.95,64) for v in EGIT+SINAV]) for w in p.split()] for p in d.split('|')]) for a,b,c,d in oyun.KULAK]
    G['eriyen']=[dict(tam=t,eri=e,tr=tr,not_=n,yan=[x,y],hizli=klip(ph,KSES[i%4],1.08,48,t),yavas=soyle(t,KSES[i%4],.85)) for i,(t,e,ph,tr,n,x,y) in enumerate(oyun.ERIYEN)]
    G['tuzak']=[[a,b,c,soyle(a+'.','af_heart',.95)] for a,b,c in oyun.TUZAK];G['tanidik']=[[a,b,soyle(a+'.','am_michael',.95)] for a,b in oyun.TANIDIK]
    G['vurgu']=[]
    for w in oyun.VURGU.split('|'):
        h=w.split('>')[-1].split('.');m=[i for i,x in enumerate(h) if x.isupper() and (len(x)>1 or len(h)>1)]
        assert len(m)==1,w;kel=''.join(h).lower();G['vurgu'].append([[x.lower() for x in h],m[0],soyle(kel+'.',KSES[len(G['vurgu'])%4],.95)])
    R=['am_michael','af_bella','bm_george','bf_emma','am_fenrir','af_kore']
    G['refleks']=[[d,e,a,b,c,soyle(e,R[i%6],1.),soyle(a,'af_heart',1.)] for i,(d,e,a,b,c) in enumerate(oyun.REFLEKS)]
    G['seviye']=[]
    for i,x in enumerate(oyun.SEVIYE.split('\n')):
        d,e,*sec=[q.strip() for q in x.split('|')];din=d.endswith('*');G['seviye'].append([d.strip('*'),e,sec,soyle(e,R[i%6],1.) if din else 0])
    TS=['am_fenrir','bm_george','am_michael','bf_emma','af_kore','bm_fable']
    G['telsiz']=[[m,s,[a,b,c,d],soyle(m,TS[i%6],round(.92+i*.005,3),48)] for i,(m,s,a,b,c,d) in enumerate(oyun.TELSIZ)]
    G['devir']=[[m,[q.split('|') for q in f],soyle(m,TS[(i+2)%6],round(.92+i*.02,2),48)] for i,(m,*f) in enumerate(oyun.DEVIR)]
    G['bilmece']=[]
    for i,x in enumerate(open(K+'/icerik/bilmece.txt',encoding='utf-8').read().strip().split('\n')):
        p=[q.strip() for q in x.split(' | ')];assert len(p)==8 and len(p[6].split(', '))==3,x
        G['bilmece'].append([p[0],p[1:4],p[4],p[5],p[6].split(', '),p[7],[soyle(t,R[i%6],.9 if p[0]=='A1' else .97) for t in p[1:4]]])
    return V
ISIM=set('tom maya james emma ryan kate oliver grace deniz kaya ece izmir ankara istanbul lisbon berlin kyoto london harris sam anna max leo daniel green dan luke'.split())
TOK=re.compile(r"[Ww]i-[Ff]i|[A-Za-zÀ-ÿ]+(?:'[a-z]+)?")
def kok(b,l,D):
    if b in D:return b
    if l in D:return l
    return next((x for x in (re.sub('ing$','',b),re.sub('ing$','e',b),re.sub('ied$','y',b),re.sub('ed$','',b),re.sub('d$','',b),re.sub('ies$','y',b),re.sub('s$','',b),re.sub('es$','',b),re.sub('ly$','',b),re.sub('er$','',b),re.sub('est$','',b)) if x in D),None)
def kelimeler(V):
    """geçen bütün sözcük biçimleri -> kök; ilk göründüğü bölüm"""
    import spacy;n=spacy.load('en_core_web_sm');D=sozluk();B={};ILK={};yok=collections.OrderedDict()
    def ekle(t,yer):
        t=t.replace('’',"'");L={w.idx:w.lemma_.lower() for w in n(t)}
        for m in TOK.finditer(t):
            b=m[0].lower()
            if b in ISIM or b.split("'")[0] in ISIM or m[0].isupper() and len(b)==1 and b not in 'ai' or b in('t','s','z','d','c','k','y','e','n'):continue
            if "'" in b:
                if b not in KIS:yok.setdefault(b,t);continue
                k=''
            else:
                k=kok(b,L.get(m.start(),b),D)
                if k is None:yok.setdefault(b,t);continue
            B.setdefault(b,k);ILK.setdefault(b,yer)
    for s in V['sahne']:
        for x in s['satir']:ekle(x[1],s['id'])
        for p in s['kalip']:
            for v in p['v']:ekle(v[0],s['id'])
        for r in s['rol']:ekle(r['en'],s['id']);ekle(r['iyi'][0],s['id'])
    for h in V['hikaye']:
        for x in h['satir']:ekle(x[0],h['id'])
    G=V['oyun']
    for t in [x['tam'] for x in G['eriyen']]+[y for x in G['refleks'] for y in x[1:3]]+[x[0] for k in('telsiz','devir','tuzak','tanidik') for x in G[k]]+[''.join(x[0]) for x in G['vurgu']]+[t for x in G['bilmece'] for t in (*x[1],x[3],*x[4])]:ekle(t,'oyun')
    return B,ILK,yok,D
if __name__=='__main__':
    V=topla();print('OKUNUŞU YOK',EKSIK) if EKSIK else 0;B,ILK,yok,D=kelimeler(V)
    if yok:print('SÖZLÜKTE YOK',len(yok));print('\n'.join(f'{a}: {b}' for a,b in yok.items()))
    HAR={'tv':'tˌivˈi','atm':'ˌAtˌiˈɛm','ai':'ˌAˈI','wi-fi':'wˈIfˌI','a':'ə','the':'ðə','i':'I','read':'ɹˈid','live':'lˈɪv','close':'klˈOz','use':'jˈuz','minute':'mˈɪnət','lead':'lˈid','tear':'tˈɛɹ','wind':'wˈɪnd','excuse':'ɪkskjˈuz','present':'pɹˈɛzᵊnt','project':'pɹˈɑʤˌɛkt','record':'ɹˈɛkəɹd','object':'ˈɑbʤɛkt','to':'tˈu','for':'fˈɔɹ','of':'ˈʌv','and':'ˈænd','can':'kˈæn','at':'ˈæt','from':'fɹˈʌm','have':'hˈæv','was':'wˈʌz','them':'ðˈɛm','you':'jˈu','your':'jˈʊɹ','as':'ˈæz','but':'bˈʌt','than':'ðˈæn','that':'ðˈæt','or':'ˈɔɹ','some':'sˈʌm','are':'ˈɑɹ','do':'dˈu','does':'dˈʌz','had':'hˈæd','has':'hˈæz','he':'hˈi','him':'hˈɪm','her':'hˈɜɹ','his':'hˈɪz','us':'ˈʌs','my':'mˈI','an':'ˈæn','am':'ˈæm','be':'bˈi','been':'bˈɪn','is':'ˈɪz','it':'ˈɪt','if':'ˈɪf','in':'ˈɪn','on':'ˈɑn','so':'sˈO','she':'ʃˈi','we':'wˈi','they':'ðˈA','would':'wˈʊd','could':'kˈʊd','should':'ʃˈʊd','must':'mˈʌst','will':'wˈɪl','me':'mˈi','no':'nˈO','not':'nˈɑt','by':'bˈI','into':'ˈɪntu','with':'wˈɪð','there':'ðˈɛɹ','just':'ʤˈʌst','their':'ðˈɛɹ','our':'ˈWəɹ','its':'ˈɪts','did':'dˈɪd','up':'ˈʌp','what':'wˈʌt','how':'hˈW','who':'hˈu','when':'wˈɛn','where':'wˈɛɹ','why':'wˈI','which':'wˈɪʧ'}
    F={k:HAR.get(k) or fonem(k) for k in ILK}
    KEL={k:[F[k],klip(F[k]+'.','af_heart',.95,40,k)] for k in ILK}
    # sözlükteki tek okunuş bu kalıplarda yanlış: (kalıp, sözcük, ses)
    OZ=[('used to','used','jˈust'),('close to','close','klˈOs'),('this close','close','klˈOs'),('close friend','close','klˈOs'),('no excuse','excuse','ɪkskjˈus'),('energy use','use','jˈus'),('i read your proposal','read','ɹˈɛd')]
    V['oz']=[[a,b,f,klip(f+'.','af_heart',.95,40,b)] for a,b,f in OZ]
    V['sozluk']=dict(B=B,ILK=ILK,D={k:D[k] for k in set(B.values()) if k},KIS={k:KIS[k] for k in B if not B[k]},KEL=KEL,deyim=deyimler())
    T=' \n '.join([x[1] for s in V['sahne'] for x in s['satir']]+[v[0] for s in V['sahne'] for p in s['kalip'] for v in p['v']]+[q for s in V['sahne'] for r in s['rol'] for q in (r['en'],r['iyi'][0])]+[x[0] for h in V['hikaye'] for x in h['satir']]).lower().replace('’',"'")
    print('metinde geçmeyen deyim:',[d for d,_ in deyimler() if d not in T])
    json.dump(V,open(ON+'/iskelet.json','w'),ensure_ascii=False);json.dump(IS,open(ON+'/isler.json','w'),ensure_ascii=False)
    print(len(IS),'klip',len(ILK),'sözcük; üretilmemiş',sum(1 for h in IS if not os.path.exists(f'{ON}/{h}.mp3')))
    print(len(set(B.values())),'kök')
