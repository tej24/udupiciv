"""Assemble index.html from head.html + main.js + drawhelpers.js."""
import os
H=os.path.dirname(os.path.abspath(__file__))
rd=lambda f:open(os.path.join(H,f),encoding='utf8').read()
m=rd('main.js').replace('__DRAWHELPERS__',rd('drawhelpers.js'))
out=os.path.join(os.environ.get('SITE',os.path.join(H,'..')),'index.html')
open(out,'w',encoding='utf8').write(rd('head.html')+m)
print('index.html written')
