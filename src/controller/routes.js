import {guide} from '../guide.js'
import {screenIndex} from '../panorama/row.js'
import {visible} from './focus.js'
import {screenItems} from './deck.js'

// Keep the original route at the start, then include the rest of the exhibit
// guide. All dispatch goes through the room's existing commands and policies.
export const stations=[...new Set(['room','arm','rack','reader','water','microscope','tubes','carousel','fridge','incubator','sink','desk','terminal',...Object.keys(guide)])]
const paths=[
  ['start','Start',[
    ['catalog','Equipment','Inspect every station','Box'],
    ['full-visit/full','Full visit with Iris','Lessons, study and writing','Footprints'],
    ['products','Equipment register','Browse by brand and model','ListChecks'],
    ['chat','Ask Iris','Questions, voice and text','Sparkles'],
    ['props','Pick up an object','Browse individual items','Hand'],
    ['arrange','Worktop','Place, rotate and move objects','Move3d'],
    ['cutaway','Room cutaway','Separate and rejoin the room','Layers'],
    ['oncology','Reading room','Study, figures and essays','BookOpen']
  ]],
  ['learn','Learn',[
    ['full-visit/full','Full visit','Start or rejoin the guided visit','Play'],
    ['full-visit','First visit','Enter at the room introduction','Footprints'],
    ['tour-0','Tour stops','Short lessons and practice questions','BookMarked'],
    ['visit-open','Resume a stop','Continue the walking tour','History'],
    ['first-visit','Walk with Iris','Guided walk with narration','AudioLines'],
    ['oncology','Reading room','Chapters, notes and saved studies','BookOpen'],
    ['medicine','Illustrated study','Read with the diagrams','ChartNoAxesCombined'],
    ['reel','Study film','Watch or jump to a chapter','Play'],
    ['images','Image atlas','Inspect the figures','GalleryHorizontalEnd'],
    ['seats','Reading seats','Explore the 360° views','Orbit'],
    ['lens-archive','Evidence 0–4','Review and check your understanding','ListChecks'],
    ['glossary','Glossary','Search the terminology','BookOpen'],
    ['sources','Sources','Read the reference library','LibraryBig'],
    ['chat','Ask Iris','Suggestions or your own question','Sparkles']
  ]],
  ['tools','Objects',[
    ['products','Equipment register','Find a model or part','Package'],
    ['catalog','Equipment','Visit a station in the room','Box'],
    ['props','Object collection','Choose the exact copy','Hand'],
    ['hold','Inspect in hand','Turn an object over','Move3d'],
    ['arrange','Worktop','Move and compare items','PanelBottomOpen'],
    ['cutaway','Room cutaway','Explode the model into layers','Layers3'],
    ['drawings','Technical drawings','Inspect dimensions and views','PencilRuler'],
    ['measure','Measure surfaces','Mark two points in the room','Ruler'],
    ['lens-micro','Microscope','Explore a reference image','Search'],
    ['eyepiece','Eyepiece','Explore, compare and measure','Aperture'],
    ['observe','Virtual camera','Look through a second camera','PictureInPicture2'],
    ['sources','Reference library','Open a source or preview','LibraryBig']
  ]],
  ['simulate','Simulation',[
    ['experiments','Experiments','Review the available examples','FlaskConical'],
    ['admin','Simulation console','Controls and run status','Activity'],
    ['lens-optics','Optics','Explore filter measurements','Aperture'],
    ['lens-water','Water and light','View the calculated spectrum','Waves'],
    ['lens-density','Density','Compare equal volumes','Box'],
    ['lens-archive','Evidence viewer','Browse the study stages','BookOpen'],
    ['depth','Optical depth','View the search controls','Telescope'],
    ['investigate','Investigation','Explore a question','Search'],
    ['log','Run log','Read earlier results','History'],
    ['chat','Ask Iris','Ask about the current step','Sparkles']
  ]],
  ['room','Room',[
    ['home','Entrance','Return to your starting view','House'],
    ['plan','Floor plan','Locate a station','Map'],
    ['sphere','360° views','Visit a rendered viewpoint','Orbit'],
    ['pins','Markers','Show or hide station labels','MapPin'],
    ['voice','Narration','Toggle spoken explanations','Volume2'],
    ['sound','Room sound','Toggle ambient audio','AudioLines'],
    ['help','Visitor guide','Settings and shortcuts','CircleHelp'],
    ['hide','Room interface','Show or hide the HUD','Eye']
  ]]
]
export function action(id,label,note,svg,run){return {id,label,note,icon:svg,run}}
export function groupsFor(scope,ctx){
  const {dispatch,peer,links=[],showPointer,settings,here,returnRoom}=ctx
  const global=['walk','panel','plan','dock','walkLesson','watchWindow'].includes(scope.id)
  const make=([id,label,note,svg])=>action(id,label,note,svg,()=>dispatch(id))
  const groups=global?paths.map(([id,label,items])=>({id,label,items:items.map(make)})):[]
  const list=scope.roots?.length?screenItems(scope.roots):[]
  const current=[...(here||[]),...list]
  if(current.length)groups.unshift({id:'here',label:'On screen',items:current})
  if(global){
    groups.push({id:'visit',label:'Stations',items:Object.entries(guide).map(([id,v])=>
      make(['inspect-'+id,v.title,'Inspect station','LocateFixed']))})
  }
  const items=[action('controls','Controller settings','Test vibration or adjust feel','SlidersHorizontal',settings),
    action('cursor','Precision pointer','Move with the left stick and hold A to drag','MousePointer2',showPointer)]
  const screens=window.monetaPano?.screens
  if(global&&window.monetaPano){
    items.push(action('calibrate','Align displays','View the Panorama controls','Scan',()=>window.monetaPano.calibrate()))
    if(!screens)items.push(action('below','MacBook view','Switch camera and operator desk','PanelBottomOpen',()=>window.monetaPano.toggleBelow()))
  }
  const sides=screens?links.filter(id=>id!=='center').sort((a,b)=>screenIndex(a,screens)-screenIndex(b,screens)):['below','left','right']
  if(peer)for(const role of sides)if(links.includes(role)){
    items.push(action('screen-'+role,screens?'Screen '+screenIndex(role,screens):role==='below'?'MacBook':role==='left'?'Left display':'Right display',
      'Control this screen · View to return','PictureInPicture2',()=>peer(role)))
  }
  if(returnRoom)items.push(action('return','Return to journal','Leave the 3D room','BookOpen',returnRoom))
  groups.push({id:'display',label:'Controls',items})
  return groups
}

// Visible scope is the only destination. Nested editors and comparison views
// own the pad even if an outer dialog also remains open.
export const $=s=>document.querySelector(s)
export const rendered=s=>[...document.querySelectorAll(s)].find(visible)
const mode=(id,root,detail='',modal=null)=>({id,root,roots:(Array.isArray(root)?root:[root]).filter(Boolean),detail,modal})
export function scopeOf(w={},peer=false){
  const voice=rendered('#voiceQuestion:not([hidden]), #readingVoice:not([hidden])')
  if(voice)return mode('voice',voice)
  const grid=rendered('#panoGridTest:not([hidden])')
  if(grid)return mode('panoGridTest',grid)
  const dialogs=[...document.querySelectorAll('dialog[open]:not([data-pad-ui]):not(#inHand):not(#padSheet)')].filter(visible)
  const top=dialogs.findLast(r=>r.contains(document.activeElement))||dialogs.at(-1)
  if(top){
    const id=top.id||[...top.classList][0]||'dialog'
    const sub=id==='study'&&[...top.querySelectorAll('#matchPhoto,#lifeSize,.photoLoupe[open]')].find(visible)
    if(sub)return mode(sub.id||'photoLoupe',sub,'',top)
    if(id==='drawing'){
      const index=top.querySelector('.diResults')
      if(visible(index))return mode('drawingIndex',index,'',top)
    }
    if(id==='ocular')return mode(id,top,top.dataset.rule==='true'?'ruler':'view',top)
    const detail=id==='readingRoom'?
      visible(top.querySelector('.rrSeatIris'))?'iris':
      visible(top.querySelector('.rrMedicine'))?'medicine':
      visible(top.querySelector('.rrSurround'))?'seats':
      visible(top.querySelector('.rrReel'))?'reel':
      visible(top.querySelector('.ri-atlas'))?'images':top.dataset.tab:
      id==='firstVisit'?top.dataset.tab:''
    return mode(id,top,detail,top)
  }
  const lib=rendered('#library')
  if(lib){
    const zoom=rendered('#library .lib-zoom')
    return mode(zoom?'libZoom':'library',zoom||lib)
  }
  if(peer){
    const peers=['#referenceScreen','#operatorDesk','#readingWalk','#skyRoom'].map(rendered).filter(Boolean)
    return mode('peer',peers)
  }
  const sphere=w.sphere?.active&&$('#skyRoom')
  if(sphere)return mode('skyRoom',sphere)
  const box=rendered('#panel:not([hidden])')
  if(box)return mode('panel',box,box.dataset.type)
  const hand=rendered('#inHand[open]')
  if(hand)return mode('inHand',hand)
  if(w.plan)return mode('plan',[$('#points'),$('#planInfo'),$('#nav')])
  const walking=rendered('#readingWalk')
  if(walking)return mode('walkLesson',walking)
  return mode('walk',[])
}
export function dockScope(){
  return mode('dock',['#dock','#side','#top','#points','#guideBar','#watchWindow','#reveal'].map(rendered).filter(Boolean))
}
export function primary(scope){
  const map={
    panel:{chat:'.prompts [data-query],#ask input',catalog:'.catalogRow',props:'[data-prop=hold]',inspect:'[data-do=study],[data-do=assembly],[data-do=act-0]',tour:'.tourNav button,[data-do^=answer-]',glossary:'input',help:'#controllerOpen',experiments:'select,input',admin:'[data-do=cue-list]'}[scope.detail],
    firstVisit:scope.detail==='iris'?'.vvChoices button,.vvInput input':'[data-vv=begin],[data-vv=play],[data-vv=notes]',
    readingRoom:scope.detail==='iris'?'.rrSuggestions button,.rrAsk input':'[data-med=begin],[data-med=play],[data-place=iris],[data-rr=tab-watch],.rrReel video',
    productDialog:'[data-item][aria-current=true]',assembly:'[data-layer=toggle]',study:'[data-do=assembly],[data-do=next],[data-do=turn]',
    worktop:'[data-top=take-0]',visitBook:'[data-stage][aria-pressed=true],.ew-field',plan:'[data-pin]',library:'.lib-results button',drawingIndex:'input',drawing:'[data-di=next]',panoCal:'input',
    peer:'[data-stage],[data-do=chat],[data-rr=tab-essays],button'
  }
  return map[scope.id]
}
