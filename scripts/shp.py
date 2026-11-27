import struct,math,sys
def dbf(path):
    b=open(path,'rb').read();n=struct.unpack('<I',b[4:8])[0];hl,rl=struct.unpack('<HH',b[8:12])
    fs=[];o=32
    while b[o]!=0x0D:
        name=b[o:o+11].split(b'\0')[0].decode();fl=b[o+16];fs.append((name,fl));o+=32
    recs=[]
    for i in range(n):
        r=b[hl+i*rl:hl+(i+1)*rl];p=1;d={}
        for nm,fl in fs: d[nm]=r[p:p+fl].decode('utf8','replace').strip();p+=fl
        recs.append(d)
    return recs
def shp(path):
    b=open(path,'rb').read();o=100;out=[]
    while o<len(b):
        num,cl=struct.unpack('>II',b[o:o+8]);o+=8;st=struct.unpack('<i',b[o:o+4])[0]
        if st in(5,15,25):
            np_,npt=struct.unpack('<ii',b[o+36:o+44]);parts=list(struct.unpack('<%di'%np_,b[o+44:o+44+4*np_]))
            po=o+44+4*np_;pts=struct.unpack('<%dd'%(2*npt),b[po:po+16*npt]);pts=list(zip(pts[0::2],pts[1::2]))
            rings=[pts[parts[k]:(parts[k+1] if k+1<np_ else npt)] for k in range(np_)]
            out.append(rings)
        else: out.append([])
        o+=cl*2
    return out
def utm2ll(E,N,zone=43):
    a=6378137.0;f=1/298.257223563;k0=0.9996;e2=f*(2-f);ep2=e2/(1-e2)
    x=E-500000;y=N;M=y/k0;mu=M/(a*(1-e2/4-3*e2**2/64-5*e2**3/256))
    e1=(1-math.sqrt(1-e2))/(1+math.sqrt(1-e2))
    p1=mu+(3*e1/2-27*e1**3/32)*math.sin(2*mu)+(21*e1**2/16-55*e1**4/32)*math.sin(4*mu)+(151*e1**3/96)*math.sin(6*mu)+(1097*e1**4/512)*math.sin(8*mu)
    C1=ep2*math.cos(p1)**2;T1=math.tan(p1)**2;N1=a/math.sqrt(1-e2*math.sin(p1)**2);R1=a*(1-e2)/(1-e2*math.sin(p1)**2)**1.5;D=x/(N1*k0)
    lat=p1-(N1*math.tan(p1)/R1)*(D**2/2-(5+3*T1+10*C1-4*C1**2-9*ep2)*D**4/24+(61+90*T1+298*C1+45*T1**2-252*ep2-3*C1**2)*D**6/720)
    lon=(D-(1+2*T1+C1)*D**3/6+(5-2*C1+28*T1-3*C1**2+8*ep2+24*T1)*D**5/120)/math.cos(p1)
    return math.degrees(lon)+(zone*6-183),math.degrees(lat)
