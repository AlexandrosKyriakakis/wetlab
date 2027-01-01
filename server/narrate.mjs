import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'
import {existsSync} from 'node:fs'

const here=rel=>fileURLToPath(new URL(rel,import.meta.url))
const python=here('../.venv-tts/bin/python')
const source=here('./voice/speak.py')
const available=existsSync(python)&&existsSync(source)
let child,request,timeout
const queue=[]
function finish(wav){
  clearTimeout(timeout)
  if(request){
    request.resolve(wav?Buffer.from(wav,'base64'):null)
    request=null
  }
  if(queue.length)advance()
  else if(child)timeout=setTimeout(stopNarration,120000).unref()
}
export function stopNarration(){
  for(const item of queue.splice(0))item.resolve(null)
  const running=child
  child=null
  running?.kill()
  finish(null)
}
function advance(){
  if(request||!queue.length)return
  clearTimeout(timeout)
  if(!child){
    const c=spawn(python,['-I','-u',source],{env:{PATH:process.env.PATH,HOME:process.env.HOME,HF_HUB_OFFLINE:'1'},stdio:['pipe','pipe','ignore']})
    child=c
    const down=()=>{if(child===c)stopNarration()}
    c.on('exit',down)
    c.on('error',down)
    c.stdin.on('error',down)
    createInterface({input:c.stdout}).on('line',line=>{
      if(child!==c)return
      try{finish(JSON.parse(line).wav)}catch{down()}
    })
  }
  request=queue.shift()
  timeout=setTimeout(stopNarration,30000).unref()
  child.stdin.write(JSON.stringify({text:request.text,speed:request.speed})+'\n')
}
export async function narrate(text,speed=1){
  if(typeof text!=='string'||!text.trim()||text.length>640||typeof speed!=='number'||speed<.6||speed>1.6){
    throw Object.assign(Error('Expected a short line of narration'),{status:400})
  }
  if(!available||queue.length>=3)return null
  return new Promise(resolve=>{queue.push({text,speed,resolve});advance()})
}
