// The arm is a nested chain of shells. Match the outer branches before
// their ancestors so each shell keeps its own markings and small fittings.
const arm={
  view:[1,.37,.87],
  items:[
    ['hand','Hand and fingers','The two dark pads face each other. Both fingers belong to the hand at the tip of the arm.',[-.15,-.045,.42],({path})=>path.includes(' / hand / '),'hand'],
    ['wrist','Wrist','The wrist is the short section just above the hand. A metal band circles its lower edge.',[-.11,.085,.38],({path})=>path.includes(' / link6'),'collar'],
    ['forearm','Forearm','The forearm spans the gap between elbow and wrist. Raised letters follow the curve of its dark strip.',[-.055,.146,.175],({path})=>path.includes(' / link5'),'forearm'],
    ['elbow','Elbow','The elbow links the shoulder to the forearm. Dark covers wrap around the ends of the pale shells.',[0,.16,.02],({path})=>path.includes(' / link3'),'elbow'],
    ['shoulder','Shoulder','The broad shoulder sits above the base. A thin seam follows the curve where two pale shells meet.',[.075,.029,-.063],({path})=>path.includes(' / link1'),'shoulder'],
    ['base','Base and display plate','The round base carries the maker’s name. The slotted plate beneath it belongs to the exhibit.',[.10,-.087,-.11],null,'base']
  ]
}

const fridge={
  view:[-.395,.28,1],
  items:[
    ['door','Glass door','The tall glass pane lets you see the shelves. A white frame surrounds it and carries the long handle.',[.735,-.014,.865],({path})=>path.startsWith('Right hinge'),'door'],
    ['boxes','Storage boxes','The blue clips curve over the clear lids. Each label names a shelf position in this exhibit.',[-.10,-.005,.285],({path})=>path.startsWith('Closed storage box'),'clips'],
    // The static bottle caps and amber neck rings share two merged materials
    // with no bottle ancestor. Their centres are inside the upper bottle rows.
    ['bottles','Glass bottles','The smaller bottles have amber glass. Both sizes are empty display models with blue caps.',[.14,.029,.492],({path,y,z})=>path.includes('screw-top bottle')||(path.startsWith('Liebherr SRFvg')&&y>1.17&&y<1.38&&z>.075&&z<.14)],
    ['cabinet','Cabinet and shelves','Five wire shelves span the tall white cabinet. Look for the maker’s name on the strip above the opening.',[-.725,.013,-.39],null,'jamb']
  ]
}

const chamber={
  view:[-.34,.53,1],
  items:[
    ['panel','Red corner panel','The red triangle carries the brand name, display and keys. These are visual details in the model.',[.33,.342,.70],({path})=>path.includes('Control fascia'),'panel'],
    ['outer','Outer door','The solid outer door has a curved dark handle. On the other side, raised lines cross the silver lining.',[.382,-.13,.669],({path})=>path.startsWith('Outer door hinge'),'liner'],
    ['glass','Inner glass door','The transparent pane sits behind the solid door. A short dark latch marks one edge.',[-.013,-.095,.213],({path})=>path.startsWith('Glass door hinge'),'pane'],
    ['cabinet','Cabinet and shelves','A dark border traces the opening in the white cabinet. Two wire shelves sit inside the metal lining.',[-.397,.151,-.33]]
  ]
}

const pedestal={
  view:[-.36,.40,1],
  items:[
    ['top','Worktop','A dark edge runs around the flat square top. The incubator sits on this surface in the room.',[.415,.19,.175],({name,y})=>name==='Mesh'&&y>.88],
    ['frame','Wheeled frame','Four posts frame two open shelves. The small wheels distinguish this stand from the fixed benches.',[-.295,-.055,-.114]]
  ]
}

export const groups={arm,fridge,incubator:name=>name==='Mobile instrument pedestal'?pedestal:chamber}
