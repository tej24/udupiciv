import pypdf,re,json,os,sys
SRC=os.environ.get('SRC','../source');OUT=os.environ.get('OUT','../build');os.makedirs(OUT,exist_ok=True)
r=pypdf.PdfReader(os.path.join(SRC,'UDUPI_CENSUS.pdf'))
NUM=re.compile(r'^(-|[\d,]+(\.\d+)?)$')
val=lambda t:0 if t=='-' else float(t.replace(',',''))
def page(p):
    lines=[l.strip() for l in r.pages[p].extract_text().split('\n')]
    for i,l in enumerate(lines):
        t=l.split()
        if len(t)>=4 and all(x.isdigit() for x in t) and int(t[0])<=60: hdr=[int(x) for x in t];break
    else: return None,[]
    lead=hdr[0]==1;ncol=len([c for c in hdr if c not in(1,2,3)]) if not lead else len([c for c in hdr if c not in(1,2)])
    rows=[];body=lines[i+1:]
    if lead:
        k=0
        while k<len(body):
            t=body[k].split()
            if t and re.match(r'^\d{4,6}$',t[0]):
                toks=t[:];k2=k
                while True:
                    nums=0
                    for x in reversed(toks):
                        if NUM.match(x): nums+=1
                        else: break
                    if nums>=ncol-1 and nums>=1 and not NUM.match(body[k2].split()[0] if k2>k else 'x') and k2>k: break
                    if nums>=ncol or k2+1>=len(body) : break
                    nt=body[k2+1].split()
                    if nt and re.match(r'^\d{6}$',nt[0]) and nums>=ncol-1: break
                    k2+=1;toks+=nt
                nums=[];j=len(toks)
                while j>1 and NUM.match(toks[j-1]) and len(nums)<ncol: nums.insert(0,toks[j-1]);j-=1
                if len(nums)==ncol-1 and toks[0].startswith('80'): nums=['0']+nums
                if len(nums)==ncol: rows.append([toks[0],' '.join(toks[1:j]),[val(x) for x in nums]])
                k=k2+1
            else: k+=1
    else:
        for k,l in enumerate(body):
            t=l.split();nums=[];j=0
            while j<len(t) and NUM.match(t[j]) and len(nums)<ncol: nums.append(t[j]);j+=1
            if len(nums)<ncol or (j<len(t) and False): continue
            rows.append([None,' '.join(t[j:]),[val(x) for x in nums]])
    return hdr,rows
groups=[]
pages=list(range(78,114))+list(range(116,134))
pp=[p for p in pages if page(p)[0]]
for g in range(0,len(pp),6):
    ps=pp[g:g+6];res=[page(p) for p in ps]
    n=[len(x[1]) for x in res]
    if len(set(n))!=1: print('MISMATCH',ps);
    rows=[]
    for i in range(n[0]):
        code,name,v=res[0][1][i]
        cols=list(v)
        for h,rr in res[1:]: cols+=rr[i][2]
        rows.append([code,name,cols])
    groups.append(rows)
json.dump(groups,open(os.path.join(OUT,'groups.json'),'w'))

# ---- flatten groups into records, then census.json ----
K=['area','hh','P','M','F','P06','SC','SCm','SCf','ST','STm','STf','LIT','LITm','LITf','ILL','ILLm','ILLf','TW','TWm','TWf','MW','MWm','MWf','CL','CLm','CLf','AL','ALm','ALf','HHI','HHIm','HHIf','OT','OTm','OTf','MGW','MGWm','MGWf','MCL','MCLm','MCLf','MAL','MALm','MALf','MHHI','MHHIm','MHHIf','MOT','MOTm','MOTf','NW','NWm','NWf']
K=K[:6]+['M06','F06']+K[6:]
recs=[];blk=None
for gi,g in enumerate(groups):
    for code,name,v in g:
        assert len(v)==56,(name,len(v))
        d=dict(zip(K,v));d['code']=code;d['name']=name
        if code in('0090','0091','0092'): blk={'0090':'Kundapura','0091':'Udupi','0092':'Karkal'}[code]
        d['block']=blk;d['g']=gi;recs.append(d)
for d in recs:
    assert abs(d['P']-d['M']-d['F'])<1,d['name']
    assert abs(d['TW']+d['NW']-d['P'])<2,d['name']
json.dump(recs,open(os.path.join(OUT,'recs.json'),'w'))
def comp(d):
    return {'c':d['code'],'n':d['name'].replace(' (CT)','').replace(' (TMC)','').replace(' (TP)','').replace(' (CMC + OG)',''),
      'b':d['block'],'a':round(d['area']/100,2),'hh':int(d['hh']),'p':int(d['P']),'m':int(d['M']),'f':int(d['F']),'k':int(d['P06']),
      'sc':int(d['SC']),'st':int(d['ST']),'lit':round(100*d['LIT']/max(1,d['P']-d['P06']),1),'tw':int(d['TW']),'mw':int(d['MW']),
      'cl':int(d['CL']+d['MCL']),'al':int(d['AL']+d['MAL']),'hi':int(d['HHI']+d['MHHI']),'ot':int(d['OT']+d['MOT'])}
vill=[];cts={};towns=[];blocks={}
for d in recs:
    c=d['code'];n=d['name']
    if c in('0090','0091','0092'): blocks.setdefault(d['block'],{})[n.split('(')[1][:-1]]=comp(d);continue
    if c and c.startswith('60'):
        if '(CT)' in n: cts.setdefault(c,comp(d))
        else: vill.append(comp(d))
    elif c and c.startswith('80') and 'Ward' not in n and '(OG)' not in n and d['g']>=6: towns.append(comp(d))
for t in towns: t['b']={'803139':'Kundapura','803140':'Udupi','803141':'Udupi','803142':'Karkal'}[t['c']]
C={'v':vill,'ct':list(cts.values()),'t':towns,'blocks':blocks}
P=sum(x['p'] for x in vill+C['ct']+towns)
assert P==1177361,P
json.dump(C,open(os.path.join(OUT,'census.json'),'w'),separators=(',',':'))
print('census ok:',len(vill),'villages,',len(C['ct']),'census towns,',len(towns),'towns, population',P)
