/* Affiches : fabrique des textures (papier, déchirures, encre usée, peinture).
   Sert seulement à recalculer assets/affiche/*.webp avec « node outils/affiche/generer.js » ; le site n'en a pas besoin. */
let W=1080,H=1920; // format en cours
let FIB;
function format(w,h){W=w;H=h;FIB=null;}
const cv=(w=W,h=H)=>{const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d',{willReadFrequently:true});return c;};
const hash=(x,y,s)=>{let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(s|0,1274126177);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296;};
const sm=t=>t*t*(3-2*t);
function vn(x,y,s){const X=Math.floor(x),Y=Math.floor(y),u=sm(x-X),v=sm(y-Y);const a=hash(X,Y,s),b=hash(X+1,Y,s),c=hash(X,Y+1,s),d=hash(X+1,Y+1,s);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;}
function fbm(x,y,s,o=4){let a=.5,t=0,n=0;for(let i=0;i<o;i++){t+=a*vn(x,y,s+i*17);n+=a;a*=.5;x*=2.03;y*=2.03;}return t/n;}
const rnd=s=>{let i=0;return()=>hash(i++,s*7,s);};
const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x);};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const load=src=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>j(src);i.src=src;});
function px(c,f){const g=c.getContext('2d'),d=g.getImageData(0,0,c.width,c.height),p=d.data;for(let y=0,i=0;y<c.height;y++)for(let x=0;x<c.width;x++,i+=4)f(p,i,x,y);g.putImageData(d,0,0);return c;}
const lum=(p,i)=>(p[i]*.3+p[i+1]*.59+p[i+2]*.11)/255;

/* plis du papier : chaque pli est une droite brisée, claire d'un côté, sombre de l'autre */
function creases(seed,n,w=W,h=H){const r=rnd(seed),L=[];for(let k=0;k<n;k++){const a=r()*Math.PI,x=r()*w,y=r()*h;L.push([Math.cos(a),Math.sin(a),x,y,.4+r()*.6,20+r()*60,150+r()*500]);}
 return(x,y)=>{let t=0;for(const[c,s,ox,oy,f,wd,len]of L){const dx=x-ox,dy=y-oy,al=dx*c+dy*s;if(al>len||al<-len)continue;const d=-dx*s+dy*c+(vn(al*.02,ox,seed)-.5)*26;const q=1-Math.abs(al)/len;if(d>-wd&&d<wd)t+=f*Math.sqrt(q)*(d>0?1:-1)*Math.pow(1-Math.abs(d)/wd,3);}return t;};}

/* papier imprimé : couleur + image tramée + plis + encre qui manque */
function print({col,ink,img,ix=0,iy=0,iw=W*1.6,seed=1,dot=7,amt=.75,wear=.5,cr=9,rot=.42,w=W,h=H}){
 const c=cv(w,h),g=c.getContext('2d');let L=null;
 if(img){g.filter='blur(2px) contrast(1.35)';g.drawImage(img,ix,iy,iw,iw*img.height/img.width);g.filter='none';L=g.getImageData(0,0,w,h).data;}
 const A=rgb(col),B=rgb(ink),K=creases(seed,cr,w,h),ca=Math.cos(rot),sa=Math.sin(rot);
 return px(c,(p,i,x,y)=>{let t=0;
  if(L){const l=lum(L,i),u=(x*ca+y*sa)/dot,v=(-x*sa+y*ca)/dot;const d=Math.hypot(u-Math.round(u),v-Math.round(v));t=ss(-.09,.09,(1-l)*.72-d)*amt;}
  const k=K(x,y),n=fbm(x*.006,y*.006,seed+3,5),gr=hash(x,y,seed)-.5;
  t*=1-ss(.5,.72,fbm(x*.02,y*.02,seed+9,5))*wear;
  const m=.86+n*.28+k*.17+gr*.09;const wh=ss(.62,.9,k+fbm(x*.09,y*.09,seed+5,3)*.55)*wear;
  for(let q=0;q<3;q++){let z=(A[q]+(B[q]-A[q])*t)*m;z+=(232-z)*wh*.55;p[i+q]=z;}p[i+3]=255;});}

/* contour déchiré : renvoie le bord du papier et le bord de l'encre */
function tear(P,seed,amp=1,rim=20){const O=[],I=[];let area=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];area+=a[0]*b[1]-b[0]*a[1];}const sg=area>0?1:-1;let s=0;
 for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[(b[1]-a[1])/l*sg,-(b[0]-a[0])/l*sg];
  for(let q=0;q<l;q+=2.5,s+=2.5){const x=a[0]+(b[0]-a[0])*q/l,y=a[1]+(b[1]-a[1])*q/l;const e=Math.min(1,q/40,(l-q)/40);
   const d=e*amp*((vn(s*.011,1,seed)-.5)*56+(vn(s*.045,2,seed)-.5)*20+(vn(s*.16,3,seed)-.5)*8+(vn(s*.5,4,seed)-.5)*4);
   const r=rim*(.25+1.5*Math.pow(vn(s*.022,5,seed),1.6))+(vn(s*.21,6,seed)-.5)*rim*.4+(vn(s*.6,7,seed)-.5)*3;
   O.push([x+n[0]*d,y+n[1]*d]);I.push([x+n[0]*(d-Math.max(2,r)),y+n[1]*(d-Math.max(2,r))]);}}
 const p=Q=>{const z=new Path2D();Q.forEach((v,i)=>i?z.lineTo(...v):z.moveTo(...v));z.closePath();return z;};return{o:p(O),i:p(I)};}
function sheet(g,P,pr,{seed=1,amp=1,rim=20,sh=.55,x=0,y=0}={}){const t=tear(P,seed,amp,rim);
 FIB=FIB||px(cv(),(p,i,x,y)=>{const v=214+fbm(x*.05,y*.05,77,4)*44+(hash(x,y,3)-.5)*22;p[i]=v;p[i+1]=v;p[i+2]=v-3;p[i+3]=255;});
 g.save();g.shadowColor=`rgba(0,0,0,${sh})`;g.shadowBlur=26;g.shadowOffsetY=10;g.shadowOffsetX=4;g.fillStyle='#ddd';g.fill(t.o);g.restore();
 g.save();g.clip(t.o);g.drawImage(FIB,0,0);g.restore();
 g.save();g.clip(t.i);g.drawImage(pr,x,y);g.restore();
 g.save();g.strokeStyle='rgba(0,0,0,.28)';g.lineWidth=1.6;g.stroke(t.i);g.restore();}

/* texte encré : mesure à la largeur voulue, puis use l'encre */
function inkText(s,{font,w,col='#fff',seed=1,wear=.5,fill}){const c=cv(),g=c.getContext('2d');g.font=font.replace('$',100);let m=g.measureText(s);const f=100*w/(m.actualBoundingBoxRight+m.actualBoundingBoxLeft);g.font=font.replace('$',f);m=g.measureText(s);
 const h=Math.ceil(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)+4;c.width=Math.ceil(w)+4;c.height=h;g.font=font.replace('$',f);g.fillStyle=col;g.fillText(s,m.actualBoundingBoxLeft+2,m.actualBoundingBoxAscent+2);
 if(fill){g.globalCompositeOperation='source-atop';fill(g,c.width,h);g.globalCompositeOperation='source-over';}
 return wearOff(c,seed,wear);}
function wearOff(c,seed,wear){return px(c,(p,i,x,y)=>{if(!p[i+3])return;const a=fbm(x*.011,y*.011,seed,4),b=fbm(x*.13,y*.13,seed+4,3),sc=fbm(x*.012+y*.004,y*.35,seed+8,3);
  const T=.735-wear*.2,q0=a*.75+b*.35,e=ss(T,T+.02,q0)+ss(.8-wear*.16,.82-wear*.16,sc)*.9;const s=.95+fbm(x*.02,y*.02,seed+2,4)*.1-(hash(x,y,seed)-.5)*.05;for(let q=0;q<3;q++)p[i+q]*=Math.min(1,s);p[i+3]*=1-Math.min(1,e);});}

/* marqueur : poils secs, pression variable */
function marker(g,pts,{col='#fff',w=11,seed=1}={}){const S=[];const n=pts.length;const at=(i)=>pts[Math.max(0,Math.min(n-1,i))];
 for(let i=0;i<n-1;i++)for(let t=0;t<1;t+=.02){const p=[0,1].map(q=>{const a=at(i-1)[q],b=at(i)[q],c=at(i+1)[q],d=at(i+2)[q];return .5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);});S.push(p);}
 g.save();g.strokeStyle=col;g.lineCap='round';for(let b=0;b<16;b++){const o=(b/15-.5);g.lineWidth=w/9;g.globalAlpha=.92;let on=false;g.beginPath();
  S.forEach((p,i)=>{const q=S[Math.min(S.length-1,i+1)],r=S[Math.max(0,i-1)],a=Math.atan2(q[1]-r[1],q[0]-r[0]);const pr=w*(.72+.45*vn(i*.05,1,seed));const e=i/S.length;const x=p[0]-Math.sin(a)*o*pr,y=p[1]+Math.cos(a)*o*pr;
   const dry=vn(i*.045,b*.9,seed+3)>.93-e*.33*Math.abs(o)*2;if(dry){on=false;return;}on?g.lineTo(x,y):g.moveTo(x,y);on=true;});g.stroke();}g.restore();}
function splat(g,x,y,R,n,col,seed,dir=null){const r=rnd(seed);g.fillStyle=col;for(let i=0;i<n;i++){const a=dir==null?r()*6.283:dir+(r()-.5)*1.1,d=R*Math.pow(r(),1.7),s=Math.pow(r(),4)*R*.045+.7;g.beginPath();g.ellipse(x+Math.cos(a)*d,y+Math.sin(a)*d,s*(1+r()),s,a,0,7);g.fill();}}
function svgImg(s){s=s.includes('xmlns')?s:s.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"');return load('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s));}
const fit=(g,i,x,y,w,h)=>{const k=Math.min(w/i.width,h/i.height);g.drawImage(i,x+(w-i.width*k)/2,y+(h-i.height*k)/2,i.width*k,i.height*k);};
const rot=(g,x,y,a,f)=>{g.save();g.translate(x,y);g.rotate(a*Math.PI/180);f(g);g.restore();};

/* peinture liquide : masse déformée ; rouge = relief (170 = neutre), vert = reflet, alpha = masse */
function paint({cx,cy,rx,ry,a=0,seed=1,rough=1}){const f=new Float32Array(W*H),ca=Math.cos(a),sa=Math.sin(a);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const dx=x-cx,dy=y-cy,u=(dx*ca+dy*sa),v=(-dx*sa+dy*ca);const wx=(fbm(x*.004,y*.004,seed,3)-.5)*260,wy=(fbm(x*.004,y*.004,seed+50,3)-.5)*260;
  const d=Math.hypot((u+wx)/rx,(v+wy)/ry);f[y*W+x]=1-d+(fbm((u+wx)*.004,(v+wy)*.017,seed+9,4)-.5)*1.5*rough;}
 const at=(x,y)=>Math.min(.5,Math.max(0,f[Math.max(0,Math.min(H-1,y))*W+Math.max(0,Math.min(W-1,x))]));
 return px(cv(),(p,i,x,y)=>{const v=f[y*W+x],m=ss(-.006,.012,v);if(!m)return;const h=q=>Math.pow(q*2,.45);const gx=h(at(x+3,y))-h(at(x-3,y)),gy=h(at(x,y+3))-h(at(x,y-3));const l=(gx+gy)*1.7;const sp=ss(.34,.5,l);
  p[i]=Math.min(1.5,1+Math.max(-.5,-Math.abs(Math.min(0,l))*.9)+Math.max(0,l)*.25)*170;p[i+1]=sp*255;p[i+3]=255*m;});}
function scrap(g,x,y,w,h,a,pr,seed,f){rot(g,x,y,a,q=>{const c=cv(),z=c.getContext('2d');const X=540,Y=675;const r=rnd(seed);const j=()=>(r()-.5)*22;
  sheet(z,[[X-w/2+j(),Y-h/2+j()],[X+w/2+j(),Y-h/2+j()],[X+w/2+j(),Y+h/2+j()],[X-w/2+j(),Y+h/2+j()]],pr,{seed,amp:.42,rim:9,sh:.6});z.translate(X,Y);f(z);q.drawImage(c,-X,-Y);});}
/* trou déchiré dans l'affiche : le bord blanc du papier arraché, puis ce qu'il y a dessous, à l'ombre */
function hole(g,P,pr,{seed=1,amp=1,rim=26}={}){const t=tear(P,seed,amp,rim);
 g.save();g.clip(t.o);g.fillStyle='#dedcd6';g.fillRect(0,0,W,H);if(FIB)g.drawImage(FIB,0,0);g.restore();
 g.save();g.clip(t.i);g.drawImage(pr,0,0);g.shadowColor='rgba(0,0,0,.85)';g.shadowBlur=46;g.shadowOffsetY=16;const o=new Path2D();o.rect(-400,-400,W+800,H+800);o.addPath(t.i);g.fillStyle='#000';g.fill(o,'evenodd');g.restore();
 g.save();g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=1.6;g.stroke(t.i);g.restore();return t;}
