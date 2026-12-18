'use strict'
function quickEdition(c){
 const sets=new Map(printedSets.map(s=>[s.setId,s]))
 for(const row of collection())if(row.setId&&!sets.has(row.setId))sets.set(row.setId,cleanSet(row))
 const current=cleanSet(c)
 sets.set(current.setId,current)
 const labels={atelier:'Atelier',beta:'Beta','inner-deserts':'Inner Deserts'}
 return `<label>Extension<select id="quickSet">${[...sets.values()].map(s=>opt(s.setId,(labels[s.setId]||s.setId)+' · '+s.setCode,s.setId===current.setId)).join('')}${opt('+','Nouvelle extension…')}</select></label>
 <label>Numéro de carte<input id="quickNo" maxlength="30" autocomplete="off" placeholder="${nextNumber(current.setId)}" value="${esc(c.number)}"></label>`
}
function bindQuickEdition(){
 const select=$('#quickSet'),no=$('#quickNo')
 const check=()=>{
  const conflict=doc.number&&collection().some(v=>v.id!==doc.id&&collectionKey(v)===collectionKey(doc))
  const error=checkRef(doc)||(conflict?tr('Cette référence est déjà utilisée.'):'')
  no.setAttribute('aria-invalid',String(!!error));no.title=error||reference(doc)
  no.setCustomValidity(error)
 }
 select.onchange=()=>{
  if(select.value==='+'){
   setTab('edition')
   $('#chooseSet').value='+';$('#chooseSet').onchange()
   return
  }
  change(()=>Object.assign(doc,setInfo(select.value)),'quickSet')
  no.placeholder=nextNumber(doc.setId);check()
 }
 no.oninput=()=>{change(()=>doc.number=no.value.trim(),'quickNo');check()}
 no.refreshValidity=check
 no.onblur=()=>{if(no.validationMessage)notice(no.validationMessage)}
 check()
}
function bindSubtypes(c){
 const input=$('#sub'),list=$('#subOptions')
 const terms=BASE.concat(collection()).map(a=>txt(a,c.lang).sub?.trim().replaceAll("'",'’')).filter(Boolean)
 const values=[...new Map(terms.map(v=>[normalize(v),v])).values()].sort((a,b)=>a.localeCompare(b,c.lang))
 const starts=x=>normalize(x).replace(/^(?:de |d'|of |del |della |dell')/,'')
 let cursor=-1
 function close(){
  list.hidden=true;input.setAttribute('aria-expanded','false')
  input.removeAttribute('aria-activedescendant');cursor=-1
 }
 function show(filter){
  const q=normalize(filter.trim())
  const matches=values.filter(x=>normalize(x).includes(q))
  if(q)matches.sort((a,b)=>Number(starts(b).startsWith(q))-Number(starts(a).startsWith(q)))
  if(!matches.length){close();return}
  list.innerHTML=matches.map((v,i)=>`<div id="sub-${i}" role="option" aria-selected="false">${esc(v)}</div>`).join('')
  cursor=-1;list.hidden=false;list.scrollTop=0;input.setAttribute('aria-expanded','true')
  input.removeAttribute('aria-activedescendant')
 }
 function pick(option){
  input.value=option.textContent;input.oninput();close()
 }
 input.onfocus=()=>{show('');input.select()}
 input.onclick=()=>{if(list.hidden)show('')}
 input.addEventListener('input',()=>show(input.value))
 input.onblur=close
 list.onmousedown=e=>e.preventDefault()
 list.onclick=e=>{if(e.target.role==='option')pick(e.target)}
 input.onkeydown=e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return}
  if(e.key==='Enter'&&!list.hidden){e.preventDefault();if(cursor>=0)pick(list.children[cursor]);else close();return}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return
  e.preventDefault();if(list.hidden)show(input.value)
  if(list.hidden)return
  const n=list.children.length
  if(cursor>=0)list.children[cursor].setAttribute('aria-selected','false')
  cursor=cursor<0?(e.key==='ArrowDown'?0:n-1):(cursor+(e.key==='ArrowDown'?1:-1)+n)%n
  const current=list.children[cursor]
  current.setAttribute('aria-selected','true');input.setAttribute('aria-activedescendant',current.id)
  current.scrollIntoView({block:'nearest'})
 }
}
