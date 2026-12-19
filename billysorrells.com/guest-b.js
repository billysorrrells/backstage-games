// The caller supplies the position, facing direction and end-of-move fade.
// Cache only static shapes. Animated parts spin, travel and scale independently.
const ink='#130c24', white='#fff9e6', pink='#ff3979', sky='#59edff', gold='#ffc337'
const tau=Math.PI*2, {sin,cos}=Math
const shapes=new Map()
function art(c,d,fill,edge,width=3){
  if(!shapes.has(d))shapes.set(d,new Path2D(d))
  const p=shapes.get(d)
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke(p)}
}
function oval(c,x,y,rx,ry,fill,edge,width=2){
  c.beginPath()
  c.ellipse(x,y,rx,ry,0,0,tau)
  if(fill){c.fillStyle=fill;c.fill()}
  if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke()}
}
function pose(c,x,y,angle,scale=1){
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.scale(scale,scale)
}
function sparkle(c,x,y,s){
  pose(c,x,y,.12,s)
  art(c,'M0 -12 L3 -3 10 0 3 3 0 12 -3 3 -10 0 -3 -3Z',white,gold,1.5)
  c.restore()
}
function wake(c,x,y,t,color){
  for(let i=-2;i<=2;i++){
    pose(c,x,y+i*13,0)
    c.scale(.8+.17*sin(t*25+i*5),1)
    art(c,'M0 -3 Q-38 -4 -106 2 L-10 3Z',i%2?white:color)
    c.restore()
  }
}

function pearls(c,u,t){
  // Two strands spiral together behind the gem.
  for(let i=11;i>=0;i--){
    const wave=sin(t*12-i*.47)
    for(const side of [-1,1]){
      const x=-i*10,y=side*wave*(10+i*.95),r=7-i*.31+side*cos(t*12-i*.47)
      oval(c,x,y,r,r,'#b292cf',ink,1.8)
      oval(c,x,y-1,r*.82,r*.72,white)
      oval(c,x-r*.28,y-r*.45,r*.29,r*.27,'#fff')
    }
  }
  pose(c,5,0,.19*sin(t*11))
  oval(c,0,0,22,24,gold,ink,3)
  art(c,'M0 -20 L17 -6 14 10 0 20 -14 10 -17 -6Z','#ac1d70',ink,2)
  art(c,'M0 -20 L17 -6 0 9 -17 -6Z','#ff8fd3')
  art(c,'M0 -20 L8 -5 0 9 -8 -5Z',pink)
  sparkle(c,-8,-11,1+.28*sin(t*19))
  c.restore()
  sparkle(c,-51,15,.72+.3*sin(u*32))
}

function solo(c,u,t){
  wake(c,-18,0,t,'#cb7aff')
  for(const sign of [-1,1]){
    pose(c,-6,sign*(18+sin(t*27)*6),.13*sign)
    c.scale(1,sign)
    art(c,'M16 -10 L-27 15 -30 5 -81 20 -25 -6 -22 3Z',sky,ink,2)
    art(c,'M-58 12 L-26 0 -24 7 3 -4',null,white,2)
    c.restore()
  }
  pose(c,0,0,-.53+.14*sin(u*21))
  art(c,'M-6 -20 Q-16 -10 -21 -17 C-49 -31 -47 35 -22 20 Q-15 15 -7 19 L4 21 Q-7 13 1 6 L1 -6 Q-8 -9 -6 -20Z',pink,ink,3)
  art(c,'M-33 -8 Q-37 14 -24 11 L-14 7 1 5 -3 -6 -18 -6Z',white)
  art(c,'M-22 -4 H31 L43 -10 45 2 32 5 H-22Z','#573692',ink,2.5)
  art(c,'M-23 0 H40 M-29 -8 V8',null,white,2)
  for(let i=0;i<3;i++)oval(c,33+i*5,-4-i*2,2.5,2.5,gold,ink,1)
  c.restore()
  for(let i=0;i<3;i++){
    const p=(t*1.7+i/3)%1
    pose(c,-35-64*p,-17-sin(p*Math.PI)*27,-.35+p,.9-.3*p)
    art(c,'M0 5 V-10 L9 -6',null,ink,6)
    art(c,'M0 5 V-10 L9 -6',null,gold,3)
    oval(c,-4,5,6,4,gold,ink,1.5)
    c.restore()
  }
}

function rodeo(c,u,t){
  wake(c,-29,16,t,gold)
  const turn=tau*u
  pose(c,71+24*u,4+9*sin(turn),-.38+.27*sin(turn))
  c.scale(.74+.26*Math.abs(cos(turn)),1)
  const rope='M-76 12 Q-62 28 -30 9 C-17 -89 49 -55 52 1 C54 75 -19 65 -30 9'
  art(c,rope,null,ink,10)
  art(c,rope,null,gold,6)
  c.setLineDash([4,6])
  c.lineDashOffset=-78*u
  art(c,rope,null,white,3)
  c.setLineDash([])
  art(c,'M-35 0 L-22 2 -26 18 -39 15Z','#d36829',ink,2)
  art(c,'M-30 11 Q-40 42 -63 32 M-29 11 Q-27 32 -47 36',null,gold,3)
  sparkle(c,22,-42,.9)
  sparkle(c,42,33,1.2)
  c.restore()
  for(let i=0;i<3;i++){
    pose(c,-52-i*44,-24+sin(turn+i*3)*22,-turn+i,.65+i*.09)
    art(c,'M-13 -12 C-25 25 25 25 13 -12 H5 C12 11 -12 11 -5 -12Z',gold,ink)
    art(c,'M-11 -5 V0 M11 -5 V0',null,white,3)
    c.restore()
  }
}

function sail(c,u,t){
  wake(c,-34,42,t,sky)
  pose(c,52,39-13*sin(Math.PI*u),-.14+.08*sin(u*tau))
  art(c,'M-5 12 V-73',null,ink,5)
  art(c,'M-4 -72 Q35 -42 47 -8 H-4Z',white,ink)
  art(c,'M-2 -51 Q21 -43 32 -28 L-2 -34Z','#ff504a')
  art(c,'M-12 -59 L-41 -7 H-12Z',gold,ink)
  art(c,'M-3 -73 L22 -65 -3 -59Z',pink,ink,2)
  for(const y of [-4,10]){
    pose(c,y,y,0)
    art(c,'M-58 -3 L50 -6 38 9 H-44Z','#088fce',ink)
    art(c,'M-54 -2 L43 -4 28 1 H-45Z',white)
    c.restore()
  }
  c.restore()
  for(let i=0;i<7;i++){
    const x=90-34*i
    pose(c,x,65+sin(t*26+i)*6,-.07,1.15-i*.06)
    art(c,'M-38 4 Q-16 -24 11 -14 Q0 -12 4 -5 Q7 3 32 0 Q10 12 -38 4Z',sky,ink,2)
    art(c,'M-26 -3 Q-13 -19 8 -14 L-11 -6 -10 -11Z',white)
    c.restore()
  }
}

function spinCycle(c,u,t){
  const r=205*Math.sqrt(u)
  oval(c,0,0,r,r*.21,'#43ccff66',sky,5)
  oval(c,0,0,r*.78,r*.16,null,white,3)
  for(let i=0;i<12;i++){
    const x=cos(i*tau/12+t*3)*r,y=-sin(u*Math.PI)*(46+i%4*26)
    const s=5+i%4*3
    oval(c,x,y,s,s,'#89eaffb8',white)
    oval(c,x-s*.3,y-s*.4,s*.24,s*.24,white)
  }
  pose(c,57,-43-12*sin(u*Math.PI),.09*sin(u*30))
  art(c,'M-34 -39 H34 V39 H-34Z','#a8bddd',ink,4)
  art(c,'M-33 -37 H32 V-21 H-33Z M-31 -18 H0 L-31 17Z',white)
  art(c,'M-26 -29 H-8',null,ink,5)
  oval(c,21,-29,6,6,pink,ink)
  oval(c,4,-29,4,4,sky,ink)
  oval(c,0,8,27,27,white,ink,3)
  oval(c,0,8,22,22,'#224391',ink,2)
  pose(c,0,8,u*tau*2)
  art(c,'M-19 1 Q-17 -21 4 -18 L-7 -9 -1 -3 -9 4Z',pink)
  art(c,'M18 -6 Q23 17 0 19 L8 9 -7 9 -2 0Z',gold)
  art(c,'M-16 8 Q-9 20 0 16 M11 -14 Q18 -8 16 -4',null,sky,3)
  c.restore()
  c.restore()
}

function breakup(c,u,t){
  const fold=Math.min(1,u*2),x=-142*u*u
  for(let i=0;i<5;i++){
    sparkle(c,x+(1-u)*i*12,-21+sin(i*4+t*16)*34,.3+.12*i)
  }
  pose(c,x,12-20*u,-.18*u)
  art(c,'M-33 21 V-17 L0 -39 33 -17 V21Z','#a74585',ink)
  for(const sign of [-1,1]){
    pose(c,sign*(1+sin(fold*Math.PI)*11),-46+43*fold,-sign*.21*(1-fold),1.15-.6*fold)
    const half=sign===-1?'M0 -12 C-19 -36 -42 -5 0 22 L-5 6 5 -1 -3 -6Z':'M0 -12 C19 -36 42 -5 0 22 L-5 6 5 -1 -3 -6Z'
    art(c,half,pink,ink)
    oval(c,sign*12,-11,4,2,white)
    c.restore()
  }
  art(c,'M-33 -17 L0 2 33 -17 V21 H-33Z','#ffd1de',ink)
  art(c,'M-33 21 L0 -1 33 21',white,ink,2)
  if(u>.42){
    pose(c,0,-17,0)
    c.scale(1,Math.min(1,(u-.42)*6))
    art(c,'M-33 0 H33 L0 22Z',white,ink,2)
    oval(c,0,19,7,7,pink,ink)
    c.restore()
  }
  c.restore()
}

function mirror(c,u,t){
  pose(c,70,-4,.08*sin(t*14))
  oval(c,0,0,45,80,'#5b45d5a0',ink,10)
  oval(c,0,0,45,80,null,gold,6)
  oval(c,0,0,39,74,null,white,2)
  const phase=u*tau
  for(const side of [-1,1]){
    const s=side*sin(phase)
    pose(c,s*27,side*cos(phase)*34,.35*side,.95+.18*s)
    art(c,'M-25 -23 Q0 -15 25 -23 Q26 22 0 32 Q-26 22 -25 -23Z',side===1?sky:pink,ink,3)
    art(c,'M-20 -18 Q-11 -13 7 -15 Q-16 -8 -19 5Z',white)
    art(c,'M-19 -5 Q-9 -12 -4 -2 Q-10 4 -19 -5Z M19 -5 Q9 -12 4 -2 Q10 4 19 -5Z',ink)
    art(c,side===1?'M-14 5 Q0 11 14 5 Q0 35 -14 5Z':'M-14 18 Q0 -5 14 18 Q0 13 -14 18Z',ink)
    c.restore()
  }
  sparkle(c,-21,-70,.95+.4*sin(phase))
  sparkle(c,34,53,1.25-.3*sin(phase))
  c.restore()
}

function pickup(c,u,t){
  wake(c,-18,0,t,'#ff7441')
  for(let i=0;i<5;i++){
    const p=(u*3+i*.2)%1
    pose(c,-22-80*p,11+sin(i*4+t*12)*16,-p*4,1-p*.84)
    art(c,'M-8 -8 L0 -16 6 -7 17 -8 10 1 14 10 1 7 -7 13 -8 2 -17 -2Z',i%2?gold:'#ff6237',ink,2)
    c.restore()
  }
  pose(c,0,0,u*tau*1.65-.17)
  art(c,'M-38 -6 H-15 L-12 -23 H11 L23 -8 37 -5 40 8 34 13 H-38Z','#fa402f',ink,3.5)
  art(c,'M-10 -19 H-2 V-8 H-11Z M2 -19 H10 L18 -8 H2Z',sky,ink,2)
  art(c,'M-35 -1 H31 L24 4 H-35Z',gold)
  art(c,'M30 -5 H37 V1 H30Z M33 7 H43 V12 H33Z',white,ink,1.5)
  for(const x of [-23,23]){
    pose(c,x,12,t*24)
    oval(c,0,0,12,12,ink,white,1.5)
    oval(c,0,0,7,7,'#8b96ab')
    art(c,'M-5 0 H5 M0 -5 V5',null,white,2)
    c.restore()
  }
  c.restore()
}

const effects=new Map([
  ['chloe-labranche',pearls],['mike-finoia',solo],
  ['katherine-blanford',rodeo],['james-donald-forbes-mccann',sail],
  ['vinny-guadagnino',spinCycle],['krystyna-hutchinson',breakup],
  ['sienna-hubert-ross',mirror],['brendan-schaub',pickup]
])
export function guestB(c,id,u,t){
  const draw=effects.get(id)
  if(!draw)return false
  c.lineCap=c.lineJoin='round'
  draw(c,u,t)
  return true
}
