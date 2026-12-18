// Run with node mobile.cjs after installing Playwright and Chromium.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {fork}=require('node:child_process')
const server=fork('server.cjs',[],{env:{...process.env,HOST:'127.0.0.1',PORT:'0',DB_PATH:':memory:',GEMINI_API_KEY:'',ADMIN_PASSWORD:'',SECURE_COOKIE:'',RENDER:''}})
;(async()=>{
let browser
try{
const [port]=await require('node:events').once(server,'message',{signal:AbortSignal.timeout(12000)})
let ready=false
for(let attempt=0;attempt<50;attempt++){
if(server.exitCode!==null)throw Error('Test server failed')
try{let res=await fetch('http://127.0.0.1:'+port+'/healthz');if(res.ok&&(await res.json()).ok){ready=true;break}}catch{}
await new Promise(r=>setTimeout(r,100))
}
assert(ready,'Server readiness timed out')
try{browser=await chromium.launch()}catch(e){if(process.platform!=='win32')throw e;browser=await chromium.launch({channel:'msedge'})}
for(let width of [320,360,375,430,768,1440]){
let page=await browser.newPage({viewport:{width,height:width===320?568:width===360?640:width===1440?768:844},hasTouch:true})
let errors=[];page.on('pageerror',e=>errors.push(e.message))
page.setDefaultTimeout(5000);page.on('pageerror',e=>console.error(e.message));await page.goto('http://127.0.0.1:'+port)
async function fit(view){
await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
const e=await page.evaluate(()=>{
 const main=document.querySelector('main'),r=main.getBoundingClientRect()
 return [r.bottom-innerHeight,document.body.scrollHeight-innerHeight,document.body.scrollWidth-innerWidth,main.style.zoom]
})
assert(Math.max(...e.slice(0,3))<=1,view+' clipped '+width+' '+e)
}
async function pages(selector,n){
 n=await page.locator(selector+' option').count();for(let i=0;i<n;i++){await page.locator(selector).selectOption(String(i));await fit(selector+i)}
}
async function verify(view){
await fit(view)
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),view+' overflow at '+width)
await page.screenshot({path:'qa-'+width+'-'+view+'.png',fullPage:true})
}
await verify('login')
await page.locator('#guestBtn').click()
await page.locator('#reportRoot article').waitFor()
await verify('report');await page.getByText(/View next actions/).click();await page.getByText('Before you make an offer').waitFor();await fit('review plan');await pages('#reportRoot .pager select',5)
await page.locator('#reportRoot .pager select').selectOption('0');await page.getByText('Revise as new inspection').click()
await page.locator('.pager select:visible').selectOption('2')
await page.locator('#part').selectOption({label:'Roof'})
await page.locator('#mark').selectOption({label:'Dent'})
await verify('editor');await pages('#editor .pager select',8)
await page.locator('#editor .pager select').selectOption('7')
await page.locator('#save').click()
assert((await page.locator('#reportRoot').textContent()).includes('Roof — Dent'))
await page.locator('#tabs').getByText('Compare cars').click()
await page.locator('#pair').waitFor()
await verify('comparison');await pages('#pair .pager select',5)
await page.locator('#tabs').getByText('My garage').click()
await verify('garage')
assert.deepEqual(errors,[])
await page.close()
}
let buyer=await browser.newPage({viewport:{width:390,height:844}})
buyer.setDefaultTimeout(6500);await buyer.goto('http://127.0.0.1:'+port)
let secret=require('node:crypto').randomBytes(20).toString('hex')
await buyer.locator('#user').fill('mobile_buyer')
await buyer.locator('#pass').fill(secret)
await buyer.getByRole('button',{name:'Create account'}).click()
await buyer.getByText('Saved securely').click()
await buyer.getByText('Settings',{exact:true}).click()
await buyer.locator('#nickname').fill('Test buyer')
await buyer.locator('#limit').fill('2200000')
await buyer.getByText('Save settings').click()
await buyer.locator('#account').getByText('Test buyer').waitFor({timeout:1500}).catch(()=>buyer.locator('#account',{hasText:'Test buyer'}).waitFor())
await buyer.getByRole('button',{name:/New inspection/}).click()
assert.equal(await buyer.locator('#budget').inputValue(),'2200000')
await buyer.locator('#car').fill('Test vehicle')
await buyer.locator('#price').fill('1700000')
const step=i=>buyer.locator('#editor .pager select').selectOption(String(i))
await step(4)
await buyer.locator('#skip').check()
const pixels=Buffer.alloc(192*192,140)
for(let i=2;i<22;i++)pixels[(48+i)*192+72+i]=0
const photo=await require('sharp')(pixels,{raw:{width:192,height:192,channels:1}}).jpeg().toBuffer()
await step(2);await buyer.locator('#mark').selectOption({label:'Dent'});await step(3)
await buyer.locator('#damage').setInputFiles({name:'test.jpg',mimeType:'image/jpeg',buffer:photo})
await buyer.locator('#scan').click()
await buyer.locator('#resultImage img').waitFor({timeout:6000})
await buyer.locator('#accept').click()
assert.equal(await buyer.locator('#mark').inputValue(),'Dent');assert((await buyer.locator('#notes').inputValue()).includes('Texture clustering'))
await step(7)
await buyer.locator('#save').click()
await buyer.locator('#reportRoot article').waitFor()
await buyer.reload()
await buyer.locator('#garage').getByText('Test vehicle').waitFor()
await buyer.locator('#query').fill('no results')
assert(await buyer.locator('#noMatch').isVisible())
await buyer.locator('#query').fill('test')
await buyer.getByText('View report',{exact:false}).click()
await buyer.getByText('Edit report',{exact:true}).click()
await buyer.locator('#car').fill('Updated vehicle')
await step(7)
await buyer.locator('#save').click()
await buyer.locator('#reportRoot h2',{hasText:'Updated vehicle'}).waitFor()
await buyer.reload()
await buyer.locator('#garage').getByText('Updated vehicle').waitFor()
assert.equal(await buyer.locator('#cards .tile').count(),1)
assert((await buyer.locator('#account').innerText()).includes('Test buyer'))
await buyer.getByText('Sign out').click()
await buyer.locator('#sign').waitFor()
await buyer.close()
console.log('Six viewport checks and authenticated browser workflow completed')
}finally{if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1})

