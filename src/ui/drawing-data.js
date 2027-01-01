// Nominal dimensions from the reference column in output/Dimensions.md.
// The measured model bounds belong to the drawing, never to this table.
// Axes describe the named component in its own frame, even when it tilts.
const span=(ref,title,axes,expected,note)=>({title,axes:axes.split(' '),expected,ref,note})
const body=(ref,title,expected,note)=>span(ref,title,'W D H',expected,note)
const stations=new Map()
function add(id,which,whole,parts={}){
  if(!stations.has(id))stations.set(id,new Map())
  stations.get(id).set(which,new Map([['',whole],...Object.entries(parts)]))
}

// Each part key is an isolated view from scene/details-*.js. Do not inherit
// a station's figures when looking at one of its unmeasured subassemblies.
export function published(id,which=0,key=''){
  const rows=stations.get(id)?.get(which)?.get(key)??[]
  return rows.map(row=>({...row,axes:[...row.axes],expected:[...row.expected]}))
}

const plate=span('casework-23','Double socket plate','W H',[146,86],'Faceplate only, excluding the channel.')
const rail=span('rooms-13','Observation room rail','D H',[50,167],'Cross section of the housing behind the sockets.')
const entrance=span('rooms-08','Entrance door','H',[2040],'Height of the door leaf at the main entrance.')
const blind=span('rooms-21','Blind slat','D',[25],'Front to back across one slat before tilting.')
// The whole room omits the suspended ceiling. Its details have separate
// views. The observation room door is a different leaf from the entrance.
add('room',0,[entrance,blind,rail,plate],{
  light:[
    body('rooms-07','Recessed light',[595,595,78],'Housing only, excluding the indicator.'),
    span('rooms-07','Light diffuser','W D',[549,549],'Inner square inside the bezel.')
  ],
  tiles:[body('rooms-06','Ceiling module',[600,600,15],'Grid spacing in both directions and tile thickness.')],
  diffuser:[span('rooms-19','Swirl diffuser','W',[598],'Across the square faceplate.')],
  blind:[blind]
})
add('partition',0,[rail,plate],{trunking:[rail],power:[plate]})

const frame=[
  span('casework-11','Worktop height','H',[900],'From the floor to the working surface.'),
  span('casework-20','Worktop slab','Thickness',[20],'Slab alone above the frame.'),
  span('casework-11','Frame rail','D H',[30,60],'Cross section of a horizontal rail under the top.')
]
const castor=span('casework-04','Mobile base','H',[110],'Wheel and swivel mount together.')
const drawer=body('casework-04','Four-drawer unit',[600,550,790],'Includes castors. Depth stops at the closed drawer fronts.')
const channel=span('casework-22','Wall channel','D H',[50,167],'Housing section excluding faceplates and trim.')
const bowl=body('casework-02','Steel basin',[500,400,250],'Clear opening and drop from the counter to the bowl floor.')
const deck=[
  span('casework-10','Draining board','Thickness',[30],'Steel top below the ribs and raised edge.'),
  span('casework-10','Raised rim','H',[7],'Rise above the flat steel surface.')
]
const tap=span('casework-07','Tap','Reach H',[300,300],'Base centre to nozzle centre and full height above the deck.')
const drying=[
  span('casework-08','Drying board','W H',[600,360],'Front panels only, excluding drip trays.'),
  span('casework-08','Drying peg','Ø',[12],'Across the end of one peg.')
]
const sink=[bowl,...deck,tap,...drying]
add('sink',0,sink,{bowl:[bowl],deck,tap:[tap],dry:drying})
// Only the west bench and island carry four-drawer units. A selected
// "cabinet" is a wider two-door cupboard and a "drawer" is one tray.
const benchParts={romero:frame,trunking:[channel],power:[plate],castor:[castor]}
const bench=[...frame,channel,plate,castor]
add('bench',0,[...bench,drawer],benchParts)
add('bench',1,bench,benchParts)
add('bench',2,[...bench,...sink],benchParts)
// Index 3 is the separate camera table. Later stock cartons are unmeasured.
add('bench',4,[plate],{power:[plate]})
add('island',0,[...frame,plate,drawer,castor],{island:frame,power:[plate],castor:[castor]})
const seat=span('casework-06','Stool seat','Ø',[400],'Across the circular cushion.')
for(const which of [0,1])add('stool',which,[seat])

const shelfBox=body('cabinets-14','Lidded shelf box',[180,245,160],'Approximate outside size including the clips.')
const fridge=body('cabinets-01','Liebherr SRFvg 4011',[597,654,1884],'Closed cabinet excluding the pull and front trim.')
const cabinet=body('cabinets-02','BINDER BD 56',[560,565,625],'Housing only, excluding hinges, pull and front panel.')
add('incubator',0,[cabinet])
add('incubator',1,[castor]) // The separate trolley has no published overall size.

const balance=body('instruments-01','Pioneer PX224/E',[209,321,309],'Overall size with the glass doors closed.')
const pan=span('instruments-01','Weighing pan','Ø',[90],'Across the circular pan.')
add('balance',0,[balance,pan],{pan:[pan]})
add('centrifuge',0,[body('instruments-03','Eppendorf 5425',[240,390,240],'Whole instrument with the cover closed.')])
add('scope',0,[body('instruments-05','Nikon ECLIPSE Ei',[198,259,377],
  'Width across knobs. Depth from base front to rear grip excludes eyepieces.')])
const stand=body('polarizing-02','Nikon ECLIPSE LV100N POL LED',[251,555,543],
  'Foot width, depth including eyepieces and height without the camera.')
const camera=body('polarizing-04','Digital Sight 100',[120,74,75],'Camera body without the mounting adapter.')
add('microscope',0,[stand,camera],{ds100:[camera]})
const panel=body('instruments-07','Dell P2425H panel',[538.64,50.03,314.23],'Display housing without the stand.')
const pedestal=span('instruments-07','Dell P2425H stand','D',[181.75],'Front to back across the stand.')
add('screen',0,[panel,pedestal],{panel:[panel],pedestal:[pedestal]})
const pipette=span('carousel-07','Research plus','Length',[242],'Full length of the blue-capped model alone.')
add('carousel',0,[pipette],{research:[pipette]})

const g5=[
  body('optics-05','GENESYS G5',[376,347,218],'Instrument with the lid closed. The raised lid adds height.'),
  span('optics-07','G5 display','Diagonal',[177.8],'Corner to corner across the screen inside the frame.')
]
const replay=[
  body('optics-15','ASUS MB16AHT',[359.9,12,226.8],'Panel in its own plane, excluding the support.'),
  span('optics-15','ASUS display area','W H',[344.16,193.59],'Visible screen inside the bezel.')
]
add('reader',0,[...g5,...replay],{g5,console:replay})
const tablet=body('office-04','iPad A16',[248.6,7,179.5],'Landscape body excluding buttons, lens and mount.')
const hach=[
  body('water-06','Hach DR6000',[500,460,215],'Closed instrument without the separate tablet.'),
  span('water-06','DR6000 display','Diagonal',[177.8],'Corner to corner inside the screen border.')
]
add('water',0,[...hach,tablet],{dr6000:hach,chart:[tablet]})
const clipboard=body('office-23','MAULflexx clipboard',[225,315,13],'Board with clip, lying flat. Excludes the pen.')
const holder=body('optics-02','SRM 930 holder',[12.7,12.7,57.15],'One metal holder, excluding the case and display carrier.')
add('rack',0,[holder,clipboard],{holder:[holder],maul:[clipboard]})
add('filter',0,[holder],{holder:[holder]})

const imac=[
  span('office-01','iMac','W H',[547,461],'Overall width and height including the stand.'),
  span('office-01','iMac stand','W D',[130,147],'Footprint on the desk.')
]
const keyboard=body('office-02','Magic Keyboard',[278.9,114.9,10.9],'Compact keyboard at its tallest edge.')
const mouse=body('office-03','Magic Mouse',[57.1,113.5,21.6],'Outside of the mouse including its curved top.')
add('desk',0,[...imac,keyboard,mouse,clipboard,plate],{
  imac,keyboard:[keyboard],mouse:[mouse],maul:[clipboard],power:[plate]
})
add('terminal',0,[tablet],{ipad:[tablet]})
const pad=span('office-05','LABSIT 2 seat','W D',[450,420],'Width across the shell and depth of the seat pad.')
add('chair',0,[pad],{seat:[pad]})
const dispenser=body('office-07','Glove box holder',[253,97,142],'Steel case mounted sideways, excluding the loose glove.')
add('ppe',0,[dispenser],{dispenser:[dispenser]})

const tray=body('glass-06','ASTIK’S tube rack',[248,127,70],'Rack alone with tubes removed.')
const short=span('glass-05','Short tube','Ø H',[16,100],'Outer diameter and height from rounded base to rim.')
const long=span('glass-05','Long tube','Ø H',[16,150],'Outer diameter and height from rounded base to rim.')
// A2 is a long tube. Only the first rack exposes isolated part studies.
add('tubes',0,[tray,short,long],{tray:[tray],tube:[long]})
for(const which of [1,2,3])add('tubes',which,[tray,short,long])
const cylinder=span('glass-04','100 mL cylinder','Ø H',[29,256],'Diameter of the barrel above the foot and overall height.')
for(let which=0;which<7;which++)add('cylinder',which,[cylinder])

// Registration order in scene/glass.js determines the study index, even
// after an object moves. The tests compare every entry to its actual model.
const beaker=(ml,d,h)=>span('glass-02',ml+' mL beaker','Ø H',[d,h],'Body diameter below the spout and full height.')
const flask=(ml,d,h)=>span('glass-03',ml+' mL Erlenmeyer flask','Ø H',[d,h],'Base diameter and full height to the rim.')
const b100=beaker(100,50,72),b250=beaker(250,70,97),b400=beaker(400,80,113),b500=beaker(500,85,118)
const f100=flask(100,64,105),f250=flask(250,85,140),f500=flask(500,105,175)
const vessels=[
  f250,b250,b100,b400,f500,f100,
  f250,b500,f500,f250,
  f500,b250,b400,b500,b250,f500,
  f250,f500,b500,b400,b250
]
vessels.forEach((v,which)=>add('glass',which,[v]))

// Signed capacities follow the shelf rows in glass.js. Negative means
// amber SIMAX (glass-20). Its envelopes match the clear KIMBLE sizes.
const bottleSizes=[
  500,-1000,500,1000,-500,-1000,1000,500,-1000,-1000,250,-250,
  250,-250,100, -1000,-1000,500,500, 1000,1000,-500,-500,
  500,500,500,-250, -1000,-1000,500, 250,250,100,
  1000,1000,-500,-500,250, 250,250,500,-1000,-1000, 500,500,500,250,
  1000,-1000,500,500,250,250, -1000,-1000,-1000,1000,500, 1000,1000,1000,
  -500,-500,250,250, -1000,-1000,500,500, 500,500,500,250,100,
  -500,-500,-500,1000, 500,500,250, 1000,1000,500,-500, 500,-500,250,250
]
const sizes={100:[56,100],250:[70,138],500:[86,176],1000:[101,225]}
function bottle(value){
  const ml=Math.abs(value)
  return span(value<0?'glass-20':'glass-01',ml+' mL '+(value<0?'amber':'clear')+' bottle',
    'Ø H',sizes[ml],'Body diameter and overall height with cap closed.')
}
bottleSizes.forEach((value,which)=>add('bottles',which,[bottle(value)]))
// These bottles are fixed to the refrigerator shelves and have no
// individual study index among the portable bottles.
add('fridge',0,[fridge,shelfBox,bottle(-250),bottle(500)],{clips:[shelfBox]})
