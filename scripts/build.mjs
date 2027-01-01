import {build} from 'esbuild'
import {copyFileSync, cpSync, existsSync, readdirSync} from 'node:fs'
import {canDictate} from '../server/dictate.mjs'
import {edition} from './study/edition.mjs'

// The bundled panoramas work on their own. Optional higher-resolution faces
// can be placed alongside each panorama under faces/<view>/<side>.jpg.
function cubemaps(room) {
  const root = 'assets/' + room + '/faces'
  if (!existsSync(root)) return {}
  const sides = ['front','right','back','left','up','down']
  return Object.fromEntries(readdirSync(root, {withFileTypes:true})
    .filter(d => d.isDirectory() && /^[a-z]+$/.test(d.name))
    .map(d => [d.name, sides.filter(s => existsSync(root+'/'+d.name+'/'+s+'.jpg'))]))
}
await build({
  entryPoints: ['src/main.js'], bundle:true, format:'esm', target:'es2022',
  define: {
    __CAN_DICTATE__:JSON.stringify(canDictate),
    __LIVE_VOICE__:JSON.stringify(existsSync('.venv-tts/bin/python')),
    __ROOM_NOTES__:JSON.stringify(edition()),
    __STUDY_CUBES__:JSON.stringify(cubemaps('seats')),
    __ROOM_CUBES__:JSON.stringify(cubemaps('360'))
  },
  outdir:'dist', loader:{'.woff2':'file'}, minify:true,
  legalComments:'eof', assetNames:'fonts/[name]', logLevel:'warning'
})
for (const file of ['index.html','pcm.js']) copyFileSync('src/'+file,'dist/'+file)
for (const dir of ['360','seats','voice','lighting']) {
  cpSync('assets/'+dir, 'dist/'+dir, {recursive:true, filter:f=>!f.includes('/.')})
}
await build({entryPoints:['src/setup/screens.js'], bundle:true, format:'esm', target:'es2022', outdir:'dist'})
for (const file of ['screens.html','screens.css','room.jpg']) copyFileSync('src/setup/'+file,'dist/'+file)
