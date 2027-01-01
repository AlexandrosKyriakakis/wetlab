import './evidence-lens.css'
import {archive} from '../model.js'
import {illustrate} from '../scene/evidence.js'
import {icon,esc,btn} from './shared.js'
import refs from '../../references/evidence/index.json' with {type:'json'}

// The project vocabulary and the historical data are deliberately kept separate.
const modules=[
  {label:'Identity',title:'Making or sourcing',note:'Stage 0 in your project concerns making or sourcing a molecule. This case can link names only. There is no physical sample.',
    q:'What can two matching names establish?',options:['The records refer to the same molecule.','The contents of a bottle are verified.'],correct:0,
    feedback:'An identifier connects records. The record cannot show what is inside a particular container.'},
  {label:'Target',title:'Target binding and early ADME',note:'Your second question concerns binding and early drug behavior. Here a later regulatory document supplies the human ADME summary.',
    q:'Does a picture of binding explain where the molecule goes in the body?',options:['Yes. Binding tells the whole story.','No. Those are different kinds of evidence.'],correct:1,
    feedback:'Binding concerns an interaction with a target. ADME concerns absorption, distribution, metabolism and excretion.'},
  {label:'Cells',title:'Two-dimensional cell evidence',note:'This view concerns flat cell layers. The individual papers studied different samples, even where they discuss the same channel.',
    q:'Which observation belongs to the cell layer?',options:['An electrical signal across a sheet.','A change in the size of an enclosed space.'],correct:0,
    feedback:'An electrical signal can reflect the movement of charged particles. The enclosed space appears in the three-dimensional model.'},
  {label:'Tissue',title:'Three-dimensional tissue models',note:'A tissue model represents some features of the original tissue. The case compares different readouts and includes a separate report involving another variant.',
    q:'Can two models give different impressions of the response?',options:['No. They always agree.','Yes. The results can differ.'],correct:1,
    feedback:'The study reports a comparison where the change in size and the electrical signal told different stories.'},
  {label:'External review',title:'External animal study and oversight',note:'Your project places animal research with an outside partner and a human decision. This case reads a prior paper. It has no partner connection or approval mechanism.',
    q:'What does reaching Stage 4 in this simulation mean?',options:['A new study has approval.','All five categories have been reviewed.'],correct:1,
    feedback:'The original committee reviewed that particular study. The simulation neither approves new work nor predicts the outcome for a person.'}
]
const sourceLabels=['','EMA overview','FDA label','Liu et al.','Van Goor et al.','Anderson et al.','Green et al.','Variant study','PubChem']
const title='Ivacaftor · Stages 0–4'
const answers=[]
export function evidenceLens(index=0,onChoose=null,say=null){
  const dialog=document.createElement('dialog')
  dialog.id='evidence-lens'
  dialog.setAttribute('aria-label',title)
  dialog.innerHTML=`<header>
    <div>${icon('BookMarked',21)} <b>Discovery archive</b> <span>Ivacaftor &nbsp; / &nbsp; 8 sources</span></div>
    <div>${onChoose?`<button class="begin" data-do="review">Open experiment ${icon('ArrowUpRight',15)}</button>`:''}${btn('close','X','Close archive')}</div>
    </header>
    <main>
     <div class="evIntro">
       <div><small>RETROSPECTIVE CASE &nbsp; / &nbsp; NO LIVE STUDY</small><h1>What does the evidence tell us?</h1></div>
       <p>These are the five stages in your project. They group separate publications by question. They are distinct from clinical trial phases.</p>
     </div>
     <nav aria-label="Case stages"></nav>
     <section></section>
     <details class="evTimeline"><summary>${icon('History',16)} Why the years are out of order ${icon('ChevronDown',16)}</summary>
     <p>These records span different groups and years. Reading them in project order does not reconstruct one experiment or a drug development timeline.</p>
     <div>${[['2009','Airway cell study',2],['2012','Initial US approval recorded in label',1],['2019','Binding study',1],['2021','Nasal model study',3],['2021','Published rat study',4]].map(([date,t,i])=>`<button data-idx="${i}"><strong>${date}</strong>${t}<span>Stage ${i}</span></button>`).join('')}</div>
     </details>
     <footer>Reading exercise only. No sample, supplier, diagnosis, treatment decision or study approval. Original sources open outside the local archive.</footer>
    </main>`
  document.body.append(dialog)
  const find=s=>dialog.querySelector(s)
  const drawNav=()=>{
    find('nav').innerHTML=modules.map((m,i)=>`<button data-idx="${i}" aria-label="Stage ${i} · ${m.label}" aria-current="${index===i?'step':'false'}">
     <i>${answers[i]===m.correct?icon('Check',14):'0'+i}</i><span>${m.label}</span></button>`).join('')
  }
  function quiz(){
    const m=modules[index],attempt=answers[index]
    const score=modules.filter((m,i)=>answers[i]===m.correct).length
    find('.evQuiz').innerHTML=`<div><small>YOUR TURN</small><span class="score">${score} / 5 correct</span></div>
     <h3>${m.q}</h3>
     ${m.options.map((op,i)=>`<button data-answer="${i}" class="${attempt===i?i===m.correct?'right':'retry':''}">${icon(attempt===i?i===m.correct?'Check':'RotateCcw':'CircleDot',14)} ${op}</button>`).join('')}
     <div role="status">${attempt==null?'':`<p>${attempt===m.correct?'Correct. ':'Try again. '}${m.feedback}</p>`}</div>
     <div class="evLast"><button data-do="reset">Reset practice</button>
     ${score===5?`<strong>Five questions answered ${icon('CheckCheck',14)}</strong>`:`<button class="evNext" data-idx="${index<4?index+1:modules.findIndex((a,i)=>answers[i]!==a.correct)}">${index<4?'Next stage':'Revisit a question'} ${icon('ArrowRight',15)}</button>`}</div>`
    drawNav()
  }
  function show(n){
    index=Math.max(0,Math.min(4,n))
    const c=archive[index],m=modules[index]
    const sources=c.sources.map(id=>refs.find(r=>r.id===id))
    find('section').innerHTML=`<div class="evIllustration">
     <canvas width="1280" height="720" role="img" aria-label="Stage ${index} · ${esc(c.question)}"></canvas>
     <div class="evCaption"><small>YOUR PROJECT &nbsp; / &nbsp; STAGE ${index}</small><h3>${m.title}</h3><p>${m.note}</p></div>
     <details class="evCitations"><summary>${icon('BookOpen',15)} Original sources (${sources.length}) ${icon('ChevronDown',15)}</summary>
      ${sources.map(r=>`<a href="${esc(r.pageUrl||r.url)}" target="_blank" rel="noopener noreferrer"><strong>${esc(sourceLabels[+r.id.slice(-2)])} ${icon('ArrowUpRight',14)}</strong>${esc(r.title)}<span>${esc(r.locator)}</span></a>`).join('')}</details>
     </div>
     <div class="evReading">
       <div class="evLine"><small>PUBLISHED FINDINGS &nbsp; / &nbsp; STAGE ${index}</small>
       ${say?btn('read','Volume2','Read this finding'):''}</div>
       <h2>${c.question}</h2><p>${c.finding}</p><p>${c.why}</p>
       <div class="evLimit">${icon('Info',17)}<p>${c.limit}</p></div>
       <div class="evQuiz"></div>
     </div>`
    illustrate(find('canvas').getContext('2d'),index)
    quiz()
    find('main').scrollTop=0
  }
  function close(){
    say?.stop()
    dialog.close()
    dialog.remove()
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()})
  dialog.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return
    say?.stop()
    show((index+(e.key==='ArrowLeft'?4:1))%5)
    find('nav [aria-current=step]').focus({preventScroll:true})
    e.preventDefault()
  })
  dialog.onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    if(b.dataset.idx!=null){say?.stop();show(+b.dataset.idx);return}
    if(b.dataset.answer!=null){
      answers[index]=+b.dataset.answer
      quiz()
      find('[data-answer="'+answers[index]+'"]').focus({preventScroll:true})
      find('.evLast').scrollIntoView({block:'nearest'})
      return
    }
    const act=b.dataset.do
    if(act==='read')say?.speak(archive[index].finding+' '+archive[index].limit,true,'tour')
    if(act==='review'){close();onChoose?.({mode:'archive'})}
    if(act==='close')close()
    if(act==='reset'){answers.length=0;quiz()}
  }
  dialog.showModal()
  show(index)
  return dialog
}
