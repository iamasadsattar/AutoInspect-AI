// A per-photo unsupervised texture model. Never infer a damage category from contrast alone.
const sharp=require('sharp')
async function inspectImage(base64){
 if(typeof base64!=='string'||base64.length>1800000||!base64.startsWith('/9j/'))throw Error('Invalid JPEG')
 const img=sharp(Buffer.from(base64,'base64'),{limitInputPixels:4000000})
 const meta=await img.metadata()
 if(meta.format!=='jpeg'||Math.min(meta.width,meta.height)<96)throw Error('Use a larger photograph.')
 const data=await img.resize(192,192,{fit:'fill'}).greyscale().raw().toBuffer()
 let dark=0,light=0
 for(const x of data){dark+=x<20;light+=x>240}
 const cells=[]
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){
 let sum=0
 for(let j=1;j<23;j++)for(let i=1;i<23;i++){
 const k=(24*y+j)*192+x*24+i
 sum+=Math.abs(data[k]*4-data[k-1]-data[k+1]-data[k-192]-data[k+192])
 }
 cells.push({x,y,score:sum/484})
 }
 const scores=cells.map(c=>c.score)
 let low=Math.min(...scores),high=Math.max(...scores)
 for(let i=0;i<16&&high>low;i++){
 const cut=(low+high)/2,mean=a=>a.reduce((t,v)=>t+v,0)/a.length
 low=mean(scores.filter(v=>v<=cut));high=mean(scores.filter(v=>v>cut))
 }
 const hot=cells.filter(c=>c.score>(low+high)/2).sort((a,b)=>b.score-a.score)
 let reason=dark>data.length*.5?'Too dark. Take another photo in even light.':light>data.length*.5?'Highlights are clipped. Avoid glare.':high<6?'Very little detail. Check focus and move closer.':high-low<5||hot.length>26?'Texture is widespread. Use a tighter crop without reflections.':''
 const regions=reason?[]:hot.slice(0,4).map(({x,y})=>({x,y}))
 if(!reason)reason='Inspect the highlighted texture changes. Reflections, dirt and panel edges can look similar to scratches.'
 return {label:'Unclear',reason,regions,engine:'Texture clustering',centres:[low,high].map(v=>+v.toFixed(2))}
}
module.exports={inspectImage}
