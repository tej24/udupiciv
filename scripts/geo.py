from shp import *
import json,math,os
SRC=os.environ.get('SRC','../source');OUT=os.environ.get('OUT','../build');os.makedirs(OUT,exist_ok=True)
U=SRC.rstrip('/')+'/'
d=dbf(U+'District/District.dbf');ds=shp(U+'District/District.shp')
names=[x['KGISDist_1'] for x in d]
t=dbf(U+'Taluk/Taluk.dbf');ts=shp(U+'Taluk/Taluk.shp')
def dp(pts,eps):
    if len(pts)<3: return pts
    a,b=pts[0],pts[-1];dx,dy=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dy) or 1e-9
    m,idx=0,0
    for i in range(1,len(pts)-1):
        p=pts[i];dd=abs(dy*p[0]-dx*p[1]+b[0]*a[1]-b[1]*a[0])/L if L>1e-9 else math.hypot(p[0]-a[0],p[1]-a[1])
        if dd>m: m,idx=dd,i
    if m>eps: return dp(pts[:idx+1],eps)[:-1]+dp(pts[idx:],eps)
    return [a,b]
def simp(ring,eps):  # ring in UTM metres
    n=len(ring);h=n//2
    s=dp(ring[:h+1],eps)[:-1]+dp(ring[h:],eps)
    return s
def toll(r): return [[round(a,4),round(b,4)] for a,b in (utm2ll(x,y) for x,y in r)]
BB=(74.35,75.45,12.90,14.15)
def inbb(r):
    xs=[p[0] for p in r];ys=[p[1] for p in r]
    return not(max(xs)<BB[0] or min(xs)>BB[1] or max(ys)<BB[2] or min(ys)>BB[3])
out={'district':[],'taluks':[],'neighbors':[]}
iu=names.index('Udupi')
out['district']=[toll(simp(r,40)) for r in ds[iu] if abs(sum(r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1] for i in range(len(r)-1)))/2>5e4]
for rec,g in zip(t,ts):
    if rec['KGISDistri']=='16':
        rings=[toll(simp(r,40)) for r in g if len(r)>20]
        out['taluks'].append({'n':rec['KGISTalukN'],'area':round(float(rec['SHAPE_STAr'])/1e6,1),'rings':rings})
for nm in ['Uttara Kannada','Shivamogga','Chikkamagaluru','Dakshina Kannada']:
    g=ds[names.index(nm)]
    rings=[toll(simp(r,150)) for r in g if len(r)>50]
    rings=[r for r in rings if inbb(r)]
    out['neighbors'].append({'n':nm,'rings':rings})
# coastal vertices: udupi ring vertices far from any neighbour district vertex
import bisect
nb=[]
for nm in ['Uttara Kannada','Shivamogga','Chikkamagaluru','Dakshina Kannada']:
    for r in ds[names.index(nm)]: nb+=r
nb.sort()
xsn=[p[0] for p in nb]
def nearnb(p,tol=300):
    i=bisect.bisect_left(xsn,p[0]-tol)
    while i<len(nb) and nb[i][0]<=p[0]+tol:
        if abs(nb[i][1]-p[1])<=tol: return True
        i+=1
    return False
main=max(ds[iu],key=len);ms=simp(main,40)
flags=[0 if nearnb(p) else 1 for p in ms]
# coast = vertices flagged 1 ; crest = near Shivamogga/Chikkamagaluru
east=[]
for nm in ['Shivamogga','Chikkamagaluru']:
    for r in ds[names.index(nm)]: east+=r
east.sort();xse=[p[0] for p in east]
def neareast(p,tol=300):
    i=bisect.bisect_left(xse,p[0]-tol)
    while i<len(east) and east[i][0]<=p[0]+tol:
        if abs(east[i][1]-p[1])<=tol: return True
        i+=1
    return False
mll=toll(ms)
out['coastPts']=[mll[i] for i in range(len(ms)) if flags[i]]
out['crestPts']=[mll[i] for i in range(len(ms)) if neareast(ms[i])]
json.dump(out,open(os.path.join(OUT,'geo.json'),'w'),separators=(',',':'))
print('geo ok')
