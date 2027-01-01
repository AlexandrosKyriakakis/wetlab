// npm start is enough on a fresh checkout. Never replace an existing install.
import {existsSync} from 'node:fs'
import {spawn,spawnSync} from 'node:child_process'

const [major,minor] = process.versions.node.split('.').map(Number)
if (major < 22 || (major === 22 && minor < 15)) {
  console.error('Wetlab needs Node.js 22.15 or newer. Install Node.js 24 and try again.')
  process.exit(1)
}
if (!existsSync('node_modules')) {
  console.log('First launch. Installing the packages pinned in package-lock.json…')
  if (!process.env.npm_execpath) throw Error('Run npm start from the project folder.')
  const result = spawnSync(process.execPath,
    [process.env.npm_execpath,'ci','--include=dev','--no-fund','--no-audit'], {stdio:'inherit'})
  if (result.status !== 0) process.exit(result.status ?? 1)
}
if (!existsSync('node_modules/esbuild/package.json')) {
  console.error('The build tools are missing. Run npm ci --include=dev, then npm start.')
  process.exit(1)
}
await import('./build.mjs')
const {server} = await import('../server.mjs')
if (process.argv.includes('--open')) {
  function openLab() {
    const url = 'http://127.0.0.1:'+server.address().port+'/'
    const args = process.platform === 'darwin' ? ['open',url] :
      process.platform === 'win32' ? ['cmd.exe','/d','/c','start','',url] : ['xdg-open',url]
    const child = spawn(args[0],args.slice(1),{stdio:'ignore',detached:true})
    child.on('error',()=>console.log('Open '+url+' in your browser.'))
    child.unref()
  }
  if (server.listening) openLab()
  else server.once('listening',openLab)
}
