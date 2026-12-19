// Local effect coordinates. Only constant SVG path strings go into this cache.
const {PI,sin,cos,sqrt}=Math, tau=2*PI
const ink='#170e28', cream='#fff8dc', ice='#6ffaff', gold='#ffd23e', pink='#ff376d'
const paths=new Map()
function art(c,d,fill,edge,width=3){
  if(!paths.has(d))paths.set(d,new Path2D(d))
  const p=paths.get(d)
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke(p)}
}
function oval(c,x,y,w,h,fill,edge,width=2){
  c.beginPath()
  c.ellipse(x,y,w,h,0,0,tau)
  if(fill){c.fillStyle=fill;c.fill()}
  if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke()}
}
function pose(c,x,y,a=0,s=1){
  c.save()
  c.translate(x,y)
  c.rotate(a)
  c.scale(s,s)
}
function flash(c,x,y,r){
  pose(c,x,y,.16,r)
  art(c,'M0 -1 L.21 -.19 1 0 .2 .19 0 1 -.2 .19 -1 0 -.21 -.19Z','#fff',ice,.08)
  c.restore()
}
function trails(c,t,color){
  for(let i=-2;i<=2;i++){
    pose(c,-4,i*10,.035*i)
    c.scale(1+.21*sin(t*30+i*7),1)
    art(c,'M0 -4 L-96 0 0 4Z',i%2?cream:color)
    c.restore()
  }
}

// Metallic counters bloom in front of the guarding forearm.
function guard(c,u,t,foil){
  const color=foil?ice:gold
  const pulse=1+.055*sin(t*28)
  pose(c,76-11*cos(PI*u),0,.1*sin(u*tau),(.74+.26*Math.min(1,u*6))*pulse)
  oval(c,0,0,46,80,color+'26',color,3)
  for(const side of [-1,1]){
    pose(c,0,0,side*.28*sin(t*16))
    c.scale(1,side)
    art(c,'M-26 -58 Q2 -99 36 -41 Q4 -113 -26 -58Z',cream)
    c.restore()
  }
  if(foil){
    // Crumpled foil with alternating cool and warm reflected facets.
    art(c,'M-42 25 L-34 15 -25 -6 -20 -8 -7 -37 1 -51 8 -37 19 -28 17 -22 36 12 44 24 30 32 -22 33Z','#a8d8ef',ink,4)
    art(c,'M1 -46 L-9 -3 -23 -5Z M-23 -5 L-8 -3 -35 20Z M-8 -3 L7 -22 18 2Z M7 -22 L17 -26 12 -32Z M18 2 L33 14 11 19Z','#fff')
    art(c,'M1 -46 L7 -22 -8 -3Z M7 -22 L17 -26 16 -17 31 11 18 2Z M-8 -3 L-22 19 -33 19Z M18 2 L-8 -3 10 19Z','#58719c')
    art(c,'M-41 22 L-24 15 28 17 42 23 29 31 -22 32 -42 27Z','#87a3cf',ink,2)
    art(c,'M-37 23 L-18 19 13 20 3 27 -8 22 -24 29Z M19 20 L38 23 24 27Z',cream)
    flash(c,-12+19*u,-41+49*u,14+6*sin(t*22))
  }else{
    pose(c,0,0,.29+u*tau*1.5)
    oval(c,0,4,41,43,'#566480',ink,4)
    oval(c,0,0,41,41,'#c5d9df',ink,3)
    for(let i=0;i<8;i++){
      c.rotate(PI/4)
      art(c,'M-4 -37 L4 -37 2 -15 -2 -15Z',i%2?'#71869f':'#fff')
    }
    oval(c,0,0,31,31,null,'#617389',2)
    oval(c,0,0,19,19,'#95adbb',cream,2)
    art(c,'M-13 5 V-6 Q-13 -12 -7 -12 H7 Q13 -12 13 -6 V5 H6 V-4 H-6 V5Z','#ecf9ff',ink,3)
    c.restore()
    flash(c,30*cos(9*u),30*sin(9*u),13)
  }
  flash(c,33,-31+11*sin(t*13),9)
  flash(c,-24,39+9*cos(t*13),7)
  c.restore()
}

function brass(c,u,t){
  // A two-tone checker ribbon flutters in the horn's wake.
  for(let i=0;i<10;i++){
    pose(c,-20-i*10,7*sin(i*.7+t*16),-.36*cos(i*.7+t*16))
    for(let j=-1;j<2;j++){
      c.fillStyle=(i+j)%2?ink:cream
      c.fillRect(-6,10*j-5,12,11)
    }
    c.restore()
  }
  pose(c,0,0,-.16+.12*sin(t*18))
  art(c,'M-37 -2 H-21 Q-32 0 -30 10 Q-30 21 -18 21 H6 Q20 21 18 7 L8 6 Q10 12 3 12 H-16 Q-23 12 -19 5 H-37Z',gold,ink)
  for(let i=-1;i<2;i++){
    pose(c,-8+i*9,2+2*sin(i+u*60))
    art(c,'M-3 12 V-13 H-5 V-18 H5 V-13 H3 V12Z',cream,ink,2)
    c.restore()
  }
  art(c,'M-40 -4 H1 Q19 -6 31 -24 V25 Q18 9 1 6 H-40Z',gold,ink)
  art(c,'M-36 -2 H2 L20 -8 10 -1 -36 1Z',cream)
  oval(c,31,0,10,25,'#d94b13',ink,3)
  oval(c,29,0,5,16,'#6e2031')
  flash(c,19,-14,8)
  for(let i=0;i<2;i++){
    pose(c,44+i*10+3*sin(t*25),0,0,.7+i*.35)
    art(c,'M0 -17 Q11 0 0 17',null,ink,6)
    art(c,'M0 -17 Q11 0 0 17',null,cream,3)
    c.restore()
  }
  c.restore()
}

function bubbles(c,u,t){
  trails(c,t,pink)
  // Two opposing speech tails, a question and its emphatic answer.
  for(const side of [-1,1]){
    pose(c,side*16,side*10+sin(t*20+side)*3,side*.17)
    c.scale(side,1)
    art(c,'M-28 -1 C-28 -31 29 -29 29 -1 Q29 12 15 17 L24 30 1 21 Q-27 21 -28 -1Z',side<0?ice:gold,ink,4)
    art(c,'M-21 -7 Q-14 -19 6 -16 Q-9 -15 -21 -7Z',cream)
    if(side>0){
      art(c,'M-2 -13 L10 -15 5 3 -1 3Z',ink)
      oval(c,1,10,4,4,ink)
    }else{
      art(c,'M11 -4 C11 -18 -9 -17 -8 -6 Q-8 -2 0 1 L0 4',null,ink,5)
      oval(c,0,11,3,3,ink)
    }
    c.restore()
  }
}
function phone(c,u,t){
  trails(c,t,ice)
  pose(c,-5,0,-.27+.095*sin(t*44))
  art(c,'M-14 -37 H14 Q22 -37 22 -29 V29 Q22 37 14 37 H-14 Q-22 37 -22 29 V-29 Q-22 -37 -14 -37Z','#bfb5ff',ink,4)
  art(c,'M-17 -26 H17 V25 H-17Z','#5140ac',ink,2)
  art(c,'M-9 -31 H9 M-4 31 H4',null,ink,3)
  art(c,'M-13 -21 H10 L-13 5Z','#8873ea')
  c.restore()
  pose(c,15,-6+4*cos(t*15))
  art(c,'M-12 -15 H13 C35 -15 35 14 13 14 H-3 L-18 23 -16 13 C-35 9 -31 -15 -12 -15Z',ice,ink,3)
  for(let i=-1;i<=1;i++)oval(c,11*i,-3*Math.max(0,sin(t*18-i*1.5)),3.5,3.5,ink)
  c.restore()
  for(const side of [-1,1]){
    pose(c,side*33,side*20,.2)
    c.scale(side,1)
    art(c,'M1 -8 Q8 0 1 8 M8 -12 Q18 0 8 12',null,gold,3)
    c.restore()
  }
}

function bun(c,u,t){
  trails(c,t,'#ff6d23')
  for(let i=0;i<9;i++){
    const p=(t*3+i*.41)%1
    oval(c,-20-p*82,(i%2?-1:1)*(10+p*23+sin(t*12+i)*8),5-3*p,4-3*p,gold,ink,1)
  }
  pose(c,0,0,u*10-.38)
  oval(c,0,4,38,30,'#a83a1a',ink,4)
  oval(c,0,-3,37,29,'#e27521',ink,3)
  oval(c,-4,-8,30,22,'#ffac3e')
  for(let i=0;i<8;i++){
    const a=i*PI/4+.27
    oval(c,23*cos(a),-4+18*sin(a),3,3,'#693126')
  }
  art(c,'M-35 -2 Q1 -13 35 -2 M-2 -30 Q-8 -8 -2 23',null,'#ad4d1b',11)
  art(c,'M-35 -4 Q1 -15 35 -4 M-2 -30 Q-8 -10 -2 21',null,cream,7)
  c.restore()
  flash(c,-11,-24,7+4*sin(t*12))
}

function shock(c,r,u,color){
  oval(c,0,0,r,r*.18,color+'44',color,5)
  oval(c,0,1,r*.87,r*.14,null,cream,3)
  for(let i=-4;i<=4;i++){
    pose(c,i*r*.23,2,i*.17,(1-u)*(.7+.4*Math.abs(i%2)))
    art(c,'M-15 0 L-21 -29 -9 -19 -2 -64 5 -18 18 -33 13 0Z',color,cream,2)
    c.restore()
  }
}
function starfish(c,r,u){
  shock(c,r,u,'#28ecd3')
  for(const side of [-1,1]){
    pose(c,side*r*.68,-26-70*sin(u*PI),side*(u*4.4-.7),.54+.58*sin(u*PI))
    for(let i=0;i<5;i++){
      c.rotate(tau/5)
      art(c,'M-17 -9 Q-9 -61 0 -58 Q9 -56 17 -9',pink,ink,4)
      art(c,'M-12 -12 Q-5 -54 0 -55 L-2 -23Z','#ff9966')
      for(let j=0;j<3;j++)oval(c,2,-25-8*j,3-j*.6,3-j*.6,gold)
    }
    oval(c,0,0,20,20,pink)
    for(const x of [-7,7]){
      oval(c,x,-4,5,7,cream,ink)
      oval(c,x,-3,2.5,4,ink)
    }
    art(c,'M-7 6 Q0 15 7 6',null,ink,3)
    c.restore()
    for(let i=1;i<6;i++){
      const y=-(24+13*i)*sin(u*PI)
      oval(c,side*r*i/5,y,3+i,3+i,'#5cf2ff99',cream,1.7)
    }
  }
}

function furniture(c,r,u){
  shock(c,r,u,gold)
  // The recliner kicks its footrest out while the secondhand sofa tumbles.
  for(const side of [-1,1]){
    const sofa=side<0,w=sofa?46:26
    const fabric=sofa?'#39cbbb':'#ef6533',shade=sofa?'#1f7086':'#922f42'
    const arc=sin(PI*Math.min(1,u*(sofa?1.27:1.51)))
    pose(c,side*(28+r*.58),-24-arc*(sofa?83:104),side*arc*.61,.72+.36*sin(PI*u))
    for(const x of [-w,w]){
      c.fillStyle=ink;c.fillRect(x-6,18,12,13)
    }
    c.scale(w/40,1)
    art(c,'M-52 -3 L-47 -35 Q-45 -45 -31 -45 H32 Q47 -45 47 -34 L52 4 V24 H-52Z',shade,ink,4)
    art(c,'M-43 -10 V-32 Q-43 -40 -29 -40 H29 Q43 -40 43 -32 V-10Z',fabric)
    art(c,'M-41 10 V-5 Q-37 -13 0 -9 Q37 -13 41 -5 V10Z',fabric,ink,3)
    art(c,'M-36 -3 H34',null,cream,2)
    if(sofa)art(c,'M0 -40 V8',null,ink,2)
    for(const x of [-20,20])oval(c,x,-25,3,3,shade)
    c.scale(40/w,1)
    for(const x of [-w,w]){
      pose(c,x,0)
      art(c,'M-10 16 V-9 C-10 -23 10 -23 10 -9 V16Z',fabric,ink,3)
      art(c,'M-5 -6 Q-5 -14 3 -13',null,cream,2)
      c.restore()
    }
    if(!sofa){
      pose(c,20,17,-.2-arc*.56,arc)
      art(c,'M0 0 H33',null,ink,7)
      art(c,'M21 -8 H52 V8 H21Z',fabric,ink,3)
      c.restore()
    }
    c.restore()
    pose(c,side*r*.94,-14-105*sin(u*PI),u*side*6,.7)
    art(c,'M-20 -16 Q0 -12 20 -16 Q16 0 20 16 Q0 11 -20 16 Q-16 0 -20 -16Z',cream,ink,3)
    art(c,'M-10 0 L0 -10 10 0 0 10Z',fabric)
    c.restore()
  }
}

function circus(c,r,u){
  shock(c,r,u,pink)
  const palette=[ice,pink,gold,'#a478ff','#9efa41']
  for(let i=-3;i<=3;i++){
    const height=(95+48*Math.abs(i%2))*sin(PI*u)
    const x=i*r*.31+29*sin(i*2.3+u*tau)*sin(PI*u)
    const color=palette[(i+5)%5]
    oval(c,x,4,17,5,'#260c3f66')
    pose(c,x,-17-height,i+u*8,.83+.25*cos(i*2+u*5))
    oval(c,0,0,20,20,color,ink,3)
    art(c,'M-19 -5 Q0 9 19 -5 L19 2 Q0 16 -19 2Z',cream)
    oval(c,-6,-11,5,3,'#fff')
    c.restore()
    flash(c,x+16,-34-height,6+3*cos(i+u*12))
  }
}

export function guestA(c,id,u,t){
  const r=205*sqrt(u)
  switch(id){
    case 'sam-tripoli':guard(c,u,t,true);break
    case 'brad-williams':starfish(c,r,u);break
    case 'ian-fidance':brass(c,u,t);break
    case 'kevin-ryan':guard(c,u,t,false);break
    case 'h-foley':furniture(c,r,u);break
    case 'felipe-esparza':bubbles(c,u,t);break
    case 'jared-freid':phone(c,u,t);break
    case 'dave-attell':bun(c,u,t);break
    case 'tj-miller':circus(c,r,u);break
    default:return false
  }
  return true
}
