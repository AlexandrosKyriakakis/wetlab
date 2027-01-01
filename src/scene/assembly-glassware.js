export const groups={
  carousel:{
    view:[.08,.32,1],
    items:[
      ['blue','Blue pipette','The blue top matches the band on the handle. This pipette measures 242 mm from end to end.',[.218,.026,.029],({name})=>/blue shell/i.test(name),'research'],
      ['yellow','Yellow pipette','The yellow band wraps around the grip. A long, narrow stem gives this pipette its distinctive profile.',[.276,.01,.114],({name})=>name.includes('yellow shell')],
      ['grey','Gray pipette','The gray band sits just below a dark window. At the opposite end the body tapers to a fine silver point.',[.19,.038,.123],({name})=>name.includes('grey shell')],
      ['amber','Amber pipette','An amber button tops the white handle. The lower stem narrows in small steps.',[-.136,.001,-.108],({name})=>name.includes('amber shell')],
      ['purple','Purple pipette','The purple pipette has the broadest lower body. Its short end gives it a different outline from its neighbors.',[-.171,-.021,-.016],({name})=>name.includes('purple shell')],
      ['black','Black pipette','The black button and stripe stand out against the pale body. The silver stem tapers to a narrow point.',[-.231,-.056,-.102],({name})=>name.includes('black shell')],
      ['cradles','Upper cradles','Six short white bridges form a ring. Each sits beneath the curved top of a pipette.',[.077,.056,.022],({name})=>name.includes('cradle'),'carousel'],
      ['forks','Lower supports','The lower forks curve around the pipette handles. Each lines up with a cradle above it.',[.077,-.026,.022],({name})=>name.includes('lower supports'),'carousel'],
      ['stand','Stand and foot','A wide circular foot supports a slender column. A blue crown marks the top of the stand.',[-.076,0,-.021],null,'carousel']
    ]
  },
  // The white racks have a much shorter front row than the blue and yellow racks.
  tubes:(_,which)=>({
    view:[.29,.53,1],
    items:[
      ['tube','Glass tube A2','The address A2 means row A, column 2. This tube has a rounded end and stands 150 mm tall.',[.038,.052,-.05],({path})=>path.startsWith('Glass tube A2 /'),'tube'],
      ['short','100 mm tube size','The 100 mm size appears in the front half of the rack. Its rim sits below the rim of A2.',[which===1||which===3 ? -.044 : -.133,.054,-.032],({path})=>/^Glass tube [ABC]\d+ /.test(path)],
      ['tall','150 mm tube size','The back rows hold the longer tubes. Both sizes have the same outer diameter.',[.109,.054,.03],({path})=>path.startsWith('Glass tube ')],
      ['rack','Numbered rack','Letters identify six rows and numbers identify twelve columns. Two layers of openings line up over a slotted base.',[0,-.083,0],null,'tray']
    ]
  }),
  cylinder:{
    view:[.15,.59,1],
    items:[
      ['foot','Six-sided base','The wide foot meets the narrow tube at a raised collar. Six flat edges give the base its shape.',[-.114,.035,0],({name})=>name==='Six-sided base'],
      ['liquid','Water profile','The upper surface curves upward at the glass wall. This curved surface is called the meniscus.',[.096,.04,0],({name})=>name.includes('water surface')||name==='Water line overlay'],
      ['glass','Glass and scale','A small spout breaks the circle of the rim. Each short interval on the printed scale represents one milliliter.',[0,0,0]]
    ]
  },
  bottles:name=>{
    const size=parseInt(name,10)
    const gap=({100:.074,250:.099,500:.122,1000:.15})[size]||.105
    return {
      view:[.14,.6,1],
      items:[
        ['cap','Ribbed cap','The cap covers the neck of the bottle. Fine vertical ridges run around its outside edge.',[gap*.6,0,0],({path})=>path.startsWith('Fluted screw cap')],
        ['ring','Pouring ring','This thin band sits below the cap. Its narrow edge projects just beyond the glass neck.',[gap*.6,-gap*.68,0],({name})=>name==='Pouring ring'],
        ['body','Bottle and label','The curved shoulder narrows into a short neck. The printed volume and blank writing patch share the same face.',[-gap*.4,0,0]]
      ]
    }
  },
  filter:{
    view:[.29,.27,1],
    items:[
      ['filter','Neutral glass','The dark glass lets a fraction of the incoming light through. One clipped corner breaks its rectangular outline.',[.074,.018,.002],({name})=>name==='Neutral glass','holder'],
      ['holder','Filter holder','The black frame surrounds the glass. Its tall opening has rounded ends and a narrow rim.',[.038,.009,0],({path})=>path.startsWith('SRM 930'),'holder'],
      // Only the two base plates and a sleeve stripe are unnamed. Their local heights are fixed.
      ['base','Display base','Two stacked plates form the wide foot. The base belongs to the exhibit carrier.',[-.03,-.014,0],({path,y})=>path==='Mesh'&&y<.0105],
      ['sleeve','Display sleeve','The larger sleeve makes the filter easy to spot in the replay. The label shows the nominal percentage for this glass.',[-.03,.009,0]]
    ]
  }
}
