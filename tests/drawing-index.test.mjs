import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {guide} from '../src/guide.js'
import {productFor} from '../src/products.js'
import {build as glassware} from '../src/scene/glass.js'
import {atlas} from '../src/ui/drawing-index.js'

// Keys captured from the room and independently checked against the part
// viewer. Keep the fixture local so a clean checkout needs no browser dump.
const parts={
  'room/0':'light tiles diffuser grille detector sensor blind window switch floor',
  'partition/0':'door sidelight trunking power floor',
  'bench/0':'power trunking shelves cabinet castor support romero',
  'bench/1':'power trunking cabinet castor support romero',
  'bench/2':'power trunking dataoutlet shelves cabinet castor support romero',
  'bench/3':'support',
  'bench/4':'power',
  'island/0':'power spine rail cabinet castor support island',
  'sink/0':'tap bowl dry handle drain deck base',
  'desk/0':'imac keyboard mouse jotter maul desktop power',
  'ppe/0':'howie rush dispenser',
  'terminal/0':'ipad',
  'chair/0':'seat castor',
  'microscope/0':'ds100 head objectives stage focus',
  'scope/0':'eyepieces objective platform',
  'balance/0':'pan shield readout cell',
  'centrifuge/0':'faceplate',
  'screen/0':'panel pedestal',
  'carousel/0':'research carousel',
  'tubes/0':'tray tube',
  'reader/0':'g5 samplewheel console',
  'rack/0':'case holder stand maul jotter',
  'filter/0':'holder',
  'water/0':'dr6000 chart r1',
  'arm/0':'hand finger collar emblem forearm elbow shoulder base plinth boot',
  'fridge/0':'clips arches address pull trim jamb door',
  'incubator/0':'panel keys handle latch pane liner'
}
const owner=row=>row.id+'/'+row.which
const address=row=>owner(row)+'/'+row.key
const exteriors=atlas.filter(row=>row.key==='')

test('all 119 isolated parts point to the exact exhibit and instance in the room',()=>{
  const expected=Object.entries(parts).flatMap(([base,keys])=>keys.split(' ').map(key=>base+'/'+key))
  assert.equal(expected.length,119)
  assert.deepEqual(atlas.filter(row=>row.key).map(address).sort(),expected.sort())
})

test('all 28 defaults and the distinct furniture variants appear once',()=>{
  const defaults=exteriors.filter(row=>row.which===0).map(row=>row.id)
  assert.equal(defaults.length,28)
  assert.deepEqual(defaults.sort(),Object.keys(guide).sort())
  const extra=exteriors.filter(row=>row.which>0&&!['bottles','glass','tubes'].includes(row.id))
  assert.deepEqual(extra.map(owner).sort(),[
    'bench/1','bench/2','bench/3','bench/4',
    'drawer/1','drawer/2','drawer/3','incubator/1',
    'island/1','island/2','island/3','stool/1'
  ])
})

test('the 179 titles are unique and every group of parts follows its own exterior',()=>{
  assert.equal(atlas.length,179)
  const seen=new Set(),titles=new Set(),sections=new Set()
  let section,exterior
  for(const row of atlas){
    const tag=address(row)
    assert.ok(Object.hasOwn(guide,row.id)&&Number.isInteger(row.which)&&row.which>=0,tag)
    assert.ok(!seen.has(tag),tag)
    seen.add(tag)
    assert.ok(row.title.trim()&&row.title===row.title.trim(),tag)
    const title=row.title.toLowerCase()
    assert.ok(!titles.has(title),title)
    titles.add(title)
    if(section!==row.section){
      section=row.section
      assert.ok(section.trim()&&!sections.has(section),section)
      sections.add(section)
      exterior=null
    }
    if(row.key==='')exterior=owner(row)
    else assert.equal(owner(row),exterior,tag)
  }
})

test('bottle colors, vessel fills and all four rack layouts match the selected room objects',async()=>{
  // Keep the real scene registration order and materials. Only the artwork
  // needs a canvas, so these checks run without WebGL or a browser.
  const before=globalThis.document,items=new Map()
  try{
    const ink={
      createRadialGradient:()=>({addColorStop(){}}),save(){},restore(){},translate(){},
      fillRect(){},fillText(){},beginPath(){},closePath(){},lineTo(){},fill(){}
    }
    globalThis.document={createElement:()=>({getContext:()=>ink})}
    await glassware({
      scene:new Scene(),action(){},update(){},
      exhibit(id,object){
        if(!items.has(id))items.set(id,[])
        items.get(id).push(object)
      }
    })
  }finally{
    if(before===undefined)delete globalThis.document
    else globalThis.document=before
  }
  const tints={'009db3':'teal','9bd4dc':'pale blue',f1a224:'gold'}
  const colors={'1956b8':'blue',f4f3e7:'white',f9bd29:'yellow'}
  function variant(id,item){
    if(id==='tubes'){
      const grid=item.getObjectByName('Moulded nylon grid and slotted foot')
      const count=item.children.filter(c=>c.name.startsWith('Glass tube ')).length
      const color=colors[grid.material.color.getHexString()]
      // The white pair have equal counts but sit on opposite aisles.
      const words=[color,count+' tubes']
      if(color==='white')words.push(item.position.x<0?'west':'island')
      return words
    }
    const ml=parseInt(item.name,10)+' mL'
    const key=productFor(id,item).key
    if(id==='bottles')return [ml,key==='amber'?'amber':'clear','bottle']
    const fill=item.getObjectByName('Water tint')||item.getObjectByName('Illustrative water surface')
    return [ml,key,fill?tints[fill.material.color.getHexString()]+' fill':'']
  }
  for(const id of ['bottles','glass','tubes']){
    const models=items.get(id),selected=exteriors.filter(row=>row.id===id)
    const expected=new Set(models.map(o=>variant(id,o).join('/')))
    const actual=new Set()
    for(const row of selected){
      const item=models[row.which]
      assert.ok(item,address(row))
      const words=variant(id,item)
      actual.add(words.join('/'))
      const title=row.title.toLowerCase()
      for(const word of words.filter(Boolean))assert.ok(title.includes(word.toLowerCase()),address(row)+' '+row.title)
      if(id==='glass')assert.equal(title.includes('fill'),Boolean(words[2]),address(row))
    }
    assert.equal(selected.length,expected.size,id)
    assert.deepEqual(actual,expected,id)
  }
})
