'use strict'
// Extend DK’s private backup. A shared deck never includes the private archive.
const DKBackup=(()=>{
 const tr=(fr,en,it)=>({fr,en,it}[language]||fr)
 const title=()=>tr('Sauvegarde complète','Full backup','Backup completo')
 const folderKey='dk-atelier-dossiers-v1',orderKey='dk-atelier-ordre-v1'
 const folders=()=>JSON.parse(localStorage.getItem(folderKey)||'[]')
 const order=()=>JSON.parse(localStorage.getItem(orderKey)||'{}')
 const fail=()=>tr('Sauvegarde incomplète ou endommagée.','Incomplete or damaged backup.','Backup incompleto o danneggiato.')
 const conflict=()=>tr('Des éléments locaux ont le même identifiant et un contenu différent. Utilisez un profil vierge pour conserver les deux.','Local data conflicts with this backup. Use an empty profile to keep both.','Conflitto con i dati locali. Usa un profilo vuoto per conservare entrambi.')
 const changed=()=>tr('Données modifiées. Rouvrez la sauvegarde.','Data changed. Reopen the backup.','Dati modificati. Riapri il backup.')
 function check(ok,msg=fail()){if(!ok)throw Error(msg)}
 const id=DeckTransfer.validId
 const hash=async obj=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(obj)))),x=>x.toString(16).padStart(2,'0')).join('')
 function snapshot(){
  return JSON.stringify([JSON.parse(localStorage.getItem(STORE_KEY)||'{}').decks,store.decks,store.deckFolders,folders(),order()])
 }
 async function encode(){
  scheduleDeckSave.flush()
  const records=await DKWorkshop.read(),media=[],images=new Map()
  function compact(c){
   if(!c?.image)return c
   if(!images.has(c.image)){images.set(c.image,media.length);media.push(c.image)}
   return {...c,image:images.get(c.image)}
  }
  const work=records.find(c=>c.draft&&c.dirty)
  const data={...structuredClone(store),
   cards:records.filter(v=>v.revision&&!v.draft).map(compact),folders:folders(),order:order(),media,
   work:work?{doc:compact(work.doc),baseRev:work.baseRev||null,source:compact(work.source)}:null}
  const keys=new Set(data.cards.map(c=>'dkc_'+c.revision))
  check(data.decks.every(d=>ids(d).every(k=>!k.startsWith('dkc_')||keys.has(k))),tr('Une version utilisée dans un deck est absente.','A deck references a missing version.','Manca una versione usata in un mazzo.'))
  const {cards,folders:dirs,order:sort,media:imagesData,work:editing,...base}=data
  const atelier={cards,folders:dirs,order:sort,media:imagesData,work:editing}
  return {app:'DeckomantiK',type:'backup',formatVersion:2,savedAt:new Date().toISOString(),data:base,atelier,sha256:await hash([base,atelier])}
 }
 function unique(rows,key){
  const found=new Set()
  for(const row of rows){check(id(row[key])&&!found.has(row[key]));found.add(row[key])}
  return found
 }
 function folder(f,forCards){
  check(id(f.id)&&typeof f.name==='string'&&f.name.trim().length>0&&f.name.length<=200)
  if(forCards){check(Array.isArray(f.ids)&&f.ids.every(id));return {id:f.id,name:f.name,ids:[...new Set(f.ids)]}}
  return {id:f.id,name:f.name,createdAt:String(f.createdAt||'')}
 }
 function readCard(c,media,draft=false){
  check(c&&id(c.id)&&['fr','en','it'].includes(c.lang)&&c.texts?.[c.lang])
  const v=structuredClone(c)
  if(v.image!==undefined&&v.image!==null&&v.image!==''){
   check(Number.isInteger(v.image)&&media[v.image]);v.image=media[v.image]
  }
  const revision=v.revision||'working'
  if(draft&&!v.texts[v.lang].name.trim())v.texts[v.lang].name='…'
  const out=DeckTransfer.clean('dkc_'+revision,v)
  if(draft){
   out.texts[v.lang].name=c.texts[c.lang].name
   if(!c.revision){delete out.revision;delete out.version}
   if(v.pending&&[0,1].includes(v.pending.index)&&Number.isInteger(v.pending.count)&&v.pending.count>=0&&v.pending.count<=16)out.pending={index:v.pending.index,count:v.pending.count}
  }else check(id(c.revision))
  out.note=String(c.note||'').slice(0,240)
  out.stamp=Number.isSafeInteger(c.stamp)?c.stamp:Date.now()
  out.archived=!!c.archived
  for(const k of ['origin','fromRevision','importRevision','restoredFrom'])if(id(c[k]))out[k]=c[k]
  if(c.importNumber!=null)out.importNumber=String(c.importNumber)
  if(c.autoText){
   out.autoText={}
   for(const l of ['fr','en','it'])for(const k of ['name','effect','sub']){
    if(['fr','en','it'].includes(c.autoText[l]?.[k]))(out.autoText[l]??={})[k]=c.autoText[l][k]
   }
  }
  return out
 }
 function readDeck(d,refs,dirs){
  check(id(d.id)&&typeof d.name==='string'&&Array.isArray(d.groups)&&d.groups.length&&(!d.folderId||dirs.has(d.folderId)))
  unique(d.groups,'id')
  const seen=new Set()
  const groups=d.groups.map(g=>{
   check(typeof g.name==='string'&&Array.isArray(g.cardIds))
   for(const k of g.cardIds){
    check(storedCardId(k)&&!seen.has(k)&&(!k.startsWith('dkc_')||refs.has(k.slice(4))))
    seen.add(k)
   }
   return {id:g.id,name:g.name,kind:g.kind,collapsed:!!g.collapsed,cardIds:g.cardIds}
  })
  const safe={id:d.id,name:d.name,version:5,folderId:d.folderId,groups,zoom:Number.isFinite(d.zoom)?d.zoom:184}
  for(const key of ['pinnedAt','archivedAt','lastOpenedAt','createdAt','updatedAt'])if(typeof d[key]==='string')safe[key]=d[key]
  return normalizeDeck(safe)
 }
 function append(local,incoming,equal){
  const index=new Map(local.map(v=>[v.id,v]))
  return local.concat(incoming.filter(v=>{
   const known=index.get(v.id)
   if(known)check(equal(known,v),conflict())
   return !known
  }))
 }
 async function prepare(file,mode='merge'){
  check(file.type==='backup'&&file.formatVersion===2&&file.data&&file.atelier&&await hash([file.data,file.atelier])===file.sha256)
  const p={...file.atelier,decks:file.data.decks,deckFolders:file.data.deckFolders,activeId:file.data.activeId}
  for(const k of ['cards','media','decks','folders','deckFolders'])check(Array.isArray(p[k]))
  for(const src of p.media){
   check(typeof src==='string'&&src.length<=260000&&/^data:image\/webp;base64,[\w+/]+=*$/.test(src))
   const img=new Image();img.src=src;await img.decode();check(img.width&&img.height&&img.width*img.height<=16000000);img.src=''
  }
  const records=await DKWorkshop.read(),before=snapshot()
  const local=records.filter(c=>c.revision&&!c.draft)
  const cards=p.cards.map(c=>readCard(c,p.media))
  const refs=unique(cards,'revision'),known=new Map(local.map(c=>[c.revision,c]))
  const versions=new Map(local.map(c=>[c.id+'/'+c.version,c.revision]))
  const add=cards.filter(v=>{
   const existing=known.get(v.revision),key=v.id+'/'+v.version
   check(!versions.has(key)||versions.get(key)===v.revision,conflict())
   versions.set(key,v.revision)
   if(existing)check(existing.id===v.id&&existing.version===v.version&&DeckTransfer.fingerprint(existing)===DeckTransfer.fingerprint(v)&&(existing.note||'')===v.note&&!!existing.archived===v.archived,conflict())
   return !existing
  })
  const dirs=unique(p.deckFolders,'id')
  unique(p.folders,'id');unique(p.decks,'id')
  const deckFolders=append(mode==='replace'?[]:store.deckFolders,p.deckFolders.map(f=>folder(f,false)),(a,b)=>a.name===b.name)
  check(deckFolders.length<=100)
  const imported=p.decks.map(d=>readDeck(d,refs,dirs))
  const signature=d=>JSON.stringify([d.name,d.folderId,d.groups.map(g=>[g.name,g.kind,g.cardIds]),d.archivedAt||''])
  const decks=append(mode==='replace'?[]:store.decks,imported,(a,b)=>signature(a)===signature(b))
  const cardFolders=append(folders(),p.folders.map(f=>folder(f,true)),(a,b)=>a.name===b.name&&JSON.stringify(a.ids)===JSON.stringify(b.ids))
  const owners=new Set()
  for(const f of cardFolders)for(const k of f.ids){check(!owners.has(k),conflict());owners.add(k)}
  const manual=order()
  for(const [k,v] of Object.entries(p.order||{})){
   check((/^@[a-z]+$/.test(k)||id(k))&&Array.isArray(v)&&v.every(id))
   manual[k]=[...new Set([...(manual[k]||[]),...v])]
  }
  const storage=[[folderKey,JSON.stringify(cardFolders)],[orderKey,JSON.stringify(manual)]]
  if(cards.length||p.work)storage.push(['dk-atelier-active-v1','1'])
  let draft
  const prior=records.find(c=>c.draft)
  if(p.work){
   const doc=readCard(p.work.doc,p.media,true)
   check(!p.work.baseRev||id(p.work.baseRev))
   if(prior?.dirty)check(prior.doc.id===doc.id&&DeckTransfer.fingerprint(prior.doc)===DeckTransfer.fingerprint(doc),conflict())
   if(!prior?.dirty){
    const src=p.work.source
    const source=src&&byId.has(src.id)&&!src.id.startsWith('dkc_')&&!src.revision?
     {...readCard({...src,id:'reference'},p.media,true),id:src.id}:src?readCard(src,p.media,true):null
    draft={draft:true,dirty:true,doc,baseRev:p.work.baseRev,source}
   }
  }
  function guard(rows){
   check(before===snapshot()&&JSON.stringify(rows.find(c=>c.draft))===JSON.stringify(prior),changed())
  }
  return {add,local,draft,storage,check:guard,decks,deckFolders,activeId:p.activeId,counts:[decks.length-store.decks.length,add.length,p.media.length,Number(!!draft)]}
 }
 async function restore(payload,mode){
  const dialog=document.querySelector('#decksDialog')
  const buttons=dialog.querySelectorAll('button')
  if(dialog.dataset.restoring)return
  dialog.dataset.restoring='yes';buttons.forEach(b=>b.disabled=true)
  try{
   scheduleDeckSave.flush();scheduleBoardSave.flush()
   const plan=await prepare(payload,mode)
   if(!dialog.open||pendingBackupPayload!==payload)return
   const incoming=normalizeStoreData(structuredClone(payload.data))
   check(incoming)
   const prior=store
   try{
    await DeckTransfer.commit(plan,plan.local,()=>{
     store=mode==='replace'?incoming:structuredClone(prior)
     if(mode!=='replace')mergeStores(store,incoming)
     store.decks=plan.decks;store.deckFolders=plan.deckFolders
     if(!store.activeId)store.activeId=store.decks.find(d=>d.id===plan.activeId&&!d.archivedAt)?.id||store.decks.find(d=>!d.archivedAt)?.id||null
    })
   }catch(e){store=prior;throw e}
   pendingBackupPayload=null;dialog.close()
   try{localStorage.setItem('dk-library-change',String(Date.now()))}catch{}
   await DKWorkshop.refresh(true)
   syncGlobalsFromStore();state=store.decks.find(d=>d.id===store.activeId)||null
   activeBoardId=null;libraryRenderKey='';view='decks';applyPreferences();render()
   toast(t(mode==='replace'?'backupReplaced':'backupMerged'))
  }catch(e){
   const el=dialog.querySelector('[data-archive-info]')
   if(el){el.setAttribute('role','alert');el.textContent=e.message||fail()}
   else toast(e.message||fail())
  }finally{delete dialog.dataset.restoring;buttons.forEach(b=>b.disabled=false)}
 }
 function describe(dialog,payload){
  if(payload&&!payload.atelier&&payload.formatVersion!==2)return
  const p=document.createElement('p');p.className='backup-lede';p.dataset.archiveInfo=''
  const a=payload?.atelier
  p.textContent=a?'Atelier · '+[a.cards?.length||0,tr('versions','versions','versioni'),'·',a.folders?.length||0,tr('dossiers','folders','cartelle'),'·',a.media?.length||0,tr('images','images','immagini')].join(' ')+(a.work?' · '+tr('brouillon','draft','bozza'):'')+'. '+tr('Vos créations locales sont conservées.','Local creations are kept.','Le creazioni locali sono conservate.'):
   tr('Atelier inclus avec vos versions, dossiers, illustrations, notes privées et brouillon. Gardez ce fichier personnel.','Includes Workshop versions, folders, artwork, private notes and draft. Keep this file private.','Include versioni, cartelle, immagini, note private e bozza del laboratorio. Conserva il file per uso personale.')
  dialog.querySelector('.backup-actions').before(p)
 }
 return {open:()=>openBackupDialog(),title,encode,prepare,restore,describe}
})()
