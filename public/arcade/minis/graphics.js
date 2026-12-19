// Shared arcade renderer. The art is supplied by the host's live roster.
// A call's lookup is scoped to its own match, even with interleaved rooms.
import { TEAMS, T, COLS, TILE } from './config.js';
import { stageImage } from '../../stages.js';
const tables = new WeakMap(), byState = new WeakMap(), views = new WeakMap();
const powers = { dash:'soccer', blast:'golf', counter:'cookies', stun:'timeout', slam:'chord', drain:'haze' };
const powerLabels = {
  soccer:'BANK SHOT', golf:'LOB', timeout:'TIME OUT', haze:'SLOW CLOUD', stink:'STINK',
  chord:'SOUND WAVE', laser:'BEAM', cookies:'BAIT', mustard:'SLIP'
};
const cameos = { 'joe-derosa':'stink', 'ben-avery':'laser', 'crack-amico':'chord', 'tim-dillon':'mustard' };
let current;
export const character = id => current.get(id);
function table(roster) {
  if (!tables.has(roster)) tables.set(roster, new Map(roster.map(f => [f.id,{
    id:f.id, size:1, name:f.name.length<=11 ? f.name : f.name.split(' ')[0]+' '+f.name.split(' ').at(-1)[0]+'.',
    special:cameos[f.id] ?? powers[f.move?.kind] ?? 'golf'
  }])));
  return tables.get(roster);
}
function scoped(t, fn) {
  const before=current; current=t;
  try { return fn(); } finally { current=before; }
}
export function withGraphics(game) {
  return {
    ...game,
    create(options) {
      const roster=table(options.roster);
      const state=scoped(roster,()=>game.create(options));
      byState.set(state,roster);
      return state;
    },
    bot(s,i,dt) {
      return {mx:0,my:0,a:false,b:false,c:false,aHeld:false,bHeld:false,cHeld:false,
        ...scoped(byState.get(s),()=>game.bot(s,i,dt))};
    },
    step(s,inputs,dt) {return scoped(byState.get(s),()=>game.step(s,inputs,dt));},
    draw(g,s,dt) {
      g.ctx.save();
      try {scoped(byState.get(s),()=>game.draw(view(g,game.id),s,dt));}
      finally {g.ctx.restore();}
    },
    onEvents(g,events) {
      if (g?.ctx && game.onEvents) scoped(table(g.roster),()=>game.onEvents(view(g,game.id),events));
    }
  };
}

export function circle(ctx,x,y,r,fill) {
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
}
export function oval(ctx,x,y,rx,ry,fill) {
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
}
const ink='#100c21', gold='#ffcf39', white='#fff7e7';
export const backdrops = {
  boxing:'mothership', stack:'store', fruitcake:'stand', monster:'creek', redlight:'stand',
  cookies:'cellar', lasers:'mothership', rock:'cellar', tug:'creek', snowball:'stand', hotdogs:'store'
};
function box(c,x,y,w,h,r,fill,stroke,lw=2) {
  c.beginPath(); c.roundRect(x,y,w,h,Math.min(r,6));
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke();}
}
function text(ctx,str,x,y,o={}) {
  const size=o.size||17;
  ctx.font=size+'px Anton, Impact, sans-serif';
  ctx.textAlign=o.align||'center';ctx.textBaseline=o.baseline||'middle';
  if(o.stroke){ctx.lineJoin='round'; ctx.lineWidth=o.strokeWidth||4; ctx.strokeStyle=o.stroke;ctx.strokeText(str,x,y);}
  ctx.fillStyle=o.color||ink; ctx.fillText(str,x,y);
}
export function clock(g,seconds,x=640,y=39) {
  const t=Math.max(0,Math.ceil(seconds));
  g.box(x-54,y-24,108,48,8,t<=10?'#c51a38':ink,gold,3);
  g.text(Math.floor(t/60)+':'+String(t%60).padStart(2,'0'),x,y,{size:27,color:white});
}
export function portrait(ctx,x,y,id,team,r=38) {
  circle(ctx,x,y,r+3,team.light);
  circle(ctx,x,y,r,team.dark);
  views.get(ctx).g.head(ctx,id,x,y,r*1.96);
}
const poses={throw:'attack',cheer:'win',hit:'hit',walk1:'run',walk2:'run'};
function view(g,id) {
  const c=g.ctx;
  let cache=views.get(c);
  if(!cache||cache.id!==id){cache={id,fx:[]};views.set(c,cache);}
  cache.g=g;
  const fx=cache.fx;
  function body(x,y,id,team,o={}) {
    c.save(); c.translate(x,y-(o.bob||0));c.rotate(o.tilt||0);
    const height=84*(o.scale??1);
    g.body(c,id,0,0,height,o.flip?-1:1,poses[o.pose]||'idle',o.pose==='throw'?.35:.55,g.time||0);
    c.restore();
  }
  function snowPerson(x,y,id,team,o={}) {
    const col=TEAMS[team];
    c.save();c.translate(x,y);c.rotate(o.tilt||0);c.scale(o.scale||1,o.scale||1);
    circle(c,0,-25,28,col.dark);circle(c,0,-26,26,'#dbfaff');
    circle(c,0,-59,26,white);g.head(c,id,0,-60,46);
    box(c,-23,-41,46,9,5,col.color,col.dark);
    circle(c,0,-21,3,ink);circle(c,0,-13,3,ink);c.restore();
  }
  function puff(x,y,count,o={}) {
    for(let i=0;i<Math.min(24,count);i++) {
      const a=i*2.4,speed=(o.speed||130)*(.5+(i%7)/13);
      fx.push({x,y,dx:speed*Math.cos(a),dy:speed*Math.sin(a)-(o.lift||0),grav:o.grav??135,
        color:o.colors?.[i%o.colors.length]||gold,r:o.size||4,t:0,life:o.life||.45});
    }
  }
  function ring(x,y,r,color,o={}) {fx.push({x,y,r,color,t:0,life:o.life||.45,ring:o});}
  function callout(x,y,str,team,o={}) {fx.push({x,y,str,team,t:0,life:o.life||.9,o});}
  function effects(dt) {
    if(fx.length>360)fx.splice(0,fx.length-360);
    c.save();
    for(let i=fx.length-1;i>=0;i--) {
      const f=fx[i],t=f.t+=dt||0,u=t/f.life;
      if(u>=1){fx.splice(i,1);continue;}
      c.globalAlpha=Math.min(1,(1-u)*3);
      if(f.str)text(c,f.str,f.x,f.y-u*(f.o.rise||36),{size:f.o.size||23,color:f.o.color||white,stroke:f.team?.dark||ink,strokeWidth:5});
      else if(f.ring){c.beginPath();c.arc(f.x,f.y,(f.ring.from||0)*(1-u)+f.r*u,0,Math.PI*2);c.strokeStyle=f.color;c.lineWidth=f.ring.width||4;c.stroke();}
      else circle(c,f.x+t*f.dx,f.y+t*f.dy+t*t*f.grav/2,f.r*(1-u),f.color);
    }
    c.restore();
  }
  function background(name,fallback) {
    c.fillStyle=fallback;c.fillRect(0,0,1280,720);
    const art=backdrops[id] && stageImage(backdrops[id]);
    if(!art?.complete || !art.naturalWidth)return false;
    c.drawImage(art,0,0,1280,720);
    const fade=c.createLinearGradient(0,0,0,720);
    fade.addColorStop(0,'#0c09168d');
    fade.addColorStop(.28,'#0c09165c');
    fade.addColorStop(.74,id==='monster'?'#0c0916cc':'#0c091699');
    fade.addColorStop(1,'#0c0916e6');
    c.fillStyle=fade;c.fillRect(0,0,1280,720);
    return true;
  }
  return {...g,w:1280,h:720,teams:TEAMS,box:(...a)=>box(c,...a),text:(...a)=>text(c,...a),
    character:body,snowPerson,puff,ring,callout,effects,background,image:()=>null,
    renderer:{handleEvents(events) {
      for(const e of events)if(/hit|throw|freeze|break|special|splat|build/i.test(e.type)&&Number.isFinite(e.x)) {
        puff(e.x,e.y,11,{colors:[white,'#7fd3ff',gold]});
        if(e.type==='freeze')callout(e.x,e.y-50,'FROZEN!',null);
      }
    }}};
}

export function drawSnowball(g,s,dt) {
  const c=g.ctx;
  g.background('snowball',ink);
  box(c,0,0,1280,70,0,'#0b0916ed');
  const sky=c.createLinearGradient(0,70,0,710);
  sky.addColorStop(0,'#e8faffe6');sky.addColorStop(1,'#89b4ddf4');
  box(c,76,76,1128,608,6,sky,'#74dcff',4);
  c.fillStyle='#506bad19';
  for(let i=0;i<820;i++)c.fillRect(80+(i*331)%1118,80+(i*159)%598,3,2);
  g.text('SNOWBALL FIGHT',640,383,{color:'#27398126',size:78});
  clock(g,s.timeLeft,640,35);
  for(const z of s.zones){
    circle(c,z.x,z.y,z.r,({haze:'#614d8255',stink:'#56b42670',cookies:'#ff961f70',mustard:'#ffca2090'})[z.type]);
    g.text(z.type.toUpperCase(),z.x,z.y,{size:16,color:white,stroke:ink});
  }
  for(const p of s.presents) {
    box(c,p.x-13,p.y-13,26,26,5,gold,ink);
    g.text('+',p.x,p.y,{size:22});
  }
  for(const f of s.forts)if(f.alive){
    const col=TEAMS[f.team];box(c,f.x-19,f.y-30,38,48,6,col.dark,ink);
    g.text('P'+(f.team+1),f.x,f.y-9,{size:18,color:white});
    box(c,f.x-16,f.y+9,32*f.hp/f.maxHp,5,1,col.color);
  }
  s.grid.forEach((b,i)=>{
    if(!b)return;
    const x=i%COLS*TILE,y=Math.floor(i/COLS)*TILE,col=TEAMS[b.team];
    box(c,x,y+2,40,38,4,'#6d8dbe','#304874');
    box(c,x+1,y-5,38,37,4,col?.light||'#e8faff','#51679f');
    box(c,x+3,y-3,34,6,3,white);
    for(let n=0;n<b.hp;n++)circle(c,x+20+6*(n-(b.hp-1)/2),y+19,2.3,col?.dark||ink);
  });
  s.players.forEach((p,i)=>{
    const col=TEAMS[p.team],x=[16,300,700,984][s.players.length===2?i*3:i];
    g.head(c,p.comic.id,x+24,34,53);
    g.text('P'+(i+1)+'  '+p.name,x+55,21,{align:'left',size:21,color:col.color});
    g.text(p.out?'OUT':powerLabels[p.comic.special]+(p.sp>=T.specialCd?'  READY!':''),x+55,44,{align:'left',size:15,color:white});
    box(c,x+55,57,150*p.sp/T.specialCd,5,2,gold);
    for(let j=0;j<p.lives;j++)circle(c,x+235+15*j,24,6,col.color);
    if(p.out)return;
    oval(c,p.x,p.y,23,10,col.color);
    for(let k=0;k<4;k++)circle(c,p.x+p.fx*(26+10*k),p.y+p.fy*(26+10*k),4-k*.5,col.dark);
    if(p.frozen>0)g.snowPerson(p.x,p.y+7,p.comic.id,p.team,{scale:.71});
    else g.character(p.x,p.y+9,p.comic.id,p.team,{scale:.82,flip:p.fx<0,pose:p.throwPose>0?'throw':p.moving?'walk1':'idle'});
    const status=p.frozen>0?'FROZEN':p.timeout>0?'OUT':p.dance>0?'DANCE':p.sick>0?'SICK':'P'+(i+1);
    g.text(status,p.x,p.y-71,{size:14,color:white,stroke:col.dark});
    for(let k=0;k<3;k++)circle(c,p.x-9+9*k,p.y+13,3.6,k<p.hits?'#ff1634':white);
  });
  for (const b of s.balls) {
    circle(c,b.x,b.y,b.kind==='giant'?17:9,TEAMS[b.team].dark);
    circle(c,b.x,b.y,b.kind==='giant'?15:7,b.kind==='snow'?white:gold);
  }
  for(const b of s.beams){c.beginPath();c.moveTo(b.x0,b.y0);c.lineTo(b.x1,b.y1);c.lineWidth=6;c.strokeStyle=TEAMS[b.team].color;c.stroke();}
  g.effects(dt);
}
