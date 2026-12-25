'use strict'
const $=s=>document.querySelector(s)
const ORDERS='muka.demo.orders', SAMPLES='muka.demo.staff.samples'
const read=key=>JSON.parse(localStorage.getItem(key)||'[]')
const save=(key,data)=>localStorage.setItem(key,JSON.stringify(data))
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const money=n=>Number(n).toLocaleString('ru-RU')+' ₽'
const date=o=>new Date(o.date).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'})
const digits=s=>s.replace(/\D/g,'').replace(/^[78](?=\d{10}$)/,'7')
const normalize=s=>s.toLowerCase().replaceAll('ё','е').replace(/\s+/g,' ').trim()
const done=o=>['Выполнен','Отменён'].includes(o.status)
const kitchen=o=>o.paid&&['Принят','Готовится'].includes(o.status)
const sections=['Заказы','Кухня','Архив']
const filters=['Все','Новые','Ожидают оплаты','Ожидают готовки','Готовятся','Готовы','В доставке']
const matches=[
 ()=>true,o=>o.status==='Новый',o=>!o.paid,o=>o.paid&&o.status==='Принят',
 o=>o.status==='Готовится',o=>['Готов','Выдан'].includes(o.status),o=>o.status==='В пути'
]
const stateClass={'Новый':'fresh','Принят':'waiting','Готовится':'cooking','Готов':'ready','В пути':'road','Выдан':'ready','Выполнен':'ready','Отменён':'cancelled'}
let section=0,filter=0,list=[],sound=false,toastTimer
const expanded=new Set()
function examples(){
 const stages=['Новый','Принят','Принят','Готовится','Готов','В пути','Выполнен','Отменён']
 return stages.map((status,i)=>{
  const pickup=[1,4,6].includes(i)
  const items=[{name:i%2?'Пепперони':'Маргарита',qty:i%3===0?2:1,price:i%2?790:730}]
  if(i%2===0)items.push({name:'Морс клюквенный',qty:2,price:150})
  return {id:908-i,status,paid:i!==1,payment:i%2?'Карта':'СБП',items,mode:pickup?'Самовывоз':'Доставка',
   name:['Алиса','Марк','Соня','Лев','Мира','Ян','Вера','Максим'][i],phone:'+7000000090'+i,
   address:pickup?'':'Тестоград, ул. Примерная, '+(i+1),note:i%2?'Без приборов':'Разрезать на 8 кусочков',
   date:new Date(Date.now()-(i*6+2)*60000).toISOString(),sum:items.reduce((s,x)=>s+x.qty*x.price,0),
   reason:i===7?'По просьбе клиента':''}
 })
}
function current(){
 return [...read(ORDERS),...read(SAMPLES).map(o=>({...o,sample:true}))].map(o=>({status:'Новый',...o}))
}
function next(o){
 if(done(o))return
 if(o.status==='Новый')return ['Принять','Принят']
 if(!o.paid)return ['Подтвердить оплату (демо)',o.status]
 switch(o.status){
  case 'Принят':return ['Начать готовить','Готовится']
  case 'Готовится':return ['Готово','Готов']
  case 'Готов':return o.mode==='Самовывоз'?['Выдать','Выдан']:['Передать курьеру','В пути']
  case 'Выдан':case 'В пути':return ['Завершить','Выполнен']
 }
}
function find(o,q){
 if(!q)return true
 if(normalize([o.name,o.address].join(' ')).includes(q))return true
 if(!/^[№#\d+()\s.\-–]+$/.test(q))return false
 const d=digits(q)
 if(!d)return false
 const phone=digits(o.phone||'')
 return String(o.id).includes(d)||phone.includes(d)||(d.length>1&&d.startsWith('8')&&phone.startsWith('7'+d.slice(1)))
}
function elapsed(value){
 const minutes=Math.max(0,Math.floor((Date.now()-Date.parse(value))/60000))
 if(minutes<1)return 'только что'
 return (minutes>=60?Math.floor(minutes/60)+' ч ':'')+minutes%60+' мин назад'
}
function card(o){
 const action=next(o),id=Number(o.id),cook=section===1
 const phone=digits(o.phone||'').replace(/^7(\d{3})(\d{3})(\d\d)(\d\d)$/,'+7 ($1) $2-$3-$4')
 const lines=o.items.map(x=>`<li><b>${Number(x.qty)} ×</b> ${esc(x.name)}<span>${money(x.price*x.qty)}</span></li>`).join('')
 const dishes=`<ul>${lines}</ul><p class="note">${esc(o.note||'Без комментария')}</p>`
 return `<article data-ticket="${id}" class="${o.status==='Новый'?'new':''}">
 <div class="top"><b>№ ${id}</b><span class="badge ${stateClass[o.status]||''}">${esc(o.status)}</span>
 ${o.sample?'<small>Пример</small>':''}<time>${date(o)}</time></div>
 <small data-age="${esc(o.date)}">${elapsed(o.date)}</small>
 <div class="client"><strong>${esc(o.name||'Имя не указано')}</strong><span>${esc(phone)}</span></div>
 <div class="mode">${esc(o.mode)}${o.mode==='Доставка'?' · '+esc(o.address||'Адрес не сохранён'):''}</div>
 ${cook?dishes:''}
 <details data-id="${id}" ${expanded.has(id)?'open':''}>
 <summary>${cook?'Показать расчёт':'Состав и комментарий · '+o.items.length}</summary>
 ${cook?'<ul>'+lines+'</ul>':dishes}
 <div class="pair">Доставка <span>${money(o.deliveryFee||0)}</span></div>
 </details>
 ${o.reason?'<p class="note">Отмена · '+esc(o.reason)+'</p>':''}
 <div class="pair payment"><span class="${o.paid?'paid':'unpaid'}">${esc(o.payment)} · ${o.paid?'Оплачено':'Не оплачено'}</span><b>${money(o.sum)}</b></div>
 ${action?`<div class="buttons"><button class="primary" data-act="next">${action[0]}</button><button data-act="cancel">Отменить</button></div>`:''}
 </article>`
}
function tabs(labels,groups,active){
 return labels.map((label,i)=>`<button data-index="${i}" aria-pressed="${i===active}">${label} <span>${groups[i].length}</span></button>`).join('')
}
function render(){
 const q=normalize($('#query').value)
 const active=list.filter(o=>!done(o))
 const groups=[active,active.filter(kitchen),list.filter(done)]
 const buckets=matches.map(match=>active.filter(match))
 $('nav').innerHTML=tabs(sections,groups,section)
 $('#filters').hidden=section!==0
 $('#filters').innerHTML=tabs(filters,buckets,filter)
 $('#clear').hidden=!$('#query').value
 $('h1').textContent=['Заказы кафе','Кухня','Архив'][section]
 $('#samples').textContent=read(SAMPLES).length?'Убрать примеры':'Добавить примеры'
 const rows=(section?groups[section]:buckets[filter]).filter(o=>find(o,q))
 rows.sort((a,b)=>{
  const dt=Date.parse(b.date)-Date.parse(a.date)
  if(section===1)return -dt
  return Number(b.status==='Новый')-Number(a.status==='Новый')||dt||b.id-a.id
 })
 $('#results').classList.toggle('kitchen',section===1)
 const other=active.filter(o=>find(o,q)).length
 const archived=groups[2].filter(o=>find(o,q)).length
 $('#results').innerHTML=rows.map(card).join('')||`<div class="empty"><h2>${q?'Ничего не найдено':'Здесь пока нет заказов'}</h2>
 ${q?'<p>Измените запрос или выберите другой раздел.</p>':''}
 ${other?'<button data-go="0">Все активные · '+other+'</button>':''}
 ${q&&archived?'<button data-go="2">Архив · '+archived+'</button>':''}</div>`
}
function notify(text){
 const toast=$('#toast')
 toast.textContent=text
 toast.hidden=false
 clearTimeout(toastTimer)
 toastTimer=setTimeout(()=>toast.hidden=true,6000)
}
const bell=new Audio('public/order.wav')
async function ring(){
 try{bell.currentTime=0;await bell.play()}
 catch{
  sound=false
  updateSound()
  notify('Звук недоступен. Проверьте разрешение на воспроизведение.')
 }
}
function updateSound(){
 $('#sound').setAttribute('aria-pressed',String(sound))
 $('#sound').textContent=sound?'Выключить звук':'Включить звук'
}
$('#sound').onclick=()=>{
 sound=!sound
 updateSound()
 if(sound)ring()
 else bell.pause()
}
function refresh(announce=false){
 const known=new Set(list.map(o=>o.id))
 list=current()
 const fresh=list.filter(o=>!o.sample&&!known.has(o.id)&&o.status==='Новый')
 if(announce&&fresh.length){
  notify('Новый заказ № '+fresh.map(o=>o.id).join(', '))
  if(sound)ring()
 }
 render()
}
function locked(fn){
 return navigator.locks?navigator.locks.request(ORDERS,fn):fn()
}
function change(snapshot,reason){
 locked(()=>{
  const key=snapshot.sample?SAMPLES:ORDERS
  const rows=read(key)
  const o=rows.find(o=>o.id===snapshot.id&&o.date===snapshot.date)
  if(o)o.status ||= 'Новый'
  if(!o||done(o)||o.status!==snapshot.status||o.paid!==snapshot.paid){
   refresh()
   return notify('Заказ уже изменён. Проверьте его статус.')
  }
  if(reason){
   o.status='Отменён'
   o.reason=reason
  }else{
   const action=next(o)
   if(!action)return
   if(o.status===action[1])o.paid=true
   else o.status=action[1]
  }
  save(key,rows)
  refresh()
  notify('№ '+o.id+' · '+(snapshot.paid!==o.paid?'Оплата подтверждена':o.status))
 })
}
function confirmAction(o){
 const dialog=$('dialog'),reason=$('textarea')
 $('#question').textContent=o?'Отменить заказ № '+o.id+'?':'Сбросить демоданные?'
 $('#explain').textContent=o?'Заказ перейдёт в архив. Причину увидит клиент.':'Все тестовые заказы клиентов в этом браузере будут удалены. Примеры вернутся к исходным статусам. Корзина и вход сохранятся.'
 $('#confirm').textContent=o?'Отменить заказ':'Сбросить'
 reason.value=''
 reason.disabled=!o
 reason.parentElement.hidden=!o
 reason.setCustomValidity('')
 reason.oninput=()=>reason.setCustomValidity('')
 $('#back').onclick=()=>dialog.close()
 $('form').onsubmit=e=>{
  e.preventDefault()
  const message=reason.value.trim()
  if(o&&!message){
   reason.setCustomValidity('Укажите причину отмены')
   return reason.reportValidity()
  }
  dialog.close()
  if(o)return change(o,message)
  locked(()=>{
   localStorage.removeItem(ORDERS)
   save(SAMPLES,examples())
   section=filter=0
   $('#query').value=''
   expanded.clear()
   refresh()
   notify('Демоданные сброшены')
  })
 }
 dialog.showModal()
}
function navigate(index){
 section=index
 filter=0
 render()
}
$('nav').onclick=e=>{
 const b=e.target.closest('button')
 if(b)navigate(+b.dataset.index)
}
$('#filters').onclick=e=>{
 const b=e.target.closest('button')
 if(b){filter=+b.dataset.index;render()}
}
$('#results').addEventListener('toggle',e=>{
 const id=Number(e.target.dataset.id)
 if(e.target.open)expanded.add(id)
 else expanded.delete(id)
},true)
$('#results').onclick=e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(b.hasAttribute('data-go'))return navigate(+b.dataset.go)
 const order=list.find(o=>o.id===Number(b.closest('article').dataset.ticket))
 if(!order||done(order))return
 if(b.dataset.act==='cancel')confirmAction(order)
 else if(b.dataset.act==='next')change(order)
}
$('#query').oninput=render
$('#clear').onclick=()=>{
 $('#query').value=''
 $('#query').focus()
 render()
}
$('#samples').onclick=()=>{
 save(SAMPLES,read(SAMPLES).length?[]:examples())
 refresh()
}
$('#reset').onclick=()=>confirmAction()
addEventListener('storage',e=>{
 if(!e.key||[ORDERS,SAMPLES].includes(e.key))refresh(true)
})
addEventListener('pageshow',e=>{if(e.persisted)refresh(true)})
setInterval(()=>{
 for(const el of document.querySelectorAll('[data-age]'))el.textContent=elapsed(el.dataset.age)
},15000)
if(localStorage.getItem(SAMPLES)===null&&!read(ORDERS).length)save(SAMPLES,examples())
refresh()
