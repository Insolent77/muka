const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const menu=require('../public/menu.json')
const base=process.env.MUKA_URL||'http://127.0.0.1:3000/'
const beer=menu.find(c=>c.slug==='pivo')
assert.equal(menu.flatMap(c=>c.items).length,139)
assert.equal(menu.filter(c=>!c.infoOnly).flatMap(c=>c.items).length,130)
assert.deepEqual(beer.items.map(d=>d.price),[100,120,100,100,120,100,100,130,100])
assert.equal(menu[5].items.find(d=>d.slug==='kola-330ml').price,110)
async function test(browser,width){
 const p=await browser.newPage({viewport:{width,height:820},reducedMotion:'reduce',isMobile:width<600,hasTouch:width<600})
 p.setDefaultTimeout(7500)
 const issues=[]
 p.on('pageerror',e=>issues.push(e.message))
 const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 try{
 await p.goto(base)
 await p.waitForSelector('#categories img')
 assert.equal(await p.locator('#categories img').count(),6)
 await fits()
 await p.click('#categories a')
 await p.waitForSelector('#tabs .selected')
 assert.equal(await p.locator('#tabs .icon').count(),15)
 assert(await p.evaluate(async()=>{
  const sizes=new Set([...document.querySelectorAll('#tabs a')].map(a=>a.offsetHeight))
  if(sizes.size!==1)return false
  for(const img of document.querySelectorAll('#tabs img')){
   await img.decode()
   const ctx=document.createElement('canvas').getContext('2d')
   ctx.drawImage(img,0,0,120,120)
   const data=ctx.getImageData(0,0,120,120).data
   if(data[3]||data[(119*120+119)*4+3]||data[(60*120+60)*4+3]<128)return false
  }
  return true
 }))
 await p.click('#tabs a[href="menu/deserty/"]')
 await p.waitForSelector('#results .card')
 assert.equal(await p.locator('.card').count(),10)
 await p.click('#tabs .subgroup')
 await p.waitForSelector('#tabs .subgroup.selected')
 assert.equal(await p.locator('.card').count(),3)
 await p.fill('#search','неттакойпозиции')
 await p.click('#results .soft')
 await p.waitForSelector('.subgroup.selected')
 await p.click('#tabs a[href="menu/pivo/"]')
 await p.waitForSelector('.price-list')
 await fits()
 for(const d of beer.items){
  await p.fill('#search',d.name.replaceAll('ё','е'))
  assert(await p.isVisible('.price-list a[href*="/'+d.slug+'/"]'))
  assert.equal(await p.locator('#results [data-inc]').count(),0)
 }
 await p.fill('#search','пиво')
 assert.equal(await p.locator('.price-list a').count(),9)
 await p.click('.price-list a:last-child')
 await p.waitForSelector('.info-only')
 assert.equal(await p.locator('#detail button,#detail a[href="delivery/"]').count(),0)
 await fits()
 await p.evaluate(()=>{
  localStorage.setItem('muka.demo.cart',JSON.stringify({'13-0':1,'13-8':2,'0-0':1}))
  localStorage.setItem('muka.demo.phone','+70000000001')
  localStorage.setItem('muka.demo.orders',JSON.stringify([{id:1001,phone:'+70000000001',date:new Date().toISOString(),mode:'Самовывоз',items:[{name:'Арне',category:'Пиво',qty:1,price:100}],sum:100}]))
 })
 await p.goto(base+'profile/')
 await p.click('.past summary')
 await p.click('[data-repeat]')
 await p.click('[data-action=replace]')
 await p.waitForSelector('#summary .notice')
 assert.equal(await p.locator('.line').count(),1)
 assert.match(await p.innerText('#cart h2'),/730/)
 assert.deepEqual(issues,[])
 console.log(width,'passed')
 }finally{await p.close()}
}
;(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined})
 try{await Promise.all([320,390,430,768,1366].map(w=>test(b,w)))}
 finally{await b.close()}
})()
