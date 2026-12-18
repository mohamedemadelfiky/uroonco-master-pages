const CACHE='uroonco-patient-53',PREVIOUS='uroonco-patient-52';
const A=['./','./index.html','./patient-53.html','./patient-core-30.js','./patient-53.js','./medical-53.js','./reference-53.html','./original-53.html','./original-reader-53.mjs','./reference-data-53.js','./engine.js','./prognosis.js','./bladder.js','./manifest.webmanifest','./brand-192.png','./brand-512.png','./brand.svg'];
const CDN=['https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/','https://unpkg.com/pdfjs-dist@4.10.38/build/'];
const allowedCDN=u=>CDN.some(base=>u===base+'pdf.mjs'||u===base+'pdf.worker.mjs');
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(A.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith('uroonco-')&&k!==CACHE&&k!==PREVIOUS).map(k=>caches.delete(k)));await self.clients.claim()})()));
async function fetchBounded(req,ms){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),ms);try{return await fetch(req,{signal:controller.signal})}finally{clearTimeout(timer)}}
async function serve(req){const cache=await caches.open(CACHE),u=new URL(req.url),root=new URL(self.registration.scope);const entry=u.origin===root.origin&&(u.pathname===root.pathname||u.pathname===root.pathname+'index.html');const cached=await cache.match(req,{ignoreSearch:!allowedCDN(req.url)});if(cached&&!entry)return cached;
 try{const response=await fetchBounded(req,entry?3000:15000);if(response.ok){try{await cache.put(req,response.clone())}catch(e){}return response}if(cached)return cached;const previous=await (await caches.open(PREVIOUS)).match(req,{ignoreSearch:true});return previous||response}
 catch(e){if(cached)return cached;const previous=await (await caches.open(PREVIOUS)).match(req,{ignoreSearch:true});if(previous)return previous;return new Response('Resource unavailable. Reconnect and reload the reference.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})}
}
self.addEventListener('fetch',e=>{const req=e.request;if(req.method!=='GET'||req.headers.has('range'))return;if(!req.url.startsWith(self.registration.scope)&&!allowedCDN(req.url))return;e.respondWith(serve(req))});
