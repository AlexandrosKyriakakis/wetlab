// Short narration fitted to one complete replay at normal speed.
// The full step text remains available when the clock is paused.
export const depthSpoken={
  0:'How far will light travel before half is left?',
  1:'Look up how strongly pure water absorbs this color.',
  2:'Check five meters first. This is the longest path in our search.',
  3:'Watch the tablet. If more than half is left, try a longer path. Otherwise, try a shorter one. Each answer tells the program where to look next.',
  '3-outside':'Even at five meters, more than half the light is left. A shorter path would leave even more, so we can stop after one check.',
  4:'Compare the exact halfway point with the first tenth of a meter that meets the rule.',
  '4-outside':'The equation puts the halfway point beyond the five meters we checked.',
  5:'The report keeps every comparison, in order.'
}
export const spoken={
  optics:[
    'First, the server records the question and returns a run ID.',
    'Watch the arm approach the glass. The label tells us which filter to follow. Its exact reading depends on the color.',
    'The reader receives the cassette. The program finds five earlier readings for this same glass, one for each color of light.',
    'Watch the display move from blue to red. Each bar shows the percentage of incoming light that got through the glass. These are historical observations.',
    'The arm returns the filter. Meanwhile, the software compares each reading with its starting value, and finds the biggest relative change.',
    'The report brings the numbers and the original question together.'
  ],
  water:[
    'The request sets a distance through pure water.',
    'The software finds the published absorption measurements for sixty one colors.',
    'Each extra meter removes a fraction of the light that remains.',
    'Follow the beam as the wavelength changes. The curve shows how much light would remain after absorption alone. This is a calculation based on measured inputs.',
    'Notice the difference between blue and red. Pure water absorbs red more strongly.',
    'The report includes the whole calculated spectrum.'
  ],
  density:[
    'Our next question connects volume to mass.',
    'Each case represents a hundred milliliters of water. The volume stays the same.',
    'Here is the first case. The number in grams is calculated from the density of pure water.',
    'Now compare the second case. The volume has stayed the same. Look closely at the last digits.',
    'Check the two masses side by side. At equal volume, the denser case has more mass.',
    'The report keeps both temperatures and both calculated masses.'
  ],
  archive:[
    'This is a review of published evidence. We will follow five questions about the same molecule.',
    'Stage zero asks about identity. Several names can refer to one molecule. Matching those names connects separate publications. It tells us nothing about the contents of a particular bottle.',
    'Stage one asks two different questions. What does the molecule interact with? And how does the body handle it? Finding a binding site helps answer the first. The second includes absorption, distribution, metabolism and excretion.',
    'Stage two looks at a flat layer of cells. In the published work, an electrical signal tells us something about how a channel functions. The result belongs to this model. It cannot tell us on its own how a person will respond.',
    'Stage three introduces a tissue model. Look at the space inside the drawing. An organoid can change size. In the cited paper, changes in size and changes in electrical current did not always tell the same story.',
    'Stage four reviews a separate animal study. Some findings were partial. The authors report oversight for their own work. The archive brings those observations together for review. It does not give approval for a new study.'
  ]
}
