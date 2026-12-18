'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const md=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../atelier/markdown.js'),'utf8')+'\nCardMarkdown')
const render=s=>md.html(s,t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'))

test('Inline card emphasis keeps text, language and symbol tokens intact',()=>{
 const source='{C:B} **Soutien** et *patience*.\n~~Perdez~~ ***Gagnez*** {P:R}.'
 assert.equal(md.plain(source),'{C:B} Soutien et patience.\nPerdez Gagnez {P:R}.')
 assert.equal(render(source),'{C:B} <strong>Soutien</strong> et <em>patience</em>.\n<s>Perdez</s> <strong><em>Gagnez</em></strong> {P:R}.')
 assert.equal(render('**Piochez *deux***'),'<strong>Piochez </strong><strong><em>deux</em></strong>')
 assert.equal(render('__Due__ _carte_'),'<strong>Due</strong> <em>carte</em>')
})

test('Unmatched markers, lists, arithmetic and ordinary identifiers stay literal',()=>{
 for(const s of ['* First\n* Second','+2 * 3','test_id_1','**inachevé','*a\nb*','~3','A {P:B} {C:R}']){
  assert.equal(render(s),s)
 }
 assert.equal(render('\\*littéral\\*'),'*littéral*')
})

test('Formatting permits no arbitrary HTML or interactive links',()=>{
 assert.equal(render('**<b>test</b>**'),'<strong>&lt;b&gt;test&lt;/b&gt;</strong>')
 assert.equal(render('[test](url)'),'[test](url)')
})
