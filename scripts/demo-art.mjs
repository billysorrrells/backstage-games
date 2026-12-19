// Optional rebuild for the small, original arcade practice kit.
// Requires Playwright Chromium and ffmpeg. Regular play needs neither.
import { chromium } from 'playwright-core'
import { mkdirSync,writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
mkdirSync('samples',{recursive:true})
const browser=await chromium.launch({headless:true})
try{
  const page=await browser.newPage()
  const art=await page.evaluate(()=>{
    const result={}
    const canvas=document.createElement('canvas'),c=canvas.getContext('2d')
    const inks=['#ff4057','#ffd053','#59ead1','#30a1ff','#b274ff','#ff7835','#77da47','#f45ce0']
    function start(w,h){canvas.width=w;canvas.height=h}
    function save(name){result[name]=canvas.toDataURL('image/webp',.90).split(',')[1]}
    function box(x,y,w,h,r,color){
      c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill()
    }
    const ink='#111028',snow='#fff9d6'
    function bot(i){
      const color=inks[i]
      box(103,9,10,42,5,ink)
      box(94,1,28,28,14,ink)
      box(100,7,16,16,10,color)
      box(6,110,218,77,20,ink)
      box(10,120,206,51,15,color)
      box(26,36,193,204,52,ink)
      box(34,44,177,184,46,color)
      box(59,52,127,11,6,'#ffffff75')
      box(53,79,167,104,33,ink)
      box(63,87,151,74,25,'#262444')
      for(const x of [93,165]){
        c.save();c.translate(x,123);c.rotate((x>130?-1:1)*(.15+i%4*.07))
        box(-13,-14,38,27,8,snow)
        box(4,-13,12,25,5,color);c.restore()
      }
      for(let n=0;n<4;n++)box(100+n*18,191,9,23,5,ink)
      box(11,127,9,34,3,snow)
    }
    function fighter(i){
      const color=inks[i]
      box(42,220,212,246,64,ink)
      box(58,232,178,186,52,color)
      box(69,244,156,176,46,'#26213b')
      c.save();c.translate(47,8);c.scale(.87,.87);bot(i);c.restore()
      for(const x of [5,202]){
        box(x,176,92,102,26,ink)
        box(x+7,184,78,81,21,color)
        for(let n=0;n<3;n++)box(x+18+n*21,191,15,34,7,'#ffffff65')
        box(x+10,270,73,25,5,ink)
      }
    }
    for(let i=0;i<inks.length;i++){
      start(230,244);bot(i);save('head-'+i)
      start(300,350);fighter(i);save('card-'+i)
    }
    start(1200,500)
    const sky=c.createLinearGradient(0,0,0,500)
    sky.addColorStop(0,'#110c30');sky.addColorStop(.70,'#753a98');sky.addColorStop(1,'#141426')
    c.fillStyle=sky;c.fillRect(0,0,1200,500)
    for(let i=0;i<24;i++){
      const y=35+(i*157)%172
      box(50*i,y,46,350,3,ink)
      for(let j=0;j<6;j++)for(let k=0;k<3;k++)if((j*7+i+k)%3)box(50*i+7+11*k,y+12+j*21,5,9,1,'#feaf8877')
    }
    box(0,356,1200,150,0,'#15182c')
    for(let j=0;j<2;j++){
      const color=j?'#ff4162':'#18dbff'
      box(20+j*585,329,575,6,3,color)
      for(let k=0;k<12;k++)box(0,353+k*k,1200,1,0,color+'33')
      for(let k=0;k<10;k++){
        c.beginPath();c.moveTo(600,350);c.lineTo(600+(j?1:-1)*k*180,500)
        c.lineWidth=2;c.strokeStyle=color+'38';c.stroke()
      }
    }
    box(367,67,466,98,20,ink);box(377,74,446,4,2,inks[2]);box(377,155,446,4,2,inks[0])
    c.fillStyle=snow;c.textAlign='center';c.font='italic 900 58px sans-serif';c.fillText('BACKSTAGE',600,136)
    save('stage')
    start(600,350);fighter(3);c.translate(600,0);c.scale(-1,1);fighter(0);save('versus')
    return result
  })
  for(const [key,base64] of Object.entries(art))writeFileSync('samples/'+key+'.webp',Buffer.from(base64,'base64'))
}finally{await browser.close()}
// Synthesized notes stand in for the songs and spoken introductions.
for(const [file,seconds] of [['chime',.34],['loop',20]]){
  const wave='aevalsrc=0.16*exp(-6*mod(t\\,0.5))*sin(2*PI*t*(220+55*mod(floor(2*t)\\,4))):s=24000:d='+seconds
  execFileSync('ffmpeg',['-loglevel','error','-y','-f','lavfi','-i',wave,'-b:a','48k','samples/'+file+'.mp3'])
}
