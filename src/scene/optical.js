/*
 * Visible-light reading station. Source dimensions cover the NIST holder,
 * GENESYS G5 body and screen, and ASUS MB16AHT body and display. The outer
 * sleeve, support inside the reader and reference stand are exhibit props.
 * This module just illustrates the archived values supplied by the timeline.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { group, mat, box, cyl, rod, text, shadow } from './kit.js';
import { addStationery } from './office.js';
import records from '../../references/optics/measurements.json' with { type: 'json' };

const PI = Math.PI;
const tau = PI * 2;
const BENCH_Y = .900;
const PORT_Y = .150;
// Move the entire optical exhibit onto the plan's shorter island. The
// animated cassette is a scene-level object so its camera can follow it.
export const benchOffset = Object.freeze({ x: .041, z: -.733 });
const WAVELENGTHS = records.wavelengthsNm;
const SPECTRUM = ['#9b95ff','#55bcff','#76dd91','#ffbd5b','#ff786a'];
const TITLE = ['Request','Identity','Reference','Optical read','Comparison','Report'];
const FONT = 'Inter, Arial, sans-serif';
const MONO = '"IBM Plex Mono", Menlo, monospace';

// A palette shared by the separate moving carrier and fixed exhibits.
function finishes() {
  return {
    porcelain: mat(0xe8edee, .38, .06),
    gasket: mat(0x161b22, .76),
    bezel: mat(0x202730, .31, .18),
    grain: mat(0x394550, .56, .26),
    tint: mat(0xb7c4c9, .35, .39),
    lip: mat(0x8c999f, .32, .78),
    steel: mat(0xc9d1da, .24, .81),
    foil: mat(0x202428, .40, .78),
    blue: mat(0x1354bb, .38, .13),
    ink: mat(0x09131a, .37),
    rubber: mat(0x1d242a, .87),
    label: mat(0xfafaf6, .84),
    amber: mat(0xefaa39, .33, .18),
    glass: mat(0x353c3e, .076, .21, { transparent:true, opacity:.86,depthWrite:false }),
  };
}

// One fine stipple shared by the black mouldings. ExtrudeGeometry's UVs
// follow its metre coordinates, so the grain keeps its scale across parts.
function moulding() {
  // GLTFExporter samples normal maps with drawImage. A canvas preserves
  // that path. Browserless geometry tests only need the base finish.
  const finish=mat(0x201f23,.51,.085);
  if(typeof ImageData==='undefined') return finish;
  const n=96, image=new ImageData(n,n), pixels=image.data;
  let state=71;
  for(let i=0;i<pixels.length;i+=4) {
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    pixels[i]=80+(state>>16&95);
    pixels[i+1]=80+(state&95);
    pixels[i+2]=pixels[i+3]=255;
  }
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=n;
  canvas.getContext('2d').putImageData(image,0,0);
  const normalMap=new THREE.CanvasTexture(canvas);
  normalMap.flipY=false;
  normalMap.name='Fine moulded finish';
  normalMap.wrapS=normalMap.wrapT=THREE.RepeatWrapping;
  normalMap.magFilter=THREE.LinearFilter;
  normalMap.minFilter=THREE.LinearMipmapLinearFilter;
  normalMap.generateMipmaps=true;
  normalMap.repeat.set(18,18);
  normalMap.needsUpdate=true;
  finish.normalMap=normalMap;
  finish.normalScale.set(.11,.11);
  return finish;
}

// Only collapse rigid parts within one named object. Moving parts, printed
// decals, live screens and visitor controls each retain their own transform.
function batch(part) {
  const byMaterial=new Map();
  part.updateWorldMatrix(true,true);
  const inverse=part.matrixWorld.clone().invert();
  function collect(node) {
    if(node.userData.dynamic || node.userData.actionIndex!=null) return;
    if(node.isMesh && !node.material.map && !node.material.transparent) {
      if(!byMaterial.has(node.material)) byMaterial.set(node.material,[]);
      byMaterial.get(node.material).push(node);
    }
    node.children.forEach(collect);
  }
  part.children.forEach(collect);
  for(const [material,meshes] of byMaterial) {
    if(meshes.length<2) continue;
    const pieces=meshes.map(node=>{
      const geo=node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone();
      return geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,node.matrixWorld));
    });
    const joined=mergeGeometries(pieces);
    pieces.forEach(geo=>geo.dispose());
    if(!joined) continue;
    const merged=new THREE.Mesh(joined,material);
    merged.name=part.name+' · fittings';
    merged.castShadow=merged.receiveShadow=true;
    part.add(merged);
    meshes.forEach(node=>node.removeFromParent());
  }
}

// The raycaster resolves this index in the enclosing exhibit's action list.
// Keep small control groups out of the static instancer.
function buttonTarget(node,index) {
  node.userData.dynamic=true;
  node.traverse(part=>{ part.userData.actionIndex=index; });
  return node;
}

// A face texture only repaints when a displayed field changes.
function surface(parent, name, w, h, x, y, z, px, lit = true, grid = 1) {
  const c = document.createElement('canvas');
  c.width = px;
  c.height = Math.round(px * h / w);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.name = name;
  const material = lit
    ? new THREE.MeshBasicMaterial({ map:texture, toneMapped:false })
    : new THREE.MeshStandardMaterial({ map:texture, roughness:.74 });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w,h,grid,grid), material);
  plane.name = name;
  parent.add(plane);
  plane.position.set(x,y,z);
  const g = c.getContext('2d');
  return {
    plane, g, w:c.width, h:c.height,
    dirty() { texture.needsUpdate = true; }
  };
}

function caption(g, str, x, y, size, color, weight=500, align='left', font=FONT) {
  g.font = weight+' '+size+'px '+font;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(String(str),x,y);
}

function line(g, x,y, x1,y1, color, width=1) {
  g.beginPath();
  g.moveTo(x,y);
  g.lineTo(x1,y1);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}
function rect(g, x,y,w,h, color, radius=0) {
  g.fillStyle = color;
  if (!radius) { g.fillRect(x,y,w,h); return; }
  g.beginPath();
  g.roundRect(x,y,w,h,radius);
  g.fill();
}

function disk(parent, material, radius, minor, x,y,z, segments=48) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(radius,minor,8,segments),material);
  m.position.set(x,y,z);
  m.rotation.x = PI/2;
  parent.add(m);
  return m;
}

function bolts(parent, p, corners, y, r=.003) {
  for (const [x,z] of corners) {
    cyl(parent,p.lip,r,.0008,x,y,z,16);
    cyl(parent,p.gasket,r*.5,.00025,x,y+.00045,z,6);
  }
}

function rubberFeet(parent, p, corners) {
  for (const [x,z] of corners) {
    cyl(parent,p.rubber,.014,.010,x,.005,z);
    shadow(parent,x,0,z,.055,.055,.5);
  }
}

function cable(parent, material, points, radius=.0033) {
  const path = new THREE.CatmullRomCurve3(points.map(xyz => new THREE.Vector3(...xyz)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(path,48,radius,10,false),material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'Signal lead';
  parent.add(mesh);
}

function flatText(parent,string,w,h,x,y,z,opts={}) {
  const m = text(parent,string,w,h,x,y,z,opts);
  m.rotation.x = -PI/2;
  return m;
}

// Shape in the X/Z plane. A few thin bevels catch window and ceiling reflections.
function raised(parent, shape, material, y0, y1, fillet=.001) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth:y1-y0-2*fillet, bevelEnabled:true, bevelThickness:fillet,
    bevelSize:fillet, bevelSegments:3, curveSegments:16,
  });
  const m = new THREE.Mesh(geo,material);
  m.castShadow = m.receiveShadow = true;
  m.rotation.x = -PI/2;
  m.position.y = y0+fillet;
  parent.add(m);
  return m;
}

function resolved(sim) {
  const offline = Boolean(sim.mode) && sim.mode !== 'optics';
  const step = offline ? 0 : THREE.MathUtils.clamp(sim.step || 0,0,5);
  const filter = records.filters.find(f=>f.id===String(sim.filter)) || records.filters[0];
  const idx = records.years.indexOf(Number(sim.year));
  const year = records.years[idx] || records.years.at(-1);
  const row = Array.isArray(sim.values) && sim.values.length===5 && sim.values.every(Number.isFinite)
    ? sim.values : filter.transmittancePercent[idx<0 ? records.years.length-1 : idx];
  const w = Number(sim.wave);
  let current = WAVELENGTHS.indexOf(w);
  if (current<0) current = Number.isInteger(w) && w>=0 && w<5
    ? w : Math.min(4,Math.floor((sim.progress || 0)*5));
  const count = step<3 ? 0 : step===3 ? current+1 : 5;
  return {offline, step, filter:filter.id, year, row, count, baseline:filter.transmittancePercent[0]};
}

// Source: NIST SP 260-116, Figs. 17–19. Outer housing 12.7 × 12.7 × 57.15 mm.
// In the display cassette the aperture faces the observer. Stored pieces
// have separate removable shutters as visible in their archival photograph.
function referenceFrame(parent,p,x,y,z,exposed=false) {
  const frame=group(parent,'SRM 930  /  anodized holder',x,y,z);
  const half=.00635,h=.05715,fillet=.00008;
  const black=mat(0x28282a,.4,.43);
  // Fig. 19. A 3.96 mm end radius and two centres 4.47 and 26.7 mm
  // above the bottom of the holder define the rounded window.
  const body=new THREE.Shape();
  body.moveTo(-half+fillet,fillet);
  body.lineTo(half-fillet,fillet);
  body.lineTo(half-fillet,h-fillet);
  body.lineTo(-half+fillet,h-fillet);
  body.closePath();
  const slot=new THREE.Path(),r=.00396+fillet;
  slot.absarc(0,.0267,r,0,PI,false);
  slot.lineTo(-r,.00447);
  slot.absarc(0,.00447,r,PI,tau,false);
  slot.closePath();
  body.holes.push(slot);
  const mesh=new THREE.Mesh(new THREE.ExtrudeGeometry(body,{
    depth:.01016-2*fillet,bevelEnabled:true,bevelThickness:fillet,
    bevelSize:fillet,bevelSegments:1,curveSegments:8,
  }),black);
  mesh.name='Black anodized frame';
  mesh.position.z=-.00508+fillet;
  mesh.castShadow=mesh.receiveShadow=true;
  frame.add(mesh);
  for(const s of [-1,1]) {
    // Paired side rails and their small overhangs frame the shutters.
    for(const t of [-1,1]) {
      box(frame,black,.00078,h,.00127,s*.00596,h*.5,t*.005715,.00009);
      box(frame,black,.00088,h-.00016,.00031,s*.00525,h*.5,t*.006195);
    }
    if(!exposed) {
      box(frame,p.foil,.01098,h-.0006,.00083,0,h*.5,s*.00552,.000135);
      box(frame,p.bezel,.0106,.00128,.00022,0,h-.0011,s*.00602);
    }
  }
  if(exposed) {
    // The clipped corner of the glass, prongs of the retaining spring
    // and slotted head are visible when the surrounding sleeve fades.
    const glass=new THREE.Shape();
    glass.moveTo(-.0052,.00022);
    glass.lineTo(.0052,.00022);
    glass.lineTo(.0052,.0276);
    glass.lineTo(.0021,.03072);
    glass.lineTo(-.0052,.03072);
    glass.closePath();
    const filter=new THREE.Mesh(new THREE.ExtrudeGeometry(glass,{
      depth:.0028,bevelThickness:.0001,bevelSize:.00005,bevelSegments:1,
    }),p.glass);
    filter.name='Neutral glass';
    filter.position.z=.00226;
    frame.add(filter);
    const spring=mat(0x323135,.33,.62);
    for(const s of [-1,1]) {
      box(frame,spring,.00064,.0245,.00023,.00436*s,.0151,.00528);
      rod(frame,spring,.000325,[.00436*s,.02735,.00528],[.00491*s,.0324,.00528],8);
      rod(frame,spring,.000325,[.00491*s,.0324,.00528],[.00491*s,.0365,.00528],8);
    }
    cyl(frame,spring,.005077,.00027,0,.0365,.00524,32).rotation.x=PI/2;
    box(frame,spring,.01011,.004,.00025,0,.0345,.00524);
    cyl(frame,p.foil,.00277,.00029,0,.0365,.00556,30).rotation.x=PI/2;
    cyl(frame,p.grain,.00210,.00054,0,.0365,.006,24).rotation.x=PI/2;
    box(frame,p.ink,.0037,.00045,.00007,0,.0365,.0063).rotation.z=-.39;
  }
  batch(frame);
  return frame;
}

// Named export used by arm.js. The carrier origin is the centre of its base.
// The animation owns all world transforms. No path or device data lives here.
export function createCarrier(ctx,parent) {
  const p = finishes();
  const c = group(parent,'Glass filter   /   display carrier');
  c.userData.dynamic = true;
  box(c,p.bezel,.066,.0076,.044,0,.0038,0,.0016);
  box(c,p.foil,.062,.003,.041,0,.009,0,.00085);
  box(c,p.bezel,.066,.010,.044,0,.053,0,.0015);
  for (const s of [-1,1]) {
    box(c,p.bezel,.023,.039,.043,.0211*s,.0291,0,.00135);
    box(c,p.blue,.022,.005,.0013,.021*s,.039,.0214,.0005);
    box(c,p.lip,.002,.033,.016,.0083*s,.027,0,.00051);
    box(c,p.blue,.00052,.028,.034,.03245*s,.029,0);
    for (const y of [.014,.043]) {
      const pin = cyl(c,p.lip,.00148,.0009,.026*s,y,.0214,12);
      pin.rotation.x = PI/2;
    }
  }
  referenceFrame(c,p,0,.0105,0,true);
  box(c,p.bezel,.036,.036,.044,0,.076,0,.0016);
  for (const s of [-1,1]) {
    box(c,p.rubber,.0007,.026,.037,s*.01785,.076,0,.0003);
    for (let i=0; i<10; i++) {
      box(c,p.grain,.00025,.00086,.036,s*.0181,.065+i*.00244,0);
    }
  }
  box(c,p.amber,.030,.0035,.0441,0,.061,0,.0008);
  // Keep the frame and base separate for the reveal action in arm.js.
  // The sleeve's rigid parts share a local origin above the base after
  // batching, so the existing fade still reaches each visible finish.
  const sleeve=group(c,'Illustrated sleeve',0,.038,0);
  for(const part of [...c.children]) if(part.isMesh && part.position.y>=.0105) sleeve.attach(part);
  batch(sleeve);
  for(const part of [...sleeve.children]) c.attach(part);
  sleeve.removeFromParent();
  const badge = surface(c,'Filter nominal value',.029,.017,0,.077,.02214,256,false);
  let last = '';
  function legend(id) {
    if (last===id) return;
    last = id;
    const {g,w,h} = badge;
    rect(g,0,0,w,h,'#eef4f3');
    caption(g,id+'%',w/2,h*.41,78,'#182733',750,'center');
    caption(g,'NOMINAL',w/2,h*.8,29,'#253f51',600,'center',MONO);
    badge.dirty();
  }
  legend('10');
  ctx.update((dt,sim)=>legend(resolved(sim).filter));
  return c;
}

// Polished indexing ring. The dark landing pad is flush with the 150 mm
// display datum so the visual carrier stays seated through timeline scrubs.
function landingPad(parent,p,x,z,led) {
  const pad = group(parent,'Single carrier recess',x,PORT_Y,z);
  cyl(pad,p.foil,.056,.005,0,-.004,0,64);
  cyl(pad,p.lip,.051,.0038,0,-.0026,0,64);
  cyl(pad,p.rubber,.046,.0012,0,-.001,0,64);
  box(pad,p.gasket,.070,.001,.048,0,-.0005,0,.00048);
  for (const s of [-1,1]) {
    for (const e of [-1,1]) {
      box(pad,p.tint,.008,.0003,.0012,.0307*s,-.0001,.0232*e);
      box(pad,p.tint,.0012,.0003,.006,.0341*s,-.0001,.0207*e);
    }
  }
  disk(pad,p.steel,.053,.00065,0,-.0016,0);
  for (let i=0;i<24;i++) {
    const a=tau*i/24;
    const mark=box(pad,i%3 ? p.grain : led,.0015,.00032,i%3 ? .0022 : .0046,
      Math.sin(a)*.049,-.00055,Math.cos(a)*.049);
    mark.rotation.y = a;
  }
  batch(pad);
  pad.userData.dynamic=true;
  return pad;
}

// The G5 and ASUS product markings below are drawn from the archived
// exterior photographs. Lettering on the live displays is the exhibit's.
function print(parent,name,w,h,x,y,z,draw,px=768) {
  const page=surface(parent,name,w,h,x,y,z,px,false);
  Object.assign(page.plane.material,{
    transparent:true, depthWrite:false, polygonOffset:true,
    polygonOffsetFactor:-1, polygonOffsetUnits:-1,
  });
  draw(page.g,page.w,page.h);
  page.dirty();
  return page.plane;
}

function g5Fascia(chassis,p) {
  const front=group(chassis,'GENESYS G5 UV-Vis Pro fascia',0,0,.1732);
  print(front,'Thermo Fisher Scientific',.0475,.01545,-.143,.121,.0003,(g,w,h)=>{
    rect(g,0,0,w,h,'#d61821');
    caption(g,'ThermoFisher',w/2,h*.392,95,'white',750,'center','Arial');
    caption(g,'S C I E N T I F I C',w/2,h*.739,64,'white',600,'center','Arial');
  });
  print(front,'GENESYS G5 UV-Vis Pro',.08,.018,.023,.039,.0003,(g,w,h)=>{
    caption(g,'thermo scientific',w-6,h*.205,42,'#373539',500,'right','Arial');
    caption(g,'GENESYS G5 UV-Vis Pro',w-6,h*.51,60,'#2b2a2e',550,'right','Arial');
    caption(g,'Spectrophotometer',w-6,h*.81,39,'#373539',500,'right','Arial');
  });
  // Thin recessed surround and metal returns on the lower left fascia.
  inset(front,p.lip,-.139,.0357,.00007,.046,.0127,.00093,.00011);
  inset(front,p.tint,-.139,.0357,.00011,.0452,.0121,.00072);
  box(front,p.lip,.017,.0086,.00015,-.149,.0357,.00013);
  box(front,p.gasket,.0151,.0076,.00009,-.149,.0357,.000211);
  box(front,p.steel,.0122,.0017,.00005,-.149,.0372,.000267);
  for(const s of [-1,1]) box(front,p.steel,.00075,.0056,.00004,-.149+s*.00678,.0357,.000268);
  for(let i=0;i<4;i++) box(front,p.foil,.001,.00055,.000012,-.1535+i*.003,.03666,.000293);
  for(const [w,h,z,m] of [[.0114,.0056,.00014,p.steel],[.0107,.0048,.00023,p.gasket],[.0074,.00068,.00028,p.grain]]) {
    // Rounded ends, as seen on the smaller socket.
    inset(front,m,-.125,.0348,z+.00002,w,h,h*.5);
  }
  batch(front);
}

// Shallow rounded outlines for the small metal inserts. Each layer sits
// within the existing enclosure and batches with the other fittings.
function inset(parent,finish,x,y,z,w,h,r,depth=0) {
  const a=w/2,b=h/2,path=new THREE.Shape();
  path.moveTo(-a+r,-b);
  path.lineTo(a-r,-b); path.quadraticCurveTo(a,-b,a,-b+r);
  path.lineTo(a,b-r); path.quadraticCurveTo(a,b,a-r,b);
  path.lineTo(-a+r,b); path.quadraticCurveTo(-a,b,-a,b-r);
  path.lineTo(-a,-b+r); path.quadraticCurveTo(-a,-b,-a+r,-b);
  const shape=depth ? new THREE.ExtrudeGeometry(path,{depth,bevelEnabled:false,curveSegments:4})
                    : new THREE.ShapeGeometry(path,4);
  const plate=new THREE.Mesh(shape,finish);
  plate.position.set(x,y,z-depth);
  parent.add(plate);
}

// The back and left service panels meet at the rounded rear corner.
// Both openings have real sloping walls, visible when walking around it.
function g5Corner(chassis,p) {
  const corner=group(chassis,'Rear corner');
  box(corner,p.porcelain,.0712,.014,.0488,-.1524,.138,-.1485,.00125);
  box(corner,p.tint,.061,.106,.038,-.147,.0775,-.143,.00045);
  box(corner,p.porcelain,.0028,.107,.0028,-.1866,.0775,-.1715,.0011);
  function panel(name,x,z,rotation,w,opening,h,offset,screwX) {
    const part=group(corner,name,x,.0775,z,rotation);
    const shape=new THREE.Shape(),a=w*.5-.00027,b=.053;
    shape.moveTo(-a,-b);shape.lineTo(a,-b);shape.lineTo(a,b);shape.lineTo(-a,b);shape.closePath();
    const cutout=new THREE.Path();
    const u=opening/2,v=h/2,y=.011;
    cutout.moveTo(offset-u,y-v);cutout.lineTo(offset-u,y+v);
    cutout.lineTo(offset+u,y+v);cutout.lineTo(offset+u,y-v);cutout.closePath();
    shape.holes.push(cutout);
    const plate=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{
      depth:.001,bevelEnabled:true,bevelSize:.00027,bevelThickness:.00027,bevelSegments:2,
    }),p.porcelain);
    plate.position.z=-.00127;
    part.add(plate);
    const coords=[];
    const outer=[[-u,-v,0],[u,-v,0],[u,v,0],[-u,v,0]];
    const rear=name==='Back panel';
    const inner=outer.map(([i,j])=>[i*(rear && i<0 ? .09 : .54),j*.829,-.008]);
    for(let n=0;n<4;n++) {
      const k=(n+1)%4;
      coords.push(...outer[n],...outer[k],...inner[k],...outer[n],...inner[k],...inner[n]);
    }
    coords.push(...inner[0],...inner[1],...inner[2],...inner[0],...inner[2],...inner[3]);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(coords.length*2/3),2));
    geo.computeVertexNormals();
    const recess=new THREE.Mesh(geo,p.porcelain);
    recess.position.set(offset,y,-.0002);
    part.add(recess);
    if(rear) {
      // Optics-12. The two bands sit on the sloping left reveal. Only
      // the photographed colour blocks and triangle outlines are drawn.
      const span=inner[0][0]+u;
      const badge=print(part,'Rear recess · twin yellow bands',Math.hypot(span,.008)*.9,.052,
        offset-u+span*.5,y,-.00403,(g,w,h)=>{
          const dark='#272525',yellow='#f5c005';
          rect(g,0,0,w,h,dark,7);
          rect(g,3,3,w-6,h-6,'#f6f5ef',5);
          for(const top of [0,h/2]) {
            rect(g,2,top+2,w-4,h*.087,dark);
            rect(g,4,top+4,w-8,h*.087-4,yellow);
            const cy=top+h*.186;
            for(const [a,b] of [[.16,dark],[.12,yellow]]) {
              const x=w/2,r=w*a;
              g.beginPath();
              g.moveTo(x,cy-r*1.35);g.lineTo(x+r,cy+r);g.lineTo(x-r,cy+r);
              g.fillStyle=b;g.fill();
            }
            line(g,2,top+h*.295,w-2,top+h*.295,dark,3);
          }
        },192);
      badge.rotation.y=Math.atan2(.008,span);
    }
    cyl(part,p.tint,.0049,.00028,screwX,-.030,.00014,24).rotation.x=PI/2;
    cyl(part,p.lip,.0033,.00018,screwX,-.030,.00035,18).rotation.x=PI/2;
    for(const angle of [-PI/4,PI/4]) box(part,p.gasket,.004,.0007,.00009,screwX,-.030,.00046).rotation.z=angle;
  }
  panel('Back panel',-.15224,-.1729,PI,.0684,.044,.064,-.0012,-.0172);
  panel('Side panel',-.18747,-.14825,-PI/2,.045,.026,.064,-.0001,0);
  batch(corner);
}

// The outer panel breaks and fittings follow the manufacturer rear view.
// The small sockets are surface detail only. No configuration is encoded.
function g5Rear(chassis,p,base) {
  const back=group(chassis,'GENESYS G5 rear fascia',0,0,-.1729,PI);
  const bay=group(back,'Inset rear panel',-.047,.031,0);
  box(bay,base,.135,.022,.006,0,-.005,-.0027,.001);
  // The small rounded insert and the four rectangular surrounds are
  // distinct in optics-12. Preserve the existing centres and lip depth.
  for(const [x,w,h,r] of [[-.051,.011,.0046,.0023],[-.029,.016,.014,.0008],[-.005,.0146,.0136,.0009],
                           [.020,.0165,.009,.0015],[.046,.020,.0137,.0007]]) {
    inset(bay,p.ink,x,-.007,.000335,w+.0012,h+.0012,r+.0005);
    inset(bay,p.steel,x,-.007,.00042,w,h,r);
    if(x!==-.029) inset(bay,p.ink,x,-.007,.00049,w-.00175,h-.00175,r*.7);
  }
  box(bay,p.grain,.007,.0006,.00004,-.051,-.007,.00055);
  for(const s of [-1,1]) {
    box(bay,p.lip,.00135,.0088,.00006,-.005+s*.0058,-.007,.00055);
    box(bay,p.steel,.0038,.0016,.00004,.046+s*.0071,-.0121,.00055);
    box(bay,p.lip,.002,.0016,.00004,.046+s*.0042,-.0121,.00055);
  }
  box(bay,p.blue,.013,.002,.00003,.02,-.008,.00058);
  box(bay,p.tint,.0062,.0048,.00005,-.005,-.007,.000567);
  box(bay,p.grain,.0047,.0025,.00002,-.005,-.007,.000586);
  box(back,p.ink,.0076,.0032,.00052,.141,.013,-.00885,.00023);
  cyl(bay,p.grain,.0052,.000035,-.029,-.007,.000575,16).rotation.x=PI/2;
  for(let k=0;k<8;k++) cyl(bay,p.ink,.0007,.00001,-.029+.0036*Math.sin(k*PI/4),-.007+.0036*Math.cos(k*PI/4),.000595,8).rotation.x=PI/2;
  for(let k=0;k<8;k++) box(bay,p.lip,.0004,.002,.00003,.0405+.00157*k,-.004,.00058);
  // Shallow panel outlines follow the raised rear service covers.
  inset(back,p.grain,-.066,.084,.00019,.060,.094,.0022,.0002);
  inset(back,p.porcelain,-.066,.084,.000394,.0591,.0931,.0018,.00021);
  inset(back,p.bezel,-.066,.126,.000465,.022,.0077,.00046);
  box(back,p.tint,.0218,.005,.00005,-.066,.1285,.000503);
  box(back,p.porcelain,.018,.002,.00006,-.066,.127,.000551);
  for(const s of [-1,1]) box(back,p.lip,.00182,.00043,.00006,-.066+s*.00063,.118,.00044).rotation.z=s*.74;
  // Shallow arc-shaped embossing below the latch and panel seams.
  for(const r of [.0019,.0038,.0057]) {
    const arc=new THREE.Mesh(new THREE.TorusGeometry(r,.00023,6,16,PI*.62),p.porcelain);
    arc.rotation.z=PI*.19;
    arc.position.set(-.066,.041,.00037);
    const relief=arc.clone();
    relief.position.y-=.00036;
    relief.position.z-=.000045;
    relief.material=p.tint;
    back.add(arc,relief);
  }
  box(back,p.grain,.00058,.106,.00025,.1182,.0779,.00009);
  box(back,p.grain,.067,.00058,.00025,.1514,.131,.00009);
  g5Corner(chassis,p);
  // Rear bezel joints and small vent perforations, above the white body.
  for(const x of [.018,.037,.145]) box(back,p.ink,.00075,.017,.002,x,.155,-.0005);
  for(const x of [.075,.136]) {
    const notch=print(back,'Lower bezel recess',.029,.0133,x,.1517,.0006,(g,w,h)=>{
      rect(g,0,0,w,h+12,'#56565b',11);
      rect(g,3,3,w-6,h+12,'#121215',9);
      rect(g,6,6,w-12,h+12,'#070709',7);
      rect(g,7,11,w-14,h+12,'#101014',6);
    },128);
    notch.material.roughness=.61;
  }
  batch(back);
}

function g5Display(chassis,p,black) {
  // A 7-inch portrait display on a raised, sloped surround. The live
  // archive readout fits inside the black glass and blue gradient strip.
  const side=new THREE.Shape();
  side.moveTo(-.172,.1462);
  side.lineTo(.1723,.1462);
  side.lineTo(.1723,.165);
  side.lineTo(-.115,.2168);
  side.lineTo(-.117,.1671);
  side.lineTo(-.172,.1646);
  side.closePath();
  const slope=.0518/.2873;
  const wedge=new THREE.Mesh(new THREE.ExtrudeGeometry(side,{
    depth:.1818,bevelEnabled:true,bevelSize:.0012,bevelThickness:.0012,bevelSegments:3,
  }),black);
  wedge.name='Instrument surround';
  wedge.geometry.computeBoundingBox();
  wedge.position.y=.218-wedge.geometry.boundingBox.max.y;
  wedge.castShadow=wedge.receiveShadow=true;
  wedge.rotation.y=-PI/2;
  wedge.position.x=-.005;
  chassis.add(wedge);
  const rear=group(chassis,'Back of display',-.096,.1912,-.1175,PI);
  rear.rotation.x=.034;
  box(rear,p.ink,.111,.047,.002,0,0,0,.0007);
  box(rear,black,.1098,.0461,.0019,0,0,.00028,.0007);
  // The trim follows the sloping deck behind the display. This group
  // faces backwards, so the deck's rake adds to its small X rotation.
  for(const x of [-.072,.072]) {
    const trim=box(rear,p.ink,.00055,.01577,.054,x,-.033,.027);
    trim.rotation.x=rear.rotation.x+Math.atan(.0025/.055);
  }
  batch(rear);
  const panel=group(chassis,'Instrument display',-.104,.165+.1543*slope+.0012,.018);
  panel.rotation.x=-PI/2+Math.atan(slope);
  box(panel,p.gasket,.158,.220,.0036,0,0,.0007,.00135);
  box(panel,p.lip,.156,.218,.001,0,0,.00235,.0004);
  box(panel,mat(0x0b0a10,.13,.25),.155,.217,.0008,0,0,.003,.00038);
  const edge=surface(panel,'Blue glass edge',.15485,.0346,0,-.091,.00348,384,false);
  for(let i=0;i<edge.h;i++) {
    const k=(i/edge.h)**1.25;
    rect(edge.g,0,i,edge.w,1,'rgb('+(11+10*k)+','+(10+91*k)+','+(16+180*k)+')');
  }
  edge.dirty();
  const unit=.1778/Math.sqrt(89);
  const status=surface(panel,'Reader status',unit*5,unit*8,0,.0007,.00356,424);
  buttonTarget(status.plane,1);
  return status;
}

function g5Cover(chassis,p,black) {
  const hingeY=.163,hingeZ=-.118;
  const pivot=group(chassis,'G5 compartment cover',0,hingeY,hingeZ);
  const shell=group(pivot,'Curved black cover',0,-hingeY,-hingeZ);
  // Shape y corresponds to -z. The shell follows the quarter-round
  // cutaway at the right of the fascia and shares the display's rake.
  function path(inset) {
    const a=new THREE.Shape();
    const r=.100-inset;
    a.moveTo(-.0014+inset,.1075-inset);
    a.lineTo(.185-inset*.92,.1075-inset);
    a.quadraticCurveTo(.188-inset,.1075-inset,.188-inset,.1045-inset);
    a.lineTo(.188-inset,-.034);
    a.absarc(.088,-.034,r,0,-PI/2,true);
    a.lineTo(.0008+inset,-.134+inset);
    a.quadraticCurveTo(-.0014+inset,-.134+inset,-.0014+inset,-.1318+inset);
    a.lineTo(-.0014+inset,.1075-inset);
    return a;
  }
  const slope=.0518/.2873;
  const crest=z=>.2157-slope*(z+.1075);
  // Hollow skirt, shallow relief on the underside and a separate upper skin.
  function mould(name,shape,finish,a,b,fillet,variable=false) {
    const m=raised(shell,shape,finish,a,b,fillet);
    m.name=name;
    const geo=m.geometry, pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++) {
      const t=variable?(pos.getZ(i)+fillet)/(b-a):1;
      pos.setZ(i,pos.getZ(i)+(crest(-pos.getY(i))-.2157)*t);
    }
    geo.computeVertexNormals();
    return m;
  }
  const rim=path(.0042);
  rim.holes.push(path(.008));
  mould('Compartment skirt',rim,p.gasket,.1455,.207,.00085,true);
  const lip=path(.0038);
  lip.holes.push(path(.0085));
  raised(shell,lip,p.ink,.146,.148,.00045);
  mould('Compartment interior',path(.003),p.bezel,.2055,.2095,.00095);
  mould('Outer cover',path(.00095),black,.2093,.2157,.00095);
  // Three small raised dots on the curved grip edge.
  for(const x of [.072,.083,.094]) {
    const mark=cyl(shell,p.grain,.00142,.00043,x,crest(.127)+.00013,.127,14);
    mark.rotation.x=Math.atan(slope);
  }
  // Narrow rows at the back of the moulding follow the family photo.
  for(const x of [.0118,.174]) {
    box(shell,p.grain,.018,.042,.0014,x,.1887,-.1042,.00052);
    for(let i=0;i<5;i++) for(let j=0;j<3;j++)
      box(shell,p.ink,.0038,.0068,.00053,x+(j-1)*.0053,.1726+.0081*i,-.10501);
  }
  for(const x of [.012,.167]) {
    rod(shell,p.gasket,.0045,[x-.008,.163,-.106],[x+.008,.163,-.106],18);
  }
  batch(pivot);
  buttonTarget(pivot,2);
  const upright=-1.675;
  const framing=chassis.parent.userData;
  // Object View can start with the cover closed. Reserve room above it
  // for the leading edge without changing the displayed opening bounds.
  framing.openTravel=.2;
  framing.openOffset=.196;
  let amount=1, stayOpen=true;
  pivot.rotation.x=upright;
  function flip() {
    stayOpen=!stayOpen;
    return stayOpen ? 'Close when empty' : 'Keep cover open';
  }
  function tick(dt,sim) {
    amount=THREE.MathUtils.clamp(amount+(stayOpen?1:-1)*dt*1.35,0,1);
    // Keep the cassette path clear during the existing illustration,
    // including reverse scrubs and jumping directly into a handoff.
    const t=sim.mode==='optics' ? (sim.step||0)+(sim.progress||0) : 0;
    const ease=THREE.MathUtils.smoothstep;
    const during=ease(t,1.42,1.79)*(1-ease(t,4.82,5.25));
    pivot.rotation.x=upright*Math.max(ease(amount,0,1),during);
    const top=hingeY+(.134-hingeZ)*Math.sin(-pivot.rotation.x);
    framing.openOffset=THREE.MathUtils.clamp(top-.218,0,framing.openTravel);
  }
  return {flip,tick};
}

// Smooth circular sections, specified from the outside wall upwards.
// One continuous section keeps the lip and wall reflections aligned.
function turned(parent,name,finish,profile,n=72) {
  const shape=profile.map(([r,y])=>new THREE.Vector2(r,y));
  const mesh=new THREE.Mesh(new THREE.LatheGeometry(shape,n),finish);
  mesh.name=name;
  mesh.castShadow=mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}

function g5Bowl(chassis,p,led) {
  const chamber=group(chassis,'Open optical chamber',.086,0,.012);
  chamber.userData.dynamic=true;
  const seats=group(chamber,'Eight-position carousel · 840-303400');
  // The G5 catalogue and the separate accessory photo both show this
  // black eight-position insert with a blue central knob (optics-19/20).
  const shell=mat(0x343b40,.46,.21);
  cyl(seats,p.gasket,.084,.048,0,.052,0,64);
  disk(seats,p.porcelain,.083,.0016,0,.14,0,64);
  disk(seats,p.tint,.082,.00053,0,.1358,0,64);
  cyl(seats,p.ink,.065,.037,0,.092,0,64);
  turned(seats,'Carousel base',shell,[
    [.062,.070],[.066,.071],[.067,.073],[.067,.089],
    [.0672,.090],[.068,.0905],[.068,.0917],[.066,.092]
  ]);
  const top=new THREE.Shape();
  top.absarc(0,0,.067,0,tau,false);
  for(let k=0;k<8;k++) {
    const a=k*tau/8,cs=Math.cos(a),sn=Math.sin(a);
    const cell=group(seats,'Side window',.066*sn,.099,.066*cs,a);
    box(cell,p.ink,.026,.015,.0012,0,0,0,.00048);
    for(const s of [-1,1]) {
      const wall=box(cell,shell,.013,.015,.0024,s*.0192,0,-.0027,.00067);
      wall.rotation.y=s*.281;
    }
    const hole=new THREE.Path();
    for(const [u,v] of [[-.0072,-.007],[-.0072,.0057],[-.005,.0068],[-.0045,.0083],
        [.0045,.0083],[.005,.0068],[.0072,.0057],[.0072,-.007],[-.0072,-.007]]) {
      const x=u*cs+(.052+v)*sn,y=u*sn-(.052+v)*cs;
      if(hole.curves.length||hole.currentPoint.lengthSq())hole.lineTo(x,y);
      else hole.moveTo(x,y);
    }
    top.holes.push(hole);
  }
  raised(seats,top,shell,.106,.119,.00045);
  turned(seats,'Inner index ring',shell,[
    [.044,.118],[.043,.121],[.0415,.1237],[.0406,.1246],
    [.0395,.125],[.037,.125],[0,.125]
  ]);
  turned(seats,'Outer carousel lip',shell,[
    [.066,.107],[.069,.108],[.069,.117],[.071,.118],[.071,.122],
    [.0705,.1231],[.0695,.1234],[.064,.1234],[.062,.1225],[.061,.12],[.061,.1175]
  ]);
  disk(seats,p.gasket,.0354,.00038,0,.125,0,56);
  const numbers=print(seats,'Numbered inner ring',.08,.08,0,.12554,0,(g,w,h)=>{
    for(let k=0;k<8;k++) {
      const a=k*tau/8;
      g.save?.();
      g.translate?.(w*(.5+.809*Math.sin(a)/2),h*(.5+.809*Math.cos(a)/2));
      g.rotate?.(PI-a);
      caption(g,1+(k+2)%8,0,0,39,'#f3f2ea',600,'center','Arial');
      g.restore?.();
    }
  },576);
  numbers.rotation.x=-PI/2;
  flatText(seats,'◀',.006,.006,-.066,.12359,0,{color:'#e4e6ed',weight:600});
  batch(seats);
  // The illustrated cassette rests on the blue central cap. Its height
  // is adapted for the existing animation.
  const pad=group(chamber,'Single carrier recess',0,PORT_Y,0);
  turned(pad,'Central pedestal',p.gasket,[
    [.012,-.025],[.012,-.023],[.0107,-.022],[.0105,-.008],[.0113,-.005],[.013,-.004]
  ],48);
  turned(pad,'Blue cap',mat(0x338ddf,.41,.035),[
    [.009,-.005],[.0145,-.005],[.0156,-.0045],[.016,-.0038],[.016,-.0012],
    [.01585,-.00068],[.0155,-.00024],[.01485,0],[.012,0],[0,0]
  ],48);
  box(pad,led,.008,.00056,.0009,0,-.00052,.0157,.00017);
  batch(pad);
}

// Closed instrument envelope 376 × 347 × 218 mm (optics-05). Open height
// and local surface features are estimates from the manufacturer images.
function readerBody(reader,p,led) {
  const chassis=group(reader,'Visible spectrophotometer',-.406,0,.518);
  // The G5 body is a warmer satin white than the surrounding stand.
  p={...p,porcelain:mat(0xf8f5ef,.53,.02)};
  const black=moulding();
  shadow(chassis,0,0,0,.59,.56,.47);
  rubberFeet(chassis,p,[[-.148,-.125],[.14,-.126],[-.148,.13],[.067,.09]]);
  function outline(cut=false) {
    const s=new THREE.Shape();
    s.moveTo(cut?-.116:-.181,.1709);
    s.lineTo(.181,.1709);
    s.quadraticCurveTo(.186,.1709,.186,.1659);
    s.lineTo(.186,-.034);
    s.absarc(.088,-.034,.098,0,-PI/2,true);
    s.lineTo(.071,-.132);
    s.lineTo(.071,-.1662);
    s.quadraticCurveTo(.071,-.1712,.066,-.1712);
    s.lineTo(-.181,-.1712);
    s.quadraticCurveTo(-.186,-.1712,-.186,-.1662);
    if(cut) {
      s.lineTo(-.186,.124);
      s.lineTo(-.116,.124);
      s.lineTo(-.116,.1709);
    } else {
      s.lineTo(-.186,.1659);
      s.quadraticCurveTo(-.186,.1709,-.181,.1709);
    }
    return s;
  }
  const base=mat(0x474446,.6,.09);
  raised(chassis,outline(),base,.008,.025,.0018).scale.set(.957,.948,1);
  // Optics-12 and 13 show a dark skirt just clear of the bench. Only
  // the perimeter extends below the base, leaving the feet unobstructed.
  const skirt=outline();
  skirt.holes.push(new THREE.Path(skirt.getPoints(10).map(point=>point.multiplyScalar(.978))));
  const edge=new THREE.Mesh(new THREE.ExtrudeGeometry(skirt,{
    depth:.0073,bevelEnabled:false,curveSegments:10,
  }),base);
  edge.name='Lower plinth trim';
  edge.rotation.x=-PI/2;
  edge.scale.set(.966,.957,1);
  edge.position.y=.003;
  edge.castShadow=edge.receiveShadow=true;
  chassis.add(edge);
  const well=new THREE.Path();
  well.absarc(.086,-.012,.084,0,tau,false);
  const shell=outline(true);
  shell.holes.push(well);
  raised(chassis,shell,p.porcelain,.024,.145,.002).name='Curved front housing';
  box(chassis,black,.190,.0198,.063,.092,.1549,-.1415,.0013);
  box(chassis,p.gasket,.189,.003,.061,.092,.164,-.1416,.001);
  rod(chassis,black,.011,[.025,.166,-.111],[.155,.166,-.111],36);
  for(const x of [.020,.16]) rod(chassis,p.lip,.006,[x-.005,.166,-.111],[x+.005,.166,-.111],18);
  g5Rear(chassis,p,base);
  g5Fascia(chassis,p);
  g5Bowl(chassis,p,led);
  const status=g5Display(chassis,p,black);
  const cover=g5Cover(chassis,p,black);
  return {status,cover};
}

function statusPanel(display, s, activeIndex) {
  const {g,w,h} = display;
  const i = activeIndex;
  rect(g,0,0,w,h,'#101d2b');
  g.save?.();
  g.translate?.(0,(h-565)/2);
  caption(g,'NIST   /   SRM 930',24,42,27,'#c7d7e5',650,'left',MONO);
  line(g,24,80,w-24,80,'#3b5167',2);
  if (s.offline) {
    caption(g,'Standby',24,204,62,'#eef5fc',650);
    caption(g,'Optical replay',24,282,32,'#aac1cf');
    caption(g,'No active record',24,442,28,'#b3c2c8',500,'left',MONO);
  } else {
    const yearValue = i>=0 && i<s.count;
    const value = i<0 ? s.filter : (yearValue ? s.row : s.baseline)[i].toFixed(2);
    caption(g,value+'%',22,193,79,'#f3f8fe',650);
    caption(g,i<0 ? 'Nominal filter' : yearValue ? 'Transmittance' : 'Reference',24,263,34,'#c1d5e0');
    caption(g,i<0 ? 'Set 100' : WAVELENGTHS[i]+' nm',24,362,49,
      i<0?'#98c9ff':SPECTRUM[i],650);
    for(let k=0;k<5;k++) rect(g,24+k*77,420,67,13,k<s.count?SPECTRUM[k]:'#304556',4);
    caption(g,(i>=0 && !yearValue ? records.years[0] : s.year)+'   /   '+TITLE[s.step],24,501,26,'#d9e8f5',500,'left',MONO);
  }
  g.restore?.();
  display.dirty();
}

// The narrow silver wordmark appears on both the chin and the support.
// Its outline is traced from the two ASUS product views, optics-16 and 17.
function asusMark(parent,x,y,z,back=false) {
  const logo=print(parent,'ASUS',.03395,.0072,x,y,z,(g,w,h)=>{
    if(typeof Path2D==='undefined') {
      caption(g,'ASUS',w*.5,h*.5,h,'#b5b4b6',750,'center','Arial');
      return;
    }
    g.scale(w/208,h/44);
    g.fillStyle='#b9b8ba';
    g.fill(new Path2D(
      'M0 44L20 13L33 13L13 44Z M21 12L27 3Q29 0 34 0L51 0V10Q54 0 65 0H101V11H35L34 12Z '+
      'M38 13L92 17Q100 17 103 25V14L115 14V27Q115 32 120 32H137Q142 32 142 27V14L195 17Q208 18 208 30Q208 43 194 43H154V35Q151 43 139 43H117Q107 43 104 35Q102 43 90 43H38Z '+
      'M50 20V32H89Q94 32 91 28L60 25Q54 25 50 20Z M154 19V32H192Q197 32 194 28L164 25Q158 25 154 19Z '+
      'M103 0H115V12H103Z M142 0H154V9Q157 0 168 0H207V11L142 12Z'
    ),'evenodd');
  },512);
  if(back) logo.rotation.y=PI;
}

function screenFrame(face,p) {
  const alloy=mat(0x626164,.50,.29);
  const dark=mat(0x4d4d51,.52,.25);
  const bezel=mat(0x28272a,.47,.12);
  // Leave 0.15 mm for the circular inset on the back of the monitor.
  box(face,alloy,.35945,.22445,.0098,0,.001175,-.00095,.003);
  box(face,dark,.3595,.2241,.0068,0,.001175,.00145,.002);
  box(face,bezel,.3576,.2229,.0019,0,.001175,.00445,.00075);
  box(face,p.ink,.34555,.195,.00024,0,.0106,.00534,.000095);
  // Fine horizontal brush lines on the strip below the glass.
  const strip=surface(face,'Brushed aluminium strip',.356,.01665,0,-.101,.00549,1280,false);
  for(let i=0;i<strip.h;i++) {
    const n=Math.round(44+5*Math.sin(i*37.77)+4*Math.cos(i*13.9));
    rect(strip.g,0,i,strip.w,1,'rgb('+n+','+n+','+(n+3)+')');
  }
  for(const [y,color] of [[0,'#1b191c'],[1,'#59595c'],[strip.h-1,'#222124']])
    rect(strip.g,0,y,strip.w,1,color);
  strip.plane.material.metalness=.18;
  strip.plane.material.roughness=.51;
  strip.dirty();
  asusMark(face,0,-.101,.00567);
  text(face,'ZenScreen Touch',.0185,.0029,-.1625,.1104,.00555,{color:'#c3c4c6',size:.74,weight:400});
  const hardware=group(face,'Bezel fittings');
  for(const s of [-1,1]) {
    const x=s>0?.1668:-.161;
    const bottom=box(hardware,p.rubber,.0086,.003,.008,.150*s,-.1119,0);
    bottom.name='Rubber foot';
    for(const [r,z,m] of [[.00455,.00559,p.rubber],[.00382,.005755,alloy]]) {
      cyl(hardware,m,r,.000168,x,-.101,z,28).rotation.x=PI/2;
    }
    // Fine chamfer and shallow turned centre, visible on both lower keys.
    const cap=turned(hardware,'Button rim',p.foil,[
      [.00337,.005832],[.00337,.00589],[.00314,.006],[0,.00591]
    ],28);
    cap.rotation.x=PI/2;
    cap.position.set(x,-.101,0);
    const edge=group(hardware,'Speaker perforations',s*.17995,0,0,s*PI/2);
    for(let i=0;i<6;i++) for(let j=0;j<3;j++)
      cyl(edge,p.ink,.0007,.00009,(j-1)*.0022,.087+i*.0022,-.000045,10).rotation.x=PI/2;
  }
  print(face,'Power symbol',.0036,.0036,.156,-.101,.0058,(g,w,h)=>{
    if(g.arc) {
      g.strokeStyle='#c9ccdc';g.lineWidth=7;
      g.beginPath();g.arc(w*.5,h*.54,w*.36,-.31*PI,1.31*PI);g.stroke();
      line(g,w*.5,h*.07,w*.5,h*.49,'#c9ccdc',7);
    }
  },96);
  // Side apertures. Keeping them flush with the 359.9 mm envelope
  // lets the visible recesses read as openings in the metal.
  const ports=group(hardware,'Left edge',-.17995,0,0,-PI/2);
  // The small headphone outline is visible above the round opening.
  const icon=new THREE.Mesh(new THREE.TorusGeometry(.00116,.000105,5,16,PI),p.steel);
  icon.rotation.z=-PI/2;
  icon.position.set(.0002,.076,-.000115);
  ports.add(icon);
  for(const s of [-1,1]) box(ports,p.steel,.00094,.00035,.00012,-.00026,.076+s*.00106,-.000094);
  cyl(ports,p.ink,.003,.0001,0,.070,-.000165,18).rotation.x=PI/2;
  cyl(ports,p.foil,.00255,.00007,0,.070,-.000107,18).rotation.x=PI/2;
  cyl(ports,p.ink,.00186,.00007,0,.070,-.000036,18).rotation.x=PI/2;
  for(const [label,y,width,length] of [['HDMI',-.038,.00485,.0119],['USB',-.060,.004,.0094],['USB',-.081,.004,.0094]]) {
    const r=label==='HDMI' ? .0011 : width/2;
    inset(ports,p.ink,0,y,-.00017,width+.0006,length+.0006,r+.0003);
    inset(ports,p.steel,0,y,-.00012,width,length,r);
    inset(ports,p.ink,0,y,-.00008,width-.00054,length-.00054,r-.00027);
    box(ports,p.lip,.00062,length-.003,.00004,0,y,-.000042);
    if(label==='USB') for(let i=-2;i<=2;i++)
      box(ports,p.steel,.00063,.00023,.00002,0,y+i*.001,-.000011);
    const tag=text(ports,label,.007,.0022,.0027,y+.0091,-.00001,{color:'#b8b8ba',size:.7});
    tag.rotation.z=-PI/2;
  }
  // Optics-17. Separate the three formerly coplanar faces at the seat
  // of the folding support without exceeding the 12 mm panel depth.
  cyl(hardware,p.ink,.014,.00057,0,0,-.0056,48).rotation.x=PI/2;
  cyl(hardware,p.foil,.0134,.00068,0,0,-.0056,48).rotation.x=PI/2;
  cyl(hardware,p.ink,.004,.00025,0,0,-.005875,24).rotation.x=PI/2;
  batch(hardware);
}

// Side profile and full-width hinged support from optics-17 and 18.
// The simulation holds the screen at 30 degrees. This is a fixed pose.
function screenSupport(terminal,face,p) {
  const hinge=terminal.worldToLocal(face.localToWorld(new THREE.Vector3(0,0,-.00608)));
  const support=group(terminal,'Folding support',...hinge.toArray());
  const length=.1121;
  const thickness=.00132;
  const body=mat(0x505054,.44,.41);
  const s=new THREE.Shape();
  s.moveTo(-.1757,0);
  s.lineTo(-.0147,0);
  s.absarc(0,0,.0147,PI,tau,false);
  s.lineTo(.1757,0);
  s.lineTo(.1757,-length+.002);
  s.quadraticCurveTo(.1757,-length,.1737,-length);
  s.lineTo(-.1737,-length);
  s.quadraticCurveTo(-.1757,-length,-.1757,-length+.002);
  s.closePath();
  const panel=new THREE.Mesh(new THREE.ExtrudeGeometry(s,{
    depth:thickness,bevelEnabled:false,curveSegments:12,
  }),body);
  panel.name='Foldout panel';
  panel.position.z=-thickness;
  panel.castShadow=panel.receiveShadow=true;
  support.add(panel);
  // The short return behind the top edge is visible in the side profile
  // (optics-18). The two halves leave the round centre cutout clear.
  const returns=[-1,1].map(side=>{
    const edge=new THREE.Shape();
    const x=side*.015;
    edge.moveTo(x,0); edge.lineTo(side*.171,0);
    edge.lineTo(side*.171,-.018); edge.lineTo(x,-.018); edge.closePath();
    return edge;
  });
  const fold=new THREE.Mesh(new THREE.ExtrudeGeometry(returns,{
    depth:.0035,bevelEnabled:false,
  }),p.foil);
  fold.name='Support hinge trim';
  fold.castShadow=fold.receiveShadow=true;
  support.add(fold);
  const foot=box(support,p.rubber,.044,.005,.0028,0,-length+.0016,-.0012,.00052);
  foot.name='Kickstand foot';
  asusMark(support,-.1505,-.009,-.00143,true);
  // Rotating the stand about its top edge brings the lower rubber grip
  // into contact with the same bench as the two small front feet.
  support.rotation.x=Math.acos(hinge.y/(length+.0009));
  const padWorld=new THREE.Box3().setFromObject(support,true).min.y;
  support.position.y-=padWorld-BENCH_Y;
}

function externalConsole(reader,p,led) {
  const terminal=group(reader,'Replay terminal',-.265,0,.972);
  shadow(terminal,0,0,0,.535,.252,.34);
  const face=group(terminal,'ZenScreen Touch MB16AHT',0,0,.009);
  face.rotation.x=-PI/6;
  screenFrame(face,p);
  face.position.y+=BENCH_Y-new THREE.Box3().setFromObject(face,true).min.y;
  screenSupport(terminal,face,p);
  const chart=surface(face,'NIST transmittance record',.34416,.19359,0,.0106,.00562,1152);
  buttonTarget(chart.plane,0);
  const deck=group(face,'Display control cluster',0,.0942,.00584);
  const keys=[];
  for(const [txt,x,width] of [['VIEW',.0953,.036],['NEXT λ',.1405,.048]]) {
    const key=surface(deck,'Console key  /  '+txt,width,.0184,x,0,0,224);
    const {g,w,h}=key;
    rect(g,0,0,w,h,'#1b2f43');
    rect(g,0,0,w,h,keys.length?'#385b77':'#256ca9',14);
    caption(g,txt,keys.length?w*.60:w/2,h*.54,h*.42,'#f5fcff',650,'center',MONO);
    key.dirty();
    keys.push(buttonTarget(key.plane,keys.length));
  }
  // The old 'Rotary grip' transform now animates a five-sector screen
  // indicator. All interactions affect the historical replay alone.
  const selector=group(deck,'Wavelength selector',.1245,0,.0001);
  selector.userData.dynamic=true;
  const dial=group(selector,'View control');
  const knob=group(dial,'Rotary grip');
  for(let j=0;j<5;j++) {
    const a=tau*j/5;
    cyl(dial,j===0?led:p.tint,.00084,.00003,.004*Math.sin(a),.004*Math.cos(a),0,10).rotation.x=PI/2;
  }
  box(knob,led,.00092,.00345,.00003,0,.00135,.00003);
  buttonTarget(dial,1);
  const outlet=reader.worldToLocal(face.localToWorld(new THREE.Vector3(-.17995,-.081,0)));
  return {chart,knob,keys,outlet};
}

// The profile, four positions and lid printing follow the NBS 930D case
// photographed in Fig. 22. Its dimensions and detachable motion are
// illustrative. The historical data remain identified as SRM 930, set 100.
function storageCase(stand,p) {
  const tin=group(stand,'SRM 930  /  storage tin',.152,PORT_Y,.004);
  const enamel=mat(0x19191c,.30,.48);
  const barrel=group(tin,'Rolled case shell');
  // One hollow section. All four openings reach the same floor, which
  // supports the three stored holders and is visible in the vacant seat.
  const floor=.007;
  turned(barrel,'Hollow case body',enamel,[
    [0,0],[.03805,0],[.03828,.00007],[.03835,.0003],
    [.03835,.04425],[.03828,.04443],[.0381,.0445],[.03735,.0445],
    [.03735,.0475],[.0362,.0475],[.0362,floor+.0003],
    [.0361,floor+.0001],[.0359,floor],[0,floor]
  ],64);
  disk(barrel,enamel,.0381,.00072,0,.0434,0,64);
  disk(barrel,p.foil,.03815,.00048,0,.0421,0,64);
  disk(barrel,enamel,.03815,.00064,0,.002,0,64);
  disk(barrel,p.foil,.03716,.00053,0,.0478,0,64);
  const insert=new THREE.Shape();
  insert.absarc(0,0,.03675,0,tau,false);
  for(const [x,z,id] of [[-.013,-.013,'glass1'],[.013,-.013,'glass2'],[.013,.013,'blank'],[-.013,.013,'out']]) {
    const hole=new THREE.Path();
    hole.absarc(x,-z,.0106,0,tau,true);
    insert.holes.push(hole);
    if(id!=='out') {
      const holder=referenceFrame(tin,p,x,floor,z);
      if(id==='blank') flatText(holder,'R',.007,.007,0,.05715,0,{color:'#ffffff'});
    }
  }
  raised(barrel,insert,enamel,.047,.052,.00058);
  batch(barrel);
  const cap=group(tin,'Removable case lid',.097,0,0);
  cap.userData.dynamic=true;
  turned(cap,'Rolled lid',enamel,[
    [.0387,0],[.0398,0],[.04020,.00018],[.04038,.00052],[.04038,.02294],
    [.04026,.0235],[.03995,.02393],[.03948,.02410],[.036,.02410],[0,.02410],
    [0,.0223],[.0377,.0223],[.03821,.02174],[.03821,.00036],[.0383,.00008],[.0387,0]
  ],80);
  disk(cap,p.foil,.04011,.00035,0,.00153,0,64);
  const stamp=print(cap,'NBS · SRM 930D · GLASS FILTERS',.062,.043,0,.02421,0,(g,w,h)=>{
    const ink='#efede6';
    line(g,w*.5,18,w*.755,86,ink,5);
    line(g,w*.755,86,w*.5,154,ink,5);
    line(g,w*.5,154,w*.245,86,ink,5);
    line(g,w*.245,86,w*.5,18,ink,5);
    caption(g,'N B S',w*.50,90,68,ink,500,'center','Arial');
    caption(g,'S R M     9 3 0 D',w*.50,254,76,ink,500,'center','Arial');
    caption(g,'G L A S S   F I L T E R S',w*.50,372,57,ink,500,'center','Arial');
  });
  stamp.rotation.x=-PI/2;
  batch(cap);
  buttonTarget(cap,0);
  shadow(tin,0,0,0,.111,.111,.33);
  const capShade = shadow(tin,.097,0,0,.118,.118,.29);
  capShade.userData.dynamic=true;
  let amount=0, closing=false;
  function flip() {
    closing = !closing;
    return closing ? 'Open the filter case' : 'Close the filter case';
  }
  function tick(dt) {
    amount = THREE.MathUtils.clamp(amount+(closing?1:-1)*dt*1.35,0,1);
    const eased=THREE.MathUtils.smoothstep(amount,.18,.82);
    const arch=Math.sin(PI*amount);
    cap.position.set(.097*(1-eased),.045*eased+.082*arch,0);
    cap.rotation.y=.27*arch;
    capShade.visible = amount<.14;
  }
  return {flip,tick};
}

function archiveCard(rack) {
  const card=group(rack,'NIST archival reference card',-.032,0,.444,-.092);
  const folio=group(card,'Archive folio');
  shadow(folio,0,0,0,.348,.448,.23).userData.heldWith='maul';
  const {board,pen}=addStationery(card);
  folio.add(board);
  // Preserve the original external object name in the geometry tests.
  // The actual shared model is the retractable Parker Jotter (office-24).
  const sleeve=group(card,'Capped blue pen');
  sleeve.add(pen,card.children.find(o=>o.userData.heldWith==='jotter'));
  const page=surface(board,'Set 100  /  printed reference',.21,.297,0,.00528,0,792,false,18);
  page.plane.rotation.x=-PI/2;
  const pos=page.plane.geometry.attributes.position;
  for(let i=0;i<pos.count;i++) {
    const ease=THREE.MathUtils.smoothstep;
    const curl=ease(pos.getX(i),.064,.105)*ease(-pos.getY(i),.12,.1485);
    pos.setZ(i,.00104*curl);
  }
  page.plane.geometry.computeVertexNormals();
  const {g,w,h}=page;
  rect(g,0,0,w,h,'#f8f8f4');
  const navy='#123248',gray='#50616a',blue='#125996';
  caption(g,'OPTICAL REFERENCE',52,139,25,blue,700,'left',MONO);
  caption(g,'Glass filters',52,218,80,navy,700);
  caption(g,'SRM 930   /   Set 100',55,289,33,gray,500,'left',MONO);
  line(g,55,331,w-55,331,navy,3);
  caption(g,'Reference year 1974',55,385,38,navy,650);
  caption(g,'Measured transmittance (%)',55,444,29,gray);
  const xs=[55,350,525,700];
  ['nm','10%','20%','30%'].forEach((value,i)=>caption(g,value,xs[i],525,29,
    blue,650,i===0?'left':'right',MONO));
  for (let i=0;i<5;i++) {
    const y=592+i*67;
    rect(g,47,y-34,w-94,66,i%2 ? '#f8f8f4' : '#e8eef0');
    caption(g,WAVELENGTHS[i],xs[0],y,33,navy,650,'left',MONO);
    records.filters.forEach((f,j)=>caption(g,f.transmittancePercent[0][i].toFixed(2),xs[j+1],
      y,31,navy,450,'right',MONO));
  }
  line(g,55,927,w-55,927,'#b7c3c6',2);
  caption(g,'NIST SP 260-116   /   Tables 10a–c',55,977,25,navy,600,'left',MONO);
  caption(g,'Historical data for the teaching exhibit',55,1032,25,gray);
  page.dirty();
}

function rackAssembly(rack,p,led) {
  const stand = group(rack,'Reference dock');
  shadow(stand,.08,0,0,.610,.365,.37);
  rubberFeet(stand,p,[[-.089,-.077],[-.089,.077],[.255,-.077],[.255,.077]]);
  box(stand,p.grain,.417,.019,.212,.085,.019,0,.007);
  box(stand,p.porcelain,.428,.021,.219,.085,.033,0,.006);
  for(const x of [-.099,.070,.268]) {
    for(const z of [-.081,.081]) {
      cyl(stand,p.lip,.0145,.090,x,.086,z);
      cyl(stand,p.grain,.016,.009,x,.048,z);
      cyl(stand,p.grain,.016,.009,x,.126,z);
      disk(stand,p.steel,.0144,.00055,x,.112,z);
    }
  }
  box(stand,p.bezel,.421,.011,.217,.085,.130,0,.004);
  box(stand,p.porcelain,.428,.013,.219,.085,.141,0,.005);
  box(stand,p.grain,.183,.0012,.190,0,.1472,0,.00055);
  box(stand,p.tint,.189,.003,.190,.195,.1485,0,.0013);
  // A soft recess around the carrier base, with only the circular pad showing.
  cyl(stand,p.foil,.062,.003,0,.1466,0,64);
  landingPad(stand,p,0,0,led);
  box(stand,p.bezel,.408,.064,.007,.084,.085,.098,.0032);
  box(stand,p.porcelain,.407,.062,.003,.084,.085,.102,.0014);
  box(stand,p.blue,.087,.044,.001,-.059,.085,.1036);
  text(stand,'SRM 930',.078,.020,-.059,.085,.10425,{color:'#f9ffff',size:.74,weight:700});
  text(stand,'Glass filters',.175,.029,.094,.087,.1037,{size:.66,weight:600});
  box(stand,led,.033,.005,.0015,.245,.085,.104,.00062);
  for(let i=0;i<6;i++) box(stand,p.grain,.026,.004,.001,.244,.065+i*.0016,-.092);
  bolts(stand,p,[[-.108,-.094],[-.108,.094],[.279,-.094],[.279,.094]],.1479,.003);
  batch(stand);
  const cover = storageCase(stand,p);
  archiveCard(rack);
  return cover;
}

function leads(reader,p,outlet) {
  const g=group(reader,'Cable loom');
  // Independent decorative leads to a common desk grommet. There is no
  // direct cable between the two exhibits or simulated instrument link.
  const grommet=group(g,'Desk grommet',-.56,0,.11);
  cyl(grommet,p.gasket,.033,.004,0,.002,0,48);
  disk(grommet,p.lip,.032,.0012,0,.004,0,48);
  cyl(grommet,p.ink,.024,.0005,0,.004,0,48);
  disk(grommet,p.foil,.0245,.00065,0,.004,0,48);
  for(const end of [-1,1]) {
    const dx=end*.008;
    for(const s of [-1,1]) box(grommet,p.grain,.005,.00055,.024,dx+s*.006,.0044,0,.0002);
  }
  batch(grommet);
  box(g,p.bezel,.0148,.0086,.021,-.308,.024,.334,.0019);
  for(let i=0;i<5;i++) cyl(g,p.gasket,.00435,.0016,-.308,.024,.323-.0024*i,16).rotation.x=PI/2;
  cable(g,p.gasket,[
    [-.308,.024,.327],[-.308,.024,.305],[-.316,.012,.256],[-.374,.00425,.18],
    [-.458,.00425,.147],[-.524,.0048,.137],[-.547,.011,.123],[-.552,.0036,.11],
  ],.00335);
  box(g,p.gasket,.018,.009,.012,outlet.x-.009,outlet.y,outlet.z,.0019);
  cable(g,p.grain,[
    [-.568,.0036,.11],[-.574,.011,.132],[-.612,.0046,.194],[-.636,.0044,.336],
    [-.636,.0044,.699],[-.56,.0046,.795],[-.507,.00485,.932],[-.495,.014,.991],
    [outlet.x-.033,outlet.y,outlet.z],[outlet.x-.017,outlet.y,outlet.z],
  ],.00335);
  for(let i=0;i<3;i++) cyl(g,p.gasket,.0041,.0013,outlet.x-.019-.002*i,outlet.y,outlet.z,16).rotation.z=PI/2;
  batch(g);
}

// Five categorical records, not an interpolated spectrum. During replay the
// display only reveals rows that have already appeared on the main timeline.
function plot(display,s,selected,table) {
  const {g,w,h}=display;
  const muted='#9fb7cb', white='#f1f8ff', grid='#30465a', accent='#9edfff';
  const baseYear=records.years[0];
  const finalYear=records.years.at(-1);
  rect(g,0,0,w,h,'#101d2b');
  rect(g,0,0,w,88,'#1b2f43');
  caption(g,'Light transmitted',42,45,37,white,650);
  caption(g,'SET 100   /   '+(s.offline?'IDLE':TITLE[s.step].toUpperCase()),803,46,22,accent,600,'right',MONO);
  if(s.offline) {
    caption(g,'Optical reader on standby',42,214,56,white,650);
    caption(g,'Switch to the optics replay to explore the filters.',42,298,35,muted);
    caption(g,'View    /    '+(table?'Table':'Plot'),42,409,30,accent,500,'left',MONO);
    if(selected>=0) caption(g,'Selection    /    '+WAVELENGTHS[selected]+' nm',42,475,30,muted,500,'left',MONO);
  } else {
    caption(g,s.filter+'% nominal',42,143,36,white,620);
    caption(g,baseYear+' reference',407,145,27,muted,500,'left',MONO);
    const status=s.count===0?'Waiting for '+s.year:s.year+'    '+s.count+' / 5';
    caption(g,status,w-42,146,28,accent,600,'right',MONO);
    line(g,42,188,w-42,188,grid,2);
    if(table) {
      const col=[70,520,779,1088];
      ['Wavelength','Ref '+baseYear,'Year '+s.year,'Difference'].forEach((label,i)=>{
        caption(g,label,col[i],228,28,muted,600,i===0?'left':'right',MONO);
      });
      WAVELENGTHS.forEach((nm,k)=>{
        const y=284+57*k;
        if(k===selected) rect(g,42,y-27,w-84,54,'#213d55',6);
        rect(g,48,y-15,7,30,SPECTRUM[k],3);
        caption(g,nm+' nm',col[0],y,32,white,600,'left',MONO);
        caption(g,s.baseline[k].toFixed(2)+'%',col[1],y,32,muted,500,'right',MONO);
        const delta=Math.round(100*(s.row[k]-s.baseline[k]))/100;
        caption(g,s.count>k?s.row[k].toFixed(2)+'%':'—',col[2],y,32,white,550,'right',MONO);
        caption(g,s.count>k?((delta>0?'+':'')+delta.toFixed(2)+' pp'):'—',
          col[3],y,31,accent,500,'right',MONO);
      });
      caption(g,'pp = percentage points',w-42,h-39,24,muted,500,'right',MONO);
    } else {
      const yBottom=473, ySpan=223;
      const ceil=s.filter==='10' ? 12 : s.filter==='20'?22:36;
      const y=v=>yBottom-ySpan*v/ceil;
      for(const tick of [0,ceil*.5,ceil]) {
        line(g,129,y(tick),w-42,y(tick),grid,2);
        caption(g,tick+'%',108,y(tick),27,muted,550,'right',MONO);
      }
      WAVELENGTHS.forEach((nm,k)=>{
        const x=228+k*196;
        const seen=k<s.count;
        const val=seen?s.row[k]:s.baseline[k];
        if(k===selected) rect(g,x-83,201,166,337,'#263f57',10);
        rect(g,x-48,y(val),96,yBottom-y(val),seen?SPECTRUM[k]:'#445f73',6);
        line(g,x-59,y(s.baseline[k]),x+59,y(s.baseline[k]),'#e3eff7',3.3);
        caption(g,val.toFixed(2)+'%',x,y(val)-28,32,seen?white:'#c7d8e5',650,'center',MONO);
        caption(g,nm+' nm',x,512,26,seen?white:muted,500,'center',MONO);
      });
      line(g,w-320,h-38,w-272,h-38,'#e3eff7',3.3);
      caption(g,'1974 record',w-42,h-39,24,muted,500,'right',MONO);
    }
  }
  line(g,42,h-78,w-42,h-78,grid,2);
  caption(g,'NIST SP 260-116    /    '+baseYear+'–'+finalYear+'    /    Replay',42,h-39,24,muted,500,'left',MONO);
  display.dirty();
}

export async function build(ctx) {
  const {x,z} = benchOffset;
  const reader = group(ctx.scene,'Optical station',x,BENCH_Y,z);
  const rack = group(ctx.scene,'Filter stand',x+.32,BENCH_Y,z+.53);
  const p = finishes();
  const lamp = (color) => new THREE.MeshBasicMaterial({color,toneMapped:false});
  const readLed=lamp(0x66ceff), rackLed=lamp(0x8ddcb2);
  const {status,cover}=readerBody(reader,p,readLed);
  const {chart,knob,keys,outlet}=externalConsole(reader,p,readLed);
  leads(reader,p,outlet);
  const cap=rackAssembly(rack,p,rackLed);
  ctx.exhibit('reader',reader);
  ctx.exhibit('rack',rack);
  let table=false, pinned=-1, signature='', lastStep=-1, selected=-1, knobTarget=0;
  ctx.action('reader','Show table',()=>{
    table=!table;
    keys[0].userData.press=1;
    return table ? 'Show plot' : 'Show table';
  });
  ctx.action('reader','Next wavelength',()=>{
    pinned=(selected+1)%WAVELENGTHS.length;
    knobTarget-=tau/WAVELENGTHS.length;
    keys[1].userData.press=1;
    return 'Next wavelength';
  });
  ctx.action('reader','Close when empty',cover.flip);
  ctx.action('rack','Close the filter case',cap.flip);
  function refresh(state) {
    if(state.step!==lastStep) {
      lastStep=state.step;
      pinned=-1;
    }
    selected = pinned>=0 ? pinned : state.count===0 ? -1
      : state.step===3 ? state.count-1 : 2;
    const key=[state.offline,state.step,state.filter,state.year,state.count,selected,table].join('|');
    if(key===signature) return;
    signature=key;
    plot(chart,state,selected,table);
    statusPanel(status,state,selected);
    readLed.color.set(state.offline ? 0x6a7e8d : state.step===3 ? SPECTRUM[state.count-1] :
      state.step>3 ? 0x66dbab:0x62baff);
    rackLed.color.set(state.offline ? 0x6a7e8d : state.step===1 ? 0xffc258:0x66dbab);
  }
  refresh(resolved({}));
  ctx.update((dt,sim)=>{
    cap.tick(dt);
    cover.tick(dt,sim);
    knob.rotation.z=THREE.MathUtils.damp(knob.rotation.z,knobTarget,14,dt);
    for (const key of keys) {
      const t=THREE.MathUtils.damp(key.userData.press||0,0,9,dt);
      key.userData.press=t;
      key.material.color.setRGB(1+t*.58,1+t*.75,1+t*.81);
    }
    refresh(resolved(sim));
  });
}
