'use strict'
// A local face is a presentation choice. Ownership, legality, links and deck
// exports still use the original catalog ID.
const DKFaces=(()=>{
 const root='assets/locales/'
 const native=(c,l)=>c.translations?.[l]?.image||c.i18n?.[l]?.image||(l==='en'?c.image:null)
 function localized(c,l){
  if(c.creation)return ''
  const original=native(c,l)
  if(original&&!original.includes('Missing_Card'))return ''
  const file=globalThis.DK_LOCAL_FACES?.[l]?.[c.id]
  return typeof file==='string'?root+'full/'+file:''
 }
 function image(c,l){
  return localized(c,l)||native(c,l)||c.image||'assets/booster-card-back.webp'
 }
 const thumb=src=>src.replace(root+'full/',root+'thumb/')
 const originals=new Map()
 for(const c of [...(globalThis.DECKOMANTIK_CARDS||[]),...(globalThis.DECKOMANTIK_INNER_DESERTS_CARDS||[])]){
  for(const l of ['fr','it','en']){
   const face=localized(c,l)
   if(face)originals.set(face,c.image)
  }
 }
 // If a file is missing from an unpacked copy, retry the large face first,
 // then the original. Never retry a broken original in a loop.
 document.addEventListener('error',e=>{
  const img=e.target
  if(!(img instanceof HTMLImageElement))return
  const path=img.currentSrc||img.src,at=path.lastIndexOf(root)
  if(at<0)return
  const file=path.slice(at).split(/[?#]/)[0],full=file.replace('/thumb/','/full/')
  const fallback=file===full?originals.get(full):full
  if(!fallback)return
  img.removeAttribute('srcset')
  img.src=fallback
  if(file===full)img.closest('.dialog-inner')?.querySelector('.dk-face-switch')?.remove()
 },true)
 function bind(dialog,c,l){
  const face=localized(c,l)
  if(!face||!c.image)return
  const img=dialog.querySelector('.large-card img'),details=dialog.querySelector('.details')
  if(!img||!details)return
  const ui={
   fr:['Rendu français','Voir l’original','Original anglais','Voir en français'],
   it:['Resa italiana','Mostra originale','Originale inglese','Mostra in italiano'],
   en:['English rendering','View original','Original','View translation']
  }[l]
  const line=document.createElement('div'),label=document.createElement('span'),button=document.createElement('button')
  line.className='dk-face-switch'
  button.type='button'
  function show(original){
   label.textContent=ui[original?2:0]
   button.textContent=ui[original?3:1]
   img.alt=original?c.name:(c.translations?.[l]?.name||c.name)
   button.onclick=()=>{img.src=original?face:c.image;show(!original)}
  }
  show(false)
  line.append(label,button)
  details.querySelector('.credit')?.before(line)
 }
 return {image,thumb,bind,localized}
})()
