# KartomantiK Volute 0.2

Police de titrage en capitales. La version web utilise Volute.woff2. Utiliser Volute.ttf pour une installation locale. Normaliser les titres en NFC et conserver les variantes contextuelles OpenType.

Volute et ses sources sont distribuées sous SIL Open Font License 1.1, sans nom réservé. Voir OFL.txt. Toute redistribution de la police doit conserver les mentions et la licence. La licence concerne la police et son code de génération. Les illustrations, textes des cartes et marques du jeu restent distincts.

## Reconstruction

Depuis ce dossier, avec Python 3.12, exécuter les deux commandes suivantes.

    python -m pip install fonttools brotli skia-pathops
    python compile_font.py
