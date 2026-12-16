'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {normalize,safeUrl}=require('../rich');const {validateAttachment}=require('../lib/image-input');
test('mixed text and images',()=>{const p=normalize({messages:[{text:'Hello'},{type:'image',imageUrl:'https://example.com/blue.png'}]});assert.equal(p[0].text,'Hello');assert.equal(p[1].kind,'image');});
test('gallery outside messages',()=>{assert.ok(normalize({messages:[{text:'Hello'}],structuredResponse:{items:[{productName:'Blue',images:[{url:'https://example.com/blue.png'}]}]}}).some(x=>x.kind==='image'));});
test('table and buttons',()=>{const p=normalize({table:{columns:[{key:'name',label:'Product'}],rows:[{name:'Blue'}]},buttons:[{title:'Yes',id:'yes'}]});assert.equal(p.find(x=>x.kind==='table').rows[0][0],'Blue');assert.equal(p.find(x=>x.kind==='buttons').buttons[0].value,'yes');});
test('safe image URLs',()=>{assert.equal(safeUrl('javascript:alert(1)','https://leads.amaavigo.com'),'');assert.equal(safeUrl('/shade.png','https://leads.amaavigo.com',true),'https://leads.amaavigo.com/shade.png');assert.equal(safeUrl('data:image/svg+xml;base64,AAAA','https://leads.amaavigo.com',true),'');});
test('image signatures',()=>{assert.equal(validateAttachment({mimeType:'image/png',data:'iVBORw0KGgo='}).type,'image');assert.throws(()=>validateAttachment({mimeType:'image/png',data:'YWJjZA=='}),/contents/);});

test('Sun Global ordered blocks override duplicate legacy text',()=>{
 const url='https://leads.amaavigo.com/api/sun-global-media/'+'a'.repeat(64);
 const response={contentVersion:'sun-global-rich-v1',responseText:'Duplicate Blue SN',messages:[{text:'Duplicate Blue SN'}],contentBlocks:[{type:'text',text:'Here are blue shades'},{type:'shade_gallery',items:[{name:'Blue SN',caption:'Blue SN — Full shade · 3%',imageUrl:url},{name:'Blue SRF',caption:'Blue SRF — Full shade · 3%',imageUrl:url.replace(/a{64}$/,'b'.repeat(64))}]},{type:'text',text:'Showing 2 of 4'}]};
 const parts=normalize(response);assert.deepEqual(parts.map(p=>p.kind),['text','image','image','text']);
 assert.equal(parts[1].label,'Blue SN — Full shade · 3%');
 assert.equal(parts[1].url,url);assert.ok(!parts.some(p=>p.text?.includes('Duplicate')));
});
test('Sun Global table and unsupported image URL',()=>{
 const parts=normalize({contentVersion:'sun-global-rich-v1',contentBlocks:[{type:'shade_gallery',items:[{imageUrl:'javascript:alert(1)',caption:'bad'},{imageUrl:'https://leads.amaavigo.com/api/other',caption:'bad'}]},{type:'table',title:'Technical properties',columns:['Property','Value'],rows:[['pH','6']]}]});
 assert.equal(parts.filter(p=>p.kind==='image').length,0);
 assert.deepEqual(parts.find(p=>p.kind==='table').rows,[['pH','6']]);
});
test('Sun Global malformed empty blocks use legacy text',()=>{assert.equal(normalize({contentVersion:'sun-global-rich-v1',contentBlocks:[],responseText:'Hello'})[0].text,'Hello');});
