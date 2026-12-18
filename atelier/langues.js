'use strict'
const siteKey='deckomantik-decks-v1'
function sitePrefs(){try{return JSON.parse(localStorage.getItem(siteKey))?.settings||{}}catch{return {}}}
const nativePrefs=sitePrefs(),siteLang=new URLSearchParams(location.search).get('site')
let uiLang=[siteLang,nativePrefs.language,localStorage.getItem('dka-ui')].find(l=>langs.includes(l))||'fr'
document.documentElement.lang=uiLang
if(['cream','dark','light'].includes(nativePrefs.theme))theme=nativePrefs.theme
$('#uiLang').value=uiLang
$('#uiLang').hidden=false
$('.fileTools .search').insertAdjacentHTML('afterbegin',icon('search'))
function switchUI(lang,save=true){
 if(!langs.includes(lang)||lang===uiLang)return
 try{
  if(save){
   const data=JSON.parse(localStorage.getItem(siteKey)||'null')
   if(data?.settings&&data.settings.language!==lang){data.settings.language=lang;localStorage.setItem(siteKey,JSON.stringify(data))}
   localStorage.setItem('dka-ui',lang)
  }
  // An entry link may override the initial locale. Drop only that parameter.
  if(siteLang){
   const url=new URL(location.href)
   url.searchParams.delete('site')
   history.replaceState(history.state,'',url.href)
  }
 }catch(e){$('#uiLang').value=uiLang;notice(e.message);return}
 uiLang=lang
 $('#uiLang').value=lang
 document.documentElement.lang=lang
 translateInterface()
}
$('#uiLang').onchange=e=>switchUI(e.target.value)
addEventListener('storage',e=>{
 if(e.key===siteKey||e.key==='dka-ui')switchUI(sitePrefs().language||localStorage.getItem('dka-ui'),false)
})
document.documentElement.dataset.accent=nativePrefs.accent||'teal'
document.documentElement.dataset.theme=theme
const dictionary=new Map(`Atelier|Workshop|Laboratorio
Bibliothèque modifiée dans un autre onglet. Fermez cette fenêtre et réessayez.|Library changed in another tab. Close this dialog and try again.|Libreria modificata in un’altra scheda. Chiudi questa finestra e riprova.
Édition|Edit|Modifica
Carte actuelle|Current card|Carta corrente
Plusieurs cartes|Multiple cards|Più carte
Accueil|Home|Home
Carte utilisée dans un deck. Archivez-la pour préserver le deck.|Card used in a deck. Archive it to preserve the deck.|Carta in uso in un mazzo. Archiviala per conservare il mazzo.
Extension|Set|Espansione
Nouvelle extension…|New set…|Nuova espansione…
ID d’extension|Set ID|ID espansione
Code court|Short code|Codice breve
Total de cartes|Total cards|Totale carte
Conserver les numéros du fichier|Use numbers from the file|Mantieni i numeri del file
Numéro de carte|Card number|Numero carta
Premier numéro|First number|Primo numero
Numéros repris de la colonne ID|Numbers from the ID column|Numeri dalla colonna ID
Extension et numéros|Set and numbers|Espansione e numeri
Laissez le numéro vide pour utiliser le premier numéro libre. La référence apparaît en bas à gauche de la carte.|Leave the number blank for the first available number. The reference appears at the bottom left.|Lascia vuoto per il primo numero disponibile. Il riferimento appare in basso a sinistra.
Le rapprochement utilise l’extension et le numéro de carte. Les mises à jour sont à confirmer.|Cards are matched by set and number. Confirm updates before import.|Le carte sono associate per espansione e numero. Conferma gli aggiornamenti prima di importare.
Cette référence est déjà utilisée.|This reference is taken.|Questo riferimento è già in uso.
Renseignez l’ID d’extension.|Enter a set ID.|Inserisci l’ID espansione.
Numéro de carte invalide.|Invalid card number.|Numero carta non valido.
Numéro supérieur à la taille de l’extension.|Number exceeds the set size.|Numero superiore al totale dell’espansione.
ID d’extension invalide.|Invalid set ID.|ID espansione non valido.
Code court invalide ou réservé.|Invalid or reserved short code.|Codice breve non valido o riservato.
Code court déjà utilisé.|Short code already taken.|Codice breve già utilizzato.
Taille de série invalide.|Invalid set size.|Totale carte non valido.
Ligne|Row|Riga
Ligne des titres|Header row|Riga delle intestazioni
Langue par défaut|Default language|Lingua predefinita
Destination|Destination|Destinazione
Numérotation|Numbering|Numerazione
Numéros du fichier|File numbers|Numeri del file
Numéros du catalogue DK|DK catalogue numbers|Numeri del catalogo DK
À partir d’un numéro|Start at a number|Parti da un numero
Masquée|Hidden|Nascosto
Colonnes|Columns|Colonne
Redétecter|Detect again|Rileva di nuovo
Ignorer|Ignore|Ignora
Colonnes ambiguës|Ambiguous columns|Colonne ambigue
À associer|Map these fields|Campi da associare
Texte non associé. Vérifiez les colonnes.|Card text unassigned. Check the columns.|Testo non associato. Controlla le colonne.
Sélectionnez une feuille.|Select a worksheet.|Seleziona un foglio.
Choisissez les numéros du fichier ou une nouvelle séquence.|Use file numbers or start a new sequence.|Usa i numeri del file o una nuova sequenza.
Aucune carte détectée.|No cards found.|Nessuna carta trovata.
cartes détectées|cards found|carte trovate
carte détectée|card found|carta trovata
erreurs|errors|errori
erreur|error|errore
à vérifier|to check|da controllare
Les numéros du fichier diffèrent du catalogue DK.|File numbers differ from the DK catalogue.|I numeri del file sono diversi dal catalogo DK.
Les cartes seront numérotées dans l’ordre du classeur.|Cards will be numbered in workbook order.|Le carte seguiranno l’ordine del file.
Correspondance par nom et type de carte.|Matched by card name and type.|Corrispondenza per nome e tipo di carta.
Les traductions sont regroupées par ID.|Translations are grouped by ID.|Le traduzioni vengono raggruppate per ID.
Retour aux colonnes|Back to columns|Torna alle colonne
Le classeur est vide.|The workbook is empty.|Il file è vuoto.
Formule sans résultat ou erreur Excel.|Missing formula result or Excel error.|Formula senza risultato o errore Excel.
Coût vide à vérifier|Check empty cost|Controlla il costo vuoto
ID manquant.|Missing ID.|ID mancante.
Type inconnu|Unknown type|Tipo sconosciuto
Colonne manquante|Missing column|Colonna mancante
Valeurs contradictoires.|Conflicting values.|Valori in conflitto.
Points à vérifier|Check points|Controlla i punti
Langue à préciser|Choose a language|Specifica la lingua
Nom manquant|Missing name|Nome mancante
ID et langue en double|Duplicate ID and language|ID e lingua duplicati
Puissance / Coût|Power / Cost|Forza / Costo
Couleur inconnue|Unknown colour|Colore sconosciuto
Puissance ou coût à vérifier|Check power or cost|Controlla forza o costo
Modèle de traduction vierge · XLSX|Blank translation template · XLSX|Modello di traduzione vuoto · XLSX
Une ligne par langue. Reprenez le même ID pour les traductions d’une carte.|Use one row per language and the same ID for all translations of a card.|Usa una riga per lingua e lo stesso ID per tutte le traduzioni di una carta.
Sans ID, choisissez « À partir d’un numéro ».|Without an ID, choose “Start at a number”.|Senza ID, scegli “Parti da un numero”.
Cliquez sur un nom pour ouvrir une seule feuille. Cochez plusieurs feuilles pour les réunir par ID.|Click a name to open one sheet. Tick multiple sheets to group them by ID.|Fai clic su un nome per aprire un solo foglio. Seleziona più fogli per unirli per ID.
La série classe vos cartes. La note reste privée dans cette bibliothèque.|Use a series to group your cards. The note stays private in this library.|La serie raggruppa le tue carte. La nota rimane privata nella biblioteca.
Manuel|Manual|Manuale
Renommer|Rename|Rinomina
Atelier de cartes|Card workshop|Laboratorio di carte
Nouvelle carte|New card|Nuova carta
Carte entière|Full card|Carta intera
Plateau KKO|KKO board|Campo KKO
Charger|Load|Carica
Importer|Import|Importa
Langue du site|Site language|Lingua del sito
Changer de thème|Change theme|Cambia tema
Agrandir la carte|Enlarge card|Ingrandisci carta
Inspecter la carte|Inspect card|Esamina la carta
Télécharger la vue en PNG|Download view as PNG|Scarica vista in PNG
Illustration|Artwork|Illustrazione
Comparer|Compare|Confronta
Carte|Card|Carta
Versions|Versions|Versioni
Annuler|Cancel|Annulla
Rétablir|Redo|Ripristina
Nom de la carte|Card name|Nome della carta
Nom de votre création|Name your card|Nome della tua creazione
Texte|Text|Testo
Langue de la carte|Card language|Lingua della carta
Rareté|Rarity|Rarità
Normale|Common|Comune
Argent|Silver|Argento
Or|Gold|Oro
Désert|Desert|Deserto
Galaxie|Galaxy|Galassia
Néant|Void|Vuoto
Scintillante|Glitter|Scintillante
Foil scintillant|Glitter foil|Foil scintillante
Argent scintillant|Glitter silver|Argento scintillante
Or scintillant|Glitter gold|Oro scintillante
Désert scintillant|Glitter desert|Deserto scintillante
Type|Type|Tipo
Sous-type|Subtype|Sottotipo
Ex. de Patience|E.g. of Patience|Es. di Pazienza
Tempéraments|Temperaments|Temperamenti
Inverser|Swap|Inverti
Bicolore|Two colours|Bicolore
Flegmatique|Phlegmatic|Flemmatico
Vitreux|Vitreous|Vitreo
Mélancolique|Melancholic|Melanconico
Capricieux|Capricious|Capriccioso
Colérique|Choleric|Collerico
Creux|Hollow|Vacuo
Transcendant|Transcendent|Trascendente
Puissance|Power|Forza
Coût|Cost|Costo
Points|Points|Punti
Texte de la carte|Card text|Testo della carta
Gras|Bold|Grassetto
Italique|Italic|Corsivo
Barré|Strikethrough|Barrato
Écrivez les effets de la carte…|Write card effects…|Scrivi gli effetti della carta…
Mots-clés|Keywords|Parole chiave
Rechercher…|Search…|Cerca…
Rechercher un mot-clé|Search keywords|Cerca una parola chiave
Mes créations|My cards|Le mie carte
Nouveau dossier|New folder|Nuova cartella
Toutes les cartes|All cards|Tutte le carte
Archives|Archive|Archivio
En cours|In progress|In corso
Aucun résultat.|No results.|Nessun risultato.
Aucune archive.|No archived cards.|Nessuna carta archiviata.
Déposez des cartes ici.|Drop cards here.|Trascina qui le carte.
Vos cartes enregistrées apparaîtront ici.|Your saved cards will appear here.|Le carte salvate appariranno qui.
Parcourir les 450 cartes|Browse all 450 cards|Sfoglia le 450 carte
Récentes|Recent|Recenti
Bibliothèque|Library|Biblioteca
Mes decks|My decks|I miei mazzi
Recherche|Search|Ricerca
Lire la carte|Read card|Leggi carta
Nouvelle|New|Nuova
Mise à jour|Update|Aggiornamento
Version supplémentaire|Additional version|Versione aggiuntiva
Puissance vide · à compléter|Missing power|Forza mancante
Conflit · variante séparée|Conflict · separate copy|Conflitto · copia separata
Carte déjà enregistrée.|Card already saved.|Carta già salvata.
Cette version est déjà enregistrée.|This version has already been saved.|Questa versione è già salvata.
Création archivée.|Card archived.|Carta archiviata.
Création restaurée.|Card restored.|Carta ripristinata.
Version reprise en brouillon. Les autres versions sont conservées.|Version loaded as draft. Other versions are preserved.|Versione caricata in bozza. Le altre versioni sono conservate.
Saisissez un nom dans la langue active.|Enter a name in the selected language.|Inserisci il nome nella lingua attiva.
Choisissez une carte.|Choose a card.|Scegli una carta.
Sélectionnez une carte.|Select a card.|Seleziona una carta.
JSON invalide. Vérifiez le contenu collé.|Invalid JSON. Check the pasted content.|JSON non valido. Controlla il contenuto incollato.
Copiez le texte sélectionné.|Copy the selected text.|Copia il testo selezionato.
Aucun envoi au serveur.|Nothing is uploaded.|Nessun invio al server.
Image intégrée à la copie locale.|Image embedded in the local copy.|Immagine integrata nella copia locale.
Raccourcissez le texte pour conserver un rendu lisible.|Shorten the text to keep the card readable.|Accorcia il testo per mantenerlo leggibile.
Non enregistrée|Unsaved|Non salvata
Brouillon|Draft|Bozza
Partager|Share|Condividi
Enregistrer|Save|Salva
Fermer|Close|Chiudi
Modifier|Edit|Modifica
Déplacer|Move|Sposta
Supprimer|Delete|Elimina
Copier|Copy|Copia
Restaurer|Restore|Ripristina
Archiver|Archive|Archivia
Sélectionner|Select|Seleziona
Dossier|Folder|Cartella
Renommer le dossier|Rename folder|Rinomina cartella
Sans dossier|Unfiled|Senza cartella
Ou nouveau dossier|Or a new folder|O nuova cartella
Nom du dossier|Folder name|Nome della cartella
Supprimer le dossier|Delete folder|Elimina cartella
Gérer le dossier|Manage folder|Gestisci cartella
Valider|Confirm|Conferma
Supprimer ce dossier et conserver ses cartes ?|Delete this folder and keep the cards?|Eliminare questa cartella conservando le carte?
Choisissez un nom de dossier unique.|Enter a unique folder name.|Scegli un nome univoco.
Supprimer la création|Delete card|Elimina carta
Toutes les versions de cette création seront supprimées définitivement.|This permanently deletes every version of this card.|Tutte le versioni saranno eliminate definitivamente.
Création supprimée.|Card deleted.|Carta eliminata.
Choisissez un second tempérament.|Choose a second temperament.|Scegli un secondo temperamento.
Donnez un nom à la carte dans la langue active.|Name the card in the selected language.|Dai un nome alla carta nella lingua selezionata.
Ajoutez au moins un symbole de puissance.|Add a power symbol.|Aggiungi un simbolo di forza.
Puissance à compléter.|Set the power.|Specifica la forza.
Texte trop long pour le cadre.|Text too long for this frame.|Testo troppo lungo per il riquadro.
Texte dense, vérifiez le zoom.|Dense text. Check the enlarged card.|Testo fitto. Verifica lo zoom.
Titre très réduit.|Small title.|Titolo molto piccolo.
Certains caractères utilisent une police de secours.|Some characters use a fallback font.|Alcuni caratteri usano un font alternativo.
Enregistrer la création|Save card|Salva carta
Série|Set|Serie
Note de version (facultative)|Version note (optional)|Nota di versione (facoltativa)
Ex. Ajustement de la puissance|E.g. power adjustment|Es. modifica della forza
Sauvegarde dans ce navigateur. Exportez un JSON pour en garder une copie ailleurs.|Saved in this browser. Export JSON to keep a separate copy.|Salvataggio nel browser. Esporta il JSON per conservarne una copia.
Remplacer le brouillon en cours ? Les modifications non enregistrées de cette carte seront perdues.|Replace this draft? Unsaved edits will be lost.|Sostituire la bozza? Le modifiche non salvate andranno perse.
Choisir une carte|Choose a card|Scegli una carta
Charger une image|Load image|Carica immagine
Visuel par défaut|Default artwork|Immagine predefinita
Visuel de remplacement|Placeholder|Segnaposto
Image personnelle|Custom image|Immagine personale
Recadrage|Crop|Ritaglio
Recentrer|Centre|Ricentra
Horizontal|Horizontal|Orizzontale
Vertical|Vertical|Verticale
Crédit de l’illustration|Artwork credit|Credito illustrazione
Nom de l’artiste|Artist name|Nome dell’artista
Historique|History|Cronologia
Les versions précédentes restent disponibles.|Previous versions remain available.|Le versioni precedenti restano disponibili.
Enregistrez la carte pour créer sa première version.|Save this card to create its first version.|Salva la carta per creare la prima versione.
Créer une copie indépendante|Make an independent copy|Crea una copia indipendente
Reprendre|Resume|Riprendi
Continuer|Continue|Continua
Comparer les cartes|Compare cards|Confronta carte
Choisir une illustration|Choose artwork|Scegli illustrazione
Illustration seule|Artwork only|Solo illustrazione
Cliquez pour copier|Click to copy|Fai clic per copiare
Nom, effet, numéro…|Name, effect, number…|Nome, effetto, numero…
Tous les types|All types|Tutti i tipi
Tous les tempéraments|All temperaments|Tutti i temperamenti
Toutes les séries|All sets|Tutte le serie
Couleur|Colour|Colore
Tout sélectionner|Select all|Seleziona tutto
Tout désélectionner|Deselect all|Deseleziona tutto
Effacer|Clear|Cancella
Exporter|Export|Esporta
Utiliser ce visuel|Use this artwork|Usa questa illustrazione
Aucune carte dans cette sélection.|No cards in this selection.|Nessuna carta nella selezione.
Afficher la suite|Show more|Mostra altre
Copie modifiable créée. La carte source est conservée.|Editable copy created. The original is unchanged.|Copia modificabile creata. L’originale è invariato.
Partager et exporter|Share and export|Condividi ed esporta
Contenu|Contents|Contenuto
Fichier JSON|JSON file|File JSON
Copier le lien|Copy link|Copia link
Copier le code|Copy code|Copia codice
Code copié|Code copied|Codice copiato
Lien copié|Link copied|Link copiato
Carte en PNG|PNG image|Carta PNG
Nom ou numéro manquant.|Missing name or number.|Nome o numero mancante.
Numéro et nom anglais à vérifier.|Check the number and English name.|Verifica il numero e il nome inglese.
Noms uniquement. Les autres champs sont repris du catalogue ou de la création existante.|Names only. Other fields come from the catalog or the existing card.|Solo nomi. Gli altri campi provengono dal catalogo o dalla carta esistente.
Restaurez ce fichier via Sauvegarde complète dans DK.|Use Full backup in DK to restore this file.|Ripristina il file tramite Backup completo in DK.
Sauvegarde des créations|Back up cards|Backup delle carte
Sauvegarde complète|Full backup|Backup completo
Excel des créateurs|Creator spreadsheet|Foglio dei creatori
Format|Format|Formato
Traduction EN/FR|EN/FR translation|Traduzione EN/FR
Toutes les langues disponibles|All available languages|Tutte le lingue disponibili
Langue|Language|Lingua
Français|French|Francese
Anglais|English|Inglese
Italien|Italian|Italiano
Exporter le classeur .xlsx|Export .xlsx workbook|Esporta foglio .xlsx
Les colonnes reprennent la structure du classeur choisi. Les illustrations et les versions restent dans le JSON.|Columns match the selected template. Artwork and versions are stored in JSON.|Le colonne seguono il modello scelto. Illustrazioni e versioni restano nel JSON.
Le JSON conserve les images intégrées. Le lien autonome contient les textes et les illustrations du catalogue. En local, transmettez le code à coller dans « Importer » sur un autre Atelier.|JSON includes embedded images. Links include only text and catalogue artwork. Offline, share the code to paste into Import in another workshop.|Il JSON include le immagini personali. Il link contiene testi e illustrazioni del catalogo. Offline, incolla il codice in Importa su un altro laboratorio.
Importer dans l’Atelier|Import into workshop|Importa nel laboratorio
Ouvrez une carte, une série, une sauvegarde JSON ou un classeur des créateurs.|Open a card, set, JSON backup or creator spreadsheet.|Apri una carta, una serie, un backup JSON o un foglio dei creatori.
Choisir un fichier|Choose file|Scegli file
JSON, XLSX et ODS · Lecture locale sans exécution des formules.|JSON, XLSX and ODS · Read locally without running formulas.|JSON, XLSX e ODS · Lettura locale senza eseguire le formule.
Code, lien de carte ou JSON|Code, card link or JSON|Codice, link della carta o JSON
Paramètres du classeur|Workbook settings|Impostazioni del foglio
Série cible|Destination set|Serie di destinazione
Langue des feuilles monolingues|Single-language sheet language|Lingua dei fogli monolingue
Détection automatique|Detect automatically|Rilevamento automatico
Textes de la carte d’exemple détectés|Sample card text detected|Testi della carta di esempio rilevati
Conserver les traductions d’exemple|Keep sample translations|Mantieni le traduzioni di esempio
Ces textes seront importés.|These texts will be imported.|Questi testi verranno importati.
Ces textes seront ignorés.|These texts will be skipped.|Questi testi verranno ignorati.
Exemple ignoré|Sample skipped|Esempio ignorato
Prévisualiser|Preview|Anteprima
Vérifier l’import|Review import|Controlla importazione
Lignes écartées|Skipped rows|Righe ignorate
Importer la sélection|Import selection|Importa selezione
Charger une copie modifiable|Load editable copy|Carica copia modificabile
Pour mettre à jour une série, réutilisez son nom. Les ID ne sont rapprochés qu’au sein de cette série.|To update a set, reuse its name. IDs are matched only within the set.|Per aggiornare una serie, riutilizza il suo nome. Gli ID sono confrontati solo nella stessa serie.`.split('\n').map(line=>{const words=line.split('|');return [words[0],words]}))
for(const forms of Object.values(names))dictionary.set(forms[0],forms)
function tr(s){
 if(uiLang==='fr'||!s)return s
 const it=uiLang==='it'
 if(dictionary.has(s))return dictionary.get(s)[langs.indexOf(uiLang)]||s
 return s.replace(/^Atelier · /,tr('Atelier')+' · ').replace(/^Officielles · /,it?'Ufficiali · ':'Official · ').replace(/^Mes créations · /,tr('Mes créations')+' · ')
 .replace(/^Brouillon · /,tr('Brouillon')+' · ').replace(' car.',it?' car.':' char.').replace(/^Total · /,it?'Totale · ':'Total · ')
 .replace(/^Enregistrer la version /,it?'Salva versione ':'Save version ').replace(/^Enregistrer la V/,tr('Enregistrer')+' V')
 .replace(/^Version de référence/,it?'Versione di riferimento':'Reference version').replace(/^Copie de /,it?'Copia di ':'Copy of ')
 .replace(/^Charger une copie de /,it?'Carica copia di ':'Load a copy of ').replace(/^Série · /,tr('Série')+' · ')
 .replace(/ cartes sélectionnées$/,it?' carte selezionate':' selected cards').replace(/ enregistrée dans Mes créations\.$/,it?' salvata nelle mie carte.':' saved to My cards.').replace(/ enregistrée$/,it?' salvata':' saved')
 .replace(/^Toutes mes créations · /,it?'Tutte le mie carte · ':'All my cards · ')
 .replace(/^PNG, JPEG ou WebP.*/,it?'PNG, JPEG o WebP fino a 12 MB. Ritaglio locale.':'PNG, JPEG or WebP up to 12 MB. Cropped locally.')
 .replace(/^(\d+) version\(s\) importée\(s\).$/,it?'$1 versioni importate.':'$1 versions imported.')
 .replace(/^Thème .* · Changer$/,tr('Changer de thème'))
 .replace(/^Réduire (.*)$/,(_,v)=>(it?'Riduci ':'Decrease ')+tr(v==='les points'?'Points':v))
 .replace(/^Augmenter (.*)$/,(_,v)=>(it?'Aumenta ':'Increase ')+tr(v==='les points'?'Points':v))
 .replace(/^(\d+) · (Illustration seule|Cliquez pour copier)$/,(_,n,v)=>n+' · '+tr(v))
 .replace(/^(\d+) à examiner · (\d+) identiques · (\d+) erreurs$/,it?'$1 da verificare · $2 identiche · $3 errori':'$1 to review · $2 identical · $3 errors')
}
// Remember the source label for each live node, including strings with counts.
// Never replace form elements or translate the card's editable text.
const sourceLabels=new WeakMap()
const localizedAttrs=['title','placeholder','aria-label','data-empty']
function translateLabel(node,key,current){
 const labels=sourceLabels.get(node),prior=labels?.[key]
 if(!current){if(labels)delete labels[key];return}
 const source=prior?.shown===current?prior.source:current
 const keyText=source.trim()
 if(!keyText)return
 const shown=source.replace(keyText,()=>tr(keyText))
 if(shown===source&&!prior)return
 const slots=labels||{}
 slots[key]={source,shown}
 if(!labels)sourceLabels.set(node,slots)
 if(shown===current)return
 if(key==='text')node.data=shown
 else node.setAttribute(key,shown)
}
const skipText='textarea,script,[translate=no],#kwList,.pick b,.tile small,.compareViews p,#card,#serie,datalist'
function translateTree(node){
 if(node.nodeType===3){
  if(!node.parentElement?.closest(skipText))translateLabel(node,'text',node.data)
 }else if(node.nodeType===1){
  if(node.matches('svg,canvas,script,style'))return
  for(const name of localizedAttrs)if(node.hasAttribute(name))translateLabel(node,name,node.getAttribute(name))
  if(node.matches('#effect,[translate=no]'))return
  for(const child of node.childNodes)translateTree(child)
 }
}
function translateInterface(){
 document.title=tr('Atelier de cartes')+' · DeckomantiK'
 translateTree(document.body)
 if(typeof doc==='undefined'||!doc)return
 for(const el of $$('[data-token],#effect [data-symbol]')){
  const token=el.dataset.token||el.dataset.symbol
  const label=iconText(token[1],token[3])
  el.title=label
  if(el.tagName==='IMG')el.alt=label
  else el.setAttribute('aria-label',label)
 }
 for(const time of $$('.revision time'))time.textContent=when(Number(time.dataset.stamp))
 if($('#workInfo'))$('#workInfo').textContent=typeName(doc,uiLang)+' · '+tr(rarities[doc.rarity]||'Normale')
 $('#quickNo')?.refreshValidity?.()
}
translateInterface()
new MutationObserver(list=>{
 for(const m of list){
  if(m.type==='attributes')translateLabel(m.target,m.attributeName,m.target.getAttribute(m.attributeName))
  else for(const node of m.addedNodes)translateTree(node)
 }
}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:localizedAttrs})
