import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'
import {existsSync} from 'node:fs'
const file=p=>fileURLToPath(new URL(p,import.meta.url))
const weights='../.venv-voice-mlx/weights/'
const fast=process.platform==='darwin'&&process.arch==='arm64'&&
  ['../.venv-voice-mlx/bin/python','./dictate-mlx.py',weights+'config.json',weights+'weights.safetensors',weights+'silero_vad_16k_sequence.onnx'].every(p=>existsSync(file(p)))
export const canDictate=fast||existsSync(file('../.venv-voice/bin/python'))
let child,pending,timer
function done(text){
  if(pending){pending({text});pending=null}
  clearTimeout(timer)
  timer=setTimeout(stopVoice,120000)
  timer.unref()
}
export function stopVoice(){
  if(pending)done('')
  clearTimeout(timer)
  child?.kill()
  child=null
}
function start(){
  const python=file(fast?'../.venv-voice-mlx/bin/python':'../.venv-voice/bin/python')
  const proc=spawn(python,['-IB','-u',file(fast?'./dictate-mlx.py':'./dictate.py')],{
    env:{HOME:process.env.HOME, PATH:process.env.PATH, HF_HUB_OFFLINE:'1', TOKENIZERS_PARALLELISM:'false'},
    stdio:['pipe','pipe','ignore']
  })
  child=proc
  const stop=()=>{if(child===proc)stopVoice()}
  proc.on('error',stop)
  proc.stdin.on('error',stop)
  proc.on('exit',stop)
  createInterface({input:proc.stdout}).on('line',s=>{
    if(proc!==child)return
    try{done(JSON.parse(s).text)}catch{stopVoice()}
  })
}
export async function transcript(req){
  if(req.headers['content-type']!=='application/octet-stream')throw Object.assign(Error('Expected mono PCM'),{status:415})
  const chunks=[]
  let bytes=0
  for await (const part of req){
    if((bytes+=part.length)>512000)throw Object.assign(Error('Recording too long'),{status:413})
    chunks.push(part)
  }
  if(pending)throw Object.assign(Error('Already transcribing a question'),{status:409})
  if(bytes%2!==0 || bytes<3200)throw Object.assign(Error('No speech detected'),{status:400})
  if(!child)start()
  return new Promise(resolve=>{
    pending=resolve
    clearTimeout(timer)
    timer=setTimeout(stopVoice,25000)
    child.stdin.write(Buffer.concat(chunks).toString('base64')+'\n')
  })
}
