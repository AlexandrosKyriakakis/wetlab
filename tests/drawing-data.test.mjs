import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Scene} from 'three'
import {published} from '../src/ui/drawing-data.js'
import {atlas} from '../src/ui/drawing-index.js'
import {build as glassware} from '../src/scene/glass.js'
import {details as instrumentParts} from '../src/scene/details-instruments.js'

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
const signature=({ref,axes,expected})=>[ref,axes.join(' '),expected.join(' × ')].join(' / ')
const figures=(...args)=>published(...args).map(signature)

test('every audited reference span has a drawing, with source values in the published axis order',t=>{
  // Source IDs, axis order and millimetres from the exterior scale audit.
  const rowsFromAudit=read('tests/fixtures/dimensions.txt').trim().split(/\r?\n/)
  const expected=new Set(rowsFromAudit)
  assert.equal(expected.size,rowsFromAudit.length)
  const count=rowsFromAudit.reduce((n,line)=>n+line.split(' / ')[1].split(' ').length,0)
  assert.equal(count,134)
  // Exercise the same choices as the drawing index. A number available only
  // by passing an unlisted part or variant should not count as coverage.
  const views=atlas.map(({id,which,key})=>published(id,which,key))
  const rows=views.flat()
  const found=new Set(), sources=new Set()
  for(const row of rows){
    const {title,axes,expected:values,ref,note}=row
    assert.ok(title.length>0&&note.length>0)
    assert.ok(values.every(n=>Number.isFinite(n)&&n>0),title)
    assert.equal(values.length,axes.length,title)
    sources.add(ref)
    // The audit groups clear and amber bottles by outside size under
    // glass-01. The amber catalogue is also named above that table.
    const sig=signature(ref==='glass-20'?{...row,ref:'glass-01'}:row)
    assert.ok(expected.has(sig),sig)
    if(ref!=='glass-20')found.add(sig)
  }
  assert.deepEqual(found,expected)
  for(const ref of sources){
    const records=JSON.parse(read('references/'+ref.split('-')[0]+'/index.json'))
    assert.equal(records.filter(row=>row.id===ref).length,1,ref)
  }
  t.diagnostic(`${count} nominal dimensions in ${found.size} audit rows from ${sources.size} sources. ${views.filter(v=>v.length).length} of ${views.length} drawing views have reference figures.`)
})

test('every portable glass item resolves to its exact variant in scene registration order',async()=>{
  // Only ink and contact shadows use the stub canvas. Instantiate the scene
  // to detect insertions and reordering even when the size totals stay equal.
  const exhibits=new Map(), before=globalThis.document
  const ink={
    createRadialGradient:()=>({addColorStop(){}}),
    save(){},restore(){},translate(){},fillRect(){},fillText(){},
    beginPath(){},closePath(){},lineTo(){},fill(){}
  }
  try{
    globalThis.document={createElement:()=>({getContext:()=>ink})}
    await glassware({
      scene:new Scene(),action(){},update(){},
      exhibit(id,object){
        if(!exhibits.has(id))exhibits.set(id,[])
        exhibits.get(id).push(object)
      }
    })
  }finally{
    if(before===undefined)delete globalThis.document
    else globalThis.document=before
  }
  const sizes={
    bottles:{100:[56,100],250:[70,138],500:[86,176],1000:[101,225]},
    beaker:{100:[50,72],250:[70,97],400:[80,113],500:[85,118]},
    flask:{100:[64,105],250:[85,140],500:[105,175]}
  }
  for(const id of ['bottles','glass','cylinder','tubes']){
    const objects=exhibits.get(id)
    for(const [i,obj] of objects.entries()){
      const rows=published(id,i)
      if(id==='tubes'){
        const heights=new Set(obj.children.filter(o=>o.name.startsWith('Glass tube '))
          .map(o=>/ (A2|[D-F]\d+)$/.test(o.name)?150:100))
        assert.deepEqual(rows.filter(r=>r.ref==='glass-05').map(r=>r.expected[1]),[...heights].sort())
        assert.deepEqual(rows.find(r=>r.ref==='glass-06').expected,[248,127,70])
        continue
      }
      assert.equal(rows.length,1,id+' '+i)
      if(id==='cylinder'){
        assert.deepEqual(figures(id,i),['glass-04 / Ø H / 29 × 256'])
        continue
      }
      const ml=parseInt(obj.name,10)
      const kind=id==='bottles'?id:obj.name.endsWith('flask')?'flask':'beaker'
      const amber=obj.getObjectByName('Borosilicate body')?.material.name==='SIMAX amber'
      const ref=kind==='flask'?'glass-03':kind==='beaker'?'glass-02':amber?'glass-20':'glass-01'
      assert.equal(rows[0].ref,ref,id+' '+i)
      assert.equal(parseInt(rows[0].title,10),ml)
      assert.deepEqual(rows[0].expected,sizes[kind][ml],id+' '+i)
    }
    assert.deepEqual(published(id,objects.length),[])
  }
  const isolated=instrumentParts(exhibits)
  assert.deepEqual(isolated.map(row=>row.node.name),['Empty tube rack','Glass tube A2'])
  assert.deepEqual(isolated.flatMap(r=>figures(r.id,r.which,r.key)),[
    'glass-06 / W D H / 248 × 127 × 70','glass-05 / Ø H / 16 × 150'
  ])
})

test('nested studies distinguish instrument bodies, mounts, screen areas and loose accessories',()=>{
  assert.deepEqual(figures('screen',0,'panel'),['instruments-07 / W D H / 538.64 × 50.03 × 314.23'])
  assert.deepEqual(figures('screen',0,'pedestal'),['instruments-07 / D / 181.75'])
  assert.deepEqual(figures('microscope',0,'ds100'),['polarizing-04 / W D H / 120 × 74 × 75'])
  assert.deepEqual(figures('balance',0,'pan'),['instruments-01 / Ø / 90'])
  assert.deepEqual(figures('reader',0,'g5'),['optics-05 / W D H / 376 × 347 × 218','optics-07 / Diagonal / 177.8'])
  assert.deepEqual(figures('reader',0,'console'),['optics-15 / W D H / 359.9 × 12 × 226.8','optics-15 / W H / 344.16 × 193.59'])
  assert.deepEqual(figures('water',0,'chart'),figures('terminal',0,'ipad'))
  assert.equal(published('water',0,'dr6000').length,2)
  assert.deepEqual(figures('filter',0,'holder'),['optics-02 / W D H / 12.7 × 12.7 × 57.15'])
  assert.deepEqual(figures('rack',0,'holder'),figures('filter',0,'holder'))
  assert.deepEqual(figures('rack',0,'maul'),figures('desk',0,'maul'))
  assert.deepEqual(figures('fridge',0,'clips'),['cabinets-14 / W D H / 180 × 245 × 160'])
  assert.deepEqual(published('fridge').map(r=>r.ref),['cabinets-01','cabinets-14','glass-20','glass-01'])
  assert.deepEqual(figures('incubator',1),['casework-04 / H / 110'])
})

test('identical part names on different owners resolve independently',()=>{
  assert.deepEqual(figures('partition',0,'trunking'),['rooms-13 / D H / 50 × 167'])
  assert.deepEqual(figures('bench',0,'trunking'),['casework-22 / D H / 50 × 167'])
  assert.deepEqual(figures('bench',4),['casework-23 / W H / 146 × 86'])
  assert.deepEqual(figures('island',0,'castor'),['casework-04 / H / 110'])
  const drawer='casework-04 / W D H / 600 × 550 × 790'
  assert.ok(figures('island').includes(drawer))
  assert.deepEqual([0,1,2].map(i=>figures('bench',i).includes(drawer)),[true,false,false])
  assert.ok(figures('bench',2).includes('casework-02 / W D H / 500 × 400 × 250'))
  for(const args of [
    ['bench',0,'cabinet'],['bench',3],['bench',5],['drawer'],['island',1],['chair',0,'castor'],
    ['partition',0,'door'],['room',0,'grille'],['sink',0,'handle'],['microscope',0,'focus'],
    ['fridge',0,'door'],['incubator',0,'panel'],['balance',0,'cell'],['tubes',1,'tube'],
    ['carousel',0,'carousel'],['water',0,'r1'],['arm'],['arm',0,'base'],['desk',0,'jotter'],
    ['unknown'],['glass',-1],['desk',1],['bench',0,'toString'],['__proto__']
  ])assert.deepEqual(published(...args),[],args.join('/'))
})

test('a caller can rearrange drawing labels without mutating the shared catalogue',()=>{
  const rows=published('screen')
  rows[0].axes.reverse()
  rows[0].expected[0]=0
  rows[0].note=''
  rows.pop()
  assert.deepEqual(figures('screen'),['instruments-07 / W D H / 538.64 × 50.03 × 314.23','instruments-07 / D / 181.75'])
  assert.ok(published('screen',0,'panel')[0].note)
})
