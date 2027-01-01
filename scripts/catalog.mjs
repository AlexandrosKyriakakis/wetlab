// Build the source register from the same category indexes as /api/sources.
// No internet requests. Run with --check to detect changes without writing files.
import { readFileSync, readdirSync, existsSync, lstatSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../references/', import.meta.url))
const check = process.argv.includes('--check')
const topics = {
  rooms: 'Lab interiors', casework: 'Benches and furniture', cabinets: 'Storage and incubation',
  robot: 'Robotic arm', optics: 'Optics', water: 'Water', glass: 'Glassware',
  instruments: 'Instruments', office: 'Observation room', materials: 'Surface materials',
  evidence: 'Discovery evidence', oncology: 'Cancer study reading', primer: 'Medicine illustrations', atlas: 'Anatomy and tissue images', guide: 'Lab concepts', carousel:'Carousel', polarizing:'Polarizing microscope', visuals:'Equipment photos', audio:'Room sounds'
}
const groups = new Map(), ids = new Set(), paths = new Set()
const columns = ['id','category','url','publisher','local_path','locator','title','use_note',
  'rights','bytes','sha256','type','page_url','source_file','source_bytes','source_sha256']
const categories = readdirSync(root, {withFileTypes:true}).filter(d => d.isDirectory() &&
  existsSync(join(root, d.name, 'index.json'))).map(d => d.name)
for (const category of new Set([...Object.keys(topics), ...categories.sort()])) {
  if (!categories.includes(category)) continue
  assert.match(category, /^[a-z0-9-]+$/)
  const folder = join(root, category)
  const items = JSON.parse(readFileSync(join(folder,'index.json'), 'utf8'))
  assert(Array.isArray(items) && items.length, 'Empty category ' + category)
  groups.set(category, items.map(item => {
    const {id, title, type, local, publisher, note, locator, rights, url, pageUrl = ''} = item
    assert.match(id, new RegExp('^' + category + '-[0-9]+$'))
    assert(!ids.has(id), 'Duplicate ID ' + id)
    ids.add(id)
    for (const text of [title, type, publisher, note, locator, rights, url]) {
      assert(typeof text === 'string' && text.trim(), 'Missing metadata for ' + id)
    }
    for (const address of [url, pageUrl].filter(Boolean)) {
      const parsed = new URL(address)
      assert(/^https?:$/.test(parsed.protocol) && !parsed.username && !parsed.password,
        'Invalid public URL for ' + id)
    }
    assert.equal(typeof local, 'string', 'Missing local field for ' + id)
    let local_path = '', bytes = '', sha256 = ''
    if (local) {
      assert(!/[\/\\\x00-\x1f]/.test(local) && !['.', '..'].includes(local), 'Invalid name ' + id)
      const path = join(folder, local)
      assert(lstatSync(path).isFile(), 'Expected regular file for ' + id)
      local_path = 'references/' + category + '/' + local
      assert(!paths.has(local_path), 'Duplicate file ' + local_path)
      paths.add(local_path)
      const file = readFileSync(path)
      bytes = file.length
      sha256 = createHash('sha256').update(file).digest('hex')
      if (item.bytes != null) assert.equal(item.bytes, bytes, 'Size mismatch for ' + id)
      if (item.sha256) assert.equal(item.sha256.toLowerCase(), sha256, 'Checksum mismatch for ' + id)
    }
    const source = item.snapshot ?? (local && {file:local, bytes, sha256})
    if (source) {
      assert.match(source.file, /^[A-Za-z0-9_][A-Za-z0-9_. -]*$/, 'Invalid source file for ' + id)
      assert(Number.isSafeInteger(source.bytes) && source.bytes > 0, 'Invalid size for ' + id)
      assert.match(source.sha256, /^[a-f0-9]{64}$/, 'Invalid source fingerprint for ' + id)
    }
    return {id, category, url, publisher, local_path, locator, title, use_note:note,
      rights, bytes, sha256, type, page_url:pageUrl,
      source_file:source?.file ?? '', source_bytes:source?.bytes ?? '', source_sha256:source?.sha256 ?? ''}
  }))
}
const rows = [...groups.values()].flat()
assert(rows.length, 'Missing reference indexes')
const saved = rows.filter(r => r.source_file).length
const web = new Set(rows.map(r => r.url.split('#')[0])).size
const size = rows.reduce((total,row) => total + Number(row.bytes),0)
const total = rows.length, local = paths.size
const summary = total + ' records in ' + groups.size + ' collections. ' +
  local + ' local files (' + (size / 1048576).toFixed(1) + ' MiB) and ' +
  (total - local) + ' links without a local copy.'

// Protect spreadsheet readers even when they trim whitespace or normalize full-width symbols.
function cell(value) {
  const text = String(value)
  const unsafe = /^[\t\r\n]|^[\s\p{Cf}]*[=+@-]/u.test(text.normalize('NFKC'))
  return '"' + (unsafe ? "'" : '') + text.replaceAll('"','""') + '"'
}
const csv = [columns.join(','), ...rows.map(r => columns.map(c => cell(r[c])).join(','))]
  .join('\n') + '\n'

const escape = s => s.replace(/[\r\n]+/g,' ').replace(/[\\|[\]<>*]/g, '\\$&')
const href = s => s.replace(/[()|<>\s]/gu, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())
const name = c => topics[c] || c
const md = [
  '# Wetlab source catalog', '', '**' + summary + '**', '',
  'Choose a collection below or open the [complete CSV](catalog.csv) to search by publisher, page or source ID. The [column definitions](FORMAT.md) explain the fields. See the [library guide](README.md) for datasets and credit information.', '',
  'A linked title opens the original source. A linked file path opens the local copy, which may be an excerpt. The records point to ' + web + ' distinct source URLs after removing page and section fragments. One publication can supply several images or tables.', '',
  'The original collection includes ' + saved + ' saved files and ' + (total-saved) + ' citations collected as links. The CSV identifies the saved files by name and checksum, including those available here only through publisher links.', '',
  '## Find a collection', '',
  '| Collection | Records | Local files | Links only | Metadata |',
  '| --- | ---: | ---: | ---: | --- |'
]
for (const [category, entries] of groups) {
  const count = entries.filter(r => r.local_path).length
  const slug = name(category).toLowerCase().replaceAll(' ', '-')
  const index = '[references/' + category + '/index.json](' + category + '/index.json)'
  md.push('| [' + name(category) + '](#' + slug + ') | ' + entries.length + ' | ' + count +
    ' | ' + (entries.length - count) + ' | ' + index + ' |')
}
md.push('| **Total** | **' + total + '** | **' + local + '** | **' + (total-local) + '** | [CSV](catalog.csv) |')
for (const [category, entries] of groups) {
  md.push('', '## ' + name(category), '', '| ID | Original source | Local file |','| --- | --- | --- |')
  for (const r of entries) {
    const copy = r.local_path ? '[' + escape(r.local_path) + '](' +
      href(r.local_path.slice('references/'.length)) + ')' : r.source_file ? 'Publisher link' : 'Link only'
    md.push('| ' + r.id + ' | [' + escape(r.title) + '](' + href(r.url) + ') | ' + copy + ' |')
  }
  md.push('', '[Back to collections](#find-a-collection)')
}
const files = {'SOURCES.md':md.join('\n') + '\n','catalog.csv':csv}
for (const [name, content] of Object.entries(files)) {
  const filename = join(root, name)
  if (check) assert(readFileSync(filename, 'utf8') === content, name + ' needs regeneration')
  else writeFileSync(filename, content)
}
console.log((check ? 'Verified ' : 'Indexed ') + summary + ' ' + size + ' bytes.')
