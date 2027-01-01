// The edited film runs on a local clock. Scrubbing the movie must never
// advance a review, select an essay or create another request.
import {chapters,readStart,readEnd,readDuration,positionAt} from '../reading.js'
import {captions} from '../reading-captions.js'
import {esc,time,icon} from './shared.js'
import './reading-replay.css'

export function replayFilm(host,{stage=-1,play=true,close,onScene}){
  const initial=stage<0?-1:Math.min(4,stage)
  const wrap=document.createElement('div')
  wrap.className='rrReel'
  wrap.setAttribute('role','region')
  wrap.setAttribute('aria-label','Film of KEYNOTE-177')
  const names=['The request',...chapters.map((item,i)=>i+' · '+item.short)]
  wrap.innerHTML=`<div class="rrReelBar">
    <label>${icon('Play',16)}<select aria-label="Seek to a film chapter">${names.map((c,i)=>`<option value="${i-1}">${time(readStart(i-1))} · ${esc(c)}</option>`).join('')}</select></label>
    <button class="rrReelStop" aria-label="Pause after chapter" title="Pause at the end of each film chapter" type="button">${icon('CirclePause',17)}<span>Pause after chapter</span></button>
    <button class="rrReelBack" type="button" aria-label="Close film" title="Close film · Escape">${icon('X',18)}</button>
    </div>
    <div class="rrReelPicture"><video aria-label="KEYNOTE-177 · What changed with longer follow-up?" playsinline controls preload="metadata">
      <track kind="captions" src="/study-captions" srclang="en" label="English">
    </video><div class="rrReelError" hidden>Open the <a href="/study-film" target="_blank" rel="noreferrer">MP4 file</a> in a local video player.</div></div>
    <div class="rrReelText"><button type="button" title="Restart this film chapter" aria-label="Restart film chapter">${icon('RotateCcw',16)}</button>
      <span></span></div>`
  host.append(wrap)
  host.classList.add('rrShowsFilm')
  const $=sel=>wrap.querySelector(sel)
  const video=$('video'),select=$('select'),stop=$('.rrReelStop'),caption=$('.rrReelText span')
  let ended=false,ready=false,mark=initial,wait=false,auto=initial>=0,tickId=0
  const boundary=()=>{stop.setAttribute('aria-pressed',String(auto))}
  boundary()
  const change=n=>{
    if(n!==mark)onScene(n)
    mark=n
    wrap.dataset.stage=String(n)
    select.value=String(n)
  }
  change(initial)
  function update(){
    if(ended||!ready||video.seeking)return
    const t=video.currentTime,k=positionAt(t).step
    if(!wait&&auto&&!video.paused&&t>=readEnd(mark)-.018){
      wait=true
      video.pause()
      // Keep the final image in view, even when a slow machine skips a frame.
      video.currentTime=Math.min(readDuration-.08,readEnd(mark)-.08)
    }
    if(wait){
      caption.textContent='Chapter complete. Press play to continue.'
      if(mark===4)caption.textContent='Film complete. Use the chapter menu to revisit a figure.'
      return
    }
    if(k-1!==mark)change(k-1)
    const local=t-readStart(mark)
    const line=captions[k]?.find(([a,b])=>a<=local&&local<b)?.[2]
    const sentence=line||(mark<0?'What changed with longer follow-up?':chapters[mark].title)
    if(caption.textContent!==sentence)caption.textContent=sentence
  }
  const tick=()=>{
    update()
    if(!ended&&!video.paused)tickId=requestAnimationFrame(tick)
  }
  function start(){
    if(ended)return
    video.play().catch(e=>{
      if(!ended&&e.name!=='AbortError')caption.textContent='Use the video controls to begin.'
    })
  }
  function goto(n){
    wait=false
    change(n)
    if(ready)video.currentTime=readStart(n)
    start()
  }
  stop.addEventListener('click',()=>{auto=!auto;boundary()})
  select.addEventListener('change',()=>goto(Number(select.value)))
  $('.rrReelText button').addEventListener('click',()=>goto(mark))
  $('.rrReelBack').addEventListener('click',close)
  video.addEventListener('loadedmetadata',()=>{
    if(ended)return
    ready=true
    if(mark>=0)video.currentTime=readStart(mark)
    update()
  })
  video.addEventListener('seeked',()=>{
    if(wait&&Math.abs(video.currentTime-(readEnd(mark)-.08))>.025)wait=false
    if(!wait)change(positionAt(video.currentTime).step-1)
    update()
  })
  video.addEventListener('timeupdate',update)
  video.addEventListener('play',()=>{
    if(wait)goto(mark>=4?-1:mark+1)
    cancelAnimationFrame(tickId)
    tick()
  })
  video.addEventListener('pause',()=>{cancelAnimationFrame(tickId);update()})
  video.addEventListener('error',()=>{
    if(!ended){$('.rrReelError').hidden=false;video.hidden=true}
  })
  const visible=()=>{if(document.hidden)video.pause()}
  document.addEventListener('visibilitychange',visible)
  video.src='/study-film'
  if(play)start()
  return {
    get mark(){return mark},
    goto,
    close(){
      ended=true
      cancelAnimationFrame(tickId)
      document.removeEventListener('visibilitychange',visible)
      video.pause()
      video.removeAttribute('src')
      video.load()
      wrap.remove()
      host.classList.remove('rrShowsFilm')
    }
  }
}
