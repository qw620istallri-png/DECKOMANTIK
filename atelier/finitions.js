'use strict'
const rarities={common:'Normale',foil:'Foil',silver:'Argent',gold:'Or',desert:'Désert',galaxy:'Galaxie',void:'Néant',zen:'Zen','common-glitter':'Scintillante','foil-glitter':'Foil scintillant','silver-glitter':'Argent scintillant','gold-glitter':'Or scintillant','desert-glitter':'Désert scintillant'}
// A pentagonal recess for the new Transcendent Will cost. The raised power stays intact.
const costT='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
 <defs>
  <linearGradient id="rim" x2=".45" y2="1"><stop stop-color="#1b1018"/><stop offset=".45" stop-color="#422836"/><stop offset=".65" stop-color="#d2aab8"/><stop offset=".94" stop-color="#fffaf4"/><stop offset="1" stop-color="#ad8c9c"/></linearGradient>
  <linearGradient id="well" x2=".38" y2="1"><stop stop-color="#060609"/><stop offset=".62" stop-color="#151018"/><stop offset="1" stop-color="#4f3849"/></linearGradient>
  <linearGradient id="light" x2=".4" y2="1"><stop stop-color="#392330"/><stop offset="1" stop-color="#956576"/></linearGradient>
 </defs>
 <path d="M80 5 156 84 127 151H33L4 84Z" fill="url(#rim)" stroke="#836574" stroke-width="1.7" stroke-linejoin="round"/>
 <path d="M80 12 150 85 123 144H37L10 85Z" fill="url(#well)" stroke="#2b1825" stroke-width="2.4"/>
 <path d="M16 95Q67 51 142 77L149 85 123 143H37Z" fill="url(#light)"/>
 <path d="M10 87 36 146H124L150 87" stroke="#f8e9f1" stroke-width="2" fill="none" opacity=".85"/>
</svg>`)
const costSrc=k=>k==='T'&&!ASSETS.cT?.startsWith('data:image/png')?costT:ASSETS['c'+k]
const nacre=new WeakMap()
function pearlFrame(img,manifestation){
 if(nacre.has(img))return nacre.get(img)
 const layer=document.createElement('canvas'),ctx=layer.getContext('2d')
 layer.width=1000;layer.height=1400
 ctx.drawImage(img,0,0,1000,1400)
 const pixels=ctx.getImageData(0,0,1000,1400),d=pixels.data
 for(let y=0;y<1400;y++)for(let x=0;x<1000;x++){
  const i=4*(y*1000+x),r=d[i],v=d[i+1],b=d[i+2]
  if(v<45||d[i+3]===0||y<230&&x>135&&x<865)continue
  if(!manifestation&&y>740&&v>100){
   // Full width, right through the bottom of the parchment. Preserve the edge engravings.
   const band=y>=822&&y<=929
   const value=band?173+(v-142)*.68:224+(v-185)*.48
   const z=Math.min(248,value+Math.sin(x*.021+y*.012)*Math.cos(y*.037-x*.011)*3)
   const mix=Math.min(1,(v-100)/42)
   for(const [ch,target] of [z+7,z-(band?10:4),z+(band?1:-3)].entries())d[i+ch]+=(target-d[i+ch])*mix
  }else if(manifestation&&y>749&&y<1270&&v>134&&x>65&&x<935){
   const z=Math.min(250,193+(v-134)*.47)
   const f=Math.sin(x*.021+y*.012)*Math.cos(y*.037-x*.011)
   d[i]=z+6+4*f;d[i+1]=z-3-3*f;d[i+2]=z-5+2*f
  }else if(r>v&&r>b){
   d[i]=r+12;d[i+1]=v+13;d[i+2]=b+14
  }
 }
 ctx.putImageData(pixels,0,0);nacre.set(img,layer);return layer
}
function drawGem(g,j,n){
 g.save()
 g.filter='saturate(149%) contrast(111%) brightness(1.065)'
 g.drawImage(j,829.08,1204.85,120.87,139.53);g.filter='none'
 g.beginPath();g.moveTo(889,1212);g.lineTo(944,1275);g.lineTo(889,1338);g.lineTo(835,1275);g.closePath();g.clip()
 const shine=g.createLinearGradient(842,1224,920,1325)
 shine.addColorStop(0,'#ffffff95');shine.addColorStop(.43,'#fff0');shine.addColorStop(.66,'#24042a15');shine.addColorStop(1,'#180b2840')
 g.fillStyle=shine;g.fillRect(830,1205,122,142)
 g.restore()
}
let fittedSymbols
function preparePrintedSymbols(){
 // Normalise the painted height, preserving proportions and a shared optical centre.
 return fittedSymbols??=Promise.all([...('GBPYRHT')].flatMap(k=>['s','c'].map(async prefix=>{
  const key=prefix+k,im=new Image()
  im.src=prefix==='c'&&k==='T'?costT:ASSETS[key]
  await im.decode()
  const layer=document.createElement('canvas')
  layer.width=im.width;layer.height=im.height
  const g=layer.getContext('2d')
  g.drawImage(im,0,0)
  const pixels=g.getImageData(0,0,im.width,im.height).data
  let a=im.width,b=im.height,c=0,d=0
  for(let i=3;i<pixels.length;i+=4)if(pixels[i]>48){
   const x=(i>>2)%im.width,y=Math.floor((i>>2)/im.width)
   a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)
  }
  layer.width=layer.height=160
  const scale=138/(d-b+1)
  g.imageSmoothingQuality='high'
  g.drawImage(im,80-(a+c+1)*scale/2,80-(b+d+1)*scale/2,im.width*scale,im.height*scale)
  ASSETS[key]=layer.toDataURL()
 }))).catch(err=>{fittedSymbols=null;throw err})
}
