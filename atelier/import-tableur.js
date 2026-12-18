'use strict'
// A collector ID joins translations. Row order is never used to guess pairs.
const catalogNames=new Map()
for(const card of BASE)for(const l of langs){
 const key=l+'|'+normalize(card.texts[l]?.name?.trim())
 if(key.endsWith('|'))continue
 if(!catalogNames.has(key))catalogNames.set(key,[])
 catalogNames.get(key).push(card)
}
function catalogMatch(card){
 const found=new Set()
 for(const [lang,t] of Object.entries(card.texts)){
  for(const other of catalogNames.get(lang+'|'+normalize(t.name))||[])if(other.type===card.type)found.add(other)
 }
 if(found.size!==1)return null
 const [other]=found
 const set=printedSets.find(s=>s.setId===normalize(other.series).replaceAll(' ','-'))
 return set&&other.number?{...set,number:other.number}:null
}
function parseSheets(sheets,series,monoLang='auto',options={}){
 const plans=options.plans||sheets.map(sheetPlan),groups=new Map(),bad=new Set(),errors=[],results=[],meta=[]
 for(const plan of plans.filter(p=>p.enabled)){
  const {rows,header,mapping:m,title}=plan
  const missing=missingColumns(plan,!options.sequence)
  if(missing.length){errors.push(title+' · '+missing.map(k=>tr(sheetLabels[k])).join(', '));continue}
  for(let i=header+1;i<rows.length;i++){
   const row=rows[i],get=k=>sheetCell(row,m[k])
   const source=title+' · '+tr('Ligne')+' '+(row.line||i+1)
   if(namesOnly(m)){
    const number=get('id'),en=get('name:en'),fr=get('name:fr')
    if(!/^\d+$/.test(number)&&!get('name:it')&&!fr||/^sources?\b/i.test(number))continue
    const key=collectionKey({number})
    try{
     if(!number||!en||!fr)throw Error(tr('Nom ou numéro manquant.'))
     const matches=(catalogNames.get('en|'+normalize(en))||[]).filter(c=>collectionKey({number:c.number})===key)
     if(matches.length!==1)throw Error(tr('Numéro et nom anglais à vérifier.'))
     if(groups.has(key))throw Error(tr('ID et langue en double'))
     const base=matches[0],texts=clone(base.texts)
     texts.fr={...texts.fr,name:fr}
     if(get('name:it'))texts.it={...texts.it,name:get('name:it')}
     const card={...newCard(),series,number,type:base.type,colors:base.colors,points:base.points,symbols:base.symbols,artist:base.artist,art:base.id,texts,lang:'fr'}
     groups.set(key,{card,info:{source,original:number,namesOnly:true,english:en,italian:!!get('name:it'),omitted:{}}})
    }catch(e){bad.add(key);errors.push(source+' · '+e.message)}
    continue
   }
   if(!Object.keys(m).some(k=>!['id','language'].includes(k)&&get(k)))continue
   const number=get('id'),key=number?collectionKey({number}):'@'+plan.index+'|'+i
   try{
    if(!number&&(!options.sequence||'language'in m||plans.filter(p=>p.enabled).length>1))throw Error(tr('ID manquant.'))
    if(number&&checkRef({number}))throw Error(checkRef({number}))
    const kind=get('type'),type=types[kindWords.findIndex(a=>a.split('|').includes(foldCell(kind)))]
    const blankCost=type!==types[0]&&row.emptyFormula?.includes(m.symbols)
    const unresolved=Object.keys(m).find(k=>row.unresolved?.includes(m[k])&&!(type!==types[0]&&k.split(':')[0]==='sub')&&!(k==='symbols'&&blankCost))
    if(unresolved)throw Error(columnLetter(m[unresolved])+' · '+tr('Formule sans résultat ou erreur Excel.'))
    if(!type)throw Error(tr('Type inconnu')+' · '+kind)
    const palette=sheetPalette(get('color')),stat=type===types[0]?'power':'cost'
    if(!(stat in m||'symbols'in m))throw Error(tr(sheetLabels[stat])+' · '+tr('Colonne manquante'))
    const symbols=parseSymbols(get(stat)||get('symbols'),palette)
    if(get(stat)&&get('symbols')&&symbols!==parseSymbols(get('symbols'),palette))throw Error(tr('Valeurs contradictoires.'))
    const colors=palette
    const pts=get('points').replace(',','.')
    if((!pts&&type===types[0])||(pts&&!/^[+-]?\d+(?:\.0+)?$/.test(pts))||Math.abs(Number(pts))>999)throw Error(tr('Points à vérifier'))
    const points=type===types[1]?0:Number(pts)
    const language=get('language'),fallback=plan.lang==='auto'?monoLang:plan.lang
    const l=language?languageKey(language):fallback==='auto'?guessLanguage(get('color'),kind,rows[header][m.name]):fallback
    if((get('name')||language)&&!l)throw Error(tr('Langue à préciser')+' · '+language)
    const texts={},omitted={}
    for(const lang of langs){
     const keyFor=k=>k+':'+lang in m?k+':'+lang:lang===l?k:null
     const name=get(keyFor('name'))
     if(!name){
      if(['sub','effect'].some(k=>get(k+':'+lang)))throw Error(tr('Nom manquant')+' · '+lang.toUpperCase())
      continue
     }
     if(lang===l&&get('name')&&name!==get('name'))throw Error(tr('Valeurs contradictoires.'))
     texts[lang]={name,sub:get(keyFor('sub')),effect:get(keyFor('effect'))}
     omitted[lang]=['sub','effect'].filter(k=>!(keyFor(k) in m))
    }
    const available=Object.keys(texts)
    if(!available.length)throw Error(tr('Nom manquant'))
    const artist=get('artist')
    let entry=groups.get(key)
    if(!entry){
     entry={card:{...newCard(),series,number,type,colors,points,symbols,artist,texts:{},lang:available[0]},info:{source,omitted:{},hasArtist:false,hasPoints:false}}
     groups.set(key,entry)
    }
    const {card,info}=entry
    if(card.type!==type||card.colors.join()!==colors.join()||card.points!==points||card.symbols!==symbols||(artist&&card.artist&&artist!==card.artist))throw Error(tr('Valeurs contradictoires.')+' '+info.source)
    for(const lang of available){
     if(card.texts[lang])throw Error(tr('ID et langue en double')+' · '+lang.toUpperCase()+' · '+info.source)
     card.texts[lang]=texts[lang];info.omitted[lang]=omitted[lang]
    }
    if(blankCost)info.checkCost=source
    else info.knownCost=true
    if(card.texts[uiLang])card.lang=uiLang
    if(artist)card.artist=artist
    info.hasArtist||='artist'in m
    info.hasPoints||='points'in m
   }catch(e){bad.add(key);errors.push(source+(number?' · ID '+number:'')+' · '+e.message)}
  }
 }
 for(const [key,{card,info}] of groups)if(!bad.has(key)){
  try{
   if(info.checkCost&&!info.knownCost)throw Error(tr('Formule sans résultat ou erreur Excel.'))
   if(!info.namesOnly){
    info.examples=exampleLanguages(card)
    if(info.examples.length&&!options.keepExamples){
     info.skipped=info.examples
     for(const l of info.skipped){
      delete card.texts[l]
      delete info.omitted[l]
     }
     if(!card.texts[card.lang])card.lang=card.texts.en?'en':Object.keys(card.texts)[0]
    }
   }
   const ready=cleanCard(card)
   info.match=catalogMatch(ready);info.original=ready.number
   results.push(ready);meta.push(info)
  }catch(e){errors.push(info.source+' · '+e.message)}
 }
 return {results,errors,meta}
}
