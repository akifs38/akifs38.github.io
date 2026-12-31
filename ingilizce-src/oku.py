"""icerik/*.txt dosyalarını okur, biçimini denetler. Kullanım: from oku import sahneler"""
import re,os,sys,glob
K=os.path.dirname(os.path.abspath(__file__))
def esit(s,yer):
    a,b=s.split(' = ',1) if ' = ' in s else (None,None)
    if a is None or ' = ' in b: raise SystemExit(f'{yer}: tek " = " bekleniyor: {s}')
    return a.strip(),b.strip()
def doldur(k,s):
    e=k.replace('___',s);e=e[0].upper()+e[1:]
    return re.sub(r'\?\.$','?',re.sub(r'\.\.$','.',e))
def sahneler():
    L=[]
    for d in ('a1','a2','b1','b2','c1','c2','m'):
        s=None
        for n,x in enumerate(open(f'{K}/icerik/{d}.txt',encoding='utf-8'),1):
            x=x.rstrip('\n');yer=f'{d}.txt:{n}'
            if not x.strip(): continue
            if x.startswith('== '):
                p=[a.strip() for a in x[3:].split('|')];assert len(p)==5,yer
                s=dict(id=p[0],ad=p[1],alt=p[2],mekan=p[3],kisi=p[4].split(', '),satir=[],kalip=[],rol=[]);L.append(s);continue
            m=re.match(r'([dhskirg]): (.*)',x)
            if m:
                t,v=m.groups()
                if t=='d':s['durum']=v
                elif t=='h':s['hedef']=v
                elif t=='g':s['gorev']=v
                elif t=='i':a,b=v.split(' | ');s['ipucu']=[a,b]
                elif t=='s':p=v.split(' | ');assert len(p)==4,yer;s['soru']=p
                elif t=='k':
                    a,b=v.split(' :: ');assert a.count('___')==1,yer
                    V=[esit(q,yer) for q in b.split(' ;; ')];assert len(V)>=4,yer
                    s['kalip'].append(dict(k=a,v=[[e,t2] for e,t2 in V]))
                elif t=='r':
                    k,b=v.split('> ',1);e,t2=esit(b,yer);s['rol'].append(dict(kim=k,en=e,tr=t2,sec=[]))
                continue
            if x[:2]=='+ ':e,t2=esit(x[2:],yer);s['rol'][-1]['iyi']=[e,t2];continue
            if x[:2]=='- ':e,t2=esit(x[2:],yer);s['rol'][-1]['sec'].append([e,t2]);continue
            m=re.match(r'(\w+)> (.*)',x)
            if not m: raise SystemExit(f'{yer}: anlaşılmadı: {x}')
            e,t2=esit(m[2],yer);s['satir'].append([m[1],e,t2])
    for s in L:
        for a in ('durum','hedef','gorev','ipucu','soru'):assert a in s,(s['id'],a)
        assert len(s['kalip']) in (4,5),(s['id'],len(s['kalip']))
        assert len(s['rol'])==3 and all('iyi' in r and len(r['sec'])==2 for r in s['rol']),s['id']
        assert {k for k,_,_ in s['satir']}=={'Sen',*s['kisi']},(s['id'],{k for k,_,_ in s['satir']})
        assert all(r['kim'] in s['kisi'] for r in s['rol']),s['id']
    return L
def cumleler(s):
    """sahnedeki seslendirilecek bütün İngilizce cümleler: (tür, konuşan, cümle)"""
    for k,e,_ in s['satir']:yield 's',k,e
    for p in s['kalip']:
        for v,_ in p['v']:yield 'k','Sen',doldur(p['k'],v)
    for r in s['rol']:yield 'r',r['kim'],r['en'];yield 'r','Sen',r['iyi'][0]
if __name__=='__main__':
    L=sahneler();print(len(L),'sahne',sum(len(s['satir']) for s in L),'satır',sum(len(p['v']) for s in L for p in s['kalip']),'kalıp cümlesi')
    G=set(c for s in L for c in cumleler(s));print(len(G),'ayrı ses')
