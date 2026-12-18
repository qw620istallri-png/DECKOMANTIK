'use strict'
const DKVersions=(()=>{
 const tr=(fr,en,it)=>({fr,en,it}[language]||fr)
 const title=()=>tr('Versions des cartes','Card versions','Versioni delle carte')
 const code=v=>(v.setCode||'AT')+'-'+String(v.number||'–').padStart(3,'0')
 const name=v=>v.texts[v.lang].name
 function changes(a,b){
  const rows=[]
  function field(key,x,y){
   if(String(x??'')!==String(y??''))rows.push([key,x,y])
  }
  for(const lang of ['fr','en','it']){
   for(const [k,label] of [['name',tr('Nom','Name','Nome')],['sub',tr('Sous-type','Subtype','Sottotipo')],['effect',tr('Effet','Effect','Effetto')]])
    field(label+' · '+lang.toUpperCase(),a.texts[lang]?.[k],b.texts[lang]?.[k])
  }
  const value=v=>v.type==='manifestation'?tr('Manifestation','Manifestation','Manifestazione'):v.type==='ephemeral_will'?tr('Volonté éphémère','Ephemeral Will','Volontà effimera'):tr('Volonté persistante','Persistent Will','Volontà persistente')
  field(tr('Type','Type','Tipo'),value(a),value(b))
  field(tr('Points','Points','Punti'),a.points,b.points)
  field(tr('Tempérament','Temperament','Temperamento'),a.colors.join(' / '),b.colors.join(' / '))
  field(tr('Puissance ou coût','Power or cost','Forza o costo'),a.symbols,b.symbols)
  field(tr('Rareté','Rarity','Rarità'),a.rarity,b.rarity)
  field(tr('Référence','Reference','Riferimento'),code(a),code(b))
  field(tr('Extension','Set','Espansione'),a.setId,b.setId)
  field(tr('Langue','Language','Lingua'),a.lang,b.lang)
  field(tr('Artiste','Artist','Artista'),a.artist,b.artist)
  if(['image','art','zoom','x','y'].some(k=>a[k]!==b[k]))rows.push([tr('Illustration','Artwork','Illustrazione'),'V'+a.version,'V'+b.version])
  return rows
 }
 function pending(){
  const latest=new Map(DKWorkshop.current.map(c=>[c.creation.id,c]))
  const items=[]
  for(const deck of store.decks){
   if(deck.archivedAt)continue
   const list=ids(deck),entries=[]
   for(const id of list){
    const from=byId.get(id)?.creation,to=from&&latest.get(from.id)
    if(!to||to.creation.version<=from.version)continue
    const blocked=list.some(k=>k!==id&&byId.get(k)?.creation?.id===from.id)
    entries.push({id,from,to:to.creation,key:to.id,blocked})
   }
   if(entries.length)items.push({deck,entries})
  }
  return items
 }
 function dialog(heading){
  const d=document.createElement('dialog')
  d.className='dk-receive dk-tools'
  d.innerHTML=`<div class="dialog-inner"><header class="dialog-top"><h2 id="toolsTitle">${esc(heading)}</h2><button class="icon-btn" aria-label="${esc(t('close'))}">${icon('x')}</button></header><div class="dk-receive-body"></div><p role="alert" hidden></p><footer></footer></div>`
  d.setAttribute('aria-labelledby','toolsTitle')
  d.querySelector('header button').onclick=()=>d.close()
  d.onclose=()=>d.remove()
  document.body.append(d)
  const error=e=>{const el=d.querySelector('[role=alert]');el.textContent=e.message;el.hidden=false}
  return {d,body:d.querySelector('.dk-receive-body'),foot:d.querySelector('footer'),error}
 }
 function review(){
  scheduleDeckSave.flush()
  const items=pending()
  if(!items.length){toast(tr('Decks à jour','Decks up to date','Mazzi aggiornati'));return}
  const {d,body,foot,error}=dialog(title())
  const signature=()=>JSON.stringify([store.decks,JSON.parse(localStorage.getItem(STORE_KEY)||'{}').decks])
  const snapshot=signature()
  body.innerHTML=`<p>${tr('Choisissez les decks et les cartes à actualiser. La réserve ne compte pas dans les points.','Select decks and cards to update. Sideboards do not affect points.','Scegli mazzi e carte da aggiornare. La riserva non conta nei punti.')}</p>`
  foot.innerHTML=`<button data-cancel>${esc(t('cancel'))}</button><button class="primary" data-apply disabled></button>`
  const apply=foot.querySelector('[data-apply]')
  foot.querySelector('[data-cancel]').onclick=()=>d.close()
  function refresh(){
   let n=0
   for(const row of items){
    const {deck,entries,box,master}=row
    const enabled=entries.filter(e=>!e.blocked),chosen=enabled.filter(e=>e.check.checked)
    master.checked=chosen.length>0&&chosen.length===enabled.length
    master.indeterminate=chosen.length>0&&!master.checked
    master.disabled=!enabled.length
    const replace=new Map(chosen.map(e=>[e.id,e.key]))
    row.groups=deck.groups.map(g=>({...g,cardIds:g.cardIds.map(id=>replace.get(id)||id)}))
    row.selected=!!chosen.length
    n+=Number(row.selected)
    const old=deckStats(deck).points,nextStats=deckStats({...deck,groups:row.groups}),newTotal=nextStats.points
    const out=box.querySelector('output')
    out.classList.toggle('over-limit',newTotal>nextStats.limit)
    out.textContent=(old===newTotal?old:old+' → '+newTotal)+(newTotal>nextStats.limit?' / '+nextStats.limit+' pts':' pts')
   }
   apply.disabled=!n
   apply.textContent=tr('Actualiser','Update','Aggiorna')+(n?' · '+n:'')
  }
  for(const row of items){
   const {deck,entries}=row,box=row.box=document.createElement('section')
   box.className='dv-deck'
   box.innerHTML=`<div class="dv-head"><label><input type="checkbox">${esc(deck.name)}</label><output></output></div>`
   row.master=box.querySelector('input')
   row.master.onchange=()=>{for(const e of entries)e.check.checked=!e.blocked&&row.master.checked;refresh()}
   for(const e of entries){
    const {from:a,to:b}=e,node=document.createElement('div')
    const excluded=deck.groups.find(g=>g.cardIds.includes(e.id)&&isExcludedDeckGroup(g))
    const rows=changes(a,b)
    node.className='dv-item'
    node.innerHTML=`<label><input type="checkbox" ${e.blocked?'disabled':''}>${esc(name(b))} <small>${esc(code(b))} · V${a.version} → V${b.version}${excluded?' · '+esc(excluded.name):''}</small></label>
    ${e.blocked?'<p>'+tr('Deux versions présentes. Retirez d’abord le doublon.','Remove the duplicate version first.','Rimuovi prima il duplicato.')+'</p>':''}
    <details><summary>${tr('Comparer','Compare','Confronta')} · ${rows.length}</summary>
    <div class="dv-pair"></div>
    ${rows.map(([key,x,y])=>`<div class="dv-diff"><b>${esc(key)}</b><span>${esc(String(x??'')||'—')}</span><span>${esc(String(y??'')||'—')}</span></div>`).join('')}</details>`
    node.querySelector('details').ontoggle=ev=>{
     const pair=node.querySelector('.dv-pair')
     if(!ev.target.open||pair.childElementCount)return
     for(const k of [e.id,e.key]){
      const img=new Image(),card=byId.get(k)
      img.alt=name(card.creation);img.src=DKWorkshop.proxy(card);pair.append(img)
     }
    }
    e.check=node.querySelector('input')
    e.check.onchange=refresh
    box.append(node)
   }
   body.append(box)
  }
  apply.onclick=async()=>{
   apply.disabled=true
   try{
    await DKWorkshop.refresh()
    const changed=tr('Les données ont changé. Rouvrez les versions.','Data has changed. Reopen versions.','Dati modificati. Riapri le versioni.')
    if(signature()!==snapshot||JSON.stringify(pending().map(r=>[r.deck.id,r.entries.map(e=>e.key)]))!==JSON.stringify(items.map(r=>[r.deck.id,r.entries.map(e=>e.key)])))throw Error(changed)
    const selected=items.filter(row=>row.selected)
    const prior=store.decks
    store.decks=prior.map(deck=>{
     const row=selected.find(r=>r.deck.id===deck.id)
     return row?{...deck,groups:row.groups,updatedAt:new Date().toISOString()}:deck
    })
    if(!persist()){store.decks=prior;throw Error(tr('Échec de l’enregistrement','Save failed','Salvataggio non riuscito'))}
    state=store.decks.find(d=>d.id===state?.id)||state
    d.close();render();toast(tr('Decks actualisés','Decks updated','Mazzi aggiornati')+' · '+selected.length)
   }catch(e){error(e)}
  }
  refresh();d.showModal()
 }
 function buttons(){
  const head=document.querySelector('.deck-manager-head,.decks-section-actions')
  if(!head)return
  head.querySelector('.dv-open')?.remove()
  const n=pending().length
  if(n){
   const b=document.createElement('button')
   b.className='btn btn--quiet dv-open'
   b.innerHTML=icon('cards')+'<span>'+tr('Versions','Versions','Versioni')+' · '+n+'</span>'
   b.title=title();b.onclick=review;head.prepend(b)
  }
  if(head.matches('.deck-manager-head')&&!head.querySelector('.dv-backup')){
   const b=document.createElement('button')
   b.className='btn btn--quiet dv-backup'
   b.textContent=tr('Sauvegarde','Backup','Backup')
   b.onclick=()=>DKBackup.open()
   head.querySelector('h1').after(b)
  }
 }
 function conflict(list,card){
  return !!card?.creation&&[...list].some(k=>k!==card.id&&byId.get(k)?.creation?.id===card.creation.id)
 }
 return {buttons,dialog,review,pending,conflict}
})()
