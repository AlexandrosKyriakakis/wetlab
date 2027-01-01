// Camera preferences are local to this display host. They change the
// visitor, never the scene or the recorded viewpoints.
export const cameraDefaults=Object.freeze({eye:162,walk:155,turn:100})
export const cameraRanges={eye:[115,205,1],walk:[50,200,5],turn:[25,200,5]}
const setting='moneta.visitor.v1'
export function normalizeCamera(settings={}){
  const values={}
  for(const [k,[a,b,d]] of Object.entries(cameraRanges)){
    const n=settings?.[k]
    values[k]=Number.isFinite(n)?Math.min(b,Math.max(a,a+Math.round((n-a)/d)*d)):cameraDefaults[k]
  }
  return values
}
export function cameraSettings(){
  try{return normalizeCamera(JSON.parse(localStorage.getItem(setting)))}
  catch{return {...cameraDefaults}}
}
export function saveCamera(values){
  const n=normalizeCamera(values)
  try{localStorage.setItem(setting,JSON.stringify(n))}catch{}
  return n
}
export const cameraValue=(k,v)=>k==='eye'?v+' cm':k==='turn'?v+'%':(v/100).toFixed(2)+' m/s'
export function visitorPanel(values){
  const field=(k,name)=>{
    const [min,max,step]=cameraRanges[k]
    return `<label><span>${name} <output data-value="${k}">${cameraValue(k,values[k])}</output></span>
       <input aria-label="${name}" type="range" min="${min}" max="${max}" step="${step}" value="${values[k]}" data-camera="${k}"></label>`
  }
  return `<div class="walkPrefs">
    ${field('eye','Standing eye height')}
    ${field('walk','Walking speed')}
    ${field('turn','Mouse sensitivity')}
    <div><small>For walking in the room</small><button type="button" class="linkBtn" data-do="reset-camera">Reset</button></div>
  </div>`
}
