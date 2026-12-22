/* ---- Bağlantı tezgâhı ----
   Parçalar sabit durur, uçlar dokunarak bağlanır, kablo yolunu kendi bulur. */
const HC=10; /* ızgara adımı */
class Tezgah{
 constructor(o){Object.assign(this,o);this.kab=[];this.sec=null;this.U=new Map;for(const p of this.parca){const t=this.TIP[p.tip];p.w=t.w;p.h=t.h;const ad=p.uc||t.uc.map(u=>u.id);p.U=t.uc.map((u,i)=>{const k={ad:ad[i],i:u.id,x:p.x+u.x,y:p.y+u.y,d:u.d,p,id:p.id+'.'+u.id};this.U.set(k.id,k);return k})}
  for(const r of this.ray||[])this.U.set(r.id,{id:r.id,ad:r.id,ray:r,y:r.y})}
 izin(){return!this.canli}
 bagla(a,b){if(a===b)return;const i=this.kab.findIndex(k=>(k[0]===a&&k[1]===b)||(k[0]===b&&k[1]===a));if(i>=0)this.kab.splice(i,1);else this.kab.push([a,b]);this.yolla()}
 ag(){const f=new Map,b=x=>{while(f.has(x)&&f.get(x)!==x)x=f.get(x);return x};for(const[u]of this.U)f.set(u,u);for(const[a,c]of this.kab)f.set(b(a),b(c));return b}
 yolla(){ /* A*: dönüş pahalı, başka kablonun üstünden gitmek yasak gibi */
  const nx=Math.ceil(this.W/HC)+1,ny=Math.ceil(this.H/HC)+1,N=nx*ny,dolu=new Uint8Array(N),hN=new Array(N),vN=new Array(N),ucY=new Map,kok=this.ag();
  for(const p of this.parca)for(let y=Math.ceil(p.y/HC);y<=(p.y+p.h)/HC;y++)for(let x=Math.ceil(p.x/HC);x<=(p.x+p.w)/HC;x++)dolu[y*nx+x]=1;
  for(const[X,Y,w,h]of this.engel||[])for(let y=Math.ceil(Y/HC);y<=(Y+h)/HC;y++)for(let x=Math.ceil(X/HC);x<=(X+w)/HC;x++)dolu[y*nx+x]=1;
  const D4=[[1,0],[0,1],[-1,0],[0,-1]],YN={r:0,d:1,l:2,u:3};for(const u of this.U.values())if(!u.ray){const[dx,dy]=D4[YN[u.d]],c=(Math.round(u.y/HC)+dy)*nx+Math.round(u.x/HC)+dx;ucY.set(c,u.id);dolu[c]=0}
  this.yol=[];const sira=this.kab.map((k,i)=>[k,i]).sort((a,b)=>this.uzak(a[0])-this.uzak(b[0]));
  for(const[k,ki]of sira){let[a,b]=k.map(i=>this.U.get(i));if(a.ray)[a,b]=[b,a];if(a.ray){this.yol[ki]=null;continue}const net=kok(a.id);
   const ck=u=>{const[dx,dy]=D4[YN[u.d]];return[Math.round(u.x/HC)+dx,Math.round(u.y/HC)+dy]},[sx,sy]=ck(a);const hedef=b.ray?null:ck(b),ry=b.ray?Math.round(b.y/HC):0;
   const g=new Float64Array(N*4).fill(1e9),on=new Int32Array(N*4).fill(-1),Q=[];const it=(c,f)=>{let i=Q.push([f,c])-1;while(i){const j=(i-1)>>1;if(Q[j][0]<=Q[i][0])break;[Q[i],Q[j]]=[Q[j],Q[i]];i=j}},al=()=>{const r=Q[0],s=Q.pop();if(Q.length){Q[0]=s;let i=0;for(;;){let m=i;const l=2*i+1;if(l<Q.length&&Q[l][0]<Q[m][0])m=l;if(l+1<Q.length&&Q[l+1][0]<Q[m][0])m=l+1;if(m===i)break;[Q[i],Q[m]]=[Q[m],Q[i]];i=m}}return r};
   const tah=(x,y)=>b.ray?Math.abs(y-ry):Math.abs(x-hedef[0])+Math.abs(y-hedef[1]),s0=(sy*nx+sx)*4+YN[a.d];g[s0]=0;it(s0,0);let son=-1;
   while(Q.length){const[,c]=al(),h=c>>2,dn=c&3,x=h%nx,y=(h/nx)|0;if(b.ray?y===ry:(x===hedef[0]&&y===hedef[1])){son=c;break}
    for(let d=0;d<4;d++){if((d+2)%4===dn)continue;const X=x+D4[d][0],Y=y+D4[d][1];if(X<0||Y<0||X>=nx||Y>=ny)continue;const H=Y*nx+X;if(dolu[H])continue;if((this.ray||[]).some(r=>Math.round(r.y/HC)===Y&&r.id!==b.id))continue;
     let m=1+(d===dn?0:3.4);const yat=d%2===0,ayni=yat?hN[H]:vN[H],capr=yat?vN[H]:hN[H];if(ayni!==undefined)m+=ayni===net?-.6:40;if(capr!==undefined&&capr!==net)m+=2.5;const uy=ucY.get(H);if(uy&&kok(uy)!==net)m+=22;
     for(const q of yat?[H-nx,H+nx]:[H-1,H+1]){const z=yat?hN[q]:vN[q];if(z!==undefined&&z!==net)m+=1.2}
     const n=H*4+d,G=g[c]+m;if(G<g[n]-1e-9){g[n]=G;on[n]=c;it(n,G+tah(X,Y)*.4)}}}
   if(son<0){this.yol[ki]=[[a.x,a.y],[b.x??a.x,b.y]];continue}
   const P=[];for(let c=son;c>=0;c=on[c]){const h=c>>2;P.push([h%nx,(h/nx)|0])}P.reverse();for(let i=0;i<P.length;i++){const[x,y]=P[i],h=y*nx+x;for(const q of[P[i-1],P[i+1]])if(q)(q[1]===y?hN:vN)[h]=net}
   const T=[[a.x,a.y],...P.map(p=>[p[0]*HC,p[1]*HC])];if(!b.ray)T.push([b.x,b.y]);this.yol[ki]=T.filter((p,i)=>!i||i===T.length-1||!((T[i-1][0]===p[0]&&T[i+1][0]===p[0])||(T[i-1][1]===p[1]&&T[i+1][1]===p[1])))}
  this.dugum=this.noktalar(kok)}
 uzak([a,b]){a=this.U.get(a);b=this.U.get(b);if(a.ray||b.ray){const u=a.ray?b:a,r=a.ray||b.ray;return Math.abs(u.y-r.y)}return Math.abs(a.x-b.x)+Math.abs(a.y-b.y)}
 noktalar(kok){const S=new Map;this.yol.forEach((y,i)=>{if(!y)return;const n=kok(this.kab[i][0]);for(let j=1;j<y.length;j++){let[x0,y0]=y[j-1],[x1,y1]=y[j];const m=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))/5,dx=(x1-x0)/m,dy=(y1-y0)/m;for(let k=0;k<m;k++){const p=[x0+dx*k,y0+dy*k],q=[p[0]+dx,p[1]+dy];for(const[c,o]of[[p,q],[q,p]]){const a=n+'|'+c[0]+','+c[1];(S.get(a)||S.set(a,new Set).get(a)).add(o[0]+','+o[1])}}}});
  const L=[];for(const[a,s]of S)if(s.size>2)L.push(a.split('|')[1].split(',').map(Number));for(const r of this.ray||[])this.yol.forEach((y,i)=>{if(y&&this.kab[i].includes(r.id))L.push([y.at(-1)[0],r.y])});return L}
 kur(el){this.el=el;this.yolla();el.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.W} ${this.H}" role="group" aria-label="Devre şeması"><g data-g="zemin"></g><g data-g="kab"></g><g data-g="par"></g><g data-g="uc"></g><g data-g="dok"></g></svg>`;this.s=$('svg',el);this.G={};$$('[data-g]',this.s).forEach(g=>this.G[g.dataset.g]=g);
  const b=()=>{const w=el.clientWidth,k=Math.min(1.15,Math.max(.8,w/this.W));this.s.setAttribute('width',this.W*k);this.s.setAttribute('height',this.H*k)};b();this.ro=new ResizeObserver(b);this.ro.observe(el);
  /* parmak kalındır: dokunulan yere en yakın uç seçilir */
  this.s.addEventListener('click',e=>{if(!e.detail&&e.target.closest('[data-u]'))return;const r=this.s.getBoundingClientRect(),X=(e.clientX-r.left)/r.width*this.W,Y=(e.clientY-r.top)/r.height*this.H;let en=null,d=27;
   for(const u of this.U.values()){if(u.ray)continue;const v=Math.hypot(u.x-X,u.y+(u.d==='u'?-5:u.d==='d'?5:0)-Y);if(v<d){d=v;en=u.id}}if(!en)for(const q of this.ray||[])if(Math.abs(q.y-Y)<24)en=q.id;if(en){this.dokun(en);return}const k=e.target.closest('[data-k]');if(k)this.kabloSec(+k.dataset.k)});
  this.G.dok.addEventListener('keydown',e=>{const t=e.target.closest?.('[data-u]');if(t&&(e.key==='Enter'||e.key===' ')){e.preventDefault();this.dokun(t.dataset.u);$(`[data-u="${t.dataset.u}"]`,this.G.dok)?.focus()}});this.ciz(true)}
 kapat(){this.ro?.disconnect()}
 dokun(u){if(this.canli){this.uyar?.();return}if(this.sec===u)this.sec=null;else if(this.sec){const a=this.sec;this.sec=null;this.oneri=null;this.bagla(a,u);this.degisti?.()}else this.sec=u;titre();this.ciz(true)}
 kabloSec(i){if(this.canli)return;this.kab.splice(i,1);this.yolla();this.degisti?.();soyle('Kablo söküldü');this.ciz(true)}
 ciz(yapi){const S=this.renk?.()||{};if(yapi){
   this.G.zemin.innerHTML=(this.zemin||'')+(this.ray||[]).map(r=>`<path d="M14 ${r.y}H${this.W-14}" stroke="${r.renk}" stroke-width="5" stroke-linecap="round"/><text x="16" y="${r.y-9}" font-size="17" font-weight="600" fill="${r.renk}">${r.et}</text>`).join('');
   const bag=new Set(this.kab.flat());this.G.uc.innerHTML=[...this.U.values()].filter(u=>!u.ray).map(u=>`<circle class="t-uc ${this.sec===u.id?'sec':this.oneri?.includes(u.id)?'oneri':bag.has(u.id)||this.bosOlur?.(u)?'':'bos'}" cx="${u.x}" cy="${u.y}" r="${this.sec===u.id?8:5.5}"/>${u.ad?`<text x="${u.x+(u.d==='l'?-9:9)}" y="${u.y+(u.d==='u'?-5:u.d==='d'?14:-7)}" font-size="13.5" text-anchor="${u.d==='l'?'end':'start'}" fill="#59646a" stroke="#fdfdfa" stroke-width="4" paint-order="stroke">${u.ad}</text>`:''}`).join('')+(this.ray||[]).map(r=>this.sec===r.id||this.oneri?.includes(r.id)?`<path d="M14 ${r.y}H${this.W-14}" stroke="${this.sec===r.id?'#1b5ea6':'#2fce74'}" stroke-width="11" stroke-linecap="round" opacity=".6"/>`:'').join('');
   this.G.dok.innerHTML=this.yol.map((y,i)=>y?`<path class="kbt" data-k="${i}" d="${this.dy(y)}"/>`:'').join('')+(this.ray||[]).map(r=>`<rect data-u="${r.id}" x="0" y="${r.y-24}" width="${this.W}" height="42" fill="transparent" tabindex="0" role="button" aria-label="${r.et} rayı"/>`).join('')+[...this.U.values()].filter(u=>!u.ray).map(u=>`<circle data-u="${u.id}" cx="${u.x}" cy="${u.y+(u.d==='u'?-5:u.d==='d'?5:0)}" r="${this.tepki||21}" fill="transparent" tabindex="0" role="button" aria-label="${(u.p.ad||u.p.id)} ${u.ad}"/>`).join('')}
  this.G.kab.innerHTML=this.yol.map((y,i)=>y?`<path class="kb ${S.kab?.(this.kab[i][0])||''}" d="${this.dy(y)}"/>`:'').join('')+this.dugum.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#3b464c"/>`).join('');
  this.G.par.innerHTML=this.parca.map(p=>`<g transform="translate(${p.x} ${p.y})">${this.TIP[p.tip].ciz(p,this)}</g>`).join('')}
 dy(y){return'M'+y.map(p=>p.join(' ')).join('L')}
}
