import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {nist,opticalChange,result} from '../src/model.js'
import {investigate} from '../src/inquiry.js'
import {verdict} from '../src/ui/guidebook.js'

const request={mode:'optics',filter:'20',year:1977,limit:.05}

test('the 1977 replay explains both changes that round to the 0.05% limit',()=>{
  const report=result(request)
  assert.equal(report.answer,false)
  assert.deepEqual(report.readings.map(r=>opticalChange(r.relativePercent,report.limit)),
    ['0.00','-0.051','0.00','0.00','+0.055'])
  assert.match(verdict(report),/^No\..*0\.05%.*\+0\.055% at 635 nm/)

  const tie=result({...request,limit:.05491488})
  assert.equal(tie.answer,true)
  assert.match(verdict(tie),/^Yes\..*\+0\.05491488% at 635 nm/)
  assert.equal(opticalChange(.6,.6),'+0.60')
  assert.equal(opticalChange(-.05055612,.05055612),'-0.05055612')
})

test('all 285 changes retain their sign and relation to the limit at display precision',()=>{
  for(const {id:filter} of nist.filters)for(const year of nist.years){
    for(const {nm,relativePercent:value} of result({...request,filter,year}).readings){
      const magnitude=Math.abs(value)
      const limits=[0,.05,.1,.25,.5,.6,1,2,100,magnitude,Math.max(0,magnitude-1e-8),magnitude+1e-8]
      for(const limit of limits){
        const label=opticalChange(value,limit)
        const context=filter+'% filter, '+year+', '+nm+' nm, '+limit+'% limit'
        assert.match(label,/^[+-]?\d+\.\d{2,8}$/,context)
        assert.equal(Math.sign(Number(label)),Math.sign(value),context)
        assert.equal(Math.sign(Math.abs(Number(label))-limit),Math.sign(magnitude-limit),context)
      }
    }
  }
})

test('the saved report and first-crossing table agree with the spoken verdict',async()=>{
  // Only stylesheet loading and icon drawing require a browser here.
  const hooks=registerHooks({load(url,context,next){
    return url.endsWith('.css')?{format:'module',source:'',shortCircuit:true}:next(url,context)
  }})
  const before=globalThis.document
  try{
    const {record}=await import('../src/ui/panels.js')
    const {decision}=await import('../src/ui/inquiry.js')
    globalThis.document={createElementNS(){return {setAttribute(){},appendChild(){},outerHTML:''}}}
    const job={id:'M-0001',request,status:'completed',result:result(request),events:[]}
    const report=record(job,false)
    assert.ok(report.includes(verdict(job.result)))
    assert.deepEqual([...report.matchAll(/<td class="warn">([^<]+)/g)].map(m=>m[1]),['-0.051%','+0.055%'])
    job.series={investigation:investigate({mode:'optics',find:'first-crossing',filter:'20',limit:.05})}
    assert.ok(decision(job).includes('<td>1977</td><td>635</td><td>+0.055%</td><td>Outside</td>'))
  }finally{
    hooks.deregister()
    if(before===undefined)delete globalThis.document
    else globalThis.document=before
  }
})
