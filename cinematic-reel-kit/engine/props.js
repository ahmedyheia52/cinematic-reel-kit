// Prop library. Each prop: {build(o)->st , draw(st,u,q,o), halo?(u,q)->0..1, mask?:1, flat?:1}
//  u = seconds since the scene started.  q[i] = seconds since cue i (negative = not yet).  o = scene.opts
//  Draw inside the camera view: visible box is about 4.6 wide x 5.3 high at z=0 (fov 30, z 10). Keep content within 4.0 x 4.6.
import {THREE,cl,lerp,out3,out5,io,back,V,mat,mesh,rb,stage,tex,RR,T,PAL,ACC,GLOW,INK,CHROME,CREAM,GOLD,STONE,rock} from './core3d.js';
const c0=(q,d)=>q.length?q[0]:d;
const paper=(title,dark,body)=>{const d=tex(720,960),g=d.g;g.fillStyle='#fffefa';g.fillRect(0,0,720,960);RR(g,0,0,720,250,0,dark?PAL.ink:PAL.accent);T(g,title,360,176,title.length>5?110:150,900,dark?PAL.light:'#fff','center');
 if(body=='code'){g.font='700 46px monospace';g.direction='ltr';g.textAlign='left';[['<html>',0],['<h1>',1],['<div>',1],['<script>',2],['</div>',1],['</html>',0]].forEach(([s,i],n)=>{g.fillStyle=PAL.ink;g.fillText(s,70+i*60,350+n*94);RR(g,310+i*60,322+n*94,(260-i*40)*(n%2?.7:1),26,13,n==3?PAL.accent:'#ddd6c6')})}
 else for(let n=0;n<9;n++)RR(g,70+(n%4==3?200:0),320+n*62,n%4==3?380:580,24,12,'#d9d2c2');d.t.needsUpdate=true;return d};
function sheet(w,h,a,b){const G=new THREE.Group();for(const s of[1,-1]){const g=new THREE.PlaneGeometry(w,h,24,1),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,s*(.14*Math.cos(p.getX(i)/w*3)-.1)+(s<0?.01:0));g.computeVertexNormals();const m=mesh(g,new THREE.MeshBasicMaterial({map:(s>0?a:b).t,color:0xf4f4f4}));if(s<0)m.rotation.y=Math.PI;G.add(m)}return G}
function slab(st,w,h,tw,th){const G=new THREE.Group(),t=tex(tw,th);G.add(mesh(rb(w+.16,h+.16,.24,.11),mat(0x1b1a16,.6,.3)),mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t.t}),[0,0,.125]));st.s.add(G);st.G=G;st.t=t;return st}
function bar(g,w,url){RR(g,0,0,w,86,0,'#23211c');['#6b675c','#6b675c',PAL.light].forEach((c,i)=>{g.fillStyle=c;g.beginPath();g.arc(44+i*36,43,11,0,7);g.fill()});RR(g,170,18,w-210,50,25,'#383529');T(g,url,200,53,27,600,'#e9e3d3','left','ltr')}
export const PROPS={
// ---------- weight, burden, relief
rock_lift:{build(){const st=stage(30,10,.8);st.r=mesh(rock(1.2),STONE());st.s.add(st.r);return st},draw(st,u,q){const p=io(c0(q,u-.5)/.95);st.r.position.y=-.7+p*1.5;st.r.rotation.set(.2+u*.3,u*.7,.1)},halo:(u,q)=>.15+.3*io(c0(q,u-.5)/.95)},
rock_fall:{mask:1,build(){const st=stage(32,10,.55);st.b=mesh(rock(1.35,1.7),STONE());st.d=[...Array(40)].map((_,i)=>{const m=mesh(rock(.07+.07*((i*7)%5)/5,1.3,0),STONE());st.s.add(m);return m});st.w=[0,1].map(()=>{const m=mesh(new THREE.TorusGeometry(1,.035,10,80),new THREE.MeshBasicMaterial({color:PAL.light,transparent:true}),[0,-1.56,0]);m.rotation.x=Math.PI/2;st.s.add(m);return m});st.s.add(st.b,mesh(new THREE.CylinderGeometry(3.4,3.4,.3,64),mat(0x23211d,.1,.6),[0,-1.75,0]));st.c.position.set(0,1.6,10);st.c.lookAt(0,-.2,0);return st},
 draw(st,u,q){const f=c0(q,u-1.2);st.b.position.y=f<0?-.42+Math.min(7,26*f*f):-.42+.12*Math.exp(-f*7)*Math.abs(Math.sin(f*16));st.b.rotation.set(f<0?f*2.2:0,.4,f<0?f*1.3:0);st.shake=f>0?Math.exp(-f*6)*26:0;st.d.forEach((m,i)=>{const a=i*2.4,v=1.6+(i*37%10)/5,k=Math.max(0,f);m.visible=f>0&&f<1.6;m.position.set(Math.cos(a)*(1+v*k*1.1),-1.5+Math.max(0,(2.2+(i%5)*.5)*k-4.2*k*k),Math.sin(a)*(1+v*k*.8));m.rotation.set(k*7,k*5,0)});st.w.forEach((m,i)=>{const k=cl((f-i*.13)/.9);m.visible=f>i*.13;m.scale.setScalar(1.2+k*2.1);m.material.opacity=(1-k)*.9})}},
shatter:{build(){const st=stage(30,10,.8);st.G=new THREE.Group();const rnd=i=>{const x=Math.sin(i*127.1)*43758.5;return x-Math.floor(x)};st.k=[...Array(34)].map((_,i)=>{const a=i*2.399,y=1-2*(i+.5)/34,r=Math.sqrt(1-y*y);const m=mesh(rock(.34+.2*rnd(i),1+rnd(i+9),0),i%4==0?CREAM():STONE());m.u={d:V(Math.cos(a)*r,y,Math.sin(a)*r),s:.6+rnd(i+3),r:rnd(i+5)*4};st.G.add(m);return m});st.s.add(st.G);return st},
 draw(st,u,q){const k=Math.max(0,c0(q,u-1)),e=out3(k/1.4);st.k.forEach(m=>{const d=m.u.d,r=1+e*1.4*m.u.s;m.position.set(d.x*r,d.y*r*.95+k*k*1.2*m.u.s+e*.3,d.z*r);m.rotation.set(m.u.r+k*m.u.s*2,m.u.r*2+k*2,0);m.scale.setScalar(1.35*(1-cl((k-.9))*.5))});st.G.rotation.y=u*.4;st.G.scale.setScalar(.62*back(u/.5))}},
chain_break:{mask:1,build(){const st=stage(30,10,.8);const lk=m=>{const s=[];for(let i=0;i<40;i++){const a=i/40*6.2832;s.push(V(Math.cos(a)*.42,Math.sin(a)*.42+(Math.sin(a)>0?.3:-.3),0))}return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(s,true),90,.145,16,true),m)};st.a=new THREE.Group();st.b=new THREE.Group();for(let i=0;i<5;i++){let m=lk(i==0?GLOW(.3):CHROME());m.position.y=.58+i*1.12;m.rotation.y=i%2?Math.PI/2:0;st.a.add(m);m=lk(CHROME());m.position.y=-.54-i*1.12;m.rotation.y=i%2?0:Math.PI/2;st.b.add(m)}st.s.add(st.a,st.b);return st},
 draw(st,u,q){const c=c0(q,u-1.2),k=Math.max(0,c),s=k==0?Math.sin(u*50)*.012*cl((c+.5)/.5):0;st.a.position.set(s,-.25+3.6*k*k+.5*out3(k/.3),0);st.a.rotation.set(0,u*.25,.1*out3(k/.6));st.b.position.set(-s,-.25-6.5*k*k-.4*out3(k/.3),k*.8);st.b.rotation.set(k*.8,u*.25,-.35*k)},halo:(u,q)=>.12+.3*cl(c0(q,u-1.2)*1.6)},
// ---------- obstacles, access
lock:{build(){const st=stage(30,10,.9),G=st.G=new THREE.Group(),t=tex(1000,640),g=t.g;g.fillStyle='#fffdf8';g.fillRect(0,0,1000,640);RR(g,0,0,1000,120,0,PAL.ink);RR(g,60,46,360,30,15,'#fff');for(let i=0;i<3;i++)RR(g,60,180+i*60,430-i*30,34,17,'#cfc8b8');[150,230,190,300].forEach((h,i)=>RR(g,560+i*96,580-h,66,h,8,i==3?PAL.accent:'#8d8676'));t.t.needsUpdate=true;G.add(mesh(rb(4.3,2.8,.14,.07),mat(0xe9e2d2,0,.6)),mesh(new THREE.PlaneGeometry(4.15,2.65),new THREE.MeshBasicMaterial({map:t.t,color:0xf6f6f6}),[0,0,.075]));const l=st.l=new THREE.Group();l.add(mesh(rb(1.9,1.55,.7,.2),ACC(),[0,-.45,0]));const sh=st.sh=new THREE.Group();sh.add(mesh(new THREE.TorusGeometry(.6,.17,24,48,Math.PI),CHROME(),[0,.75,0]));for(const x of[-.6,.6])sh.add(mesh(new THREE.CylinderGeometry(.17,.17,.7,24),CHROME(),[x,.42,0]));l.add(sh,mesh(new THREE.CylinderGeometry(.19,.19,.1,32).rotateX(Math.PI/2),INK(),[0,-.3,.34]),mesh(rb(.15,.5,.1,.04),INK(),[0,-.6,.34]));l.position.z=.9;G.add(l);st.s.add(G);return st},
 draw(st,u,q){const c=c0(q,u-.55);st.G.rotation.set(.1,-.36+u*.14,-.04);st.G.scale.setScalar(.9*back(u/.55));st.l.scale.setScalar(Math.max(.001,back((c+.25)/.45)));st.l.rotation.z=c>0?Math.sin(c*38)*.13*Math.max(0,1-c/.6):0;st.sh.position.y=c<0?.28:0}},
door:{build(){const st=stage(30,10,.55),G=st.G=new THREE.Group();const arch=(w,h,k)=>{const s=new THREE.Shape();s.moveTo(-w,-h);s.lineTo(-w,k);s.quadraticCurveTo(-w,k+w*.95,0,k+w*1.35);s.quadraticCurveTo(w,k+w*.95,w,k);s.lineTo(w,-h);s.closePath();return s};const o1=arch(1.85,2.15,.75);o1.holes.push(new THREE.Path(arch(1.35,2.15,.6).getPoints(24)));G.add(mesh(new THREE.ExtrudeGeometry(o1,{depth:.7,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,curveSegments:24}),CREAM(),[0,0,-.35]));
 const half=n=>{const s=new THREE.Shape(),w=1.33;s.moveTo(0,-2.15);s.lineTo(w*n,-2.15);s.lineTo(w*n,.6);s.quadraticCurveTo(w*n,.6+w*.95,0,.6+w*1.35);s.closePath();const m=mesh(new THREE.ExtrudeGeometry(s,{depth:.16,bevelEnabled:false,curveSegments:24}),ACC({side:THREE.DoubleSide}));m.position.x=-w*n;const p=new THREE.Group();p.position.x=w*n;p.add(m);for(let i=0;i<4;i++)p.add(mesh(rb(.78,.62,.1,.04),ACC({color:new THREE.Color(PAL.accent).multiplyScalar(.7)}),[-w*n*.5,-1.75+i*.78,.17]));p.add(mesh(new THREE.TorusGeometry(.13,.035,12,32),CHROME(),[-w*n*.88,-.5,.24]));return p};st.l=half(-1);st.r=half(1);st.w=mesh(new THREE.ShapeGeometry(arch(1.36,2.15,.6),24),new THREE.MeshBasicMaterial({color:0xfff7dc}),[0,0,-.32]);st.p=new THREE.PointLight(0xfff0c0,0,12);st.p.position.z=1.2;G.add(st.l,st.r,st.w,st.p);st.s.add(G);return st},
 draw(st,u,q){const k=io(c0(q,u-1));st.l.rotation.y=-1.45*k;st.r.rotation.y=1.45*k;st.w.material.color.setRGB(.03+.97*k,.03+.94*k,.03+.83*k);st.p.intensity=k*30;st.G.rotation.y=-.22+u*.05;st.G.position.set(0,-.1,-.6+k*.5);st.G.scale.setScalar(.66*back(u/.5))},halo:(u,q)=>.6*io(c0(q,u-1))},
stairs:{mask:1,build(){const st=stage(38,9,.35);st.k=[...Array(30)].map((_,i)=>{const m=mesh(rb(2.6,.34,1,.05),mat(0x4a463c,.1,.5)),a=i*.36;m.position.set(Math.sin(a)*2,i*.42-3,Math.cos(a)*2-1.6);m.rotation.y=a;st.s.add(m);return m});st.b=mesh(new THREE.SphereGeometry(.34,40,28),GLOW(.5));st.p=new THREE.PointLight(PAL.light,12,6);st.s.add(st.b,st.p);return st},draw(st,u){const s=Math.min(27.9,u*4.2+3),i=Math.floor(s),f=s-i,A=st.k[i].position,B=st.k[i+1].position,e=io(f);st.b.position.set(lerp(A.x,B.x,e),lerp(A.y,B.y,e)+.52+Math.sin(f*Math.PI)*.85,lerp(A.z,B.z,e));st.p.position.copy(st.b.position).add(V(0,.7,.5));const an=s*.288,cy=s*.42-3;st.c.position.set(Math.sin(an)*9,cy+3.2,Math.cos(an)*9-1.6);st.c.lookAt(0,cy+.4,-1.6);st.k.forEach((m,j)=>m.material.color.set(j<=i?0x8a7a55:0x3a372f))}},
// ---------- time, endlessness, duration
infinity:{build(){const st=stage(30,10,1),p=[];for(let i=0;i<80;i++){const a=i/80*6.2832,d=1+Math.sin(a)**2;p.push(V(2.05*Math.cos(a)/d,2.6*Math.sin(a)*Math.cos(a)/d,.55*Math.sin(a)))}st.k=new THREE.CatmullRomCurve3(p,true);st.G=new THREE.Group();st.G.add(mesh(new THREE.TubeGeometry(st.k,260,.27,20,true),CREAM()));st.b=[0,1,2,3,4,5].map(i=>{const m=mesh(new THREE.SphereGeometry(.4-i*.035,32,24),INK());st.G.add(m);return m});st.s.add(st.G);return st},draw(st,u){st.G.scale.setScalar(.92*back(u/.6));st.G.rotation.set(.12+.1*Math.sin(u*1.3),-.35+u*.2,0);st.b.forEach((m,i)=>{st.k.getPointAt(((u*.42-i*.035)%1+1)%1,m.position);m.position.z+=.12})}},
hourglass:{build(){const st=stage(30,10,.9),G=st.G=new THREE.Group();const cu=new THREE.CatmullRomCurve3([[.95,1.5],[.95,1.2],[.8,.75],[.35,.25],[.09,0],[.35,-.25],[.8,-.75],[.95,-1.2],[.95,-1.5]].map(p=>V(p[0],p[1],0))).getPoints(60).map(p=>new THREE.Vector2(Math.max(.06,p.x),p.y));G.add(mesh(new THREE.LatheGeometry(cu,64),mat(0xe4eee8,0,.05,{transparent:true,opacity:.24,side:THREE.DoubleSide,depthWrite:false,envMapIntensity:1.6})));for(const y of[1.62,-1.62])G.add(mesh(new THREE.CylinderGeometry(1.25,1.25,.2,64),CHROME(),[0,y,0]));for(let i=0;i<3;i++){const a=i*2.094+.4;G.add(mesh(new THREE.CylinderGeometry(.065,.065,3.2,16),CHROME(),[Math.sin(a)*1.12,0,Math.cos(a)*1.12]))}st.t=mesh(new THREE.CylinderGeometry(.74,.05,.75,48),GLOW(.4));st.d=mesh(new THREE.ConeGeometry(.86,.7,48),GLOW(.4));G.add(st.t,st.d,mesh(new THREE.CylinderGeometry(.03,.03,1.3,10),GLOW(.5),[0,-.7,0]));st.s.add(G);return st},draw(st,u){const k=.2+.3*cl(u/2.5);st.t.scale.set(1-k*.55,1-k*.9,1-k*.55);st.t.position.y=.16+.375*(1-k*.9);st.d.scale.set(1,.35+k*1.2,1);st.d.position.y=-1.5+.35*(.35+k*1.2);st.G.rotation.set(.1,u*.5,-.1+(1-out5(u/.8))*2.4)}},
domino_row:{build(){const st=stage(38,9,.8);st.k=[...Array(26)].map((_,i)=>{const m=mesh(rb(1.5,2.3,.28,.07),i%5==0?ACC():INK());st.s.add(m);return m});return st},draw(st,u){st.k.forEach((m,i)=>{const p=back((u-.1-i*.15)/.4);m.position.set(Math.sin(i*.33+.2)*1.25+.1,-2.2*(1-cl(p)),.6-i*1.5);m.rotation.y=Math.sin(i*.33+1.5)*.45;m.scale.setScalar(Math.max(.001,p))});st.c.position.set(1.4,2.2+u*.35,8.2+u*.4);st.c.lookAt(0,-.3,-5)}},
// ---------- growth, wealth, ego
towers:{build(){const st=stage(32,12,.85);st.k=[];[3,5,4,7].forEach((h,c)=>{for(let j=0;j<h;j++){const m=mesh(rb(.98,.52,.98,.07),c==3&&j==h-1?ACC():(c+j)%2?CREAM():INK());m.u={c,j};st.k.push(m);st.s.add(m)}});return st},draw(st,u){st.k.forEach(m=>{const{c,j}=m.u,p=(u-.2-c*.3-j*.32)/.4,q=1-Math.pow(1-cl(p),2);m.visible=p>0;m.position.set(-1.65+c*1.1,-1.3+j*.54+(1-q)*4,0);m.rotation.y=(1-q)*1.2;m.scale.setScalar(.6+.4*q)});st.c.position.set(2.2-u*.5,2.6,12);st.c.lookAt(0,.45,0)}},
coins:{build(){const st=stage(32,11.5,.8),g=new THREE.CylinderGeometry(.62,.62,.15,56);st.k=[];[[0,1],[-1.45,9],[1.45,13],[-.7,17],[.75,21]].forEach(([x,n],c)=>{for(let j=0;j<n;j++){const m=mesh(g,GOLD());m.u={x:x+Math.sin(j*2.1+c)*.05,z:c>2?-1.3:c?-.1:.9,j,c};st.k.push(m);st.s.add(m)}});return st},draw(st,u,q){const t=c0(q,u-.8);st.k.forEach(m=>{const{x,z,j,c}=m.u,p=c?(t-c*.06-j*.045)/.3:(u-.2)/.45,k=1-Math.pow(1-cl(p),2);m.visible=p>0;m.position.set(x,-1.2+j*.165+(1-k)*4.5,z);m.rotation.set((1-k)*2,j,1-k)});st.c.position.set(Math.sin(u*.3)*1.6,2.8,11.2);st.c.lookAt(0,.5,0)},halo:(u,q)=>.35*cl(c0(q,u-.8)/.8)},
balloon:{build(){const st=stage(30,10,1),p=[];for(let i=0;i<=40;i++){const a=i/40*Math.PI;p.push(new THREE.Vector2(Math.max(.001,Math.sin(a)*(a>1.57?1:1-.12*Math.pow(1-a/1.57,2))),-Math.cos(a)*1.18))}st.b=new THREE.Group();st.b.add(mesh(new THREE.LatheGeometry(p,64),mat(0x12100e,.05,.16,{envMapIntensity:1.1,clearcoat:1})),mesh(new THREE.ConeGeometry(.13,.2,24),INK(),[0,-1.24,0]));st.r=mesh(new THREE.CylinderGeometry(.018,.018,.7,8),CREAM());st.s.add(st.b,st.r);return st},
 // cue 0 = starts deflating (omit the cue to keep it inflating)
 draw(st,u,q){const up=out5(u/1.2),dn=q.length?io(q[0]/2.4):0,s=(1.45*up+.05*Math.sin(u*9)*(1-dn))*(1-dn*.78),w=dn>0&&dn<1?Math.sin(u*19)*.1*(1-dn):Math.sin(u*1.6)*.05;st.b.scale.set(s*(1+.12*dn),s*(1-.12*dn),s);st.b.position.set(w*1.2,lerp(.3,0,dn),0);st.b.rotation.z=w;st.r.position.set(st.b.position.x*.6,st.b.position.y-s*1.3-.35,0)}},
// ---------- balance, calm, origin, gift, insight
balance:{build(){const st=stage(30,11,.9),G=st.G=new THREE.Group();G.add(mesh(new THREE.CylinderGeometry(.09,.13,3.3,32),INK(),[0,-.25,0]),mesh(new THREE.CylinderGeometry(.9,1.05,.2,64),INK(),[0,-1.95,0]),mesh(new THREE.SphereGeometry(.2,32,24),ACC(),[0,1.45,0]));st.b=new THREE.Group();st.b.position.y=1.42;st.b.add(mesh(rb(3.8,.13,.13,.06),INK()));G.add(st.b);st.p=[-1,1].map(s=>{const q=new THREE.Group();q.add(mesh(new THREE.SphereGeometry(.7,48,16,0,6.2832,Math.PI*.62,Math.PI*.38),mat(0x15120f,.2,.3,{side:THREE.DoubleSide}),[0,-1.35,0]));for(let i=0;i<3;i++){const a=i*2.094+.5,x=Math.sin(a)*.64,z=Math.cos(a)*.64,c=mesh(new THREE.CylinderGeometry(.014,.014,1.75,6),INK(),[x/2,-.82,z/2]);c.quaternion.setFromUnitVectors(V(0,1,0),V(-x,1.62,-z).normalize());q.add(c)}q.add(s<0?mesh(new THREE.SphereGeometry(.44,40,28),ACC(),[0,-1.6,0]):mesh(rb(.7,.7,.7,.09),CREAM(),[0,-1.66,0]));q.s=s;G.add(q);return q});st.s.add(G);return st},draw(st,u){const a=.34*Math.cos(u*4.2)*Math.exp(-Math.max(0,u-.5)*1.7);st.b.rotation.z=a;st.p.forEach(q=>{q.position.set(Math.cos(a)*1.83*q.s,1.42+Math.sin(a)*1.83*q.s,0);q.rotation.z=-a*.35*Math.sin(u*3)});st.G.rotation.set(.1,-.3+u*.12,0);st.G.scale.setScalar(.9*back(u/.5))}},
water:{mask:2,build(){const st=stage(34,9,1);st.g=new THREE.PlaneGeometry(22,22,190,190).rotateX(-Math.PI/2);st.s.add(mesh(st.g,ACC({metalness:.25,roughness:.16,envMapIntensity:1.1})));st.b=mesh(new THREE.SphereGeometry(.62,48,32),CREAM());st.s.add(st.b);st.c.position.set(0,4.6,7.6);st.c.lookAt(0,-.1,0);return st},draw(st,u){const p=st.g.attributes.position;for(let i=0;i<p.count;i++){const r=Math.hypot(p.getX(i),p.getZ(i)),e=cl((u*3.2+1.2-r)/1.2);p.setY(i,.16*Math.sin(r*3.4-u*5.5)*e*Math.exp(-r*.24)*(r>.4?1:r/.4))}p.needsUpdate=true;st.g.computeVertexNormals();st.b.position.y=.32+.09*Math.sin(u*2.6)}},
clay:{mask:1,build(){const st=stage(30,10,.55);st.w=mesh(new THREE.CylinderGeometry(1.5,1.5,.16,64),mat(0x2a2320,.2,.5),[0,-1.75,0]);st.v=mesh(new THREE.BufferGeometry(),new THREE.MeshPhysicalMaterial({color:0xb5461c,roughness:.7,envMapIntensity:.7,side:THREE.DoubleSide}));st.s.add(st.w,st.v);st.c.position.set(0,1.5,10);st.c.lookAt(0,-.15,0);return st},
 // opts.reverse=true : raw lump becomes a pot. default: pot returns to a lump at cue 0
 draw(st,u,q,o){let k=1-io(c0(q,u-1)/1.7);if(o.reverse)k=1-k;const Z=[.62,.72,.92,1.12,1.2,1.12,.9,.66,.5,.46,.52,.66,.7],p=[new THREE.Vector2(.001,0)];for(let i=0;i<=36;i++){const w=i/36,f=w*12,a=Math.floor(f),b=Math.min(12,a+1),s=f-a,z=lerp(Z[a],Z[b],s*s*(3-2*s)),an=w*Math.PI*.985+.02;p.push(new THREE.Vector2(Math.max(.002,lerp(Math.sin(an)*1.12,z,k)+.018*Math.sin(w*46)*k),lerp(1-Math.cos(an)*.98,w*3.1,k)))}st.v.geometry.dispose();st.v.geometry=new THREE.LatheGeometry(p,72);st.v.position.y=-1.68;st.v.rotation.y=st.w.rotation.y=u*4},halo:()=>.28},
gift:{build(){const st=stage(30,10,.6),G=st.G=new THREE.Group();G.add(mesh(rb(2.3,1.7,2.3,.08),CREAM(),[0,-.6,0]),mesh(rb(.42,1.74,2.36,.03),ACC(),[0,-.6,0]),mesh(rb(2.36,1.74,.42,.03),ACC(),[0,-.6,0]));st.L=new THREE.Group();st.L.position.set(0,.25,-1.2);const l=new THREE.Group();l.position.set(0,.2,1.2);l.add(mesh(rb(2.5,.42,2.5,.08),CREAM()),mesh(rb(.44,.46,2.56,.03),ACC()),mesh(rb(2.56,.46,.44,.03),ACC()));for(const s of[-1,1]){const t=mesh(new THREE.TorusGeometry(.36,.1,16,40),ACC(),[s*.36,.48,0]);t.rotation.set(0,.4*s,s*.5);t.scale.set(1.2,.8,1);l.add(t)}l.add(mesh(new THREE.SphereGeometry(.17,24,16),ACC(),[0,.36,0]));st.L.add(l);st.p=new THREE.PointLight(0xffd9a0,0,9);st.p.position.y=.6;st.i=mesh(new THREE.PlaneGeometry(2.1,2.1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0}),[0,.262,0]);G.add(st.L,st.p,st.i);st.s.add(G);return st},draw(st,u,q){const k=io(c0(q,u-.9)/.55);st.L.rotation.x=-1.9*k;st.i.material.color.setRGB(k,.86*k,.62*k);st.p.intensity=k*34;st.G.rotation.set(.42,-.55+u*.22,0);st.G.scale.setScalar(.8*back(u/.5));st.G.position.y=-.3},halo:(u,q)=>.55*io(c0(q,u-.9)/.55)},
lantern:{build(){const st=stage(30,10,.45),G=st.G=new THREE.Group(),M=()=>mat(0xb8bdb9,1,.22);st.e=new THREE.MeshBasicMaterial({color:0x1a1a18});G.add(mesh(new THREE.CylinderGeometry(.82,.62,2,6),st.e2=mat(PAL.accent,0,.25,{transparent:true,opacity:.34,emissive:PAL.light,emissiveIntensity:0,side:THREE.DoubleSide})));for(let i=0;i<6;i++){const a=i/6*6.2832,b=mesh(new THREE.CylinderGeometry(.045,.045,2.02,10),M(),[Math.sin(a)*.73,0,Math.cos(a)*.73]);b.rotation.set(Math.cos(a)*.1,0,-Math.sin(a)*.1);G.add(b)}G.add(mesh(new THREE.CylinderGeometry(.98,.9,.16,6),M(),[0,1.05,0]),mesh(new THREE.CylinderGeometry(.72,.86,.18,6),M(),[0,-1.06,0]),mesh(new THREE.CylinderGeometry(.5,.62,.14,6),M(),[0,-1.2,0]),mesh(new THREE.LatheGeometry([[.88,0],[.86,.18],[.66,.48],[.36,.72],[.14,.86],[.09,1.05],[0,1.06]].map(a=>new THREE.Vector2(...a)),6),mat(0xb8bdb9,1,.25,{flatShading:true}),[0,1.12,0]),mesh(new THREE.TorusGeometry(.2,.045,14,36),M(),[0,2.36,0]));st.f=mesh(new THREE.SphereGeometry(.27,32,24),st.e,[0,-.25,0]);st.f.scale.y=1.5;st.p=new THREE.PointLight(0xffe7a8,0,9);G.add(st.f,st.p);st.s.add(G);return st},draw(st,u,q){const k=out3(c0(q,u-.8)/.5)*(1+.05*Math.sin(u*17));st.e.color.setRGB(.06+.94*k,.1+.83*k,.08+.6*k);st.e2.emissiveIntensity=.55*k;st.p.intensity=26*k;st.G.rotation.set(0,u*.45,.07*Math.sin(u*2.4));st.G.position.y=-.5+(1-out5(u/.7))*4;st.G.scale.setScalar(.95)},halo:(u,q)=>.5*out3(c0(q,u-.8)/.5)},
ring_missing:{build(){const st=stage(30,10,.9);st.G=new THREE.Group();st.k=[...Array(10)].map((_,i)=>{const m=mesh(new THREE.TorusGeometry(1.45,.34,28,24,.5383),i==2?ACC():INK());m.rotation.z=i*.62832;const q=new THREE.Group();q.add(m);st.G.add(q);return q});st.s.add(st.G);return st},draw(st,u,q){const k=Math.max(0,c0(q,u-1.2));st.k.forEach((m,i)=>{m.scale.setScalar(Math.max(.001,back((u-i*.035)/.5)));if(i==2){m.position.set(.25*k,.35*out3(k/.3)-7*k*k,1.2*out3(k/.3));m.rotation.z=-k*1.6}});st.G.rotation.set(-.12,-.4+u*.2,0)}},
// ---------- tech, documents, web
code_glyph:{build(){const st=stage(30,10,1.1),G=st.G=new THREE.Group(),b=(x,y,r,l,m)=>{const q=mesh(rb(l,.42,.55,.14),m,[x,y,0]);q.rotation.z=r;return q},a=.72,l=1.75;st.l=new THREE.Group();st.l.add(b(-1.75,.52,a,l,CHROME()),b(-1.75,-.52,-a,l,CHROME()));st.r=new THREE.Group();st.r.add(b(1.75,.52,-a,l,CHROME()),b(1.75,-.52,a,l,CHROME()));st.m=b(0,0,1.25,3.1,ACC());G.add(st.l,st.r,st.m);st.s.add(G);return st},draw(st,u){const p=out5(u/.7);st.l.position.x=-4*(1-p);st.r.position.x=4*(1-p);st.m.position.y=5*(1-back((u-.15)/.5));st.G.rotation.set(.12,-.7+u*.5,0);st.G.scale.setScalar(.78)}},
// opts: {front:'HTML',back:'PDF'} flips at cue 0
paper_flip:{build(o){const st=stage(30,10,.8);st.G=sheet(3.1,4.13,paper(o.front||'A',1,o.frontCode?'code':''),paper(o.back||'B',0));st.s.add(st.G);return st},draw(st,u,q){const r=q.length?io((q[0]+.28)/.6):0;st.G.rotation.set(-.08,-.38+u*.08+Math.PI*r,.05*(1-2*r));st.G.position.y=(1-out5(u/.6))*-6;st.G.scale.setScalar(.95+.08*Math.sin(r*Math.PI))}},
// opts: {cards:['Word','PDF','صور','HTML']} up to 4, each enters at its cue; last cue (cards+1) = fly away
file_cards:{build(o){const st=stage(32,10,.8);st.G=new THREE.Group();const L=(o.cards||['Word','PDF']).slice(0,4),C=[['#fffdf6',PAL.ink],['#2a2822','#ffffff'],[PAL.accent,'#ffffff'],['#cfc7b4',PAL.ink]];st.k=L.map((t,i)=>{const[c,f]=C[i],x=tex(600,760),g=x.g;g.fillStyle=c;g.fillRect(0,0,600,760);for(let j=0;j<5;j++)RR(g,100,120+j*72,j==4?240:400,30,15,f);T(g,t,300,660,t.length>5?100:145,900,f);x.t.needsUpdate=true;const G=new THREE.Group();G.add(mesh(rb(1.96,2.48,.2,.1),mat(c,0,.6,{envMapIntensity:.45,clearcoat:0})),mesh(new THREE.PlaneGeometry(1.84,2.34),new THREE.MeshBasicMaterial({map:x.t}),[0,0,.105]));st.G.add(G);return G});st.G.scale.setScalar(.72);st.s.add(st.G);return st},draw(st,u,q){const n=st.k.length,P=[[[0,0]],[[-1.2,0],[1.2,0]],[[-1.3,1.35],[1.3,1.35],[0,-1.4]],[[-1.3,1.4],[1.3,1.4],[-1.3,-1.4],[1.3,-1.4]]][n-1];st.k.forEach((c,i)=>{const p=out5((q[i]??u-.2-i*.4)/.5),f=Math.pow(cl(((q[n]??-1)-i*.05)/.5),2.2),[x,y]=P[i];c.position.set(lerp(-6,x,p)+f*9,lerp(-3,y,p)+Math.sin(u*2.4+i)*.08+f*7,f);c.rotation.set(.05,lerp(-1.6,i%2?.3:-.28,p)+Math.sin(u*1.7+i)*.09,lerp(.6,i%2?.08:-.07,p)-f*.5);c.scale.setScalar(1.1)})}},
// cue 0 = signal starts dying arc by arc ; cue 1 = slash falls. No cues = healthy signal
wifi:{build(){const st=stage(30,10,.5),G=st.G=new THREE.Group();st.a=[0,1.05,1.85,2.65].map((r,i)=>{const m=GLOW(.6),q=i?mesh(new THREE.TorusGeometry(r*.8,.2,24,64,Math.PI/2),m):mesh(new THREE.SphereGeometry(.35,40,28),m);q.rotation.z=i?Math.PI/4:0;q.position.y=-1.1;G.add(q);if(i)for(const s of[1,3])G.add(mesh(new THREE.SphereGeometry(.2,24,16),m,[Math.cos(s*Math.PI/4)*r*.8,-1.1+Math.sin(s*Math.PI/4)*r*.8,0]));m.c0=m.color.clone();return m});st.x=mesh(rb(4.2,.28,.28,.13),CHROME());st.x.rotation.z=-.85;G.add(st.x);st.s.add(G);return st},draw(st,u,q){st.a.forEach((m,i)=>{const f=q.length?cl((q[0]-(3-i)*.17)/.12):0;m.emissiveIntensity=.36*(1-f);m.color.copy(m.c0).lerp(new THREE.Color(0x2c2a24),f)});const x=back((q[1]??-1)/.35);st.x.position.set(-3.4*(1-x),3.9*(1-x),.7);st.x.scale.x=Math.max(.001,cl(x));st.G.rotation.set(-.08,-.35+u*.12,0);st.G.scale.setScalar(Math.max(.001,back(u/.5)))}},
// opts: {url:'file.html', title:'العنوان', sub:'...', button:'ابدأ'} ; cue 0 = cursor click
browser:{build(){return slab(stage(30,10,.8),3.7,4.44,1000,1200)},draw(st,u,q,o){const g=st.t.g,t=u,ck=q.length?u-q[0]:1.6,c=cl((t-ck)/.6);bar(g,1000,o.url||'index.html');g.fillStyle='#fffdf6';g.fillRect(0,86,1000,1114);g.save();g.beginPath();g.rect(0,86,1000,1114);g.clip();RR(g,0,86,1000,400,0,PAL.ink);for(let i=0;i<4;i++){g.strokeStyle=PAL.light;g.globalAlpha=.8-i*.18;g.lineWidth=16;g.beginPath();g.arc(200,290,40+i*42+8*Math.sin(t*6-i),t*2.4+i,t*2.4+i+4.2);g.stroke()}g.globalAlpha=1;T(g,o.title||'',930,280,92,900,'#fff','right');T(g,o.sub||'',930,390,58,500,PAL.light,'right');
 for(let i=0;i<3;i++){const p=Math.max(.001,back((t-.12-i*.1)/.45));g.save();g.translate(180+i*320,650);g.scale(p,p);RR(g,-138,-120,276,240,26,i==1?PAL.accent:'#ece5d5');g.translate(0,-10);if(i==0)g.rotate(t*2.5);g.fillStyle=i==1?'#fff':PAL.ink;if(i==0)g.fillRect(-46,-46,92,92);if(i==1){g.beginPath();g.arc(0,Math.sin(t*8)*20,52,0,7);g.fill()}if(i==2)for(let j=0;j<4;j++){const h=50+36*Math.sin(t*6+j);g.fillRect(-70+j*38,55-h,26,h)}g.restore()}
 const pr=1-.1*Math.max(0,1-Math.abs(t-ck-.06)/.1);g.save();g.translate(500,960);g.scale(pr,pr);RR(g,-250,-70,500,140,70,c>0?PAL.accent:PAL.ink);T(g,o.button||'ابدأ',0,26,68,800,'#fff');g.restore();if(c>0){g.strokeStyle=PAL.ink;g.globalAlpha=1-c;g.lineWidth=12;g.beginPath();g.ellipse(500,960,250+c*230,70+c*170,0,0,7);g.stroke();g.globalAlpha=1}
 const n=io((t-ck+.5)/.45);g.save();g.translate(lerp(900,600,n),lerp(1120,985,n));g.scale(3.2,3.2);g.beginPath();g.moveTo(0,0);for(const[x,y]of[[0,26],[6,20],[11,31],[15,29],[10,18],[19,18]])g.lineTo(x,y);g.closePath();g.fillStyle='#fff';g.strokeStyle='#000';g.lineWidth=2;g.stroke();g.fill();g.restore();g.restore();st.t.t.needsUpdate=true;st.G.rotation.set(-.04,-.3+u*.18,.015);st.G.scale.setScalar(.95*back(u/.5))}},
orbit:{build(){const st=stage(34,10,1),G=st.G=new THREE.Group(),ge=[new THREE.SphereGeometry(.62,48,32),new THREE.TorusGeometry(.55,.21,24,64),rb(.95,.95,.95,.14),new THREE.ConeGeometry(.6,1.1,48),new THREE.TorusKnotGeometry(.4,.15,120,16),new THREE.CapsuleGeometry(.3,.6,12,32),new THREE.IcosahedronGeometry(.62,0)],ms=[INK(),CHROME(),CREAM(),CHROME(),INK(),CREAM(),INK()];ge.forEach((g,i)=>G.add(mesh(g,ms[i])));st.b=mesh(new THREE.TorusKnotGeometry(.95,.34,200,32,2,3),INK());st.s.add(G,st.b);return st},draw(st,u){st.b.rotation.set(u*1.1,u*1.5,0);st.b.scale.setScalar(.82*back(u/.6));st.G.scale.setScalar(.68);st.G.children.forEach((m,i)=>{const a=i/7*6.283+u*1.5,p=back((u-.12-i*.05)/.6),r=2.75*p;m.position.set(Math.cos(a)*r*.93,Math.sin(a)*r*.95,Math.sin(a+1)*1.3);m.rotation.set(u*2+i,u*2.6+i,0);m.scale.setScalar(Math.max(.001,p*.95))})}},
};

// ==========================================================================
// SYMBOLIC / FAITH & STORYTELLING PACK
// 50 additional procedural, self-contained 3D scenes. No external models.
// Contract is identical to the original PROPS: build(opts), draw(st,u,q,opts).
// q[0] typically triggers the main event; q[1] optionally triggers its end.
// All timelines have sensible defaults if cues are omitted. Times in seconds.
// Religious and historical scenes are symbolic, not literal reconstructions;
// no people identified as prophets, no depiction of God, no invented scripture.
// ==========================================================================
import {TAU,smooth,rng,cue,phase,safeScale,group,put,sphere,box,cyl,link,curveTube,
  torus,sculpt,organic,WOOD,EARTH,LEAF,WATER,lightMat,storyStage,cameraPose,pedestal,
  leafMesh,particles,setParticles,waveSurface,animateWave,lightRings,spreadRings,FX,
  BARK,QUALITY,surfaceMaps,terrainPatch,debris,taperedGeometry,taperedBranch} from './core3d.js';
import {WORLD_PROPS as ORIGINAL_WORLDS} from './world3d.js';
import {expandWorlds} from './world-expansion.js';
export {resolveProp} from './world-profiles.js';
import {oliveTree,poseOlive,mountain,waxFlame,waxBody,woodenHull,pageBlock,inflatedRelief,cloudSprite} from './natural3d.js';

const S=(q,u,at=1,d=1.5,i=0)=>smooth(phase(q,u,i,at,d));
const E=(u,d=.65)=>safeScale(back(u/d));
const darkStone=()=>organic(0x4c4943,.95);
const sandstone=()=>organic(0xbda382,.89,'stone');
const ivory=()=>organic(0xe7dcc4,.80,'paper');
const copper=()=>mat(0xab743e,.66,.5,{clearcoat:.03,...(QUALITY.texture?surfaceMaps('metal'):{})});
const cloth=c=>{const m=organic(c,.96,'cloth');m.side=THREE.DoubleSide;return m;};
const flat=(p,w,d,m,x=0,y=0,z=0)=>put(p,new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2),m,x,y,z);
const stone=(p,r,x,y,z,k=1,m=STONE())=>put(p,rock(r,k,1),m,x,y,z);
const starShape=(r=.32,n=8,inner=.52)=>{const s=new THREE.Shape();for(let i=0;i<n*2;i++){const a=i*Math.PI/n+Math.PI/2,v=r*(i%2?inner:1);i?s.lineTo(v*Math.cos(a),v*Math.sin(a)):s.moveTo(v*Math.cos(a),v*Math.sin(a));}s.closePath();return s;};
const softGlow=(p,r=.3,x=0,y=0,z=0)=>sphere(p,r,lightMat(),x,y,z);
function glowPose(m,k){m.material.opacity=cl(k);m.visible=k>.002;}
function atmospheric(st,u,k=.4){st.key.intensity=16*cl(k);}
function storySpeed(o){
  // Short reels get the complete story beat, not only its opening pose.
  // Explicit cue timestamps are still honoured; only their effect duration
  // and autonomous movement are sped up. opts.speed overrides the auto pace.
  return Number.isFinite(o?.speed)?cl(o.speed,.1,4):
    Number.isFinite(o?._duration)?cl(5.2/Math.max(.45,o._duration),.80,3.2):1;
}
function story(build,draw,config={}){
  const p={cinematic:true,
    build(o={}){const st=storyStage(config.view||{});st.opts=o||{};build(st,st.G,st.opts);return st;},
    draw(st,u,q=[],o=st.opts){
      o=o||st.opts||{};q=Array.isArray(q)||ArrayBuffer.isView(q)?Array.from(q):[];
      u=Number.isFinite(u)?Math.max(0,u):0;
      const speed=storySpeed(o);
      u*=speed;q=q.map(v=>Number.isFinite(v)?v*speed:v);
      cameraPose(st,u);draw(st,u,q,o);
    }
  };
  if(config.mask)p.mask=config.mask;
  if(config.halo)p.halo=(u,q=[],o={})=>{const speed=storySpeed(o);return config.halo(u*speed,Array.from(q||[],v=>v*speed));};
  return p;
}
function floor(st,g,r=2.15,m=EARTH()){const base=pedestal(g,r,-1.58,.27,m);base.userData.miniatureBase=true;return base;}
function floatingDust(st,g,count=70,color=PAL.light){
  const p=particles(g,count,color,.04,18);
  st.dust=p;return p;
}
function dustPose(st,u,k=.5){
  if(!st.dust)return;
  setParticles(st.dust,(i,a,b,c)=>[Math.sin(a*TAU+u*.34)*(1.1+c*.95),-1.35+((b+u*.13)%1)*3.7,Math.cos(a*TAU+u*.34)*(1.1+c*.85)],k);
}
function archShape(w,h,base=-1.5){
  const s=new THREE.Shape();s.moveTo(-w,base);s.lineTo(-w,h-w*1.06);s.quadraticCurveTo(-w,h-w*.05,0,h);s.quadraticCurveTo(w,h-w*.05,w,h-w*1.06);s.lineTo(w,base);s.closePath();return s;
}
function archFrame(p,w=1.5,h=2.1,z=0,m=sandstone(),depth=.35){
  // Open-bottom arch silhouette (the inner and outer contours meet only
  // through the two feet, so triangulation cannot fill the passage).
  const b=-1.5,iw=w-.32,ih=h-.44,top=h-w*1.06,itop=ih-iw*1.06;
  const s=new THREE.Shape();
  s.moveTo(-w,b);s.lineTo(-w,top);s.quadraticCurveTo(-w,h-w*.05,0,h);
  s.quadraticCurveTo(w,h-w*.05,w,top);s.lineTo(w,b);
  s.lineTo(iw,b);s.lineTo(iw,itop);s.quadraticCurveTo(iw,ih-iw*.05,0,ih);
  s.quadraticCurveTo(-iw,ih-iw*.05,-iw,itop);s.lineTo(-iw,b);s.closePath();
  return sculpt(p,s,depth,m,0,0,z,.025);
}
function ornamentalArch(p,z=0,r=1.5){
  const a=group(p);a.position.z=z;archFrame(a,r,1.98,0,sandstone());
  for(const x of [-r+.16,r-.16]){box(a,.45,.16,.55,copper(),x,-1.47,0);box(a,.43,.13,.48,copper(),x,.48,0);}
  const o=starShape(.18,8);sculpt(a,o,.07,copper(),0,1.75,.22,.015);
  const ornament=copper();
  for(const sign of[-1,1]){
    for(let i=0;i<6;i++)sculpt(a,starShape(.077,8,.45),.018,ornament,sign*(r-.16),-1.16+i*.29,.195,.005);
    const pts=Array.from({length:36},(_,i)=>{const t=i/35,angle=t*Math.PI/2;return [sign*(r-.16)*Math.cos(angle),.51+1.31*Math.sin(angle),.207];});
    curveTube(a,pts,.018,ornament,false,36);
  }
  return a;
}
function bookModel(p,{sacred=false,scale=1}={}){
  const G=group(p),L=group(G),R=group(G),cover=organic(sacred?0x355140:0x80472e,.76,'leather');
  const boards=[L,R];boards.forEach((b,i)=>{
    const s=i?1:-1;
    box(b,1.25,.13,1.62,cover,s*.64,0,0,.045);
    pageBlock(b,1.2,1.53,.21,s*.62,.14,ivory(),s);
    for(let k=0;k<11;k++)pageBlock(b,1.205,1.531,.009,s*.62,.043+k*.018,organic(0xb9ab90,.94,'paper'),s);
    pageBlock(b,1.15,1.46,.018,s*.62,.265,ivory(),s);
    for(const z of[-.67,.67])box(b,1.0,.012,.022,copper(),s*.62,.282,z,.004);
    for(const x of[.15,1.08])box(b,.022,.012,1.32,copper(),s*x,.282,0,.004);
    if(sacred){
      const emblem=sculpt(b,starShape(.28,8,.42),.014,copper(),s*.62,-.078,0,.004);emblem.rotation.x=Math.PI/2;
      for(const z of[-.69,.69]){box(b,1.10,.009,.018,GOLD(),s*.62,-.074,z,.003);for(const x of[.16,1.08]){
        const d=sculpt(b,starShape(.105,8,.42),.012,copper(),s*x,-.077,z*.86,.004);d.rotation.x=Math.PI/2;
      }}
      for(const x of[.12,1.12])box(b,.018,.012,1.37,GOLD(),s*x,-.075,0,.003);
    }
  });
  cyl(G,.11,.11,1.65,cover,0,.04,0).rotation.x=Math.PI/2;
  const turn=group(G);
  // Decorative pages intentionally contain no text or imitation Qur'anic verses.
  pageBlock(turn,1.16,1.48,.016,.59,.29,ivory(),1);
  for(const z of[-.65,.65])box(turn,1.05,.012,.019,copper(),.59,.306,z,.003);
  G.scale.setScalar(scale);return {G,L,R,turn};
}
function bookPose(b,k,page=0){b.L.rotation.z=-1.47*(1-k);b.R.rotation.z=1.47*(1-k);b.turn.visible=k>.94;b.turn.rotation.z=page*Math.PI;}
function candleModel(p,height=2){
  const g=group(p),wax=organic(0xe0cda5,.79,'wax'),body=waxBody(g,height,wax);
  const top=group(g),wick=taperedBranch(top,[[0,0,0],[.015,.10,0],[.035,.16,0]],[.033,.030,.018],INK(),{segments:9,sides:8,rough:.04}),flame=waxFlame(top);
  flame.position.y=.11;
  const light=new THREE.PointLight(0xffb85e,0,7,2);top.add(light);light.position.y=.31;
  const drips=Array.from({length:6},(_,i)=>{const a=i*2.399,m=sphere(g,.053+.016*rng(i),wax,Math.sin(a)*.345,height-.24-i*.10,Math.cos(a)*.345);m.scale.y=2.4+1.6*rng(i+4);return m;});
  return {g,body,top,wick,flame,light,drips,height};
}
function candlePose(c,u,ignite,remain=1){
  const h=c.height*remain;c.body.scale.y=remain;c.body.position.y=h/2;c.top.position.y=h;
  c.flame.scale.set(safeScale(ignite),safeScale(ignite*FX.burn(u)),safeScale(ignite));c.flame.rotation.z=.09*Math.sin(u*6);
  c.flame.visible=ignite>.001;c.light.intensity=22*ignite*FX.burn(u);c.drips.forEach((m,i)=>m.position.y=Math.max(.08,h-.22-i*.073));
}
function plantModel(p,{height=2.8,leaves=8,color=0x758749,wheat=false}={}){
  const G=group(p),stem=organic(wheat?0xc1a65f:0x68824b,.82,'leaf'),leaf=organic(color,.75,'leaf');
  const points=[[0,0,0],[.03,height*.25,0],[-.05,height*.54,.025],[.075,height*.79,0],[.02,height,.04]];
  const path=new THREE.CatmullRomCurve3(points.map(v=>V(...v))),rows=40,sides=10;
  const geom=taperedGeometry(points,[wheat?.032:.057,.039,.027,.019,.011],{segments:rows,sides,rough:.012});
  const stalk=put(G,geom,stem);
  const foliage=Array.from({length:leaves},(_,i)=>{
    const t=.16+.68*i/Math.max(1,leaves-1),g=group(G);
    g.position.copy(path.getPointAt(t));g.rotation.y=i*2.399;g.rotation.z=(i%2?1:-1)*(1.02+.15*Math.sin(i));
    leafMesh(g,leaf,wheat?.65:.90,wheat?.078:.32);
    return {g,t,angle:g.rotation.z};
  });
  const head=group(G);head.position.copy(path.getPointAt(1));
  if(wheat){
    const husk=organic(0xc6a05a,.78,'leaf');
    for(let j=0;j<8;j++)for(const a of [0,Math.PI]){
      const ang=a+j*.36,m=sphere(head,.082,husk,Math.cos(ang)*.080,j*.066,Math.sin(ang)*.080);m.scale.set(.66,1.45,.73);m.rotation.z=(a?1:-1)*.27;
      taperedBranch(head,[[Math.cos(ang)*.066,j*.066,Math.sin(ang)*.066],[Math.cos(ang)*.14,j*.066+.22,Math.sin(ang)*.14]],[.009,.001],husk,{segments:4,sides:5,rough:0});
    }
  }else{
    for(const a of[-.49,.49]){const m=leafMesh(head,leaf,.39,.135);m.rotation.z=a;}
  }
  return {G,stalk,rows,sides,path,foliage,head,height};
}
function plantPose(p,k,u,wind=.14){
  k=cl(k);const n=Math.ceil(k*p.rows);p.stalk.visible=k>.001;p.stalk.geometry.setDrawRange(0,n*p.sides*6);
  p.foliage.forEach(({g,t,angle},i)=>{const e=out3((k-t)/.20);g.scale.setScalar(safeScale(e));g.visible=e>0;g.rotation.z=angle+wind*FX.wind(u,i);});
  p.head.visible=k>.85;p.head.position.copy(p.path.getPointAt(k));p.head.scale.setScalar(safeScale(out3((k-.85)/.15)));p.G.rotation.z=wind*.19*FX.wind(u);
}
function crackedGround(p,r=2.1){
  pedestal(p,r,-1.56,.30,organic(0xa07c52,.97,'earth')).userData.miniatureBase=true;debris(p,r,26,-1.56,3);const cracks=group(p);
  // The clipped Voronoi cells form an irregular parched-earth fracture network.
  const sites=Array.from({length:21},(_,i)=>{const a=i*2.399,t=Math.sqrt((i+.3)/21)*r*.91;return [Math.cos(a)*t,Math.sin(a)*t*.88];});
  const ring=Array.from({length:48},(_,j)=>{const a=j/48*TAU;return [Math.cos(a)*r*.97,Math.sin(a)*r*.89];});
  const edges=new Set(),m=organic(0x4e3724,.97,'earth');
  sites.forEach((s,i)=>{
    let poly=ring.slice();
    for(let j=0;j<sites.length&&poly.length;j++)if(j!==i){
      const b=sites[j],dx=b[0]-s[0],dz=b[1]-s[1],cx=(b[0]+s[0])*.5,cz=(b[1]+s[1])*.5,fn=p=>(p[0]-cx)*dx+(p[1]-cz)*dz;
      const q=[];for(let k=0;k<poly.length;k++){const a=poly[k],b=poly[(k+1)%poly.length],fa=fn(a),fb=fn(b);if(fa<=0)q.push(a);if((fa<=0)!==(fb<=0)){const f=fa/(fa-fb);q.push([lerp(a[0],b[0],f),lerp(a[1],b[1],f)]);}}poly=q;
    }
    for(let k=0;k<poly.length;k++){
      const a=poly[k],b=poly[(k+1)%poly.length],dist=Math.hypot(a[0]-b[0],a[1]-b[1]);if(dist<.075)continue;
      const key=[a,b].map(v=>v.map(x=>x.toFixed(2)).join(',')).sort().join(':');if(edges.has(key))continue;edges.add(key);
      const t=(Math.hypot(a[0],a[1]/.92)+Math.hypot(b[0],b[1]/.92))/2;if(t>r*.96)continue;
      curveTube(cracks,[[a[0],-1.54,a[1]],[(a[0]+b[0])/2+.022*(rng(i+k)-.5),-1.54,(a[1]+b[1])/2],[b[0],-1.54,b[1]]],.009+.007*rng(i*5+k),m,false,10);
    }
  });return cracks;
}
function rippleRain(st,p,n=100){st.rain=particles(p,n,0xb7d8e3,.055,55);st.rings=lightRings(p,4,0x8bbbc8);}
function rainPose(st,u,k){setParticles(st.rain,(i,a,b,c)=>[(a-.5)*4.1,-1.5+FX.rain(u,b,1.1)*5,(c-.5)*3.2],k*.85);st.rings.forEach(m=>m.visible=k>.02);spreadRings(st.rings,u,-1.53);}
function birdModel(p,m=ivory()){
  const G=group(p),body=sphere(G,.28,m);body.scale.set(.85,.78,1.65);
  sphere(G,.168,m,0,.09,.38);put(G,new THREE.ConeGeometry(.078,.25,16),copper(),0,.07,.57).rotation.x=Math.PI/2;
  const wings=[-1,1].map(s=>{const w=group(G);w.position.set(s*.16,.04,-.02);const sh=new THREE.Shape();sh.moveTo(0,0);sh.quadraticCurveTo(s*.83,.53,s*1.25,.02);sh.quadraticCurveTo(s*.5,-.44,0,0);const a=sculpt(w,sh,.055,m,0,0,0,.02);a.rotation.x=-Math.PI/2;
    for(let j=0;j<9;j++){const f=leafMesh(w,organic(0xc7c4b0,.88,'leaf'),.43-j*.016,.075);f.position.set(s*(.34+j*.09),-.015,-.06+j*.021);f.rotation.set(-Math.PI/2,0,s*(1.00+j*.065));}
    return w;});
  const tail=leafMesh(G,m,.5,.19);tail.position.z=-.4;tail.rotation.x=-Math.PI/2;return {G,wings};
}
function birdPose(b,u,flap=1){b.wings.forEach((w,i)=>w.rotation.z=(i?1:-1)*(.18+Math.sin(u*11)*.7*flap));}
function heartShape(){
  const s=new THREE.Shape();s.moveTo(0,-1.25);s.bezierCurveTo(-.35,-.84,-1.58,-.16,-1.58,.65);s.bezierCurveTo(-1.58,1.6,-.44,1.62,0,.81);s.bezierCurveTo(.44,1.62,1.58,1.6,1.58,.65);s.bezierCurveTo(1.58,-.16,.35,-.84,0,-1.25);return s;
}
const SYMBOLIC_PROPS={
  // --- Faith, reflection, prayer ------------------------------------------
  quran_open:story((st,g)=>{
    const support=group(g);support.position.y=-1.12;
    for(const a of[-.59,.59]){const b=box(support,1.75,.13,1.7,WOOD(),0,.05,0,.055);b.rotation.z=a;for(const z of[-.64,.64])box(b,1.48,.04,.06,copper(),0,.09,z);}
    st.book=bookModel(g,{sacred:true,scale:1.26});st.book.G.position.y=-.40;st.book.G.rotation.x=.19;floatingDust(st,g,52);
  },(st,u,q)=>{const k=S(q,u,.55,1.65),page=S(q,u,3.4,1.1,1);bookPose(st.book,k,page);st.G.scale.setScalar(E(u));dustPose(st,u,.38*k);atmospheric(st,u,.5*k);FX.cameraPush(st,u,.12);},{view:{height:4.0,distance:9.8,target:-.25},halo:(u,q)=>.34*S(q,u,.55,1.65)}),
  prayer_beads:story((st,g)=>{
    st.beads=Array.from({length:33},(_,i)=>sphere(g,.13,i%11===10?GOLD():WOOD()));
    st.thread=curveTube(g,Array.from({length:80},(_,i)=>{const a=i/80*TAU;return [1.25*Math.cos(a),1.57*Math.sin(a),.17*Math.sin(a*2)];}),.032,copper(),true);
    st.tassel=group(g);cyl(st.tassel,.13,.08,.32,GOLD(),0,-.07,0);
    for(let i=0;i<13;i++)link(st.tassel,[0,-.2,0],[.19*Math.cos(i*2.4),-.79,.12*Math.sin(i*2.4)],.019,ACC(),.011);
  },(st,u,q)=>{const k=S(q,u,.6,2.4);st.beads.forEach((b,i)=>{const a=i/33*TAU+k*TAU*.32; b.position.set(1.25*Math.cos(a),1.57*Math.sin(a),.17*Math.sin(a*2));b.scale.setScalar(safeScale(E(u-i*.024,.38)));});st.tassel.position.set(0,-1.51,0);st.tassel.rotation.z=.11*Math.sin(u*3);st.G.rotation.y=.25*Math.sin(u*.65);atmospheric(st,u,.38);}),
  mosque_arch:story((st,g)=>{floor(st,g,2.12,sandstone());ornamentalArch(g,0);st.wall=group(g);for(const x of[-1.8,1.8])box(st.wall,.33,3.05,.68,sandstone(),x,-.02,0);st.light=sculpt(g,archShape(1.11,1.52,-1.46),.025,lightMat(),0,0,-.24,.01);st.rings=lightRings(g,3);floatingDust(st,g,90);},
    (st,u,q)=>{const k=S(q,u,.9,1.6);glowPose(st.light,.87*k);spreadRings(st.rings,u,-1.53);st.rings.forEach(m=>{m.material.opacity*=k;});dustPose(st,u,.65*k);st.G.scale.setScalar(E(u));atmospheric(st,u,1*k);cameraPose(st,u,{yaw:.16*Math.cos(u*.37),distance:10-.65*k,height:1.7});},{halo:(u,q)=>.55*S(q,u,.9,1.6)}),
  crescent:story((st,g)=>{
    const sh=new THREE.Shape();sh.moveTo(.68,1.39);sh.bezierCurveTo(-.65,1.76,-1.66,.66,-1.37,-.53);sh.bezierCurveTo(-1.04,-1.74,.5,-1.83,1.28,-.49);sh.bezierCurveTo(.45,-.91,-.42,-.52,-.49,.37);sh.bezierCurveTo(-.54,.84,-.13,1.29,.68,1.39);
    st.m=sculpt(g,sh,.36,GOLD(),0,0,0,.07);st.star=sculpt(g,starShape(.34,5,.45),.18,GOLD(),.75,.62,.03,.035);floatingDust(st,g,66);
  },(st,u,q)=>{const k=S(q,u,.35,1.7);st.G.scale.setScalar(E(u));st.G.rotation.set(.07,-.55+.65*k,.10*Math.sin(u*.7));st.star.scale.setScalar(safeScale(back((u-.6)/.7)));st.star.rotation.z=.15*u;dustPose(st,u,.55*k);atmospheric(st,u,k*.7);},{halo:(u,q)=>.42*S(q,u,.35,1.7)}),
  guidance_compass:story((st,g)=>{
    st.base=group(g);st.base.rotation.x=Math.PI/2;
    cyl(st.base,1.48,1.45,.30,copper());cyl(st.base,1.32,1.32,.055,ivory(),0,.18,0);
    for(let i=0;i<48;i++){const a=i*TAU/48,m=box(st.base,i%4?.024:.05,.028,i%4?.11:.21,INK(),Math.sin(a)*1.19,.224,Math.cos(a)*1.19,.008);m.rotation.y=a;}
    for(let i=0;i<4;i++){const m=sculpt(st.base,starShape(.22,4),.025,copper(),Math.sin(i*Math.PI/2)*.78,.225,Math.cos(i*Math.PI/2)*.78,.005);m.rotation.x=-Math.PI/2;}
    st.needle=group(st.base);st.needle.position.y=.27;
    for(const s of [-1,1]){const sh=new THREE.Shape();sh.moveTo(0,s*1.08);sh.lineTo(.16,0);sh.lineTo(-.16,0);sh.closePath();const m=sculpt(st.needle,sh,.045,s>0?ACC():INK(),0,0,0,.013);m.rotation.x=-Math.PI/2;}
    sphere(st.needle,.13,GOLD());torus(st.base,1.39,.07,GOLD(),0,.2,0).rotation.x=Math.PI/2;
  },(st,u,q)=>{const t=cue(q,u,0,1.25),k=out3(Math.max(0,t)/1.5);st.needle.rotation.y=(1-k)*(u*5.8+Math.sin(u*6))+(1-k)*.4;st.base.rotation.set(.77,.13*Math.sin(u*.6),-.22);st.G.scale.setScalar(E(u));atmospheric(st,u,.65*k);},{view:{height:1.2}}),
  prayer_rug:story((st,g)=>{
    const a=tex(640,1000),ctx=a.g;ctx.fillStyle='#713a26';ctx.fillRect(0,0,640,1000);
    for(const [m,c]of[[14,'#e8c997'],[24,'#392d24'],[45,'#e8c997'],[57,'#254638']]){ctx.strokeStyle=c;ctx.lineWidth=9;ctx.strokeRect(m,m,640-2*m,1000-2*m);}
    ctx.fillStyle='#d0a778';ctx.beginPath();ctx.moveTo(125,790);ctx.lineTo(125,380);ctx.quadraticCurveTo(125,225,320,132);ctx.quadraticCurveTo(515,225,515,380);ctx.lineTo(515,790);ctx.closePath();ctx.fill();
    ctx.fillStyle='#753e29';ctx.fillRect(153,400,334,364);
    const motif=(x,y,r)=>{ctx.save();ctx.translate(x,y);ctx.fillStyle='#e8c997';ctx.beginPath();for(let i=0;i<16;i++){const a=i*Math.PI/8,v=r*(i%2?.42:1),xx=Math.cos(a)*v,yy=Math.sin(a)*v;i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);}ctx.closePath();ctx.fill();ctx.restore();};
    for(let i=0;i<11;i++){motif(88,82+i*82,19);motif(552,82+i*82,19);}for(let i=0;i<5;i++){motif(155+i*82,87,20);motif(155+i*82,913,20);}motif(320,370,41);
    a.t.needsUpdate=true;
    const m=new THREE.MeshStandardMaterial({map:a.t,roughness:.95,side:THREE.DoubleSide,...(QUALITY.texture?{bumpMap:surfaceMaps('cloth').bumpMap,bumpScale:.026}:{})});
    st.rug=put(g,new THREE.PlaneGeometry(2.45,3.65,1,54).rotateX(-Math.PI/2),m,0,-1.38,0);
    st.roll=cyl(g,.24,.24,2.5,cloth(0x753e29),0,-1.11,-1.8);st.roll.rotation.z=Math.PI/2;
    st.fringe=group(g);for(let i=0;i<29;i++)for(const z of[-1.83,1.83])link(st.fringe,[-1.18+i*.084,-1.38,z],[-1.18+i*.084,-1.4,z+Math.sign(z)*.17],.012,ivory());
  },(st,u,q)=>{const k=S(q,u,.25,1.9),p=st.rug.geometry.attributes.position;for(let i=0;i<p.count;i++){const row=Math.floor(i/2),z=lerp(-1.825,1.825,row/54);const t=cl((z+1.825)/3.65),remain=Math.max(0,t-k);p.setZ(i,z-remain*3.65);p.setY(i,remain>.001?.13+.19*(1-Math.cos(remain*TAU*3)):0);}p.needsUpdate=true;st.rug.geometry.computeVertexNormals();st.roll.position.z=-1.825+3.65*k;st.roll.scale.set(1-k*.8,1,1-k*.8);st.roll.visible=k<.995;st.fringe.visible=k>.98;},{view:{height:6.9,distance:7.4,target:-.8}}),
  prayer_window:story((st,g)=>{
    const wall=organic(0x71665a,.96,'stone'),wood=WOOD();archFrame(g,1.50,1.80,-.16,wall,.54);
    for(const x of [-1.32,1.32])box(g,.40,3.06,.64,wall,x,-.04,-.14,.08);
    box(g,2.84,.22,.86,wall,0,-1.40,-.07,.05);
    st.shutters=[-1,1].map(s=>{const h=group(g);h.position.set(s*1.12,-.05,.17);
      box(h,1.10,2.46,.12,wood,-s*.54,0,0,.04);for(let i=0;i<10;i++)box(h,.96,.055,.16,wood,-s*.54,-1.04+i*.23,.02,.012);return h;});
    st.window=put(g,new THREE.PlaneGeometry(2.28,2.48),new THREE.MeshBasicMaterial({color:0xffd6a1,toneMapped:false}),0,-.02,-.48);
    st.key.position.set(0,.75,.20);floatingDust(st,g,86,0xf2d3a4);
  },(st,u,q)=>{const k=S(q,u,.5,1.65);st.shutters.forEach((a,i)=>a.rotation.y=(i?1:-1)*1.95*k);
    st.window.material.color.set(0x6a6559).lerp(new THREE.Color(0xffdeb0),k);dustPose(st,u,.18+.48*k);st.key.intensity=3+22*k;cameraPose(st,u,{height:.95,distance:9.5-.65*k,target:.02});}),
  
  // --- Patience, hardship, relief -----------------------------------------
  seed_grow:story((st,g)=>{st.cracks=crackedGround(g);st.seed=sphere(g,.18,copper(),0,-1.38,0);st.seed.scale.set(.75,.7,1.4);st.p=plantModel(g,{height:2.9,leaves:8});st.p.G.position.y=-1.55;floatingDust(st,g,45);},
    (st,u,q)=>{const k=S(q,u,.7,3.4);plantPose(st.p,k,u);st.seed.scale.setScalar(safeScale(.95*(1-k)));st.seed.visible=k<.9;dustPose(st,u,.35*k);atmospheric(st,u,.7*k);FX.cameraPush(st,u,.09);},{halo:(u,q)=>.3*S(q,u,.7,3.4)}),
  tree_storm:story((st,g)=>{
    st.oak=oliveTree(g);floatingDust(st,g,55,0xe4c993);
  },(st,u,q,o)=>{
    const calm=S(q,u,2.35,1.95),storm=1-calm;
    poseOlive(st.oak,u,storm,o);dustPose(st,u,.32*calm);
    st.mainLight.color.set(0xc1d7d9).lerp(new THREE.Color(0xffd89c),calm);
    st.mainLight.intensity=2.25+1.2*calm;st.rimLight.intensity=1.5+.5*calm;
    atmospheric(st,u,.8*calm);cameraPose(st,u,{yaw:.16+.12*Math.sin(u*.48),height:2.25,distance:10.8-.65*calm,target:.13});
  },{view:{height:2.35,distance:10.8,target:.12},halo:(u,q)=>.36*S(q,u,2.35,1.95)}),
  rock_obstacle:story((st,g)=>{floor(st,g,2.22,darkStone());for(const s of[-1,1])for(let i=0;i<4;i++)stone(g,.65+s*.04,s*(1.4+rng(i)*.36),-1.2+i*.65,-.5+i*.03,2+i);st.b=stone(g,1.1,0,-.46,.12,4);st.l=sculpt(g,archShape(.80,1.23,-1.46),.04,lightMat(0xffd796),0,0,-.8,.01);floatingDust(st,g,55);},
    (st,u,q)=>{const t=cue(q,u,0,1),k=S(q,u,1,2.2);st.b.position.set(2.7*k+FX.shake(t,.06),-.46+.16*Math.sin(k*Math.PI),.2+k*.15);st.b.rotation.z=-2.7*k;glowPose(st.l,.8*k);dustPose(st,u,k*.45);atmospheric(st,u,.85*k);cameraPose(st,u,{yaw:.03,distance:10-.8*k,height:1.6});},{halo:(u,q)=>.6*S(q,u,1,2.2)}),
  tunnel_light:story((st,g)=>{
    for(let i=0;i<7;i++){const z=-i*.75;archFrame(g,1.85,1.8,z,organic(i%2?0x403c36:0x595047,.94),.31);box(g,3.6,.18,.84,darkStone(),0,-1.54,z);}
    st.exit=sculpt(g,archShape(1.46,1.4,-1.48),.04,lightMat(),0,0,-5.05,.015);floatingDust(st,g,80);
  },(st,u,q)=>{const k=S(q,u,.8,3.2);glowPose(st.exit,.20+.80*k);dustPose(st,u,.18+.42*k);st.key.position.set(0,.3,-3.8);atmospheric(st,u,k);cameraPose(st,u,{yaw:0,height:.05,target:.02,distance:8.6-3.1*k});},{halo:(u,q)=>.58*S(q,u,.8,3.2)}),
  candle_hope:story((st,g)=>{floor(st,g,1.34,darkStone());st.candle=candleModel(g,2.6);st.candle.g.position.y=-1.56;floatingDust(st,g,60);},
    (st,u,q)=>{const k=S(q,u,.9,.7);candlePose(st.candle,u,k);dustPose(st,u,k*.35);atmospheric(st,u,k*.8);st.G.scale.setScalar(E(u));FX.cameraPush(st,u,.11);},{view:{distance:9.6,height:1.6},halo:(u,q)=>.6*S(q,u,.9,.7)}),
  rain_drought:story((st,g)=>{st.cracks=crackedGround(g);st.plants=Array.from({length:7},(_,i)=>{const p=plantModel(g,{height:.65+rng(i)*1.35,leaves:4});const a=i*2.399,r=i?1.33:0;p.G.position.set(Math.cos(a)*r,-1.55,Math.sin(a)*r);return p;});rippleRain(st,g,160);},
    (st,u,q)=>{const rain=S(q,u,.65,.6)*(1-S(q,u,4.2,.9,1)),grow=smooth((cue(q,u,0,.65)-1.05)/2.4);rainPose(st,u,rain);st.plants.forEach((p,i)=>plantPose(p,cl(grow*1.25-i*.035),u));st.cracks.scale.setScalar(1-.1*grow);atmospheric(st,u,grow*.7);},{view:{height:4,distance:9.8},halo:(u,q)=>.2*smooth((cue(q,u,0,.65)-1.05)/2.4)}),
  butterfly_emerge:story((st,g)=>{
    st.branch=curveTube(g,[[-1.55,1.5,0],[-.7,1.34,.1],[.45,1.6,-.1],[1.5,1.4,0]],.09,WOOD());
    st.pod=[-1,1].map(s=>{const a=group(g);a.position.set(.04,.8,0);const m=sphere(a,.52,organic(0x857b48),s*.19,-.43,0);m.scale.set(.62,1.5,.74);return a;});
    st.fly=group(g);cyl(st.fly,.075,.09,.77,INK());st.wings=[-1,1].map(s=>{const a=group(st.fly);for(const [r,y]of[[.55,.18],[.38,-.28]]){const l=sphere(a,r,ACC(),s*r*.73,y,0);l.scale.set(1.15,.75,.075);const inlay=sphere(a,r*.56,GOLD(),s*r*.82,y,.035);inlay.scale.set(1,.68,.04);}return a;});
    for(const s of[-1,1])curveTube(st.fly,[[s*.04,.35,0],[s*.15,.57,0],[s*.27,.67,.06]],.022,INK());floatingDust(st,g,44);
  },(st,u,q)=>{const k=S(q,u,.8,1.4),fly=S(q,u,2.15,2.4,1);st.pod.forEach((p,i)=>p.rotation.z=(i?1:-1)*1.1*k);st.fly.position.set(-1.05*fly,.28+fly*1.45,.35+fly*.7);st.fly.scale.setScalar(safeScale(k*.95));st.fly.visible=k>.001;st.wings.forEach((w,i)=>w.rotation.y=(i?1:-1)*Math.sin(u*(fly>0?14:5))*.9*k);dustPose(st,u,.45*k);atmospheric(st,u,k*.65);},{halo:(u,q)=>.32*S(q,u,.8,1.4)}),
  sunrise_hope:story((st,g)=>{
    floor(st,g,2.18,darkStone());st.peaks=group(g);
    for(let i=0;i<6;i++){const m=mountain(st.peaks,.78+rng(i)*.44,1.25+rng(i+3)*1.35,i+13,i%2?0x665b4b:0x897c65);m.position.set(-1.72+i*.69,-.65,-.22+rng(i+5)*.50);m.rotation.y=i;}
    st.sun=sphere(g,.67,new THREE.MeshBasicMaterial({color:0xffc36e}),0,-.75,-1.17);st.clouds=Array.from({length:5},(_,i)=>cloudSprite(g,-1.5+i*.7,1.28+rng(i)*.22,-1.42,.72,0xe5c394,.55,i));
  },(st,u,q)=>{const k=S(q,u,.65,3.25);st.sun.position.y=-.85+2.9*k;st.clouds.forEach((m,i)=>m.position.x=-1.5+i*.7+.12*Math.sin(u*.45+i));st.key.position.set(0,st.sun.position.y,-.2);atmospheric(st,u,k);cameraPose(st,u,{yaw:.05,height:1.35,distance:11.0-.35*k});},{halo:(u,q)=>.65*S(q,u,.65,3.25)}),
  // --- Repentance, choices, renewal ---------------------------------------
  two_paths:story((st,g)=>{
    floor(st,g,2.25,darkStone());st.good=curveTube(g,[[0,-1.43,1.65],[0,-1.43,.48],[-.55,-1.43,-.17],[-1.33,-1.43,-1.5]],.18,ivory());st.bad=curveTube(g,[[0,-1.43,1.65],[0,-1.43,.48],[.58,-1.43,-.17],[1.33,-1.43,-1.5]],.18,organic(0x47423e));st.b=sphere(g,.19,GLOW(.5));st.portal=group(g);st.portal.position.set(-1.3,-1.26,-1.4);torus(st.portal,.51,.07,copper(),0,.54,0);st.gl=softGlow(st.portal,.33,0,.54,0);st.rocks=Array.from({length:7},(_,i)=>stone(g,.16+rng(i)*.12,1.28+(rng(i)-.5)*.65,-1.36,-.75-rng(i+7)*.7,i+1));
  },(st,u,q,o)=>{const k=S(q,u,.8,2.4),s=o.reverse?1:-1;st.b.position.set(s*1.33*smooth((k-.35)/.65),-1.23,lerp(1.5,-1.5,k));glowPose(st.gl,.55*k);atmospheric(st,u,.75*k);cameraPose(st,u,{height:5.9,distance:8.1,yaw:.06,target:-.75});},{halo:(u,q)=>.25*S(q,u,.8,2.4)}),
  footsteps_return:story((st,g)=>{
    floor(st,g,2.25,sandstone());st.steps=Array.from({length:12},(_,i)=>{const G=group(g);const dark=organic(0x795c44);const a=sphere(G,.13,dark,0,0,0);a.scale.set(.72,.085,1.75);for(let j=0;j<4;j++){const b=sphere(G,.042,dark,(j-1.5)*.063,0,-.2+Math.abs(j-1.5)*.027);b.scale.y=.22;}const t=i/11,a_=i<6?0:Math.PI*.82;G.position.set(i<6?-.53+(i%2)*.24:.53+(i%2)*.24,-1.567,i<6?1.6-i*.50:-.9+(i-6)*.49);G.rotation.y=a_;return G;});st.arrow=sculpt(g,starShape(.32,3,.8),.05,GOLD(),.67,-1.48,1.8,.015);st.arrow.rotation.x=-Math.PI/2;
  },(st,u,q)=>{const k=S(q,u,.5,2.7);st.steps.forEach((m,i)=>{const a=cl(k*12-i);m.visible=a>.001;m.scale.setScalar(safeScale(a));});st.arrow.scale.setScalar(safeScale(out3((k-.8)/.2)));cameraPose(st,u,{height:6.8,distance:7.1,target:-.8,yaw:.04});}),
  clean_mirror:story((st,g)=>{const a=group(g);a.position.y=.06;box(a,2.69,3.31,.22,copper(),0,0,0,.11);box(a,2.39,3.02,.07,mat(0xc8d4d6,.9,.05,{envMapIntensity:1.4}),0,0,.14,.045);st.dirts=Array.from({length:48},(_,i)=>{const m=sphere(a,.14+rng(i)*.16,new THREE.MeshBasicMaterial({color:0x544b3a,transparent:true,opacity:.65,depthWrite:false}), (rng(i+9)-.5)*2.16,(rng(i+33)-.5)*2.8,.195);m.scale.z=.12;return m;});st.wipe=box(a,.23,2.94,.16,cloth(PAL.cream),-1.25,0,.32,.08);floatingDust(st,g,55);},
    (st,u,q)=>{const k=S(q,u,.65,2.25);st.wipe.position.x=-1.28+2.56*k;st.wipe.visible=k>.005&&k<.998;st.dirts.forEach(m=>m.material.opacity=.65*(1-smooth((st.wipe.position.x-m.position.x+.15)/.5)));dustPose(st,u,.25*Math.sin(k*Math.PI));st.G.rotation.y=.3*Math.sin(u*.6);atmospheric(st,u,k*.6);}),
  new_page:story((st,g)=>{st.book=bookModel(g,{scale:1.48});st.book.G.position.y=-.1;st.book.G.rotation.x=.2;floatingDust(st,g,42);},
    (st,u,q)=>{const k=S(q,u,.45,1.5),p=S(q,u,2.3,1.45,1);bookPose(st.book,k,p);st.G.scale.setScalar(E(u));dustPose(st,u,.45*p);atmospheric(st,u,.64*p);},{view:{height:4.7,distance:9.4,target:-.15}}),
  leaf_regrow:story((st,g)=>{floor(st,g,1.65);st.b=curveTube(g,[[0,-1.5,0],[.12,-.5,0],[-.25,.5,.05],[.05,1.72,0]],.12,WOOD());st.old=leafMesh(g,organic(0x986144),1.18,.42);st.new=leafMesh(g,LEAF(),1.30,.46);st.old.position.set(-.22,.57,.08);st.new.position.set(-.2,.57,.1);floatingDust(st,g,35);},
    (st,u,q)=>{const k=S(q,u,.6,1.6),r=S(q,u,1.9,1.6,1);st.old.position.set(-.22-.95*k,.58-2.12*k,.15);st.old.rotation.set(k*1.2,2*k,-.8+3.3*k);st.old.visible=k<.92;st.new.scale.setScalar(safeScale(back(r)));st.new.rotation.z=.54+.06*FX.wind(u);dustPose(st,u,.4*r);atmospheric(st,u,.6*r);}),
  clear_water:story((st,g)=>{
    const c=mat(0xd0e4e9,0,.12,{transparent:true,opacity:.30,depthWrite:false,side:THREE.DoubleSide,envMapIntensity:1.25});const pts=[[.05,0],[1.08,0],[1.22,.2],[1.45,1.15],[1.48,1.45]].map(p=>new THREE.Vector2(...p));put(g,new THREE.LatheGeometry(pts,64),c,0,-1.43,0);torus(g,1.48,.045,c,0,.02,0).rotation.x=Math.PI/2;
    st.water=cyl(g,1.41,1.08,1.0,mat(0x78513a,.08,.25,{transparent:true,opacity:.87}),0,-.80,0);st.sed=particles(g,110,0x8b6746,.06,22);st.rings=lightRings(g,3,0xa9d5dc);
  },(st,u,q)=>{const k=S(q,u,.9,2.7);st.water.material.color.set(0x78513a).lerp(new THREE.Color(0x68b4c2),k);st.water.material.opacity=.88-.32*k;setParticles(st.sed,(i,a,b,c)=>[Math.cos(a*TAU)*b*1.01,-1.27+(1-k)*c*.95,Math.sin(a*TAU)*b*1.01],.68*(1-k));spreadRings(st.rings,u,-.27);st.rings.forEach(m=>m.material.opacity*=k*.5);atmospheric(st,u,k*.55);},{view:{height:3.5,distance:9.2}}),

  // --- Provision, trust, work ---------------------------------------------
  wheat_growth:story((st,g)=>{floor(st,g,2.15);st.wheat=Array.from({length:15},(_,i)=>{const a=i*2.399,r=.35+1.45*rng(i+1);const p=plantModel(g,{height:1.4+rng(i+18)*1.6,leaves:4,wheat:true,color:0xa0a05a});p.G.position.set(Math.cos(a)*r,-1.56,Math.sin(a)*r);return p;});floatingDust(st,g,55);},
    (st,u,q)=>{const k=S(q,u,.5,3.3);st.wheat.forEach((p,i)=>plantPose(p,cl(k*1.2-rng(i)*.18),u,.31));dustPose(st,u,.42*k);atmospheric(st,u,k*.6);}),
  bird_provision:story((st,g)=>{
    floor(st,g,1.85,darkStone());for(let i=0;i<30;i++){const a=i*TAU/30,r=.64+rng(i)*.35;curveTube(g,Array.from({length:6},(_,j)=>{const t=a+j*.19;return[Math.cos(t)*r,-1.35+.21*rng(j+i),Math.sin(t)*r];}),.037,WOOD());}
    for(let i=0;i<2;i++){const m=sphere(g,.15,ivory(),i*.29-.15,-1.32,.02);m.scale.y=1.4;}
    st.b=birdModel(g);st.food=leafMesh(st.b.G,LEAF(),.3,.12);st.food.position.set(.02,.02,.57);
  },(st,u,q)=>{const k=S(q,u,.5,2.1),r=S(q,u,2.8,2.3,1);const a=TAU*(k*.5+r*.5);st.b.G.position.set(Math.sin(a)*1.75,-.83+2.6*Math.sin(Math.PI*(k+r)/2),Math.cos(a)*.68-.68);st.b.G.rotation.y=a+Math.PI*.5;birdPose(st.b,u,k<.99||r>0&&r<.99?1:.25);st.food.visible=r>.05;atmospheric(st,u,.35+.35*r);},{view:{distance:10.8,height:2.4}}),
  well_water:story((st,g)=>{
    floor(st,g,2.06,sandstone());for(let row=0;row<4;row++)for(let i=0;i<14;i++){const a=(i+.5*(row%2))*TAU/14;const m=box(g,.54,.28,.32,sandstone(),Math.cos(a)*1.18,-1.41+row*.29,Math.sin(a)*1.18,.045);m.rotation.y=Math.PI/2-a;}
    cyl(g,.94,.94,.04,WATER(),0,-1.40,0);for(const x of[-1.28,1.28])box(g,.18,2.7,.23,WOOD(),x,-.25,-.25);link(g,[-1.49,1.09,-.25],[1.49,1.09,-.25],.11,WOOD());st.spool=cyl(g,.27,.27,.56,copper(),0,.9,-.23);st.spool.rotation.z=Math.PI/2;
    st.bucket=group(g);cyl(st.bucket,.39,.30,.62,WOOD());torus(st.bucket,.40,.035,copper(),0,.30,0).rotation.x=Math.PI/2;torus(st.bucket,.33,.035,copper(),0,-.20,0).rotation.x=Math.PI/2;torus(st.bucket,.39,.036,copper(),0,.32,0,Math.PI);st.water=cyl(st.bucket,.34,.29,.10,WATER(),0,.22,0);st.rope=cyl(g,.025,.025,1,copper());
  },(st,u,q)=>{const down=S(q,u,.3,1.5),up=S(q,u,2.05,2.1,1);const y=.42-1.72*down+2.1*up;st.bucket.position.set(0,y,.0);st.bucket.rotation.z=.07*Math.sin(u*2.7);const top=.88,bottom=Math.min(top-.02,y+.6);st.rope.position.set(0,(top+bottom)/2,0);st.rope.scale.y=top-bottom;st.spool.rotation.x=(down-up)*7;st.water.visible=down>.96;atmospheric(st,u,.7*up);},{view:{height:3.3,distance:10.5},halo:(u,q)=>.35*S(q,u,2.05,2.1,1)}),
  sailing_boat:story((st,g)=>{st.water=waveSurface(g,4.25,3.45);st.water.position.y=-1.44;st.boat=group(g);woodenHull(st.boat,{width:.57,length:1.38,depth:.37});link(st.boat,[0,.14,0],[0,2.16,0],.055,copper());const sail=new THREE.Shape();sail.moveTo(0,.28);sail.lineTo(0,2.1);sail.quadraticCurveTo(.63,1.35,.9,.28);sail.closePath();sculpt(st.boat,sail,.027,ivory(),0,0,0,.01);floatingDust(st,g,35);},
    (st,u,q)=>{const k=S(q,u,.65,3.4);animateWave(st.water,u,.115);st.boat.position.set(lerp(-.75,.65,k),-1.14+FX.float(u,.11),lerp(.65,-.5,k));st.boat.rotation.set(.09*Math.sin(u*2),.4-.95*k,.13*Math.sin(u*2.6));dustPose(st,u,.26*k);atmospheric(st,u,k*.68);},{view:{height:3.4,distance:10.1}}),
  stream_flow:story((st,g)=>{
    floor(st,g,2.26,sandstone());st.paths=[[[0,1.75],[0,.8],[0,.05],[-1.48,-1.47]],[[0,1.75],[0,.8],[0,.05],[0,-1.9]],[[0,1.75],[0,.8],[0,.05],[1.48,-1.47]]].map(p=>new THREE.CatmullRomCurve3(p.map(([x,z])=>V(x,-1.48,z))));
    st.channels=st.paths.map(c=>put(g,new THREE.TubeGeometry(c,52,.17,12,false),WATER()));
    st.drops=Array.from({length:33},(_,i)=>sphere(g,.065,i%4===0?GLOW(.4):mat(0xa4d9e5,.1,.2)));
    for(let i=0;i<10;i++){const p=plantModel(g,{height:.35+rng(i)*.30,leaves:3});p.G.position.set(Math.cos(i*2.399)*1.73,-1.55,Math.sin(i*2.399)*1.73);plantPose(p,1,0);}
  },(st,u,q)=>{const k=S(q,u,.55,2.25);st.channels.forEach(m=>{m.material.opacity=.22+.61*k;});st.drops.forEach((m,i)=>{const t=(u*.5+i/11)%1;st.paths[i%3].getPointAt(t,m.position);m.position.y+=.12;m.visible=k>t;m.scale.setScalar(safeScale(k));});atmospheric(st,u,k*.6);cameraPose(st,u,{height:6.4,distance:8,target:-.9});}),
  palm_dates:story((st,g)=>{
    floor(st,g,2.1,sandstone());st.trunk=group(g);taperedBranch(st.trunk,[[0,-1.56,0],[.02,-.82,0],[.11,-.12,.02],[.18,.56,0],[.13,1.31,0]],[.21,.19,.16,.14,.13],BARK(),{sides:16,segments:42,rough:.11});for(let i=0;i<19;i++){const y=-1.48+i*.145,a=.12*Math.sin(i*.12),m=torus(st.trunk,.185-i*.003,.012,organic(0x63452e,.96,'bark'),a,y,0);m.rotation.x=Math.PI/2;}
    st.crown=group(g);st.crown.position.set(.13,1.31,0);st.fronds=Array.from({length:10},(_,i)=>{const f=group(st.crown);f.rotation.y=i*TAU/10;curveTube(f,[[0,0,0],[.55,.55,0],[1.04,.31,0],[1.42,-.13,0]],.047,LEAF());for(let j=0;j<11;j++)for(const s of[-1,1]){const l=leafMesh(f,LEAF(),.36-.012*j,.064);l.position.set(.1+j*.11,.34*Math.sin(j/10*Math.PI),0);l.rotation.set(s*1.15,0,-.72-j*.03);}return f;});
    st.dates=Array.from({length:27},(_,i)=>{const a=i*2.399,r=.21+.26*rng(i);const m=sphere(st.crown,.10,organic(0x9a552d),r*Math.cos(a),-.3-.30*rng(i+7),r*Math.sin(a));m.scale.y=1.5;return m;});
  },(st,u,q)=>{const k=S(q,u,.9,2.1);st.fronds.forEach((f,i)=>f.rotation.z=.10*FX.wind(u,i));st.dates.forEach((m,i)=>{const a=out3(k*1.3-i*.012);m.scale.set(safeScale(a),safeScale(a*1.5),safeScale(a));});atmospheric(st,u,k*.68);},{view:{height:2.5,distance:11.1}}),
  // --- Passing time, mortality, impermanence ------------------------------
  leaf_fall:story((st,g)=>{
    floor(st,g,1.82,darkStone());curveTube(g,[[-1.3,1.8,-.05],[-.4,1.45,0],[.65,1.6,.2],[1.4,1.27,.0]],.10,WOOD());st.l=leafMesh(g,organic(0xb97539),1.15,.42);st.l.position.set(.1,1.36,.13);st.vein=curveTube(st.l,[[0,0,.02],[0,.52,.03],[0,1.02,.02]],.015,copper());
  },(st,u,q)=>{const k=S(q,u,.7,3.1);st.l.position.set(.1+.78*Math.sin(k*TAU*1.15),1.36-2.83*k,.13+.28*Math.sin(k*Math.PI));st.l.rotation.set(.4+k*3.4,k*4.1,Math.PI+.55*Math.sin(u*4));atmospheric(st,u,.48*(1-k));FX.cameraPush(st,u,.08);}),
  candle_life:story((st,g)=>{floor(st,g,1.43,darkStone());st.candle=candleModel(g,2.55);st.candle.g.position.y=-1.56;st.wax=cyl(g,.39,.39,.06,ivory(),0,-1.51,0);st.smoke=particles(g,55,0xa9a69c,.08,27);},
    (st,u,q)=>{const k=S(q,u,.85,3.6),ext=S(q,u,4.2,.65,1);candlePose(st.candle,u,1-ext,1-.84*k);st.wax.scale.set(1+.42*k,1,1+.42*k);setParticles(st.smoke,(i,a,b,c)=>[Math.sin(b*TAU+u*1.4)*.17*c,-1.56+2.55*(1-.84*k)+((a+u*.32)%1)*1.6,(c-.5)*.35],.42*ext);atmospheric(st,u,.7*(1-ext));},{halo:(u,q)=>.45*(1-S(q,u,4.2,.65,1))}),
  sundial:story((st,g)=>{
    floor(st,g,2.0,sandstone());cyl(g,1.53,1.56,.24,ivory(),0,-1.34,0);for(let i=0;i<24;i++){const a=i*TAU/24,m=box(g,.055,.025,i%2?.12:.23,copper(),Math.sin(a)*1.32,-1.205,Math.cos(a)*1.32,.009);m.rotation.y=a;}
    const s=new THREE.Shape();s.moveTo(0,0);s.lineTo(.94,0);s.lineTo(.84,1.18);s.closePath();sculpt(g,s,.13,copper(),-.5,-1.2,0,.018);
    st.shadow=group(g);st.shadow.position.y=-1.18;const m=box(st.shadow,.43,.012,1.63,new THREE.MeshBasicMaterial({color:0x382f26,transparent:true,opacity:.62,depthWrite:false}),.3,0,.65,.005);m.rotation.y=.12;st.sun=sphere(g,.24,GLOW(.8));},
    (st,u,q)=>{const k=S(q,u,.5,3.8),a=-1.2+2.4*k;st.sun.position.set(1.6*Math.sin(a),.8+Math.cos(a)*1.0,-.7);st.shadow.rotation.y=-a;st.key.position.copy(st.sun.position);atmospheric(st,u,.85);cameraPose(st,u,{height:4.9,distance:9.2,target:-.65});}),
  sand_hourglass:story((st,g)=>{
    const brass=GOLD(),wood=WOOD(),glass=mat(0xb8d6d5,0,.18,{transparent:true,opacity:.20,depthWrite:false,side:THREE.DoubleSide});
    const shape=[[.88,-1.36],[.90,-1.19],[.78,-.78],[.36,-.27],[.065,0],[.36,.27],[.78,.78],[.90,1.19],[.88,1.36]].map(p=>new THREE.Vector2(...p));
    put(g,new THREE.LatheGeometry(new THREE.SplineCurve(shape).getPoints(84),80),glass);
    for(const y of [-1.45,1.45]){cyl(g,1.07,1.07,.17,wood,0,y,0);cyl(g,.98,.98,.045,brass,0,y-Math.sign(y)*.10,0);}
    for(let i=0;i<4;i++){const a=(i+.5)*TAU/4;link(g,[Math.cos(a)*.98,-1.40,Math.sin(a)*.98],[Math.cos(a)*.98,1.40,Math.sin(a)*.98],.043,brass);}
    st.top=put(g,new THREE.ConeGeometry(.78,1.12,64),organic(0xc7a374,.95,'earth'),0,.75,0);st.top.rotation.z=Math.PI;
    st.pile=put(g,new THREE.ConeGeometry(.78,.95,64),organic(0xc7a374,.95,'earth'),0,-1.32,0);
    st.grains=particles(g,105,0xe2c490,.025,62);floatingDust(st,g,36);
  },(st,u,q)=>{const k=S(q,u,.5,3.9);st.top.scale.setScalar(safeScale(1-k));st.top.position.y=.20+.56*(1-k);st.top.visible=k<.995;
    st.pile.scale.setScalar(safeScale(k));st.pile.position.y=-1.35+.475*k;setParticles(st.grains,(i,a,b,c)=>[(b-.5)*.066,-((u*.73+a)%1)*1.22,(c-.5)*.066],.85*Math.sin(Math.PI*k));dustPose(st,u,.17);atmospheric(st,u,.42);}),
  dandelion:story((st,g)=>{
    floor(st,g,1.38);curveTube(g,[[0,-1.55,0],[.12,-.2,0],[-.18,.9,0],[0,1.18,0]],.052,LEAF());sphere(g,.22,organic(0x9c8150),0,1.18,0);st.seeds=Array.from({length:50},(_,i)=>{const a=i*2.399,y=1-2*(i+.5)/50,r=Math.sqrt(1-y*y),d=V(Math.cos(a)*r,y,Math.sin(a)*r),p=group(g);link(p,[0,0,0],[0,.40,0],.012,copper());for(let j=0;j<5;j++)link(p,[0,.36,0],[Math.cos(j*TAU/5)*.13,.56,Math.sin(j*TAU/5)*.13],.009,ivory());p.quaternion.setFromUnitVectors(V(0,1,0),d);return {p,d,i};});
  },(st,u,q)=>{const k=S(q,u,.8,3.9);st.seeds.forEach(({p,d,i})=>{const e=cl(k*1.55-rng(i)*.5);p.position.set(d.x*.21+e*(1.2+rng(i)*1.0),1.18+d.y*.21+e*(.7+rng(i+8)*.9)+Math.sin(u*2+i)*.06*e,d.z*.21+e*(rng(i+16)-.5)*1.65);p.rotation.z=Math.atan2(-d.x,d.y)+e*.9;});atmospheric(st,u,.5*k);cameraPose(st,u,{distance:11.1,height:2.2,x:.35*k});}),
  vanishing_footprints:story((st,g)=>{
    floor(st,g,2.2,sandstone());st.steps=Array.from({length:7},(_,i)=>{const G=group(g);G.position.set((i%2?1:-1)*.25,-1.562,1.65-i*.45);const m=sphere(G,.15,organic(0x80644c));m.scale.set(.72,.07,1.58);for(let j=0;j<4;j++){const t=sphere(G,.048,organic(0x80644c),(j-1.5)*.065,.003,-.23+Math.abs(j-1.5)*.018);t.scale.y=.19;}return G;});st.wave=waveSurface(g,4.1,2.65,WATER(),26);st.wave.position.y=-1.50;st.foam=particles(g,85,0xdce8e4,.055,10);
  },(st,u,q)=>{const k=S(q,u,.7,2.9);animateWave(st.wave,u,.044,5);st.wave.position.z=-3.2+4.0*k;st.steps.forEach(m=>m.visible=m.position.z>st.wave.position.z+1.25);setParticles(st.foam,(i,a,b,c)=>[(a-.5)*4.02,-1.43+c*.065,st.wave.position.z+1.25+(b-.5)*.14],.75*Math.sin(k*Math.PI));cameraPose(st,u,{height:6.4,distance:8,target:-.8});}),
  // --- The heart, support, inner life -------------------------------------
  heart_heal:story((st,g)=>{
    st.heart=group(g);const halves=[],material=organic(0x999083,.92,'stone');
    for(const sign of[-1,1]){
      const sh=new THREE.Shape();sh.moveTo(0,-1.25);sh.bezierCurveTo(sign*.35,-.84,sign*1.58,-.16,sign*1.58,.65);sh.bezierCurveTo(sign*1.58,1.6,sign*.44,1.62,0,.81);sh.lineTo(.12,.4);sh.lineTo(-.09,.12);sh.lineTo(.085,-.2);sh.lineTo(0,-1.25);sh.closePath();
      halves.push(inflatedRelief(st.heart,sh,.67,material));
    }
    st.halves=halves;st.whole=inflatedRelief(st.heart,heartShape(),.90,material);
    st.seam=curveTube(st.heart,[[0,-1.24,.065],[.04,-.73,.33],[.085,-.2,.47],[-.09,.12,.48],[.12,.4,.44],[.07,.65,.27],[0,.81,.085]],.035,GOLD(),false,74);
    floatingDust(st,g,90);
  },(st,u,q)=>{
    const k=S(q,u,.65,2.25),complete=k>.977;
    st.halves.forEach((m,i)=>{const sign=i?1:-1;m.position.x=sign*.63*(1-k);m.rotation.z=sign*.28*(1-k);m.visible=!complete;});
    st.whole.visible=complete;st.seam.visible=complete;
    st.heart.scale.setScalar(.92*E(u)*(1+.019*k*Math.sin(u*5)));
    dustPose(st,u,.55*k);atmospheric(st,u,.7*k);
  },{halo:(u,q)=>.42*S(q,u,.65,2.25)}),
  heart_clean:story((st,g)=>{
    st.heart=inflatedRelief(g,heartShape(),.88,organic(0xb57552,.78,'stone'));st.soot=Array.from({length:42},(_,i)=>{const a=i*2.399,r=.28+.80*rng(i),m=stone(g,.16+rng(i+5)*.18,Math.cos(a)*r,Math.sin(a)*r+.19,.48,i+4,darkStone());return {m,x:m.position.x,y:m.position.y};});floatingDust(st,g,78);},
    (st,u,q)=>{const k=S(q,u,.6,2.8);st.soot.forEach(({m,x,y},i)=>{const e=out3(k*1.4-i*.008);m.position.set(x*(1+e*.8),y-e*2.2,.48+e*.8);m.scale.setScalar(safeScale(1-e));});st.heart.scale.setScalar(.93*E(u)*(1+.018*Math.sin(u*4)));dustPose(st,u,.45*k);atmospheric(st,u,k*.72);},{halo:(u,q)=>.41*S(q,u,.6,2.8)}),
  shared_arch:story((st,g)=>{
    const m=organic(0x9c8c74,.94,'stone');
    for(const x of [-1.45,1.45])for(let i=0;i<5;i++)box(g,.69,.27,.79,m,x,-1.41+i*.28,0,.045);
    st.blocks=Array.from({length:13},(_,i)=>{const a=i*Math.PI/12,px=1.44*Math.cos(a),py=-.18+1.44*Math.sin(a),b=box(g,.40,.62,.77,i===6?GOLD():m,px,py,0,.038);b.rotation.z=a-Math.PI/2;return {b,px,py,i};});
    floatingDust(st,g,52);
  },(st,u,q)=>{const k=S(q,u,.65,1.7),join=S(q,u,2.4,1.45,1);
    st.blocks.forEach(({b,px,py,i})=>{const key=i===6,t=key?join:smooth(k*1.46-Math.min(i,12-i)*.078);b.position.set(px*(1+.34*(1-t)),py+(key?1.26:.58)*(1-t),0);b.visible=t>.005;b.scale.setScalar(safeScale(t));});dustPose(st,u,.23+.28*join);atmospheric(st,u,.65*join);}),
  feather_balance:story((st,g)=>{
    floor(st,g,1.35,darkStone());cyl(g,.075,.14,2.8,copper(),0,-.18,0);st.beam=group(g);st.beam.position.y=1.15;box(st.beam,3.5,.13,.15,copper());
    st.pans=[-1,1].map(s=>{const G=group(g);cyl(G,.62,.56,.12,copper(),0,-1.16,0);for(let i=0;i<3;i++){const a=i*TAU/3;link(G,[0,0,0],[Math.cos(a)*.55,-1.13,Math.sin(a)*.55],.018,copper());}return G;});
    st.rock=stone(st.pans[0],.52,0,-.68,0,5);
    const f=leafMesh(st.pans[1],ivory(),1.16,.30);f.position.set(-.1,-1.09,.04);f.rotation.z=.45;
    curveTube(f,[[0,0,.04],[0,.5,.04],[0,1.15,.04]],.021,copper());
  },(st,u,q)=>{const k=S(q,u,.65,1.7),a=-.28*Math.cos(u*4)*Math.exp(-Math.max(0,u-.5)*1.1)+.26*(1-k);st.beam.rotation.z=a;st.pans.forEach((p,i)=>{const s=i?1:-1;p.position.set(s*Math.cos(a)*1.63,1.15+s*Math.sin(a)*1.63,0);});st.rock.scale.setScalar(1-.75*k);atmospheric(st,u,.6*k);}),
  untangle_rope:story((st,g)=>{
    st.rope=curveTube(g,Array.from({length:100},(_,i)=>{const a=i/99*TAU*2;return [Math.sin(a)*1.2,Math.sin(a*1.5)*.75,Math.cos(a*2)*.5];}),.095,WOOD(),false,96);
    st.p=st.rope.geometry.attributes.position;st.base=Float32Array.from(st.p.array);
  },(st,u,q)=>{const k=S(q,u,.7,2.65);const p=st.p;for(let i=0;i<p.count;i++){const row=Math.floor(i/11),t=row/96,a=(i%11)/10*TAU,xx=-1.8+t*3.6,yy=.20*Math.sin(t*TAU)+.095*Math.cos(a),zz=.095*Math.sin(a);p.setXYZ(i,lerp(st.base[i*3],xx,k),lerp(st.base[i*3+1],yy,k),lerp(st.base[i*3+2],zz,k));}p.needsUpdate=true;st.rope.geometry.computeVertexNormals();st.rope.geometry.computeBoundingSphere();st.G.rotation.y=.22*Math.sin(u*.5);atmospheric(st,u,k*.68);}),

  // --- Symbolic environments for scriptural & historical storytelling ------
  ark_storm:story((st,g)=>{
    st.sea=waveSurface(g,4.75,3.85,WATER(),46);st.sea.position.y=-1.40;
    st.ark=group(g);woodenHull(st.ark,{width:1.0,length:1.74,depth:.58});
    for(let i=0;i<10;i++){const t=-1.17+i*.26;for(const s of[-1,1])box(st.ark,.10,.29,.12,WOOD(),s*.82,.43,t);}
    for(const s of[-1,1])box(st.ark,.11,.10,2.60,copper(),s*.83,.59,0);
    box(st.ark,1.43,.83,1.72,WOOD(),0,.74,.05,.05);
    for(const s of[-1,1]){const roof=box(st.ark,.88,.13,1.94,organic(0x4e3327),s*.40,1.25,.05);roof.rotation.z=s*.37;for(let i=0;i<3;i++)box(st.ark,.035,.24,.29,INK(),s*.725,.77,-.52+i*.50);}

    rippleRain(st,g,120);st.clouds=Array.from({length:9},(_,i)=>cloudSprite(g,-1.85+(i%5)*.91,2.05+rng(i)*.30,-.9+(Math.floor(i/5)-.5)*.49,1.02,0x89949c,.8,i));
  },(st,u,q)=>{const k=S(q,u,2.4,2.5),storm=1-k;animateWave(st.sea,u,.13+.26*storm,3.9);st.ark.position.set(.17*Math.sin(u*.8),-.95+(.08+.20*storm)*Math.sin(u*3.1),0);st.ark.rotation.set(storm*.17*Math.sin(u*2.4),.36+.19*Math.sin(u*.65),storm*.24*Math.sin(u*3.5));rainPose(st,u,storm*.8);st.clouds.forEach((m,i)=>{m.position.x=-1.85+(i%5)*.91+2.25*k;m.material.opacity=.75*(1-k*.63);});atmospheric(st,u,k*.92);},{view:{height:2.55,distance:11.4},halo:(u,q)=>.48*S(q,u,2.4,2.5)}),
  ancient_well:story((st,g)=>{
    floor(st,g,2.18,sandstone());for(let row=0;row<6;row++)for(let i=0;i<16;i++){const a=(i+.5*(row%2))*TAU/16;const m=box(g,.52,.26,.34,row%2?sandstone():organic(0x8e7a60),Math.cos(a)*1.22,-1.43+row*.248,Math.sin(a)*1.22,.055);m.rotation.y=Math.PI/2-a;}
    cyl(g,1.02,1.02,.035,mat(0x273c3c,.1,.30),0,-1.47,0);st.bucket=group(g);cyl(st.bucket,.35,.27,.56,WOOD());torus(st.bucket,.34,.04,copper(),0,.29,0).rotation.x=Math.PI/2;torus(st.bucket,.30,.04,copper(),0,-.18,0).rotation.x=Math.PI/2;torus(st.bucket,.35,.038,copper(),0,.29,0,Math.PI);st.rope=cyl(g,.026,.027,1,WOOD());floatingDust(st,g,62);
  },(st,u,q)=>{const k=S(q,u,.55,2.8);const y=1.50-2.51*k;st.bucket.position.set(0,y,0);st.bucket.rotation.y=.3*Math.sin(u*2);const a=y+.64,b=2.38;st.rope.position.y=(a+b)/2;st.rope.scale.y=Math.max(.001,b-a);dustPose(st,u,.24);cameraPose(st,u,{height:4.2+1.2*k,distance:9.7-.7*k,target:-.55});}),
  torn_shirt:story((st,g)=>{
    st.left=group(g);st.right=group(g);
    for(const s of[-1,1]){const sh=new THREE.Shape();sh.moveTo(0,-1.47);sh.lineTo(s*1.13,-1.47);sh.lineTo(s*1.12,.30);sh.lineTo(s*1.63,.02);sh.lineTo(s*1.93,.82);sh.lineTo(s*.82,1.43);sh.lineTo(s*.34,1.43);sh.quadraticCurveTo(s*.25,1.05,0,1.04);sh.lineTo(.12,.55);sh.lineTo(-.12,.14);sh.lineTo(.11,-.35);sh.lineTo(-.08,-.83);sh.closePath();sculpt(s<0?st.left:st.right,sh,.07,cloth(0xd8c5a3),0,0,0,.018);}
    st.door=group(g);st.door.position.set(0,.0,-.51);box(st.door,3.45,4.01,.14,WOOD(),0,0,0,.05);for(let x=-1.28;x<=1.28;x+=.51)box(st.door,.025,3.95,.025,copper(),x,0,.09,.006);st.door.scale.setScalar(.93);st.left.position.z=.02;st.right.position.z=.02;
  },(st,u,q)=>{const k=S(q,u,.8,1.75);st.left.position.x=-.68*k;st.right.position.x=.68*k;st.left.rotation.y=-.23*k;st.right.rotation.y=.23*k;st.left.rotation.z=-.11*k;st.right.rotation.z=.11*k;st.door.rotation.y=.18+.15*k;st.G.scale.setScalar(.87*E(u));atmospheric(st,u,.46*k);}),
  grain_storage:story((st,g)=>{
    floor(st,g,2.15,sandstone());st.sacks=Array.from({length:9},(_,i)=>{const G=group(g);const a=i*2.399,r=i<4?1.10:.58;G.position.set(Math.cos(a)*r,-1.12+(i>=4?.70:0),Math.sin(a)*r);const m=sphere(G,.47,organic(0xb2925f));m.scale.set(.94,1.2,.83);cyl(G,.20,.26,.16,cloth(0xad8f61),0,.47,0);torus(G,.235,.028,WOOD(),0,.43,0).rotation.x=Math.PI/2;return G;});st.wheat=Array.from({length:7},(_,i)=>{const p=plantModel(g,{wheat:true,height:2.1+rng(i)*.7,leaves:3,color:0x968548});p.G.position.set(-1.65+i*.49,-1.55,-1.24);return p;});st.grains=particles(g,100,0xd7b46a,.052,39);
  },(st,u,q)=>{const k=S(q,u,.5,2.9),end=S(q,u,3.75,1.4,1);st.wheat.forEach((p,i)=>plantPose(p,cl(k*1.2-i*.03),u,.14));st.sacks.forEach((m,i)=>m.scale.setScalar(safeScale(back(k*1.7-i*.065))*(1-.18*end)));setParticles(st.grains,(i,a,b,c)=>[(a-.5)*1.6,1.65-((u*.46+b)%1)*2.7,(c-.5)*1.1],.65*Math.sin(k*Math.PI));atmospheric(st,u,.58*k);},{view:{height:3.6,distance:10.6}}),
  parting_sea:story((st,g)=>{
    floor(st,g,2.38,sandstone());
    st.walls=[-1,1].map(s=>{const G=group(g);const geo=new THREE.BoxGeometry(1.1,2.5,4.15,4,16,40);const p=geo.attributes.position;const orig=Float32Array.from(p.array);const m=put(G,geo,WATER());m.material.opacity=.84;const foam=particles(G,90,0xcbe9eb,.048,50+s);return {G,m,p,orig,foam,s};});
    st.path=flat(g,1.41,4.21,sandstone(),0,-1.565,0);floatingDust(st,g,46,0xaedee1);
  },(st,u,q)=>{const k=S(q,u,.75,2.45);st.walls.forEach(({G,m,p,orig,foam,s})=>{G.position.set(s*(.56+.94*k),-1.05+.75*k,0);G.scale.set(1, .39+.74*k,1);for(let i=0;i<p.count;i++){const j=i*3,x=orig[j],y=orig[j+1],z=orig[j+2];p.setXYZ(i,x-s*.28*Math.pow(cl((y+1.25)/2.5),2)+.13*Math.sin(z*3.5+y*2.4-u*4),y+.16*Math.cos(z*3.7+x*5-u*4)*(.3+.7*cl((y+1.25)/2.5)),z);}p.needsUpdate=true;m.geometry.computeVertexNormals();setParticles(foam,(i,a,b,c)=>[(a-.5)*.83-s*.24,1.20+.18*Math.sin(c*13-u*4),(c-.5)*4.0],k*.74);});st.path.visible=k>.06;dustPose(st,u,.4*k);atmospheric(st,u,.8*k);cameraPose(st,u,{yaw:.035,height:2.9,distance:10.6-1.0*k,target:-.35});},{view:{distance:10.7,height:3},halo:(u,q)=>.41*S(q,u,.75,2.45)}),
  river_basket:story((st,g)=>{
    st.water=waveSurface(g,4.1,3.9);st.water.position.y=-1.3;st.basket=group(g);
    put(st.basket,new THREE.SphereGeometry(1,40,20,0,TAU,Math.PI/2,Math.PI/2),WOOD()).scale.set(.69,.39,1.02);
    for(let i=0;i<8;i++){const t=i/7,r=.35+.31*t;const m=torus(st.basket,r,.042,copper(),0,-.35+.37*t,0);m.rotation.x=Math.PI/2;m.scale.y=1.47;}
    for(let i=0;i<22;i++){const a=i*TAU/22;curveTube(st.basket,[[Math.cos(a)*.31,-.33,Math.sin(a)*.48],[Math.cos(a)*.54,-.16,Math.sin(a)*.83],[Math.cos(a)*.67,.03,Math.sin(a)*.97]],.027,WOOD());}
    const lid=sphere(st.basket,1,cloth(0xd7c49b),0,.05,0);lid.scale.set(.64,.10,.95);
    st.reeds=Array.from({length:13},(_,i)=>{const p=plantModel(g,{height:.7+rng(i)*.9,leaves:3,color:0x698254});p.G.position.set((i%2?1:-1)*(1.53+.27*rng(i+4)),-1.32,-1.65+rng(i+50)*3.3);plantPose(p,1,0);return p;});
  },(st,u,q)=>{const k=S(q,u,.45,3.65);animateWave(st.water,u,.096,2.9);st.basket.position.set(-.48+.95*k,-1.03+FX.float(u,.09),1.05-2.13*k);st.basket.rotation.set(.08*Math.sin(u*2.3),-.3+.45*k,.12*Math.sin(u*1.8));st.reeds.forEach(p=>plantPose(p,1,u,.24));atmospheric(st,u,.46+.2*k);},{view:{height:3.8,distance:9.9}}),
  ancient_cave:story((st,g)=>{
    floor(st,g,2.25,darkStone());for(let j=0;j<3;j++)for(let i=0;i<9;i++){const a=i/8*Math.PI,r=1.58+.08*rng(j+i);stone(g,.62+rng(i+j)*.22,Math.cos(a)*r,-1.29+Math.sin(a)*2.73,-.38-j*.60,j*17+i+2,darkStone());}
    st.inner=sculpt(g,archShape(1.08,1.53,-1.51),.09,lightMat(0xeec17a),0,0,-1.98,.01);st.boulders=Array.from({length:5},(_,i)=>stone(g,.24+rng(i)*.22,(rng(i+2)-.5)*3.5,-1.40,.8+rng(i+40)*.80,i+6));floatingDust(st,g,64);
  },(st,u,q)=>{const k=S(q,u,1,2.55);glowPose(st.inner,.16+.81*k);dustPose(st,u,.24+.38*k);atmospheric(st,u,k*.80);cameraPose(st,u,{yaw:.04*Math.cos(u*.5),height:1.4,distance:11.4-.8*k});},{halo:(u,q)=>.5*S(q,u,1,2.55)}),
  ancient_city:story((st,g)=>{
    floor(st,g,2.35,sandstone());st.houses=Array.from({length:11},(_,i)=>{const a=i*2.399,r=.52+rng(i+2)*1.40,h=.65+rng(i+5)*1.5,G=group(g);G.position.set(Math.cos(a)*r,-1.56,Math.sin(a)*r);const w=.55+rng(i+8)*.28;box(G,w,h,w,sandstone(),0,h/2,0,.033);for(let j=0;j<3;j++)box(G,.13,.14,.15,sandstone(),(j-1)*w*.29,h+.07,w*.42,.015);box(G,.18,.35,.035,INK(),0,.18,w/2+.015,.015);if(h>1)box(G,.12,.16,.035,darkStone(),0,h*.78,w/2+.016,.007);return G;});st.sun=sphere(g,.53,new THREE.MeshBasicMaterial({color:0xffc57d}),0,1.7,-1.2);floatingDust(st,g,85);
  },(st,u,q)=>{const k=S(q,u,.6,3.4);st.sun.position.set(-1.46+2.6*k,1.6-.65*k,-1.56);dustPose(st,u,.37);st.key.position.copy(st.sun.position);atmospheric(st,u,.65);cameraPose(st,u,{yaw:-.43+k*.70,height:4.3,distance:10.2,target:-.45});}),
  // --- Additional symbolic props ------------------------------------------
  oil_lamp:story((st,g)=>{
    floor(st,g,1.45,darkStone());const b=sphere(g,1,copper(),0,-.91,0);b.scale.set(1.17,.55,.68);const neck=put(g,new THREE.ConeGeometry(.35,1.0,36),copper(),1.02,-.67,0);neck.rotation.z=-Math.PI/2.8;torus(g,.40,.075,copper(),-1.12,-.82,0);cyl(g,.34,.40,.15,GOLD(),-.15,-.31,0);st.flame=group(g);st.flame.position.set(1.45,-.23,0);waxFlame(st.flame,1.15);st.p=new THREE.PointLight(0xffad55,0,8,2);st.flame.add(st.p);floatingDust(st,g,64);
  },(st,u,q)=>{const k=S(q,u,.9,.85);st.flame.scale.setScalar(safeScale(k*FX.burn(u)));st.flame.rotation.z=.08*Math.sin(u*6);st.flame.visible=k>.001;st.p.intensity=32*k;dustPose(st,u,.58*k);atmospheric(st,u,.6*k);st.G.scale.setScalar(E(u));},{halo:(u,q)=>.6*S(q,u,.9,.85)}),
  mountain_path:story((st,g)=>{
    floor(st,g,2.15,darkStone());const peak=mountain(g,1.84,3.25,19,0x827765);peak.position.y=.05;peak.rotation.y=.2;
    const pts=Array.from({length:90},(_,i)=>{const t=i/89,a=t*TAU*1.2,r=1.84*(1-t)+.11;return [Math.cos(a)*r,-1.49+t*3.14,Math.sin(a)*r];});
    st.path=new THREE.CatmullRomCurve3(pts.map(p=>V(...p)));put(g,new THREE.TubeGeometry(st.path,120,.09,12,false),ivory());st.b=sphere(g,.13,GLOW(.7));st.star=sculpt(g,starShape(.24,5),.08,GOLD(),0,1.93,0,.018);
  },(st,u,q)=>{const k=S(q,u,.5,4.2);st.path.getPointAt(k,st.b.position);st.b.position.y+=.14;st.star.scale.setScalar(safeScale(back((k-.76)/.24)));atmospheric(st,u,k*.76);cameraPose(st,u,{yaw:.35-k*1.0,height:2.9,distance:10.6});},{halo:(u,q)=>.35*S(q,u,.5,4.2)}),
  olive_branch:story((st,g)=>{
    const b=group(g);curveTube(b,[[-1.44,-1.29,0],[-.8,-.56,0],[.12,.15,0],[.75,.87,0],[1.42,1.45,0]],.063,WOOD());
    st.leaves=Array.from({length:16},(_,i)=>{const t=i/16,s=i%2?1:-1,p=group(b);p.position.set(-1.38+2.72*t,-1.24+2.60*t,0);p.rotation.z=s>0?-1.0:1.05;leafMesh(p,organic(0x71866b),.68,.14);curveTube(p,[[0,0,.024],[0,.32,.031],[0,.62,.022]],.013,organic(0x98a276));return {p,s};});st.olives=Array.from({length:7},(_,i)=>{const t=.15+i*.12,m=sphere(b,.13,organic(i%2?0x454936:0x71803e),-1.38+2.72*t,-1.44+2.60*t,.13);m.scale.y=1.48;return m;});floatingDust(st,g,40);
  },(st,u,q)=>{const k=S(q,u,.55,2.5);st.leaves.forEach(({p,s},i)=>{p.scale.setScalar(safeScale(back(k*1.3-i*.019)));p.rotation.z=(s>0?-1:1.05)+FX.wind(u,i)*.08;});st.olives.forEach((m,i)=>{const a=out3(k*1.2-i*.043);m.scale.set(safeScale(a),safeScale(a*1.45),safeScale(a));});dustPose(st,u,.38*k);atmospheric(st,u,k*.57);st.G.rotation.y=.31*Math.sin(u*.5);}),
  bridge_crossing:story((st,g)=>{
    const p1=stone(g,1.12,-1.66,-1.12,0,2),p2=stone(g,1.12,1.66,-1.12,0,5);p1.scale.set(.85,1.12,1.4);p2.scale.copy(p1.scale);st.water=waveSurface(g,4.4,3.1,WATER(),24);st.water.position.y=-1.64;
    st.planks=Array.from({length:14},(_,i)=>{const t=i/13,x=-1.75+t*3.5,y=-.46+.76*Math.sin(Math.PI*t);const m=box(g,.24,.13,.88,WOOD(),x,y,0,.023);m.rotation.z=.57*Math.cos(t*Math.PI);return {m,y};});
    for(const s of[-1,1])curveTube(g,Array.from({length:20},(_,i)=>{const t=i/19;return [-1.78+t*3.56,-.40+.76*Math.sin(t*Math.PI),s*.41];}),.043,copper());st.b=sphere(g,.15,GLOW(.55));
  },(st,u,q)=>{const k=S(q,u,.6,2.25),r=S(q,u,2.85,2.4,1);animateWave(st.water,u,.10);st.planks.forEach(({m,y},i)=>{const t=out3(k*1.3-i*.021);m.position.y=y+(1-t)*1.9;m.scale.setScalar(safeScale(t));});st.b.position.set(-1.55+r*3.1,-.11+.76*Math.sin(Math.PI*r),.02);atmospheric(st,u,.7*r);cameraPose(st,u,{yaw:.19+.12*Math.sin(u*.4),height:3.9,distance:10.1});},{halo:(u,q)=>.35*S(q,u,2.85,2.4,1)})
};

Object.assign(PROPS,SYMBOLIC_PROPS);

// Machine-readable catalogue, optional for existing engine.
// All 25 original keys plus these scenes remain accessible via PROPS[name].
export const STORY_SCENES=Object.freeze({
  faith:['quran_open','prayer_beads','mosque_arch','crescent','guidance_compass','prayer_rug','prayer_window'],
  patience:['seed_grow','tree_storm','rock_obstacle','tunnel_light','candle_hope','rain_drought','butterfly_emerge','sunrise_hope'],
  renewal:['two_paths','footsteps_return','clean_mirror','new_page','leaf_regrow','clear_water'],
  provision:['wheat_growth','bird_provision','well_water','sailing_boat','stream_flow','palm_dates'],
  time:['leaf_fall','candle_life','sundial','sand_hourglass','dandelion','vanishing_footprints'],
  heart:['heart_heal','heart_clean','shared_arch','feather_balance','untangle_rope'],
  stories:['ark_storm','ancient_well','torn_shirt','grain_storage','parting_sea','river_basket','ancient_cave','ancient_city'],
  additional:['oil_lamp','mountain_path','olive_branch','bridge_crossing']
});

// Suggested cue positions (seconds from scene start), useful when authoring
// a timeline. These are optional defaults, NOT absolute timestamps for q.
// Example: const cues=STORY_CUES.heart_heal; draw(st,t,cues.map(c=>t-c),opts).
// For no cues, draw(st,t,[],opts) uses the same default action timing.
// Use each scene with PROPS[name]; no new imports from the engine are required.
export const STORY_CUES=Object.freeze({
  quran_open:[.55,3.4],prayer_beads:[.6],mosque_arch:[.9],crescent:[.35],
  guidance_compass:[1.25],prayer_rug:[.25],prayer_window:[.5],
  seed_grow:[.7],tree_storm:[2.35],rock_obstacle:[1],tunnel_light:[.8],
  candle_hope:[.9],rain_drought:[.65,4.2],butterfly_emerge:[.8,2.15],sunrise_hope:[.65],
  two_paths:[.8],footsteps_return:[.5],clean_mirror:[.65],new_page:[.45,2.3],
  leaf_regrow:[.6,1.9],clear_water:[.9],wheat_growth:[.5],bird_provision:[.5,2.8],
  well_water:[.3,2.05],sailing_boat:[.65],stream_flow:[.55],palm_dates:[.9],
  leaf_fall:[.7],candle_life:[.85,4.2],sundial:[.5],sand_hourglass:[.5],
  dandelion:[.8],vanishing_footprints:[.7],heart_heal:[.65],heart_clean:[.6],
  shared_arch:[.65,2.4],feather_balance:[.65],untangle_rope:[.7],
  ark_storm:[2.4],ancient_well:[.55],torn_shirt:[.8],grain_storage:[.5,3.75],
  parting_sea:[.75],river_basket:[.45],ancient_cave:[1],ancient_city:[.6],
  oil_lamp:[.9],mountain_path:[.5],olive_branch:[.55],bridge_crossing:[.6,2.85]
});

// V7: each stock subject has a fully framed environment.
export const WORLD_PROPS=expandWorlds(PROPS, ORIGINAL_WORLDS);
