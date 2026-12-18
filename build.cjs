const fs=require('node:fs')
const bundle=require('esbuild').buildSync({entryPoints:['workspace.jsx'],bundle:true,write:false,minify:true,define:{'process.env.NODE_ENV':'"production"'},legalComments:'inline'}).outputFiles[0].text
const analysis=fs.readFileSync('analysis.cjs','utf8').split('function inspect(d)')[1].split('const scans=new Map()')[0]
if(!analysis.includes('function extras(')||analysis.includes('process.env'))throw Error('Unexpected browser analysis boundary')
fs.mkdirSync('public',{recursive:true})
fs.writeFileSync('public/index.html',fs.readFileSync('preview.html','utf8').replace('/* SHARED ANALYSIS */',()=> 'function inspect(d)'+analysis).replace('<!--REACT-->',()=>'<script>'+bundle.replaceAll('</script','<\\/script')+'</script>'))
