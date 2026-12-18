'use strict'
function setupSpreadsheet(sheets,filename){
 const plans=sheets.map(sheetPlan).filter(p=>p.rows.length)
 if(!plans.length)throw Error(tr('Le classeur est vide.'))
 // A second tab may be another version of the same list. Never merge by default.
 const selected=plans.find(p=>p.enabled&&('language'in p.mapping||usesLangColumns(p.mapping)))||plans.find(p=>p.enabled)||plans.find(p=>!p.rows.hidden)||plans[0]
 for(const p of plans)p.enabled=p===selected
 let active=selected,manualSet=false,manualMode=false
 const defaultName=filename.replace(/\.[^.]+$/,'').replace(/ - bilingue$/i,'').slice(0,80)
 const title='Paramètres du classeur'
 popup(title,`<div class="book">
 <div class="bookSource">
 <h2 translate="no">${icon('file-spreadsheet')}${esc(filename)}</h2>
 <div id="bookSheets"></div>${plans.length>1?'<p class="muted bookHelp">Cliquez sur un nom pour ouvrir une seule feuille. Cochez plusieurs feuilles pour les réunir par ID.</p>':''}
 <div class="bookOptions"><label>Ligne des titres<select id="heading"></select></label>
 <label>Langue par défaut<select id="mono">${opt('auto','Détection automatique')+langs.map(l=>opt(l,l.toUpperCase())).join('')}</select></label></div>
 <div id="mapping"></div>
 </div>
 <div class="bookTarget stack"><h2>Destination</h2>
 <label>Série cible<input id="seriesName" maxlength="80" list="knownSeries" value="${esc(defaultName)}"></label><datalist id="knownSeries">${[...new Set(historyData.map(c=>c.series))].map(s=>opt(s,s)).join('')}</datalist>
 ${editionFields(printedSets[0],true)}
 <label>Numérotation<select id="numberMode">${opt('file','Numéros du fichier')+opt('catalog','Numéros du catalogue DK')+opt('sequence','À partir d’un numéro')}</select></label>
 <div id="numHint" role="status"></div>
 <div id="exampleWarning" hidden>
  <p id="exampleHint" role="status"></p>
  <label class="listLabel"><input type="checkbox" id="keepExamples">Conserver les traductions d’exemple</label>
 </div>
 </div></div>
 <div class="bookBar"><div><strong id="bookCount" role="status"></strong><p id="parseError" role="alert"></p></div>${btn('readSheet','Prévisualiser','arrow-right','primary')}</div>`,'wide bookDialog')
 const assign=bindEdition(printedSets[0],true),mode=$('#numberMode'),set=$('#chooseSet'),preview=$('[data-act=readSheet]')
 const fields=Object.entries(sheetLabels)
 const extras=['name','effect','sub'].flatMap(k=>langs.map(l=>[k+':'+l,tr(sheetLabels[k])+' · '+l.toUpperCase()]))
 const options=[...fields,...extras]
 const selectedPlans=()=>plans.filter(p=>p.enabled)
 const keepExamples=$('#keepExamples')
 keepExamples.onchange=refresh
 const read=()=>parseSheets(sheets,$('#seriesName').value.trim()||defaultName,'auto',{plans,sequence:mode.value==='sequence',keepExamples:keepExamples.checked})
 const line=(r,i)=>r.line||i+1
 function showSheets(){
  $('#bookSheets').innerHTML=plans.map(p=>`<div class="bookTab ${p===active?'current':''}">${plans.length>1?`<input type="checkbox" aria-label="${esc(tr('Importer')+' '+p.title)}" data-include="${p.index}" ${p.enabled?'checked':''}>`:''}<button type="button" translate="no" data-tab="${p.index}" aria-pressed="${p===active}">${esc(p.title)}${p.rows.hidden?' · '+tr('Masquée'):''}</button></div>`).join('')
  for(const p of plans){
   const b=$('[data-tab="'+p.index+'"]'),box=$('[data-include="'+p.index+'"]')
   b.onclick=()=>{active=p;for(const other of plans)other.enabled=other===p;showSheets();showMap();refresh()}
   if(box)box.onchange=()=>{p.enabled=box.checked;if(p.enabled)active=p;showSheets();showMap();refresh()}
  }
 }
 function showMap(){
  const {rows,header,mapping:m}=active
  $('#mono').value=active.lang
  $('#heading').innerHTML=rows.slice(0,100).map((r,i)=>opt(i,line(r,i)+' · '+r.filter(Boolean).join(' / ').slice(0,52),header===i)).join('')
  const samples=new Map()
  for(let i=header;i<rows.length;i++)rows[i].forEach((v,col)=>{
   if(!samples.has(col)&&v)samples.set(col,'')
   if(i>header&&v&&!samples.get(col))samples.set(col,v)
  })
  const cols=[...samples.keys()].sort((a,b)=>a-b)
  $('#mapping').innerHTML=`<div class="mapHead"><b>Colonnes</b>${btn('resetMap','Redétecter','rotate-ccw','link')}</div>
  <div class="mapList">${cols.map(i=>{
   const name=sheetCell(rows[header],i)||'—',value=samples.get(i)
   const target=Object.keys(m).find(k=>m[k]===i)||''
   return `<label class="bookColumn"><span>${columnLetter(i)}</span><span translate="no" title="${esc(name)}"><b>${esc(name)}</b><small title="${esc(value.slice(0,450))}">${esc(value.slice(0,120))||'—'}</small></span><select data-col="${i}" aria-label="${esc(columnLetter(i)+' · '+name)}">${opt('','Ignorer',!target)+options.map(([k,label])=>opt(k,label,k===target)).join('')}</select></label>`
  }).join('')}</div><p id="mappingHint" class="muted"></p>`
  for(const select of $$('[data-col]'))select.onchange=()=>{
   const i=+select.dataset.col,prev=Object.keys(m).find(k=>m[k]===i)
   if(prev)delete m[prev]
   if(select.value){
    const was=m[select.value]
    if(was!==undefined)$('[data-col="'+was+'"]').value=''
    m[select.value]=i
   }
   refresh()
  }
  $('[data-act=resetMap]').onclick=()=>reset(header)
  mapHint()
 }
 function mapHint(){
  const p=active,dupes=p.duplicates.filter(k=>!(k in p.mapping))
  const names=keys=>keys.map(k=>tr(options.find(([id])=>id===k)?.[1]||k)).join(', ')
  const missing=missingColumns(p,mode.value!=='sequence')
  if(namesOnly(p.mapping)){
   $('#mappingHint').textContent=tr('Noms uniquement. Les autres champs sont repris du catalogue ou de la création existante.')
   return
  }
  $('#mappingHint').textContent=[missing.includes('id')&&!('language'in p.mapping)?tr('Sans ID, choisissez « À partir d’un numéro ».'):'',dupes.length?tr('Colonnes ambiguës')+' · '+names(dupes):'',missing.length?tr('À associer')+' · '+names(missing):'',!('effect'in p.mapping)&&!langs.some(l=>'effect:'+l in p.mapping)?tr('Texte non associé. Vérifiez les colonnes.'):'' ].filter(Boolean).join(' / ')
 }
 function reset(header){
  Object.assign(active,{header},mapColumns(active.rows,header))
  showMap();refresh()
 }
 $('#heading').onchange=e=>reset(+e.target.value)
 $('#mono').onchange=e=>{active.lang=e.target.value;refresh()}
 function refresh(){
  const output=read()
  const {meta}=output
  const examples=[...new Set(meta.flatMap(info=>info.examples||[]))]
  $('#exampleWarning').hidden=!examples.length
  $('#exampleHint').textContent=examples.length?tr('Textes de la carte d’exemple détectés')+' · '+examples.join(', ').toUpperCase()+'. '+tr(keepExamples.checked?'Ces textes seront importés.':'Ces textes seront ignorés.'):''
  const inferred=meta.length>=2&&meta.every(v=>v.match&&v.match.setId===meta[0].match.setId)?meta[0].match.setId:null
  if(!manualSet&&set.value!==(inferred||'atelier')){set.value=inferred||'atelier';set.onchange()}
  const candidates=meta.filter(v=>v.match&&v.match.setId===set.value)
  const reliable=candidates.length&&candidates.length===meta.length&&new Set(candidates.map(v=>v.match.number)).size===meta.length
  const changes=candidates.filter(v=>v.original&&collectionKey({number:v.original})!==collectionKey({number:v.match.number}))
  if(!manualMode)mode.value=reliable&&changes.length?'catalog':'file'
  mode.querySelector('[value=catalog]').disabled=!reliable
  $('#keepNumbers').checked=mode.value!=='sequence';$('#keepNumbers').onchange()
  const blocked=selectedPlans().find(p=>missingColumns(p,mode.value!=='sequence').length)
  const problem=!selectedPlans().length?tr('Sélectionnez une feuille.'):blocked?blocked.title+' · '+tr('À associer')+' · '+missingColumns(blocked,mode.value!=='sequence').map(k=>tr(sheetLabels[k])).join(', '):mode.value==='catalog'&&!reliable?tr('Choisissez les numéros du fichier ou une nouvelle séquence.'):!output.results.length&&!output.errors.length?tr('Aucune carte détectée.'):''
  $('#parseError').textContent=problem
  preview.disabled=!!problem
  const pending=output.results.filter((v,i)=>!v.symbols&&isM(v)||meta[i].checkCost).length
  $('#bookCount').textContent=output.results.length+' '+tr(output.results.length===1?'carte détectée':'cartes détectées')+' · '+output.errors.length+' '+tr(output.errors.length===1?'erreur':'erreurs')+(pending?' · '+pending+' '+tr('à vérifier'):'')
  const example=mode.value==='sequence'?null:changes[0]
  $('#numHint').textContent=example?tr('Les numéros du fichier diffèrent du catalogue DK.')+' '+changes.length+' / '+candidates.length+' · ID '+example.original+' → '+reference(example.match):mode.value==='sequence'?tr('Les cartes seront numérotées dans l’ordre du classeur.'):mode.value==='catalog'?tr('Correspondance par nom et type de carte.'):tr('Les traductions sont regroupées par ID.')
  mapHint()
 }
 set.addEventListener('change',()=>{manualSet=true;if(mode.value==='catalog')manualMode=false;refresh()})
 mode.onchange=()=>{manualMode=true;refresh()}
 preview.onclick=()=>{
  try{
   const {results,errors,meta}=read()
   if(mode.value==='sequence'&&(!Number.isSafeInteger(Number($('#collectorNo').value))||Number($('#collectorNo').value)>999999999))throw Error(tr('Numéro de carte invalide.'))
   const cards=assign(results).map((v,i)=>{
    const info=meta[i]
    if(mode.value==='catalog')v.number=info.match.number
    return {...v,sheetInfo:info}
   })
   const old=[...body.childNodes],scroll=body.scrollTop,inner=$('.mapList').scrollTop
   review(cards,errors,true,[],()=>{
    popup(title,'','wide bookDialog');body.replaceChildren(...old)
    body.scrollTop=scroll;$('.mapList').scrollTop=inner
   })
  }catch(e){errorBox(e)}
 }
 showSheets();showMap();refresh()
}
