
const $=id=>document.getElementById(id);
const setStatus=t=>{$('status').textContent=t};
const topicId=location.hash.slice(1),term=MED_TERMS.find(t=>t.id===topicId),fu=REFERENCE_FU.find(t=>t.id===topicId);
$('notes').href='reference-43.html'+(topicId?'#'+topicId:'');
$('topic').textContent=term?term.title:fu?fu.name:'Your original guideline PDF';
function headingOptions(){
 if(term)return term.refs.map(p=>({label:p.label,phrase:p.phrase.replace(/^\d+(?:\.[\da-z]+)*\.\s*/i,'')}));
 if(fu){
 const k=fu.k,n=fu.name;
 const phrase=k==='renal'?'Proposed follow-up schedule following treatment for localised RCC':k==='testis'?(n.startsWith('Stage I seminoma')?'Recommended minimal follow-up for seminoma clinical stage I':n.startsWith('Stage I nonseminoma')?'Recommended minimal follow-up for non-seminoma clinical stage I':'Recommended minimal follow-up after adjuvant treatment or complete remission'):k==='bladder'?(fu.url.includes('nmibc')?'Proposed follow-up schedule based on patient':'Follow-up after '+(n.includes('trimodality')?'trimodality therapy':'radical cystectomy')):n.includes('Active surveillance')?'Recommendations for active surveillance':n.includes('androgen')?'Follow-up during hormonal treatment':'Prostate-specific antigen monitoring';
 return [{label:fu.name,phrase}];
 }
 return [{label:'Custom PDF search',phrase:''}];
}
for(const p of headingOptions()){const o=document.createElement('option');o.textContent=p.label;o.value=p.phrase;$('headings').append(o)}
$('query').value=$('headings').value;$('headings').onchange=()=>{$('query').value=$('headings').value};
let db,doc,library,activePage=null,activeY=null,token=0,renderToken=0;
const pageCache=new Map();
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open('uroonco-original-pdf-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function getStored(){return new Promise((resolve,reject)=>{const r=db.transaction('files').objectStore('files').get('pdf');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function store(v){return new Promise((resolve,reject)=>{const t=db.transaction('files','readwrite');t.objectStore('files').put(v,'pdf');t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}
function remove(){return new Promise((resolve,reject)=>{const t=db.transaction('files','readwrite');t.objectStore('files').delete('pdf');t.oncomplete=resolve;t.onerror=()=>reject(t.error)})}
async function lib(){if(!library){library=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.mjs');library.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.mjs'}return library}
async function load(blob,name){
 const my=++token;++renderToken;pageCache.clear();$('matches').replaceChildren();$('pages').replaceChildren();$('findpanel').hidden=true;$('viewpanel').hidden=true;activePage=activeY=null;setStatus('Opening '+name+'…');
 try{
 const pdf=await lib(),bytes=new Uint8Array(await blob.arrayBuffer());
 const next=await pdf.getDocument({data:bytes,isEvalSupported:false}).promise;
 if(my!==token){await next.destroy();return}
 if(doc)await doc.destroy();doc=next;
 $('first').max=$('last').max=String(doc.numPages);$('first').value=$('last').value='1';$('findpanel').hidden=false;$('viewpanel').hidden=false;
 setStatus(name+' · '+doc.numPages+' PDF pages. Search for a heading or enter page numbers.');
 if($('query').value.trim())await find();
 }catch(e){setStatus('PDF could not be opened. Check internet access for the reader library and select a valid PDF. '+String(e.message||e))}
}
$('file').onchange=async()=>{const f=$('file').files[0];if(!f)return;if($('remember').checked&&db){try{await store({blob:f,name:f.name})}catch(e){setStatus('Local storage is unavailable; this session can still open the PDF.')}}await load(f,f.name)};
$('remove').onclick=async()=>{++token;++renderToken;try{if(db)await remove();if(doc)await doc.destroy()}catch(e){}doc=null;pageCache.clear();$('file').value='';$('findpanel').hidden=true;$('viewpanel').hidden=true;$('progress').hidden=true;setStatus('Stored PDF removed. Select a file to read again.')};
$('cancel').onclick=()=>{++token;$('progress').hidden=true;setStatus('Search stopped. Existing matches can still be opened.')};
const norm=t=>String(t).normalize('NFKC').toLowerCase().replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ').trim();
async function pageText(i){
 if(pageCache.has(i))return pageCache.get(i);
 const page=await doc.getPage(i),vp=page.getViewport({scale:1}),content=await page.getTextContent();
 let text='',spans=[];
 for(const item of content.items){if(typeof item.str!=='string'||!item.str.trim())continue;const val=norm(item.str);if(!val)continue;if(text)text+=' ';const start=text.length;text+=val;const pos=vp.convertToViewportPoint(item.transform[4],item.transform[5]);const height=Math.max(7,Math.abs(item.height||0));spans.push({start,end:text.length,y:Math.max(0,pos[1]-height*1.3)})}
 const result={text,spans};pageCache.set(i,result);page.cleanup();return result;
}
function ranges(page,query){const q=norm(query),matches=[];if(!q)return matches;let p=0;while((p=page.text.indexOf(q,p))!==-1){const end=p+q.length,sp=page.spans.find(x=>x.start<=p&&p<x.end)||page.spans.find(x=>x.start>=p);matches.push({y:sp?.y||0,preview:page.text.slice(Math.max(0,p-45),Math.min(page.text.length,end+90))});p=end}return matches}
function addMatch(i,m){const div=document.createElement('div');div.className='pdf-match';const btn=document.createElement('button');btn.textContent='PDF page '+i+' · '+m.preview;btn.onclick=()=>{activePage=i;activeY=m.y;$('first').value=String(i);$('last').value=String(i);$('clip').value='yes';$('bounds').textContent='Selected match at PDF page '+i+'. Check the original heading and extend the last page if the section continues.';show()};div.append(btn);$('matches').append(div)}
async function find(){
 if(!doc)return;const q=$('query').value.trim();if(!q){setStatus('Enter a search phrase.');return}
 const my=++token;const d=doc;$('matches').replaceChildren();$('progress').hidden=false;$('progress').max=d.numPages;$('progress').value=0;let hits=0;
 try{for(let i=1;i<=d.numPages;i++){if(my!==token||d!==doc)return;const data=await pageText(i);if(my!==token||d!==doc)return;for(const m of ranges(data,q)){if(hits<100)addMatch(i,m);hits++}$('progress').value=i;if(i%10===0||i===d.numPages)setStatus('Searching original PDF · '+i+'/'+d.numPages+' pages · '+hits+' matches');}
 if(my===token)setStatus(hits?hits+' matches. Select the relevant heading in the document body.':'No exact match. Try a shorter phrase or enter the PDF page number manually.')}
 catch(e){if(my===token)setStatus('Search interrupted: '+String(e.message||e))}
 finally{if(my===token)$('progress').hidden=true}
}
$('find').onclick=find;
async function show(){
 if(!doc)return;const first=Number($('first').value),last=Number($('last').value);
 if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||last<first||last>doc.numPages||last-first>11){$('bounds').textContent='Enter valid page numbers, at most 12 pages per view.';return}
 const my=++renderToken,d=doc;$('pages').replaceChildren();$('viewpanel').scrollIntoView({block:'start'});
 try{for(let i=first;i<=last;i++){if(my!==renderToken||d!==doc)return;const page=await d.getPage(i);const base=page.getViewport({scale:1}),scale=Math.min(2.2,Math.max(1.5,1100/base.width)),viewport=page.getViewport({scale});const raw=document.createElement('canvas');raw.width=Math.ceil(viewport.width);raw.height=Math.ceil(viewport.height);await page.render({canvasContext:raw.getContext('2d'),viewport}).promise;if(my!==renderToken||d!==doc)return;
 const label=document.createElement('p');label.className='source-note';label.textContent='Original PDF · page '+i;$('pages').append(label);
 const clip=i===first&&i===activePage&&$('clip').value==='yes'?Math.max(0,Math.floor((activeY-10)*scale)):0;
 if(clip>0&&clip<raw.height){const canvas=document.createElement('canvas');canvas.width=raw.width;canvas.height=raw.height-clip;canvas.getContext('2d').drawImage(raw,0,clip,raw.width,canvas.height,0,0,canvas.width,canvas.height);$('pages').append(canvas);raw.width=0;raw.height=0}else $('pages').append(raw);
 page.cleanup();}
 }catch(e){if(my===renderToken)$('bounds').textContent='Could not render page: '+String(e.message||e)}
}
$('show').onclick=show;$('prev').onclick=()=>{if(!doc)return;const n=Math.max(1,Number($('first').value)-1);$('first').value=$('last').value=String(n);$('clip').value='no';show()};$('next').onclick=()=>{if(!doc)return;const n=Math.min(doc.numPages,Number($('last').value)+1);$('first').value=$('last').value=String(n);$('clip').value='no';show()};
(async()=>{try{db=await openDB();const saved=await getStored();if(saved&&saved.blob&&!doc)await load(saved.blob,saved.name)}catch(e){setStatus('Local storage unavailable. You can still select a PDF for this session.')}})();
