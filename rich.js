'use strict';
// Versioned blocks are authoritative; never render the plain-text fallback a second time.
function normalizeSunGlobal(r){
 if(r?.contentVersion!=='sun-global-rich-v1'||!Array.isArray(r.contentBlocks))return null;
 const parts=[];
 const s=v=>typeof v==='string'?v:'';
 for(const block of r.contentBlocks.slice(0,100)){
  if(block?.type==='text'&&s(block.text).trim())parts.push({kind:'text',text:block.text});
  else if(block?.type==='shade_gallery'&&Array.isArray(block.items)){
   for(const item of block.items.slice(0,12)){
    if(!item||!s(item.imageUrl)||!s(item.caption))continue;
    let url;
    try{url=new URL(item.imageUrl);}catch{continue;}
    // Only original catalogue media capability URLs issued by the server.
    if(url.protocol!=='https:'||url.username||url.password||url.port||url.search||url.hash||!/^\/api\/sun-global-media\/[a-f0-9]{64}$/.test(url.pathname))continue;
    const delta=typeof item.deltaE==='number'&&Number.isFinite(item.deltaE)?' · Indicative ΔE: '+item.deltaE.toFixed(2):'';
    const selection=typeof item.productId==='string'&&/^sg-\d{3}$/.test(item.productId)&&['light','full','suede'].includes(item.variant)&&Number.isFinite(item.concentration)?{productId:item.productId,variant:item.variant,concentration:item.concentration}:undefined;
    parts.push({kind:'image',url:url.href,label:item.caption+delta,...(selection?{selection}:{})});
   }
  }else if(block?.type==='table'&&Array.isArray(block.columns)&&Array.isArray(block.rows)){
   if(s(block.title))parts.push({kind:'text',text:'**'+block.title+'**'});
   parts.push({kind:'table',headers:block.columns.slice(0,9).map(s),rows:block.rows.slice(0,100).filter(Array.isArray).map(row=>row.slice(0,9).map(s))});
  }
 }
 return parts.length?parts:null;
}
function normalize(r){
 const structured=normalizeSunGlobal(r);if(structured)return structured;
 const out=[],seen=new Set();const str=v=>typeof v==="string"?v:typeof v==="number"?String(v):"";
 function add(v){const k=JSON.stringify(v);if(out.length<100&&!seen.has(k)){seen.add(k);out.push(v);}}
 function image(v,label=""){if(typeof v==="string"){if(v)add({kind:"image",url:v,label});return;}if(!v||typeof v!=="object")return;const u=v.imageUrl||v.image_url||v.shadeImageUrl||v.shade_image_url||v.url||v.src||v.mediaUrl||v.media_url||v.thumbnailUrl||v.publicUrl||v.dataUrl||v.data_url||(v.base64&&/^image\/(png|jpeg|webp|gif)$/.test(v.mimeType||"")?"data:"+v.mimeType+";base64,"+v.base64:"");if(typeof u==="string")add({kind:"image",url:u,label:str(v.caption||v.alt||v.productName||v.name||v.title||label)});else if(v.image)image(v.image,label);}
 function walk(v,d=0){if(d>8||v==null)return;if(typeof v==="string"){if(v.trim())add({kind:"text",text:v});return;}if(Array.isArray(v)){v.slice(0,100).forEach(x=>walk(x,d+1));return;}if(typeof v!=="object")return;
 const type=String(v.type||v.kind||v.format||"").toLowerCase(),title=str(v.productName||v.title||v.name||v.label),t=str(v.text||v.responseText||v.description||v.caption||(typeof v.content==="string"?v.content:""));
 if(t&&!/^(image|photo)$/.test(type))add({kind:"text",text:t});else if(title&&!/button|image|photo|file|document/.test(type))add({kind:"text",text:title});
 if(/image|photo|shade/.test(type))image(v,title);for(const k of ["image","imageUrl","image_url","shadeImage","shadeImageUrl","shade_image_url","mediaUrl","media_url","thumbnailUrl"])if(v[k])image(v[k],title||t);
 for(const k of ["images","shadeImages","shade_images","photos"])if(Array.isArray(v[k]))v[k].slice(0,40).forEach(x=>image(x,title));
 const rows=v.rows||v.tableRows,cols=v.columns||v.headers;if(Array.isArray(rows)&&rows.length){const headers=Array.isArray(cols)?cols.map(x=>str(typeof x==="object"?x.label||x.title||x.name||x.key:x)):Object.keys(rows.find(x=>x&&typeof x==="object"&&!Array.isArray(x))||{});const keys=Array.isArray(cols)?cols.map(x=>typeof x==="object"?x.key||x.field||x.label||x.name:x):headers;const cell=x=>x==null?"":typeof x==="object"?str(x.text||x.label||x.value)||JSON.stringify(x):String(x);add({kind:"table",headers,rows:rows.slice(0,100).map(x=>Array.isArray(x)?x.map(cell):keys.map(k=>cell(x&&x[k])))});}
 for(const k of ["buttons","quickReplies","quick_replies","actions","options"])if(Array.isArray(v[k])){const buttons=v[k].slice(0,20).map(x=>typeof x==="string"?{label:x,value:x}:({label:str(x?.label||x?.title||x?.text||x?.name||x?.reply?.title),value:str(x?.value||x?.payload||x?.id||x?.reply?.id||x?.label||x?.title||x?.text),url:str(x?.url||x?.href)})).filter(x=>x.label);if(buttons.length)add({kind:"buttons",buttons});}
 if(/^(file|document|attachment|link)$/.test(type)&&typeof(v.url||v.fileUrl||v.href||v.downloadUrl)==="string")add({kind:"link",url:v.url||v.fileUrl||v.href||v.downloadUrl,label:title||"Open attachment"});
 for(const k of ["messages","content","blocks","parts","cards","items","products","shades","gallery","table","comparison","attachments","media","data","structured","structuredOutput","structuredResponse","structured_response","richContent","payload","result"])if(v[k]&&typeof v[k]==="object")walk(v[k],d+1);
 }
 if(Array.isArray(r?.messages)&&r.messages.length){walk(r.messages);const rest={...r};delete rest.messages;delete rest.responseText;delete rest.text;walk(rest);}else walk(r);return out;
}

function safeUrl(v,base,image=false){if(typeof v!=="string"||!v.trim())return "";if(image&&/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(v)&&v.length<6000000)return v;try{const u=new URL(v,base);return u.protocol==="https:"&&!u.username&&!u.password?u.href:"";}catch{return "";}}

function imageNode(url,label){const f=document.createElement("figure");f.className="shade-image";const im=document.createElement("img");im.src=url;im.alt=label||"Catalogue image";im.loading="lazy";im.referrerPolicy="no-referrer";im.tabIndex=0;im.setAttribute("role","button");const open=()=>{const dlg=document.getElementById("image-dialog");dlg.querySelector("img").src=url;dlg.showModal();};im.onclick=open;im.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();open();}};im.onerror=()=>{im.remove();const p=document.createElement("div");p.textContent="Image could not be loaded.";f.prepend(p);};f.append(im);if(label){const c=document.createElement("figcaption");c.textContent=label;f.append(c);}return f;}

function tableNode(headers,rows){const w=document.createElement("div");w.className="table-wrap";const table=document.createElement("table");function add(parent,row,tag){const tr=document.createElement("tr");row.forEach(x=>{const td=document.createElement(tag);td.textContent=String(x??"");tr.append(td);});parent.append(tr);}if(headers.length){const h=document.createElement("thead");add(h,headers,"th");table.append(h);}const b=document.createElement("tbody");rows.forEach(x=>add(b,x,"td"));table.append(b);w.append(table);return w;}

function markdown(text,base){const root=document.createElement("div");root.className="rich-text";const lines=String(text).split(/\r?\n/);const cells=l=>l.trim().replace(/^\||\|$/g,"").split("|").map(x=>x.trim());for(let i=0;i<lines.length;i++){let l=lines[i];if(l.includes("|")&&i+1<lines.length&&/^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[i+1])){const h=cells(l),rows=[];i+=2;while(i<lines.length&&lines[i].includes("|")&&lines[i].trim())rows.push(cells(lines[i++]));i--;root.append(tableNode(h,rows));continue;}const p=document.createElement("div");if(/^#{1,4}\s/.test(l)){p.className="rich-heading";l=l.replace(/^#{1,4}\s+/,"");}let pos=0;for(const m of l.matchAll(/(!?\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|`([^`\n]+)`)/g)){p.append(document.createTextNode(l.slice(pos,m.index)));if(m[2]){const u=safeUrl(m[3],base,m[0][0]==="!");if(u&&m[0][0]==="!")p.append(imageNode(u,m[2]));else if(u){const a=document.createElement("a");a.href=u;a.target="_blank";a.rel="noopener noreferrer";a.textContent=m[2];p.append(a);}else p.append(document.createTextNode(m[2]));}else{const t=document.createElement(m[4]?"strong":"code");t.textContent=m[4]||m[5];p.append(t);}pos=m.index+m[0].length;}p.append(document.createTextNode(l.slice(pos)));if(!l)p.append(document.createElement("br"));root.append(p);}return root;}

function renderResponse(r,base,reply,selectShade){const root=document.createElement("div");root.className="rich-response";let gallery=null;const parts=normalize(r);for(const p of parts){if(p.kind==="image"){const u=safeUrl(p.url,base,true);if(!u)continue;if(r?.contentVersion==='sun-global-rich-v1'&&Array.isArray(r.contentBlocks)){let permitted=false;try{const media=new URL(u),expected=new URL(base);permitted=media.origin===expected.origin&&/^\/api\/sun-global-media\/[a-f0-9]{64}$/.test(media.pathname);}catch{}if(!permitted)continue;}if(!gallery){gallery=document.createElement("div");gallery.className="gallery";root.append(gallery);}const card=imageNode(u,p.label);if(p.selection&&typeof selectShade==='function'){const button=document.createElement('button');button.type='button';button.className='btn alt';button.textContent='Enquire about this shade';button.onclick=()=>selectShade(p.selection,p.label);card.append(button);}gallery.append(card);continue;}gallery=null;if(p.kind==="text")root.append(markdown(p.text,base));if(p.kind==="table")root.append(tableNode(p.headers,p.rows));if(p.kind==="link"){const u=safeUrl(p.url,base);if(u){const a=document.createElement("a");a.href=u;a.target="_blank";a.rel="noopener noreferrer";a.textContent=p.label;root.append(a);}}if(p.kind==="buttons"){const row=document.createElement("div");row.className="reply-buttons";p.buttons.forEach(b=>{const el=document.createElement("button");el.className="btn alt";el.type="button";el.textContent=b.label;el.onclick=()=>{const u=safeUrl(b.url,base);if(u)window.open(u,"_blank","noopener,noreferrer");else reply(b.value||b.label);};row.append(el);});root.append(row);}}if(!root.childNodes.length)root.textContent="Webhook returned successfully. See diagnostics for unsupported fields.";return {node:root,history:parts.filter(p=>p.kind==="text").map(p=>p.text).join("\n\n")||"[Rich response]"};}
if(typeof module==='object')module.exports={normalize,safeUrl};
