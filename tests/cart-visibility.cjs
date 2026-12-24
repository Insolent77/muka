const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const menu=require('../public/menu.json')
const base=process.env.MUKA_URL||'http://127.0.0.1:3000/'
const paths=['','menu/','delivery/','about/','profile/','checkout/']
for(const c of menu){
 const path='menu/'+c.slug+'/'
 paths.push(path)
 for(const d of process.env.FULL_MENU?c.items:c.items.slice(0,1))paths.push(path+d.slug+'/')
}

async function check(p,path){
 await p.goto(base+path,{waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>document.querySelector('#basket span').textContent.includes('730'))
 if(path==='profile/'){
  await p.waitForSelector('#sample')
  assert(await p.isHidden('dialog'))
 }
 if(path==='checkout/'){
  await p.waitForSelector('dialog[open]')
  assert(await p.locator('#floating').isHidden())
  await p.click('#close')
  await p.waitForSelector('dialog',{state:'hidden'})
 }
 await p.evaluate(async()=>{
  const header=document.querySelector('header'),upper=document.querySelector('#basket')
  const lower=document.querySelector('#floating'),cart=document.querySelector('#cart')
  // Sample after all animation callbacks for the frame have run.
  const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
  const visible=()=>upper.getBoundingClientRect().bottom>0
  const verify=(condition,msg)=>{if(!condition)throw Error(msg)}
  const scroll=async y=>{
   window.scrollTo({top:y,behavior:'instant'})
   await frame()
   const start=performance.now()
   do{
    await frame()
    if(visible()&&!lower.hidden)throw Error('Both buttons visible at '+upper.getBoundingClientRect().bottom)
   }while(header.getAnimations().length&&performance.now()-start<1800)
   await frame()
  }
  verify(visible()&&lower.hidden,'At top')
  verify(document.documentElement.scrollHeight>innerHeight+60,'Page too short for scroll')
  await scroll(260)
  verify(!visible()&&!lower.hidden&&lower.textContent.includes('730'),'Down')
  lower.click()
  verify(!cart.hidden&&lower.hidden,'Open cart')
  document.querySelector('#cart [data-inc]').click()
  await navigator.locks.request('muka.demo.cart',()=>{})
  verify(lower.hidden,'Quantity while open')
  document.querySelector('#dismiss').click()
  verify(!lower.hidden&&lower.textContent.replace(/\s/g,'').includes('1460'),'Updated sum')
  await scroll(0)
  verify(visible()&&lower.hidden,'Up')
  upper.click()
  verify(!cart.hidden&&lower.hidden,'Open upper')
  document.querySelector('#cart [data-dec]').click()
  await navigator.locks.request('muka.demo.cart',()=>{})
  document.querySelector('#dismiss').click()
  verify(upper.textContent.includes('730')&&lower.hidden,'Shared sum')
 })
}
async function checkEmpty(p){
 await p.goto(base+'menu/')
 await p.waitForFunction(()=>document.querySelector('#basket span').textContent.includes('730'))
 await p.tap('#basket')
 await p.tap('#cart [data-dec]')
 if(await p.isVisible('#dismiss'))await p.tap('#dismiss')
 const scroll=y=>p.evaluate(top=>scrollTo({top,behavior:'instant'}),y)
 const settled=up=>p.waitForFunction(expected=>{
  const topVisible=document.querySelector('#basket').getBoundingClientRect().bottom>0
  return !document.querySelector('header').getAnimations().length&&
   topVisible===expected&&document.querySelector('#floating').hidden===expected
 },up)
 await scroll(260)
 await p.waitForFunction(()=>document.querySelector('header').getAnimations().length>0)
 await scroll(0)
 await settled(true)
 await p.emulateMedia({reducedMotion:'reduce'})
 await scroll(260)
 await settled(false)
 assert.match(await p.textContent('#floating'),/· 0\s*₽/)
 await p.tap('#floating')
 await p.waitForSelector('#cart')
 assert(await p.isHidden('#floating'))
 await p.tap('#dismiss')
 await settled(false)
 await scroll(0)
 await settled(true)
}
;(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined})
 const errors=[]
 const widths=[320,360,375,390,412,430]
 try{
  await Promise.all(widths.map(async width=>{
   const p=await b.newPage({viewport:{width,height:535},hasTouch:true,isMobile:true})
   p.setDefaultTimeout(7500)
   await p.addInitScript(()=>localStorage.setItem('muka.demo.cart','{"0-0":1}'))
   p.on('pageerror',err=>errors.push([width,p.url(),err.message]))
   for(const path of paths){
    try{await check(p,path)}catch(e){errors.push([width,path,e.message.split('\n')[0]])}
    if(errors.length>15)break
   }
   await checkEmpty(p)
   console.log(width,paths.length,'routes, errors:',errors.filter(e=>e[0]===width).length)
   await p.close()
  }))
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
