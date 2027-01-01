import {guide} from '../guide.js'
import {byStation,productFor} from '../products.js'
import {icon,btn,esc,sources} from './shared.js'
export const route=[
 ['room','What makes a lab wet?','Look past the arm at the glassware near the windows. A wet lab works with physical materials, often liquids. Weighing water on a balance is wet lab work. Analysing the recorded weights on a computer is dry lab work.','Which task involves the physical sample?',['Plotting earlier results','Weighing the water'],1,'A chart uses recorded information. The balance needs the actual material. A single research question can call for both kinds of work.'],
 ['terminal','A request needs an identity','This wall display mirrors the software. An API is a way for programs to exchange requests. Submitting a run produces an ID. That ID ties together the original question, each event and the final record.','Which item identifies one specific run?',['The name of a machine','The run ID'],1,'Even two identical requests get different run IDs. Use the ID to find the events and result for one run.'],
 ['tubes','Container and contents','Find the empty tube in row A, column two. Its neighbours show coloured examples. The tube is the container. What it holds would be the sample. The address tells you where to look. A separate record tells you what is inside.','Two objects have identical shapes. Do they necessarily hold the same material?',['No','Yes'],0,'A2 means row A, column 2. That address tells you where the tube sits. You need a separate record to know what it holds.'],
 ['fridge','Why the extra cabinets?','The plan shows two unlabelled squares by the entrance. We placed a refrigerator and an incubator there. A refrigerator provides cool storage. This type of incubator keeps its chamber warm. You can open the doors of both exhibits.','Can you tell how well the refrigerator cools by opening its door here?',['Yes','No'],1,'You can see the door seal and the wire shelves. Checking the cooling performance would require temperature data. The simulation only moves the door.'],
 ['balance','Mass is different from volume','A graduated cylinder shows volume in millilitres. A balance shows mass in grams. Its glass panels shield the pan from moving air. In the water report, a NIST equation predicts the mass of 100 mL at each chosen temperature.','What does a balance measure?',['Mass','Volume'],0,'Density tells you how much mass fits in a given volume. Here both cases represent 100 mL of air-free water. Their masses can differ because water’s density changes with temperature.'],
 ['arm','The arm moves an object','In the optical replay, the arm carries a cassette to the reader. Watch for the small glass filter holder inside the larger cassette. The software compares historical readings for that filter.','Which part answers the question about a change in the readings?',['The gripper','The comparison in software'],1,'The gripper is the hand at the end of the arm. It carries the filter. The software compares each colour with its first recorded value, called the baseline.'],
 ['reader','A reading needs a reference','NIST published 19 years of readings showing how much light passed through the same pieces of glass. Each colour has its own starting value from 1974. Subtract that percentage from a later one to get the change in percentage points.','A value changes from 10.00% to 10.06%. How many percentage points did it move?',['0.06 points','0.60 points'],0,'The gap is 0.06 percentage points. To find the relative change, divide 0.06 by the starting value of 10.00 and multiply by 100. That gives 0.60%.'],
 ['water','A calculation needs assumptions','The tablet uses published measurements of absorption. You choose a distance and it calculates the light left at each colour. The beam is a drawing and the physical length of this display never changes.','What happens when you change the distance through water?',['The instrument takes a new reading','The model calculates a new result'],1,'The tablet shows a prediction from the same published data. The Hach instrument stays idle. The calculation includes only light absorbed by the water.'],
 ['desk','Read the result in context','We turned the smaller room into a review office. The screen waits for a replay before it can show a result. The run log keeps each question and answer. In the discovery archive, five stages organise evidence from separate studies.','What does reaching Stage 4 in this archive mean?',['All five categories were reviewed','A new drug passed every test'],0,'The records were reviewed. Results vary across models. The original study’s approval covers only that work.']
]
// Several products share an exhibit. Keep the comparison within the selected
// product’s own references, including when a particular view is unavailable.
const preferred={
  g5:'optics-04',srfvg:'cabinets-06',bd56:'cabinets-09',floor:'materials-16',px224:'visuals-03',
  beaker:'glass-08',flask:'glass-11',kimble:'visuals-05',amber:'glass-21'
}
// The same photo may illustrate several capacities in the room.
const familyLabels={
  'glass-08':'Beaker example · 250 mL','glass-11':'Flask example · 250 mL',
  'visuals-05':'Clear bottles · 100 mL to 1 L','glass-21':'Amber bottle example · 250 mL',
  'materials-16':'Vinyl comparison swatch','water-05':'Hach DR6000 housing',
  'rooms-05':'Moneta · suite unspecified'
}
export function reference(id,entries,key=''){
  const product=key?byStation(id).find(p=>p.key===key):productFor(id)
  if(!product||product.grade==='display')return ''
  const views=product.refs.map(ref=>entries.find(x=>x.id===ref))
    .filter(x=>x?.href?.startsWith('/references/')&&/\.(avif|jpe?g|png|webp)$/i.test(x.href))
    // The microscope record also cites sandstone images taken elsewhere.
    .filter(x=>product.key!=='lv100'||x.id.startsWith('polarizing-'))
  const entry=views.find(x=>x.id===preferred[product.key])||views.find(x=>x.type==='photo')
  if(!entry)return ''
  const label=entry.title.startsWith('ScaleLab 5')?'Neighbouring ScaleLab 5':familyLabels[entry.id]||'Compare with reference'
  return `<button class="comparePic" data-src="${esc(entry.id)}"><img loading="lazy" src="${esc(entry.href)}" alt="${esc(entry.title)}"><span><small>${esc(label)} ${icon('ArrowUpRight',14)}</small>${esc(entry.publisher)}</span></button>`
}
export const autoLabel=on=>icon(on?'Pause':'Play',15)+' '+(on?'Stop tour':'Play tour')
export function tour(index,answers,world,sourcesIndex,auto=false){
  const [id,title,body,question,options,correct,feedback]=route[index]
  const attempt=answers[index]
  const end=index===route.length-1
  const actions=world.actions.get(id)||[]
  return `<div class="tourProgress">${route.map((r,i)=>`<button data-do="tour-${i}" class="${i===index?'here':answers[i]===r[5]?'done':''}" title="${r[1]}" aria-label="Visit ${r[1]}"></button>`).join('')}</div>
  <div class="line wide"><small class="tag">${guide[id].title}</small><div class="visitVoice"><button class="tourPlay" data-do="visit-auto" aria-pressed="${auto}" title="Play the rest of the tour with Iris">${autoLabel(auto)}</button>${btn('readtour','Volume2','Read this stop')}</div></div>
  <h2>${title}</h2><p>${body}</p>
  ${index===0?'<p class="visitIntro">Play tour moves directly between stops in about 2½ minutes. Take the walk to see the route. Questions are optional.</p>':''}
  ${end?'':`<button ${auto?'hidden':''} class="tourPedestrian" data-do="visit-walk" title="Narrated tour on foot">${icon('Footprints',19)}<span>Walk with Iris<small>${index?'Continue on foot from here':'Nine stops on foot · About 3 minutes'}</small></span></button>`}
  ${end?`<div class="visitFinish"><button class="primary" data-do="start">${icon('Play',15)} Glass replay · 52s</button><button class="linkBtn" data-do="lens-archive">${icon('BookOpen',15)} Evidence 0–4</button></div>`:''}
  <div class="line tourActions">${actions.length?`<button class="secondary" data-do="act-0">${icon('Hand',15)} ${actions[0].label}</button>`:''}<button class="linkBtn" data-do="chat" title="Ask Iris about this stop">${icon('Sparkles',14)} Ask Iris</button>${sources(guide[id].sources)}</div>
  ${reference(id,sourcesIndex)}
  <div class="quiz">
    <h4>${question}</h4>
    ${options.map((a,i)=>`<button data-do="answer-${i}" class="${attempt==null||attempt!==i?'':i===correct?'yes':'no'}">${icon(attempt===i?(i===correct?'Check':'X'):'CircleDot',15)} ${a}</button>`).join('')}
    ${attempt==null?'':`<p>${attempt===correct?'Correct. ':'Take another look. '}${feedback}</p>`}
  </div>
  <div class="tourNav line wide">
    ${index>0?btn('tour-'+(index-1),'ArrowLeft','Previous stop'):'<span></span>'}
    <span>${route.filter((r,i)=>answers[i]===r[5]).length} / ${route.length} correct</span>
    <button class="primary" data-do="${end?'experiments':'tour-'+(index+1)}">${end?'Experiments':'Next stop'} ${icon('ArrowRight',15)}</button>
  </div>`
}
