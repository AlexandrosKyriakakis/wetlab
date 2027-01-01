// Labels on the individual components of the illustrated exhibits.
// Object names refer to meshes assembled by the 3D scene builders.
const microscope=[
 ['Objective barrel','Objective lens','The lens near the object forms the first enlarged image. Compare the cluster of objectives with the tubes near the observer.'],
 ['Eyepiece tube','Eyepiece','The eyepiece is where the observer looks. The nearby screen in the room shows two archival views of a rock.'],
 ['Concentric focus wheel','Focus wheel','Focus determines which plane looks sharp. The model shows the exterior shape of the wheel.'],
 ['Curved rear grip','Stand','The rigid frame keeps the optical parts together. Rotate the model to see the curve behind the head.']
]
export const landmarks={
  room:[
    ['External entrance','Entrance','The entrance sits in the return of the long wall. Rotate the shell to see the shape of the opening.'],
    ['North • daylight glazing','Window','The deep recess sets the glass back from the inner wall. Look for the blind at the head of the opening.'],
    ['Observation room','Side room','The internal window separates the two spaces while keeping a line of sight to the island.']
  ],
  bench:[
    ['West services','Service strip','The white channel at the back keeps the outlets above the working surface.'],
    ['Mobile cabinet','Cabinet','The cupboard rolls beneath the worktop on small castors.'],
    ['Four-drawer pedestal','Drawer unit','Four fronts share one housing. Each drawer has its own handle.']
  ],
  island:[
    ['Island service spine','Center rail','The raised rail between the two work surfaces carries shelves and angled sockets.'],
    ['Mobile cabinet','Cabinet','Storage fits under the work surface between the bench supports.']
  ],
  partition:[
    ['Hinged study door','Door','The glazed door moves in its own frame. The side window stays fixed.'],
    ['Utility rail','Service strip','A short section of the outlet channel runs below the window.']
  ],
  drawer:[],
  arm:[
    ['Display plinth','Base plate','The base stays fixed while parts of the arm turn. This plate belongs to the exhibit.'],
    ['link4Surface','Joint housing','The outer shell surrounds a joint. Use the highlight control to see which pieces move together.'],
    ['hand','Hand','The gripper sits at the tip of the arm. It carries a cassette in the optical replay. The hand itself takes no readings.'],
    ['fingerL','Gripper finger','A second finger faces this one. Watch the gap change as the animation picks up and returns the cassette.']
  ],
  fridge:[
    ['Insulated door','Door','The door separates a storage space from its surroundings. The model shows motion only.'],
    ['Closed storage box A1','Storage box','A visible address helps distinguish one position from another. No contents or temperature are assigned here.'],
    ['Closed storage box C1','Lower shelf','The lower position can look similar to a higher one. The label keeps their identities distinct.']
  ],
  incubator:[
    ['Insulated outer door','Outer door','The outer panel closes over the cabinet. It moves independently of the inner glass.'],
    ['Glass inner door','Viewing door','A transparent inner panel makes the chamber visible when the outer door opens.'],
    ['Control fascia · display only','Display','The face is a visual reference. The simulator makes no prediction about the environment inside.']
  ],
  microscope:[...microscope.slice(0,3),
    ['Rear column','Stand','The column supports the viewing head and camera above the round stage. Follow its profile down toward the base.']],
  scope:microscope,
  water:[
    ['Sample compartment cover','Cover','A raised grip crosses the gray cover on the Hach instrument. The closed lid defines the upper profile.'],
    ['DR6000 display area','Instrument screen','This display stays dark. The separate iPad presents the absorption calculation.'],
    ['R1 display stand','Tablet stand','The joint and folding foot support the separate display at an angle.'],
    ['Illumination head','Light source','The illustrated beam starts here. The selected wavelength determines its color.'],
    ['Water surface','Liquid sample','The tinted cell on the screen represents pure water. The distance in the calculation changes while the display stays the same size.'],
    ['Receiver head','Detector','In the drawing, this is where light arrives. The actual number comes from the absorption model.'],
    ['Interactive screen','Readout','A wavelength and a percentage form one point on the spectrum. The horizontal axis runs from 400 to 700 nanometres.']
  ],
  reader:[
    ['Open optical chamber','Reader','The illustrated cassette sits here. The historical measurements come from tables published by NIST.'],
    ['G5 compartment cover','Hinged cover','The dark shell curves down over the top of the compartment. The open angle was estimated from the product photograph.'],
    ['Eight-position carousel · 840-303400','Carousel','Count the eight openings around the blue grip. The sleeve the robot carries is an extra part of the animation.'],
    ['NIST transmittance record','Replay screen','Each color has its own reading. The program compares it with the same color in 1974.'],
    ['Wavelength selector','Wavelength key','The on-screen key highlights a wavelength in the replay. The numbers always come from the historical NIST record.']
  ],
  rack:[
    ['Single carrier recess','Resting place','In the optical replay the cassette starts and ends here.'],
    ['Removable case lid','Storage case','Open or close the small lid to see the size of the holder next to the much larger carrier.']
  ],
  filter:[['SRM 930  /  anodized holder','Inner holder','The small frame follows a NIST reference drawing. The surrounding sleeve is an illustration. Use Reveal glass holder to look inside.']],
  tubes:[
    ['Glass tube A1','Tube A1','The position combines a row letter and a column number. It does not identify any contents.'],
    ['Column numbers','Column numbers','Numbers mark one direction across the rack. Letters identify the other direction.'],
    ['Row letters','Row letters','A letter is only half of an address. The column number narrows it to a single position.']
  ],
  bottles:[
    ['Fluted screw cap','Cap','The ridges change the surface of the cap. Move it to reveal the thread below.'],
    ['Capacity and writing patch','Writing patch','Capacity describes how much the bottle can hold. The blank area can carry information about one particular bottle.'],
    ['Thread relief','Thread','The spiral is a detail on the neck of the model. The cap animation is illustrative.']
  ],
  glass:[
    ['Approximate scale','Markings','These are approximate volume marks. The separate graduate has a narrower body and more closely spaced labels.'],
    ['Water tint','Illustrated contents','The transparent surface represents a liquid level. No new reading is taken here.']
  ],
  carousel:[
    ['Research plus · blue shell','Top shell','The round top ends in a colored cap. Compare the upper handle with the narrow body below it.'],
    ['Pipette Holder 2 · cradle','Cradle','A pair of supports holds the instrument beneath its finger rest.'],
    ['Carousel crown','Crown','The circular crown groups six spaces around the top of a single column.'],
    ['Flared foot','Foot','The lower edge flares out beneath the column. Its broad footprint helps support the loaded stand.']
  ],
  cylinder:[
    ['Six-sided base','Base','The broad base supports the tall, narrow cylinder.'],
    ['Graduations • 1 mL','Graduations','The marks express volume. They answer a different question from the mass reported by a balance.'],
    ['Illustrative water surface','Water surface','The simulation draws a curved edge at the liquid surface. Its shape is illustrative.']
  ],
  balance:[
    ['Glass sliders','Draft shield','The glass enclosure shields the weighing area from moving air. Try the slide control.'],
    ['Sloped keypad','Display','The display would show mass. The g stands for grams. Dashes indicate an idle display. During the water comparison, MODEL and NET indicate the calculated mass of water alone.']
  ],
  centrifuge:[
    ['Closed upper cover','Lid','A closed housing separates the moving parts from view. This is a static exhibit.'],
    ['Closed faceplate','Panel','The display is illustrative. The internal rotor is outside the model.']
  ],
  stool:[['Adjustable seat','Seat','The seat can rise or fall while the base stays on the floor.'],['Glide and cast base','Base','The wide feet spread the support around the central column.']],
  chair:[['Swivelling seat','Seat','The upper part turns independently of the base.'],['Twin wheel','Castor','Look under the chair to see the paired wheels.']],
  ppe:[['Protective eyewear','Eyewear','The temples fold near the front of the glasses. These props do not establish which protection a specific task would require.'],['Hanging coat','Coat','The entry area groups personal equipment near the door. The garment is illustrative.']],
  screen:[['Archive display','Image area','A screen can show data collected elsewhere. Two images of the same rock appear in the comparison viewer.']],
  terminal:[['Request mirror','Request display','This screen mirrors the run ID and current step. The server holds the original record.']],
  desk:[['Wireless keyboard','Keyboard','Requests can begin as software interactions. The illustrated keyboard represents the human side of the process.'],['Reference files','Records','The actual run reports stay in a database on this computer. Open Run log to read their event history.']],
  sink:[['White swan-neck tap','Tap','The visible stream is an animation.'],['500 × 400 × 250 mm steel bowl','Basin','The deep bowl sits below the work surface. Its dimensions come from an example in the furniture catalogue.']]
}
