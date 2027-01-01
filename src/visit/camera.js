import {stations} from '../world.js'
import {visitRoute} from './visit-route.js'
import {stops,programme} from './program.js'

const tablet=[[-.537,1.57,1.269],[-.404,1.464,2.0675],29,[.09,-.047,.06]]
const office=[[-1.636,1.25,3.69],[-2.709,1.03,3.805],32,[-.04,-.045,.10]]
const desktop=[[1.526,1.337,-1.275],[2.635,1.177,-1.25],31,[-.045,-.031,.11]]
const glass=[[-.329,1.63,.737],[-.299,.991,.207],38,[.09,.075,-.028]]
const colour=[[-1.952,1.274,-1.046],[-2.374,1.033,-1.133],36,[-.02,-.007,-.065]]
const colourSweep=[[-1.928,1.272,-1.151],[-2.38,1.029,-1.136],34,[.022,-.018,.073]]
const scaleA=[[-1.79,1.31,.465],[-2.43,.968,.36],30]
const scaleB=[[-1.789,1.312,.396],[-2.43,.968,.36],30]
const stock=[[-1.115,1.524,.949],[.17,1.17,-1.07],54,[-.275,.06,.18]]
// The walk uses the collision geometry. After the desk, cut between point
// of view shots of the exhibits. Each cut has its own physical camera pose.
const shots={
  'intro-optics':stock,
  'intro-water':stations.water,
  'intro-density':stations.balance,
  'intro-archive':stations.partition,
  'intro-study':tablet,
  optics:[tablet,[[.641,1.61,1.087],[.041,1.25,-.483],52,[-.21,.13,-.06]],
    [[-.069,1.68,1.087],[-.034,1.235,-.393],49,[-.25,.07,-.01]],
    glass,[[.361,1.72,1.037],[.041,1.227,-.483],48,[.27,-.11,.03]],office],
  water:[tablet,stations.water,colour,colourSweep,colour,colourSweep],
  density:[tablet,stations.cylinder,scaleA,scaleB,office,stations.desk],
  archive:[tablet,office,stations.desk,desktop,stations.screen,office]
}
function pose(c,[p,q,f,v],progress,portrait){
  const k=progress*progress*(3-2*progress)
  c.position.set(...p)
  if(v)c.position.set(...p.map((x,j)=>x+k*v[j]))
  c.lookAt(...q)
  c.fov=portrait?Math.min(85,360/Math.PI*Math.atan(Math.tan(f*Math.PI/360)*Math.min(1.9,1.38/c.aspect))):f
  c.updateProjectionMatrix()
  c.updateMatrixWorld()
}
export function pointAt(row,t=0){
  if(row.stop)return row.stop
  if(row.topic)return {optics:'island',water:'water',density:'balance',archive:'partition',study:'terminal'}[row.topic]
  return ({
    optics:['terminal',t>=6.1?'filter':'arm','arm','reader','arm','desk'],
    water:['terminal','water','spectrum','spectrum','spectrum','spectrum'],
    density:['terminal','cylinder','balance','balance','desk','desk'],
    archive:['terminal','desk','desk','screen','screen','desk']
  })[row.mode][row.step]
}
export function visitCamera(w){
  const c=w.inputCamera||w.camera,original=c.clone()
  const portrait=()=>!w.inputCamera&&c.aspect<1.18
  let route
  try{
    route=visitRoute(w)
    if(route.some((r,i)=>r.id!==stops[i]||r.seconds!==programme[i].move))route=null
  }catch{route=null}
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches
  return {
    get smooth(){return !!route&&!calm},
    paint(row,elapsed){
      const t=elapsed-row.at
      if(row.stop&&route){
        const leg=route[row.index]
        leg.sample(calm?leg.seconds:t,c)
        if(portrait()){
          c.fov=Math.min(85,360/Math.PI*Math.atan(Math.tan(c.fov*Math.PI/360)*Math.min(1.9,1.38/c.aspect)))
          c.updateProjectionMatrix()
        }
        return !calm&&t<leg.seconds+.1
      }
      let shot=row.stop?stations[row.stop]:row.topic?shots[row.clip]:shots[row.mode][row.step]
      if(row.clip==='optics-1'&&t>=6.1)shot=[[.521,1.25,.197],[.361,1.14,-.203],37,[.04,.06,.03]]
      const close=row.clip==='optics-1'&&t>=6.1?6.1:0
      pose(c,shot,calm?0:(t-close)/(row.end-row.at-close),portrait())
      return !calm&&!!shot[3]
    },
    restore(){
      c.position.copy(original.position)
      c.quaternion.copy(original.quaternion)
      c.fov=original.fov
      c.updateProjectionMatrix()
      c.updateMatrixWorld()
    }
  }
}
