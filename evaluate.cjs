// Usage: node evaluate.cjs path/to/labels.json. No images are sent off-device.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp')
const {inspectImage}=require('./vision.cjs')
;(async()=>{
 const file=path.resolve(process.argv[2])
 const labels=JSON.parse(fs.readFileSync(file,'utf8'))
 if(!Array.isArray(labels)||!labels.length)throw Error('Supply an array of labelled photos.')
 const counts={positive:0,localized:0,negative:0,negativeWithHighlights:0,unreadable:0}
 const seen=new Set(),cases=[]
 for(const row of labels){
 if((row.consent!==true&&!(row.author&&row.terms&&row.license))||!row.source||!Array.isArray(row.cells)||row.cells.some(c=>!Array.isArray(c)||c.length!==2||c.some(n=>!Number.isInteger(n)||n<0||n>7)))throw Error('Check permission or licence, source and grid labels.')
 const input=fs.readFileSync(path.resolve(path.dirname(file),row.file))
 const id=require('node:crypto').createHash('sha256').update(input).digest('hex')
 if(seen.has(id))throw Error('Duplicate photo')
 seen.add(id)
 let result
 try{
 const image=await sharp(input,{limitInputPixels:40000000}).rotate().resize(1200,1200,{fit:'inside',withoutEnlargement:true}).jpeg({quality:80}).toBuffer()
 result=await inspectImage(image.toString('base64'))
 }catch{counts.unreadable++;continue}
 cases.push({file:row.file,reference:row.cells,predicted:result.regions.map(c=>[c.x,c.y]),reason:result.reason})
 if(row.cells.length){
 counts.positive++
 if(result.regions.some(({x,y})=>row.cells.some(c=>c[0]===x&&c[1]===y)))counts.localized++
 }else{
 counts.negative++
 if(result.regions.length)counts.negativeWithHighlights++
 }
 }
 console.log(JSON.stringify({cases,...counts,hitRate:counts.positive?counts.localized/counts.positive:null,negativeHighlightRate:counts.negative?counts.negativeWithHighlights/counts.negative:null},null,2))
})().catch(e=>{console.error(e.message);process.exitCode=1})

