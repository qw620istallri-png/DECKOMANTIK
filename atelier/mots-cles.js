'use strict'
// Offsets refer to plain text, never to HTML or to an exported card.
const cardKeywords=(()=>{
 const matchers=new Map()
 const fold=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[’‘]/g,"'").replace(/[^\S\n]/g,' ')
 function matcher(lang){
  if(matchers.has(lang))return matchers.get(lang)
  const terms=new Map()
  for(const term of DECKOMANTIK_RULES.terms){
   for(const form of term.forms[lang]||term.forms.en){
    const key=fold(form.trim()).replace(/ +/g,' ')
    if(key)terms.set(key,term.id)
   }
  }
  const aliases=[...terms.keys()].sort((a,b)=>b.length-a.length)
   .map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ /g,' +'))
  const pattern=new RegExp(String.raw`(?<![\p{L}\p{N}_])(?:${aliases.join('|')})(?![\p{L}\p{N}_])`,'gu')
  const result={pattern,terms}
  matchers.set(lang,result)
  return result
 }
 return function(text,lang){
  if(!text)return []
  const {pattern,terms}=matcher(lang)
  let value=fold(text),offsets
  if(value.length!==text.length){
   // A pasted accent can be a separate code point.
   offsets=[0];value=''
   for(let i=0;i<text.length;i++){
    value+=fold(text[i])
    offsets[value.length]=i+1
   }
  }
  return Array.from(value.matchAll(pattern),hit=>{
   const a=hit.index,b=a+hit[0].length
   return {start:offsets?offsets[a]:a,end:offsets?offsets[b]:b,id:terms.get(hit[0].replace(/ +/g,' '))}
  })
 }
})()
