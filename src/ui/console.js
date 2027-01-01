import './console.css'
import {questionHint} from './inquiry.js'
import {modes, normalize, defaultRequest, duration, describe, signed} from '../model.js'
import {isDepth} from '../depth.js'
import {api, btn, esc, icon, sources, modeIcons, time, $} from './shared.js'

const water=length=>({mode:'water',length})
export const presets=[
  {name:'All exhibits', items:[defaultRequest,water(1),normalize({mode:'density'}),{mode:'archive'}],why:'Watch the arm, explore water and mass, then review the five stages of the discovery case.'},
  {name:'Filter limits',items:[defaultRequest,{...defaultRequest,limit:1}],why:'Compare the same observations under two different teaching limits.'},
  {name:'Water depth',items:[water(1),water(5)],why:'A longer path absorbs more light. Watch how the red and blue readings change.'}
]
function details(r){
  return r.mode==='optics'?r.filter+'% filter · '+r.year+' · '+r.limit+'% limit':
   isDepth(r)?r.nm+' nm · Half the light':r.mode==='water'?r.length+' m · 61 wavelengths':r.mode==='density'?r.first+' °C vs '+r.second+' °C · 100 mL':'Stages 0–4 · 8 sources'
}
function row(r,i,edit=false){
  return `<div class="cue">
   <span>${String(i+1).padStart(2,'0')}</span>
   <div><strong>${modes[r.mode].label}</strong><small>${details(r)}</small></div>
   ${edit?`<div class="line">${i?btn('cue-up-'+i,'ArrowUp','Move earlier','',15):''}${btn('cue-remove-'+i,'X','Remove '+modes[r.mode].label,'',15)}</div>`:`<span>${time(duration(r.mode))}</span>`}
   </div>`
}
const tabs=['Monitor','Playlist','Compare']
const clockStamp=iso=>new Date(iso).toLocaleTimeString([],{hour12:false})
const running=j=>j.status==='running'||j.status==='paused'
function monitor(job,s,connected){
  const live=running(job),cur=describe(s)
  const status=connected?'Connected':'Reconnecting'
  return `<div class="line wide localConnection"><span class="tag"><b class="ready ${connected?'':'paused'}"></b>${status}</span>
    <small>Loopback · ${location.port}</small></div>
   ${job.id?`<div class="signalCard">
    <div class="line wide"><span class="tag">${job.id} · ${job.status}</span><small id="liveTime">${time(s.elapsed)} / ${time(s.total)}</small></div>
    <h3>${s.depth?'Half the light · '+s.wave+' nm':modes[s.mode].label}</h3>
    <div class="line liveTitle">${icon(modeIcons[s.mode],16)} <strong>${live?cur.title:job.status==='completed'?'Report saved':'Stopped'}</strong></div>
    <div class="linebar"><i id="scopeTime" style="width:${100*s.elapsed/s.total}%"></i></div>
    <div class="line">
    ${live?btn('pause',s.playing?'Pause':'Play',s.playing?'Pause':'Resume')+`<button class="linkBtn" data-do="live">${icon('Focus',15)} Watch run</button>`:`<button class="linkBtn" data-do="report">${icon('FileText',15)} View report</button>`}
    ${job.series?`<button class="linkBtn" data-do="cue-list">Playlist ${job.series.position}/${job.series.total} ${icon('ChevronRight',13)}</button>`:''}</div>
    </div>`:`<h3>Ready for a request</h3><p>Choose an experiment or play all four in order. This console follows the local simulation, from the original question to the saved report.</p>
    <button class="primary full" data-do="cue-list">${icon('ListChecks')} Build a playlist</button>`}
   ${questionHint(job)}${!live?`<button class="qentry" data-do="investigate">${icon('GitBranch')} Search filter history ${icon('ChevronRight',15)}</button>`:''}
   ${live&&s.depth?`<button class="qentry" data-do="trace-depth">${icon('ChartSpline')} See the search ${icon('ChevronRight',15)}</button>`:''}
   ${!live?`<button class="qentry" data-do="depth">${icon('GitBranch')} Find where half the light remains ${icon('ChevronRight',15)}</button>`:''}
   <button class="qentry" data-do="observe">${icon('PictureInPicture2')} Open a virtual camera ${icon('ChevronRight',15)}</button>
   <h4>Virtual stations</h4>
   <div class="instrumentList">${[['terminal','Request terminal'],['arm','Arm and optical reader'],['water','Water display'],['balance','Balance and cylinder'],['screen','Imaging display'],['desk','Review desk']].map(([id,label])=>{
     const watching=live&&(id===cur.focus||id==='arm'&&cur.focus==='reader'||id==='balance'&&cur.focus==='cylinder')
     return `<button data-do="inspect-${id}"><i class="${watching?'current':''}"></i>${label}<span>${watching?job.status==='paused'?'Paused':'In view':'Idle'}</span>${icon('ChevronRight',14)}</button>`
    }).join('')}</div>
    ${job.id?`<h4>Request ${job.series?'in playlist '+job.series.id:''}</h4>
     <pre>${job.series?.investigation?'POST /evaluate':job.series?'POST /api/playlist · item '+job.series.position:'POST /evaluate'}\n${esc(JSON.stringify(job.series?.investigation?.request||job.request,null,2))}</pre>
     <h4>Latest events</h4>
     <div class="events">${job.events.slice(-7).reverse().map(e=>`<div><span>${clockStamp(e.at)}</span>${esc(e.label||e.type)} ${e.type==='speed'?e.value+'×':e.type==='seek'?'to '+(s.depth?['Request','Source','Range','Search','Check','Report']:modes[s.mode].short)[e.value]:''}</div>`).join('')}</div>`:''}
   <div class="line wide"><button class="linkBtn" data-do="experiments">${icon('Plus',15)} Experiments</button>
    <button class="linkBtn" data-do="log">${icon('History',15)} Run log</button></div>`
}

function playlist(job,draft,which){
  const inSeries=running(job)&&job.series
  if(inSeries){
    const {upcoming,position,total}=job.series
    return `<small class="tag">${job.status} · ${position} of ${total}</small>
     <h3>${modes[job.request.mode].label}</h3><p class="faint">${details(job.request)}</p>
     <div class="line"><button class="primary" data-do="live">${icon('Focus',16)} Watch</button>
      <button class="secondary" data-do="pause">${icon(job.status==='paused'?'Play':'Pause',15)} ${job.status==='paused'?'Resume':'Pause'}</button></div>
     <h4>${upcoming.length?'Coming up':'This is the last run'}</h4>
     ${upcoming.map((r,i)=>row(r,i+position)).join('')}
     ${upcoming.length?'<p class="faint">Only this run and the ones already played will be saved if you end the playlist here.</p><button class="secondary full" data-do="cue-finish">Finish after this run</button>':''}
     <p class="faint">Each item saves its own report. The speed applies to the whole playlist. Stopping a run also stops the playlist.</p>
     <button class="linkBtn" data-do="log">${icon('History',15)} Run log</button>`
  }
  const elapsed=draft.reduce((t,r)=>t+duration(r.mode),0)
  return `<h3>Choose a set or make your own</h3>
    <div class="playlistOptions">${presets.map((a,i)=>`<button class="${which===i?'marked':''}" data-do="cue-set-${i}">${a.name}</button>`).join('')}</div>
    <p class="faint">${presets[which]?.why||'Select a run in Experiments and use Add to playlist. You can play two to eight items.'}</p>
    <div class="line wide"><span class="tag">${draft.length} selected</span><small>${time(elapsed)} at 1×</small></div>
    ${draft.map((r,i)=>row(r,i,true)).join('')}
    <div class="line wide cueLinks"><button class="linkBtn" data-do="experiments">${icon('Plus',14)} Add experiment</button>
    ${draft.length?'<button data-do="cue-clear" class="linkBtn">Clear draft</button>':''}</div>
    ${running(job)?'<p class="warning">Finish the current run first.</p>':draft.length<2?'<p class="faint">Add at least two requests to play a list.</p>':`<button class="primary full" data-do="cue-play">${icon('Play',15)} Play ${draft.length} runs</button>`}
    <p class="faint">Each request gets its own ID and report. This computer will keep playing the list if you close the browser while the local server is on.</p>
    ${draft.length>=2?`<details class="apiBox"><summary>${icon('Terminal',16)} Playlist request ${icon('ChevronDown',16)}</summary>
    <pre>POST /api/playlist\n${esc(JSON.stringify({requests:draft},null,2))}</pre></details>`:''}`
}
function pairReport(a,b){
  if(a.request.mode==='density'){
    const [x,y]=[a,b].map(j=>j.result)
    return `<div class="resultText">Each row compares two 100 mL volumes. A positive change means the second has more mass. The difference in milligrams is calculated before rounding the two masses for display.</div>
      <table><thead><tr><th>Run</th><th>First (g)</th><th>Second (g)</th><th>Δ (mg)</th></tr></thead>
      <tbody>${[x,y].map((r,i)=>`<tr><td>${i?'B':'A'}</td><td>${r.readings[0].grams.toFixed(4)}</td><td>${r.readings[1].grams.toFixed(4)}</td><td>${signed(1000*r.deltaGrams,4)}</td></tr>`).join('')}</tbody></table>
      <div class="line wide">${sources(x.sources)}<button class="linkBtn" data-do="lens-density">Explore A ${icon('ChartSpline',15)}</button></div>`
  }
  const wet=a.request.mode==='water',aR=a.result,bR=b.result
  const rows=aR.readings.map((pt,i)=>[pt.nm,pt.percent,bR.readings[i].percent])
  const same=rows.every(([,x,y])=>x===y)
  const [nm,x,y]=rows.reduce((best,row)=>Math.abs(row[2]-row[1])>Math.abs(best[2]-best[1])?row:best)
  const diffText=same?'The displayed values agree at every wavelength.':
    'The largest difference is at '+nm+' nm. The second value is '+Math.abs(y-x).toFixed(3)+' percentage points '+(y>x?'higher.':'lower.')
  const changed=wet?'The two columns show calculated light remaining after absorption.'+(aR.depth||bR.depth?' The spectra use '+aR.length+' m for A and '+bR.length+' m for B. A search uses its reported distance.':''):
    aR.answer!==bR.answer?(same?'The teaching limit changed the decision even though the readings stayed the same.':'The two requests give different answers to their comparison questions.'):
    'Both runs '+(aR.answer?'are within':'fall outside')+' their respective limits.'
  const dec=wet?3:2
  return `<div class="resultText">${diffText} ${changed}</div>
    <div class="scrollTable comparison"><table>
    <thead><tr><th>nm</th><th>A</th><th>B</th><th>B − A</th></tr></thead>
    <tbody>${rows.map(([wave,a,b])=>`<tr class="${wave===nm&&!same?'largest':''}"><td>${wave}</td><td>${a.toFixed(dec)}%</td><td>${b.toFixed(dec)}%</td><td>${signed(b-a,dec)}</td></tr>`).join('')}</tbody></table></div>
    <p class="faint">B − A is in percentage points. ${wet?'Both spectra use the same published coefficients.':'Each run checks relative change against its own 1974 baseline.'}</p>
    <div class="line wide">${sources(aR.sources)}<button class="linkBtn" data-do="lens-${a.request.mode}">Explore A ${icon('ChartSpline',15)}</button></div>`
}
export function runConsole({state,show,control,play,notify}){
  let tab=0,which=0,draftTouched=false,draft=presets[0].items.slice(),current='',pair=['',''],session=0,comparison=null
  function go(to=tab){tab=to;show()}
  async function compare(el){
    const serial=++session
    comparison=null
    const list=(await api('/api/runs')).filter(j=>j.status==='completed'&&j.request.mode!=='archive')
    if(!el.isConnected||serial!==session)return
    const choices=list.filter(a=>list.some(b=>a.id!==b.id&&a.request.mode===b.request.mode))
    if(!choices.length){
      el.innerHTML=`<h3>Compare two reports</h3><p>Try playing two water distances, or replay the same filter with two limits. This view compares saved readings from the same exhibit.</p>
       <button class="primary full" data-do="cue-set-2">${icon('Waves')} Choose the water pair</button>
       <p class="faint">Discovery reviews contain separate studies and have no numerical verdict to compare.</p>`
      return
    }
    const a=choices.find(j=>j.id===pair[0])||choices[0]
    const others=choices.filter(j=>j.id!==a.id&&j.request.mode===a.request.mode)
    const b=others.find(j=>j.id===pair[1])||others[0]
    pair=[a.id,b.id]
    const rows=await Promise.all(pair.map(id=>api('/api/runs/'+id)))
    if(!el.isConnected||serial!==session)return
    comparison=rows[0].result.depth?{mode:'water',length:rows[0].result.length}:rows[0].request
    const select=(candidates,side)=>`<label class="chooseReport">${side?'B':'A'} · ${esc(modes[a.request.mode].label)}
      <select data-compare="${side}">${candidates.map(j=>`<option value="${j.id}" ${j.id===pair[side]?'selected':''}>${j.id} / ${j.request.mode==='water'&&!isDepth(j.request)?j.request.length+' m water':details(j.request)}</option>`).join('')}</select>
      </label>`
    el.innerHTML=`<p class="faint">Choose two completed runs of the same kind. The menu shows exhibits with at least two reports in the last 100 requests.</p>${select(choices,0)}${select(others,1)}${pairReport(...rows)}
     <div class="line wide"><button class="linkBtn" data-do="job-${a.id}">${icon('FileText',14)} Report A</button>
     <button class="linkBtn" data-do="job-${b.id}">${icon('FileText',14)} Report B</button></div>`
    el.onchange=e=>{
      if(!e.target.matches('select[data-compare]'))return
      pair[+e.target.dataset.compare]=e.target.value
      compare(el).catch(e=>notify(e.message))
    }
  }
  function section(){
    const {job,s,linked}=state()
    current=[job.id,job.status,s.step,job.events?.length,linked].join('.')
    if(tab===0)return monitor(job,s,linked)
    if(tab===1)return playlist(job,draft,which)
    return '<p>Finding comparable reports…</p>'
  }
  function draw(){
    return `<div class="consoleTabs">${tabs.map((name,i)=>`<button class="${i===tab?'marked':''}" data-do="cue-tab-${i}">${name}</button>`).join('')}</div><div id="consoleView">${section()}</div>`
  }
  function mount(){
    if(tab===2)compare($('#consoleView')).catch(e=>notify(e.message))
  }
  function update(){
    const {job,s,linked}=state()
    const el=$('#consoleView')
    if(!el)return
    const key=[job.id,job.status,s.step,job.events?.length,linked].join('.')
    if(key!==current){
      if(tab===2){current=key;return}
      if(tab===1&&running(job)&&!job.series&&current.startsWith(job.id+'.')){current=key;return}
      const top=$('#panelBody').scrollTop
      el.innerHTML=section()
      $('#panelBody').scrollTop=top
    }
    const bar=$('#scopeTime')
    if(bar){
      bar.style.width=(100*s.elapsed/s.total)+'%'
      $('#liveTime').textContent=time(s.elapsed)+' / '+time(s.total)
    }
  }
  async function command(cmd,request){
    const [,op,value]=cmd.split('-')
    const n=Number(value)
    if(op==='tab'){draftTouched=true;return go(n)}
    if(op==='list'){draftTouched=true;return go(1)}
    if(op==='compare'){pair=[value?'M-'+cmd.split('-').at(-1):'',''];return go(2)}
    if(op==='set'){draftTouched=true;which=n;draft=presets[n].items.slice();return go(1)}
    if(op==='play')return play(draft)
    if(op==='finish'){await control('finishList');return go(1)}
    if(op==='add'){
      if(state().job.series&&running(state().job))return notify('A playlist is playing. Wait for it to finish.')
      if(draft.length===8)return notify('The playlist has eight entries. Remove one to add another.')
      if(which===0&&draft.length===presets[0].items.length&&draft.every((r,i)=>r===presets[0].items[i])&&!draftTouched)draft=[]
      draft.push(normalize(request))
    }
    if(op==='up'&&n>0)[draft[n-1],draft[n]]=[draft[n],draft[n-1]]
    if(op==='remove')draft.splice(n,1)
    if(op==='clear')draft=[]
    which=-1
    go(1)
  }
  return {draw,update,mount,command,go,get comparison(){return tab===2?comparison:null}}
}
