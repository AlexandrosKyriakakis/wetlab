import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeCamera,cameraDefaults,cameraValue} from '../src/comfort.js'
test('Visitor preferences recover from partial, non-numeric and out-of-range data',()=>{
  for(const stale of [undefined,null,42,'',[],{eye:NaN,walk:Infinity,turn:'low'}]){
    assert.deepEqual(normalizeCamera(stale),cameraDefaults)
  }
  assert.deepEqual(normalizeCamera({walk:301,eye:16,turn:79,server:true}),{walk:200,eye:115,turn:80})
  assert.deepEqual(normalizeCamera({turn:259,eye:600,walk:-6}),{walk:50,eye:205,turn:200})
  assert.equal(cameraValue('walk',155),'1.55 m/s')
  assert.equal(cameraValue('eye',162),'162 cm')
  assert.equal(cameraValue('turn',100),'100%')
})
