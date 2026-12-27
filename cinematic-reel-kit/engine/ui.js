const W=1860,H=1200,g=document.getElementById('c').getContext('2d',{willReadFrequently:true}),J=await(await fetch('/project.json')).json(),AU=J.auto,DV=J.device||{},Y=(J.palette||{}).light||'#F0793A';
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),out=x=>1-Math.pow(1-cl(x),3);
const WV=await(await fetch('/wave.json')).json(),F=AU.fps,N=AU.total,T=N/F;
await Promise.all([400,600,700,900].flatMap(w=>[document.fonts.load(w+' 30px Cairo','ملف'),document.fonts.load(w+' 30px Cairo','Ab')]));
const mapT=z=>{for(const[a,b,o]of AU.segs)if(z*F<b)return(o+Math.max(0,z*F-a))/F;return AU.speech/F},SS=J.scenes,K=SS.length,S=[...SS.map((q,i)=>i?mapT(q.at):0),T],SY=q=>!q?380:q.footage=='full'||q.footage=='cutout'?(q.footage=='full'?60:560):q.footage=='card'?540:380;
if(J.outro)S.splice(K,1,(AU.speech+Math.round((AU.tail||0)*F))/F,T);const KN=S.length-1;
const EN=DV.lang?DV.lang=='en':!/[\u0600-\u06FF]/.test(JSON.stringify(SS)),LT=EN?{e:'Edit',a:'Edit this video',d:'Scene ready',w:'Building scene…',r:'Reply…',o:'Original'}:{e:'المونتاج',a:'منتج الفيديو ده',d:'المشهد اتركّب',w:'بركّب المشهد…',r:'اكتب ردك…',o:'الأصل'};
const im=async u=>createImageBitmap(await(await fetch(u)).blob());
const TH=await Promise.all([...Array(KN)].map((_,i)=>im(`/u/r/${Math.min(N-1,Math.round((S[i]+(S[i+1]-S[i])*.75)*F))}.jpg`)));
const RR=(x,y,w,h,r,c)=>{g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()};
const tx=(s,x,y,z,k,c,a='right',d)=>{d=d||(/[\u0600-\u06FF]/.test(s)?'rtl':'ltr');g.direction=d;g.textAlign=a;g.font=`${k} ${z}px Cairo`;g.fillStyle=c;g.fillText(s,x,y)};
const clip=(i,x,y,w,h,r,sx,sy,sw,sh)=>{g.save();g.beginPath();g.roundRect(x,y,w,h,r);g.clip();g.drawImage(i,sx,sy,sw,sh,x,y,w,h);g.restore()};
const M=(DV.chat||[]).map(c=>{const i=Math.min(KN,Math.max(1,c.scene||1))-1;return[c.at??(S[i]+(c.delay??.2)),[].concat(c.lines||c.text||''),i,c.note]});
window.frame=async n=>{n=Math.min(n,N-1);const t=n/F;const[R,O]=await Promise.all([im(`/u/r/${n}.jpg`),im(`/u/s/${n}.jpg`)]);const cur=S.findLastIndex(s=>t>=s);
 g.fillStyle='#0e0c0b';g.fillRect(0,0,W,H);
 tx(LT.e,1830,40,26,700,'#cfc6ba');tx('Claude',30,40,26,700,'#cfc6ba','left','ltr');
 // chat
 RR(24,62,620,986,26,'#1f1c1a');g.fillStyle='#e07a4e';g.beginPath();g.arc(66,112,14,0,7);g.fill();tx('Claude',94,126,40,700,'#fff','left','ltr');tx(DV.model||'',616,124,30,400,'#9b968b','right','ltr');g.fillStyle='#35302c';g.fillRect(24,150,620,2);
 g.save();g.beginPath();g.rect(24,154,620,756);g.clip();
 const bl=[{t:-1,h:160,d:y=>{RR(48,y,250,50,12,'#35302c');tx(DV.file||'clip.mov',66,y+35,28,600,'#ddd6c8','left','ltr');{const q=DV.ask||LT.a;g.font='600 35px Cairo';const w=Math.min(540,g.measureText(q).width+48);RR(620-w,y+64,w,72,18,'#0b0a09')}tx(DV.ask||LT.a,596,y+112,35,600,'#fff')}}];
 M.forEach(([a,ls,i,nt])=>bl.push({t:a,h:ls.length*50+92,d:(y,u)=>{ls.forEach((l,k)=>{const c=Math.floor(cl(u/.5-k*.8)*l.length);tx(l.slice(0,c),620,y+38+k*50,36,600,'#f3ede2')});const q=y+ls.length*50+6,dn=u>1.1;if(u>.35){tx(nt?nt:dn?LT.d:LT.w,dn?620:582,q+36,28,400,'#9a938a');if(!dn){g.save();g.translate(608,q+27);g.rotate(u*6);g.strokeStyle='#e07a4e';g.lineWidth=5;g.beginPath();g.arc(0,0,10,0,4.4);g.stroke();g.restore()}clip(TH[i],48,q-34,104,88,12,0,SY(SS[i]),720,609)}}}));
 let vis=0;bl.forEach(b=>{b.p=out((t-b.t)/.4);vis+=b.h*b.p});let y=176-Math.max(0,vis-726);bl.forEach(b=>{if(b.p>0){g.globalAlpha=b.p;b.d(y,t-b.t);y+=b.h*b.p}});g.globalAlpha=1;g.restore();
 RR(46,926,576,102,20,'#2b2724');tx(LT.r,600,988,32,400,'#857e74');RR(64,956,40,40,10,'#474039');g.fillStyle='#fff';g.fillRect(77,969,14,14);
 // original
 tx(LT.o,1206,112,38,700,'#fff');tx(DV.originalLabel||'',676,110,28,400,'#9a938a','left','ltr');{const k=540/916,ow=O.width,oh=O.height,w=Math.min(ow,oh*k),h=w/k;clip(O,668,132,540,916,22,(ow-w)*(DV.originalFocus??.5),(oh-h)/2,w,h)};
 // result
 g.save();g.shadowColor='rgba(255,255,255,.35)';g.shadowBlur=44;RR(1238,62,598,986,28,Y);g.restore();clip(R,1244,68,586,974,23,0,42,720,1196);
 // timeline
 RR(24,1066,1812,118,16,'#1b1816');const x0=44,x1=1816,px=x0+(x1-x0)*t/T;for(let i=0;i<=cur;i++){const a=x0+(x1-x0)*S[i]/T,b=Math.min(px,x0+(x1-x0)*S[i+1]/T);RR(a+2,1078,Math.max(1,b-a-4),38,7,i==cur?Y:(J.palette||{}).accent||'#7d3a1c')}
 WV.forEach((v,i)=>{const x=x0+(x1-x0)*i/240,h=4+v*48;g.fillStyle=x<px?Y:'#4b443e';g.fillRect(x,1149-h/2,4.4,h)});g.fillStyle='#fff';g.fillRect(px-2.5,1070,5,110);g.beginPath();g.arc(px,1072,9,0,7);g.fill();
 R.close();O.close();return g.canvas.toDataURL('image/jpeg',.95)};
window.READY=1;
