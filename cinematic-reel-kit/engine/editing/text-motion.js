// Word intact: no glyph splitting, preserving Arabic shaping and legibility.
export const MOTIONS=['classic','still','fade','fade_up','focus_in','weight_drop','scale_hit','soft_shake','light_sweep','word_hold','ink_reveal','mask_wipe','breath','float_in','phrase_replace','word_highlight','quiet_reveal','caption_hold'];
const cl=x=>Math.min(1,Math.max(0,x)),ease=x=>1-(1-cl(x))**3;
export function wordMotion(name,t,at,big,boxed){
 const p=ease((t-at+.04)/.28),q=1-p,age=Math.max(0,t-at);
 let y=0,x=0,scale=1,blur=0,alpha=p,glow=1;
 switch(name){
 case 'caption_hold':case 'still':case 'word_hold':alpha=t>=at?1:0;break;
 case 'fade':break;
 case 'quiet_reveal':alpha=p;y=q*8;break;
 case 'word_highlight':scale=1+Math.sin(Math.PI*cl(age/.44))*.028;glow=1+.40*Math.sin(Math.PI*cl(age/.55));break;
 case 'fade_up':y=q*24;break;
 case 'focus_in':blur=q*12;break;
 case 'weight_drop':y=-q*36;scale=1+q*.055;break;
 case 'scale_hit':scale=1+q*.085;break;
 case 'soft_shake':x=Math.sin(age*24)*Math.exp(-age*10)*4*p;break;
 case 'light_sweep':glow=1+.65*Math.sin(Math.PI*cl(age/.6));break;
 case 'ink_reveal':blur=q*3;alpha=p*p;break;
 case 'mask_wipe':break; // clipped as an intact word by the text renderer
 case 'breath':scale=1+.008*Math.sin(age*2)*p;break;
 case 'float_in':y=q*15;scale=1-q*.035;break;
 case 'phrase_replace':y=q*12;break;
 default:{const a=ease((t-at+.1)/.3);return {alpha:cl(a*1.3),y:boxed?0:(1-a)*(big?46:26),scale:big&&!boxed?1+.16*(1-a):1,blur:(1-a)*22,x:0,glow:1,reveal:1};}
 }
 return {alpha:cl(alpha*1.2),x,y:boxed?0:y,scale:boxed?1:scale,blur,glow,reveal:name==='mask_wipe'?p:1};
}
