// Presentation only. No account, order or payment requests leave the browser.
const SESSION='muka.demo.phone', ORDERS='muka.demo.orders', CART='muka.demo.cart'
const sample='+70000000001'
// The same dialog can be opened from any page or from its own static URL.
const overlayPaths=['checkout/']
// After a full reload the underlying page is the home template.
if(overlayPaths.includes(currentPath()))history.replaceState(null,'',location.href)
function openOverlay(path){
 if(currentPath()===path)return
 const target=new URL(path,root)
 if(overlayPaths.includes(currentPath()))history.replaceState(history.state,'',target)
 else history.pushState({overlay:true},'',target)
}
function leaveOverlay(){
 if(!overlayPaths.includes(currentPath()))return
 if(history.state?.overlay)history.back()
 else{
  history.replaceState(null,'',root)
  document.title='MUKA Pizza — кафе и доставка на Бору'
  $('nav a[href="./"]').setAttribute('aria-current','page')
 }
}
function restoreOverlay(){
 if(!menu.length)return
 const path=currentPath()
 if(!overlayPaths.includes(path)){
  if(dialog.open)dialog.close()
  renderAccount()
  return
 }
 box.hidden=true
 refreshCart()
 if(!total()){
  screen('Корзина пока пуста','<a class="red" href="menu/">Выбрать блюда</a>')
 }else if(session())checkout()
 else choosePath()
}
addEventListener('popstate',restoreOverlay)
const session=()=>localStorage.getItem(SESSION)
const orders=()=>JSON.parse(localStorage.getItem(ORDERS)||'[]')
const validQty=q=>Number.isInteger(q)&&q>0&&q<=99
const notice='<p class="notice"><b>Деморежим</b> · Только вымышленные данные. Имя, телефон, адрес и комментарий сохранятся в этом браузере. Заказ не отправится в кафе, деньги не спишутся.</p>'

function storeBasket(){
 localStorage.setItem(CART,JSON.stringify(cart))
}
function loadBasket(){
 const saved=JSON.parse(localStorage.getItem(CART)||localStorage.getItem('basket')||'{}')
 cart=Object.fromEntries(Object.entries(saved).filter(([k,q])=>/^\d+-\d+$/.test(k)&&dish(k)&&validQty(q)))
 if(localStorage.getItem('basket')!==null){
  storeBasket()
  localStorage.removeItem('basket')
 }
 $('#profile').classList.toggle('logged',!!session())
}
function syncDemo(){
 if(!menu.length)return
 loadBasket()
 if(overlayPaths.includes(currentPath()))return restoreOverlay()
 if(dialog.open)dialog.close()
 if(!box.hidden)basket()
 else refreshCart()
 renderAccount()
}
addEventListener('pageshow',e=>{if(e.persisted)syncDemo()})
addEventListener('storage',e=>{
 if(e.key===ORDERS)return renderAccount()
 if(!e.key||[SESSION,CART].includes(e.key))syncDemo()
})

function cartActions(warning=''){
 const empty=!total()
 $('#summary').innerHTML=`
 ${warning?'<p role="status" class="notice">'+safe(warning)+'</p>':''}
 ${empty?'<p>Корзина пока пуста. <a href="menu/">Выбрать блюда →</a></p>':''}
 <button class="red" id="checkout" ${empty?'disabled':''}>Оформить заказ</button>
 <button class="outline" data-call>Позвонить в кафе</button>
 <div class="free-delivery">Бесплатная доставка</div>
 <small>Деморежим · без оплаты и звонков</small>`
 $('#checkout').onclick=()=>{
  if(!total())return
  closeCart()
  openOverlay('checkout/')
  if(session())checkout()
  else choosePath()
 }
}
document.addEventListener('click',e=>{
 if(!e.target.closest('[data-call]'))return
 e.preventDefault()
 const fromCart=!!e.target.closest('#cart')
 if(fromCart)closeCart()
 screen('Позвонить в кафе',`<p class="notice">Деморежим · звонок не совершается.</p>
 <strong>+7 (905) 014-55-50</strong><p>Ежедневно с 10:00 до 22:00</p>
 <button class="red" id="done">${fromCart?'Вернуться в корзину':'Понятно'}</button>`)
 $('#done').onclick=()=>fromCart?basket():dialog.close()
})
function screen(title,content){
 if($('#account .auth')&&currentPath()==='checkout/')$('#account').replaceChildren()
 show(`<div class="demo"><h2>${title}</h2>${content}</div>`)
 panel.scrollTop=0
 $('#modal-title').tabIndex=-1
 $('#modal-title').focus({preventScroll:true})
}
dialog.addEventListener('close',()=>{
 if(!dialog.open){
  panel.replaceChildren()
  leaveOverlay()
 }
})
function choosePath(){
 screen('Оформление заказа',`${notice}
 <div class="title">Сумма заказа <strong>${money(total())}</strong></div>
 <button class="red" id="guest">Оформить без регистрации</button>
 <button class="outline" id="signin">Войти в личный кабинет</button>
 <small>Гостевой заказ появится в профиле при входе с тем же тестовым номером в этом браузере.</small>
 <button class="link" id="back">← В корзину</button>`)
 $('#guest').onclick=checkout
 $('#signin').onclick=()=>login(true)
 $('#back').onclick=basket
}

function normalizePhone(raw){
 const s=raw.trim()
 if(!/^\+?[\d\s()\-]+$/.test(s))return ''
 const digits=s.replace(/\D/g,'')
 if(s.startsWith('+')&&!/^7\d{10}$/.test(digits))return ''
 if(/^\d{10}$/.test(digits))return '+7'+digits
 return /^[78]\d{10}$/.test(digits)?'+7'+digits.slice(1):''
}
function formatted(phone){
 const d=phone.slice(2)
 return '+7 ('+d.slice(0,3)+') '+d.slice(3,6)+'-'+d.slice(6,8)+'-'+d.slice(8)
}
function phoneField(phone){
 return `<label>Тестовый телефон<input type="tel" inputmode="tel" name="phone" required maxlength="24" autocomplete="off" placeholder="+7 (000) 000-00-01" value="${phone?formatted(phone):''}" ${phone?'readonly':''}></label>`
}
function bindPhone(field){
 field.oninput=()=>{
  field.setCustomValidity('')
  const value=normalizePhone(field.value)
  if(value&&field.value.replace(/\D/g,'').length===11&&field.selectionStart===field.value.length)field.value=formatted(value)
 }
 field.onblur=()=>{
  const value=normalizePhone(field.value)
  if(value)field.value=formatted(value)
 }
}
function handleForm(fn,container=panel){
 const form=container.querySelector('form')
 form.onsubmit=e=>{
  e.preventDefault()
  const tel=form.elements.phone
  const phone=tel&&normalizePhone(tel.value)
  if(tel&&!phone){
   tel.setCustomValidity('Введите 10 цифр после +7, например +7 (000) 000-00-01')
   tel.reportValidity()
   return
  }
  try{fn(form.elements,phone)}
  catch(err){
   (container.querySelector('[role=alert]')||$('dialog [role=alert]')).textContent='Не удалось сохранить данные. Проверьте доступ к хранилищу браузера.'
   console.error(err)
  }
 }
 if(form.elements.phone)bindPhone(form.elements.phone)
}
function login(fromCart=false){
 const target=fromCart?panel:$('#account')
 const present=fromCart?screen:(title,html)=>{
  target.innerHTML=`<div class="auth demo"><h2>${title}</h2>${html}<p role="alert"></p></div>`
 }
 present('Вход по телефону',`<p class="notice"><b>Деморежим</b> · Введите вымышленный номер. Настоящая SMS не отправляется.</p>
 <form autocomplete="off">${phoneField()}
 <button type="button" class="link" id="sample">Вставить +7 (000) 000-00-01</button>
 <button class="red" type="submit">Получить тестовый код</button></form>
 ${fromCart?'<button class="link" id="back">← К оформлению</button>':clearButton}`)
 $('#sample').onclick=()=>fillPhone($('[name=phone]'))
 if(fromCart)$('#back').onclick=choosePath
 else $('#clear').onclick=confirmClear
 handleForm((fields,phone)=>{
  present('Код для входа',`<p>${formatted(phone)}</p>
  <div class="notice">Демонстрационный код <b class="pin">1234</b><br>SMS не отправлялась.</div>
  <form autocomplete="off"><label>Код из четырёх цифр<input name="code" inputmode="numeric" maxlength="4" required placeholder="••••"></label>
  <button class="red" type="submit">Войти</button></form>
  <button class="link" id="change">Изменить номер</button>`)
  $('#change').onclick=()=>login(fromCart)
  $('[name=code]').oninput=()=>{$('[role=alert]').textContent=''}
  handleForm(({code})=>{
   if(code.value!=='1234'){
    $('[role=alert]').textContent='Неверный код. Введите 1234.'
    code.select()
    return
   }
   localStorage.setItem(SESSION,phone)
   $('#profile').classList.add('logged')
   if(fromCart&&total())checkout()
   else renderAccount()
  },target)
 },target)
}
function fillPhone(input){
 input.value=formatted(sample)
 input.setCustomValidity('')
}
function itemsNow(){
 return Object.entries(cart).map(([k,qty])=>({
  category:menu[split(k)[0]].name,name:dish(k).name,slug:dish(k).slug,price:dish(k).price,qty
 }))
}
function receipt(items,sum){
 return `<div class="receipt">${items.map(item=>`<div class="entry"><span>${safe(item.name)}<small>${safe(item.category)} · ${item.qty} × ${money(item.price)}</small></span><strong>${money(item.qty*item.price)}</strong></div>`).join('')}
 <div class="title">Итого <strong>${money(sum)}</strong></div></div>`
}
function checkout(){
 if(!total())return basket()
 const user=session()
 const items=itemsNow(),sum=total()
 screen('Ваш заказ',`${notice}
 <form autocomplete="off">
 <div class="title"><strong>${user?'Личный кабинет':'Без регистрации'}</strong>
 <button type="button" class="link" id="fill">Заполнить пример</button></div>
 <div class="fields"><label>Имя<input name="name" required maxlength="60" pattern=".*\\S.*" placeholder="Тестовый Гость"></label>${phoneField(user)}</div>
 <fieldset><legend>Как получить заказ</legend><div class="options">
 <label><input type="radio" name="mode" value="Доставка" checked>Доставка</label>
 <label><input type="radio" name="mode" value="Самовывоз">Самовывоз</label></div></fieldset>
 <label id="locationField">Адрес доставки<input name="address" required maxlength="180" pattern=".*\\S.*" placeholder="Бор, ул. Примерная, 1"></label>
 <small id="pickup" hidden>Бор, ул. Коммунистическая, 24А · 10:00–22:00</small>
 <label>Комментарий <small>необязательно</small><textarea name="note" rows="2" maxlength="400" placeholder="Например, без приборов"></textarea></label>
 <fieldset><legend>Способ оплаты · демо</legend><div class="options">
 <label><input type="radio" name="payment" value="Карта" checked>Карта</label>
 <label><input type="radio" name="payment" value="СБП">СБП</label></div></fieldset>
 <strong>Состав заказа</strong>${receipt(items,sum)}
 <small>Тестовая оплата без списания денег. Реквизиты не нужны.</small>
 <button type="submit" class="red" id="pay">Оплатить тестовый заказ</button>
 </form><button class="link" id="back">← В корзину</button>`)
 const form=$('.demo form'), f=form.elements
 $('#fill').onclick=()=>{
  f.name.value='Тестовый Гость'
  if(!user)fillPhone(f.phone)
  f.address.value='Бор, ул. Примерная, 1'
 }
 form.onchange=e=>{
  if(e.target.name!=='mode')return
  const pickup=f.mode.value==='Самовывоз'
  $('#locationField').hidden=f.address.disabled=pickup
  $('#pickup').hidden=!pickup
 }
 $('#back').onclick=basket
 handleForm((fields,phone)=>{
  if(session()!==user||!total()||JSON.stringify(cart)!==localStorage.getItem(CART)){
   syncDemo()
   return
  }
  const history=orders()
  const id=(history[0]?.id||1000)+1
  const mode=fields.mode.value
  const order={id,phone,name:fields.name.value.trim(),date:new Date().toISOString(),items,sum,mode,payment:fields.payment.value,paid:true,
   status:'Новый',deliveryFee:0,address:mode==='Доставка'?fields.address.value.trim():'',note:fields.note.value.trim()}
  localStorage.setItem(ORDERS,JSON.stringify([order,...history]))
  cart={}
  storeBasket()
  refreshCart()
  screen('Заказ № '+id,`<div class="success">✓ Тестовая оплата прошла</div>
  <p>${order.mode} · ${order.payment} · <strong>${money(sum)}</strong></p>
  <p>Деньги не списаны. Кафе не получит этот заказ.</p>
  ${user?'':'<small>Войдите с тем же тестовым номером, чтобы увидеть заказ в истории.</small>'}
  <button class="red" id="history">${user?'Мои заказы':'Войти в профиль'}</button>
  <button class="outline" id="done">Готово</button>`)
  $('#history').onclick=()=>location.replace(new URL('profile/',root))
  $('#done').onclick=()=>dialog.close()
 })
}
const clearButton='<button class="link" id="clear">Очистить демоданные</button>'
function confirmClear(){
 screen('Очистить демоданные?',`<p>Удалятся корзина, текущий вход и заказы всех тестовых номеров MUKA в этом браузере.</p>
 <button class="red" id="confirm">Удалить демоданные</button><button class="outline" id="cancel">Отмена</button>`)
 $('#cancel').onclick=()=>dialog.close()
 $('#confirm').onclick=()=>{
  cart={}
  refreshCart()
  for(const key of [SESSION,ORDERS,CART])localStorage.removeItem(key)
  $('#profile').classList.remove('logged')
  dialog.close()
  login()
 }
}
const statuses=['Новый','Принят','Готовится','Готов','В пути','Выполнен','Отменён']
const positionWord=new Intl.PluralRules('ru')
function itemKey(item){
 const i=menu.findIndex(c=>c.name===item.category)
 const j=menu[i]?.items.findIndex(d=>item.slug?d.slug===item.slug:d.name===item.name)
 return j>=0?i+'-'+j:null
}
function repeatOrder(order,button,action){
 function apply(){
  loadBasket()
  if(session()!==normalizePhone(order.phone))return renderAccount()
  if(!action&&total()){
   const choices=document.createElement('div')
   choices.className='repeat-options'
   choices.innerHTML='<p>В корзине уже есть блюда на '+money(total())+'. При замене они будут удалены.</p>'+
    '<button class="red" data-action="add">Добавить к корзине</button>'+
    '<button class="outline" data-action="replace">Заменить</button>'+
    '<button class="link" data-action="cancel">Отмена</button>'
   button.hidden=true
   button.after(choices)
   choices.querySelector('button').focus()
   choices.onclick=e=>{
    const choice=e.target.dataset.action
    if(!choice)return
    choices.remove()
    button.hidden=false
    button.focus({preventScroll:true})
    if(choice!=='cancel')repeatOrder(order,button,choice)
   }
   return
  }
  const next=action==='replace'?{}:{...cart}
  const missing=[],warnings=[]
  for(const item of order.items){
   const key=itemKey(item)
   if(!key||!validQty(item.qty)){missing.push(item.name);continue}
   const price=dish(key).price
   if(price!==item.price)warnings.push(`${item.name}: цена изменилась с ${money(item.price)} до ${money(price)}.`)
   const count=(next[key]||0)+item.qty
   if(count>99)warnings.push(item.name+': в корзине максимум 99 шт.')
   next[key]=Math.min(99,count)
  }
  if(missing.length)warnings.push('Больше нет в меню: '+missing.join(', ')+'.')
  if(Object.keys(next).length)cart=next
  storeBasket()
  basket()
  cartActions(warnings.join(' '))
 }
 if(navigator.locks)navigator.locks.request(CART,apply)
 else apply()
}
function orderDetails(o){
 const delivery=o.mode==='Доставка'
 const entries=o.items.map(item=>{
  const k=itemKey(item)
  return `<div class="entry"><div class="picture">${k?visual(k):'—'}</div>
   <span>${safe(item.name)}<small>${Number(item.qty)} × ${money(Number(item.price))}</small></span>
   <strong>${money(item.qty*item.price)}</strong></div>`
 }).join('')
 return `<div class="order-body">${entries}
 <dl><dt>Имя</dt><dd>${safe(o.name||'Не сохранено')}</dd>
 ${delivery?'<dt>Адрес</dt><dd>'+safe(o.address||'Не сохранён')+'</dd>':''}
 <dt>Комментарий</dt><dd>${safe(o.note===undefined?'Не сохранён':o.note||'Без комментария')}</dd>
 <dt>Оплата</dt><dd>${safe(o.payment)} · ${o.paid?'Оплачено (тест)':'Не оплачено'}</dd>
 <dt>Доставка</dt><dd>${money(Number(o.deliveryFee??0))}</dd>
 <dt>Итого</dt><dd><strong>${money(Number(o.sum))}</strong></dd></dl></div>`
}
function orderCard(o,i,opened){
 const count=o.items.length
 const word=({one:'позиция',few:'позиции'})[positionWord.select(count)]||'позиций'
 return `<article class="past"><details ${opened?'open':''} data-order="${safe(o.id)}">
 <summary><span><b>№ ${safe(o.id)}</b><small>${new Date(o.date).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'})}</small></span>
 <span class="state">${safe(o.status||'Новый')}</span>
 <span>${safe(o.mode)}<small>${count} ${word}</small></span>
 <strong>${money(Number(o.sum))}</strong></summary>
 ${orderDetails(o)}</details>
 <button class="outline" data-repeat="${i}">Повторить заказ</button></article>`
}
function renderAccount(){
 if(!menu.length||currentPath()==='checkout/')return
 if($('#staff'))return renderStaff()
 const account=$('#account')
 if(!account)return
 const phone=session()
 if(!phone){
  if(!account.querySelector('.auth'))login()
  return
 }
 const expanded=new Set([...account.querySelectorAll('details[open]')].map(d=>d.dataset.order))
 const mine=orders().filter(o=>normalizePhone(o.phone)===phone).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)||b.id-a.id)
 account.innerHTML=`<div class="title identity"><strong>${safe(formatted(phone))}</strong><button class="link" id="logout">Выйти</button></div>
 <p class="notice">Деморежим · Номер подтверждён тестовым кодом. Заказы видны только в этом браузере.</p>
 <h2>Мои заказы</h2>
 ${mine.map((o,i)=>orderCard(o,i,expanded.has(String(o.id)))).join('')||'<p>Заказов пока нет.</p><a class="red" href="menu/">Открыть меню</a>'}
 <div>${clearButton}</div>`
 $('#logout').onclick=()=>{
  localStorage.removeItem(SESSION)
  $('#profile').classList.remove('logged')
  renderAccount()
 }
 $('#clear').onclick=confirmClear
 account.querySelectorAll('[data-repeat]').forEach(btn=>btn.onclick=()=>repeatOrder(mine[btn.dataset.repeat],btn))
}
function renderStaff(){
 const list=orders()
 $('#staff').innerHTML=list.map((o,i)=>`<article class="past">
 <b>№ ${safe(o.id)} · ${safe(o.mode)}</b>
 <p>${o.items.map(item=>safe(item.name)+' × '+Number(item.qty)).join(', ')}</p>
 <label>Статус <select data-status="${i}">${statuses.filter(s=>s!=='В пути'||o.mode==='Доставка').map(s=>`<option ${s===o.status?'selected':''}>${s}</option>`).join('')}</select></label></article>`).join('')||'<p>Пока нет тестовых заказов.</p>'
 $('#staff').onchange=e=>{
  const history=orders()
  const order=history.find(o=>o.id===list[e.target.dataset.status].id)
  if(!order)return renderStaff()
  order.status=e.target.value
  localStorage.setItem(ORDERS,JSON.stringify(history))
 }
}
$('#profile').onclick=()=>location.assign(new URL('profile/',root))
