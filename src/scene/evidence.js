// Concept drawings for the retrospective case. These icons carry no measured
// dimensions. Real findings and their limits are in references/evidence.
import * as T from 'three'
import {archive} from '../model.js'
import {drawTrialDell} from './trial-screen.js'
import pubchem from '../../references/evidence/ivacaftor.json' with {type:'json'}
const mint='#7df6d6',white='#f6fbfb',muted='#a3bfce',slate='#1a3745',blue='#89bcff'
export function illustrate(g,stage) {
  function text(t,x,y,size,color=white,weight=500,align='left'){
    g.font=weight+' '+size+'px Arial'
    g.fillStyle=color
    g.textAlign=align
    g.fillText(t,x,y)
  }
  function dot(x,y,r,fill,border=null){
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=fill;g.fill()
    if(border){g.lineWidth=3;g.strokeStyle=border;g.stroke()}
  }
  function line(color,width,...points){
    g.strokeStyle=color;g.lineWidth=width;g.lineCap='round'
    g.beginPath()
    for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1])
    g.stroke()
  }
  function pill(x,y,w,h,r,fill){
    g.fillStyle=fill;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()
  }
  g.save()
  g.fillStyle='#0a1a25';g.fillRect(0,0,1280,720)
  text('MONETA    /    EVIDENCE REVIEW',48,68,28,mint,600)
  text('IVACAFTOR    /    0'+stage,1232,68,27,muted,500,'right')
  line('#254051',2,48,100,1232,100)
  text(archive[stage].title,48,182,54,white,600)
  if(stage===0){
    text(archive[stage].question,48,238,32,muted)
    line('#385c73',4,434,391,540,391,670,303,745,303)
    line('#385c73',4,540,391,670,497,745,497)
    pill(50,312,395,165,25,slate)
    text('Ivacaftor',82,380,50,mint,600)
    text('PubChem CID '+pubchem.CID,82,431,26,muted)
    for(const [name,y,type] of [['VX-770',303,'Research code'],['Kalydeco',497,'Brand name']]){
      dot(743,y,9,mint)
      text(name,795,y,40,white,600);text(type,795,y+41,25,muted)
    }
  }else if(stage===1){
    text(archive[stage].question,48,244,32,muted)
    for(let i=0;i<13;i++)if(i<5||i>7){
      for(const row of [-1,1]){
        dot(80+i*49,423+row*53,18,'#528299')
        line('#528299',7,74+i*49,423+row*36,74+i*49,423+row*9)
        line('#528299',7,86+i*49,423+row*36,86+i*49,423+row*9)
      }
    }
    for(const x of [278,413]){
      pill(x,327,76,200,30,'#358c8c')
      pill(x+8,335,59,180,25,'#58b9b1')
    }
    for(const y of [318,388,458,528]){
      dot(384,y,21,blue)
      text('−',384,y+9,30,'#123154',700,'center')
    }
    text('Chloride',385,599,28,blue,600,'center')
    text('Binding',805,342,36,mint,600)
    text('Where does it attach?',805,392,29)
    text('ADME',805,476,36,mint,600)
    text('Where does it go?',805,526,29)
  }else if(stage===2||stage===3){
    const sheet=stage===2
    text(archive[stage].question,48,240,32,muted)
    const cell=(x,y,r,angle)=>{
      g.save();g.translate(x,y);g.rotate(angle)
      pill(-r,-r*1.35,r*2,r*2.7,r*.55,'#367584')
      dot(-r*.1,r*.2,r*.46,'#83d8c6')
      g.restore()
    }
    pill(43,279,610,321,24,sheet?'#102f3c':'#10232f')
    pill(679,279,556,321,24,sheet?'#10232f':'#102f3c')
    g.globalAlpha=sheet?1:.45
    for(let i=0;i<7;i++)cell(118+i*76,416,36,0)
    line(mint,3,121,353,577,353)
    text('2D   /   Current across a layer',350,558,30,mint,600,'center')
    g.globalAlpha=sheet?.45:1
    dot(957,407,83,'#2a587c')
    for(let i=0;i<14;i++){
      const a=i/14*Math.PI*2
      cell(957+80*Math.sin(a),407-80*Math.cos(a),17,a)
    }
    text('3D   /   Organoid swelling',957,558,30,mint,600,'center')
    g.globalAlpha=1
  }else{
    text(archive[stage].question,48,240,32,muted)
    const rows=[['Evidence','Some signs improved'],['Limit','Inflammation persisted in some conditions'],['Oversight','UAB animal care and use committee']]
    rows.forEach(([label,value],i)=>{
      const y=325+i*105
      dot(71,y,10,[mint,'#f5c382',blue][i])
      text(label,106,y+11,31,muted)
      text(value,340,y+11,34,white,600)
    })
  }
  line('#274656',2,48,630,1232,630)
  text(['PubChem 16220172   /   EMA','Liu et al. 2019   /   FDA label','Van Goor et al. 2009   /   Anderson et al. 2021','Anderson et al. 2021','Green et al. 2021'][stage],48,683,24,muted)
  text(stage===4?'HISTORICAL OVERSIGHT ONLY':'CONCEPT DRAWING',1232,683,22,mint,600,'right')
  g.restore()
}
export function archiveScreen(ctx,display){
  const c=document.createElement('canvas')
  c.width=1280;c.height=720
  const texture=new T.CanvasTexture(c)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=8
  const graphic=new T.Mesh(new T.PlaneGeometry(.52704,.29646),new T.MeshBasicMaterial({map:texture,toneMapped:false}))
  graphic.position.copy(display.position)
  graphic.position.z+=.002
  graphic.name='Retrospective · Concept drawings'
  graphic.userData.dynamic=display.userData.dynamic=true
  display.parent.add(graphic)
  let last=null
  ctx.update((dt,s)=>{
    s=s.readingDisplay||s
    const reading=s.mode==='oncology'
    const drawing=s.mode==='archive'&&(s.step===3||s.step===4)
    const visible=s.status!=='canceled'&&(reading||drawing)
    graphic.visible=visible
    display.visible=!visible
    const key=visible?s.mode+'-'+s.step:null
    if(last===key)return
    last=key
    if(!visible)return
    const g=c.getContext('2d')
    if(reading)drawTrialDell(g,s)
    else illustrate(g,s.step-1)
    texture.needsUpdate=true
  })
}
