'use strict'
// Read only cell values, never macros, relationships to external files or formula code.
function sheetsFrom(bytes){
 let total=0
 const zip=fflate.unzipSync(bytes,{filter:f=>{
  if(!/^(content\.xml|xl\/(?:workbook|styles|sharedStrings|worksheets\/sheet\d+)\.xml|xl\/_rels\/workbook\.xml\.rels)$/i.test(f.name))return false
  total+=f.originalSize
  if(total>32000000)throw Error('Classeur trop volumineux.')
  return true
 }})
 const xml=f=>{
  const s=fflate.strFromU8(zip[f])
  if(/<!DOCTYPE|<!ENTITY/i.test(s))throw Error('Type de classeur non accepté.')
  const d=new DOMParser().parseFromString(s,'application/xml')
  if(d.querySelector('parsererror'))throw Error('Données XML illisibles.')
  return d
 }
 const get=(p,k)=>p?[...p.getElementsByTagNameNS('*',k)]:[]
 const attr=(p,key)=>[...p.attributes].find(a=>a.localName===key)?.value
 const make=(name,hidden=false)=>Object.assign([],{sheetName:name,hidden})
 const include=(sheet,row,line)=>{
  if(!row.some(x=>x?.trim())&&!row.unresolved?.length)return
  if(sheet.length>=6000)throw Error('Plus de 6 000 lignes dans une feuille. Scindez le classeur.')
  row.line=line;sheet.push(row)
 }
 if(zip['content.xml'])return get(xml('content.xml'),'table').map((table,i)=>{
  const sheet=make(attr(table,'name')||'Feuille '+(i+1))
  let line=1
  for(const row of get(table,'table-row')){
   const a=[]
   for(const cell of row.children){
    if(a.length>=256)break
    if(!['table-cell','covered-table-cell'].includes(cell.localName))continue
    const n=clamp(attr(cell,'number-columns-repeated')||1,1,256-a.length)
    const value=get(cell,'p').map(t=>t.textContent).join('\n')||attr(cell,'string-value')||attr(cell,'value')||''
    for(let i=0;i<n;i++)a.push(value)
   }
   const repeat=Number(attr(row,'number-rows-repeated')||1)
   if(a.some(x=>x.trim()))for(let j=0;j<repeat;j++)include(sheet,a.slice(),line+j)
   line+=repeat
  }
  return sheet
 })
 const rich=el=>get(el,'t').filter(node=>node.parentElement?.localName!=='rPh').map(node=>node.textContent).join('')
 const shared=zip['xl/sharedStrings.xml']?get(xml('xl/sharedStrings.xml'),'si').map(rich):[]
 const styles=zip['xl/styles.xml']?xml('xl/styles.xml'):null
 const fmts=new Map(get(styles,'numFmt').map(el=>[attr(el,'numFmtId'),attr(el,'formatCode')]))
 const formats=get(get(styles,'cellXfs')[0],'xf').map(el=>fmts.get(attr(el,'numFmtId')))
 const rels=new Map(zip['xl/_rels/workbook.xml.rels']?get(xml('xl/_rels/workbook.xml.rels'),'Relationship').map(r=>[attr(r,'Id'),'xl/'+(attr(r,'Target')||'').replace(/^\/?(?:xl\/)?/,'')]):[])
 const pages=zip['xl/workbook.xml']?get(xml('xl/workbook.xml'),'sheet'):[]
 const files=Object.keys(zip).filter(k=>k.startsWith('xl/worksheets/'))
 const ordered=pages.map((p,i)=>({name:attr(p,'name'),hidden:['hidden','veryHidden'].includes(attr(p,'state')),f:rels.get(attr(p,'id'))||files[i]})).filter(p=>files.includes(p.f))
 for(const f of files)if(!ordered.some(p=>p.f===f))ordered.push({f})
 if(!ordered.length)throw Error('Aucune feuille XLSX ou ODS lisible.')
 return ordered.map(({name,hidden,f},index)=>{
  const sheet=make(name||'Feuille '+(index+1),hidden)
  for(const [ri,row] of get(xml(f),'row').entries()){
   const a=[]
   for(const cell of get(row,'c')){
    const col=(attr(cell,'r')||'').replace(/\d/g,'')
    const j=col?[...col].reduce((n,c)=>26*n+c.charCodeAt(0)-64,0)-1:a.length
    if(j<0||j>=256)continue
    const value=get(cell,'v')[0]?.textContent??'',t=attr(cell,'t'),fmt=formats[Number(attr(cell,'s'))]
    let v=t==='s'?(shared[Number(value)]||''):t==='inlineStr'?rich(cell):value
    if((!t||t==='n')&&/^0{2,24}$/.test(fmt||'')&&/^\d+$/.test(v))v=v.padStart(fmt.length,'0')
    a[j]=v
    if(t==='str'&&get(cell,'f').length&&!value)(a.emptyFormula??=[]).push(j)
    if(t==='e'||(get(cell,'f').length&&!value))(a.unresolved??=[]).push(j)
   }
   include(sheet,a,Number(attr(row,'r'))||ri+1)
  }
  return sheet
 })
}
