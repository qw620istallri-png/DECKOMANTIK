'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const tournament=require('../js/tournament-core.js')
require('../data/cards-data.js')
require('../data/extensions-data.js')
require('../data/visuels-localises.js')
const all=[...DECKOMANTIK_CARDS,...DECKOMANTIK_INNER_DESERTS_CARDS]
const byName=new Map(all.map(c=>[c.name,c]))
const normalize=x=>String(x||'').replace(/\r/g,'').trim()
test('Workshop, official descriptions and local images agree for both sets',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../atelier/assets/BASE.js'),'utf8')
 const rows=new Map(JSON.parse(source.replace(/^const BASE=/,'').replace(/;\s*$/,'')).map(c=>[c.id,c]))
 assert.equal(rows.size,450)
 for(const c of all){
  const copy=rows.get(c.id)
  assert(copy,c.id)
  assert.equal(copy.points,c.points,c.id)
  for(const lang of ['en','it','fr']){
   const master=lang==='en'?c:c.translations[lang]
   const printed=copy.texts[lang]
   assert.equal(normalize(printed.name),normalize(master.name),c.id)
   assert.equal(normalize(printed.sub),normalize(master.subType),c.id)
   assert.equal(normalize(printed.effect),normalize(master.effect),c.id)
   const image=master.image||'assets/locales/full/'+DK_LOCAL_FACES[lang]?.[c.id]
   assert(fs.existsSync(path.join(__dirname,'..',image)),image)
  }
 }
})
test('Beta errata take precedence over printed images',()=>{
 assert.match(byName.get('Deviate').effect,/^Lose 5 points/)
 assert.match(byName.get('Deviate').translations.fr.effect,/^Perdez 5 points/)
 for(const name of ['Karma Bro','Kaos Bro']){
  assert.match(byName.get(name).effect,/1 or (?:a )?6/)
  assert.match(byName.get(name).translations.it.effect,/1 o 6/)
 }
 assert.match(byName.get('Atavic Introspection').translations.fr.effect,/un même Limbo/)
})
test('Kox adds 50 to the main deck limit only once, custom cards are ineligible for tournaments',()=>{
 const kox=byName.get('Kox, the Amoral')
 assert.equal(kox.points,0)
 const cards=new Map([[kox.id,kox],['fixture',{name:'Fixture',points:550}]])
 const check=(main,side=[])=>tournament.validateDeck({groups:[{kind:'deck',cardIds:main},{kind:'sideboard',cardIds:side}]},tournament.rules('lucca'),cards).issues.map(i=>i.code)
 assert(!check(['fixture',kox.id]).includes('deckPoints'))
 assert(check(['fixture'],[kox.id]).includes('deckPoints'))
 cards.get('fixture').points=551
 assert(check(['fixture',kox.id]).includes('deckPoints'))
 cards.get('fixture').creation={}
 assert(check([kox.id],['fixture']).includes('customCards'))
})
