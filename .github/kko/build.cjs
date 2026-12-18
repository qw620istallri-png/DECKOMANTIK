// Public output is assembled from an explicit list. Never deploy a checkout or user files.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const assert=require('node:assert/strict')
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const repo=path.resolve(__dirname,'../..'),out=path.resolve(process.argv[2]||'out')
const approved=require('./approved.json'),shared=require('./shared.json')
const local=(...p)=>path.join(__dirname,...p)
const assets=path.resolve(process.env.KKO_ASSETS||local('assets'))
const templates=JSON.parse(fs.readFileSync(path.join(assets,'reference.json'),'utf8'))
require(path.join(repo,'data/cards-data.js'))
require(path.join(repo,'data/extensions-data.js'))
const all=new Map([...DECKOMANTIK_CARDS,...DECKOMANTIK_INNER_DESERTS_CARDS].map(c=>[c.id,c]))
assert.equal(Object.keys(approved).length,450)
assert.equal(Object.keys(shared).length,492)
if(fs.existsSync(out)&&fs.readdirSync(out).length)throw Error('Use an empty output directory')
const sha=b=>crypto.createHash('sha256').update(b).digest('hex')
function write(rel,b){
 const dst=path.join(out,rel)
 fs.mkdirSync(path.dirname(dst),{recursive:true})
 fs.writeFileSync(dst,b)
}
const sprites=new Map()
for(const [key,rel] of Object.entries(shared)){
 assert.match(rel,/^v1\/[a-f0-9]{20}\/[\w-]+\.(png|webp)$/)
 const b=fs.readFileSync(path.join(assets,'common',rel))
 assert.equal(sha(b).slice(0,20),rel.split('/')[1])
 write(rel,b)
 sprites.set(key,path.join(assets,'common',rel))
}
for(const name of ['404.html','index.html','_headers'])write(name,fs.readFileSync(local('common',name)))
const keys={phlegmatic:'G',vitreous:'B',melancholic:'P',capricious:'Y',choleric:'R',transcendent:'T',hollow:'H'}
const jobs=[],catalog={}
for(const [id,[setId,n]] of Object.entries(approved)){
 const c=all.get(id),beta=setId==='beta'
 assert.match(id,/^[a-zA-Z0-9_-]+$/)
 assert(['beta','inner-deserts'].includes(setId)&&c&&Number(c.setNumber||c.collectionNumber)===n&&setId===(c.setId||'beta'),id)
 assert(sprites.has('workshop/art/'+id+'.webp'))
 const symbols=c.powerCost.replace(/[{}]/g,'')
 const colors=[...new Set([...symbols,...c.temperaments.map(k=>keys[k])])]
 assert(colors.length>=1&&colors.length<=2&&colors.every(x=>x&&'GBPYRHT'.includes(x)))
 catalog[id]={}
 for(const lang of ['en','it','fr']){
  const t=lang==='en'?c:c.translations[lang]
  assert(t?.name?.trim()&&(!c.effect||t.effect?.trim()),id+' '+lang)
  let src=t.image
  if(src?.includes('Missing_Card'))src=null
  let native
  if(src){
   assert.match(src,/^(cards(-it|-fr)?|assets\/Desert\/cards(-it|-fr)?)\/[\w.-]+\.webp$/)
   native=path.join(repo,src)
  }else if(lang==='it'&&!beta)native=path.join(assets,'it',id+'.webp')
  if(!native&&lang!=='fr')throw Error('Missing official image '+id+' '+lang)
  const print={id,art:id,number:String(n),setId,setTotal:beta?300:150,setCode:beta?'BETA':'ID',artist:c.artist,type:c.type,points:c.points,colors,symbols,lang,texts:{[lang]:{name:t.name,effect:(t.effect||'').replace(/\r/g,''),sub:t.subType||''}}}
  // Use the reviewed French original render while all of its inputs are unchanged.
  const baseline=templates[id]
  const reviewed=!native&&lang==='fr'&&baseline?.typography==='volute-0.2-alegreya-500-shadow'&&baseline.input===sha(JSON.stringify(print))&&
   baseline.art===shared['workshop/art/'+id+'.webp']&&process.env.RERENDER!=='true'
  if(reviewed){
   native=path.join(assets,'fr',id+'.webp')
   assert.equal(sha(fs.readFileSync(native)),baseline.full)
  }
  jobs.push({print,native,reviewed})
 }
}
async function run(){
 const browser=await pw.chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
 try{
  const page=await browser.newPage()
  // Resolve the very same public sprites offline. No external service or secret is used to render.
  const engine=local('engine')
  const allowed=new Set([...sprites.keys(),'workshop/renderer.js','index.html','workshop.css','workshop/Volute.woff2','workshop/Alegreya.woff2','workshop/bricolage-grotesque-latin.woff2'])
  await page.route('**/*',route=>{
   const url=new URL(route.request().url()),rel=url.pathname.slice(1)
   if(url.origin!=='http://kko.local'||!allowed.has(rel))return route.abort()
   return route.fulfill({path:sprites.get(rel)||path.join(engine,rel)})
  })
  await page.goto('http://kko.local/index.html')
  await page.evaluate(async()=>{await workshopRenderer.fontsReady;for(const font of ['42px Volute','500 40px Alegreya'])if(!(await document.fonts.load(font)).length)throw Error('Missing font '+font)})
  for(let i=0;i<jobs.length;i+=6){
   const group=jobs.slice(i,i+6)
   const results=await page.evaluate(async group=>Promise.all(group.map(async ({print,src})=>{
    let face,full
    if(src){
     face=new Image();face.src='data:image/webp;base64,'+src;await face.decode()
     if(face.width<400||Math.abs(face.height/face.width-1.4)>.06)throw Error('Dimensions '+print.id+' '+face.width+'x'+face.height)
    }else{
     const {flags,view}=await workshopRenderer.compose(print)
     if(flags.overflow||flags.unknown)throw Error(print.id+' '+JSON.stringify(flags))
     face=view
    }
    function encode(w,h,q){
     const cv=document.createElement('canvas');cv.width=w;cv.height=h
     const g=cv.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(face,0,0,w,h)
     const data=cv.toDataURL('image/webp',q).split(',')[1];cv.width=0;return data
    }
    if(!src)full=encode(800,1120,.90)
    const thumb=encode(224,314,.80)
    if(!src)face.width=0
    return {full,thumb}
   })),group.map(({print,native})=>({print,src:native?fs.readFileSync(native,'base64'):null})))
   for(const [j,{print:{id,lang},native}] of group.entries()){
    const full=native?fs.readFileSync(native):Buffer.from(results[j].full,'base64')
    const thumb=Buffer.from(results[j].thumb,'base64')
    for(const [size,b] of Object.entries({full,thumb})){
     assert(b.length>1000&&b.length<25000000&&b.toString('ascii',8,12)==='WEBP')
     write('cards/'+size+'/'+lang+'/'+id+'.webp',b)
    }
    catalog[id][lang]={official:!!native&&!group[j].reviewed,version:sha(full).slice(0,16)}
   }
   if((i+6)%150===0)console.log(i+6,'faces with thumbnails')
  }
  write('catalog.json',JSON.stringify({schema:1,cards:catalog}))
  const files=fs.readdirSync(out,{recursive:true}).filter(f=>fs.statSync(path.join(out,f)).isFile())
  assert.equal(files.length,3196)
  console.log('Verified',files.length,'files')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
