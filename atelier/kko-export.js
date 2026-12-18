'use strict'
// Send only printed data from the pinned revision, never the draft, history or private notes.
async function compactWorkshopArt(source){
   const image=new Image()
   image.src=source;await image.decode()
   const canvas=document.createElement('canvas'),scale=Math.min(1,560/Math.max(image.width,image.height))
   canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale))
   canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
   return canvas.toDataURL('image/webp',.74)
}
async function workshopDeck(payload){
 const selected=new Set(payload.groups.filter(g=>g.kind!=='maybeboard').flatMap(g=>g.cardIds))
 const customCards={},packed=DeckTransfer.pack([{groups:payload.groups.filter(g=>g.kind!=='maybeboard')}]).customCards
 for(const id of selected){
  if(!id.startsWith('dkc_'))continue
  const card=byId.get(id)?.creation
  if(!card)throw Error(id)
  const data={...packed[id]}
  if(card.image){
   data.image=await compactWorkshopArt(card.image)
   if(!data.image.startsWith('data:image/webp;')||data.image.length>260000)throw Error(id)
  }
  customCards[id]=data
  if(card.rarity&&card.rarity!=='common')payload.cardRarities[id]=card.rarity
 }
 if(!Object.keys(customCards).length)return payload
 payload.groups=payload.groups.filter(g=>g.kind!=='maybeboard')
 payload.customCards=customCards
 payload.formatVersion=2
 return payload
}
async function exportDeckForKko(){
 if(!state)return
 const message=(fr,en,it)=>({fr,en,it}[language]||fr)
 try{
  const payload=await workshopDeck(kkoDeckPayload())
  if(!payload.customCards){await copyTextValue(JSON.stringify(payload,null,2));toast(t('kkoExported'));return}
  const text=JSON.stringify(payload),blob=new Blob([text],{type:'application/json'})
  if(blob.size>880000){toast(message('Deck trop lourd pour KKO. Réduisez les illustrations personnelles.','Reduce custom artwork to fit the KKO size limit.','Riduci le illustrazioni personali per KKO.'));return}
  downloadBlob(blob,(state.name||'deck').replace(/[^a-z0-9]+/gi,'-').toLowerCase()+'.kko.json')
  try{await copyTextValue(text)}catch{return toast(message('Fichier KKO téléchargé.','KKO file downloaded.','File KKO scaricato.'))}
  toast(message('Deck KKO téléchargé et copié.','KKO deck downloaded and copied.','Mazzo KKO scaricato e copiato.'))
 }catch(e){toast(message('Export KKO impossible. Vérifiez les cartes et leurs images.','Check your cards and artwork before exporting.','Verifica le carte e le illustrazioni.'))}
}
