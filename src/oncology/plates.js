// Large type, a fixed coordinate system and original explanatory geometry.
// Symbols show relationships only. They give no distances or molecular shape.
import {primer,cellURL} from './context.js'
import {trial} from '../trial-data.js'
let image
export function preparePhotograph(){
  if(image)return image
  const photo=new Image()
  photo.decoding='async'
  image=new Promise((yes,no)=>{
    photo.onload=()=>yes(photo)
    photo.onerror=()=>{image=null;no(Error('The T cell image did not load.'))}
    photo.src=cellURL
  })
  return image
}
const paper='#f2f4ec',ink='#0e2734',dark='#081a29',mint='#84f2da',gold='#ffcb8e',fog='#b7ced8'
const pine='#056258',orange='#913c11'
export function drawPrimer(g,s,w,h,photo){
  const i=s.step,view=primer[i],light=i===1||i===4
  const fg=light?ink:paper,bg=light?paper:dark,quiet=light?'#365561':fog
  const a=light?pine:mint,b=light?orange:gold,rule=light?'#bacac7':'#425c68'
  const pixel=Math.min(w/1280,h/720)
  const text=(x,y,label,size=30,colour=fg,weight=470,align='left',max=1200)=>{
    g.textAlign=align;g.textBaseline='alphabetic';g.fillStyle=colour
    g.font=weight+' '+size+'px "Inter Variable", sans-serif'
    g.fillText(label,x,y,max)
  }
  const box=(x,y,W,H,R,c)=>{
    g.fillStyle=c;g.beginPath();g.roundRect(x,y,W,H,R);g.fill()
  }
  const disc=(x,y,r,c)=>{
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=c;g.fill()
  }
  const line=(points,c=rule,size=2)=>{
    g.beginPath()
    for(const [x,y] of points)g.lineTo(x,y)
    g.strokeStyle=c;g.lineWidth=size;g.stroke()
  }
  const right=(x,y,t,n,c=fg,weight=485)=>text(x,y,t,n,c,weight,'right')
  const middle=(x,y,t,n,c=fg,weight=485)=>text(x,y,t,n,c,weight,'center')
  const l=(x,y,t,n=28)=>text(x,y,t,n,quiet)
  const bottom=(note,source)=>{
    line([[55,623],[1225,623]])
    text(55,675,note,25,quiet)
    right(1224,675,source,24,a,560)
  }
  g.save()
  g.fillStyle=bg;g.fillRect(0,0,w,h)
  g.translate((w-1280*pixel)/2,(h-720*pixel)/2)
  g.scale(pixel,pixel)
  g.lineJoin=g.lineCap='round'
  text(55,64,'MONETA    /    KEYNOTE-177',25,a,630)
  right(1225,64,'0'+(i+1)+'    /    06       '+view.tag.toUpperCase(),25,quiet,520)
  line([[55,96],[1225,96]])
  if(i===0){
    l(55,169,'GENERIC NAME',25)
    text(52,269,'Pembrolizumab',91,a,615)
    l(55,355,'BRAND NAME',25)
    text(52,439,'Keytruda',78,fg,590)
    line([[57,486],[1222,486]])
    text(55,566,'Monoclonal antibody',43,fg,530)
    right(1223,566,'Immunotherapy',43,b,530)
    box(924,147,299,293,38,'#143242')
    const symbol=[[987,213],[1074,294],[1161,213]]
    line(symbol,mint,38);line([[1074,294],[1074,383]],mint,38)
    for(const x of [987,1161])disc(x,213,19,gold)
    bottom('Two names for one medicine','NCI  /  Dictionary of Cancer Terms')
  }else if(i===1){
    if(photo)g.drawImage(photo,55,124,470,470)
    else box(55,124,470,470,24,'#00122a')
    text(588,210,'Human T cell',64,fg,610)
    text(588,270,'A type of white blood cell',38,a,540)
    l(588,369,'Scanning electron micrograph',34)
    l(588,416,'Healthy donor',34)
    text(588,527,'Surface detail',31,fg,600)
    l(588,569,'This image cannot show a drug response.',29)
    bottom('Teaching photograph  /  Unrelated to the trial','NIAID  /  NIH     2010')
  }else if(i===2||i===3){
    const blocked=i===3
    text(54,166,blocked?'Blocking the checkpoint':'An immune checkpoint',56,fg,570)
    g.save()
    g.beginPath();g.roundRect(56,211,1168,316,27);g.clip()
    box(54,210,1172,320,0,'#0f2937')
    disc(74,369,319,'#155952')
    disc(74,369,301,'#103f40')
    disc(1200,369,315,'#67432d')
    disc(1200,369,298,'#493026')
    const y=368
    // A pair of deliberately abstract symbols. With both states, identities
    // and text anchors remain fixed to make visual comparison possible.
    line([[342,y],[489,y]],a,22)
    box(481,336,152,65,26,a)
    const extra=blocked?97:0
    line([[937,y],[789+extra,y]],b,22)
    box(640+extra,336,162,65,26,b)
    if(!blocked){
      line([[619,351],[642,351],[642,385],[619,385]],a,7)
      disc(636,y,10,b)
    }else{
      line([[685,302],[690,367],[628,398]],'#f1faf7',29)
      line([[690,367],[704,453]],'#f1faf7',29)
      for(const [x,z] of [[685,302],[628,398]])disc(x,z,15,'#9ab1ff')
    }
    text(110,387,'T cell',50,paper,600)
    middle(1063,350,'Other',42,paper,580)
    middle(1063,405,'cell',42,paper,580)
    middle(528,293,'PD-1',38,a,630)
    middle(721+extra,293,'PD-L1',38,b,630)
    if(blocked){
      line([[632,454],[677,424]],'#9ab1ff',3)
      right(624,474,'Pembrolizumab',34,'#c9d7ff',590)
    }
    g.restore()
    text(55,590,blocked?'The medicine binds to PD-1 on the T cell.':'Binding can slow a T cell response.',37,fg,515)
    bottom('Concept diagram  /  Symbols have no physical scale','NCI  /  Immune checkpoints')
  }else if(i===4){
    text(55,180,'From discovery to a clinical question',53,fg,590)
    line([[81,274],[81,548]],'#9bb9b6',6)
    for(const [n,[year,title,detail]] of [
      ['1992','PD-1','Tasuku Honjo discovers the checkpoint protein.'],
      ['2018','Nobel Prize','James Allison and Tasuku Honjo share the prize.'],
      ['2020','KEYNOTE-177','Researchers publish results in colorectal cancer.']
    ].entries()){
      const y=274+n*136
      disc(81,y,13,a);text(124,y+12,year,45,a,590)
      text(328,y+5,title,37,fg,570)
      l(328,y+49,detail,30)
    }
    bottom('Selected dates from separate public records','Nobel Assembly  /  André et al.')
  }else{
    text(55,180,trial.assigned.reduce((x,y)=>x+y,0)+' people in KEYNOTE-177',56,fg,590)
    l(55,234,'Metastatic colorectal cancer',37)
    for(const [n,[id,t,info]] of [
      ['PD-1','Medicine target','A protein on T cells'],
      ['MSI-H','Tumour feature','High microsatellite instability'],
      ['dMMR','Tumour feature','Deficient mismatch repair']
    ].entries()){
      const y=286+n*103
      const col=n?b:a
      box(55,y,168,80,18,n?'#442f21':'#123f3d')
      middle(139,y+55,id,36,col,620)
      text(277,y+54,t,34,col,550)
      text(632,y+54,info,33,fg,480,'left',592)
    }
    bottom('The group had MSI-H or dMMR cancer.','FDA  /  Group definition')
  }
  g.restore()
}
