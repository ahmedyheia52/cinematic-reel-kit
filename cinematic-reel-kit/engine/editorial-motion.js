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
   const variant=s.infographic||'ruler';
   if(variant==='multiply'){
     // A balance: the same deed weighed in an ordinary month and in a sacred one.
     const cx=540,pivotY=760,arm=330,tilt=0.20*ease(clamp(p/.7));
     const leftEnd=[cx-arm,pivotY-Math.sin(tilt)*0+ -0], rightEnd=[cx+arm,pivotY];
     const lY=pivotY-arm*Math.sin(tilt), rY=pivotY+arm*Math.sin(tilt);
     // pillar and base
     g.save();g.fillStyle=INK_;g.fillRect(cx-9,pivotY,18,520);g.fillRect(cx-150,pivotY+520,300,14);g.restore();
     line(g,cx-arm,lY,cx+arm,rY,INK_,6,.95);
     circle(g,cx,pivotY,16,AC,2,1,true);
     const pan=(x,y,label,heavy)=>{
       line(g,x,y,x,y+120,INK_,2,.7);
       g.save();g.beginPath();g.arc(x,y+120,86,0,Math.PI);g.strokeStyle=heavy?AC:INK_;g.lineWidth=heavy?7:4;g.globalAlpha=.95;g.stroke();g.restore();
       const dotN=heavy?9:3;
       for(let i=0;i<dotN;i++)circle(g,x-52+i*13,y+96,6,heavy?AC:INK_,1,.85,true);
       g.save();g.direction='rtl';g.textAlign='center';g.font='700 34px Naskh, Cairo';g.fillStyle=heavy?AC:INK_;g.globalAlpha=.95;
       g.fillText(label,x,y+258);g.restore();
     };
     pan(leftEnd[0],lY,'الذنب',false);
     pan(rightEnd[0],rY,'الأشهر الحرم',true);
     // the multiplier arrives with the line
     const m=ease(clamp((p-.55)/.35));
     if(m>0){g.save();g.globalAlpha=m;g.direction='rtl';g.textAlign='center';g.font='700 '+Math.round(96*m+24)+'px Ruqaa, Cairo';g.fillStyle=AC;g.fillText('×٣',cx+250,pivotY-190);g.restore()}
     for(let i=0;i<4;i++)line(g,150,1640+i*18,930,1640+i*18,AC,1,.14);
   }else if(variant==='months'){
     // Twelve months, four of them set apart as sacred.
     const cols=4,rows=3,tw=190,th=132,gx=30,gy=36,x0=(1080-(cols*tw+(cols-1)*gx))/2,y0=720;
     for(let i=0;i<12;i++){
       const c=i%cols,r=Math.floor(i/cols),x=x0+c*(tw+gx),y=y0+r*(th+gy);
       const sacred=[0,3,6,9].includes(i),on=ease(clamp((p-i*.05)/.3));
       g.save();g.globalAlpha=sacred?.92:.34;
       g.fillStyle=sacred?AC:INK_;
       g.fillRect(x,y,tw,th);
       g.globalAlpha=sacred?.95:.5;g.fillStyle=sacred?CREAM_:INK_;
       g.fillRect(x+14,y+th-22,tw-28,4);
       g.restore();
       if(sacred&&on>0){circle(g,x+tw/2,y+th/2,10+6*on,CREAM_,2,.9)}
     }
     line(g,x0,y0+rows*(th+gy)+6,x0+cols*tw+(cols-1)*gx,y0+rows*(th+gy)+6,INK_,2,.5);
   }else if(variant==='compass'){
     // Direction: a needle settles on the straight path.
     const cx=540,cy=1000,r=300;
     circle(g,cx,cy,r,INK_,2,.7);circle(g,cx,cy,r-26,AC,1,.35);
     for(let i=0;i<24;i++){const a=i*Math.PI*2/24,major=i%6===0;
       line(g,cx+Math.cos(a)*(r+6),cy+Math.sin(a)*(r+6),cx+Math.cos(a)*(r+(major?34:20)),cy+Math.sin(a)*(r+(major?34:20)),major?AC:INK_,major?3:1,.7)}
     const ang=-Math.PI/2+Math.sin(p*Math.PI*1.6)*.9;
     const nx=cx+Math.cos(ang)*(r-56),ny=cy+Math.sin(ang)*(r-56);
     line(g,cx,cy,nx,ny,AC,6,.95);
     circle(g,nx,ny,9,AC,1,1,true);circle(g,cx,cy,12,INK_,2,.9);
     for(let i=0;i<3;i++)line(g,cx-r*.5,cy+r+40+i*18,cx+r*.5,cy+r+40+i*18,AC,2,.35-i*.08);
   }
   ruler(g,135,1510,810,p,INK_);
   const base=1130;for(let i=0;i<5;i++){let amp=22+((i*13)%35),y=base+i*25;g.save();g.globalAlpha=.34;g.strokeStyle=i===2?RED:INK;g.lineWidth=1.4;g.beginPath();for(let x=0;x<=810;x+=8){let yy=y+Math.sin(x*.018+i*.7+p*4)*amp*(.3+p*.7);if(x===0)g.moveTo(135+x,yy);else g.lineTo(135+x,yy)}g.stroke();g.restore()}
 }
 if(kind==='editorial_motion')dots(g,p);
 g.restore();
}
export {editorial};
