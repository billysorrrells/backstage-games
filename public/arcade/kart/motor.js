// One softly filtered engine per device. Follow the local kart, never the preview canvases.
export function createMotor(ac){
  const engine=ac.createOscillator(), filter=ac.createBiquadFilter(), gain=ac.createGain()
  engine.type='sawtooth'
  filter.type='lowpass'
  filter.Q.value=1.5
  gain.gain.value=0
  engine.connect(filter).connect(gain).connect(ac.destination)
  engine.start()
  const skid=ac.createBufferSource(), friction=ac.createBiquadFilter(), level=ac.createGain()
  skid.buffer=ac.createBuffer(1,ac.sampleRate,ac.sampleRate)
  const samples=skid.buffer.getChannelData(0)
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  skid.loop=true
  friction.type='bandpass'
  friction.Q.value=3
  level.gain.value=0
  skid.connect(friction).connect(level).connect(ac.destination)
  skid.start()
  return {
    update(p){
      const now=ac.currentTime
      const speed=p.speed
      const rpm=49+speed*3.25-(speed>30?29:speed>17?15:0)
      engine.frequency.setTargetAtTime(p.crash?45:rpm,now,.065)
      filter.frequency.setTargetAtTime(rpm*(p.boost?6:3),now,.052)
      gain.gain.setTargetAtTime(p.finished ? 0 : p.boost ? .061 : .038,now,.05)
      friction.frequency.setTargetAtTime(760+speed*12,now,.055)
      level.gain.setTargetAtTime(!p.finished && p.drift && Math.abs(p.turn)>.2 ? .08 : 0,now,.05)
    },
    stop(){
      const now=ac.currentTime
      for(const node of [gain,level])node.gain.setTargetAtTime(0,now,.018)
      engine.stop(now+.1)
      skid.stop(now+.1)
    }
  }
}
