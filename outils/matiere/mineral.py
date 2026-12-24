import numpy as np, math, random, sys, shutil
from PIL import Image
from scipy.ndimage import gaussian_filter
from cristal import carte, logo, OUT, D
LUM=np.array([-.62,-.78]); SS=1.5
_r=np.random.default_rng(3); N=512
def tex(s): z=gaussian_filter(_r.standard_normal((N,N)),s,mode='wrap'); return (z/z.std()).astype(np.float32)
T1,T2,T3=tex(3),tex(9),tex(1.1)
def lit(T,a,b):
    a=a%N; b=b%N; i=a.astype(int)%N; j=b.astype(int)%N; f=a-np.floor(a); g=b-np.floor(b); i1=(i+1)%N; j1=(j+1)%N
    return (T[i,j]*(1-f)+T[i1,j]*f)*(1-g)+(T[i,j1]*(1-f)+T[i1,j1]*f)*g
sm=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
class Roche:
    def __init__(s,W=1080,H=1920): s.W,s.H=int(W*SS),int(H*SS); z=(s.H,s.W); s.rel=np.zeros(z,np.float32); s.ref=np.zeros(z,np.float32); s.mas=np.zeros(z,np.float32)
    def pousse(s,x,y,ang,l,larg,seed,clair=1.0,double=False,casse=False):
        R=random.Random(seed); a=math.radians(ang); u=np.array([math.sin(a),-math.cos(a)]); n=np.array([-u[1],u[0]]); n=n if n@LUM>0 else -n
        b=np.array([x,y],float)*SS; l*=SS; w0=larg*SS/2; bend=0 if double else R.uniform(-.035,.035)
        t=b+u*l; pad=w0*1.4+40; x0,x1=int(max(0,min(b[0],t[0])-pad)),int(min(s.W,max(b[0],t[0])+pad)); y0,y1=int(max(0,min(b[1],t[1])-pad)),int(min(s.H,max(b[1],t[1])+pad))
        if x1<=x0 or y1<=y0: return
        yy,xx=np.mgrid[y0:y1,x0:x1].astype(np.float32); px,py=xx-b[0],yy-b[1]; h=(px*u[0]+py*u[1])/l; e=(px*n[0]+py*n[1])-bend*l*np.clip(h,0,1)**2
        o1,o2=R.uniform(0,N),R.uniform(0,N); lon=h*l/SS
        # silhouette : chaque côté a ses propres cassures avant la pointe
        def bord():
            hs=R.uniform(.34,.66); m=hs+(1-hs)*R.uniform(.35,.6); K=[(0,.04 if double else R.uniform(.55,.85)),(hs*R.uniform(.35,.6),R.uniform(.82,.98)),(hs,1.0),(m,R.uniform(.5,.68)*(1-(m-hs)*.2)),(1,0)]
            if double: hs=R.uniform(.22,.72); K=[(0,.03),(hs,R.uniform(.7,1.1)),(1,0)]
            return hs,np.interp(h,[k[0] for k in K],[k[1] for k in K])*w0
        hg,G=bord(); hd,Dr=bord(); ond=lit(T2,lon*.10+o1,np.full_like(lon,o2))*.022*w0+lit(T1,lon*.35+o2,np.full_like(lon,o1))*.008*w0
        G=G+ond*np.clip((1-h)*6,0,1); Dr=Dr-ond*.7*np.clip((1-h)*6,0,1); v=np.where(e>0,e/np.maximum(G,1e-3),e/np.maximum(Dr,1e-3)); dedans=(h>=0)&(h<1)
        aa=np.where(e>0,G-e,Dr+e); M=np.clip(aa+.5,0,1)*dedans
        cu=9*np.ones_like(h)
        if casse: hc,pc=R.uniform(.7,.84),R.choice([-1,1])*R.uniform(.05,.1); cu=hc+pc*np.clip(v,-1,1)+lit(T1,v*22+o1,np.full_like(v,o2))*.004; M=M*np.clip((cu-h)*l+.5,0,1)
        if M.max()<=0: return
        # arêtes : elles zigzaguent un peu et ne coupent pas la pierre en parts égales
        nb=R.choice([2,2,3]); base=sorted([R.uniform(-.55,-.05),R.uniform(.12,.62)]) if nb==2 else [R.uniform(-.66,-.4),R.uniform(-.12,.16),R.uniform(.42,.7)]
        ar=[]; 
        for q in base:
            k=[(0,q*R.uniform(.7,1.1)),(R.uniform(.25,.4),q+R.uniform(-.1,.1)),(R.uniform(.5,.72),q+R.uniform(-.2,.2)),(1,q+R.uniform(-.25,.25))]; ar.append(np.interp(h,[z[0] for z in k],[z[1] for z in k])+lit(T1,lon*.12+o1,np.full_like(lon,q*90+o2))*.012)
        bd=[np.full_like(h,-1.05)]+ar+[np.full_like(h,1.05)]; val=np.zeros_like(h); hi=np.zeros_like(h); 
        for i in range(len(bd)-1):
            zone=(v>=bd[i])&(v<bd[i+1]); c=((base[i-1] if i else -1)+(base[i] if i<len(base) else 1))/2; nn=n*c*1.25; lo=float(nn@LUM); B=88+186*lo+R.uniform(-14,14)
            ep=(hg if c>0 else hd)*R.uniform(.72,1.12); pen=R.uniform(-.16,.16); cap=B+float(u@LUM)*52+R.uniform(-6,46)
            # la face change d'inclinaison à une hauteur différente sur chaque pan
            lim=ep+pen*(v-c); k=sm(lim-.004,lim+.004,h); f=B*(1-k)+cap*k
            if R.random()<.7: p2=ep+R.uniform(.12,.3); k2=sm(p2-.004,p2+.004,h+R.uniform(-.25,.25)*(v-c)); f=f+k2*R.uniform(-30,34)
            if R.random()<.8: p3=ep*R.uniform(.25,.7); k3=sm(p3-.003,p3+.003,h+R.uniform(-.3,.3)*(v-c)); f=f+(1-k3)*R.uniform(-34,18)
            val=np.where(zone,f,val); li=np.exp(-((h-lim)*l/(1.3*SS))**2)*.28; hi=np.where(zone,np.maximum(hi,li),hi)
        for _ in range(R.choice([2,3,4]) if l>120*SS else 1):
            c1,p1,ep1=R.uniform(.08,.8),R.uniform(-.42,.42),R.uniform(.05,.2); d1=h-(c1+p1*v); bande=sm(0,.006,d1)*(1-np.clip(d1/ep1,0,1))**1.3*sm(1.05,.75,np.abs(v+R.uniform(-.5,.5)))
            g1=R.choice([-34,40,58,72]); val+=bande*g1; hi=np.maximum(hi,bande*(.20 if g1>50 else 0)); 
            if R.random()<.6: hi=np.maximum(hi,np.exp(-(d1*l/(1.0*SS))**2)*.5*sm(1.05,.7,np.abs(v+R.uniform(-.6,.6))))
        bordl=np.minimum(G-e,Dr+e)/np.maximum(np.minimum(G,Dr),1); val+=np.exp(-(bordl/.16)**2)*30*(e<0); hi=np.maximum(hi,sm(165,240,val)*.24); hi=np.maximum(hi,sm(.66,1,h)*.15*(1 if clair>.7 else .4))
        if casse: q0=sm(.055,.05,cu-h); val=val*(1-q0)+(205+20*v)*q0; hi=np.maximum(hi,q0*.22)
        # matière : stries de croissance, voiles laiteux, fissures ; la lumière traverse vers la pointe
        val+=lit(T3,lon*.55+o1,v*7+o2)*3.4+lit(T1,lon*.09+o2,v*16+o1)*7
        voile=sm(.55,1.7,lit(T2,lon*.075+o2,v*20+lon*.03+o1)); val+=voile*36; hi=np.maximum(hi,voile*.22)
        fis=lit(T2,lon*.10+v*26+o1,v*15-lon*.05+o2); hi=np.maximum(hi,np.exp(-(fis/.04)**2)*.55*sm(.2,.9,lit(T1,lon*.05+o2,v*9+o1)))
        val+=sm(.35,1,h)*34-sm(.42,0,h)*40; val=val*clair
        larg_px=np.maximum(np.where(e>0,G,Dr),1)
        for q,z in enumerate(ar): d=np.abs(v-z)*larg_px/SS; g=.35+.65*sm(-.9,1.1,lit(T1,lon*.10+o1+q*50,np.full_like(lon,o2))); hi=np.maximum(hi,np.exp(-(d/(.75+larg/190))**2)*g*(.85 if q==len(ar)-1 else .5))
        hi=np.maximum(hi,np.exp(-((G-e)/SS/1.1)**2)*(e>0)*.55*sm(-.6,1,lit(T1,lon*.09+o2,np.full_like(lon,o1)))); val=np.where((e<0),val-np.exp(-((Dr+e)/SS/5)**2)*-10,val)
        # ombre de la pousse sur celles de derrière
        O=gaussian_filter(M,7*SS)*.62; dy,dx=int(5*SS),int(3*SS); O=np.pad(O,((dy,0),(dx,0)))[:M.shape[0],:M.shape[1]]; sl=(slice(y0,y1),slice(x0,x1))
        s.rel[sl]*=1-O; s.ref[sl]*=1-O; s.rel[sl]=s.rel[sl]*(1-M)+np.clip(val,14,250)*M; s.ref[sl]=s.ref[sl]*(1-M)+np.clip(hi,0,1)*255*M; s.mas[sl]=np.maximum(s.mas[sl],M*255)
    def ecrit(s,nom):
        o=[Image.fromarray(np.clip(z,0,255).astype(np.uint8)).resize((int(s.W/SS),int(s.H/SS)),Image.LANCZOS) for z in (s.rel,s.ref,s.mas)]; carte(o,'x-'+nom); shutil.move(D+'x-'+nom+'.webp',OUT+nom+'.webp')
    # une grappe : quelques géants, des moyens, et une nuée de petites pousses au pied, de plus en plus couchées vers les bords
    def grappe(s,x,y,H,seed,ouv=60,axe=0,geants=4,moyens=10,petits=16,etale=90,larg=.14):
        R=random.Random(seed); L=[]
        for q,(nb,a,b,et) in enumerate(((geants,.72,1.0,.55),(moyens,.32,.66,.95),(petits,.09,.26,1.5))):
            for i in range(nb):
                k=max(-1,min(1,(i+.5)/nb*2-1+R.uniform(-.55,.55)/nb*2)); g=k*ouv*(.8 if q==0 else 1)+axe+R.gauss(0,9 if q else 8); l=H*R.uniform(a,b)*(1-.38*abs(k)**1.6); w=l*larg*(R.uniform(.55,.95) if q==0 else R.uniform(.9,1.7) if q==1 else R.uniform(1.4,2.5))
                L.append((q,l,x+k*etale*et+R.uniform(-22,22),y+R.uniform(-14,26),g,w,R.randrange(10**6),R.choice([.62,.78,.95,1,1.08]) if q<2 else R.uniform(.8,1.1)))
        L.sort(key=lambda z:(-z[1]))
        for q,l,px,py,g,w,sd,cl in L: s.pousse(px,py,g,l,w,sd,cl,casse=q==1 and sd%7==0)
    def eclats(s,x,y,n,seed,dx,dy,g=(18,80)):
        R=random.Random(seed)
        for i in range(n):
            px,py=x+R.uniform(-dx,dx),y+R.uniform(-dy,dy); l=g[0]+(g[1]-g[0])*R.random()**2.2; s.pousse(px,py,math.degrees(math.atan2(px-x,y-py+1))+R.uniform(-50,50),l,l*R.uniform(.3,.55),seed*9+i,R.uniform(.9,1.15),double=True)
def match():
    a=Roche(); a.grappe(790,1440,1030,11,44,20,9,13,18,200,.18); a.grappe(210,1470,1060,29,46,-24,8,12,18,160,.165); a.grappe(540,1300,1010,37,30,4,4,4,0,150,.13); a.eclats(620,600,13,31,440,240); a.ecrit('cristal-ar-match')
    a=Roche(); a.grappe(1010,1480,500,41,52,0,4,7,14,100,.2); a.grappe(50,1600,470,53,46,14,4,7,14,90,.2); a.ecrit('cristal-av-match')
def victory():
    a=Roche(); a.grappe(640,1360,1700,61,38,12,12,8,0,240,.125); a.grappe(860,1400,1560,67,38,20,9,13,16,180,.14); a.grappe(200,1430,1130,73,44,-18,8,12,18,170,.16); a.eclats(600,480,15,83,470,330,(20,92)); a.ecrit('cristal-ar-victory')
    a=Roche(); a.grappe(1000,1400,430,91,50,4,4,7,14,90,.2); a.grappe(50,1500,420,97,44,14,4,7,14,80,.2); a.ecrit('cristal-av-victory')
def defeat():
    a=Roche(); a.grappe(900,1210,820,101,46,12,8,11,12,160,.16); a.grappe(150,1030,580,107,50,-10,6,9,12,130,.18); a.ecrit('cristal-ar-defeat')
    a=Roche(); a.grappe(900,1280,440,113,46,174,6,9,16,150,.2); a.grappe(170,1130,440,127,46,178,6,9,16,150,.19); a.eclats(560,1130,18,131,520,360,(20,96)); a.ecrit('cristal-av-defeat')
if __name__=='__main__': globals()[sys.argv[1]]()
