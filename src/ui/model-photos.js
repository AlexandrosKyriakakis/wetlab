/*
 * Curated visual references. Only these IDs can appear beside a model. Each
 * note identifies the real part the visitor can compare and any substitutions.
 * A crop is a viewport on a local photo or first-page thumbnail, never a new
 * source file. The link always exposes the uncropped, locally held reference.
 */
import {equipment} from '../products.js'
const detail=(id,title,caption,crop=null,page=1)=>({id,title,caption,crop,page})
const sheet=(x,y,w,h,width=510)=>[x,y,w,h,width,720]
const casePhoto=detail('optics-03','SRM 930 · case and holders',
  'The NIST photo shows the circular case and loose holders. The replay uses historical readings from set 100.')
const fixed={
  room:[
    detail('rooms-05','Moneta · along the wall','The campus photo shows the perimeter benches in the suite. The 3D shell hides loose furniture and the ceiling.'),
    detail('rooms-17','Moneta · windows and ceiling','Compare the height of the window recess. To see the fittings, select a ceiling part in the object view.')
  ],
  partition:[
    detail('rooms-16','ScaleLab 5 · side room','The neighbouring suite shows how an internal window meets the partition. The opening here follows the plan for ScaleLab 6.'),
    detail('rooms-04','ScaleLab 5 · interior','Compare the wall fittings in the neighbouring suite. The furnishings in the model are illustrative.')
  ],
  bench:[
    detail('rooms-05','Moneta · wall bench','Compare the supports, rear channel and mobile storage. The exact length of each section is estimated from the floor plan.'),
    detail('casework-20','ROMEROTECH · bench modules','The catalogue shows different supports and cabinet fronts from the same range.')
  ],
  island:[
    detail('casework-13','Island frame and outlets','Compare the raised sockets in this example with the central strip in the model. The exact installed model is unknown.'),
    detail('rooms-02','ScaleLab 5 · island','The neighbouring lab shows how the central shelves leave the work surface clear.')
  ],
  drawer:[
    detail('rooms-05','Moneta · drawer fronts','Look below the bench for the drawer fronts. The interiors in the model are estimates.'),
    detail('casework-04','SCALA · rolling cabinets','This catalogue shows a related rolling unit for comparison. The fronts and pulls differ.')
  ],
  arm:[
    detail('robot-22','Franka Research 3 · profile','The wrist, hand and shells appear here in a different pose at Bielefeld University.'),
    detail('robot-21','Franka Research 3 · base','Compare the dark band and rounded shell. The table and fixtures belong to the university.'),
    detail('robot-09','Franka Research 3 · joint','Look for the seam between the joint shells. This newer white finish differs from the dark trim in the model.'),
    detail('robot-10','Franka Research 3 · mounting rim','The recessed fasteners line the circular rim. This newer finish is white. The square plate belongs to the exhibit.'),
    detail('robot-01','Franka Research 3 · outline','The manufacturer shows the arm extended without its hand. The model includes fingers.'),
    detail('robot-06','Franka Research 3 · wrist','The cable leaves the metal collar near the lower edge. This close-up shows the newer white housing.')
  ],
  fridge:[
    detail('cabinets-04','SRFvg 4011 · glass door','Compare the raised side pull and the dark display above the white door frame.'),
    detail('cabinets-03','SRFvg 4011 · front','Look at the proportions of the glass pane and the location of the lock.'),
    detail('cabinets-06','SRFvg 4011 · door open','Compare the right-hand hinges, shelves and ribbed seal. The storage boxes are exhibit props.'),
    detail('cabinets-12','SRFvg 4011 · dimensions','The first dimension row gives the exterior size. The model also shows the projecting handle.'),
    detail('cabinets-14','Really Useful Box · 3 L','The clear ribs and blue clips match the shelf boxes. The photograph shows stationery. The exhibit boxes have their own labels.')
  ],
  incubator:[
    detail('cabinets-08','BD 56 · front','The triangular corner, upright handle and low feet give this housing a distinctive outline.'),
    detail('cabinets-09','BD 56 · inner window','Compare the metal door with the separate clear panel and its dark latch.'),
    detail('cabinets-10','BD 56 · doors open','The upper and lower shelves remain visible behind the two open doors.'),
    detail('cabinets-13','BD 56 · housing dimensions','These figures describe the housing. The model bounds also include visible fittings.')
  ],
  microscope:[
    detail('polarizing-01','Nikon LV100N POL LED · stand','Look for the round stage and the dark inset in the flared foot. The photo shows a cap in place of the camera.'),
    detail('polarizing-05','LV100N POL LED · upper body','The two eyepieces project over the round stage. Small engraved scales and clips are approximate.'),
    detail('polarizing-03','Digital Sight 100 · camera','The black camera above the eyepieces has a ribbed top, rounded corners and a tapered base. The adapter is estimated.'),
    detail('polarizing-02','LV100N POL LED · outline','The front elevation shows the base width. The side view includes the eyepieces and rear housing. The camera adds height.'),
    detail('polarizing-04','Digital Sight 100 · dimensions','The drawing measures the camera body alone. Compare its width with the circular fitting underneath.')
  ],
  scope:[
    detail('instruments-12','Nikon ECLIPSE Ei · profile','The binocular head projects over the base. Compare the paired eyepieces, curved stand and side focus wheel.'),
    detail('instruments-11','ECLIPSE Ei · objective cluster','Compare the rings on the lens barrels and the rounded corners of the stage.'),
    detail('instruments-13','BE2 Plan · barrel details','The full family includes several band colors and barrel lengths. The model shows a selection.'),
    detail('instruments-05','ECLIPSE Ei · outline','The eyepieces project beyond the base. This explains why depth depends on the endpoints.')
  ],
  water:[
    detail('water-05','Hach DR6000 · housing','Compare the bowed navy front, silver grip and pale lid. The angular recesses sit below the oval mark.'),
    detail('water-08','DR6000 · opposite view','Follow the sweep of the top rim and the lifted center of the lid grip. The display content belongs to the simulation.'),
    detail('water-07','DR6000 · outline','The manufacturer’s line drawing shows how the curved front meets the flat sides. The grid illustrates the shape.'),
    detail('office-10','iPad A16 · separate display','The exhibit turns the tablet sideways and adds a stand. Its animation is independent of the instrument.',[233,271,1334,1492,1800,1800])
  ],
  reader:[
    detail('optics-04','GENESYS G5 · open chamber','Compare the white fascia and angled screen. The exhibit adds the large replay monitor and a larger blue carrier.'),
    detail('optics-06','GENESYS G5 · closed profile','The hinged lid follows the rounded right edge. The exhibit keeps it open while the blue carrier is present.'),
    detail('optics-20','GENESYS G5 · carousel','The compact circular insert has eight positions. Compare its outline with the recess under the lid.'),
    detail('optics-12','GENESYS G5 · rear panel','The dark base spans the white rear panel. The family photograph shows the hinge and recessed corners. Fittings vary by model.'),
    detail('optics-13','GENESYS G5 · shell detail','The drawing shows the side seam and stepped base. Some small fittings differ from the product photograph.'),
    detail('optics-05','GENESYS G5 · body dimensions','This table measures the reader body alone. The 3D exhibit includes the separate screen.'),
    detail('optics-16','ZenScreen Touch · front','The ASUS MB16AHT is the separate replay monitor. Compare the thin top bezel with the brushed lower strip.'),
    detail('optics-17','ZenScreen Touch · rear','The folding support spans the width of the monitor. Look for its narrow grip and the central round recess.'),
    detail('optics-18','ZenScreen Touch · profile','The side view shows the thin folding support and speaker perforations. The exhibit uses a fixed tilt.')
  ],
  carousel:[
    detail('carousel-01','Eppendorf Pipette Carousel 2','Six Research plus handles surround the tapered column. The base diameter and stand height are estimated from photographs.'),
    detail('carousel-02','Carousel 2 · empty stand','The empty stand reveals two tiers of pale brackets around a central collar.'),
    detail('carousel-04','Carousel 2 · crown','Look for the narrow line around the blue cap and the flared neck below it.'),
    detail('carousel-03','Pipette Holder 2 · profile','This side view shows a curved upper bridge and a lower fork with rounded inner edges.',[353,354,627,925,1440,2160]),
    detail('carousel-05','Research plus · handle','Compare the sculpted gray head, dark inset and vertical blue lettering. The small window is illustrative.'),
    detail('carousel-06','Research plus · colors','The four examples show the colored tops and matching bands on the white shells.'),
    detail('carousel-08','Carousel 2 · front','The handles partly hide the brackets. A narrow central support meets the rounded base.')
  ],
  rack:[casePhoto],
  filter:[
    detail('optics-02','SRM 930 · inner holder','The first page shows the separate parts. The linked second page gives the dimensions of the black frame.',sheet(96,335,401,181,560),2),
    casePhoto
  ],
  tubes:[
    detail('glass-18','ASTIK’S · rack family','This product photo includes different grid sizes. The model follows the six-by-twelve rack for 16 mm tubes.'),
    detail('glass-17','LBG · glass tube','The photo shows the longer tube. Both lengths in the model have the same curved bottom and straight rim.'),
    detail('glass-06','ASTIK’S · rack dimensions','The 16 mm rows give the rack dimensions. The taller glass tubes increase the overall model height.',sheet(14,11,483,544)),
    detail('glass-05','LBG · tube dimensions','Look for the two 16 mm tubes. One is 100 mm tall and the other is 150 mm tall.',sheet(13,224,484,216))
  ],
  cylinder:[
    detail('glass-14','LBG · 100 mL cylinder','The six-sided foot is wider than the body. The liquid surface appears only in the model.'),
    detail('glass-04','LBG · cylinder dimensions','The 100 mL row shows the body diameter and full height.',sheet(13,183,483,171))
  ],
  balance:[
    detail('visuals-03','OHAUS Pioneer · enclosure','The PX224/E gallery shows a white sloping front, metal uprights and four red feet. Small panel markings vary.'),
    detail('visuals-02','Pioneer · front','Look for the faint green edges of the glass. The collar around the pan appears in this family photo.'),
    detail('visuals-04','Pioneer · opposite side','The lower shell darkens below the side mark. Compare the ribbed feet and shallow metal pan.'),
    detail('instruments-01','PX224/E · outline','Compare the front and side views. The drawing distinguishes the open and closed enclosure.')
  ],
  centrifuge:[
    detail('instruments-04','Eppendorf 5425 · exterior','Compare the pale upper cover and two blue dials. Only the closed housing is modeled.',[90,452,753,853,920,1380])
  ],
  stool:[
    detail('visuals-01','Bimos LABSIT 9122 · front','A thin hoop sits just under the seat. The broad chrome foot ring sits lower on the column.',[92,425,416,461,600,916]),
    detail('casework-06','LABSIT 9122 · catalogue','Look for the circular foot ring, round seat and five stationary glides.',sheet(281,62,222,211))
  ],
  chair:[
    detail('office-20','Bimos LABSIT 2 · back','The blue back curves around an open grip. Five spokes carry twin-wheel castors. The model approximates the upholstery.',[385,893,1885,2868,2640,3960]),
    detail('office-21','LABSIT 2 · front','The lower chair on the left shows the seat cushion and blue shell. The chair on the right is a taller variant.'),
    detail('office-22','LABSIT 2 · seat detail','Compare the black seat pad with the thin blue edge beneath it. The white lines are part of the reference illustration.'),
    detail('office-05','LABSIT 2 · catalogue','The circular base of the seat meets the exposed column above the five-spoke foot.',sheet(282,48,165,191))
  ],
  ppe:[
    detail('office-06','Howie-style coat','Compare the standing collar, off-center closure and knitted cuffs. The folds and hanging position are estimates.'),
    detail('office-19','Bollé RUSH+ · spectacles','The clear curved lens spans the nosepiece. Red and black sections form the open-sided temples.'),
    detail('office-18','Glove box holder','The reference shows the steel retaining lips with the box upright. The model places the holder horizontally.')
  ],
  screen:[
    detail('instruments-08','Dell P2425H · display','Compare the slim frame and silver pedestal. The sandstone image comes from a separate archive.'),
    detail('instruments-14','P2425H · rear','The circular Dell mark sits above the square joint in the back panel. The metal pedestal has a cable opening.'),
    detail('instruments-15','P2425H · profile','The slim panel meets a short horizontal support. The pedestal leans away from the screen.',[273,0,490,920,1080,920]),
    detail('instruments-16','P2425H · underside','The lower edge has narrow vents and recessed openings. The modeled details are approximate.',[0,240,1080,454,1080,920])
  ],
  terminal:[
    detail('office-10','Apple iPad A16 · front and back','The silver tablet is shown upright. The wall display turns it sideways and adds a bracket and request screen.',[233,271,1334,1492,1800,1800]),
    detail('office-15','iPad A16 · outline','Compare the bezel corners and slim metal edge. The camera sits at the center of the long bezel.')
  ],
  desk:[
    detail('office-09','Apple iMac · silver, 24-inch','Compare the white surround, central camera and lower silver panel. The report on the model’s screen belongs to the simulation.',[527,26,1464,1310,2520,1360]),
    detail('office-13','iMac · four-port rear','The back shows four narrow openings beside the central stand. The hinge and cable opening share a vertical centerline.'),
    detail('office-14','iMac · profile','The monitor meets a folded metal stand at a round pivot. The model uses a fixed viewing angle.'),
    detail('office-11','Magic Keyboard · British layout','Look for the compact arrow keys and the Touch ID ring at the top right. Small key symbols are approximate.',[0,441,1800,918,1800,1800]),
    detail('office-16','Magic Keyboard · rear','The rear edge rises above the work surface. A small rectangular opening sits near its center.',[0,617,1800,561,1800,1800]),
    detail('office-12','Magic Mouse · side','The curved white upper surface meets a shallow silver body. The model follows this profile.',[100,555,1600,740,1800,1800]),
    detail('office-25','Magic Mouse · top','The overhead view shows the rounded footprint and the position of the gray mark.'),
    detail('office-23','MAULflexx · clipboard','The metal clip has two dark corner grips. The paper and print belong to the simulation.'),
    detail('office-27','Parker Jotter · royal blue','Look for the arrow-shaped clip above the tapered blue barrel. The model estimates the pen’s length.')
  ],
  sink:[
    detail('casework-07','UniFlex · swivel spout','The upright white arc and green handle are references for the tap alone.',sheet(89,48,123,200)),
    detail('casework-02','SCALA · sink dimensions','Find the rectangular basin in the catalogue. The surrounding cabinetry is illustrative.',sheet(82,106,368,374)),
    detail('casework-08','SCALA XPRESS · pegboard','The upper catalogue photograph shows the rectangular board and three rows of projecting pegs. The mounting position is estimated.',sheet(87,120,127,99))
  ]
}

// Exterior diameter and height in mm from glass-01, glass-02 and glass-03.
// The general guide gives an example. In a study we know the exact variant.
const sizes={
  'screw-top bottle':{100:[56,100],250:[70,138],500:[86,176],1000:[101,225]},
  'low-form beaker':{100:[50,72],250:[70,97],400:[80,113],500:[85,118]},
  'Erlenmeyer flask':{100:[64,105],250:[85,140],500:[105,175]}
}
function vessel(id,object){
  if(id!=='glass'&&id!=='bottles')return
  const [,capacity,shape]=/^(\d+) mL • (screw-top bottle|low-form beaker|Erlenmeyer flask)$/.exec(object.name||'')||[]
  const size=sizes[shape]?.[capacity]
  if(!size || (id==='bottles')!==(shape==='screw-top bottle'))return
  const body=id==='bottles'&&object.getObjectByName?.('Borosilicate body')?.material
  const amber=body?.name==='SIMAX amber'
  return {shape,capacity:Number(capacity),size,amber}
}
export function studyScale(id,object,card){
  const variant=vessel(id,object)
  if(!variant)return card.scale
  const {shape,capacity,size:[width,height]}=variant
  const family=id==='glass'?'Labbox':variant.amber?'SIMAX SBGA':'KIMBLE 14395'
  const part=shape==='Erlenmeyer flask'?'base':'body'
  return family+' '+capacity+' mL reference. The '+part+' is '+width+' mm across and the vessel is '+height+' mm tall.'
}
function variations(id,object){
  const variant=vessel(id,object)
  if(!variant)return []
  const {shape,capacity}=variant
  if(id==='bottles'){
    if(variant.amber){
      const photo=detail('glass-21','SIMAX SBGA · amber bottle',capacity===250
        ?'Compare the blue ribbed cap, stepped shoulders and pale rectangular patch on the 250 mL bottle.'
        :'The 250 mL family photo shows the amber finish and blue cap. The selected '+capacity+' mL bottle has different proportions.')
      const chart=detail('glass-20','SBGA · bottle dimensions',
        'The '+capacity+' mL row shows the diameter and height of this amber bottle. The printed scale is illustrative.',sheet(14,220,482,121))
      return capacity===250?[photo,chart]:[chart,photo]
    }
    const position={100:'at the front',250:'on the left',500:'on the right',1000:'at the back'}[capacity]
    return [
      detail('visuals-05','KIMBLE 14395 · clear bottles',
        'The '+capacity+' mL bottle is '+position+'. Compare the ribbed blue cap, white markings and hexagonal patch.',
        [312,337,880,895,1330,1500]),
      detail('glass-01','KIMBLE 14395 · dimensions',
        'The '+capacity+' mL row shows the outer diameter and height. The printed scale is illustrative.',
        sheet(35,393,473,133,542))
    ]
  }
  const views=[]
  if(shape==='Erlenmeyer flask'){
    if(capacity!==500)views.push(detail(capacity===250?'glass-11':'glass-12','LBG · '+capacity+' mL flask',
      'Compare the tapered walls and narrow mouth. The markings are approximate.'))
    views.push(detail('glass-03','LBG · flask dimensions',
      'See the '+capacity+' mL row for base diameter, height and inner mouth diameter.',sheet(12,232,483,258)))
  }
  if(shape==='low-form beaker'){
    if(capacity===250)views.push(detail('glass-08','LBG · 250 mL beaker',
      'The short straight sides end in a rolled rim with a small spout. The printed scale is illustrative.'))
    views.push(detail('glass-02','LBG · beaker dimensions',
      'See the '+capacity+' mL row for the body size. The spout projects beyond the diameter.',sheet(12,211,483,197)))
  }
  return views
}

export const hasModelPhotos=id=>Object.hasOwn(fixed,id)||id==='glass'||id==='bottles'

// Explicit product IDs plus real local files only. A missing thumbnail must
// never cause an unrelated record or a remote URL to be used as a fallback.
function partReferences(id,part,index){
  // Keep the density equation and research articles in the source panel.
  // They do not depict the model. Context shots identify additions by name.
  if(part.key==='cell')return []
  const ids=part.refs||equipment.find(r=>r.key===part.key)?.refs||[]
  return ids.flatMap(key=>{
    const ref=index.get(key)
    if(!ref||key==='optics-01')return []
    const curated=fixed[id]?.find(v=>v.id===key)
    const caption=key==='robot-23'?(part.key==='finger'?'The model isolates one finger. Compare the angled silver tip with the two pads in the source image.':'The manufacturer shows the hand by itself. The model includes the metal wrist collar and the short lead above the hand.'):
      part.key==='stand'?'These are the reference holders that rest on the stand. The stand itself was added to the exhibit.':
      part.key==='chart'?'The hardware reference is an iPad. Moneta illustrates calculated light loss on this tablet.':
      part.note
    return [detail(key,curated?.title||ref.title,caption,null,curated?.page)]
  })
}
export function modelPhotos(id,object,index,part=null){
  if(!index || !part&&!hasModelPhotos(id))return []
  if(!part&&/^(Stock cartons|Mobile instrument pedestal)/.test(object?.name))return []
  const choices=part?partReferences(id,part,index):fixed[id]||variations(id,object)
  return choices.flatMap(entry=>{
    const ref=index.get(entry.id)
    if(!ref?.href || !ref.local || ref.href!=='/references/'+ref.category+'/'+encodeURIComponent(ref.local))return []
    const pdf=/\.pdf$/i.test(ref.local)
    if(pdf ? ref.thumbnail!=='/thumbs/'+entry.id+'.jpg' : !/\.(jpe?g|png|webp)$/i.test(ref.local))return []
    const src=pdf?ref.thumbnail:ref.href
    const href=ref.href+(pdf && entry.page>1?'#page='+entry.page:'')
    const kind={drawing:'Drawing',catalogue:'Catalogue',manual:'Manual',photo:'Reference photo'}[ref.type]||'Reference'
    return [{...entry,src,href,kind,pdf,alt:ref.title,publisher:ref.publisher}]
  })
}
