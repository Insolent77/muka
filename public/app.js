const $=s=>document.querySelector(s), dialog=$('dialog'), panel=$('#panel')
// Freeze the deployment base before history changes the document URL.
const root=new URL('../',document.currentScript.src)
$('base').href=root.href
const currentPath=()=>location.pathname.slice(root.pathname.length)
const [section,categorySlug,itemSlug]=currentPath().split('/')
let menu=[],active=0,cart={}
const money=n=>n.toLocaleString('ru-RU')+' ₽'
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const dish=k=>{const [i,j]=k.split('-');return menu[i]?.items[j]}
const total=()=>Object.entries(cart).reduce((sum,[k,q])=>sum+dish(k).price*q,0)
function show(html){
 panel.innerHTML=html
 const title=panel.querySelector('h2')
 if(title)title.id='modal-title'
 $('[role=alert]').textContent=''
 if(!dialog.open)dialog.showModal()
 syncFloating()
 dialog.scrollTop=0
}
$('#close').onclick=()=>dialog.close()
dialog.onclick=e=>{
 if(e.target!==dialog)return
 const r=dialog.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
}
const box=$('#cart'), params=new URLSearchParams(location.search)
const header=$('header'), upper=$('#basket'), floating=$('#floating')
const mobile=matchMedia('(max-width:730px)')
function syncFloating(){
 const rect=upper.getBoundingClientRect()
 const visible=rect.bottom>0&&rect.top<innerHeight&&rect.right>0&&rect.left<innerWidth
 const hide=visible||!box.hidden||dialog.open||!menu.length||(!mobile.matches&&!total())
 if(floating.hidden!==hide)floating.hidden=hide
}
// Observer delivery can lag a paint. Sample only while the header is moving.
new IntersectionObserver(syncFloating,{threshold:0}).observe(upper)
let motionFrame
function trackMotion(){
 syncFloating()
 motionFrame=requestAnimationFrame(trackMotion)
}
function headerMotion(e){
 if(e.target!==header||e.propertyName!=='transform')return
 cancelAnimationFrame(motionFrame)
 if(e.type==='transitionrun')trackMotion()
 else syncFloating()
}
for(const event of ['transitionrun','transitionend','transitioncancel']){
 header.addEventListener(event,headerMotion)
}
mobile.addEventListener('change',syncFloating)
dialog.addEventListener('close',syncFloating)
addEventListener('pageshow',syncFloating)
const route=i=>'menu/'+menu[i].slug+'/'
const dishRoute=k=>route(split(k)[0])+dish(k).slug+'/'
const orderable=k=>!!dish(k)&&!menu[split(k)[0]].infoOnly
// Longest visible side in each 288px PNG (alpha > 35). Keep the layout box fixed.
const iconExtent={
 pizza:236,khachapuri:272,khinkali:263,shashlyk:259,salaty:262,napitki:267,
 shaurma:274,burgery:244,goryachee:249,zakuski:250,supy:242,'chay-i-kofe':259,
 deserty:268,varenye:268,pivo:250
}
const split=k=>k.split('-').map(Number)
function icon(i,group){
 const slug=group?.slug||menu[i].slug
 return `<span class="icon"><img src="public/cat-${slug}.png" style="--extent:${iconExtent[slug]||254}" width="288" height="288" alt=""></span>`
}
// The drawings on bread.jpg are unevenly spaced. Use their actual bounds.
const breadBounds=[
 [0,20,309,304],[310,20,316,304],[626,20,304,304],[930,20,324,304],
 [0,330,319,308],[319,330,259,308],[578,330,340,308],[918,330,336,308],
 [0,644,307,284],[307,644,306,284],[613,644,311,284],[924,644,330,284],
 [0,935,310,319],[310,935,315,319],[625,935,305,319],[930,935,324,319]
]
function visual(k){
 const category=menu[split(k)[0]]
 if(category.infoOnly)return `<img class="art" src="public/cat-${category.slug}.png" alt="">`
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
function priceRow(k){
 const action=orderable(k)?`<div data-qty="${k}">${controls(k)}</div>`:'<small class="cafe-only">Только в кафе</small>'
 return `<div class="buy"><strong>${money(dish(k).price)}</strong>${action}</div>`
}
function controls(k){
 if(!orderable(k))return ''
 const q=cart[k]
 return q?`<div class="step"><button aria-label="Убрать" data-dec="${k}">−</button>${q}<button aria-label="Добавить" data-inc="${k}" ${q>=99?'disabled':''}>+</button></div>`:`<button class="add" aria-label="Добавить ${dish(k).name}" data-inc="${k}">+</button>`
}
function refreshCart(){
 const sum=total()
 $('#cart h2').textContent=sum?'Корзина — '+money(sum):'Корзина'
 upper.querySelector('span').textContent=sum?money(sum):'Корзина'
 floating.textContent='Корзина · '+money(sum)
 upper.setAttribute('aria-expanded',!box.hidden)
 syncFloating()
 document.querySelectorAll('[data-qty]').forEach(el=>el.innerHTML=controls(el.dataset.qty))
}
const norm=v=>v.toLowerCase().replaceAll('ё','е').replace(/[\s\u00ad\u200b‐‑‒–—−-]+/g,' ').trim()
function alignTabs(){
 const tabs=$('#tabs'),tab=tabs.querySelector('.selected')
 if(!tab)return
 if(matchMedia('(max-width:950px)').matches){
  tabs.scrollLeft=tab.offsetLeft+(tab.offsetWidth-tabs.clientWidth)/2
 }else{
  tabs.scrollTop=tab.offsetTop+(tab.offsetHeight-tabs.clientHeight)/2
 }
}
function render(){
 if(!$('#menu'))return
 const query=$('#search').value.trim()
 const words=norm(query).split(' ')
 const search=query?'?q='+encodeURIComponent(query):''
 const sections=menu.flatMap((c,i)=>[null,...(c.groups||[])].map(group=>({
  c,i,group,name:group?.name||c.name,path:route(i)+(group?group.slug+'/':'')
 })))
 const selected=sections.find(s=>s.i===active&&s.group?.slug===(itemSlug||undefined))
 $('#tabs').innerHTML=sections.map(s=>{
  const current=!query&&s===selected
  return `<a href="${s.path}" class="${s.group?'subgroup ':''}${current?'selected':''}" ${current?'aria-current="page"':''}>${icon(s.i,s.group)}${s.name}</a>`
 }).join('')
 alignTabs()
 $('#results').innerHTML=sections.map(({c,i,group,name})=>{
 if(!query&&(i!==active||(selected?.group&&group!==selected.group)))return ''
 const cards=c.items.map((d,j)=>{
 if(d.group!==group?.slug)return ''
 const name=norm(c.name+' '+d.name)
 if(!words.every(word=>name.includes(word))&&!name.replaceAll(' ','').includes(words.join('')))return ''
 const k=i+'-'+j
 return `<div class="card"><a href="${dishRoute(k)+search}"><div class="picture">${visual(k)}</div>${d.name}</a>${priceRow(k)}</div>`
 }).filter(Boolean)
 if(!cards.length)return ''
 const heading=`<h2>${name}<small>${cards.length}</small></h2>`
 return heading+`<div class="grid">${cards.join('')}</div>`+(query||group?'':gallery(c))
 }).join('')||`<p>Ничего не нашли. Попробуйте другое название.</p><a class="soft" href="${categorySlug?selected.path:'menu/'}">Сбросить поиск</a>`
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
 const k=active+'-'+menu[active]?.items.findIndex(item=>item.slug===itemSlug)
 if(!/^\d+-\d+$/.test(k)||!dish(k)){
 $('#detail').innerHTML='<p>Блюдо не найдено</p><a href="menu/">← В меню</a>';return
 }
 const [i,j]=split(k),c=menu[i],d=dish(k)
 const pizza=['Классическая пицца с томатами, сыром и базиликом.','Ветчина и грибы на неаполитанской основе.','Пицца с грибной начинкой.','Цыплёнок с ароматным соусом песто.','Пицца с пряной колбасой пепперони.','Сладкая груша и пикантная горгонзола.','Сочетание четырёх видов сыра.','Ветчина и вяленые томаты.','Креветки со сладким ананасом.','Пицца с беконом.','Мясная пицца.','Пицца с курицей.','Пицца по мотивам салата «Цезарь».','Пармская пицца.','Пицца с ананасом.','Два вкуса в одной пицце. Укажите пожелания в комментарии к заказу.','Пицца с морепродуктами.']
 const description=d.description||(i===0&&pizza[j])||({'1-0':'Открытая лодочка из теста с сыром и яйцом.','2-5':'Семь маленьких хинкали с хрустящей жареной корочкой.','2-4':'Хинкали в нежном сливочном соусе.'})[k]||''
 document.title=d.name+' · MUKA Pizza'
 const group=c.groups?.find(g=>g.slug===d.group)
 const back=route(i)+(group?group.slug+'/':'')+(params.has('q')?'?q='+encodeURIComponent(params.get('q')):'')
 const caption=!c.infoOnly&&d.tile===undefined?'Фото MUKA из ВКонтакте':'Иллюстрация · подача может отличаться'
 const details=c.infoOnly?'<p>Онлайн-заказ недоступен. Объём и точное наименование уточните у сотрудника кафе.</p>':
 `<p><a href="delivery/">Доставка и самовывоз →</a></p>
 <small>Точный состав, вес порции и аллергены уточните в кафе по телефону <a href="#demo-call" data-call>+7 (905) 014-55-50</a>.</small>`
 const portion=d.name.match(/\d+ шт\.|\d+(?:,\d+)? л/)?.[0]
 $('#detail').innerHTML=`<a href="${back}">← ${params.has('q')?'К результатам поиска':group?.name||c.name}</a>
 <div class="product"><div><div class="picture">${visual(k)}</div><small>${caption}</small></div>
 <div><small>${c.name}</small><h1>${d.name}</h1><p>${description}</p>
 ${portion?'<p>Порция · '+portion+'</p>':''}
 ${priceRow(k)}
 ${details}</div></div>
 ${gallery(c)}`
}
function closeCart(){
 box.hidden=true
 refreshCart()
}
function basket(){
 if(dialog.open)dialog.close()
 box.hidden=false
 $('#lines').innerHTML=Object.entries(cart).map(([k,q])=>`<div class="line"><a href="${dishRoute(k)}"><div class="picture">${visual(k)}</div><span><small>${menu[split(k)[0]].name}</small>${dish(k).name}</span></a><strong>${money(dish(k).price*q)}</strong>${controls(k)}</div>`).join('')
 cartActions()
 refreshCart()
}
$('#dismiss').onclick=closeCart
upper.onclick=floating.onclick=()=>box.hidden?basket():closeCart()
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!box.hidden)closeCart()
 if(e.key==='Enter'&&e.target.dataset.photo)e.target.click()
})
document.addEventListener('click',e=>{
 if(!box.hidden&&!e.target.closest('dialog,#basket,#floating,#cart,[data-inc],[data-dec]'))closeCart()
 const t=e.target.closest('[data-inc],[data-dec],[data-photo]')
 if(!t)return
 const {inc,dec,photo}=t.dataset
 if(photo)return openGallery(t)
 const k=inc||dec
 if(!orderable(k))return
 function changeQuantity(){
  loadBasket()
  const qty=Math.min(99,(cart[k]||0)+(inc?1:-1))
  if(qty>0)cart[k]=qty
  else delete cart[k]
  storeBasket()
  if(!box.hidden)basket()
  else refreshCart()
 }
 if(navigator.locks)navigator.locks.request(CART,changeQuantity)
 else changeQuantity()
})
let previous=0
addEventListener('scroll',()=>{
 const y=Math.max(0,scrollY)
 if(Math.abs(y-previous)<9&&y>20)return
 header.classList.toggle('away',y>60&&y>previous)
 previous=y
},{passive:true})
async function init(){
 const navLink=section?section+'/':'./'
 $('nav a[href="'+navLink+'"]')?.setAttribute('aria-current',categorySlug?'location':'page')
 const topLink=$('footer a[href="#top"]')
 if(topLink)topLink.onclick=e=>{
  e.preventDefault()
  window.scrollTo({top:0,left:0,behavior:'instant'})
 }
 if($('#search')){
 if(!$('#search').value)$('#search').value=params.get('q')||''
 $('#search').oninput=()=>{
  const url=new URL(location.href)
  const query=$('#search').value.trim()
  if(query)url.searchParams.set('q',query)
  else url.searchParams.delete('q')
  history.replaceState(null,'',url)
  if(menu.length)render()
 }
 }
 menu=await (await fetch('public/menu.json',{cache:'no-cache'})).json()
 active=categorySlug?menu.findIndex(c=>c.slug===categorySlug):0
 loadBasket()
 if($('#categories'))$('#categories').innerHTML=menu.slice(0,6).map((c,i)=>`<a href="${route(i)}" style="--i:${i}">${icon(i)}${c.name}</a>`).join('')
 if($('#search')){
 render()
 new ResizeObserver(alignTabs).observe($('#tabs'))
 }
 if($('#detail'))detail()
 refreshCart()
 restoreOverlay()
}
document.addEventListener("DOMContentLoaded",()=>init().catch(()=>show('Не удалось загрузить сайт. Обновите страницу.')))
