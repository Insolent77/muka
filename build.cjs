const fs=require('node:fs')
const menu=require('./public/menu.json')
const home=fs.readFileSync('index.html','utf8')
const templates=Object.fromEntries(['menu','dish','delivery','about','profile','staff'].map(name=>[
 name,fs.readFileSync('templates/'+name+'.html','utf8')
]))
const pages=new Map()
const slugs=new Set()
function checkSlug(slug){
 if(typeof slug!=='string'||!/^([a-z0-9]+-)*[a-z0-9]+$/.test(slug)||slugs.has(slug))throw Error('Missing or duplicate slug: '+slug)
 slugs.add(slug)
}
function page(path,kind,title){
 if(!/^(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)+$/.test(path)||pages.has(path))throw Error('Invalid or duplicate URL: '+path)
 const depth=path.split('/').length-1
 const html=home.replace('<base href="./">','<base href="'+'../'.repeat(depth)+'">')
  .replace(/<title>.*?<\/title>/,'<title>'+title.replaceAll('&','&amp;').replaceAll('<','&lt;')+' · MUKA Pizza</title>')
  .replace('https://insolent77.github.io/muka/','https://insolent77.github.io/muka/'+path)
  .replace('<body class="index">','<body class="'+kind+'">')
  .replace(/<section class="hero">[\s\S]*?(?=<\/main>)/,()=>templates[kind]||home.slice(home.indexOf('<section'),home.indexOf('</main>')))
 pages.set(path,html)
}
page('menu/','menu','Меню')
for(const category of menu){
 checkSlug(category.slug)
 const path='menu/'+category.slug+'/'
 page(path,'menu',category.name)
 for(const group of category.groups||[]){
  checkSlug(group.slug)
  page(path+group.slug+'/','menu',group.name)
 }
 for(const dish of category.items){
  checkSlug(dish.slug)
  page(path+dish.slug+'/','dish',dish.name)
 }
}
page('delivery/','delivery','Доставка')
page('about/','about','О кафе')
page('profile/','profile','Личный кабинет')
pages.set('staff/',templates.staff)
page('checkout/','index','Оформление заказа')
for(const [path,html] of pages){
 fs.mkdirSync(path,{recursive:true})
 fs.writeFileSync(path+'index.html',html)
}
console.log(pages.size+1,'pages including home')
