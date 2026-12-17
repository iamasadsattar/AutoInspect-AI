const app=require('../cloud.cjs')
module.exports=(req,res)=>{
const url=new URL(req.url,'https://localhost')
if(url.pathname==='/api'||url.pathname==='/api/index')req.url='/'+encodeURIComponent(url.searchParams.get('route')||'')
return app(req,res)
}
