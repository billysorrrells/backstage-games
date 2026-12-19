import * as T from './vendor/three.module.min.js'

const {sin,cos,PI}=Math, TAU=PI*2
const cream=0xfff5cc,white=0xfffcf9,black=0x201927,steel=0xc4d4e0,gold=0xffba19,red=0xf52b41,teal=0x31dbe6
const mix=(a,b,u)=>a+(b-a)*u
const clamp=v=>Math.max(0,Math.min(1,v))
const ease=u=>{u=clamp(u);return u*u*(3-2*u)}

const ember=[1,.058,.004],orange=[1,.245,.015],hot=[1,.79,.36]
// Use the toe's world transform as the leading edge. Reconstruct the curved
// wake from the attack clock so a 30 Hz remote client sees the same sweep.
export function pocketRoundhouse(fx){
  const toe=new T.Vector3()
  return (p,rig,cinematic)=>{
    const d=p.dir,frame=p.frame,impact=p.impact,wind=clamp(frame/impact)
    const charge=cinematic?.seat===p.seat?cinematic.age/32:1
    const age=charge*32+frame
    if(rig.foot)rig.foot.localToWorld(toe.set(.234,-.038,0))
    else toe.set(p.x+d*(.18+.36*wind),p.y+.12+.135*wind,.14)
    const power=ease(charge*3)*(1-ease((frame-impact-3)/14))
    if(!power)return
    const sweep=ease((wind-.42)/.58)
    const heat=power*(.49+.21*charge+.3*sweep)
    // Spiral from the waist to the shoe, including when the close-up crops
    // the street. Pass the far side behind the body instead of over the face.
    const spin=age*TAU/31
    const spiral=power*(1-ease(wind*1.7))
    if(spiral)for(let j=0;j<2;j++){
      let x,y,prevZ,w=0
      for(let i=0;i<=34;i++){
        const v=i/34,a=spin+j*PI-4.4*v
        const radius=.239+.151*v
        const dx=p.x+d*(radius*cos(a)+.073)
        const dy=p.y+.174+.327*v+.063*sin(a)-.095*wind
        const width=.011*spiral*sin(PI*v)
        const z=radius*sin(a)
        if(i){
          fx.ribbon(x,y,prevZ,dx,dy,z,w*2.9,width*2.9,ember,.23*spiral)
          fx.ribbon(x,y,prevZ,dx,dy,z,w,width,orange,.86*spiral)
        }
        x=dx;y=dy;prevZ=z;w=width
      }
    }
    // Twin coils of sparks contract toward the ankle in the close-up.
    for(let i=0;i<18;i++){
      const v=(age/28+i/18)%1,sign=i%2?1:-1
      const a=(v*1.69+i*.017)*PI+sign*1.55
      const dist=(1-v)*(.31+.17*(i%3))+.04
      const x=toe.x+d*dist*cos(a),y=toe.y+dist*(1.14+.44*sin(a))
      const dot=sin(v*PI)*heat*(1-sweep)
      fx.line(x,y,x-d*.058*sin(a),y-.032,.22+.16*sin(a),.014*dot,0,i%4?orange:hot,dot)
    }
    fx.burst(toe.x,toe.y,toe.z+.087,.145+.105*sweep,orange,heat*.71)
    // A hot edge and a wider ember plume wrap around the supporting leg,
    // crossing in front of both shins before disappearing behind the hips.
    const length=.19+.53*sweep
    const extent=PI*(.44+.73*sweep+.32*ease((frame-impact)/9))
    for(let layer=-1;layer<=1;layer++){
      let x=toe.x,y=toe.y,prevZ=toe.z+.061,w=0
      for(let j=1;j<=36;j++){
        const v=j/36,a=extent*v
        const flare=sin(PI*v),trail=flare*(1-v*.67)
        const radius=length+layer*.073
        const dx=toe.x-d*(radius*(1-cos(a))+.09*flare)
        const dy=Math.max(p.y+.025,toe.y+.095*(1-cos(a))-.045*sin(a)+
          layer*.109*flare+.021*flare*sin(v*14+layer*4+age*.21))
        const z=toe.z+.061+.462*sin(a)+.026*layer
        const width=trail*heat*(layer?.011:.047)*(.54+.46*sweep)
        if(!layer)fx.ribbon(x,y,prevZ,dx,dy,z,w*2.65,width*2.65,ember,heat*.36)
        fx.ribbon(x,y,prevZ,dx,dy,z,w,width,layer?ember:orange,heat)
        if(!layer)fx.ribbon(x,y,prevZ,dx,dy,z,w*.27,width*.27,hot,heat)
        x=dx;y=dy;prevZ=z;w=width
      }
    }
    // Ground reflection follows the foot, fading as the kick lifts.
    const glow=heat*clamp(1-toe.y*1.7)
    if(glow)fx.ring(toe.x,.025,.163,.16+.11*sweep,.026,.012,ember,glow)
  }
}

export function roundhouseImpact(fx,e){
  const {x,y,dir,age}=e
  const u=clamp(age/26),flash=1-ease(u*3.1),fade=(1-u)**2
  if(!fade)return
  fx.burst(x,y,.38,.68,ember,flash)
  fx.burst(x,y,.41,.34,hot,flash)
  fx.line(x-dir*.54,y-.082,x+dir*.91,y+.124,.42,.041*flash,0,hot,flash)
  fx.ring(x,y,.39,.104+.77*u,.079+.534*u,.028*fade,orange,fade)
  // Forward skid, then a fan of kicked-up cinders with independent arcs.
  for(let i=0;i<24;i++){
    const a=PI*((i+.5)/25),speed=.72+.38*sin(i*17.83)
    const vx=dir*(cos(a)+.41)*speed,vy=sin(a)*speed
    const t=.12+u*1.54
    const sx=x+vx*t,sy=y+vy*t-.54*t*t
    const trail=.116+.21*(i%4===0)
    fx.line(sx,sy,sx+vx*trail,sy+(vy-t)*trail,.43,.026*fade,0,orange,fade)
    fx.line(sx,sy,sx+vx*trail*.71,sy+(vy-t)*trail*.71,.44,.009*fade,0,hot,fade)
  }
}

// Bake each rigid piece of a prop into one mesh. All moving parts are driven
// by the simulation's release, contact and recovery frames, including hitstop.
export function createProp(id,group,fx,model){
  function part(build,metal=.14,parent=group){
    const m=model(metal,.39)
    const box=(c,x,y,z,w,h,d,a=0,b=0)=>m.add(new T.BoxGeometry(w,h,d),c,x,y,z,a,b)
    const tube=(c,x,y,z,w,h,r=w,a=0)=>m.add(new T.CylinderGeometry(w,r,h,18),c,x,y,z,a)
    const ring=(c,x,y,z,r,w,rx=0,ry=0,rz=0)=>m.add(new T.TorusGeometry(r,w,7,32).rotateX(rx),c,x,y,z,rz,ry)
    const rod=(c,a,b,w)=>{
      const v=new T.Vector3(...a),u=new T.Vector3(...b)
      const g=new T.CylinderGeometry(w,w,v.distanceTo(u),7)
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),u.clone().sub(v).normalize()))
      m.add(g,c,...v.lerp(u,.5).toArray())
    }
    build({...m,box,tube,ring,rod})
    const mesh=m.finish()
    parent.add(mesh)
    return mesh
  }
  function place(obj,x,y,z,size,a=0,b=0,tilt=0){
    obj.position.set(x,y,z)
    obj.scale.setScalar(Math.max(size,.0001))
    obj.rotation.set(tilt,b,a,'ZXY')
  }
  function sign(parent,word,ink,w,h,z,y=0){
    const c=document.createElement('canvas')
    c.width=384;c.height=128
    const ctx=c.getContext('2d')
    ctx.font='900 108px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillStyle=ink;ctx.scale(word.length===1?3:1,1);ctx.fillText(word,word.length===1?64:192,68,359)
    const map=new T.CanvasTexture(c)
    map.colorSpace=T.SRGBColorSpace
    const decal=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
    decal.position.set(0,y,z)
    parent.add(decal)
  }
  function volley(count,build){
    const first=part(build)
    return Array.from({length:count},(_,i)=>{
      if(!i)return first
      const mesh=first.clone()
      group.add(mesh)
      return mesh
    })
  }

  if(id==='shane-gillis'){
    // Frosted stein. The head crests the rim on the toss, then the entire
    // contents spill out in a parabola and leave the opponent seeing stars.
    const beer=part(({tube,ring,oval,box})=>{
      tube(0xdf6810,0,-.025,0,.278,.68,.248)
      tube(0xffa412,0,.018,0,.282,.6,.253)
      ring(0xfbd07b,-.245,-.014,0,.222,.06)
      ring(cream,-.245,-.01,.015,.216,.023)
      for(let i=0;i<14;i++){
        const a=TAU*i/14
        box(i%3?0xffc432:cream,.264*sin(a),0,.264*cos(a),.028,.52,.034,0,a)
      }
      for(const y of [-.365,.31])ring(0xfff5b9,0,y,0,y>0?.282:.252,.036,PI/2)
      for(let i=0;i<8;i++){
        const a=TAU*i/8
        oval(cream,.213*sin(a),.34,.205*cos(a),.126,.13+.042*sin(7*i),.12)
      }
      oval(white,0,.389,.01,.246,.149,.262)
      oval(cream,.162,.225,.24,.064,.195,.051)
    })
    const spray=volley(13,({oval})=>{
      oval(0xff9811,0,0,0,.065,.112,.061)
      oval(cream,-.018,.038,.048,.025,.042,.022)
    })
    return ({x,y,scale,d,f,r,X,Y,hit,fxColor})=>{
      const tip=ease((f-.58)*2.4)
      const tumble=ease(r*1.7)
      const a=-d*(tip*1.24+tumble*2.85)+d*.31*sin(f*PI)
      place(beer,mix(x,X-d*.48,tip)-d*tumble*.68,y+sin(f*PI)*.58+.46*tip-tumble*tumble*1.94,.61,scale,a,-.2*d,.1)
      for(const [i,m] of spray.entries()){
        const v=clamp((f-.60)*1.45+r*1.76-i*.032)
        const bx=beer.position.x+sin(-a)*.4, by=beer.position.y+.18
        const sx=mix(bx,X+d*(.19+.31*sin(i*3)),v)+d*.4*sin(v*PI)
        const sy=mix(by,Y+.56,v)+.53*sin(v*PI)-v*v*(i%4)*.41
        place(m,sx,sy,.68+.15*cos(i*7),sin(PI*v)*(.85+i%3*.33),i+v*4)
      }
      if(hit)fx.ring(X,Y+.96,.48,.42,.11,.026,fxColor,scale)
    }
  }
  if(id==='bobby-kelly'){
    const stick=part(({box})=>{
      box(0xffde4a,0,0,0,1.55,.47,.51)
      box(cream,0,0,0,1.19,.476,.517)
      for(const side of [-1,1]){
        box(red,side*.532,0,.261,.037,.47,.01)
        for(let j=0;j<7;j++)box(0xd12e30,j*.156-.468,side*.189,.261,.09,.026,.01)
      }
    })
    sign(stick,'BUTTER','#992218',1,.28,.269)
    const drops=volley(13,({box})=>box(0xffec77,0,0,0,.19,.18,.18))
    return ({x,y,X,d,f,r,scale,release,ground,fxColor,posed})=>{
      const strike=ease((f-.45)/.55),kick=sin(PI*r)
      const px=mix(x,X,strike)
      const py=mix(y+.28-.37*posed+sin(PI*f)*.65,ground+.21,strike)
      place(stick,px,py+.16*kick,.73,scale,-d*(1-strike)*.42,.19*sin(f*6),-.19)
      stick.scale.y*=1-.64*release
      stick.scale.x*=1+.31*release
      drops.forEach((m,i)=>{
        const j=i-6,u=clamp(r*1.41-i%3*.08)
        place(m,X+j*(.046+.378*u),ground+.1+sin(PI*u)*(.91+.69*(1+i%3)),.67+.22*cos(i),sin(PI*u)*(i%3*.27+.79),j+u*11,u*6)
      })
      for(let j=-7;j<=7;j++)fx.line(X+j*r*.31,ground+.06,.21*j*r+X,ground+.1+(1.2+.42*cos(j*7))*kick,.51,.102*kick,0,fxColor,kick)
    }
  }
  if(id==='dave-smith'){
    const roads=volley(12,({box})=>{
      box(black,0,0,0,.64,.13,.86)
      box(0x636478,0,.07,0,.627,.026,.79)
      box(gold,0,.087,0,.38,.012,.04)
      for(const z of [-.34,.34])box(white,0,.086,z,.64,.012,.036)
    })
    const cone=part(({box,tube})=>{
      box(black,0,0,0,.48,.067,.48)
      tube(0xff611e,0,.32,0,.035,.595,.19)
      tube(white,0,.32,0,.103,.116,.132)
    })
    return ({x,y,startX,X,d,f,r,scale,ground,fxColor})=>{
      const n=Math.min(12,Math.max(2,Math.ceil(Math.abs(X-startX)/.61)))
      roads.forEach((m,i)=>{
        const v=clamp(f*n-i+1.1)
        const roll=sin(PI*v)
        const size=v*(1-ease((r-.43)*5+(n-i)/n*.93))
        const h=ground+.129+roll*.37+Math.max(0,1-(n-i)*.32)*sin(r*PI)*.87
        place(m,startX+d*(i+.5)*.61,h,.23,size,d*(1-v)*1.28,0,.46)
        if(i>=n)m.visible=false
        else m.visible=v>0
      })
      place(cone,mix(x,X,f),mix(y,ground+.24,ease(f*3))+.43*Math.abs(sin(PI*3*f))+r*1.8,.47,scale,-d*TAU*(f+r))
      fx.line(startX,ground+.14,x,ground+.14,.74,.018,.035,fxColor,scale)
    }
  }
  if(id==='steve-rannazzisi'){
    const jet=part(({box,oval})=>{
      oval(white,0,0,0,.691,.157,.145)
      oval(0x31456a,.465,.079,0,.076,.057,.115)
      box(red,-.552,.16,0,.192,.367,.04,.405)
      box(white,-.55,.19,0,.21,.071,.049,.405)
      for(const s of [-1,1]){
        box(red,-.47,.04,.202*s,.161,.045,.306,0,-.285*s)
        box(steel,-.016,-.014,.345*s,.221,.048,.797,0,-.431*s)
        oval(red,.12,-.089,.375*s,.191,.091,.091)
        oval(black,.28,-.089,.375*s,.041,.07,.075)
        for(let j=0;j<6;j++)oval(0x27476e,-.25+.11*j,.038,.142*s,.026,.029,.021)
      }
    })
    const smoke=volley(11,({oval})=>oval(0xcad9e5,0,0,0,.12,.136,.12))
    return ({x,y,d,f,r,scale,startX,startY,X,Y})=>{
      const a=sin(f*PI)*.98
      place(jet,x,y+a,.51,scale*(1-ease(r*6)),d*(.34*cos(f*PI)-.33*f),-.43*d,.48)
      smoke.forEach((m,i)=>{
        const u=clamp(f-i*.057)
        const v=clamp(r*1.75-i*.043)
        place(m,mix(startX,X,u)-d*.56+v*cos(i*2)*.73,mix(startY,Y,u)+sin(u*PI)*.98+.08*sin(i)+v*.82,.16,clamp(u*8)*(1-r)*(1.2-.068*i+v*2.5))
      })
    }
  }
  if(id==='naim-ali'){
    const pistol=part(({box,ring})=>{
      box(0x222632,0,.048,0,.208,.411,.142,-.22)
      box(0x151521,.18,.21,0,.591,.132,.153)
      box(0x87939e,.18,.287,0,.596,.055,.147)
      box(0x191d26,.398,.327,0,.04,.041,.04)
      ring(steel,.143,.123,0,.071,.01)
      for(let i=0;i<6;i++)box(0x5f6475,-.082+.024*i,.246,0,.011,.068,.16,-.16)
    },.54)
    const shell=part(({tube})=>tube(0xf8be43,0,0,0,.026,.117))
    return ({gx,gy,X,Y,d,f,r,scale,fxColor})=>{
      const shot=ease((f-.63)*3),recoil=sin(PI*clamp((f-.64+r)*1.7))
      place(pistol,gx,gy,.524,scale,d*(recoil*.28-.4*(1-shot)*clamp(.8-2*f)))
      pistol.scale.x*=d
      const x=gx+d*.466,y=gy+.242
      const flash=sin(PI*clamp((f-.65+r)*2.25))
      fx.burst(x,y,.63,.54,fxColor,flash)
      fx.line(x,y,mix(x,X,shot),mix(y,Y,shot),.67,.015,.037,[1,.77,.46],flash)
      place(shell,gx-d*(.06+.87*shot),gy+.24+.84*recoil-r*r*1.5,.458,shot*(1-r),11*(shot+r))
    }
  }
  if(id==='dan-soder'){
    const fur=0xffbc49,dark=0xc8752b
    const dog=part(({oval,tube,ring})=>{
      oval(fur,0,0,0,.57,.257,.235)
      oval(cream,.27,-.041,0,.26,.259,.19)
      tube(0x119dbc,.375,.221,0,.232,.086,.24,.12)
      ring(gold,.51,.179,.19,.062,.021)
      oval(fur,.41,.403,0,.285,.276,.249)
      oval(0xffdc87,.641,.343,0,.186,.12,.17)
      oval(black,.775,.387,0,.074,.058,.104)
      oval(white,.802,.41,.072,.016,.015,.016)
      oval(0xed575f,.664,.206,0,.067,.116,.053,.28)
      for(const s of [-1,1]){
        oval(black,.542,.455,s*.195,.038,.048,.031)
        oval(white,.561,.47,s*.212,.014,.014,.013)
        oval(dark,.285,.399,s*.215,.141,.197,.058,-.475)
      }
    })
    const legs=volley(4,({oval})=>{
      oval(fur,0,-.168,0,.085,.231,.074,.13)
      oval(cream,.079,-.36,0,.135,.061,.075)
    })
    const tail=part(({oval})=>{
      oval(fur,-.212,.039,0,.26,.085,.062,-.25)
      oval(cream,-.441,.127,0,.122,.061,.069,-.62)
    })
    return ({startX,X,d,f,r,scale,ground,t,fxColor,posed})=>{
      const stride=t*22
      const leap=sin(PI*clamp((f-.63+r)*1.39))
      const h=ground+.47+.08*Math.abs(sin(stride))+.83*leap+.84*posed
      const x=mix(startX-.86*d*(1-posed),X-.36*d,f)+d*r*1.29
      place(dog,x,h,.65,scale,d*(.063*cos(stride)+.37*leap),-.21*d)
      dog.scale.x*=d
      legs.forEach((m,i)=>{
        const side=i%2?-1:1
        place(m,x+side*d*.31*scale,h+side*.105*leap,.65+(i<2?.129:-.129),scale,d*side*(.73*cos(stride+(i<2?1.45:0))+.19+.67*leap))
        m.scale.x*=d
      })
      place(tail,x-.384*d*scale,h+.064,.69,scale,d*(-.37-.37*sin(stride*1.3)))
      tail.scale.x*=d
      for(let i=0;i<4;i++){
        const k=(t*4+i/4)%1
        fx.line(x-d*k,ground+.036,x-d*k*1.63,ground+.21*k,.53,.04,0,fxColor,scale*(1-k)*f)
      }
    }
  }
  if(id==='dru-montana'){
    const green=0x7ab92b
    const frog=part(({oval,rod})=>{
      oval(green,0,0,0,.374,.268,.272)
      oval(cream,.178,-.072,.077,.196,.196,.211)
      oval(0x97e436,.187,.195,0,.324,.213,.333)
      for(const side of [-1,1]){
        oval(green,.214,.339,.177*side,.118,.145,.122)
        oval(cream,.26,.375,.19*side,.112,.119,.12)
        oval(black,.323,.395,.247*side,.046,.073,.066)
        oval(white,.338,.421,.308*side,.019,.022,.016)
        oval(green,-.261,-.037,.193*side,.181,.221,.111,-.58)
        rod(green,[-.309,-.147,.185*side],[-.568,-.243,.22*side],.057)
        rod(green,[.137,.09,.221*side],[.307,-.219,.24*side],.045)
        for(let i=-1;i<=1;i++){
          oval(0xffac24,-.639,-.238,(.218+i*.067)*side,.103,.032,.039)
          oval(0xffac24,.363,-.214,(.252+i*.058)*side,.078,.021,.032)
        }
      }
      oval(black,.388,.149,.036,.143,.031,.219)
      oval(0xfe4861,.519,.097,.06,.149,.043,.072,-.236)
    })
    return ({x,y,d,f,r,scale})=>{
      place(frog,x,y+.815*sin(f*PI)-1.1*r,.62,1.24*scale,d*(.18+.41*cos(f*PI)),d*-.64)
      frog.scale.x*=d
      frog.scale.y*=1-.3*sin(PI*r)
    }
  }
  if(id==='tim-dillon'){
    const brick=part(({box,oval})=>{
      box(0x1a5235,0,0,0,.915,.468,.32)
      for(let i=0;i<6;i++)box(0x98ef9e,0,0,-.123+.052*i,.926,.472,.031)
      box(0x418948,0,0,.155,.856,.405,.008)
      oval(0xc0efa2,0,0,.161,.152,.192,.02)
      for(const side of [-1,1]){
        box(cream,side*.268,0,0,.094,.487,.341)
        box(0xeaab21,side*.27,0,0,.033,.493,.348)
      }
    })
    sign(brick,'$','#143a29',.238,.286,.184)
    const bills=volley(18,({box,oval})=>{
      box(0x4aab58,0,0,0,.42,.219,.017)
      box(0xb9ea8b,0,0,.009,.375,.175,.01)
      oval(0x28834f,0,0,.013,.066,.082,.013)
    })
    return ({x,y,d,f,r,scale,t,X,Y})=>{
      place(brick,x,y+.332*sin(f*PI),.56,scale*(1-ease(r*4)),d*(.12+f*TAU),-.23*d,.25)
      bills.forEach((m,i)=>{
        const k=clamp(r*1.4-i%5*.053)
        const dx=sin(i*7.198)*2.16
        place(m,X+k*dx,Y+sin(k*PI)*(.44+i%7*.278)-k*1.38,.81+.42*cos(i),sin(k*PI),i*5+t*2.71,t*8.7+i,t*5+i*11)
      })
    }
  }
  if(id==='tom-segura'){
    const wheel=volley(2,({ring,rod,oval})=>{
      ring(black,0,0,0,.342,.043)
      ring(steel,0,0,0,.301,.02)
      oval(gold,0,0,.009,.058,.058,.04)
      for(let i=0;i<10;i++)rod(steel,[0,0,0],[.30*sin(i*.628),.30*cos(i*.628),0],.007)
    })
    const frame=part(({rod,ring,box})=>{
      const back=[-.54,0,0],saddle=[-.287,.451,0],front=[.545,0,0],stem=[.32,.569,0],drive=[-.059,0,0]
      for(const [a,b] of [[back,saddle],[saddle,drive],[drive,back],[saddle,stem],[stem,drive],[front,stem]])rod(teal,a,b,.033)
      rod(steel,saddle,[-.327,.565,0],.031)
      rod(steel,stem,[.312,.747,0],.033)
      rod(black,[.312,.747,-.29],[.312,.747,.29],.043)
      box(black,-.327,.565,0,.285,.084,.122)
      ring(gold,-.059,0,.061,.115,.021)
    })
    return ({x,d,f,r,scale,ground,posed})=>{
      const a=.22*(1-f)+.19*sin(PI*f)+r*3
      const y=ground+.421+.27*sin(f*PI)+sin(r*PI)+1.18*posed
      place(frame,x,y,.57,scale,d*a)
      frame.scale.x*=d
      wheel.forEach((m,i)=>{
        const offset=(i-.5)*1.08*scale
        place(m,x+d*offset*cos(a),y+offset*sin(a),.57,scale,d*(-f*12-r*9))
      })
    }
  }
  if(id==='ari-shaffir'){
    const cap=part(({oval,tube})=>{
      tube(cream,0,-.14,0,.117,.42,.171)
      oval(cream,0,.035,0,.361,.071,.361)
      oval(red,0,.138,0,.354,.23,.354)
      for(let i=0;i<8;i++)oval(white,.291*cos(i*PI/4),.22,.291*sin(i*PI/4),.065,.061,.066)
      oval(white,0,.35,0,.091,.028,.103)
    })
    return ({x,y,f,scale,t,d,r,fxColor})=>{
      place(cap,x,y+.31*sin(f*PI),.58,scale,d*TAU*(f+r),t*9)
      for(let i=0;i<4;i++)fx.ring(x,y,.72,.49+i*.125,.49+i*.125,.023,i%2?fxColor:[.19,.62,1],scale*.88,t*8+i,3)
    }
  }
  if(id==='zac-amico'){
    const corner=volley(4,({box,tube})=>{
      tube(steel,0,.736,0,.046,1.472)
      for(let i=0;i<3;i++)box(i===0?red:i===1?white:0x368df4,0,.55+.402*i,0,.157,.19,.172)
      box(black,0,.103,0,.23,.203,.24)
    })
    const ropes=volley(4,({tube})=>{
      for(let i=0;i<3;i++)tube(i===0?red:i===1?white:0x368df4,0,.55+.401*i,0,.017,1,.017,PI/2)
    })
    return ({p,ground,f,r,scale,fxColor})=>{
      const rad=1.15+ease(f)*1.34
      const h=(1-.35*sin(PI*clamp(r*3)))*scale
      corner.forEach((m,i)=>{
        const side=i%2?1:-1
        place(m,p.x+side*rad,ground,i<2?-1.12:1.11,h)
        const stretch=i<2?rad:1.11
        place(ropes[i],p.x+(i<2?0:side*rad),ground,i<2?side*1.11:0,h,0,i<2?0:PI/2)
        ropes[i].scale.x=stretch*2
      })
      fx.ring(p.x,ground+.045,.35,rad*1.3,.32,.054,fxColor,sin(r*PI))
    }
  }
  if(id==='devan-costa'){
    const ball=part(({oval,ring})=>{
      oval(0xfd7523,0,0,0,.328,.328,.328)
      for(let i=0;i<3;i++)ring(black,0,0,0,.327,.01,0,i*PI/3)
      ring(black,0,0,0,.327,.01,PI/2)
    })
    const rim=part(({ring,rod,box})=>{
      box(cream,0,.307,-.448,1.212,.852,.088)
      box(red,0,.157,-.393,.675,.486,.026)
      box(cream,0,.157,-.374,.604,.412,.018)
      ring(red,0,0,0,.438,.032,PI/2)
      for(let i=0;i<12;i++){
        const a=TAU*i/12
        for(const side of [-1,1])rod(white,[.431*sin(a),0,.431*cos(a)],[.29*sin(a+side*.9),-.473,.29*cos(a+side*.9)],.012)
      }
    })
    return ({X,startX,d,scale,f,r,ground,fxColor})=>{
      const rise=ease(f/.61),drop=ease((f-.58)/.42)
      const h=mix(1.86,2.985,rise)-drop*2.636+1.16*Math.abs(sin(PI*r*1.3))*(1-r)
      place(ball,mix(startX,X,rise)+d*r*.45,ground+h,.61,scale,-d*(6*f+9*r),f*3)
      place(rim,X,ground+1.91,.61,scale*ease(f*4)*(1-ease(r*3)),.148*d*sin(f*PI),-.21*d,.12)
      fx.ring(X,ground+.057,.67,.445+2.07*r,.17+.199*r,.052,fxColor,Math.sqrt(sin(r*PI)))
    }
  }
  if(id==='h-foley'){
    const sofa=part(({box,oval})=>{
      box(0x823238,0,.388,0,1.946,.54,.831)
      for(let i=0;i<3;i++){
        const x=(i-1)*.611
        box(0xd46239,x,.667,-.316,.59,.974,.27)
        oval(0xef8450,x,.65,.041,.334,.141,.421)
        oval(0x962f20,x,.878,-.159,.043,.041,.04)
      }
      for(const s of [-1,1]){
        box(0x962f20,s*.879,.38,0,.309,.7,.931)
        oval(0xf09860,s*.879,.729,0,.198,.121,.53)
        for(const z of [-.29,.29])box(black,s*.832,.071,z,.123,.16,.102)
      }
    })
    const pillow=volley(3,({box,oval})=>{
      box(0x1f8f8e,0,0,0,.431,.438,.158)
      oval(teal,0,0,.073,.241,.241,.079)
      box(cream,0,0,.149,.173,.173,.025,PI/4)
    })
    const lamp=part(({tube,oval})=>{
      tube(gold,0,.589,0,.023,1.176)
      oval(0x573d28,0,.033,0,.267,.044,.267)
      tube(cream,0,1.183,0,.212,.421,.336)
      tube(gold,0,.982,0,.351,.052)
    })
    return ({X,d,f,r,scale,ground,posed,startX})=>{
      const drop=f*f,fall=ground+mix(3.22*(1-drop),1.32,posed),kick=.31*Math.abs(sin(PI*r*2))*(1-r)
      const x=mix(X,startX,posed)
      const size=scale*(1-.37*posed)
      place(sofa,x,fall+kick,.47,size,d*.32*(1-drop),-.34*d,.12)
      place(lamp,x-1.23*d*size,fall+kick,.43,size,d*(-.434*(1-drop)+r*1.515))
      pillow.forEach((m,i)=>place(m,x+d*(i-1)*(.535*size+r*2.44),fall+.944*size*(1-r)+sin(r*PI)*(1.82-.203*i),.783,size,d*(r*7+i)))
    }
  }
  if(id==='alex-scarlato'){
    function casket({add,box},lid){
      const path=new T.Shape()
      path.moveTo(-.28,-.75)
      for(const [x,y] of [[-.434,.369],[-.262,.728],[.262,.728],[.434,.369],[.28,-.75]])path.lineTo(x,y)
      path.closePath()
      const shape=new T.ExtrudeGeometry(path,{depth:lid?.063:.214,bevelSize:.023,bevelThickness:.024,bevelSegments:2})
      add(shape,lid?0x8b4b3c:0x431b24,0,0,0)
      if(lid){
        box(gold,0,.126,.104,.084,.794,.035)
        box(gold,0,.297,.105,.461,.083,.037)
      }else{
        add(new T.ShapeGeometry(path).scale(.88,.91,1),0xca253c,0,0,.244)
        for(const side of [-1,1])box(gold,side*.411,0,.09,.066,.257,.084,-side*.14)
      }
    }
    const body=part(m=>casket(m,false)),lid=part(m=>casket(m,true))
    return ({p,scale,d,t,r,hit,X,Y})=>{
      const angle=d*.131*cos(t*11)
      const h=p.y+1.504
      const kick=hit?1-ease(r*1.6):0
      const x=p.x+d*.857
      place(body,x,h,.385,scale,angle,-.12*d)
      place(lid,mix(x,X,kick),mix(h,Y,kick)+.339*sin(PI*kick),.672,scale,angle-kick*d*PI*2.28,-.12*d)
      if(hit)fx.burst(x,h,.703,1.28,[1,.032,.122],kick)
    }
  }
  if(id==='annie-lederman'){
    const letter=part(({box})=>{
      box(cream,0,0,0,.881,1.067,.024)
      for(let i=0;i<5;i++)box(black,-.057*(i%2),.334-.136*i,.025,.746-i%2*.115,.023,.015)
      box(red,0,0,.044,1.005,.272,.018)
    })
    sign(letter,'EVICTED','#fffdf1',.947,.254,.061)
    const scraps=volley(12,({box})=>box(cream,0,0,0,.183,.142,.03))
    return ({x,y,d,scale,f,r,X,Y})=>{
      place(letter,x,y,.617,scale*(1-ease(r*5)),d*(f-.5)*.48)
      scraps.forEach((m,i)=>{
        const u=clamp(r*1.38)
        place(m,X+cos(i*7)*u*1.493,Y+sin(i*7)*u*1.76-.827*u*u,.71,scale*sin(PI*u),u*9+i,u*11+i)
      })
    }
  }
  if(id==='mark-normand'||id==='bert-kreischer'||id==='mike-harrington'||id==='brendan-sagalow'){
    const invoice=id==='brendan-sagalow',badge=id==='mark-normand',ticket=id==='bert-kreischer'
    const color=invoice?0x5ce299:badge?red:ticket?gold:0xe1254a
    const pass=part(({box,oval})=>{
      box(black,0,0,0,1.218,.664,.071)
      box(color,0,0,.019,1.16,.611,.053)
      box(cream,0,-.07,.038,1.08,.409,.026)
      if(ticket)for(let s of [-1,1])oval(black,s*.571,0,.067,.083,.071,.01)
      if(!invoice&&!badge&&!ticket){
        box(0x5b332c,0,.31,-.14,.892,.277,.41)
        oval(0x964424,0,.67,-.13,.182,.345,.192)
      }
    })
    sign(pass,badge?'HELLO, MY NAME IS':ticket?'ONE WAY':invoice?'BIKE REPAIR':'PERFORMANCE REVIEW',
      badge||!invoice&&!ticket?'#ffffff':'#291117',1.08,.151,.054,.207)
    sign(pass,badge?'???':ticket?'EXPRESS':invoice?'DUE   $$$':'REJECTED','#30141b',.914,.359,.055,-.072)
    return ({p,x,y,f,r,d,scale,hit,fxColor})=>{
      const gain=invoice&&hit?ease(r*1.39):0
      const swing=badge||ticket?sin(PI*f):0
      const cx=mix(x,p.x,gain),cy=mix(y+swing*.42,p.y+1.6,gain)+.376*sin(PI*f)
      place(pass,cx,cy,.71,scale,d*(.132*cos(8*f)+.431*sin(r*PI)),-d*.22*sin(PI*f))
      if(badge||ticket)for(let i=0;i<6;i++){
        const h=p.y+.61+.299*i
        fx.line(p.x,h,p.x-d*(1.61+.35*sin(i*7)),h,.25,.026,0,fxColor,swing)
      }
    }
  }
  if(id==='jim-norton'){
    const camera=part(({box,ring,oval})=>{
      box(black,0,0,0,.971,.575,.317)
      box(steel,0,.221,0,.98,.117,.33)
      box(0x273342,0,.299,0,.296,.162,.246)
      box(0x12222e,-.33,.361,0,.286,.161,.099)
      box(white,-.33,.361,.047,.222,.127,.032)
      ring(steel,0,0,.18,.225,.059)
      ring(black,0,0,.234,.177,.057)
      oval(0x3a729e,0,0,.245,.14,.14,.052)
      oval(teal,-.034,.027,.296,.044,.044,.017)
      oval(red,.371,.22,.165,.043,.043,.024)
    },.43)
    return ({x,y,d,f,r,scale,X,Y})=>{
      place(camera,x,y+.147,.61,scale,.24*d*cos(PI*f),d*.234)
      const flash=clamp((f-.88)*12)*(1-ease(r*4))
      fx.burst(X,Y,.904,2.34,[.74,.827,1],flash)
      fx.line(x-2,y,x+2,y,.73,.001,.043,[.32,.71,1],flash*.41)
    }
  }
  if(id==='mike-cannon'){
    const crow=part(({oval,add})=>{
      oval(0x1b1c32,0,0,0,.39,.19,.167)
      oval(0x171726,.258,.174,0,.162,.167,.164)
      for(let i=0;i<3;i++)oval(black,-.38,i*.066-.067,0,.241,.061,.045,.163-.16*i)
      for(const side of [-1,1])oval(gold,.33,.22,side*.129,.029,.029,.022)
      add(new T.ConeGeometry(.082,.253,7),0x635864,.488,.134,0,-1.636)
    })
    const wings=volley(2,({oval})=>{
      for(let i=0;i<6;i++)oval(i%2?0x323046:0x201e33,.047-.064*i,.194+.057*i,0,.097,.313,.046,.154+i*.121)
    })
    return ({x,y,d,f,r,t,scale})=>{
      const h=y+.735*sin(PI*f)-r*.44
      place(crow,x,h,.534,scale,d*(.073+.406*cos(PI*f)),d*-.154)
      crow.scale.x*=d
      wings.forEach((m,i)=>{
        place(m,x,h,.534+(i?1:-1)*.118,scale,-d*.13,0,(i?1:-1)*(1.09+.831*sin(t*23)))
        m.scale.x*=d
      })
    }
  }
  if(id==='kerryn-feehan'||id==='nina-kharoufeh'){
    const claw=id==='kerryn-feehan'
    const fist=part(({oval,box})=>{
      if(claw){
        oval(0xf6c694,0,-.059,0,.392,.331,.218)
        oval(0xa6544c,0,-.066,.19,.231,.172,.046)
        for(let i=0;i<4;i++){
          const a=i*.491-.74,x=.474*sin(a),y=.47*cos(a)
          oval(0xf7cea5,x,y,.021,.121,.173,.124,-a)
          oval(0xae5a53,x,y,.141,.077,.094,.023,-a)
        }
      }else{
        oval(0xc20d3a,0,.116,0,.396,.365,.271)
        oval(0xe92d43,.01,.256,0,.389,.257,.266)
        oval(0x91112f,.219,-.019,.14,.155,.284,.179,-.752)
        box(black,0,-.302,0,.556,.206,.369)
        box(white,0,-.32,.183,.336,.114,.012)
      }
    })
    return ({p,d,X,Y,scale,wind,r,hit})=>{
      const punch=hit?1-ease(r*1.56):0
      const x=mix(p.x+d*.886,X,punch)
      place(fist,x,mix(p.y+1.675+.199*cos(wind*TAU),Y,punch),.638,scale*(1+.37*punch),-d*(.18+.54*punch),-.41*d)
      fist.scale.x*=d
      if(claw&&hit)for(let i=0;i<3;i++){
        const offset=(i-1)*.158
        fx.line(X+d*(offset-.44),Y+.83,X+d*(offset+.54),Y-.436,.92,.036,.003,[1,.53,.398],scale)
      }
    }
  }
  if(id==='kevin-ryan'||id==='sam-tripoli'){
    const hat=id==='sam-tripoli'
    const foil=part(({tube,box,ring})=>{
      if(hat){
        tube(steel,0,.128,0,.016,.975,.51)
        tube(white,0,-.298,0,.49,.144,.586)
        ring(steel,0,-.381,0,.564,.019,PI/2)
      }else{
        tube(steel,0,0,0,.564,.132,.672)
        for(const r of [.22,.343,.53,.631])ring(0xe7f3ff,0,.077,0,r,.019,PI/2)
        box(black,0,.146,0,.336,.065,.083)
        for(let s of [-1,1])box(black,s*.142,.102,0,.066,.076,.079)
      }
    },.57)
    return ({p,d,X,Y,scale,t,r,hit})=>{
      const h=hit?1-ease(r*1.43):0
      place(foil,mix(p.x+(hat?0:.912*d),X,h),mix(p.y+(hat?2.88:1.44),Y,h),.673,scale,.15*sin(9*t),-.4*d,hat?.127:1.547+r*TAU)
      for(let i=0;i<4;i++){
        const a=TAU*i/4+t*4
        fx.burst(foil.position.x+.498*cos(a),foil.position.y+.491*sin(a),.883,.26,[.65,.861,1],scale*.54)
      }
    }
  }
  if(id==='jace-avery'){
    const pencil=part(({tube})=>{
      tube(0xffa315,0,0,0,.113,1.055)
      tube(0xfff2c3,0,.621,0,.028,.216,.115)
      tube(black,0,.752,0,.002,.082,.032)
      tube(steel,0,-.499,0,.124,.161)
      tube(0xef4584,0,-.64,0,.106,.187)
    })
    return ({x,y,f,r,scale,d,p,fxColor})=>{
      const spin=ease(f*2.9)
      place(pencil,x,y+.34*sin(PI*f),.694,scale,d*(-.24-1.067*spin+r*4),0,f*TAU)
      for(let i=0;i<7;i++){
        const u=i/8
        fx.line(x-.667*d-.096*i,y-.181+.027*cos(u*13),x-.758*d-.1*i,y-.182+.061*sin(u*26),.53,.021,.023,fxColor,scale*spin)
      }
    }
  }
  if(id==='brendan-schaub'){
    const truck=part(({box,oval,ring})=>{
      box(0xc42132,0,0,0,1.511,.31,.568)
      box(0xe93834,.026,.241,0,.72,.295,.538)
      box(0x297ea5,.038,.233,0,.68,.218,.549)
      box(0xd42522,.083,.236,0,.056,.241,.571)
      box(white,0,.052,0,1.43,.042,.578)
      box(steel,.712,-.07,0,.167,.081,.614)
      box(cream,.754,.094,0,.064,.09,.447)
      for(const side of [-1,1])for(const x of [-.447,.447]){
        ring(black,x,-.16,.28*side,.161,.061)
        oval(steel,x,-.16,.287*side,.12,.12,.062)
      }
    })
    return ({x,y,d,f,r,scale,ground})=>{
      place(truck,x,mix(y,ground+.499,ease(f*1.3))+.782*sin(f*PI)+.79*sin(r*PI),.578,scale,-d*TAU*(f+r),-.34*d,.26)
      truck.scale.x*=d
    }
  }
  if(id==='tj-miller'){
    const balls=[red,0x33bbe8,0xfcb123].map(color=>part(({oval,ring})=>{
      oval(color,0,0,0,.225,.225,.225)
      ring(white,0,0,0,.217,.021,PI/2)
      ring(white,0,0,0,.217,.021,0,PI/2)
    }))
    return ({f,r,t,p,ground,scale,wind,d})=>{
      const fall=ease((f-.51)/.49)
      balls.forEach((ball,i)=>{
        const angle=TAU*i/3+wind*TAU+t*1.6
        const x=p.x+d*mix(.974+.596*cos(angle),(i-1)*(1.351+1.15*r),fall)
        const y=mix(p.y+1.894+.625*sin(angle),ground+.222,fall)+Math.abs(sin(r*TAU))*(1-r)*(1.674+.557*i)
        place(ball,x,y,.614,scale,t*7+i,t*11,.31)
      })
    }
  }
  if(id==='vinny-guadagnino'){
    const washer=part(({box,ring,oval})=>{
      box(steel,0,0,0,1.089,1.274,.873)
      box(white,0,.515,.436,1.09,.247,.041)
      box(black,-.247,.523,.46,.434,.096,.019)
      for(const s of [-1,1])oval(s<0?red:teal,.309+s*.086,.524,.458,.065,.065,.03)
      ring(0x222a59,0,-.088,.447,.391,.072)
      ring(white,0,-.088,.48,.383,.031)
      oval(0x2679c9,0,-.088,.448,.332,.332,.027)
    })
    const drum=part(({oval})=>{
      for(let i=0;i<3;i++){
        const a=i*TAU/3
        oval([gold,red,teal][i],.162*cos(a),.162*sin(a),0,.088,.163,.038,a)
      }
    })
    return ({p,d,X,f,r,t,ground,scale,fxColor})=>{
      const x=mix(p.x+.994*d,X,f)+.093*sin(t*33)
      const y=ground+.645+1.24*(1-f)+.21*Math.abs(sin(r*PI*4))
      place(washer,x,y,.579,scale,.084*sin(t*30))
      place(drum,x,y-.088,1.097,scale,t*21)
      for(let i=0;i<9;i++){
        const u=(i/9+t*1.61)%1
        fx.ring(x+.937*cos(i*4)*u,y+1.535*u,1.17,.096,.096,.022,[.13,.58,1],scale*(1-u))
      }
    }
  }
  return null
}
