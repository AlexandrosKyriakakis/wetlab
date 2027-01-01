export const groups={
  desk:{
    view:[.405,.575,1],
    items:[
      ['display','Review computer','The silver stand supports a wide display. Its screen shows the current report.',[-.649,.389,0],({path})=>path.includes('/ 24-inch report display /'),'imac'],
      ['keyboard','Keyboard','The keyboard sits in front of the display. Tiny raised bars mark the F and J keys.',[.008,.49,-.088],({path})=>path.includes('/ Wireless keyboard /'),'keyboard'],
      ['mouse','Mouse','The mouse sits to the right of the keyboard. Its curved white surface covers a silver base.',[.087,.49,-.075],({path})=>path.includes('/ Wireless mouse /'),'mouse'],
      ['folio','A4 clipboard','A metal clip holds the paper against a blue board. The sheet compares glass filter readings from two different years.',[.18,.54,-.012],({path})=>path.includes('/ MAULflexx A4 clipboard /'),'maul'],
      ['pen','Ballpoint pen','The pen lies beside the clipboard. An arrow-shaped clip runs along the silver half of its barrel.',[-.051,.5,0],({path})=>path.includes('/ Retractable pen /'),'jotter'],
      ['files','Reference files','Four binders stand upright in a metal holder. Labels on the spines distinguish their subjects.',[.45,.44,.026],({path})=>path.startsWith('Reference files /')],
      ['frame','Desk and storage','The worktop spans two end frames. A drawer unit fits underneath, and the socket strip runs along the back.',[0,-.106,0]]
    ]
  },
  ppe:{
    view:[.451,.5,1],
    items:[
      ['coat','Coat and hanger','A hanger rests on the middle hook of the rail. The white coat has a high collar and fastens to one side.',[.243,0,-.016],({path})=>path.startsWith('Hanging coat /'),'howie'],
      ['holder','Glove carton holder','The holder sits above the glasses shelf. Two narrow metal strips frame the front of the carton.',[-.395,.018,-.029],({path})=>path.startsWith('Wall glove dispenser /'),'dispenser'],
      ['carton','Glove carton','The pink carton fits inside the metal holder. A pale glove cuff hangs from the oval opening.',[.03,.026,.046],({path})=>path.startsWith('Glove carton /')],
      ['glasses','Protective glasses','A curved clear lens spans both eyes. Red and grey arms meet the lens at the outer corners.',[.015,-.094,.07],({path})=>path.includes('/ Protective eyewear /'),'rush'],
      ['shelf','Glasses shelf','The glasses rest on this shallow shelf. A small raised edge runs along the front.',[-.377,-.096,-.029]]
    ]
  },
  chair:{
    view:[-.65,.53,1],
    items:[
      ['pads','Seat and back pads','The two dark pads follow the shape of the chair. The wider pad curves over the front of the seat.',[.295,.125,.304],({name})=>name.endsWith(' · cushion'),'seat'],
      ['lever','Underside lever','The dark lever reaches under one side of the seat. Three fine ridges mark its broad end.',[0,.13,.13],({path,name})=>path==='Swivelling seat / Mesh'||path.startsWith('Swivelling seat /')&&/ · (graphite|wheel)$/.test(name)],
      ['shell','Blue shell','The blue shell curves from the seat up the back. A small open grip sits above the maker’s badge.',[-.29,.083,-.304],({path})=>path.startsWith('Swivelling seat /')],
      ['castor','Twin-wheel castor','Two small wheels sit side by side. A narrow gap separates the pair.',[.098,-.11,.115],({path})=>path.startsWith('Castor / Twin wheel /'),'castor'],
      ['base','Column and base','Five polished spokes spread out from the central column. Each spoke ends in a pair of wheels.',[0,-.056,0]]
    ]
  },
  stool:{
    view:[.482,.55,1],
    items:[
      ['pad','Round seat pad','The dark pad curves gently towards the rim. A shallow shell forms the underside of the seat.',[-.281,.049,0],({path})=>path.startsWith('Adjustable seat /')&&!path.includes('/ Height release /')],
      ['ring','Ring under the seat','Three short arms reach up from this narrow ring. The wider ring near the base is the footrest.',[-.28,-.152,0],({path})=>path.includes('/ Height release /')],
      ['legs','Five cast legs','Five tapered legs spread out below the column. Each has a dark rubber glide at its outer end.',[-.28,-.042,0],({path})=>path.startsWith('Glide and cast base /')],
      ['column','Column and footrest','Four short ribs connect the footrest to the central column. The polished ring is about as wide as the seat.',[.295,.038,0]]
    ]
  },
  terminal:{
    view:[.48,.46,1],
    items:[
      ['display','Request tablet','The display shows the current request. A narrow black border surrounds the screen.',[-.154,-.095,.035],({path})=>path.startsWith('iPad A16 /'),'ipad'],
      ['mount','Wall bracket','The tablet sits against a dark inset. Four small metal circles mark the corners of the wider backing plate.',[.154,.095,-.035]]
    ]
  }
}
