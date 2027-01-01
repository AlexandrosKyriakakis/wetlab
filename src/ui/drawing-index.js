// Each row names one exterior by its index in the room's exhibit list.
// The optional keys are the isolated views from scene/details-*.js. Keep
// each exterior immediately before its details, including repeated fittings.
const sections=[
  ['Room and fittings',[
    ['room',0,'ScaleLab 6 room shell',{
      floor:'Vinyl floor and slab',
      window:'Exterior window frame',
      blind:'Venetian blind',
      switch:'Wall dial and switch',
      tiles:'Ceiling tiles and rails',
      light:'Recessed ceiling light',
      diffuser:'Swirl diffuser',
      grille:'Perforated ceiling grille',
      detector:'Round ceiling detector',
      sensor:'Square ceiling fitting'
    }]
  ]],
  ['Observation room',[
    ['partition',0,'Observation room partition',{
      door:'Glazed interior door',
      sidelight:'Interior window',
      floor:'Curved floor edge',
      trunking:'Partition service channel',
      power:'Partition socket plate'
    }],
    ['terminal',0,'Wall-mounted request terminal',{
      ipad:'Request tablet without bracket'
    }],
    ['ppe',0,'Protective equipment display',{
      howie:'Lab coat and hanger',
      rush:'Protective glasses',
      dispenser:'Glove carton and holder'
    }],
    ['desk',0,'Review desk',{
      desktop:'Computer and accessories',
      imac:'iMac and stand',
      keyboard:'Wireless keyboard',
      mouse:'Wireless mouse',
      maul:'Desk clipboard',
      jotter:'Desk pen',
      power:'Desk wall socket'
    }],
    ['chair',0,'Swivel desk chair',{
      seat:'Chair seat and backrest',
      castor:'Chair castor'
    }]
  ]],
  ['Entrance cabinets',[
    ['fridge',0,'Glass-front refrigerator',{
      door:'Refrigerator door',
      pull:'Refrigerator door pull',
      trim:'Refrigerator display and lock',
      jamb:'Upper door frame and logo',
      clips:'Lidded storage box',
      arches:'Blue lid clips',
      address:'A1 shelf label'
    }],
    ['incubator',0,'BINDER BD 56 incubator',{
      panel:'Red corner panel',
      keys:'Five key faces',
      handle:'Outer door pull',
      liner:'Outer door lining',
      pane:'Inner glass door',
      latch:'Inner door latch'
    }],
    ['incubator',1,'Mobile instrument pedestal'],
    ['bench',4,'Wall outlet behind pedestal',{
      power:'Pedestal wall socket plate'
    }]
  ]],
  ['Island and aisles',[
    ['island',0,'Double-sided central island',{
      island:'Island worktop and frame',
      support:'Island end support',
      spine:'Island shelves',
      rail:'Angled socket rail',
      power:'Island double outlet',
      cabinet:'Island rolling cupboard',
      castor:'Island cupboard castor'
    }],
    ['drawer',0,'Top drawer with three dividers'],
    ['drawer',1,'Second drawer with one divider'],
    ['drawer',2,'Third drawer without dividers'],
    ['drawer',3,'Deep bottom drawer'],
    ['stool',0,'Stool by the west bench'],
    ['stool',1,'Stool by the camera table']
  ]],
  ['Optical display',[
    ['arm',0,'Franka Research 3 robot arm',{
      hand:'Robot hand and fingers',
      finger:'Single gripper finger',
      collar:'Brushed wrist collar',
      emblem:'Wrist emblem',
      forearm:'Lettered forearm',
      elbow:'Elbow covers',
      shoulder:'Shoulder shells',
      base:'Arm base and maker mark',
      plinth:'Slotted display plate',
      boot:'Ribbed cable sleeve'
    }],
    ['rack',0,'Filter stand and case',{
      stand:'Bare carrier stand',
      case:'Filter case and lid',
      holder:'Empty reference holder',
      maul:'1974 reference sheet',
      jotter:'Filter stand pen'
    }],
    ['filter',0,'Glass filter in display carrier',{
      holder:'Filter holder with glass'
    }],
    ['reader',0,'Optical reader and display',{
      g5:'GENESYS G5 reader',
      samplewheel:'Eight-position reader carousel',
      console:'Separate replay display'
    }]
  ]],
  ['Glassware and racks',[
    // Capacities name the vessels. Fill colors describe the illustration.
    ['bottles',14,'100 mL clear bottle'],
    ['bottles',10,'250 mL clear bottle'],
    ['bottles',11,'250 mL amber bottle'],
    ['bottles',0,'500 mL clear bottle'],
    ['bottles',4,'500 mL amber bottle'],
    ['bottles',3,'1000 mL clear bottle'],
    ['bottles',1,'1000 mL amber bottle'],
    ['glass',2,'100 mL low-form beaker'],
    ['glass',1,'250 mL low-form beaker'],
    ['glass',3,'400 mL low-form beaker'],
    ['glass',18,'500 mL low-form beaker'],
    ['glass',7,'500 mL beaker · pale blue fill'],
    ['glass',13,'500 mL beaker · teal fill'],
    ['glass',5,'100 mL Erlenmeyer flask'],
    ['glass',6,'250 mL Erlenmeyer flask'],
    ['glass',0,'250 mL flask · teal fill'],
    ['glass',4,'500 mL Erlenmeyer flask'],
    ['glass',10,'500 mL flask · pale blue fill'],
    ['glass',8,'500 mL flask · gold fill'],
    ['cylinder',0,'100 mL graduated cylinder'],
    ['tubes',0,'Blue rack · 34 tubes',{
      tray:'Empty 72-place tube rack',
      tube:'Glass tube A2'
    }],
    ['tubes',1,'West white rack · 16 tubes'],
    ['tubes',2,'Yellow rack · 17 tubes'],
    ['tubes',3,'Island white rack · 16 tubes'],
    // Each island group represents a distinct label. The wall shelves
    // repeat the same stock in larger groups spread across several walls.
    ['island',1,'Glass tube cartons'],
    ['island',2,'Beaker cartons'],
    ['island',3,'Glass bottle carton']
  ]],
  ['West bench',[
    ['bench',0,'West instrument bench',{
      romero:'West worktop and frame',
      support:'West bench end support',
      shelves:'West wall shelves',
      trunking:'West wall service channel',
      power:'West bench double outlet',
      cabinet:'West rolling cupboard',
      castor:'West cupboard castor'
    }],
    ['carousel',0,'Carousel with six pipettes',{
      carousel:'Empty pipette stand',
      research:'Blue pipette'
    }],
    ['balance',0,'Analytical balance',{
      shield:'Balance glass side door',
      pan:'Weighing pan',
      readout:'Balance display',
      cell:'Water reference cell'
    }],
    ['water',0,'Water and light display',{
      dr6000:'Hach DR6000 reader',
      chart:'Water chart tablet',
      r1:'Folding tablet stand'
    }]
  ]],
  ['Window bench',[
    ['bench',1,'Bench beneath the windows',{
      romero:'Window worktop and frame',
      support:'Window bench end support',
      trunking:'Window wall service channel',
      power:'Window bench double outlet',
      cabinet:'Window bench cupboard',
      castor:'Window bench cupboard castor'
    }],
    ['scope',0,'Teaching microscope',{
      eyepieces:'Paired eyepieces',
      objective:'Single objective lens',
      platform:'Rectangular microscope stage'
    }]
  ]],
  ['Microscope corner',[
    ['bench',3,'Freestanding camera table',{
      support:'Camera table end support'
    }],
    ['microscope',0,'Microscope with camera',{
      ds100:'Digital Sight 100 camera',
      head:'Trinocular viewing head',
      objectives:'Five objective lenses',
      stage:'Circular microscope stage',
      focus:'Focus wheel'
    }],
    ['screen',0,'Sandstone image monitor',{
      panel:'Monitor housing',
      pedestal:'Monitor stand'
    }]
  ]],
  ['East bench and sink',[
    ['bench',2,'East instrument bench',{
      romero:'East worktop and frame',
      support:'East bench end support',
      shelves:'East wall shelves',
      trunking:'East wall service channel',
      power:'East bench double outlet',
      dataoutlet:'East bench data outlet',
      cabinet:'East rolling cupboard',
      castor:'East cupboard castor'
    }],
    ['centrifuge',0,'Closed centrifuge',{
      faceplate:'Centrifuge front panel'
    }],
    ['sink',0,'Sink and tap',{
      bowl:'Steel sink bowl',
      tap:'Swan-neck tap',
      handle:'Tap handle',
      drain:'Drain strainer',
      deck:'Draining board',
      dry:'Drying rack',
      base:'Sink cupboard'
    }]
  ]]
]

export const atlas=sections.flatMap(([section,rows])=>
  rows.flatMap(([id,which,exterior,parts])=>
    Object.entries({'':exterior,...parts}).map(([key,title])=>({id,which,key,section,title}))))
