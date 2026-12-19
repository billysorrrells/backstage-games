// Lemonparty specials. All motion is derived from elapsed time and attack
// progress, so the same drawings work in the game and the move viewer.
const ink = '#130d22', ivory = '#fff8df', neon = '#4bff92'
const pi = Math.PI, tau = 2*pi
const paths = new Map()

function curve(c, d, fill, stroke, width=2.5) {
  if (!paths.has(d)) paths.set(d, new Path2D(d))
  const path=paths.get(d)
  if (fill) { c.fillStyle=fill; c.fill(path) }
  if (stroke) { c.lineWidth=width; c.strokeStyle=stroke; c.stroke(path) }
}
function line(c, color, width, x, y, ...points) {
  c.beginPath()
  c.moveTo(x,y)
  for (let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1])
  c.strokeStyle=color
  c.lineWidth=width
  c.stroke()
}
function oval(c,x,y,rx,ry,fill,stroke,width=2) {
  c.beginPath()
  c.ellipse(x,y,rx,ry,0,0,tau)
  if (fill) { c.fillStyle=fill; c.fill() }
  if (stroke) { c.lineWidth=width; c.strokeStyle=stroke; c.stroke() }
}

export function drawCodeCounter(c,u,t) {
  c.save()
  c.lineJoin=c.lineCap='round'
  // Keep the face clear. Each column lights up in sequence, then drops
  // through the shield at a slightly different speed.
  c.font='bold 13px monospace'
  c.textAlign='center'
  c.textBaseline='middle'
  const glyphs='01<>7/%#01'
  for (let i=0;i<8;i++) {
    const x=(i<4?-1:1)*(51+15*(i%4))
    const head=(i*73+u*(260+13*i))%285
    for (let j=0;j<8;j++) {
      const y=head-104-13*j
      if (y<-104 || y>95) continue
      c.fillStyle='#001e16c0'
      c.fillRect(x-6,y-6,12,13)
      c.fillStyle=j===0?'#f6fff1':j<3?neon:j<5?'#00dc74':'#00ad6799'
      c.fillText(glyphs[(i*7+j+Math.floor(t*8))%glyphs.length],x,y)
    }
  }
  // A time dial around the guard hand slows sharply at mid-cast.
  c.translate(62,-8)
  const dial=(2*u-1)**3
  oval(c,0,0,44,44,'#0332278a',neon,2)
  for (let i=0;i<3;i++) {
    const a=(u*1.5+i/3)%1
    oval(c,0,0,32+a*52,32+a*52,null,'#5aff9980',3*(1-a)+.5)
  }
  c.save()
  c.rotate(dial*.18)
  for (let i=0;i<12;i++) {
    c.rotate(pi/6)
    line(c,i%3?'#86ffad':'#fff',i%3?1.5:3,0,-41,0,i%3?-36:-32)
  }
  c.restore()
  c.save()
  c.rotate(dial*4)
  line(c,ivory,4,0,-26,0,0,18,7)
  oval(c,0,0,5,5,neon,ink)
  c.restore()
  for (let i=0;i<5;i++) {
    c.save()
    c.translate(64+i%3*12-dial*39,i*35-68+dial*i)
    c.rotate(i*1.7+dial)
    curve(c,'M-7 0 L1 -5 L10 0 L1 5 Z',neon,'#063e30',1.5)
    c.restore()
  }
  c.restore()
}

export function drawPencil(c,u,t) {
  c.save()
  c.lineCap=c.lineJoin='round'
  c.translate(0,Math.sin(t*19)*4)
  for (let i=0;i<3;i++) {
    const w=14*Math.sin(u*28+i)
    line(c,i===1?ivory:ink,3,-111+w,14*i-14,-76,12*i-12,-58,10*i-10)
  }
  c.rotate(-.14+.09*Math.sin(29*u))
  curve(c,'M-48 -10 H16 L42 0 L16 10 H-48 Q-56 9 -56 0 Q-56 -9 -48 -10 Z','#ffbe21',ink,3)
  curve(c,'M-40 4 H15 V9 H-40 Z','#e9771a')
  line(c,'#fff2a1',3,-31,-5,11,-5)
  curve(c,'M-46 -9 H-36 V9 H-46 Q-55 9 -55 0 Q-55 -9 -46 -9 Z','#ff5985',ink,2)
  curve(c,'M-42 -10 H-32 V10 H-42 Z','#97c3cd',ink,2)
  line(c,ivory,2,-39,-5,-35,-5)
  curve(c,'M15 -10 Q10 -5 16 0 Q10 5 15 10 L42 0 Z','#ffebbd',ink,2)
  curve(c,'M29 -5 L42 0 L29 5 Z',ink)
  for(let i=0;i<3;i++) {
    const p=(u*6+i/3)%1
    oval(c,36-72*p,Math.sin(i*3+t*14)*23*p,3*(1-p),4*(1-p),ink)
  }
  c.restore()
}

export function drawSketch(c,color,u,t) {
  c.save()
  c.lineJoin=c.lineCap='round'
  // Expose the next sheet and change the pose on twos, like a flipbook.
  const frame=Math.floor(u*12), phase=frame*pi/3
  const wave=Math.sin(phase), bounce=Math.abs(wave)
  c.translate(0,-90)
  c.rotate(.05*wave)
  for(let i=2;i>=0;i--){
    c.save()
    c.rotate(-i*.035)
    c.translate(-i*2,i*2)
    curve(c,'M-61 -83 H61 V62 L41 83 H-61 Z',i?'#c2bcd4':'#fff9de',ink,2.5)
    c.restore()
  }
  for (let i=-5;i<=5;i++) line(c,'#91bcd563',1,-59,i*12,57,i*12)
  line(c,'#fa818878',1.5,-45,-81,-45,81)
  for (let i=-3;i<=3;i++) {
    oval(c,i*15,-73,3,3,ink)
    line(c,ink,3,i*15,-73,i*15-2,-87,i*15-5,-87)
  }
  curve(c,'M41 83 L37 59 L61 62 Z','#dccfb4',ink,2)
  // Swing opposite arms and legs, bracing one foot on the page.
  const hip=25-6*bounce, shoulder=hip-32
  for (const s of [-1,1]){
    const footY=64-17*Math.max(0,s*wave)
    const footX=s*18+wave*13
    line(c,ink,5,0,hip,s*19-7*wave,hip+16,footX,footY,footX+s*10,footY)
    const handY=shoulder-13+wave*19*s
    line(c,ink,5,s*6,shoulder,s*27,shoulder+7-wave*8*s,s*42,handY)
    oval(c,s*42,handY,6,6,ivory,ink,3)
    line(c,ink,2,s*49,handY-2,s*54,handY-4)
  }
  c.translate(0,-6*bounce)
  curve(c,'M-9 -11 H9 L14 25 H-14 Z',color,ink,3)
  c.translate(0,6*bounce)
  c.translate(wave*6,shoulder-23)
  c.rotate(-.17*wave)
  oval(c,0,0,23,22,ivory,ink,4)
  curve(c,'M-21 -8 L-27 -17 L-15 -15 L-15 -25 L-4 -19 L4 -30 L10 -20 L21 -25 L16 -16',ink,ink)
  for (const x of [-9,9]) {
    line(c,ink,3,x-4,-6,x+4,2)
    line(c,ink,3,x-4,2,x+4,-6)
  }
  oval(c,1,11,7,4+2*bounce,ink)
  c.restore()
}

export function drawBall(c,u,t) {
  c.save()
  c.lineCap='round'
  oval(c,0,0,22,22,'#ff832e',ink,3)
  curve(c,'M-19 8 Q1 18 17 -12 Q26 5 11 17 Q-9 28 -19 8 Z','#d64916')
  c.rotate(u*5+.3*Math.sin(t*8))
  curve(c,'M-22 0 Q-1 -7 22 0 M0 -22 Q-8 0 0 22 M-14 -16 Q-27 0 -14 16 M13 -17 Q-5 -2 13 17',null,ink,2.4)
  c.restore()
  c.save()
  curve(c,'M-17 -9 Q-12 -17 -4 -17',null,'#ffe494',3)
  c.restore()
}

export function drawDunk(c,u,t,r) {
  c.save()
  c.lineCap=c.lineJoin='round'
  // Hoop-shaped ground shockwave, scattering fragments, then a high bounce.
  oval(c,0,0,r,r*.19,null,ink,7)
  oval(c,0,0,r,r*.19,null,'#ff731d',4)
  oval(c,0,0,r*.89,r*.16,null,ivory,2)
  for(let i=0;i<10;i++) {
    const side=i%2?1:-1
    const height=4*u*(1-u)*(38+(i*19)%83)
    c.save()
    c.translate(side*(23+r*(.35+i*.075)),5-height)
    c.rotate(i*5+u*side*8)
    curve(c,'M-8 5 L-5 -8 L9 -3 L4 6 Z',i%3?'#826572':'#ffba3d',ink,2)
    line(c,ivory,1,-5,-6,5,-3)
    c.restore()
  }
  c.translate(76+u*66,0)
  const lift=4*u*(1-u)*96
  oval(c,0,1,22-lift*.1,4,'#110923a6')
  if (u<.38) {
    const flash=1-u/.38
    for (let i=0;i<7;i++) {
      c.save()
      c.rotate(-1.42+i*.47)
      const size=flash*(i%2?1:1.4)
      c.scale(size,size)
      curve(c,'M-9 -6 L0 -60 L8 -6 Z','#ffe74d',ivory,2)
      c.restore()
    }
  }
  const squash=Math.max(0,1-u*10)
  c.translate(0,-21-lift+7*squash)
  c.scale(1+.24*squash,1-.28*squash)
  drawBall(c,u,t)
  c.restore()
}
