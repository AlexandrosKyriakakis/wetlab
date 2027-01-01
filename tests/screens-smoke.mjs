// Run after npm run build and npx playwright install chromium.
// Each page creates its own WebGL context in one browser profile.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {chromium} from 'playwright'
import {demonstration} from '../scripts/demo-server.mjs'
import {leadScreen} from '../src/panorama/row.js'

const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH,
  args:process.platform==='darwin'?['--use-angle=metal']:['--enable-unsafe-swiftshader']
})
let demo
try{
  demo=await demonstration()
  for(const screens of [2,5]){
    const ctx=await browser.newContext({viewport:{width:800,height:450}})
    const session=randomUUID(),errors=[]
    ctx.setDefaultTimeout(60000)
    const pages=await Promise.all(Array.from({length:screens},async(_,i)=>{
      const page=await ctx.newPage()
      page.on('pageerror',e=>errors.push(e.message))
      const query=new URLSearchParams({screens,screen:i+1,session,probe:1})
      await page.goto(demo.url+'?'+query)
      await page.waitForFunction(n=>{
        const s=window.monetaPano?.stats()
        return s?.ready&&s.frames>0&&s.links.length===n
      },screens)
      return page
    }))
    const lead=pages[leadScreen(screens)-1],edge=pages.at(-1)
    const stats=page=>page.evaluate(()=>window.monetaPano.stats())
    const initial=await stats(lead)
    const states=await Promise.all(pages.map(stats))
    assert.equal(initial.role,'center')
    assert.equal(new Set(states.map(s=>s.projected.join(','))).size,screens)
    await edge.keyboard.down('ArrowLeft')
    await lead.waitForFunction(eye=>monetaPano.stats().eye.some((v,i)=>Math.abs(v-eye[i])>.04),initial.eye)
    await edge.keyboard.up('ArrowLeft')
    await edge.mouse.move(400,225)
    await edge.mouse.wheel(0,-120)
    await lead.waitForFunction(fov=>monetaPano.stats().coverage.horizontal<fov,initial.coverage.horizontal)
    const moved=await stats(lead)
    await Promise.all(pages.map(p=>p.waitForFunction(({eye,coverage})=>{
      const state=monetaPano.stats()
      return state.eye.every((v,i)=>Math.abs(v-eye[i])<1e-6)&&state.coverage.horizontal===coverage.horizontal
    },moved)))
    await lead.keyboard.press('p')
    await lead.locator('#panoCal [data-testgrid]').click()
    await Promise.all(pages.map(p=>p.locator('#panoGridTest canvas').waitFor()))
    await edge.keyboard.press('Escape')
    await lead.locator('#panoCal [data-zoom]').click()
    await edge.waitForFunction(fov=>!monetaPano.stats().grid&&Math.abs(monetaPano.stats().coverage.horizontal-fov)<1e-6,initial.coverage.horizontal)
    assert.deepEqual(errors,[])
    await ctx.close()
    console.log(screens+' windows synced camera, keyboard, wheel, grid and reset.')
  }
}finally{
  await Promise.all([browser.close(),demo?.close()])
}
