'use strict'
function formImage(){
 const art=BASE.find(c=>c.id===doc.art)
 fields.innerHTML=`<div><h2>Illustration</h2><p class="muted" ${art?'translate="no"':''}>${esc(art?label(art):doc.image?'Image personnelle':'Visuel de remplacement')}</p></div>
 <div class="artTools">${btn('browse','Choisir une carte','library')}${btn('local','Charger une image','upload')}${btn('none','Visuel par défaut','rotate-ccw','link')}</div>
 <div class="fine"><div class="line"><b>Recadrage</b><div class="grow"></div>${btn('recenter','Recentrer','rotate-ccw','link')}</div>
 ${[['zoom','Zoom',1,3,.01],['x','Horizontal',0,100,1],['y','Vertical',0,100,1]].map(([k,t,min,max,step])=>`<label class="range">${t}<input type="range" min="${min}" max="${max}" step="${step}" value="${doc[k]??(k==='zoom'?1:50)}" data-crop="${k}"><output>${Math.round((doc[k]??(k==='zoom'?1:50))*(k==='zoom'?100:1))}%</output></label>`).join('')}</div>
 <label>Crédit de l’illustration<input id="artist" value="${esc(doc.artist)}" maxlength="80" placeholder="Nom de l’artiste"></label>
 <div class="muted">PNG, JPEG ou WebP, jusqu’à 12 Mo. L’image est recadrée dans votre navigateur. ${doc.image?'Taille intégrée au JSON · '+Math.ceil(doc.image.length*.75/1024)+' Kio.':'Aucun envoi au serveur.'}</div>`
 $('[data-act=browse]').onclick=()=>library(true)
 $('[data-act=none]').onclick=()=>useArt()
 $('[data-act=local]').onclick=()=>$('#localArt').click()
 $('[data-act=recenter]').onclick=()=>change(()=>Object.assign(doc,{x:50,y:50,zoom:1}),'',true)
 $$('[data-crop]').forEach(x=>x.oninput=()=>{const k=x.dataset.crop;change(()=>doc[k]=+x.value,k);x.nextElementSibling.textContent=Math.round(+x.value*(k==='zoom'?100:1))+'%'})
 $('#artist').oninput=e=>change(()=>doc.artist=e.target.value,'artist')
}
function useArt(c={}){
 closePopup();change(()=>{delete doc.image;doc.art=c.art||'';doc.artist=c.artist||'';if(c.image)doc.image=c.image;doc.x=c.x??50;doc.y=c.y??50;doc.zoom=c.zoom??1},'',true)
}
async function loadPersonal(file){
 if(!file)return
 try{
  if(file.size>12*1024**2||!['image/png','image/webp','image/jpeg'].includes(file.type))throw Error('Choisissez un PNG, JPEG ou WebP de moins de 12 Mo.')
  const img=await createImageBitmap(file)
  if(img.width*img.height>50e6)throw Error('Image trop grande. Limite de 50 mégapixels.')
  let s=Math.min(1,1050/Math.max(img.height,img.width)),image=''
  for(let i=0;i<8;i++){
   const out=canvas(Math.max(1,Math.round(img.width*s)),Math.max(1,Math.round(img.height*s)))
   const g=out.getContext('2d');g.fillStyle='#17151b';g.fillRect(0,0,out.width,out.height);g.drawImage(img,0,0,out.width,out.height)
   image=out.toDataURL('image/webp',Math.max(.63,.91-.05*i));if(image.length<196000)break;s*=.86
  }
  img.close();if(image.length>260000)throw Error('Image trop lourde après compression.')
  useArt({image});notice('Image intégrée à la copie locale.')
 }catch(e){notice(e.message||'Image illisible.')}
}
function formHistory(){
 const list=revs()
 fields.innerHTML=`<div><h2>Historique</h2><p class="muted">${list.length?'Les versions précédentes restent disponibles.':'Enregistrez la carte pour créer sa première version.'}</p></div>
 ${btn('fork','Créer une copie indépendante','copy')}
 ${list.map((v,i)=>`<div class="revision"><div class="line"><b translate="no">V${v.version} · ${esc(label(v))}</b> <time class="muted" data-stamp="${Number(v.stamp)}">${when(v.stamp)}</time></div>
 <p>${v.note?'<span translate="no">'+esc(v.note)+'</span>':`<span>${esc(typeName(v,'fr'))}</span> · ${v.colors.map(k=>'<span>'+esc(COL[k].name)+'</span>').join(' / ')} · ${v.points} pts`}</p>
 <div class="line">${btn('diff'+i,'Comparer','scan-eye','link')}${btn('fork'+i,'Copier','copy','link')}${v.revision!==doc.revision?btn('use'+i,'Reprendre','rotate-ccw','link'):''}</div></div>`).join('')}`
 $('[data-act=fork]').onclick=()=>duplicate(doc)
 list.forEach((v,i)=>{
  $('[data-act=diff'+i+']').onclick=()=>inspect(v)
  $('[data-act=fork'+i+']').onclick=()=>duplicate(v)
  const b=$('[data-act=use'+i+']')
  if(b)b.onclick=()=>{const copy=clone(v);delete copy.revision;delete copy.version;delete copy.stamp;load(copy,v,v.revision,true);notice('Version reprise en brouillon. Les autres versions sont conservées.')}
 })
}
async function showFace(target,c){
 if(BASE.some(x=>x.id===c.id))target.innerHTML='<img src="'+await DKArt.fetch(ART[c.id])+'" alt="'+esc(label(c))+'">'
 else nativeFinish(target,(await compose(c)).view,c)
}
async function zoomCard(c){
 if($('#artZoom'))return
 const zoom=document.createElement('dialog')
 zoom.id='artZoom'
 zoom.setAttribute('aria-label',label(c))
 zoom.setAttribute('aria-description',txt(c).effect)
 zoom.innerHTML='<button autofocus class="icon" aria-label="'+esc(tr('Fermer'))+'">'+icon('x')+'</button><div class="inspectArt"></div>'
 document.body.append(zoom)
 zoom.onclose=()=>zoom.remove()
 zoom.onclick=()=>zoom.close()
 zoom.showModal()
 await showFace(zoom.querySelector('.inspectArt'),c)
}
async function inspect(ref=null){
 if(!ref)return zoomCard(doc)
 const cards=[ref,doc]
 popup('Comparer les cartes',`<div class="compareSize"><button data-format="full">${tr('Carte entière')}</button><button data-format="compact">${tr('Plateau KKO')}</button></div><div class="compareViews">${cards.map((c,i)=>`<div><b>${i?'Édition':'Source'} · ${esc(label(c))} ${c.version?'· V'+c.version:''}</b><div class="inspectArt" tabindex="0" role="button" aria-label="${esc(tr('Agrandir la carte')+' · '+label(c))}"></div><p>${rulesHTML(c)}</p></div>`).join('')}</div>`,'wide')
 const targets=$$('.compareViews .inspectArt'),buttons=$$('.compareSize button')
 const faces=await Promise.all(cards.map(async c=>BASE.some(x=>x.id===c.id)?loadImg(ART[c.id]):(await compose(c)).view))
 if(!targets[0]?.isConnected)return
 function display(format){
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(format===b.dataset.format)))
  cards.forEach((c,i)=>{
   const face=format==='compact'?compactFace(faces[i],isM(c)):faces[i]
   if(face instanceof HTMLImageElement){
    const copy=face.cloneNode();copy.alt=label(c);targets[i].replaceChildren(copy)
   }else nativeFinish(targets[i],face,c)
  })
 }
 for(const b of buttons)b.onclick=()=>display(b.dataset.format)
 display(view)
 for(const [i,c] of cards.entries()){
  const target=targets[i]
  target.onclick=()=>zoomCard(c)
  target.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();zoomCard(c)}}
 }
}
function library(artOnly=false,initial='base'){
 const custom=collection(),chosen=new Map()
 let scope=initial,list=[],limit=36
 popup(artOnly?'Choisir une illustration':'Bibliothèque',`<div class="libHead"><div id="scope" class="tabs"><button value="base">Officielles · 450</button><button value="mine">Mes créations · ${custom.length}</button><button value="arch">Archives</button></div>
 <div class="filters"><label class="search">${icon('search')}<input id="q" type="search" placeholder="Nom, effet, numéro…" aria-label="Recherche"></label>
 <select id="ft" aria-label="Type">${opt('','Tous les types')+types.map(k=>opt(k,names[k][langs.indexOf(uiLang)])).join('')}</select>
 <select id="fc" aria-label="Couleur">${opt('','Tous les tempéraments')+codes.map(k=>opt(k,COL[k].name)).join('')}</select>
 <select id="fs" aria-label="Série"></select></div>
 <div class="libBar"><p class="muted" id="libText"></p>${artOnly?'':`<button id="markAll" class="link">Tout sélectionner</button><button id="clearMarks" class="link">Effacer</button><button id="exportMany" class="primary" disabled>Exporter</button>`}</div></div><div class="shelf"></div><div id="more"></div>`,'library')
 const search=$('#q'),shelf=$('.shelf')
 function refresh(){
  limit=36
  const q=normalize(search.value),color=$('#fc').value,type=$('#ft').value,series=$('#fs').value
  list=(scope==='base'?BASE:custom.filter(c=>!!c.archived===(scope==='arch'))).filter(c=>
   (!series||c.series===series)&&(!type||c.type===type)&&(!color||c.colors.includes(color))&&(!q||normalize([c.number,c.series,c.artist,...Object.values(c.texts).flatMap(t=>Object.values(t))].join(' ')).includes(q)))
  $('#libText').textContent=list.length+' · '+tr(artOnly?'Illustration seule':'Cliquez pour copier')
  shelf.innerHTML='';append(0);body.scrollTop=0
 }
 function append(from){
  const grid=list.slice(from,limit)
  if(!list.length){shelf.innerHTML='<p class="empty">Aucune carte dans cette sélection.</p>';$('#more').innerHTML='';return}
  grid.forEach(c=>{
   const tile=document.createElement('div')
   const official=scope==='base'
   tile.className='tile'
   tile.innerHTML=`<button class="pick" title="${esc(artOnly?'Utiliser ce visuel':'Charger une copie de '+label(c))}"><div class="tileArt"></div><b>${esc(label(c,uiLang))}</b><small>${esc(c.series)} · ${official?'N° '+esc(c.number):'V'+c.version}</small></button>${!official&&!artOnly?`<div class="tileActions"><button class="link cont">Continuer</button><button class="icon arch" title="${c.archived?'Restaurer':'Archiver'}">${icon(c.archived?'archive-restore':'archive')}</button></div>`:''}`
   if(!artOnly&&scope==='mine'){
    const cb=document.createElement('input')
    cb.type='checkbox';cb.className='mark';cb.setAttribute('aria-label',tr('Sélectionner')+' '+label(c,uiLang));cb.checked=chosen.has(c.id)
    cb.onchange=()=>{if(cb.checked)chosen.set(c.id,c);else chosen.delete(c.id);count()}
    tile.prepend(cb)
   }
   const dest=tile.querySelector('.tileArt')
   if(official){const img=new Image();img.loading='lazy';img.alt='';dest.append(img);DKArt.lazy(img,ART[c.id])}
   else compose(c).then(({view})=>{const mini=canvas(300,420);mini.getContext('2d').drawImage(view,0,0,300,420);dest.append(mini)})
   tile.querySelector('.pick').onclick=()=>artOnly?useArt(c):guard(()=>duplicate(c))
   if(!official&&!artOnly){
    tile.querySelector('.cont').onclick=()=>guard(()=>load(c,c,c.revision))
    tile.querySelector('.arch').onclick=async()=>{
     await archiveCard(c);chosen.delete(c.id);count();refresh();notice(c.archived?'Création archivée.':'Création restaurée.')
    }
   }
   shelf.append(tile)
  })
  $('#more').innerHTML=limit<list.length?btn('next','Afficher la suite','plus'):''
  if(limit<list.length)$('[data-act=next]').onclick=()=>{const old=limit;limit+=36;append(old)}
 }
 function setScope(k){
  scope=k;search.value=''
  if(!artOnly){chosen.clear();count()}
  $$('#scope button').forEach(b=>b.setAttribute('aria-pressed',b.value===k))
  $('#fs').innerHTML=opt('','Toutes les séries')+[...new Set((scope==='base'?BASE:custom).map(c=>c.series))].map(s=>opt(s,s)).join('')
  refresh()
 }
 $$('#scope button').forEach(b=>b.onclick=()=>setScope(b.value))
 $$('.filters select').forEach(s=>s.onchange=refresh)
 function count(){
  const enabled=scope==='mine',n=chosen.size
  $('#markAll').hidden=$('#exportMany').hidden=!enabled
  $('#exportMany').disabled=!n
  $('#exportMany').textContent=tr('Exporter')+' ('+n+')'
  $('#clearMarks').hidden=!n
 }
 if(!artOnly){
  $('#markAll').onclick=()=>{if(scope!=='mine')return;list.forEach(c=>chosen.set(c.id,c));refresh();count()}
  $('#clearMarks').onclick=()=>{chosen.clear();refresh();count()}
  $('#exportMany').onclick=()=>{if(scope==='mine'&&chosen.size)shareMenu([...chosen.values()].filter(c=>!c.archived))}
  count()
 }
 search.oninput=refresh;setScope(scope);search.focus()
}
function guard(next){
 if(!dirty){next();return}
 if(confirm(tr('Remplacer le brouillon en cours ? Les modifications non enregistrées de cette carte seront perdues.')))next()
}
function mode(k){
 theme=k;localStorage.setItem('dka-theme',k);document.documentElement.dataset.theme=k
 $('#theme').innerHTML=icon(k==='dark'?'sun':k==='cream'?'moon':'palette')
 $('#theme').title='Thème '+({dark:'sombre',cream:'papier',light:'clair'})[k]+' · Changer'
}
async function start(){
 localStorage.setItem('dk-atelier-active-v1','1')
 $$('[data-i]').forEach(b=>{b.insertAdjacentHTML('afterbegin',icon(b.dataset.i));if(b.title)b.setAttribute('aria-label',b.title)})
 mode(theme)
 $('#theme').onclick=()=>mode(({cream:'dark',dark:'light',light:'cream'})[theme])
 $('#close').onclick=closePopup
 modal.oncancel=e=>{e.preventDefault();closePopup()}
 modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.x||e.clientX>r.right||e.clientY<r.y||e.clientY>r.bottom)closePopup()}})
 $('#new').onclick=()=>guard(()=>{load(newCard());$('#title').focus()})
 $('#load').onclick=()=>visitDK('library')
 $('#myDecks').onclick=()=>visitDK('physical-collection')
 $('#changeArt').onclick=()=>setTab('image')
 $('#localArt').onchange=e=>{loadPersonal(e.target.files[0]);e.target.value=''}
 $('#compare').onclick=()=>inspect(source)
 $('#undo').onclick=()=>travel(undo,redo);$('#redo').onclick=()=>travel(redo,undo)
 $('#save').onclick=save;$('#export').onclick=shareMenu;$('#import').onclick=importMenu
 $('#file').onchange=e=>{if(e.target.files.length)readFile(e.target.files[0]);e.target.value=''}
 $('#zoom').onclick=$('#canvasBtn').onclick=()=>inspect()
 $('#png').onclick=async()=>{const c=(await compose(clone(doc),view==='compact')).view;c.toBlob(b=>download(b,fileName(doc)+'-'+view+'.png'))}
 $$('#tabs button').forEach(b=>b.onclick=()=>setTab(b.value))
 $$('#view button').forEach(b=>b.onclick=()=>{
  view=b.value;$$('#view button').forEach(k=>k.setAttribute('aria-pressed',k===b));preview()
 })
 document.addEventListener('keydown',e=>{
  if(modal.open||dkPanel||!doc||!(e.ctrlKey||e.metaKey))return
  const k=e.key.toLowerCase()
  if(k==='s'){e.preventDefault();save()}
  else if(k==='o'){e.preventDefault();visitDK('library')}
  else if(k==='z'&&!['INPUT','TEXTAREA'].includes(e.target.tagName)){e.preventDefault();if(e.shiftKey)travel(redo,undo);else travel(undo,redo)}
 })
 let saved
 try{
  await openDB();const list=await records();historyData=list.filter(x=>!x.draft);saved=list.find(x=>x.draft)
 }catch(e){notice('Stockage local indisponible. Exportez votre travail au format JSON.',9000)}
 if(saved)load(saved.doc,saved.source,saved.baseRev,saved.dirty,false)
 else load(sample(),null,null,false,false)
 await receiveDK()
 const syncImports=async()=>{
  if(!db)return
  let list
  try{list=(await records()).filter(c=>!c.draft&&c.revision)}catch(e){notice(e.message);return}
  if(librarySignature(list)!==librarySignature()){
   historyData=list;refreshFiles()
  }
 }
 window.addEventListener('focus',syncImports)
 window.addEventListener('pageshow',syncImports)
 window.addEventListener('storage',e=>{if(e.key==='dk-library-change')syncImports()})
 window.addEventListener('pagehide',()=>{if(db&&debounce)flushDraft()})
 if(location.hash.startsWith('#card='))parseLink(location.hash)
 window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#card='))parseLink(location.hash)})
}
