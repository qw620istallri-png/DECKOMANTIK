'use strict'
const sheetLabels={id:'Numéro de carte',language:'Langue',name:'Nom de la carte',type:'Type',sub:'Sous-type',color:'Couleur',symbols:'Puissance / Coût',power:'Puissance',cost:'Coût',points:'Points',effect:'Texte de la carte',artist:'Crédit de l’illustration'}
const headerAliases={
 id:'id|n carte|no carte|n de carte|no de carte|numero|numero de carte|numero carte|no|n|num|num carte|card id|id carte|card number|set number|collector number|collector no|collection number|numero carta|id carta|number|numero dans la serie',
 language:'language|lang|langue|lingua|locale|langage',
 name:'name|nome|nom|nom de la carte|nom carte|nome carta|nome della carta|card name|title|titre|titolo',
 type:'tipo|type|card type|type de carte|type carte|tipo carta|tipo di carta|kind|categorie',
 sub:'sous type de manifestation|sous type manifestation|sous type|soustype|subtype|sub type|tipologia manifestazione|tipologia|sottotipo|sottotipo manifestazione|manifestation subtype|manifestation type|type of manifestation',
 color:'colore|color|colour|couleur|couleurs|couleur s|colors|colours|colori|temperament|temperaments|temperamento|temperamenti|card color|card colour',
 symbols:'forza costo|potere costo|puissance cout|force cout|power cost|power or cost|power and cost|puissance ou cout|forza o costo|cout puissance|cost power|symboles|symbols|powercost|forza e costo',
 power:'power|force|puissance|forza|puissance de base|base power|puissance initiale',
 cost:'cost|costo|cout|casting cost|cout de jeu',
 points:'punti|points|point|pts|valeur en points|card points|score|point value|valore',
 effect:'effetti|effetto|effets|effet|effects|effect|capacite|capacites|abilita|abilities|ability|rules|rules text|card text|text|texte de la carte|texte carte|texte|testo|testo carta|description|description effet|description de la carte|pouvoir',
 artist:'artist|artiste|illustrateur|illustrator|illustratrice|illustratore|illustration credit|illustrations|art by'
}
const foldCell=x=>normalize(String(x??'').replace(/([a-z])([A-Z])/g,'$1 $2')).replace(/[^a-z0-9]+/g,' ').trim()
const aliases=new Map(Object.entries(headerAliases).flatMap(([k,v])=>v.split('|').map(s=>[s,k])))
const languageCodes={fr:'fr|fra|fre|french|francais|francaise|francese|fr fr|fr ca',en:'en|eng|english|anglais|inglese|en us|en gb',it:'it|ita|italian|italien|italiano|italiana|it it'}
function languageKey(s){return langs.find(k=>languageCodes[k].split('|').includes(foldCell(s)))}
function headerKey(value){
 if(/^#$/.test(String(value).trim()))return 'id'
 const h=foldCell(value).replace(/\b(?:beta|version|ver|v)?\s*\d+(?: \d+)*$/,'').trim()
 if(['mon fr','mon fr actuel','proposition fr','nom fr propose'].includes(h))return 'name:fr'
 if(aliases.has(h))return aliases.get(h)
 const parts=h.replace(/ (?:officiel|officielle|official|ufficiale)$/,'').split(' ')
 for(const atStart of [false,true]){
  const lang=languageKey(atStart?parts[0]:parts.at(-1))
  const key=aliases.get((atStart?parts.slice(1):parts.slice(0,-1)).join(' '))
  if(lang&&['name','effect','sub'].includes(key))return key+':'+lang
 }
 return ''
}
function mapColumns(rows,pos){
 const mapping={},duplicates=new Set()
 ;(rows[pos]||[]).forEach((value,i)=>{
  const k=headerKey(value)
  if(!k)return
  if(k in mapping)duplicates.add(k)
  else mapping[k]=i
 })
 for(const key of duplicates)delete mapping[key]
 return {mapping,duplicates:[...duplicates]}
}
function namesOnly(m){
 return ['id','name:en','name:fr'].every(k=>k in m)&&!['symbols','power','cost','type','points','color','effect','sub','artist'].some(k=>k in m)&&!Object.keys(m).some(k=>/^(effect|sub):/.test(k))
}
function sheetPlan(rows,i=0){
 let best=-1,header=0
 rows.slice(0,100).forEach((row,n)=>{
  const fields=new Set(row.map(headerKey).filter(Boolean).map(k=>k.split(':')[0]))
  const score=fields.size+['name','color','type','symbols'].filter(k=>fields.has(k)).length
  if(score>best){best=score;header=n}
 })
 const info=mapColumns(rows,header),k=info.mapping
 const full=namesOnly(k)||('name' in k||langs.some(l=>'name:'+l in k))&&'color'in k&&'type'in k&&('symbols'in k||'cost'in k||'power'in k)
 return {rows,header,...info,index:i,title:rows.sheetName||'Feuille '+(i+1),full,enabled:!!full&&!rows.hidden,lang:'auto'}
}
const sheetCell=(row,i)=>String(row?.[i]??'').replace(/\r\n?/g,'\n').trim()
const usesLangColumns=map=>langs.some(k=>'name:'+k in map)
function missingColumns(plan,keep){
 const m=plan.mapping,missing=[]
 if(namesOnly(m))return []
 if(keep&&!('id'in m))missing.push('id')
 if(!('name'in m)&&!usesLangColumns(m))missing.push('name')
 for(const k of ['color','type'])if(!(k in m))missing.push(k)
 if(!('symbols'in m||'power'in m||'cost'in m))missing.push('symbols')
 return missing
}
function columnLetter(index){
 let n=index+1,s=''
 while(n>0){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26)}
 return s
}
const colorLexicon={
 G:'green|vert|verte|verde|phlegmatic|flegmatique|flemmatico',
 B:'blue|bleu|bleue|blu|vitreous|vitreux|vitreo',
 P:'purple|violet|violette|viola|mauve|melancholic|melancolique|melanconico|malinconico',
 Y:'yellow|jaune|giallo|capricious|capricieux|capriccioso',
 R:'red|rouge|rosso|choleric|colerique|collerico',
 H:'hollow|creux|vacuo|vuoto|black|noir|nero|grey|gray|gris|grigio',
 T:'transcendent|transcendant|trascendente|transcendente|blanc|white|bianco'
}
function colorCode(x){
 const text=String(x).replaceAll('\uFE0F','').trim()
 if(emojis.includes(text))return codes[emojis.indexOf(text)]
 if(/^\{?[GBPYRHT]\}?$/i.test(text))return text.replace(/[{}]/g,'').toUpperCase()
 return codes.find(c=>colorLexicon[c].split('|').includes(foldCell(text)))
}
function sheetPalette(s){
 const parts=s.replace(/\uFE0F/g,'').replace(/[🌿💧🔮⚡🔥🔘🌈]/gu,a=>' '+a+' ').replace(/\{([GBPYRHT])\}/ig,' $1 ').split(/[\s/+,|&;–—-]+/).filter(Boolean)
 if(parts.length===1&&/^[GBPYRHT]{2}$/i.test(parts[0]))return [...new Set(parts[0].toUpperCase())]
 const found=[...new Set(parts.map(colorCode))]
 if(!found.length||found.length>2||found.includes(undefined))throw Error(tr('Couleur inconnue')+' · '+s)
 return found
}
const kindWords=[
 'manifestation|manifestazione|manifest|manif',
 'ephemeral will|will ephemeral|volonte ephemere|volonta effimera|ephemere|ephemeral|effimera',
 'persistent will|will persistent|volonte persistante|volonta persistente|persistante|persistent|persistente'
]
function parseSymbols(s,palette){
 const fail=()=>{throw Error(tr('Puissance ou coût à vérifier')+' · '+s)}
 if(!s||/^(?:[-—–]|aucun|none|gratuit|free|nessuno)$/i.test(s))return ''
 if(/^\d+(?:[.,]0+)?$/.test(s)){
  const n=Number(s.replace(',','.'))
  if(!n)return ''
  if(palette.length!==1||n>16)fail()
  return palette[0].repeat(n)
 }
 const parts=s.replace(/\uFE0F/g,'').replace(/[🌿💧🔮⚡🔥🔘🌈]/gu,x=>codes[emojis.indexOf(x)]).replace(/\{(?:[PC]:)?([GBPYRHT])\}/ig,'$1').replace(/([a-zà-ÿ]+)\s*[x×]\s*(\d+)/ig,'$2$1').replace(/([GBPYRHT])(?=\d)/ig,'$1 ').replace(/(\d+)\s*[x×]?\s*(?=[a-z])/ig,'$1').split(/[\s,;/+|]+/).filter(Boolean)
 let result=''
 for(const part of parts){
  if(/^[GBPYRHT]+$/i.test(part))result+=part.toUpperCase()
  else{
   const match=part.match(/^(\d{1,2})?([a-zà-ÿ]+?)(?:[x×](\d{1,2}))?$/i)
   const code=match&&colorCode(match[2])
   if(!code)fail()
   result+=code.repeat(Number(match[1]||match[3]||1))
  }
 }
 if(result.length>16||[...result].some(k=>!palette.includes(k)))fail()
 return result
}
function guessLanguage(color,kind,heading){
 const word=foldCell(color.split(/[\s/+,|&;-]/)[0])
 const idx=inkNames.findIndex(a=>a.map(foldCell).includes(word))
 if(idx>=0)return langs[idx]
 if(/volonta|manifestazione|effimera|persistente/.test(foldCell(kind)))return 'it'
 if(/volonte|ephemere|persistante/.test(foldCell(kind)))return 'fr'
 if(/will|ephemeral|persistent/.test(foldCell(kind)))return 'en'
 const h=foldCell(heading)
 if(/^(nom|titre)\b/.test(h))return 'fr'
 if(/^(nome|titolo)\b/.test(h))return 'it'
 if(/^(card name|name|title)\b/.test(h))return 'en'
}
