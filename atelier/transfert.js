'use strict'
// A deck pins one revision per entry. Revision IDs, not translated names, identify card versions.
const DeckTransfer=(()=>{
 const msg=(fr,en,it)=>({fr,en,it}[language]||fr)
 const prefix='dkc_',custom=k=>typeof k==='string'&&k.startsWith(prefix)
 const uuid=()=>crypto.randomUUID()
 const invalid=()=>msg('Création invalide ou incomplète. Réexportez le deck depuis DK.','Invalid or missing creation. Export the deck again from DK.','Creazione mancante o non valida. Esporta di nuovo il mazzo da DK.')
 const requireValue=test=>{if(!test)throw Error(invalid())}
 const validId=k=>typeof k==='string'&&/^[\w-]{1,90}$/.test(k)&&!['__proto__','draft','constructor','prototype'].includes(k)
 const refs=decks=>[...new Set(decks.flatMap(d=>d.groups.flatMap(g=>g.cardIds)).filter(custom))]
 const keys=['type','colors','symbols','points','lang','texts','artist','art','image','x','y','zoom','rarity','setId','setCode','setTotal','number']
 function printed(c){
  const values=Object.fromEntries(keys.map(k=>[k,c[k]]))
  values.x??=50;values.y??=50;values.zoom??=1;values.artist??='';values.art??=''
  if(!values.image)delete values.image
  values.setId??='atelier';values.setCode??='AT';values.setTotal??=0
  values.rarity??='common';values.number=String(values.number||'')
  values.texts={}
  for(const l of ['fr','en','it']){
   const v=c.texts[l]
   if(v)values.texts[l]={name:v.name||'',effect:v.effect||'',sub:v.sub||''}
  }
  return values
 }
 function pack(decks,extra=[]){
  const cards={}
  for(const key of new Set([...refs(decks),...extra.filter(custom)])){
   const v=byId.get(key)?.creation
   requireValue(v)
   const ancestors=new Set(v.ancestors||[])
   let parent=v.parent
   while(parent&&!ancestors.has(parent)&&ancestors.size<100){
    ancestors.add(parent)
    parent=byId.get(prefix+parent)?.creation?.parent
   }
   cards[key]={...printed(DKStarter.withoutStarterTranslations(v)),id:v.id,revision:v.revision,version:v.version,parent:v.parent||null,ancestors:[...ancestors],series:v.series}
  }
  return Object.keys(cards).length?{customCards:cards}:{}
 }
 function clean(key,raw,rarity){
  const revision=key.slice(prefix.length)
  requireValue(validId(revision)&&raw&&typeof raw==='object'&&(!raw.revision||raw.revision===revision))
  const v=printed(raw)
  // Older .kko.json files only carried the revision in the dictionary key.
  v.revision=revision;v.id=raw.id||'legacy_'+revision.slice(0,82)
  requireValue(validId(v.id)&&!byId.get(v.id)?.official&&(!raw.parent||validId(raw.parent)))
  v.parent=raw.parent||null
  v.ancestors=[...new Set([...(Array.isArray(raw.ancestors)?raw.ancestors.slice(0,100):[]),v.parent].filter(Boolean))]
  requireValue(v.ancestors.every(validId)&&!v.ancestors.includes(revision))
  v.version=raw.version??1
  requireValue(Number.isSafeInteger(v.version)&&v.version>0&&v.version<1000000)
  v.series=raw.series||msg('Deck importé','Imported deck','Mazzo importato')
  v.archived=false;v.stamp=Date.now();v.note=''
  v.rarity=v.rarity||rarity||'common'
  requireValue(Object.hasOwn(rarities,v.rarity)&&['manifestation','persistent_will','ephemeral_will'].includes(v.type))
  requireValue(Array.isArray(v.colors)&&v.colors.length>=1&&v.colors.length<=2&&new Set(v.colors).size===v.colors.length&&v.colors.every(k=>typeof k==='string'&&/^[GBPYRHT]$/.test(k)))
  requireValue(typeof v.symbols==='string'&&v.symbols.length<=16&&[...v.symbols].every(k=>v.colors.includes(k)))
  requireValue(Number.isInteger(v.points)&&Math.abs(v.points)<=999&&v.texts[v.lang]?.name?.trim())
  const str=(s,max)=>requireValue(typeof s==='string'&&s.length<=max)
  for(const t of Object.values(v.texts)){str(t.name,120);str(t.effect,4800);str(t.sub,120)}
  str(v.series,200);str(v.artist??='',100);str(v.art??='',100)
  requireValue(!v.art||byId.has(v.art)&&!custom(v.art))
  if(v.image)requireValue(typeof v.image==='string'&&v.image.length<=260000&&/^data:image\/webp;base64,[\w+/]+=*$/.test(v.image))
  else delete v.image
  for(const k of ['x','y','zoom']){
   v[k]??=k==='zoom'?1:50
   requireValue(Number.isFinite(v[k])&&(k==='zoom'?v[k]>=1&&v[k]<=3:v[k]>=0&&v[k]<=100))
  }
  v.setId??='atelier';v.setCode??='AT';v.setTotal??=0;v.number=String(v.number??'')
  requireValue(typeof v.setId==='string'&&/^[a-z0-9][a-z0-9_-]{0,39}$/.test(v.setId)&&typeof v.setCode==='string'&&/^[A-Z0-9][A-Z0-9_-]{0,9}$/.test(v.setCode))
  requireValue(Number.isInteger(v.setTotal)&&v.setTotal>=0&&v.setTotal<=999999&&(!v.number||/^[\p{L}\d][\p{L}\d._-]{0,29}$/u.test(v.number)))
  return v
 }
 const numberKey=v=>v.number?(v.setId||'atelier')+'|'+String(v.number).toLowerCase().replace(/^0+(?=\d)/,''):''
 const fingerprint=(v,ignoreNumber=false)=>JSON.stringify({...printed(v),...(ignoreNumber?{number:''}:{})})
 // Compare the shared form only for deck imports. Backups use the full fingerprint.
 function matchesShare(local,incoming,ignoreNumber=false){
  const expected=fingerprint(incoming,ignoreNumber)
  if(fingerprint(local,ignoreNumber)===expected)return true
  const shared=DKStarter.withoutStarterTranslations(local)
  return shared!==local&&fingerprint(shared,ignoreNumber)===expected
 }
 function resolve(decks,data,local,extra=[]){
  const existing=new Map(local.map(v=>[v.revision,v])),latest=new Map(),add=[],rows=[],map=new Map()
  for(const v of local)if(!latest.has(v.id)||latest.get(v.id).version<v.version)latest.set(v.id,v)
  const incoming=[...new Set([...refs(decks),...extra.filter(custom)])].map(key=>{
   const raw=data.customCards?.[key]
   if(!raw&&!existing.has(key.slice(4)))throw Error(msg('Ce deck contient uniquement des références locales. Demandez un nouvel export avec les cartes incluses.','This deck only contains local references. Ask for a new export including the cards.','Il mazzo contiene solo riferimenti locali. Chiedi un nuovo file con le carte incluse.'))
   return [key,raw?clean(key,raw,data.cardRarities?.[key]):existing.get(key.slice(4))]
  }).sort((a,b)=>a[1].version-b[1].version)
  for(const [key,v] of incoming){
   const same=existing.get(v.revision),family=latest.get(v.id)
   const exact=same&&matchesShare(same,v)
   const copy=local.find(c=>c.importRevision===v.revision&&c.importNumber===v.number&&matchesShare(c,v,true))
   const occupied=v.number&&[...latest.values()].find(c=>numberKey(c)===numberKey(v)&&c.id!==v.id)
   const identical=occupied&&matchesShare(occupied,v)
   const previous=[...existing.values()].filter(c=>c.id===v.id)
   const follows=family&&v.version>family.version&&(v.ancestors||[]).includes(family.revision)
   const older=family&&v.version<family.version&&previous.some(c=>c.parent===v.revision||c.ancestors?.includes(v.revision))
   const collision=same||occupied||family&&(!follows&&!older||previous.some(c=>c.version===v.version))
   let card=v,kind='new'
   if((exact||copy||identical)&&!latest.get((exact?same:copy||occupied).id)?.archived){
    card=exact?same:copy||occupied;kind='same'
   }else{
    if(collision||family?.archived){
     kind='fork'
     card={...v,id:uuid(),revision:uuid(),version:1,parent:null,ancestors:[],importRevision:v.revision,importNumber:v.number,number:occupied||family?'':v.number}
    }else if(follows)kind='update'
    else if(older)kind='history'
    existing.set(card.revision,card)
    if(kind!=='history')latest.set(card.id,card)
    add.push(card)
   }
   map.set(key,prefix+card.revision)
   rows.push({kind,card,original:v})
  }
  return {map,rows,add}
 }
 function remap(decks,map){
  return decks.map(d=>({...d,groups:d.groups.map(g=>({...g,cardIds:g.cardIds.map(id=>map.get(id)||id)}))}))
 }
 function confirmImport(decks,plan,merge){
  const labels={
   new:msg('Nouvelle','New','Nuova'),same:msg('Déjà présente','Already saved','Già presente'),
   fork:msg('Conflit · copie indépendante','Conflict · separate copy','Conflitto · copia separata'),
   update:msg('Nouvelle version','New version','Nuova versione'),
   history:msg('Version antérieure','Earlier version','Versione precedente')
  }
  return new Promise(ok=>{
   const dialog=document.createElement('dialog')
   dialog.className='dk-receive'
   const title=merge?msg('Ajouter au deck en cours','Add to current deck','Aggiungi al mazzo attuale'):decks.map(d=>d.name).join(' · ')
   const warnings=plan.rows.some(r=>r.kind==='fork')
   dialog.innerHTML=`<div class="dialog-inner"><header class="dialog-top"><h2>${esc(title)}</h2><button class="close" aria-label="${esc(t('close'))}">${icon('x')}</button></header>
   <div class="dk-receive-body"><h3>${msg('Mes créations','My cards','Le mie carte')} · ${plan.rows.length}</h3>
   <p>${msg('Le deck conserve les versions reçues. Vos autres decks restent inchangés.','The deck keeps the received versions. Other decks stay unchanged.','Il mazzo conserva le versioni ricevute. Gli altri mazzi rimangono invariati.')}</p>
   <div class="dk-receive-list">${plan.rows.map(({kind,original:v,card})=>`<div data-change="${kind}"><div><strong>${esc(v.texts[v.lang].name)}</strong><small>${esc(v.setCode)}-${esc(v.number?String(v.number).padStart(3,'0'):'…')} · V${v.version} · ${v.lang.toUpperCase()}</small></div><b>${labels[kind]}${kind==='fork'&&!card.number?' · '+msg('sans numéro','unnumbered','senza numero'):''}</b></div>`).join('')}</div>
   ${warnings?'<p>'+msg('Les copies en conflit commencent en V1. Vous pourrez choisir un numéro libre dans l’Atelier.','Conflicting copies start at V1. Choose a free number in the Workshop.','Le copie in conflitto iniziano dalla V1. Scegli un numero libero nel laboratorio.')+'</p>':''}</div>
   <footer><button data-back>${esc(t('cancel'))}</button><button class="primary" data-accept>${msg('Importer le deck','Import deck','Importa mazzo')}</button></footer></div>`
   dialog.querySelector('.close').onclick=dialog.querySelector('[data-back]').onclick=()=>dialog.close()
   dialog.querySelector('[data-accept]').onclick=()=>dialog.close('yes')
   dialog.onclose=()=>{dialog.remove();ok(dialog.returnValue==='yes')}
   document.body.append(dialog);dialog.showModal()
  })
 }

 const signature=list=>JSON.stringify(list.filter(c=>c.revision&&!c.draft).map(c=>[c.revision,c.archived]))
 async function commit(plan,local,write){
  const before=localStorage.getItem(STORE_KEY)
  const previous=new Map((plan.storage||[]).map(([k])=>[k,localStorage.getItem(k)]))
  const db=await new Promise((ok,no)=>{const r=indexedDB.open('dka03',1);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
  try{
   await new Promise((ok,no)=>{
    const tx=db.transaction('records','readwrite'),st=tx.objectStore('records')
    let error,written=false
    tx.oncomplete=ok
    tx.onabort=()=>{
     if(written){for(const [k,v] of previous){if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}
      if(before===null)localStorage.removeItem(STORE_KEY);else localStorage.setItem(STORE_KEY,before)}
     no(error||tx.error||Error(invalid()))
    }
    const last=st.getAll()
    last.onsuccess=()=>{
     try{
      if(signature(last.result)!==signature(local))throw Error(msg('La bibliothèque a changé. Relancez l’import.','The library changed. Retry the import.','La biblioteca è cambiata. Riprova.'))
      if(plan.check)plan.check(last.result)
      for(const row of plan.add)st.add(row,row.revision)
      if(plan.draft)st.put(plan.draft,'draft')
      write()
      if(!persist())throw Error(msg('Stockage local indisponible.','Local storage unavailable.','Memoria locale non disponibile.'))
      written=true
      for(const [k,v] of plan.storage||[])localStorage.setItem(k,v)
     }catch(e){error=e;tx.abort()}
    }
   })
  }finally{db.close()}
 }
 function unpack(data){
  const decks=data.decks||[data]
  requireValue(Array.isArray(decks)&&decks.length&&decks.length<=500)
  return decks.map(d=>{
   requireValue(Array.isArray(d.groups))
   return {name:String(d.name||t('importedDeck')).slice(0,200),folderId:d.folderId,groups:d.groups.map(g=>{
    requireValue(Array.isArray(g.cardIds)&&g.cardIds.every(storedCardId))
    const kind=inferGroupKind(g)
    return {name:String(g.name||kind||t('newCategory')).slice(0,200),kind,id:storedCardId(g.id)?g.id:kind||uniqueId(),cardIds:g.cardIds,collapsed:!!g.collapsed}
   })}
  })
 }
 function deckKey(d){return JSON.stringify([d.name,d.groups.filter(g=>g.cardIds.length).map(g=>[inferGroupKind(g),g.name,g.cardIds])])}
 const boardCards=board=>(board?.i||[]).filter(row=>['card','c'].includes(row[0])).map(row=>row[8]).filter(custom)
 function fromLink(p){
  if(p.f)return {folders:[{id:'shared-folder',name:p.f.n}],decks:p.f.d.map(d=>({...fromLink({d}),folderId:'shared-folder'})),customCards:p.customCards}

  return {name:p.d?.n,groups:(p.d?.g||[]).map(g=>({kind:g.k,name:g.n,cardIds:g.c.map(k=>typeof k==='number'?sharedCardId(k):k)})),customCards:p.customCards}
 }
 const hasCustom=data=>!!data.customCards||[...(data.decks||[data])].some(d=>d?.groups?.some(g=>g.cardIds?.some(custom)))
 async function receive(data,{merge=false,board=null,link=false}={}){
  const decks=unpack(data),local=(await DKWorkshop.read()).filter(v=>v.revision&&!v.draft)
  // KKO rescales personal artwork. Match only a verified re-encoding of the same revision.
  if(data.customCards){
   data={...data,customCards:{...data.customCards}}
   for(const key of refs(decks)){
    const row=data.customCards[key],saved=local.find(v=>prefix+v.revision===key)
    if(!row?.image||!saved?.image||row.image===saved.image)continue
    clean(key,row,data.cardRarities?.[key])
    if(await compactWorkshopArt(saved.image)===row.image||await compactWorkshopArt(row.image)===saved.image)
     data.customCards[key]={...row,image:saved.image}
   }
  }
  const plan=resolve(decks,data,local,boardCards(board))
  requireValue(plan.rows.length>0)
  for(const image of new Set(plan.add.map(c=>c.image).filter(Boolean))){
   const img=new Image();img.src=image;await img.decode()
  }
  if(!await confirmImport(decks,plan,merge))return false
  scheduleDeckSave.flush()
  const prior={decks:store.decks,boards:store.boards,deckFolders:store.deckFolders,activeId:store.activeId}
  const targets=remap(decks,plan.map)
  let target,linkedBoard
  try{
   await commit(plan,local,()=>{
    store.decks=store.decks.slice();store.boards=store.boards.slice();store.deckFolders=store.deckFolders.slice()
    const folders=importDeckFolderMap(data.folders||[])
    if(merge&&state){
     target=clone(state)
     const groups=targets[0].groups.map(g=>({...g,cards:g.cardIds.map(id=>byId.get(id)||DKWorkshop.asCard(plan.add.find(c=>prefix+c.revision===id)))}))
     addStructuredGroupsToDeck(target,groups,false)
     store.decks=store.decks.filter(d=>d.id!==target.id);store.decks.push(target)
    }else for(const d of targets){
     const incoming=normalizeDeck({...d,id:uniqueId(),folderId:folders.get(d.folderId)||'',lastOpenedAt:new Date().toISOString()})
     const existing=store.decks.find(row=>!row.archivedAt&&deckKey(row)===deckKey(incoming))
     if(!existing)store.decks.push(incoming)
     target??=existing||incoming
    }
    store.activeId=target.id
    if(board){
     const b=clone(board)
     for(const row of b.i)if(['card','c'].includes(row[0])&&plan.map.has(row[8]))row[8]=plan.map.get(row[8])
     for(const c of plan.add)byId.set(prefix+c.revision,DKWorkshop.asCard(c))
     linkedBoard=expandSharedBoard(b,target.id);store.boards.push(linkedBoard)
    }
   })
  }catch(e){Object.assign(store,prior);for(const v of plan.add)byId.delete(prefix+v.revision);throw e}
  state=target;starterDraft=null;libraryTargetGroup=null
  if(linkedBoard)activeBoardId=linkedBoard.id
  if(link){sharedPayload=null;history.replaceState(null,'',location.href.split('#')[0])}
  for(const el of document.querySelectorAll('dialog[open]'))el.close()
  await DKWorkshop.refresh(true)
  view=linkedBoard?'board':targets.length>1?'decks':'table';render()
  try{localStorage.setItem('dk-library-change',String(Date.now()))}catch{}
  toast(plan.add.length?msg('Deck ouvert · versions ajoutées','Deck opened · versions added','Mazzo aperto · versioni aggiunte')+' · '+plan.add.length:msg('Deck ouvert · cartes déjà présentes','Deck opened · cards already saved','Mazzo aperto · carte già presenti'))
  return true
 }
 async function file(data){
  if(!hasCustom(data))return false
  try{await receive(data)}catch(e){toast(e.message||invalid())}
  return true
 }
 async function paste(text){
  let data,payload
  try{
   if(text.trim().startsWith('{'))data=JSON.parse(text)
   else{
    const token=new URL(text.trim(),location.href).hash.match(/^#dk=([\w-]+)$/)?.[1]
    if(token)payload=await decodeShare(token)
    if(payload?.d||payload?.f&&payload.customCards)data=fromLink(payload)
   }
   if((!data?.groups&&!data?.decks)||!hasCustom(data))return false
   const merge=!data.decks&&!!state&&$('input[name="importMode"]:checked')?.value==='current'
   if(!data.decks&&!merge&&$('#listDeckName').value.trim()&&$('#listDeckName').value.trim()!==t('importedDeck'))data.name=$('#listDeckName').value.trim()
   await receive(data,{merge})
  }catch(e){if(!data?.customCards&&!data?.groups)return false;$('#importReport').textContent=e.message||invalid()}
  return true
 }
 function preview(payload){
  if(!payload?.d&&!(payload?.f&&payload.customCards))return payload
  const data=fromLink(payload)
  if(!hasCustom(data))return payload
  const temp=clone(payload),map=new Map()
  for(const key of new Set([...refs(data.decks||[data]),...boardCards(temp.b)])){
   const raw=data.customCards?.[key]
   if(!raw){requireValue(byId.has(key));continue}
   const v=clean(key,raw);v.revision=uuid()
   const c=DKWorkshop.asCard(v);c.temporary=true;byId.set(c.id,c);map.set(key,c.id)
  }
  for(const d of temp.f?.d||[temp.d])for(const g of d.g)g.c=g.c.map(k=>map.get(k)||k)
  for(const row of temp.b?.i||[])if(['c','card'].includes(row[0])&&map.has(row[8]))row[8]=map.get(row[8])
  Object.defineProperty(temp,'incoming',{value:payload})
  return temp
 }
 async function saveLink(p){
  try{await receive(fromLink(p),{board:p.b,link:true})}catch(e){toast(e.message||invalid())}
 }
 return {file,paste,preview,pack,saveLink,boardCards,clean,commit,validId,fingerprint}
})()
