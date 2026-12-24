const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const base=process.env.MUKA_URL||'http://127.0.0.1:3000/'

async function check(browser,width){
 const context=await browser.newContext({viewport:{width,height:760},isMobile:width<600,hasTouch:width<600})
 context.setDefaultTimeout(10000)
 const [a,b]=await Promise.all([context.newPage(),context.newPage()])
 const pages=[a,b]
 const errors=[]
 for(const p of pages)p.on('pageerror',err=>errors.push(err.message))
 await Promise.all(pages.map(p=>p.goto(base+'menu/')))
 const add=(p,k)=>p.click('#results [data-inc="'+k+'"]')
 const sum=n=>Promise.all(pages.map(p=>p.waitForFunction(value=>{
  const clean=s=>document.querySelector(s).textContent.replace(/\s/g,'')
  return clean('#basket span')===(value?value+'₽':'Корзина')&&
   clean('#cart h2')===(value?'Корзина—'+value+'₽':'Корзина')
 },n)))
 await add(a,'0-0')
 await a.click('#basket')
 await add(b,'0-4')
 await sum(1520)
 assert.equal(await a.locator('#lines .line').count(),2)
 assert.doesNotMatch(await a.textContent('#summary'),/Итого|Сумма|₽/)
 await a.click('#lines [data-dec="0-4"]')
 await sum(730)
 await Promise.all([add(a,'0-0'),add(b,'0-0')])
 await sum(2190)
 for(let i=4;i<=10;i++){
  await a.click('#lines [data-inc]')
  await sum(730*i)
 }
 assert(await a.evaluate(()=>document.querySelector('#cart').scrollWidth<=document.querySelector('#cart').clientWidth))
 await b.reload()
 await sum(7300)
 await b.click('#basket')
 for(let i=9;i>=0;i--){
  await b.click('#lines [data-dec]')
  await sum(730*i)
 }
 assert(await a.isDisabled('#checkout'))
 await a.goto(base+'menu/khachapuri/')
 await a.waitForSelector('#results .card')
 for(const query of ['по аджарски','по-аджарски','ПО  АДЖАРСКИ','по‑аджарски','поаджарски']){
  await a.fill('#search',query)
  assert.equal(await a.locator('#results .card').count(),3,query)
 }
 await a.fill('#search','неттакогоблюда')
 await a.click('#results .soft')
 await a.waitForSelector('#tabs .selected')
 assert.equal(a.url(),base+'menu/khachapuri/')
 assert.match(await a.textContent('#tabs .selected'),/Хачапури/)
 await a.goto(base+'menu/')
 await a.waitForSelector('#results .card')
 await a.evaluate(()=>scrollTo({top:document.body.scrollHeight,behavior:'instant'}))
 assert(await a.evaluate(()=>scrollY>500))
 await a.click('footer a[href="#top"]')
 await a.waitForFunction(()=>scrollY===0&&!document.querySelector('header').classList.contains('away'))
 assert.deepEqual(errors,[])
 await context.close()
 console.log(width,'passed')
}
;(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined})
 try{await Promise.all([320,390,430,1440].map(w=>check(browser,w)))}
 finally{await browser.close()}
})()
