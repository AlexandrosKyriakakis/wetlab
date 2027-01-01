import {bounds,fixed} from '../floor.js'

// SVG coordinates are millimetres. Positive world Z runs down the page.
// These are the plan coordinates of stations[id][1] in ui/tour.js order.
// Keep this view independent of the WebGL scene and its asset loaders.
const stops=[
  ['Lab overview',60,-1620],['Request display',-404,2067.5],['Tube rack',-489,-1864],
  ['Refrigerator',1480,3690],['Balance',-2460,360],['Robot arm',41,-463],
  ['Optical reader',-249,57],['Water display',-2470,-907],['Review desk',-2709,3805]
]
const mm=v=>v*1000
const mint='#67f4d0', ink='#091c26'
const names=['the windows','the upper right','right','the lower right','the entrance','the lower left','left','the upper left']
let sequence=0

/** Mount once. The returned function consumes the neutral panorama eye,
 * zero-based tour stop, walking state and optional world-space look target. */
export function tourMap(host) {
  const key='tour-plan-'+(++sequence)
  function add(parent,tag,attrs) {
    const node=host.ownerDocument.createElementNS('http://www.w3.org/2000/svg',tag)
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,v)
    parent?.append(node)
    return node
  }
  const svg=add(null,'svg',{role:'img',width:'100%',height:'100%',viewBox:'-3500 -4780 7000 9920',
    preserveAspectRatio:'xMidYMid meet',style:'display:block;background:'+ink,
    'font-family':'"Inter Variable",system-ui,sans-serif','letter-spacing':0,'stroke-linejoin':'round'})
  const path=(parent,d,attrs)=>add(parent,'path',{d,...attrs})
  const rect=(parent,x,y,width,height,attrs)=>add(parent,'rect',{x,y,width,height,...attrs})
  const circle=(parent,cx,cy,r,attrs)=>add(parent,'circle',{cx,cy,r,...attrs})
  const group=(parent,part,attrs)=>add(parent,'g',{'data-part':part,...attrs})
  const defs=add(svg,'defs',{})
  const glow=add(defs,'radialGradient',{id:key+'-glow',gradientUnits:'userSpaceOnUse',cx:0,cy:0,r:2290})
  add(glow,'stop',{offset:0,'stop-color':mint,'stop-opacity':.48})
  add(glow,'stop',{offset:1,'stop-color':mint,'stop-opacity':0})

  // Moneta Suite 6 (rooms-14). Same scaled leasing outline, window reveals
  // and internal wall faces as scene/room.js. The plan is not a survey.
  const [west,north,east,south]=bounds.map(mm)
  const [notchX,notchZ]=fixed[5].map(mm)
  const floor='M'+west+' -3844H-2535V'+north+'H'+east+'V'+notchZ+'H'+notchX+'V'+south+'H'+west+'Z'
  const outline='M3142 3073L2392 3094V4529L-3142 4542V-4542H2548V-4312H2821V-4095H3142Z'
  path(add(defs,'clipPath',{id:key+'-floor'}),floor)
  path(svg,outline,{fill:'#57727e',stroke:'#76929b','stroke-width':20})
  path(svg,floor,{fill:'#102d39','data-part':'floor'})
  const clip='url(#'+key+'-floor)'
  const grid=group(svg,'grid',{'clip-path':clip,stroke:'#24414e','stroke-width':14})
  for (let x=-2000;x<=2000;x+=1000) path(grid,'M'+x+' -4200V4300')
  for (let z=-4000;z<=4000;z+=1000) path(grid,'M-3000 '+z+'H3000')
  for (const [x,w] of [[-1226,1668],[875,1673]]) {
    rect(svg,x,-4542,w,451,{fill:'#234653'})
    rect(svg,x,-4430,w,65,{fill:'#a6e2f1'})
    rect(svg,x,-4225,w,32,{fill:'#61909d'})
  }

  // Use the walker's actual worktop, cabinet, desk and partition footprints.
  const cases=group(svg,'casework',{fill:'#305261',stroke:'#62818e','stroke-width':23})
  for (const i of [0,1,2,3,4,6,7,8,9,10,11]) {
    const [x,z,r,b]=fixed[i].map(mm)
    const wall=i>=8&&i<=10, cabinet=i===6||i===7
    rect(cases,x,z,r-x,b-z,{'data-footprint':i,rx:wall?0:34,
      fill:wall?'#57727e':cabinet?'#406473':'#305261'})
    if (cabinet) {
      rect(cases,x+48,z+48,r-x-96,b-z-96,{rx:28,fill:'#2b4a58'})
      path(cases,'M'+(x+90)+' '+(z+50)+'H'+(r-90),{stroke:'#9cb8bf','stroke-width':43})
    }
  }
  // The boxed return cuts into the northern worktop. Two glazed sections
  // flank the inner doorway, with its leaf shown in the default open pose.
  rect(svg,west,north,-2535-west,-3844-north,{fill:'#57727e'})
  path(svg,floor,{fill:'none',stroke:'#8ba4ad','stroke-width':28})
  path(svg,'M-2858 2223H-2219M-771 2223H-37',{stroke:'#9bd8e3','stroke-width':61})
  path(svg,'M-2045 4299H-927V4540H-2045Z',{fill:'#203e4a'})
  path(svg,'M-2045 4455H-927M-2045 2340V3430',{stroke:'#9ab9c5','stroke-width':52})
  path(svg,'M-2045 3430A1090 1090 0 0 0 -955 2340',{fill:'none',stroke:'#4c6b75','stroke-width':23})

  // Low-detail silhouettes at the modeled instrument and seating positions.
  const tools=group(svg,'equipment',{fill:'#183845',stroke:'#7596a2','stroke-width':24})
  const box=(cx,cz,w,d)=>rect(tools,cx-w/2,cz-d/2,w,d,{rx:35})
  for (const x of [-105,187]) box(x,-2439,200,1769) // split island shelf
  box(-489,-1864,139,256)
  box(500,-2530,139,256)
  box(-2370,-2945,139,256)
  box(-1460,-3592,256,139)
  circle(tools,-2400,1880,119)
  for (const [x,z] of [[-2525,1164],[-2403,1252],[-2660,1508],[-2658,1633],[-2650,-2745],
    [-2498,-2717],[-207,-3588],[-50,-3660],[82,-3586],[350,-3705],[473,-3627]]) {
    circle(tools,x,z,47,{stroke:'#617f8c','stroke-width':16})
  }
  box(-365,-215,413,346)
  box(-224,239,359,78)
  box(361,-203,270,258)
  circle(tools,41,-703,139)
  path(tools,'M41 -703L41 -459 225 -317',{fill:'none',stroke:'#94b1ba','stroke-width':92,'stroke-linecap':'round'})
  box(-2490,-870,500,450)
  box(-2460,360,360,220)
  box(2635,-1250,95,540)
  box(2485,-80,395,241)
  circle(tools,2485,-80,78)
  box(2466,1934.5,410,510)
  circle(tools,2466,1934.5,46,{fill:'#7698a4'})
  box(-404,2067.5,308,75)
  box(-2709,3805,87,525)
  for (const [x,z] of [[1620,-3628],[2442,-2116]]) {
    box(x,z,303,385)
    circle(tools,x,z,85)
  }
  for (const [x,z] of [[-1840,250],[1625,-2290],[-1980,3900]]) {
    circle(tools,x,z,192,{fill:'#284756'})
    circle(tools,x,z,122,{stroke:'#547986'})
  }

  const field=group(svg,'field',{'clip-path':clip})
  const cone=path(field,'',{fill:'url(#'+key+'-glow)'})
  const marker=group(svg,'stop')
  circle(marker,0,0,362,{fill:'#ffd18b','fill-opacity':.18,stroke:'#ffda96','stroke-width':21})
  circle(marker,0,0,274,{fill:'#ffd18b',stroke:ink,'stroke-width':32})
  const digit=add(marker,'text',{x:0,y:117,'text-anchor':'middle',fill:ink,'font-size':327,'font-weight':740})
  const visitor=group(svg,'viewer')
  const halo=circle(visitor,0,0,298,{fill:ink,'fill-opacity':.52,stroke:mint,'stroke-width':22})
  path(visitor,'M0 -278L202 202L0 121L-202 202Z',{fill:mint,stroke:ink,'stroke-width':50,'paint-order':'stroke'})
  const scale=group(svg,'scale',{fill:'#b1c8d0'})
  path(scale,'M-830 4805V4925M-830 4865H170M170 4805V4925',{stroke:'#a4c3ce','stroke-width':30})
  add(scale,'text',{x:345,y:4969,'font-size':305,'font-weight':540}).textContent='1 m'
  host.replaceChildren(svg)

  let lastStop,lastPoint,lastPose,lastFov,lastWalk,lastLabel,angle=0
  function update({eye,stop=0,walking=false,goal}={}) {
    const i=Number.isInteger(stop)&&stops[stop]?stop:0
    const [label,x,z]=stops[i]
    const valid=Number.isFinite(goal?.[0])&&Number.isFinite(goal?.[2])
    const point='translate('+(valid?mm(goal[0]):x)+' '+(valid?mm(goal[2]):z)+')'
    if (point!==lastPoint) marker.setAttribute('transform',lastPoint=point)
    if (i!==lastStop) {digit.textContent=String(i+1);lastStop=i}
    const [px,,pz,a,b,c,d,fov=36]=eye??[]
    const norm=a*a+b*b+c*c+d*d
    const visible=Number.isFinite(px)&&Number.isFinite(pz)&&Number.isFinite(norm)&&norm>0
    if (visible) {
      // Rotate the camera's local -Z by its quaternion, then flatten onto XZ.
      const dx=-2*(a*c+b*d),dz=2*(a*a+b*b)-norm
      if (Math.hypot(dx,dz)>1e-8*norm) angle=Math.atan2(dx,-dz)*180/Math.PI
      const pose='translate('+mm(px)+' '+mm(pz)+') rotate('+angle+')'
      if (!lastPose) {
        visitor.setAttribute('visibility','visible')
        cone.setAttribute('visibility','visible')
      }
      if (lastPose!==pose) {
        visitor.setAttribute('transform',pose)
        cone.setAttribute('transform',lastPose=pose)
      }
      if (lastFov!==fov) {
        const half=Math.atan(16/9*Math.tan((Number.isFinite(fov)&&fov>0&&fov<180?fov:36)*Math.PI/360))
        const w=2290*Math.sin(half),h=2290*Math.cos(half)
        cone.setAttribute('d','M0 0L'+(-w)+' '+(-h)+'A2290 2290 0 0 1 '+w+' '+(-h)+'Z')
        lastFov=fov
      }
    } else if (lastPose!==null) {
      visitor.setAttribute('visibility','hidden')
      cone.setAttribute('visibility','hidden')
      lastPose=null
    }
    if (walking!==lastWalk) {
      halo.setAttribute('stroke-opacity',walking ? .92 : .34)
      lastWalk=walking
    }
    const direction=names[(Math.round(angle/45)+8)%8]
    const text='Lab plan. Stop '+(i+1)+' of '+stops.length+', '+label+'.'+
      (visible?' You are '+(walking?'walking and ':'')+'facing '+direction+'.':'')
    if (lastLabel!==text) svg.setAttribute('aria-label',lastLabel=text)
  }
  update()
  return update
}
