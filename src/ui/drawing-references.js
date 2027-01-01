import {published} from './drawing-data.js'
import {guide} from '../guide.js'

// Some details use the same geometry or reference family as their owner.
// Prefer the original photo of the particular part whenever we have one.
const subjects={
 'room/blind':'rooms-18 rooms-21 rooms-17',
 'room/tiles':'rooms-06 rooms-17 rooms-15',
 'room/diffuser':'rooms-19 rooms-17 rooms-15',
 'room/grille':'rooms-20 rooms-17 rooms-15',
 'partition/door':'rooms-04 rooms-16 rooms-14',
 'partition/sidelight':'rooms-04 rooms-02 rooms-14',
 'partition/trunking':'rooms-13 rooms-16 rooms-04',
 'partition/power':'casework-24 casework-23 rooms-16',
 'terminal/ipad':'office-10 office-15 office-04',
 'ppe/howie':'office-06',
 'ppe/rush':'office-19 office-08',
 'ppe/dispenser':'office-18 office-07',
 'desk/keyboard':'office-11 office-16 office-02',
 'desk/mouse':'office-12 office-17 office-25 office-26 office-03',
 'desk/maul':'office-23 optics-01',
 'desk/jotter':'office-27 office-24',
 'desk/power':'casework-24 casework-23',
 'incubator/1':'casework-04 casework-11 rooms-14',
 'bench/4':'casework-24 casework-23',
 'rack/0':'optics-03 optics-01 optics-02 office-23',
 'rack/maul':'optics-01 office-23',
 'rack/jotter':'office-27 office-24',
 'reader/g5':'optics-04 optics-05 optics-06 optics-07',
 'reader/samplewheel':'optics-20 optics-19 optics-04',
 'reader/console':'optics-16 optics-17 optics-18 optics-01',
 'balance/readout':'visuals-02 visuals-03',
 'water/dr6000':'water-05 water-07 water-08 water-09',
 'water/r1':'water-10 water-11 water-12'
}
export function sourcesFor({id,which=0,key='',part}){
  let refs=subjects[id+'/'+(key||which)]
  if(!key&&(id==='glass'||id==='bottles')){
    const [row]=published(id,which,'')
    if(row?.ref==='glass-20')refs='glass-20 glass-21'
    if(row?.ref==='glass-01')refs=row.title.startsWith('1000 ')?'glass-01 glass-24 glass-25 glass-22':
      row.title.startsWith('100 ')?'glass-01 glass-23 glass-25 glass-22':'glass-01 glass-25 glass-22'
    if(row?.ref==='glass-02')refs='glass-02 glass-08'
    if(row?.ref==='glass-03')refs=row.title.startsWith('100 ')?'glass-03 glass-12 glass-11':'glass-03 glass-11 glass-12'
  }
  return refs?refs.split(' '):part?.refs?.length?part.refs:guide[id].sources
}

// Show the underside of ceiling fixtures, and the back of the door lining.
// A full cycle includes the four upper and four lower corners of the box.
export function cornerFor({id,key},turn=0){
  const low=id==='room'&&['light','diffuser','grille','detector','sensor'].includes(key)
  const back=id==='incubator'&&key==='liner'
  const [x,z]=[[1,1],[1,-1],[-1,-1],[-1,1]][(turn+Number(back))%4]
  return [x,low!==(turn>=4)?-1:1,z]
}
