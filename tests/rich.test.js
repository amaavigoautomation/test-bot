'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {normalize,safeUrl}=require('../rich');const {validateAttachment}=require('../lib/image-input');
test('mixed text and images',()=>{const p=normalize({messages:[{text:'Hello'},{type:'image',imageUrl:'https://example.com/blue.png'}]});assert.equal(p[0].text,'Hello');assert.equal(p[1].kind,'image');});
test('gallery outside messages',()=>{assert.ok(normalize({messages:[{text:'Hello'}],structuredResponse:{items:[{productName:'Blue',images:[{url:'https://example.com/blue.png'}]}]}}).some(x=>x.kind==='image'));});
test('table and buttons',()=>{const p=normalize({table:{columns:[{key:'name',label:'Product'}],rows:[{name:'Blue'}]},buttons:[{title:'Yes',id:'yes'}]});assert.equal(p.find(x=>x.kind==='table').rows[0][0],'Blue');assert.equal(p.find(x=>x.kind==='buttons').buttons[0].value,'yes');});
test('safe image URLs',()=>{assert.equal(safeUrl('javascript:alert(1)','https://leads.amaavigo.com'),'');assert.equal(safeUrl('/shade.png','https://leads.amaavigo.com',true),'https://leads.amaavigo.com/shade.png');assert.equal(safeUrl('data:image/svg+xml;base64,AAAA','https://leads.amaavigo.com',true),'');});
test('image signatures',()=>{assert.equal(validateAttachment({mimeType:'image/png',data:'iVBORw0KGgo='}).type,'image');assert.throws(()=>validateAttachment({mimeType:'image/png',data:'YWJjZA=='}),/contents/);});
