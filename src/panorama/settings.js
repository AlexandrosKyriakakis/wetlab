import './settings.css'
import {deskLayout,coverage,centerHeight,deskMeasurements} from './projection.js'
import {icon} from '../ui/shared.js'
import {screenIndex} from './row.js'
const options=[
 ['distance','Eye to center screen',300,1200,5,'cm'],
 ['fold','Left screen turned inward',0,80,1,'°'],
 ['rightFold','Right screen turned inward',0,80,1,'°'],
 ['gap','Gap between active edges',0,60,1,'mm'],
 ['rise','Eyes above center (+) or below (−)',-150,150,5,'mm'],
 ['drop','Space above MacBook',0,350,5,'mm'],
 ['advance','MacBook closer than center screen',-100,250,5,'mm'],
 ['tilt','MacBook tilt from vertical',0,80,1,'°'],
 ['shift','MacBook offset to the right',-250,250,5,'mm']
]
const presets={
 flat:{...deskLayout,fold:0,rightFold:0,distance:620},
 desk:{...deskLayout},
 wrap:{...deskLayout,distance:525,fold:60,rightFold:60},
 wide:{...deskLayout,distance:315},
}
const screens=['left','center','right','below']
const label=['Left','Center','Right','MacBook']
const degrees=angle=>Math.round(angle)+'°'
const setting=(v,u)=>u==='cm'?(v/10).toFixed(1)+' cm':v+(u==='°'?'':' ')+u
function diagram(p){
  const left=p.fold*Math.PI/180,right=p.rightFold*Math.PI/180
  const w=centerHeight*16/9
  const lx=w*Math.cos(left),ly=w*Math.sin(left)
  const rx=w*Math.cos(right),ry=w*Math.sin(right)
  const l=-w/2-p.gap
  const r=-l
  const outer=Math.max(360,r+lx,r+rx)
  const range=Math.max(outer*2+165,(Math.max(p.distance,ly,ry)+195)*2.1)
  const color='#74e8c9'
  return `<svg aria-label="Top view of the monitors and viewer" role="img" viewBox="${-range/2} -64 ${range} ${range/2.1}">
    <path d="M0 ${p.distance}L${l-lx} ${ly}L${l} 0H${r}L${r+rx} ${ry}Z" fill="#67f4d00f"/>
    <path d="M${l-lx} ${ly}L0 ${p.distance}L${r+rx} ${ry} M${l} 0L0 ${p.distance}L${r} 0" fill="none" stroke="#77e6ce75" stroke-width="4" stroke-dasharray="14 14"/>
    <path d="M${l-lx} ${ly}L${l} 0 M${-w/2} 0H${w/2} M${r} 0L${r+rx} ${ry}" stroke="${color}" fill="none" stroke-width="24" stroke-linecap="round"/>
    <circle cx="0" cy="${p.distance}" r="49" fill="#67f4d018" stroke="#bce5ef66" stroke-width="6"/><circle cx="0" cy="${p.distance}" r="21" fill="white"/>
    </svg>`
}
function rowSettings({dialog,chip,config,change,stats,peers,resetZoom,testGrid}){
  const {screen,screens}=stats()
  dialog.innerHTML=`<header><div><small>MONETA &nbsp;/&nbsp; SCREEN ${screen} OF ${screens}</small>
    <h2>Align your screens</h2></div><button data-done aria-label="Close settings">${icon('X',19)}</button></header>
    <div class="panoGrid"><div>
      <div class="panoChart"><span>Connected</span><strong data-count></strong>
        <div class="panoStatus"></div></div>
      <p class="panoFoot">Place windows from left to right by number. Use the same window size on each screen. Keep every window visible and focus screen ${screen} to use a controller.</p>
    </div><div>
      <label for="pano-distance">Field of view <output></output></label>
      <input type="range" id="pano-distance" min="16" max="58" step="1">
      <p class="panoFoot">Adjust the vertical angle for all screens. Check that lines meet at each edge.</p>
      <div class="panoHelp"><button data-testgrid>${icon('Scan',17)} Alignment grid</button>
        <button data-zoom>Reset zoom <kbd>0</kbd></button></div>
      <label>Render quality</label>
      <div class="panoToggle">${['smooth','balanced','native','auto'].map((k,i)=>`<button data-size="${k}">${['Smooth','Balanced','4K','Auto'][i]}</button>`).join('')}</div>
      <p class="panoFoot">Each screen renders the room separately. Choose Smooth if movement slows down.</p>
    </div></div>
    <footer><span><b>H</b> hides controls</span>
      <div><button data-reset>Reset</button><button class="panoDone" data-done>Done ${icon('Check',15)}</button></div></footer>`
  document.body.append(dialog)
  const find=sel=>dialog.querySelector(sel)
  const angle=find('input')
  let previous=''
  function update(){
    const data=stats(),p=config(),seen=data.links
    const count=seen.length+'/'+screens
    chip.querySelector('span').textContent=count+' · '+degrees(data.coverage.horizontal)
    if(!dialog.open)return
    find('[data-count]').textContent=count
    const index=id=>screenIndex(id,screens)
    const rows=seen.sort((a,b)=>index(a)-index(b)).map(id=>{
      const lead=id==='center'
      const pixels=(lead?data:peers().get(id))?.buffer
      const resolution=Array.isArray(pixels)&&pixels.length===2&&pixels.every(Number.isFinite)?pixels.join(' × '):'Linked'
      return `<div class="joined"><i></i><b>Screen ${index(id)}${lead?' · Controls':''}</b><span>${resolution}</span></div>`
    }).join('')
    if(rows!==previous){find('.panoStatus').innerHTML=rows;previous=rows}
    const fov=coverage(p).vertical
    angle.value=Math.round(fov)
    find('output').value=degrees(fov)
    for(const el of dialog.querySelectorAll('[data-size]'))el.setAttribute('aria-pressed',String(el.dataset.size===p.resolution))
  }
  function open(){
    if(dialog.open)return dialog.close()
    if(document.querySelector('dialog[open],#library'))return
    dialog.showModal();update()
  }
  chip.onclick=open
  dialog.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='p'){e.preventDefault();dialog.close()}})
  angle.oninput=()=>{
    change({...config(),distance:centerHeight/2/Math.tan(angle.valueAsNumber*Math.PI/360)})
    update()
  }
  dialog.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    const args=button.dataset
    if('done' in args)return dialog.close()
    if('zoom' in args){resetZoom();return dialog.close()}
    if('testgrid' in args){dialog.close();testGrid();return}
    if('reset' in args){change({...config(),distance:550,resolution:'smooth'});resetZoom()}
    if(args.size)change({...config(),resolution:args.size})
    update()
  }
  update()
  return {open,update}
}
export function settingsPanel({config,change,stats,peers,toggleBelow,resetZoom,testGrid,previewLean,tracking=()=>false}){
  const chip=document.createElement('button')
  chip.id='panoChip'
  chip.setAttribute('aria-label','Open panorama settings')
  chip.title='Panorama settings · P'
  chip.innerHTML=icon('SlidersHorizontal',16)+'<span></span><kbd>P</kbd>'
  document.querySelector('#hud').append(chip)
  const dialog=document.createElement('dialog')
  dialog.id='panoCal'
  dialog.setAttribute('aria-label','Screen alignment')
  if(config().screens)return rowSettings({dialog,chip,config,change,stats,peers,resetZoom,testGrid})
  dialog.innerHTML=`<header><div><small>MONETA &nbsp;/&nbsp; FOUR DISPLAYS</small>
  <h2>Align your view</h2></div><button data-done aria-label="Close settings">${icon('X',19)}</button></header>
  <div class="panoGrid"><div>
    <div class="panoChart"><span>Top view</span><strong></strong><div class="panoDiagram"></div>
      <div class="panoSpace"><span>Active width</span><b data-span></b><span>Outer edges forward</span><b data-inset></b></div>
      <button data-seat title="Aim both side panels at your eyes from the current distance"></button></div>
    <div class="panoStatus">${screens.map((k,i)=>`<div><i></i><b>${label[i]}</b><span data-role="${k}">Joining…</span></div>`).join('')}</div>
    <div class="panoFoot">Measure forward from the center screen’s plane. Match the physical angles to the preview. Wide moves only the virtual eye closer. Angles include the gaps at normal zoom.</div>
    <div class="panoHelp"><button data-testgrid>${icon('Scan',17)} Alignment grid</button><button data-zoom>Reset zoom <kbd>0</kbd></button>
      <button data-lean>${icon('Move',17)} Preview leaning</button>
      <p class="leanHelp">Hold <b>Z</b> with <b>← → ↑ ↓</b> to lean around an object. Use <b>W S</b> for depth. Release Z to return. <span data-native-lean hidden>In the app, <b>⌘ J</b> starts or stops optional camera tracking. <b>⌘ Y</b> resets the center.</span></p>
    </div>
  </div>
  <div>
   <label>Starting layout</label>
   <div class="panoToggle">${['desk','wrap','wide','flat'].map((k,i)=>`<button data-preset="${k}">${['My desk','60° arc','Wide','Flat'][i]}</button>`).join('')}</div>
   <button class="angleLink" data-link aria-pressed="true">${icon('Link2',15)} Match both side angles</button>
   ${options.map(([k,name,min,max,step,u],i)=>`${i===5?'<div class="panoBreak"></div>':''}
   <label for="pano-${k}">${name}<output data-output="${k}"></output></label>
   <input type="range" id="pano-${k}" data-param="${k}" min="${min}" max="${max}" step="${step}">`).join('')}
   <label>Render quality <output data-qnote></output></label>
   <div class="panoToggle">${['smooth','balanced','native','auto'].map((k,i)=>`<button data-size="${k}">${['Smooth','Balanced','4K','Auto'][i]}</button>`).join('')}</div>
   <label>MacBook screen <kbd>B</kbd></label><div class="panoToggle"><button data-desk="no">Extend the view</button><button data-desk="yes">Operator desk</button></div>
  </div></div>
  <footer><span><b>H</b> hides controls &nbsp;·&nbsp; <b>⌘ Q</b> quits Panorama</span>
    <div><button data-reset>Reset</button><button class="panoDone" data-done>Done ${icon('Check',15)}</button></div></footer>`
  document.body.append(dialog)
  const all=sel=>[...dialog.querySelectorAll(sel)],find=sel=>dialog.querySelector(sel)
  let last=''
  function update(){
    const p=config(),data=stats(),seen=data.links
    const a=coverage(p)
    find('[data-native-lean]').hidden=!window.webkit?.messageHandlers?.monetaStopMotion
    find('[data-lean]').disabled=tracking()
    chip.querySelector('span').textContent=seen.length+'/4 · '+degrees(data.coverage.horizontal)
    if(!dialog.open)return
    for(const [i,id] of screens.entries()){
      const row=find('[data-role="'+id+'"]'),here=seen.includes(id)
      const d=id==='center'?data:peers().get(id)
      row.parentElement.classList.toggle('joined',here)
      row.textContent=here?(id==='below'&&p.desk?'Operator desk':d?.buffer?.join(' × ')||'Linked'):'Waiting'
    }
    find('[data-link]').setAttribute('aria-pressed',String(p.linked))
    find('label[for="pano-fold"]').firstChild.textContent=p.linked?'Both screens turned inward':'Left screen turned inward'
    find('label[for="pano-rightFold"]').style.display=p.linked?'none':'flex'
    find('#pano-rightFold').hidden=p.linked
    const hash=JSON.stringify(p)
    if(hash===last)return
    last=hash
    const d=deskMeasurements(p)
    const length=mm=>(mm/10).toFixed(1)+' cm'
    find('.panoChart strong').textContent=degrees(a.horizontal)+' H  ×  '+degrees(a.vertical)+' V'
    find('[data-span]').textContent=length(d.width)
    find('[data-inset]').textContent=p.linked?length(d.left):length(d.left)+' / '+length(d.right)
    const seat=find('[data-seat]')
    seat.textContent=d.turn>80.5?'Seat fit exceeds 80°':'Fit both sides to seat · '+degrees(d.turn)
    seat.disabled=d.turn>80.5
    find('.panoDiagram').innerHTML=diagram(p)
    for(const [k,,,,,u] of options){
      find('#pano-'+k).value=p[k]
      find('[data-output="'+k+'"]').value=setting(p[k],u)
    }
    for(const el of all('[data-preset]'))el.setAttribute('aria-pressed',String(Object.entries(presets[el.dataset.preset]).every(([k,v])=>p[k]===v)))
    find('[data-qnote]').textContent=({smooth:'1920 × 1080',balanced:'2560 × 1440',native:'3840 × 2160',auto:'4K at rest · 1440p in motion'})[p.resolution]
    for(const el of all('[data-size]'))el.setAttribute('aria-pressed',String(el.dataset.size===p.resolution))
    for(const el of all('[data-desk]'))el.setAttribute('aria-pressed',String((el.dataset.desk==='yes')===p.desk))
  }
  function open(){
    if(dialog.open)return dialog.close()
    if(document.querySelector('dialog[open],#library'))return
    dialog.showModal();update()
  }
  chip.onclick=open
  dialog.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='p'){e.preventDefault();dialog.close()}})
  dialog.oninput=e=>{
    if(e.target.dataset.param){change({...config(),[e.target.dataset.param]:e.target.valueAsNumber});update()}
  }
  dialog.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    const args=button.dataset
    if('done' in args)return dialog.close()
    if('zoom' in args){resetZoom();return dialog.close()}
    if('lean' in args){dialog.close();previewLean?.();return}
    if('testgrid' in args){dialog.close();testGrid();return}
    if('link' in args)change({...config(),linked:!config().linked})
    if('seat' in args){
      const fold=Math.round(deskMeasurements(config()).turn)
      if(fold<=80){change({...config(),linked:true,fold,rightFold:fold});resetZoom()}
    }
    if('reset' in args)change({...deskLayout,desk:false,resolution:'balanced'})
    if(args.preset)change({...config(),...presets[args.preset]})
    if(args.size)change({...config(),resolution:args.size})
    if(args.desk)change({...config(),desk:args.desk==='yes'})
    update()
  }
  update()
  return {open,update}
}
