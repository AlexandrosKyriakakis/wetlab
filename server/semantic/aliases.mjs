// Alternate ways visitors refer to the same reviewed explanation. Each row
// starts with a verbatim anchor from the room's question bank. If the owner
// removes or renames that question, its aliases are retired along with it.
// These strings are search terms only. They are never presented as answers.
const aliases = {
  identification: [
    'What brand is this?', 'What is the brand of this machine?', 'Which company made this device?',
    'Who built this?', 'What is it called?', 'What is the real version called?', 'What is its model number?',
    'What is the brand of the selected object?', 'What make and model is this?', 'What company makes this instrument?',
    'Who is the manufacturer?', 'Which one is this?', 'What is its brand?', 'What’s the model?', 'What is the model?'
  ],
  fidelity: [
    'Is this an exact replica?', 'How accurate is it?', 'How accurate is this?', 'What did you base this on?',
    'How much of this was guessed?', 'Which parts were added?', 'Is this the exact product?', 'Is it real?',
    'Why was this chosen?', 'What is this model based on?'
  ],
  register: [
    'What brands are in this lab?', 'What machines does this place have?', 'What brands are in here?',
    'Which companies made this equipment?', 'Who makes the instruments in this lab?', 'Show me the equipment'
  ],
  now: [
    'What is the lab doing now?',
    'Now?', 'What step is the experiment on?', 'What is being done at this stage?', 'What step number is this?',
    'What is happening right now and why?', 'What is it doing and why?', 'What are you doing right now and why?',
    'Is the run paused?', 'Is it done?', 'Is this step finished?', 'Is the lab running?', 'Is the robot idle?',
    'What is the robot doing right now?', 'Why did the robot stop?', 'Why is the arm still?', 'How far along are we?',
    'What is the robot doing?', 'Which phase are we in?', 'Where are we in this process?', 'What is the current step?',
    'What is going on at the moment?', 'What is the current activity?', 'Where is the arm heading now?', 'Describe the action at this moment', 'How is the arm moving now?', 'How far along is the current run?'
  ],
  why: [
    'Why this step?',
    'Why is this happening?', 'Why is the arm doing that?', 'Why do we need this part?',
    'Explain why this is happening now', 'What is the purpose of this step?', 'What is this step for?',
    'Why is it returning the filter?', 'Why are we doing this?', 'Why now?', 'Why did it stop?', 'Why is it important?', 'What is the point?'
  ],
  next: [
    'Where is it going?',
    'Which stage comes next?', 'How much time remains?', 'How much longer will this take?', 'What comes up next?',
    'What will it do afterwards?', 'And then?', 'What remains in this run?',
    'What will the robot do next?', 'Where will the filter go next?', 'What is the arm about to do?',
    'What is the arm doing next?', 'What happens next to the robot?', 'Where will the arm move next?',
    'What does the lab do next?', 'When will the experiment finish?', 'How much time is left?'
  ],
  reading: [
    'Show me my results',
    'What are the readings?', 'Where are the results?', 'What was the conclusion of the experiment?',
    'What is the value?', 'What are we measuring exactly?', 'What is being measured?',
    'How did this test turn out?', 'What do these numbers tell us?',
    'What did this experiment demonstrate?', 'What was the outcome?', 'Was it successful?', 'What is being measured right now?'
  ],
  intro: [
    'What is Moneta?',
    'Who are you?', 'What can you explain?',
    'How do I get started?', 'What are my choices?', 'How can I explore the room?',
    'What can I do first?', 'How can I move around?', 'Where do I click?',
    'How do I crouch?', 'How do I crawl?', 'How can I stand back up?',
    'How do I zoom?', 'How can I look around?', 'How can I open the map?',
    'Which keys move me?', 'What are the keyboard shortcuts?', 'Can I go down to floor level?',
    'How do I inspect an object?', 'How do I move the camera?', 'How do I use my mouse to zoom?',
    'How can I see the floor plan?'
  ],
  selected: [
    'What did I just click?',
    'Tell me more', 'Tell me about it', 'What does it do?', 'What is it for?', 'How does it help?',
    'What does the selected instrument do?', 'What is this machine for?', 'What does this machine do in real life?',
    'What’s the thing in front of me?',
    'Why is it here?', 'Why is this machine here?', 'Tell me about the selected exhibit', 'What is this machine?',
    'Explain this object', 'What does this thing do?', 'Describe the object I selected',
    'What did I pick?', 'Explain the object I clicked on', 'What is the purpose of this instrument?', 'Which item is selected?', 'Can you tell me what this is?', 'Explain this to me'
  ],
  spectrum: [
    'Why five colors?',
    'How can I interpret the spectrum?', 'What do the different colors of light mean?',
    'What does optical transmission mean?', 'What do these five colors represent?'
  ],
  rule: [
    'How is drift calculated?',
    'What comparison rule is being used?', 'How do the two readings compare?',
    'How is the relative difference calculated?', 'How is the limit applied?'
  ],
  waterMath: [
    'What is the water equation?',
    'How is light in water calculated?', 'Why does deep water appear blue?', 'Why does red light fade?', 'Is pure water blue?'
  ],
  stages: [
    'What is the discovery archive?',
    'Explain stages 0 to 4', 'How do the five categories of evidence relate?',
    'Explain the whole discovery process', 'What does the 0 to 4 pipeline mean?'
  ],
  trust: [
    'What is NIST?',
    'What parts are real?', 'What did you simulate?', 'Is this a real live lab?', 'What is real and what is simulated?',
    'Is any of this real?', 'Is anything actually being measured?', 'Whose data is this?', 'What is the source of the measurements?',
    'Is this a real reading?', 'Was this measured today?', 'Was this reading calculated or measured?',
    'Is this real data or a simulation?', 'Is this a recording?', 'Are these machines live?',
    'Is this based on a real place?', 'Which of these measurements did we make?', 'How accurate is this simulation?',
    'Does the lab really look like this?', 'Would a real lab look like this?', 'Does this lab actually exist?', 'Is this a real lab or a demo?',
    'Are these actual measurements?', 'Are the numbers real?', 'What is the source of the data?', 'Where do the numbers come from?',
    'Are the results invented?', 'What are the readings based on?', 'Is this measuring anything now?', 'Which parts are estimates?', 'What are the limits of this simulation?',
    'What are the limitations?', 'Is the reader making new measurements?', 'Can I see the citations?', 'Where are the original papers?', 'Can I verify these figures?'
  ],
  api: [
    'Explain POST evaluate',
    'Explain the lab API', 'How does the API work?', 'How do I get a response from the API?',
    'Can I send another request?', 'How do I export results?', 'Can I submit another job?', 'How can I retrieve the results?', 'What happens when a new request arrives?'
  ],
  autonomous: [
    'What needs human approval?',
    'Is it really automated?', 'Is there a person doing anything?',
    'What work do people still do?', 'What do people supervise?', 'Who is supervising the simulation?', 'Does this run by itself?', 'Are humans involved?',
    'How much of this runs without a person?', 'What still requires human judgement?',
    'Is there a real instrument connected?', 'Could the room run without staff?'
  ],
  'stage/0': [
    'What is VX-770?',
    'Which drug is in the archive?', 'What is the name of the compound?', 'Which medicine is this?'
  ],
  'stage/1': [
    'What is CFTR?',
    'What is the target of the drug?', 'What does ivacaftor bind to?',
    'What does the drug do?', 'How does ivacaftor work?'
  ],
  'stage/2': [
    'What is a cell sheet?',
    'What were the results in 2D?', 'What evidence came from the cells?',
    'What can the cell layer tell us?', 'What did the flat sheets of cells show?'
  ],
  'stage/3': [
    'What is 3D tissue?',
    'What did the 3D results show?', 'What is the evidence from tissue models?',
    'Why are organoids different from a flat sheet?'
  ],
  'stage/4': [
    'What is a CRO?',
    'What is a contract research organisation?', 'What did the rat study report?',
    'What is the evidence from animals?', 'Why is stage 4 external?', 'Who reviewed the animal work?'
  ],
  'item/microscope': [
    'Camera microscope',
    'What is the microscope?', 'Tell me about this microscope',
    'What is a microscope?', 'What is the microscope for?', 'Tell me about the microscope', 'How do microscopes work?', 'Why is there a microscope?', 'What magnifies small objects?',
    'Why is there a camera on the top?'
  ],
  'item/arm': [
    'Robotic arm',
    'What is a robot arm?', 'What is a robotic arm?', 'What does the robot do here?', 'Is this a Franka arm?',
    'What kind of robot is it?', 'Why does this lab need a robot?', 'What is the purpose of the robot?', 'Tell me about the robot', 'What type of arm is that?', 'What is the arm holding?', 'Which model of Franka arm is this?',
    'What object is the arm carrying?', 'What does the robot carry?', 'Is this a Franka robot?'
  ],
  'item/room': [
    'The wet lab',
    'Which room am I in?', 'What building is this?', 'Is this the Cambridge lab?', 'What building is the model based on?', 'Where is this place?',
    'What is the floor area?', 'How many square metres are in this room?'
  ],
  'item/ppe': [
    'Protective equipment',
    'What are the safety goggles for?', 'Tell me about the lab coat', 'Is that a lab coat?'
  ],
  'item/filter': [
    'Glass filter',
    'What is a neutral density glass filter?', 'What do 10, 20 and 30 percent mean?'
  ],
  'item/rack': [
    'Filter stand',
    'Where are the optical filters kept?'
  ],
  'item/fridge': [
    'Lab refrigerator',
    'What is a fridge?', 'What is a laboratory refrigerator?', 'What is that big cold cabinet?',
    'What is in the tall cabinet with the glass door?', 'Why a cold cabinet?'
  ],
  'item/carousel': [
    'Pipette carousel', 'What is a pipette?', 'What is a pipette stand?', 'What are pipettes?'
  ],
  'item/glass': [
    'Beakers and flasks', 'What is a beaker?', 'What is a flask?', 'What is an Erlenmeyer flask?'
  ],
  'item/incubator': [
    'Incubator',
    'Why is there a warm cabinet?', 'Which chamber is warm?', 'Tell me about the incubator'
  ],
  'item/desk': [
    'Review desk',
    'What do the different figures on the computer represent?', 'What is on the computer screen?'
  ],
  'item/terminal': [
    'Request terminal',
    'What can I see on this tablet?', 'What does the wall tablet do?'
  ],
  'item/reader': [
    'Optical reader',
    'What does the reader measure?', 'Explain the machine which reads the light', 'What is a spectrometer?'
  ],
  'concept/simulation': [
    'Is the moving robot an animation?', 'Is the animation real?', 'Does the robot actually do this?'
  ]
};

export function alternates(id, prompts) {
  if (!Object.hasOwn(aliases, id)) return [];
  const [anchor, ...variants] = aliases[id];
  return prompts.includes(anchor) ? variants : [];
}
