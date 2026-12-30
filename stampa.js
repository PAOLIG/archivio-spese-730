/* Foglio di stampa: più scontrini su pagine A4. Chi è già impaginato non si sposta; i nuovi riempiono gli spazi liberi.
   Misure in millimetri, y dall'alto. it: {f:file, p:pagina del file, s:pezzo, k:pezzi, n:pagina A4, x, y, w, h} */
self.Stampa=(()=>{const M=8,GAP=4,PW=194,PH=276,MM=72/25.4,OV=6;
const lib=new URL('lib/pdf-lib.min.js',document.baseURI).href;let L;
const load=()=>L??=new Promise((ok,no)=>{const s=document.createElement('script');s.src=lib;s.onload=()=>ok(self.PDFLib);s.onerror=()=>{L=null;s.remove();no(Error('libreria PDF non caricata'))};document.head.append(s)});
/* Ogni file diventa un PDF; una foto diventa una pagina */
const open=async(P,f)=>{const t=f.blob.type;if(/pdf/.test(t)||!/^image\//.test(t)){const b=new Uint8Array(await f.blob.arrayBuffer()),h=new TextDecoder('latin1').decode(b.subarray(0,700));return{d:await P.PDFDocument.load(b),scan:h.includes('/I 4 0 R')&&h.includes('/Contents 5 0 R')}}
 let im=await createImageBitmap(f.blob);const k=Math.min(1,2400/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);
 const j=await new Promise(r=>c.toBlob(r,'image/jpeg',.85)),d=await P.PDFDocument.create(),e=await d.embedJpg(await j.arrayBuffer());d.addPage([c.width,c.height]).drawImage(e,{x:0,y:0,width:c.width,height:c.height});return{d:await P.PDFDocument.load(await d.save()),scan:true}};
const dim=p=>{const b=p.getMediaBox(),r=((p.getRotation().angle%360)+360)%360,t=r%180!==0;return{b,r,w:t?b.height:b.width,h:t?b.width:b.height}};
/* Grandezza sul foglio: uno scontrino fotografato non dice la sua misura, quindi ha larghezza fissa; un PDF vero tiene la sua */
const size=(q,scan,big)=>{const a=q.h/q.w;let w=scan?a<1.2?95:big?80:62:q.w/MM;if(!scan&&w<=100)w=big?80:62;w=Math.min(w,PW);let h=w*a,k=1;
 if(h>PH){if(a<2||h<=PH/.85||q.r){w*=PH/h;h=PH}else k=Math.ceil((h-OV)/(PH-OV))}
 return{w,h:k>1?(h+(k-1)*OV)/k:h,k}};
const hit=(a,b)=>a.x<b.x+b.w+GAP-.01&&b.x<a.x+a.w+GAP-.01&&a.y<b.y+b.h+GAP-.01&&b.y<a.y+a.h+GAP-.01;
const place=(it,o)=>{for(let n=0;;n++){const S=it.filter(i=>i.n===n),X=[0,...S.map(i=>i.x+i.w+GAP)].sort((a,b)=>a-b),Y=[0,...S.map(i=>i.y+i.h+GAP)].sort((a,b)=>a-b);
 for(const y of Y)if(y+o.h<=PH+.01)for(const x of X)if(x+o.w<=PW+.01&&!S.some(i=>hit({...o,x,y},i)))return{...o,n,x,y}}};
const r2=v=>Math.round(v*100)/100,hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h.toString(36)};
const build=async({files,old,big,title,today})=>{const P=await load(),out=await P.PDFDocument.create(),font=await out.embedFont(P.StandardFonts.Helvetica),src=new Map,bad=[],nu=[];
 const ids=new Set(files.map(f=>f.id));let it=(old?.it||[]).filter(i=>ids.has(i.f)).map(i=>({...i}));
 for(const f of files){try{if(!f.blob)throw Error('file non disponibile');const o=await open(P,f);if(!o.d.getPageCount())throw Error('vuoto');const pp=o.d.getPages();src.set(f.id,pp);
   if(!it.some(i=>i.f===f.id))pp.forEach((p,n)=>{const z=size(dim(p),o.scan,big);for(let s=0;s<z.k;s++)nu.push({f:f.id,p:n,s,k:z.k,w:r2(z.w),h:r2(z.h)})})}
  catch(e){console.warn('Foglio di stampa:',f.name,e);bad.push(f.id);it=it.filter(i=>i.f!==f.id)}}
 nu.sort((a,b)=>b.h-a.h||(a.f<b.f?-1:a.f>b.f?1:a.p-b.p||a.s-b.s));for(const o of nu){const p=place(it,o);it.push({...p,x:r2(p.x),y:r2(p.y)})}
 const last=Math.max(-1,...it.map(i=>i.n)),pg=[];
 for(let n=0;n<=last;n++){const S=it.filter(i=>i.n===n).sort((a,b)=>a.y-b.y||a.x-b.x);if(!S.length){pg.push(null);continue}
  const h=hash(S.map(i=>[i.f,i.p,i.s,i.x,i.y,i.w].join()).join(';')),was=old?.pg?.[n],u=was?.h===h?was.u:today;pg.push({h,u});
  const A=out.addPage([210*MM,297*MM]);
  for(const i of S){const p=src.get(i.f)[i.p],q=dim(p),b=q.b,H=q.h/q.w*i.w,W=i.w*MM;let box={left:b.x,right:b.x+b.width,bottom:b.y,top:b.y+b.height};
   if(i.k>1){const u=b.height/H,t=i.s*(i.h-OV);box.top=b.y+b.height-t*u;box.bottom=Math.max(b.y,box.top-i.h*u)}
   const e=await out.embedPage(p,box),hh=(i.k>1?(box.top-box.bottom)*W/b.width:H*MM),X=(M+i.x)*MM,Y=(297-M-i.y)*MM-hh,t=q.r%180!==0;
   A.drawPage(e,{x:X+(q.r===180||q.r===270?W:0),y:Y+(q.r===90||q.r===180?hh:0),width:t?hh:W,height:t?W:hh,rotate:P.degrees(-q.r)});
   A.drawRectangle({x:X,y:Y,width:W,height:hh,borderColor:P.rgb(.75,.75,.75),borderWidth:.4})}
  A.drawText(`${title} - pagina ${n+1} - aggiornata il ${u.split('-').reverse().join('/')}`,{x:M*MM,y:7*MM,size:7.5,font,color:P.rgb(.3,.3,.3)})}
 return{it,pg,bad,bytes:pg.some(Boolean)?await out.save():null}};
return{build}})();
