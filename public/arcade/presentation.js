import {drawFighterPreview,loadPortrait,paintFighter,paintEffect,fighterLook,powerUp,speedLines} from '../arena.js'
import {drawStage,stageImage} from '../stages.js'
import {tracks} from '../tracks.js'
import {arcadeTrack} from './soundtrack.js'
import {createMotor} from './kart/motor.js'
import {createEffects} from '../sfx.js'
import {Session,CPU} from './session.js'
import {catalog} from './catalog.js'

const faces=new Map()
const loading=new Map()
const sheets=new Map()
export function preloadPoses(roster){
  return Promise.all(roster.map(f=>{
    if(!sheets.has(f.id)){
      const image=new Image()
      image.src='/poses/'+f.id+'.webp'
      sheets.set(f.id,image)
    }
    return sheets.get(f.id).decode().catch(()=>{})
  }))
}
function ensureFace(f){
  if(!loading.has(f.id))loading.set(f.id,loadPortrait(f).then(image=>faces.set(f.id,{image,f})))
  return loading.get(f.id)
}
export async function preload(roster,stages=['cellar','stand','creek','store','mothership']){
  const decoded=await Promise.allSettled([...roster.map(ensureFace),...stages.map(id=>stageImage(id).decode())])
  await Promise.all([document.fonts.load('20px Anton'),document.fonts.load('700 20px Barlow')])
  return decoded.every(row=>row.status==='fulfilled')
}
function head(ctx,id,x,y,h,dir=1){
  const sprite=faces.get(id)
  if(!sprite)return
  const {image}=sprite
  const w=h*image.width/image.height
  ctx.save()
  ctx.translate(x,y);ctx.scale(dir<0?-1:1,1)
  ctx.drawImage(image,-w/2,-h/2,w,h)
  ctx.restore()
}
function body(ctx,id,x,y,h,dir=1,action='idle',progress=0,time=0){
  const sheet=sheets.get(id)
  if(sheet?.complete&&sheet.naturalWidth){
    const animation=action==='run'||action==='walk'?4+Math.floor(time*11)%4:
      ({attack:2,win:3,hit:8,jump:9,kick:10,block:11})[action]??Math.floor(time*2)%2
    const d=sheet.width/4
    ctx.save()
    ctx.translate(x,y);ctx.scale((dir<0?-1:1)*h/2.55,h/2.55)
    // The pose exporter frames 3.93 world units around (.185, 1.52).
    ctx.drawImage(sheet,animation%4*d,Math.floor(animation/4)*d,d,d,-1.78,-3.485,3.93,3.93)
    ctx.restore()
    return
  }
  const sprite=faces.get(id)
  if(!sprite)return
  ctx.save();ctx.translate(x,y);ctx.scale(h/205*(dir<0?-1:1),h/205)
  drawFighterPreview(ctx,sprite.f,action,progress,time)
  ctx.restore()
}
export function graphics(canvas,roster){
  const ctx=canvas.getContext('2d')
  ctx.setTransform(canvas.width/1280,0,0,canvas.height/720,0,0)
  ctx.lineJoin=ctx.lineCap='round'
  return {ctx,roster,head,body,time:0,paintFighter,paintEffect,fighterLook,powerUp,speedLines,drawStage}
}
export function draw(g,run,dt){
  g.ctx.save()
  try{
    g.time=run.ticks/60
    if(motor&&run.game.id==='kart'&&g.me!=null)motor.update(run.state.players[g.me])
    run.game.draw(g,run.state,dt)
  }finally{g.ctx.restore()}
}
export function previewFighters(game,roster,index){
  return Array.from({length:game.maxPlayers},(_,i)=>roster[(index*7+i*5)%roster.length])
}
export function still(game,roster,index,course){
  const canvas=document.createElement('canvas')
  const featured=!game.mini||game.id==='snowball'
  canvas.width=featured?1024:480
  canvas.height=canvas.width*9/16
  const seats=previewFighters(game,roster,index).map(f=>({
    character:f.id,skill:.62,isBot:true
  }))
  const run=new Session(catalog,roster,{id:game.id,seed:index+112,seats,course})
  run.intro=0
  const input=seats.map(()=>CPU)
  for(let i=0;i<(featured?92:41)&&!run.done;i++)run.advance(input)
  draw(graphics(canvas,roster),run,0)
  return canvas
}
let ac,effects,motor,enabled=false
const bed=new Audio()
let currentTrack
// Use the measured audio boundaries so encoder padding and quiet tails don't
// create a long pause on a 30-second loop.
bed.onloadedmetadata=()=>{if(currentTrack)bed.currentTime=currentTrack.start}
bed.ontimeupdate=()=>{
  if(bed.loop && currentTrack && !bed.paused && bed.currentTime>=currentTrack.end)
    bed.currentTime=currentTrack.start
}
export function audioToggle(run){
  ac??=new AudioContext()
  effects??=createEffects(ac)
  ac.resume()
  enabled=!enabled
  music(run)
  if(enabled)tone(512,.13)
  return enabled
}
export function music(run){
  const id=enabled && arcadeTrack(run)
  if(id==='arcade-kart')motor??=createMotor(ac)
  else if(motor){motor.stop();motor=null}
  const track=id && tracks.find(t=>t.id===id)
  if(!track){bed.pause();return}
  bed.loop=!run.done
  bed.volume=run.done ? .4 : .23
  if(currentTrack!==track){
    currentTrack=track
    bed.src=track.file
  }
  bed.play().catch(()=>{})
}
function tone(freq,duration,slide=1,kind='sine',vol=.1){
  if(!enabled||!ac||!Number.isFinite(freq)||freq<=0)return
  const t=ac.currentTime,osc=ac.createOscillator(),v=ac.createGain()
  osc.type=kind
  osc.frequency.setValueAtTime(freq,t)
  osc.frequency.exponentialRampToValueAtTime(freq*slide,t+duration)
  v.gain.setValueAtTime(.0001,t)
  v.gain.exponentialRampToValueAtTime(vol,t+.007)
  v.gain.exponentialRampToValueAtTime(.0001,t+duration)
  osc.connect(v).connect(ac.destination);osc.start(t);osc.stop(t+duration+.01)
}
export function playEvents(events){
  for(const e of events.slice(0,6)){
    if(e.type==='special'&&enabled&&faces.has(e.comic))effects.preview(faces.get(e.comic).f)
    else if(e.type==='bump')tone(126,.12,.24,'triangle',.18)
    else if(e.frequency)tone(e.frequency,.36,1,'triangle',.22)
    else if(/slam|hit|punch|splat|jab|crash|boom|throw/i.test(e.type))tone(189,.23,.17,'triangle',.29)
    else if(/note|pin|goal|score|bell|win|pickup|finish|ko|coin|bonus/i.test(e.type))tone(890,.34,1.4)
    else if(/jump|dash|boost|roll|bounce|escape/i.test(e.type))tone(233,.16,2,'triangle')
  }
}
