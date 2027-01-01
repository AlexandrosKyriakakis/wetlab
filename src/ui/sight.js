import {Box3, Frustum, Matrix4, Raycaster, Vector3} from 'three'
import {guide} from '../guide.js'
import {views} from '../observation.js'
import {equipment,productFor} from '../products.js'

// Only complete, visual questions qualify. An extra request or a question
// about a named object, a run or a step stays with the ordinary guide.
export function directionOf(question,selected){
  const q=question.toLowerCase().replace(/['’]/g,'').replace(/[,?!.]+/g,' ').replace(/\s+/g,' ').trim()
    .replace(/^(?:(?:hey )?iris |please |(?:can|could|would) you |tell me |explain (?=what ))+/,'')
    .replace(/ (my|our|the) right now\b/,' $1 right')
    .replace(/(?: (?:please|iris|now|right now|at the moment))+$/,'')
    .replace(/^(?:what|which) (?:object|item|instrument|equipment|machine|device|exhibit|thing|tool) /,'what ')
  if(/^(?:(?:what is|whats|what can i see|what do i see|what am i looking at) (?:in|on|through)|describe|explain) (?:this |my |the )?(?:virtual |live )?(?:camera(?: view)?|close up|inset)$/.test(q))return 'camera'
  if(!selected&&/^(?:whats|what is) this$/.test(q))return 'view'
  if(/^(?:describe|explain) (?:my|the|our|this) (?:current )?(?:view|scene)$/.test(q))return 'view'

  const looking=/^what (?:(?:am i|are we|i am|we are|im|were) (?:looking at|seeing|facing)|(?:do|can) (?:i|we|you) see|(?:i|we) (?:can )?see)(?: |$)/
  const asking=/^(?:what is|which is|whats) /
  const phrase=looking.test(q)?q.replace(looking,''):q.replace(asking,'')
  if(phrase===q)return null
  const part=phrase.replace(/^(?:this|that)(?: (?:thing|object|machine|device))? /,'')
  if(part==='left'||part==='right')return null
  if(!part||/^(?:in (?:my|our|this) (?:current view|view|field of view|line of sight)|visible|around me|here)$/.test(part))return 'view'
  if(/^(?:(?:right|straight|directly|just) )?(?:in front of (?:me|us)|(?:up )?ahead(?: of (?:me|us))?)$/.test(part))return 'ahead'
  if(/^in the (?:middle|cent(?:er|re))(?: of (?:my |the )?(?:view|screen|display))?$/.test(part))return 'ahead'
  if(/^(?:over |here )?(?:on |to )?this side$/.test(part))return 'side'
  const side=part.replace(/^(?:beside|next to) (?:me|us) /,'').replace(/^(?:(?:over|off|just|immediately|directly|here) )?(?:(?:to|on|at) )?(?:(?:my|our|the) )?/,'')
  return /^(left|right)(?:[- ]hand)?(?: (?:side|screen|display|panel|monitor))?(?: of (?:me|us|(?:my|the) (?:screen|view|display)))?(?: here)?$/.exec(side)?.[1]||null
}

// Identify the actual part under a ray, including nested exhibits. Never
// assign the first catalogue item on a shared bench by default.
const fixed={balance:'px224',centrifuge:'5425',scope:'ei',chair:'labsit2',stool:'stool',
  drawer:'drawer',filter:'holder',screen:'p2425h',cylinder:'graduate',tubes:'tray'}
const stationery=[[/Retractable pen|Capped blue pen|^PARKER$/,'jotter'],[/MAULflexx|Archive folio/,'maul']]
const cabinet=[/Mobile cabinet|Four-drawer pedestal|Swivel castor/,'cabinet']
const cartons=[[/^Stock cartons · Glass tubes$/,'tubeCarton'],[/^Stock cartons · Beakers$/,'beakerCarton'],
  [/^Stock cartons · Glass bottles$/,'bottleCarton']]
const rules={
  room:[[/Continuous floor|Vinyl upstand/,'floor'],[/Acoustic ceiling tiles/,'tiles'],
    [/Recessed panel|Recessed housing|Panel diffuser/,'light'],[/Swirl diffuser|24-slot square face/,'diffuser'],
    [/Vent grille|Staggered perforations/,'grille'],[/Venetian/,'blind'],[/External entrance/,'entrance'],
    [/daylight glazing|Window frame/,'window'],[/Wall fittings/,'controls'],
    [/Ceiling detector/,'detector'],[/Occupancy sensor/,'occupancy'],[/Suspended ceiling/,'ceiling']],
  partition:[[/Study doorway/,'door'],[/Terminal support/,'terminal'],[/Vinyl upstand/,'floor'],[/Utility rail/,'trunking']],
  bench:[[/Challenger|trunking|service channel/i,'trunking'],[/Wall data outlet/,'dataOutlet'],
    [/Wall outlet behind instrument stand/,'power'],cabinet,...cartons],
  island:[cabinet,...cartons],
  sink:[[/drying/i,'dry'],[/swan-neck tap/,'tap'],[/steel bowl|Drain strainer/,'bowl']],
  fridge:[[/Closed storage box/,'clips'],[/screw-top bottle/,'stock'],[/refrigerator/i,'srfvg']],
  incubator:[[/instrument pedestal/,'pedestal'],[/BINDER|hinge/,'bd56']],
  tubes:[[/Glass tube /,'tube']],
  arm:[[/Display plinth/,'plinth'],[/\b(?:hand|finger)/i,'hand'],[/FR3/,'fr3']],
  reader:[[/Replay terminal|ZenScreen/,'console'],[/Eight-position carousel/,'samplewheel'],[/Visible spectrophotometer/,'g5']],
  rack:[...stationery,[/anodized holder/,'holder'],[/storage tin|case lid/,'case'],[/Reference dock/,'stand']],
  water:[[/iPad A16/,'chart'],[/R1 display stand/,'r1'],[/^Hach DR6000$/,'dr6000']],
  balance:[[/Density reference cell|Net mass display|Modelled water mass/,'cell']],
  microscope:[[/^Digital Sight 100(?:$| ·)/,'ds100'],[/Polarizing microscope|^ECLIPSE LV100N/,'lv100']],
  desk:[...stationery,[/24-inch report display/,'imac'],[/Wireless keyboard/,'keyboard'],[/Wireless mouse/,'mouse'],
    [/Reference files/,'files'],[/Display cable tidy/,'lead']],
  terminal:[[/iPad A16/,'ipad']],
  ppe:[[/Hanging coat/,'howie'],[/Protective eyewear/,'rush'],[/Wall glove dispenser|Glove carton/,'dispenser']],
  carousel:[[/^Research plus|^Blue shell · lower body/,'research']]
}

export function subject(mesh){
  // Use the nearest registered group as the station. Search its actual
  // descendants first: the desk pen lives inside the clipboard assembly.
  // Some optimized parts also retain only their 'Copies · …' mesh names.
  let root=mesh
  while(root&&!Object.hasOwn(guide,root.userData?.exhibitId))root=root.parent
  if(!root||mesh.userData?.shadowCard||/^Contact shadow/.test(mesh.name))return null
  const id=root.userData.exhibitId
  if(id==='glass'||id==='bottles')return {id,key:productFor(id,root).key}
  for(let item=mesh;item;item=item.parent){
    const name=item.name||''
    if(/Double outlet/.test(name))return {id,key:'power'}
    if(/^(?:(?:Power|Signal|Display|Graphite|Desk power) lead(?: ·|$)|Cable jacket|Cable loom)/.test(name))return {id,key:'lead'}
    const rule=rules[id]?.find(([pattern])=>pattern.test(name))
    if(rule)return {id,key:rule[1]}
    if(item===root)break
  }
  return {id,key:fixed[id]||id}
}

function visible(mesh,material){
  if(!material?.visible||!material.colorWrite||material.opacity===0)return false
  // Glassware is drawn with a custom shader. Its nominal opacity is only
  // .038, even on a solid-looking rim. Through architectural glazing we want
  // the furnishings behind it, but mullions and solid doors must still block.
  if(material.transparent&&material.opacity<.25){
    for(let o=mesh;o;o=o.parent){
      if(o.userData.exhibitId)return !['room','partition'].includes(o.userData.exhibitId)
    }
    return false
  }
  return true
}

// Build a fresh broad phase at question time. The bounds only cull work.
// Every successful identification must be the closest rendered triangle
// on a real ray. Unlabelled opaque meshes participate as occluders, too.
export function traceScene(scene,camera){
  const ray=new Raycaster(),point=new Vector3(),forward=camera.getWorldDirection(new Vector3())
  const frustum=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const objects=[],candidates=[],hits=[]
  ray.layers.mask=camera.layers.mask
  scene.updateMatrixWorld()
  scene.traverseVisible(mesh=>{
    if(!mesh.isMesh||!camera.layers.test(mesh.layers)||mesh.userData.shadowCard||mesh.name==='Contact shadow')return
    const m=mesh.material
    if(Array.isArray(m)?!m.some(x=>visible(mesh,x)):!visible(mesh,m))return
    const target=mesh.isInstancedMesh||mesh.isSkinnedMesh?mesh:mesh.geometry
    if(!target.boundingBox)target.computeBoundingBox()
    const box=new Box3().copy(target.boundingBox).applyMatrix4(mesh.matrixWorld)
    if(frustum.intersectsBox(box))objects.push({mesh,box,dist:0})
  })
  return (x,y)=>{
    ray.setFromCamera({x,y},camera)
    const k=ray.ray.direction.dot(forward)
    ray.near=camera.near/k
    ray.far=camera.far/k
    candidates.length=0
    for(const obj of objects){
      if(!ray.ray.intersectBox(obj.box,point))continue
      obj.dist=obj.box.containsPoint(ray.ray.origin)?0:point.distanceTo(ray.ray.origin)
      candidates.push(obj)
    }
    candidates.sort((a,b)=>a.dist-b.dist)
    let hit
    for(const {mesh,dist} of candidates){
      if(dist>ray.far+1e-6)break
      hits.length=0
      ray.intersectObject(mesh,false,hits)
      for(const h of hits){
        if(Array.isArray(mesh.material)&&!visible(mesh,mesh.material[h.face?.materialIndex]))continue
        hit=h.object
        ray.far=h.distance
        break
      }
    }
    const part=hit&&subject(hit)
    if(part)return {...part,depth:ray.far}
  }
}

// A catalogue close-up may be framed around empty space, e.g. the bend
// of the arm. For the switch to mouse look, choose the nearest visible
// part once. Never guide the cursor or the view during free exploration.
export function exhibitDirection(scene,camera,id,selectedPoint){
  if(!id||id==='room')return null
  camera.updateMatrixWorld(true)
  const trace=traceScene(scene,camera)
  const direction=(x,y)=>new Vector3(x,y,.5).unproject(camera).sub(camera.position).normalize()
  if(selectedPoint){
    const at=selectedPoint.clone().project(camera)
    if(at.z>=-1&&at.z<1){
      // A mouse hit can be close to the bezel or even on a side panel.
      // Keep that hit when visible. An open door may have moved since.
      if(Math.abs(at.x)>1||Math.abs(at.y)>1||trace(at.x,at.y)?.id===id)
        return {target:direction(at.x,at.y),axis:direction(0,0)}
    }
  }
  if(trace(0,0)?.id===id)return null
  const aspect=camera.aspect
  // Equal physical increments horizontally and vertically. A successful
  // ray has to hit the selected piece before any opaque object in front.
  for(const size of [.045,.092,.146,.204,.276,.37,.49,.63,.79,.91]){
    const count=Math.ceil(8+size*24)
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count
      const x=Math.cos(a)*size/aspect,y=Math.sin(a)*size
      if(Math.abs(x)>.98)continue
      if(trace(x,y)?.id===id)return {target:direction(x,y),axis:direction(0,0)}
    }
  }
  return null
}

function frameBounds(){
  const panel=globalThis.document?.querySelector('#panel:not([hidden])')
  if(!panel)return [1,-1]
  const {left,top,width,height}=panel.getBoundingClientRect()
  if(!width||!height)return [1,-1]
  return innerWidth>=760||innerHeight<520?[2*left/innerWidth-1,-1]:[1,1-2*top/innerHeight]
}

const sideQuestion=d=>d==='left'||d==='right'
export function observe(w,direction,panelCamera){
  if(w.plan||w.study||w.sphere?.active)return {outside:true}
  const camera=panelCamera||w.camera
  if(!camera?.isPerspectiveCamera||!w.scene)return null
  const side=sideQuestion(direction)
  const panel=panelCamera?(side?direction:'center'):''
  const [right,bottom]=panel&&(side||direction==='camera')?[1,-1]:frameBounds()
  if(right<=-.95||bottom>=.95)return null
  const trace=traceScene(w.scene,camera)
  const narrow=direction==='ahead'
  const cx=side&&!panel?(direction==='left'?-.56:.56):0
  const dx=side&&!panel ? .17 : .28,dy=.29
  let best,score=Infinity
  // Probe the inner gaps of outlines such as the bent elbow of the arm
  // before widening the search. Stop immediately for a centered exhibit.
  const steps=[0,-.5,.5,-1,1,-2,2,-3,3]
  for(const a of steps)for(const b of steps){
    if(narrow&&(Math.abs(a)>.5||Math.abs(b)>.5))continue
    if(side&&!panel&&Math.abs(a)>2)continue
    if(a*a+b*b>=score)continue
    const x=cx+a*dx,y=b*dy
    const hit=trace((x+1)*(right+1)/2-1,1-(1-y)*(1-bottom)/2)
    if(!hit)continue
    // Prefer a distinct nearby exhibit when the middle of the view falls
    // between objects. A question specifically about straight ahead is
    // stricter. Never describe a neighbouring ray as the central hit.
    const background=['room','partition'].includes(hit.id)
    const support=['bench','island','desk','drawer','cabinet'].includes(hit.key)
    const rank=a*a+b*b+(background?10:support?3:0)+Math.min(hit.depth,5)*.65
    if(rank<score){
      best={id:hit.id,key:hit.key,x,y,panel}
      score=rank
      if(!a&&!b&&!background&&!support&&(narrow||hit.depth<2))return best
    }
  }
  return best
}

// Short, curated explanations of what each visible part contributes.
// Do not forward object names, untrusted messages or markup to the guide.
export const notes={
  fr3:'the robotic arm. Seven joints let it change the position and angle of its gripper in the filter replay.',
  hand:'the gripper at the tip of the arm. Its two fingers face each other like a pair of small jaws.',
  plinth:'the robot base. It gives the arm a fixed point to turn around.',
  g5:'the optical reader. It compares light before and after it passes through glass. The replay uses published values.',
  console:'the display beside the optical reader. It follows the filter comparison as it unfolds.',
  samplewheel:'the circular holder inside the optical reader. Its separate positions keep the objects being compared distinct.',
  holder:'a filter holder. Three holders in the reference set carry dark glass. The one marked R is empty.',
  stand:'the filter stand. It marks the resting place of the framed glass in the replay.',
  case:'the round filter case. It has four openings for the three glass filters and the empty reference holder.',
  dr6000:'the water exhibit’s optical reader. The nearby graph uses published data to show which colors water absorbs.',
  chart:'the tablet beside the water reader. Its chart shows how much light of each color remains in a water model.',
  r1:'the folding tablet stand. It angles the water chart toward the viewer.',
  lv100:'the camera microscope. It magnifies small features, and a camera on top lets others share the view.',
  ds100:'the camera on top of the microscope. The images in this exhibit come from published records.',
  ei:'the teaching microscope. Its two eyepieces let a viewer see a magnified image with both eyes.',
  p2425h:'the monitor beside the microscope. It shows two published views of the same thin slice of sandstone.',
  cell:'the water mass model. The sealed cell represents 100 mL of water. Its display gives the calculated mass of the water alone.',
  px224:'the analytical balance. It is a sensitive scale, with glass panels that shield the weighing pan from drafts.',
  '5425':'the closed centrifuge. It has a rotor inside that spins. This model shows the exterior.',
  srfvg:'the glass-front laboratory refrigerator. Its transparent door makes the storage shelves visible from outside.',
  clips:'a lidded storage box in the refrigerator. Its label helps distinguish it from the other boxes.',
  stock:'a capped bottle on a refrigerator shelf. The bottles here are display models.',
  bd56:'the incubator. Its insulated cabinet keeps the inside at a steady temperature. This model is for viewing only.',
  pedestal:'the wheeled cabinet under the incubator. Its flat top supports the instrument.',
  research:'a pipette on the carousel. This handheld instrument is for moving small amounts of liquid.',
  carousel:'the pipette carousel. It holds several handheld instruments together on a rotating stand.',
  kimble:'a clear storage bottle. Its screw cap and threaded neck fit together.',
  amber:'an amber storage bottle. The brown glass blocks some of the light that clear glass lets through.',
  flask:'a flask. Its broad base narrows to a small opening, unlike the straight sides of a beaker.',
  beaker:'a beaker. Its wide opening, straight sides and pouring lip distinguish it from a flask.',
  graduate:'the graduated cylinder. Its numbered marks show volume along the tall narrow body.',
  tray:'the test tube rack. It keeps round-bottomed tubes upright in a grid of labelled positions.',
  tube:'a glass test tube. Its rounded base is why it sits in a rack instead of standing on its own.',
  tubeCarton:'a carton labelled for 16 × 150 mm glass tubes. The label has a blue stripe and a drawing of two tubes.',
  beakerCarton:'a carton labelled for 100 mL low-form beakers. The label has a green stripe and a drawing of a beaker with a pouring lip.',
  bottleCarton:'a carton labelled for 100 mL glass bottles. The label has a brown stripe and a drawing of a screw-cap bottle.',
  terminal:'the wall mount for the request tablet. It holds the display in front of the office partition.',
  ipad:'the request tablet. It shows the simulation request and where it is in the run.',
  imac:'the review computer. Its screen brings the simulated report into the office.',
  keyboard:'the keyboard at the review desk. The computer here represents the reporting end of the lab.',
  mouse:'the wireless mouse at the review desk. It sits beside the keyboard for the report display.',
  maul:'a clipboard. Its clip keeps a paper record flat and in view.',
  jotter:'a blue retractable pen. Its metal clip has the shape of an arrow.',
  files:'the ring binders at the review desk. Their spine labels distinguish the displayed records.',
  lead:'a cable run. The model shows where the lead passes through the visible fittings.',
  labsit2:'the desk chair. The swivelling seat and wheels let it turn and move between work surfaces.',
  howie:'the hanging lab coat. It represents the protective clothing in this room.',
  rush:'the protective glasses. Their curved lenses wrap around the sides of the eyes.',
  dispenser:'the wall-mounted glove dispenser. It keeps the box accessible without taking up bench space.',
  island:'the central bench. The raised strip down the middle separates the two work surfaces.',
  cabinet:'the storage cabinet under the bench. It keeps the worktop above clear.',
  drawer:'the drawers under the bench. They slide out of a pedestal on wheels.',
  stool:'the round bench stool. The metal ring below the seat is a footrest.',
  bowl:'the steel sink bowl. Its drain sits below the level of the surrounding worktop.',
  tap:'the curved tap over the sink. Its high bend leaves open space above the bowl.',
  dry:'the drying board. Its projecting pegs leave space for water to drain away.',
  power:'a pair of switched sockets. The two small switches sit above the openings in the white plate.',
  trunking:'the service channel. The row of sockets sits on its cover.',
  dataOutlet:'a data outlet on the bench. A small rectangular opening sits beside a blank insert.',
  door:'the glazed office entrance. It separates the review desk from the main lab.',
  floor:'the vinyl floor. The sheet curves up at the edges where the floor meets the wall.',
  light:'a ceiling light. Its broad face spreads illumination over a larger area than a small bulb.',
  tiles:'the ceiling tiles. The square grid also holds the lights and ventilation fittings.',
  diffuser:'a ceiling air diffuser. Its angled slots spread incoming air across the room.',
  grille:'a perforated ventilation grille. Its pattern of holes distinguishes it from a light panel.',
  blind:'a Venetian blind. The slats angle daylight coming through the lab windows.',
  entrance:'the entrance door. It marks the boundary between the lab and the space outside.',
  window:'the windows on the outer wall. They bring daylight to the benches below.',
  ceiling:'the suspended ceiling. Its grid supports the room lights and ventilation fittings.',
  detector:'a ceiling detector. Its round casing has a ring of narrow openings. The source photograph does not establish a model.',
  occupancy:'a ceiling occupancy sensor. Look for its faceted lens on a square base.',
  controls:'the wall fittings. A pale dial sits above a switch. The source photograph leaves their functions unclear.',
  room:'part of the room itself. Its footprint follows a published lab plan. Turn toward a bench to identify an exhibit.',
  partition:'the office partition. It separates the review area from the main lab.',
  bench:'a lab bench. It supports the instruments and leaves room for storage underneath.',
  desk:'the review desk. This office is where the simulation presents its reports.',
  sink:'the sink station. The steel bowl and draining surface share a single worktop.',
  rack:'the filter display. It brings the reference glass and its records together.',
  reader:'the optical reader station. It illustrates how a piece of glass changes the light passing through it.',
  water:'the water exhibit. Its chart shows which colors are absorbed more strongly by water.',
  microscope:'the camera microscope exhibit. It pairs a magnified view with a separate display.',
  arm:'the robotic arm display. It illustrates how a framed glass filter moves between stations.',
  ppe:'the protective equipment display. It groups the lab coat, eyewear and gloves together.',
  fridge:'the refrigerator. The glass front lets you see what is stored inside.',
  incubator:'the incubator. The enclosed cabinet keeps its interior at a steady temperature.'
}

export function sightAnswer(hit,evidence=false){
  if(hit?.missingCamera)return {body:'Open a virtual camera with O. Then select something in its picture.'}
  if(hit?.missedCamera)return {body:'I could not identify an object there. Try clicking an instrument or one of its visible parts.'}
  if(hit?.outside)return {body:'I can identify objects in the live room. Return to the walk-through and ask again.'}
  if(hit?.offline)return {body:'I could not reach the center display. Check that the panorama is connected and ask again.'}
  if(!hit||typeof hit.id!=='string'||typeof hit.key!=='string'||!Object.hasOwn(guide,hit.id)||!Object.hasOwn(notes,hit.key))
    return {body:'I can’t identify an exhibit in that part of the view. Turn toward an object or click it and ask “What is this?”'}
  const {id,key,x,y,panel}=hit
  const side=sideQuestion(panel)
  const horizontal=x<0?'left':'right'
  const where=panel==='camera'&&views[hit.lens]?'In the virtual camera view “'+views[hit.lens][0]+'”':
    side||panel==='center'?'On the '+panel+' display':
    Math.abs(x)>.2?'To your '+horizontal:Math.abs(x)>.05?'Just '+horizontal+' of center':
    Math.abs(y)>.05?(y>0?'Above':'Below')+' the center of the view':'Straight ahead'
  const note=key==='p2425h'&&evidence?'the evidence display. It shows findings from a published study in the archive.':notes[key]
  const product=equipment.find(r=>r.key===key)
  return {body:where+', you can see '+note,target:id,tip:product&&'product-'+key,refs:product?.refs||guide[id].sources}
}

// “This side” can refer to a recently named side or a side panel the
// visitor just used. Only the direction is remembered. Trace the live eye
// again, and discard that cue after walking, turning or looking elsewhere.
export function roomSight(w,projectEye){
  const eye=w.inputCamera||w.camera
  let cue
  function mark(side){
    cue={side,position:eye.position.clone(),orientation:eye.quaternion.clone(),until:performance.now()+15000}
  }
  function read(direction){
    if(direction==='side'&&cue&&performance.now()<cue.until&&
      eye.position.distanceTo(cue.position)<.2&&eye.quaternion.angleTo(cue.orientation)<.15)direction=cue.side
    if(sideQuestion(direction))mark(direction)
    else cue=null
    return observe(w,direction,projectEye?.(sideQuestion(direction)?direction:'center'))
  }
  read.mark=mark
  // Compute hits once on release of the talk button. A recognition delay
  // must not change the answer if the visitor turns or a run advances.
  read.snapshot=()=>{
    const initial=cue
    const hits={}
    try{
      for(const direction of ['side','view','ahead','left','right']){
        cue=initial
        hits[direction]=read(direction)
      }
    }finally{cue=initial}
    return hits
  }
  return read
}

// The operator desk can cover an unrendered lower canvas. Ask the center
// renderer about the live scene instead, using the calibrated panel frustum.
// Reuse the session channel. Only a fixed direction and the hit cross it.
export function panoramaSight(w,channel,role,projectEye){
  if(role==='center'){
    const read=roomSight(w,projectEye)
    channel.addEventListener('message',({data:d})=>{
      if(sideQuestion(d?.from)&&['look','pick','zoom'].includes(d.kind)){
        read.mark(d.from)
      }
      if(d?.kind!=='sight'||d.from!=='below'||typeof d.token!=='string'||!['left','right','view','ahead','side','snapshot'].includes(d.direction))return
      channel.postMessage({kind:'sightResult',token:d.token,from:'center',hit:d.direction==='snapshot'?read.snapshot():read(d.direction)})
    })
    return read
  }
  if(role!=='below')return
  const read=direction=>new Promise(resolve=>{
    const token=crypto.randomUUID()
    function done(hit){
      channel.removeEventListener('message',receive)
      clearTimeout(timer)
      resolve(hit)
    }
    function receive({data:d}){
      if(d?.from==='center'&&d.kind==='sightResult'&&d.token===token)done(d.hit)
    }
    const timer=setTimeout(()=>done({offline:true}),1800)
    channel.addEventListener('message',receive)
    channel.postMessage({kind:'sight',token,from:'below',direction})
  })
  read.snapshot=()=>read('snapshot')
  return read
}

// Only the state fields and identified virtual objects are held. No image
// data or recording is returned. The value lives for this single question.
export function questionContext({s,job,selected,product,sight,held,lesson,review,card}){
  let hits
  try{hits=sight?.snapshot?.()}catch{hits=null}
  const camera=hits?async direction=>{
    const saved=await hits
    return saved?.offline?saved:saved?.[direction]
  }:sight
  return {s:structuredClone(s),job:structuredClone(job),selected,product,held,sight:camera,...(card?{card:structuredClone(card)}:{}),...(review?{review:structuredClone(review)}:{}),lesson:lesson?{index:lesson.index,walking:!!lesson.walking}:undefined}
}
