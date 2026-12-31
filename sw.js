/* App apribile senza rete. Pagine e codice: prima la rete, poi la copia salvata. Librerie: prima la copia salvata. */
const V='spese-5',CORE=['./','index.html','lettura.js','dati.js','ritaglio.js','config.js','cifra.js','sync.js','stampa.js','drive.js','manifest.webmanifest','icona-192.png'];
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))))});
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('spese-')&&x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);if(q.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(registration.scope))return;
 const put=r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open(V).then(x=>x.put(q,c)))}return r},old=()=>caches.match(q,{ignoreSearch:true});
 if(/\/lib\/|\/ita\.js$/.test(u.pathname))return e.respondWith(old().then(r=>r||fetch(q).then(put)));
 e.respondWith(fetch(q.url,{cache:'no-cache'}).then(put).catch(()=>old().then(r=>r||Response.error())))});
