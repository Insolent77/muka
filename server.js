// Optional local preview. GitHub Pages serves the same static files directly.
const http=require('node:http'), fs=require('node:fs')
const types={webp:'image/webp',svg:'image/svg+xml',html:'text/html; charset=utf-8',js:'text/javascript',json:'application/json',css:'text/css',jpg:'image/jpeg',png:'image/png',gif:'image/gif',wav:'audio/wav'}
http.createServer(async(req,res)=>{
 const path=req.url.split('?')[0].replace(/^\/muka\//,'/')
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return}
 if(/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]+$/.test(path)){
  res.writeHead(308,{Location:'./'+path.split('/').pop()+'/'+new URL(req.url,'http://localhost').search})
  return res.end()
 }
 const file=path.slice(1)+(path.endsWith('/')?'index.html':'')
 const type=types[file.split('.').pop()]
 if(!/^(?:public\/[\w-]+\.\w+|(?:[a-z0-9-]+\/)*index\.html|(?:about|delivery|menu|dish)\.html)$/.test(file)||!type||!fs.existsSync(file)){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':type});return fs.createReadStream(file).pipe(res)

}).listen(Number(process.env.PORT||3000),process.env.HOST||'127.0.0.1')
