import {api,icon,esc,download} from '../ui/shared.js'
import {archive} from '../model.js'
import {essayWriter} from '../ui/essay-writer.js'
import {visitLessons} from './visit-lessons.js'
import {visitHTML,visitMarkdown} from './report.js'
import {visitTime,programme} from './program.js'

let bank
export function referenceList(ids){
  if(!ids?.length||!bank)return ''
  const entries=[...new Set(ids)].map(id=>bank.find(r=>r.id===id)).filter(Boolean)
  return entries.map(r=>`<a class="vvRef" href="${esc(r.href||r.url)}" target="_blank" rel="noreferrer" title="${esc(r.locator||r.title)}">${icon('BookOpen',15)}<span>${esc(r.publisher)}<small>${esc(r.title)}</small></span>${icon('ArrowUpRight',15)}</a>`).join('')
}
export async function references(){
  if(!bank)bank=await api('/api/sources')
  return bank
}
const tags=['Identity','Target & ADME','Cells','Tissue','Review']
const slot=n=>visitLessons['archive-'+(n+1)]
export function discoveryBook(){
  let mounted,activeId,repin
  function open(id,initial,returnToStudy,guided=false){
    if(!/^V-\d{4,12}$/.test(id)||mounted)return
    activeId=id
    // An open study and its archive can share this screen. Merely closing
    // the archive leaves the user's current draft and selection intact.
    let behind=document.querySelector('#readingRoom[data-tab="write"]')
    const root=document.createElement('dialog')
    root.id='visitBook'
    root.setAttribute('aria-label','Discovery essays · Ivacaftor')
    root.innerHTML=`<header>
      <div><small>${esc(id)} &nbsp; / &nbsp; DISCOVERY ARCHIVE</small><h1>Ivacaftor</h1></div>
      <p class="vbIntro">A0–A4 cover published evidence about a cystic fibrosis medicine. B0–B4 follow a separate cancer study.</p>
      <button data-book="close" class="vbClose" title="${behind?'Back to study essays':'Close notebook'} · Esc" aria-label="${behind?'Back to study essays':'Close notebook'}">${behind?'<span>Back to study essays</span>':''}${icon('X',19)}</button>
    </header>
    <nav aria-label="Discovery stages">${tags.map((t,i)=>`<button data-stage="${i}"><small>A${i}</small><b>${t}</b>${icon('Check',14)}</button>`).join('')}</nav>
    <article><section class="vbRead" tabindex="0"></section><div class="vbWrite"></div></article>
    <footer><div><strong class="vbRecord">Loading the local record…</strong><span class="vbCase"></span><button data-book="follow" hidden>Follow Iris</button></div>
      <a href="/api/visits/${esc(id)}.html" download title="Visit record with no essays">${icon('Download',15)} Record</a>
      <button data-book="html">${icon('NotebookText',15)} My essays</button><button data-book="md" title="Save a Markdown copy with my essays">.md</button>
    </footer>`
    const $=q=>root.querySelector(q)
    document.body.append(root)
    root.showModal()
    mounted=root
    let job,active=Math.max(0,Math.min(initial||0,4)),timer,closed=false,last,selected=false
    const writer=essayWriter($('.vbWrite'),{readingId:id,series:'A'})
    let liveStage=active,following=guided
    const intro=$('.vbIntro'),description=intro.textContent,back=$('.vbClose')
    function labelFollow(){
      const onAir=liveStage>=0&&guided
      root.dataset.follow=onAir?(following?'live':'held'):'off'
      $('[data-book=follow]').hidden=!onAir||following
      intro.textContent=!onAir?description:
        following?'Following Iris · A'+liveStage+'. Choose a topic or start writing to keep that page open. Close to see field notes.':
        'Your page will stay open as Iris continues above. Follow Iris returns you to A'+liveStage+'.'
    }
    function hold(){
      if(!closed&&following){following=false;labelFollow()}
    }
    function updateBack(){
      if(!behind)behind=document.querySelector('#readingRoom[data-tab="write"]')
      if(behind&&job?.studyId&&behind.dataset.id===job.studyId&&!back.querySelector('span')){
        back.title='Back to study essays · Esc'
        back.setAttribute('aria-label','Back to study essays')
        const title=document.createElement('span')
        title.textContent='Back to study essays'
        back.prepend(title)
      }
    }
    function select(n,change=true){
      if(closed)return
      active=n
      if(guided)labelFollow()
      const c=archive[n],s=slot(n)
      const read=$('.vbRead')
      for(const button of root.querySelectorAll('nav button')){
        button.setAttribute('aria-pressed',String(+button.dataset.stage===n))
        button.classList.toggle('filed',+button.dataset.stage<(job?.count||0))
      }
      const pos=read.scrollTop
      const cue=programme.find(e=>e.mode==='archive'&&e.step===n+1)
      const onAir=guided&&liveStage===n&&!(job?.count>n)
      const status=onAir?'Now playing · '+visitTime(cue.at):job?.count>n?'Presented at '+visitTime(cue.end):'Preview · '+visitTime(cue.at)
      read.innerHTML=`<small>A${n} · IVACAFTOR &nbsp; / &nbsp; ${esc(status)}</small><h2>${esc(c.question)}</h2>
        <p>${esc(c.finding)}</p><h3>Why it matters</h3><p>${esc(c.why)}</p><h3>What this leaves open</h3><p>${esc(c.limit)}</p>
        <h3>Sources</h3>${referenceList(c.sources)}`
      if(change)writer.select(n,s.prompt)
      read.scrollTop=change?0:pos
    }
    const status=text=>{$('.vbRecord').textContent=text}
    async function load(){
      if(closed)return
      try{
        const item=await api('/api/visits/'+id)
        if(closed)return
        const key=item.count+':'+item.studyId+':'+item.status+':'+item.files
        if(key!==last){
          job=item;last=key
          updateBack()
          if(initial==null&&!selected&&!$('.vbWrite textarea:focus'))select(Math.max(0,item.count-1))
          else select(active,false)
          selected=true
          status(`${item.status==='interrupted'?'Interrupted · ':''}${job.count} of 5 topics presented${item.files==='retrying'?' · File export pending':''}`)
          $('.vbCase').innerHTML=item.studyId&&behind?.dataset.id===item.studyId&&behind?.dataset.status==='completed'?
            '<button data-book="firstStudy">Study essays · Start at B0 '+icon('ArrowRight',13)+'</button>':item.studyId&&returnToStudy?`<button data-book="study">KEYNOTE-177 &nbsp; / &nbsp; ${esc(item.studyId)} ${icon('ArrowRight',13)}</button>`:''
        }
        if(['completed','interrupted'].includes(job.status)&&job.files!=='retrying')return
      }catch{status('Reconnecting to the record…')}
      if(!closed)timer=setTimeout(load,1900)
    }
    function close(){
      if(closed)return
      closed=true
      clearTimeout(timer)
      writer.destroy()
      root.close()
      root.remove()
      mounted=repin=activeId=null
    }
    // A user who starts writing, even during IME composition, owns the
    // current page. Playback continues in the three upper windows.
    for(const name of ['focusin','beforeinput','compositionstart','input']){
      root.addEventListener(name,e=>{if(e.target.matches('textarea'))hold()})
    }
    root.addEventListener('pointerdown',e=>{if(e.target.closest('nav,.vbWrite,.vbRead a'))hold()})
    root.addEventListener('cancel',e=>{e.preventDefault();close()})
    root.addEventListener('keydown',e=>{
      e.stopPropagation()
      if(/^[0-4]$/.test(e.key)&&!e.target.matches('textarea,input')){hold();selected=true;select(+e.key)}
    })
    root.addEventListener('click',async e=>{
      const button=e.target.closest('button')
      if(!button)return
      if(button.dataset.stage!=null){hold();selected=true;select(+button.dataset.stage);return}
      const cmd=button.dataset.book
      if(cmd==='close')return close()
      if(cmd==='follow'&&guided&&liveStage>=0){
        following=true
        select(liveStage)
        back.focus({preventScroll:true})
        return
      }
      if(cmd==='firstStudy'&&behind?.isConnected&&job?.studyId&&behind.dataset.id===job.studyId){
        close()
        behind.querySelector('.rrChapters [data-rr="read0"]')?.click()
        behind.querySelector('.rrWriter textarea:not([hidden])')?.focus({preventScroll:true})
        return
      }
      if(cmd==='study'&&job?.studyId){close();returnToStudy?.(job.studyId);return}
      if(!['html','md'].includes(cmd))return
      button.disabled=true
      try{
        const [data,fresh]=await Promise.all([
          api('/api/visits/'+id+'.json'),api('/api/essays/'+id).catch(()=>null)
        ])
        const edits=await writer.drafts()
        if(closed)return
        // Keep local typing and unresolved drafts. Refresh only a clean older copy.
        const drafts=edits.map((e,i)=>{
          const current=fresh?.drafts?.[i]
          return e.state==='saved'&&current?.version>e.version?current.text:e.text
        })
        const html=cmd==='html'
        download((html?visitHTML:visitMarkdown)(data,drafts),'Moneta-'+id+'-with-essays.'+cmd,html?'text/html':'text/markdown')
        status('Saved a copy with your discovery essays')
      }catch{status('Could not export. Check the local service and try again.')}
      finally{button.disabled=false}
    })
    repin=()=>{
      if(closed||!root.open)return
      updateBack()
      const el=root.querySelector('textarea:not([hidden])')||$('button[data-book=close]')
      const pos=el.scrollTop
      root.close()
      root.showModal()
      el.focus({preventScroll:true})
      el.scrollTop=pos
    }
    select(active)
    references().then(()=>select(active,false)).catch(()=>{})
    load()
    if(guided)return {
      advance(n){
        if(closed||liveStage<0||n===liveStage||!Number.isInteger(n)||n<0||n>4)return
        liveStage=n
        if(following)select(n)
        else select(active,false)
      },
      finish(){
        if(closed)return
        if(following){close();return}
        liveStage=-1
        select(active,false)
        updateBack()
      }
    }
  }
  return {open,raise:()=>repin?.(),get active(){return !!mounted},get id(){return activeId}}
}
