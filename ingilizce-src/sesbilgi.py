"""misaki ses dizisi -> IPA ve Türkçe harflerle okunuş (vurgulu hece BÜYÜK)"""
import re
CIFT={'A':'eɪ','I':'aɪ','O':'oʊ','Q':'əʊ','W':'aʊ','Y':'ɔɪ','ʤ':'dʒ','ʧ':'tʃ','ᵊ':'ə','ɐ':'ə','ᵻ':'ɪ','ɾ':'t','ɹ':'r','T':'t','ɡ':'g','a':'æ','ʔ':'t'}
SESLI={'iː','i','ɪ','eɪ','ɛ','æ','ɑː','ɒ','ɔː','oʊ','əʊ','ʊ','uː','u','ʌ','ə','ɜː','aɪ','aʊ','ɔɪ'}
OKU={'iː':'ii','i':'i','ɪ':'i','eɪ':'ey','ɛ':'e','æ':'ä','ɑː':'aa','ɒ':'o','ɔː':'oo','oʊ':'ou','əʊ':'ou','ʊ':'u','uː':'uu','u':'u','ʌ':'a','ə':'ı','ɜː':'ö','aɪ':'ay','aʊ':'au','ɔɪ':'oy','ʃ':'ş','ʒ':'j','tʃ':'ç','dʒ':'c','j':'y','θ':'th','ð':'dh','ŋ':'ng'}
ONSET=set('p b t d k g f v θ ð s z ʃ ʒ tʃ dʒ h m n l r w j'.split())|{tuple(x.split('+')) for x in 'p+l p+r b+l b+r t+r d+r k+l k+r g+l g+r f+l f+r θ+r ʃ+r s+p s+t s+k s+l s+m s+n s+w t+w k+w d+w s+p+r s+t+r s+k+r s+p+l s+k+w p+j b+j k+j f+j m+j h+j v+j'.split()}
def parcala(ph):
    """[(ses, vurgu)] listesi; vurgu yalnız seslide"""
    L=[];v=''
    ph=ph.replace('ː','')
    for c in ph:
        if c in 'ˈˌ':v=c;continue
        if not c.isalpha() and c not in 'ᵊᵻ':continue
        s=CIFT.get(c,c)
        if s=='i':s='iː' if v else 'i'
        elif s=='u':s='uː'
        elif s in 'ɑɔɜ':s+='ː'
        if s in SESLI:L.append([s,v]);v=''
        else:L.append([s,None])
    return L
def heceler(L):
    vi=[i for i,(s,_) in enumerate(L) if s in SESLI]
    if not vi:return [L]
    H=[];b=0
    for a,c in zip(vi,vi[1:]):
        ara=[s for s,_ in L[a+1:c]];k=len(ara)
        for n in range(len(ara)+1):
            o=tuple(ara[n:])
            if not o or len(o)==1 and o[0] in ONSET and o[0]!='ŋ' or o in ONSET:k=n;break
        # kısa vurgulu sesliden sonra ünsüz kapansın: com-pany değil com-pa-ny okunaklı kalsın diye değiştirilmez
        H.append(L[b:a+1+k]);b=a+1+k
    H.append(L[b:]);return H
def ipa(ph):
    H=heceler(parcala(ph));o='';cok=sum(1 for h in H if any(s in SESLI for s,_ in h))>1
    for i,h in enumerate(H):
        v=next((v for s,v in h if s in SESLI),'') or ''
        o+=(v if cok or v=='ˌ' and False else '')+''.join(s for s,_ in h)
    return o
def okunus(ph):
    H=heceler(parcala(ph));o=[]
    for h in H:
        t=''.join(OKU.get(s,s) for s,_ in h)
        v=next((v for s,v in h if s in SESLI),'')
        if v=='ˈ' and len(H)>1:t=t.replace('ı','I').replace('i','İ').upper()
        o.append(t)
    return '-'.join(o)
if __name__=='__main__':
    for p in ('kˈɔfi','ˌɛnʤənˈɪɹ','ʃˈɪp','ʃˈip','θˈɔt','kˈʌmpəni','ɪmpˈɔɹtənt','kˈæt','wˈɜɹk','ðə','tˈɛmpɹəʧəɹ','ˌɔtəmˈAʃən'):print(p,ipa(p),okunus(p))
