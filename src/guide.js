// Each question can be answered from the exhibit itself. Live questions about
// the current request belong to the run guide.
export const guide = {
  room: {
    title: 'The wet lab',
    what: 'Wet labs test physical materials, often liquids. A dry lab might analyse data or run computer models. This room follows the floor plan of ScaleLab 6 at Babraham Research Campus in England.',
    why: 'The sink, worktops and storage give people space to work with liquids. We added a review desk in the smaller room to show where someone might make sense of the results.',
    detail: 'Look for the turquoise 6 in the original campus drawing under Sources. We rotated the plan 180° to face the windows. The shelf layout draws on photos of ScaleLab 5. The outdoor view is a substitute courtyard photographed for Poly Haven.',
    scale: 'Scaling the plan to the advertised 600 ft² gives about 47.8 m² inside the walls, up to 5.83 × 8.39 m. Assumed ceiling height 2.85 m.',
    sources: ['rooms-14', 'rooms-01', 'rooms-03', 'guide-01', 'materials-18'],
    questions: [
      'What is a wet lab?',
      'What is the difference between a wet lab and a dry lab?',
      'How big is this room?',
      'Is this an exact copy of a real lab?',
      'Where is this laboratory based?',
      'What does a wet lab look like?'
    ]
  },
  partition: {
    title: 'Observation room',
    what: 'The campus plan shows a small room by the entrance. Its purpose is unspecified. In this model it serves as an office with a view into the lab.',
    why: 'Someone reviewing results can turn towards the windows to see the arm. The hinged study door swings into the office towards the desk, leaving the lab aisle clear.',
    detail: 'The two windows beside the door stay fixed. A third, narrow pane moves with the door. The windows and trim take their appearance from photos of ScaleLab 5.',
    scale: 'Estimated interior 2.90 × 1.96 m. The opening in the partition spans about 1.12 m.',
    sources: ['rooms-14', 'rooms-01', 'rooms-02', 'rooms-04'],
    questions: [
      'What is behind the glass wall?',
      'Why is there a separate room?',
      'What is the little office in the corner for?',
      'Which way does the study door open?',
      'What is the partition for?',
      'Where can I watch the robot from outside the lab?'
    ]
  },
  bench: {
    title: 'Wall bench',
    what: 'A laboratory bench is a work surface with space for instruments, storage and connections. Three runs of worktop follow the walls. The microscope with a camera stands on a separate table.',
    why: 'Wall shelves and sockets keep supplies and power within reach while leaving the worktop clear. Gaps beneath the counter leave knee room for someone on a stool.',
    detail: 'Follow the dark edge along the right wall as you face the windows. The camera table projects into the aisle. Its estimated top measures 1,439 mm long and 910 mm deep.',
    scale: 'The model uses a catalogue height of 900 mm. Estimated depths facing the windows are 759 mm on the left, 767 mm under the windows and 776 mm on the right.',
    sources: ['rooms-14', 'casework-11', 'rooms-05', 'casework-14'],
    questions: [
      'What do you mean by a lab bench?',
      'Why are there so many benches?',
      'Why are there power sockets along the bench?',
      'How high are the worktops?',
      'Can you explain these lab countertops?',
      'What is the countertop on the wall bench for?'
    ]
  },
  sink: {
    title: 'Sink and tap',
    what: 'The sink gives the room a fixed point for water. The steel bowl sits below the worktop and a curved tap reaches over it.',
    why: 'Water and drainage tie this section to the building. A stool or a wheeled cabinet can change position far more easily than a plumbed sink.',
    detail: 'The thin rim stands just above the draining board. On the wall, three rows of pegs form a drying rack. The short stream of water is an animation.',
    scale: 'Estimated sink unit 1,153 × 776 mm. Catalogue bowl 500 × 400 × 250 mm. Plumbing is illustrative.',
    sources: ['rooms-14', 'casework-02', 'casework-07', 'casework-08'],
    questions: [
      'Why is there a basin in the lab?',
      'Why is the tap fixed here?',
      'Is that water from a real pipe?',
      'What are the pegs above the sink?',
      'How big is the steel basin?',
      'What are the faucet and basin for?'
    ]
  },
  island: {
    title: 'Central bench',
    what: 'The central bench meets the worktop under the windows to form a T. A narrow support down the middle carries shelves and sockets for both sides.',
    why: 'Both aisles lead to the same equipment. In this layout the arm occupies the open end, so the shelves stay out of the way and you can follow the glass filter.',
    detail: 'Trace the bench from the windows towards the entrance. The high shelves stop partway along, leaving an uninterrupted view across the optical display.',
    scale: 'The model spans 1,434 mm across and extends 3,991 mm from the window bench. Both lengths are estimates from the plan.',
    sources: ['rooms-14', 'casework-01', 'casework-13', 'rooms-02'],
    questions: [
      'Why is there a table in the middle?',
      'What is the island bench?',
      'Why does this bench have two sides?',
      'What is the strip down the middle of the island?',
      'How wide is the central workbench?',
      'What is the island for?'
    ]
  },
  stool: {
    title: 'Bench stool',
    what: 'The round stool has an adjustable seat, a polished foot ring and five feet with flat pads called glides.',
    why: 'The bench stands higher than the office desk. A raised seat brings the work closer to eye level and the circular rail gives feet a resting place at any angle.',
    detail: 'Look under the seat. The metal spokes end in short black pads. Compare them with the small wheels under the desk chair.',
    scale: 'Bimos LABSIT 9122 dimensions. Seat 400 mm across, published height range 520–770 mm.',
    sources: ['casework-06', 'office-05'],
    questions: [
      'Why is the lab stool so tall?',
      'Why is there a metal ring below the seat at the bench?',
      'Does the bench stool have wheels?',
      'Why is the stool so different from a chair?',
      'Can the round seat change height?',
      'Why are the seats at the counter so high?'
    ]
  },
  drawer: {
    title: 'Mobile drawers',
    what: 'A cabinet on wheels fits under the worktop. Its empty drawers run on side rails. The upper trays have dividers for small items.',
    why: 'Organising small items below the bench frees up the surface. The cabinet and the frame are separate, so the storage can move while the bench stays in place.',
    detail: 'Compare the upper and lower drawers. The top has narrow spaces for small objects. The deepest drawer leaves one wide opening.',
    scale: 'Reference cabinet 550 mm deep and 790 mm tall. Tray dividers are illustrative.',
    sources: ['rooms-01', 'casework-04', 'rooms-05'],
    questions: [
      'What is inside the drawers?',
      'Why are the cupboards on wheels?',
      'Where do people put away small items?',
      'What are those drawer dividers?',
      'How big are the mobile cabinets?',
      'What goes in the storage cabinets?'
    ]
  },
  fridge: {
    title: 'Lab refrigerator',
    what: 'The tall glass-front cabinet is a laboratory refrigerator. It provides cool storage. The bottles in this model are sealed props with no simulated contents.',
    why: 'The clear door lets someone check which shelves have space without opening the cabinet. The optical replay uses glass filters and never needs cold storage.',
    detail: 'The plan shows two unlabelled squares near the entrance. We placed the refrigerator on one. Its door opens to reveal five wire shelves. The simulation leaves out the cooling system.',
    scale: 'Liebherr SRFvg 4011 exterior 597 × 654 × 1,884 mm, from the product listing.',
    sources: ['cabinets-01', 'cabinets-05', 'cabinets-06', 'rooms-14'],
    questions: [
      'What is in the fridge?',
      'Why does this lab need a refrigerator?',
      'Which cabinet keeps things cold?',
      'What is the tall white refrigerator with a glass door?',
      'Why is the fridge door transparent?',
      'Does the optical run use cold storage?'
    ]
  },
  incubator: {
    title: 'Incubator',
    what: 'An incubator keeps an enclosed space at a steady temperature. This type supplies warmth, while a refrigerator supplies cooling. The solid door hides a second door made of glass.',
    why: 'Conditions in the room vary over time. The chamber keeps its contents in a more consistent environment. The inner glass door lets someone see the two wire shelves while the chamber stays closed.',
    detail: 'We placed this exhibit on one of two unlabelled squares in the plan. Look for a second latch behind the outer door. The chamber has no active heating and plays no part in the optical replay.',
    scale: 'BINDER BD 56 housing 560 × 565 × 625 mm, excluding fittings.',
    sources: ['cabinets-02', 'cabinets-09', 'cabinets-10', 'rooms-14'],
    questions: [
      'What is an incubator?',
      'Why does the incubator have two doors?',
      'Is the incubator the same as the fridge?',
      'What is the white box with a red corner?',
      'What is the small heated box for?',
      'Does the incubator do anything in this run?'
    ]
  },
  bottles: {
    title: 'Storage bottles',
    what: 'These glass storage bottles have threaded necks and screw caps. Separating the parts of an empty display bottle reveals its cap, pouring ring and glass lip.',
    why: 'A cap closes the opening. The white writing patch gives each bottle a place for a label, useful when several bottles share the same size and cap colour.',
    detail: 'Compare the shoulders of the small and large bottles. Their bodies widen as capacity increases, while the caps stay the same size. The colours here are illustrative.',
    scale: 'KIMBLE 14395 reference. The 500 mL bottle is 86 mm across and 176 mm tall.',
    sources: ['glass-01', 'glass-25', 'glass-20', 'glass-21'],
    questions: [
      'What are the blue capped storage bottles for?',
      'Why are there writing patches on the bottles?',
      'What is under the screw cap?',
      'Why do different bottles share a lid size?',
      'What do the different bottle colours mean?',
      'How big is a half litre bottle?'
    ]
  },
  glass: {
    title: 'Beakers and flasks',
    what: 'Clear glass lets you see the liquid level. A beaker has straight sides, a broad opening and a pouring lip. An Erlenmeyer flask has a wide base that tapers to a narrow neck.',
    why: 'The shape determines the opening, how much bench space the vessel takes and where the liquid surface sits. Two containers can have the same stated capacity and quite different heights.',
    detail: 'The 250 mL beaker is 97 mm tall. A flask marked 250 mL stands 140 mm tall. The tinted water helps show the changing width.',
    scale: 'Labbox 250 mL examples. Beaker 70 mm across, flask base 85 mm across.',
    sources: ['glass-02', 'glass-03', 'glass-08', 'glass-11', 'glass-12'],
    questions: [
      'What is the difference between a flask and a beaker?',
      'Which one is the Erlenmeyer flask?',
      'What are the cone shaped bottles called?',
      'Why are the glass containers different shapes?',
      'Why are two 250 mL vessels different heights?',
      'Why do laboratories use glass containers?'
    ]
  },
  tubes: {
    title: 'Test tubes',
    what: 'Test tubes hold small amounts of material. Their rounded ends make them hard to stand up on a flat surface. A rack holds the tubes upright in rows and columns.',
    why: 'The tubes look alike. A row and column give each position a short address. For example, the tube that lifts up is A2, in the first row and second column.',
    detail: 'The rack has six rows and twelve columns. That makes 72 possible positions, including any empty ones. Look closely at the curve of a tube’s base.',
    scale: 'Published rack 248 × 127 × 70 mm for tubes 16 mm across.',
    sources: ['glass-05', 'glass-06', 'glass-17'],
    questions: [
      'What are test tubes for?',
      'Why can’t a test tube stand by itself?',
      'What holds the little glass tubes upright?',
      'How many tubes fit in the blue rack?',
      'What do the letters and numbers on the tube rack mean?',
      'Which test tube is A2?'
    ]
  },
  carousel: {
    title: 'Pipette carousel',
    what: 'A pipette is a handheld instrument for moving a small volume of liquid. The freestanding carousel keeps six of them together and separates their tips from the counter.',
    why: 'Look at all the horizontal work space this vertical stand leaves free. Each instrument has its own support just below the crown.',
    detail: 'Find the molded finger rests and the contrast between the broad handles and the slender lower shells. The colored parts distinguish the six exterior models. These are static exhibits.',
    scale: 'Eppendorf Research plus on a Pipette Carousel 2. A published length of 242 mm anchors the blue example. Stand dimensions are estimated from photos.',
    sources: ['carousel-01','carousel-03','carousel-05','carousel-07'],
    questions: ['What is the carousel for?', 'What are the six tools hanging up?', 'Is that a pipette?', 'What is the round pipette stand?', 'Why is this stand shaped like a wheel?']
  },
  cylinder: {
    title: 'Graduated cylinder',
    what: 'The tall, narrow glass cylinder measures liquid volume. The marks along its side are called graduations. On this 100 mL example, neighbouring marks are one millilitre apart.',
    why: 'The same extra volume raises the liquid farther in a narrow cylinder than in a broad beaker. That gives the cylinder more vertical room for individual marks.',
    detail: 'Water clings to the glass and curves upward at the edges. That curved surface is the meniscus. The orange ring highlights its low point in the model.',
    scale: 'Labbox 100 mL cylinder 29 mm across and 256 mm tall. The water level is illustrative.',
    sources: ['glass-04', 'glass-14', 'guide-08'],
    questions: [
      'What is the tall glass measuring tube?',
      'What does graduated cylinder mean?',
      'Why is a measuring cylinder so narrow?',
      'What is a meniscus?',
      'Why is the water higher near the edges of the glass?',
      'What does the orange ring mark?'
    ]
  },
  arm: {
    title: 'Robotic arm',
    what: 'This is a Franka Research 3 arm with seven moving joints and a two-finger gripper. In the optical replay it carries a glass filter between its stand and the reader.',
    why: 'The arm takes on the repetitive job of moving the carrier. The reader shows the optical part of the task. The software supplies the measurements from the historical record.',
    detail: 'Watch the narrow dark seams between the white covers as the wrist turns. The animation combines the maker’s 3D model with poses drawn for this scene.',
    scale: 'Published reach 855 mm to the wrist mounting face, excluding the fingers. Motion is illustrative.',
    sources: ['robot-01', 'robot-02', 'robot-16', 'robot-19', 'robot-20'],
    questions: [
      'How many joints does the robot arm have?',
      'What is the robot picking up?',
      'What brand and model is the robot?',
      'Explain the mechanical arm to me.',
      'Why is there a robot here?',
      'How far can the arm reach?'
    ]
  },
  reader: {
    title: 'Optical reader',
    what: 'A spectrophotometer measures how much light passes through an object at different wavelengths. A reading of 20% transmittance means a fifth of the reference light gets through.',
    why: 'A filter can look uniformly dark to your eye but pass some colours more easily than others. Five readings show that pattern much better than one overall brightness value.',
    detail: 'The replay shows historical NIST measurements. The modern reader supplies the visual reference only. The open platform and separate chart display are our additions.',
    scale: 'Thermo Scientific GENESYS G5 body 376 × 347 × 218 mm. The separate ASUS ZenScreen shows a Moneta chart.',
    sources: ['optics-08', 'optics-01', 'optics-04', 'optics-05','optics-06','optics-15','optics-16'],
    questions: [
      'What does the optical reader measure?',
      'What is a spectrophotometer?',
      'What does percent transmittance mean?',
      'Why does it check five wavelengths?',
      'What is the device next to the robot?',
      'Is that machine measuring light right now?'
    ]
  },
  rack: {
    title: 'Filter stand',
    what: 'This stand holds the selected glass filter beside a round storage case. The NIST set has three holders with glass and a fourth empty holder called a blank.',
    why: 'The blank represents the same frame without the glass. That gives the readings a reference, so you can distinguish the effect of the glass itself.',
    detail: 'One slot is vacant because its filter is in the carrier. Another holds an empty frame marked R for reference. Both appear empty from a distance.',
    scale: 'The case follows a NIST photograph. Its size, lid motion and separate stand are estimates.',
    sources: ['optics-03', 'optics-11', 'optics-08'],
    questions: [
      'Why is one slot empty in the round case?',
      'What is inside the round metal tin on the table?',
      'What is a blank reference?',
      'What does the R in the case stand for?',
      'What is the difference between a blank and a filter?',
      'Why are there four slots for three filters?'
    ]
  },
  filter: {
    title: 'Glass filter',
    what: 'The arm carries a small frame containing dark glass. The nominal values of 10%, 20% and 30% describe roughly how much light each filter passes. The measured value depends on the wavelength.',
    why: 'A reference filter gives people the same object to compare over time. The 19 annual records for each filter make it possible to spot changes too small to see by eye.',
    detail: 'The 10% filter passed 10.00% of the light at 635 nm in 1974 and 10.06% in 1992. That change is 0.06 percentage points, or 0.60% relative to the first value.',
    scale: 'NIST holder 12.70 × 12.70 × 57.15 mm. The larger carrier is an exhibit prop.',
    sources: ['optics-01', 'optics-02', 'optics-11'],
    questions: [
      'What is a glass filter?',
      'What is the glass object in the robot’s hand?',
      'Why is the 10 percent filter not exactly 10 percent?',
      'What do the filter numbers mean?',
      'What does nominal mean on the filter?',
      'How much did the filter change over time?'
    ]
  },
  water: {
    title: 'Water and light',
    what: 'The Hach DR6000 is a spectrophotometer, an instrument that compares light at different wavelengths. Its screen stays dark. A separate tablet calculates the light left after travelling through pure water, using published absorption data at 61 wavelengths.',
    why: 'Water absorbs red light more strongly than blue. The farther light travels through water, the easier it is to see the difference. This helps explain the blue tint of deep, clear water.',
    detail: 'For a one-metre path, about 99% of blue light at 450 nm remains, compared with 71% of red at 650 nm. This calculation leaves out scattering and reflections.',
    scale: 'Hach DR6000 housing 500 × 460 × 215 mm. The separate tablet shows an illustrated light path. Its length on the screen is independent of the modeled distance.',
    sources: ['water-01', 'water-02', 'water-03', 'water-05', 'water-06', 'water-07', 'water-09', 'office-04', 'office-10', 'water-10', 'water-12'],
    questions: [
      'What does the water tank show?',
      'What happens to light in water?',
      'Which colours of light pass through water more easily?',
      'Why does the water path length matter?',
      'What is the coloured beam in the tank?',
      'Are those readings from real water?'
    ]
  },
  balance: {
    title: 'Analytical balance',
    what: 'An analytical balance is a sensitive scale for measuring mass. The small metal disc inside is the weighing pan. The glass walls around it form a draft shield.',
    why: 'Even moving air can disturb a delicate reading. The clear shield limits those air currents while keeping the pan in view.',
    detail: 'Watch the glass slide along the frame. The mass experiment uses the display for calculated mass in grams. The sealed reference cell is illustrative. A graduated cylinder shows volume in millilitres.',
    scale: 'OHAUS Pioneer PX224/E body 209 × 321 × 309 mm closed. Pan 90 mm across.',
    sources: ['instruments-01', 'instruments-02', 'guide-04', 'water-04'],
    questions: [
      'Why is the scale behind glass?',
      'What do these weighing scales do?',
      'What is the little round pan for?',
      'Why would a breeze affect the scales?',
      'What is the draft shield?',
      'Why is there a cover around the balance?'
    ]
  },
  microscope: {
    title: 'Camera microscope',
    what: 'A light microscope forms a magnified view of small features. This version is called trinocular because it has two eyepieces and a third opening above them for a camera.',
    why: 'A camera lets several people look at the same field of view. A saved image also gives them a record they can return to after the object has gone.',
    detail: 'The polarizing microscope has a round platform called a stage. The short lens barrels above it are the objectives. The monitor shows a separate archived pair of sandstone images.',
    scale: 'Nikon ECLIPSE LV100N POL LED stand 251 mm across at its base and 543 mm high before the Digital Sight 100 camera. Adapter height is estimated.',
    sources: ['polarizing-01','polarizing-02','polarizing-03','polarizing-04','guide-06'],
    questions: [
      'What can I see through a microscope?',
      'Why is there a camera on the microscope?',
      'Why are there three tubes on the microscope?',
      'What is the stage on the microscope?',
      'What are the small lenses over the platform?',
      'What are the main parts of a microscope?'
    ]
  },
  screen: {
    title: 'Sandstone images',
    what: 'The monitor beside the microscope shows two photographs of the same thin slice of sandstone. Each view records the grains under a different arrangement of polarised light.',
    why: 'Changing the light can make a grain appear brighter or darker. Comparing matching views helps separate a change in appearance from an actual change in the rock.',
    detail: 'Pick one grain by its outline and switch views. Its neighbours stay in the same places. These are archival photographs by M. C. Rygel, independent of the virtual microscope.',
    scale: 'Dell P2425H panel about 539 × 314 mm. On-screen grain size depends on the view.',
    sources: ['instruments-09', 'instruments-10', 'instruments-07'],
    questions: [
      'What is the grainy image on the monitor?',
      'What are the bright grains on this monitor?',
      'Why do the sandstone colours change?',
      'Is that a live camera feed?',
      'Are the two microscope photos of the same rock?',
      'What is shown on the monitor next to the microscope?'
    ]
  },
  centrifuge: {
    title: 'Centrifuge',
    what: 'A centrifuge spins a rotating part called a rotor inside a closed housing. Spinning can separate parts of a mixture that differ in density.',
    why: 'Think of cream rising slowly in milk. Early dairy separators used spinning to speed up that separation. This small laboratory instrument shares the same physical principle.',
    detail: 'Look for the broad lid and the pair of blue dials below it. Only the closed exterior is modelled. The optical replay and the water calculation both leave this machine idle.',
    scale: 'Eppendorf 5425 closed housing 240 × 390 × 240 mm, from the product specifications.',
    sources: ['instruments-03', 'instruments-04', 'guide-07'],
    questions: [
      'What is a centrifuge?',
      'What does spinning a mixture do?',
      'Why does a lab need a centrifuge?',
      'Is the centrifuge running?',
      'What is the machine with the two blue knobs?',
      'Does the spinning machine work in the demo?'
    ]
  },
  scope: {
    title: 'Teaching microscope',
    what: 'The microscope by the window has two eyepieces and no camera on top. This binocular design lets someone look directly at a magnified image with both eyes.',
    why: 'Magnification makes an image look larger. Resolution tells you whether two tiny points still look separate. Enlarging a blur can give you a bigger blur without revealing extra detail.',
    detail: 'Compare the top of this microscope with the one beside the sandstone monitor. Both have a pair of angled eyepieces. Only the other model has a camera above them.',
    scale: 'Nikon ECLIPSE Ei binocular reference 377 mm tall. Base to handle depth 259 mm.',
    sources: ['instruments-05', 'instruments-12','instruments-13', 'guide-05'],
    questions: [
      'Why are there two microscopes?',
      'What is a binocular microscope?',
      'What is the difference between magnification and resolution?',
      'Does making an image bigger reveal more detail?',
      'What is the microscope by the window?',
      'Which microscope has no camera on top?'
    ]
  },
  desk: {
    title: 'Review desk',
    what: 'We use the small room on the plan as a review office. Its computer shows filter readings, a water spectrum, a comparison of water masses or a summary of published studies.',
    why: 'A chart helps you see patterns quickly. A table makes individual numbers easier to check. Both can show the same result, so switching views leaves the experiment unchanged.',
    detail: 'The filter values come from a historical NIST table. The two water displays use different calculations. One predicts how much light gets through water. The other compares the mass of equal volumes.',
    scale: 'Model desk 1,947 × 567 mm, top 750 mm high. Desk dimensions are estimates. Published iMac width 547 mm.',
    sources: ['rooms-14', 'office-01', 'office-09', 'office-11', 'office-12', 'office-23', 'office-24'],
    questions: [
      'What does the computer behind the glass show?',
      'Where can I see the results on the desk?',
      'What is the review workstation for?',
      'Why are there graphs and tables?',
      'What can I see on the office monitor?',
      'What do people do at the office desk?'
    ]
  },
  terminal: {
    title: 'Request terminal',
    what: 'The tablet on the lab side of the partition displays the current request and its progress. An API, short for application programming interface, defines how one program can send a request to another.',
    why: 'The request tells the simulator which story to show. The tablet lets a person follow that same request as the software works through it.',
    detail: 'Compare the tablet with the desk monitor. The tablet summarises progress while the computer shows the evidence in more detail. Both follow this local simulation.',
    scale: 'iPad A16 body 248.6 × 179.5 × 7 mm. Wall mount and interface are illustrative.',
    sources: ['office-04','office-10','office-15', 'guide-02'],
    questions: [
      'Where do requests start in the room?',
      'What is the touchscreen by the entrance for?',
      'How does the simulator get a request?',
      'What does the screen on the wall show?',
      'Why have a tablet and a computer?',
      'What does API stand for?'
    ]
  },
  ppe: {
    title: 'Protective equipment',
    what: 'PPE means personal protective equipment. The coat, glasses and glove dispenser inside the observation room illustrate the kinds of protection people may encounter in a laboratory.',
    why: 'A robot can take on a repetitive task while people still enter the room. The protection needed depends on the hazards and the site’s assessment of the work.',
    detail: 'Look for the coat’s high collar and its fastening to one side. These objects show a few examples. They cannot establish what protection a particular task requires.',
    scale: 'Reference coat about 1.05 m long. Draping, glasses and placement are estimates.',
    sources: ['guide-03', 'office-06', 'office-07', 'office-08','office-18','office-19'],
    questions: [
      'What does PPE mean?',
      'Why do labs have protective equipment?',
      'Why is there a coat and safety glasses?',
      'Tell me about the lab coat.',
      'Why do people need protection if a robot works here?',
      'What is the glove dispenser for?'
    ]
  },
  chair: {
    title: 'Desk chair',
    what: 'The desk chair has a backrest, a swivel seat and small wheels called castors. It faces the computer in the observation room.',
    why: 'The desk is lower than the standing benches. A lower seat suits that work surface, and the swivel lets someone turn from the computer towards the window into the lab.',
    detail: 'Compare the chair’s blue back and wheeled base with the round bench stool. The stool has a foot ring and five flat glides.',
    scale: 'Bimos LABSIT 2 reference seat 450 × 420 mm. The position in this room is illustrative.',
    sources: ['office-05','office-20','office-21','office-22', 'casework-06'],
    questions: [
      'Why is the office chair different from the stool?',
      'Why does the desk chair swivel?',
      'What are castors?',
      'Which chair has a backrest?',
      'What is the blue chair in the office?',
      'What can I do with the rolling chair?'
    ]
  }
}
