// Run 'npm run build', 'npx playwright install chromium', then 'node tests/controls-smoke.mjs'.
// This test starts a temporary server with an empty history and emulates a standard gamepad.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {demonstration} from '../scripts/demo-server.mjs'

const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH,
  args:process.platform==='darwin'?['--use-angle=metal']:['--enable-unsafe-swiftshader']
})
let demo
try{
  demo=await demonstration()
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('response',res=>{
    if(res.status()>=400)errors.push(res.status()+' '+new URL(res.url()).pathname)
  })
  await page.addInitScript(()=>{
    const pad={index:0,id:'Xbox test controller',mapping:'standard',connected:false,
      axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))}
    window.testPad=pad
    window.polls=0
    Object.defineProperty(navigator,'getGamepads',{value(){
      window.polls++
      return pad.connected?[pad]:[]
    }})
  })
  await page.goto(demo.url+'?lite')
  await page.waitForFunction(()=>window.monetaController,null,{timeout:60000})

  // Start with no controller and use the keyboard and mouse.
  await page.keyboard.press('m')
  await page.locator('#hud.isPlan').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('#hud.isPlan').waitFor({state:'detached'})
  await page.locator('[data-do=catalog]:visible').first().click()
  await page.locator('.catalogRow[data-do=inspect-arm]').click()
  await page.locator('#panel [data-do=assembly]').click()
  await page.locator('#assembly[data-exhibit=arm][open]').waitFor()
  await page.locator('[data-piece=forearm] [data-layer^=select-]').click()
  await page.keyboard.press('s')
  await page.locator('#assembly[data-selected=forearm][data-visible="1"]').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('#assembly').waitFor({state:'hidden'})
  await page.keyboard.press('Escape')
  await page.locator('#panel').waitFor({state:'hidden'})

  // Wait for actual input polls, including a neutral sample on connection.
  async function update(state){
    const count=await page.evaluate(({connected,key,down,turn})=>{
      if(connected!==undefined)testPad.connected=connected
      if(key!==undefined)testPad.buttons[key]={pressed:down,value:Number(down)}
      if(turn!==undefined)testPad.axes[2]=turn
      return polls
    },state)
    await page.waitForFunction(n=>polls>n,count)
  }
  async function tap(key){
    await update({key,down:true})
    await update({key,down:false})
  }
  await update({connected:true})
  const yaw=await page.evaluate(()=>lab.camera.rotation.y)
  await update({turn:.65})
  await page.waitForFunction(y=>Math.abs(lab.camera.rotation.y-y)>.01,yaw)
  await update({turn:0})
  await tap(15) // D-pad right
  await page.locator('#padDeck[open]').waitFor()
  await tap(1) // B
  await tap(12) // D-pad up, return to the entrance
  await tap(5) // RB, first station from the entrance
  await page.locator('#panel[data-type=inspect]').waitFor()
  await tap(2) // X
  await page.locator('#assembly[data-exhibit=arm][open]').waitFor()
  await tap(5)
  await tap(5)
  await tap(3) // Y
  await page.locator('#assembly[data-selected=forearm][data-visible="1"]').waitFor()
  await tap(1)
  await page.locator('#assembly').waitFor({state:'hidden'})
  await update({connected:false})
  await page.keyboard.press('Escape')
  await page.locator('#panel').waitFor({state:'hidden'})
  // A source ID should open its own record even when other notes cite it.
  await page.locator('[data-do=sources]:visible').first().click()
  const library=page.locator('#library')
  await library.locator('.lib-id').waitFor()
  for(const [id,action] of [['primer-01','Open image'],['optics-01','Open PDF'],['rooms-14','View source'],['robot-11','Open local file']]){
    await library.getByRole('searchbox').fill(id)
    assert.equal(await library.locator('.lib-id').textContent(),id)
    const href=await library.getByRole('link',{name:action,exact:true}).getAttribute('href')
    if(action==='View source')assert.match(href,/^https:/)
    else assert.ok(href.startsWith(demo.url+'references/'),id)
  }
  console.log('Source search, bundled files and publisher links passed.')
  assert.deepEqual(errors,[])
  console.log('Keyboard, mouse, simulated Xbox input and return to keyboard passed.')
}finally{
  await Promise.all([browser.close(),demo?.close()])
}
