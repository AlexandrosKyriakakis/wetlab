// Explanations from the exact selected model, frozen when a question was
// asked. No dimensions are inferred from a reference photo or the room plan.
import {guide} from '../guide.js'
const digits=n=>Number(n.toFixed(2)).toString()
const name={W:'wide',H:'high',D:'deep','Ø':'in diameter',Thickness:'thick',Reach:'in reach',Length:'long',Diagonal:'on the diagonal'}
function component(row){
  return row.title+' is listed as '+row.expected.map((v,i)=>digits(v)+' mm '+name[row.axes[i]]).join(', ')+'. '+row.note
}
export function inspectionReply(card,intent,input){
  if(!card||intent==='repeat'||intent==='earlier')return null
  const {id,title,notes,mm,size,refs}=card
  const q=input.toLowerCase().replace(/[\u2019']/g,'').trim()
  const text=body=>({body,refs:refs.slice(0,6)})
  const match=size.find(r=>q.includes(r.title.toLowerCase())||q.includes(r.title.split(' ').at(-1).toLowerCase()))||size[0]
  if(card.doors?.length&&/\b(?:how far|angle|open|closed|door position|degrees)\b/.test(q)){
    return text(card.doors.map(d=>d.angle<.05?d.label+' is closed.':d.label+' is open by '+d.angle.toFixed(1)+' degrees.').join(' ')+' The plan shows its position when this view was measured.')
  }
  const sizeReply=main=>({body:main+(match?' '+component(match):' I have no independent published dimension for this view.'),
    refs:match?[...new Set([match.ref,...refs])].slice(0,6):refs.slice(0,6)})
  if(/\b(?:difference|differ|different|disagree|discrepancy|mismatch|larger|smaller|bigger|shorter|match|longer)\b/.test(q)&&/\b(?:measurements?|model|dimensions?|depth|width|height|sizes?|numbers?|drawing|mm|specifications?)\b/.test(q)){
    return sizeReply(title+'. '+notes+' The model size includes every visible projection in the selected pose. A published dimension can refer to just one component or omit projecting trim.')
  }
  if(/\b(?:left|right|centre|center|other|four|all)\b/.test(q)&&/\b(?:screen|monitor|display|panel|screens|monitors|displays|panels)\b/.test(q)){
    const drawing=card.mode==='drawing'
    return text((drawing?'The measured drawing is in the center. Rotate the 3D model on your left.':'The drawing is on your left. The center shows '+(card.mode==='assembly'?'the separated groups.':'the 3D model.'))+' The right display shows reference material. Use Swap views to exchange the center and left, or turn off All displays on the center screen to see the room around it.')
  }
  if(/\b(?:ruler|measure this|measure on|read this drawing|read the drawing|read a drawing|read this sheet|views mean|projection|projected|what does [wdh] mean)\b/.test(q)){
    return text('The front shows width and height, the top shows width and depth, and the side shows depth and height. In the drawing, press Q and click two points in one view. Hold Shift to line them up. The ruler omits distance toward or away from you. The angled picture fits a separate frame.')
  }
  if(/\b(?:width|height|length|dimensions?|size|depth of|how (?:big|large|tall|long|wide|thick|deep)|overall extent|measurements?)\b/.test(q)&&!/\b(?:light|signal|search|tube length|water path)\b/.test(q)){
    return sizeReply('The model in this view measures '+digits(mm.W)+' mm wide, '+digits(mm.D)+' mm deep and '+digits(mm.H)+' mm high. Those are the outside limits of the selected model.')
  }
  if(/\b(?:where is (?:it|this|that)|where in (?:the|this) (?:room|lab)|where do i find (?:it|that|this))\b/.test(q)){
    return text('Look for the mint marker on the operator desk plan. The windows are at the top and the entrance is at the bottom. The white dot shows where you stood when you opened '+title+'. Choose Find in room to return to '+guide[id].title+'.')
  }
  if(intent==='fidelity'||/\b(?:how (?:exact|accurate)|is this real|are these real|these (?:numbers|dimensions)|published sizes?|this model|real size|spec sheet|this accurate)\b/.test(q)){
    return sizeReply(title+'. '+notes+' The measurements at the top come from the virtual geometry. The figures do not certify every surface or a physical installation.')
  }
  if(/\b(?:what (?:is|am i) (?:this|that|looking at|seeing)|what does this (?:show|do)|what is it|what is the selected|tell me about this|explain this)\b/.test(q)||intent==='selected'||intent==='identification'){
    return text(title+'. '+notes)
  }
  return null
}
