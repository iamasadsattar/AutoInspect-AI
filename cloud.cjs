// PostgreSQL backend for Vercel. All accounts and rate limits survive cold starts.
const express=require('express'),crypto=require('node:crypto')
const {inspect,extras,analyzePhoto,parts}=require('./analysis.cjs')
const hash=(pw,salt)=>require('node:util').promisify(crypto.scrypt)(pw,salt,32)
const token=()=>crypto.randomBytes(32).toString('hex')
const digest=s=>crypto.createHash('sha256').update(s).digest('hex')
const app=express()
app.disable('x-powered-by')
const sql=process.env.DATABASE_URL?require('postgres')(process.env.DATABASE_URL,{max:3,prepare:false,idle_timeout:10,connect_timeout:8}):null
let ready
async function initialize(){
 await sql.begin(async q=>{
 await q`select pg_advisory_xact_lock(8309215)`
 await q`create table if not exists buyers(name text primary key,salt text,h bytea,recovery text,profile jsonb)`
 await q`create table if not exists logins(sid text primary key,owner text references buyers(name),expires timestamptz)`
 // Reserved marking accounts can only be provisioned by the operator.
 for(const [name,pw] of [['admin',process.env.ADMIN_PASSWORD],['evaluator',process.env.EVALUATOR_PASSWORD]]){
   if(!pw||pw.length<12||pw.length>128)continue
   const [existing]=await q`select h,salt from buyers where name=${name}`
   if(existing&&crypto.timingSafeEqual(existing.h,await hash(pw,existing.salt)))continue
   const salt=token(),h=await hash(pw,salt)
   await q`insert into buyers(name,salt,h) values(${name},${salt},${h})
     on conflict(name) do update set salt=excluded.salt,h=excluded.h,recovery=null`
   await q`delete from logins where owner=${name}`
 }
 await q`create table if not exists inspections(id serial primary key,owner text references buyers(name),data jsonb)`
 await q`create index if not exists buyer_history on inspections(owner,id desc)`
 await q`create table if not exists allowances(k text primary key,n int,expires timestamptz)`
 })
}
async function allowed(key,seconds,limit){
 const k=digest(key+':'+Math.floor(Date.now()/1000/seconds))
 const [row]=await sql`insert into allowances values(${k},1,now()+interval '1 day') on conflict(k) do update set n=allowances.n+1 returning n`
 return row.n<=limit
}
app.use((req,res,next)=>{
 res.set({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; style-src 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; frame-ancestors 'none'; base-uri 'none'"})
 if(req.method==='POST'&&(!req.is('application/json')||req.get('sec-fetch-site')==='cross-site'))return res.status(403).json({error:'Invalid request'})
 next()
})
app.get('/features',(_,res)=>res.json({scan:true,cloudVision:!!(process.env.GEMINI_API_KEY&&process.env.GEMINI_MODEL)}))
app.use(express.json({limit:1900000}))
app.use(async(req,res,next)=>{
 if(!sql)return res.status(503).json({error:'Database connection is not configured.'})
 ready??=initialize().catch(e=>{ready=null;throw e})
 await ready
 next()
})
app.get('/healthz',async(_,res)=>{await sql`select 1`;res.json({ok:true})})
app.post('/:route',async(req,res)=>{
 const d=req.body,route=req.params.route,fail=(error='Check credentials or choose another username.')=>res.json({error})
 if(!d||Array.isArray(d)||route!=='scan'&&JSON.stringify(d).length>8000)return fail('Check input size.')
 const sid=digest(req.headers.cookie?.match(/(?:^|; )sid=([a-f0-9]{64})/)?.[1]||'')
 let name,recoveryCode
 if(route==='logout'){await sql`delete from logins where sid=${sid}`;res.clearCookie('sid');return res.json({})}
 if(['signup','login','recover'].includes(route)){
 name=d.name
 if(typeof name!=='string'||!/^[a-z0-9_]{3,30}$/.test(name)||(['admin','evaluator'].includes(name)&&route!=='login')||typeof d.pw!=='string'||d.pw.length<10||d.pw.length>128)return fail()
 if(!await allowed('auth:'+name,60,12)||!await allowed('ip:'+(process.env.VERCEL?req.get('x-vercel-forwarded-for'):req.ip),60,60))return fail('Try again in one minute.')
 const secret=token(),salt=token()
 const valid=await sql.begin(async q=>{
 let [buyer]=await q`select * from buyers where name=${name} for update`
 if(route==='login'){
 if(!buyer||!crypto.timingSafeEqual(buyer.h,await hash(d.pw,buyer.salt)))return false
 }else{
 recoveryCode=token()
 const h=await hash(d.pw,salt)
 if(route==='signup'){
 if(buyer)return false
 await q`insert into buyers values(${name},${salt},${h},${digest(recoveryCode)},null)`
 }else{
 if(!buyer||typeof d.code!=='string'||buyer.recovery!==digest(d.code))return false
 await q`update buyers set h=${h},salt=${salt},recovery=${digest(recoveryCode)} where name=${name}`
 await q`delete from logins where owner=${name}`
 }
 }
 await q`delete from logins where sid=${sid} or expires<now()`
 await q`delete from allowances where expires<now()`
 await q`insert into logins values(${digest(secret)},${name},now()+interval '1 hour')`
 return true
 })
 if(!valid)return fail()
 res.cookie('sid',secret,{httpOnly:true,sameSite:'strict',secure:!!process.env.VERCEL||process.env.SECURE_COOKIE==='1',maxAge:3600000})
 }else{
 name=(await sql`select owner from logins where sid=${sid} and expires>now()`)[0]?.owner
 if(!name)return res.json({})
 }
 if(route==='scan'){
 if(!parts.includes(d.p)||!await allowed('scan:'+name,3600,8))return fail('Check panel or hourly scan limit.')
 return res.json(await analyzePhoto(d,name))
 }
 if(route==='profile'){
 if(typeof d.nickname!=='string'||!d.nickname.trim()||d.nickname.length>40||!Number.isSafeInteger(d.budget)||d.budget<0||d.budget>9999999999)return fail('Check display name and budget.')
 await sql`update buyers set profile=${sql.json({nickname:d.nickname.trim(),budget:d.budget})} where name=${name}`
 }
 if(route==='delete'&&Number.isSafeInteger(d.id))await sql`delete from inspections where owner=${name} and id=${d.id}`
 if(route==='inspect'){
 let data
 try{
 if(typeof d.car!=='string'||!Array.isArray(d.todo)||d.todo.length>30||d.todo.some(t=>typeof t!=='string'||t.length>160)||!/^\d{0,7}$/.test(String(d.mileage??'')))throw Error('Check inspection details.')
 data={...inspect(d),...extras(d),notes:String(d.notes||'').slice(0,800),sample:d.sample===true,mileage:String(d.mileage??'')}
 }catch(e){return fail(e instanceof TypeError?'Check inputs.':e.message)}
 if(d.id!=null){
 if(!Number.isSafeInteger(d.id)||!(await sql`update inspections set data=${sql.json(data)} where owner=${name} and id=${d.id} returning id`).length)return fail('Inspection unavailable.')
 return res.json({name,updated:{...data,id:d.id}})
 }
 await sql`insert into inspections(owner,data) values(${name},${sql.json(data)})`
 }
 const before=route==='older'&&Number.isSafeInteger(d.before)?d.before:2147483647
 const rows=await sql`select id,data from inspections where owner=${name} and id<${before} order by id desc limit 51`
 const [buyer]=await sql`select profile from buyers where name=${name}`
 const count=name==='admin'?(await sql`select count(*)::int as n from inspections`)[0].n:null
 res.json({name,recoveryCode,profile:buyer.profile,count,more:rows.length>50,reports:rows.slice(0,50).map(r=>({...r.data,id:r.id}))})
})
app.use((err,req,res,next)=>res.status(400).json({error:'Request failed. Check input or database availability.'}))
module.exports=app

