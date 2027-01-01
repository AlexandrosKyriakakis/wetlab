// From the workspace root: node scripts/film/timing.mjs medicine|visit|complete <outdir>
// Local speech + the existing CC0 ventilation recording. Audio has no dependency
// on the renderer, server, browser, music libraries or a cached video export.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdirSync,mkdtempSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'

const root=process.cwd()
const moduleAt=relative=>import(pathToFileURL(resolve(root,relative)).href)
const json=relative=>JSON.parse(readFileSync(resolve(root,relative),'utf8'))
const [
  {scenes,lessonLength},{primer,primerTitle,spokenText},{programme,visitSeconds,visitTitle,completeTitle,completeVisitSeconds,completeTrialAt},
  {cuesFor,lessonFor},{chapters,intervals,readDuration,caseTitle},{captions},{readingVoice}
]=await Promise.all(['src/oncology/timeline.js','src/oncology/context.js','src/visit/program.js',
  'src/visit/lessons.js','src/reading.js','src/reading-captions.js','src/reading-voice.js'].map(moduleAt))
const visitIndex=json('src/visit/voice-index.json')
const rate=48000, frames=t=>Math.round(t*rate)
// Round decimal half-millisecond boundaries consistently after adding offsets.
const ms=t=>Math.round(t*1000+1e-7)
const audio=clip=>resolve(root,'assets/voice',clip+'.mp3')
const air=resolve(root,'references/audio/air.wav')
const tidy=s=>s.replace(/\s+/g,' ').trim()

// Only visual line breaks change. Preserve every word, authored pause, and
// the clinical introduction's display form of spoken names and abbreviations.
const breaks={
  'primer-name':['study','see','names','immunotherapy'],
  'primer-cell':['surface','blood cell','micrograph',null,'show'],
  'primer-signal':['checkpoints',null,'can appear','the signal'],
  'primer-target':['binds','interrupt','immune response','effects'],
  'primer-history':[null,'its role','findings',null,'trial'],
  'primer-group':['people','least one',null,null,'matters'],
  'intro-optics':['request',null,'come from'],
  'intro-water':['what happened','measurements to'],
  'intro-density':['ask','volume'],
  'intro-archive':['instruments','hold', 'answers'],
  'intro-study':['medicine','reports','stay'],
  'reading-0':[null,'researchers','reports'],
  'reading-1':[null,'this trial',null,null,'people','account for all'],
  'reading-2':[null,'report,','worse,',null,null,'uncertainty',null,'individual'],
  'reading-3':[null,null,null,null,'required',null,null,'show'],
  'reading-4':['later,',null,null,null,null,null,'counted'],
  'reading-5':[null,null,null,null,'show',null,null,'sources,']
}
function captionText(clip,i,text){
  const after=breaks[clip]?.[i]
  if(!after)return text
  const at=text.indexOf(after+' ')
  assert.ok(at>=0,clip+' missing break '+after+' in '+text)
  const n=at+after.length
  return text.slice(0,n)+'\n'+text.slice(n+1)
}

export function plan(kind){
  if(!['visit','medicine','complete'].includes(kind))throw Error('Choose medicine, visit or complete')
  const medicine=kind==='medicine',complete=kind==='complete'
  const lesson=scenes.map(({begin:at,speak,end,clip,cues,seconds,sha256},i)=>{
    assert.equal(cues.map(c=>c[2]).join(' '),primer[i].lines.map(spokenText).join(' '),clip)
    return {at,speak,end,clip,cues,seconds,sha256,title:primer[i].title}
  })
  const visit=programme.map(row=>{
    const {at,speak,end,clip}=row
    const {seconds,sha256}=visitIndex[clip]
    return {at,speak,end,clip,cues:cuesFor(row),seconds,sha256,title:lessonFor(row).title}
  })
  const first=medicine?lesson:complete?[...visit,...lesson.map(s=>({
    ...s,at:s.at+visitSeconds,speak:s.speak+visitSeconds,end:s.end+visitSeconds
  }))]:visit
  const splice=medicine?lessonLength:complete?completeTrialAt:visitSeconds
  let at=splice
  const reading=intervals.map((span,i)=>{
    const cues=captions[i]
    assert.equal(cues.map(c=>c[2]).join(' '),readingVoice[i])
    const row={at,speak:at,end:at+span,clip:'reading-'+i,cues,
      title:i?(i-1)+' · '+chapters[i-1].title:caseTitle+' · The request'}
    at=row.end
    return row
  })
  assert.equal(readDuration,148)
  assert.equal(first.length,medicine?6:complete?44:38)
  assert.equal(first.at(-1).end,splice)
  assert.equal(at,medicine?246:complete?completeVisitSeconds:625.5)
  const sections=[...first,...reading]
  const subtitles=[]
  let next=0,prior=0
  for(const s of sections){
    assert.equal(s.at,next)
    assert.ok(s.at<=s.speak&&s.speak<s.end)
    next=s.end
    if(s.sha256){
      assert.equal(createHash('sha256').update(readFileSync(audio(s.clip))).digest('hex'),s.sha256,s.clip)
      assert.ok(s.speak+s.seconds<=s.end,s.clip+' overruns its slot')
    }
    for(const [i,[a,b,text]] of s.cues.entries()){
      const start=ms(s.speak+a),end=ms(s.speak+b),line=captionText(s.clip,i,text)
      assert.ok(start>=prior&&start>=ms(s.at)&&end>start&&end<=ms(s.end),s.clip+' invalid cue')
      assert.equal(tidy(line),tidy(text))
      assert.ok(line.split('\n').length<=2&&line.split('\n').every(l=>l.length<=46&&l.trim()===l),s.clip+' '+line)
      subtitles.push({start,end,line})
      prior=end
    }
  }
  return {kind,title:medicine?primerTitle:complete?completeTitle:visitTitle,seconds:at,splice,first,reading,sections,subtitles}
}

const stamp=n=>new Date(n).toISOString().slice(11,23)
export const webvtt=film=>'WEBVTT\n\n'+film.subtitles.map(({start,end,line})=>
  stamp(start)+' --> '+stamp(end)+'\n'+line).join('\n\n')+'\n'
const escapeMeta=s=>s.replace(/[\\=;#\n]/g,c=>'\\'+c)
export function metadata(film){
  const header=';FFMETADATA1\ntitle='+escapeMeta(film.title)+'\nartist=Moneta\n'
  return header+film.sections.map(s=>'[CHAPTER]\nTIMEBASE=1/1000\nSTART='+ms(s.at)+'\nEND='+ms(s.end)+'\ntitle='+escapeMeta(s.title)+'\n').join('')
}

function run(tool,args){
  const p=spawnSync(tool,args,{encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:4*1024*1024})
  if(p.error)throw p.error
  if(p.status!==0)throw Error(tool+' failed: '+p.stderr)
  return p
}
const ffmpeg=(args,log='error')=>run('ffmpeg',['-nostdin','-nostats','-hide_banner','-loglevel',log,'-filter_complex_threads','1','-filter_threads','1','-threads','1',...args])
export function levels(file){
  const {stderr}=ffmpeg(['-i',file,'-map','0:a:0','-af','aresample=48000,ebur128=peak=true:framelog=verbose','-f','null','-'],'info')
  const integrated=Number(stderr.match(/I:\s*(-?[\d.]+) LUFS/)?.[1])
  const peak=Number(stderr.match(/Peak:\s*(-?[\d.]+) dBFS/)?.[1])
  assert.ok(Number.isFinite(integrated)&&Number.isFinite(peak),'Missing EBU R128 measurements for '+file)
  return {integrated,peak}
}
const pcm=['-map','[out]','-c:a','pcm_s24le','-ar','48000','-ac','2']
const voiceInputs=rows=>rows.flatMap(row=>['-i',audio(row.clip)])

// Same centre and decorrelated left/right air as scripts/reading-film.mjs.
// The quiet desk sections and the final two-second fade are retained.
function room(index,seconds,reading){
  const shading=reading?",volume=0.73:enable='between(t,12,34)+between(t,62,89)+between(t,124,148)'":''
  const fade=reading?2:1
  return [
    '['+index+':a]aresample=48000,atrim=duration='+(seconds+12)+',asplit=3[a][b][c]',
    '[a]atrim=duration='+seconds+',asetpts=PTS-STARTPTS[c0]',
    '[b]atrim=start=2.864:duration='+seconds+',asetpts=PTS-STARTPTS[l]',
    '[c]atrim=start=8.983:duration='+seconds+',asetpts=PTS-STARTPTS[r]',
    '[l][r]join=inputs=2:channel_layout=stereo:map=0.0-FL|1.0-FR,volume=0.067[wide]',
    '[c0]pan=stereo|c0=c0|c1=c0,volume=0.089[air]',
    '[air][wide]amix=inputs=2:normalize=0,afade=t=in:d=0.7,afade=t=out:st='+(seconds-fade)+':d='+fade+shading+'[room]'
  ]
}
function mix(rows,filters,dest){
  ffmpeg([...voiceInputs(rows),'-stream_loop','-1','-i',air,'-filter_complex',filters.join(';'),...pcm,dest])
}
function readingAudio({reading,splice},dest){
  const tracks=reading.map((s,i)=>'['+i+':a]aresample=48000,pan=stereo|c0=c0|c1=c0,volume=0.94,adelay='+ms(s.at-splice)+':all=1[v'+i+']')
  tracks.push(...room(reading.length,readDuration,true))
  tracks.push('[v0][v1][v2][v3][v4][v5][room]amix=inputs=7:duration=longest:normalize=0:dropout_transition=0,atrim=duration='+readDuration+'[out]')
  mix(reading,tracks,dest)
}

// Build each voice slot at native timeline length, then concatenate. Per-clip
// delays are bounded by a single slot, even at the end of the long visit.
function openingAudio({first,splice},dest){
  const filters=first.map(({clip,at,speak,end,seconds},i)=>{
    const {integrated,peak}=levels(audio(clip))
    // The existing stereo reading is about -17.6 LUFS. Dual mono adds 3 LU.
    const gain=-20.5-integrated
    assert.ok(Math.abs(gain)<5,clip+' unexpected level')
    const slot=frames(end)-frames(at),lead=frames(speak)-frames(at)
    const chain=['['+i+':a]aresample=48000','aformat=sample_fmts=fltp:channel_layouts=mono','asetpts=N/SR/TB',
      'afade=t=in:ns=240','afade=t=out:ss='+(frames(seconds)-480)+':ns=480','volume='+gain.toFixed(2)+'dB']
    // No dynamic processing on clips already below the peak ceiling. Catch
    // only transient peaks in raised clips, without moving their timestamps.
    if(peak+gain> -1.7)chain.push('aresample=192000','alimiter=limit=0.815:attack=5:release=75:level=0:latency=1','aresample=48000')
    chain.push('adelay='+lead+'S:all=1','apad=whole_len='+slot,'atrim=end_sample='+slot,'asetpts=N/SR/TB[v'+i+']')
    return chain.join(',')
  })
  filters.push(first.map((_,i)=>'[v'+i+']').join('')+'concat=n='+first.length+':v=0:a=1,pan=stereo|c0=c0|c1=c0[voice]')
  filters.push(...room(first.length,splice,false))
  filters.push('[voice][room]amix=inputs=2:duration=first:normalize=0:dropout_transition=0,atrim=end_sample='+frames(splice)+'[out]')
  mix(first,filters,dest)
}
function verifyWav(file,seconds){
  const data=JSON.parse(run('ffprobe',['-v','error','-show_streams','-of','json',file]).stdout)
  const [stream]=data.streams
  assert.deepEqual([data.streams.length,stream.codec_name,stream.channels,Number(stream.sample_rate),stream.time_base,stream.duration_ts],
    [1,'pcm_s24le',2,rate,'1/48000',frames(seconds)],file)
}
export function createFilmAudio(kind,directory){
  const film=plan(kind),out=resolve(directory)
  mkdirSync(out,{recursive:true})
  const temp=mkdtempSync(join(out,'.timing-'))
  try{
    const prefix=join(temp,'prefix.wav'),tail=join(temp,'reading.wav'),wav=join(temp,'narrated.wav')
    openingAudio(film,prefix)
    verifyWav(prefix,film.splice)
    readingAudio(film,tail)
    verifyWav(tail,readDuration)
    // Concatenate the WAV packets directly to keep the reviewed tail intact.
    const list=join(temp,'audio.ffconcat')
    writeFileSync(list,"ffconcat version 1.0\nfile prefix.wav\nfile reading.wav\n")
    ffmpeg(['-f','concat','-safe','1','-i',list,'-map','0:a:0','-c:a','copy',wav])
    verifyWav(wav,film.seconds)
    const level=levels(wav)
    assert.ok(level.peak<=-1&&Math.abs(level.integrated+17.6)<1,'Unexpected final levels '+JSON.stringify(level))
    writeFileSync(join(temp,'captions.vtt'),webvtt(film))
    writeFileSync(join(temp,'chapters.txt'),metadata(film))
    for(const file of ['captions.vtt','chapters.txt','narrated.wav'])renameSync(join(temp,file),join(out,file))
    return {kind,seconds:film.seconds,samples:frames(film.seconds),chapters:film.sections.length,cues:film.subtitles.length,...level}
  }finally{rmSync(temp,{recursive:true,force:true})}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const [kind,out]=process.argv.slice(2)
  if(!['medicine','visit','complete'].includes(kind)||!out||process.argv.length!==4)throw Error('Usage: node scripts/film/timing.mjs medicine|visit|complete <outdir>')
  console.log(JSON.stringify(createFilmAudio(kind,out)))
}
