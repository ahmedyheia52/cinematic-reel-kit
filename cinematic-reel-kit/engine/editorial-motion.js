// V10 lightweight editorial motion layer. Canvas 2D only; no new runtime dependency.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const RED='#C8102E',BURGUNDY='#3A0714',CREAM='#F2EBDD',INK='#171416',MUTED='#B9AE9C';
function line(g,x1,y1,x2,y2,color=RED,w=2,a=1){g.save();g.globalAlpha=a;g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();g.restore()}
function circle(g,x,y,r,color=RED,w=3,a=1,fill=false){g.save();g.globalAlpha=a;g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.arc(x,y,r,0,Math.PI*2);if(fill){g.fillStyle=color;g.fill()}else g.stroke();g.restore()}
function ruler(g,x,y,width,t,color=INK){line(g,x,y,x+width,y,color,2,.75);for(let i=0;i<=40;i++){let xx=x+width*i/40,h=i%5===0?24:10;line(g,xx,y-h/2,xx,y+h/2,i%5===0?RED:color,i%5===0?2:1,.6)}let p=ease(t)*width;circle(g,x+p,y,12,RED,2,1,true);line(g,x+p,y+12,x+p,y+38,RED,2,.9)}
function dots(g,t){for(let i=0;i<34;i++){let x=65+(i*137)%950,y=260+((i*83)%1350),phase=(t*1.1+i*.37)%1,r=2+4*phase;circle(g,x,y,r,i%3?RED:CREAM,1,.12+.5*phase,true)}}
function editorial(g,s,t,u,pal){const kind=s.visualStyle||'cinematic_3d';const AC=(pal&&pal.accent)||RED,CREAM_=(pal&&pal.cream)||CREAM,INK_=(pal&&pal.ink)||INK;if(!['editorial_motion','infographic_motion','speaker_focus','hybrid'].includes(kind))return;
 const p=clamp(u/Math.max(.8,(s._e-s._t)),0,1),enter=ease(p/.22),exit=1-ease((p-.84)/.16);g.save();g.globalAlpha=clamp(enter*exit);
 // fine editorial frame and moving registration marks
 line(g,58,172,1022,172,kind==='infographic_motion'?INK:RED,2,.55);line(g,58,1748,1022,1748,INK,1,.28);
 for(let i=0;i<9;i++){let x=80+i*115;line(g,x,164,x,180,INK,1,.42)}
 if(kind==='speaker_focus'){
   const x=155,y=420,w=770,h=930,k=42;
   for(const [xx,yy,sx,sy] of [[x,y,1,1],[x+w,y,-1,1],[x,y+h,1,-1],[x+w,y+h,-1,-1]]){line(g,xx,yy,xx+sx*k,yy,RED,4,.82);line(g,xx,yy,xx,yy+sy*k,RED,4,.82)}
   circle(g,540,885,238,CREAM,1,.35);circle(g,540,885,244,RED,2,.55);
 }
 if(kind==='editorial_motion'||kind==='hybrid'){
   const r=210+Math.sin(p*Math.PI)*14;circle(g,540,890,r,RED,5,.75);circle(g,540,890,r+18,RED,1,.5);
   for(let i=0;i<56;i++){let a=i*Math.PI*2/56;let major=i%4===0;let r1=r+25,r2=r+(major?52:36);line(g,540+Math.cos(a)*r1,890+Math.sin(a)*r1,540+Math.cos(a)*r2,890+Math.sin(a)*r2,major?RED:INK,major?3:1,.65)}
   // restrained floating registration dots
   for(let i=0;i<7;i++){let a=i*Math.PI*2/7+p*.3;circle(g,540+Math.cos(a)*(r+65),890+Math.sin(a)*(r+65),3,RED,1,.75,true)}
 }
 if(kind==='infographic_motion'){
   const variant=['multiply','months','referent'].includes(s.infographic)?s.infographic:'ruler';
   if(variant==="ruler"){const base=1290;for(let i=0;i<5;i++){let amp=22+((i*13)%35),y=base+i*25;g.save();g.globalAlpha=.34;g.strokeStyle=i===2?RED:INK;g.lineWidth=1.4;g.beginPath();for(let x=0;x<=810;x+=8){let yy=y+Math.sin(x*.018+i*.7+p*4)*amp*(.3+p*.7);if(x===0)g.moveTo(135+x,yy);else g.lineTo(135+x,yy)}g.stroke();g.restore()}}
   if(variant==='multiply'){
     // The same deed weighed in an ordinary month and in a sacred month: three, then three times three.
     const cx=540,pivotY=800,arm=372,tilt=0.19*ease(clamp(p/.65));
     const lY=pivotY-arm*Math.sin(tilt),rY=pivotY+arm*Math.sin(tilt);
     g.save();g.fillStyle=INK_;g.fillRect(cx-11,pivotY,22,600);g.fillRect(cx-190,pivotY+600,380,16);g.restore();
     line(g,cx-arm,lY,cx+arm,rY,INK_,7,.95);
     circle(g,cx,pivotY,18,AC,2,1,true);
     const pan=(x,y,heavy,sub,dots)=>{
       const rim=y+120;
       line(g,x,y,x,rim,INK_,2,.7);
       g.save();g.beginPath();g.arc(x,rim,104,0,Math.PI);g.strokeStyle=heavy?AC:INK_;g.lineWidth=heavy?8:4;g.globalAlpha=.95;g.stroke();g.restore();
       for(let i=0;i<dots;i++){const row=Math.floor(i/3),col=i%3;circle(g,x-30+col*30,rim-40-row*26,8,heavy?AC:INK_,1,.88,true)}
       g.save();g.direction='rtl';g.textAlign='center';
       g.font='700 40px Naskh, Cairo';g.fillStyle=INK_;g.globalAlpha=.97;g.fillText('الذنب',x,rim+152);
       g.font='400 27px Naskh, Cairo';g.globalAlpha=.8;g.fillText(sub,x,rim+190);g.restore();
     };
     pan(cx-arm,lY,false,'شهر عادي',3);
     pan(cx+arm,rY,true,'شهر حرام',9);
     // the multiplier is part of the heavier pan's label, not an ornament on the page
     const m=ease(clamp((p-.18)/.3));
     if(m>0){g.save();g.globalAlpha=m;g.direction='rtl';g.textAlign='center';g.font='700 '+Math.round(62+22*m)+'px Ruqaa, Cairo';g.fillStyle=INK_;
       g.fillText('×٣',cx+arm-190,rY+112);g.restore()}
     for(let i=0;i<4;i++)line(g,150,1660+i*18,930,1660+i*18,AC,1,.14);
   }else if(variant==='months'){
     // A sacred month means a great month: one month named twice on one measured scale.
     const grow=1+ease(clamp((p-.24)/.46))*1.9,base=1680,small=240,big=small*grow;
     // the scale the second naming is read against
     for(let i=0;i<=18;i++){const y=base-i*48,major=i%4===0;
       line(g,140,y,140+(major?34:16),y,INK_,major?2.5:1.5,major?.6:.35)}
     line(g,140,base,140,base-18*48,INK_,2,.5);
     // the ordinary naming, sitting on the same baseline
     g.save();g.direction='rtl';g.textAlign='center';g.globalAlpha=.92;g.strokeStyle=INK_;g.lineWidth=4;
     g.strokeRect(700,base-small,260,small);
     g.fillStyle=INK_;g.font='700 52px Naskh, Cairo';g.fillText('حرام',830,base-small/2+18);g.restore();
     line(g,150,base-small,700,base-small,INK_,1.5,.35);
     // the great naming, measured against it
     g.save();g.fillStyle=AC;g.globalAlpha=.94;g.fillRect(260,base-big,260,big);g.restore();
     g.save();g.direction='rtl';g.textAlign='center';g.fillStyle=CREAM_;g.font='700 '+Math.round(48+(big-small)/small*26)+'px Naskh, Cairo';
     g.fillText('عظيم',390,base-big/2+22);g.restore();
     line(g,150,base-big,260,base-big,AC,2,.6);
     line(g,260,base-big,520,base-big,AC,1,.25);
     const a=ease(clamp((p-.12)/.26));
     if(a>0){const x1=690,x2=578;
       line(g,x1,base-small/2,x2,base-small/2,AC,6,.95*a);
       line(g,x2,base-small/2,x2+30,base-small/2-24,AC,6,.95*a);
       line(g,x2,base-small/2,x2+30,base-small/2+24,AC,6,.95*a)}
   }else if(variant==='referent'){
     // The pronoun in its own clause, followed to the four months it refers to, with the reading that says so.
     const clause='فلا تظلموا فيهن',word='فيهن',font='400 66px Naskh, Cairo';
     let total=clause.length*28,span=word.length*30;
     try{g.save();g.font=font;total=g.measureText(clause).width;span=g.measureText(word).width;g.restore()}catch(e){}
     const right=960,x0=right-total,by=1000,mid=x0+span/2,k=ease(clamp(p/.5));
     g.save();g.direction='rtl';g.textAlign='right';g.fillStyle=INK_;g.globalAlpha=.94;g.font=font;g.fillText(clause,right,974);g.restore();
     // the bracket sits under the pronoun only
     g.save();g.strokeStyle=AC;g.lineWidth=4;g.globalAlpha=.9*k;
     line(g,x0+10,by,x0+span-10,by,AC,4,.9*k);
     line(g,x0+10,by,x0+10,by+20,AC,4,.9*k);line(g,x0+span-10,by,x0+span-10,by+20,AC,4,.9*k);
     line(g,mid,by+20,mid,by+150,AC,4,.9*k);g.restore();
     circle(g,mid,by+150,9,AC,1,.9*k,true);
     // what the pronoun holds: the four sacred months
     g.save();g.direction='rtl';g.textAlign='center';g.fillStyle=INK_;g.globalAlpha=.97*k;g.font='700 64px Naskh, Cairo';
     g.fillText('الأشهر الحرم',mid,by+236);g.restore();
     for(let i=0;i<4;i++){g.save();g.fillStyle=AC;g.globalAlpha=.92*k;g.fillRect(mid-96+i*52,by+266,34,34);g.restore()}
     g.save();g.direction='rtl';g.textAlign='center';g.globalAlpha=.75*k;g.fillStyle=INK_;g.font='400 34px Naskh, Cairo';
     g.fillText('أربعة حرم',mid,by+372);g.restore();
     line(g,150,1580,930,1580,INK_,1.5,.22*k);
     g.save();g.direction='rtl';g.textAlign='center';g.globalAlpha=.75*k;g.fillStyle=INK_;g.font='400 34px Naskh, Cairo';
     g.fillText('قول بعض المفسرين',540,1636);g.restore();
   }
   if(variant==="ruler")ruler(g,135,1510,810,p,INK_);
 }
 if(kind==='editorial_motion')dots(g,p);
 g.restore();
}
export {editorial};
