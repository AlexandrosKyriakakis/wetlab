export const groups={
  microscope:{
    view:[.51,.29,1],
    items:[
      ['camera','Camera and collar','The small black camera sits above the viewing head. A silver collar joins the two shapes.',[.193,.012,0],({path})=>/Digital Sight 100|Silver camera collar/.test(path),'ds100'],
      ['head','Viewing head','Two angled tubes end in soft eyecups. A round fitting on top sits beneath the camera.',[-.249,.084,0],({path})=>path.includes('Trinocular head'),'head'],
      ['tube','Ring and side dial','The striped ring sits just below the viewing head. A short black arm carries a round dial to one side.',[-.259,.012,0],({path})=>path.includes('Intermediate tube')],
      ['lenses','Five objectives','Five short lenses form a ring above the stage. Colored bands and printed marks distinguish their barrels.',[-.267,.032,0],({path})=>path.includes('Reversed quintuple nosepiece'),'objectives'],
      ['stage','Circular stage','The dark round platform sits beneath the lenses. Fine markings follow its outer edge.',[-.276,-.023,0],({path})=>path.includes('Graduated circular stage'),'stage'],
      ['wheels','Focus wheels','A pair of wheels sits low on the stand. Each has a smaller dial inside the outer ring.',[-.3,-.072,0],({path})=>path.includes('Concentric focus wheel'),'focus'],
      ['stand','Stand and bridge','The broad foot curves up into a rear column. The upper arm reaches forward over the stage.',[.22,.002,0]]
    ]
  },
  scope:{
    view:[.48,.295,1],
    items:[
      ['head','Binocular head','The two eyepieces share a dark angled housing. The wide circular base rests on the white stand.',[-.163,.03,0],({path})=>path.startsWith('Folding binocular head'),'eyepieces'],
      ['lenses','Four objectives','Four short lenses sit in a circle below the head. A colored band wraps around each barrel.',[-.202,-.044,0],({path})=>path.startsWith('Objective carrier'),'objective'],
      ['wheels','Focus wheels','The paired wheels sit on opposite sides of the base. Narrow ridges cover their outer edges.',[-.199,-.011,0],({path})=>path.startsWith('Concentric focus wheel')],
      ['stand','Stand and stage','The curved white stand surrounds the rectangular stage. A silver clip crosses the dark platform.',[.132,-.016,0],null,'platform']
    ]
  },
  screen:{
    view:[.48,.28,1],
    items:[
      ['image','Displayed image','The picture and its captions form a single visual layer. This view keeps the image that was on screen.',[.146,-.22,.058],({path})=>path.startsWith('Archive display')],
      ['panel','Monitor housing','The dark frame surrounds the image. Closely spaced vents run along the raised rear shell.',[.144,.128,-.06],({path})=>path.startsWith('P2425H · panel'),'panel'],
      ['stand','Monitor stand','The silver upright rises from a broad, flat foot. A narrow opening sits near the bottom of the upright.',[-.358,.028,0],null,'pedestal']
    ]
  },
  centrifuge:{
    view:[.55,.46,1],
    items:[
      ['panel','Front panel','Two blue dials sit below a rectangular display. The standby message is part of the illustration.',[-.262,-.013,.032],({path})=>path.startsWith('Closed faceplate'),'faceplate'],
      ['feet','Dark feet','Four round pads sit beneath the curved shell. They mark the corners of its footprint.',[.083,-.163,0],({path,y})=>path.endsWith('fittings')&&y<.01],
      ['case','Closed housing','A fine dark seam outlines the upper cover. The maker and model appear along the lower front edge.',[.086,.034,0]]
    ]
  },
  balance:{
    view:[.56,.39,1],
    items:[
      ['cell','Reference cell','This blue-capped shape appears in the water comparison. It represents the same volume in both examples.',[.243,-.249,.022],({path})=>path.startsWith('Density reference cell'),'cell'],
      ['pan','Weighing pan','The shallow metal disc sits just above the floor of the enclosure. Its rim catches a narrow band of light.',[-.245,-.204,0],({path})=>path.startsWith('Weighing pan'),'pan'],
      // Both panes travel along Z. Their X signs stay fixed in every pose.
      ['left','Left glass panel','This pane runs along the left side of the glass enclosure. A narrow edge outlines the clear surface.',[-.213,.007,0],({path,x})=>path.startsWith('Glass sliders')&&x<0],
      ['right','Right glass panel','A white handle curves away from the glass. Two small fasteners mark the outside face.',[.213,.007,0],({path})=>path.startsWith('Glass sliders'),'shield'],
      ['display','Sloped display','Four pale keys line the lower edge of the panel. A small circular window sits to the right of the readout.',[.024,-.131,0],({path})=>path.startsWith('Sloped keypad'),'readout'],
      ['frame','Housing and frame','Slim corner posts link the top frame to the base. A red stripe marks the front edge of the glass roof.',[0,.012,0]]
    ]
  }
}
