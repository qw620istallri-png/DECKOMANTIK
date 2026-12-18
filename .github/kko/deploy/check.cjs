const fs=require('node:fs'),path=require('node:path')
const root='https://kartomantik-assets.pages.dev/',out=process.argv[2]
const sample=['catalog.json','cards/full/it/inner-deserts-126.webp','cards/full/fr/inner-deserts-134.webp','cards/thumb/en/6jz7otalrdq0q8u_en.webp']
async function check(file){
 const expected=fs.readFileSync(path.join(out,file))
 for(let i=0;i<12;i++){
  const r=await fetch(root+file+'?check='+Date.now(),{signal:AbortSignal.timeout(20000)})
  if(r.ok&&r.headers.get('access-control-allow-origin')==='*'&&expected.equals(Buffer.from(await r.arrayBuffer())))return
  await new Promise(resolve=>setTimeout(resolve,5000))
 }
 throw Error('Check deployment: '+file)
}
Promise.all(sample.map(check)).then(()=>console.log('Public catalog and en/fr/it checks passed'))
