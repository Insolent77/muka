const {DatabaseSync}=require('node:sqlite'),http=require('node:http'),fs=require('node:fs'),crypto=require('node:crypto')
const menu=require('./public/menu.json')
const db=new DatabaseSync(process.env.DB || 'muka.sqlite')
db.exec(`CREATE TABLE IF NOT EXISTS users(email TEXT PRIMARY KEY,salt TEXT,hash TEXT);
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,email TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY,email TEXT,details TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);`)
if(process.argv[2]==='orders'){
 console.log(db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 50').all())
 process.exit()
}
const hash=require('node:util').promisify(crypto.scrypt)
const random=()=>crypto.randomBytes(32).toString('hex')
const rates=new Map()
setInterval(()=>{rates.clear();db.prepare('DELETE FROM sessions WHERE expires<?').run(Date.now())},600000).unref()
const types={html:'text/html; charset=utf-8',js:'text/javascript',json:'application/json',css:'text/css',jpg:'image/jpeg',png:'image/png'}
http.createServer(async(req,res)=>{
 const send=(o,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(o))}
 const fail=(message='Проверьте данные')=>send({message},400)
 try{
 const path=req.url.split('?')[0]
 if(!path.startsWith('/api/')){
 if(['/public','/public/','/public/index.html','/index.html'].includes(path)){
  res.writeHead(308,{Location:'/'+new URL(req.url,'http://localhost').search})
  return res.end()
 }
 const file=path==='/'?'index.html':path.slice(1)
 const type=types[file.split('.').pop()]
 if(!/^(?:public\/[\w-]+\.\w+|(?:index|about|delivery|menu|dish)\.html)$/.test(file)||!type||!fs.existsSync(file))return send({},404)
 res.writeHead(200,{'Content-Type':type});return fs.createReadStream(file).pipe(res)
 }
 const id=req.headers.cookie?.match(/(?:^|; )sid=([a-f0-9]+)/)?.[1]||''
 const email=db.prepare('SELECT email FROM sessions WHERE id=? AND expires>?').get(id,Date.now())?.email
 if(path==='/api/me'&&req.method==='GET')return send({email,orders:email?db.prepare('SELECT id,details FROM orders WHERE email=? ORDER BY id DESC LIMIT 20').all(email).map(r=>({id:r.id,...JSON.parse(r.details)})):[]})
 if(req.method!=='POST'||req.headers['content-type']!=='application/json'||req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)return send({},403)
 const ip=req.socket.remoteAddress
 rates.set(ip,(rates.get(ip)||0)+1)
 if(rates.get(ip)>60)return fail('Слишком много попыток. Попробуйте позже.')
 let body=''
 req.setEncoding('utf8')
 for await(const part of req){body+=part;if(body.length>16000)return fail()}
 const b=JSON.parse(body)
 const cookie=(token,age)=>res.setHeader('Set-Cookie','sid='+token+'; HttpOnly; SameSite=Lax; Path=/; Max-Age='+age+(process.env.SECURE_COOKIE?' ; Secure':''))
 if(path==='/api/logout'){db.prepare('DELETE FROM sessions WHERE id=?').run(id);cookie('',0);return send({})}
 if(['/api/login','/api/register'].includes(path)){
 const mail=String(b.email).trim().toLowerCase()
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)||mail.length>180||typeof b.password!=='string'||b.password.length<8||b.password.length>128)return fail('Укажите почту и пароль от 8 до 128 символов')
 const user=db.prepare('SELECT * FROM users WHERE email=?').get(mail)
 const salt=user?.salt||random(),key=await hash(b.password,salt,64)
 if(path==='/api/register'){
 if(!db.prepare('INSERT OR IGNORE INTO users VALUES(?,?,?)').run(mail,salt,key.toString('hex')).changes)return fail('Эта почта уже зарегистрирована')
 }else if(!user||!crypto.timingSafeEqual(key,Buffer.from(user.hash,'hex')))return fail('Неверная почта или пароль')
 const token=random()
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(token,mail,Date.now()+2592000000)
 cookie(token,2592000);return send({})
 }
 if(path==='/api/order'){
 const {name,phone,address,mode,note,cart}=b
 if(![name,phone,address,mode,note].every(v=>typeof v==='string'&&v.length<500)||!name.trim()||!/^[78]\d{10}$/.test(phone.replace(/[ ()+-]/g,''))||!['Доставка','Самовывоз'].includes(mode)||mode==='Доставка'&&!address.trim()||!cart||!Object.keys(cart).length)return fail('Проверьте телефон, имя и адрес')
 let total=0,items=[]
 for(const [k,q] of Object.entries(cart)){
 if(!/^\d+-\d+$/.test(k)||!Number.isInteger(q)||q<1||q>99)return fail()
 const [i,j]=k.split('-'),item=menu[i]?.items[j]
 if(!item)return fail()
 total+=item.price*q
 items.push(menu[i].name+' · '+item.name+' × '+q)
 }
 const order=db.prepare('INSERT INTO orders(email,details) VALUES(?,?)').run(email||null,JSON.stringify({name,phone,address,mode,note,total,items}))
 return send({id:order.lastInsertRowid,total})
 }
 send({},404)
 }catch(e){if(e instanceof SyntaxError)return fail();console.error(e);send({message:'Ошибка сервера'},500)}
}).listen(Number(process.env.PORT||3000),process.env.HOST||'127.0.0.1')
