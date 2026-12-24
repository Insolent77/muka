const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const menu=require('../public/menu.json')
const base=process.env.MUKA_URL||'http://127.0.0.1:3000/'
const beer=menu.find(c=>c.slug==='pivo')
const sections=menu.flatMap(c=>[
 {path:'menu/'+c.slug+'/',count:c.items.length,info:!!c.infoOnly},
 ...(c.groups||[]).map(g=>({path:'menu/'+c.slug+'/'+g.slug+'/',count:c.items.filter(d=>d.group===g.slug).length}))
])
assert.equal(sections.length,15)
assert(beer.infoOnly)
assert.equal(beer.items.length,9)
assert.equal(menu.flatMap(c=>c.items).length,139)
assert.equal(menu.filter(c=>!c.infoOnly).flatMap(c=>c.items).length,130)
assert.deepEqual(beer.items.map(d=>d.price),[100,120,100,100,120,100,100,130,100])
assert.equal(menu[5].items.find(d=>d.slug==='kola-330ml').price,110)
async function test(browser,width){
 const p=await browser.newPage({viewport:{width,height:width===1366?750:820},reducedMotion:'reduce',isMobile:width<600,hasTouch:width<600})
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
  const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
  const extents=[]
  for(const img of document.querySelectorAll('#tabs img')){
   await img.decode()
   ctx.clearRect(0,0,120,120)
   const scale=img.getBoundingClientRect().width/img.parentElement.offsetWidth
   ctx.drawImage(img,60*(1-scale),60*(1-scale),120*scale,120*scale)
   const data=ctx.getImageData(0,0,120,120).data
   if(data[3]||data[(119*120+119)*4+3]||data[(60*120+60)*4+3]<128)return false
   let left=120,top=120,right=0,bottom=0
   for(let i=0;i<120*120;i++)if(data[i*4+3]>35){
    const x=i%120,y=Math.floor(i/120)
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
   }
   if(Math.abs(left+right-119)>2||Math.abs(top+bottom-119)>2)return false
   extents.push(Math.max(right-left,bottom-top))
  }
  return Math.max(...extents)-Math.min(...extents)<=2
 }))
 for(const {path,count,info} of sections){
  await p.click('#tabs a[href="'+path+'"]')
  await p.waitForSelector('#tabs .selected[href="'+path+'"]')
  assert.equal(await p.locator('#tabs [aria-current=page]').count(),1)
  assert.equal(await p.locator('#results .grid .card .picture').count(),count)
  assert.equal(await p.locator('#results [data-inc]').count(),info?0:count)
  assert(await p.evaluate(()=>{
   const tabs=document.querySelector('#tabs'),rect=tabs.getBoundingClientRect()
   const active=tabs.querySelector('.selected').getBoundingClientRect()
   const links=[...tabs.children]
   if(new Set(links.map(a=>a.offsetHeight)).size!==1)return false
   if(innerWidth>950){
    for(const a of links){
     const icon=a.querySelector('.icon')
     const range=document.createRange()
     range.selectNodeContents(a.lastChild)
     if(a.offsetLeft!==links[0].offsetLeft||a.offsetWidth!==links[0].offsetWidth||
       icon.offsetLeft!==links[0].querySelector('.icon').offsetLeft||
       Math.abs(range.getBoundingClientRect().left-icon.getBoundingClientRect().right-12)>1)return false
    }
   }
   return active.top>=0&&active.bottom<=innerHeight&&active.left>=rect.left-1&&active.right<=rect.left+tabs.clientWidth+1&&
    active.top>=rect.top-1&&active.bottom<=rect.top+tabs.clientHeight+1
  }),width+' '+path)
  await fits()
 }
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
 await p.waitForSelector('.card .cafe-only')
 assert.equal(await p.locator('.grid .card .picture img[src="public/cat-pivo.png"]').count(),9)
 assert.equal(await p.locator('.card .cafe-only').count(),9)
 assert.equal(await p.locator('#results button,#results [data-qty]').count(),0)
 await fits()
 for(const d of beer.items){
  await p.fill('#search',d.name.replaceAll('ё','е'))
  assert(await p.isVisible('.card a[href*="/'+d.slug+'/"]'))
  assert.equal(await p.locator('#results [data-inc]').count(),0)
 }
 await p.fill('#search','пиво')
 assert.equal(await p.locator('.grid .card').count(),9)
 await p.click('.card:last-child a')
 await p.waitForSelector('.product .picture img')
 assert.equal(await p.innerText('.product .cafe-only'),'Только в кафе')
 assert.equal(await p.locator('.product [data-qty],.product a').count(),0)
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
 await p.click('#checkout')
 await p.waitForSelector('#pay')
 assert.equal(await p.locator('.receipt .entry').count(),1)
 assert.match(await p.innerText('.receipt'),/Маргарита/)
 assert.doesNotMatch(await p.innerText('.receipt'),/Арне|Крушовице/)
 assert.deepEqual(issues,[])
 console.log(width,'passed')
 }finally{await p.close()}
}
;(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined})
 try{await Promise.all([320,390,430,768,1366].map(w=>test(b,w)))}
 finally{await b.close()}
})()
