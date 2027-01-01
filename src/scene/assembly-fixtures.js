export const groups={
  reader:{
    view:[-.17,.665,1],
    items:[
      ['display','Reader display','The tall screen sits in a sloped black frame. A blue strip runs along its lower edge.',[-.193,.28,0],
        ({path})=>/\/ (Instrument surround|Instrument display|Back of display)/.test(path),'g5'],
      ['carousel','Eight-position carousel','Eight openings form a circle around the blue grip. A smaller ring carries the numbers.',[-.03,.315,-.04],
        ({path})=>path.includes('/ Open optical chamber /'),'samplewheel'],
      ['cover','Curved cover','The dark cover occupies the right side of the reader. Its rounded corner echoes the curve of the white housing.',[.327,.189,.148],
        ({path})=>path.includes('/ G5 compartment cover /'),'g5'],
      ['support','Folding support','The wide panel sits behind the replay screen. Its small central foot meets the bench.',[.26,-.054,.064],
        ({path})=>path.includes('/ Folding support /'),'console'],
      ['replay','Replay display','The wide screen belongs to the exhibit. It shows the historical record separately from the reader’s own display.',[.26,.19,.064],
        ({path})=>path.startsWith('Replay terminal /'),'console'],
      ['body','GENESYS G5 housing','The circular opening marks the position of the carousel. The model name appears on the curved white front.',[-.142,-.119,0],null,'g5']
    ]
  },
  rack:{
    view:[.5,1.09,1],
    items:[
      ['case','Filter case','The round tin has four openings. A separate carrier holds the frame from the empty spot.',[-.127,.086,0],
        ({path})=>path.includes('/ Rolled case shell /'),'case'],
      ['lid','Printed lid','The thin silver line follows the edge of the lid. The lettering identifies the set of glass filters.',[.046,.195,0],
        ({path})=>path.includes('/ Removable case lid /'),'case'],
      ['holders','Filter holders','The three small frames sit together in the tin. The letter R marks the empty reference holder.',[-.316,.047,0],
        ({path})=>path.includes('anodized holder /'),'holder'],
      ['record','1974 reference sheet','The clipboard carries the printed glass filter record. The three columns of percentages correspond to different filters.',[-.147,-.053,-.064],
        ({path})=>path.includes('/ Archive folio /'),'maul'],
      ['pen','Parker Jotter pen','The pen lies beside the clipboard. The narrow clip ends in an arrowhead.',[-.116,-.053,-.066],
        ({path})=>path.includes('/ Capped blue pen /'),'jotter'],
      ['stand','Carrier stand','The raised stand belongs to the exhibit. The circular pad and the filter case share its top shelf.',[.089,-.14,0],null,'stand']
    ]
  },
  water:{
    view:[.27,.60,1],
    items:[
      ['panel','Sloping top panel','The silver grip and blue screen border distinguish the two sides. The display is dark in this exhibit.',[-.042,.174,0],
        ({path})=>path.includes('/ Sloping control deck /'),'dr6000'],
      ['tablet','Water study tablet','The tablet shows a chart of light passing through water. The values come from a calculation in the exhibit.',[.137,.231,0],
        ({path})=>path.includes('/ Tablet holder /'),'chart'],
      ['stand','Folding tablet stand','Two curved rests support the tablet. Soft strips line the surfaces that touch its lower edge.',[.111,-.084,0],
        ({path})=>path.includes('/ R1 display stand /'),'r1'],
      ['housing','DR6000 housing','The dark blue shell has a bowed front. The oval badge follows the curve above the two blue markings.',[-.042,-.157,0],null,'dr6000']
    ]
  }
}
