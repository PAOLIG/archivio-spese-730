/* Dati condivisi tra dispositivi. Ogni voce (documento, familiare, tipo, cartella) ha un orario: vince la modifica più recente di quella voce.
   Ogni dispositivo scrive solo il proprio file su Drive e legge quelli degli altri: nessuno sovrascrive il lavoro altrui. */
self.Sync=({flat,apply,persist,touched,legacy})=>{
let R={},tm;const S={dev:'',fid:'',par:'',ver:{},dirty:false},str=JSON.stringify;
const saved=()=>({fmt:5,dev:S.dev,fid:S.fid,par:S.par,ver:S.ver,dirty:S.dirty,R});
/* Confronta lo stato attuale con l'ultimo noto e data solo ciò che è cambiato */
const commit=()=>{const F=flat(),now=Date.now();let ch=false;
 for(const k in F){const r=R[k];if(!r||r.x||str(r.v)!==str(F[k])){R[k]={t:Math.max(now,(r?.t||0)+1),v:JSON.parse(str(F[k]))};ch=true}}
 for(const k in R)if(!R[k].x&&!(k in F)){R[k]={t:Math.max(now,R[k].t+1),x:1,v:R[k].v};ch=true}
 if(ch)S.dirty=true;return ch};
/* Formato 1: codici fiscali in chiaro dentro i familiari. Si tolgono da ogni voce, anche da quelle eliminate */
const strip=(k,n)=>{const c=k.startsWith('p/')&&n.v?.cf;if(!c)return'';n.v={...n.v};delete n.v.cf;return c};
const init=(o,defaults)=>{if(o?.R){R=o.R;Object.assign(S,{dev:o.dev,fid:o.fid||'',par:o.par||'',ver:o.ver||{},dirty:!!o.dirty});if(o.fmt!==5){/* La versione precedente segnava come letti anche i file in un formato che non capiva: si rilegge tutto */S.ver={};if(![2,3,4].includes(o.fmt)){for(const k in R)strip(k,R[k]);S.dirty=true}}}
 else{S.dev=Math.random().toString(36).slice(2,8);for(const k in defaults)R[k]={t:0,v:defaults[k]};S.dirty=true}
 commit();persist(saved())};
const merge=o=>{if(![1,2,3,4,5].includes(o?.v)||!o.R||typeof o.R!=='object')return false;commit();let ch=false;const L={};
 for(const[k,n]of Object.entries(o.R)){if(!/^[a-z]+(\/|$)/.test(k)||typeof n?.t!=='number'||n.v==null)continue;const cf=strip(k,n);if(cf&&!n.x)L[k.slice(2)]=cf;const r=R[k];if(!r||n.t>r.t||n.t===r.t&&str(n)>str(r)){R[k]=n;ch=true}}
 if(ch){apply(JSON.parse(str(R)));commit()}if(Object.keys(L).length)legacy(L);return ch};
/* Chiamabile a ogni salvataggio: se nulla è cambiato non fa niente */
const touch=()=>{clearTimeout(tm);tm=setTimeout(()=>{if(commit()){persist(saved());touched()}},250)};
return{S,init,commit,merge,touch,save:()=>persist(saved()),file:()=>str({v:5,dev:S.dev,R})}};
