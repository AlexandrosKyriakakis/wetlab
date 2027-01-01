import {WebGLRenderer} from 'three'
import {sphereViewer} from './viewer.js'
import {views} from './views.js'
import '../base.css'
const canvas=document.querySelector('#view')
try{
  const renderer=new WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance'})
  function resize(){
    renderer.setPixelRatio(Math.min(2,window.devicePixelRatio,Math.sqrt(10000000/(innerWidth*innerHeight))))
    renderer.setSize(innerWidth,innerHeight,false)
  }
  resize()
  addEventListener('resize',resize)
  let scheduled=0,until=0
  function redraw(hold=.1){
    until=Math.max(until,performance.now()+hold*1000)
    if(!scheduled)scheduled=requestAnimationFrame(loop)
  }
  function loop(now){
    scheduled=0
    if(document.hidden)return
    view.paint()
    if(now<until&&!scheduled)scheduled=requestAnimationFrame(loop)
  }
  const view=sphereViewer({renderer,redraw,offline:true,
    url:key=>'data:image/jpeg;base64,'+document.getElementById('jpeg-'+key).textContent})
  document.addEventListener('visibilitychange',()=>redraw(1))
  const jump=()=>view.open(views.find(v=>v.key===location.hash.slice(1))?.i||0)
  addEventListener('hashchange',jump)
  jump()
  document.querySelector('#failure').remove()
}catch(err){document.getElementById('failure').hidden=false;console.error(err)}
