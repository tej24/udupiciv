from shp import *
import json,math,collections
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'geo.py')).read().split("out={'district'")[0])  # reuse helpers
G=json.load(open(os.path.join(OUT,'geo.json')));C=json.load(open(os.path.join(OUT,'census.json')));R=json.load(open(os.path.join(OUT,'recs.json')))
K=['area','hh','P','M','F','P06']
def comp(d):
    lit=round(100*d['LIT']/max(1,d['P']-d['P06']),1)
    return {'c':d['code'],'n':d['name'],'b':d['block'],'a':round(d['area']/100,2),'hh':int(d['hh']),'p':int(d['P']),'m':int(d['M']),'f':int(d['F']),'k':int(d['P06']),'sc':int(d['SC']),'st':int(d['ST']),'lit':lit,'tw':int(d['TW']),'mw':int(d['MW']),'cl':int(d['CL']+d['MCL']),'al':int(d['AL']+d['MAL']),'hi':int(d['HHI']+d['MHHI']),'ot':int(d['OT']+d['MOT'])}
cen={d['c']:d for d in C['v']+C['ct']+C['t']}
# OG records
OG={}
for d in R:
    if '(OG)' in d['name'] and d['g']<6:
        code=d['name'].split('CODE:')[1].rstrip(')');x=comp(d);x['n']=d['name'].split(' (OG)')[0].strip()+' (Udupi CMC outgrowth)';x['b']='Udupi';x['c']=code;x['kind']='CMC outgrowth';OG[code]=x
cmc=dict(cen['803141']);
for k in ['hh','p','m','f','k','sc','st','tw','mw','cl','al','hi','ot']: cmc[k]-=sum(o[k] for o in OG.values())
litn=cen['803141']['lit']/100*(cen['803141']['p']-cen['803141']['k'])-sum(o['lit']/100*(o['p']-o['k']) for o in OG.values())
cmc['lit']=round(100*litn/(cmc['p']-cmc['k']),1);cmc['n']='Udupi city (CMC, excluding outgrowths)';cmc['kind']='City (CMC)';cmc['a']=0
TOWNPOLY={'938669':'803140','938670':'803140','938671':'803140','938672':'803140','938673':'803142','938674':'803139','938675':'803139','938676':'CMC','938677':'CMC','938678':'CMC','938679':'CMC','939212':'CMC'}
V=dbf(U+'Village/Village.dbf');VS=shp(U+'Village/Village.shp')
units={};upoly=collections.defaultdict(list);garea=collections.defaultdict(float)
for rec,g in zip(V,VS):
    code=rec['LGD_Villag']
    if code in cen and code not in ('803139','803140','803141','803142'): key=code
    elif code in OG: key=code
    else: key=TOWNPOLY[code] if TOWNPOLY[code]!='CMC' else 'CMC'
    if key not in units:
        if key=='CMC': units[key]=cmc
        elif key in OG: units[key]=OG[key]
        else:
            u=dict(cen[key]);u['kind']={'803139':'Statutory town (TMC)','803140':'Statutory town (TP)','803142':'Statutory town (TMC)'}.get(key,'Census town' if key in [x['c'] for x in C['ct']] else 'Village');units[key]=u
    rings=[toll(simp(r,35)) for r in g]
    upoly[key].append({'rings':[r for r in rings if len(r)>=4],'gp':rec['LGDGPCode'],'shpname':rec['KGISVill_2'],'shpcode':code})
ukeys=list(units);uidx={k:i for i,k in enumerate(ukeys)}
for k in ukeys:
    u=units[k];u['gp']=collections.Counter(p['gp'] for p in upoly[k]).most_common(1)[0][0]
    u['shp']=', '.join(sorted(set(p['shpname'] for p in upoly[k])))
UNITS=[units[k] for k in ukeys]
VILL=[{'u':uidx[k],'rings':p['rings']} for k in ukeys for p in upoly[k]]
GPL=dbf(U+'GramPanchayat/GramPanchayat.dbf');GPS=shp(U+'GramPanchayat/GramPanchayat.shp')
GPN={g['KGISGP_Dep']:g['KGISGPName'].title() for g in GPL}
GPP=[{'c':g['KGISGP_Dep'],'n':GPN[g['KGISGP_Dep']],'rings':[toll(simp(r,55)) for r in s if len(r)>8]} for g,s in zip(GPL,GPS)]
HL=dbf(U+'Hobli/Hobli.dbf');HS=shp(U+'Hobli/Hobli.shp')
HOB=[{'n':h['KGISHobliN'],'rings':[toll(simp(r,40)) for r in s if len(r)>8]} for h,s in zip(HL,HS)]
WL=dbf(U+'UdupiWards/UdupiWards.dbf');WS=shp(U+'UdupiWards/UdupiWards.shp')
WARD=[{'no':int(w['KGISWardNo']),'n':w['KGISWardNa'],'rings':[toll(simp(r,15)) for r in s]} for w,s in zip(WL,WS)]
AL=dbf(U+'AC_Boundary_SHP/AC_Boundary.dbf');AS=shp(U+'AC_Boundary_SHP/AC_Boundary.shp')
PL=dbf(U+'PC_Boundary_SHP/PC_Boundary.dbf');PS=shp(U+'PC_Boundary_SHP/PC_Boundary.shp')
def bbox_hit(rings,bb=(74.35,75.45,12.95,14.12)):
    for r in rings:
        for x,y in r[::20]:
            if bb[0]<=x<=bb[1] and bb[2]<=y<=bb[3]: return True
    return False
AC=[];PC=[]
for a,s in zip(AL,AS):
    rings=[toll(simp(r,60)) for r in s if len(r)>20]
    if a['KGISDistri']=='16': AC.append({'c':a['AC_CODE'],'n':a['AC_NAME'],'pc':a['PC_CODE'],'d':a['KGISDistri'],'rings':rings})
for p,s in zip(PL,PS):
    rings=[toll(simp(r,120)) for r in s if len(r)>20]
    if bbox_hit(rings): PC.append({'c':p['PC_Code'],'n':p['PC_Name'],'rings':rings})
print('units',len(UNITS),'vpolys',len(VILL),'gps',len(GPP),'hob',len(HOB),'wards',len(WARD),'AC',[(a['c'],a['n'],a['pc'],a['d']) for a in AC],'PC',[(p['c'],p['n']) for p in PC])
print('unit pop',sum(u['p'] for u in UNITS))
out=dict(G);out.update({'vill':VILL,'gps':GPP,'hobli':HOB,'wards':WARD,'ac':AC,'pc':[{'c':p['c'],'n':p['n']} for p in PC]})
D=os.path.join(os.environ.get('SITE','..'),'data');os.makedirs(D,exist_ok=True)
json.dump(out,open(os.path.join(D,'geo.json'),'w'),separators=(',',':'))
json.dump(UNITS,open(os.path.join(D,'units.json'),'w'),separators=(',',':'))
print('data/geo.json and data/units.json written')
