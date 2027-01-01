/**
 * A fixed-volume illustration. The two states stand for separate virtual cells.
 * The liquid and container never move or change dimensions. Only their labels
 * change. The display projects already calculated values from the replay.
 */
import * as T from 'three'
import {group,mat,cyl} from './kit.js'

const TAU=2*Math.PI
const radius=.02025, height=.0001/(Math.PI*radius**2) // 100 mL in m³
const shellRadius=.0227

function display(parent,name,shape,width,height){
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const surface=new T.Mesh(shape,new T.MeshBasicMaterial({map,toneMapped:false}))
  surface.name=name
  parent.add(surface)
  return {surface,map,ink:canvas.getContext('2d')}
}

function ring(parent,material,name,radius,tube,y){
  const part=new T.Mesh(new T.TorusGeometry(radius,tube,8,56),material)
  part.name=name
  part.rotation.x=Math.PI/2
  part.position.y=y
  parent.add(part)
}

// A lathed wall preserves the shape of the shoulder and the visible rim,
// without requiring a second screen-space refraction pass in the walkthrough.
function glass(parent,name,material,path){
  const profile=path.map(([r,y])=>new T.Vector2(r,y))
  const mesh=new T.Mesh(new T.LatheGeometry(profile,64),material)
  mesh.name=name
  parent.add(mesh)
  return mesh
}

function referenceCell(parent){
  const nickel=mat(0xc3ced3,.28,.8)
  const steel=mat(0x697984,.29,.69)
  const seal=mat(0x182634,.53,.08)
  const cap=mat(0x10459d,.33,.15)
  const rib=mat(0x215cb8,.36,.19)
  const wall=mat(0xbde2e7,.095,.34,{
    transparent:true,opacity:.20,depthWrite:false,envMapIntensity:1.55,side:T.DoubleSide
  })
  const edge=mat(0x74aaaf,.14,.37,{
    transparent:true,opacity:.59,depthWrite:false,envMapIntensity:1.8
  })
  const water=mat(0x86d2e6,.10,.08,{
    transparent:true,opacity:.43,depthWrite:false,envMapIntensity:1.32
  })
  const base=.008, top=base+height
  const band=(m,r,h,y,name,n=56)=>{
    const part=cyl(parent,m,r,h,0,y,0,n)
    part.name=name
    return part
  }
  band(seal,.0235,.0018,.0009,'Contact face')
  band(nickel,.025,.0042,.0038,'Steel base')
  band(steel,.024,.0022,.0062,'Lower collar')
  ring(parent,nickel,'Rolled lower edge',.0234,.00065,.00715)
  ring(parent,seal,'Lower seal',.0229,.00045,.0081)
  glass(parent,'Glass wall',wall,[
    [.0212,.0069],[.0224,.0076],[shellRadius,.0104],[shellRadius,.091],
    [.0223,.0933],[.0208,.095],[.016,.0988],[.015,.1003],[.015,.104],
    [.0128,.104],[.0128,.1005],[.0188,.095],[radius,.092],[radius,base],
    [0,base],[0,.0069],[.0212,.0069]
  ])
  band(water,radius,height,base+height/2,'100 mL water volume',96)
  ring(parent,edge,'Liquid edge',radius-.00038,.00038,top)
  ring(parent,edge,'Glass shoulder',.0213,.00046,.094)
  ring(parent,edge,'Lower glass edge',.0225,.00046,.0104)
  // Two subtle vertical glints on the glass. They stay attached when inspected.
  for(const [theta,arc] of [[-1.37,.032],[1.18,.016]]){
    const glint=new T.Mesh(new T.CylinderGeometry(shellRadius+.0001,shellRadius+.0001,
      .075,4,1,true,theta,arc),new T.MeshBasicMaterial({
      color:0xf9ffff,transparent:true,opacity:.46,depthWrite:false
    }))
    glint.position.y=.051
    glint.name='Glass reflection'
    parent.add(glint)
  }
  ring(parent,edge,'Shoulder fillet',.017,.00042,.098)
  band(steel,.0168,.0058,.1003,'Neck collar')
  band(nickel,.0178,.003,.103,'Steel retaining ring')
  band(seal,.0174,.0016,.105,'Cap seal')
  band(cap,.0184,.0126,.112,'Cobalt cap')
  ring(parent,cap,'Rolled cap edge',.0176,.00085,.118)
  band(rib,.0172,.00065,.11865,'Cap crown')
  band(cap,.014,.00075,.11875,'Cap centre')
  // One draw for the retaining cap flutes. Keep them within the sealed cap.
  const teeth=new T.InstancedMesh(new T.CylinderGeometry(.00047,.00047,.0094,6),rib,56)
  const pose=new T.Matrix4()
  for(let i=0;i<teeth.count;i++){
    const a=TAU*i/teeth.count
    teeth.setMatrixAt(i,pose.makeTranslation(Math.cos(a)*.01832,.112,Math.sin(a)*.01832))
  }
  teeth.name='Cap fluting'
  parent.add(teeth)
  // The text is a view label fixed to the illustrated vessel.
  const label=display(parent,'Fixed volume and temperature',
    new T.CylinderGeometry(.02295,.02295,.034,48,1,true,-1.23,2.46),900,544)
  label.surface.position.y=.053
  return label
}

function repaint(label,lcd,sample,frame){
  const letter=sample?frame:''
  const temperature=sample?sample.celsius+' °C':''
  const net=sample?sample.grams.toFixed(4):'—'
  const stripe=frame==='A'?'#86f4d0':frame==='B'?'#ffcd81':'#cedde3'
  const tag=label.ink
  tag.fillStyle='#f0f3f1'
  tag.fillRect(0,0,900,544)
  tag.textBaseline='middle'
  tag.textAlign='center'
  tag.fillStyle='#0c243a'
  tag.font='bold 176px Arial'
  tag.fillText('100 mL',450,151,674)
  tag.fillRect(0,290,900,254)
  tag.fillStyle=stripe
  tag.fillRect(0,280,900,18)
  tag.font='bold 144px Arial'
  tag.fillText(sample?letter+'  '+temperature:'WATER',450,427,682)
  label.map.needsUpdate=true

  const ink=lcd.ink
  ink.fillStyle='#cae3e1'
  ink.fillRect(0,0,1080,368)
  ink.textBaseline='middle'
  ink.fillStyle='#102f3c'
  ink.fillRect(0,0,1080,113)
  ink.textAlign='left'
  ink.fillStyle='#e7f6f7'
  ink.font='600 80px Arial'
  ink.fillText('MODEL / NET',34,60,604)
  ink.textAlign='right'
  ink.fillStyle=stripe
  ink.fillText(sample?letter+'   '+temperature:'100 mL',1040,60,378)
  ink.fillStyle='#102b32'
  ink.font='bold 205px Menlo, monospace'
  ink.fillText(net,896,241,859)
  ink.font='bold 148px Arial'
  ink.fillText('g',1037,236)
  lcd.map.needsUpdate=true
}

export function addDensity(ctx,balance,pad,placeholder,pan){
  const cell=group(balance,'Density reference cell',pan.position.x,
    pan.position.y+pan.scale.y/2,pan.position.z)
  const panel=group(pad,'Net mass display',0,.007,.0071)
  for(const part of [cell,panel]){
    part.visible=false
    part.userData.dynamic=true
  }
  placeholder.userData.dynamic=true
  const label=referenceCell(cell)
  const lcd=display(panel,'Modelled water mass',new T.PlaneGeometry(.107,.0368),1080,368)
  let painted=''
  ctx.update((_,sim)=>{
    const active=sim?.mode==='density'&&sim.status!=='canceled'&&sim.step>=1
    cell.visible=panel.visible=active
    placeholder.visible=!active
    if(!active)return
    const frame=sim.step>=3?'B':sim.step===2?'A':''
    const sample=frame==='A'?sim.densityA:frame==='B'?sim.densityB:null
    const valid=Number.isFinite(sample?.grams)&&Number.isFinite(sample?.celsius)
    const key=valid?frame+'|'+sample.celsius+'|'+sample.grams:'volume'
    if(key===painted)return
    repaint(label,lcd,valid?sample:null,valid?frame:'')
    painted=key
  })
}
