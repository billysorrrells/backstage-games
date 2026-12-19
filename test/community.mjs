import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {tracks} from '../public/tracks.js'
import {catalog} from '../public/arcade/catalog.js'
import {posters} from '../public/arcade/posters.js'
const roster=JSON.parse(readFileSync('roster.json'))

test('Roster IDs, practice media, move definitions and posters are usable',()=>{
  const ids=new Set()
  for(const f of roster){
    assert.match(f.id,/^[a-z0-9]+(-[a-z0-9]+)*$/)
    assert(!ids.has(f.id),f.id)
    ids.add(f.id)
    assert(f.name&&f.move.name&&f.move.description)
    assert(['blast','dash','stun','counter','drain','slam'].includes(f.move.kind))
    assert.equal(f.card,'/cards/'+f.id+'.webp')
    assert.equal(f.portrait,'/fighters/'+f.id+'.webp')
    assert(tracks.some(t=>t.kind==='win'&&t.id===f.id))
    for(const file of [f.card,f.portrait,'/poses/'+f.id+'.webp','/announcer/'+f.id+'.mp3']){
      assert(existsSync('public'+file),file)
    }
  }
  assert.deepEqual(posters.map(p=>p.id),[...catalog.keys()])
  for(const p of posters)assert(existsSync('public/previews/'+p.id+'.webp'),p.id)
})

test('Every proposal link opens a form in this repository',()=>{
  const guide=readFileSync('public/contribute.html','utf8')
  const links=Array.from(guide.matchAll(/issues\/new\?template=([a-z]+\.yml)/g),m=>m[1])
  assert.equal(links.length,5)
  for(const form of links)assert(existsSync('.github/ISSUE_TEMPLATE/'+form),form)
})
