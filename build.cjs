const fs=require('node:fs')
const bundle=require('esbuild').buildSync({entryPoints:['workspace.jsx'],bundle:true,write:false,minify:true,define:{'process.env.NODE_ENV':'"production"'},legalComments:'inline'}).outputFiles[0].text
fs.mkdirSync('public',{recursive:true})
fs.writeFileSync('public/index.html',fs.readFileSync('preview.html','utf8').replace('<!--REACT-->',()=>'<script>'+bundle.replaceAll('</script','<\\/script')+'</script>'))
