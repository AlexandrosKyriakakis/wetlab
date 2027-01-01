import {arrows,enabled,titleOf,change,stickKeys,vector,isText} from './focus.js'

const latin=['qwertyuiop','asdfghjkl','zxcvbnm,?.']
const greek=['ςερτυθιοπ','ασδφγηξκλ','ζχψωβνμ,;.']
const symbols=['1234567890','-+*/=()#%:','"@&!_<>;,.']
const accents=['άέήίόύώϊϋΐ','°µ²³×÷±≤≥·',"[]{}^€'$?!"]
const layers=[latin,symbols,greek,accents]
// DOM positions are UTF-16 offsets, but cursor moves and deletion follow
// complete characters, including accented Greek and joined emoji.
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null
function caret(v,i,dir){
  if(!segmenter)return dir<0?i-([...v.slice(0,i)].at(-1)?.length||0):i+([...v.slice(i)][0]?.length||0)
  const unit=segmenter.segment(v).containing(dir<0?i-1:i)
  return unit?(dir<0?unit.index:unit.index+unit.segment.length):i
}
export function replaceText(value,start,end,key,limit=Infinity){
  if(key==='delete'&&start===end)start=caret(value,start,-1)
  const insert=key==='delete'?'':key
  const next=value.slice(0,start)+insert+value.slice(end)
  return next.length>limit?null:{value:next,point:start+insert.length}
}
const isQuestion=el=>!!el.form?.matches('#ask,.rrAsk,.vvInput,#form,.oiAsk,#deskAsk,[data-iris-form]')||el.matches('#query')
const content=el=>el.isContentEditable?el.textContent:el.value
export function padKeyboard({onOpen=()=>{},onClose=()=>{},onCommit=()=>{},token=()=>null}={}){
  const sheet=document.createElement('dialog')
  sheet.id='padType'
  sheet.setAttribute('aria-labelledby','padTypeName')
  sheet.dataset.padUi=''
  sheet.innerHTML=`<div class="pcTop"><div><div class="pcCap">Controller &nbsp; / &nbsp; Text</div>
    <h2 id="padTypeName"></h2></div><button type="button" class="pcClose" aria-label="Cancel typing">×</button></div>
    <div class="pctDraft"><textarea rows="2" class="pctField" aria-label="Draft" spellcheck="false" autocomplete="off"></textarea>
    <div class="pctStatus"><span role="status"></span><small></small></div></div>
    <div class="pctKeys"></div>
    <div class="pcFooter"><span><b>A</b> Type</span><span><b>X</b> Delete</span><span><b>Y</b> Space</span>
      <span><b>LB RB</b> Caret</span><span><b>LT</b> Layout</span><span><b>RT</b> Shift</span>
      <span><b>B</b> Cancel</span><span><b>☰</b> <em></em></span></div>`
  const q=s=>sheet.querySelector(s)
  const input=q('textarea'),keys=q('.pctKeys'),message=q('[role=status]'),stick=stickKeys()
  let field=null,original='',lock,done='',layer=0,upper=false,row=0,column=0,rows=[],heldZoom=0,limit=Infinity
  const multi=()=>field?.matches('textarea,[contenteditable=true]')
  function status(s=''){
    message.textContent=s
    q('small').textContent=input.value.length+(Number.isFinite(limit)?' / '+limit:' characters')
  }
  function mark(){
    const buttons=[...keys.children[row].children]
    column=(column+buttons.length)%buttons.length
    keys.querySelector('[data-chosen]')?.removeAttribute('data-chosen')
    buttons[column].dataset.chosen=''
    buttons[column].scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
  }
  function render(){
    const numbers=field.type==='number'
    rows=layers[layer].map(r=>[...r].map(c=>upper?c.toUpperCase():c))
    rows.push(['layout','shift','space',multi()?'enter':numbers?'-':"'",'delete','done'])
    const caption={layout:['123','ΑΒΓ','ά µ','ABC'][layer],shift:upper?'⇧ On':'⇧',space:'Space',enter:'↵',delete:'⌫',done}
    keys.replaceChildren(...rows.map((list,r)=>{
      const el=document.createElement('div')
      for(const [c,key] of list.entries()){
        const b=document.createElement('button')
        b.type='button';b.dataset.key=key;b.textContent=caption[key]||key
        b.onclick=()=>{row=r;column=c;mark();apply(key)}
        el.append(b)
      }
      return el
    }))
    mark()
  }
  function close(saved=false){
    if(!sheet.open)return
    sheet.close();sheet.remove()
    input.value='';field=null;original='';lock=null
    onClose(saved)
  }
  function commit(){
    const el=field,v=input.value
    if(!el||!enabled(el)||el.readOnly||token(el)!==lock||content(el)!==original){
      status('This field changed. Cancel and reopen it to keep the latest version.')
      return
    }
    if(v.length>limit){status('Shorten the text to fit.');return}
    if(isQuestion(el)&&!v.trim()){status('Type a question first.');return}
    if(el.type==='number'&&v!==''&&(!Number.isFinite(Number(v))||!v.trim())){status('Enter a number.');return}
    const send=isQuestion(el),form=el.form
    const pos=input.selectionStart
    close(true)
    if(!el.isConnected)return
    if(v!==content(el)){
      const init={bubbles:true,inputType:'insertReplacementText',data:v}
      if(!el.dispatchEvent(new InputEvent('beforeinput',{...init,cancelable:true})))return
      if(el.isContentEditable)el.textContent=v
      else el.value=v
      try{el.setSelectionRange(pos,pos)}catch{}
      el.dispatchEvent(new InputEvent('input',init))
      if(el.isConnected)change(el,'change')
    }
    if(el.isConnected)el.blur()
    if(send&&form?.isConnected&&el.isConnected&&!el.disabled){
      const submit=form.querySelector('[type=submit]')
      if(!submit?.disabled)form.requestSubmit()
    }
    onCommit(el,send)
  }
  function apply(key){
    if(!sheet.open)return
    if(key==='done')return commit()
    if(key==='layout'){layer=(layer+1)%layers.length;upper=false;return render()}
    if(key==='shift'){upper=!upper;return render()}
    const text=key==='space'?' ':key==='enter'?'\n':key
    const next=replaceText(input.value,input.selectionStart,input.selectionEnd,text,limit)
    if(!next){status('Character limit reached.');return}
    input.value=next.value
    input.focus({preventScroll:true})
    input.setSelectionRange(next.point,next.point)
    input.scrollTop=input.scrollHeight
    if(upper&&key!=='delete'){upper=false;render()}
    status()
  }
  function open(el){
    if(!enabled(el)||!isText(el)||el.readOnly||sheet.open)return false
    onOpen(el)
    field=el;lock=token(el);original=content(el)||''
    const pos=el===document.activeElement&&el.selectionStart!=null?[el.selectionStart,el.selectionEnd]:[original.length,original.length]
    done=isQuestion(el)?'Send':'Done'
    limit=el.maxLength>=0?el.maxLength:Infinity
    if(limit<Infinity)input.maxLength=limit
    else input.removeAttribute('maxlength')
    q('h2').textContent=done==='Send'?'Ask Iris':(titleOf(el)||'Edit text').slice(0,50)
    q('.pcFooter em').textContent=done
    input.value=original
    input.placeholder=el.placeholder||''
    sheet.classList.toggle('pcLong',!!multi())
    column=row=0;layer=el.type==='number'?1:0;upper=false;heldZoom=0
    document.body.append(sheet);sheet.showModal()
    render();input.focus({preventScroll:true});input.setSelectionRange(...pos)
    status()
    stick.reset()
    return true
  }
  function press(k){
    if(k==='b')return close()
    if(k==='menu')return commit()
    if(k==='a')return apply(rows[row][column])
    if(k==='x')return apply('delete')
    if(k==='y')return apply('space')
    if(k==='lb'||k==='rb'){
      const pos=k==='lb'?caret(input.value,input.selectionStart,-1):caret(input.value,input.selectionEnd,1)
      input.setSelectionRange(pos,pos)
      return
    }
    if(arrows.includes(k)){
      const [x,y]=vector[k]
      if(y){
        const fraction=(column+.5)/rows[row].length
        row=(row+y+rows.length)%rows.length
        column=Math.floor(fraction*rows[row].length)
      }else column+=x
      mark()
    }
  }
  function move(p,now,dt){
    const k=stick.step(p.x,p.y,now)
    if(k)press(k)
    if(p.ry)input.scrollBy(0,p.ry*dt*370)
    if(Math.abs(p.zoom)<.2)heldZoom=0
    else if(Math.abs(p.zoom)>.55&&!heldZoom){heldZoom=1;apply(p.zoom>0?'shift':'layout')}
  }
  q('.pcClose').onclick=()=>close()
  sheet.addEventListener('cancel',e=>{e.preventDefault();close()})
  keys.addEventListener('mousedown',e=>e.preventDefault())
  input.addEventListener('input',()=>status())
  sheet.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return
    e.stopPropagation()
    if(e.key==='Escape'){e.preventDefault();close()}
    if(e.target===input&&e.key==='Enter'&&!multi()&&!e.isComposing){e.preventDefault();commit()}
  })
  return {open,press,move,close,get active(){return sheet.open}}
}
