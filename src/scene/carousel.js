// A static exterior study of Eppendorf's Pipette Carousel 2. See carousel-01
// through carousel-08. The 242 mm blue shell supplies scale. The stand profile
// and bracket proportions are estimates from two studio views.
// Coordinates below are in millimetres. Convert once when writing the vertices.
import * as T from 'three'
import {group, shadow} from './kit.js'

const TAU=2*Math.PI, mm=.001
const milk=0xf2f5f7, snow=0xfafcfe, pearl=0xecf0f3, nickel=0xc4c7cc
const glaze=0xebe7e3, navy=0x124b8b, steel=0x87919b
const row={
  foot:[20,24,830,149], body:[20,205,970,77], seal:[20,323,123,123],
  window:[169,315,70,182], mount:[262,314,119,189], side:[417,327,145,78]
}

// All prints share one local atlas. The two inset panels are smoked lenses,
// without any numerical setting. The tiny black pictograms on the bracket
// are the contrasting silhouettes visible in carousel-03.
function ink() {
  const c=document.createElement('canvas')
  c.width=1024
  c.height=512
  const p=c.getContext('2d')
  p.fillStyle='#fff'
  p.fillRect(0,0,c.width,c.height)
  function print(s,x,y,w,font,color='#004493') {
    p.save()
    p.font=font
    p.textAlign='left'
    p.textBaseline='middle'
    p.fillStyle=color
    p.translate(x,y)
    p.scale(w/p.measureText(s).width,1)
    if(s==='eppendorf'){
      p.strokeStyle=color
      p.lineWidth=font.includes('144px')?8:1.55
      p.strokeText(s,0,0)
    }
    p.fillText(s,0,0)
    p.restore()
  }
  print('eppendorf',28,93,812,'900 144px Arial')
  print('eppendorf',27,239,493,'bold 72px Arial')
  print('Research plus',556,242,418,'italic bold 52px Arial')
  p.fillStyle='#717d89'
  p.fillRect(...row.seal)
  print('A D J',34,386,94,'bold 33px Arial','#c1cbd2')
  for(const key of ['window','side']) {
    const [x,y,w,h]=row[key]
    const g=p.createLinearGradient(x,y,x+w,y)
    for(const [u,col] of [[0,'#616d76'],[.05,'#0e1114'],[.16,'#080d16'],
        [.23,'#8392a5'],[.27,'#252b33'],[.4,'#0f1822'],[.67,'#26313e'],
        [.77,'#13181d'],[.87,'#4e5560'],[.9,'#171a20'],[1,'#737c80']])
      g.addColorStop(u,col)
    p.fillStyle=g
    p.fillRect(x,y,w,h)
    if(key==='window') {
      p.fillStyle='#a1aeb7'
      p.fillRect(x+w*.29,y+h*.55,w*.43,h*.02)
      p.fillStyle='rgba(155,191,218,.25)'
      for(const v of [.05,.25,.5,.75,.95])p.fillRect(x+w*.29,y+v*h,w*.4,h*.009)
    }
  }
  p.save()
  p.translate(321.5,408)
  for(const model of ['Research plus','Reference 2']) {
    const dark='#5c6873'
    p.lineWidth=1.5
    p.strokeStyle=dark
    function outline(points,fill){
      p.beginPath()
      for(const [x,y] of points)p.lineTo(x,y)
      p.closePath()
      p.fillStyle=fill
      p.fill()
      p.stroke()
    }
    if(model==='Research plus'){
      outline([[-15,45],[-15,27],[-14,20],[8,19],[15,27],[15,49]],'#d0d5da')
      outline([[-10,19],[-10,5],[-11,3],[-10,2],[8,3],[8,19]],'#d0d5da')
      outline([[-38,26],[-27,22],[-13,21],[14,27],[23,31],[24,41],[15,37],[-13,30],[-27,29],[-38,33]],dark)
      p.lineWidth=1.1
      for(let y=31;y<49;y+=3){
        p.beginPath();p.moveTo(-12,y);p.lineTo(3,y+4);p.stroke()
      }
      print('Research plus',-48,57,96,'bold 12px Arial',dark)
      print('Research',-48,70,62,'12px Arial',dark)
      print('Reference',-48,84,66,'12px Arial',dark)
    }else{
      outline([[-11,2],[-11,18],[8,18],[8,2]],'#d3d9df')
      for(let x=-8;x<8;x+=4){
        p.beginPath();p.moveTo(x,4);p.lineTo(x,19);p.stroke()
      }
      outline([[-23,13],[-5,18],[15,16],[22,12],[23,22],[7,26],[-15,22],[-24,20]],'#8f989e')
      outline([[-15,22],[6,26],[25,23],[24,49],[-12,51],[-10,31],[-15,29]],'#b9c3cf')
      print(model,-38,65,84,'bold 13px Arial',dark)
    }
    p.rotate(Math.PI)
  }
  p.restore()
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace
  t.anisotropy=8
  return t
}

// Each landmark gets one vertex-coloured mesh, including its printed details.
// A continuous ring shares the closing edge so that there is no seam in the
// specular reflection. Flat-sided supports keep their own face normals.
function surface() {
  const pos=[],rgb=[],uv=[],idx=[],color=new T.Color()
  function vertex(x,y,z,tex,u,v,shade=1) {
    pos.push(x*mm,y*mm,z*mm)
    rgb.push(color.r*shade,color.g*shade,color.b*shade)
    if(tex)uv.push((tex[0]+u*tex[2])/1024,1-(tex[1]+(1-v)*tex[3])/512)
    else uv.push(.848,.154)
  }
  function sheet(tint,n,m,point,loop=false,tex=null,reverse=false) {
    const base=pos.length/3, stride=n+(loop?0:1)
    color.set(tint)
    for(let j=0;j<=m;j++)for(let i=0;i<stride;i++) {
      const u=i/n,v=j/m
      const [x,y,z,shade]=point(u,v,i,j)
      vertex(x,y,z,tex,u,v,shade)
      if(!j||i===n)continue
      const a=base+(j-1)*stride+i,b=base+(j-1)*stride+(i+1)%stride
      if(reverse)idx.push(a,b+stride,b,a,a+stride,b+stride)
      else idx.push(a,b,b+stride,a,b+stride,a+stride)
    }
  }
  function turned(tint,profile,n=32,origin=0,flutes=null) {
    sheet(tint,n,profile.length-1,(u,v,i,j)=>{
      const [y,rad,z=origin,shade,ring=tint]=profile[j]
      if(!i)color.set(ring)
      const a=u*TAU,r=rad+(flutes?flutes(i,j):0)
      return [r*Math.sin(a),y,z+r*Math.cos(a),shade]
    },true)
  }
  function part(tint,points,depth,map) {
    const poly=new T.Shape(points.map(([x,z])=>new T.Vector2(x,z)))
    const geom=new T.ExtrudeGeometry(poly,{depth,bevelSegments:1,bevelSize:.32,bevelThickness:.36,steps:1})
    const start=pos.length/3,attr=geom.attributes.position
    color.set(tint)
    for(let i=0;i<attr.count;i++) {
      const [x,y,z,shade]=map(attr.getX(i),attr.getY(i),attr.getZ(i))
      vertex(x,y,z,null,0,0,shade)
      idx.push(start+i)
    }
    geom.dispose()
  }
  function finish() {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    // At a pole the last ring has zero radius. Keep one triangle per
    // segment there and omit the collapsed half before export.
    const xyz=g.attributes.position.array
    const same=(a,b)=>xyz[3*a]===xyz[3*b]&&xyz[3*a+1]===xyz[3*b+1]&&xyz[3*a+2]===xyz[3*b+2]
    let write=0
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i],b=idx[i+1],c=idx[i+2]
      if(same(a,b)||same(b,c)||same(c,a))continue
      idx[write++]=a
      idx[write++]=b
      idx[write++]=c
    }
    idx.length=write
    g.setIndex(idx)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
  return {sheet,turned,part,finish}
}

function foot() {
  const s=surface()
  s.turned(steel,[[0,0],[0,92],[.7,92],[.7,0]],64)
  s.turned(glaze,[[.5,0,0,.7],[.5,93.3,0,.72],[.62,94.1,0,.78],[1.2,94.6,0,.91],[2,94.8],
    [6.2,94.7],[7.4,94.45],[8.25,93.7],[8.74,92.6],[9,91],[10,56],
    [10.6,42],[11.7,37.4],[13.45,33.6],[15.9,30.5],[18.9,28.3],
    [22.1,26.8],[26.5,25.7],[31.4,25.2],[33.65,25.1]],72)
  // Both loaded views put the centre of the print about 58 mm from the axis.
  s.sheet(glaze,12,3,(u,v)=>{
    const x=(u-.5)*43.7,z=58+(.5-v)*11.8,angle=.154
    const radius=Math.hypot(x,z)
    const y=10.12+(56-radius)*(radius>56?1/35:.6/14)
    return [x*Math.cos(angle)+z*Math.sin(angle),y,z*Math.cos(angle)-x*Math.sin(angle)]
  },false,row.foot)
  return s.finish()
}

function post() {
  const s=surface()
  s.turned(glaze,[[33.65,25.1],[40.9,24.98],[41.45,24.8],[41.62,24.58,0,.82]],72)
  s.turned(pearl,[[41.55,0],[41.55,24.58,0,.81],[41.78,24.87],[43,24.87],[112,23.4],[181,21.57,0,.94],
    [202.3,21.2,0,.59],[203,21.2],[204,20.8],[204,0]],48)
  s.turned(0xb4bdc6,[[201.5,0],[201.5,23.6],[203,24.3],[314.9,24.3],[315,0]],6)
  s.turned(milk,[[313.7,0],[313.7,28.4],[314.05,29.3],[314.5,29.75],[317.8,29.75],
    [318.3,29.3],[318.45,20.5],[318.7,19.7],[319.6,19.3,0,.95],[354,18.33,0,.93],[360.8,18,0,.83],
    [361.5,17.8],[361.5,0]],48)
  return s.finish()
}

function crown() {
  const s=surface()
  s.turned(navy,[[361.45,0],[361.45,17.85],[363.5,18],[365.7,18.6],[367.9,19.65],
    [369.6,21.3],[371.3,24.2],[372.75,29.6],[373.7,32.4],[374.85,34.05],
    [376.2,34.86],[377.7,35],[378.4,34.9],[378.72,34.55]],56)
  s.turned(0x0b2548,[[378.7,34.58],[379.22,34.58]],56)
  s.turned(navy,[[379.2,34.55],[379.48,34.94],[380.5,35],[381.86,34.84],[383.4,34.12],
    [384.6,33.08],[385.3,31.65,0,1.08],[385.65,29,0,1.19],[386,0,0,1.24]],56)
  return s.finish()
}

const signedPow=(x,exponent)=>Math.sign(x)*Math.abs(x)**exponent

function holder() {
  const s=surface()
  const panel=[[204.25,10.8],[204.65,11.65],[205.35,11.8],[310,11.8],[311.1,11.55],[311.35,11]]
  s.sheet(milk,12,panel.length-1,(u,v,i,j)=>{
    const a=TAU*u,[y,w]=panel[j]
    return [w*signedPow(Math.sin(a),.25),y,22.58+1.48*signedPow(Math.cos(a),.25),(j===3||j===2) ? .79 : .65]
  },true)
  s.sheet(milk,1,1,(u,v)=>[(u-.5)*20,228+58*v,24.18,.79],false,row.mount)
  // Look through the back of the clevis in carousel-03. Two small flanges
  // with a central web meet the taller section at the start of the fork.
  const pad=[[-11,23.1],[-10.6,41.8],[-11,46.6],[11,46.6],[10.6,41.8],[11,23.1]]
  const top=z=>227-.154*(z-23.4)
  const bottom=z=>204.5+.167*Math.max(0,z-44.5)
  s.part(milk,pad,2.1,(x,z,d)=>[x,top(z)-.35-d,z,.94-.15*d])
  s.part(milk,pad,1.8,(x,z,d)=>[x,bottom(z)+.34+d,z,.85-.09*d])
  s.part(pearl,[[23,205.25],[46,205.25],[46,222.25],[23,225.65]],2.2,(z,y,d)=>[1.1-d,y,z,.72])
  s.part(pearl,[[44.25,205.25],[45.25,210],[46.25,217.25],[46,221.25],[45.4,222.65],[47.5,222.65],[47.5,205.25]],21,
    (z,y,d)=>[10.5-d,y,z,.79])
  // Sweep one rounded cross section down each arm. The outer rail follows
  // the shoulder into a blunt nose. The inner rail describes the circular
  // opening and its recessed lip. Both halves share the seam below the post.
  const rail=[
    [0,45,0],[7.95,45,16],[10.92,45.43,29],[11.3,47.8,36],[12.35,50,43],
    [14.88,53.35,50],[16.27,56.9,57],[17.22,61.1,65],[17.45,66.8,77],[17.26,72.8,90],
    [16.73,76.4,90,3.8],[16.27,78.6,90,5.9],[16.05,79.18,90,6.45],[15.68,79.55,90,6.73],
    [15.49,79.64,90,6.82,1]
  ]
  const mirrored=rail.slice(1).reverse().map(([x,z,a,d,end])=>[-x,z,-a,d,end])
  const sections=[...mirrored,...rail].map(([x,z,angle,d=0,close])=>{
    const theta=angle*Math.PI/180
    const point=(px,pz,h,shade=1)=>{
      if(close){px=x;pz=z}
      return [px,h>=0?top(pz)-h:bottom(pz)-h,pz,shade]
    }
    const inner=(r,h,shade)=>point(r*Math.sin(theta),73+d-r*Math.cos(theta),h,shade)
    const outer=(f,h,shade)=>point(x+f*(14.7*Math.sin(theta)-x),z+f*(73+d-14.7*Math.cos(theta)-z),h,shade)
    return [
      inner(13.45,1.78),inner(13.47,1.45),inner(14.55,.18),inner(14.9,0),
      outer(.48,0),outer(.085,0),outer(.015,.15),outer(0,.52),
      outer(0,-.64,.93),outer(.015,-.24,.91),outer(.08,-.03,.86),
      outer(.5,-.03,.79),inner(14.24,-.05,.82),inner(14.12,-.36,.74),inner(13.45,2.8,.65)
    ]
  })
  s.sheet(milk,sections[0].length,sections.length-1,(u,v,i,j)=>sections[j][i],true,null,true)
  return s.finish()
}

// Keep the upper cradle as its own landmark. Its actual bounds centre the
// inspection marker on the short white bridge just below the grey overhang.
function cradle() {
  const s=surface()
  // The short upper saddle in carousel-03/04 has an open back. Its side
  // walls run past the curved bridge, leaving a gap between the ends.
  const rail=[[23.2,296.5,312.85],[32,296.5,312.8],[34,297.35,312.76],[37.5,301.9,312.72],
    [42,304.7,312.65],[47,305.6,312.4],[55,305.2,312.06],[62,304.05,311.3],
    [69,302.65,310.3],[73,302.25,309.5],[75.5,302.35,308.7],[76.6,302.55,307.95],
    [77.1,302.75,307.13],[77.4,303.1,306.25]]
  for(const side of [-1,1])s.sheet(milk,8,rail.length-1,(u,v,i,j)=>{
    const [z,lo,hi]=rail[j],a=TAU*u,t=Math.max(0,Math.min(1,(z-27)/40))
    const x=11.2+t*t*(3-2*t)*3.2
    return [side*x+(j===rail.length-1?0:1.04)*signedPow(Math.sin(a),.28),
      (hi+lo)/2+(hi-lo)*.5*signedPow(Math.cos(a),.18),z,.88+.12*Math.cos(a)]
  },true,null,true)
  const ridge=[[35,302.4,302.4],[36.4,301.9,304.6],[39,302.8,306.3],[43.5,303.3,308.6],
    [47,303.15,309.6],[50.5,302.8,309.1],[54.1,302.35,307.5],[58,302.1,304.9],[59.6,303.7,303.7]]
  s.sheet(milk,12,ridge.length-1,(u,v,i,j)=>{
    const a=u*TAU,[z,lo,hi]=ridge[j]
    const x=(11.45+(z-35)*.093)*signedPow(Math.sin(a),.3)
    return [x,(hi+lo)/2+(hi-lo)*.5*signedPow(Math.cos(a),.55)+2.1*(x/14)**4,
      z-1.6*(1-(x/14)**2),.9+.1*Math.cos(a)-.19*(x/14)**4]
  },true)
  return s.finish()
}

// The silhouette bends across the top. Successive sections keep the grey
// overhang rounded at the nose and open below the arch at the back.
function hood(s) {
  const arc=[
    [35.9,0,312.1,312.6],[36.35,2.7,310.3,314.7],[37.55,4.87,308.95,317.25],
    [39.45,6.82,308.15,319.43],[42.2,9.52,307.9,321.22],[45.5,10.86,308.75,322.1],
    [49,11.03,310.04,322.2],[53.5,11.2,310.45,322.15],[58,11.38,310.03,321.76],
    [63,11.7,309.4,320.6],[70,11.95,308,320],[75,12.05,305,320],
    [80,12.15,302.75,320],[85.5,11.8,301.12,319.9],[89,10.92,300.6,319.81],
    [92.4,9.35,300.52,319.72],[95,7.56,300.68,319.61],[96.7,5.61,300.91,319.48],
    [97.73,3.65,301.14,319.34],[98.21,1.82,301.33,319.2],[98.34,.42,301.39,319.1],[98.35,0,301.4,319.1]
  ]
  s.sheet(nickel,28,arc.length-1,(u,v,i,j)=>{
    const a=u*TAU,[z,w,lo,hi]=arc[j]
    const front=Math.max(0,Math.min(1,(z-53)/22))
    const x=w*signedPow(Math.sin(a),.84-.58*front)
    const h=signedPow(Math.cos(a),.96-.69*front)
    const lift=front*Math.max(0,-h)*(x/12)**2
    return [x,(lo+hi)/2+(hi-lo)*.5*h+2.6*lift,z-.29*front*Math.max(0,h),.96+.04*h]
  },true,null,true)
}

function shell(tint,variant) {
  const s=surface()
  const spine=y=>79.65+.027*(264-y)
  const width=y=>10.63+.000185*(y-259)**2
  // A soft lower rim and the slight undercut below the grey head throw
  // a narrow shadow. Keep that small-scale ambient shading on the surface.
  const darken=y=>1-.06*Math.max(0,(y-288)/26)-.12*Math.max(0,(214-y)/12)
    -.49*Math.min(1,Math.max(0,(y-298)/3))
  // Curved front skin, shallow side reveal and the two flat printing faces.
  function face(u,y,lift=0) {
    const a=(u-.5)*Math.PI
    return [(width(y)+lift)*Math.sin(a),y,spine(y)+(14.4+lift)*Math.cos(a),darken(y)*(.92+.08*Math.cos(a))]
  }
  const front=[[snow,[204.5,206,230,256,269.8]],[tint,[269.8,275]],[snow,[275,285,294,298,299.45,301,309,314]]]
  const shellLevels=[204.5]
  for(const [col,levels] of front) {
    s.sheet(col,18,levels.length-1,(u,v,i,j)=>face(u,levels[j]))
    shellLevels.push(...levels.slice(1))
  }
  for(const sign of [-1,1]) {
    s.sheet(0xa6afb8,1,shellLevels.length-1,(u,v,i,j)=>{
      const y=shellLevels[j]
      return [sign*width(y),y,spine(y)-1.9+u*1.9]
    },false,null,sign===1)
    s.sheet(milk,1,shellLevels.length-1,(u,v,i,j)=>{
      const y=shellLevels[j]
      return [sign*width(y),y,spine(y)-9.8+u*7.9,.97*darken(y)]
    },false,null,sign===1)
    s.sheet(milk,9,1,(u,v)=>{
      const y=247.4+56.9*(sign===1?1-u:u)
      return [sign*(width(y)+.18),y,spine(y)-5.38-(v-.5)*6.7,.97*darken(y)]
    },false,row.body,sign<0)
    s.sheet(pearl,4,3,(u,v)=>{
      const y=241.8+(v-.5)*(5.5-.84*(2*u-1)**4)
      return [sign*(width(y)+.15),y,spine(y)-5.38-sign*(u-.5)*(6.2-.84*(2*v-1)**4)]
    },false,row.side,sign<0)
  }
  s.sheet(milk,16,shellLevels.length-1,(u,v,i,j)=>{
    const y=shellLevels[j]
    return [width(y)*Math.cos(Math.PI*u),y,spine(y)-9.8-9.95*Math.sin(Math.PI*u),.85*darken(y)]
  })
  for(const y of [204.5,311.6]) {
    s.sheet(milk,20,1,(u,v)=>{
      const a=Math.PI*(u-.5)
      return [width(y)*Math.sin(a),y,spine(y)+(v?14.4*Math.cos(a):-9.8-9.95*Math.cos(a))]
    },false,null,y>230)
  }
  s.sheet(snow,10,2,(u,v)=>face(.5+.245*(u-.5),276.05+19.2*v,.102),false,row.window)
  s.sheet(0xd0d8dd,12,3,(u,v)=>{
    const rim=Math.sqrt(1-(2*u-1)**2)
    return face(.5+(.31+.094*(1-v))*(u-.5),205+v*(37+1.8*rim),.19)
  })
  // The small badge is printed on an inset.
  s.sheet(steel,24,1,(u,v)=>{
    const a=u*TAU
    return [3.95*v*Math.cos(a),250+3.95*v*Math.sin(a),spine(250)+14.51]
  },true,null,true)
  s.sheet(0xffffff,8,8,(u,v)=>{
    const x=(2*u-1),y=2*v-1
    return [3.75*x*Math.sqrt(1-y*y/2),250+3.75*y*Math.sqrt(1-x*x/2),spine(250)+14.66]
  },false,row.seal)
  hood(s)
  const blue=variant===0
  const top=blue?surface():s
  top.turned(steel,[[319.4,10.25],[320.7,10.3],[320.97,10.0],[320.97,0]],24,70.7)
  const ribs=[0,0,0,.06,.47,.59,.41,.04,0]
  top.turned(snow,[[320.9,0],[320.9,10.15,70.7,.82],[321.18,10.24,70.7,.95],[324.1,9.97],
    [328.7,9.36],[330.14,9.19],[331.1,8.83],[331.58,8.25],[331.58,0]],64,70.7,
    (i,j)=>ribs[j]*Math.cos(i*Math.PI/2))
  top.turned(snow,[[331.5,6.69],[331.8,6.75,70.7,.85],[344.2,6.77]],28,70.7)
  // The rolled rim is paler than the coloured wall in carousel-08. Keep
  // the change in tint on the same continuous surface as the darker lip.
  const rim=new T.Color(tint).lerp(new T.Color(snow),.24)
  const dome=rim.clone().lerp(new T.Color(snow),.31)
  top.turned(tint,[[344.2,6.77],[344.37,6.78],[349.08,6.79,70.7,.8],[349.88,7.58,70.7,.91],
    [350.46,7.92],[350.98,7.79,70.7,1,rim],[351.47,7.25,70.7,.7],[351.73,6.66,70.7,1,dome],
    [352.29,3.8,70.7,1,dome],[352.5,0,70.7,1,rim]],28,70.7)
  const neck=blue?186.1:188.35
  if(variant!==3)s.turned(milk,[[neck,0],[neck,8.4],[neck+.8,9.84],[neck+1.6,10.4],
    [neck+2.1,10.55],[195,10.55,77.7,.96],[204.85,10.55,77.7,.84],[205,0]],28,77.7)
  if(blue) {
    s.turned(pearl,[[110.5,0,80.1],[110.5,2.85,80.1],[111,3.01,80.1],[123.6,3.09,80],
      [123.8,4.25,80],[124.1,4.44,80],[171.2,5.7,78.6],[171.5,7.7,78.6],
      [172.2,7.95,78.6],[186.4,8.1,77.7]],28)
  } else if(variant===3) {
    // The rear violet silhouette is visible beside the post in carousel-08.
    s.turned(pearl,[[131,0],[131,4.7],[131.7,5.5],[149.4,5.57],[150.6,7.3],
      [153.9,11.67],[155.4,12.25],[204.5,12.55,77.7,.74],[204.55,0]],28,80.1)
  } else {
    // Exterior silhouettes in carousel-01, from the end to the shoulder.
    const [end,join,tip,barrel]={
      1:[103.6,119,1.61,3.28],2:[108.6,119,1.02,3.04],
      4:[120.5,137.3,.28,3.1],5:[113.5,121,2.46,3.98]
    }[variant]
    s.turned(variant===4||variant===2?steel:pearl,
      [[end,0],[end,.8*tip],[end+.45,tip],[join,variant===4?1.34:tip+.24]],20,80.1)
    s.turned(pearl,[[join-.1,tip,80.1],[join,barrel,80.1],[join+1,barrel+.12,80.1],
      [179,barrel+1.16,77.9],[neck+.3,barrel+2.55,77.7]],22)
  }
  return {body:s.finish(),cap:blue?top.finish():null}
}

export function build(ctx) {
  // Study starts at a horizontal viewing angle of atan(0.52). Present the
  // same face as carousel-01 in both the room and the photo comparison.
  const view=Math.atan(.52)
  const root=group(ctx.scene,'Eppendorf Research plus · Pipette Carousel 2',-2.40,.9,1.88,Math.PI/2+.198-view)
  ctx.exhibit('carousel',root)
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.27,metalness:.045,map:ink(),side:T.DoubleSide})
  function mesh(name,geometry,angle=view) {
    const m=new T.Mesh(geometry,material)
    m.name=name
    m.castShadow=m.receiveShadow=true
    m.rotation.y=angle
    root.add(m)
    return m
  }
  mesh('Flared foot',foot())
  mesh('Centre column',post())
  mesh('Carousel crown',crown())
  const first=view+.336,bracket=cradle()
  mesh('Pipette Holder 2 · cradle',bracket,first+TAU*5/6)
  function repeated(name,geometry,count) {
    const copies=new T.InstancedMesh(geometry,material,count)
    copies.name=name
    copies.castShadow=copies.receiveShadow=true
    for(let i=0;i<count;i++)copies.setMatrixAt(i,new T.Matrix4().makeRotationY(first+TAU*i/6))
    root.add(copies)
  }
  repeated('Five matching cradles',bracket,5)
  repeated('Six lower supports',holder(),6)
  const colors=[navy,0xffcb00,0x8999a7,0xa44a92,0x131723,0xffa713]
  const names=['blue','yellow','grey','purple','black','amber']
  for(let i=0;i<6;i++) {
    const angle=first+TAU*i/6
    const {body,cap}=shell(colors[i],i)
    mesh('Research plus · '+names[i]+' shell',cap||body,angle)
    if(cap)mesh('Blue shell · lower body',body,angle)
  }
  shadow(root,0,0,0,.268,.268,.46)
}
