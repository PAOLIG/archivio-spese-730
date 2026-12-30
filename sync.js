/* Dati condivisi tra dispositivi. Ogni voce (documento, familiare, tipo, cartella) ha un orario: vince la modifica più recente di quella voce.
   Ogni dispositivo scrive solo il proprio file su Drive e legge quelli degli altri: nessuno sovrascrive il lavoro altrui. */
self.Sync=({flat,apply,persist,touched})=>{
let R={},tm;const S={dev:'',fid:'',ver:{},dirty:false},str=JSON.stringify;
const saved=()=>({dev:S.dev,fid:S.fid,ver:S.ver,dirty:S.dirty,R});
/* Confronta lo stato attuale con l'ultimo noto e data solo ciò che è cambiato */
const commit=()=>{const F=flat(),now=Date.now();let ch=false;
 for(const k in F){const r=R[k];if(!r||r.x||str(r.v)!==str(F[k])){R[k]={t:Math.max(now,(r?.t||0)+1),v:JSON.parse(str(F[k]))};ch=true}}
 for(const k in R)if(!R[k].x&&!(k in F)){R[k]={t:Math.max(now,R[k].t+1),x:1,v:R[k].v};ch=true}
 if(ch)S.dirty=true;return ch};
const init=(o,defaults)=>{if(o?.R){R=o.R;Object.assign(S,{dev:o.dev,fid:o.fid||'',ver:o.ver||{},dirty:!!o.dirty})}
 else{S.dev=Math.random().toString(36).slice(2,8);for(const k in defaults)R[k]={t:0,v:defaults[k]};S.dirty=true}
 commit();persist(saved())};
const merge=o=>{if(o?.v!==1||!o.R||typeof o.R!=='object')return false;commit();let ch=false;
 for(const[k,n]of Object.entries(o.R)){if(!/^[a-z]+(\/|$)/.test(k)||typeof n?.t!=='number'||n.v==null)continue;const r=R[k];if(!r||n.t>r.t||n.t===r.t&&str(n)>str(r)){R[k]=n;ch=true}}
 if(ch){apply(JSON.parse(str(R)));commit()}return ch};
/* Chiamabile a ogni salvataggio: se nulla è cambiato non fa niente */
const touch=()=>{clearTimeout(tm);tm=setTimeout(()=>{if(commit()){persist(saved());touched()}},250)};
return{S,init,commit,merge,touch,save:()=>persist(saved()),file:()=>str({v:1,dev:S.dev,R})}};
