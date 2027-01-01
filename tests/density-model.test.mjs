import {test} from 'node:test'
import assert from 'node:assert/strict'
import {densityAt, normalize, result} from '../src/model.js'
import {verdict} from '../src/ui/guidebook.js'

// Independent fixed-point evaluation of NISTIR 7383 (2013), GLP 10, p. 4,
// Eq. 1. See water-04 in references/water/index.json. Each coefficient
// is scaled by 10^6. Keep the ratio exact until rounding to 10^-6 kg/m³,
// equivalent to 10^-7 g for the exhibit's 100 mL. Eq. 2 is for dissolved air.
function referenceUnits(celsius) {
  const scale = 1_000_000n
  const t = BigInt(celsius) * scale
  const [a1,a2,a3,a4,a5] = [-3_983_035n, 301_797_000n, 522_528_900_000n, 69_348_810n, 999_974_950n]
  const numerator = (t + a1) ** 2n * (t + a2)
  const denominator = a3 * (t + a4) * scale
  return Number((a5 * (denominator - numerator) + denominator / 2n) / denominator)
}

const units = Array.from({length:41}, (_,t) => referenceUnits(t))
const run = (first,second) => result(normalize({mode:'density',first,second}))

test('density requests default each case independently and reject out-of-domain or extra inputs',()=>{
  assert.deepEqual(normalize({mode:'density'}), {mode:'density',first:4,second:30})
  assert.deepEqual(normalize({mode:'density',first:0}), {mode:'density',first:0,second:30})
  assert.deepEqual(normalize({mode:'density',second:40}), {mode:'density',first:4,second:40})
  for (const key of ['first','second']) {
    for (const input of [-1,41,0.5,39.99,Infinity,NaN,null,true,'4',[4],{}]) {
      assert.throws(()=>normalize({mode:'density',[key]:input}), {status:400})
    }
  }
  assert.throws(()=>normalize({mode:'density',volumeML:200}), {status:400})
})

test('air-free water agrees with Eq. 1 at each whole degree, peaking at 4 °C on this grid',()=>{
  for (const [celsius,u] of units.entries()) {
    assert.deepEqual(densityAt(celsius), {celsius,kgM3:u/1e6,grams:u/1e7})
  }
  assert.deepEqual([units[0],units[4],units[20],units[40]], [999842826,999974948,998206746,992215209])
  assert.equal(units.indexOf(Math.max(...units)),4)
  const r = run(4,30)
  assert.equal(r.volumeML,100)
  assert.ok(r.sources.includes('water-04'))
  assert.match(r.notice,/air-free/i)
})

test('all 1,681 ordered comparisons use B minus A and preserve the sign in the verdict',()=>{
  for (const [first,a] of units.entries()) for (const [second,b] of units.entries()) {
    const r = run(first,second)
    const label = first + ' → ' + second + ' °C'
    assert.deepEqual(r.readings,[densityAt(first),densityAt(second)],label)
    assert.equal(r.deltaGrams,(b-a)/1e7,label)
    assert.equal(r.answer,b>a,label)
    const line = verdict(r)
    assert.match(line,b>a ? /^Yes\b/ : /^No\b/,label)
    if (a===b) {
      assert.match(line,/equal mass/i,label)
      assert.doesNotMatch(line,/heavier|more mass/i,label)
    } else {
      assert.match(line,b>a ? /Case B (has|is)/ : /Case A (has|is)/,label)
      assert.doesNotMatch(line,/\b0\.0000 (g|milligrams)\b/,label)
    }
  }
})

test('different temperatures can display equal four-place masses and still have a signed difference',()=>{
  for (const [a,b,display,mg] of [[2,6,'99.9943','0.0240'],[3,5,'99.9967','0.0376']]) {
    for (const r of [run(a,b),run(b,a)]) {
      assert.deepEqual(r.readings.map(x=>x.grams.toFixed(4)),[display,display])
      const line = verdict(r)
      assert.ok(line.includes(mg + ' milligrams'))
      assert.match(line,/round|precision/i)
    }
  }
  // The actual difference is about 0.182650034 g, just above the half-way point.
  assert.match(verdict(run(22,29)),/0\.1827 g/)
})
