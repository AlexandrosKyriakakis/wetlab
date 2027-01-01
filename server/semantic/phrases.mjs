// Exact aliases only. These never enter the embedding corpus. In particular,
// a request about the microphone must not match just because it mentions
// recording, and a request about walking must not change navigation state.
export const phrases={
  talk:[
    'How do I talk to you?', 'How do I talk to Iris?', 'How do I speak to you?', 'How can I speak to Iris?',
    'How do I ask a question?', 'How do I ask a voice question?', 'Can I ask you a question?',
    'Can I use my voice?', 'How do I use my voice?', 'Can I talk instead of typing?',
    'How do I use the microphone?', 'How do I turn on the microphone?', 'How do I turn on my microphone?',
    'What does V do?', 'Do I need to hold V?', 'Do I press or hold V?', 'Do I hold down V?',
    'How do I send my question?', 'How do I use voice input?', 'Is this push to talk?'
  ],
  stopRecording:[
    'Stop recording', 'Cancel recording', 'How do I stop recording?', 'How do I cancel recording?', 'How do I cancel the recording?',
    'How do I stop the recording?', 'How do I turn off the microphone?', 'How do I stop the microphone?',
    'How do I cancel a voice question?', 'How do I stop listening?', 'How do I discard a recording?',
    'How do I cancel without sending?', 'How do I stop recording without sending?', 'What happens if I press Escape?'
  ],
  privacy:[
    'Are you listening right now?', 'Are you always listening?', 'Is my microphone on?', 'Is the microphone recording?',
    'Are you recording me?', 'How long do you record?', 'Is my microphone recording?', 'Does Iris always listen?',
    'Are my questions private?', 'Where does my voice go?', 'Do you save my questions?', 'Do you store my voice?',
    'Is this using the cloud?', 'Is my voice sent to the cloud?', 'Are you local?', 'Do my questions leave this Mac?',
    'Do you save recordings?', 'Do my questions appear in the run log?', 'Do you keep my questions?'
  ],
  playback:[
    'How can I hear the answer?', 'How can I hear you?', 'Why can’t I hear you?', 'Why cant I hear you?',
    'Why can I not hear you?', 'Why is there no sound?', 'How do I make you speak?', 'How do I turn on narration?',
    'How do I hear your answer?', 'How do I listen to an answer?', 'How can I hear Iris?',
    'Can you read your answers aloud?', 'Can you speak out loud?', 'How do I stop the voice?', 'How do I turn off narration?'
  ],
  vision:[
    'Can you see me?', 'Can you see what I see?', 'Do you see me or my webcam?', 'Are you using my camera?',
    'Are you watching me?', 'Do you use my webcam?', 'How do you know what I’m looking at?',
    'How do you know what I am looking at?', 'Do you track my eyes?', 'Can the robot see me?'
  ],
  returnToWalk:[
    'How do I get back to walking?', 'How do I walk again?', 'How do I keep walking?',
    'Why did my walk stop?', 'Can I walk and talk?', 'How do I walk and talk?',
    'Why am I typing instead of walking?', 'How do I leave the chat?', 'Why can’t I move?',
    'How do I close the chat?', 'Why is V typing?', 'Why am I typing V?', 'Why is W typing?'
  ],
  repeat:[
    'Repeat', 'Repeat that', 'Please repeat that', 'Can you repeat that?', 'Could you repeat that?',
    'Say that again', 'Can you say that again?', 'Could you say that again?', 'One more time',
    'Can you repeat your answer?', 'Repeat your last answer', 'What did you just say?', 'I missed that'
  ],
  earlier:[
    'What did you say before that?', 'What did you say just before that?', 'Go back to the previous answer',
    'Repeat the answer before that', 'What was the answer before that?'
  ],
  previous:[
    'What just happened?', 'What did I miss?', 'What happened in the last step?',
    'What happened in the previous step?', 'What was the previous step?', 'What was the last step?',
    'What were you doing before this?', 'What happened in the previous stage?', 'What did we just do?'
  ],
  overview:[
    'How does this work?', 'How does this simulation work?', 'What can this simulation do?',
    'How does this virtual lab work?', 'What are the four activities?', 'What are the four experiments?',
    'What is the difference between the four experiments?', 'What is a replay?', 'What is a calculation?',
    'What is the difference between a replay and a calculation?', 'What can the lab do by itself?',
    'What are the options?', 'Are there any live experiments?', 'Are there real experiments here?'
  ],
  companion:[
    'Do my questions control anything?', 'Can Iris start a run for me?', 'Can you start a run for me?',
    'Can you run it for me?', 'Can you take me there?', 'Can you follow me?', 'Are you an AI?',
    'What can Iris do?', 'Can you control the simulation?', 'Can you see my request?'
  ],
  review:[
    'What is an evidence review?', 'What is the evidence review?', 'What is published evidence?',
    'Is this new evidence?', 'What is the evidence archive?', 'Did you do this study?',
    'Did you perform this study?', 'What is this study about?', 'What does the evidence show?',
    'Does this prove anything?', 'What does this evidence mean?', 'Is the review an experiment?'
  ],
  intro:['How do I get there?', 'Hello Iris', 'Hi Iris', 'What do these buttons do?', 'Which buttons can I use?', 'What are these controls?'],
  autonomous:['Can it move on its own?', 'Can you explain lab automation?', 'What does autonomous mean here?', 'What does automation mean here?'],
  'concept/baseline':['Why 1974?', 'Why is 1974 the baseline?', 'Why did you pick 1974?'],
  'item/filter':['What is a filter?', 'What is a glass filter?'],
  graphClock:['Why has the graph stopped moving?', 'Why is the graph not moving?', 'Why did the chart stop?', 'Is the chart paused?'],
  chartKey:[
    'What is the blue number?', 'What is the red number?', 'What does the red line mean?', 'What does the blue line mean?',
    'What is the blue line?', 'What is the red line?', 'What do the colors mean?', 'What do the colours mean?',
    'Can you explain that percentage?', 'What does this percentage mean?', 'What do the percentages mean?'
  ],
  largestChange:[
    'Which color changed the most?', 'Which colour changed the most?', 'Which color changed most?',
    'What was the biggest change?', 'Which wavelength changed the most?', 'What is the largest relative change?'
  ],
  waterMath:['What is the formula?', 'How does the formula work?', 'What is the equation?'],
  depthSetup:[
    'Half the light', 'What is Half the light?', 'What is the half light search?', 'How do I find half the light?',
    'How do I open Half the light?', 'Where is Half the light?', 'Can I try another wavelength?',
    'How do I choose another wavelength?', 'How far does light travel before half remains?'
  ],
  depthMovement:[
    'Why does it check shorter distances?', 'Why does the distance go up and down?', 'Why does it jump between distances?',
    'Why does it try a shorter distance?', 'Why did it go shorter?', 'Why did it go longer?'
  ],
  depthChoice:[
    'Why did it pick that distance?', 'Why did you choose this distance?', 'Why did you choose that distance?',
    'How did you choose that distance?', 'Why did you pick this distance?', 'Why did it try this distance?',
    'Why this distance?', 'Why that distance?', 'Why this depth?', 'Why did it pick this distance?',
    'Why did it choose that distance?', 'Why did it choose this distance?', 'Why did you pick that distance?',
    'Why did it test that distance?', 'Why did it test this distance?', 'How did it choose this distance?', 'How did it choose that distance?', 'How was this distance chosen?', 'Why did it try that distance?',
    'Why did it pick this depth?', 'Why did it choose this depth?', 'Why did the distance change?',
    'How does it choose the distances?', 'Why the midpoint?', 'Why did it round down?'
  ],
  depthRange:[
    'Why do we start at five?', 'Why start at five?', 'Why did you start at five?', 'Why start at 5 meters?', 'Why start at 5 metres?', 'Why did you start with five meters?',
    'Why did you start with five metres?', 'Why start at 5?', 'Why did it start at 5 meters?',
    'Why start at 5 m?', 'Why 5 m?', 'Why five metres?', 'Why five meters?', 'Why start at five metres?',
    'Why start at five meters?', 'Why start with five meters?', 'Why did it start at 5 metres?',
    'Why test the far end first?', 'Why check the longest path first?', 'Why start at the far end?'
  ],
  depthHalf:[
    'Why choose half?', 'Why did we choose half?', 'Why half?', 'Why half the light?', 'Why fifty percent?', 'Why 50 percent?', 'Why 50%?',
    'Why is the target 50%?', 'What does the 50 percent line mean?', 'What does the 50% line mean?', 'Why half or less?', 'What does half or less mean?', 'What counts as half?',
    'What is the half light rule?', 'Why tenths of a metre?', 'Why tenths of a meter?',
    'Why 0.1 m?', 'Does it compare rounded values?', 'Does rounding affect the answer?'
  ],
  depthNext:[
    'How did you decide which distance to try next?', 'How does it know where to go next?',
    'Why is that the next distance?', 'Why was that the next one?', 'What will it try next?',
    'Which distance is next?', 'What distance is next?', 'What distance will it try next?',
    'How does it choose the next distance?', 'Which distance will it check next?',
    'What is the next distance?', 'Why this next distance?', 'How does it pick the next distance?', 'How does the model choose where to look next?', 'Why did it choose the next distance?'
  ],
  depthStop:[
    'How does it know when to stop?', 'How does it decide when to stop?', 'Why is it outside the range?',
    'What if it never reaches 50 percent?', 'What if it never reaches 50%?', 'How does it know when it is done?',
    'What if half the light is still there?', 'Why did it stop after one check?', 'Why did it stop after one calculation?', 'Why did it stop after one?'
  ],
  depthLatest:[
    'Why does the answer differ from the last point?', 'What distance is it testing?', 'What distance did we just check?', 'What was the last distance?', 'What distance did it just try?',
    'What was the last check?', 'Why is the last distance different from the answer?', 'How far did it check?'
  ],
  depthCompare:[
    'How is this different from regular water?', 'What is the difference between this and regular water?',
    'What is the computer choosing?', 'Who chooses the distances?', 'What does the search decide?'
  ],
  depthCheck:[
    'What does the check mean?', 'What does the equation check mean?', 'Why is the answer different from the equation?',
    'Why is the answer not exactly 50%?', "Why isn't the answer exactly 50%?", 'Why is it not exactly half?',
    'What is the formula for half?', 'What would happen beyond five meters?', 'What would happen beyond five metres?',
    'What is the equation check?', 'How does the equation check work?', 'What is the exact distance?',
    'What does the continuous distance mean?', 'Why are the two distances different?', 'Why is the equation answer different?',
    'Why are there two distances?', 'Can it go past five metres?', 'What does beyond the range mean?',
    'What does extrapolation mean here?', 'What is the continuous answer?', 'Is there a distance beyond the search range?'
  ],
  depthSource:[
    'Where does the coefficient come from?', 'What is the absorption coefficient?', 'Where did the absorption rate come from?',
    'Was the distance measured?', 'Is that a measured distance?', 'Who measured the absorption?', 'What is the coefficient?', 'Did we measure this light?', 'Is that distance measured or calculated?'
  ],
  depthFormula:[
    'How is the percentage remaining calculated?', 'How is the remaining light calculated?',
    'How is the half light distance calculated?', 'What does the absorption rate mean?', 'What does k mean in the equation?', 'What is meant by k?'
  ],
  depthProgress:['How is the half light search going?', 'What is happening in the half light search?', 'Where are we in the distance search?'],
  depthTrace:[
    'What do the dots mean?', 'What do the points show?', 'What do the two numbers mean?',
    'How many distances did it try?', 'How many distances has it checked?', 'How many checks has it done?',
    'How many calculations did it make?', 'What is the search trace?', 'Show me the distance checks', 'Can I see the distance search?'
  ],
  depthMeaning:[
    'Can it reach halfway?', 'How far before half the light remains?', 'Did it cross the threshold?', 'What is the shortest distance?',
    'What is the half light distance?', 'What distance did it find?', 'What distance did it settle on?',
    'Did it find the distance?', 'Did it find half?', 'Did we reach half?', 'What is the first passing distance?',
    'Where does half the light remain?', 'What does this distance mean?', 'Did it reach fifty percent?', 'Is half the light left?'
  ],
  next:['What is next?', 'And next?', 'What is it going to do next?'],
  task:[
    'What problem is the computer solving?', 'What wavelength did I choose?', 'Which wavelength did I choose?',
    'What wavelength are we using?', 'Which color are we studying?', 'Which colour are we studying?',
    'Why this wavelength?', 'Why did it choose this wavelength?', 'Why did you pick this wavelength?',
    'What question did I send?', 'What did I send?', 'What question did I ask?', 'What question did I submit?', 'What was my question?', 'What did I ask for?',
    'What are we comparing?', 'What we are comparing', 'Why are we comparing them?', 'What do we compare?', 'What are we looking for?', 'What is the current task?',
    'What are we testing?', 'What is the purpose of this run?', 'Explain the experiment', 'What question are we asking?'
  ],
  fidelity:['Is this the real one?'],
  identification:['Who makes it?', 'And who made it?', 'What brand is that?', 'Does it have a brand?'],
  why:['And why?', 'Why is that?', 'Why was that?', 'Why does that matter?', 'Why is it there?'],
  selected:[
    'What is it?', 'Where is it?', 'And this?', 'And that?', 'What is it used for?',
    'Which one did you mean?', 'What is to the left of it?', 'What is to the right of it?',
    'What about the other one?', 'Which one is the other one?', 'What about over there?', 'Tell me more about it',
    'Tell me more about that', 'Can you tell me more?', 'Can you say more?', 'Say more',
    'What about this one?', 'And this one?', 'And that one?', 'What about that one?',
    'What am I holding?', 'What is in my hand?', 'What’s in my hand?', 'What object am I holding?', 'What do I have in my hand?',
    'What does this machine do?', 'What does that machine do?', 'What does this instrument do?',
    'What does this device do?', 'What does this object do?', 'What is that machine?', 'What is that?',
    'What does that do?', 'What is that for?', 'How does it work?', 'What am I seeing?', 'Tell me about what I am looking at'
  ],
  now:['Is it active now?', 'Is it doing anything?', 'Is it working?', 'Is it running?'],
  usage:['What is it doing in this run?', 'What does it do in this run?', 'Is it needed?', 'Is it being used?'],
  simple:[
    'What do you mean?', 'What do you mean by that?', 'Can you simplify that?', 'Can you explain it simply?',
    'Can you say that more simply?', 'Can you say it another way?', 'Can you say that differently?',
    'Can you say it in simpler words?', 'Explain it simply', 'What does it mean?', 'What does that mean?',
    'How would I explain this to a friend?', 'Explain this like I’m five', 'Can you explain it like I’m five?', 'Can you explain it more simply?'
  ],
  reading:[
    'What does the answer mean?', 'What is the exact answer?', 'How much light remains?', 'How much of the light remains?',
    'What is the result?', 'What the result is', 'What is the final result?', 'What are the results?', 'What was the result?',
    'What was the final result?', 'What is the outcome?', 'What did we learn?', 'What did we discover?',
    'Where is the report?', 'What does this number mean?', 'What does that number mean?', 'What is this reading?',
    'How much light is left?', 'What percentage got through?', 'How should I interpret this number?'
  ],
  spectrum:[
    'What is a nanometer?', 'What does nm stand for?',
    'What does the graph show?', 'What does this graph mean?', 'What does the chart show?', 'What is the graph showing?',
    'What is this graph showing?', 'What does this chart mean?', 'How do I read this chart?', 'How do I read this graph?',
    'What do the axes mean?', 'Can you explain the graph?', 'What does the plot mean?', 'How do I read the chart?'
  ],
  passMeaning:[
    'What does pass mean?', 'What does fail mean?', 'What does it mean if it fails?', 'What does it mean if it passes?',
    'What would a failure mean?', 'What does passing mean?', 'What is a pass?', 'What is a fail?', 'How do we know if it passed?'
  ],
  inquiry:[
    ...Array.from({length:18},(_,i)=>'Why '+(1975+i)+'?'),
    'Why was this year chosen?', 'Why are we using this year?', 'How did you choose the year?', 'Why that year?'
  ],
  trust:[
    'And how do you know?', 'How did you decide that?', 'How do we know that?', 'What is your source?', 'Can you show me the source?', 'Where did you get that?',
    'Is this a measurement or a calculation?', 'What was measured and what was calculated?', 'Is this measured or calculated?',
    'Is this measured data?', 'Who collected this data?', 'How was this calculated?', 'How is this calculated?', 'Which measurements are real?',
    'Who measured it?', 'Who collected these numbers?', 'How do you know?', 'How do you know that?', 'Can you prove that?', 'Where did the numbers come from?',
    'What data are real?', 'Are these real measurements?', 'Is this a real measurement?', 'What is calculated here?',
    'Which part of this is a calculation?', 'Did you measure this?', 'Where does this evidence come from?'
  ],
  massMath:['What did the scale measure?', 'Did the scale measure this?', 'Why is it heavier?', 'Which one is heavier?'],
  waterMath:['Which color travels farther through water?', 'Which colour travels farther through water?'],
  api:['What is the API?', 'What the API is', 'How do I submit a request?']
}
