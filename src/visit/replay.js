import {programme,visitAt,visitTime,visitSeconds} from './program.js'
import {lessonFor} from './lessons.js'
import {icon,esc} from '../ui/shared.js'

const limit=t=>Math.min(visitSeconds,Math.max(0,t||0))
// A request callback can run after a frame is timestamped but before
// the browser paints it. Clock correction must never cross a cut twice.
// Replays use their own clock and can seek in either direction.
export const livePosition=(atReceipt,receivedAt,t)=>limit(atReceipt+Math.max(0,t-receivedAt)/1000)
export const reconcileVisit=(painted,predicted,reported)=>limit(Math.max(painted,predicted-.035,reported))
export function replayClock(start=0,since=0){
  let held=limit(start),live=true
  const at=now=>live?limit(held+(now-since)/1000):held
  const seek=(t,now,play=live)=>{
    held=limit(t)
    since=now
    live=play
  }
  return {at,seek,
    playing:now=>live&&at(now)<visitSeconds,
    toggle(now){
      const t=at(now)
      if(t>=visitSeconds)return seek(0,now,true)
      seek(t,now,!live)
    },
    move(n,now){
      const i=visitAt(at(now)).index+n
      seek(programme[Math.max(0,Math.min(i,programme.length-1))].at,now,true)
    }}
}

export function replayControls(){
  return `<div class="vvPlayback">
    <button data-vv="prev" aria-label="Previous section" title="Previous section · Left">${icon('ChevronLeft')}</button>
    <button data-vv="play" aria-label="Pause" title="Pause · Space">${icon('Pause')}</button>
    <button data-vv="next" aria-label="Next section" title="Next section · Right">${icon('ChevronRight')}</button>
    <select class="vvJump" aria-label="Choose a recorded scene">${programme.map((r,i)=>`<option value="${i}">${visitTime(r.at)} · ${esc(lessonFor(r).title)}</option>`).join('')}</select>
    <button data-vv="case" title="Open the linked study">Study ${icon('ArrowRight',15)}</button>
  </div>
  <input type="range" aria-label="Replay position" min="0" max="${visitSeconds}" step=".1" class="vvSeek" value="0">`
}
