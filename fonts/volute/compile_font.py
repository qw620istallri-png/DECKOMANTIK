# Copyright 2026 The Volute Project Authors (https://github.com/qw620istallri-png/DECKOMANTIK)
# SPDX-License-Identifier: OFL-1.1
from forge import *
add('Æ',tr(G['A'],0,0,.91),tr(G['E'],300))
add('Œ',tr(G['O'],0,0,.89),tr(G['E'],360))
add('.',d(0,51,48,62))
add(',', 'M0 126Q99 51 -31 -84Q-3 -10 -46 59Z')
add("'",tr(G[','],0,595))
add('‘',inv(G[',']))
add('’',G["'"])
add('"',G["'"],tr(G["'"],124))
add('!',G['.'],'M-59 700H59L0 162Z')
add('?',G['.'],'M-169 510Q-169 715 14 715Q181 715 181 548Q181 459 83 371Q7 306 0 165Q-49 290 27 432Q134 667 5 667Q-91 667 -74 478Z')
add(':',G['.'],tr(G['.'],0,350))
add(';',G[','],tr(G['.'],0,350))
add('-','M0 272L36 340H260L224 272Z')
add('–',tr(G['-'],0,0,1.6))
add('—',tr(G['-'],0,0,2.4))
add('+',G['-'],'M95 155H165V455H95Z')
add('/', 'M0 -34L241 734H304L63 -34Z')
add('(', 'M188 772Q-180 330 188 -92Q23 330 188 772Z')
add(')',flip(G['('],188))
amp=shape('M450 143Q392 -11 195 -11Q3 -11 4 175Q4 299 175 393Q344 493 321 603Q304 686 224 666Q92 609 241 377Q406 112 469 93Q524 78 541 151Q569 8 472 -3Q358 -16 170 313Q-12 629 177 703Q338 748 368 594Q393 461 197 356Q-5 212 150 88Q281 -8 450 143Z')
add('&',amp,'M319 314Q450 269 545 335Q467 257 422 131L376 127Q447 265 319 314Z')
add('…',G['.'],tr(G['.'],150),tr(G['.'],300))
acute=shape('M-74 762Q-19 821 3 895L111 887Q51 806 -31 759Z')
marks={'́':acute,'̀':flip(acute,0),'̂':'M-125 759Q-49 831 -7 899Q32 828 122 758Q66 762 -4 818Q-56 770 -125 759Z','̈':join(d(-77,815),d(77,815)),'̧':'M-16 5L-54 -66Q59 -54 14 -114Q-8 -140 -69 -142Q28 -195 75 -112Q104 -42 0 -35L28 5Z','̃':'M-145 756Q-106 923 17 826Q87 774 141 880Q117 707 -17 798Q-94 846 -145 756Z'}
for c in 'ÀÁÂÃÄÇÈÉÊËÌÍÎÏÑÒÓÔÕÖÙÚÛÜÝŸ':
 l,m=ud.normalize('NFD',c)
 x,_,r,_=G[l].bounds
 add(c,G[l],tr(join(marks[m]),(x+r)/2))
add('.notdef',cut(shape('M0 0H420V700H0Z'),'M52 52H368V648H52Z'))
from fontTools.agl import UV2AGL
def name(c):return UV2AGL.get(ord(c),'uni%04X'%ord(c)) if len(c)==1 else c
glyphs={};metrics={};cmap={}
for c,p in list(G.items())+[(' ',po.Path())]:
 pen=TTGlyphPen(None)
 x,_,r,_=p.bounds
 pad=32 if c in ".,:;!'I" else 19
 tr(p,pad-x).draw(pen)
 glyphs[name(c)]=pen.glyph()
 metrics[name(c)]=(round(r-x+2*pad),min(pt[0] for pt in glyphs[name(c)].coordinates)) if c!=' ' else (218,0)
 if len(c)==1:
  for v in [c,c.lower()]:cmap[ord(v)]=name(c)
for c,v in zip("“” ‑","\"\" -"):cmap[ord(c)]=name(v)
f=FontBuilder(1000,isTTF=True)
f.setupGlyphOrder(['.notdef']+[n for n in glyphs if n!='.notdef'])
f.setupCharacterMap(cmap)
f.setupGlyf(glyphs)
f.setupHorizontalMetrics(metrics)
f.setupHorizontalHeader(ascent=930,descent=-220)
f.setupNameTable(dict(copyright='Copyright 2026 The Volute Project Authors (https://github.com/qw620istallri-png/DECKOMANTIK)',licenseDescription='This Font Software is licensed under the SIL Open Font License, Version 1.1. This license is available with a FAQ at: https://openfontlicense.org',licenseInfoURL='https://openfontlicense.org/',familyName='KartomantiK Volute',styleName='Regular',uniqueFontIdentifier='KartomantiKVolute-Regular-0.2',fullName='KartomantiK Volute Regular',psName='KartomantiKVolute-Regular',version='Version 0.200'))
f.font['head'].fontRevision=0.2
f.setupOS2(sTypoAscender=930,sTypoDescender=-220,usWinAscent=930,usWinDescent=220,sCapHeight=700,sxHeight=700,fsType=0)
f.setupPost()
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
pairs={'AV':-55,'VA':-55,'AT':-44,'WA':-60,'AW':-60,'AY':-40,'YA':-40,'LV':-44,'PA':-48,'FA':-42,'TO':-17,'OT':-10,'KA':-8,'KO':-28,'RT':-20,'VO':-27,'LA':-10,'TI':-7,'TR':-8,'TU':-7,'TC':-11,'TG':-18,'TY':-5,'OF':-8,'OV':-17,'OW':-14,'OY':-23,'LO':-14,'DO':-12,'CO':-10,'OO':-11,'RO':-16,'WO':-19,'FO':-12,'GO':-9,'PO':-14,'OC':-8,'AC':-14,'AO':-14,'RA':-6,'LY':-45,'LK':-7,'LT':-21,'LU':-7,'TE':-6,'TH':-6,'TA':-66,'QU':-14,'YO':-29,'VE':-6,'VI':-7}
def group(c):
 return '['+' '.join(name(k) for k in G if (len(k)==1 and ud.normalize('NFD',k)[0]==c) or k==c+'.alt')+']'
addOpenTypeFeaturesFromString(f.font,'feature kern {'+''.join(f'pos {group(l)} {group(r)} {v};' for (l,r),v in pairs.items())+'} kern; feature calt { '+''.join(f"sub {c} {c}' by {c}.alt; " for c in 'ELOTSR')+"sub I K' by K.alt; } calt;")
f.save('Volute.ttf')
f.font.flavor='woff2'
f.save('Volute.woff2')
