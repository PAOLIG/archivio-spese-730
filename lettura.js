/* Legge l'importo da foto e PDF dentro il browser: nessun file viene inviato.
   leggiDocumento(blob) -> {am: [{v: numero, s: punteggio}] dal più probabile, farm: 1 se è di una farmacia, med: 1 se è una spesa sanitaria, cf: codici fiscali letti, txt: testo letto, info: dati del documento (dati.js)}. */
{
const LIB=new URL('lib/',document.baseURI).href,PDF=LIB,TES=LIB,CORE=LIB.slice(0,-1);
const loaded={};
const load=src=>loaded[src]??=new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{delete loaded[src];s.remove();no(Error('script '+src))};document.head.append(s)});
const late=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(Error('tempo scaduto')),ms))]);

/* Dal testo agli importi */
const RULES=[
 [/netto a pagare|importo pagato|totale pagato/,110],
 [/totale complessivo|totale a pagare|totale (documento|fattura|ricevuta|dovuto|generale|euro|eur)|importo (totale|dovuto|complessivo|da pagare)|da pagare/,100],
 [/pagamento elettronico|carta di credito|bancomat|\bpos\b/,80],
 [/\btotale\b|\btot\b/,75],
 [/importo|pagat[oi]|€|\beuro?\b/,45]];
const LOW=/sub\s?-?\s?totale|imponibile|(di cui|totale|importo) iva|\biva\b|resto|contant|sconto|acconto|bollo|risparmi|\bpunti\b|non riscosso/;
const amounts=l=>{const out=[],re=/(^|[^\d.,\/-])(\d{1,3}(?:[.' ]\d{3})+|\d{1,6})\s?([,.])\s?(\d{2})(?!\d|[.,\/:-]\d|\s?%)/g;let m;while(m=re.exec(l)){const v=+(m[2].replace(/\D/g,'')+'.'+m[4]);if(v>0&&v<1e6)out.push(v);re.lastIndex=m.index+m[0].length}return out};
const rank=text=>{const L=text.split('\n').map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean),A=L.map(amounts),best=new Map;
 const put=(v,s)=>best.set(v,Math.max(best.get(v)||0,s));
 L.forEach((l,i)=>{const t=l.toLowerCase(),rule=RULES.find(r=>r[0].test(t))?.[1]||0,low=LOW.test(t);
  if(A[i].length){const top=Math.max(...A[i]);for(const v of A[i])put(v,v!==top?5:low&&rule<100?5:rule||10)}
  else if(rule>=75&&!(low&&rule<100&&!/totale.*totale|imponibile.*totale/.test(t))){const j=[i+1,i+2].find(k=>A[k]?.length);if(j)put(Math.max(...A[j]),rule-5)}});
 return[...best].map(([v,s])=>({v,s})).sort((a,b)=>b.s-a.s||b.v-a.v)};

/* Parole lette male: confronto senza spazi, con le lettere che si somigliano ridotte a una sola, ammettendo k errori */
const fold=t=>t.toLowerCase().normalize('NFD').replace(/[^a-z0-9|!]/g,'').replace(/[nh]/g,'m').replace(/[tl1|!j]/g,'i').replace(/0/g,'o').replace(/5/g,'s').replace(/8/g,'b');
const like=(text,word,k)=>{const p=fold(word);let d=Array.from({length:p.length+1},(_,i)=>i);for(const c of text){const n=[0];for(let i=1;i<=p.length;i++)n[i]=Math.min(d[i-1]+(p[i-1]===c?0:1),d[i]+1,n[i-1]+1);d=n;if(d[p.length]<=k)return true}return false};
/* farm: il nome dice farmacia, oppure è uno scontrino con le diciture sanitarie. med: solo diciture sanitarie. Una CU non conta */
const kind=text=>{const t=text.toLowerCase(),all=fold(text),lines=text.split('\n').filter(l=>/[a-z]{3}/i.test(l)),top=lines.slice(0,8).map(fold);if(like(all,'certificazione unica',2))return{farm:0,med:0,cu:1};
 const name=/farmac/.test(t)||top.some(l=>like(l,'farmacia',1)),med=['dispositivo medico','dispositivi medici','totale detraibile'].some(w=>like(all,w,2))||['disp.medico','tipi spesa 730','medicinale','medicinali'].some(w=>like(all,w,1));
 const till=like(all,'documento commerciale',4)||like(all,'di vendita o prestazione',3),other=/ottic|occhial|lenti|dentist|odontoiatr|ortoped|sanitaria/.test(t);
 /* Fatture sanitarie: esenzione IVA dell'art. 10 n. 18, ticket, prestazioni mediche */
 const san=/\bart\.?\s*10\b[^\n]{0,30}\b18\b|ticket prestazioni sanitarie|prestazion[ei] sanitari|odontoiatr|fisioterap|poliambulator/.test(t);
 return{farm:name||med&&till&&!other?1:0,med:name||med||san?1:0}};

/* Codici fiscali: 16 caratteri con lettere e cifre in posti fissi, quindi gli scambi tipici (O/0, S/5...) si correggono */
const DIG={O:0,Q:0,D:0,I:1,L:1,J:1,Z:2,S:5,B:8,G:6,T:7,A:4},LET={0:'O',1:'I',2:'Z',5:'S',8:'B',6:'G',4:'A',7:'T'},NUM=new Set([6,7,9,10,12,13,14]);
const cfNorm=w=>{let o='',fix=0;for(let i=0;i<16;i++){const c=w[i];if(NUM.has(i)){if(/\d/.test(c))o+=c;else if(c in DIG){o+=DIG[c];fix++}else if(/[MNPRUV]/.test(c))o+=c;else return null}else if(/[A-Z]/.test(c))o+=c;else if(c in LET){o+=LET[c];fix++}else return null}return{o,fix}};
const ODD=[1,0,5,7,9,13,15,17,19,21,2,4,18,20,11,3,6,8,12,14,16,10,22,25,24,23];
self.cfValido=c=>{if(!/^[A-Z]{6}[\dLMNPQRSTUV]{2}[ABCDEHLMPRST][\dLMNPQRSTUV]{2}[A-Z][\dLMNPQRSTUV]{3}[A-Z]$/.test(c))return false;let s=0;for(let i=0;i<15;i++){const n=/\d/.test(c[i])?+c[i]:c.charCodeAt(i)-65;s+=i%2?n:ODD[n]}return c.charCodeAt(15)-65===s%26};
const codes=text=>{const m=new Map;for(const l of text.toUpperCase().split('\n')){/* Il codice di chi emette sta accanto alla partita IVA */if(/P\.?\s?IVA|\bIBAN\b/.test(l))continue;const at=new Set;let j='';for(const m of l.matchAll(/[A-Z0-9]+/g)){at.add(j.length);j+=m[0]}at.add(j.length);for(let i=0;i+16<=j.length;i++){const w=j.slice(i,i+16),n=cfNorm(w);if(!n)continue;const raw=cfValido(w),ok=raw||cfValido(n.o);if(n.fix>3&&!ok)continue;const o=raw?w:n.o,day=+o.slice(9,11);m.set(o,ok&&at.has(i)&&at.has(i+16)&&[...at].filter(x=>x>i&&x<i+16).length<2&&!(day<1||day>71||day>31&&day<41)?1:0)}}return[...m].map(([c,ok])=>({c,ok})).sort((a,b)=>b.ok-a.ok).slice(0,40)};
/* Quale familiare: codice uguale, o con al massimo 2 caratteri letti male se nessun altro è vicino. Due familiari trovati = null */
self.cfDiChi=(cf,ppl)=>{const hit=new Set;for(const{c}of cf){const a=cfNorm(c)?.o||c,d=ppl.filter(p=>p.cf).map(p=>{const b=cfNorm(p.cf)?.o||p.cf;let n=0;for(let i=0;i<16;i++)n+=a[i]!==b[i];return{p,n}}).sort((x,y)=>x.n-y.n);if(d[0]&&d[0].n<=2&&(!d[1]||d[1].n-d[0].n>=2))hit.add(d[0].p.id)}return hit.size===1?[...hit][0]:hit.size?null:''};

/* Lettura ottica: un solo lavoratore, chiuso dopo un minuto senza uso */
let W=null,idle;
const worker=()=>W??=(async()=>{await Promise.all([load(TES+'tesseract.min.js'),load('ita.js')]);
 /* I dati della lingua passano dentro lo script: la pagina non può scaricarli da altri siti */
 const boot=URL.createObjectURL(new Blob(['const D="',self.ITA_B64,`",F=self.fetch;self.fetch=(u,o)=>String(u).includes("traineddata")?Promise.resolve(new Response(Uint8Array.from(atob(D),c=>c.charCodeAt(0)))):F(u,o);importScripts("${TES}worker.min.js");`],{type:'text/javascript'}));
 const w=await Tesseract.createWorker('ita',1,{workerPath:boot,corePath:CORE,cacheMethod:'none',errorHandler(){}});
 await w.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'});return w})().catch(e=>{W=null;throw e});
const ocr=async c=>{clearTimeout(idle);const w=await late(worker(),90000);try{return(await late(w.recognize(c),90000)).data.text}catch(e){w.terminate();W=null;throw e}finally{if(W)idle=setTimeout(()=>{w.terminate();W=null},60000)}};
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.round(w);c.height=Math.round(h);const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);return[c,x]};
const photo=async blob=>{const u=URL.createObjectURL(blob);try{const i=new Image;i.src=u;await i.decode();const k=Math.min(3,Math.max(1,1400/i.naturalWidth),2400/Math.max(i.naturalWidth,i.naturalHeight)),[c,x]=canvas(i.naturalWidth*k,i.naturalHeight*k);x.filter='grayscale(1) contrast(1.3)';x.drawImage(i,0,0,c.width,c.height);return c}finally{URL.revokeObjectURL(u)}};
/* Alcuni PDF hanno un testo interno senza senso (caratteri non associati alle lettere): in quel caso si legge l'immagine */
const legible=t=>{const s=t.replace(/\s/g,''),w=t.toLowerCase().match(/[a-zà-ù]{3,}/g)||[];return s.length>25&&(s.match(/[a-zà-ù0-9€.,]/gi)||[]).length>s.length*.7&&w.length>=4&&w.join('').length>s.length*.25};
const pdf=async blob=>{await load(PDF+'pdf.min.js');pdfjsLib.GlobalWorkerOptions.workerSrc=PDF+'pdf.worker.min.js';
 const task=pdfjsLib.getDocument({data:new Uint8Array(await blob.arrayBuffer()),isEvalSupported:false}),d=await late(task.promise,45000);
 try{let all='';const n=Math.min(d.numPages,6);
  for(let p=1;p<=n;p++){const rows=[];for(const t of(await(await d.getPage(p)).getTextContent()).items){if(!t.str?.trim())continue;const x=t.transform[4],y=t.transform[5];let r=rows.find(r=>Math.abs(r.y-y)<3);if(!r)rows.push(r={y,i:[]});r.i.push([x,t.str,x+(t.width||0)])}
   all+=rows.sort((a,b)=>b.y-a.y).map(r=>r.i.sort((a,b)=>a[0]-b[0]).map((i,k,a)=>(k?i[0]-a[k-1][2]>9?'   ':' ':'')+i[1]).join('')).join('\n')+'\n'}
  if(legible(all))return all;
  all='';for(let p=1;p<=Math.min(n,2);p++){const g=await d.getPage(p),v=g.getViewport({scale:1}),q=g.getViewport({scale:Math.min(1800/v.width,2600/v.height)}),[c,x]=canvas(q.width,q.height);await g.render({canvasContext:x,viewport:q}).promise;all+=await ocr(c)+'\n'}
  return all}finally{task.destroy()}};
let queue=Promise.resolve();
self.leggiDocumento=blob=>{const run=async()=>{const h=new Uint8Array(await blob.slice(0,4).arrayBuffer()),isPdf=String.fromCharCode(...h)==='%PDF';const t=await(isPdf?pdf(blob):photo(blob).then(ocr)),k=kind(t);return{am:rank(t),txt:t.trim(),...k,tipo:k.cu?'cu':self.genereDaTesto?genereDaTesto(t,k.farm?5:k.med?3:0):'',cf:codes(t),info:self.datiDaTesto&&!k.cu?datiDaTesto(t):{}}};const r=queue.then(run);queue=r.catch(()=>{});return r};
self.importiDaTesto=rank;self.tipoDaTesto=kind;self.codiciDaTesto=codes;
}
