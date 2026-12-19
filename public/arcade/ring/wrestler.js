import {costume} from '../../costumes.js'
import {ink,white,gold,colors,oval,shape,line,star,unit,project,pi,grad} from './art.js'

function link(c,a,b,r1,r2,color,edge=ink) {
  const x=b[0]-a[0],y=b[1]-a[1],d=Math.hypot(x,y)
  c.save()
  c.translate(...a);c.rotate(Math.atan2(y,x))
  c.beginPath()
  c.arc(0,0,r1,pi/2,pi*1.5)
  c.arc(d,0,r2,-pi/2,pi/2)
  c.closePath()
  c.fillStyle=color;c.fill()
  c.fillStyle=grad(c,-r1,2*r1,'#9eeeff99','#fff3d829','#1914381a','#0c031c94')
  c.fill()
  c.strokeStyle=edge;c.lineWidth=2.8;c.stroke()
  shape(c,[0,r1*.62,d*.55,r2*.2,d,r2*.48,d,r2*.93,0,r1*.94],'#0d052545')
  shape(c,[0,-r1*.5,d*.21,-r1*.89,d*.89,-r2*.71,d*.4,-r1*.56],'#fff1db5c')
  c.restore()
}

function arm(c,f,p,shoulder,elbow,hand){
  const b=Math.sqrt(f.build), accent=colors[p.index]
  const sleeved=['jacket','leather','hood','track'].includes(f.top)
  const fabric=f.detail==='varsity'?white:f.shirt
  link(c,shoulder,elbow,12*b,10*b,sleeved?fabric:f.skin)
  link(c,elbow,hand,11*b,8*b,sleeved?fabric:f.skin)
  oval(c,...elbow,10*b,10*b,'#272138',ink,1.6)
  const dx=hand[0]-elbow[0],dy=hand[1]-elbow[1]
  c.save();c.translate(...hand);c.rotate(Math.atan2(dy,dx))
  if(f.detail!=='bare'){
    shape(c,[-18,-9,-5,-10,-4,9,-16,10],white,ink)
    line(c,[-14,-8,-12,8],accent,3)
  }
  shape(c,[-6,-7,1,-10,9,-9,13,-5,13,5,7,9,-4,8],
    f.detail==='gloves'?ink:grad(c,-10,18,white,f.skin,f.skin,f.shadow),ink,2.5)
  for(let n=-1;n<=1;n++)line(c,[12,4*n,7,4*n+.4],f.shadow,1.3)
  oval(c,3,6,6,3.3,f.skin,f.shadow,1.4)
  c.restore()
}

function leg(c,f,p,hip,knee,foot){
  const color=colors[p.index], b=Math.sqrt(f.build)
  link(c,hip,knee,15*b,12*b,f.pants)
  link(c,knee,foot,11*b,9*b,'#28213b')
  oval(c,...knee,12*b,12*b,color,ink,2)
  line(c,[knee[0]-8,knee[1]-5,knee[0]+1,knee[1]-8,knee[0]+7,knee[1]-5],white,2)
  c.save();c.translate(...foot)
  if(p.character==='luis-j-gomez'){
    c.translate(0,-10)
    line(c,[-9,8,20,8,25,13],white,4)
    for(const x of [-6,17]){
      oval(c,x,13,6,6,gold,ink,2)
      oval(c,x,13,2.6,2.6,ink)
    }
  }
  shape(c,[-11,-13,8,-15,15,-7,23,-4,24,7,-12,8],f.pants,ink,3)
  shape(c,[-10,2,20,1,22,5,-9,6],white)
  line(c,[-7,-8,6,-10,8,-6,-3,-3],color,2)
  c.restore()
}

export function wrestle(g,s,p){
  const c=g.ctx,a=p.action,u=p.elapsed,op=s.players[p.other]
  const f=costume(p.character),color=colors[p.index]
  const [X,Y]=project(p.x,p.z),scale=(1+p.z*.00055)*f.height
  const run=(a==='ready'&&(p.vx||p.vz))||a==='rush'||a==='ropes'
  const lock=a==='clutch'||a==='grabbed'
  const tired=a==='stun',strike=a==='strike'
  const walk=run?(p.character==='luis-j-gomez'?.47*Math.sin(s.t*7):Math.sin(s.t*19)):0
  const jab=strike?unit(u*10)*unit((.345-u)*6):0
  const lift=a==='toss'?Math.sin(pi*unit(u/.72)):0
  const tossing=a==='toss'
  const tumble=a==='thrown'
  const rotation=tumble?unit(op.elapsed/.72):0
  const flat=a==='down'?(p.landed?1:unit(u*5)):a==='pinned'?1:a==='stand'?unit(1-u*3):0
  const sweep=flat||rotation
  const pin=a==='pin'
  const touch=a==='pinned'&&u-p.lastTap<.12
  const hop=tumble?Math.sin(pi*rotation):0
  const h=unit(tumble?rotation*2:0)
  const turn=op?.style===1?.76:.42
  const tilt=pin?.98:flat?-pi/2*flat:tumble?-pi*rotation*.5-h*(1-rotation)*pi*turn:0
  c.save();c.translate(X,Y)
  if(run||tumble){
    const d=tumble?Math.sign(p.start-p.end)||-p.face:-p.face
    const trailY=tumble?-78-hop*169:-83
    for(let i=0;i<6;i++){
      const y=trailY-54+18*i,l=50+(i*19+s.t*196)%63
      shape(c,[d*14,y,d*l,y+2,d*18,y+6],i%2?color+'c4':'#fff5d98c')
    }
  }
  c.scale(scale*p.face,scale)
  c.translate(0,-88)
  if(sweep||touch){
    const arc=hop*(op?.style===2?191:op?.style===1?171:153)
    c.translate(0,49*sweep-arc-(touch?14:0))
    c.rotate(tilt)
  }
  if(pin){c.translate(4,25);c.rotate(tilt)}
  c.translate(0,88)
  const crouch=lock?16:tossing?29-lift*50:a==='recover'?unit(1-u*3.4)*27:0
  const hy=-75+crouch*.6+(run?-Math.abs(walk)*6:Math.sin(s.t*6+p.index)*1.8)
  const x=lock?10:tired?-17:tossing?14-lift*22:run?9:jab*14
  const y=hy-33+crouch*.38
  const hooks=touch?18:tumble?15:0
  const rear=[-32-walk*34,-10-Math.max(walk*25,0)-hooks]
  const fore=[34+walk*34,-10+Math.min(walk*22,0)-hooks]
  leg(c,f,p,[-13,hy],[-23-walk*20,hy+27],rear)
  leg(c,f,p,[12,hy],[29+walk*15,hy+24-hooks],fore)
  const reach=lock||tossing?52-lift*46:a==='rush'?97:run?48-walk*19:52+jab*57
  const up=tossing?-32-lift*34:lock?-10:tired?7:run?walk*16-8:-22+jab*23
  arm(c,f,p,[x+13,y-7],[x+34+jab*22,y+11+up*.55],[x+reach,y+up])
  c.save();c.translate(x,y);c.scale(f.build,1)
  shape(c,[-21,-15,-4,-24,20,-18,26,-7,19,22,22,36,0,45,-23,36,-18,14,-24,-4],f.shirt,ink,3)
  const light=c.createLinearGradient(-23,0,23,0)
  light.addColorStop(0,'#7eeaffc7');light.addColorStop(.18,'#16091b74')
  light.addColorStop(.65,'#ffefdf31');light.addColorStop(1,'#ff7d5475')
  c.fillStyle=light;c.fill()
  shape(c,[-16,-14,4,-23,14,-17,4,3],f.skin,ink,2)
  if(f.detail==='floral'||f.detail==='dots'){
    for(let i=0;i<11;i++)star(c,(i*13%33)-16,i*7%30-10,3.2,f.accent)
  }else if(f.detail==='sport'||f.detail==='skankfest'){
    c.textAlign='center';c.textBaseline='middle';c.font='19px Anton'
    c.fillStyle=f.accent;c.fillText(f.detail==='skankfest'?'FEST':p.character==='shane-gillis'?'87':'★',3,10,31)
  }else{
    shape(c,[-21,-2,-17,-14,-9,-15,0,6,12,-16,19,-14,21,-7,16,-8,0,18,-14,-5],f.accent)
    line(c,[-13,-11,0,12,14,-9],color,3)
  }
  shape(c,[-20,3,-8,18,18,10,17,17,6,26,-15,28],'#140e2a64')
  shape(c,[-20,23,20,21,21,30,-22,32],ink)
  oval(c,3,26,11,8,p.hype>=100?gold:color,ink)
  star(c,3,26,6,white)
  c.restore()
  arm(c,f,p,[x-17*f.build,y-8],[x-9+(tossing?lift*8:0),y+20-lift*33],
    lock?[x+32,y+8]:tossing?[x+20-lift*48,y-8-lift*39]:tumble||flat?[x-41,y+19]:[x+4-jab*29+walk*13,y-14+walk*18])
  c.translate(x+6,y-44)
  c.rotate((tired?-.34:lock?.18:run?.13:jab*.22)+Math.sin(s.t*5+p.index)*.025)
  g.head(c,p.character,0,-2,64+Math.min(8,(f.build-.86)*16))
  c.restore()
}
