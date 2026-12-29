/* Helikopter görevlerini baştan sona oyuncu gibi uçuran sınama pilotu: yalnız çubuğu ve kolu oynatır. oyun.cjs heli bölümü sayfada çalıştırır. */
export const pilot=([id,kolay,cek])=>{const Y=OYUN,k=Y.kum;Y.K.kolay=kolay;Y.K.gorev=id;Y.K.sec.ucak='heli';Object.assign(Y.K.sec,Y.GOREV.find(q=>q.id===id).oner);Y.uc();k.oku=function(){};const O=Y.O,U=O.U,cl=(x,a,b)=>Math.min(b,Math.max(a,x));for(let i=0;i<30*400&&!O.son&&!U.bitti;i++){
 let h=null,hy=0,vin=false;if(id==='kurtar'){const a=O.L[O.n];if(a){h=a.p;hy=a.p.y+15;vin=true;}else{h=O.us;hy=h.y;}}else{h=O.h;hy=h.y;}
 const dx=h.x-U.p.x,dz=h.z-U.p.z,d=Math.hypot(dx,dz),yon=(Math.atan2(dx,-dz)*57.2958+360)%360,f=((yon-U.aci().yon+540)%360)-180,v=Math.hypot(U.v.x,U.v.z);let x=0,y=0,g=.5;
 if(U.yerde&&(vin||d>12)){g=1;}
 else{ if(d>12){x=cl(f/25,-1,1);const ist=cl((d-6)*.11,1.5,72);if(Math.abs(f)<30)y=cl(ist/72+(ist-v)*.02,-1,1);} 
  if(cek&&d<14)y=x=0; else if(d<=12&&d>1.2){const a=U.aci().yon/57.2958,on=dx*Math.sin(a)-dz*Math.cos(a),ya=dx*Math.cos(a)+dz*Math.sin(a);y=cl(on*.3/(on>0?72:11)*1.2,-.4,.12);k.r=cl(ya*.3/9,-.5,.5);}
  const he=d>120?Math.max(hy+45,U.p.y-U.yuk+45):d>12?hy+20:hy;const e=he-U.p.y;g=d<=12&&!vin?0:Math.abs(e)<2?.5:.5+cl(e*.06,-.5,.5);}
 if(d>12||!vin&&cek)k.r=0;k.x=x;k.y=y*((Y.K.yk)?1:-1);k.gazKoy(g);Y.fizik(1/30);}
 delete k.oku;return { ok: O.son?.ok, r: O.son?.r, kaza: U.bitti, n: O.n };};
