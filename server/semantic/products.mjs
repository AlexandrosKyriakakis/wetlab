// Resolve equipment names against the local, reviewed register only. Brand
// lookup complements the guide's text embeddings for short model numbers.
import {equipment,plainName} from '../../src/products.js'

const nicknames={
 fr3:'franka|fr3|franka arm|arm|robot|robotic arm|robot arm|manipulator',hand:'gripper|robot hand|gripper fingers|robot fingers|robot gripper|end effector',
 g5:'genesys|thermo reader|g5|reader|optical reader|optical bench|genesys g5|840 411300|spectrometer',holder:'filter|glass filter|holder|optical filter',case:'filter box|case',
 dr6000:'water instrument|water reader|dr6000|dr 6000|hach|water spectrometer',
 chart:'water tablet|spectrum tablet|water display|water screen|water ipad|hach tablet|tablet by the hach|tablet next to the hach|tablet on the stand',r1:'stand for the tablet|satechi|ipad stand',
 lv100:'microscope|research microscope|polarising microscope|nikon microscope|lv100|lv100n|lab microscope',ds100:'camera|microscope camera|digital sight',
 px224:'balance|scale|scales|weighing scale|px224|px224e|px224 e|ohaus',5425:'5425',
 ei:'student microscope|school microscope|smaller microscope|eclipse ei|microscope by the window|microscope near the window|microscope at the window|microscope without a camera',
 p2425h:'monitor|microscope screen|monitor next to the microscope|screen beside the microscope|dell|p2425h',
 srfvg:'refrigerator|fridge|cold storage|cold cabinet|liebherr|srfvg 4011',clips:'storage box|plastic box|box in the fridge|box in the refrigerator',
 bd56:'binder|bd 56|bd56|incubator cabinet',research:'pipette|pipettes|pipettor|research plus',carousel:'pipette stand|pipette carousel|pipette holder',
 kimble:'glass bottle|clear bottle|kimble|storage bottle|clear bottles',amber:'amber bottle|amber bottles|brown bottle|brown bottles|simax',
 beaker:'beaker|beakers',flask:'flask|flasks|conical flask',graduate:'cylinder|measuring cylinder',tray:'tube rack|rack for the tubes|test tube holder',tube:'test tube|test tubes|tubes',
 ipad:'ipad|tablet|terminal|request tablet|wall tablet|wall ipad|touchscreen at the entrance|touchscreen by the entrance|screen on the wall',
 imac:'computer|desktop|imac|desk computer|desk monitor|monitor on the desk|monitor in the office|office monitor|office computer|review monitor',keyboard:'magic keyboard|mac keyboard',mouse:'magic mouse|mac mouse',maul:'clip board|maul',jotter:'pen|ballpoint|jotter|parker',
 labsit2:'chair|office chair',howie:'coat|gown',rush:'goggles|glasses|safety glasses',dispenser:'glove box|glove holder|glove dispenser',
 romero:'bench|benches|worktop|lab bench|romero',power:'socket|sockets|outlet|outlets',trunking:'trunking|wiring channel',island:'island|island bench',drawer:'drawers|drawer|cabinet with drawers',
 stool:'stool|lab stool',bowl:'sink|basin',tap:'tap|faucet|mixer tap',dry:'peg board|drainer',
 suite:'room|lab|suite|laboratory|wet lab|building',floor:'floor|flooring|vinyl|forbo',light:'lamp|lights|lighting|ceiling lights',tiles:'tiles|ceiling tiles',
 diffuser:'diffuser|ceiling vent',grille:'grille|grill',blind:'blinds|window blinds',door:'door|partition',
 stand:'filter stand|rack stand|plinth',samplewheel:'eight position carousel|840 303400|genesys carousel|carousel in the reader',
 console:'asus|zenscreen|optical screen|optical display|reader monitor|reader screen|optical monitor|replay monitor|monitor on the optical bench|screen on the optical bench|screen beside the robot|screen next to the robot|monitor by the optical reader|monitor next to the reader|screen in front of the reader',cell:'reference cell|mass display'
}
const fold=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim()
const aliases=equipment.flatMap(r=>[r.part,r.name,plainName(r),...(nicknames[r.key]||'').split('|')].map(a=>[fold(a),'product/'+r.key]))
  .filter(([a])=>a.length>1).sort((a,b)=>b[0].length-a[0].length)
const names=new Map(aliases)
const makers=new Map(equipment.map(r=>[fold(r.maker),r.key]))
// The server doesn't know what is selected. Send only the possible record
// keys for a pointing question, and let the view check its local selection.
const visibleChoices={
  microscope:'lv100/ei',tablet:'ipad/chart',ipad:'ipad/chart',
  monitor:'p2425h/console/imac',screen:'p2425h/console/imac/ipad/chart',
  display:'p2425h/console/imac/ipad/chart',reader:'g5/dr6000',
  spectrophotometer:'g5/dr6000',bottle:'kimble/amber'
}
const generic=/\b(?:brand names|brands|companies|manufacturers|products|equipment|instruments|machines|devices)\b/
const naming=/\b(brand|model|maker|makes|manufacturer|manufactures|made|company|brand name|make is|make of|what make|product number|model number|part number|serial number|size|big|dimension|dimensions|scale of|tall|wide|long|height|width|depth|accurate|matches|match reality|realistic|exact|one to one|1 1|real life|name of|built by)\b/

// A question about a named product that the register does not recognise
// must never be answered with the brand of an unrelated selected exhibit.
export function unknownSubject(question){
  const q=fold(question)
  return /\b(?:brand|made|makes|maker|manufacturer|manufactures|company|what make|which model|what model)\b/.test(q)
    && !/\b(?:this|that|it|its|these|those|selected|current)\s*(?:machine|device|product|object|model|instrument|equipment|one|item|exhibit)?$/.test(q)
}

export function lookupProduct(question){
 const q=fold(question)
 // Leave "what is the arm doing" and other live questions to the guide.
 if(/\b(my|personal|outside|your favorite|best|buy|cost|price|replace|alternative|repair|order)\b/.test(q))return null
 const pointed=q.match(/\b(?:this|that|selected) (\w+)$/)?.[1]
 if(Object.hasOwn(visibleChoices,pointed)&&(naming.test(q)||/^(?:what is|identify) /.test(q)))return 'choices/'+visibleChoices[pointed]
 const stripped=q.replace(/^(?:identify|tell me about|what is|show me|is this|is that) (?:the |that |this |a |an )?/,'')
 // Both exhibits use the same tablet. A bare model name gives no location.
 if(/^(?:apple )?ipad a16$/.test(stripped)||/^(?:who makes|what brand is) the (?:tablet|ipad)$/.test(q))return 'tablets'
 if(names.has(stripped))return names.get(stripped)
 const brandCheck=q.match(/^is (?:the |this |that )?(.+?) (?:a |an )?(\w+)$/)
 if(brandCheck&&makers.has(brandCheck[2])&&names.has(brandCheck[1]))return names.get(brandCheck[1])
 const makerOnly=q.match(/^what (?:is|are) (?:the )?(.+?) models?$/)
 if(makerOnly&&makers.has(makerOnly[1]))return 'maker/'+makers.get(makerOnly[1])
 const active=q.match(/^(?:is|what is|what s) (?:the |that |this )?(.+?) (?:doing|running|active|in use|being used|doing anything|part of this run)(?: right now| now| in this run)?$/)
 if(active&&names.has(active[1]))return names.get(active[1]).replace('product/','usage/')
 if(generic.test(q)||/^(?:tell me about|show me) /.test(q)){
   for(const [maker,key] of makers)if(stripped===maker||q.endsWith(' '+maker))return 'maker/'+key
   if(/\b(?:makes|made|brand|brands|companies|manufacturers)\b/.test(q))return 'register'
 }
 const reality=/^is (?:.+ (?:real|real or simulated|a real product)|(?:that |this |the )?(?:a )?real .+)$/.test(q)
 if(!naming.test(q)&&!reality)return null
 // Prefer the subject over its location. In “pen on the optical bench”,
 // “optical bench” is longer but names the location, not the pen. A whole
 // alias such as “microscope by the window” still starts before the split.
 const location=q.search(/\b(?:by|on|above|over|at|near|along|under|below|beside|behind|in|next to|with) (?:the |this |that |a |our )?\w/)
 const text=' '+q+' '
 for(const [term,id] of aliases){
   const pos=text.indexOf(' '+term+' ')
   if(pos<0||location>=0&&pos>=location)continue
   if(term==='scale'&&/\b(?:to scale|scale of|scale model)\b/.test(q))continue
   if(id==='product/suite'&&/^(?:room|lab|suite|laboratory|wet lab|building)$/.test(term)&&/\b(?:brand|makes|maker|manufacturer|company)\b/.test(q))continue
   return id
 }
 return null
}
