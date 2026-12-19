// Shared, presentation-only cut-ins for Combat and Heckler Havoc. Observe
// each cast on the game's own clock. No second animation loop or asset fetch.
import {CAST_FRAMES,RELEASE_FRAME} from './powers.js'

const history=new WeakMap()
const clamp=v=>Math.max(0,Math.min(1,v))
const ink='#0a0b1b', cream='#fff9e4', gold='#ffcb35'
const duration=1.16

function polygon(c,color,points){
  c.beginPath()
  c.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  c.closePath()
  c.fillStyle=color
  c.fill()
}

function prop(c,f,u,t,paint){
  // Reuse the move illustration with an isolated local origin. Slams are
  // drawn from ground level, while counters are anchored to the forearm.
  const [x,y,z]={
    'joe-rogan':[-3,41,.61],
    'big-jay-oakerson':[0,0,1.8],
    'dan-soder':[0,1,.69],
    'luis-j-gomez':[22,0,.89],
    'colum-tyrrell':[22,0,.89],
    'bobby-kelly':[-26,23,.61],
    'tim-butterly':[-27,23,.54]
  }[f.id]||{
    slam:[0,38,.5],counter:[-18,0,.61],dash:[-54,10,.86],drain:[19,6,.97]
  }[f.kind]||[12,3,1.17]
  c.save()
  c.translate(x,y)
  c.scale(z,z)
  paint(c,{kind:f.kind,x:0,y:0,dir:1,progress:.12+.31*u,showcase:true},f,t)
  c.restore()
}

function panel(c,shot,w,h,paint,still){
  const {f,age,move}=shot, color=f.color, compact=w<500
  const enter=still?1:1-(1-clamp(age/.13))**3
  const out=clamp((age-duration+.18)/.18)
  const release=still?0:Math.max(0,1-Math.abs(age-RELEASE_FRAME/60)/.16)**2
  const u=still?.49:clamp(age/duration)
  const left=compact?76:w>700?191:130
  const right=compact?17:w>700?183:124
  const room=w-left-right-(compact?0:14)
  c.save()
  c.globalAlpha=(.42+.58*enter)*(1-out)
  const cut=compact?12:26
  polygon(c,ink,[cut,-5,w,-5,w-cut,h+6,0,h+6])
  polygon(c,color,[cut,-3,w-2,-3,w-cut,h+3,1,h+3])
  c.clip()
  const gradient=c.createLinearGradient(0,0,w,0)
  gradient.addColorStop(0,color)
  gradient.addColorStop(.26,ink)
  gradient.addColorStop(.73,ink)
  gradient.addColorStop(1,color)
  c.fillStyle=gradient
  c.fillRect(0,1,w,h-2)
  for(let i=0;i<14;i++){
    const y=i*73%h,x=((i*439+u*w*.55)%(w*1.4))-w*.2
    polygon(c,i%3?'#fff7dd1c':color+'52',[x,y,x+w*.21,y-4,x+w*.16,y])
  }
  polygon(c,color,[0,0,left*1.02,0,left*.76,h,0,h])
  polygon(c,'#fffce63b',[left*.38,0,left*.91,0,left*.66,h,0,h])
  polygon(c,cream,[left,0,left*1.028,0,left*.765,h,left*.748,h])
  if(f.portrait){
    const ratio=f.portrait.naturalWidth/f.portrait.naturalHeight
    const height=Math.min(h*(compact?1.04:1.26),left*.93/ratio)*(1+.07*release+.052*u)
    const width=height*ratio
    const x=left*.49-width/2-(1-enter)*left*.4
    const y=(h-height)*.48
    c.save()
    c.globalAlpha*=.24
    c.drawImage(f.portrait,x-9,y+3,width,height)
    c.restore()
    c.drawImage(f.portrait,x,y,width,height)
  }
  if(!compact){
    c.save()
    c.beginPath()
    c.rect(w-right,1,right,h-2)
    c.clip()
    c.translate(w-right*.55+(1-enter)*60,h*.5)
    const scale=(right/163)*(1+release*.16)
    c.scale(scale,scale)
    prop(c,f,u,still?.2:age,paint)
    c.restore()
  }
  c.save()
  c.translate(left-(1-enter)*18,h*.5)
  c.transform(1,0,-.14,1,0,0)
  c.textAlign='left'
  c.textBaseline='middle'
  c.fillStyle=color
  c.fillRect(0,-h*.385,31,21)
  c.font='17px Anton, Impact, sans-serif'
  c.fillStyle=ink
  c.fillText('P'+(f.seat+1),6,-h*.385+11,23)
  c.font=(compact?17:20)+'px Anton, Impact, sans-serif'
  c.fillStyle=cream
  c.fillText(f.name.toUpperCase(),41,-h*.385+11,room-42)
  const title=move.toUpperCase()
  c.font=(compact?32:w>700?58:45)+'px Anton, Impact, sans-serif'
  c.fillStyle='#95233a'
  c.fillText(title,0,h*.17+4,room)
  const type=c.createLinearGradient(0,-h*.08,0,h*.42)
  type.addColorStop(0,cream)
  type.addColorStop(.55,gold)
  type.addColorStop(1,'#ff8b21')
  c.fillStyle=type
  c.fillText(title,0,h*.17,room)
  c.restore()
  if(!still){
    const x=w*(age*2.4-.16)
    if(x<w+80)polygon(c,'#ffffff22',[x,0,x+49,0,x-15,h,x-63,h])
  }
  c.restore()
}

export function specialTitles(c,key,t,casts,paint,still,top){
  const previous=history.get(c)
  const same=previous&&previous.key===key&&t>=previous.t&&t-previous.t<duration
  if(!casts.length&&!same){
    if(previous)history.delete(c)
    return false
  }
  const live=same?previous.live:new Map()
  for(const {f,move,progress} of casts){
    const previous=live.get(f.seat)
    const start=!previous||progress<previous.progress?t-progress*CAST_FRAMES/60:previous.start
    live.set(f.seat,{f,move,start,progress})
  }
  for(const [seat,shot] of live){
    shot.age=t-shot.start
    if(shot.age>=duration)live.delete(seat)
  }
  if(!live.size){
    history.delete(c)
    return false
  }
  history.set(c,{key,t,live})
  const lane=1200/live.size
  const width=live.size===1?856:lane-6
  const height=live.size===1?112:live.size===2?99:82
  let i=0
  for(const shot of live.values()){
    c.save()
    c.translate(40+lane*(i+.5)-width/2,top)
    i++
    panel(c,shot,width,height,paint,still)
    c.restore()
  }
  return true
}
