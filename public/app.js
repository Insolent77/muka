const $=s=>document.querySelector(s), dialog=$('dialog'), panel=$('#panel')
const staticSite=location.hostname.endsWith('.github.io')
if(staticSite) $('#profile').hidden=true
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
dialog.onclick=e=>{
 if(e.target!==dialog)return
 const r=dialog.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
}
const box=$('#cart'), params=new URLSearchParams(location.search)
const route=i=>'menu.html?category='+i
const icons=[4.4,23.1,41,59,77.4,95.1]
const split=k=>k.split('-').map(Number)
function icon(i){
 return '<span class="icon" style="--x:'+icons[i]+'%"></span>'
}
// The drawings on bread.jpg are unevenly spaced. Use their actual bounds.
const breadBounds=[
 [0,20,309,304],[310,20,316,304],[626,20,304,304],[930,20,324,304],
 [0,330,319,308],[319,330,259,308],[578,330,340,308],[918,330,336,308],
 [0,644,307,284],[307,644,306,284],[613,644,311,284],[924,644,330,284],
 [0,935,310,319],[310,935,315,319],[625,935,305,319],[930,935,324,319]
]
function visual(k){
 const {image,tile,columns=4}=dish(k)
 if(tile===undefined)return `<img class="actual" src="public/${image}" alt="">`
 if(image==='bread.jpg'){
  const [x,y,w,h]=breadBounds[tile]
  return `<svg class="art" viewBox="0 0 ${w} ${h}" aria-hidden="true"><svg width="${w}" height="${h}" overflow="hidden"><image href="public/bread.jpg" x="-${x}" y="-${y}" width="1254" height="1254"/></svg></svg>`
 }
 const step=100/Math.max(1,columns-1)
 const x=tile%columns*step, y=Math.floor(tile/columns)*step
 return `<span class="art" style="background-image:url(public/${image});background-size:${columns*100}% ${columns*100}%;background-position:${x}% ${y}%"></span>`
}
function controls(k){
 const q=cart[k]
 return q?`<div class="step"><button aria-label="Убрать" data-dec="${k}">−</button>${q}<button aria-label="Добавить" data-inc="${k}" ${q>=99?'disabled':''}>+</button></div>`:`<button class="add" aria-label="Добавить ${dish(k).name}" data-inc="${k}">+</button>`
}
function save(){
 localStorage.setItem('basket',JSON.stringify(cart))
 $('#basket span').textContent=total()?money(total()):'Корзина'
 $('#floating').hidden=!total()||!box.hidden
 $('#floating').textContent='Корзина · '+money(total())
 $('#basket').setAttribute('aria-expanded',!box.hidden)
 document.querySelectorAll('[data-qty]').forEach(el=>el.innerHTML=controls(el.dataset.qty))
}
const norm=v=>v.trim().toLowerCase().replaceAll('ё','е')
function render(){
 if(!$('#menu'))return
 const query=norm($('#search').value)
 const state=new URLSearchParams({category:active})
 if(query)state.set('q',query)
 history.replaceState(null,'','?'+state)
 $('#tabs').innerHTML=menu.map((c,i)=>`<button class="${!query&&active===i?'selected':''}" data-cat="${i}">${i<6?icon(i):visual(i+'-0')}${c.name}</button>`).join('')
 $('#results').innerHTML=menu.map((c,i)=>{
 if(!query&&i!==active)return ''
 const cards=c.items.map((d,j)=>{
 if(!norm(c.name+' '+d.name).includes(query))return ''
 const k=i+'-'+j
 return `<div class="card"><a href="dish.html?id=${k}&${state}"><div class="picture">${visual(k)}</div>${d.name}</a><div class="buy"><strong>${money(d.price)}</strong><div data-qty="${k}">${controls(k)}</div></div></div>`
 }).filter(Boolean)
 if(!cards.length)return ''
 return `<h2>${c.name}<small>${cards.length}</small></h2><div class="grid">${cards.join('')}</div>`+(query?'':gallery(c))
 }).join('')||'<p>Ничего не нашли. Попробуйте другое название.</p><button class="soft" data-cat="0">Сбросить поиск</button>'
}
function gallery(c){
 if(!c.photos.length)return ''
 return '<h2>Из кухни MUKA</h2><p>Фото раздела «'+c.name+'» из ВКонтакте</p><div class="photos">'+c.photos.map(n=>'<img loading="lazy" src="public/'+n+'.jpg" alt="'+c.name+'" data-photo="'+n+'" tabindex="0">').join('')+'</div>'
}
function openGallery(thumbnail){
 const slides=[...thumbnail.closest('.photos').querySelectorAll('[data-photo]')]
 let index=slides.indexOf(thumbnail)
 const arrow=(step,label)=>`<button class="slide-arrow" data-step="${step}" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>`
 show(`<div class="viewer">
  <h2>MUKA <small aria-live="polite"></small></h2>
  <div class="stage">
   <img alt="" draggable="false">
   ${slides.length>1?arrow(-1,'Предыдущее фото')+arrow(1,'Следующее фото'):''}
  </div>
 </div>`)
 const stage=$('.stage'), image=stage.querySelector('img')
 function change(step){
  index=(index+step+slides.length)%slides.length
  image.src=slides[index].src
  image.alt=slides[index].alt
  $('.viewer small').textContent=(index+1)+' / '+slides.length
  if(step&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   image.animate([{opacity:.4,transform:'translateX('+step*12+'px)'},{opacity:1,transform:'none'}],{duration:210,easing:'ease-out'})
  }
 }
 change(0)
 if(slides.length<2)return
 stage.querySelectorAll('button').forEach(button=>button.onclick=()=>change(+button.dataset.step))
 dialog.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault()
   change(e.key==='ArrowLeft'?-1:1)
  }
 }
 dialog.addEventListener('close',()=>{dialog.onkeydown=null},{once:true})
 let start
 image.ontouchstart=e=>{start=e.touches.length===1?e.touches[0]:null}
 image.ontouchcancel=()=>{start=null}
 image.ontouchend=e=>{
  if(!start)return
  const end=e.changedTouches[0], dx=end.clientX-start.clientX, dy=end.clientY-start.clientY
  start=null
  if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.5)change(dx<0?1:-1)
 }
}
function detail(){
 const k=params.get('id')
 if(!/^\d+-\d+$/.test(k)||!dish(k)){
 $('#detail').innerHTML='<p>Блюдо не найдено</p><a href="menu.html">← В меню</a>';return
 }
 const [i,j]=split(k),c=menu[i],d=dish(k)
 const pizza=['Классическая пицца с томатами, сыром и базиликом.','Ветчина и грибы на неаполитанской основе.','Пицца с грибной начинкой.','Цыплёнок с ароматным соусом песто.','Пицца с пряной колбасой пепперони.','Сладкая груша и пикантная горгонзола.','Сочетание четырёх видов сыра.','Ветчина и вяленые томаты.','Креветки со сладким ананасом.','Пицца с беконом.','Мясная пицца.','Пицца с курицей.','Пицца по мотивам салата «Цезарь».','Пармская пицца.','Пицца с ананасом.','Два вкуса в одной пицце. Укажите пожелания в комментарии к заказу.','Пицца с морепродуктами.']
 const description=d.description||(i===0&&pizza[j])||({'1-0':'Открытая лодочка из теста с сыром и яйцом.','2-5':'Семь маленьких хинкали с хрустящей жареной корочкой.','2-4':'Хинкали в нежном сливочном соусе.'})[k]||''
 document.title=d.name+' · MUKA Pizza'
 const back=route(i)+(params.has('q')?'&q='+encodeURIComponent(params.get('q')):'')
 const caption=d.tile===undefined?'Фото MUKA из ВКонтакте':'Иллюстрация · подача может отличаться'
 const portion=d.name.match(/\d+ шт\.|\d+(?:,\d+)? л/)?.[0]
 $('#detail').innerHTML=`<a href="${back}">← ${params.has('q')?'К результатам поиска':c.name}</a>
 <div class="product"><div><div class="picture">${visual(k)}</div><small>${caption}</small></div>
 <div><small>${c.name}</small><h1>${d.name}</h1><p>${description}</p>
 ${portion?'<p>Порция · '+portion+'</p>':''}
 <div class="buy"><strong>${money(d.price)}</strong><div data-qty="${k}">${controls(k)}</div></div>
 <p><a href="delivery.html">Доставка и самовывоз →</a></p>
 <small>Точный состав, вес порции и аллергены уточните в кафе по телефону <a href="tel:+79050145550">+7 (905) 014-55-50</a>.</small></div></div>
 ${gallery(c)}`
}
function closeCart(){
 box.hidden=true
 save()
}
function basket(){
 if(dialog.open)dialog.close()
 box.hidden=false
 $('#lines').innerHTML=Object.entries(cart).map(([k,q])=>`<div class="line"><a href="dish.html?id=${k}"><div class="picture">${visual(k)}</div><span><small>${menu[split(k)[0]].name}</small>${dish(k).name}</span></a><strong>${money(dish(k).price*q)}</strong>${controls(k)}</div>`).join('')
 $('#summary').innerHTML=total()?`<div class="title">Сумма блюд <strong>${money(total())}</strong></div><button class="red" id="checkout">${me.email?'Оформить заказ':'Заказать без профиля'}</button>${me.email?'':'<button id="signin">Войти или зарегистрироваться</button>'}`:'<p>Здесь появятся выбранные блюда.</p><a class="red" href="menu.html">Выбрать блюда</a>'
 if(staticSite && total()){
  $('#summary').innerHTML=`<div class="title">Сумма блюд <strong>${money(total())}</strong></div>
  <p>Заказ по телефону. Назовите блюда из корзины и уточните условия доставки.</p>
  <a class="red" href="tel:+79050145550">Позвонить +7 (905) 014-55-50</a>`
 }
 if($('#checkout'))$('#checkout').onclick=()=>{closeCart();checkout()}
 if($('#signin'))$('#signin').onclick=()=>{closeCart();account(false,true)}
 save()
}
$('#dismiss').onclick=closeCart
$('#basket').onclick=$('#floating').onclick=()=>box.hidden?basket():closeCart()
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!box.hidden)closeCart()
 if(e.key==='Enter'&&e.target.dataset.photo)e.target.click()
})
document.addEventListener('click',e=>{
 if(!box.hidden&&!e.target.closest('#basket,#floating,#cart,[data-inc],[data-dec]'))closeCart()
 const t=e.target.closest('[data-cat],[data-inc],[data-dec],[data-photo]')
 if(!t)return
 const {cat,inc,dec,photo}=t.dataset
 if(photo)return openGallery(t)
 if(cat!==undefined){
 active=+cat;$('#search').value='';render()
 $('#tabs .selected').scrollIntoView({block:'nearest',inline:'center'})
 window.scrollTo(0,0)
 return
 }
 const k=inc||dec
 cart[k]=Math.min(99,(cart[k]||0)+(inc?1:-1))
 if(!cart[k])delete cart[k]
 if(!box.hidden)basket()
 else save()
})
let previous=0
addEventListener('scroll',()=>{
 const y=Math.max(0,scrollY)
 if(Math.abs(y-previous)<9&&y>20)return
 $('header').classList.toggle('away',y>60&&y>previous)
 previous=y
},{passive:true})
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
 menu=await (await fetch('public/menu.json',{cache:'no-cache'})).json()
 $('nav a[href="'+(location.pathname.split('/').pop()||'./')+'"]')?.setAttribute('aria-current','page')
 if($('#categories'))$('#categories').innerHTML=menu.slice(0,6).map((c,i)=>`<a href="${route(i)}" style="--i:${i}">${icon(i)}${c.name}</a>`).join('')
 if($('#search')){
 active=menu[+params.get('category')]?+params.get('category'):0
 $('#search').value=params.get('q')||''
 $('#search').oninput=render
 render()
 const tab=$('#tabs .selected')
 if(tab&&innerWidth<=950)$('#tabs').scrollLeft=tab.offsetLeft-16
 }
 if($('#detail'))detail()
 save()
 if(!staticSite)me=await api('me')
}
addEventListener('pageshow',e=>{
 if(e.persisted){
  cart=JSON.parse(localStorage.getItem('basket')||'{}')
  closeCart()
  if(!staticSite)api('me').then(data=>me=data)
 }
})
init().catch(()=>show('Не удалось загрузить сайт. Обновите страницу.'))
