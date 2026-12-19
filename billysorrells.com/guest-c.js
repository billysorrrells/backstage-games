// Locally anchored effects used by both the arena and the street tour.
const ink='#130d24', white='#fff6db', gold='#ffcf36', ice='#8dfaff'
const paths=new Map()
function paint(c,path,fill,stroke,width){
  if(fill){
    c.fillStyle=fill
    path?c.fill(path):c.fill()
  }
  if(stroke){
    c.lineWidth=width
    c.strokeStyle=stroke
    path?c.stroke(path):c.stroke()
  }
}
function art(c,d,fill,stroke,width=3){
  if(!paths.has(d))paths.set(d,new Path2D(d))
  paint(c,paths.get(d),fill,stroke,width)
}
function oval(c,x,y,w,h,fill,stroke,width=2){
  c.beginPath()
  c.ellipse(x,y,w,h,0,0,Math.PI*2)
  paint(c,null,fill,stroke,width)
}
function aura(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,1,x,y,r)
  g.addColorStop(0,color)
  g.addColorStop(1,'transparent')
  c.fillStyle=g
  c.fillRect(x-r,y-r,2*r,2*r)
}
function spark(c,x,y,s,fill){
  c.save()
  c.translate(x,y)
  c.scale(s,s)
  art(c,'M0 -10 L2 -2 L8 0 L2 2 L0 10 L-2 2 L-8 0 L-2 -2Z',fill)
  c.restore()
}
function digits(c,value,x,y,size){
  c.save()
  c.translate(x,y)
  if(c.getTransform().a<0)c.scale(-1,1)
  c.font=size+'px Anton, Impact, sans-serif'
  c.textAlign='center'
  c.textBaseline='middle'
  c.lineWidth=4
  c.strokeStyle=ink
  c.strokeText(value,0,0)
  c.fillStyle=white
  c.fillText(value,0,0)
  c.restore()
}

function flute(c,t){
  aura(c,0,0,67,'#15ffc7e0')
  for(const side of [-1,1]){
    c.beginPath()
    for(let x=-120;x<30;x+=3){
      const y=side*(10+Math.sin(x*.095-t*19)*10)*(x+120)/120
      c.lineTo(x,y)
    }
    paint(c,null,null,side===1?'#50f3bb':ice,3)
  }
  for(let i=0;i<3;i++){
    const p=(t*2+i/3)%1
    c.save()
    c.globalAlpha*=1-p
    c.translate(23+20*p,0)
    c.scale(.5+p,.6+p)
    art(c,'M-7 -28 Q22 0 -7 28',null,ice,4)
    c.restore()
  }
  c.save()
  c.rotate(-.27+.09*Math.sin(t*13))
  art(c,'M-44 -6 H27 L41 -9 V8 L27 6 H-44Z','#b45229',ink)
  art(c,'M-42 -4 H25 L39 -7 V-2 L25 0 H-42Z','#ffcb7a')
  art(c,'M-38 -6 V6 M-33 -6 V6 M24 -6 V6 M35 -8 V8',null,gold,3)
  for(let i=-3;i<=2;i++)oval(c,i*7,-.7,2.3,2.6,ink)
  c.restore()
  digits(c,'432',-13,-21,17)
  spark(c,36,-15,.8+.3*Math.sin(t*18),white)
}

function wave(c,u,t){
  const r=205*Math.sqrt(u), rise=.33+.77*Math.sin(Math.PI*u)
  oval(c,0,0,r,r*.14,'#0b60c1b0',ice,3)
  for(const side of [-1,1]){
    c.save()
    c.scale(side,1)
    c.translate(r*.86,0)
    c.scale(.5+.5*Math.sqrt(u),rise)
    // A hollow crest rolls over a dark trough, followed by two foam lines.
    art(c,'M-144 5 C-64 -10 -85 -98 -13 -99 Q24 -100 35 -63 Q-8 -81 -7 -42 Q-6 -21 31 -4 Q-19 20 -144 5Z','#165ace',ink,4)
    art(c,'M-131 4 C-56 2 -59 -105 13 -82 C-42 -78 -42 -16 16 -6 Q-40 5 -131 4Z','#12cce1')
    art(c,'M-65 -65 Q-63 -82 -49 -83 Q-47 -99 -31 -97 Q-18 -113 -2 -100 Q19 -104 24 -87 Q41 -87 36 -65 Q30 -54 23 -69 Q14 -65 10 -77 Q4 -72 -5 -79 Q-31 -89 -65 -65Z',white,'#2acfed',2)
    art(c,'M-117 0 Q-79 -1 -64 -37 M-51 -42 Q-40 -66 -23 -70 M-21 -30 Q-13 -10 10 -9',null,ice,4)
    for(let i=0;i<8;i++){
      const p=(i*.37+u*.8)%1
      oval(c,19+38*p,-77+70*p*p-38*p+Math.sin(i*6.6+t*12)*19,5-3*p,7-4*p,white)
      oval(c,-103+i*17,Math.sin(i+t*28)*4,10,4+i%3,ice)
    }
    c.restore()
  }
}

function rush(c,u,color){
  for(let i=0;i<7;i++){
    c.save()
    c.translate(-28,17*i-41)
    c.scale(.68+.3*Math.cos(i*8+u*16),1)
    art(c,'M0 -5 L-197 0 L0 4Z',i%2?color:white)
    c.restore()
  }
}
function clubRun(c,u){
  rush(c,u,'#f55abb')
  for(let i=0;i<5;i++){
    const x=91-49*i-54*u
    c.save()
    c.translate(x,82)
    c.rotate(-Math.max(0,(44-x)/260)*.96)
    art(c,'M-16 0 H16 M0 0 V-83',null,ink,8)
    art(c,'M-13 0 H13 M0 -2 V-83',null,'#99c9ff',3)
    c.translate(0,-83)
    c.rotate(-.5)
    art(c,'M-24 -4 L6 -7 V7 L-24 4Z','#6847d4',ink)
    oval(c,11,0,12,12,'#f64f9d',ink,3)
    art(c,'M3 -8 L14 10 M8 -11 L19 7 M3 7 L19 -6 M1 0 L12 -10',null,'#ffc9ea',1.7)
    c.restore()
  }
  c.translate(82,-28)
  c.rotate(.14*Math.sin(u*12))
  art(c,'M-30 -6 L-41 -29 L-10 -20 L1 -36 L14 -20 L36 -27 L28 -5 L42 7 L24 13 L21 31 L0 20 L-23 32 L-20 14 L-42 14Z',gold,ink)
  digits(c,'25',0,0,32)
}

function boxing(c,u,t){
  const reach=Math.sin(Math.PI*Math.min(1,u*1.45))
  aura(c,70,-10,76,'#f547abcc')
  c.save()
  c.translate(24,-4)
  c.scale(.8,1)
  for(let i=0;i<3;i++){
    c.rotate(Math.PI*2/3)
    c.beginPath()
    c.arc(0,0,82+4*Math.sin(t*21),t*6,t*6+1.7)
    paint(c,null,null,'#db9bff',5)
  }
  c.restore()
  c.translate(59+34*reach,-10-13*reach)
  c.rotate(-.12-.16*reach)
  art(c,'M-50 -22 H-19 V21 H-50Z','#773abf',ink,4)
  art(c,'M-44 -19 V19 M-34 -19 V19',null,white,5)
  art(c,'M-24 -20 Q-14 -39 18 -35 Q46 -32 43 -6 Q43 16 21 21 Q0 39 -25 19Z','#d52164',ink,4)
  art(c,'M-20 -13 Q-14 -35 18 -31 Q38 -28 39 -8 Q25 0 5 -5Z','#ff5497')
  art(c,'M-23 18 C-11 -17 15 -11 19 3 Q21 14 8 19 Q-2 34 -23 18Z','#f43c80',ink)
  art(c,'M-6 -23 Q7 -32 22 -24 M-9 7 Q-4 0 5 1',null,'#ffd0e4',4)
  for(let i=-1;i<=1;i++)spark(c,46+reach*7-i*i*8,30*i,.6+reach*.55,gold)
}

function fire(c,x,y,s,t){
  c.save()
  c.translate(x,y)
  c.scale(s*(1+.08*Math.cos(t)),s*(1+.14*Math.sin(t)))
  c.transform(1,0,.11*Math.sin(t*1.2),1,0,0)
  art(c,'M0 0 Q-36 -1 -22 -41 L-15 -27 Q0 -48 -11 -76 Q16 -59 14 -34 L23 -48 Q37 -4 0 0Z','#f03c1c','#7e1430',2)
  art(c,'M0 -3 Q-22 -5 -16 -30 L-10 -22 Q4 -39 0 -56 Q15 -40 10 -23 L18 -32 Q22 -9 0 -3Z','#ff9c12')
  art(c,'M0 -3 Q-14 -7 -5 -22 L-2 -15 L6 -34 Q15 -9 0 -3Z','#fff493')
  c.restore()
}

function trophy(c,t){
  aura(c,-8,0,69,'#ff6f14eb')
  c.save()
  c.rotate(-Math.PI/2)
  for(let i=-1;i<=1;i++)fire(c,i*15,9,i?1:1.55,t*24+i*2)
  c.restore()
  c.rotate(.16*Math.sin(t*12))
  art(c,'M-16 -19 C-46 -26 -28 6 -11 2 M16 -19 C46 -26 28 6 11 2',null,ink,9)
  art(c,'M-16 -19 C-46 -26 -28 6 -11 2 M16 -19 C46 -26 28 6 11 2',null,gold,5)
  art(c,'M-20 -23 H20 Q19 5 5 8 L4 17 L12 21 H-12 L-4 17 L-5 8 Q-19 5 -20 -23Z',gold,ink)
  art(c,'M-15 -20 L-12 -6 L-6 1 L-9 -20Z',white)
  art(c,'M-17 20 H17 V29 H-17Z','#643651',ink)
  art(c,'M-8 24 H8',null,gold,3)
  fire(c,0,-22,.5,t*19)
  spark(c,20,-20,1+.25*Math.sin(t*25),white)
}

function bonfire(c,u,t){
  const r=205*Math.sqrt(u)
  oval(c,0,1,r,r*.14,'#ff4a1966',gold,3)
  for(let i=-4;i<=4;i++){
    const x=i*r/4
    const h=(i%2?.9:1.3)*(.45+.65*Math.sin(u*Math.PI))
    aura(c,x,-25,58,'#ff692fb0')
    fire(c,x,4,h,t*24+i*4)
    const p=(u+i*.39+2)%1
    spark(c,x+12*Math.sin(t*13+i),-52-p*82,1.1-p,gold)
  }
  for(const side of [-1,1]){
    c.save()
    c.scale(side,1)
    art(c,'M-47 -1 L36 -20 L40 -6 L-43 14Z','#994527',ink,3)
    art(c,'M-34 0 L23 -13',null,'#f78135',3)
    oval(c,-45,6,7,8,'#ffc171',ink)
    oval(c,-45,6,3,4,null,'#98402c')
    c.restore()
  }
}

function lastCall(c,u){
  rush(c,u,'#1cdda9')
  // A brass-trimmed saloon door swings open on impact.
  c.translate(42+28*u,16)
  c.rotate(-.2*Math.sin(u*Math.PI))
  c.scale(.38+.62*Math.sin(Math.PI*Math.min(1,u*1.3)),1)
  art(c,'M-13 -57 Q11 -84 54 -60 V58 Q23 42 -13 65Z','#86412d',ink,4)
  art(c,'M-6 -53 Q18 -73 46 -56 V46 Q19 38 -6 52Z','#3c2032',gold,3)
  for(let i=0;i<6;i++){
    const y=-40+i*13
    c.fillStyle='#bc5d34'
    c.fillRect(-1,y,42,9)
    c.fillStyle='#ffae63'
    c.fillRect(-1,y,42,2)
  }
  for(const y of [-45,39]){
    c.fillStyle=gold
    c.fillRect(-20,y,18,10)
    oval(c,-11,y+5,2.6,2.6,ink)
  }
  oval(c,41,3,9,9,gold,ink,3)
  oval(c,43,0,3,3,white)
  for(let i=-2;i<=2;i++){
    c.save()
    c.translate(56,i*22)
    c.rotate(i*.4+u)
    c.translate(30*u,0)
    art(c,'M0 -3 L26 0 L2 5Z',i%2?gold:'#ff9863',ink,1.5)
    c.restore()
  }
}

export function guestC(c,id,u,t){
  switch(id){
    case 'matt-mccusker': flute(c,t); break
    case 'jamar-neighbors': wave(c,u,t); break
    case 'aaron-berg': clubRun(c,u); break
    case 'nina-kharoufeh': boxing(c,u,t); break
    case 'josie-marcellino': trophy(c,t); break
    case 'christine-evans': bonfire(c,u,t); break
    case 'rebecca-trent': lastCall(c,u); break
    default:return false
  }
  return true
}
