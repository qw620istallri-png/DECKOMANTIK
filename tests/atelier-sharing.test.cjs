'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')

function fixture(){
 const byId=new Map()
 const context=vm.createContext({byId,clone:structuredClone})
 for(const file of ['exemple','echange','transfert','kko-export']){
  const name=path.join(__dirname,'../atelier/'+file+'.js')
  vm.runInContext(fs.readFileSync(name,'utf8'),context,{filename:name})
 }
 const {exampleTexts,packet,DeckTransfer,workshopDeck}=vm.runInContext(`
  const {exampleTexts,withoutStarterTranslations}=DKStarter
  ;({exampleTexts,packet,DeckTransfer,workshopDeck})`,context)
 const card={id:'legacy',revision:'r1',version:1,lang:'fr',number:'004',note:'private',
  texts:{...structuredClone(exampleTexts),en:{name:'North',sub:'of Sky',effect:'Draw one.'}},
  autoText:{en:{sub:'it'},it:{name:'fr'}}}
 byId.set('dkc_r1',{creation:card})
 return {card,packet,DeckTransfer,workshopDeck}
}

test('Card and link payloads exclude untouched examples while backups keep the original',()=>{
 const {card,packet}=fixture()
 const original=structuredClone(card)
 const shared=packet([card]).cards[0]
 assert.deepEqual(shared.texts,{en:card.texts.en})
 assert.equal(shared.lang,'en')
 assert.equal(shared.autoText,undefined)
 assert.equal(shared.note,undefined)
 assert.equal(shared.revision,card.revision)
 assert.deepEqual(packet([card],true).cards[0],original)
 assert.deepEqual(card,original)
})

test('Selection export keeps a translation with just one edited field',()=>{
 const {card,packet}=fixture()
 const edited=structuredClone(card)
 edited.texts.fr.sub='du Nord'
 const items=packet([card,edited]).cards
 assert.deepEqual(Object.keys(items[0].texts),['en'])
 assert.deepEqual(items[1].texts,{en:card.texts.en,fr:edited.texts.fr})
 assert.equal(items[1].lang,'fr')
})

test('Deck shares and KKO export use the same cleaned, pinned revision',async()=>{
 const {card,DeckTransfer,workshopDeck}=fixture()
 const deck={groups:[{kind:'main',cardIds:['dkc_r1']}],cardRarities:{}}
 const before=DeckTransfer.fingerprint(card)
 for(const pack of [DeckTransfer.pack([deck]),await workshopDeck(deck)]){
  const v=pack.customCards.dkc_r1
  assert.deepEqual(Object.keys(v.texts),['en'])
  assert.equal(v.texts.en.name,'North')
  assert.equal(v.lang,'en')
  assert.equal(v.revision,card.revision)
 }
 assert.equal(DeckTransfer.fingerprint(card),before)
})

test('Sharing keeps real translations and their auto-translation sources',()=>{
 const {card,packet}=fixture()
 card.texts.fr.name='Nord'
 card.autoText={fr:{name:'en',sub:'it'}}
 const shared=packet([card]).cards[0]
 assert.deepEqual(shared.autoText,{fr:{name:'en'}})
 assert.deepEqual(shared.texts.fr,card.texts.fr)
 card.texts.it.effect='Pesca due carte.'
 assert.deepEqual(packet([card]).cards[0].texts,card.texts)
})
