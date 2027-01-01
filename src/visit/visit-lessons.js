// Companion notes for the fixed first-visit film. The four examples use
// the values in the All exhibits preset. Archive clip 0 opens the file,
// so the five published reading cards start at archive-1.
export const visitLessons = {
  'visit-room': {
    title: 'The wet part of a wet lab',
    look: 'Glassware lines the benches near the windows, with a desk in the smaller room by the entrance.',
    why: 'A wet lab handles physical materials such as liquids, while a dry lab can work from the records alone.',
    limit: 'The campus plan gives the room its shape and leaves the purpose of the smaller room open.',
    prompt: 'Which part of a study could continue after all the glassware had gone?',
    refs: ['guide-01', 'rooms-14', 'rooms-03']
  },
  'visit-terminal': {
    title: 'An ID for each request',
    look: 'The wall tablet has a space for a request and a strip that tracks its progress.',
    why: 'An API lets one program send a request to another, and a run ID links that request to its answer.',
    limit: 'A full progress bar tells you the replay finished, even when the answer is uncertain.',
    prompt: 'If the same question came in twice, how could you tell the two records apart?',
    refs: ['guide-02', 'office-04']
  },
  'visit-tubes': {
    title: 'A2 is an address',
    look: 'The empty tube at A2 sits in the first row and second column of the blue rack.',
    why: 'The rack gives each position a short name, even when the glass tubes look alike.',
    limit: 'The colours in nearby tubes are illustrations and cannot identify a sample.',
    prompt: 'If two tubes traded places, would A2 still refer to the same tube?',
    refs: ['glass-06', 'glass-05', 'glass-17']
  },
  'visit-fridge': {
    title: 'Two cabinets by the entrance',
    look: 'The tall refrigerator has a glass front, while the smaller incubator has a solid outer door.',
    why: 'Both provide an enclosed space, one for cool storage and the other for steady warmth.',
    limit: 'The plan leaves both positions unlabelled, so the choice of cabinets belongs to this reconstruction.',
    prompt: 'What could a temperature record tell you that a picture of an open door could never show?',
    refs: ['cabinets-01', 'cabinets-02', 'rooms-14']
  },
  'visit-balance': {
    title: 'Two ways to describe water',
    look: 'Clear panels surround the small circular weighing pan on the balance.',
    why: 'The glass shields the pan from moving air, which can disturb a sensitive mass reading.',
    limit: 'A mass in grams alone cannot tell you how many millilitres the water occupies.',
    prompt: 'Which unit would you expect beside a number describing how much space the water takes up?',
    refs: ['instruments-02', 'guide-04', 'glass-04']
  },
  'visit-arm': {
    title: 'What the gripper holds',
    look: 'The two fingers at the end of the robot arm form its hand, called a gripper.',
    why: 'The large carrier in front of the gripper makes the tiny glass filter inside easier to follow.',
    limit: 'The arm follows an animation, and the numbers in the replay come from a published table.',
    prompt: 'Which part travels with the arm and lets some light through?',
    refs: ['robot-20', 'optics-02', 'optics-01']
  },
  'visit-reader': {
    title: 'How much light gets through?',
    look: 'The reader has a round chamber and a separate screen headed “Light transmitted”.',
    why: 'A transmission reading of 20% means one fifth of the incoming light passed through the glass.',
    limit: 'The modern reader illustrates measurements that NIST published from a different instrument.',
    prompt: 'Why might one dark piece of glass have a different starting value for each colour?',
    refs: ['optics-04', 'optics-08', 'optics-01']
  },
  'visit-water': {
    title: 'A picture of a prediction',
    look: 'A bright line crosses the tablet beside a reader whose own screen stays dark.',
    why: 'The line represents a path through pure water, which absorbs some of the light along the way.',
    limit: 'The tablet predicts how much light remains using published data while the instrument beside it stays idle.',
    prompt: 'What could change on the tablet even if the instrument never switched on?',
    refs: ['water-01', 'water-03', 'water-09']
  },
  'visit-desk': {
    title: 'The question behind a result',
    look: 'The office monitor has room for detailed charts and tables once a replay begins.',
    why: 'A chart makes a pattern easy to spot, while a table makes a single number easier to check.',
    limit: 'Two views of one record still represent a single set of evidence.',
    prompt: 'What would you want to know about a number before quoting it in a report?',
    refs: ['office-01', 'office-04', 'optics-01']
  },

  'optics-0': {
    title: 'A question about the same glass',
    look: 'The request names the 10% filter and the year 1992.',
    why: 'The year and filter identify a row in the published table, while the run ID identifies this replay.',
    limit: 'Even a brand new request draws on the same historical observations.',
    prompt: 'If this replay ran twice, how many new observations of the glass would that add?',
    refs: ['guide-02', 'optics-01']
  },
  'optics-1': {
    title: 'What the 10% label means',
    look: 'The carrier bears a percentage with the word “nominal” beneath it.',
    why: 'Nominal means the label gives a rough idea of how much light this filter lets through.',
    limit: 'Depending on the colour, the measured percentage can fall above or below the label.',
    prompt: 'Could a reading above 10% still belong to the glass marked 10%?',
    refs: ['optics-11', 'optics-01']
  },
  'optics-2': {
    title: 'Five starting values',
    look: 'As the carrier reaches the reader, the display identifies 1974 as the reference year.',
    why: 'Each colour has its own earlier reading, called a baseline, for a fair comparison across years.',
    limit: 'A blue reading from one year and a red reading from another would mix a colour difference with a time difference.',
    prompt: 'Which two details should match before you compare the 1974 and 1992 entries?',
    refs: ['optics-01', 'optics-08']
  },
  'optics-3': {
    title: 'Reading the five bars',
    look: 'In the 1992 record the bar at 465 nm reaches 11.23%, while the one at 590 nm reaches 8.98%.',
    why: 'The label beneath each bar identifies a wavelength of light in nanometres, abbreviated nm.',
    limit: 'The five bars leave open how much light passed through at wavelengths in between.',
    prompt: 'At which of these two wavelengths did the glass let a larger share of the light through?',
    refs: ['optics-01', 'optics-08']
  },
  'optics-4': {
    title: 'Two ways to quote a change',
    look: 'At 635 nm the reading went from 10.00% to 10.06%, a rise of 0.06 percentage points.',
    why: 'The gap is 0.60% of the original reading, which explains the larger figure for relative change.',
    limit: 'The same gap in percentage points would mean a smaller relative change for a larger starting value.',
    prompt: 'Which number would belong in a column marked “percentage points”?',
    refs: ['optics-01']
  },
  'optics-5': {
    title: 'Why one colour decides the answer',
    look: 'The largest relative change is 0.60%, above the 0.50% limit in this replay.',
    why: 'The question asks whether all five changes fall within the limit, so one exception decides the answer.',
    limit: 'The 0.50% rule belongs to this lesson and cannot certify the glass.',
    prompt: 'If the limit were 1%, what would change in the answer and what would stay fixed in the source table?',
    refs: ['optics-01', 'optics-11']
  },

  'water-0': {
    title: 'A distance in the question',
    look: 'The request specifies a path of one metre through pure water.',
    why: 'Distance is an input, a value the program receives before it works out how much light remains.',
    limit: 'The path in the calculation can be much longer than the tablet that shows it.',
    prompt: 'Which number could you write down before the program had looked up a single colour?',
    refs: ['water-01', 'water-03']
  },
  'water-1': {
    title: 'A row for each colour',
    look: 'The source table covers 61 wavelengths from 400 to 700 nanometres.',
    why: 'The number beside each wavelength describes how strongly pure water absorbs light of that colour per metre.',
    limit: 'The rows are five nanometres apart, so the table can miss finer details between them.',
    prompt: 'Why does the table have 61 entries when there are only 60 gaps?',
    refs: ['water-01', 'water-02']
  },
  'water-2': {
    title: 'A fraction of what remains',
    look: 'The sketch shows light travelling from a source on the left to a detector on the right.',
    why: 'For a single colour, each metre absorbs the same fraction of the light that reaches it.',
    limit: 'A second metre would absorb a smaller amount because less light would enter it.',
    prompt: 'If half the light survived each metre, what share of the original light would survive two metres?',
    refs: ['water-03']
  },
  'water-3': {
    title: 'Following the dot',
    look: 'A dot moves across the curve as the illustrated beam changes colour.',
    why: 'Wavelength increases from left to right, and a higher dot means a larger share of that light would remain.',
    limit: 'The colours on the tablet only suggest how the different wavelengths would look.',
    prompt: 'Where on the curve would you look for the colour that water absorbs most strongly?',
    refs: ['water-01', 'water-03']
  },
  'water-4': {
    title: 'Blue and red over the same distance',
    look: 'After one metre the model leaves about 99% of the blue light at 450 nm and 71% of the red light at 650 nm.',
    why: 'Both colours travel equally far, so the lower red value reflects stronger absorption.',
    limit: 'Reflections and scattered light also affect the colour you see in a real body of water.',
    prompt: 'If 71% of the red light remains, what percentage did the water absorb in this model?',
    refs: ['water-01', 'water-02', 'water-03']
  },
  'water-5': {
    title: 'From a table to a spectrum',
    look: 'The report pairs each measured absorption value with a calculated percentage of light remaining.',
    why: 'Together the 61 percentages form a spectrum, a picture of how the result varies with wavelength.',
    limit: 'The calculation leaves out any light lost inside a real instrument.',
    prompt: 'Which values would change with distance, the absorption per metre or the percentage remaining?',
    refs: ['water-01', 'water-03']
  },

  'density-0': {
    title: 'Two temperatures, one question',
    look: 'The request pairs case A with 4 °C and case B with 30 °C.',
    why: 'The letters keep each temperature linked to its own answer as the view moves between displays.',
    limit: 'The simulation compares two cases in an equation without tracking a change in temperature over time.',
    prompt: 'What would you expect to stay the same in a fair comparison of these two cases?',
    refs: ['water-04', 'office-04']
  },
  'density-1': {
    title: 'What 100 mL tells you',
    look: 'The tall cylinder has marks for millilitres, written mL.',
    why: 'Each case represents 100 mL, so the water occupies the same amount of space in both.',
    limit: 'The marks illustrate volume and give no direct reading in grams.',
    prompt: 'Could the water reach the same mark in two pictures and still have a different mass?',
    refs: ['glass-04', 'glass-14', 'water-04']
  },
  'density-2': {
    title: 'Case A in grams',
    look: 'At 4 °C the balance display shows a calculated mass of 99.9975 g.',
    why: 'Density tells you how much mass fits into a given volume, linking the millilitres to the grams.',
    limit: 'Only the water contributes to this number, even though the picture includes a container.',
    prompt: 'What makes 100 mL and 99.9975 g different descriptions of the same case?',
    refs: ['water-04', 'instruments-01']
  },
  'density-3': {
    title: 'Case B and the decimal point',
    look: 'At 30 °C the display reads 99.5649 g for the same volume.',
    why: 'Both answers start with 99, so the first difference appears just after the decimal point.',
    limit: 'Extra digits in a calculation tell us little about the accuracy of a real balance.',
    prompt: 'What would disappear if you rounded both numbers to the nearest gram?',
    refs: ['water-04', 'instruments-01']
  },
  'density-4': {
    title: 'Which case is denser?',
    look: 'Side by side, the figures show about 0.43 g more mass in the cooler 100 mL.',
    why: 'At equal volume, the larger mass identifies the denser case.',
    limit: 'The model puts the highest density near 4 °C, so water on either side of that temperature can be less dense.',
    prompt: 'Why would the difference have a minus sign if the report subtracts A from B?',
    refs: ['water-04']
  },
  'density-5': {
    title: 'A number with its conditions',
    look: 'The final report records the temperature, volume and calculated mass for each case.',
    why: 'A second reader can trace both answers to the same published equation for pure water.',
    limit: 'The equation describes water without dissolved air and leaves weighing errors out of the comparison.',
    prompt: 'What would a reader miss if the report kept only the numbers in grams?',
    refs: ['water-04']
  },

  'archive-0': {
    title: 'Five questions about ivacaftor',
    look: 'The archive opens a set of five reading cards numbered 0 through 4.',
    why: 'Each card groups published findings by the question they address.',
    limit: 'The stage numbers give a reading order, so a later card can describe an earlier paper.',
    prompt: 'Where could you look to find out which paper came first?',
    refs: ['evidence-03', 'evidence-04', 'evidence-06']
  },
  'archive-1': {
    title: 'Stage 0 · Connecting the names',
    look: 'The first card links ivacaftor to the research code VX-770 and the brand name Kalydeco.',
    why: 'The code connects an older paper to records that name the same ingredient.',
    limit: 'A match between names cannot tell us what a particular bottle contains.',
    prompt: 'Why might a search for the word ivacaftor alone miss an early publication?',
    refs: ['evidence-08', 'evidence-01', 'evidence-02']
  },
  'archive-2': {
    title: 'Stage 1 · Two kinds of evidence',
    look: 'The channel drawing sits beside two headings, Binding and ADME.',
    why: 'Binding means attachment, while ADME covers how the body takes in, distributes, changes and clears a substance.',
    limit: 'A picture of where a molecule attaches cannot show where it goes next.',
    prompt: 'Which heading covers the question of how a substance leaves the body?',
    refs: ['evidence-03', 'evidence-02']
  },
  'archive-3': {
    title: 'Stage 2 · A flat layer of cells',
    look: 'The drawing highlights a single row of cells above the words “Current across a layer”.',
    why: 'Charged particles moving through a layer can produce the electrical signal the authors describe.',
    limit: 'The two papers cited on this card describe different samples.',
    prompt: 'Can you tell how large the electrical signal was from a sketch with no numerical scale?',
    refs: ['evidence-04', 'evidence-05']
  },
  'archive-4': {
    title: 'Stage 3 · A space inside',
    look: 'The ring of cells shows the space inside a tiny three-dimensional tissue model called an organoid.',
    why: 'The authors compared changes in the size of this structure with changes in electrical current across a flat layer.',
    limit: 'In the cited paper the two signals often agreed, though there were exceptions.',
    prompt: 'What can the ring drawing show about shape that the flat row leaves out?',
    refs: ['evidence-05']
  },
  'archive-5': {
    title: 'Stage 4 · Reading all three rows',
    look: 'The last card separates evidence, limits and oversight in a published rat study.',
    why: 'The authors reported only partial changes, so leaving out the limit could make the finding sound stronger than it was.',
    limit: 'The committee approval described in the paper covered that historical study alone.',
    prompt: 'Which row names the reviewers, and which one explains where the finding falls short?',
    refs: ['evidence-06']
  }
}
