/* Islık: yazıyı 16 perdeli ıslığa çevirir, ıslığı yazıya geri çözer.
   Çerçeve: uyanma ıslığı | 16 perdelik tanıma ezgisi | uzunluk (RS) | ileti + CRC-16 (RS)
   Her nota 4 bit taşır. Reed-Solomon, duyulamayan notaları onarır. */
(function(kok){'use strict';
var HARF=" ABCÇDEFGĞHIİJKLMNOÖPQRSŞTUÜVWXYZ0123456789.,!?'-:/()@+=%&\"♥☺*#";
var NOTA=.06,ADIM=6,PENCERE=.042,TABAN=1760,EZGI=[0,9,4,14,7,1,12,5,15,2,10,6,13,3,11,8],ENCOK=40;
var F=[],i;for(i=0;i<16;i++)F.push(TABAN*Math.pow(2,i/12));
/* ---- Reed-Solomon, GF(256) ---- */
var EX=new Uint8Array(512),LG=new Uint8Array(256),x=1;for(i=0;i<255;i++){EX[i]=x;LG[x]=i;x<<=1;if(x&256)x^=285}for(;i<512;i++)EX[i]=EX[i-255];
function carp(a,b){return a&&b?EX[LG[a]+LG[b]]:0}
function uret(n){var g=[1];for(var i=0;i<n;i++){var y=new Array(g.length+1).fill(0);for(var j=0;j<g.length;j++){y[j]^=g[j];y[j+1]^=carp(g[j],EX[i])}g=y}return g}
function rsYaz(d,n){var g=uret(n),r=d.concat(new Array(n).fill(0));for(var i=0;i<d.length;i++){var c=r[i];if(c)for(var j=1;j<g.length;j++)r[i+j]^=carp(g[j],c)}return d.concat(r.slice(d.length))}
function rsOku(v,n){var N=v.length,S=[],i,j,bos=true;for(i=0;i<n;i++){var s=0;for(j=0;j<N;j++)s=carp(s,EX[i])^v[j];S.push(s);if(s)bos=false}if(bos)return v.slice(0,N-n);
 /* Berlekamp-Massey */
 var C=[1],B=[1],L=0,m=1,b=1;for(i=0;i<n;i++){var d=S[i];for(j=1;j<=L;j++)d^=carp(C[j]||0,S[i-j]);if(!d){m++;continue}var T=C.slice(),k=EX[LG[d]+255-LG[b]];while(C.length<B.length+m)C.push(0);for(j=0;j<B.length;j++)C[j+m]^=carp(k,B[j]);if(2*L<=i){L=i+1-L;B=T;b=d;m=1}else m++}
 if(L*2>n)return null;var yer=[];for(i=0;i<N;i++){var q=0,z=(255-i)%255;for(j=0;j<C.length;j++)q^=C[j]?EX[(LG[C[j]]+z*j)%255]:0;if(!q)yer.push(i)}if(yer.length!==L)return null;
 /* Forney */
 var O=[];for(i=0;i<n;i++){var o=0;for(j=0;j<=i&&j<C.length;j++)o^=carp(C[j],S[i-j]);O.push(o)}
 v=v.slice();for(i=0;i<yer.length;i++){var e=yer[i],t=(255-e)%255,pay=0,pd=0;for(j=0;j<n;j++)pay^=O[j]?EX[(LG[O[j]]+t*j)%255]:0;for(j=1;j<C.length;j+=2)pd^=C[j]?EX[(LG[C[j]]+t*(j-1))%255]:0;if(!pd)return null;v[N-1-e]^=pay?EX[(LG[pay]+255-LG[pd]+e)%255]:0}
 for(i=0;i<n;i++){s=0;for(j=0;j<N;j++)s=carp(s,EX[i])^v[j];if(s)return null}return v.slice(0,N-n)}
function crc(d){var c=65535;d.forEach(function(b){c^=b<<8;for(var i=0;i<8;i++)c=c&32768?(c<<1^4129)&65535:c<<1&65535});return c}
function maske(i){return(i*167+91^i*i*29)&255} /* aynı harfler hep aynı notayı çalmasın */
/* ---- metin ---- */
var ES={'Â':'A','Î':'İ','Û':'U','É':'E','È':'E','Ä':'A','ß':'S','’':"'",'‘':"'",'“':'"','”':'"','–':'-','—':'-',';':',','❤':'♥','😊':'☺','🙂':'☺','😀':'☺','…':'.','\n':' '};
function temizle(s){return Array.from(s.toLocaleUpperCase('tr')).map(function(c){return HARF.indexOf(c)>=0?c:ES[c]||''}).join('').slice(0,ENCOK)}
function govdeBoy(L){var n=Math.ceil(L*6/8)+2;return{n:n,e:Math.max(6,Math.ceil(n/4)*2)}}
function notalar(s){s=temizle(s);var L=s.length,G=govdeBoy(L),d=[],a=0,k=0;for(var i=0;i<L;i++){a=a<<6|HARF.indexOf(s[i]);k+=6;while(k>=8){k-=8;d.push(a>>k&255)}a&=(1<<k)-1}if(k)d.push(a<<(8-k)&255);
 var c=crc(d.concat(L));d.push(c>>8,c&255);var B=rsYaz([L],4).concat(rsYaz(d,G.e)).map(function(b,i){return b^maske(i)}),o=EZGI.slice();B.forEach(function(b){o.push(b>>4,b&15)});return o}
function harfler(d,L){var o='',a=0,k=0;for(var i=0;i<d.length&&o.length<L;i++){a=a<<8|d[i];k+=8;while(k>=6&&o.length<L){k-=6;o+=HARF[a>>k&63]}a&=(1<<k)-1}return o}
/* ---- ıslık ---- */
var UYAN=.34;
function islik(s,hz){var N=notalar(s),n=Math.ceil((UYAN+N.length*NOTA+.12)*hz),o=new Float32Array(n),f=1300,ev=0,sf=1-Math.exp(-1/(hz*.0035)),sa=1-Math.exp(-1/(hz*.004));
 for(var i=0,fz=0;i<n;i++){var t=i/hz-UYAN,h,g;if(t<0){var u=(t+UYAN)/UYAN;h=1300+1500*Math.sin(u*2.6);g=u<.88?Math.min(1,u*5)*.7:0}else{var k=Math.floor(t/NOTA),v=t/NOTA-k;if(k<N.length){h=F[N[k]];g=v<.93?1:.55}else{h=f;g=0}}
  f+=(h-f)*sf;ev+=(g-ev)*sa;fz+=2*Math.PI*f/hz;if(fz>6.283185307)fz-=6.283185307;o[i]=Math.sin(fz)*ev*.92}return{ses:o,nota:N,sure:n/hz,bas:UYAN}}
/* ---- kulak ---- */
function Kulak(hz,olay){this.olay=olay;this.adim=NOTA/ADIM*hz;this.n=Math.round(PENCERE*hz);this.tab=F.map(function(f){var c=new Float32Array(this.n),s=new Float32Array(this.n);for(var i=0;i<this.n;i++){var w=.5-.5*Math.cos(2*Math.PI*(i+.5)/this.n),a=2*Math.PI*f*i/hz;c[i]=w*Math.cos(a);s[i]=w*Math.sin(a)}return[c,s]},this);
 this.h=new Float32Array(this.n*8);this.dolu=0;this.ilk=0;this.kare=0;this.E=[];this.bas0=0;this.en=null;this.al=null}
Kulak.prototype.ver=function(p){if(this.dolu+p.length>this.h.length){var y=new Float32Array(Math.max(this.h.length*2,this.dolu+p.length));y.set(this.h.subarray(0,this.dolu));this.h=y}this.h.set(p,this.dolu);this.dolu+=p.length;
 for(;;){var b=Math.round(this.kare*this.adim)-this.ilk;if(b+this.n>this.dolu)break;this.bak(b);this.kare++}
 var at=Math.min(this.dolu,Math.round(this.kare*this.adim)-this.ilk);if(at>0){this.h.copyWithin(0,at,this.dolu);this.dolu-=at;this.ilk+=at}};
Kulak.prototype.e=function(f){return this.E[f-this.bas0]};
Kulak.prototype.bak=function(b){var e=new Float32Array(17),h=this.h,n=this.n,top=1e-9,k,i;for(k=0;k<16;k++){var c=this.tab[k][0],s=this.tab[k][1],x=0,y=0;for(i=0;i<n;i++){var v=h[b+i];x+=v*c[i];y+=v*s[i]}e[k]=(x*x+y*y)/(n*n);top+=e[k]}e[16]=top;this.E.push(e);
 var f=this.kare,en=0;for(k=1;k<16;k++)if(e[k]>e[en])en=k;if(this.olay.an)this.olay.an(en,e[en]/top,top);
 if(this.al)return this.topla(f);
 var s0=f-15*ADIM;if(s0>=this.bas0){var p=0;for(i=0;i<16;i++){var q=this.e(s0+i*ADIM);p+=q[16]>2e-9?q[EZGI[i]]/q[16]:0}p/=16;if(p>.36&&(!this.en||p>this.en.p))this.en={p:p,s:s0};
  if(this.en&&s0>=this.en.s+5){this.al={s:this.en.s,p:this.en.p,L:0};this.en=null;if(this.olay.basla)this.olay.basla();for(i=this.al.s;i<=f&&this.al;i++)this.topla(i)}}
 if(this.E.length>1500){this.E.splice(0,700);this.bas0+=700}};
/* s'den başlayan i. nota: tanıma ezgisindeki güce göre dengele, en baskın perdeyi seç */
Kulak.prototype.nota=function(s,i,g){var e=this.e(s+i*ADIM),en=0,ed=-1;if(!e)return 0;for(var k=0;k<16;k++){var v=e[k]/g[k];if(v>ed){ed=v;en=k}}return en};
Kulak.prototype.denge=function(s){var g=new Float32Array(16),t=0,k;for(k=0;k<16;k++){g[EZGI[k]]=Math.sqrt((this.e(s+k*ADIM)||{})[EZGI[k]]||0);t+=g[EZGI[k]]/16}for(k=0;k<16;k++)g[k]=Math.max(g[k],t*.25);return g};
Kulak.prototype.bayt=function(s,g,a,n){var o=[];for(var i=a;i<a+n;i++)o.push((this.nota(s,16+i*2,g)<<4|this.nota(s,17+i*2,g))^maske(i));return o};
var KAY=[0,1,-1,2,-2];
Kulak.prototype.topla=function(f){var A=this.al,s=A.s,self=this,i,r;if(!A.L){if(f<s+25*ADIM+2)return;for(i=0;i<KAY.length;i++){if(s+KAY[i]<this.bas0)continue;r=rsOku(this.bayt(s+KAY[i],this.denge(s+KAY[i]),0,5),4);if(r&&r[0]>0&&r[0]<=ENCOK){A.L=r[0];break}}if(!A.L){this.al=null;if(this.olay.kayip)this.olay.kayip(false);return}A.G=govdeBoy(A.L);A.son=s+(16+10+(A.G.n+A.G.e)*2-1)*ADIM;A.g=this.denge(s)}
 var gecen=Math.floor((f-s)/ADIM)-26;if((f-s)%ADIM===0&&gecen>0&&this.olay.ara)this.olay.ara(harfler(this.bayt(s,A.g,5,Math.min(A.G.n-2,gecen>>1)),Math.min(A.L,Math.floor((gecen>>1)*8/6))),A.L,(f-s)/(A.son-s));
 if(f<A.son+2)return;this.al=null;for(i=0;i<KAY.length;i++){if(s+KAY[i]<this.bas0)continue;r=rsOku(this.bayt(s+KAY[i],this.denge(s+KAY[i]),5,A.G.n+A.G.e),A.G.e);if(r){var c=crc(r.slice(0,-2).concat(A.L));if(c===(r[r.length-2]<<8|r[r.length-1])){this.olay.ileti(harfler(r,A.L));return}}}if(this.olay.kayip)this.olay.kayip(true)};
function wav(o,hz){var b=new DataView(new ArrayBuffer(44+o.length*2)),y=function(p,s){for(var i=0;i<s.length;i++)b.setUint8(p+i,s.charCodeAt(i))};y(0,'RIFF');b.setUint32(4,36+o.length*2,true);y(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);b.setUint32(24,hz,true);b.setUint32(28,hz*2,true);b.setUint16(32,2,true);b.setUint16(34,16,true);y(36,'data');b.setUint32(40,o.length*2,true);for(var i=0;i<o.length;i++)b.setInt16(44+i*2,Math.max(-1,Math.min(1,o[i]))*32767,true);return b.buffer}
kok.Modem={islik:islik,Kulak:Kulak,temizle:temizle,wav:wav,HARF:HARF,F:F,NOTA:NOTA,ENCOK:ENCOK,_:{rsYaz:rsYaz,rsOku:rsOku}};
})(typeof window==='undefined'?globalThis:window);
