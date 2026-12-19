import { createDuel, duelPick, stepDuel } from './public/combat2/duel.js'
import { randomInt } from 'node:crypto'

// Isolated, unranked 1v1 rooms. Clients can submit only their own controls.
export function versus(roomCode, send, roster) {
  const rooms = new Map()
  function start(room) {
    room.state = createDuel({roster,first:room.first,second:room.second,cpu:false,seed:randomInt(1, 0x7fffffff)})
    room.input = [0, 0]
    room.pressed = [0, 0]
    room.rematch = [false, false]
    room.ticks = 0
    for (const ws of room.seats) send(ws, {type:'start', seat:ws.seat, state:room.state})
  }
  function handle(ws, msg) {
    const fail = message => send(ws, {type:'error', message})
    if (!msg || typeof msg !== 'object') return fail('Unknown request.')
    const room = ws.duelRoom
    if (!room) {
      const pick = duelPick(roster,msg.first)
      if (msg.first !== undefined && !pick) return fail('Choose a fighter from the roster.')
      if (msg.type === 'create') {
        const code = roomCode(rooms)
        ws.seat = 0
        ws.duelRoom = {code, seats:[ws], first:pick?.id}
        rooms.set(code,ws.duelRoom)
        return send(ws,{type:'invite',code})
      }
      const match = msg.type === 'join' && rooms.get(msg.code)
      if (!match || match.seats.length !== 1) return fail('Room unavailable. Check the code or ask for a new invite.')
      ws.seat = 1
      ws.duelRoom = match
      match.second = pick?.id
      match.seats.push(ws)
      return start(match)
    }
    if (!room.state) return
    if (msg.type === 'input' && Number.isInteger(msg.mask) && msg.mask >= 0 && msg.mask < 128) {
      room.pressed[ws.seat] |= msg.mask & ~room.input[ws.seat]
      room.input[ws.seat] = msg.mask
    }
    if (msg.type === 'rematch' && room.state.phase === 'over') {
      room.rematch[ws.seat] = true
      if (room.rematch.every(Boolean)) start(room)
      else send(room.seats[1-ws.seat], {type:'challenge'})
    }
  }
  function leave(ws) {
    const room = ws.duelRoom
    if (!room) return
    rooms.delete(room.code)
    for (const player of room.seats) {
      player.duelRoom = null
      if (player !== ws) send(player, { type:'left' })
    }
  }
  function tick() {
    for (const r of rooms.values()) {
      if (!r.state || (r.state.phase === 'over' && r.state.age >= 138)) continue
      const phase = r.state.phase
      const closeUp = !!r.state.cinematic
      stepDuel(r.state,r.input.map((mask,i)=>mask|r.pressed[i]))
      r.pressed.fill(0)
      if (++r.ticks % 2 && phase === r.state.phase && closeUp === !!r.state.cinematic) continue
      const {players,age,round,seconds,events,winner,freeze,cinematic} = r.state
      const state = {players,age,round,seconds,events,winner,freeze,cinematic,phase:r.state.phase}
      for (const ws of r.seats) {
        if (ws.bufferedAmount < 65536 || state.phase === 'over') send(ws,{type:'frame',state})
      }
    }
  }
  return {handle,leave,tick}
}
