'use strict'
const icon=n=>ICONS[n]||'', btn=(a,t,i='',cls='')=>`<button data-act="${a}" class="${cls}">${icon(i)}${t}</button>`
const opt=(v,l,on=false)=>`<option value="${esc(v)}" ${on?'selected':''}>${esc(l)}</option>`
const clamp=(x,a,b)=>Math.max(a,Math.min(b,+x||0))
const modal=$('#modal'),body=$('#body'),fields=$('#fields')
const elCard=$('#card')
const storage='dka03'
let doc,tab='card',view='full',undo=[],redo=[],historyData=[],db,source,baseRev,dirty=false,seq=0,editKey='',lastEdit=0,toastTimer,debounce,flags={},previewTick=0
let theme=localStorage.getItem('dka-theme')||'cream'
function notice(t,d=3600){
 if(modal.open)modal.append($('#toast'));else document.body.append($('#toast'))
 $('#toast').textContent=t;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,d)
}
function popup(t,s,w=''){
 modal.className=w;$('#modalTitle').textContent=t;body.innerHTML=s
 if(!modal.open)modal.showModal()
 body.scrollTop=0;$('#close').focus({preventScroll:true})
}
function closePopup(){document.body.append($('#toast'));modal.close();body.replaceChildren()}
const when=stamp=>new Date(stamp).toLocaleString(uiLang,{dateStyle:'medium',timeStyle:'short'})
function newCard(){
 return {id:uid(),...setInfo('atelier'),number:'',series:'Mes créations',type:types[0],rarity:'common',colors:['G'],symbols:'G',points:5,art:'',artist:'',texts:{[uiLang]:{name:'',sub:'',effect:''}},lang:uiLang,zoom:1,x:50,y:50}
}
const exampleTexts={en:{name:'Twilight Watcher',sub:'of Patience',effect:'Support.\nWhen the Watcher enters your Interzone, draw a card.'},it:{name:'Custode del crepuscolo',sub:'di Pazienza',effect:'Supporto.\nQuando il Custode entra nella tua Interzona, pesca una carta.'},fr:{name:'Veilleur du crépuscule',sub:'de Patience',effect:'Soutien.\nLorsque le Veilleur entre dans votre Interzone, piochez une carte.'}}
function sample(){
 return {...newCard(),art:BASE[78].id,artist:BASE[78].artist,colors:['B','P'],symbols:'BBP',points:25,lang:uiLang,texts:{[uiLang]:clone(exampleTexts[uiLang])}}
}
// Only an untouched example alongside actual card text is ambiguous.
// A single matching name or a complete, unedited demo is never filtered.
function isExampleText(t,lang){
 return !!t&&['name','sub','effect'].every(k=>t[k]===exampleTexts[lang][k])
}
function exampleLanguages(c){
 const filled=langs.filter(l=>c.texts[l]?.name?.trim())
 const examples=filled.filter(l=>isExampleText(c.texts[l],l))
 return examples.length<filled.length?examples:[]
}
// Work on a copy so exports and draft recovery never rewrite saved revisions.
function withoutStarterTranslations(c){
 const locales=langs.filter(l=>c.texts[l])
 if(locales.length<2)return c
 const demo=locales.every(l=>isExampleText(c.texts[l],l))
 const examples=demo&&c.texts[c.lang]?locales.filter(l=>l!==c.lang):exampleLanguages(c)
 if(!examples.length)return c
 const texts={...c.texts},out={...c,texts}
 for(const l of examples)delete texts[l]
 if(!texts[out.lang])out.lang=texts.en?.name?'en':langs.find(l=>texts[l]?.name?.trim())
 if(c.autoText){
  out.autoText=undefined
  for(const [l,fields] of Object.entries(c.autoText)){
   for(const [field,from] of Object.entries(fields)){
    if(!texts[l]||!texts[from])continue
    out.autoText??={}
    out.autoText[l]??={}
    out.autoText[l][field]=from
   }
  }
 }
 return out
}
function openDB(){
 return new Promise((ok,no)=>{
  const req=indexedDB.open(storage,1)
  req.onupgradeneeded=()=>req.result.createObjectStore('records')
  req.onsuccess=()=>{db=req.result;ok()};req.onerror=()=>no(req.error)
 })
}
function batch(entries){
 return new Promise((ok,no)=>{
  if(!db)return no(new Error('Stockage local indisponible. Exportez en JSON.'))
  const tr=db.transaction('records','readwrite'),store=tr.objectStore('records')
  for(const [key,val] of entries)store.put(val,key)
  tr.oncomplete=ok;tr.onabort=()=>no(tr.error||new Error('Stockage plein. Exportez le JSON.'))
 })
}
function records(){
 return new Promise((ok,no)=>{
  const req=db.transaction('records').objectStore('records').getAll()
  req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error)
 })
}
function sourceCaption(){
 if(!source)return ''
 const version=source.version?' · V'+source.version:''
 return (source.id===doc.id?'Version de référence':'Copie de '+label(source))+version
}
const draft=()=>({draft:true,doc,source,baseRev,dirty})
// A review or version dialog can stay open while another tab edits the library.
// Compare inside the same read/write transaction, then append immutable revisions.
function librarySignature(items=historyData){
 return JSON.stringify(items.filter(c=>!c.draft).map(c=>JSON.stringify([c.id,c.revision,c.version,!!c.archived])).sort())
}
async function changeLibrary(expected,apply){
 if(!db)throw Error(tr('Stockage local indisponible. Exportez votre travail au format JSON.'))
 await new Promise((ok,no)=>{
  const tx=db.transaction('records','readwrite'),st=tx.objectStore('records'),request=st.getAll()
  let cause
  tx.oncomplete=ok
  tx.onabort=()=>no(cause||tx.error||Error(tr('Stockage plein. Exportez le JSON.')))
  request.onsuccess=()=>{
   try{
    if(librarySignature(request.result)!==expected)throw Error(tr('Bibliothèque modifiée dans un autre onglet. Fermez cette fenêtre et réessayez.'))
    apply(st,request.result)
   }catch(e){cause=e;tx.abort()}
  }
 })
 try{localStorage.setItem('dk-library-change',Date.now()+'-'+uid())}catch{}
}
function appendVersions(items,expected,savedDraft){
 return changeLibrary(expected,(st,rows)=>{
  const key=c=>JSON.stringify([c.id,c.version])
  const used=new Set(rows.filter(c=>!c.draft).map(key))
  for(const item of items){
   if(!item.revision||item.revision==='draft'||used.has(key(item)))throw Error(tr('Cette version est déjà enregistrée.'))
   used.add(key(item))
   st.add(item,item.revision)
  }
  if(savedDraft)st.put(savedDraft,'draft')
 })
}
function stopDraftTimer(){
 clearTimeout(debounce)
 debounce=null
}
function flushDraft(){
 stopDraftTimer()
 return batch([['draft',draft()]]).catch(e=>notice(e.message))
}
function autosave(){
 stopDraftTimer()
 debounce=setTimeout(flushDraft,270)
}
function load(work,from=null,revision=null,changed=false,persistDraft=true){
 doc=clone(work.revision?work:withoutStarterTranslations(work));source=from?clone(from):null;baseRev=revision;dirty=changed
 undo=[];redo=[];tab='card';editKey='';closePopup();draw();if(persistDraft)autosave();fields.scrollTop=0
 if(matchMedia('(max-width:780px)').matches)window.scrollTo(0,0)
}
function duplicate(c){
 const v=clone(c)
 if(BASE.includes(c))v.lang=uiLang
 v.id=uid();v.origin=c.id;v.fromRevision=c.revision||null
 for(const k of ['version','revision','parent','stamp','note','archived','draft','official'])delete v[k]
 v.series='Mes créations';if(BASE.includes(c))Object.assign(v,setInfo(c.series==='Beta'?'beta':'inner-deserts'));else v.number=''
 load(v,c,null,true);notice('Copie modifiable créée. La carte source est conservée.')
}
function latest(id){return historyData.filter(c=>c.id===id).sort((a,b)=>b.version-a.version)[0]}
function collection(){
 const result=new Map()
 for(const c of historyData)if((result.get(c.id)?.version||0)<c.version)result.set(c.id,c)
 return [...result.values()].sort((a,b)=>b.stamp-a.stamp)
}
function change(fn,key='',refresh=false){
 const prev=clone(doc);fn()
 if(JSON.stringify(prev)===JSON.stringify(doc))return
 // A saved demo can still contain all three languages in older revisions.
 if(prev.lang===doc.lang&&isExampleText(txt(prev),prev.lang)&&!isExampleText(txt(doc),doc.lang)){
  Object.assign(doc,withoutStarterTranslations(doc))
 }
 if(!key||editKey!==key||Date.now()-lastEdit>800){undo.push(prev);if(undo.length>48)undo.shift()}
 editKey=key;lastEdit=Date.now();redo=[];dirty=true
 delete doc.version;delete doc.revision;delete doc.stamp;delete doc.note;delete doc.parent
 if(!$('.work')&&!$('#findFile').value)refreshFiles()
 if(refresh)draw();else preview()
 autosave()
}
function travel(from,to){
 if(!from.length)return
 to.push(doc);doc=from.pop();dirty=!doc.revision;editKey='';draw();autosave()
}
function revs(){return historyData.filter(c=>c.id===doc.id).sort((a,b)=>b.version-a.version)}
function compareKey(c){
 const {version,revision,parent,ancestors,restoredFrom,stamp,note,archived,lang,...rest}=c
 return JSON.stringify(rest)
}
function validate(){
 if(doc.pending)return 'Choisissez un second tempérament.'
 if(!txt(doc).name.trim())return 'Donnez un nom à la carte dans la langue active.'
 if(!doc.symbols.length&&isM(doc))return 'Ajoutez au moins un symbole de puissance.'
 if(flags.overflow)return 'Raccourcissez le texte pour conserver un rendu lisible.'
 return ''
}
async function save(){
 if(!await preview())return
 const err=validate()
 if(err){setTab('card');notice(err);return}
 if($('#editionHint')?.dataset.valid==='false'){notice($('#editionHint').textContent);return}
 const proposed={...doc,number:doc.number||nextNumber(doc.setId||'atelier')}
 const issue=checkRef(proposed)||(collection().some(v=>v.id!==doc.id&&collectionKey(v)===collectionKey(proposed))?tr('Cette référence est déjà utilisée.'):'')
 if(issue){setTab('edition');notice(issue);return}
 const prior=latest(doc.id)
 if(prior&&compareKey(prior)===compareKey(doc)){notice('Cette version est déjà enregistrée.');return}
 const expected=librarySignature(),v=(prior?.version||0)+1
 popup(v===1?'Enregistrer la création':'Enregistrer la version '+v,`<div class="padded stack"><p>V${v} · ${esc(reference(proposed))} · ${doc.lang.toUpperCase()}</p><label>Nom de la carte<input id="savedName" required maxlength="120" value="${esc(label(doc))}"></label><label>Série<input id="serie" maxlength="80" value="${esc(doc.series||'Mes créations')}" list="series"></label><datalist id="series">${[...new Set(historyData.map(c=>c.series))].map(k=>opt(k,k)).join('')}</datalist><label>Note de version (facultative)<input id="note" maxlength="220" placeholder="Ex. Ajustement de la puissance"></label><p class="muted">La série classe vos cartes. La note reste privée dans cette bibliothèque.</p><button class="primary" id="commit">${icon('save')} Enregistrer la V${v}</button></div>`,'small')
 $('#commit').onclick=async()=>{
  let item={...clone(doc),series:$('#serie').value.trim()||'Mes créations',note:$('#note').value.trim(),stamp:Date.now(),version:v,revision:uid(),parent:baseRev||null}
  if(prior){
   if(baseRev&&baseRev!==prior.revision)item.restoredFrom=baseRev
   else delete item.restoredFrom
   item.parent=prior.revision
   item.ancestors=[...new Set([prior.revision,...(prior.ancestors||[]),prior.parent,baseRev].filter(Boolean))].slice(0,100)
  }
  const name=$('#savedName').value.trim()
  if(!name){$('#savedName').value='';$('#savedName').reportValidity();return}
  if(name!==item.texts[item.lang].name){
   item.texts[item.lang].name=name
   if(item.autoText?.[item.lang])delete item.autoText[item.lang].name
   item=withoutStarterTranslations(item)
  }
  item.number=proposed.number
  $('#commit').disabled=true
  try{
   stopDraftTimer()
   await appendVersions([item],expected,{draft:true,doc:item,source,baseRev:item.revision,dirty:false})
   historyData.push(item);if(!prior&&folderMode&&!folderMode.startsWith("@"))putIn(item.id,folderMode);selectedFile=item.id;doc=clone(item);baseRev=item.revision;dirty=false;closePopup();draw();notice('Version '+v+' enregistrée dans Mes créations.')
  }catch(e){
   if(dirty)autosave()
   const button=$('#commit')
   if(button){
    button.disabled=false
    const alert=button.parentElement.querySelector('[role=alert]')||document.createElement('p')
    alert.setAttribute('role','alert');alert.textContent=e.message;button.before(alert)
   }else notice(e.message)
  }
 }
}
function draw(){
 fields.classList.toggle('editing',tab==='card');refreshFiles()
 $$('#tabs button').forEach(b=>b.setAttribute('aria-pressed',b.value===tab))
 if(tab==='card')formCard();else if(tab==='image')formImage();else if(tab==='edition')formEdition();else formHistory()
 preview()
}
function setTab(k){tab=k;draw();fields.scrollTop=0}
function status(){
 $('#undo').disabled=!undo.length;$('#redo').disabled=!redo.length
 $('#compare').hidden=!source
 $('#state').innerHTML=doc.version?icon('circle-check')+' V'+doc.version+' enregistrée':dirty?'Brouillon'+(baseRev?' · V'+(historyData.find(v=>v.revision===baseRev)?.version||1):''):'Non enregistrée'
 $('#state').title=sourceCaption()
 $('#save').disabled=!!doc.revision&&!dirty
}
async function preview(){
 const n=++seq;status()
 const snap=clone(doc);updateWork()
 try{
 const result=await compose(snap,view==='compact')
 if(n!==seq)return
 flags=result.flags
 if($('#workCover'))$('#workCover').getContext('2d').drawImage(result.view,0,0,100,140)
 nativeFinish($('#canvasBtn'),elCard,snap)
 elCard.height=result.view.height;elCard.getContext('2d').drawImage(result.view,0,0)
 elCard.setAttribute('aria-label',label(doc)+' — '+typeName(doc))
 const background=await DKArt.fetch(artSrc(snap))
 if(n!==seq)return
 $('.backdrop').style.backgroundImage='url("'+background+'")'
 $('#studio').classList.toggle('compact',view==='compact')
 const warn=$('#warning')
 if(warn)warn.textContent=doc.pending?'Choisissez un second tempérament.':!doc.symbols&&isM(doc)?'Puissance à compléter.':flags.overflow?'Texte trop long pour le cadre.':flags.small?'Texte dense, vérifiez le zoom.':flags.title?'Titre très réduit.':flags.unknown?'Certains caractères utilisent une police de secours.':''
 return true
 }catch(e){if(n===seq){console.error(e);notice('Rendu indisponible. Vérifiez le visuel.')}return false}
}
const icoColor=k=>`<img class="symbol" src="${isM(doc)?ASSETS['s'+k]:costSrc(k)}" alt="">`
const steps=(tag,n,title)=>`<div class="step"><button data-step="${tag}" value="-1" aria-label="Réduire ${title}">${icon('minus')}</button><input type="number" aria-label="${title}" value="${n}" data-num="${tag}"><button data-step="${tag}" value="1" aria-label="Augmenter ${title}">${icon('plus')}</button></div>`
function formCard(){
 const c=doc,m=isM(c),t=txt(c),two=c.colors.length===2||!!c.pending
 fields.innerHTML=`<div class="titleRow"><label>Nom de la carte<input id="title" maxlength="120" placeholder="Nom de votre création" value="${esc(t.name)}"></label><label>Texte<select id="lang" title="Langue de la carte">${langs.map(l=>opt(l,l.toUpperCase(),l===c.lang)).join('')}</select></label><label>Rareté<select id="rarity">${Object.entries(rarities).map(([v,n])=>opt(v,n,v===(doc.rarity||"common"))).join("")}</select></label></div>
 <div class="typeRow"><label>Type<select id="type">${types.map(v=>opt(v,names[v][0],v===c.type)).join('')}</select></label>
 ${m?`<div class="subSlot"><label>Sous-type<input id="sub" maxlength="120" role="combobox" autocomplete="off" aria-controls="subOptions" aria-autocomplete="list" aria-expanded="false" placeholder="Ex. de Patience" value="${esc(t.sub)}"></label><div id="subOptions" hidden translate="no" role="listbox"></div></div>`:'<label>Points'+steps('pts',c.points,'les points')+'</label>'}</div>
 <div class="printRow">${quickEdition(c)}</div>
 <div><div class="line"><b>Tempéraments</b><div class="grow"></div>${two&&!c.pending?btn('flip','Inverser','arrow-left-right','link'):''}<button id="dual" role="switch" aria-checked="${two}"><span></span>Bicolore</button></div>
 <div class="palette">${codes.map(k=>`<button data-color="${k}" title="${COL[k].name}" aria-pressed="${c.colors.includes(k)}">${icoColor(k)}<span>${COL[k].name}</span>${two&&c.colors.includes(k)?'<em>'+(c.pending?2-c.pending.index:1+c.colors.indexOf(k))+'</em>':''}</button>`).join('')}</div></div>
 <div class="numbers"><div><div class="line"><b>${m?'Puissance':'Coût'}</b><span class="muted" id="sum">${two?'Total · '+c.symbols.length:''}</span></div><div class="counts">${c.colors.map(k=>`<div>${icoColor(k)}${steps(k,[...c.symbols].filter(s=>s===k).length,COL[k].name)}</div>`).join('')}</div></div>${m?`<div><div class="line"><b>Points</b></div>${steps('pts',c.points,'les points')}</div>`:''}</div>
 <div class="effectWrap"><div class="line"><label for="effect">Texte de la carte</label><div class="grow"></div><span id="chars">${t.effect.length} car.</span></div>
 <div id="effect" role="textbox" aria-label="Texte de la carte" aria-multiline="true" translate="no" contenteditable="true" spellcheck="true" lang="${c.lang}" data-empty="Écrivez les effets de la carte…"></div>
 <div class="afterText"><span id="warning" role="status"></span></div><div id="symbolsPanel"></div></div><div class="keywords"><div class="line"><b>Mots-clés</b><div class="grow"></div><input id="kw" type="search" aria-label="Rechercher un mot-clé" placeholder="Rechercher…"></div><div class="chips" id="kwList"></div></div>
 ${source?`<div class="source">${icon(source.id===doc.id?'history':'copy')}${esc(sourceCaption())}</div>`:''}`
 for(const [id,k] of [['title','name'],['sub','sub']]){
  const el=$('#'+id);if(!el)continue
  el.oninput=()=>{change(()=>{doc.texts[doc.lang][k]=el.value;if(doc.autoText?.[doc.lang])delete doc.autoText[doc.lang][k]},id);if(k==='effect')$('#chars').textContent=el.value.length+' car.'}
 }
 bindQuickEdition()
 if(m)bindSubtypes(c)
 $('#rarity').onchange=e=>change(()=>doc.rarity=e.target.value)
 if(c.type===types[1]){
  const area=$('[data-num=pts]').closest('label')
  area.classList.add('grey');area.querySelectorAll('button,input').forEach(el=>el.disabled=true)
 }
 $('#lang').onchange=e=>change(()=>switchCardLanguage(e.target.value),'',true)
 $('#type').onchange=e=>change(()=>{
  const was=isM(doc);doc.type=e.target.value
  if(doc.type===types[1]||was&&!isM(doc))doc.points=0
  if(!was&&isM(doc)){doc.points=5;if(!doc.symbols)doc.symbols=doc.colors[0]}
 },'',true)
 $('#dual').onclick=()=>change(()=>{
  if(two){
   doc.colors=[doc.colors[0]]
   doc.symbols=doc.colors[0].repeat(doc.symbols.length+(doc.pending?.count||0))
   delete doc.pending
  }else{
   doc.pending={index:1,count:doc.symbols.length<16?1:0}
  }
 },'',true)
 $$('[data-color]').forEach(b=>b.onclick=()=>{
  const k=b.dataset.color,i=doc.colors.indexOf(k)
  if(i>=0&&doc.colors.length===1)return
  change(()=>{
   if(!two){doc.colors=[k];doc.symbols=k.repeat(doc.symbols.length);return}
   if(doc.pending){
    const {index,count}=doc.pending
    doc.colors.splice(index,0,k)
    doc.symbols=index?doc.symbols+k.repeat(count):k.repeat(count)+doc.symbols
    delete doc.pending
   }else if(i>=0){
    doc.pending={index:i,count:doc.symbols.split(k).length-1}
    doc.colors.splice(i,1);doc.symbols=doc.symbols.replaceAll(k,'')
   }else{
    doc.symbols=doc.symbols.replaceAll(doc.colors[1],k);doc.colors[1]=k
   }
  },'',true)
 })
 const f=$('[data-act=flip]');if(f)f.onclick=()=>change(()=>{doc.colors.reverse();doc.symbols=[...doc.symbols].reverse().join('')},'',true)
 function num(k,value){
  let n=Math.round(+value||0)
  change(()=>{
   if(k==='pts'){doc.points=clamp(n,-999,999);return}
   const parts=doc.colors.map(s=>doc.symbols.split(s).length-1),idx=doc.colors.indexOf(k)
   n=clamp(n,0,16-(parts[1-idx]||doc.pending?.count||0));parts[idx]=n
   doc.symbols=doc.colors.map((s,i)=>s.repeat(parts[i])).join('')
  })
  $('[data-num="'+k+'"]').value=k==='pts'?doc.points:doc.symbols.split(k).length-1
  if(two)$('#sum').textContent='Total · '+doc.symbols.length
 }
 $$('[data-step]').forEach(b=>b.onclick=()=>{const k=b.dataset.step;num(k,+$('[data-num="'+k+'"]').value+Number(b.value)*(k==='pts'?5:1))})
 $$('[data-num]').forEach(b=>b.onchange=()=>num(b.dataset.num,b.value))
 bindEffects(c)
 terms()
}
function terms(){
 const ta=$('#effect'),q=$('#kw'),l=langs.indexOf(doc.lang)+1
 function add(word){if(word.trim())ta.insertToken(word.trim(),true)}
 function update(){
  const top=['support','persist','immunity','protection','adamant','float','suspend','exhaust','chain','conceal','destroy','exile','tribute','sacrifice']
  const rank=t=>top.includes(t[0])?top.indexOf(t[0]):50
  const words=[...new Set([...TERMS].sort((a,b)=>rank(a)-rank(b)).map(t=>t[l]).filter(t=>normalize(t).includes(normalize(q.value))))]
  $('#kwList').innerHTML=words.map(t=>`<button>${esc(t[0].toUpperCase()+t.slice(1))}</button>`).join('')||(q.value.trim()?'<button>+ '+esc(q.value.trim())+'</button>':'')
  $$('#kwList button').forEach(b=>b.onclick=()=>add(words.length?b.textContent:q.value))
 }
 q.oninput=update;q.onkeydown=e=>{if(e.key==='Enter')add(q.value)}
 update()
}
