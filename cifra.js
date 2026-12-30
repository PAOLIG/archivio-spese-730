/* Cifra i codici fiscali prima che escano dal dispositivo: PBKDF2-SHA256 (600.000 giri) e AES-GCM a 256 bit.
   La password non viene mai salvata. Sul dispositivo resta una chiave che il browser usa ma non lascia leggere. */
self.Cifra=(()=>{const E=new TextEncoder,D=new TextDecoder,G=600000,PROVA='archivio-spese-730';
const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u))),raw=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const derive=async(pw,s,n)=>crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:raw(s),iterations:n},await crypto.subtle.importKey('raw',E.encode(pw.normalize('NFKC')),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
const enc=async(K,t,id)=>{const iv=crypto.getRandomValues(new Uint8Array(12));return{k:K.s,i:b64(iv),c:b64(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:E.encode(id)},K.key,E.encode(t)))}};
const dec=async(K,x,id)=>D.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:raw(x.i),additionalData:E.encode(id)},K.key,raw(x.c)));
/* rec è condiviso: sale, numero di giri e una prova per riconoscere la password giusta */
const create=async pw=>{const s=b64(crypto.getRandomValues(new Uint8Array(16))),K={s,key:await derive(pw,s,G)};return{K,rec:{s,n:G,p:await enc(K,PROVA,'prova')}}};
const unlock=async(pw,rec)=>{if(!(rec.n>=1e5&&rec.n<=5e6))return null;const K={s:rec.s,key:await derive(pw,rec.s,rec.n)};try{return await dec(K,rec.p,'prova')===PROVA?K:null}catch{return null}};
return{create,unlock,enc,dec}})();
