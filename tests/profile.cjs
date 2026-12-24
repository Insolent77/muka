const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const base=process.env.MUKA_URL||'http://127.0.0.1:3000/'
async function scenario(browser,width){
 const context=await browser.newContext({viewport:{width,height:760},hasTouch:width<600,isMobile:width<600})
 context.setDefaultTimeout(9000)
 const page=await context.newPage()
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 const click=s=>page.locator(s).first().click()
 const history=async()=>{
  await page.waitForSelector('.past:nth-of-type(2)')
  assert.deepEqual(await page.locator('summary b').allTextContents(),['№ 1002','№ 1001'])
  assert.equal(page.url(),base+'profile/')
  assert(!await page.isVisible('dialog'))
 }
 const login=async number=>{
  await page.fill('#account input[name=phone]',number)
  await click('#account form .red')
  await page.fill('#account input[name=code]','1234')
  await click('#account form .red')
 }
 try{
  for(const key of ['0-0','0-4']){
   await page.goto(base+'menu/')
   await click('#results [data-inc="'+key+'"]')
   await click('#basket')
   await click('#checkout')
   await click('#guest')
   await click('#fill')
   if(key==='0-4')await click('label:has([value="Самовывоз"])')
   await page.fill('[name=note]','Без приборов')
   await click('#pay')
   await page.waitForSelector('#history')
  }
  await click('#history')
  await login('8 (000) 000-00-01')
  await history()
  await click('[data-order="1001"] summary')
  const delivery=page.locator('[data-order="1001"]')
  assert.match(await delivery.innerText(),/Примерная/)
  assert.match(await delivery.innerText(),/Без приборов/)
  assert(await delivery.locator('.picture').isVisible())
  const staff=await context.newPage()
  await staff.goto(base+'staff/')
  await staff.locator('select').nth(1).selectOption('Готовится')
  await delivery.getByText('Готовится').waitFor()
  assert(await delivery.locator('.entry').isVisible())
  await click('[data-order="1001"] summary')
  assert(!await delivery.locator('.entry').isVisible())
  await click('summary')
  assert.doesNotMatch(await page.locator('details').first().innerText(),/Адрес/)
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await click('nav a[href="menu/"]')
  await click('#results [data-inc="0-0"]')
  await page.waitForFunction(()=>document.querySelector('#basket span').textContent.includes('730'))
  await page.goBack()
  await history()
  await click('[data-repeat="0"]')
  await page.waitForSelector('#cart .line:nth-child(2)')
  assert.equal((await page.innerText('#cart h2')).replace(/\s/g,''),'Корзина—1520₽')
  await click('#dismiss')
  await click('#logout')
  await login('+70000000002')
  await page.getByText('Заказов пока нет.').waitFor()
  await click('#logout')
  await login('0000000001')
  await history()
  await page.reload()
  await history()
  assert.deepEqual(errors,[])
  console.log(width,'passed')
 }finally{await context.close()}
}
;(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined})
 try{for(const batch of [[320,360,390],[430,768,1440]])await Promise.all(batch.map(w=>scenario(b,w)))}
 finally{await b.close()}
})()
