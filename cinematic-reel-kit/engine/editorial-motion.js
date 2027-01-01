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
 if(kind==='speaker_focus'&&!s.infographic){
   const x=155,y=420,w=770,h=930,k=42;
   for(const [xx,yy,sx,sy] of [[x,y,1,1],[x+w,y,-1,1],[x,y+h,1,-1],[x+w,y+h,-1,-1]]){line(g,xx,yy,xx+sx*k,yy,RED,4,.82);line(g,xx,yy,xx,yy+sy*k,RED,4,.82)}
   circle(g,540,885,238,CREAM,1,.35);circle(g,540,885,244,RED,2,.55);
 }
 if((kind==='editorial_motion'||kind==='hybrid')&&!s.infographic){
   const r=210+Math.sin(p*Math.PI)*14;circle(g,540,890,r,RED,5,.75);circle(g,540,890,r+18,RED,1,.5);
   for(let i=0;i<56;i++){let a=i*Math.PI*2/56;let major=i%4===0;let r1=r+25,r2=r+(major?52:36);line(g,540+Math.cos(a)*r1,890+Math.sin(a)*r1,540+Math.cos(a)*r2,890+Math.sin(a)*r2,major?RED:INK,major?3:1,.65)}
   // restrained floating registration dots
   for(let i=0;i<7;i++){let a=i*Math.PI*2/7+p*.3;circle(g,540+Math.cos(a)*(r+65),890+Math.sin(a)*(r+65),3,RED,1,.75,true)}
 }
 if(kind==='infographic_motion'||s.infographic){
   const variant=['multiply','months','referent','timeline','repeat','count'].includes(s.infographic)?s.infographic:'ruler';
   const C=s.composition||{};
   if(variant==='timeline'){
     // Two runs of marks on one baseline, a seam between them that opens on cue.
     const groups=(C.groups||[]).slice(0,2);if(groups.length===2){
       const base=1010,right=930,step=12.6,t0=Math.max(0,C.cue||0);
       const age=Math.max(0,u-t0),gap=118*ease(clamp(age/.9));
       const a=[],b=[];for(let i=0;i<(groups[0].count||0);i++)a.push(right-i*step);
       for(let i=0;i<(groups[1].count||0);i++)b.push((a[a.length-1]??right)-gap-i*step);
       if(a.length&&b.length)line(g,b[b.length-1],base,a[0],base,INK_,2,.55);
       const run=(xs,mark)=>{xs.forEach((x,i)=>{const h=i%5===0?26:12;line(g,x,base-h/2,x,base+h/2,i===mark?AC:INK_,i===mark?4:1,.85)})};
       run(a,a.length-1);run(b,0);
       g.save();g.direction='rtl';g.textAlign='center';g.font='600 40px Cairo, Ruqaa';g.fillStyle=INK_;g.globalAlpha*=.9;
       if(a.length)g.fillText(groups[0].label||'',a[Math.floor(a.length/2)],base+72);
       if(b.length)g.fillText(groups[1].label||'',b[Math.floor(b.length/2)],base+72);g.restore();
       if(a.length&&b.length){const x1=a[a.length-1],x2=b[0];
         line(g,x1,base-26,x1,base-46,AC,2,.9);line(g,x2,base-26,x2,base-46,AC,2,.9);
         if(gap>6){g.save();g.strokeStyle=AC;g.lineWidth=2;g.globalAlpha*=.9;g.beginPath();
           g.moveTo(x1,base+108);g.lineTo(x1,base+142);g.lineTo(x2,base+142);g.lineTo(x2,base+108);g.stroke();g.restore()}}
     }
   }
   if(variant==='repeat'){
     // The same phrase set twice on a plate, the second larger, one bracket, one qualifier.
     const t0=Math.max(0,C.cue||0),age=Math.max(0,u-t0),first=ease(clamp(age/.4)),second=ease(clamp((age-.35)/.5));
     g.save();g.globalAlpha*=.5;g.strokeStyle=INK_;g.lineWidth=2;g.strokeRect(96,392,888,1160);g.restore();
     if(C.phrase){g.save();g.direction='rtl';g.textAlign='center';g.fillStyle=INK_;
       g.globalAlpha*=first*.55;g.font='700 52px Ruqaa, Cairo';g.fillText(C.phrase,540,760);
       g.globalAlpha*=(second/(first||1));g.fillStyle=INK_;g.font='700 92px Ruqaa, Cairo';g.fillText(C.phrase,540,952);g.restore()}
     const top=1032,bot=1164,x=946,arm=44,grow=ease(clamp((age-.5)/.5));
     line(g,x,top,x,top+(bot-top)*grow,INK_,2,.8);
     if(grow>.55){line(g,x,top,x-arm,top,INK_,2,.8);line(g,x,bot,x-arm,bot,INK_,2,.8)}
     if(C.qualifier&&grow>.9){g.save();g.direction='rtl';g.textAlign='right';g.font='700 44px Cairo, Ruqaa';
       g.fillStyle=AC;g.globalAlpha*=ease(clamp((age-.8)/.4));g.fillText(C.qualifier,x-arm,1232);g.restore()}
   }
   if(variant==='count'){
     // Marks counted onto one baseline, a brace carrying the number, the source beneath.
     const n=Math.max(1,Math.min(40,C.count||12)),t0=Math.max(0,C.cue||0),age=Math.max(0,u-t0);
     const base=1080,left=186,span=708,step=span/Math.max(1,n-1);
     for(let i=0;i<n;i++){
       const on=ease(clamp((age-i*.045)/.16));if(on<=0)continue;
       const x=left+span-i*step;g.save();g.globalAlpha*=on;line(g,x,base-34,x,base+34,INK_,i%3===0?3:1.6,.85);g.restore();
     }
     line(g,left,base,left+span,base,INK_,2,.5);
     const br=ease(clamp((age-(n*.045+.15))/.3));
     if(br>0){const x2=left+span-span*br;line(g,left+span,base-86,x2,base-86,AC,3,.9);
       if(br>.9){line(g,left,base-86,left,base-56,AC,3,.9);line(g,left+span,base-86,left+span,base-56,AC,3,.9)}}
     if(C.label&&br>.9){g.save();g.direction='rtl';g.textAlign='center';g.font='700 44px Cairo, Ruqaa';
       g.fillStyle=AC;g.globalAlpha*=ease(clamp((age-(n*.045+.45))/.3));g.fillText(C.label,540,base-118);g.restore()}
     if(C.attribution&&br>.9){g.save();g.globalAlpha*=ease(clamp((age-(n*.045+.5))/.3))*.75;
       g.strokeStyle=INK_;g.lineWidth=2;g.beginPath();g.roundRect(410,1180,260,64,12);g.stroke();g.restore();
       g.save();g.direction='rtl';g.textAlign='center';g.font='600 32px Cairo';g.fillStyle=INK_;
       g.globalAlpha*=ease(clamp((age-(n*.045+.5))/.3));g.fillText(C.attribution,540,1224);g.restore()}
   }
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
     // One month named twice: the ordinary naming and the great naming stand on one baseline, and a scale reads the rise.
     const grow=1+ease(clamp((p-.24)/.46))*2.0,base=1680,small=240,big=small*grow;
     line(g,120,base,980,base,INK_,4,.85);
     // the scale the rise is read against
     for(let i=0;i<=15;i++){const y=base-i*48,major=i%4===0;
       line(g,120,y,120+(major?30:14),y,INK_,major?2.5:1.5,major?.55:.3)}
     // the great naming rises from the baseline
     g.save();g.fillStyle=AC;g.globalAlpha=.94;g.fillRect(400,base-big,260,big);g.restore();
     g.save();g.direction='rtl';g.textAlign='center';g.fillStyle=CREAM_;g.font='700 '+Math.round(48+(big-small)/small*22)+'px Naskh, Cairo';
     g.fillText('عظيم',530,base-big/2+22);g.restore();
     // the ordinary naming sits beside it on the same baseline
     g.save();g.direction='rtl';g.textAlign='center';g.globalAlpha=.95;g.strokeStyle=INK_;g.lineWidth=4;
     g.strokeRect(700,base-small,260,small);
     g.fillStyle=INK_;g.font='700 52px Naskh, Cairo';g.fillText('حرام',830,base-small/2+18);g.restore();
     // the rise, marked on the scale
     line(g,150,base-big,400,base-big,AC,2.5,.75);
     line(g,120,base-big,400,base-big,AC,1,.2);
     line(g,120,base-small,700,base-small,INK_,1.5,.28);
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
