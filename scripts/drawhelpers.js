function tree(X,Y,m){ctx.fillStyle='rgba(20,70,30,.85)';for(const[dx,dy]of[[-.3,.1],[.2,-.15],[.05,.35]]){ctx.beginPath();ctx.moveTo(X+dx*m,Y+dy*m-m*.28);ctx.lineTo(X+dx*m-m*.16,Y+dy*m+m*.1);ctx.lineTo(X+dx*m+m*.16,Y+dy*m+m*.1);ctx.fill()}}
function mount(X,Y,m){ctx.fillStyle='#8b8574';ctx.beginPath();ctx.moveTo(X-m*.5,Y+m*.3);ctx.lineTo(X-m*.1,Y-m*.4);ctx.lineTo(X+m*.3,Y+m*.3);ctx.fill();ctx.fillStyle='#e9e4d4';ctx.beginPath();ctx.moveTo(X-m*.1,Y-m*.4);ctx.lineTo(X-m*.22,Y-m*.18);ctx.lineTo(X+m*.02,Y-m*.2);ctx.fill()}
function resIcon(r,X,Y,s){const c=RES[r][1];ctx.beginPath();ctx.arc(X,Y,s,0,7);ctx.fillStyle='rgba(10,25,25,.85)';ctx.fill();ctx.strokeStyle=c;ctx.lineWidth=1.5;ctx.stroke();ctx.fillStyle=c;ctx.strokeStyle=c;const q=s*.55;ctx.beginPath();
 switch(r){case'fish':ctx.ellipse(X-q*.15,Y,q*.7,q*.38,0,0,7);ctx.moveTo(X+q*.5,Y);ctx.lineTo(X+q,Y-q*.4);ctx.lineTo(X+q,Y+q*.4);ctx.fill();break;
  case'cashew':ctx.arc(X,Y,q*.7,Math.PI*.2,Math.PI*1.5);ctx.lineWidth=q*.5;ctx.stroke();break;
  case'coconut':case'areca':for(let a=0;a<5;a++){const t=Math.PI*(1.05+a*.22);ctx.moveTo(X,Y-q*.2);ctx.lineTo(X+Math.cos(t)*q,Y-q*.2+Math.sin(t)*q*.8)}ctx.moveTo(X,Y-q*.2);ctx.lineTo(X+q*.1,Y+q);ctx.lineWidth=1.4;ctx.stroke();break;
  case'rubber':ctx.ellipse(X,Y,q*.45,q*.8,.5,0,7);ctx.fill();break;
  case'paddy':for(let a=-1;a<=1;a++){ctx.moveTo(X+a*q*.4,Y+q*.8);ctx.quadraticCurveTo(X+a*q*.4,Y-q*.3,X+a*q*.8,Y-q*.7)}ctx.lineWidth=1.4;ctx.stroke();break;
  case'granite':ctx.moveTo(X,Y-q);ctx.lineTo(X+q*.8,Y);ctx.lineTo(X,Y+q);ctx.lineTo(X-q*.8,Y);ctx.fill();break;
  case'jasmine':for(let a=0;a<5;a++){const t=a*Math.PI*.4;ctx.moveTo(X,Y);ctx.arc(X+Math.cos(t)*q*.5,Y+Math.sin(t)*q*.5,q*.32,0,7)}ctx.fill();break;
  case'power':ctx.moveTo(X+q*.2,Y-q);ctx.lineTo(X-q*.5,Y+q*.1);ctx.lineTo(X,Y+q*.1);ctx.lineTo(X-q*.2,Y+q);ctx.lineTo(X+q*.5,Y-q*.1);ctx.lineTo(X,Y-q*.1);ctx.fill();break;
  case'tiles':ctx.rect(X-q*.7,Y-q*.4,q*1.4,q*.8);ctx.fill();break}}
const YC={f:'#b8dd6a',p:'#f0a052',g:'#e8c35a',s:'#7cc3f0',c:'#c49cf0'};
function banner(c){const X=sx(c.k[0]),Y=sy(c.k[1]);const big=c.cap||(c.pop||0)>20000;
 ctx.beginPath();ctx.arc(X,Y,c.cap?6:4,0,7);ctx.fillStyle=c.wonder?'#5fd0c0':'#fff';ctx.fill();ctx.strokeStyle='#0a1a1a';ctx.lineWidth=2;ctx.stroke();
 if(c.cap){ctx.fillStyle='#e8c35a';star(X,Y-14,6)}
 ctx.font=`${big?15:13}px Marcellus`;const label=c.n+(c.pop?'  '+(c.pop>=1e5?(c.pop/1e5).toFixed(2)+' L':(c.pop/1000).toFixed(1)+'k'):'');
 const tw=ctx.measureText(label).width,pad=7,bw=tw+pad*2,bh=big?22:19,bx=c.lab==='l'?X-9-bw:c.lab==='b'?X-bw/2:X+9,by=c.lab==='b'?Y+(c.cap?10:8):Y-bh/2;
 ctx.fillStyle=c.wonder?'rgba(20,70,70,.92)':'rgba(10,28,30,.9)';rr(bx,by,bw,bh,5);ctx.fill();ctx.strokeStyle=c.cap?'#e8c35a':'rgba(217,101,59,.9)';ctx.lineWidth=1.3;ctx.stroke();
 ctx.fillStyle='#f4efe2';ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillText(label,bx+pad,by+bh/2+1);
 if(view.s>11){let x=bx;const yy=by+bh+3;ctx.font='600 11px Inter';for(const k of['f','p','g','s','c'])if(c.y[k]){const t=String(c.y[k]);const ww=ctx.measureText(t).width+12;ctx.fillStyle=YC[k];rr(x,yy,ww,15,3);ctx.fill();ctx.fillStyle='#10201c';ctx.fillText(t,x+6,yy+8);x+=ww+3}}
 ctx.textBaseline='alphabetic'}
function rr(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function star(X,Y,r){ctx.beginPath();for(let k=0;k<10;k++){const a=-Math.PI/2+k*Math.PI/5,q=k%2?r*.45:r;ctx.lineTo(X+Math.cos(a)*q,Y+Math.sin(a)*q)}ctx.fill()}

