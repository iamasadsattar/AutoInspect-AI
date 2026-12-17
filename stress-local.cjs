// Run only against a disposable PostgreSQL cluster on loopback.
const assert=require('node:assert/strict'),{randomUUID}=require('node:crypto')
const {once}=require('node:events')
assert.equal(process.env.DATABASE_URL,'postgres://tester@127.0.0.1:55671/postgres')
for(const k of ['GEMINI_API_KEY','ADMIN_PASSWORD','EVALUATOR_PASSWORD'])delete process.env[k]
const server=require('http').createServer(require('./api/index.js')).listen(0,'127.0.0.1')
async function run(){
 await once(server,'listening')
 const users=[],image=(await require('sharp')('evaluation/1.jpg').resize(512).jpeg().toBuffer()).toString('base64')
 async function call(u,route,data={}){
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/api?route='+route,{method:'POST',headers:{cookie:u.cookie||'','content-type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(20000)})
  const j=await r.json()
  assert(r.ok&&!j.error,route+': '+(j.error||r.status))
  if(route==='signup')u.cookie=r.headers.get('set-cookie').split(';')[0]
  if(route==='scan')assert(j.regions.length)
  else {assert.equal(j.name,u.name);assert(j.reports.every(x=>x.car===u.name))}
  return j
 }
 for(let i=0;i<12;i++){
  const name='qa_'+randomUUID().slice(0,8),u={name}
  await call(u,'signup',{name,pw:randomUUID()});users.push(u)
 }
 for(const c of [4,12,24]){
  const times=[],start=performance.now()
  await Promise.all(Array.from({length:c},async(_,k)=>{
   for(let i=0;i<12;i++){
    const u=users[(k+i)%users.length],t=performance.now()
    await call(u,i%4===0?'inspect':i===5?'scan':'history',{...(i===5?{p:'Roof',image}:i%4===0?{car:u.name,price:2000000,repairs:0,panels:{Roof:'100 101 102',Boot:'101 102 103',Bonnet:'230 231 232',Door:'110 111 112'},todo:[]}:{})})
    times.push(performance.now()-t)
   }
  }))
  times.sort((a,b)=>a-b)
  console.log({concurrency:c,requests:times.length,rps:Math.round(times.length*1000/(performance.now()-start)),p95ms:Math.ceil(times[Math.ceil(.95*times.length)-1]),maxms:Math.ceil(times.at(-1))})
 }
 const reports=(await Promise.all(users.map(u=>call(u,'history')))).flatMap(x=>x.reports)
 assert.equal(new Set(reports.map(x=>x.id)).size,120)
 assert.equal(reports.length,120)
 console.log('Verified all 120 unique reports across 12 isolated accounts.')
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})

