// Sample a closed Catmull-Rom path at metre intervals. The road, map and
// steering model all use the same signed bends. Quantize before simulation.
function course(name,points,night){
  const raw=[]
  let length=0
  for(let i=0;i<points.length;i++){
    const [a,b,c,d]=[-1,0,1,2].map(k=>points[(i+k+points.length)%points.length])
    for(let j=0;j<128;j++){
      const t=j/128
      const [x,y]=[0,1].map(k=>b[k]+.5*t*(c[k]-a[k]+t*(2*a[k]-5*b[k]+4*c[k]-d[k]+t*(3*(b[k]-c[k])+d[k]-a[k]))))
      const prev=raw.at(-1)
      if(prev)length+=Math.sqrt((x-prev.x)**2+(y-prev.y)**2)
      raw.push({x,y,length})
    }
  }
  length+=Math.sqrt((raw[0].x-raw.at(-1).x)**2+(raw[0].y-raw.at(-1).y)**2)
  raw.push({...raw[0],length})
  const size=Math.round(length/24)*24, path=[]
  for(let i=0,j=0;i<size;i++){
    const at=length*i/size
    while(raw[j+1].length<at)j++
    const a=raw[j],b=raw[j+1],t=(at-a.length)/(b.length-a.length)
    path.push({x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y)})
  }
  for(let i=0;i<size;i++){
    const a=path[(i+size-5)%size],p=path[i],b=path[(i+5)%size]
    p.yaw=Math.atan2(b.y-a.y,b.x-a.x)
    const bend=((p.x-a.x)*(b.y-p.y)-(p.y-a.y)*(b.x-p.x))/125
    p.bend=Math.round(Math.max(-.033,Math.min(.033,bend))*1e5)/1e5
  }
  const marks=[]
  for(let i=0;i<(night?7:6);i++){
    const z=Math.floor(size*i/(night?7:6))+48
    marks.push({z,type:'ticket',x:0},{z:z+64,type:'pad',x:((i+(night?1:0))%3-1)*3.8})
  }
  const xs=path.map(p=>p.x),ys=path.map(p=>p.y)
  const scale=Math.min(174/(Math.max(...xs)-Math.min(...xs)),105/(Math.max(...ys)-Math.min(...ys)))
  const cx=(Math.max(...xs)+Math.min(...xs))/2,cy=(Math.max(...ys)+Math.min(...ys))/2
  for(const p of path){p.mx=(p.x-cx)*scale;p.my=(p.y-cy)*scale}
  return {name,night,size,path,marks}
}

export const courses={
  sunset:course('Sunset Strip',[[0,0],[140,0],[217,45],[190,125],[114,136],[32,92],[-48,125],[-118,215],[-197,192],[-217,96],[-145,12]],false),
  neon:course('Neon Narrows',[[0,0],[92,0],[158,60],[240,10],[307,43],[305,117],[218,151],[255,235],[199,289],[118,268],[108,175],[40,126],[-61,177],[-123,115],[-97,25]],true)
}
export const here=(track,z)=>track.path[(Math.floor(z)%track.size+track.size)%track.size]
export const laps=3
export const lanes=[-4,0,4]
export const colors=['#ff3d5c','#41baff','#ffbd26','#4feca3']
