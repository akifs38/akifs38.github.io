"""onbellek/iskelet.json + mp3 klipler -> ../ingilizce/veri/*.json, ../ingilizce/ses/*.bin
   Eksik klip varsa durur; --eksik ile eksikler boş geçilir (geliştirme için)"""
import os,json,sys,shutil
import sesbilgi
K=os.path.dirname(os.path.abspath(__file__));ON=os.environ['ING']+'/onbellek';C=K+'/../ingilizce';EK='--eksik' in sys.argv
V=json.load(open(ON+'/iskelet.json'));eksik=0
for d in('veri','ses'):
    shutil.rmtree(f'{C}/{d}',ignore_errors=True);os.makedirs(f'{C}/{d}')
class Paket:
    def __init__(s,ad):s.ad=ad;s.b=bytearray();s.o=[0];s.h={}
    def __call__(s,h):
        global eksik
        if not h:return -1
        if h not in s.h:
            y=f'{ON}/{h}.mp3'
            if os.path.exists(y):s.b+=open(y,'rb').read()
            else:eksik+=1
            s.h[h]=len(s.o)-1;s.o.append(len(s.b))
        return s.h[h]
    def bitir(s):open(f'{C}/ses/{s.ad}.bin','wb').write(s.b);return s.o
def yaz(ad,o):
    t=json.dumps(o,ensure_ascii=False,separators=(',',':'));open(f'{C}/veri/{ad}.json','w',encoding='utf-8').write(t);return len(t.encode())
DZ=dict(sahne=[],hikaye=[]);top=0
for s in V['sahne']:
    p=Paket(s['id'])
    s['satir']=[[k,e,t,p(h)] for k,e,t,h in s['satir']]
    s['kalip']=[dict(k=q['k'],v=[[e,t,sl,p(h)] for e,t,sl,h in q['v']]) for q in s['kalip']]
    for r in s['rol']:r['ses']=p(r['ses']);r['iyi'][2]=p(r['iyi'][2])
    s['ses']=p.bitir();top+=yaz(s['id'],s)
    DZ['sahne'].append(dict(id=s['id'],ad=s['ad'],alt=s['alt'],mekan=s['mekan'],kisi=s['kisi'],hedef=s['hedef'],ipucu=s['ipucu'],
        # tekrar ve ölçüm için her sahnenin cümleleri: [İngilizce, Türkçe, ses no]. Sonuncu değişke derste gösterilmez, aktarım ölçümüne saklanır
        c=[[v[0],v[1],v[3]] for q in s['kalip'] for v in q['v'][:-1]],x=[[q['v'][-1][0],q['v'][-1][1],q['v'][-1][3]] for q in s['kalip']],
        b=[[r[1],r[2],r[3]] for r in s['satir'] if r[0]=='Sen'],o=s['ses']))
for h in V['hikaye']:
    p=Paket(h['id']);h['satir']=[[e,t,p(x)] for e,t,x in h['satir']];h['o']=p.bitir();top+=yaz(h['id'],h);DZ['hikaye'].append(dict(id=h['id'],duz=h['duz'],ad=h['ad'],n=len(h['satir'])))
G=V['oyun']
for k in G['kulak']:
    p=Paket('k-'+k['id']);k['cift']=[[[w['s'],[p(x) for x in w['ses']]] for w in c] for c in k['cift']];k['o']=p.bitir()
for ad,alan in dict(eriyen=['hizli','yavas'],tuzak=[3],tanidik=[2],vurgu=[2],refleks=[5,6],seviye=[3],telsiz=[3],devir=[2]).items():
    p=Paket('o-'+ad)
    for x in G[ad]:
        for a in alan:x[a]=p(x[a])
    G[ad]=dict(l=G[ad],o=p.bitir())
p=Paket('o-bilmece')
for x in G['bilmece']:x[6]=[p(h) for h in x[6]]
G['bilmece']=dict(l=G['bilmece'],o=p.bitir())
top+=yaz('oyun',G)
# sözlük: biçim -> [kök no ya da kısaltma anlamı, IPA, okunuş, paket, sıra]
S=V['sozluk'];P={};B={}
for b,y in S['ILK'].items():
    p=P.setdefault(y,Paket('w-'+y));ph,h=S['KEL'][b];B[b]=[S['B'][b],sesbilgi.ipa(ph),sesbilgi.okunus(ph),y,p(h)]
p=P['oz']=Paket('w-oz');OZ=[[a,b,sesbilgi.ipa(f),sesbilgi.okunus(f),p(h)] for a,b,f,h in V['oz']]
O={y:p.bitir() for y,p in P.items()}
top+=yaz('sozluk',dict(b=B,d=S['D'],k=S['KIS'],o=O,deyim=S['deyim'],oz=OZ))
top+=yaz('dizin',DZ)
print('eksik klip',eksik,'| veri KB',top//1024,'| dizin KB',os.path.getsize(C+'/veri/dizin.json')//1024,'sozluk KB',os.path.getsize(C+'/veri/sozluk.json')//1024,'| ses MB',sum(os.path.getsize(f'{C}/ses/{f}') for f in os.listdir(C+'/ses'))/1e6,len(os.listdir(C+'/ses')),'paket')
if eksik and not EK:sys.exit('EKSİK VAR')
