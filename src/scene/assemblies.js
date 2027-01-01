import {groups as metal} from './assembly-metal.js'
import {groups as glassware} from './assembly-glassware.js'
import {groups as room} from './assembly-room.js'
import {groups as office} from './assembly-office.js'
import {groups as instruments} from './assembly-instruments.js'
import {groups as fixtures} from './assembly-fixtures.js'

const layouts={
  ...metal,...room,...office,...instruments,...glassware,...fixtures,
  drawer:{
    view:[.59,.78,1],
    items:[
      ['pull','Handle','The short raised bar leaves a gap for fingers. All the handles sit at the same distance below the upper edge.',[0,-.055,.376],({z})=>z>.277],
      ['front','Front panel','The front extends beyond the tray on both sides. Adjacent fronts almost meet when the drawers are closed.',[0,-.02,.16],({z})=>z>.228],
      ['tray','Tray and runners','The sides of the tray sit between the runners. The model shows an empty drawer.',[0,.05,-.05]]
    ]
  },
  glass:name=>{
    const f=name.includes('flask')
    const s=(Number.parseInt(name,10)/250)**.333
    return {
      view:[-.1,.4,1],
      items:[
        ['wall',f?'Flask':'Beaker',f?'The mouth is much narrower than the base. Follow the continuous wall from the rounded lip to the flat bottom.':'A small pouring lip interrupts the circular rim. Rotate to see how little the wall tapers.',[-.055*s,0,0],({name})=>name.includes('Hollow wall')],
        ['water','Water illustration','This tinted surface helps show the space inside the vessel. The image has no measured volume.',[0,0,.088*s],({name})=>name==='Water tint'||name==='Illustrative water surface'],
        ['print','Printed markings','The print follows the outside of the glass. We show the ink as a separate layer here to make it easier to read.',[.055*s,0,0]]
      ]
    }
  }
}

export function layoutFor(id,object,which=0){
  if(!object||!Object.hasOwn(layouts,id)||object.name.startsWith('Stock cartons'))return
  const layout=layouts[id]
  return typeof layout==='function'?layout(object.name,which):layout
}
