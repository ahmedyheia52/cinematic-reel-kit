// Pure maths and canvas helpers shared by the flat engine. No 3D.
export const GW=1080,GH=1240;
export const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
export const out3=x=>1-Math.pow(1-cl(x),3),out5=x=>1-Math.pow(1-cl(x),5),io=x=>{x=cl(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2};
export const back=x=>{x=cl(x);const c=1.9;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
export const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
export const PAL={accent:'#A8431F',light:'#FF9A57',cream:'#F3EDDF',ink:'#0B0A08'};
