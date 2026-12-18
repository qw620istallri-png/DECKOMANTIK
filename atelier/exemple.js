'use strict'
// Identical export rules for the workshop and deck builder, including offline use.
const DKStarter=(()=>{
 const langs=['fr','en','it']
 const exampleTexts={en:{name:'Twilight Watcher',sub:'of Patience',effect:'Support.\nWhen the Watcher enters your Interzone, draw a card.'},it:{name:'Custode del crepuscolo',sub:'di Pazienza',effect:'Supporto.\nQuando il Custode entra nella tua Interzona, pesca una carta.'},fr:{name:'Veilleur du crépuscule',sub:'de Patience',effect:'Soutien.\nLorsque le Veilleur entre dans votre Interzone, piochez une carte.'}}
 // Require a full match. An author may reuse the title or any other single field.
 function isExampleText(t,lang){
  return !!t&&['name','sub','effect'].every(k=>t[k]===exampleTexts[lang][k])
 }
 // On Excel import, flag demo translations only alongside a real translation.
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
 return {exampleTexts,isExampleText,exampleLanguages,withoutStarterTranslations}
})()
