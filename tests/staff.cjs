const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const base=process.env.MUKA_URL||'http://127.0.0.1:3000/'
async function scenario(browser,width){
 const context=await browser.newContext({viewport:{width,height:820},hasTouch:width<600,isMobile:width<600})
 context.setDefaultTimeout(9500)
 const issues=[]
 context.on('page',p=>p.on('pageerror',e=>issues.push(e.message)))
 const s=await context.newPage()
 const click=sel=>s.locator(sel).click()
 const count=async n=>assert.equal(await s.locator('article').count(),n)
 const nav=i=>click('nav [data-index="'+i+'"]')
 const tab=i=>click('#filters [data-index="'+i+'"]')
 const ticket=id=>s.locator('[data-ticket="'+id+'"]')
 const step=async(id,label)=>{
  await ticket(id).getByRole('button',{name:label,exact:true}).click()
 }
 const fits=async()=>assert(await s.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 try{
  await s.addInitScript(()=>{
   window.plays=0
   document.addEventListener('playing',()=>window.plays++,true)
   const Native=window.Audio
   window.Audio=class extends Native{
    constructor(src){super(src);this.addEventListener('playing',()=>window.plays++)}
   }
  })
  await s.goto(base+'staff/')
  await count(6)
  assert.equal(await s.locator('#basket,#profile,select').count(),0)
  await fits()
  for(let i=1;i<=6;i++){await tab(i);await count(1)}
  await tab(2)
  await s.fill('#query','Алиса')
  assert(await s.getByText('Ничего не найдено').isVisible())
  await click('[data-go="0"]')
  for(const q of ['№ 908','алиСА','примерная, 1','8 (000) 000-09-00','+70000000900','0900']){
   await s.fill('#query',q)
   await count(1)
   assert(await ticket(908).isVisible())
  }
  await click('#clear')
  await nav(1)
  await count(2)
  await fits()
  await nav(0)
  for(const label of ['Подтвердить оплату (демо)','Начать готовить','Готово','Выдать','Завершить'])await step(907,label)
  await nav(2)
  await count(3)
  assert.equal(await s.locator('article button').count(),0)
  await nav(0)
  await ticket(908).locator('[data-act=cancel]').click()
  await click('#confirm')
  assert(await s.isVisible('dialog'))
  await s.fill('textarea','Тест отмены')
  await click('#confirm')
  await nav(2)
  await ticket(908).getByText(/Тест отмены/).waitFor()
  await s.reload()
  await nav(2)
  await count(4)
  assert.equal(await s.locator('article button').count(),0)
  await nav(0)
  await click('.tools summary')
  await click('#samples')
  await count(0)
  await fits()
  assert.equal(await s.evaluate(()=>window.plays),0)
  await click('#sound')
  await s.waitForFunction(()=>window.plays===1)
  const p=await context.newPage()
  await p.goto(base+'menu/')
  await p.click('.add')
  await p.waitForFunction(()=>document.querySelector('#basket span').textContent.includes('730'))
  for(const el of ['#basket','#checkout','#guest','#fill','#pay','#history','#sample','#account form .red'])await p.click(el)
  await p.fill('[name=code]','1234')
  await p.click('#account form .red')
  await p.waitForSelector('.past')
  await s.waitForFunction(()=>window.plays===2)
  assert.match(await s.textContent('#toast'),/1001/)
  await s.bringToFront()
  await count(1)
  await ticket(1001).locator('summary').click()
  await fits()
  for(const [label,status] of [['Принять','Принят'],['Начать готовить','Готовится'],['Готово','Готов'],['Передать курьеру','В пути'],['Завершить','Выполнен']]){
   await step(1001,label)
   await p.getByText(status,{exact:true}).waitFor()
  }
  await count(0)
  await nav(2)
  await count(1)
  assert.equal(await s.evaluate(()=>window.plays),2)
  await click('#reset')
  await click('#back')
  await count(1)
  await click('#reset')
  await click('#confirm')
  await p.getByText('Заказов пока нет.').waitFor()
  await count(6)
  assert.deepEqual(issues,[])
  console.log(width,'passed')
 }finally{await context.close()}
}
;(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined})
 try{
  await Promise.all([390,1366].map(w=>scenario(b,w)))
  if(process.env.FULL_STAFF)await Promise.all([320,768,1024].map(w=>scenario(b,w)))
 }
 finally{await b.close()}
})()
