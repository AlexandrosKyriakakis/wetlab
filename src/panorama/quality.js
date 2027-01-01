// All panels share the center's decision. A short change of pose should
// not reallocate four drawing buffers, nor should a UI-only redraw.
export const sizes=['smooth','balanced','native','auto']
export function displayRatio(mode,role,width,atRest){
  const size=mode==='auto'?(atRest?'native':'balanced'):mode
  const pixels=({smooth:1920,balanced:2560,native:3840})[size]||2560
  if(role==='below')return size==='native'?Math.min(2,3456/width):1
  // The Dells have a 5120-pixel backing store and 3840 physical pixels.
  // Leave small in-browser previews at their CSS width.
  return Math.min(1.5,pixels/width,width<1500?1:2)
}
export function steadyView(){
  let atRest=true,first=-Infinity,last=-Infinity
  return (time,moving)=>{
    if(moving){
      if(time-last>=160)first=time
      last=time
      if(time-first>=48)atRest=false
    }else if(time-last>=400){
      first=last=-Infinity
      atRest=true
    }
    return atRest
  }
}
