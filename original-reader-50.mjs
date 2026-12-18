
const $=id=>document.getElementById(id);
const norm=t=>String(t).normalize('NFKC').toLowerCase().replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ').trim();
const clean=t=>norm(t).replace(/^\d+(?:\.[0-9a-z]+)*\.?\s+/,'').replace(/^table\s+\d+(?:\.\d+)?\s*:\s*/,'');
const sectionNumber=s=>String(s).trim().match(/^(\d+(?:\.[0-9a-z]+)+)\.?(?:\s+|$)/i)?.[1]||null;
function childOf(n,base){return n.startsWith(base+'.')}
function findBoundary(entries,start){
 if(!start.num)return null;
 return entries.find(e=>(e.p>start.p||e.p===start.p&&e.y>start.y+4)&&e.num&&e.num!==start.num&&!childOf(e.num,start.num)&&!e.toc)||null;
}
function findCandidate(entries,target){
 const q=clean(target.phrase),num=sectionNumber(target.phrase);
 if(!q)return [];
 return entries.filter(e=>!e.toc&&(clean(e.text)===q||clean(e.text).startsWith(q+' '))&&(!num||e.num===num)).sort((a,b)=>b.conf-a.conf||a.p-b.p||a.y-b.y);
}
function makeEntries(items,p,view){
 const lines=[];
 for(const item of items){if(typeof item.str!=='string'||!item.str.trim())continue;
  const point=view.convertToViewportPoint(item.transform[4],item.transform[5]);
  const height=Math.max(5,Math.abs(item.height||item.transform[3]||10));
  let row=lines.find(l=>Math.abs(l.base-point[1])<=Math.max(2,height*.23));
  if(!row){row={base:point[1],parts:[],height:0};lines.push(row)}
  row.parts.push({text:item.str,x:point[0],font:String(item.fontName||'')});row.height=Math.max(row.height,height);
 }
 lines.sort((a,b)=>a.base-b.base);
 const out=lines.map(l=>{const text=l.parts.sort((a,b)=>a.x-b.x).map(q=>q.text.trim()).join(' ').replace(/\s+/g,' ').trim();return {p,y:Math.max(0,l.base-l.height*1.25),bottom:Math.min(view.height,l.base+l.height*.4),text,num:sectionNumber(text),height:l.height,x:l.parts[0]?.x||0}});
 const numbered=out.filter(l=>l.num);
 const toc=numbered.length>=5&&numbered.filter(l=>/\.{2,}\s*\d+$|\s\d{1,4}$/.test(l.text)).length>=Math.ceil(numbered.length*.55);
 for(const l of out){l.toc=toc||/\.{3,}\s*\d+$/.test(l.text);l.conf=(l.num?3:0)+(l.height>=10?1:0); }
 // PDF text extraction can split a heading across two or three consecutive lines.
 for(let i=0;i<out.length;i++){const line=out[i];if(line.toc)continue;
  let text=line.text;
  for(let j=i+1;j<Math.min(out.length,i+3);j++){const next=out[j],prev=out[j-1];if(next.num||next.toc||next.y-prev.y>Math.max(line.height*2.4,24)||next.x<line.x-20)break;text+=' '+next.text;out[i].joined=text;
  }
 }
 return out;
}
const [topicId,subId='0']=location.hash.slice(1).split('/'),term=MED_TERMS.find(t=>t.id===topicId),fu=REFERENCE_FU.find(t=>t.id===topicId);
$('title').textContent=term?.title||fu?.name||'Connect original EAU guideline';
$('notes').href='reference-50.html'+(topicId?'#'+topicId:'');
function targets(){
 if(term)return term.refs.map(r=>({label:r.label,phrase:r.phrase,source:r.url}));
 if(fu){const k=fu.k,n=fu.name;const phrase=k==='renal'?'Table 9.1: Proposed follow-up schedule following treatment for localised RCC':k==='testis'?(n.startsWith('Stage I seminoma')?'Table 8: Recommended minimal follow-up for seminoma clinical stage I':n.startsWith('Stage I nonseminoma')?'Table 9: Recommended minimal follow-up for non-seminoma clinical stage I':'Table 10: Recommended minimal follow-up after adjuvant treatment or complete remission'):k==='bladder'?(fu.url.includes('nmibc')?'Table 8.2: Proposed follow-up schedule based on patient':n.includes('trimodality')?'7.3. Follow-up after trimodality therapy':'7.2. Follow-up after radical cystectomy'):n.includes('Active surveillance')?'6.2.1.c. Summary of evidence and recommendations for active surveillance strategy':n.includes('androgen')?'7.4.6. Recommendations for follow-up during hormonal treatment':'7.3.3.a. Prostate-specific antigen monitoring';return [{label:n,phrase,source:fu.url}]}
 return [];
}
let db,doc,entries=[],generation=0,zoom=1,library,currentBlob,saveEnabled=false,range=null,matchedEdition=false;
const show=id=>$(id).hidden=false,hide=id=>$(id).hidden=true;
function status(s){$('status').textContent=s;show('loading')}
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open('uroonco-original-pdf-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function get(k){return new Promise((resolve,reject)=>{const r=db.transaction('files').objectStore('files').get(k);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function put(k,v){return new Promise((resolve,reject)=>{const t=db.transaction('files','readwrite');t.objectStore('files').put(v,k);t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}
function del(k){return new Promise((resolve,reject)=>{const t=db.transaction('files','readwrite');t.objectStore('files').delete(k);t.oncomplete=resolve;t.onerror=()=>reject(t.error)})}
let pdfLibraryPromise;
async function lib(){
 if(library)return library;
 if(!pdfLibraryPromise)pdfLibraryPromise=(async()=>{
  const bases=['https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/','https://unpkg.com/pdfjs-dist@4.10.38/build/'];
  let error;for(const base of bases){try{const next=await import(base+'pdf.mjs');next.GlobalWorkerOptions.workerSrc=base+'pdf.worker.mjs';library=next;return next}catch(e){error=e}}
  throw error||Error('PDF renderer unavailable');
 })().catch(e=>{pdfLibraryPromise=null;throw e});
 return pdfLibraryPromise;
}
async function index(d,g){
 const a=[];$('progress').max=d.numPages;show('progress');
 for(let i=1;i<=d.numPages;i++){if(g!==generation)return null;const p=await d.getPage(i);const content=await p.getTextContent();const view=p.getViewport({scale:1});const rows=makeEntries(content.items,i,view);
 // Persist only numbered headings, table captions, and lines matching known source phrases.
 const known=MED_TERMS.flatMap(t=>t.refs.map(r=>clean(r.phrase))).concat(targets().map(t=>clean(t.phrase)),['prostate-specific antigen monitoring','follow-up after radical cystectomy','follow-up after trimodality therapy','follow-up during hormonal treatment','proposed follow-up schedule following treatment for localised rcc','recommended minimal follow-up for seminoma clinical stage i','recommended minimal follow-up for non-seminoma clinical stage i','recommended minimal follow-up after adjuvant treatment or complete remission','proposed follow-up schedule based on patient']);
 for(const r of rows){if(r.num||/^table\s+\d/i.test(r.text)||known.some(q=>q.length>12&&(clean(r.text).includes(q)||clean(r.joined||'').includes(q))))a.push(r)}
 p.cleanup();$('progress').value=i;if(i%10===0||i===d.numPages)status('Preparing your personal reference · '+i+' / '+d.numPages+' pages (first use only)');
 }
 hide('progress');return a;
}
function candidates(target){
 const rows=entries.map(e=>({...e,text:e.text}));let a=findCandidate(rows,target);
 if(!a.length){a=findCandidate(rows.filter(e=>e.joined).map(e=>({...e,text:e.joined})),target)}
 return a;
}
function fail(message,options=[]){hide('loading');hide('reader');show('fallback');$('failure').textContent=message;const box=$('alternatives');box.replaceChildren();for(const o of options){const b=document.createElement('button');b.type='button';b.textContent=o.label;b.onclick=o.action;b.style.margin='6px';box.append(b)}}

function sourceSlices(keys){
 const list=keys.map(k=>{const a=EAU_RANGES[k];return {key:k,label:eauLabel(k),start:{p:a[0],y:a[1]},end:{p:a[2],y:a[3]},table:k[1]==='T'}}).sort((a,b)=>a.start.p-b.start.p||a.start.y-b.start.y);
 const pos=(a,b)=>a.p-b.p||a.y-b.y;
 const out=[];for(const s of list){const prev=out[out.length-1];if(prev&&pos(s.start,prev.end)<=0){if(pos(s.end,prev.end)>0)prev.end=s.end;prev.table=prev.table&&s.table}else out.push({...s,start:{...s.start},end:{...s.end}})}return out
}
async function openMapped(){
 const all=EAU_TOPICS[topicId]||[];
 if(!all.length)return false;
 if(subId!=='0'&&!all.includes(subId)&&!/^\d+$/.test(subId)){fail('This source section is not mapped for the selected topic.');return true}
 const keys=subId==='0'?all:all.includes(subId)?[subId]:[all[Number(subId)]||all[0]];
 const slices=sourceSlices(keys);if(!slices.length)return false;
 const target={label:subId==='0'?(term?.title||fu?.name||'Original reference'):eauLabel(keys[0]),phrase:'',slices};
 $('title').textContent=target.label;
 await renderRange(slices[0].start,slices[0].end,target,false);return true
}

async function openTopic(target,selected=null){
 const matches=candidates(target);
 if(!selected&&!matches.length){fail('The exact heading is not present in this PDF edition. No original text has been substituted.',targets().filter(t=>t.phrase!==target.phrase).map(t=>({label:t.label,action:()=>openTopic(t)})));return}
 const chosen=selected||matches[0];
 if(!selected&&matches.length>1){const distinct=matches.filter((v,i)=>i===0||v.p!==matches[0].p||Math.abs(v.y-matches[0].y)>8);if(distinct.length>1){fail('More than one body heading matches. The reader cannot safely distinguish them.',distinct.slice(0,8).map(v=>({label:'PDF page '+v.p+' · '+v.text,action:()=>openTopic(target,v)})));return}}
 const end=findBoundary(entries,chosen);
 if(!end&&/^table\s+\d/i.test(target.phrase)){await renderRange(chosen,null,target,true);return}
 if(!end){fail('The exact end of this section could not be established. A truncated extract would be misleading.',[{label:'Read original page at this heading',action:()=>renderRange(chosen,null,target,true)},...targets().filter(t=>t.phrase!==target.phrase).map(t=>({label:t.label,action:()=>openTopic(t)}))]);return}
 if(end.p-chosen.p>30){fail('The heading boundary spans an unusually long range and could not be safely verified.',[{label:'Read original page at heading',action:()=>renderRange(chosen,null,target,true)}]);return}
 await renderRange(chosen,end,target,false);
}

let mode='reading',fontSize=18,renderSequence=0,modeChoice=false;
try{fontSize=Math.max(15,Math.min(30,Number(localStorage.getItem('uroonco-reference-font'))||18));}catch(e){}

// Preserve original wording; layout classification operates on PDF text geometry.
function readingRows(items,view,lo,hi){
 const rows=[];
 for(const item of items){
  if(typeof item.str!=='string'||!item.str.trim())continue;
  const pos=view.convertToViewportPoint(item.transform[4],item.transform[5]);
  const height=Math.max(4,Math.abs(item.height||item.transform[3]||10)),top=pos[1]-height*1.25;
  if(top<lo-4||top>=hi-1)continue;
  let row=rows.find(z=>Math.abs(z.y-pos[1])<=Math.max(2,height*.25));
  if(!row){row={y:pos[1],height,parts:[]};rows.push(row)}
  row.parts.push({text:item.str,x:pos[0],end:pos[0]+Math.abs(item.width||0),font:String(item.fontName||'')});row.height=Math.max(row.height,height)
 }
 rows.sort((a,b)=>a.y-b.y);
 return rows.map(row=>{row.parts.sort((a,b)=>a.x-b.x);let text='',end=null,largeGaps=0,columns=[];for(const part of row.parts){let gap=end===null?0:part.x-end;if(gap>Math.max(14,row.height*1.9)){largeGaps++;columns.push(part.x)}if(text&&gap>.8&&!/\s$/.test(text)&&!/^\s/.test(part.text))text+=' ';text+=part.text;end=part.end}return {...row,text,x:row.parts[0].x,largeGaps,columns,top:Math.max(lo,row.y-row.height*1.25),bottom:Math.min(hi,row.y+row.height*.4)}})
}
function headingLevel(t){
 const n=String(t).match(/^\s*(\d+(?:\.[0-9a-z]+)+)\.?\s+\S/i);
 if(!n)return 0;
 // Numerical ranges, measurements and references are not necessarily headings.
 if(/^\s*\d+\.\d+\s*(?:%|mg|cm|mm|ng|months?|years?)/i.test(t))return 0;
 const depth=n[1].split('.').length;return depth<=2?1:depth===3?2:3;
}
function textBlocks(rows){
 const a=[];let cur='',prev=null,kind='p';
 const flush=()=>{if(cur){a.push({text:cur,kind});cur=''}};
 for(const row of rows){
  const lvl=headingLevel(row.text),bullet=/^\s*[•▪●‣–]\s*/.test(row.text);
  const nextKind=lvl?'h'+lvl:bullet?'bullet':'p';
  const gap=prev?row.y-prev.y:0;
  const separate=!!prev&&(gap<0||gap>Math.max(15,prev.height*1.55)||Math.abs(row.x-prev.x)>20||lvl>0||bullet||(kind.startsWith('h')&&nextKind==='p'&&gap>prev.height*1.22));
  if(separate)flush();
  if(!cur)kind=nextKind;
  if(cur&&!/\s$/.test(cur)&&!/^\s/.test(row.text))cur+=' ';
  cur+=row.text;prev=row
 }
 flush();return a;
}


// Hybrid reader: localise table regions instead of marking whole pages.
// The pixel detector recognises horizontal table rules and shaded bands.
// It deliberately ignores page decorations and isolated horizontal rules.
function tableHeader(z){
 const t=String(z.text||'').trim(),parts=(z.parts||[]).map(p=>String(p.text||'').trim());
 if(headingLevel(t))return false;
 if(/^(?:Table|Figure|Fig\.)\s+\d/i.test(t))return true;
 if(/^(?:summary of (?:the )?evidence|summary of recommendations|recommendations?)\s*$/i.test(t))return true;
 if(/^(?:summary of (?:the )?evidence|recommendations?)\s+(?:LE|LoE|level of evidence|strength rating|grade of recommendation)\s*$/i.test(t))return true;
 return parts.some(s=>/^(?:LE|LoE|GR|SoR|strength rating|level of evidence|grade of recommendation)$/i.test(s))&&(z.largeGaps>0||parts.length>1);
}
function isGrade(z){
 return (z.parts||[]).some(p=>/^(?:Strong|Weak|[1-4][abc]?)$/i.test(String(p.text).trim()))&&z.largeGaps>0;
}
function ruledRegions(pixels,w,h,scale,lo,hi){
 // pixels are a downscaled PDF image, not OCR; retain the original crop.
 const runs=[],maxY=Math.min(h-2,Math.ceil(hi*scale)),minY=Math.max(1,Math.floor(lo*scale));
 const minWidth=Math.max(30,Math.floor(w*.27));
 for(let y=minY;y<=maxY;y++){
  let best=0,run=0,x0=0,bestX=0;
  for(let x=Math.floor(w*.035);x<Math.floor(w*.965);x++){
   const q=(y*w+x)*4,up=q-w*4,down=q+w*4;
   const lum=k=>(pixels[k]*.299+pixels[k+1]*.587+pixels[k+2]*.114);
   const v=lum(q),u=lum(up),d=lum(down);
   // Thin dark lines OR a horizontal edge of a shaded header.
   const edge=v<205&&(u-v>22||d-v>22)||Math.abs(u-d)>27&&Math.min(u,d)<225;
   if(edge){if(!run)x0=x;run++;if(run>best){best=run;bestX=x0}}else run=0;
  }
  if(best>=minWidth){
   const prev=runs[runs.length-1];if(prev&&y-prev.y1<=2){prev.y1=y;prev.x0=Math.min(prev.x0,bestX);prev.x1=Math.max(prev.x1,bestX+best)}
   else runs.push({y0:y,y1:y,x0:bestX,x1:bestX+best})
  }
 }
 const regions=[];let group=[];
 const flush=()=>{if(group.length>=2){const first=group[0],last=group[group.length-1];if(last.y1-first.y0>=8*scale)regions.push({lo:first.y0/scale-3,hi:last.y1/scale+3,label:'Original table / ruled layout'})}group=[]};
 for(const line of runs){
  const prev=group[group.length-1];
  if(prev){const overlap=Math.min(prev.x1,line.x1)-Math.max(prev.x0,line.x0);if(line.y0-prev.y1>160*scale||overlap<Math.min(prev.x1-prev.x0,line.x1-line.x0)*.55)flush()}
  group.push(line)
 }
 flush();return regions;
}
function visualBands(rows,lo,hi,signals={}){
 if(!rows.length)return [{lo,hi,label:'Original visual content'}];
 const out=[];
 const stopHeading=z=>headingLevel(z.text)>0&&!tableHeader(z);
 const push=(a,b,label)=>{a=Math.max(lo,a);b=Math.min(hi,b);if(b>a+2)out.push({lo:a,hi:b,label})};
 const rules=signals.rules||[];
 for(const rule of rules){
  // A rule crossing plain text in the margin is not, by itself, a table.
  const inside=rows.filter(z=>z.bottom>=rule.lo&&z.top<=rule.hi);
  if(inside.length&&inside.some(z=>z.largeGaps>0||tableHeader(z)||isGrade(z)))push(rule.lo,rule.hi,rule.label);
  else if(inside.length>=2&&rule.hi-rule.lo>=24)push(rule.lo,rule.hi,rule.label);
 }
 for(let i=0;i<rows.length;i++){
  const row=rows[i];if(!tableHeader(row))continue;
  const isCaption=/^(?:Table|Figure|Fig\.)\s+\d/i.test(row.text.trim());
  const next=rows.slice(i+1).find(z=>stopHeading(z)||/^(?:Table|Figure|Fig\.)\s+\d/i.test(z.text.trim()));
  const limit=next?next.top:hi;
  const relevant=out.filter(b=>b.hi>=row.top-8&&b.lo<limit&&b.lo<=row.bottom+45);
  // Include caption + actual grid, but leave prose following the last rule alone.
  if(relevant.length){push(row.top-3,Math.max(...relevant.map(b=>b.hi)),isCaption?'Original table / figure':'Summary of evidence / recommendations')}
  else {
   const later=rows.slice(i).filter(z=>z.top<limit);
   const grid=later.filter(z=>z.largeGaps>0||isGrade(z)||tableHeader(z));
   if(grid.length>1){let last=grid[grid.length-1];const after=later.filter(z=>z.top>last.top&&z.top-last.bottom<Math.max(22,last.height*2));if(after.length)last=after[after.length-1];push(row.top-3,last.bottom+4,isCaption?'Original table / figure':'Summary of evidence / recommendations')}
   else if(isCaption||signals.directTable)push(row.top-3,limit-2,'Original table / figure');
   // Standalone prose headings alone do not convert the rest of a page.
  }
 }
 // Repeated aligned columns (including a table continuation) localise a grid.
 let cluster=[];
 function flush(){
  if(cluster.length>=2||cluster.some(isGrade)){
   const first=cluster[0],last=cluster[cluster.length-1];
   let top=first.top-3,bottom=last.bottom+4;
   // Include wrapped cells between aligned rows; retain neighbouring rows that
   // remain aligned with the first/last cell and close to the grid.
   const prev=rows[rows.indexOf(first)-1],next=rows[rows.indexOf(last)+1];
   if(prev&&tableHeader(prev)&&first.top-prev.bottom<28)top=prev.top-3;
   if(next&&!stopHeading(next)&&!tableHeader(next)&&next.top-last.bottom<Math.max(18,last.height*1.4)&&Math.abs(next.x-last.x)<8)bottom=next.bottom+3;
   push(top,bottom,'Original table / aligned columns');
  }
  cluster=[];
 }
 for(const z of rows){
  if(stopHeading(z)){flush();continue}
  if(z.largeGaps>0||isGrade(z)){
   if(cluster.length&&z.top-cluster[cluster.length-1].bottom>Math.max(65,z.height*5))flush();
   cluster.push(z)
  }else if(cluster.length&&z.top-cluster[cluster.length-1].bottom>Math.max(65,z.height*5))flush();
 }
 flush();
 // For a table-specific link with no geometry/caption detected, retain that
 // selected source slice, not unrelated pages selected for ordinary prose.
 if(!out.length&&signals.directTable)push(lo,hi,'Original table');
 // Snap boundaries to complete text rows. This avoids splitting a row between
 // the reflowed text and the original image. Merge only overlapping regions.
 const sorted=out.sort((a,b)=>a.lo-b.lo),merged=[];
 for(const band of sorted){
  for(let pass=0;pass<2;pass++)for(const z of rows){if(z.top<band.hi&&z.bottom>band.lo){band.lo=Math.max(lo,Math.min(band.lo,z.top-1));band.hi=Math.min(hi,Math.max(band.hi,z.bottom+1))}}
  const prev=merged[merged.length-1];if(prev&&band.lo<=prev.hi+2){prev.hi=Math.max(prev.hi,band.hi)}else merged.push(band)
 }
 return merged;
}
const ruleCache=new Map();
async function scanTableRules(page,base,lo,hi){
 const cacheKey=page.pageNumber+'|'+lo+'|'+hi;if(ruleCache.has(cacheKey))return ruleCache.get(cacheKey);
 const scale=Math.min(1.5,900/base.width),vp=page.getViewport({scale});
 const canvas=document.createElement('canvas');canvas.width=Math.ceil(vp.width);canvas.height=Math.ceil(vp.height);
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 await page.render({canvasContext:ctx,viewport:vp}).promise;
 const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
 const regions=ruledRegions(pixels,canvas.width,canvas.height,scale,lo,hi);
 canvas.width=canvas.height=0;if(ruleCache.size>=100)ruleCache.delete(ruleCache.keys().next().value);ruleCache.set(cacheKey,regions);return regions
}
function appendText(article,rows){
 for(const b of textBlocks(rows)){let el=document.createElement(b.kind==='h1'?'h2':b.kind==='h2'?'h3':b.kind==='h3'?'h4':'p');el.textContent=b.text;if(b.kind.startsWith('h'))el.className=b.kind==='h1'?'eau-h-main':b.kind==='h2'?'eau-h-sub':'eau-h-small';else if(b.kind==='bullet')el.className='eau-bullet';article.append(el)}
}
async function appendVisual(article,page,base,band,g,seq){
 const scale=Math.min(3,Math.max(2,1600/base.width)),vp=page.getViewport({scale});
 const raw=document.createElement('canvas');raw.width=Math.ceil(vp.width);raw.height=Math.ceil(vp.height);
 await page.render({canvasContext:raw.getContext('2d'),viewport:vp}).promise;
 if(g!==generation||seq!==renderSequence)return;
 const top=Math.max(0,Math.floor(band.lo*scale)),bottom=Math.min(raw.height,Math.ceil(band.hi*scale));if(bottom<=top)return;
 const canvas=document.createElement('canvas');canvas.width=raw.width;canvas.height=bottom-top;canvas.getContext('2d').drawImage(raw,0,top,raw.width,bottom-top,0,0,canvas.width,canvas.height);raw.width=raw.height=0;
 const wrap=document.createElement('section');wrap.className='eau-visual';
 const title=document.createElement('div');title.className='eau-visual-title';title.textContent=band.label+' · original PDF';
 const tools=document.createElement('div');tools.className='eau-visual-controls';
 const scroll=document.createElement('div');scroll.className='eau-visual-scroll';
 const hint=document.createElement('span');hint.textContent='Swipe sideways to read all columns';
 let fit=false;const width=()=>{canvas.style.width=fit?'100%':Math.max(660,Math.round(base.width*1.15))+'px';hint.textContent=fit?'Fit to screen':'Swipe sideways to read all columns'};
 const toggle=document.createElement('button');toggle.type='button';toggle.textContent='Fit width';toggle.onclick=()=>{fit=!fit;toggle.textContent=fit?'Readable size':'Fit width';width()};
 const expand=document.createElement('button');expand.type='button';expand.textContent='Full screen';expand.onclick=async()=>{if(wrap.requestFullscreen){try{if(document.fullscreenElement)await document.exitFullscreen();else await wrap.requestFullscreen();return}catch(e){}}fit=false;width();scroll.scrollIntoView({block:'start'})};
 tools.append(toggle,expand,hint);scroll.append(canvas);wrap.append(title,tools,scroll);article.append(wrap);width()
}
function updateModeUI(){
 $('readingMode').setAttribute('aria-pressed',String(mode==='reading'));
 $('pdfMode').setAttribute('aria-pressed',String(mode==='pdf'));
 $('pages').style.setProperty('--reading-size',fontSize+'px');
 $('zoomLabel').textContent=mode==='reading'?fontSize+' px':Math.round(zoom*100)+'%';
 $('layoutNote').textContent=mode==='reading'?'Mobile reading: original text with coloured headings; detected table regions keep the original grid. Swipe sideways inside tables.':'Original page layout · edge-to-edge. Use A+ to enlarge and swipe horizontally if needed.';
}

let activePager=null;
function buildPageQueue(slices){
 const tasks=[];
 for(const slice of slices){const last=slice.end?slice.end.p:slice.start.p;for(let i=slice.start.p;i<=last;i++){tasks.push({slice,i,first:i===slice.start.p,last})}}
 return tasks;
}
function disposePager(){if(activePager){activePager.observer?.disconnect();activePager=null}}
async function renderRange(start,end,target,partial,keepMode=false){
 const g=generation,seq=++renderSequence;
 disposePager();
 range={start,end,target,partial};hide('fallback');hide('setup');show('reader');
 if(!keepMode&&!modeChoice)mode='reading';
 updateModeUI();status('Opening first page…');
 $('sourceLabel').textContent=target.label+' · PDF page '+start.p+(end&&end.p!==start.p?'–'+end.p:'');
 $('endnote').textContent=partial?'One original page only. Exact section end is not established.':'Original document sections. Reading mode reflows text and preserves detected table regions. Original PDF remains available for verification.';
 const box=$('pages');box.replaceChildren();
 const slices=target.slices||[{start,end,table:/^table\s+\d/i.test(target.phrase),label:target.label}];
 if(target.slices)$('sourceLabel').textContent='EAU 2026 · mapped original sections · '+slices.length+' continuous range(s)';
 const tasks=buildPageQueue(slices);let at=0,busy=false,failed=false;
 const sentinel=document.createElement('div');sentinel.className='page-sentinel';
 const message=document.createElement('p');message.setAttribute('role','status');message.textContent='Preparing pages…';
 const next=document.createElement('button');next.type='button';next.textContent='Load next page';
 sentinel.append(message,next);box.append(sentinel);
 const valid=()=>g===generation&&seq===renderSequence;
 async function renderPage(task,host){
 const {slice,i,first,last}=task,start=slice.start,end=slice.end;
 if(target.slices&&first){const heading=document.createElement('div');heading.className='source-range';heading.textContent=slice.label+' · PDF '+start.p+'–'+last;host.append(heading)}
   const pdfPage=await doc.getPage(i),base=pdfPage.getViewport({scale:1});
   if(g!==generation||seq!==renderSequence)return;
   const lower=i===start.p?Math.max(0,start.y-3):0;
   const upper=end&&i===end.p?Math.min(base.height,Math.max(0,end.y-3)):base.height;
   if(upper<=lower){pdfPage.cleanup();return}
   if(mode==='reading'){
    const content=await pdfPage.getTextContent();if(g!==generation||seq!==renderSequence)return;
    const rows=readingRows(content.items,base,lower,upper);
    const article=document.createElement('article');article.className='reflow-page';
    const marker=document.createElement('div');marker.className='page-marker';marker.textContent='Original PDF · page '+i;article.append(marker);
    let rules=[];try{rules=await scanTableRules(pdfPage,base,lower,upper)}catch(e){}
    if(g!==generation||seq!==renderSequence)return;
    if(matchedEdition&&EAU_TABLE_SAMPLES[i])rules.push(...EAU_TABLE_SAMPLES[i].map(([lo,hi])=>({lo,hi,label:'Original table'})).filter(z=>z.hi>lower&&z.lo<upper));
    const bands=visualBands(rows,lower,upper,{directTable:slice.table,rules});
    let cursor=lower;
    for(const band of bands){appendText(article,rows.filter(z=>z.y>=cursor&&z.bottom<=band.lo));await appendVisual(article,pdfPage,base,band,g,seq);if(g!==generation||seq!==renderSequence)return;cursor=band.hi}
    appendText(article,rows.filter(z=>z.y>=cursor));
    host.append(article);
   }else{
    const scale=Math.min(2.8,Math.max(1.7,1500/base.width)),view=pdfPage.getViewport({scale});
    const lo=Math.floor(lower*scale),hi=Math.min(Math.ceil(view.height),Math.ceil(upper*scale));
    if(hi<=lo){pdfPage.cleanup();return}
    const raw=document.createElement('canvas');raw.width=Math.ceil(view.width);raw.height=Math.ceil(view.height);
    await pdfPage.render({canvasContext:raw.getContext('2d'),viewport:view}).promise;if(g!==generation||seq!==renderSequence)return;
    const canvas=document.createElement('canvas');canvas.width=raw.width;canvas.height=hi-lo;canvas.getContext('2d').drawImage(raw,0,lo,raw.width,hi-lo,0,0,canvas.width,canvas.height);raw.width=raw.height=0;
    const holder=document.createElement('div');holder.className='canvas-holder';canvas.style.width=(zoom*100)+'%';holder.append(canvas);host.append(holder);
   }

   pdfPage.cleanup();
 }
 async function advance(){
 if(!valid()||busy||at>=tasks.length)return;
 busy=true;failed=false;next.disabled=true;message.textContent='Loading page '+(at+1)+' of '+tasks.length+'…';
 const host=document.createElement('div');host.className='reference-page-block';
 try{
 await renderPage(tasks[at],host);if(!valid())return;
 box.insertBefore(host,sentinel);at++;hide('loading');
 message.textContent=at===tasks.length?'All '+tasks.length+' source pages loaded.':at+' / '+tasks.length+' source pages loaded';
 if(at===tasks.length){next.hidden=true;activePager?.observer?.disconnect()}
 else {next.hidden=false;next.textContent='Load next page'}
 }catch(e){if(valid()){hide('loading');failed=true;message.textContent='Page '+(at+1)+' could not load. Your previous pages remain available.';next.textContent='Retry page';next.hidden=false;activePager?.observer?.disconnect()}}
 finally{busy=false;next.disabled=false}
 // Continue only while the next-page marker is close to the viewport.
 if(valid()&&!failed&&at<tasks.length&&sentinel.getBoundingClientRect().top<window.innerHeight+350)requestAnimationFrame(()=>advance());
 }
 next.onclick=()=>advance();
 activePager={observer:null};
 if('IntersectionObserver'in window){activePager.observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)&&!failed)advance()},{rootMargin:'350px'});activePager.observer.observe(sentinel)}
 window.scrollTo(0,0);
 await advance();
}
function setMode(next){if(mode===next)return;modeChoice=true;mode=next;updateModeUI();if(range)renderRange(range.start,range.end,range.target,range.partial,true)}
function adjust(d){if(mode==='reading'){fontSize=Math.max(15,Math.min(30,fontSize+d*2));try{localStorage.setItem('uroonco-reference-font',String(fontSize))}catch(e){}}else{zoom=Math.max(1,Math.min(3,zoom+d*.25));$('pages').querySelectorAll('canvas').forEach(c=>c.style.width=(zoom*100)+'%')}updateModeUI()}
$('readingMode').onclick=()=>setMode('reading');$('pdfMode').onclick=()=>setMode('pdf');
$('plus').onclick=()=>adjust(1);$('minus').onclick=()=>adjust(-1);
if(document.fullscreenEnabled&&document.documentElement.requestFullscreen){$('fullscreen').hidden=false;$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch(e){}};document.addEventListener('fullscreenchange',()=>{$('fullscreen').textContent=document.fullscreenElement?'Exit full screen':'Full screen'})}
async function openFile(blob,name,replacement=false,knownHash=null){
 const g=++generation;disposePager();ruleCache.clear();modeChoice=false;range=null;hide('setup');hide('fallback');hide('reader');status('Opening '+name+'…');currentBlob=blob;
 try{const pdf=await lib();const bytes=new Uint8Array(await blob.arrayBuffer());matchedEdition=false;let fileHash=knownHash;try{if(!fileHash){const hash=await crypto.subtle.digest('SHA-256',bytes);fileHash=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')}matchedEdition=fileHash===EAU_FILE_SHA}catch(e){}const next=await pdf.getDocument({data:bytes,isEvalSupported:false}).promise;if(g!==generation){await next.destroy();return}if(doc)await doc.destroy();doc=next;
 const key='index44b|'+(doc.fingerprints?.[0]||name+'|'+blob.size);let cached=null;if(db&&!replacement){try{cached=await get(key)}catch(e){}}
 if(db&&(replacement||!knownHash)){try{await put('pdf',{blob,name,hash:fileHash})}catch(e){}}
 if(matchedEdition&&doc.numPages===2225&&await openMapped())return;
 if(subId!=='0'&&!/^\d+$/.test(subId)){fail('This is a different PDF edition. Open the matching 2,225-page EAU 2026 full compilation for the verified section coordinates.');return;}
 entries=Array.isArray(cached)?cached:await index(doc,g);if(g!==generation||!entries)return;
 if(db&&!cached){try{await put(key,entries)}catch(e){}}
 const ts=targets();if(ts.length){const selected=ts[Number(subId)]||ts[0];$('title').textContent=selected.label;await openTopic(selected);}
 else{hide('loading');show('fallback');$('failure').textContent='Your original PDF is ready. Open any clinical Reference; the corresponding passage will load automatically.';$('alternatives').replaceChildren();$('notes').textContent='Open reference index';}
 }catch(e){hide('loading');show('setup');show('fallback');$('failure').textContent='Unable to open the PDF: '+String(e.message||e)}
}
for(const id of ['file','replace'])$(id).onchange=()=>{const f=$(id).files[0];if(f)openFile(f,f.name,true)};
$('forget').onclick=async()=>{generation++;disposePager();try{if(db){const t=db.transaction('files','readwrite');t.objectStore('files').clear()}if(doc)await doc.destroy()}catch(e){}doc=null;entries=[];hide('reader');hide('fallback');hide('loading');show('setup')};
(async()=>{try{db=await openDB();const saved=await get('pdf');if(saved?.blob){await openFile(saved.blob,saved.name,false,saved.hash||null);return}}catch(e){}hide('loading');show('setup')})();
