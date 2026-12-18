'use strict'
let folderMode='@all',selectedFile='',sortAZ=false
const folderKey='dk-atelier-dossiers-v1'
let folders=[],manualOrder={}
const sortKey='dk-atelier-ordre-v1'
try{manualOrder=JSON.parse(localStorage.getItem(sortKey)||'{}')}catch{}
function reorder(items,from,to){
 const i=items.indexOf(from),j=items.indexOf(to)
 if(i<0||j<0||i===j)return
 items.splice(i,1);items.splice(j,0,from)
}
function deleteFolder(f){
 if(!confirm(tr('Supprimer ce dossier et conserver ses cartes ?')))return
 folders=folders.filter(x=>x!==f);persistFolders();folderMode='@all';refreshFiles()
}
try{folders=JSON.parse(localStorage.getItem(folderKey)||'[]')}catch{}
function persistFolders(){localStorage.setItem(folderKey,JSON.stringify(folders))}
function putIn(id,dest){
 for(const f of folders){f.ids=f.ids.filter(key=>key!==id);if(f.id===dest)f.ids.push(id)}
 persistFolders()
}
function locationOf(id){return folders.find(f=>f.ids.includes(id))}
function updateWork(){
 const node=$('#workName');if(!node)return
 node.textContent=label(doc)
 $('#workInfo').textContent=typeName(doc,uiLang)+' · '+tr(rarities[doc.rarity]||'Normale')
 if(elCard.width)$('#workCover').getContext('2d').drawImage(elCard,0,0,100,140)
}
function showPanel(visible){
 document.body.classList.toggle('showFiles',visible)
 $('#panelSwitch').setAttribute('aria-expanded',visible)
}
function editFolder(f,card){
 popup(f?'Renommer le dossier':card?'Déplacer':'Nouveau dossier',`<div class="padded stack">${card?`<label>Dossier<select id="chooseFolder">${opt('','Sans dossier')+folders.map(d=>opt(d.id,d.name,d.ids.includes(card.id))).join('')}</select></label>`:''}<label>${card?'Ou nouveau dossier':'Nom du dossier'}<input id="folderName" maxlength="60" value="${esc(f?.name||'')}"></label><div class="line"><div class="grow"></div>${btn('apply',card?'Déplacer':'Valider','check','primary')}</div><p id="folderWarning" role="alert"></p></div>`,'small')
 const q=$('#folderName')
 q.focus()
 $('[data-act=apply]').onclick=()=>{
  const name=q.value.trim()
  if(!card&&!name||name&&folders.some(x=>x!==f&&normalize(x.name)===normalize(name))){$('#folderWarning').textContent=tr('Choisissez un nom de dossier unique.');return}
  let dest=$('#chooseFolder')?.value
  if(f)f.name=name
  else if(name){dest=uid();folders.push({name,id:dest,ids:[]})}
  if(card)putIn(card.id,dest)
  persistFolders();folderMode=f?.id||dest||'@all';closePopup();refreshFiles()
 }
 q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();$('[data-act=apply]').click()}}
}
async function archiveCard(c){
 const archived=!c.archived
 try{
  await changeLibrary(librarySignature(),st=>st.put({...c,archived},c.revision))
  c.archived=archived
  if(doc.id===c.id){doc.archived=archived;autosave()}
  refreshFiles()
 }catch(e){notice(e.message)}
}
function deleteCard(c){
 const expected=librarySignature()
 const refs=new Set(historyData.filter(v=>v.id===c.id).map(v=>'dkc_'+v.revision))
 const decks=JSON.parse(localStorage.getItem('deckomantik-decks-v1')||'{}')?.decks||[]
 if(decks.some(d=>d.groups.some(g=>g.cardIds.some(id=>refs.has(id))))){
  notice(tr('Carte utilisée dans un deck. Archivez-la pour préserver le deck.'));return
 }
 popup('Supprimer la création',`<div class="padded stack"><strong translate="no">${esc(label(c))}</strong><p>Toutes les versions de cette création seront supprimées définitivement.</p><div class="line">${btn('cancel','Annuler')}${btn('erase','Supprimer','trash-2','primary')}</div></div>`,'small')
 $('[data-act=cancel]').onclick=closePopup
 $('[data-act=erase]').onclick=async()=>{
  const reset=doc.id===c.id
  try{
   if(reset)stopDraftTimer()
   await changeLibrary(expected,(st,rows)=>{
    rows.filter(v=>v.id===c.id).forEach(v=>st.delete(v.revision))
    if(rows.some(v=>v.draft&&v.doc?.id===c.id))st.delete('draft')
   })
   historyData=historyData.filter(v=>v.id!==c.id);putIn(c.id,'');selectedFile=''
   if(reset)load(newCard(),null,null,false,false);else{closePopup();refreshFiles()}
   notice('Création supprimée.')
  }catch(e){if(reset&&dirty)autosave();notice(e.message)}
 }
}
const thumbCache=new WeakMap()
const thumbObserver=new IntersectionObserver(entries=>{
 for(const entry of entries){
  if(!entry.isIntersecting)continue
  const el=entry.target,c=el.item
  thumbObserver.unobserve(el)
  if(thumbCache.has(c))el.getContext('2d').drawImage(thumbCache.get(c),0,0)
  else compose(c).then(({view})=>{
   if(!el.isConnected||el.item!==c)return
   el.getContext('2d').drawImage(view,0,0,100,140)
   const cached=canvas(100,140);cached.getContext('2d').drawImage(el,0,0);thumbCache.set(c,cached)
  }).catch(e=>{if(el.isConnected)el.title=tr('Rendu indisponible. Vérifiez le visuel.');console.warn(e)})
 }
})
function refreshFiles(){
 thumbObserver.disconnect()
 if(!doc)return
 const all=collection(),active=all.filter(c=>!c.archived),arch=all.filter(c=>c.archived)
 $('#fileCount').textContent=active.length
 const current=folders.find(f=>f.id===folderMode)
 const dirs=[['@all','Toutes les cartes',active.length,'layers'],...folders.map(f=>[f.id,f.name,active.filter(c=>f.ids.includes(c.id)).length,'folder']),['@archive','Archives',arch.length,'archive']]
 $('#folders').innerHTML=dirs.map(([key,title,n,img])=>`<button data-dir="${esc(key)}" aria-pressed="${key===folderMode}"><i>${icon(img)}</i><b ${key.startsWith('@')?'':'translate="no"'}>${esc(title)}</b><small>${n}</small></button>`).join('')
 if(current)$('#folders').insertAdjacentHTML('beforeend','<div class="folderOps">'+btn('rename','Renommer','pencil','link')+btn('remove','Supprimer','trash-2','link')+'</div>')
 if(current)$('[data-act=remove]').onclick=()=>deleteFolder(current)
 const manage=$('[data-act=rename]');if(manage)manage.onclick=()=>editFolder(current)
 $$('[data-dir]').forEach(b=>{
  b.onclick=()=>{folderMode=b.dataset.dir;$('#findFile').value='';selectedFile='';refreshFiles()}
  if(!b.dataset.dir.startsWith('@')){
   b.draggable=true
   b.ondragstart=e=>e.dataTransfer.setData('application/x-atelier-folder',b.dataset.dir)
  }
  b.ondragover=e=>{e.preventDefault();b.classList.add('over')}
  b.ondragleave=()=>b.classList.remove('over')
  b.ondrop=async e=>{
   e.preventDefault()
   const key=b.dataset.dir,folder=e.dataTransfer.getData('application/x-atelier-folder')
   if(folder){
    reorder(folders,folders.find(f=>f.id===folder),folders.find(f=>f.id===key));persistFolders()
   }else{
    const c=all.find(c=>c.id===e.dataTransfer.getData('application/x-atelier'))
    if(c){
     if(!!c.archived!==(key==='@archive'))await archiveCard(c)
     if(key!=='@archive')putIn(c.id,key)
    }
   }
   refreshFiles()
  }
 })
 const q=normalize($('#findFile').value)
 const list=(folderMode==='@archive'?arch:active).filter(c=>(!current||current.ids.includes(c.id))&&normalize([c.series,c.note,c.setId,reference(c),c.number,c.artist,tr(rarities[c.rarity]||'Normale'),...Object.values(c.texts).map(t=>t.name)].join(' ')).includes(q))
 const order=manualOrder[folderMode]
 if(!sortAZ&&order){
  const rank=new Map(order.map((k,i)=>[k,i+1]))
  list.sort((a,b)=>(rank.get(a.id)||0)-(rank.get(b.id)||0))
 }
 $('#order').textContent=sortAZ?'A → Z':order?'Manuel':'Récentes'
 if(sortAZ)list.sort((a,b)=>label(a).localeCompare(label(b),uiLang))
 const selected=list.find(c=>c.id===selectedFile)||list.find(c=>c.id===doc.id)||list[0]
 selectedFile=selected?.id||''
 const host=$('#fileList'),offset=host.scrollTop
 host.replaceChildren()
 if(!doc.revision&&!q&&folderMode!=='@archive'){
  host.innerHTML=`<button class="fileRow work"><canvas id="workCover" width="100" height="140"></canvas><span><small>En cours</small><b id="workName" translate="no"></b><small id="workInfo" translate="no"></small></span>${icon('square-pen')}</button>`
  $('.work').onclick=()=>{setTab('card');$('#title').focus()};updateWork()
 }
 list.forEach(c=>{
  const row=document.createElement('button')
  row.className='fileRow';row.draggable=true;row.setAttribute('aria-pressed',selectedFile===c.id)
  row.innerHTML=`<canvas width="100" height="140"></canvas><span><b translate="no">${esc(label(c))}</b><small><span translate="no">${esc(reference(c))} · ${esc(locationOf(c.id)?.name||c.series)}</span> · <span>${esc(rarities[c.rarity]||'Normale')}</span></small></span><small>V${c.version}</small>`
  row.firstChild.item=c;thumbObserver.observe(row.firstChild)
  row.ondragstart=e=>e.dataTransfer.setData('application/x-atelier',c.id)
  row.onclick=()=>{selectedFile=c.id;$$('.fileRow:not(.work)').forEach(x=>x.setAttribute('aria-pressed',x===row));fileActions(c)}
  row.ondragover=e=>{e.preventDefault();row.classList.add('over')}
  row.ondragleave=()=>row.classList.remove('over')
  row.ondrop=e=>{
   e.preventDefault()
   const id=e.dataTransfer.getData('application/x-atelier')
   if(!id||id===c.id){row.classList.remove('over');return}
   const ids=list.map(x=>x.id)
   reorder(ids,id,c.id);manualOrder[folderMode]=ids;sortAZ=false
   localStorage.setItem(sortKey,JSON.stringify(manualOrder));refreshFiles()
  }
  row.ondblclick=()=>openWork(c)
  host.append(row)
 })
 if(!list.length)host.insertAdjacentHTML('beforeend','<p class="empty">'+(q?'Aucun résultat.':folderMode==='@archive'?'Aucune archive.':current?'Déposez des cartes ici.':'Vos cartes enregistrées apparaîtront ici.')+'</p>')
 host.scrollTop=offset;fileActions(selected)
}
function openWork(c){guard(()=>{load(c,c,c.revision);if(innerWidth<1140)showPanel(false)})}
function fileActions(c){
 const el=$('#fileActions')
 if(!c){el.innerHTML=btn('openLib','Parcourir les 450 cartes','library');$('[data-act=openLib]').onclick=()=>visitDK('library');return}
 el.innerHTML=`<b translate="no">${esc(label(c))}</b><div class="pair">${btn('editFile','Modifier','pencil')+btn('sendFile','Partager','download')}</div><div class="fileOps"></div>`
 for(const [name,img,fn] of [
  ['Copier','copy',()=>guard(()=>{duplicate(c);if(innerWidth<1140)showPanel(false)})],['Déplacer','folder',()=>editFolder(null,c)],
  [c.archived?'Restaurer':'Archiver',c.archived?'archive-restore':'archive',()=>archiveCard(c)],['Supprimer','trash-2',()=>deleteCard(c)]]){
   const b=document.createElement('button');b.innerHTML=icon(img);b.title=name;b.setAttribute('aria-label',b.title);b.onclick=fn;$('.fileOps').append(b)
 }
 $('[data-act=editFile]').onclick=()=>openWork(c)
 $('[data-act=sendFile]').onclick=()=>shareMenu([c])
}
$('#panelSwitch').onclick=()=>showPanel(!document.body.classList.contains('showFiles'))
$('#hideFiles').onclick=()=>showPanel(false)
$('#findFile').oninput=refreshFiles
$('#addFolder').onclick=()=>editFolder()
$('#listAll').onclick=()=>visitDK('creations')
$('#order').onclick=()=>{if(sortAZ&&manualOrder[folderMode]){delete manualOrder[folderMode];localStorage.setItem(sortKey,JSON.stringify(manualOrder))}sortAZ=!sortAZ;refreshFiles()}
const largeScreen=matchMedia('(min-width:1140px)')
largeScreen.onchange=e=>showPanel(e.matches)
showPanel(largeScreen.matches)
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.open&&!largeScreen.matches)showPanel(false)})
