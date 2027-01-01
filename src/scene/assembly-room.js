// Floor, wall and ceiling origins are shared in the room model. Both door
// headers live under Suspended ceiling to hide them in the top-down plan.
const header=path=>path.startsWith('Suspended ceiling / Doorway headers')
const deck=({path,y})=>(path==='Mesh'&&y>.87)||path.startsWith('Window return /')
const drawers=({path})=>path.startsWith('Four-drawer pedestal /')
const cupboards=({path})=>path.startsWith('Mobile cabinet /')

export const groups={
  room:{
    view:[.56,-.308,1],
    items:[
      ['ceiling','Suspended ceiling','Thin rails trace a grid of squares. Light panels and grilles occupy spaces in the same grid.',[0,5.65,0],({path})=>path.startsWith('Suspended ceiling /')&&!header(path),'tiles'],
      ['windows','Window wall','Two deep openings frame the view outside. The blinds and their narrow slats sit inside the recesses.',[0,4.27,-.3],({path})=>path.includes('North • daylight glazing'),'window'],
      ['west','West wall','This wall runs along the long side of the room. A short boxed section projects into the corner beside the windows.',[-6.4,1.1,0],({name})=>name==='West wall'||name==='North-west boxed return'],
      ['east','East wall','The wall changes direction near the entrance. That step matches the notch in the floor.',[6.4,-1.1,0],({path,name,z})=>['East wall','Recessed corner','Entrance return'].includes(name)||path==='Envelope and glazing / Mesh'&&z<4],
      ['partition','Observation room','The inner wall turns a corner beside the doorway. Two narrow windows look into the main room.',[1.4,-.78,-3.1],({path,z})=>path.includes('Observation room /')||header(path)&&z<3],
      ['floor','Floor and edges','The slab follows the outline in the campus drawing. Curved vinyl edges trace the inside of the outer walls.',[0,-6.93,0],({path})=>path.startsWith('Continuous floor')||path.startsWith('Envelope and glazing / Vinyl upstand'),'floor'],
      ['entrance','Entrance wall','The outer door contains a tall strip of glass. A small dial and switch sit beside the frame.',[0,-5.75,.3],null,'switch']
    ]
  },
  partition:{
    view:[-.56,.36,-1],
    items:[
      ['door','Glazed doorway','The narrow pane belongs to the door itself. The dark frame surrounds the opening between the two rooms.',[0,-.06,.02],({path})=>path.startsWith('Study doorway /'),'door'],
      ['channel','Wall channel','Two white socket plates sit along this horizontal strip. It sits below the wider of the two windows.',[.53,-1.57,-.15],({path})=>path.startsWith('Utility rail /'),'trunking'],
      ['side','Short return wall','The solid section turns away from the windows. Its curved floor edging follows the corner.',[1.54,.09,-.9],({path,x,z})=>path==='Mesh'&&z>2.6||path.startsWith('Vinyl upstand /')&&x>-.05,'floor'],
      ['outer','Narrow side window','The narrower opening is next to the long outside wall. The glass sits between dark seals above a pale sill.',[-1,.18,0],({x})=>x< -1.5,'sidelight'],
      ['inner','Window by the display','This opening is slightly wider than its neighbour. The small dark bracket sits in front of the glass.',[.59,.18,.12]]
    ]
  },
  island:{
    view:[.29,.21,1],
    items:[
      ['shelves','Island shelves','Two upright posts rise through the middle of the shelves. Each level has a narrow ledge facing each aisle.',[.35,.78,0],({path})=>path.startsWith('Island service spine /')&&!path.includes('Angled service channel'),'spine'],
      ['outlets','Angled socket rails','Two long channels face opposite sides of the island. Their sloping faces carry pairs of sockets.',[-2.47,.65,0],({path})=>path.includes('Angled service channel'),'rail'],
      ['top','Worktop','Three surface panels meet at fine seams. A darker line around the edge reveals the layer beneath.',[0,.25,0],deck,'island'],
      ['drawers','Drawer units','Each bank has four handles in a column. The lowest drawer face is taller than the other three.',[-.5,-1.34,.11],drawers],
      ['cupboards','Rolling cupboards','Paired doors meet beneath the handles. Small wheels sit under the corners of each cupboard.',[.5,-1.34,.11],cupboards,'cabinet'],
      ['frame','Double-sided frame','The centre panel runs along the island. The supports reach out to both edges of the worktop.',[0,-.18,-.05],null,'support']
    ]
  },
  bench(name){
    if(name.startsWith('Wall outlet'))return null
    if(name==='Freestanding camera table')return {
      view:[.41,.22,1],
      items:[
        ['top','Camera tabletop','The broad top projects past the two supports. A fine dark edge runs around the pale surface.',[0,.18,0],deck],
        ['frame','Table frame','Two end supports share a solid back panel. The open space faces the aisle.',[0,-.14,0],null,'support']
      ]
    }
    const north=name==='Window bench',west=name==='West instruments bench'
    return {
      view:[.305,.18,1],
      items:[
        !north&&['shelves','Wall shelves','Short brackets carry two long shelves. Rows of small slots run down the upright strips.',[0,.83,0],({path})=>path.includes('Slotted shelf standards'),'shelves'],
        ['rail','Wall channel','A narrow strip runs behind the bench. Pairs of sockets stand out along its front face.',[0,north ? 1.15 : .5,0],({path})=>path.includes(' services /'),'trunking'],
        name==='East instruments bench'&&['sink','Wash station','The sink occupies the end of the run. Its tall tap and peg board rise above a separate cupboard.',[.57,-.15,.18],({path})=>path.startsWith('Wash station /')],
        ['top','Worktop','Pale panels form the long work surface. A thin dark band follows its edge.',[0,north ? .49 : .18,0],deck,'romero'],
        west ? ['storage','Mobile storage','Cupboards stand at both ends of the run. The two narrower units between them have four drawers each.',[0,-1.27,.12],item=>drawers(item)||cupboards(item),'cabinet'] :
        ['cupboards','Rolling cupboards','The doors meet in pairs beneath the handles. The corners rest on twin wheels.',[0,north ? -1.69 : -1.27,.12],cupboards,'cabinet'],
        ['frame','Bench frame','The back panel runs between the end supports. Uprights divide the space into bays beneath the top.',[0,-.2,0],null,'support']
      ].filter(Boolean)
    }
  },
  sink:{
    view:[.52,.62,1],
    items:[
      ['rack','Drying rack','The board carries several rows of angled pegs. A slim tray sits just beneath them.',[.5,.1,-.12],({path})=>path.startsWith('Drying board and drip tray'),'dry'],
      ['bowl','Bowl and tap','The arched tap stands above the steel bowl. The round strainer marks the lowest part of the basin.',[-.91,.17,.16],({path})=>/steel bowl|^(White swan-neck tap|Running tap|Drain strainer) /.test(path),'bowl'],
      ['base','Sink cupboard','A broad panel sits above two doors. The recessed strip at the bottom leaves room for feet.',[.05,-.43,.05],({path})=>path.startsWith('Sink base /'),'base'],
      ['deck','Draining board','Parallel ridges run beside the opening for the bowl. Raised edges border the back and the two ends.',[.18,.01,.05],null,'deck']
    ]
  }
}
