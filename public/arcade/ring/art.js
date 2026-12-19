export const ink='#110e20', white='#fff6dd', gold='#ffcf32', red='#f43758', cyan='#46d8ff'
export const colors=[red,cyan,gold,'#69ed9c']
export const pi=Math.PI, unit=x=>Math.max(0,Math.min(1,x))
export const project=(x,z)=>[640+x*(1+z*.00057),479+z*.86]
export function rect(c,x,y,w,h,color){
  c.fillStyle=color;c.fillRect(x,y,w,h)
}
export function oval(c,x,y,w,h,fill,stroke,width=2){
  c.beginPath();c.ellipse(x,y,w,h,0,0,pi*2);c.fillStyle=fill;c.fill()
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
export function shape(c,pts,fill,stroke,width=2){
  c.beginPath();c.moveTo(pts[0],pts[1])
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
  if(fill){c.closePath();c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
export function line(c,pts,color,width=2){shape(c,pts,null,color,width)}
export function text(c,str,x,y,size,max,color=white,outline=0,align='center'){
  c.font=size+'px Anton, Impact, sans-serif'
  c.textAlign=align;c.textBaseline='middle'
  if(outline){c.strokeStyle=ink;c.lineWidth=outline;c.strokeText(str,x,y,max)}
  c.fillStyle=color;c.fillText(str,x,y,max)
}
export function star(c,x,y,r,color){
  const p=[]
  for(let i=0;i<10;i++){
    const a=i*pi/5-pi/2,d=i%2===0?r:r*.45
    p.push(x+d*Math.cos(a),y+d*Math.sin(a))
  }
  shape(c,p,color)
}
export function grad(c,y,height,...colors){
  const g=c.createLinearGradient(0,y,0,y+height)
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
export function glow(c,x,y,r,col){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,col);g.addColorStop(1,'transparent')
  rect(c,x-r,y-r,r*2,r*2,g)
}
