import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
import os
R0=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','assets',''); A=R0+'affiche/'; O=R0+'matiere/'
os.makedirs(O,exist_ok=True)
def save3(o,nom,q=80):
    w,h=o[0].size; c=Image.new('L',(w*3,h)); [c.paste(z,(i*w,0)) for i,z in enumerate(o)]; c.convert('RGB').save(O+nom+'.webp',quality=q,method=6); print(nom,c.size,os.path.getsize(O+nom+'.webp')//1024,'Ko')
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
if __name__=='__main__': globals()[sys.argv[1]]()
