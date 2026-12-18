// Offline checks. Transforms measure stability and are never counted as new vehicles.
const {inspect,marketCheck,comps}=require('./analysis.cjs')
const {inspectImage}=require('./vision.cjs')
const sharp=require('sharp')
const assert=require('node:assert/strict')
const labels=require('./evaluation/labels.json')
async function run(){
 const groups=Object.keys(comps).map(trim=>({trim,...marketCheck(trim)}))
 const errors=groups.flatMap(g=>g.errors)
 assert.equal(new Set(Object.values(comps).flat().map(r=>r[0])).size,errors.length)
 assert.equal(marketCheck('unknown'),null)
 assert.equal(marketCheck(groups[0].trim,9999999).outside,true)
 assert.equal(marketCheck(groups[0].trim,'').nearest,null)
 const read=x=>inspect({car:'QA',price:1,repairs:0,panels:{Roof:x,Boot:'100 100 100',Bonnet:'100 100 100',Door:'100 100 100'}})
 for(const s of ['0x64 100 100','1e2 100 100','100 100','1,,2,3','0 2 3'])assert.throws(()=>read(s))
 assert.equal(read('100, 100, 100').review.length,0)
 assert.equal(read('125 125 125').rows[0].nearLimit,true)
 assert.equal(read('126 126 126').rows[0].nearLimit,false)
 assert.deepEqual(read('70 70 70').review,['Roof'])
 assert.equal(read('100 100 150').rows[0].action,'Repeat at consistent points')
 const scenarios=[]
 for(const scale of [1,1.5,2]){
  for(const delta of [-40,-25,-10,0,10,25,40]){
   const outcomes=[]
   for(let i=0;i<9;i++){
    const panels={}
    for(let j=0;j<9;j++){
     const m=scale*(100+(j%3-1)*2+(i===j?delta:0))
     panels['panel'+j]=[m-1,m,m+1].join(' ')
    }
    const r=inspect({car:'QA',repairs:0,price:1,panels})
    outcomes.push(r.review.includes('panel'+i))
    assert(!r.review.some(k=>k!=='panel'+i))
   }
   scenarios.push({baseline:100*scale,changePercent:delta,flags:outcomes.filter(Boolean).length,trials:9})
  }
 }
 const images=[]
 for(const row of labels){
  const variants=[]
  for(const [name,brightness,quality] of [['original',1,80],['dimmer',.8,80],['brighter',1.2,80],['compressed',1,50]]){
   const img=sharp('evaluation/'+row.file).rotate().resize(1200,1200,{fit:'inside',withoutEnlargement:true})
   if(brightness!==1)img.modulate({brightness})
   const result=await inspectImage((await img.jpeg({quality}).toBuffer()).toString('base64'))
   const hits=result.regions.filter(c=>row.cells.some(([x,y])=>c.x===x&&c.y===y)).length
   variants.push({name,highlights:result.regions.length,hits})
  }
  images.push({file:row.file,variants})
 }
 const controls=[]
 for(const grey of [5,120,250]){
  const image=await sharp({create:{width:192,height:192,channels:3,background:{r:grey,g:grey,b:grey}}}).jpeg().toBuffer()
  const r=await inspectImage(image.toString('base64'))
  assert.equal(r.regions.length,0)
  controls.push({grey,reason:r.reason})
 }
 console.log(JSON.stringify({market:{method:'Leave one listing out within each trim, remaining median vs asking price',n:errors.length,maePKR:Math.round(errors.reduce((a,b)=>a+b)/errors.length),groups},syntheticGauge:scenarios,images,syntheticQualityControls:controls,limitations:'Only three original photographs with provisional labels. Transforms are correlated. No independent clean car photographs, confirmed repairs or transaction prices.'},null,2))
}
run().catch(e=>{console.error(e);process.exitCode=1})
