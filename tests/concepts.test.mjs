import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { concepts } from '../src/concepts.js'
import { guide } from '../src/guide.js'
import { result, normalize, nist } from '../src/model.js'
import { Ledger } from '../server/jobs.mjs'
import { bank } from '../server/answers.mjs'
import { rank } from '../server/semantic.mjs'
import { demonstration } from '../scripts/demo-server.mjs'

const byId = Object.fromEntries(concepts.map(card => [card.id, card]))
const textOnly = value => typeof value === 'string' && value.trim() === value &&
  value.length > 0 && !/[<>\u0000-\u001f]/u.test(value)

test('each glossary entry is short, distinct and connected to a room exhibit', () => {
  assert.ok(concepts.length >= 20 && concepts.length <= 28)
  assert.equal(Object.keys(byId).length, concepts.length)
  for (const { id, title, body, target, questions } of concepts) {
    assert.match(id, /^[a-z][a-z0-9-]{0,23}$/)
    assert.ok(textOnly(title) && textOnly(body), id)
    assert.ok(body.split(/\s+/u).length <= 50, title)
    assert.ok(Object.hasOwn(guide, target), title)
    assert.ok(Array.isArray(questions) && questions.length >= 3 && questions.length <= 6, title)
    assert.equal(questions[0], title)
    assert.ok(questions.every(q => textOnly(q) && q.length <= 420), title)
  }
})

test('all citations resolve to indexed evidence, with local files where listed', () => {
  const sources = new Map()
  for (const { id, refs } of concepts) {
    assert.ok(Array.isArray(refs) && refs.length > 0, id)
    assert.equal(new Set(refs).size, refs.length, id)
    for (const ref of refs) {
      assert.match(ref, /^[a-z]+-\d+$/)
      const group = ref.split('-')[0]
      const root = new URL('../references/' + group + '/', import.meta.url)
      if (!sources.has(group)) {
        sources.set(group, JSON.parse(readFileSync(new URL('index.json', root), 'utf8')))
      }
      const matches = sources.get(group).filter(r => r.id === ref)
      assert.equal(matches.length, 1, id + ' refers to ' + ref)
      const source = matches[0]
      assert.ok(source.publisher && source.locator && source.note, ref)
      assert.match(new URL(source.url).protocol, /^https?:$/)
      if (source.local) {
        const file = statSync(new URL(source.local, root))
        assert.ok(file.isFile() && file.size > 0, ref)
      }
    }
  }
})

test('the source browser serves bundled references and links out for publisher copies', async t => {
  const demo = await demonstration()
  t.after(demo.close)
  const records = await demo.req('api/sources')
  const byId = new Map(records.map(record => [record.id, record]))
  assert.equal(byId.size, records.length)
  assert.equal(byId.get('rooms-14').href, null)
  assert.ok(byId.get('atlas-01').href)
  assert.equal(byId.get('primer-01').href, '/references/primer/antibody-example.png')
  assert.equal(byId.get('optics-01').href, '/references/optics/NIST-SP260-116-Tables10abc.pdf')
  assert.equal(byId.get('rooms-14').snapshot.sha256.length, 64)
  for (const {id, url, rights, local, category, href, bytes} of records) {
    assert.equal(new URL(url).protocol, 'https:', id)
    assert.ok(rights, id)
    if (!local) {
      assert.equal(href, null, id)
      assert.equal(bytes, null, id)
      continue
    }
    assert.equal(href, '/references/' + category + '/' + encodeURIComponent(local), id)
    const res = await fetch(new URL(href, demo.url), {method:'HEAD', redirect:'error'})
    assert.equal(res.status, 200, id)
    assert.ok(bytes > 0, id)
    assert.equal(Number(res.headers.get('content-length')), bytes, id)
  }
})

test('each prompt matches its own concept without taking an existing question', async () => {
  const integrated = bank.filter(entry => entry.id.startsWith('concept/'))
  assert.equal(integrated.length, concepts.length)
  const seen = new Set()
  for (const { id, questions } of concepts) {
    const intent = 'concept/' + id
    const entry = integrated.find(item => item.id === intent)
    assert.ok(entry, intent)
    for (const question of questions) {
      const key = question.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}%]+/gu, ' ').trim()
      assert.ok(!seen.has(key), question)
      seen.add(key)
      assert.ok(entry.questions.includes(question), question)
      // Asking the real matcher catches normalization and scope collisions.
      const match = await rank(question, bank)
      assert.equal(match.id, intent, question)
      assert.equal(match.engine, 'exact', question)
    }
  }
})

test('the worked examples agree with the historical data and the simulation', () => {
  const glass = result(normalize({ mode: 'optics', year: 1992, filter: '10', limit: 0.5 }))
  assert.equal(nist.setNumber, 100)
  assert.equal(glass.referenceYear, 1974)
  assert.equal(glass.readings.length, 5)
  assert.deepEqual(glass.largest, { nm: 635, percent: 10.06, baseline: 10, points: 0.06, relativePercent: 0.6 })
  for (const { nm, percent } of glass.readings.slice(0, 2)) {
    assert.ok(byId.nominal.body.includes(percent.toFixed(2) + '% at ' + nm + ' nm'))
  }
  for (const n of ['10.00%', '10.06%', '0.06 percentage points', '0.60%']) {
    assert.ok(byId.points.body.includes(n), n)
  }
  assert.equal(glass.answer, false)
  assert.equal(result(normalize({ mode: 'optics', year: 1992, filter: '10', limit: 0.6 })).answer, true)
  const water = result(normalize({ mode: 'water', length: 1 }))
  assert.equal(water.readings[0].nm, 400)
  assert.equal(water.readings.at(-1).nm, 700)
  const red = water.readings.find(r => r.nm === 650)
  assert.ok(byId.model.body.includes(Math.round(red.percent) + '%'))
  assert.equal(result(normalize({ mode: 'archive' })).answer, null)
})

test('repeating a request keeps separate run IDs, events and equal results', () => {
  let now = 0
  const ledger = new Ledger(':memory:', () => now)
  try {
    const first = ledger.create({ mode: 'optics' })
    assert.ok(byId.runid.body.includes(first.id))
    ledger.action(first.id, { action: 'pause' })
    ledger.action(first.id, { action: 'resume' })
    now += 120000
    const a = ledger.get(first.id)
    const next = ledger.create(first.request)
    now += 120000
    const b = ledger.get(next.id)
    assert.notEqual(a.id, b.id)
    assert.ok(a.events.some(e => e.type === 'pause'))
    assert.ok(!b.events.some(e => e.type === 'pause'))
    assert.equal(a.status, 'completed')
    assert.deepEqual(a.result, b.result)
  } finally {
    ledger.close()
  }
})
