// AutoInspect AI | Node 24 | node server.cjs --test or node server.cjs
const testing=process.argv.includes('--test')
if(testing){
process.env.DB_PATH=':memory:'
process.env.ADMIN_PASSWORD=require('node:crypto').randomBytes(20).toString('hex')
}
const {inspect,extras,analyzePhoto}=require('./analysis.cjs')
const db=new (require('node:sqlite').DatabaseSync)(process.env.DB_PATH||'cars.db')
const {randomBytes,scryptSync,timingSafeEqual}=require('node:crypto')
const token=()=>randomBytes(32).toString('hex')
db.exec('CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,salt TEXT,h BLOB);CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY AUTOINCREMENT,owner TEXT,data TEXT)')
db.exec('CREATE TABLE IF NOT EXISTS profiles(name TEXT PRIMARY KEY,nickname TEXT,budget INTEGER)')
const q=s=>db.prepare(s)
function register(name,pw){
let salt=token()
q('INSERT INTO users VALUES(?,?,?)').run(name,salt,scryptSync(pw,salt,32))
}
if(process.env.ADMIN_PASSWORD?.length>=12&&!q("SELECT name FROM users WHERE name='admin'").get())register('admin',process.env.ADMIN_PASSWORD)
db.exec('CREATE INDEX IF NOT EXISTS reports_owner ON reports(owner)')
db.exec('CREATE TABLE IF NOT EXISTS recovery(name TEXT PRIMARY KEY,digest BLOB)')
function issue(name){
let code=token()
q('INSERT OR REPLACE INTO recovery VALUES(?,?)').run(name,scryptSync(code,name,32))
return code
}
const sessions=new Map(), attempts=new Map()
setInterval(()=>{for(const m of [sessions,attempts])for(const [k,v] of m)if(v.end<=Date.now())m.delete(k)},60000).unref()
if(process.send)process.on('disconnect',()=>process.exit(0))
const server=require('node:http').createServer(async(req,res)=>{
res.setHeader('X-Content-Type-Options','nosniff')
res.setHeader('Referrer-Policy','no-referrer')
res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
if(req.headers['sec-fetch-site']==='cross-site'&&req.method==='POST'){res.writeHead(403);return res.end()}
res.setHeader('Cache-Control','no-store')
res.setHeader('X-Frame-Options','DENY')
const send=data=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))}
try{
if(req.method==='GET'&&req.url==='/features')return send({scan:true,cloudVision:Boolean(process.env.GEMINI_API_KEY&&process.env.GEMINI_MODEL&&!testing)})
if(req.method==='GET'&&req.url==='/healthz'){try{q('SELECT count(*) AS n FROM users').get();return send({ok:true})}catch{res.statusCode=503;return send({ok:false})}}
if(req.method==='GET'&&req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(page)}
if(req.method!=='POST'||req.headers['content-type']!=='application/json')return send({error:'Invalid request'})
let raw=''
req.setEncoding('utf8')
for await(let part of req){raw+=part;if(raw.length>(req.url==='/scan'?1900000:8000))throw Error()}
let d=JSON.parse(raw),id=req.headers.cookie?.match(/(?:^|; )sid=([a-f0-9]+)/)?.[1],s=sessions.get(id)
let recoveryCode
if(['/login','/signup','/recover'].includes(req.url)){
const ip=req.socket.remoteAddress
let rate=attempts.get(ip)
if(!rate||rate.end<=Date.now()){rate={n:0,end:Date.now()+60000};attempts.set(ip,rate)}
if(++rate.n>60)return send({error:'Try again in a minute.'})
let {name,pw}=d
if(typeof name!=='string'||!/^[a-z0-9_]{3,30}$/.test(name)||typeof pw!=='string'||pw.length<10||pw.length>128)throw Error()
if(req.url==='/recover'){
let rec=q('SELECT digest FROM recovery WHERE name=?').get(name)
if(!rec||typeof d.code!=='string'||d.code.length!==64||!timingSafeEqual(rec.digest,scryptSync(d.code,name,32)))throw Error()
let salt=token(),hash=scryptSync(pw,salt,32)
db.exec('BEGIN IMMEDIATE')
try{
q('UPDATE users SET salt=?,h=? WHERE name=?').run(salt,hash,name)
q('DELETE FROM recovery WHERE name=?').run(name)
db.exec('COMMIT')
}catch(e){db.exec('ROLLBACK');throw e}
for(let [k,v] of sessions)if(v.name===name)sessions.delete(k)
}
if(req.url==='/signup'&&name==='admin')throw Error();if(req.url==='/signup')register(name,pw)
let u=q('SELECT * FROM users WHERE name=?').get(name)
if(!u||!timingSafeEqual(u.h,scryptSync(pw,u.salt,32)))throw Error()
if(!q('SELECT digest FROM recovery WHERE name=?').get(name))recoveryCode=issue(name)
sessions.delete(id);id=token();s={name,end:Date.now()+3600000};sessions.set(id,s)
res.setHeader('Set-Cookie','sid='+id+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=3600'+((process.env.RENDER||process.env.SECURE_COOKIE==='1')?'; Secure':''))
}
if(req.url==='/logout'){sessions.delete(id);res.setHeader("Set-Cookie","sid=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0");return send({})}
if(!s||s.end<Date.now())return send({})
if(!['/login','/signup','/history','/recover','/profile','/older','/delete','/inspect','/scan'].includes(req.url)){res.statusCode=404;return send({error:'Unknown route'})}
if(req.url==='/profile'){
if(typeof d.nickname!=='string'||!d.nickname.trim()||d.nickname.length>40||!Number.isSafeInteger(d.budget)||d.budget<0||d.budget>9999999999)return send({error:'Check display name and budget.'})
q('INSERT OR REPLACE INTO profiles VALUES(?,?,?)').run(s.name,d.nickname.trim(),d.budget)
}
if(req.url==='/scan')return send(await analyzePhoto(d,s.name))
if(req.url==='/delete'&&Number.isSafeInteger(d.id))q('DELETE FROM reports WHERE owner=? AND rowid=?').run(s.name,d.id)
if(req.url==='/inspect'){
if(d.mileage!=null&&d.mileage!==''&&!/^[0-9]{1,7}$/.test(String(d.mileage)))return send({error:'Mileage must be a non-negative whole number.'})
let report
try{if(!Array.isArray(d.todo)||d.todo.length>30||d.todo.some(t=>typeof t!=='string'||t.length>160)||!d.todo.every(x=>typeof x==='string')||typeof d.car!=='string')throw Error('Check inputs');report={...inspect(d),...extras(d)};report.notes=String(d.notes||'').slice(0,800);report.mileage=String(d.mileage||'').slice(0,10);report.sample=d.sample===true}catch(e){return send({error:e instanceof TypeError?'Check the panel readings.':e.message})}
// Scope updates to the buyer, retaining the original report ID.
if(d.id!=null){
if(!Number.isSafeInteger(d.id)||!q('UPDATE reports SET data=? WHERE owner=? AND id=?').run(JSON.stringify(report),s.name,d.id).changes)return send({error:'Inspection no longer available.'})
}else q('INSERT INTO reports(owner,data) VALUES(?,?)').run(s.name,JSON.stringify(report))
}
let rows
if(req.url==='/inspect'&&d.id!=null){
const saved=q('SELECT data FROM reports WHERE owner=? AND id=?').get(s.name,d.id)
return send({name:s.name,updated:{...JSON.parse(saved.data),id:d.id}})
}
if(req.url==='/older'&&Number.isSafeInteger(d.before))rows=q('SELECT rowid AS id,data FROM reports WHERE owner=? AND rowid<? ORDER BY rowid DESC LIMIT 51').all(s.name,d.before)
else rows=q('SELECT rowid AS id,data FROM reports WHERE owner=? ORDER BY rowid DESC LIMIT 51').all(s.name)
send({profile:q('SELECT nickname,budget FROM profiles WHERE name=?').get(s.name),recoveryCode,name:s.name,count:s.name==='admin'?q('SELECT count(*) AS n FROM reports').get().n:null,more:rows.length>50,reports:rows.slice(0,50).map(r=>({...JSON.parse(r.data),id:r.id}))})
}catch{send({error:'Check credentials or choose an unused username.'})}
})
const page=require('node:fs').readFileSync(require('node:path').join(__dirname,'public','index.html'),'utf8')
if(testing){
const run=require('./api-tests.cjs')
server.listen(0,'127.0.0.1',async()=>{
try{
const count=await run(async(route,data,cookie)=>{
let res=await fetch('http://127.0.0.1:'+server.address().port+'/'+route,{method:'POST',headers:{'content-type':'application/json',cookie:cookie||''},body:JSON.stringify(data)})
return {...await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]}
},process.env.ADMIN_PASSWORD)
console.log(count,'checks passed')
}catch(e){console.error(e);process.exitCode=1}finally{server.close()}
})
}else server.listen(Number(process.env.PORT||3000),process.env.HOST||(process.env.RENDER?'0.0.0.0':'127.0.0.1'),()=>{const port=server.address().port;if(process.send)process.send(port);else console.log('AutoInspect listening on port '+port)})


