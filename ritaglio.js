/* Ritaglia la foto sui bordi del documento e la converte in PDF in bianco e nero a 1 bit, tutto nel browser.
   ritaglia(blob) -> {pdf, img, bw, grey} oppure null se annullato.
   img = {at: [inizio, fine], head, tail}: i dati nel PDF sono gli stessi di un PNG, quindi
   head + fetta del PDF + tail è un'immagine da mostrare, senza tenerne una copia.
   bw e grey (bianco e nero con margine, e grigi) servono solo per leggere l'importo. */
{
const make=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return[c,c.getContext('2d',{willReadFrequently:true})]};
const area=q=>Math.abs(q.reduce((s,[x,y],i)=>{const[a,b]=q[(i+1)%4];return s+x*b-a*y},0))/2;
const convex=q=>{let s=0;for(let i=0;i<4;i++){const[a,b,c]=[q[i],q[(i+1)%4],q[(i+2)%4]],k=Math.sign((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]));if(!k||s&&k!==s)return false;s=k}return true};
/* Media su un quadrato di lato 2r+1, prima per righe e poi per colonne */
const blur=(a,w,h,r)=>{const t=new Float32Array(w*h),o=new Float32Array(w*h);
 for(let y=0;y<h;y++){const b=y*w;let s=0,n=0;for(let x=0;x<Math.min(r,w);x++){s+=a[b+x];n++}for(let x=0;x<w;x++){if(x+r<w){s+=a[b+x+r];n++}if(x-r-1>=0){s-=a[b+x-r-1];n--}t[b+x]=s/n}}
 const S=new Float64Array(w);let n=0;for(let y=0;y<Math.min(r,h);y++){n++;for(let x=0;x<w;x++)S[x]+=t[y*w+x]}
 for(let y=0;y<h;y++){const p=(y+r)*w,m=(y-r-1)*w,b=y*w;if(y+r<h){n++;for(let x=0;x<w;x++)S[x]+=t[p+x]}if(y-r-1>=0){n--;for(let x=0;x<w;x++)S[x]-=t[m+x]}for(let x=0;x<w;x++)o[b+x]=S[x]/n}return o};
/* Il documento è la zona chiara e poco colorata più grande. Prova più pesi del colore e più soglie
   (riflessi sul tavolo) e tiene la zona che somiglia di più a un quadrilatero pieno.
   Angoli in frazioni 0..1, o null */
const detect=src=>{const k=Math.min(1,360/Math.max(src.width,src.height)),[c,x]=make(src.width*k,src.height*k),w=c.width,h=c.height,n=w*h;x.drawImage(src,0,0,w,h);const p=x.getImageData(0,0,w,h).data;let win=null;
 for(const kc of[1.2,2.2,3.5]){const v=new Float32Array(n);for(let i=0;i<n;i++){const r=p[i*4],g=p[i*4+1],b=p[i*4+2],M=Math.max(r,g,b);v[i]=Math.max(0,M-kc*(M-Math.min(r,g,b)))}
  const s=blur(v,w,h,1),H=new Float64Array(256);let tot=0;for(let i=0;i<n;i++){H[s[i]|0]++;tot+=s[i]|0}
  let wB=0,sB=0,best=0,th=128;for(let t=0;t<256;t++){wB+=H[t];if(!wB||wB===n)continue;sB+=t*H[t];const d=sB/wB-(tot-sB)/(n-wB),q=wB*(n-wB)*d*d;if(q>best){best=q;th=t}}
  for(const f of[.45,.55,.7,.85,1,1.15,1.3,1.5]){const z=zone(s,w,h,th*f);if(z&&(!win||z.score>win.score))win=z}}
 return win&&win.score>.75?{q:win.q.map(([X,Y])=>[X/(w-1),Y/(h-1)]),sides:follow(win,w,h)}:null};
/* Se un lato è curvo, propone già i punti: cerca il bordo vero a 1/4, 1/2 e 3/4 del lato */
const follow=({q,has},w,h)=>q.map((a,i)=>{const b=q[(i+1)%4],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy),nx=dy/L,ny=-dx/L,o=q[(i+2)%4],W=Math.abs((o[0]-b[0])*nx+(o[1]-b[1])*ny),far=Math.max(4,W*.2),pts=[];
 for(const t of[.25,.5,.75]){const X=a[0]+dx*t,Y=a[1]+dy*t,on=e=>has(Math.round(X+nx*e),Math.round(Y+ny*e));let e=far;while(e>-far&&!on(e))e-=.5;if(Math.abs(e)>=far)return[];pts.push([X+nx*e,Y+ny*e,e])}
 return Math.max(...pts.map(p=>Math.abs(p[2])))>=Math.max(2.5,W*.025)?pts.map(([X,Y])=>[lim(X/(w-1),0,1),lim(Y/(h-1),0,1)]):[]});
const zone=(s,w,h,th)=>{const n=w*h,raw=new Float32Array(n);for(let i=0;i<n;i++)raw[i]=s[i]>th?1:0;
 const R=Math.max(2,Math.round(Math.max(w,h)/90));let m=blur(raw,w,h,R).map(a=>a>.4?1:0);m=blur(m,w,h,R).map(a=>a>.5?1:0);
 const seen=new Int32Array(n),st=new Int32Array(n);let top=null,id=0;
 for(let i=0;i<n;i++){if(!m[i]||seen[i])continue;let e=0,cnt=0;id++;st[e++]=i;seen[i]=id;const ext=Array.from({length:8},()=>[-1e9,0,0]);
  while(e){const j=st[--e],X=j%w,Y=j/w|0;cnt++;if(raw[j]){const D=[-X-Y,X-Y,X+Y,Y-X,-Y,X,Y,-X];for(let q=0;q<8;q++)if(D[q]>ext[q][0])ext[q]=[D[q],X,Y]}
   if(X&&m[j-1]&&!seen[j-1]){seen[j-1]=id;st[e++]=j-1}if(X<w-1&&m[j+1]&&!seen[j+1]){seen[j+1]=id;st[e++]=j+1}if(Y&&m[j-w]&&!seen[j-w]){seen[j-w]=id;st[e++]=j-w}if(Y<h-1&&m[j+w]&&!seen[j+w]){seen[j+w]=id;st[e++]=j+w}}
  if(!top||cnt>top.cnt)top={cnt,ext,id}}
 if(!top||top.cnt<n*.06)return null;
 const q=[top.ext.slice(0,4),top.ext.slice(4)].map(q=>q.map(e=>[e[1],e[2]])).sort((a,b)=>area(b)-area(a))[0];if(!convex(q))return null;
 let both=0,any=top.cnt;const E=q.map((a,i)=>{const b=q[(i+1)%4];return[b[0]-a[0],b[1]-a[1],a[0],a[1]]});
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(E.every(([dx,dy,ax,ay])=>dx*(y-ay)-dy*(x-ax)>=0)){if(seen[y*w+x]===top.id)both++;else any++}
 const edge=q.filter(([X,Y])=>X<2||Y<2||X>w-3||Y>h-3).length;
 const me=top.id,has=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&seen[y*w+x]===me&&raw[y*w+x]>0;return{q,has,score:edge===4?both/any*.78:both/any-edge*.06+Math.min(.12,top.cnt/n*.4)}};
/* Prospettiva: dal quadrato unitario al quadrilatero q, e ritorno */
const persp=q=>{const[[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=q,sx=x0-x1+x2-x3,sy=y0-y1+y2-y3,dx1=x1-x2,dx2=x3-x2,dy1=y1-y2,dy2=y3-y2,D=dx1*dy2-dx2*dy1,g=(sx*dy2-dx2*sy)/D,h=(dx1*sy-sx*dy1)/D,a=x1-x0+g*x1,b=x3-x0+h*x3,d=y1-y0+g*y1,e=y3-y0+h*y3;
 const A=e-y0*h,B=x0*h-b,C=b*y0-x0*e,F=y0*g-d,G=a-x0*g,I=x0*d-a*y0,J=d*h-e*g,K=b*g-a*h,M=a*e-b*d;
 return{to:(u,v)=>{const z=g*u+h*v+1;return[(a*u+b*v+x0)/z,(d*u+e*v+y0)/z]},back:(x,y)=>{const z=J*x+K*y+M;return[(A*x+B*y+C)/z,(F*x+G*y+I)/z]}}};
/* Lati curvi. sides[i] = punti in più tra l'angolo i e il successivo. Nel quadrato raddrizzato ogni lato
   diventa uno scostamento dal lato dritto, interpolato con una curva morbida senza rimbalzi */
const curve=P=>{const n=P.length;if(n<3)return()=>0;const h=[],d=[],m=[];for(let i=0;i<n-1;i++){h[i]=P[i+1][0]-P[i][0];d[i]=(P[i+1][1]-P[i][1])/h[i]}m[0]=d[0];m[n-1]=d[n-2];for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:2*d[i-1]*d[i]/(d[i-1]+d[i]);
 return t=>{t=Math.min(1,Math.max(0,t));let i=0;while(i<n-2&&t>P[i+1][0])i++;const s=(t-P[i][0])/h[i],r=1-s;return P[i][1]*(1+2*s)*r*r+h[i]*m[i]*s*r*r+P[i+1][1]*s*s*(3-2*s)-h[i]*m[i+1]*s*s*r}};
const bend=(q,sides)=>{const H=persp(q),f=sides.map((l,i)=>{const p=l.map(([x,y])=>{const[u,v]=H.back(x,y);return i%2?[v,u-(i===1?1:0)]:[u,v-(i===2?1:0)]}).filter(p=>p[0]>.005&&p[0]<.995&&isFinite(p[1])).sort((a,b)=>a[0]-b[0]).filter((p,j,a)=>!j||p[0]-a[j-1][0]>.004);return curve([[0,0],...p,[1,0]])});
 const at=(u,v)=>H.to(u+(1-u)*f[3](v)+u*f[1](v),v+(1-v)*f[0](u)+v*f[2](u));
 return{H,at,f,line:i=>Array.from({length:sides[i].length?33:2},(_,j,)=>{const t=j/(sides[i].length?32:1);return i===0?at(t,0):i===1?at(1,t):i===2?at(1-t,1):at(0,1-t)})}};
const warp=(src,q,sides)=>{const S0=([x,y])=>[x*(src.width-1),y*(src.height-1)],P=q.map(S0),B=bend(P,sides.map(l=>l.map(S0))),L=(a,b)=>Math.hypot(P[a][0]-P[b][0],P[a][1]-P[b][1]);let W=Math.max(L(0,1),L(3,2)),H=Math.max(L(0,3),L(1,2));/* I tratti sottili vogliono molti punti: almeno 1500 sul lato corto, entro 8 milioni in tutto */
 const k=Math.min(3,Math.max(1,1500/Math.min(W,H)),Math.sqrt(8e6/(W*H)),7000/Math.max(W,H));const[c,x]=make(W*k,H*k);W=c.width;H=c.height;
 const top=new Float64Array(W),bot=new Float64Array(W);for(let i=0;i<W;i++){top[i]=B.f[0]((i+.5)/W);bot[i]=B.f[2]((i+.5)/W)}
 const sw=src.width,sh=src.height,S=src.getContext('2d').getImageData(0,0,sw,sh).data,out=x.createImageData(W,H),O=out.data;
 for(let j=0,o=0;j<H;j++){const v=(j+.5)/H,l=B.f[3](v),r0=B.f[1](v);for(let i=0;i<W;i++,o+=4){const u=(i+.5)/W,p=B.H.to(u+(1-u)*l+u*r0,v+(1-v)*top[i]+v*bot[i]),X=Math.min(sw-1.001,Math.max(0,p[0])),Y=Math.min(sh-1.001,Math.max(0,p[1])),xi=X|0,yi=Y|0,fx=X-xi,fy=Y-yi,n=(yi*sw+xi)*4,r=xi<sw-1?4:0,t=yi<sh-1?sw*4:0;
  for(let C=0;C<3;C++)O[o+C]=(S[n+C]*(1-fx)+S[n+r+C]*fx)*(1-fy)+(S[n+t+C]*(1-fx)+S[n+t+r+C]*fx)*fy;O[o+3]=255}}
 x.putImageData(out,0,0);c.k=k;return c};
const SHARP=1.6;
/* Bianco e nero. 1) stima la carta a riquadri (ombre e pieghe spariscono); 2) toglie la sfocatura della foto;
   3) level = quanto ogni punto è più scuro della carta, 0..255 */
const grey=c=>{const w=c.width,h=c.height,p=c.getContext('2d').getImageData(0,0,w,h).data,N=w*h;let v=new Float32Array(N);for(let i=0;i<N;i++)v[i]=.3*p[i*4]+.59*p[i*4+1]+.11*p[i*4+2];
 const K=Math.max(1,c.k||1),s=Math.max(12,Math.round(Math.min(w,h)/45)),bw=Math.ceil(w/s),bh=Math.ceil(h/s);let B=new Float32Array(bw*bh);const H=new Uint32Array(256);
 for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){H.fill(0);let n=0;for(let j=y*s;j<Math.min(h,y*s+s);j+=2)for(let i=x*s;i<Math.min(w,x*s+s);i+=2){H[v[j*w+i]|0]++;n++}let q=255,a=0;while(q>0&&(a+=H[q])<n*.2)q--;B[y*bw+x]=q}
 const M=new Float32Array(bw*bh);for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){let m=0;for(let a=-1;a<2;a++)for(let d=-1;d<2;d++)if(y+a>=0&&y+a<bh&&x+d>=0&&x+d<bw)m=Math.max(m,B[(y+a)*bw+x+d]);M[y*bw+x]=m}B=blur(M,bw,bh,1);
 v=blur(v,w,h,Math.max(1,Math.round(K*.5)));const soft=blur(blur(v,w,h,Math.round(K*1.6)+1),w,h,Math.round(K*1.6)+1),level=new Uint8Array(N);
 for(let y=0;y<h;y++){const fy=Math.min(bh-1,Math.max(0,(y+.5)/s-.5)),y0=fy|0,y1=Math.min(bh-1,y0+1),gy=fy-y0;for(let x=0;x<w;x++){const fx=Math.min(bw-1,Math.max(0,(x+.5)/s-.5)),x0=fx|0,x1=Math.min(bw-1,x0+1),gx=fx-x0,b=(B[y0*bw+x0]*(1-gx)+B[y0*bw+x1]*gx)*(1-gy)+(B[y1*bw+x0]*(1-gx)+B[y1*bw+x1]*gx)*gy,i=y*w+x,z=v[i]+SHARP*(v[i]-soft[i]);level[i]=Math.max(0,Math.min(255,255*(1-z/Math.max(20,b))))}}
 return{w,h,level,dot:Math.max(4,Math.round(K*K*3))}};
/* Soglia doppia: i tratti deboli restano se toccano un tratto deciso, i puntini isolati spariscono */
const ink=({w,h,level,dot},t)=>{const n=w*h,o=new Uint8Array(n),st=new Int32Array(n),hi=255*t*1.25,lo=255*t*.7;
 for(let i=0;i<n;i++){if(o[i]||level[i]<hi)continue;let a=0,e=0;st[e++]=i;o[i]=1;while(a<e){const j=st[a++],x=j%w,y=j/w|0;for(let d=-1;d<2;d++){const Y=y+d;if(Y<0||Y>=h)continue;for(let c=-1;c<2;c++){const X=x+c,m=Y*w+X;if(X>=0&&X<w&&!o[m]&&level[m]>=lo){o[m]=1;st[e++]=m}}}}if(e<dot)for(let j=0;j<e;j++)o[st[j]]=2}
 for(let i=0;i<n;i++)if(o[i]===2)o[i]=0;return o};
const CRC=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^n>>>1:n>>>1;return n});
const crc=(...a)=>{let c=~0;for(const u of a)for(const b of u)c=CRC[(c^b)&255]^c>>>8;return~c>>>0};
const u32=n=>Uint8Array.of(n>>>24,n>>>16,n>>>8,n),asc=t=>Uint8Array.from(t,c=>c.charCodeAt(0)),chunk=(t,d)=>[u32(d.length),asc(t),d,u32(crc(asc(t),d))],cat=async a=>new Uint8Array(await new Blob(a).arrayBuffer());
/* Righe da 1 bit (0 = nero), ognuna come differenza dalla precedente, compresse zlib */
const deflate=async(b,w,h)=>{const R=(w+7)>>3,raw=new Uint8Array((R+1)*h);let prev=new Uint8Array(R);for(let y=0;y<h;y++){const row=new Uint8Array(R).fill(255);for(let x=0;x<w;x++)if(b[y*w+x])row[x>>3]&=~(128>>(x&7));const o=y*(R+1);raw[o]=2;for(let i=0;i<R;i++)raw[o+1+i]=row[i]-prev[i];prev=row}
 if(self.CompressionStream)return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
 /* Browser vecchi: zlib senza compressione */
 const out=[Uint8Array.of(0x78,1)];let A=1,B=0;for(const x of raw){A=(A+x)%65521;B=(B+A)%65521}for(let i=0;i<raw.length;i+=65535){const p=raw.subarray(i,i+65535),l=p.length;out.push(Uint8Array.of(i+65535>=raw.length?1:0,l,l>>8,~l,~l>>8),p)}out.push(u32((B<<16|A)>>>0));return cat(out)};
const toPdf=async(bits,W,H)=>{const z=await deflate(bits,W,H),k=Math.min(595/W,842/H),w=(W*k).toFixed(2),h=(H*k).toFixed(2),cs=`q ${w} 0 0 ${h} 0 0 cm /I Do Q`;
 const parts=[],off=[];let len=0;const add=p=>{parts.push(p);len+=p.length};const obj=s=>{off.push(len);add(`${off.length} 0 obj\n${s}`)};
 add('%PDF-1.4\n');obj('<</Type/Catalog/Pages 2 0 R>>\nendobj\n');obj('<</Type/Pages/Kids[3 0 R]/Count 1>>\nendobj\n');obj(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>\nendobj\n`);
 obj(`<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceGray/BitsPerComponent 1/Filter/FlateDecode/DecodeParms<</Predictor 15/Colors 1/BitsPerComponent 1/Columns ${W}>>/Length ${z.length}>>\nstream\n`);const at=len;add(z);add('\nendstream\nendobj\n');
 obj(`<</Length ${cs.length}>>\nstream\n${cs}\nendstream\nendobj\n`);const xr=len;add(`xref\n0 6\n0000000000 65535 f \n${off.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF\n`);
 const head=await cat([Uint8Array.of(137,80,78,71,13,10,26,10),...chunk('IHDR',await cat([u32(W),u32(H),Uint8Array.of(1,0,0,0,0)])),u32(z.length),asc('IDAT')]),tail=await cat([u32(crc(asc('IDAT'),z)),...chunk('IEND',new Uint8Array)]);
 return{pdf:new Blob(parts,{type:'application/pdf'}),img:{at:[at,at+z.length],head,tail}}};

document.head.insertAdjacentHTML('beforeend',`<style>
#crop{position:fixed;inset:0;z-index:5;background:#0a1030;color:#fff;display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:10px;padding:12px 12px calc(12px + env(safe-area-inset-bottom,0px))}
#crop p{margin:0;font-weight:700;font-size:15px;line-height:1.3}#stage,#prev{position:relative;overflow:hidden;min-height:0}#stage{touch-action:none;user-select:none;-webkit-user-select:none}
#stage>canvas,#stage>svg{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}
#stage .h{position:absolute;width:48px;height:48px;margin:-24px 0 0 -24px;border:0;padding:0;background:none;touch-action:none;cursor:grab;display:grid;place-items:center}
.h::after{content:"";width:24px;height:24px;border-radius:50%;border:4px solid #ffe27a;background:#0a103066}.h.p::after{width:18px;height:18px;background:#ffe27a}.h.sel::after{border-color:#fff}
.h.g::after{content:"+";width:22px;height:22px;border:2px solid #ffe27a;background:#0a1030d9;color:#ffe27a;font:700 16px/17px sans-serif;text-align:center}
#stage #loupe{width:116px;height:116px;border-radius:50%;border:3px solid #ffe27a;inset:6px auto auto 6px}#loupe.r{inset:6px 6px auto auto!important}
.zoom{position:absolute;right:6px;bottom:6px;display:flex;gap:6px}.zoom button{min-width:44px;height:44px;padding:0 10px;border-radius:10px;border:1.5px solid #7f8bc9;background:#0a1030e6;color:#fff;font-weight:700;font-size:15px}.zoom button:first-child,.zoom button:nth-child(2){font-size:22px}
#crop :focus-visible{outline-color:#ffe27a}#cbar{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}#cbar button{min-height:46px;border-radius:10px;border:1.5px solid #7f8bc9;background:none;color:#fff;font-weight:700}#cbar button:disabled{opacity:.45}#cbar #cok{grid-column:1/-1;background:#ffe27a;color:#131a3a;border:0;min-height:50px}
#bw{height:100%;overflow:auto;background:#fff;border-radius:6px;touch-action:pan-x pan-y}#bw canvas{display:block;width:100%}#crop label{display:block;font-weight:700;grid-column:1/-1}#crop input{width:100%;height:40px;accent-color:#ffe27a;margin:0}</style>`);
const NAMES=['in alto a sinistra','in alto a destra','in basso a destra','in basso a sinistra'],SIDE=['in alto','a destra','in basso','a sinistra'];
const ZOOM='<div class="zoom"><button type="button" data-z="1.5" aria-label="Ingrandisci">+</button><button type="button" data-z=".6667" aria-label="Riduci">−</button><button type="button" data-z="0">Adatta</button></div>';
const wait=ms=>new Promise(r=>setTimeout(r,ms)),lim=(v,a,b)=>Math.min(b,Math.max(a,v));
self.ritaglia=async blob=>{const u=URL.createObjectURL(blob);let src;try{const i=new Image;i.src=u;await i.decode();const k=Math.min(1,4200/Math.max(i.naturalWidth,i.naturalHeight),Math.sqrt(14e6/(i.naturalWidth*i.naturalHeight))),[c,x]=make(i.naturalWidth*k,i.naturalHeight*k);x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0,c.width,c.height);src=c}finally{URL.revokeObjectURL(u)}
 const box=document.createElement('div');box.id='crop';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Ritaglia il documento');
 box.innerHTML='<p id="cmsg" role="status"></p><div id="stage"><canvas id="pic"></canvas><svg><path fill="#0a1030b0" fill-rule="evenodd"/><path fill="none" stroke="#ffe27a" stroke-width="2.5"/></svg><div id="hs"></div><canvas id="loupe" width="232" height="232" hidden></canvas>'+ZOOM+'</div><div id="cbar"><button type="button" id="cok">Usa ritaglio</button><button type="button" id="cdel" disabled>Togli punto</button><button type="button" id="crot">Ruota</button><button type="button" id="call">Foto intera</button><button type="button" id="cno">Annulla</button></div>';
 document.body.append(box);const $=s=>box.querySelector(s),stage=$('#stage'),hs=$('#hs'),pic=$('#pic'),full=[[0,0],[1,0],[1,1],[0,1]],none=()=>[[],[],[],[]];
 /* q = angoli, sides = punti in più, in frazioni della foto; z, ox, oy = zoom e spostamento */
 let q,sides,sel=null,base={x:0,y:0,w:1,h:1},z=1,ox=0,oy=0,raf=0;
 const G=()=>({x:base.x*z+ox,y:base.y*z+oy,w:base.w*z,h:base.h*z}),px=([x,y])=>{const g=G();return[g.x+x*g.w,g.y+y*g.h]};
 const find=()=>{const f=detect(src);sides=f?f.sides:none();sel=null;q=f?f.q:[[.06,.06],[.94,.06],[.94,.94],[.06,.94]];$('#cmsg').textContent=(f?'Controlla i bordi: ':'Bordi non trovati: ')+'trascina gli angoli, e i + per seguire le curve. Due dita per ingrandire.'};
 const clamp=()=>{const W=stage.clientWidth,H=stage.clientHeight,g=G(),m=60;ox+=lim(g.x,m-g.w,W-m)-g.x;oy+=lim(g.y,m-g.h,H-m)-g.y;if(z===1)ox=oy=0};
 const zoom=(f,cx,cy)=>{const n=lim(z*f,1,10);f=n/z;ox=cx-(cx-ox)*f;oy=cy-(cy-oy)*f;z=n;clamp();draw()};
 const ghosts=()=>{const out=[];for(let i=0;i<4;i++){const l=[q[i],...sides[i],q[(i+1)%4]],C=bend(q.map(px),sides.map(s=>s.map(px)));for(let j=0;j<l.length-1;j++){const a=px(l[j]),b=px(l[j+1]);if(Math.hypot(a[0]-b[0],a[1]-b[1])<104)continue;
   const t=p=>{const[u,v]=C.H.back(...p);return i%2?v:u},m=(t(a)+t(b))/2,p=C.at(...[[m,0],[1,m],[m,1],[0,m]][i]),g=G();out.push({i,j,p:[(p[0]-g.x)/g.w,(p[1]-g.y)/g.h]})}}return out};
 const paint=()=>{raf=0;const W=stage.clientWidth,H=stage.clientHeight,r=Math.min(2,devicePixelRatio||1);if(!W||!H)return;if(pic.width!==Math.round(W*r)||pic.height!==Math.round(H*r)){pic.width=Math.round(W*r);pic.height=Math.round(H*r)}
  const x=pic.getContext('2d'),g=G();x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,W,H);x.imageSmoothingQuality='high';
  const l=Math.max(0,-g.x/g.w),t=Math.max(0,-g.y/g.h),R=Math.min(1,(W-g.x)/g.w),B=Math.min(1,(H-g.y)/g.h);if(R>l&&B>t)x.drawImage(src,l*src.width,t*src.height,(R-l)*src.width,(B-t)*src.height,g.x+l*g.w,g.y+t*g.h,(R-l)*g.w,(B-t)*g.h);
  const C=bend(q.map(px),sides.map(s=>s.map(px))),d='M'+[0,1,2,3].flatMap(i=>C.line(i)).map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join('L')+'z',[a,b]=box.querySelectorAll('svg path');a.setAttribute('d',`M${g.x} ${g.y}h${g.w}v${g.h}h${-g.w}z${d}`);b.setAttribute('d',d);
  const L=[...q.map((p,i)=>({k:'c'+i,p,n:'Angolo '+NAMES[i],c:'h'})),...sides.flatMap((s,i)=>s.map((p,j)=>({k:`p${i}-${j}`,p,n:'Punto sul lato '+SIDE[i],c:'h p'}))),...(drag?[]:ghosts().map(o=>({k:`g${o.i}-${o.j}`,p:o.p,n:'Aggiungi un punto sul lato '+SIDE[o.i],c:'h g'})))];
  const old=new Map([...hs.children].map(b=>[b.dataset.k,b]));for(const o of L){let b=old.get(o.k);old.delete(o.k);if(!b){b=document.createElement('button');b.type='button';b.dataset.k=o.k;b.setAttribute('aria-label',o.n);hs.append(b)}b.className=o.c+(sel&&o.k===`p${sel.i}-${sel.j}`?' sel':'');const s=px(o.p);b.style.left=s[0]+'px';b.style.top=s[1]+'px';b._p=o.p}
  old.forEach(b=>b.remove());$('#cdel').disabled=!sel;
  const lp=$('#loupe');lp.hidden=!drag;if(drag){const p=get(drag.k),s=px(p),y=lp.getContext('2d'),e=58/(2.2*g.w)*src.width;lp.className=s[0]<W/2&&s[1]<150?'r':'';y.fillStyle='#0a1030';y.fillRect(0,0,232,232);y.drawImage(src,p[0]*src.width-e,p[1]*src.height-e,2*e,2*e,0,0,232,232);y.strokeStyle='#e8103c';y.lineWidth=2;y.beginPath();y.moveTo(116,84);y.lineTo(116,148);y.moveTo(84,116);y.lineTo(148,116);y.stroke()}};
 const draw=()=>{raf||=requestAnimationFrame(paint)};
 const fit=()=>{const W=stage.clientWidth-32,H=stage.clientHeight-84,k=Math.min(W/src.width,H/src.height);if(!(k>0))return;base={w:src.width*k,h:src.height*k};base.x=(W+32-base.w)/2;base.y=(H+32-base.h)/2;clamp();draw()};
 const at=k=>k.slice(1).split('-').map(Number),get=k=>k[0]==='c'?q[at(k)[0]]:sides[at(k)[0]][at(k)[1]];
 const add=b=>{const[i,j]=at(b.dataset.k);sides[i].splice(j,0,[...b._p]);sel={i,j};return`p${i}-${j}`};
 const drop=()=>{if(!sel)return;sides[sel.i].splice(sel.j,1);sel=null;draw()};
 const move=(k,x,y)=>{const n=[lim(x,0,1),lim(y,0,1)];if(k[0]==='c'){const i=at(k)[0],o=q[i];q[i]=n;if(!convex(q)||area(q)<.004)q[i]=o}
  else{const[i,j]=at(k),H=persp(q),t=p=>H.back(...p)[i%2?1:0]*(i>1?-1:1),l=[q[i],...sides[i],q[(i+1)%4]],v=t(n);if(v>t(l[j])+.01&&v<t(l[j+2])-.01)sides[i][j]=n}draw()};
 /* Un dito su un punto lo sposta, sul resto fa scorrere la foto; due dita ingrandiscono */
 let drag=null;const fingers=new Map,mid=()=>{const[a,b]=[...fingers.values()],r=stage.getBoundingClientRect();return{x:(a.x+b.x)/2-r.left,y:(a.y+b.y)/2-r.top,d:Math.hypot(a.x-b.x,a.y-b.y)}};let two=null;
 stage.addEventListener('pointerdown',e=>{if(e.target.closest('.zoom'))return;e.preventDefault();stage.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(fingers.size===2){if(drag?.made&&!drag.moved)drop();drag=null;two=mid();draw();return}if(fingers.size>2)return;
  const b=e.target.closest('.h');if(!b){sel=null;draw();return}b.focus({preventScroll:true});let k=b.dataset.k,made=k[0]==='g';if(made)k=add(b);else sel=k[0]==='p'?{i:at(k)[0],j:at(k)[1]}:null;const s=px(get(k));drag={k,made,moved:false,x:e.clientX-s[0],y:e.clientY-s[1]};draw()});
 stage.addEventListener('pointermove',e=>{const f=fingers.get(e.pointerId);if(!f)return;const dx=e.clientX-f.x,dy=e.clientY-f.y;f.x=e.clientX;f.y=e.clientY;
  if(two&&fingers.size===2){const m=mid();ox+=m.x-two.x;oy+=m.y-two.y;zoom(m.d/(two.d||1),m.x,m.y);two=m}
  else if(drag){if(dx||dy)drag.moved=true;const g=G();move(drag.k,(e.clientX-drag.x-g.x)/g.w,(e.clientY-drag.y-g.y)/g.h)}
  else if(z>1&&fingers.size===1){ox+=dx;oy+=dy;clamp();draw()}});
 for(const t of['pointerup','pointercancel'])stage.addEventListener(t,e=>{fingers.delete(e.pointerId);if(fingers.size<2)two=null;drag=null;draw()});
 stage.addEventListener('wheel',e=>{e.preventDefault();const r=stage.getBoundingClientRect();zoom(Math.exp(-e.deltaY/400),e.clientX-r.left,e.clientY-r.top)},{passive:false});
 stage.addEventListener('click',e=>{const b=e.target.closest('[data-z]'),h=e.target.closest('.h.g');if(b){if(+b.dataset.z)zoom(+b.dataset.z,stage.clientWidth/2,stage.clientHeight/2);else{z=1;ox=oy=0;draw()}}
  else if(h&&e.detail===0){const k=add(h);paint();hs.querySelector(`[data-k="${k}"]`)?.focus()}});
 const ro=new ResizeObserver(fit);find();ro.observe(stage);fit();$('#cok').focus();
 return new Promise((ok,no)=>{const end=()=>{ro.disconnect();cancelAnimationFrame(raf);box.remove();src.width=1};
  box.addEventListener('keydown',e=>{const b=e.target.closest('.h'),d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key],k=b?.dataset.k;if(k&&k[0]!=='g'&&d){e.preventDefault();const s=(e.shiftKey?.05:.01)/z,p=get(k);sel=k[0]==='p'?{i:at(k)[0],j:at(k)[1]}:null;move(k,p[0]+d[0]*s,p[1]+d[1]*s)}
   else if(k?.[0]==='p'&&/^(Delete|Backspace)$/.test(e.key)){e.preventDefault();sel={i:at(k)[0],j:at(k)[1]};drop()}
   else if(e.key==='Escape')($('#cno')||$('#cbk')).click();
   else if(e.key==='Tab'){const f=[...box.querySelectorAll('button,input,#bw')].filter(e=>e.offsetParent&&!e.disabled),a=document.activeElement;if(!e.shiftKey&&a===f.at(-1)){e.preventDefault();f[0].focus()}else if(e.shiftKey&&a===f[0]){e.preventDefault();f.at(-1).focus()}}});
  /* Secondo passo: controllo del bianco e nero, prima di perdere i grigi */
  const lock=v=>box.querySelectorAll('button').forEach(b=>b.disabled=v);
  const done=async(zq,zs)=>{const msg=$('#cmsg').textContent;$('#cmsg').textContent='Converto in bianco e nero…';lock(true);await wait(30);
   try{const flat=warp(src,zq,zs),gr=grey(flat),bar=$('#cbar'),old=[...bar.children],prev=document.createElement('div');let bits,w,pz=1;prev.id='prev';prev.innerHTML='<div id="bw" tabindex="0" aria-label="Anteprima in bianco e nero"></div>'+ZOOM;const view=prev.firstChild,[c,x]=make(gr.w,gr.h);view.append(c);
    const ink1=()=>{bits=ink(gr,+t.value/100);const d=x.createImageData(gr.w,gr.h),o=new Uint32Array(d.data.buffer);for(let i=0;i<o.length;i++)o[i]=bits[i]?0xff000000:0xffffffff;x.putImageData(d,0,0)};
    const pzoom=(f,cx,cy)=>{const n=lim(pz*f,.3,6);f=n/pz;const X=view.scrollLeft+cx,Y=view.scrollTop+cy;pz=n;c.style.width=n*100+'%';view.scrollLeft=X*f-cx;view.scrollTop=Y*f-cy};
    prev.addEventListener('click',e=>{const b=e.target.closest('[data-z]');if(!b)return;if(+b.dataset.z)pzoom(+b.dataset.z,view.clientWidth/2,view.clientHeight/2);else pzoom(Math.min(1,view.clientHeight/(view.clientWidth*gr.h/gr.w))/pz,0,0)});
    let pd=0;view.addEventListener('touchmove',e=>{if(e.touches.length!==2)return;e.preventDefault();const[a,b]=e.touches,D=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),r=view.getBoundingClientRect();if(pd)pzoom(D/pd,(a.clientX+b.clientX)/2-r.left,(a.clientY+b.clientY)/2-r.top);pd=D},{passive:false});for(const n of['touchend','touchcancel'])view.addEventListener(n,()=>pd=0);
    view.addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();const r=view.getBoundingClientRect();pzoom(Math.exp(-e.deltaY/200),e.clientX-r.left,e.clientY-r.top)},{passive:false});
    bar.innerHTML='<label>Spessore del tratto: più spesso a destra<input type="range" id="ctr" min="8" max="50" value="22"></label><button type="button" id="cok">Conferma</button><button type="button" id="cbk" style="grid-column:1/-1">Torna al ritaglio</button>';
    const t=$('#ctr');t.style.direction='rtl';t.oninput=()=>{clearTimeout(w);w=setTimeout(ink1,80)};
    stage.style.display='none';stage.after(prev);ink1();$('#cmsg').textContent='Si legge bene? Altrimenti regola il tratto o torna al ritaglio.';$('#cok').focus();
    $('#cbk').onclick=()=>{clearTimeout(w);prev.remove();stage.style.display='';bar.replaceChildren(...old);lock(false);$('#cmsg').textContent=msg;fit()};
    $('#cok').onclick=async()=>{clearTimeout(w);ink1();lock(true);try{const r=await toPdf(bits,gr.w,gr.h);const f=Math.min(1,3400/Math.max(gr.w,gr.h)),copy=(s,t,q)=>{const[e,y]=make(gr.w*f+80,gr.h*f+80);y.fillStyle='#fff';y.fillRect(0,0,e.width,e.height);y.imageSmoothingQuality='high';y.drawImage(s,40,40,gr.w*f,gr.h*f);return new Promise(k=>e.toBlob(k,t,q))};r.bw=await copy(c,'image/png');r.grey=await copy(flat,'image/jpeg',.85);end();ok(r)}catch(e){end();no(e)}}}catch(e){end();no(e)}};
  $('#cok').onclick=()=>done(q,sides);$('#call').onclick=()=>done(full,none());$('#cno').onclick=()=>{end();ok(null)};$('#cdel').onclick=drop;
  $('#crot').onclick=()=>{const[c,x]=make(src.height,src.width);x.translate(c.width,0);x.rotate(Math.PI/2);x.drawImage(src,0,0);src=c;z=1;ox=oy=0;find();fit()}})};
}
