/* Ortak parçalar: depo, yönlendirme, alt sayfa, butonlar */
const OA={sayfa:{},acik:null};
const $=(s,k=document)=>k.querySelector(s),$$=(s,k=document)=>[...k.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const ARK='oa-egitim-v3',D=(()=>{let v={};try{v=JSON.parse(localStorage.getItem(ARK))||{}}catch{}v.bitti??={};v.plc??={};
 return{bitti:k=>!!v.bitti[k],bitir(k){if(v.bitti[k])return false;v.bitti[k]=1;this.yaz();return true},al:(k,d)=>v[k]??d,koy(k,d){v[k]=d;this.yaz()},yaz(){try{localStorage.setItem(ARK,JSON.stringify(v))}catch{}},say:o=>Object.keys(v.bitti).filter(k=>k.startsWith(o)).length}})();
const ikon=d=>`<svg class="ik" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const IK={ev:'M4 11l8-7 8 7v9h-5v-6H9v6H4z',geri:'M15 5l-7 7 7 7',kapat:'M6 6l12 12M18 6L6 18',
 kumanda:'M12 2v6M12 22v-6M12 16L6 9M3 12h4',plc:'M4 4v16M20 4v16M4 9h4M11 9h4M8 6v6M11 6v6M15 9h5',hava:'M2 9h12v7H2zM8 9v7M14 12h8M5 16v4M11 16v4',robot:'M4 21h8M8 21v-5l5-7 6 2M13 9l-2-3M19 11l2-1M19 11l1 3',ders:'M4 4h7a1 1 0 0 1 1 1v15a2 2 0 0 0-2-2H4zM20 4h-7a1 1 0 0 0-1 1v15a2 2 0 0 1 2-2h6z'};
let sesT;function soyle(m){let e=$('#ses');if(!e){e=document.createElement('div');e.id='ses';e.setAttribute('role','status');document.body.append(e)}e.textContent=m;e.hidden=false;clearTimeout(sesT);sesT=setTimeout(()=>e.hidden=true,2600)}
function sayfaAc(baslik,ic,bagla){sayfaKapat();const o=document.createElement('div');o.id='ort';const s=document.createElement('section');s.id='sayfa';s.setAttribute('role','dialog');s.setAttribute('aria-label',baslik);s.tabIndex=-1;
 s.innerHTML=`<header><h2>${baslik}</h2><button aria-label="Kapat">${ikon(IK.kapat)}</button></header>`+ic;document.body.append(o,s);o.onclick=sayfaKapat;$('header button',s).onclick=sayfaKapat;bagla?.(s);s.focus({preventScroll:true});return s}
function sayfaKapat(){$('#ort')?.remove();$('#sayfa')?.remove()}
addEventListener('keydown',e=>{if(e.key==='Escape')sayfaKapat()});
/* basılı tutulan gerçek buton. tur: yayli | kalici | mantar | anahtar */
const titre=()=>{try{navigator.vibrate?.(10)}catch{}};
function butonHTML(b){return`<button class="btn ${b.tur==='mantar'?'mantar':b.tur==='anahtar'?'anahtar':''}" data-b="${b.id}" style="--r:${b.renk||'#2b3339'}" aria-pressed="false"><span class="g"><span class="k">${b.yaz||''}</span></span><span class="et">${b.et}</span></button>`}
const lambaHTML=l=>`<div class="lam" data-l="${l.id}" style="--r:${l.renk}"><span class="g"><span class="k"></span></span><span class="et">${l.et}</span></div>`;
function butonBagla(kok,liste,cb){for(const b of liste){const e=$(`[data-b="${b.id}"]`,kok);if(!e)continue;let v=false;const koy=x=>{if(v===x)return;v=x;e.classList.toggle('basik',v);e.setAttribute('aria-pressed',v);titre();cb(b.id,v)};
  if(b.tur==='mantar'||b.tur==='anahtar'||b.tur==='kalici')e.onclick=()=>koy(!v);
  else{e.onpointerdown=p=>{p.preventDefault();try{e.setPointerCapture(p.pointerId)}catch{}koy(true)};e.onpointerup=e.onpointercancel=e.onlostpointercapture=()=>koy(false);e.onkeydown=k=>{if((k.key===' '||k.key==='Enter')&&!k.repeat){k.preventDefault();koy(true)}};e.onkeyup=k=>{if(k.key===' '||k.key==='Enter')koy(false)};e.oncontextmenu=c=>c.preventDefault()}
  e.koy=koy}}
/* yönlendirme: #bolum/param */
const BOLUM=[['kumanda','Kumanda'],['plc','PLC'],['hava','Pnömatik'],['robot','Robot'],['ders','Dersler']];
function yonel(){const[b,...p]=decodeURIComponent(location.hash.slice(1)).split('/');const ad=OA.sayfa[b]?b:'giris';OA.acik?.kapat?.();sayfaKapat();const y=$('#yer');y.innerHTML='';scrollTo(0,0);
 $$('#alt a').forEach(a=>a.getAttribute('href')==='#'+ad?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 const g=$('#geri');g.href=ad==='giris'?'../':p[0]?'#'+ad:'#';g.innerHTML=ikon(ad==='giris'?IK.ev:IK.geri);g.setAttribute('aria-label',ad==='giris'?'Ana panele dön':'Geri');
 baslik('Otomasyon Akademi');OA.acik=OA.sayfa[ad];OA.acik.ac(y,p.join('/'))}
function baslik(t){$('#ust strong').textContent=t;document.title=t==='Otomasyon Akademi'?'Eğitim | Otomasyon Akademi':t+' | Otomasyon Akademi'}
const klemens=(on,L)=>`<ul class="klemens">${L.map(g=>`<li><a href="#${on}/${g.id}" class="${D.bitti(on+':'+g.id)?'ok':''}"><b>${g.no}</b><span><strong>${g.ad}</strong><small>${g.kisa}</small></span><i aria-label="${D.bitti(on+':'+g.id)?'tamamlandı':'bekliyor'}"></i></a></li>`).join('')}</ul>`;
