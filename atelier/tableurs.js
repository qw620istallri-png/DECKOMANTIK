'use strict'
// Interopérabilité XLSX/ODS locale. Le classeur ne contient que les colonnes métier.
const languageNames=['french','english','italian']
const inkNames=[['Vert','Bleu','Violet','Jaune','Rouge','Creux','Transcendant'],['Green','Blue','Purple','Yellow','Red','Hollow','Transcendent'],['Verde','Blu','Viola','Giallo','Rosso','Vacuo','Trascendente']]
const sheetHeaders={
 beta:['Name','Colore','Effetti Beta 2.0','Forza / Costo','ID','Punti','Tipo','Tipologia Manifestazione'],
 desert:['ID','Colore','Nome','Abilità','Forza / Costo','Punti','Tipo','Tipologia Manifestazione',''],
 bilingual:['language','Name','Colore','Effetti Beta 2.0','Forza / Costo','ID','Punti','Tipo','Tipologia Manifestazione']
}
sheetHeaders.desert.pop()
const excelEmoji=s=>s.replace(/\{([GBPYRHT])\}/g,(_,k)=>emojis[codes.indexOf(k)])
const xmlEsc=v=>esc(v).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'')
function spreadsheet(list,profile,language){
 const multilingual=profile==='bilingual'||profile==='trilingual'
 const header=sheetHeaders[multilingual?'bilingual':profile],rows=[header],seen=new Set()
 list.forEach((input,i)=>{
  const card=withoutStarterTranslations(input)
  let id=card.number||String(i+1)
  // The creator ID must survive a round trip, including leading zeroes.
  if(seen.has(id))throw Error('Plusieurs cartes portent le même ID. Exportez une seule série ou utilisez le JSON.')
  seen.add(id)
  const requested=profile==='trilingual'
   ?['en','fr','it'].filter(l=>['name','sub','effect'].some(k=>card.texts[l]?.[k]?.trim()))
   :multilingual?['en','fr']:[language]
  if(!requested.length)throw Error(tr('Saisissez un nom dans la langue active.'))
  for(const lang of requested){
   const t=txt(card,lang),idx=langs.indexOf(lang)
   if(!t.name.trim())throw Error('Traduction '+lang.toUpperCase()+' manquante pour « '+label(card)+' ». Complétez cette langue ou choisissez un autre profil.')
   const colors=card.colors.map(k=>inkNames[idx][codes.indexOf(k)]).join(' / ')
   const val=[...card.symbols].map(k=>emojis[codes.indexOf(k)]).join('')
   const kind=typeName(card,lang).replace(/ ([ép])/gu,(_,x)=>' '+x.toUpperCase())
   const effect=excelEmoji(t.effect)
   const row=[t.name,colors,effect,val,id,card.points,kind,isM(card)?t.sub:'']
   rows.push(profile==='desert'?[id,colors,t.name,effect,val,...row.slice(5)]:multilingual?[languageNames[idx],...row]:row)
  }
 })
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
 const key=i=>String.fromCharCode(i+65),xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
 const table=rows.map((row,i)=>{
  const msg=row[header.findIndex(k=>/Effetti|Abilit/.test(k))]||''
  const ht=i?Math.min(400,Math.max(39,18*msg.split('\n').reduce((n,s)=>n+Math.max(1,Math.ceil(s.length/49)),0)+9)):30
  const cells=row.map((v,j)=>`<c r="${key(j)}${i+1}" s="${i?(i%2?2:3):1}" ${typeof v==='number'?'t="n"><v>'+v+'</v>':'t="inlineStr"><is><t xml:space="preserve">'+xmlEsc(v)+'</t></is>'}</c>`).join('')
  return `<row r="${i+1}" ht="${ht}" customHeight="1">${cells}</row>`
 }).join('')
 const cols=header.map((k,i)=>`<col min="${i+1}" max="${i+1}" width="${/Effetti|Abilit/.test(k)?61:/Name|Nome|Tipologia/.test(k)?34:/ID|Punti/.test(k)?11:k==='language'?15:27}" customWidth="1" ${k==='ID'?'style="4"':''}/>`).join('')
 const files={},put=(file,s)=>files[file]=fflate.strToU8(xml+s)
 const relationships=t=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+Object.entries(t).map(([k,v],i)=>`<Relationship Id="rId${i+1}" Type="${rel}/${k}" Target="${v}"/>`).join('')+'</Relationships>'
 put('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+['workbook','styles','worksheets/sheet1'].map((k,i)=>`<Override PartName="/xl/${k}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${['sheet.main','styles','worksheet'][i]}+xml"/>`).join('')+'</Types>')
 put('_rels/.rels',relationships({officeDocument:'xl/workbook.xml'}))
 put('xl/workbook.xml',`<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets><sheet name="${profile==='trilingual'?'Cartes':profile==='bilingual'?'Cartes EN-FR':profile==='beta'?'Beta':'Inner Deserts'}" sheetId="1" r:id="rId1"/></sheets></workbook>`)
 put('xl/_rels/workbook.xml.rels',relationships({worksheet:'worksheets/sheet1.xml',styles:'styles.xml'}))
 put('xl/styles.xml',`<styleSheet xmlns="${ns}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF242027"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF6F0E7"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5">${[0,2,0,3].map((fill,i)=>`<xf xfId="0" fontId="${i===1?1:0}" borderId="0" fillId="${fill}" numFmtId="0" applyAlignment="1" applyFill="1" applyFont="1"><alignment vertical="center" wrapText="1"/></xf>`).join('')}<xf xfId="0" fontId="0" borderId="0" fillId="0" numFmtId="49" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`)
 put('xl/worksheets/sheet1.xml',`<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${table}</sheetData><autoFilter ref="A1:${key(header.length-1)}${rows.length}"/></worksheet>`)
 return new Blob([fflate.zipSync(files)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}
