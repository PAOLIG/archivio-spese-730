/* Salvataggio su Google Drive dal browser. Permesso unico: drive.file (solo file creati dall'app e cartelle scelte da te).
   Il token resta in memoria: chiudendo la pagina si perde. */
self.Drive=({docs,mine,ar,draft,names,catName,saveDoc,kv,changed,data,sheet})=>{
const C=self.GOOGLE||{},SCOPE='https://www.googleapis.com/auth/drive.file',API='https://www.googleapis.com/drive/v3/',UP='https://www.googleapis.com/upload/drive/v3/files',FT='application/vnd.google-apps.folder';
const st={on:!!(C.clientId&&C.apiKey),ready:false,busy:false,err:'',ask:null,mk:null,work:'',pulled:false,mail:'',trash:[],
 /* Due archivi separati: '' = reale, t = prova. root e dirs sono sempre quelli dell'archivio aperto */
 sets:{'':{root:null,dirs:{}},t:{root:null,dirs:{}}},get root(){return this.sets[ar()].root},set root(v){this.sets[ar()].root=v},get dirs(){return this.sets[ar()].dirs},set dirs(v){this.sets[ar()].dirs=v}};
const roots=()=>Object.values(st.sets).some(s=>s.root),used=id=>Object.values(st.sets).some(s=>s.root?.id===id||Object.values(s.dirs).some(d=>d.id===id));
let tok='',until=0,cli=null,again=false,seen=new Set,wait=null;
const pack=()=>({sets:st.sets,mail:st.mail,trash:st.trash}),save=async()=>{const r=await kv('gd',pack());data.touch();return r};
const logged=()=>!!tok&&Date.now()<until;
class Stop extends Error{}
const script=u=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>no(Error('Google non raggiungibile'));document.head.append(s)});
const load=async()=>{if(!st.on||st.ready)return;try{await Promise.all([script('https://accounts.google.com/gsi/client'),script('https://apis.google.com/js/api.js').then(()=>new Promise((ok,no)=>gapi.load('picker',{callback:ok,onerror:()=>no(Error('Finestra di scelta non caricata'))})))]);
  cli=google.accounts.oauth2.initTokenClient({client_id:C.clientId,scope:SCOPE,callback:r=>wait?.(r),error_callback:e=>wait?.({error:e.type})});st.ready=true;st.err=''}catch(e){st.err=e.message+': controlla la connessione e ricarica la pagina.'}changed()};

/* Va chiamato da un tocco, altrimenti il browser blocca la finestra */
let after=null;
const login=then=>{if(!st.ready||wait)return;after=typeof then==='function'?then:null;st.err='';
 wait=async r=>{wait=null;
  if(r.error){st.err=r.error==='popup_failed_to_open'?'Il browser ha bloccato la finestra di Google: tocca di nuovo Accedi.':r.error==='popup_closed'||r.error==='access_denied'?'Accesso non completato.':'Accesso non riuscito: '+r.error;return changed()}
  if(!google.accounts.oauth2.hasGrantedAllScopes(r,SCOPE)){st.err='Manca il permesso su Drive: accedi di nuovo e consenti l’accesso.';return changed()}
  tok=r.access_token;until=Date.now()+(+r.expires_in-60)*1e3;
  try{const m=(await call(API+'about?fields=user(emailAddress)')).user.emailAddress;
   if(st.mail&&roots()&&m!==st.mail){tok='';st.err='Hai scelto '+m+', ma l’archivio è collegato a '+st.mail+'.';return changed()}
   st.mail=m;await save()}catch(e){tok='';st.err=e.message}
  changed();const f=after;after=null;if(f&&logged())f();sync()};
 cli.requestAccessToken({prompt:'',...(st.mail?{login_hint:st.mail}:{})})};
/* Non revoca il permesso: revocandolo l'app perderebbe l'accesso alle cartelle già scelte */
const logout=()=>{tok='';changed()};

const call=async(u,o={},blob)=>{let r;try{r=await fetch(u,{...o,headers:{Authorization:'Bearer '+tok,...o.headers}})}catch{throw new Stop('Connessione assente: riprovo quando tocchi Salva ora.')}
 if(r.ok)return blob?r.blob():r.status===204?{}:r.json();
 const j=await r.json().catch(()=>({})),why=j.error?.errors?.[0]?.reason||'';
 if(r.status===401){tok='';throw new Stop('Accesso scaduto: tocca Accedi.')}
 if(why==='storageQuotaExceeded')throw new Stop('Lo spazio su Google Drive è finito.');
 if(r.status===429||r.status>=500||/rateLimit/i.test(why))throw new Stop('Google Drive è occupato: riprova tra poco.');
 throw Object.assign(Error(j.error?.message||'Errore di Google Drive '+r.status),{code:r.status})};
const json=(u,method,b)=>call(u,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
const newId=async()=>(await call(API+'files/generateIds?count=1&space=drive')).ids[0];

/* Finestra di Google. Prima scheda: si parte da una cartella precisa e si scende; seconda: tutto il Drive, per cercare. Su cellulare lo stile in index.html la porta a tutto schermo */
const view=(id,types,parent,sel)=>{const P=google.picker,v=new P.DocsView(P.ViewId[id]).setIncludeFolders(true).setMimeTypes(types).setMode(P.DocsViewMode.LIST);if(sel)v.setSelectFolderEnabled(true);if(parent)v.setParent(parent);v.setLabel?.(!parent?'Cerca in tutto Drive':parent==='root'?'Il mio Drive':'Cartella attuale');return v};
const show=(title,views,multi)=>new Promise(ok=>{const P=google.picker,b=new P.PickerBuilder();for(const v of views)b.addView(v);if(multi)b.enableFeature(P.Feature.MULTISELECT_ENABLED);
 b.setSize(Math.min(1051,Math.max(566,innerWidth-40)),Math.min(650,Math.max(350,innerHeight-40))).setTitle(title).setLocale('it').setOAuthToken(tok).setDeveloperKey(C.apiKey).setAppId(C.clientId.split('-')[0]).setCallback(d=>{if(d.action===P.Action.PICKED)ok(d.docs);else if(d.action===P.Action.CANCEL)ok([])}).build().setVisible(true)});
const pick=async(title,parent)=>{const V=[...(parent&&parent!=='root'?[parent]:[]),'root',''].map(p=>view('FOLDERS',FT,p,1)),[d]=await show(title,V);return d?{id:d.id,n:d.name}:null};
const chooseRoot=async()=>{if(!logged())return login();const a=ar(),f=await pick(a?'Scegli la cartella per le prove':'Scegli la cartella Denuncia dei Redditi');if(!f||f.id===st.root?.id||ar()!==a)return;if(used(f.id)){st.err=a?'Questa è la cartella dell’archivio reale: per le prove scegline un’altra.':'Questa cartella è già usata per le prove o per altro: scegline un’altra.';return changed()}st.root=f;st.dirs={};st.ask=null;st.err='';seen.clear();await save();changed();sync()};

/* Prende da Drive i file scelti nella finestra di Google: l'app può leggere solo quelli */
const importFiles=async(have,add)=>{if(!st.ready)return;if(!logged())return login(()=>importFiles(have,add));
 const T='application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif,'+FT,L=await show('Scegli scontrini e fatture',['root',''].map(p=>view('DOCS',T,p)),1);
 const out=[],dup=[];let err='';for(const f of L){if(f.mimeType===FT)continue;if(have(f.id)){dup.push(f.name);continue}try{const b=await call(API+'files/'+f.id+'?alt=media',{},1);out.push({name:f.name,src:f.id,blob:new Blob([b],{type:f.mimeType||b.type})})}catch(e){err='Non riesco a leggere '+f.name+'. '+e.message;break}}
 if(L.length)add(out,dup,err);changed()};

/* Trova la cartella dell'anno o del tipo. Le cartelle esistenti che l'app non può vedere si scelgono a mano: niente doppioni */
const dir=async(k,name,parent,fresh)=>{let d=st.dirs[k];
 if(d&&!seen.has(k)){const g=await call(API+'files/'+d.id+'?fields=trashed,name').catch(e=>{if(e.code===404)return null;throw e});if(!g||g.trashed){delete st.dirs[k];await save();d=null}}
 if(!d){const q=`'${parent}' in parents and mimeType='${FT}' and trashed=false and name='${name.replace(/[\\']/g,'\\$&')}'`,f=(await call(API+'files?fields=files(id,name)&q='+encodeURIComponent(q))).files[0];
  if(f)d={id:f.id,n:f.name};else if(fresh||st.make===k){const c=await json(API+'files?fields=id','POST',{name,mimeType:FT,parents:[parent]});d={id:c.id,n:name,own:1}}
  else{st.ask={k,name,parent};throw new Stop('')}
  st.make=null;st.dirs[k]=d;await save()}
 if(d.own&&d.n!==name){await json(API+'files/'+d.id,'PATCH',{name});d.n=name;await save()}
 seen.add(k);return d};
/* Nuova cartella in un punto scelto: "Il mio Drive" oppure dentro una cartella indicata nella finestra di Google */
const mkOpen=()=>{if(!logged())return login();st.mk={name:st.ask?.name||(st.root?'':ar()?'Prova 730':'Denuncia dei Redditi'),parent:st.ask?{id:st.ask.parent,n:st.ask.k.includes('/')?st.dirs[st.ask.k.split('/')[0]].n:st.root.n}:null,use:st.ask?'ask':st.root?'':'root',k:st.ask?.k};st.err='';changed()};
const mkClose=()=>{st.mk=null;st.err='';changed()};
const mkWhere=async()=>{const m=st.mk;if(!m)return;if(!logged())return login();const f=await pick('Dove creare la cartella');if(f&&st.mk===m){m.parent=f;changed()}};
const mkRoot=()=>{if(st.mk){st.mk.parent=null;changed()}};
const mkDo=async()=>{const m=st.mk;if(!m||m.busy)return;if(!logged())return login();const name=m.name.replace(/\s+/g,' ').trim();
 if(!name){st.err='Scrivi il nome della cartella.';return changed()}
 m.busy=true;st.err='';changed();const a=ar(),pid=m.parent?.id||'root';
 try{const q=`'${pid}' in parents and mimeType='${FT}' and trashed=false and name='${name.replace(/[\\']/g,'\\$&')}'`;
  if((await call(API+'files?fields=files(id)&q='+encodeURIComponent(q))).files.length)throw Error('In questo punto l’app ha già creato una cartella con lo stesso nome.');
  const f={id:(await json(API+'files?fields=id','POST',{name,mimeType:FT,parents:[pid]})).id,n:name};
  if(ar()!==a){st.mk=null;throw Error('Archivio cambiato: cartella creata ma non usata.')}
  st.mk=null;st.made='Cartella “'+name+'” creata in '+(m.parent?.n||'Il mio Drive')+'.';
  if(m.use==='root'&&!st.root){st.root=f;st.dirs={};seen.clear()}
  else if(m.use==='ask'&&st.ask?.k===m.k){st.dirs[m.k]=f;st.ask=null}
  await save()}catch(e){m.busy=false;st.err=e.code===404?'Cartella di destinazione non trovata: sceglila di nuovo.':e.message}
 changed();if(!st.mk)sync()};
const answer=async how=>{const a=st.ask;if(!a)return;if(!logged())return login();
 if(how==='pick'){const w=ar(),f=await pick('Scegli la cartella '+a.name,a.parent);if(!f||ar()!==w||!st.root)return;if(used(f.id)){st.err='Questa cartella è già usata per altro: scegline un’altra.';return changed()}st.dirs[a.k]=f;await save()}else st.make=a.k;
 st.ask=null;st.err='';changed();sync()};

const setG=async(id,fid,g)=>{const d=docs().find(x=>x.id===id),f=d?.files.find(x=>x.id===fid),w=draft()?.files.find(x=>x.id===fid);if(w)w.g=g;if(f){f.g=g;await saveDoc(d)}return!!f};
const want=(d,i)=>[d.year+1,d.cat,catName(d.cat),names(d)[i]].join('|');
const todo=()=>mine().filter(d=>!d.ex).flatMap(d=>d.files.map((f,i)=>({d,f,i}))).filter(({d,f,i})=>f.g?.s!==want(d,i)&&(f.blob||f.g?.s));
const one=async({d,f,i})=>{const y=String(d.year+1),s=want(d,i),name=names(d)[i];
 const Y=await dir(y,y,st.root.id),K=await dir(y+'/'+d.cat,catName(d.cat),Y.id,Y.own);
 let g=f.g;if(!g){g={id:await newId()};if(!await setG(d.id,f.id,g))return}
 if(!g.s){const b='archivio'+Math.random().toString(36).slice(2),type=f.blob.type||'application/pdf';
  const body=new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({id:g.id,name,parents:[K.id]})}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n`,f.blob,`\r\n--${b}--`]);
  let made=true;await call(UP+'?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+b},body}).catch(e=>{if(e.code!==409)throw e;made=false});
  if(made){await setG(d.id,f.id,{id:g.id,p:K.id,s});return}}
 const now=await call(API+'files/'+g.id+'?fields=parents,trashed').catch(e=>{if(e.code===404)return null;throw e});
 if(!now||now.trashed){await setG(d.id,f.id,undefined);again=true;return}
 const old=(now.parents||[]).filter(p=>p!==K.id);
 await json(API+'files/'+g.id+'?fields=id'+(old.length||!now.parents?'&addParents='+K.id+(old.length?'&removeParents='+old.join(','):''):''),'PATCH',{name});
 await setG(d.id,f.id,{id:g.id,p:K.id,s})};

/* Elenchi, importi e collegamenti ai file: un file di dati per dispositivo, nella cartella dell'archivio */
const UPM='?uploadType=multipart&fields=id,modifiedTime',DATI='application/json';
let purge=[];const pull=async()=>{purge=[];const q="appProperties has { key='app730' and value='dati' } and trashed=false";let L=[],pg='';
 do{const r=await call(API+'files?pageSize=100&fields=nextPageToken,files(id,modifiedTime)&q='+encodeURIComponent(q)+(pg?'&pageToken='+pg:''));L=L.concat(r.files);pg=r.nextPageToken}while(pg);
 for(const f of L)if(data.S.ver[f.id]!==f.modifiedTime){let o;try{o=await call(API+'files/'+f.id+'?alt=media')}catch(e){if(e instanceof Stop||e.code!==404&&!(e instanceof SyntaxError))throw e;continue}
  data.merge(o);if(o?.v===1){purge.push(f.id);if(f.id===data.S.fid)data.S.fid='';data.S.dirty=true}else if(!(o?.v>5))data.S.ver[f.id]=f.modifiedTime;await data.save()}
 if(data.S.fid&&!L.some(f=>f.id===data.S.fid)){const g=await call(API+'files/'+data.S.fid+'?fields=trashed').catch(e=>{if(e.code===404)return null;throw e});if(!g||g.trashed){data.S.fid='';data.S.dirty=true}}
 st.pulled=true};
const push=async()=>{data.commit();const to=(st.root||st.sets[''].root||st.sets.t.root)?.id;if(!to&&!data.S.fid)return;
 /* Il file dei dati segue la cartella dell'archivio aperto: eliminando la cartella di prova non si perde */
 if(to&&data.S.fid&&data.S.par!==to){const g=await call(API+'files/'+data.S.fid+'?fields=parents').catch(e=>{if(e.code===404)return null;throw e});
  if(g){const o=(g.parents||[]).filter(p=>p!==to);if(o.length||!g.parents)await json(API+'files/'+data.S.fid+'?fields=id&addParents='+to+(o.length?'&removeParents='+o.join(','):''),'PATCH',{});data.S.par=to;await data.save()}}
 if(!data.S.dirty)return;data.S.dirty=false;
 try{const body=data.file();let r;if(data.S.fid)r=await call(UP+'/'+data.S.fid+'?uploadType=media&fields=id,modifiedTime',{method:'PATCH',headers:{'Content-Type':DATI},body});
  else{const b='dati'+Math.random().toString(36).slice(2);r=await call(UP+UPM,{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+b},body:`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name:'Archivio spese 730 - dati '+data.S.dev+'.json',mimeType:DATI,parents:[to],appProperties:{app730:'dati'}})}\r\n--${b}\r\nContent-Type: ${DATI}\r\n\r\n${body}\r\n--${b}--`})}
  if(!data.S.fid)data.S.par=to;data.S.fid=r.id;data.S.ver[r.id]=r.modifiedTime}
 catch(e){data.S.dirty=true;if(e.code===404)data.S.fid='';throw e}finally{await data.save()}};
/* Cartelle arrivate da un altro dispositivo */
const share=sets=>{st.sets=sets;seen.clear();if(st.ask&&(!st.root||st.dirs[st.ask.k]))st.ask=null;if(st.root&&st.mk?.use==='root')st.mk=null};
/* Cambia archivio solo a salvataggio finito: un documento non può finire nella cartella dell'altro */
const turn=async f=>{while(st.busy)await new Promise(r=>setTimeout(r,100));const p=f();seen.clear();st.ask=st.mk=null;st.make=null;st.err='';await p;await save();changed();sync()};

/* Foglio di stampa degli scontrini di farmacia: un PDF per anno, aggiornato quando cambiano gli scontrini */
const summary=async()=>{for(const y of sheet.years()){const L=sheet.files(y),rec=sheet.get(y),big=sheet.big(y),sig=[big?'g':'p',...L.map(x=>x.f.id).sort()].join();if(rec?.sig===sig||!L.length&&!rec)continue;
 try{st.work='Aggiorno il foglio di stampa…';changed();
  if(!L.length){if(rec.id)await json(API+'files/'+rec.id,'PATCH',{trashed:true}).catch(e=>{if(e.code!==404)throw e});await sheet.set(y,null);continue}
  for(const x of L)if(!x.f.blob){const b=await call(API+'files/'+x.f.g.id+'?alt=media',{},1).catch(e=>{if(e.code===404)return null;throw e});if(b)await sheet.cache(x.d.id,x.f.id,new Blob([b],{type:x.f.type||'application/pdf'}))}
  const files=sheet.files(y).filter(x=>L.some(l=>l.f.id===x.f.id)).map(x=>x.f),r=await Stampa.build({files,old:rec&&rec.sig[0]===sig[0]?rec:null,big,title:(ar()?'PROVA - ':'')+'Scontrini farmacia '+y,today:sheet.today()});
  if(!r.bytes)throw Error('nessuno scontrino leggibile');
  const cat=L[0].d.cat,yy=String(y+1),Y=await dir(yy,yy,st.root.id),K=await dir(yy+'/'+cat,catName(cat),Y.id,Y.own);let id=rec?.id;
  if(id){const g=await call(API+'files/'+id+'?fields=trashed').catch(e=>{if(e.code===404)return null;throw e});if(!g||g.trashed)id=''}
  if(!id){const q=`appProperties has { key='foglio730' and value='${ar()+y}' } and trashed=false`;id=(await call(API+'files?fields=files(id)&q='+encodeURIComponent(q))).files.find(f=>!sheet.ids().includes(f.id))?.id}
  const body=new Blob([r.bytes],{type:'application/pdf'});
  if(id)await call(UP+'/'+id+'?uploadType=media&fields=id',{method:'PATCH',headers:{'Content-Type':'application/pdf'},body});
  else{const b='foglio'+Math.random().toString(36).slice(2);id=(await call(UP+'?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+b},body:new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name:`${ar()?'PROVA - ':''}Scontrini farmacia ${y} - stampa A4.pdf`,mimeType:'application/pdf',parents:[K.id],appProperties:{foglio730:ar()+y}})}\r\n--${b}\r\nContent-Type: application/pdf\r\n\r\n`,body,`\r\n--${b}--`])})).id}
  await sheet.set(y,{id,sig,it:r.it,pg:r.pg,bad:r.bad})}
 catch(e){if(e instanceof Stop)throw e;st.err='Foglio di stampa '+y+' non aggiornato: '+e.message}finally{st.work=''}}};

const bin=async()=>{for(const id of[...st.trash]){await json(API+'files/'+id,'PATCH',{trashed:true}).catch(e=>{if(e.code!==404)throw e});st.trash=st.trash.filter(x=>x!==id);await save()}};
const sync=async()=>{if(!st.on||!logged())return;if(st.busy){again=true;return}
 st.busy=true;st.err='';st.ask=null;changed();
 try{await pull();changed();if(!st.root){await bin();await push()}else do{again=false;let L,n=0;const bad=new Set;
   while((L=todo().filter(x=>!bad.has(x.f.id))).length&&n++<500){const x=L[0];try{await one(x)}catch(e){if(e instanceof Stop)throw e;bad.add(x.f.id);st.err='Non salvato: '+names(x.d)[x.i]+'. '+e.message}changed()}
   await bin();
   await summary();
   await push();
   /* I file del vecchio formato avevano i codici fiscali in chiaro: ora che i dati sono nel file nuovo si eliminano, versioni precedenti comprese */
   while(purge.length&&data.S.fid&&!data.S.dirty){const id=purge[0];await call(API+'files/'+id,{method:'DELETE'}).catch(e=>{if(e.code!==404)throw e});purge.shift();delete data.S.ver[id];await data.save()}
  }while(again)}
 catch(e){if(e.message)st.err=e.message}
 st.busy=false;changed()};
/* File tolti dall'app: vanno nel cestino di Drive, da cui si recuperano */
const drop=async(fs,later)=>{const ids=fs.map(f=>f.g?.id).filter(Boolean);if(!ids.length)return;st.trash=[...new Set([...st.trash,...ids])];await save();changed();later?setTimeout(sync,later):sync()};
const undrop=async fs=>{for(const f of fs)if(f.g){if(st.trash.includes(f.g.id))st.trash=st.trash.filter(x=>x!==f.g.id);else delete f.g}await save();changed()};
const init=async g=>{if(g)Object.assign(st,{sets:g.sets||{'':{root:g.root||null,dirs:g.dirs||{}},t:{root:null,dirs:{}}},mail:g.mail||'',trash:g.trash||[]});load()};
addEventListener('online',()=>st.ready?sync():load());
/* Con la pagina aperta e l'accesso attivo, cerca novità ogni minuto e quando torni sull'app */
const look=()=>{if(document.visibilityState==='visible'&&logged()&&!st.busy&&!st.ask&&!st.mk)sync()};
setInterval(look,6e4);document.addEventListener('visibilitychange',look);
return{st,init,pack,share,turn,importFiles,logged,login,logout,chooseRoot,answer,sync,drop,undrop,todo,mkOpen,mkClose,mkWhere,mkRoot,mkDo}};
