// Optional local preview. GitHub Pages serves the same static files directly.
const http=require('node:http'), fs=require('node:fs')
const types={html:'text/html; charset=utf-8',js:'text/javascript',json:'application/json',css:'text/css',jpg:'image/jpeg',png:'image/png'}
http.createServer(async(req,res)=>{
 const path=req.url.split('?')[0]
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return}
 if(['/public','/public/','/public/index.html','/index.html'].includes(path)){
  res.writeHead(308,{Location:'/'+new URL(req.url,'http://localhost').search})
  return res.end()
 }
 const file=path==='/'?'index.html':path.slice(1)
 const type=types[file.split('.').pop()]
 if(!/^(?:public\/[\w-]+\.\w+|(?:index|about|delivery|menu|dish)\.html)$/.test(file)||!type||!fs.existsSync(file)){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':type});return fs.createReadStream(file).pipe(res)

}).listen(Number(process.env.PORT||3000),process.env.HOST||'127.0.0.1')
