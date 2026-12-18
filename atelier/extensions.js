'use strict'
// A collector reference belongs to a printed set. It never replaces a revision UUID.
const printedSets=[
 {setId:'atelier',setCode:'AT',setTotal:0},
 {setId:'beta',setCode:'BETA',setTotal:300},
 {setId:'inner-deserts',setCode:'ID',setTotal:150}
]
function cleanSet(data){
 const id=String(data.setId||'atelier').trim().toLowerCase()
 if(!/^[a-z0-9][a-z0-9_-]{0,39}$/.test(id))throw Error(tr('ID d’extension invalide.'))
 const standard=printedSets.find(s=>s.setId===id)
 if(standard)return {...standard}
 const code=String(data.setCode||id.slice(0,8)).trim().toUpperCase()
 if(!/^[A-Z0-9][A-Z0-9_-]{0,9}$/.test(code)||printedSets.some(e=>e.setCode===code))throw Error(tr('Code court invalide ou réservé.'))
 const size=Number(data.setTotal||0)
 if(!Number.isInteger(size)||size<0||size>999999)throw Error(tr('Taille de série invalide.'))
 return {setId:id,setCode:code,setTotal:size}
}
function setInfo(id){
 return cleanSet(printedSets.find(x=>x.setId===id)||collection().find(c=>c.setId===id)||{setId:id})
}
function reference(c){
 const tag=c.setCode||'AT',n=c.number
 return tag+'-'+(n?String(n).padStart(3,'0'):'…')
}
function collectionKey(c){
 const n=String(c.number||'').trim().toLowerCase().replace(/^0+(?=\d)/,'')
 return (c.setId||'atelier')+'\n'+n
}
function nextNumber(setId){
 const used=new Set(collection().filter(v=>(v.setId||'atelier')===setId).map(v=>Number(v.number)))
 let i=1
 while(used.has(i))i++
 return String(i)
}
function checkRef(c){
 if(!c.number)return ''
 if(!/^[\p{L}\d][\p{L}\d._-]{0,29}$/u.test(c.number))return tr('Numéro de carte invalide.')
 if(c.setTotal&&Number(c.number)>c.setTotal)return tr('Numéro supérieur à la taille de l’extension.')
 return ''
}
function editionFields(value,batch=false){
 const set=cleanSet(value)
 const all=new Map(printedSets.map(x=>[x.setId,x]))
 for(const c of collection())if(c.setId&&!all.has(c.setId))all.set(c.setId,cleanSet(c))
 if(!all.has(set.setId))all.set(set.setId,set)
 function show(s){return new Map([['atelier','Atelier'],['beta','Beta'],['inner-deserts','Inner Deserts']]).get(s.setId)||s.setId}
 return `<section class="editionPane"><label>Extension<select id="chooseSet">${[...all.values()].map(s=>opt(s.setId,show(s)+' · '+s.setCode,s.setId===set.setId)).join('')}${opt('+','Nouvelle extension…')}</select></label>
 <div class="editionGrid"><label>ID d’extension<input id="extensionId" maxlength="40" placeholder="ex. eclipse" autocomplete="off"></label>
 <label>Code court<input id="setCode" maxlength="10" placeholder="ECL" autocomplete="off"></label>
 <label>Total de cartes<input id="setTotal" type="number" min="0" max="999999" placeholder="—"></label></div>
 ${batch?`<label class="keepNumbers"><input type="checkbox" id="keepNumbers" checked>Conserver les numéros du fichier</label>`:''}
 <label id="numberField"><span>${batch?'Premier numéro':'Numéro de carte'}</span><input id="collectorNo" maxlength="30" inputmode="text" placeholder="${esc(nextNumber(set.setId))}" value="${esc(batch?'1':value.number||'')}"></label>
 <p class="muted" id="editionHint" role="status"></p></section>`
}
function bindEdition(value,batch=false){
 const select=$('#chooseSet'),id=$('#extensionId'),code=$('#setCode'),size=$('#setTotal'),no=$('#collectorNo'),keep=$('#keepNumbers'),hint=$('#editionHint')
 const initial=cleanSet(value)
 const get=()=>{
  if(!id.value.trim())throw Error(tr('Renseignez l’ID d’extension.'))
  const s=cleanSet({setId:id.value.trim(),setCode:code.value.trim(),setTotal:size.value})
  const conflict=collection().find(c=>c.setCode===s.setCode&&c.setId!==s.setId)
  if(conflict)throw Error(tr('Code court déjà utilisé.'))
  return s
 }
 function update(){
  if(keep)$('#numberField').hidden=keep.checked
  try{
   const set=get(),num=no.value.trim()
   no.placeholder=nextNumber(set.setId)
   const next={...set,number:num||no.placeholder}
   const error=keep?.checked?'':checkRef(next)
   if(batch&&!keep.checked&&!/^\d+$/.test(num))throw Error(tr('Numéro de carte invalide.'))
   if(error)throw Error(error)
   hint.textContent=keep?.checked?set.setCode+' · '+tr('Numéros repris de la colonne ID'):reference(next)+(set.setTotal?' · '+next.number+'/'+set.setTotal:'')
   hint.classList.remove('invalid')
   if(!batch){
    change(()=>Object.assign(doc,set,{number:num}),'edition')
    if(collection().some(c=>c.id!==doc.id&&collectionKey(c)===collectionKey(next)))throw Error(tr('Cette référence est déjà utilisée.'))
   }
   hint.dataset.valid='true'
  }catch(e){hint.dataset.valid='false';hint.textContent=e.message;hint.classList.add('invalid')}
 }
 function choose(reset){
  const fresh=select.value==='+'
  const set=fresh?{}:select.value===initial.setId?initial:setInfo(select.value)
  id.value=set.setId||'';code.value=set.setCode||'';size.value=set.setTotal||''
  for(const el of [id,code,size])el.readOnly=!fresh
  if(reset&&!batch)no.value=''
  if(fresh)id.focus()
  update()
 }
 select.onchange=()=>choose(true)
 id.oninput=()=>{code.value=id.value.trim().slice(0,8).toUpperCase();update()}
 no.oninput=code.oninput=size.oninput=update
 if(keep)keep.onchange=update
 choose(false)
 return list=>{
  const data=get()
  if(hint.dataset.valid==='false')throw Error(hint.textContent)
  const start=Number(no.value)
  return list.map((c,i)=>({...c,...data,number:keep.checked&&c.number?String(c.number):String(start+i)}))
 }
}
function formEdition(){
 fields.innerHTML=`<h2>Extension</h2>${editionFields(doc)}<p class="muted">Laissez le numéro vide pour utiliser le premier numéro libre. La référence apparaît en bas à gauche de la carte.</p>`
 bindEdition(doc)
}
function importSet(list,errors){
 const set=list[0]||printedSets[0]
 popup(tr('Extension et numéros'),`<div class="padded stack">${editionFields(set,true)}${btn('applySet','Prévisualiser','arrow-right','primary')}<p id="parseError"></p></div>`,'small')
 const assign=bindEdition(set,true)
 $('[data-act=applySet]').onclick=()=>{
  try{
   const prepared=assign(list).map((v,i)=>{
    const old=list[i]
    if(old.setId===v.setId&&old.number===v.number)return v
    return {...v,origin:v.id,id:uid(),revision:uid(),version:1,parent:null}
   })
   review(prepared,errors,false)
  }catch(e){errorBox(e)}
 }
}
