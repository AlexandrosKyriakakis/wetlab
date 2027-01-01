import {floatLayer} from './cursor.js'
import {esc} from '../ui/shared.js'
import {isRange,isText} from './focus.js'

function guide(id,detail,el){
  switch(id){
    case 'grip':return ['Handle','L Move','✚ Fine','X Open / close','A Keep','B Cancel']
    case 'pointer':return ['Pointer','L Aim','A Hold to drag','LT Fine','R Scroll','B Exit']
    case 'voice':return ['Voice','A Ask','B Cancel']
    case 'assembly':return ['Parts','L Spread','R Orbit','LB/RB Part','X Separate / join','Y Isolate','LS Inspect']
    case 'study':return ['Model','R Orbit','LT/RT Zoom','LB/RB Part','X Parts / scale','Y Photo / drawing']
    case 'worktop':return ['Worktop','A Place / use','L Move','LB/RB Rotate','LT Fine','X Hold','RS Undo']
    case 'inHand':return ['In hand','L Move','R Rotate','LT/RT Distance','LB/RB Object','X Set down','Y Iris']
    case 'productDialog':return ['Register','LB/RB Previous / next','X Rotate','Y Find','R Scroll']
    case 'library':return ['Sources','LB/RB Record','X Preview','Y Search','R Scroll']
    case 'drawingIndex':return ['Drawings','✚ Choose','Y Search','A Open','R Scroll']
    case 'drawing':return ['Drawing','R Pan','LT/RT Zoom','LB/RB Sheet','X Ruler','Y Notes']
    case 'lifeSize':return ['At scale','R Move','X Pan / rotate','RS Reset']
    case 'matchPhoto':return ['Photo match','R Adjust','LT/RT Zoom','X Wipe','Y Blend']
    case 'ocular':return ['Eyepiece','R Pan','LT/RT Zoom','X Ruler','A Mark','RB Compare']
    case 'microscopy':return ['Comparison','R Pan','LT/RT Zoom','LB/RB Split','X Wipe / pair','Y Grain']
    case 'skyRoom':return ['360°','R Pan','A Probe','LB/RB View','X Labels','Y Details']
    case 'walkLesson':return ['Reading walk','✚ Choose','A Select','Y Iris']
    case 'firstVisit':return detail==='iris'?['Ask Iris','A Choose','Y Type','X Speak','R Scroll']:['Visit','A Choose','X Notes','Y Iris','R Scroll']
    case 'readingRoom':return detail==='iris'?['Ask Iris','A Choose','Y Type','X Speak','R Scroll']:
      detail==='medicine'?['Lesson','R Pan','LT/RT Zoom','X Play / pause','Y Ask']:
      detail==='seats'?['Reading seat','R Look','LT/RT Zoom','X Write','Y Iris']:
      detail==='reel'?['Film','✚ Choose','X Play / pause','R Scroll']:
      detail==='images'?['Images','R Pan','LT/RT Zoom','LB/RB View','RS Fit']:
      detail==='write'?['Essay','✚ Choose','X Write','Y Iris','R Scroll']:
      ['Study','✚ Choose','X Write','Y Iris','R Scroll']
    case 'visitBook':return ['Notebook','LB/RB Stage','Y Write','A Select','R Scroll']
    case 'panel':{
      if(detail==='chat')return ['Ask Iris','✚ Select','A Choose','Y Type','X Speak','R Scroll']
      if(detail==='inspect')return ['Inspect','✚ Choose','X Parts / model','Y Iris','LB/RB Station','R Scroll']
      if(detail==='tour')return ['Tour','✚ Choose','A Select','LB/RB Stop','Y Iris','R Scroll']
      if(detail==='props')return ['Objects','✚ Choose','A Select','←/→ Copy','R Scroll']
      if(detail==='catalog')return ['Equipment','✚ Choose','A Inspect','Y Find','R Scroll']
      break
    }
    case 'journal':return detail==='board'?['Iris','A Choose','Y Type','X Speak','R Scroll','☰ Study']:
      detail==='gallery'?['Pictures','X Zoom','R Pan','LB/RB Scene','Y Iris','☰ Study']:
      detail==='review'?['Review','✚ Choose','A Open','R Scroll','☰ Study']:
      detail==='voice'?['Voice','A Send','B Cancel']:
      ['Study','A Play / select','LB/RB Scene','X Write','Y Iris','☰ Study']
    case 'plan':return ['Floor plan','✚ Choose','A Inspect','B Walk']
    case 'measure':return ['Measure','A Mark point','X Undo','B Close']
    case 'panoGridTest':return ['Alignment','✚ Adjust','A Done','B Return']
    case 'remote':return [detail,'✚ Choose','A Select','B Back','View Center']
  }
  return ['Controls','✚ Choose','A Select','R Scroll']
}
const token=s=>s.includes(' ')?'<span><b>'+esc(s.slice(0,s.indexOf(' ')))+'</b>'+esc(s.slice(s.indexOf(' ')+1))+'</span>':'<span>'+esc(s)+'</span>'
export function coach(){
  const layer=floatLayer('padCoach'),node=layer.node
  let key='',next=0
  function hide(){layer.hide();key='';next=0}
  function show(scope,el,now,note='',override=''){
    if(now<next&&!note)return
    next=now+95
    const {detail,modal}=scope,id=override||scope.id
    const [label,...bindings]=guide(id,detail,el)
    const range=isRange(el)
    if(range)bindings.unshift('←/→ Change')
    else if(isText(el))bindings.unshift('A Type')
    if(!['pointer','grip','voice','panoGridTest','measure','remote'].includes(id)){
      bindings.push('View Actions')
      if(!bindings.some(s=>s.startsWith('B ')))bindings.push('B Back')
    }
    const line=note||''
    const fingerprint=[id,line,label,...bindings].join('|')
    if(fingerprint!==key){
      key=fingerprint
      node.innerHTML='<div class="pcBind"><strong>'+esc(label)+'</strong>'+bindings.map(token).join('')+'</div>'
      if(line){
        const live=document.createElement('div')
        live.textContent=line;live.className='pcNow';node.prepend(live)
      }
    }
    layer.show(modal)
    const rect=el?.isConnected?el.getBoundingClientRect():null
    node.classList.toggle('pcRaised',!!(rect&&rect.bottom>innerHeight-86&&rect.top>innerHeight*.65))
  }
  return {show,hide}
}
