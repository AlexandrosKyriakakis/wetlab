import {createEssayClient, MAX_ESSAY_LENGTH} from './essay-store.js'
import './essay-writer.css'

let nextWriter=0
const limit=MAX_ESSAY_LENGTH.toLocaleString('en-US')
const invalid=/[\0\uD800-\uDFFF]/u
const badText='Some characters could not be saved. Your previous draft is unchanged.'
const words=typeof Intl.Segmenter==='function' ? new Intl.Segmenter(undefined,{granularity:'word'}) : null
function wordCount(text){
  if(!words)return text.match(/[\p{L}\p{N}]+(?:[’'][\p{L}\p{N}]+)*/gu)?.length||0
  let total=0
  for(const part of words.segment(text))if(part.isWordLike)total++
  return total
}

function setText(el,text){
  if(el.textContent!==text)el.textContent=text
}

export function essayWriter(el,{readingId,onStatus=()=>{},series=''}){
  const client=createEssayClient({readingId})
  const ns='ew-'+(++nextWriter)
  const life=new AbortController()
  const listen=(node,type,fn)=>node.addEventListener(type,fn,{signal:life.signal})
  const root=document.createElement('div')
  root.className='essay-writer'
  root.innerHTML=`
    <label class="ew-label">
      <span class="ew-tag">
        <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.4">
          <path d="m2 11 8.8-8.8a1.55 1.55 0 0 1 2.2 0l.8.8a1.55 1.55 0 0 1 0 2.2L5 14l-3.6.6Z M9.6 3.4l3 3"/>
        </svg>
        <span class="ew-topic">Writing prompt</span><span class="ew-progress"></span>
      </span>
      <span class="ew-question" dir="auto"></span>
    </label>
    <div class="ew-paper"></div>
    <div class="ew-footer">
      <span class="ew-count"></span>
      <div class="ew-save">
        <span class="ew-status" role="status" aria-atomic="true"></span>
        <button type="button" class="ew-retry" hidden>Retry</button>
        <button type="button" class="ew-compare" aria-expanded="false" aria-controls="${ns}-conflict" hidden>Compare</button>
      </div>
    </div>
    <span class="ew-warning" role="status" id="${ns}-warning" hidden></span>
    <div class="ew-conflict" id="${ns}-conflict" hidden>
      <strong>Another draft was saved</strong>
      <span>Your draft is in the editor. The saved copy is below. Choose which one to keep.</span>
      <pre class="ew-copy" role="region" aria-label="Other saved copy" dir="auto" tabindex="0"></pre>
      <div class="ew-actions">
        <button type="button" class="ew-mine">Keep my draft</button>
        <button type="button" class="ew-theirs">Use saved copy</button>
      </div>
    </div>`
  const get=name=>root.querySelector('.ew-'+name)
  const label=get('label'),question=get('question'),paper=get('paper'),count=get('count')
  const status=get('status'),retry=get('retry'),compare=get('compare'),warning=get('warning')
  const topic=get('topic'),progress=get('progress')
  const conflict=get('conflict'),copy=get('copy')
  let active=0,closed=false,loading=null

  // Separate native editors preserve each stage's undo history, selection
  // and scroll position. A background response never rebuilds a field.
  const stages=client.snapshot().map(row=>{
    const field=document.createElement('textarea')
    field.className='ew-field'
    field.id=ns+'-'+row.index
    field.rows=10
    field.hidden=row.index!==active
    field.maxLength=MAX_ESSAY_LENGTH
    field.setAttribute('aria-describedby',warning.id)
    field.dir='auto'
    field.autocomplete='off'
    field.spellcheck=false
    field.setAttribute('autocorrect','off')
    field.placeholder='Write in your own words…'
    field.value=row.text
    paper.append(field)
    const s={row,field,timer:null,writing:null,failed:false,composing:false,editedHere:false,
      comparing:false,notice:'',last:null,words:wordCount(row.text)}
    listen(field,'compositionstart',()=>{s.composing=true;clearTimeout(s.timer)})
    listen(field,'compositionend',()=>{s.composing=false;edit(s)})
    listen(field,'input',()=>edit(s))
    listen(field,'paste',event=>guard(s,event,event.clipboardData?.getData('text/plain')))
    listen(field,'beforeinput',event=>guard(s,event,event.data))
    listen(field,'blur',()=>save(s))
    return s
  })
  el.replaceChildren(root)

  function current(){return stages[active]}
  function stateFor(s){
    if(s.field.value.length>MAX_ESSAY_LENGTH)return 'limit'
    if(s.row.current)return 'conflict'
    if(s.writing)return 'saving'
    if(loading&&!pending(s))return 'loading'
    if(s.failed&&s.row.state==='pending')return 'offline'
    return s.row.state
  }
  function pending(s){return ['unsaved','pending'].includes(s.row.state)}
  function render(s){
    if(closed)return
    const state=stateFor(s)
    // This count describes writing in the five editors, independent of
    // what the presentation covered or what has reached the local service.
    const started=stages.reduce((n,row)=>n+Number(!!row.field.value.trim()),0)
    setText(progress,started+' of 5 drafts started')
    const identity=series==='A'?'A'+active+' · Ivacaftor · Essay '+(active+1)+' of 10':
      series==='B'?'B'+active+' · KEYNOTE-177 · Essay '+(active+6)+' of 10':'Writing prompt · '+(active+1)+' of 5'
    setText(topic,identity)
    const {index,version,local}=s.row,text=s.field.value
    if(index===active){
      const two=state==='conflict'
      const saving={
        loading:'Checking drafts…',saving:'Saving…',pending:'Saved in browser',
        saved:text||version?'Saved locally':'Autosaves locally',
        conflict:'Two drafts',offline:local?'Offline · saved here':'Offline',
        unsaved:'In this tab only',limit:'Over limit'
      }
      root.dataset.state=state
      setText(status,saving[state])
      setText(count,s.words.toLocaleString('en-US')+(s.words===1?' word':' words'))
      retry.hidden=!(state==='offline'||state==='unsaved')
      compare.hidden=!two
      conflict.hidden=!(two&&s.comparing)
      compare.setAttribute('aria-expanded',String(!conflict.hidden))
      setText(compare,conflict.hidden?'Compare':'Close')
      if(!conflict.hidden)setText(copy,s.row.current.text||'The saved copy is empty.')
      const remaining=MAX_ESSAY_LENGTH-text.length
      let note=s.notice
      if(remaining<0)note='Shorten your draft to '+limit+' characters to save it.'
      else if(!note&&(state==='unsaved'||(two&&!local)))note='Your latest edits are only in this tab. Keep a copy before closing.'
      else if(!note&&remaining<=500)note=remaining.toLocaleString('en-US')+' characters left of '+limit+'.'
      warning.hidden=!note
      setText(warning,note)
    }
    // A recovery snapshot can come from another display. Only a local
    // keystroke or an explicit resolution makes this window its editor.
    const editedHere=s.editedHere
    if(s.last?.state===state&&s.last.text===text&&s.last.editedHere===editedHere)return
    s.last={state,text,editedHere}
    onStatus({index,text,state,editedHere})
  }

  // Reject a too-large paste as a whole. Native maxlength alone can
  // silently truncate a clipboard entry at the last available character.
  function guard(s,event,data){
    if(!data||event.isComposing)return
    const f=s.field
    const bad=invalid.test(data)
    if(!bad&&f.value.length-(f.selectionEnd-f.selectionStart)+data.replace(/\r\n?/g,'\n').length<=MAX_ESSAY_LENGTH)return
    event.preventDefault()
    s.notice=bad?badText:'This edit would exceed '+limit+' characters. Your draft is unchanged.'
    render(s)
  }
  function edit(s){
    s.editedHere=true
    const text=s.field.value
    if(invalid.test(text)){
      if(s.composing)return
      s.field.value=s.row.text
      s.notice=badText
      render(s)
      return
    }
    s.notice=''
    s.words=wordCount(text)
    clearTimeout(s.timer)
    if(text.length<=MAX_ESSAY_LENGTH){
      s.row=client.stash(s.row.index,text,s.row.version)
      if(!s.composing&&!s.row.current)s.timer=setTimeout(()=>save(s),650)
    }
    render(s)
  }

  // The store reconciles browser recovery text with the latest local
  // service revision, including keystrokes typed during the first read.
  function load(){
    if(loading)return loading
    loading=Promise.resolve().then(()=>client.load()).then(rows=>{
      for(const row of rows){
        const s=stages[row.index]
        if(s.writing||s.field.value.length>MAX_ESSAY_LENGTH)continue
        if(row.text!==s.field.value){
          s.field.value=row.text
          s.words=wordCount(row.text)
        }
        s.row=row
        s.failed=false
      }
    }).finally(()=>{
      loading=null
      for(const s of stages){
        render(s)
        if(!closed&&pending(s)&&!s.row.current&&!s.composing){
          clearTimeout(s.timer)
          s.timer=setTimeout(()=>save(s),650)
        }
      }
    })
    stages.forEach(render)
    return loading
  }

  async function save(s){
    if(loading)await loading
    clearTimeout(s.timer)
    if(s.writing){
      const changed=s.writing.text!==s.field.value
      await s.writing.done
      if(changed)return save(s)
      return
    }
    if(s.composing||s.field.value.length>MAX_ESSAY_LENGTH)return
    const {index,text,current,version}=s.row
    if(current||!pending(s))return
    if(!s.editedHere&&!client.recoveryCurrent(index))return
    s.comparing=false
    const done=client.save(index,text,version).then(row=>{
      // In-flight edits are rebased by the store. Only the editor owns
      // its value, even when a slower write finishes on another stage.
      if(row.text!==s.field.value&&s.field.value.length<=MAX_ESSAY_LENGTH){
        row=client.stash(index,s.field.value,row.version)
      }
      s.row=row
      s.failed=text===s.field.value&&pending(s)
    }).finally(()=>{
      s.writing=null
      render(s)
    })
    s.writing={text,done}
    render(s)
    return done
  }
  function select(stage,prompt){
    if(closed||!Number.isInteger(stage)||stage<0||stage>=stages.length)return
    if(stage!==active){
      const old=current(),wasEditing=document.activeElement===old.field
      save(old)
      old.field.hidden=true
      active=stage
      current().field.hidden=false
      root.scrollTop=0
      if(wasEditing)focus()
    }
    label.htmlFor=current().field.id
    setText(question,prompt||'What stood out to you in this reading?')
    render(current())
  }
  function focus(){
    if(!closed)current().field.focus({preventScroll:true})
  }
  async function flush(){await Promise.all(stages.map(s=>save(s)))}
  async function drafts(){
    if(loading)await loading
    return stages.map(s=>({index:s.row.index,version:s.row.version,state:stateFor(s),text:s.field.value}))
  }
  function destroy(){
    if(closed)return
    closed=true
    life.abort()
    root.remove()
    flush().finally(()=>client.destroy())
  }

  listen(root,'keydown',e=>{
    if(e.key==='Escape'||e.key==='Tab')return
    e.stopPropagation()
    if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==='s'){
      e.preventDefault()
      save(current())
    }
  })
  listen(compare,'click',()=>{
    const s=current()
    s.comparing=!s.comparing
    render(s)
    root.scrollTop=s.comparing?root.scrollHeight-root.clientHeight:0
  })
  listen(get('mine'),'click',()=>{
    const s=current()
    if(!s.row.current||s.writing)return
    // Accept exactly the revision shown in the comparison. If a newer
    // copy arrives before the write, the user gets a fresh choice.
    s.editedHere=true
    s.row=client.keep(active,s.field.value,s.row.current)
    s.comparing=false
    render(s)
    save(s)
    focus()
  })
  listen(get('theirs'),'click',()=>{
    const s=current()
    if(!s.row.current||s.writing)return
    s.row=client.accept(active,s.row.current)
    s.field.value=s.row.text
    s.words=wordCount(s.row.text)
    s.failed=s.comparing=false
    s.notice=''
    render(s)
    focus()
  })
  listen(retry,'click',()=>pending(current())?save(current()):load())
  listen(window,'online',()=>{if(!closed)load()})
  listen(window,'pagehide',flush)
  listen(document,'visibilitychange',()=>{if(document.hidden)flush()})
  label.htmlFor=current().field.id
  setText(question,'What stood out to you in this reading?')
  load()
  return {select,focus,flush,drafts,destroy}
}
