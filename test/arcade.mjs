import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {catalog} from '../public/arcade/catalog.js'
import {CPU,Session,supports} from '../public/arcade/session.js'
import {createArcade} from '../arcade.mjs'

const roster=JSON.parse(readFileSync(new URL('../roster.json',import.meta.url)))
function make(id,count,offset=0,seed=62){
  const seats=Array.from({length:count},(_,i)=>({character:roster[(i+offset)%roster.length].id,skill:.62,isBot:true}))
  return new Session(catalog,roster,{id,seats,seed})
}
test('Every arcade simulation finishes and ranks every seat. Tours return from five real minigames.',()=>{
  for(const [id,game] of catalog){
    assert(supports(game,game.maxPlayers),id)
    const run=make(id,game.maxPlayers)
    const inputs=run.seats.map(()=>CPU)
    let breaks=0
    for(let tick=0;tick<60*2000&&!run.done;tick++){
      const last=run.game
      run.advance(inputs)
      if(run.game!==last&&run.tour)breaks++
    }
    assert(run.done,id)
    if(id==='tour')assert.equal(breaks,5)
    const rows=run.state.ranking
    assert.equal(rows.length,run.seats.length,id)
    assert.equal(new Set(rows.map(r=>r.index)).size,rows.length,id)
    assert(rows.every(r=>r.place>=1&&r.place<=rows.length),id)
  }
})
test('Heckler Havoc accepts solo through four players and uses each original special',()=>{
  const game=catalog.get('hecklers')
  for(const n of [1,2,3,4])assert(supports(game,n))
  for(const n of [0,5])assert(!supports(game,n))
  for(const [i,f] of roster.entries()){
    const run=make('hecklers',1,i)
    run.intro=0
    const events=run.advance([64])
    const p=run.state.players[0]
    assert.equal(p.comic.move.name,f.move.name)
    assert.equal(events.find(e=>e.type==='special').comic,f.id)
    assert(p.energy<26)
    for(let t=0;t<10;t++)run.advance([0])
    assert.equal(p.action,'special')
    if(f.move.kind!=='drain')assert(run.state.effects.some(e=>e.kind===f.move.kind),f.name)
  }
})
test('Heckler Havoc roundhouse only hits grounded enemies in the short forward arc',()=>{
  const run=make('hecklers',1,roster.findIndex(f=>f.id==='joe-rogan'))
  run.intro=0
  const [p]=run.state.players
  const base=run.state.enemies[0]
  const targets=[{dx:83},{dx:112},{dx:-96},{dx:91,z:90},{dx:93,dy:60}]
  run.state.enemies=targets.map(({dx,dy=0,z=0})=>({
    ...base,x:p.x+dx,y:p.y+dy,z,lock:60,hp:100,max:100
  }))
  run.advance([64])
  for(let t=0;t<10;t++)run.advance([0])
  assert.deepEqual(run.state.enemies.map(q=>q.hp),[58,100,100,100,100])
  assert.ok(run.state.enemies[0].vz>0)
  assert.ok(run.state.effects.some(e=>e.strike==='roundhouse'&&e.y===p.y-24))
})

test('Co-op supports reviving, no friendly fire, and losing without a surviving player',()=>{
  const run=make('hecklers',2)
  run.intro=0
  const [p,q]=run.state.players
  q.x=p.x+40;q.y=p.y
  for(let i=0;i<9;i++)run.advance([16,0])
  assert.equal(q.hp,q.max)
  q.hp=0
  for(let t=0;t<80;t++)run.advance([0,0])
  assert(q.hp>0)
  p.hp=q.hp=0
  run.advance([0,0])
  assert(run.done&&!run.state.win)
})
test('A full solo run visits each venue, beats the boss and scrolls forward',()=>{
  const run=make('hecklers',1)
  const stops=new Set()
  let boss=false,x=0
  while(!run.done){
    run.advance([CPU])
    const s=run.state
    assert(s.camera>=x)
    x=s.camera
    stops.add(s.stop)
    if(s.enemies.some(e=>e.type==='booker'))boss=true
  }
  assert.equal(stops.size,5)
  assert(boss&&run.state.win)
})
test('The server controls the room, seats and finish, including CPU replacement',()=>{
  const arcade=createArcade(roster,()=> 'TESTS',(ws,m)=>{ws.msg=m})
  const sockets=Array.from({length:5},()=>({bufferedAmount:0}))
  const [host,friend,,,extra]=sockets
  const request={character:roster[0].id,type:'join',code:'TESTS'}
  arcade.handle(host,{...request,type:'create',id:'hecklers',count:4})
  for(const ws of sockets.slice(1))arcade.handle(ws,request)
  assert.equal(extra.msg.type,'error')
  assert.equal(new Set(host.msg.seats.map(p=>p.character)).size,4)
  arcade.handle(friend,{type:'start'})
  assert.equal(friend.msg.type,'error')
  arcade.handle(host,{type:'start'})
  assert.equal(friend.msg.type,'start')
  const copy=new Session(catalog,roster,friend.msg.config)
  arcade.leave(host)
  assert.equal(friend.msg.host,1)
  arcade.handle(friend,{type:'input',value:CPU})
  for(let i=0;i<200;i++){
    arcade.tick()
    assert.deepEqual(friend.msg,[CPU,0,0,0])
    copy.advance(friend.msg)
  }
  assert.equal(copy.state.tick,friend.arcadeRoom.session.state.tick)
  assert.deepEqual(copy.state.players,friend.arcadeRoom.session.state.players)
  arcade.handle(friend,{type:'reset'})
  assert.equal(friend.msg.type,'lobby')
  for(const ws of sockets.slice(1,4))arcade.leave(ws)
  assert.equal(arcade.rooms.size,0)
})
