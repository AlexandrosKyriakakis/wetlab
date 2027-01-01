// Fixed views of the existing virtual playback. Y-up world metres.
// name, camera position, lookAt target, vertical FOV in degrees at 16:9.
export const views=[
 ['Island overhead',[-.08,2.758,-1.48],[.041,.95,-1.48],76],
 ['Arm wide',[.164,1.291,.931],[.042,1.32,-.33],40.8],
 ['Pickup',[.198,1.233,.135],[.361,1.149,-.203],38.5],
 ['In the reader',[-.034,1.276,.076],[-.278,1.096,-.203],25.6],
 ['Optical readout',[-.224,1.283,.731],[-.224,1.002,.248],26],
 ['Request terminal',[-.456,1.518,1.501],[-.404,1.5,2.0675],26],
 ['Review desk',[-1.796,1.147,3.69],[-2.733,1.022,3.795],25.6],
 ['Room profile',[-1.70,1.45,.968],[.299,1.273,-.764],49],
 ['Balance',[-1.863,1.291,.461],[-2.437,1.028,.36],33],
 ['Water display',[-1.922,1.226,-1.135],[-2.382,1.022,-1.135],28],
 ['Archive monitor',[1.681,1.207,-1.25],[2.599,1.196,-1.25],22.2]
]

// Cut on changes of subject in the visual replay, never on a hardware input.
// An explicit selection stays where the visitor left it, even between runs.
export function automatic(s){
  if(!s||s.status==='idle')return 7
  if(s.step===0)return 5
  if(s.step===5)return 6
  if(s.mode==='water')return 9
  if(s.mode==='density')return s.step<4?8:6
  if(s.mode==='archive')return s.step===3||s.step===4?10:6
  const t=s.elapsed
  if(t<9.5)return 1
  if(t<13.3)return 2
  if(t<17.5)return 1
  if(t<21.5)return 0
  if(t<23.6)return 1
  if(t<27)return 3
  if(t<36)return 4
  if(t<40)return 1
  if(t<43)return 0
  return 2
}
