'use strict'
function download(data,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(data);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
const fileName=c=>normalize(label(c)).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'-v'+(c.version||'brouillon')
function packet(list,full=false){
 return {app:'DeckomantiK',type:full?'atelier-backup':list.length===1?'custom-card':'custom-set',formatVersion:1,cards:list.map(v=>{
  const c=clone(full?v:withoutStarterTranslations(v));if(!full){delete c.note;delete c.archived}
  if(!c.revision){c.revision=uid();c.version=(latest(c.id)?.version||0)+1;c.parent=baseRev;c.stamp=Date.now()}
  return c
 })}
}
function shareMenu(selection){
 const picked=Array.isArray(selection)?selection:null
 if(!picked&&doc.pending){notice('Choisissez un second tempérament.');return}
 const cards=collection().filter(c=>!c.archived),series=[...new Set(cards.map(c=>c.series))]
 popup('Partager et exporter',`<div class="padded stack"><label>Contenu<select id="contents">${opt('one',label(doc)+(doc.version?' · V'+doc.version:' · brouillon'))}${series.map((s,i)=>opt('group'+i,'Série · '+s)).join('')}${cards.length?opt('all','Toutes mes créations · '+cards.length):''}</select></label>
 <div class="exportGrid">${btn('json','Fichier JSON','file-json')}${btn('link','Copier le lien','link-2')}${btn('image','Carte en PNG','image')}${btn('backup','Sauvegarde des créations','archive')}${btn('backupDK','Sauvegarde complète','archive')}</div>
 <div id="linkArea"></div><p class="muted">Le JSON conserve les images intégrées. Le lien autonome contient les textes et les illustrations du catalogue. En local, transmettez le code à coller dans « Importer » sur un autre Atelier.</p>
 <hr><h2>Excel des créateurs</h2><div class="typeRow"><label>Format<select id="profile">${opt('beta','Beta')}${opt('desert','Inner Deserts')}${opt('bilingual','Traduction EN/FR')}${opt('trilingual','Toutes les langues disponibles')}</select></label>
 <label>Langue<select id="sheetLang">${langs.map((l,i)=>opt(l,['Français','Anglais','Italien'][i],l===doc.lang)).join('')}</select></label></div>
 <p class="muted">Les colonnes reprennent la structure du classeur choisi. Les illustrations et les versions restent dans le JSON.</p>
 ${btn('excel','Exporter le classeur .xlsx','file-spreadsheet','primary')}
 <p id="feedback" role="status"></p></div>`)
 const b=a=>$('[data-act='+a+']')
 if(picked){
  $('#contents').innerHTML=opt('selected',picked.length===1?label(picked[0]):picked.length+' cartes sélectionnées')
  $('#sheetLang').value=picked[0].lang
  if(picked.length>1){b('image').innerHTML=icon('image')+' PNG · ZIP';b('link').hidden=true}
  b('backup').hidden=true
 }
 const pick=()=>{if(picked)return picked;const v=$('#contents').value;return v==='one'?[doc]:v==='all'?cards:cards.filter(c=>c.series===series[+v.slice(5)])}
 const feedback=t=>$('#feedback').textContent=t
 function preferProfile(){
  const list=pick().map(withoutStarterTranslations)
  const available=(c,l)=>!!c.texts[l]?.name?.trim()
  const common=langs.filter(l=>list.every(c=>available(c,l)))
  const all=langs.filter(l=>list.some(c=>available(c,l)))
  const bilingual=common.includes('en')&&common.includes('fr')
  const profile=$('#profile'),language=$('#sheetLang')
  for(const option of language.options)option.disabled=!common.includes(option.value)
  for(const option of profile.options){
   option.disabled=option.value==='bilingual'?!bilingual:option.value!=='trilingual'&&!common.length
  }
  profile.value=bilingual&&all.length===2?'bilingual':all.length>1?'trilingual':list.every(c=>c.setId==='inner-deserts')?'desert':'beta'
  if(!common.includes(language.value))language.value=common[0]||''
  profile.onchange()
 }
 $('#contents').onchange=()=>{preferProfile();b('image').disabled=false;b('image').innerHTML=icon('image')+(pick().length>1?'PNG · ZIP':tr('Carte en PNG'));b('link').disabled=$('#contents').value!=='one';$('#linkArea').innerHTML='';feedback('')}
 $('#profile').onchange=()=>$('#sheetLang').disabled=['bilingual','trilingual'].includes($('#profile').value)
 preferProfile()
 const act=(k,cb)=>b(k).onclick=async()=>{
  try{
   const a=pick()
   if(!['backup','image'].includes(k)&&a.some(c=>!txt(c).name.trim()))throw Error('Saisissez un nom dans la langue active.')
   const name=a.length===1?fileName(['json','excel'].includes(k)?withoutStarterTranslations(a[0]):a[0]):'Atelier-'+a.length+'-cartes'
   feedback('');await cb(a,name)
  }catch(e){feedback(e.message)}
 }
 act('json',(a,n)=>download(new Blob([JSON.stringify(packet(a),null,2)],{type:'application/json'}),n+(a.length===1?'.kkcard.json':'.kkset.json')))
 act('excel',async(a,n)=>{
  const groups=new Map()
  for(const c of a){
   const key=c.setId||'atelier'
   if(!groups.has(key))groups.set(key,[])
   groups.get(key).push(c)
  }
  const sheet=list=>spreadsheet(list,$('#profile').value,$('#sheetLang').value)
  if(groups.size===1){download(sheet(a),n+'.xlsx');return}
  const files={}
  for(const [key,list] of groups)files[key+'.xlsx']=new Uint8Array(await sheet(list).arrayBuffer())
  download(new Blob([fflate.zipSync(files,{level:0})]),n+'-extensions.zip')
 })
 b('backupDK').onclick=()=>visitDK('backup')
 act('backup',()=>{
  const data=packet(historyData,true);data.current=clone(doc);data.folders=clone(folders)
  download(new Blob([JSON.stringify(data)],{type:'application/json'}),'Atelier-sauvegarde.json')
 })
 act('image',async(a,n)=>{
  if(a.length>1){
   const parts={};b('image').disabled=true
   try{
    for(let i=0;i<a.length;i++){
     feedback((i+1)+' / '+a.length)
     const {view}=await compose(a[i])
     const blob=await new Promise(ok=>view.toBlob(ok))
     parts[String(i+1).padStart(3,'0')+'-'+fileName(a[i])+'.png']=new Uint8Array(await blob.arrayBuffer())
    }
    download(new Blob([fflate.zipSync(parts,{level:0})]),n+'.zip')
    feedback('')
   }finally{b('image').disabled=false}
   return
  }
  const {view}=await compose(a[0]);view.toBlob(blob=>download(blob,n+'.png'))})
 act('link',async a=>{
  const out=packet(a)
  delete out.cards[0].image
  const hash='#card='+btoa(String.fromCharCode(...fflate.deflateSync(fflate.strToU8(JSON.stringify(out))))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
  if(hash.length>6500)throw Error('Carte trop longue pour un lien fiable. Utilisez le JSON.')
  const link=location.protocol==='file:'?hash:location.href.split('#')[0]+hash
  $('#linkArea').innerHTML=`<textarea readonly aria-label="Code de partage"></textarea><p class="muted">${a[0].image?'L’image personnelle est remplacée par le visuel par défaut. ':''}Toute personne ayant ce code peut lire et retransmettre la carte.</p>`
  const box=$('#linkArea textarea');box.value=link;box.select()
  try{await navigator.clipboard.writeText(link);b('link').textContent=location.protocol==='file:'?'Code copié':'Lien copié'}catch{feedback('Copiez le texte sélectionné.')}
 })
 if(location.protocol==='file:')b('link').innerHTML=icon('link-2')+' Copier le code'
}
function cleanCard(raw){
 if(!raw||typeof raw!=='object'||!types.includes(raw.type)||!Array.isArray(raw.colors)||raw.colors.length<1||raw.colors.length>2||raw.colors.some(k=>!codes.includes(k))||new Set(raw.colors).size!==raw.colors.length)throw Error('Type ou tempérament invalide.')
 const str=(s,max=100)=>{if(s==null)return '';if(typeof s!=='string'||s.length>max)throw Error('Valeur ou longueur de texte invalide.');return s}
 const id=s=>{if(typeof s!=='string'||!/^[\w-]{1,90}$/.test(s)||['draft','__proto__','constructor'].includes(s))throw Error('Identifiant invalide.');return s}
 const c=newCard()
 c.id=id(raw.id);if(BASE.some(b=>b.id===c.id))throw Error('Identifiant officiel réservé.')
 c.revision=raw.revision?id(raw.revision):uid();c.version=Number.isSafeInteger(raw.version)&&raw.version>0?raw.version:1
 c.parent=raw.parent?id(raw.parent):null;c.stamp=Number.isSafeInteger(raw.stamp)?raw.stamp:Date.now()
 c.note=str(raw.note,240);c.archived=!!raw.archived
 if(raw.origin)c.origin=id(raw.origin);if(raw.fromRevision)c.fromRevision=id(raw.fromRevision)
 c.colors=raw.colors;c.symbols=str(raw.symbols,16);c.type=raw.type
 if([...c.symbols].some(k=>!c.colors.includes(k))||!Number.isInteger(raw.points)||Math.abs(raw.points)>999)throw Error('Points ou symboles invalides.')
 c.rarity=Object.hasOwn(rarities,raw.rarity)?raw.rarity:'common';c.points=c.type===types[1]?0:raw.points;c.artist=str(raw.artist);c.series=str(raw.series,200)||'Mes créations';c.number=str(typeof raw.number==='number'?String(raw.number):raw.number,60);Object.assign(c,cleanSet(raw))
 c.lang=langs.includes(raw.lang)?raw.lang:'fr';c.texts={}
 if(raw.autoText){c.autoText={};for(const l of langs){for(const k of ['name','sub','effect'])if(langs.includes(raw.autoText[l]?.[k]))(c.autoText[l]??={})[k]=raw.autoText[l][k]}}
 for(const l of langs)if(raw.texts?.[l]){
  const t=raw.texts[l];c.texts[l]={name:str(t.name,120),sub:str(t.sub,120),effect:str(t.effect,4800)}
 }
 if(!txt(c).name.trim())throw Error('Nom manquant dans la langue active.')
 c.art=typeof raw.art==='string'&&Object.hasOwn(ART,raw.art)?raw.art:''
 if(raw.image){
  if(typeof raw.image!=='string'||raw.image.length>260000||!/^data:image\/webp;base64,[\w+/]+=*$/.test(raw.image))throw Error('Format d’image non pris en charge.')
  c.image=raw.image
 }
 c.zoom=clamp(raw.zoom??1,1,3);c.x=clamp(raw.x??50,0,100);c.y=clamp(raw.y??50,0,100)
 return c
}
function importMenu(){
 popup('Importer dans l’Atelier',`<div class="padded stack"><p>Ouvrez une carte, une série, une sauvegarde JSON ou un classeur des créateurs.</p>
 ${btn('choose','Choisir un fichier','file-up','primary')}${btn('openBackup','Sauvegarde complète','archive','link')}
 <p class="muted">JSON, XLSX et ODS · Lecture locale sans exécution des formules.</p>
 ${btn('template','Modèle de traduction vierge · XLSX','file-spreadsheet','link')}
 <p class="muted">Une ligne par langue. Reprenez le même ID pour les traductions d’une carte.</p><hr>
 <label>Code, lien de carte ou JSON<textarea id="paste" rows="4" placeholder="#card=…"></textarea></label>
 ${btn('read','Lire la carte','link-2')}<p id="parseError" role="alert"></p></div>`)
 $('[data-act=openBackup]').onclick=()=>visitDK('backup')
 $('[data-act=choose]').onclick=()=>$('#file').click()
 $('[data-act=template]').onclick=()=>download(spreadsheet([],'bilingual','fr'),'Kartomantik-Traduction.xlsx')
 $('[data-act=read]').onclick=()=>parseLink($('#paste').value.trim())
}
function errorBox(e){if($('#parseError'))$('#parseError').textContent=e.message;else popup('Impossible de lire la carte','<p class="padded">'+esc(e.message)+'</p>','small')}
function parseLink(s){
 try{
  if(!s.startsWith('{')&&s.includes('#card=')){
   const enc=s.split('#card=')[1].replaceAll('-','+').replaceAll('_','/')
   if(enc.length>8000)throw Error('Lien trop long.')
   const out=fflate.inflateSync(Uint8Array.from(atob(enc),x=>x.charCodeAt(0)),{out:new Uint8Array(64000)})
   if(out.length>=64000)throw Error('Fichier trop volumineux.')
   s=fflate.strFromU8(out)
  }
  const val=JSON.parse(s)
  if(val.type==='backup'&&val.app==='DeckomantiK'){errorBox(new Error(tr('Restaurez ce fichier via Sauvegarde complète dans DK.')));return}
  if(val.app!=='DeckomantiK'||val.formatVersion!==1||!['custom-card','custom-set','atelier-backup'].includes(val.type)||!Array.isArray(val.cards)||val.cards.length>3000)throw Error('Ce JSON n’est pas une carte ni une sauvegarde de l’Atelier.')
  const list=val.cards.map(cleanCard)
  if(val.type==='atelier-backup'&&val.current&&!val.current.revision&&val.current.texts?.[val.current.lang]?.name){
   const work=cleanCard(val.current);work.id=uid();work.number='';work.series='Brouillons restaurés';list.push(work)
  }
  review(list,[],false,val.type==="atelier-backup"&&Array.isArray(val.folders)?val.folders:[])
 }catch(e){errorBox(new Error(e instanceof SyntaxError?'JSON invalide. Vérifiez le contenu collé.':e.message))}
}
async function readFile(file){
 try{
  if(file.size>48000000)throw Error('Le fichier dépasse 48 Mo.')
  if(/\.json$/i.test(file.name)){parseLink(await file.text());return}
  setupSpreadsheet(sheetsFrom(new Uint8Array(await file.arrayBuffer())),file.name)
 }catch(e){errorBox(e)}
}
function review(items,errors,sheet,dirs=[],back=null){
 const expected=librarySignature()
 const known=new Map(historyData.map(v=>[v.revision,v])),byId=new Map(collection().map(v=>[collectionKey(v),v])),refs=new Map()
 const rows=[];let same=0
 const fingerprint=c=>JSON.stringify([c.setId||'atelier',c.number,c.setCode||'AT',c.setTotal||0,c.rarity||"common",c.type,c.symbols,c.points,c.colors,langs.map(l=>c.texts[l]&&[c.texts[l].name,c.texts[l].sub,c.texts[l].effect]),c.art,c.artist,c.image||'',c.zoom,c.x,c.y])
 for(let v of items.sort((a,b)=>a.version-b.version)){
  const key=collectionKey(v),occupied=v.number&&byId.get(key)
  const existing=sheet?occupied:known.get(v.revision)
  const refError=checkRef(v)
  if(refError){errors.push(reference(v)+' · '+refError);continue}
  if(v.number&&refs.has(key)&&refs.get(key)!==v.id){errors.push(reference(v)+' · '+tr('Cette référence est déjà utilisée.'));continue}
  if(v.number)refs.set(key,v.id)
  let tag='Nouvelle',detail='',checked=true
  if(!v.symbols&&isM(v)){tag='Puissance vide · à compléter';checked=false}
  const source=v.sheetInfo
  delete v.sheetInfo
  if(source?.namesOnly){
   checked=false
   if(existing){
    if(normalize(txt(existing,'en').name)!==normalize(source.english)){
     errors.push(source.source+' · '+tr('Numéro et nom anglais à vérifier.'));continue
    }
    const names=clone(existing.texts)
    for(const l of source.italian?['fr','it']:['fr'])names[l]={...txt(existing,l),name:txt(v,l).name}
    v={...existing,texts:names,revision:v.revision,stamp:v.stamp,note:''}
   }
  }
  if(existing&&sheet){
   for(const [l,keys] of Object.entries(source?.omitted||{}))for(const k of keys)v.texts[l][k]=txt(existing,l)[k]
   if(!source?.hasPoints&&v.type===existing.type)v.points=existing.points
   v={...existing,...v,rarity:existing.rarity||"common",id:existing.id,texts:{...existing.texts,...v.texts},art:existing.art,artist:source?.hasArtist?v.artist:existing.artist,x:existing.x,y:existing.y,zoom:existing.zoom,parent:existing.revision,version:existing.version+1}
   // Re-importing a previously affected card repairs its next revision.
   // Preserve edited translations and the original revision.
   for(const l of source?.skipped||[])if(isExampleText(v.texts[l],l))delete v.texts[l]
   tag='Mise à jour';checked=false
   const diffs=['points','symbols','type','colors','artist'].filter(k=>String(existing[k])!==String(v[k])).map(k=>String(existing[k])+' → '+String(v[k]))
   for(const l of langs)if(JSON.stringify(existing.texts[l])!==JSON.stringify(v.texts[l]))diffs.push(l.toUpperCase()+' · '+[txt(existing,l).name,txt(existing,l).sub,txt(existing,l).effect].join(' ')+' → '+[txt(v,l).name,txt(v,l).sub,txt(v,l).effect].join(' '))
   detail=diffs.join(' / ')
  }
  // A share may omit untouched translations from the same saved revision.
  // Excel repairs must still create a new revision.
  if(existing){
   const incoming=fingerprint(v)
   if(fingerprint(existing)===incoming||(!sheet&&fingerprint(withoutStarterTranslations(existing))===incoming)){same++;continue}
  }
  if(!sheet){
   if(occupied&&occupied.id!==v.id){errors.push(reference(v)+' · '+tr('Cette référence est déjà utilisée.'));continue}
   const siblings=[...known.values()].filter(old=>old.id===v.id)
   if(existing||siblings.some(old=>old.version===v.version)||siblings.length&&!siblings.some(old=>old.revision===v.parent)){
    v={...v,id:uid(),origin:v.id,version:1,revision:uid(),number:'',parent:null};tag='Conflit · variante séparée';checked=false
   }else if(siblings.length)tag='Version supplémentaire'
  }
  known.set(v.revision,v)
  if(source){
   const ref=source.original&&source.original!==v.number?'ID '+source.original+' → '+reference(v)+' · ':''
   if(source.checkCost){checked=false;detail=tr('Coût vide à vérifier')+' · '+source.checkCost+(detail?' · '+detail:'')}
   const translations=Object.entries(v.texts).map(([l,t])=>l.toUpperCase()+' · '+t.name)
   const skipped=source.skipped?.length?' · '+tr('Exemple ignoré')+' · '+source.skipped.join(', ').toUpperCase():''
   detail=ref+source.source+' · '+translations.join(' / ')+skipped+(detail?' · '+detail:'')
  }
  rows.push({v,tag,detail,checked})
 }
 popup('Vérifier l’import',`<div class="padded stack">${back?btn('columns','Retour aux colonnes','arrow-left','link'):''}${!sheet&&!dirs.length&&items.length?btn('adjustSet','Extension et numéros','tags','link'):''}<p>${rows.length} à examiner · ${same} identiques · ${errors.length} erreurs</p>
 ${errors.length?'<details><summary>Lignes écartées</summary><div class="importList">'+errors.map(s=>'<p>'+esc(s)+'</p>').join('')+'</div></details>':''}
 ${rows.length?`<div class="line">${btn('all','Tout sélectionner','','link')}${btn('neither','Tout désélectionner','','link')}</div>
 <div class="importList">${rows.map(({v,tag,detail,checked},i)=>`<p><label class="listLabel"><input type="checkbox" value="${i}" ${checked?'checked':''}><span translate="no">${esc(reference(v))} · ${esc(label(v))} · ${tr(tag)}</span></label><small translate="no">${esc(detail)}</small></p>`).join('')}</div>
 <div id="incoming"></div>
 ${btn('confirm','Importer la sélection','check','primary')}`:''}
 ${items.length===1?btn('edit','Charger une copie modifiable','copy'):''}
 <p id="parseError" role="alert"></p></div>`)
 if(back)$('[data-act=columns]').onclick=back
 if($('[data-act=adjustSet]'))$('[data-act=adjustSet]').onclick=()=>importSet(items,[])
 if(items.length===1)$('[data-act=edit]').onclick=()=>guard(()=>duplicate(rows[0]?.v||items[0]))
 if(!rows.length)return
 if(rows.length===1){const container=$('#incoming');compose(rows[0].v).then(({view})=>{view.style.cssText='max-width:230px;width:100%;margin:auto;display:block';container.append(view)}).catch(()=>errorBox(new Error('Illustration illisible.')))}
 const boxes=$$('.importList input')
 for(const k of ['all','neither'])$('[data-act='+k+']').onclick=()=>boxes.forEach(b=>b.checked=k==='all')
 $('[data-act=confirm]').onclick=async e=>{
  const add=boxes.filter(b=>b.checked).map(b=>rows[+b.value].v)
  if(!add.length){errorBox(Error('Sélectionnez une carte.'));return}
  e.target.disabled=true
  try{
   await Promise.all(add.filter(c=>c.image).map(c=>loadImg(c.image)))
   const open=sheet&&add.length===1&&!dirty?add[0]:null
   if(open)stopDraftTimer()
   await appendVersions(add,expected,open&&{draft:true,doc:open,source:open,baseRev:open.revision,dirty:false})
   historyData.push(...add)
   if(dirs.length){
    const imported=new Set(add.map(c=>c.id))
    for(const dir of dirs){
     if(!dir||typeof dir.name!=='string'||!dir.name.trim()||dir.name.length>60||!Array.isArray(dir.ids))continue
     const ids=dir.ids.filter(id=>imported.has(id)&&!locationOf(id))
     if(!ids.length)continue
     let folder=folders.find(f=>normalize(f.name)===normalize(dir.name))
     if(!folder){folder={id:uid(),name:dir.name,ids:[]};folders.push(folder)}
     folder.ids.push(...new Set(ids))
    }
    persistFolders()
   }
   if(open){
    selectedFile=open.id
    load(open,open,open.revision,false,false)
   }else{refreshFiles();closePopup()}
   notice(add.length+' version(s) importée(s).')
  }catch(err){e.target.disabled=false;errorBox(err)}
 }
}
