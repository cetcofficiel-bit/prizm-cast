import sys, random, math, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
from mineral import Roche, SS
import os
R0=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','assets',''); A=R0+'affiche/'; O=R0+'matiere/'
 os.makedirs(O,exist_ok=True)
def save3(o,nom,q=80):
    w,h=o[0].size; c=Image.new('L',(w*3,h)); [c.paste(z,(i*w,0)) for i,z in enumerate(o)]; c.convert('RGB').save(O+nom+'.webp',quality=q,method=6); print(nom,c.size,os.path.getsize(O+nom+'.webp')//1024,'Ko')
def sortie(s): return [Image.fromarray(np.clip(z,0,255).astype(np.uint8)).resize((int(s.W/SS),int(s.H/SS)),Image.LANCZOS) for z in (s.rel,s.ref,s.mas)]
def papiers():
    for k,n in (('fond-victory','papier-clair'),('fond-defeat','papier-noir')):
        im=Image.open(A+k+'.webp').convert('RGB')
        # l'ancien logo est effacé avec le papier voisin
        p=im.crop((300,165,600,295)); m=np.zeros((130,300)); m[18:112,22:278]=255; m=Image.fromarray(gaussian_filter(m,7).astype(np.uint8)); im.paste(p,(20,165),m)
        im.transpose(Image.TRANSPOSE).save(O+n+'.webp',quality=80,method=6); print(n,os.path.getsize(O+n+'.webp')//1024)
def cartes(k):
    im=np.array(Image.open(A+k+'.webp').convert('L')).astype(np.float32); return [im[:,i*1080:(i+1)*1080].T for i in range(3)]   # retourné sur la diagonale : la lumière reste en haut à gauche
def bord(w,h,seed,amp,axe):
    r=np.random.default_rng(seed); n=h if axe=='x' else w
    z=sum(gaussian_filter(r.standard_normal(n),s,mode='wrap')*a*np.sqrt(s)*1.9 for s,a in ((26,.5),(8,.3),(2.5,.14))); return z*amp
def rogne(o,seed,mt,amp,cotes):
    h,w=o[2].shape; yy,xx=np.mgrid[0:h,0:w].astype(np.float32); d=np.full((h,w),1e3,np.float32)
    if 't' in cotes: d=np.minimum(d,yy-mt-bord(w,h,seed,amp,'y')[None,:])
    if 'b' in cotes: d=np.minimum(d,h-mt-yy-bord(w,h,seed+1,amp,'y')[None,:])
    if 'l' in cotes: d=np.minimum(d,xx-mt-bord(w,h,seed+2,amp*2.2,'x')[:,None])
    if 'r' in cotes: d=np.minimum(d,w-mt-xx-bord(w,h,seed+3,amp*2.2,'x')[:,None])
    gy,gx=np.gradient(gaussian_filter(np.clip(d,-20,14),1.6)); lum=(gx*.62+gy*.78)          # bourrelet du bord : clair en haut à gauche
    rim=np.clip(1-np.abs(d-6)/9,0,1); o[0]=o[0]+rim*lum*70; o[1]=np.maximum(o[1],np.clip(1-np.abs(d-5)/2.2,0,1)*np.clip(lum,0,1)*190); o[2]=o[2]*np.clip(d+.5,0,1); return o
im8=lambda o:[Image.fromarray(np.clip(z,0,255).astype(np.uint8)) for z in o]
def peinture():
    o=cartes('peinture-match'); save3(im8([z[:,430:1690] for z in o]),'peinture-large')
    b=[z[:,520:1620].copy() for z in o]; b=[np.array(Image.fromarray(z).resize((900,700),Image.LANCZOS)) for z in b]; save3(im8(rogne(b,5,26,16,'tblr')),'peinture-tache')
    p=np.array(Image.open(A+'peinture-match.webp').convert('L')).astype(np.float32); p=[p[:,i*1080:(i+1)*1080] for i in range(3)]
    R=[np.array(Image.fromarray(z).rotate(-26,Image.BICUBIC,fillcolor=(170 if i==0 else 0)))[900:1090,60:1020] for i,z in enumerate(p)]; R[2]=np.maximum(R[2],255*(np.ones_like(R[2]))); R=[np.array(Image.fromarray(z).resize((1000,100),Image.LANCZOS)) for z in R]; 
    h,w=R[2].shape; r=np.random.default_rng(4); n=lambda s:gaussian_filter(r.standard_normal(h),s,mode='wrap')*np.sqrt(s)*1.9; lang=np.clip(74+44*n(7)+26*n(2.6)+8*n(1),6,170)   # langues de peinture au bout du trait
    xx=np.mgrid[0:h,0:w][1]; lo=np.array(lang)[:,None]; d=(w-lo-xx)*.55; R=rogne(R,9,9,5,'tbl'); R[2]=R[2]*np.clip(d+.5,0,1); R[1]=np.maximum(R[1],np.clip(1-np.abs(d-4)/2.4,0,1)*120*(np.gradient(lang)>0)[:,None]); save3(im8(R),'peinture-trait')
def cristal_large():
    a=Roche(1920,1080); a.grappe(1560,1210,1240,211,46,14,9,13,18,210,.13); a.grappe(1880,1120,760,223,44,-10,4,8,12,120,.16); a.grappe(150,1180,760,227,50,16,6,10,16,150,.16); a.grappe(860,1200,420,229,60,0,3,8,12,260,.2); a.eclats(1180,380,12,231,520,260,(18,76)); save3(sortie(a),'cristal-large')
def cristal_tache():
    a=Roche(900,700); R=random.Random(5); L=[]
    for i in range(46):
        g=-180+360*(i+R.uniform(.1,.9))/46; up=.62+.38*abs(math.sin(math.radians(g))); l=R.choice([1,1,.8,.62])*R.uniform(250,430)*up*(1 if abs(g)<120 else .8); L.append((l,g))
    L.sort(reverse=True)
    for l,g in L: a.pousse(450+R.uniform(-60,60),370+R.uniform(-40,40),g,l,l*R.uniform(.16,.3),R.randrange(10**6),R.choice([.7,.85,1,1.08]))
    save3(sortie(a),'cristal-tache')
def cristal_trait():
    a=Roche(1000,100); R=random.Random(9)
    for l,y,w,g in ((640,30,58,88.8),(560,74,54,91.6),(1050,52,92,90),(420,22,40,87.6),(330,80,42,92.4),(230,50,60,90)): a.pousse(-60,y,g,l,w,int(l),R.choice([.85,1,1.08]))
    save3(sortie(a),'cristal-trait')
def logo():
    pass
if __name__=='__main__': globals()[sys.argv[1]]()
