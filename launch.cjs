// Starts a loopback-only local preview. No external hosting occurs.
const fs=require('node:fs')
const {spawnSync,fork,spawn}=require('node:child_process')
const {once}=require('node:events')
process.chdir(__dirname)
async function start(){
const verify=spawnSync(process.execPath,['verify.cjs'],{stdio:'inherit'})
if(verify.status!==0)throw Error('Local checks failed. See verification.log.')
const options=fs.existsSync('.env')?require('node:util').parseEnv(fs.readFileSync('.env','utf8')):{}
const env={...process.env,HOST:'127.0.0.1',PORT:'0',RENDER:'',SECURE_COOKIE:'',DB_PATH:'cars.db'}
for(const k of ['ADMIN_PASSWORD','GEMINI_MODEL','GEMINI_API_KEY'])if(options[k])env[k]=options[k]
let child=fork('server.cjs',[],{env})
process.once('exit',()=>{if(child.exitCode===null)child.kill()})
process.once('SIGINT',()=>{child.kill();process.exit()})
try{
const [port]=await once(child,'message',{signal:AbortSignal.timeout(15000)})
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Server did not provide a usable port.')
let url='http://127.0.0.1:'+port
const status=await fetch(url+'/healthz')
if(!status.ok||!(await status.json()).ok)throw Error('Database health check failed.')
console.log('Local app ready at '+url+' • Keep this terminal open.')
console.log(env.GEMINI_API_KEY&&env.GEMINI_MODEL?'Photo settings supplied. Confirm with a consented test photo.':'Photo AI disabled. Add GEMINI_API_KEY and GEMINI_MODEL in .env to enable.')
if(process.platform==='win32')spawn('explorer.exe',[url],{stdio:'ignore'}).on('error',()=>console.log('Open the address printed above.'))
}catch(e){child.kill();throw e}
}
start().catch(e=>{console.error(e.message);process.exitCode=1})

