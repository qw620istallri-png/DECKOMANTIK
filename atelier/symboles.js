'use strict'
const iconText=(type,key)=>tr(type==='P'?'Puissance':'Coût')+' · '+tr(COL[key].name)
const iconURL=(type,key)=>type==='P'?ASSETS['s'+key]:costSrc(key)
function effectHTML(text,m){
 return esc(effectTokens(text,m)).replace(/\{([PC]):([GBPYRHT])\}/g,(token,type,key)=>
  `<img draggable="false" contenteditable="false" class="inlineSymbol" data-symbol="${token}" src="${iconURL(type,key)}" alt="${esc(iconText(type,key))}" title="${esc(iconText(type,key))}">`)
}
function rulesHTML(c){
 return CardMarkdown.html(effectTokens(txt(c).effect,isM(c)),text=>ruleFragment(c,text))
}
function ruleFragment(c,text){
 let html='',cursor=0
 for(const {start,end} of cardKeywords(text,c.lang)){
  html+=effectHTML(text.slice(cursor,start),isM(c))+'<strong>'+esc(text.slice(start,end))+'</strong>'
  cursor=end
 }
 return html+effectHTML(text.slice(cursor),isM(c))
}
// Paint ranges without replacing contenteditable nodes or moving the caret.
function markKeywords(el){
 if(!CSS.highlights||!window.Highlight)return
 let text=''
 const parts=[],ranges=[]
 const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT)
 for(let node=walker.nextNode();node;node=walker.nextNode()){
  if(node.nodeType===3){
   parts.push({node,start:text.length,end:text.length+node.length})
   text+=node.data
  }else if(node.matches('br,img,div,p'))text+='\n'
 }
 let i=0
 for(const {start,end} of cardKeywords(text,el.lang)){
  while(parts[i]?.end<=start)i++
  const from=parts[i]
  while(parts[i]?.end<end)i++
  const to=parts[i]
  if(!from||!to)continue
  const range=new Range()
  range.setStart(from.node,start-from.start)
  range.setEnd(to.node,end-to.start)
  ranges.push(range)
 }
 CSS.highlights.set('atelier-terms',new Highlight(...ranges))
}
// A trailing BR is the editor's caret placeholder, even when inserting a
// token has split the final text node into empty siblings.
function followingContent(node){
 let next=node.nextSibling
 while(next&&next.nodeType===3&&!next.data)next=next.nextSibling
 return next
}
function effectValue(root){
 let out=''
 for(const node of root.childNodes){
  if(node.nodeType===3)out+=node.data
  else if(node.dataset?.symbol)out+=node.dataset.symbol
  else if(node.nodeName==='BR'){if(followingContent(node))out+='\n'}
  else{
   if(node.matches?.('div,p')&&node.previousSibling)out+='\n'
   out+=effectValue(node)
  }
 }
 return out.replace(/\u00a0/g,' ')
}
function bindEffects(card){
 const el=$('#effect'),m=isM(card)
 el.innerHTML=effectHTML(txt(card).effect,m).replaceAll('\n','<br>')+(txt(card).effect.endsWith('\n')?'<br>':'')
 markKeywords(el)
 let caret=null
 const within=r=>r&&el.contains(r.startContainer)&&el.contains(r.endContainer)
 function remember(){
  const s=getSelection()
  if(s.rangeCount&&within(s.getRangeAt(0)))caret=s.getRangeAt(0).cloneRange()
 }
 el.onkeyup=el.onmouseup=el.onfocus=el.onblur=remember
 el.oninput=()=>{
  markKeywords(el)
  const text=effectValue(el)
  change(()=>{
   doc.texts[doc.lang].effect=text
   if(doc.autoText?.[doc.lang])delete doc.autoText[doc.lang].effect
  },'effect')
  $('#chars').textContent=text.length+' car.'
  remember()
 }
 el.oncopy=el.oncut=e=>{
  const r=getSelection().rangeCount&&getSelection().getRangeAt(0)
  if(!within(r)||r.collapsed)return
  e.preventDefault();e.clipboardData.setData('text/plain',effectValue(r.cloneContents()))
  if(e.type==='cut'){r.deleteContents();el.oninput()}
 }
 el.insertToken=(token,word=false,offset=0)=>{
  remember()
  const range=within(caret)?caret.cloneRange():document.createRange()
  if(!within(range)){range.selectNodeContents(el);range.collapse(false)}
  const previous=range.cloneRange();previous.selectNodeContents(el);previous.setEnd(range.startContainer,range.startOffset)
  if(word)token=(effectValue(previous.cloneContents()).match(/\S$/)?' ':'')+token+' '
  if(effectValue(el).length-effectValue(range.cloneContents()).length+token.length>2400){notice(tr('Texte trop long pour le cadre.'));return}
  el.focus({preventScroll:true})
  const template=document.createElement('template')
  template.innerHTML=effectHTML(token,m).replaceAll('\n','<br>')
  const last=template.content.lastChild
  if(!last)return
  range.deleteContents();range.insertNode(template.content)

  if(last.nodeName==='BR'&&!followingContent(last))last.after(document.createElement('br'))
  if(last.nodeType===3)range.setStart(last,last.length-offset);else range.setStartAfter(last)
  range.collapse(true)
  getSelection().removeAllRanges();getSelection().addRange(range)
  el.oninput()
  const rect=range.getBoundingClientRect(),box=el.getBoundingClientRect()
  if(rect.bottom>box.bottom)el.scrollTop+=rect.bottom-box.bottom+6
 }
 function format(mark){
  remember()
  const selected=within(caret)?effectValue(caret.cloneContents()):''
  if(!selected){el.insertToken(mark+mark,false,mark.length);return}
  const marked=selected.split('\n').map(line=>line.replace(/^(\s*)(\S.*?)(\s*)$/,(all,left,body,right)=>{
   const wrapped=body.length>mark.length*2&&body.startsWith(mark)&&body.endsWith(mark)
   return left+(wrapped?body.slice(mark.length,-mark.length):mark+body+mark)+right
  })).join('\n')
  el.insertToken(marked)
 }
 const toolbar=$('.effectFormat')
 for(const [mark,label,example] of [['**','Gras','<b>B</b>'],['*','Italique','<i>I</i>'],['~~','Barré','<s>S</s>']]){
  const button=document.createElement('button')
  button.type='button';button.innerHTML=example
  button.title=tr(label)+' · '+mark+tr(label)+mark
  button.setAttribute('aria-label',tr(label))
  button.onmousedown=e=>e.preventDefault()
  button.onclick=()=>format(mark)
  toolbar.append(button)
 }
 el.onkeydown=e=>{
  if(!(e.ctrlKey||e.metaKey)||e.altKey||e.isComposing)return
  const key=e.key.toLowerCase(),mark=key==='b'?'**':key==='i'?'*':key==='x'&&e.shiftKey?'~~':''
  if(mark){e.preventDefault();format(mark)}
 }
 el.onpaste=e=>{e.preventDefault();el.insertToken(e.clipboardData.getData('text/plain'))}
 el.ondrop=e=>e.preventDefault()
 el.onbeforeinput=e=>{
  if(e.inputType.startsWith('format')||e.inputType==='insertFromDrop')e.preventDefault()
  if(e.inputType==='insertParagraph'||e.inputType==='insertLineBreak'){e.preventDefault();el.insertToken('\n')}
  if(e.data&&effectValue(el).length+e.data.length-getSelection().toString().length>2400)e.preventDefault()
 }
 const panel=$('#symbolsPanel')
 panel.innerHTML=['P','C'].map(type=>`<div class="symbolsRow"><b>${type==='P'?'Puissance':'Coût'}</b>${codes.map(k=>`<button type="button" title="${esc(iconText(type,k))}" aria-label="${esc(iconText(type,k))}" data-token="{${type}:${k}}"><img src="${iconURL(type,k)}" draggable="false" alt=""></button>`).join('')}</div>`).join('')
 for(const btn of panel.querySelectorAll('button')){
  btn.onmousedown=e=>e.preventDefault()
  btn.onclick=()=>el.insertToken(btn.dataset.token)
 }
}
