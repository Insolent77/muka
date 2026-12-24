// Resolve old links relative to the script, including /muka/public/*.html.
const root=new URL('../',document.currentScript.src)
const page=location.pathname.split('/').pop().replace('.html','')
const params=new URLSearchParams(location.search)
function redirect(path){
 const url=new URL(path,root)
 if(params.get('q')&&path.startsWith('menu/'))url.searchParams.set('q',params.get('q'))
 url.hash=location.hash
 location.replace(url)
}
async function resolveLegacy(){
 if(page==='about'||page==='delivery')return redirect(page+'/')
 const menu=await (await fetch(new URL('public/menu.json',root))).json()
 const [i,j]=(params.get('id')||'').split('-')
 const c=menu[page==='dish'?i:params.get('category')]
 if(!c?.slug)return redirect('menu/')
 const item=page==='dish'&&c.items[j]
 redirect('menu/'+c.slug+'/'+(item?.slug?item.slug+'/':''))
}
resolveLegacy().catch(()=>redirect('menu/'))
