// Combat and the cooperative tour share meter costs, timing and move properties.
export const SPECIAL_COST = 40
export const CAST_FRAMES = 40
export const RELEASE_FRAME = 10
// Joe's low sweep is a close, grounded exception to the radial slam.
export const POCKET=Object.freeze({id:'joe-rogan',scale:.36,reach:108})
export const matchScale=id=>id===POCKET.id?POCKET.scale:1
export function projectileStats(kind,ground){
  return {life:ground?96:75,speed:ground?610:kind==='blast'?780:540,
    damage:kind==='stun'?12:20,knock:kind==='stun'?130:690}
}
