const fs=require('node:fs')
const {spawnSync}=require('node:child_process')
const path=require('node:path')
const log=path.join(__dirname,'verification.log')
fs.writeFileSync(log,new Date().toISOString()+' '+process.version+'\n')
function note(s){console.log(s);fs.appendFileSync(log,s+'\n')}
function check(...args){
const run=spawnSync(process.execPath,args,{cwd:__dirname,encoding:'utf8',timeout:180000})
note(args.join(' ')+'\n'+(run.stdout||'')+(run.stderr||''))
if(run.status!==0){note('Failed or timed out.');process.exit(1)}
}
check('server.cjs','--test')
check('persistence.cjs')
let mobile=false
try{require.resolve('playwright');mobile=true}catch{}
if(mobile)check('mobile.cjs')
else note('Browser tests skipped. Install Playwright and Chromium to enable.')
note('Local server and persistence checks passed. Live AI and hosted deployment require separate verification.')

