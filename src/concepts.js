// The first question doubles as a short search term. Reference IDs point to
// the same local catalogue as the exhibit guides. The room and numerical
// examples describe this display, including where its interpretation ends.
export const concepts = [
  {
    id: 'simulation',
    title: 'Simulation',
    body: 'A simulation represents selected parts of the real world on a computer. Here the arm follows an animation while the optical reader displays historic measurements. Watching the motion again replays the same evidence.',
    questions: ['Simulation', 'What is a simulation?', 'Is the moving robot an animation?', 'What happens when I replay the same experiment?'],
    refs: ['robot-02', 'robot-11', 'optics-01'],
    target: 'arm'
  },
  {
    id: 'sample',
    title: 'Sample',
    body: 'A sample is the material or object under study. In the optical demonstration the sample is a piece of dark glass. The black frame holds it, and each reading describes the light that passed through it.',
    questions: ['Sample', 'What does sample mean in a lab?', 'What counts as a specimen?', 'Which part of the filter is the sample?', 'Does a sample have to be liquid?'],
    refs: ['optics-02', 'optics-08'],
    target: 'filter'
  },
  {
    id: 'container',
    title: 'Container and contents',
    body: 'A container holds a material. Its capacity tells you how much it can hold. A clear bottle and an amber bottle can both be marked 500 mL even when empty. The colour of the glass alone cannot identify the contents.',
    questions: ['Container and contents', 'What is a container?', 'What does capacity mean?', 'Is a bottle marked 500 mL always full?', 'Can two identical bottles hold different things?'],
    refs: ['glass-01', 'glass-20', 'visuals-05', 'glass-21'],
    target: 'bottles'
  },
  {
    id: 'units',
    title: 'Units',
    body: 'A unit tells you what a number counts. The cylinder’s 100 mL describes a volume in millilitres. Its 256 mm describes a height in millimetres. Those numbers answer different questions about the same object.',
    questions: ['Units', 'What is a unit of measurement?', 'What do mL and mm stand for?', 'Why is a number alone ambiguous?', 'What is the difference between millilitres and millimetres?'],
    refs: ['glass-04', 'glass-14'],
    target: 'cylinder'
  },
  {
    id: 'mass',
    title: 'Mass',
    body: 'Mass describes how much matter an object contains. A balance can report it in grams. Even an empty glass bottle has mass. A filled bottle includes both glass and liquid. Here the balance displays the calculated mass of the water alone.',
    questions: ['Mass', 'What is mass?', 'What does a gram measure?', 'Does an empty bottle weigh anything?', 'Does weighing a bottle count the glass too?'],
    refs: ['instruments-01', 'guide-04', 'glass-01', 'water-04'],
    target: 'balance'
  },
  {
    id: 'volume',
    title: 'Volume',
    body: 'Volume is the space something occupies. A millilitre (mL) is one thousandth of a litre. The same amount of water stands higher in a narrow cylinder than in a wide beaker because the cylinder has less space across each level.',
    questions: ['Volume', 'What is volume?', 'What does mL of liquid mean?', 'What is a milliliter?', 'Is a litre a thousand millilitres?', 'Why does the same amount of water look taller in a thin container?'],
    refs: ['glass-02', 'glass-04'],
    target: 'cylinder'
  },
  {
    id: 'density',
    title: 'Density',
    body: 'Density is mass per unit of volume. For 100 mL of water with no dissolved air, the model predicts 99.9975 g at 4 °C and 99.8207 g at 20 °C. The colder water is denser in this pair. Spinning can separate materials of different densities.',
    questions: ['Density', 'What does denser mean?', 'How do mass and volume relate?', 'Can the same volume have different masses?', 'What does density have to do with spinning?'],
    refs: ['water-04', 'guide-07', 'instruments-03'],
    target: 'balance'
  },
  {
    id: 'scale',
    title: 'Life-size scale',
    body: 'At one-to-one scale, one model metre represents one real metre. We scaled the campus plan to the advertised 600 ft². The highlighted boundary includes parts of the walls, leaving roughly 47.8 m² inside. Zoom changes the view while the dimensions stay fixed.',
    questions: ['Life-size scale', 'What does one to one mean?', 'What is 1:1 scale?', 'Is this model built to scale?', 'How can the dimensions still be estimates?', 'Does zooming change the size of the room?'],
    refs: ['rooms-01', 'rooms-14'],
    target: 'room'
  },
  {
    id: 'resolution',
    title: 'Image resolution',
    body: 'Resolution is the ability to tell two close details apart. Imagine two grains touching in a microscope photograph. If their boundary was lost when the camera recorded the image, enlarging the picture alone cannot bring it back.',
    questions: ['Image resolution', 'What does resolving detail mean?', 'Why can a bigger picture still be blurry?', 'Does zooming in recover missing detail?'],
    refs: ['guide-05', 'instruments-09'],
    target: 'screen'
  },
  {
    id: 'input',
    title: 'Input',
    body: 'A program receives inputs and returns outputs. An API lets programs exchange these values. For water and light, you choose a distance and get the percentage of light remaining at each colour. For water mass, you choose two temperatures and get two calculated masses.',
    questions: ['Input', 'What is an input?', 'What goes into a request?', 'How do inputs differ from outputs?', 'Which part of the water model can I change?'],
    refs: ['guide-02', 'water-01', 'water-03', 'water-04'],
    target: 'terminal'
  },
  {
    id: 'runid',
    title: 'Run ID',
    body: 'A run is one trip through the simulation. The local service gives each accepted request its own identifier, such as M-0001. Two runs can use identical inputs and still have different IDs, so each history stays attached to the right result.',
    questions: ['Run ID', 'What is a run?', 'What does M-0001 mean?', 'How do I tell two identical runs apart?', 'Why does each job have its own number?'],
    refs: ['guide-02'],
    target: 'terminal'
  },
  {
    id: 'events',
    title: 'Event history',
    body: 'An event is a recorded change. The run log can show when a request arrived, a step began or someone paused the replay. These times describe this local session. The years printed in the filter table describe the original measurements.',
    questions: ['Event history', 'What is a run log?', 'What does the log record?', 'What is an event?', 'Why are there timestamps in the history?', 'Why is the run time different from the year on the filter?'],
    refs: ['guide-02', 'optics-01'],
    target: 'desk'
  },
  {
    id: 'metadata',
    title: 'Metadata',
    body: 'Metadata gives a reading context. Take 10.06% in the optical archive. The record also identifies set 100, the nominal 10% filter, the year 1992 and the wavelength 635 nm. Together those details identify one entry in a much larger table.',
    questions: ['Metadata', 'What does metadata mean?', 'Why keep the year and wavelength with a reading?', 'What information belongs with a number?', 'What makes one data point identifiable?'],
    refs: ['optics-01'],
    target: 'reader'
  },
  {
    id: 'result',
    title: 'Result',
    body: 'A result answers a question. The glass report checks five relative changes against a limit. The water spectrum compares blue and red light. The mass report compares calculated masses for equal volumes of water at two temperatures. The discovery archive summarises separate studies without a single yes-or-no verdict.',
    questions: ['Result', 'What is a result?', 'Does a result always have to be yes or no?', 'Why is the answer empty for the archive?', 'What is the difference between a reading and a conclusion?'],
    refs: ['optics-01', 'water-01', 'water-04', 'evidence-05', 'evidence-07'],
    target: 'desk'
  },
  {
    id: 'provenance',
    title: 'Data provenance',
    body: 'Provenance tells you where information came from. The water spectrum uses a corrected NASA table. It lists measurements published by Pope and Fry in 1997. The water mass calculation uses an equation published by the US National Institute of Standards and Technology (NIST).',
    questions: ['Data provenance', 'What does provenance mean?', 'What is a source trail?', 'Why does the water exhibit mention both NASA and two researchers?', 'How far back can I trace a water reading?'],
    refs: ['water-01', 'water-02', 'water-03', 'water-04'],
    target: 'water'
  },
  {
    id: 'observation',
    title: 'Observation',
    body: 'An observation records something someone saw or measured. A microscope photo can be an observation. In the two sandstone views, the grains stay in place while their brightness changes. Explaining that change is an interpretation.',
    questions: ['Observation', 'What is an observation?', 'What is the difference between observing and interpreting?', 'Can a photo count as data?', 'Can I record something without knowing the cause?'],
    refs: ['instruments-09', 'instruments-10'],
    target: 'screen'
  },
  {
    id: 'model',
    title: 'Model prediction',
    body: 'A model uses a simplified description to predict an outcome. For one metre of pure water, the display predicts about 71% of red light at 650 nm remains. That estimate accounts for absorption and leaves out reflections and scattering.',
    questions: ['Model prediction', 'What is a scientific model?', 'What is the difference between a prediction and a measurement?', 'Why could real water look different from the calculation?', 'What is left out of the water model?'],
    refs: ['water-01', 'water-03'],
    target: 'water'
  },
  {
    id: 'wavelengths',
    title: 'Spectrum',
    body: 'A spectrum shows how a quantity varies with wavelength. On the water display, the horizontal axis runs from 400 to 700 nanometres. The vertical axis gives the percentage of light remaining. Each point connects one colour of light to one calculated value.',
    questions: ['Spectrum', 'What is a spectrum?', 'What can a spectrum tell me?', 'What do the two axes on the water chart mean?', 'Why does the chart run from 400 to 700?', 'What does a single point on the spectrum show?'],
    refs: ['water-01', 'water-03'],
    target: 'water'
  },
  {
    id: 'standard',
    title: 'Reference material',
    body: 'A reference material has a well-studied property that makes it useful for comparisons. SRM means Standard Reference Material. In SRM 930, that property is how much light the glass passes at particular wavelengths. The archive follows one numbered set of these filters.',
    questions: ['Reference material', 'What does SRM stand for?', 'What is a reference standard?', 'What does SRM 930 mean?', 'What makes this glass a standard?'],
    refs: ['optics-01', 'optics-11'],
    target: 'rack'
  },
  {
    id: 'nominal',
    title: 'Nominal filter label',
    body: 'A nominal value is a convenient label. The filter marked 10% passed 9.49% at 440 nm and 11.23% at 465 nm in 1992. Both readings belong to the same glass. The label alone cannot tell you the exact reading for a particular colour.',
    questions: ['Nominal filter label', 'What does nominal mean?', 'Can a ten percent filter pass more than ten percent?', 'Why is the label different from the measured number?'],
    refs: ['optics-01', 'optics-11'],
    target: 'filter'
  },
  {
    id: 'baseline',
    title: 'Baseline',
    body: 'A baseline is a starting point for comparison. The first year in the filter table is 1974. Each wavelength has its own reading that year. Comparing the same glass at the same wavelength keeps differences between colours from looking like changes over time.',
    questions: ['Baseline', 'What is a baseline?', 'Why is 1974 the starting year?', 'Why compare the same colour in both years?', 'Why does each wavelength need its own baseline?'],
    refs: ['optics-01'],
    target: 'reader'
  },
  {
    id: 'points',
    title: 'Percentage points',
    body: 'Percentage points express the gap between two percentages. At 635 nm, one filter went from 10.00% to 10.06%. The gap was 0.06 percentage points. Compared with the starting value of 10.00%, that same gap represents a relative increase of 0.60%.',
    questions: ['Percentage points', 'What is a percentage point?', 'How can 0.06 and 0.60 both be right?', 'What does an increase in points mean?'],
    refs: ['optics-01'],
    target: 'reader'
  },
  {
    id: 'threshold',
    title: 'Decision threshold',
    body: 'A threshold is a boundary for a decision. You choose the limit. A rise or fall of 0.60% exceeds a 0.50% limit. It exactly meets a 0.60% limit, which counts as inside. Changing the limit can change the verdict while the readings stay the same.',
    questions: ['Decision threshold', 'What is a decision rule?', 'Does exactly meeting the limit count?', 'Can the verdict change if the numbers stay the same?', 'Who chooses the comparison limit?'],
    refs: ['optics-01'],
    target: 'desk'
  },
  {
    id: 'uncertainty',
    title: 'Measurement uncertainty',
    body: 'Measurement uncertainty describes how precisely a value is known. A calculator can display many digits even when the underlying measurements have limited precision. Pope and Fry report uncertainty alongside their water data. The rounded display here gives only the calculated estimate.',
    questions: ['Measurement uncertainty', 'What does uncertainty mean?', 'Do more decimal places mean better accuracy?', 'Why are the last digits uncertain?', 'How precise are the displayed percentages?'],
    refs: ['water-01', 'water-02'],
    target: 'water'
  },
  {
    id: 'assay',
    title: 'Assay',
    body: 'An assay is a test of a particular property or activity. One paper in the archive asked whether a channel’s function changed in a layer of cells. That finding addresses a narrower question than how a whole person might respond.',
    questions: ['Assay', 'What is an assay?', 'What does the word assay mean in research?', 'Why does an assay answer such a narrow question?'],
    refs: ['evidence-04', 'evidence-05'],
    target: 'desk'
  },
  {
    id: 'readout',
    title: 'Readout',
    body: 'A readout is the signal a study reports. The same paper describes electrical current in a flat cell layer and changes in size in a three-dimensional model. The two signals can follow a similar pattern even though their units differ.',
    questions: ['Readout', 'What is a readout?', 'What is a signal in a study?', 'Why report current in one model and size in another?', 'Can two different signals tell a similar story?'],
    refs: ['evidence-05'],
    target: 'desk'
  },
  {
    id: 'identity',
    title: 'Molecule identity',
    body: 'Several names can point to the same substance. The research code VX-770 and the name ivacaftor refer to the same molecule. Kalydeco is a brand of medicine containing it. Matching names helps connect papers written years apart.',
    questions: ['Molecule identity', 'Why does one substance have several names?', 'Are VX-770 and ivacaftor the same thing?', 'How is a brand name different from an active ingredient?', 'Why match names across studies?'],
    refs: ['evidence-08', 'evidence-01', 'evidence-04'],
    target: 'terminal'
  },
  {
    id: 'limits',
    title: 'Limits of evidence',
    body: 'A conclusion depends on what researchers studied. The archive includes one study reporting a response in a nasal tissue model and another reporting no response in a different intestinal model. Both the tissue and genetic background differed, so the comparison cannot isolate one cause.',
    questions: ['Limits of evidence', 'Can two studies disagree and both be right?', 'Why can findings differ between studies?', 'What does a negative finding tell us?', 'Why is it hard to draw one conclusion from the papers?'],
    refs: ['evidence-05', 'evidence-07'],
    target: 'desk'
  }
]
