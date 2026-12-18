'use strict'
// A deliberately small inline grammar for custom effects. Card data stays plain
// text. Only paired delimiters on the same line can create these fixed tags.
const CardMarkdown=(()=>{
 const marks={'*':['em'],'**':['strong'],'***':['strong','em'],'_':['em'],'__':['strong'],'___':['strong','em'],'~~':['s']}
 function parts(source){
  const text=String(source??''),tokens=[],stack=[]
  let cursor=0
  for(const match of text.matchAll(/\\[\\*_~]|\*+|_+|~+|\n/g)){
   const mark=match[0],start=match.index,end=start+mark.length
   if(mark==='\n'){stack.length=0;continue}
   if(mark[0]==='\\'){
    tokens.push({start,end,literal:mark[1]})
    continue
   }
   if(!marks[mark])continue
   const before=text[start-1]||'',after=text[end]||''
   if(mark[0]==='_'&&/[\p{L}\d]/u.test(before)&&/[\p{L}\d]/u.test(after))continue
   // A final triple can close nested bold and italic in either order.
   if(mark.length===3&&stack.length>=2&&stack.at(-1).mark+stack.at(-2).mark===mark&&/\S/.test(before)){
    const inner=stack.pop(),outer=stack.pop()
    inner.enter=marks[inner.mark];outer.enter=marks[outer.mark]
    tokens.push({start,end,exit:marks[mark]})
    continue
   }
   const open=stack.at(-1)
   if(open?.mark===mark&&/\S/.test(before)){
    stack.pop()
    open.enter=marks[mark]
    tokens.push({start,end,exit:marks[mark]})
   }else if(/\S/.test(after)&&!stack.some(t=>t.mark===mark)){
    const token={start,end,mark}
    tokens.push(token);stack.push(token)
   }
  }
  const spans=[],tags=[]
  const emit=value=>{if(value)spans.push({text:value,tags:tags.slice()})}
  for(const token of tokens){
   if(token.mark&&!token.enter)continue
   emit(text.slice(cursor,token.start))
   if(token.enter)tags.push(...token.enter)
   else if(token.exit)tags.length-=token.exit.length
   else emit(token.literal)
   cursor=token.end
  }
  emit(text.slice(cursor))
  return spans
 }
 const plain=text=>parts(text).map(span=>span.text).join('')
 // The caller escapes text while rendering the game's icons and keywords.
 const html=(source,renderText)=>parts(source).map(({tags,text})=>
  tags.reduceRight((body,tag)=>'<'+tag+'>'+body+'</'+tag+'>',renderText(text))).join('')
 return {parts,plain,html}
})()
