const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const menu=require('../public/menu.json')
const base=process.env.MUKA_URL||'http://127.0.0.1:3000/'
const paths=[['','#categories a'],['about/','#reviews'],['delivery/','#delivery'],['profile/','#sample'],['checkout/','dialog .demo'],['menu/','.card']]
paths.push(['staff/','#staff'])
for(const c of menu){
 const path='menu/'+c.slug+'/'
 paths.push([path,'#results h2',c.name])
 for(const group of c.groups||[])paths.push([path+group.slug+'/','#results h2',group.name])
 for(const d of c.items)paths.push([path+d.slug+'/','.product h1',d.name])
}
assert.equal(new Set(paths.map(r=>r[0])).size,paths.length)
async function check(p,[path,selector,name]){
 const res=await p.goto(base+path,{waitUntil:'domcontentloaded'})
 assert.equal(res.status(),200,path)
 await p.waitForSelector(selector)
 assert.equal(p.url(),base+path)
 if(name)assert((await p.locator(selector).first().textContent()).startsWith(name),path)
 assert.equal(await p.locator('a[href*=".html"]').count(),0)
 await p.evaluate(async()=>{
  await document.querySelector('.logo').decode()
  const art=document.querySelector('.product .picture>*')
  if(!art)return
  const img=new Image()
  img.src=art.src||art.querySelector('image')?.href.baseVal||getComputedStyle(art).backgroundImage.slice(5,-2)
  await img.decode()
 })
}
async function transitions(p){
 const card='menu/khachapuri/po-adzharski-xxl/'
 async function at(path,selector){
  await p.waitForURL(base+path)
  await p.waitForSelector(selector)
 }
 for(const prefix of ['','public/']){
  for(const [old,path,sel] of [['menu.html?category=1','menu/khachapuri/','.card'],['dish.html?id=1-1&category=1',card,'.product'],['about.html','about/','#reviews'],['delivery.html','delivery/','#delivery'],['index.html','','#categories a']]){
   await p.goto(base+prefix+old,{waitUntil:'commit'})
   await at(path,sel)
  }
 }
 await p.click('nav a[href="menu/"]')
 await p.click('#tabs a[href="menu/khachapuri/"]')
 await p.click('.card a[href="'+card+'"]')
 await at(card,'.product')
 await p.reload()
 await at(card,'.product')
 await p.goBack()
 await at('menu/khachapuri/','.card')
 await p.goForward()
 await at(card,'.product')
 await p.click('#profile')
 await at('profile/','#sample')
 await p.goBack()
 await at(card,'.product')
 await p.waitForSelector('dialog',{state:'hidden'})
 await p.goForward()
 await at('profile/','#sample')
 await p.reload()
 await at('profile/','#sample')
 await p.click('nav a[href="./"]')
 await at('','#categories a')
 await p.goto(base+card)
 await p.click('.add')
 await p.click('#basket')
 assert.equal(await p.locator('.line a').getAttribute('href'),card)
 await p.click('#checkout')
 await at('checkout/','#guest')
 await p.reload()
 await at('checkout/','#guest')
 await p.click('#guest')
 await p.waitForSelector('#pay')
 await p.goto(base+'menu/')
 await p.fill('#search','XXL')
 await p.click('.card a')
 await p.waitForSelector('.product')
 await p.click('#detail>a')
 await p.waitForSelector('.card')
 assert.equal((await p.inputValue('#search')).toLowerCase(),'xxl')
}
;(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined})
 const errors=[]
 try{
  const ctx=await b.newContext({reducedMotion:'reduce'})
  const queue=paths.slice()
  async function worker(){
   const p=await ctx.newPage()
   p.setDefaultTimeout(12000)
   p.on('response',r=>{if(r.status()>=400)errors.push([r.url(),r.status()])})
   p.on('pageerror',e=>errors.push(e.message))
   while(queue.length){
    const row=queue.shift()
    try{await check(p,row)}catch(e){errors.push([row[0],e.message.slice(0,160)])}
   }
   return p
  }
  const [p]=await Promise.all(Array.from({length:5},worker))
  assert.deepEqual(errors,[])
  console.log(paths.length,'direct routes passed')
  await transitions(p)
  assert.deepEqual(errors,[])
  console.log('legacy, history, reload, search and cart passed')
 }finally{await b.close()}
})()
