const assert=require('node:assert/strict')
const {fork}=require('node:child_process')
const {once}=require('node:events')
const fs=require('node:fs')
const path=require('node:path')
const folder=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'autoinspect-'))
const dbFile=path.join(folder,'isolated.db')
let child,base
async function start(){
child=fork(path.join(__dirname,'server.cjs'),[],{env:{...process.env,PORT:'0',DB_PATH:dbFile,ADMIN_PASSWORD:'',GEMINI_API_KEY:'',HOST:'127.0.0.1'}})
const [port]=await once(child,'message',{signal:AbortSignal.timeout(12000)})
base='http://127.0.0.1:'+port
assert.equal((await (await fetch(base+'/healthz')).json()).ok,true)
}
async function stop(){
if(!child||child.exitCode!==null||child.signalCode!==null)return
let ended=once(child,'exit');child.kill();await ended
}
async function request(route,data,cookie=''){
let response=await fetch(base+'/'+route,{method:'POST',headers:{'content-type':'application/json',cookie},body:JSON.stringify(data)})
return {...await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]}
}
async function test(){
const buyer={name:'restart_test',pw:require('node:crypto').randomBytes(24).toString('hex')}
try{
await start()
let a=await request('signup',buyer)
assert(a.cookie)
let d={car:'Persistence sample',price:900000,repairs:5000,fees:4000,todo:['Mechanical inspection'],skip:true,panels:{},marks:{Roof:'Dent'}}
let first=await request('inspect',d,a.cookie)
assert.equal(first.reports[0].total,909000)
await stop();await start()
assert.equal((await request('history',{},a.cookie)).name,undefined)
let b=await request('login',buyer)
assert.deepEqual(b.reports,first.reports)
await request('delete',{id:b.reports[0].id},b.cookie)
await stop();await start()
assert.deepEqual((await request('login',buyer)).reports,[])
console.log('SQLite restart, session expiry and deletion verified')
}finally{
await stop()
for(let suffix of ['','-journal','-wal','-shm'])fs.rmSync(dbFile+suffix,{force:true})
fs.rmdirSync(folder)
}}
test().catch(e=>{console.error(e);process.exitCode=1})
