const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const base=process.env.MUKA_URL||'http://127.0.0.1:3000/'
const widths=[320,360,390,430,730,731,768,950,951,1024,1280,1440,1920]
const baseline=process.env.HEADER_BASELINE?JSON.parse(require('node:fs').readFileSync(process.env.HEADER_BASELINE)):null
async function measure(page){
 return page.evaluate(async()=>{
  await document.fonts.ready
  await document.querySelector('.logo').decode()
  return [...document.querySelectorAll('header,header>a,.logo,header nav,header nav a,header button,header svg,#basket span')].map(e=>{
   const {x,y,width,height}=e.getBoundingClientRect()
   const s=getComputedStyle(e)
   return [x,y,width,height,s.fontSize,s.padding,s.margin,s.gap]
  })
 })
}

async function test(browser,width){
 const p=await browser.newPage({viewport:{width,height:820},reducedMotion:'reduce'})
 p.setDefaultTimeout(7500)
 const click=s=>p.locator(s).first().click()
 const same=async (name,expected)=>{
  const actual=await measure(p)
  assert.deepEqual(actual,expected,width+'px '+name+' '+JSON.stringify(actual.filter((r,i)=>JSON.stringify(r)!==JSON.stringify(expected[i]))))
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }
 async function current(href){
  await p.waitForSelector('nav [aria-current][href="'+href+'"]')
 }
 try{
  await p.goto(base)
  await p.waitForSelector('#categories a')
  await current('./')
  const home=await measure(p)
  if(baseline)await same('original home',baseline[width])
  await click('nav [href="menu.html"]')
  await p.waitForSelector('.card')
  await current('menu.html')
  await same('menu',home)
  await click('.card a')
  await p.waitForSelector('.product')
  await current('menu.html')
  await same('dish',home)
  for(const name of ['delivery','about']){
   await click('nav [href="'+name+'.html"]')
   await current(name+'.html')
   await same(name,home)
  }
  await click('#profile')
  await p.waitForSelector('#sample')
  await same('profile',home)
  await p.keyboard.press('Escape')
  await click('nav [href="menu.html"]')
  await click('.card .add')
  const full=await measure(p)
  await click('#basket')
  await click('#checkout')
  await click('#guest')
  await same('checkout',full)
  await click('#close')
  await same('close',full)
  await p.evaluate(()=>scrollTo(0,600))
  await p.waitForFunction(()=>document.querySelector('header').getBoundingClientRect().bottom<=0)
  await p.evaluate(()=>scrollTo(0,410))
  await p.waitForFunction(()=>document.querySelector('header').getBoundingClientRect().top===0)
  await same('scroll up',full)
  await p.evaluate(()=>scrollTo(0,0))
  await click('nav [href="./"]')
  await p.waitForSelector('#categories a')
  await same('home with basket',full)
  console.log(width,'passed')
 }finally{await p.close()}
}
;(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined})
 try{
  for(let i=0;i<widths.length;i+=3){
   const results=await Promise.allSettled(widths.slice(i,i+3).map(w=>test(b,w)))
   for(const r of results)if(r.status==='rejected'){console.error(r.reason.message);process.exitCode=1}
  }
 }finally{await b.close()}
})()
