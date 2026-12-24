const $=s=>document.querySelector(s), dialog=$('dialog'), panel=$('#panel')
let menu=[],active=0,cart=JSON.parse(localStorage.getItem('basket')||'{}'),me={},pending=false
const money=n=>n.toLocaleString('ru-RU')+' ₽'
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const dish=k=>{const [i,j]=k.split('-');return menu[i]?.items[j]}
const total=()=>Object.entries(cart).reduce((sum,[k,q])=>sum+dish(k).price*q,0)
const error=e=>$('[role=alert]').textContent=e.message
async function api(path,data){
 const r=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 const result=await r.json()
 if(!r.ok)throw Error(result.message||'Попробуйте ещё раз')
 return result
}
function show(html){
 panel.innerHTML=html
 $('[role=alert]').textContent=''
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
$('#close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)dialog.close()}
function save(){
 localStorage.setItem('basket',JSON.stringify(cart))
 $('#basket span').textContent=total()?money(total()):'Корзина'
 $('#floating').hidden=!total()
 $('#floating').textContent='Корзина · '+money(total())
}
function row(k,full=false){
 const d=dish(k),q=cart[k]
 return `<div class="row"><span>${full?'<small>'+menu[k.split('-')[0]].name+'</small>':''}${d.name}</span><strong>${money(d.price*(full?q:1))}</strong>${q?`<div class="step"><button aria-label="Убрать" data-dec="${k}">−</button>${q}<button aria-label="Добавить" data-inc="${k}">+</button></div>`:`<button class="add" aria-label="Добавить ${d.name}" data-inc="${k}">+</button>`}</div>`
}
function render(){
 const query=$('#search').value.trim().toLowerCase().replaceAll('ё','е')
 $('#tabs').innerHTML=menu.map((c,i)=>`<button class="${!query&&active===i?'selected':''}" data-cat="${i}">${c.name}</button>`).join('')
 $('#results').innerHTML=menu.map((c,i)=>{
 if(!query&&i!==active)return ''
 const rows=c.items.map((d,j)=>(c.name+' '+d.name).toLowerCase().replaceAll('ё','е').includes(query)?row(i+'-'+j):'').join('')
 if(!rows)return ''
 const photos=c.photos.map(n=>`<img loading="lazy" src="${n}.jpg" alt="${c.name} · фото MUKA" data-photo="${n}" tabindex="0">`).join('')
 return (query?'<h3>'+c.name+'</h3>':`<div class="photos">${photos}</div>`)+'<div class="grid">'+rows+'</div>'
 }).join('')||'<p>Ничего не нашли. Попробуйте другое название.</p>'
}
$('#search').oninput=render
function basket(){
 show('<h2>Корзина</h2>'+(total()?Object.keys(cart).map(k=>row(k,true)).join('')+`<h3>Сумма блюд · ${money(total())}</h3><button class="red" id="checkout">${me.email?'Оформить заказ':'Заказать без профиля'}</button>${me.email?'':'<button id="signin">Войти или зарегистрироваться</button>'}`:'<p>Здесь появятся выбранные блюда.</p><a class="red" href="#menu" id="choose">Выбрать блюда</a>'))
 if($('#choose'))$('#choose').onclick=()=>dialog.close()
 if($('#checkout'))$('#checkout').onclick=checkout
 if($('#signin'))$('#signin').onclick=()=>account(false,true)
}
$('#basket').onclick=$('#floating').onclick=basket
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset.photo)e.target.click()})
document.addEventListener('click',e=>{
 const t=e.target.closest('[data-cat],[data-inc],[data-dec],[data-photo]')
 if(!t)return
 const {cat,inc,dec,photo}=t.dataset
 if(photo)return show(`<h2>MUKA</h2><img src="${photo}.jpg" alt="Фото блюда">`)
 if(cat!==undefined){
 active=+cat;$('#search').value='';render()
 $('#tabs .selected').scrollIntoView({block:'nearest',inline:'center'})
 if(t.closest('#categories'))$('#menu').scrollIntoView()
 $('#results').getAnimations().forEach(a=>{if(a.animationName==='enter')a.play()})
 return
 }
 const k=inc||dec
 cart[k]=Math.min(99,(cart[k]||0)+(inc?1:-1))
 if(!cart[k])delete cart[k]
 save()
 if(dialog.open)basket()
 render()
})
function formSubmit(fn){
 $('form').onsubmit=async e=>{
 e.preventDefault()
 if(pending)return
 pending=true
 const btn=e.target.querySelector('[type=submit]')
 btn.disabled=true
 try{await fn(Object.fromEntries(new FormData(e.target)))}catch(err){error(err)}
 finally{pending=false;btn.disabled=false}
 }
}
function account(register=false,fromCart=false){
 if(me.email){
 show(`<h2>Мой профиль</h2>${safe(me.email)} <button id="logout" class="soft">Выйти</button><h3>Мои заказы</h3>`+(me.orders.map(o=>`<p>№ ${o.id} · ${o.mode} · ${money(o.total)}<small>${safe(o.items.join(', '))}</small></p>`).join('')||'Заказов пока нет'))
 $('#logout').onclick=async()=>{try{await api('logout',{});me={};dialog.close()}catch(e){error(e)}}
 return
 }
 show(`<h2>${register?'Регистрация':'Вход'}</h2><form><label>Почта<input type="email" name="email" autocomplete="email" required></label><label>Пароль<input type="password" name="password" autocomplete="${register?'new':'current'}-password" minlength="8" maxlength="128" placeholder="От 8 символов" required></label><button class="red" type="submit">${register?'Создать профиль':'Войти'}</button></form><button id="switch">${register?'Уже есть профиль':'Зарегистрироваться'}</button>`)
 $('#switch').onclick=()=>account(!register,fromCart)
 formSubmit(async data=>{await api(register?'register':'login',data);me=await api('me');fromCart?checkout():account()})
}
$('#profile').onclick=()=>account()
function checkout(){
 const prev=me.orders?.[0]
 show(`<h2>Ваш заказ</h2><form>
 <div><label><input type="radio" name="mode" value="Доставка" checked> Доставка</label> <label><input type="radio" name="mode" value="Самовывоз"> Самовывоз</label></div>
 <input name="name" autocomplete="name" placeholder="Ваше имя" required maxlength="80" value="${safe(prev?.name||'')}">
 <input type="tel" name="phone" autocomplete="tel" placeholder="+7 (___) ___-__-__" required maxlength="24" value="${safe(prev?.phone||'')}">
 <input name="address" placeholder="Улица, дом, квартира" autocomplete="street-address" required maxlength="200" value="${safe(prev?.address||'')}">
 <small id="conditions">Стоимость доставки уточняется по телефону.</small>
 <textarea name="note" placeholder="Комментарий к заказу" maxlength="450"></textarea>
 <strong>Сумма блюд · ${money(total())}</strong>
 <small>Тестовый режим. Заказ сохранится на сервере сайта. Кафе его не получит. Для реального заказа позвоните <a href="tel:+79050145550">+7 (905) 014-55-50</a>.</small>
 <button type="submit" class="red">Оформить тестовый заказ</button></form><button id="back">Назад в корзину</button>`)
 $('#back').onclick=basket
 $('form').onchange=e=>{
 if(e.target.name!=='mode')return
 const pickup=e.target.value==='Самовывоз'
 const field=$('[name=address]')
 field.hidden=field.disabled=pickup
 $('#conditions').textContent=pickup?'Бор, Коммунистическая, 24А':'Стоимость доставки уточняется по телефону.'
 }
 formSubmit(async data=>{
 const order=await api('order',{address:'',...data,cart})
 cart={};save();render()
 show(`<h2>Заказ № ${order.id}</h2><p>Тестовый заказ сохранён. В кафе он не отправлен.</p><a class="red" href="tel:+79050145550">Позвонить в MUKA</a>`)
 me=await api('me')
 })
}
async function init(){
 menu=await (await fetch('menu.json')).json()
 $('#categories').innerHTML=menu.slice(0,6).map((c,i)=>`<button data-cat="${i}" style="--i:${i};--x:${[4.4,23.1,41,59,77.4,95.1][i]}%"><span class="icon"></span>${c.name}</button>`).join('')
 save();render();me=await api('me')
}
init().catch(()=>show('Не удалось загрузить сайт. Обновите страницу.'))
