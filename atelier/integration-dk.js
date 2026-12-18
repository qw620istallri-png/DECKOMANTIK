'use strict'
// Load the saved revision index before DK normalises its saved decks. Keep customs out of official packs.
const DKWorkshop=(()=>{
 const versions=[],current=[],images=new Map(),pending=new Set(),marks=new Set()
 const scripts=new Map(),queue=[]
 let running=0
 let renderer=null,selectedSet=''
 let draftName='',loaded=''
 const active=()=>versions.length>0||!!draftName||localStorage.getItem('dk-atelier-active-v1')==='1'
 const text=(fr,en,it)=>({fr,en,it}[document.documentElement.lang]||fr)
 function script(src){
  if(!scripts.has(src))scripts.set(src,new Promise((ok,no)=>{
   const s=document.createElement('script')
   s.src=src;s.onload=ok
   s.onerror=()=>{scripts.delete(src);s.remove();no(Error(src))}
   document.head.append(s)
  }))
  return scripts.get(src)
 }
 async function read(){
  return new Promise((ok,no)=>{
   const open=indexedDB.open('dka03',1)
   open.onupgradeneeded=()=>open.result.createObjectStore('records')
   open.onsuccess=()=>{const db=open.result,read=db.transaction('records').objectStore('records').getAll()
    read.onsuccess=()=>{db.close();ok(read.result)}
    read.onerror=()=>{db.close();no(read.error)}}
   open.onerror=()=>no(open.error)
   open.onblocked=()=>no(Error('IndexedDB blocked'))
  })
 }
 function asCard(v){
   const keys={B:'vitreous',G:'phlegmatic',R:'choleric',Y:'capricious',P:'melancholic',H:'hollow',T:'transcendent'}

    const t=v.texts[v.lang],m=v.type==='manifestation',temp=v.colors.map(k=>keys[k])
    const translations={}
    for(const [lang,values] of Object.entries(v.texts)){
     if(values.name)translations[lang]={name:values.name,subType:values.sub,effect:values.effect,color:temp.map(k=>({fr:{phlegmatic:'Flegmatique',vitreous:'Vitreux',melancholic:'Mélancolique',capricious:'Capricieux',choleric:'Colérique',transcendent:'Transcendant',hollow:'Creux'},it:{phlegmatic:'Flemmatico',vitreous:'Vitreo',melancholic:'Melanconico',capricious:'Capriccioso',choleric:'Collerico',transcendent:'Trascendente',hollow:'Vacuo'}}[lang]?.[k]||k)).join(' / ')}
    }
    const card={id:'dkc_'+v.revision,creation:v,translations,name:t.name,effect:t.effect,originalEffect:t.effect,type:v.type,subType:t.sub,typeLabel:m?'Manifestation':v.type==='ephemeral_will'?'Ephemeral Will':'Persistent Will',temperaments:temp,colorKey:temp[0],color:temp.join(' / '),powerCost:[...v.symbols].map(k=>'{'+k+'}').join(''),power:m?v.symbols.length:null,cost:m?null:v.symbols.length,points:v.points,collectionNumber:v.number,setNumber:v.number,setId:'atelier',setName:v.series,collectorCode:(v.setCode||'AT')+'-'+String(v.number||'–').padStart(3,'0')+' · V'+Number(v.version),artist:v.artist,rarity:v.rarity||'common'}
    return card
 }
 function index(records,force=false){
  const draft=records.find(c=>c.draft)
  const data=records.filter(c=>!c.draft&&c.revision)
  const name=draft?.dirty?draft.doc?.texts?.[draft.doc?.lang]?.name||'':''
  const signature=JSON.stringify([name,...data.map(c=>[c.revision,c.archived])])
  if(!force&&loaded===signature)return false
  loaded=signature;draftName=name
  versions.length=0;current.length=0
  const latest=new Map()
  for(const v of data){
    const card=asCard(v)
    versions.push(card)
    if(!latest.has(v.id)||latest.get(v.id).creation.version<v.version)latest.set(v.id,card)
   }
   const aliases=new Map()
   for(const c of versions){
    const v=c.creation
    if(!aliases.has(v.id))aliases.set(v.id,[])
    aliases.get(v.id).push(v.note,v.series,...Object.values(v.texts).map(t=>t.name))
   }
   for(const c of latest.values())if(!c.creation.archived){
    c.workshopSearch=aliases.get(c.creation.id).filter(Boolean).join(' ')
    current.push(c)
   }
  const visibleRevisions=new Set(current.map(c=>c.creation.revision))
  for(const key of marks)if(!visibleRevisions.has(key))marks.delete(key)
  if(selectedSet&&!current.some(c=>c.creation.setId===selectedSet))selectedSet=''
  return true
 }
 async function refresh(force=false){
  if(!index(await read(),force))return
  for(const [key,c] of byId)if(c.creation&&!c.temporary)byId.delete(key)
  for(const c of versions)byId.set(c.id,c)
  libraryRenderKey=''
  if(document.querySelector('#libraryList'))renderLibrary()
  DKVersions.buttons()
 }
 async function start(){
  index(await read(),true)
  const backup=location.hash==='#backup'
  await script('js/deckomantik.js?v=rc13')
  if(backup){history.replaceState(null,'',location.pathname);DKBackup.open()}
  const syncFresh=()=>{
   if(view==='decks'&&document.querySelector('#homeLibraryTop')&&active()!==!!document.querySelector('#homeWorkshopTop'))renderDecksPage()
   refresh().catch(e=>console.warn(e))
  }
  window.addEventListener('focus',syncFresh)
  window.addEventListener('pageshow',syncFresh)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncFresh()})
  window.addEventListener('storage',e=>{if(e.key==='dk-library-change'||e.key==='dk-atelier-active-v1')syncFresh()})
  if(location.hash==='#creations'&&active())openLibraryStandalone({section:'atelier'})
 }
 // Only two full-resolution canvases in flight, even when a large deck opens.
 function pump(){
  while(running<2&&queue.length){
   const {key,c,placeholder}=queue.shift()
   running++
   renderer??=Promise.all(['assets/ART.js','assets/ASSETS.js','assets/COL.js','assets/EDITION_MARKS.js','render.js?v=volute02'].map(x=>script('atelier/'+x)))
    .then(()=>createProxyRenderer()).catch(e=>{renderer=null;throw e})
   renderer.then(async kit=>{
    const {view}=await kit.compose(c)
    const blob=await new Promise(ok=>view.toBlob(ok,'image/webp',.94))
    view.width=0
    if(!blob)throw Error('WebP')
    const url=URL.createObjectURL(blob)
    images.set(key,url)
    for(const img of document.images)if(img.getAttribute('src')===placeholder)img.src=url
    if(images.size>80){
     const visible=new Set(Array.from(document.images,img=>img.src))
     for(const [id,src] of images){
      if(images.size<=80)break
      if(id===key||visible.has(src))continue
      images.delete(id);URL.revokeObjectURL(src)
     }
    }
   }).catch(e=>console.warn(e)).finally(()=>{pending.delete(key);running--;pump()})
  }
 }
 function proxy(card){
  const c=card.creation,key=c.revision+'-'+c.lang
  if(images.has(key))return images.get(key)
  const placeholder='assets/booster-card-back.webp#'+key
  if(!pending.has(key)){
   pending.add(key)
   queue.push({key,c,placeholder})
   pump()
  }
  return placeholder
 }
 const name=()=>text('Mes créations','My cards','Le mie carte')
 const fromAtelier=window.parent!==window&&new URLSearchParams(location.search).get('from')==='atelier'
 function returnToAtelier(query=''){
  if(!fromAtelier)return false
  if(typeof flushPendingSaves==='function')flushPendingSaves()
  window.parent.postMessage({type:'dk:atelier-return',query},location.protocol==='file:'?'*':location.origin)
  return true
 }
 const copyQuery=card=>card.creation?'revision='+encodeURIComponent(card.creation.revision):'official='+encodeURIComponent(card.id)
 function bindCopy(dialog,card){
  if(!fromAtelier||!libraryReadOnly)return
  const button=document.createElement('button')
  button.type='button';button.id='copyToWorkshop';button.className='btn btn--pink'
  button.textContent=text('Copier','Copy','Copia')
  button.title=text('Copier dans l’Atelier','Copy to Workshop','Copia nel laboratorio')
  button.onclick=()=>visit(copyQuery(card))
  dialog.querySelector('.dialog-top-actions').prepend(button)
 }
 function visit(query=''){
  if(returnToAtelier(query))return
  if(typeof flushPendingSaves==='function')flushPendingSaves()
  location.href='atelier/Atelier.html'+(query?'#'+query:'')
 }
 function sync(){
  const tabs=document.querySelector('#libraryTabs'),inDeck=!libraryReadOnly&&canEditDeckFromLibrary()
  let tab=document.querySelector('#libraryTabWorkshop')
  if(!active()&&!tab)return
  if(!tab){
   tab=document.createElement('button');tab.id='libraryTabWorkshop';tab.type='button';tab.setAttribute('role','tab')
   tabs.append(tab)
   tab.onclick=()=>setLibrarySection('atelier')
   const bar=document.createElement('div')
   bar.id='workshopActions'
   document.querySelector('#libraryList').before(bar)
   const source=document.createElement('div')
   source.className='seg';source.id='workshopSource'
   document.querySelector('#libraryControls').prepend(source)
  }
  const mine=librarySection==='atelier'
  if(!mine)marks.clear()
  tab.textContent=name();tab.setAttribute('aria-selected',mine);tab.tabIndex=0
  const source=document.querySelector('#workshopSource')
  source.hidden=!inDeck
  source.innerHTML=`<button class="${mine?'':'active'}">${text('Officielles','Official','Ufficiali')}</button><button class="${mine?'active':''}">${name()}</button>`
  source.firstChild.onclick=()=>setLibrarySection('cards')
  source.lastChild.onclick=()=>setLibrarySection('atelier')
  document.querySelector('#library').classList.toggle('workshopList',mine)
  let picker=document.querySelector('#workshopFilter')
  if(!picker){
   picker=document.createElement('select');picker.id='workshopFilter'
   picker.onchange=()=>{selectedSet=picker.value;libraryRenderKey='';renderLibrary(true)}
   document.querySelector('#libraryControls .filters').append(picker)
  }
  picker.hidden=!mine
  picker.setAttribute('aria-label',text('Extension','Set','Espansione'))
  picker.replaceChildren(new Option(text('Toutes les extensions','All sets','Tutte le espansioni'),''))
  for(const [id,code] of new Map(current.map(c=>[c.creation.setId||'atelier',c.creation.setCode||'AT'])))
   picker.add(new Option(code+' · '+id,id))
  picker.value=selectedSet
  let draft=document.querySelector('#resumeWorkshopDraft')
  if(!draft){
   draft=document.createElement('button');draft.id='resumeWorkshopDraft';draft.className='linkish'
   draft.onclick=()=>visit()
   document.querySelector('#libraryList').before(draft)
  }
  draft.hidden=!mine||!draftName
  draft.textContent=text('Brouillon à enregistrer','Unsaved draft','Bozza da salvare')+' · '+draftName+' →'
  const bar=document.querySelector('#workshopActions')
  bar.hidden=!libraryReadOnly||!mine
  if(bar.hidden)return
  bar.innerHTML=`<button class="btn" id="newCustom">+ ${text('Atelier','Workshop','Laboratorio')}</button><button class="linkish" id="allCustom">${text('Tout sélectionner','Select all','Seleziona tutto')}</button><button class="linkish" id="noCustom">${text('Effacer','Clear','Cancella')}</button><button class="btn btn--ink" id="exportCustom"></button>`
  document.querySelector('#newCustom').onclick=()=>visit()
  document.querySelector('#allCustom').onclick=()=>{for(const c of filtered())marks.add(c.creation.revision);counts()}
  document.querySelector('#noCustom').onclick=()=>{marks.clear();counts()}
  document.querySelector('#exportCustom').onclick=()=>{
   if(!marks.size||librarySection!=='atelier')return
   sessionStorage.setItem('dk-export-v5',JSON.stringify([...marks]));visit('export=1')
  }
  counts()
 }
 function counts(){
  const b=document.querySelector('#exportCustom')
  if(!b)return
  b.disabled=!marks.size
  b.textContent=text('Exporter','Export','Esporta')+' ('+marks.size+')'
  for(const input of document.querySelectorAll('.customMark'))input.checked=marks.has(input.value)
 }
 function bind(root){
  if(!libraryReadOnly||!active())return
  for(const el of root.querySelectorAll('article[data-library-drag]')){
   const card=byId.get(el.dataset.libraryDrag)
   if(!card||librarySection==='binder')continue
   const c=card.creation
   if(c&&librarySection==='atelier'){
    const mark=document.createElement('input')
    mark.className='customMark';mark.type='checkbox';mark.value=c.revision;mark.checked=marks.has(c.revision)
    mark.setAttribute('aria-label',text('Sélectionner','Select','Seleziona')+' '+cardName(card))
    mark.onclick=e=>e.stopPropagation()
    mark.onchange=()=>{if(mark.checked)marks.add(c.revision);else marks.delete(c.revision);counts()}
    el.append(mark)
   }
   const actions=document.createElement('div');actions.className='customOps'
   if(c?.note&&librarySection==='atelier'){
    const note=document.createElement('small');note.className='wk-note'
    note.textContent=c.note;note.title=c.note;el.append(note)
   }
   const button=(title,query)=>{
    const b=document.createElement('button');b.type='button';b.textContent=title;b.className='linkish'
    b.onclick=e=>{e.stopPropagation();visit(query)}
    actions.append(b)
   }
   if(c)button(text('Modifier','Edit','Modifica'),'edit=1&revision='+encodeURIComponent(c.revision))
   button(text('Copier','Copy','Copia'),copyQuery(card))
   el.append(actions)
  }
 }
 return {start,active,fromAtelier,returnToAtelier,bindCopy,asCard,read,refresh,resetFilter:()=>{selectedSet=""},versions,current,proxy,sync,bind,visit,filtered:()=>selectedSet?current.filter(c=>(c.creation.setId||'atelier')===selectedSet):current}
})()
DKWorkshop.start().catch(err=>{
 console.error(err)
 const p=document.createElement('p');p.textContent='Impossible de charger le catalogue local. Rechargez la page après avoir vérifié le stockage du navigateur.';document.body.prepend(p)
})
