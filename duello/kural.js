/* Robot düellosu: kurallar. Tahta 5x7, iki robot aynı anda 5 komut çalıştırır.
   Oyunun tamamı (tohum + komutlar) bağlantıda taşınır; iki telefon aynı sonucu hesaplar. */
(function(kok){'use strict';
var EN=5,BOY=7,ADIM=5,CAN=3,MENZIL=3,KOM='IGLRAK',YX=[0,1,0,-1],YY=[-1,0,1,0];
function rnd(a){return function(){a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function kasalar(s){var r=rnd(s),K={},n=0,d=0;while(n<3&&d++<60){var x=r()*EN|0,y=1+(r()*3|0);if(y===3&&x===2)continue;if(x===3&&y<2)continue;var a=x+','+y,b=(EN-1-x)+','+(BOY-1-y);if(K[a]||K[b])continue;
  K[a]=K[b]=1;if(!yol(K)){delete K[a];delete K[b];continue}n++}return K}
function yol(K){var q=[[1,6]],g={'1,6':1};while(q.length){var c=q.pop();if(c[0]===3&&c[1]===0)return true;for(var i=0;i<4;i++){var x=c[0]+YX[i],y=c[1]+YY[i],k=x+','+y;if(x>=0&&y>=0&&x<EN&&y<BOY&&!K[k]&&!g[k]){g[k]=1;q.push([x,y])}}}return false}
function bas(s){return{K:kasalar(s),tur:0,r:[{x:1,y:6,d:0,c:CAN},{x:3,y:0,d:2,c:CAN}]}}
function bosMu(D,x,y){return x>=0&&y>=0&&x<EN&&y<BOY&&!D.K[x+','+y]}
function kop(D){return{K:D.K,tur:D.tur,r:D.r.map(function(q){return{x:q.x,y:q.y,d:q.d,c:q.c}})}}
function bitti(D){return D.r[0].c<=0||D.r[1].c<=0}
/* tek adım; olaylar canlandırma içindir */
function adim(D,ka,kb){var R=D.r,k=[ka,kb],o=[],i,h=[null,null];
 for(i=0;i<2;i++){if(k[i]==='L')R[i].d=(R[i].d+3)&3;else if(k[i]==='R')R[i].d=(R[i].d+1)&3}
 for(i=0;i<2;i++)if(k[i]==='I'||k[i]==='G'){var y=k[i]==='I'?R[i].d:(R[i].d+2)&3,nx=R[i].x+YX[y],ny=R[i].y+YY[y];if(bosMu(D,nx,ny))h[i]={x:nx,y:ny,y4:y};else o.push({t:'dur',i:i,y:y})}
 function vur(i,n){R[i].c-=1;o.push({t:'vur',i:i,n:n})}
 function yer(i,p){R[i].x=p.x;R[i].y=p.y}
 if(h[0]&&h[1]){var ay=h[0].x===h[1].x&&h[0].y===h[1].y,tak=h[0].x===R[1].x&&h[0].y===R[1].y&&h[1].x===R[0].x&&h[1].y===R[0].y;if(ay||tak){o.push({t:'carp',x:(R[0].x+R[1].x)/2,y:(R[0].y+R[1].y)/2,h:[h[0].y4,h[1].y4]});vur(0,'carp');vur(1,'carp')}else{yer(0,h[0]);yer(1,h[1])}}
 else for(i=0;i<2;i++)if(h[i]){var q=R[1-i];if(h[i].x===q.x&&h[i].y===q.y){var ix=q.x+YX[h[i].y4],iy=q.y+YY[h[i].y4];if(bosMu(D,ix,iy)){q.x=ix;q.y=iy;yer(i,h[i]);o.push({t:'it',i:i})}else{o.push({t:'ez',i:i,y:h[i].y4});vur(1-i,'ez')}}else yer(i,h[i])}
 var is=[];for(i=0;i<2;i++)if(k[i]==='A'){var p=R[i],x=p.x,yy=p.y,vr=null;for(var m=0;;m++){x+=YX[p.d];yy+=YY[p.d];if(m===MENZIL||!bosMu(D,x,yy))break;if(R[1-i].x===x&&R[1-i].y===yy){vr=1-i;break}}var yans=vr!==null&&k[vr]==='K'&&R[vr].d===((p.d+2)&3);o.push({t:'ates',i:i,x:x,y:yy,vr:vr,yans:yans});if(vr!==null)is.push([yans?i:vr,yans?'yansi':'isin'])}
 is.forEach(function(q){vur(q[0],q[1])});
 for(i=0;i<2;i++)if(k[i]==='K')o.push({t:'kalkan',i:i});return o}
/* 4. turdan sonra kenarlar, 7. turdan sonra her yer kızar: oyun mutlaka biter */
function sicak(t,x,y){return t>=7||(t>=4&&(x===0||y===0||x===EN-1||y===BOY-1))}
function tur(D,pa,pb){D=kop(D);D.tur++;var film=[];for(var i=0;i<ADIM&&!bitti(D);i++){var o=adim(D,pa[i],pb[i]);film.push({r:kop(D).r,o:o,k:[pa[i],pb[i]]})}
 if(!bitti(D)){var y=[];D.r.forEach(function(q,j){if(sicak(D.tur,q.x,q.y)){q.c--;y.push({t:'vur',i:j,n:'sicak'})}});if(y.length)film.push({r:kop(D).r,o:y,k:['','']})}return{D:D,film:film}}
function kazanan(D){var a=D.r[0].c>0,b=D.r[1].c>0;return a&&b?null:a?0:b?1:2}
/* makine: kendi programlarını olası rakip programlarına karşı dener */
function rast(r){var s='';for(var i=0;i<ADIM;i++){var u=r();s+=u<.3?'I':u<.38?'G':u<.52?'L':u<.66?'R':u<.88?'A':'K'}return s}
function makine(D,ben,r){r=r||Math.random;var R=[],S=[],i,j,en=null,ep=-1e9;for(i=0;i<34;i++)R.push(rast(r));for(i=0;i<150;i++)S.push(rast(r));
 S.forEach(function(p){var t=0,m=0;R.forEach(function(q){var s=tur(D,ben?q:p,ben?p:q).D,a=s.r[ben],b=s.r[1-ben],v=(a.c-b.c)*10+(b.c<=0?14:0)-(a.c<=0?16:0)-Math.abs(a.x-2)-Math.abs(a.y-3)*.5;t+=v;m=Math.min(m,v)});t=t/R.length+m*.08+r()*1.2;if(t>ep){ep=t;en=p}});return en}
/* bağlantı kodu */
var AB='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function pYaz(p,n){var v=0;for(var i=0;i<ADIM;i++)v=v*6+KOM.indexOf(p[i]);v=(v+4099*n)%262144;return AB[v>>12]+AB[v>>6&63]+AB[v&63]}
function pOku(s,n){var v=AB.indexOf(s[0])<<12|AB.indexOf(s[1])<<6|AB.indexOf(s[2]);v=((v-4099*n)%262144+262144)%262144;if(v>=7776)return null;var p='';for(var i=0;i<ADIM;i++){p=KOM[v%6]+p;v=v/6|0}return p}
function yaz(o){var s=o.s,n=s%50+1;return'#'+[18,12,6,0].map(function(b){return AB[s>>b&63]}).join('')+o.p.map(function(p){return pYaz(p,n++)}).join('')+'~'+o.ad.map(encodeURIComponent).join('~')}
function oku(h){try{var q=h.replace(/^#/,'').split('~'),g=q[0],s=0,i;if(g.length<4||(g.length-4)%3||/[^\w-]/.test(g))return null;for(i=0;i<4;i++)s=s*64+AB.indexOf(g[i]);var n=s%50+1,p=[];for(i=4;i<g.length;i+=3){var k=pOku(g.substr(i,3),n++);if(!k)return null;p.push(k)}return p.length&&p.length<=40?{s:s,p:p,ad:[1,2].map(function(j){return Array.from(decodeURIComponent(q[j]||'')).slice(0,12).join('')})}:null}catch(e){return null}}
/* komutlar sırayla: tek turda önce 0, çift turda önce 1 programlar */
function kim(n){var t=n>>1;return(t&1)^(n&1)}
function ciftler(p){var o=[];for(var i=0;i+1<p.length;i+=2)o.push(kim(i)===0?[p[i],p[i+1]]:[p[i+1],p[i]]);return o}
kok.Duello={EN:EN,BOY:BOY,ADIM:ADIM,CAN:CAN,MENZIL:MENZIL,KOM:KOM,YX:YX,YY:YY,bas:bas,tur:tur,adim:adim,kop:kop,bosMu:bosMu,bitti:bitti,kazanan:kazanan,makine:makine,rast:rast,yaz:yaz,oku:oku,kim:kim,ciftler:ciftler,sicak:sicak,rnd:rnd};
})(typeof window==='undefined'?globalThis:window);
