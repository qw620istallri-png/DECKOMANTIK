'use strict'
function createProxyRenderer(){
'use strict'
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s))
const langs=['fr','en','it'], names={manifestation:['Manifestation','Manifestation','Manifestazione'],ephemeral_will:['Volonté éphémère','Ephemeral Will','Volontà Effimera'],persistent_will:['Volonté persistante','Persistent Will','Volontà Persistente']}
const types=Object.keys(names), codes=Object.keys(COL), emojis=['🌿','💧','🔮','⚡','🔥','🔘','🌈']
const esc=s=>String(s??'').replace(/[<>"'&]/g,k=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[k]))
const txt=(c,l=c.lang)=>c.texts[l]||{name:'',sub:'',effect:''}
const label=(c,l=c.lang)=>txt(c,l).name||Object.values(c.texts).find(t=>t.name)?.name||'Sans titre'
const typeName=(c,l=c.lang)=>names[c.type][langs.indexOf(l)]
const isM=c=>c.type===types[0]
const normalize=s=>String(s||'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('’',"'").replaceAll('œ','oe')
const clone=o=>structuredClone(o), uid=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
const artSrc=c=>c.image||ART[c.art]||ASSETS.missing
const cache=new Map()
function loadImg(src){
 if(src.startsWith('art:'))return DKArt.fetch(src).then(loadImg)
 if(!cache.has(src)){
  const img=new Image()
  img.src=src
  const decoded=img.decode().then(()=>img).catch(error=>{
   if(cache.get(src)===decoded)cache.delete(src)
   throw error
  })
  cache.set(src,decoded)
  if(cache.size>70)cache.delete(cache.keys().next().value)
 }
 return cache.get(src)
}
function canvas(w=1000,h=1400){
 const el=document.createElement('canvas');el.width=w;el.height=h;return el
}
const fontsReady=Promise.all(['42px Volute','500 40px Alegreya','bold 25px Bricolage'].map(s=>document.fonts.load(s)))
function drawContain(g,img,x,y,w,h){
 const s=Math.min(w/img.width,h/img.height)
 g.drawImage(img,x-img.width*s/2,y-img.height*s/2,img.width*s,img.height*s)
}
function frameKey(m,k){return (m?'m':'w')+k}
function band(g,im,other){
 g.drawImage(im,0,0,1000,1400)
 if(other){
  const over=canvas(),o=over.getContext('2d')
  o.drawImage(other,0,0,1000,1400)
  const mask=o.createLinearGradient(375,0,625,0)
  mask.addColorStop(0,'transparent');mask.addColorStop(1,'black')
  o.globalCompositeOperation='destination-in';o.fillStyle=mask;o.fillRect(0,0,1000,1400)
  g.drawImage(over,0,0)
 }
}
// Colour offsets sampled from the clean areas of the seven families.
// Apply on the frame before any type, rules, symbols or foil layers.
const paperTones={
 G:[[12,12,10],[10,9,7],[10,9,6]],
 B:[[13,14,15],[12,11,9],[13,9,8]],
 P:[[23,24,20],[16,17,13],[17,19,16]],
 Y:[[21,23,29],[6,0,4],[5,2,7]],
 R:[[4,11,8],[3,4,2],[1,4,3]],
 H:[[24,22,21],[18,17,16],[16,14,14]],
 T:[[16,15,18],[16,14,18],[5,2,9]]
}
function tonePaper(g,m,left,right){
 g.save()
 function tint(path,mode,rgb){
  g.globalCompositeOperation=mode
  g.fillStyle='rgb('+rgb.join(',')+')'
  g.fill(new Path2D(path))
 }
 // Fade the warm tint below the top scroll without tinting the illustration.
 g.save()
 g.clip(new Path2D('M151 94H849Q860 110 846 196Q821 183 779 190H221Q179 185 154 196Q140 178 151 94'))
 tint('M136 88H864V204H136Z','multiply',m?[244,242,255]:[248,252,255])
 if(!m)tint('M136 88H864V204H136Z','screen',[0,0,26])
 g.restore()
 if(m){
  g.clip(new Path2D('M104 839H896V1148L821 1228H181L143 1210L104 1231Z'))
  g.globalCompositeOperation='multiply'
  // Match the horizontal blend of the frame. The parchment darkens near the banner.
  function ramp(x,w,t){
   const shade=g.createLinearGradient(0,838,0,1190)
   ;[0,.62,1].forEach((p,i)=>{
    const rgb=paperTones[left][i].map((v,ch)=>{
     const other=paperTones[right||left][i][ch]
     return 255-Math.round(1.25*(v*(1-t)+other*t))
    })
    shade.addColorStop(p,'rgb('+rgb.join(',')+')')
   })
   g.fillStyle=shade;g.fillRect(x,838,w,400)
  }
  if(!right)ramp(0,1000,0)
  else{
   ramp(0,375,0);ramp(625,375,1)
   for(let i=0;i<25;i++)ramp(375+i*10,10,(i+.5)/25)
  }
 }else if(left!=='T'&&right!=='T'){
  tint('M49 836H951V918H49Z','multiply',[246,246,246])
  tint('M146 941H854L897 985V1220L854 1270H146L103 1220V985Z','screen',[0,32,42])
 }
 g.restore()
}
function effectTokens(s,m){
 return s.replace(/\r|\ufe0f/g,'').replace(/\{([GBPYRHT])\}|[🌿💧🔮⚡🔥🌈🔘]/gu,(token,key,index,text)=>{
  const prior=normalize(text.slice(Math.max(0,index-70),index))
  const cost=Math.max(...['pay','cout','cost','tribut','essenc','essenz','paga'].map(k=>prior.lastIndexOf(k)))
  const power=Math.max(...['power','puissance','forza','temperament'].map(k=>prior.lastIndexOf(k)))
  const kind=cost===power?(m?'P':'C'):cost>power?'C':'P'
  return '{'+kind+':'+(key||codes[emojis.indexOf(token)])+'}'
 })
}
// Plan the printed lines independently of the editor markup. A symbol is an
// indivisible glyph, even when it touches punctuation or another symbol.
const printedSymbol=/^\{[PC]:[GBPYRHT]\}$/
const splitSymbol=/(\{[PC]:[GBPYRHT]\})/
const graphemes=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null
function paragraphs(text){
 return text.split('\n').map(line=>{
  const runs=CardMarkdown.parts(line.trim()),styles=[]
  let raw=''
  for(const {text,tags} of runs){
   for(let i=0;i<text.length;i++){
    const ch=text[i]
    if((ch===' '||ch==='\t')&&raw.endsWith(' '))continue
    raw+=ch==='\t'?' ':ch
    styles.push(tags)
   }
  }
  // Icons are inline glyphs, not list markers. Only explicit lists align left.
  const left=/^(?:[•·●▪*-]|[–—]|\d{1,3}\+?(?:[.):]|\s*[-–—]))\s+/u.test(raw)
  const words=[]
  for(const s of raw.split(/[ \t]+/).filter(Boolean)){
   const last=words.at(-1)
   if(last&&(/^[,.;:!?…%)\]»”]/u.test(s)||/[«“(\[]$/u.test(last)||/^(?:[•·●▪*–—-]|\d+[.)+]?|[+\-]\d+)$/u.test(last)||/^\d+\+?(?: [–—-]|:)$/u.test(last))){
    words[words.length-1]+= ' '+s
   }else words.push(s)
  }
  // Split inside a word only at style or symbol boundaries. Emphasis never
  // inserts a space or creates a new line break opportunity.
  let cursor=0
  const tokens=words.map(word=>{
   const pieces=[]
   for(const chunk of word.split(splitSymbol).filter(Boolean)){
    const end=cursor+chunk.length
    while(cursor<end){
     const start=cursor,tags=styles[start]
     if(printedSymbol.test(chunk))cursor=end
     else{cursor++;while(cursor<end&&styles[cursor]===tags)cursor++}
     pieces.push({text:raw.slice(start,cursor),tags})
    }
   }
   cursor++
   return pieces
  })
  return {left,words:tokens}
 })
}
function drawRules(g,s,m,icons,lang){
 const top=m?854:946,bottom=m?1129:1258,height=bottom-top
 const blocks=paragraphs(effectTokens(s,m))
 const symbol=({text})=>printedSymbol.test(text)?icons[codes.indexOf(text[3])+(text[1]==='C'?7:0)]:null
 // At display sizes, leave a little more air between letters and at both edges.
 let activeFont=''
 const setFont=(size,tags=[])=>{
  const font=(tags.includes('em')?'italic ':'')+(tags.includes('strong')?'700 ':'500 ')+(size*1.08)+'px Alegreya,Georgia,serif'
  if(activeFont===font)return
  g.font=activeFont=font
  g.letterSpacing=Math.max(0,size-39)*.2+'px'
 }
 function layout(size){
  setFont(size)
  const width=778-Math.max(0,size-39)*7,widths=new Map()
  function measure(t){
   if(symbol(t))return size*.96
   setFont(size,t.tags)
   const key=activeFont+'|'+t.text
   if(!widths.has(key))widths.set(key,g.measureText(t.text).width)
   return widths.get(key)
  }
  const space=measure({text:' ',tags:[]}),rows=[],step=size*(size<29?1.09:1.07)+Math.max(0,size-41)*.4
  for(const block of blocks){
   const parts=[]
   for(const word of block.words){
    const w=word.reduce((n,t)=>n+measure(t),0)
    if(w<=width){parts.push({tokens:word,w,gap:space});continue}
    // Exceptional, unspaced strings: split on graphemes, never on a symbol.
    if(size>11)return null
    for(const t of word){
     const chunks=symbol(t)?[t.text]:graphemes?Array.from(graphemes.segment(t.text),v=>v.segment):[...t.text]
     for(const text of chunks){
      const chunk={text,tags:t.tags}
      parts.push({tokens:[chunk],w:measure(chunk),gap:0})
     }
    }
   }
   const first=rows.length
   let line
   const next=()=>{line={words:[],w:0,left:block.left};rows.push(line)}
   next()
   for(const p of parts){
    if(line.words.length&&line.w+p.gap+p.w>width)next()
    if(p.w>width||rows.length*step>height)return null
    line.w+=p.w+(line.words.length?p.gap:0)
    line.words.push(p)
   }
   // Rebalance very short last lines without moving a word between effects.
   for(let i=rows.length-1;i>first;i--){
    const prev=rows[i-1],last=rows[i]
    while(prev.words.length>1&&last.w<width*(block.left ? .30 : .49)){
     const p=prev.words.at(-1),old=prev.w-p.gap-p.w,wide=last.w+p.w+last.words[0].gap
     if(!p.gap||wide>width||old<wide*.84||/^[,.;:!?…%)\]»”]/u.test(p.tokens[0].text))break
     last.words.unshift(prev.words.pop());prev.w=old;last.w=wide
    }
   }
   if(rows.length*step>height)return null
  }
  return {rows,step,size,measure,width}
 }
 // Line count cannot decrease as the font grows. Re-measure at the chosen
 // size so that wrapping and painting use the same font on each device.
 let lo=11,hi=43,best=null
 while(lo<=hi){
  const mid=(lo+hi)>>1,plan=layout(mid)
  if(plan){best=plan;lo=mid+1}else hi=mid-1
 }
 if(!best){
  g.font='500 34px Alegreya,Georgia,serif'
  g.fillText(({en:'Text too long for the card',it:'Testo troppo lungo per la carta'})[lang]||'Texte trop long pour le cadre',500,(top+bottom)/2)
  return {overflow:true,small:true}
 }
 const {rows,size,step,measure,width}=best
 setFont(size)
 let y=top+(height-rows.length*step)/2+size*.87
 g.textAlign='left'
 for(const row of rows){
  let x=500-(row.left?width:row.w)/2
  let strikeEnd=null
  for(const [i,p] of row.words.entries()){
   if(i)x+=p.gap
   for(const t of p.tokens){
    const im=symbol(t),w=measure(t)
    if(im)drawContain(g,im,x+w/2,y-size*.34,w,size)
    else g.fillText(t.text,x,y)
    if(t.tags.includes('s')){
     const start=strikeEnd??x
     strikeEnd=x+w
     g.fillRect(start,y-size*.29,strikeEnd-start,Math.max(1,size*.052))
    }else strikeEnd=null
    x+=w
   }
  }
  y+=step
 }
 g.textAlign='center'
 return {overflow:false,small:size<23,lines:rows.length,fontSize:Math.round(108*size)/100}
}
async function compose(c,compact=false){
 await preparePrintedSymbols()
 const m=isM(c),t=txt(c),[l,r]=c.colors,gem=Math.max(0,Math.min(50,Math.round(c.points/5)*5))
 const [,a,f1,f2,j,...symbols]=await Promise.all([fontsReady,loadImg(artSrc(c)),loadImg(ASSETS[frameKey(m,l)]),r?loadImg(ASSETS[frameKey(m,r)]):null,loadImg(ASSETS['p'+gem]),...codes.map(k=>loadImg(m?ASSETS['s'+k]:costSrc(k))),...codes.map(k=>loadImg(ASSETS['s'+k])),...codes.map(k=>loadImg(costSrc(k)))])
 const el=canvas(),g=el.getContext('2d')
 g.imageSmoothingQuality='high'
 // Printed source cards already share the frame coordinates. Keep the
 // original registration unless the author explicitly cropped the artwork.
 const original=!c.image&&ART[c.art]&&(c.zoom??1)===1&&(c.x??50)===50&&(c.y??50)===50
 if(original){
  g.drawImage(a,119*a.width/1000,174*a.height/1400,762*a.width/1000,605*a.height/1400,119,174,762,605)
 }else{
  const src=c.image?[0,0,1,1]:[.134,.148,.732,.393]
  const [x,y,w,h]=src.map((v,i)=>v*(i%2?a.height:a.width))
  const scale=Math.max(762/w,605/h)*(c.zoom||1),ww=762/scale,hh=605/scale
  g.drawImage(a,x+(w-ww)*((c.x??50)/100),y+(h-hh)*((c.y??50)/100),ww,hh,119,174,762,605)
 }
 band(g,l==='T'?pearlFrame(f1,m):f1,r==='T'?pearlFrame(f2,m):f2)
 tonePaper(g,m,l,r)
 g.textAlign='center';g.fillStyle='#130b08'
 const title=t.name.normalize('NFC').toUpperCase()||'SANS TITRE'
 // Measure the shaped title once, including Volute's alternate letters and accents.
 g.save()
 g.font='72px Volute,Georgia,serif'
 const ink=g.measureText(title)
 const inkWidth=ink.actualBoundingBoxLeft+ink.actualBoundingBoxRight
 const inkHeight=ink.actualBoundingBoxAscent+ink.actualBoundingBoxDescent
 const scaleTitle=Math.min(1,636/(.97*Math.max(ink.width,inkWidth)),74/inkHeight)
 const sz=72*scaleTitle
 g.translate(500,146)
 g.scale(.97*scaleTitle,scaleTitle)
 g.shadowColor='#48210e48';g.shadowBlur=4;g.shadowOffsetY=3;g.fillStyle='#170f0b'
 g.fillText(title,(ink.actualBoundingBoxLeft-ink.actualBoundingBoxRight)/2,(ink.actualBoundingBoxAscent-ink.actualBoundingBoxDescent)/2)
 g.restore()
 const kind=typeName(c)+(m&&t.sub.trim()?' '+t.sub.trim():'')
 let fs=46
 do{g.font=`400 ${fs}px Georgia,serif`;fs--}while(fs>19&&g.measureText(kind).width>730)
 g.save();g.shadowColor='rgba(0,0,0,.85)';g.shadowBlur=5;g.shadowOffsetY=2;g.fillStyle='#fff9d8'
 g.fillText(kind,500,793+fs*.37,733);g.restore()
 g.save()
 const flags=drawRules(g,t.effect,m,symbols.slice(7),c.lang)
 g.restore()
 // Match the printed spacing, including the narrower red drops.
 const room=700/Math.max(1,c.symbols.length)
 const pitch=Math.min(m?(/^R+$/.test(c.symbols)?78:88):84,room)
 ;[...c.symbols].forEach((k,i)=>{
  const box=m?Math.min(k==='G'?90:94,room):pitch
  drawContain(g,symbols[codes.indexOf(k)],500+(i-(c.symbols.length-1)/2)*pitch,m?1179:884,box,box)
 })
 if(m){
  drawGem(g,j,gem)
  g.save();g.font='bold 54px Cambria,"Times New Roman",serif';g.fillStyle='#fff7e2';g.strokeStyle='#170f0b';g.lineWidth=2.7
  g.shadowColor='#000';g.shadowBlur=3.5;g.shadowOffsetY=3;const metrics=g.measureText(String(c.points)),baseline=1273+(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2
  const numeralWidth=Math.min(84,String(c.points).length*28)
  g.strokeText(c.points,889,baseline,numeralWidth);g.fillText(c.points,889,baseline,numeralWidth);g.restore()
 }
 g.save();g.textAlign='left';g.fillStyle='#fff7e6'
 const set=c.setId||'atelier',number=c.number||'–',total=c.setTotal?'/'+c.setTotal:''
 let cursor=126
 if(Object.hasOwn(EDITION_MARKS,set)){
  const mark=await loadImg(EDITION_MARKS[set])
  g.filter='brightness(0) invert(1) sepia(.24)'
  drawContain(g,mark,98,1316,33,33);g.filter='none'
 }else{
  g.font='bold 22px Bricolage';const code=c.setCode||'AT'
  g.fillText(code,86,1324,143);cursor=98+Math.min(143,g.measureText(code).width)
 }
 g.font='23px Cambria,Georgia,serif';g.strokeStyle=g.fillStyle;g.lineWidth=.2
 const line=number+total+(c.artist?' - art by '+c.artist:'')
 g.strokeText(line,cursor,1324,685-cursor);g.fillText(line,cursor,1324,685-cursor)
 g.restore()
 // The site applies the chosen rarity as a live layer above the printed face.
 const view=compact?compactFace(el,m):el
 return {view,flags:{...flags,title:sz<41,unknown:/[^0-9?()&A-ZÀÁÂÄÃÆÇÈÉÊËÌÍÎÏÑÒÓÔÖŒÙÚÛÜŸ!’,.' :\-]/u.test(title)}}
}
function compactFace(img,m){
 const top=m?830:927,base=m?1114:1289
 const view=canvas(1000,top+1400-base),ctx=view.getContext('2d')
 const h=img.height/1400
 ctx.drawImage(img,0,0,img.width,top*h,0,0,1000,top)
 ctx.drawImage(img,0,base*h,img.width,(1400-base)*h,0,top,1000,1400-base)
 return view
}
return {compactFace,$,$$,langs,names,types,codes,emojis,esc,txt,label,typeName,isM,normalize,clone,uid,artSrc,loadImg,canvas,fontsReady,compose,effectTokens,symbol:(type,key)=>type==='P'?ASSETS['s'+key]:costSrc(key)}
}
