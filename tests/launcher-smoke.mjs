// Exercise the normal setup links without debug flags or a preselected session.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {demonstration} from '../scripts/demo-server.mjs'

const browser = await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH,
  args:process.platform==='darwin'?['--use-angle=metal']:['--enable-unsafe-swiftshader']
})
let demo
try {
  demo = await demonstration()
  const ctx = await browser.newContext({viewport:{width:1120,height:840}})
  const errors = []
  ctx.setDefaultTimeout(60000)
  ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)))
  ctx.on('response',r=>{if (r.status() >= 400) errors.push(r.status()+' '+new URL(r.url()).pathname)})
  const setup = await ctx.newPage()
  await setup.goto(demo.url+'screens.html')
  const count = setup.locator('#count')
  await setup.locator('#views .lead').waitFor()
  if(process.env.TEST_SHOTS) await setup.screenshot({path:process.env.TEST_SHOTS+'/launcher.png',fullPage:true})
  assert.equal(await setup.locator('.view').count(),3)
  await count.fill('1')
  assert.equal(await setup.locator('.lead').getAttribute('href'),'/')
  await count.fill('0')
  assert.equal(await setup.locator('.view').count(),0)
  await count.fill('33')
  assert.match(await setup.locator('.lead').innerText(),/Screen 17/)
  await setup.selectOption('#mode','desk')
  assert.equal(await setup.locator('.view').count(),4)
  assert.match(await setup.locator('.below').getAttribute('href'),/pano=below/)
  await setup.selectOption('#mode','row')
  await count.fill('2')
  async function launch(index) {
    const [window] = await Promise.all([
      setup.waitForEvent('popup'),
      setup.locator('[data-index="'+index+'"]').click()
    ])
    await window.waitForFunction(()=>window.monetaPano)
    return window
  }
  const lead = await launch(1)
  await lead.locator("#hud [data-do=catalog]:visible").first().waitFor()
  let side = await launch(2)
  const linked = p => p.waitForFunction(()=>{
    const s=monetaPano.stats()
    return s.ready && s.links.length===2 && s.frames>0
  })
  await Promise.all([linked(lead),linked(side)])
  await side.close()
  side = await launch(2)
  await linked(side)
  await lead.bringToFront()
  await lead.keyboard.press('?')
  await lead.locator('#hud a[href="/screens.html"]').waitFor()
  assert.deepEqual(errors,[])
  console.log('Launcher, multi-window setup, reconnection and help passed.')
} finally {
  await Promise.all([browser.close(),demo?.close()])
}
