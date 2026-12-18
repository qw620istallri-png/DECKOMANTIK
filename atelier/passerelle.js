'use strict'
// A language change creates a translation only where no hand-written value exists.
function switchCardLanguage(to){
 const from=doc.lang,source=txt(doc,from)
 if(from===to)return
 // Browsing the demo in another language should not create a translation.
 if(Object.keys(doc.texts).length===1&&isExampleText(source,from)){
  doc.texts={[to]:clone(exampleTexts[to])}
  doc.lang=to
  delete doc.autoText
  return
 }
 const target=doc.texts[to]??={}
 const auto=doc.autoText??={}
 const pending=auto[to]??={}
 const original=BASE.find(c=>c.id===doc.origin)||BASE.find(c=>txt(c,from).name===source.name)||(doc.art===BASE[78].id?{texts:exampleTexts}:null)
 const a=langs.indexOf(from)+1,b=langs.indexOf(to)+1
 const terms=new Map(TERMS.map(t=>[t[a].toLocaleLowerCase(),t[b]]))
 const escapePattern=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
 const pattern=new RegExp('(?<![\\p{L}\\p{N}])('+[...terms.keys()].sort((x,y)=>y.length-x.length).map(escapePattern).join('|')+')(?![\\p{L}\\p{N}])','giu')
 const convert=s=>s.replace(pattern,part=>{
  const word=terms.get(part.toLocaleLowerCase())
  if(!word)return part
  return part[0]===part[0].toUpperCase()?word[0].toUpperCase()+word.slice(1):word
 })
 for(const key of ['name','sub','effect']){
  let text=source[key]||''
  const derived=pending[key]===from||pending[key]&&pending[key]===auto[from]?.[key]
  const inherited=original&&target[key]===txt(original,to)[key]&&text!==txt(original,from)[key]
  if(target[key]&&!derived&&!inherited)continue
  if(!text){target[key]??='';continue}
  if(original&&txt(original,from)[key]===text&&txt(original,to)[key])text=txt(original,to)[key]
  else if(key==='sub')text=BASE.find(c=>normalize(txt(c,from).sub)===normalize(text)&&txt(c,to).sub)?.texts[to].sub||text
  else if(key==='effect')text=convert(text)
  target[key]=text
  pending[key]=auto[from]?.[key]||from
 }
 doc.lang=to
}
function nativeFinish(box,face,c){
 const key=Object.hasOwn(rarities,c.rarity)?c.rarity:'common',base=key.replace(/-glitter$/,'')
 const colors={G:'#79a77f',B:'#64a9d5',P:'#8b67a5',Y:'#d8ba45',R:'#d85c51',H:'#777a7c',T:'#dd9ea9'}
 const zen=colors[c.colors[0]]
 box.style.setProperty('--zen-a',zen);box.style.setProperty('--zen-b',colors[c.colors[1]]||zen)
 let hash=0
 for(const char of 'dkc_'+(c.revision||c.id))hash=(hash*31+char.charCodeAt(0))|0
 box.style.setProperty('--cosmos-x',Math.abs(hash%1000)/10+'%')
 box.style.setProperty('--cosmos-y',Math.abs((hash>>8)%1000)/10+'%')
 if(box.dataset.finish===key&&box.contains(face))return
 box.dataset.finish=key
 for(const cls of [...box.classList])if(cls.startsWith('rarity-'))box.classList.remove(cls)
 box.classList.add('rarity-'+base)
 if(key!==base)box.classList.add('rarity-glitter-fx')
 box.replaceChildren()
 const layer=(node,cls,tag='i')=>{const el=document.createElement(tag);el.className=cls;el.setAttribute('aria-hidden','true');node.append(el);return el}
 const surface=base==='desert'?layer(box,'rarity-desert-surface','span'):box
 surface.append(face)
 if(key.endsWith('-glitter'))layer(surface,'rarity-glitter-layer')
 if(base==='zen'){layer(surface,'rarity-zen-holo');layer(surface,'rarity-zen-secret')}
 if(base==='desert')for(const x of ['grain','diagonal','storm'])layer(surface,'desert-'+x+'-layer')
 function shine(x,y){
  const values={'spot-x':x+'%','spot-y':y+'%','pointer-from-left':x/100,'pointer-from-top':y/100,'pointer-from-center':Math.min(1,Math.hypot((x-50)/50,(y-50)/50)),'tilt-x':(50-y)*.15+'deg','tilt-y':(x-50)*.15+'deg','stack-shift-x':(x-50)*.15+'px','stack-shift-y':(y-50)*.15+'px','desert-tilt-glint':(Math.abs(x-50)+Math.abs(y-50))/100}
  for(const [k,v] of Object.entries(values))box.style.setProperty('--'+k,v)
 }
 box.onpointermove=e=>{const r=box.getBoundingClientRect();shine((e.clientX-r.left)*100/r.width,(e.clientY-r.top)*100/r.height)}
 box.onpointerleave=()=>shine(50,50);shine(50,50)
}
// Keep the editor mounted while the native DK pages use their own global state.
let dkPanel=null
function openDKPanel(route){
 if(dkPanel)return
 const trigger=document.activeElement
 if(modal.open)closePopup()
 const panel=document.createElement('dialog'),frame=document.createElement('iframe')
 panel.id='dkPanel'
 frame.title=tr(route==='physical-collection'?'Mes decks':'Bibliothèque')
 panel.setAttribute('aria-label',frame.title)
 const origin=location.origin
 function close(query='',back=true){
  if(panel!==dkPanel)return
  dkPanel=null
  window.removeEventListener('message',onReturn)
  window.removeEventListener('popstate',onBack)
  panel.close();panel.remove()
  if(back&&query!=='home'&&history.state?.dkPanel)history.back()
  if(trigger?.isConnected)trigger.focus({preventScroll:true})
  const prefs=sitePrefs()
  if(prefs.language)switchUI(prefs.language,false)
  if(query==='home')location.replace('../index.html')
  else if(query)receiveDK(query)
 }
 function onReturn(e){
  if(e.source!==frame.contentWindow||(e.origin!==origin&&!(location.protocol==='file:'&&e.origin==='null'))||e.data?.type!=='dk:atelier-return')return
  const query=e.data.query
  if(typeof query!=='string')return
  const params=new URLSearchParams(query)
  if(params.has('revision')||params.has('official'))guard(()=>close(query))
  else close(query)
 }
 function onBack(){close('',false)}
 panel.oncancel=e=>{e.preventDefault();close()}
 window.addEventListener('message',onReturn)
 window.addEventListener('popstate',onBack)
 history.pushState({dkPanel:route},'',location.href)
 dkPanel=panel
 frame.src='../index.html?from=atelier#'+route
 frame.onload=()=>frame.focus()
 panel.append(frame);document.body.append(panel);panel.showModal()
}
async function visitDK(route=''){
 try{
  stopDraftTimer()
  await batch([['draft',draft()]])
  if(route)openDKPanel(route)
  else location.href='../index.html'
 }catch(e){notice(e.message)}
}
async function receiveDK(request){
 const query=new URLSearchParams(request??location.hash.slice(1)),key=query.get('revision')
 if(query.has('export')){
  let ids=[]
  try{ids=JSON.parse(sessionStorage.getItem('dk-export-v5')||'[]')}catch{}
  const list=collection().filter(c=>!c.archived&&ids.includes(c.revision))
  if(list.length)shareMenu(list)
 }else if(key||query.has('official')){
  const entry=key?historyData.find(c=>c.revision===key):BASE.find(c=>c.id===query.get('official'))
  if(entry){
   const apply=()=>query.has('edit')&&key?load(entry,entry,entry.revision):duplicate(entry)
   if(request===undefined)guard(apply)
   else apply()
  }
 }
 if(request===undefined&&(key||query.has('export')||query.has('official')))history.replaceState(null,'',location.pathname)
}
$('#home').onclick=e=>{e.preventDefault();visitDK()}
$('#topExport').onclick=()=>{
 popup(tr('Exporter'),`<div class="padded stack">${btn('current',tr('Carte actuelle'),'file-json','primary')}${btn('multiple',tr('Plusieurs cartes'),'library')}</div>`,'small')
 $('[data-act=current]').onclick=()=>shareMenu()
 $('[data-act=multiple]').onclick=()=>visitDK('creations')
}
