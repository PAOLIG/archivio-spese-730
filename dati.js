/* Dal testo letto ai dati utili per ritrovare il documento.
   datiDaTesto(testo) -> {is: chi emette, ow: intestatario, no: numero, nk: tipo di numero, dt: data documento, dp: data pagamento, pm: pagamento, ob: oggetto, iuv: codice pagoPA, fat: 1 se fattura}. Solo i campi trovati. */
{
const MESI=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
const DATE=new RegExp('(?<![\\d.,/-])(\\d{1,2})\\s?([./-])\\s?(\\d{1,2})\\s?\\2\\s?(20\\d\\d|\\d\\d)(?![\\d/])|(?<!\\d)(\\d{1,2})\\s+('+MESI.join('|')+')\\s+(20\\d\\d)','gi');
const pad=n=>String(n).padStart(2,'0'),today=()=>{const d=new Date(Date.now()+864e5);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const dates=s=>{const o=[];for(const m of s.matchAll(DATE)){const d=+(m[1]||m[5]),n=m[3]?+m[3]:MESI.indexOf(m[6].toLowerCase())+1,y=+(m[4]||m[7]),Y=y<100?2000+y:y,v=Y+'-'+pad(n)+'-'+pad(d);
 if(n>0&&n<13&&d>0&&d<=new Date(Y,n,0).getDate()&&Y>2014&&v<=today())o.push({v,i:m.index,e:m.index+m[0].length})}return o};
const cells=l=>l.split(/\s{3,}|[|¦\[\]]/).map(c=>c.replace(/\s+/g,' ').trim()).filter(Boolean);
const title=s=>s===s.toUpperCase()?s.toLowerCase().replace(/(^|[\s'’.-])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase()).replace(/\b(Di|Del|Della|Dei|E|Da|Per)\b/g,m=>m.toLowerCase()).replace(/^\p{Ll}/u,c=>c.toUpperCase()):s;

/* Numero, con la data che lo segue */
const TOK='((?:[A-Z]{1,8}[-/]?)?\\d[A-Z0-9/-]*(?:\\.\\d{3}(?:/\\d+)?)?(?:\\s*n[.°]\\s*\\d+)?)(?![\\d,]|\\.\\d)';
const NUMS=[['fatt.',new RegExp('(?<!totale |importo |data |tot\\. )\\bfattura(?:[ \\t]+(?:elettronica|sanitaria|immediata))?[ \\t:]*(?:\\n?[ \\t]*(?:n(?:umero|um|r|ro)?[.°º*:]{0,2}))?[ \\t]*'+TOK,'gi')],
 ['ric.',new RegExp('\\bricevuta(?:[ \\t]+(?:fiscale|sanitaria))?[ \\t:]*(?:\\n?[ \\t]*(?:n(?:umero|um|r|ro)?[.°º*:]{0,2}))?[ \\t]*'+TOK,'gi')],
 ['parc.',new RegExp('\\b(?:parcella|nota|notula|proforma)[ \\t]*(?:n(?:r|ro)?[.°º*:]{0,2})?[ \\t]*'+TOK,'gi')],
 ['n.',new RegExp('\\b(?:documento|doc\\.?)[ \\t]*(?:commerciale[ \\t]*)?(?:n(?:umero|um|r|ro)?[.°º*:]{0,2})[ \\t]*'+TOK,'gi')]];
/* Scontrini: DOC.0072-0066, con o senza "N." */
NUMS.push(['n.',/\bdoc\w{0,6}[.:\s]*(?:n[.°:\s]*)?(\d{4}\s?-\s?\d{4})(?!\d)/gi]);
NUMS.push(['pol.',/\bpolizza[ \t:]*(?:n(?:umero|um|r)?[.°º:]*[ \t]*)?((?:\d{2} )?\d[\dA-Z/-]{4,})/gi]);
const number=t=>{let best=null;for(const[nk,re]of NUMS)for(const m of t.matchAll(re)){const no=m[1].replace(/\s+/g,' ').replace(/[-/.]+$/,'');if(no.length>28||/^[0-9a-f]{8}-/i.test(no)||dates(no).length||/^20\d\d$/.test(no))continue;
  const e=m.index+m[0].length,d=dates(t.slice(e,e+60).split('\n')[0])[0],s=(d&&d.i<25?2:0)+(/n[.°ºru*:]/i.test(m[0].slice(0,-m[1].length).slice(-6))?1:0);if(!best||s>best.s)best={nk,no,dt:d&&d.i<25?d.v:'',s}}return best};

/* Tipo di pagamento: prima le righe che ne parlano, poi il resto */
const PAY=[['PagoPA',/pago\s?pa\b/i],['PayPal',/pay\s?pal/i],['Satispay',/satispay/i],['Klarna',/klarna/i],['Carta o bancomat',/(?<![-\w])pos\b(?!\.\w)|bancomat|pagamento elettronico|contactless|c-less|carta di (credito|debito)|\bcarta\b.*\d|mastercard|maestro|\bvisa\b|nexi/i],['Bonifico',/bonifico/i],['Assegno',/\bassegno\b/i],['Addebito in conto',/addebito (diretto|in conto)|\bsdd\b|\brid\b/i],['Contanti',/contant[ei]/i]];
const zero=l=>{const n=l.match(/\d+[,.]\d{2}(?!\d)/g);return n&&n.every(x=>!+x.replace(',','.'))};
const pay=L=>{for(let i=0;i<L.length;i++)if(/(tipo|metodo|modalit.{1,2}|mezzo|forma)\s*(di )?pagamento|^\W*pagamento\b/i.test(L[i])&&!zero(L[i])){const s=L[i]+(/pagamento\W*$|pagamento\s{3,}/i.test(L[i])?' '+(L[i+1]||''):'');const p=PAY.find(p=>p[1].test(s));if(p)return p[0]}
 return PAY.find(p=>L.some(l=>p[1].test(l)&&!zero(l)&&!/non riscosso|accett|entro|in caso di/i.test(l)))?.[0]||''};

/* Intestatario: il nome le cui lettere corrispondono al codice fiscale; altrimenti quello accanto a "Spett.le", "Destinatario"... */
const cons=w=>w.replace(/[^A-Z]/g,'').replace(/[AEIOU]/g,''),voc=w=>w.replace(/[^AEIOU]/g,'');
const sur=w=>(cons(w)+voc(w)+'XXX').slice(0,3),nam=w=>{const c=cons(w);return c.length>3?c[0]+c[2]+c[3]:sur(w)};
const up=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const NOTNAME=/^(via|viale|piazza|corso|largo|vicolo|loc|cap|sig|sigra|spett|le|cod|codice|fiscale|cliente|destinatario|destinazione|debitore|ente|creditore|italia|indirizzo|consegna|di|del|fattura|numero|data|pagina|telefono|tel|partita|iva|avviso|importo|totale)$/i;
const clean1=c=>c.replace(/^sig\.?(ra)?\s+/i,'').replace(/[.,;:]+$/,''),isName=c=>{const W=c.split(' ');return W.length>1&&W.length<5&&W.every(w=>/^\p{Lu}[\p{L}'’]+\.?$/u.test(w)&&!NOTNAME.test(w))};
/* Polizze: conta il contraente, anche se compaiono i codici di altre persone */
const holder=L=>{for(let i=0;i<L.length;i++){const m=L[i].match(/\bcontraente\b[:\s]*/i);if(!m)continue;for(const l of[L[i].slice(m.index+m[0].length),L[i+1]||'']){const c=cells(l).map(clean1)[0];if(c&&isName(c))return title(c)}}return''};
const owner=(L,t)=>{const pre=new Set;for(const l of L)if(!/p\.?\s?iva|partita iva/i.test(l))for(const m of up(l).matchAll(/(?<![A-Z0-9])([A-Z]{6})[0-9LMNPQRSTUVO]{2}[ABCDEHLMPRST]/g))pre.add(m[1]);
 if(pre.size)for(const l of L){const W=l.split(/[^\p{L}'’]+/u).filter(w=>w.length>1&&!NOTNAME.test(w));for(let n=2;n<=4;n++)for(let i=0;i+n<=W.length;i++)for(let k=1;k<n;k++){const a=W.slice(i,i+k),b=W.slice(i+k,i+n),A=up(a.join('')),B=up(b.join(''));
   if(pre.has(sur(A)+nam(B)))return title(up(b.join(' ')+' '+a.join(' ')));if(pre.has(sur(B)+nam(A)))return title(up(a.join(' ')+' '+b.join(' ')))}}
 for(let i=0;i<L.length;i++){const m=L[i].match(/\b(spett\.?\s?(?:le|li|ab)?|destinatario|intestatari[oa]|intestat[oa] a|paziente|debitore|sig\.(?:ra)?|gentile)\b[.:\s]*/i);if(!m)continue;for(const l of[L[i].slice(m.index+m[0].length),...L.slice(i+1,i+4)]){const c=cells(l||'').map(clean1).find(isName);if(c)return title(c)}}
 return''};

/* Chi emette */
const BANK=/banc[ao]|bank|intesa|nexi|numia|agricole|pagopa|paypal|unicredit|socio|bpm/i;
const tidy=s=>{s=s.replace(/^[^\p{L}]+|[^\p{L}.'’)]+$/gu,'').replace(/\s+/g,' ');const W=s.split(' ');while(W.length>1&&!/^\p{Lu}.*\p{L}/u.test(W.at(-1)))W.pop();return title(W.join(' ')).slice(0,45).trim()};
const good=s=>s.length>3&&(s.match(/\p{L}/gu)||[]).length>=s.replace(/\s/g,'').length*.8;
const PLACE=/\b((?:para)?farmacia|studio (?:medico|dentistico|odontoiatrico|legale|notarile|tecnico|associato|fisioterapico|professionale)|ambulatorio|poliambulatorio|clinica|casa di cura|ospedale|policlinico|laboratorio|centro (?:medico|ottico|diagnostico|sportivo|fisioterapico)|ottica|istituto|scuola|universit[aà]|comune di|associazione|a\.?s\.?d\.?)\s+\p{L}[^|]*/iu;
const issuer=L=>{const C=L.map(cells),asl=s=>s.replace(/^.*?azienda\s+(?:unit.{0,2}\s+)?(?:sanitaria\s+locale|usl|sanitaria)\s*/i,'ASL ').replace(/^.*?\b(asl|ausl|usl)\b\s*/i,'ASL ').trim();
 for(const c of C.slice(0,8).flat()){const m=c.match(/^\W*((?:para)?farmacia\s+\p{L}.*)/iu);if(m&&good(tidy(m[1])))return tidy(m[1].replace(/[ ,]+s\.?\s?(r\.?\s?l|p\.?\s?a|n\.?\s?c|a\.?\s?s)\b.*$/i,''))}
 for(const c of C.flat())if(/azienda.*(sanitaria|usl)|\bausl\b/i.test(c)){const s=tidy(asl(c));if(s.length>5)return s.replace(/^Asl/,'ASL')}
 for(const c of C.flat()){const m=c.match(/([\p{L}\d&.'’ -]{3,60}?)[ ,]+s\.?\s?(?:r\.?\s?[l1i]\.?(?:\s?s\.?)?|p\.?\s?a\.?|n\.?\s?c\.?|a\.?\s?s\.?)(?![\p{L}\d])/iu);if(m&&(!BANK.test(m[1])||/assicura|protezione/i.test(m[1]))){const s=tidy(m[1].replace(/^.*\b(?:sede|parafarmacia|intestazione)\b:?\s*/i,''));if(good(s))return s}}
 for(const c of C.slice(0,25).flat()){const m=c.match(PLACE);if(m){const w=[];for(const x of m[0].split(' ')){if(w.length&&!/^(\p{Lu}[\p{L}'’.]+|di|del|della|dei|degli|delle|medico|dentistico|odontoiatrico)$/u.test(x))break;w.push(x)}const s=tidy(w.join(' '));if(s.includes(' ')&&good(s))return s}}
 for(const c of C.slice(0,12).flat()){const m=c.match(/\b(dott\.?(?:ssa)?|dr\.?(?:ssa)?|avv\.?|ing\.?)\s+(\p{Lu}[\p{L}'’]+(?:\s\p{Lu}[\p{L}'’]+){1,2})/iu);if(m)return title(m[0])}
 return''};

/* Oggetto */
const THING=/^\W{0,3}((?:prima |seconda )?(?:visit[ae]|terapi[ae]|trattament[oi]|ecografi[ae]|radiografi[ae]|ortopantomografia|risonanza|tac|sedut[ae]|igiene|ablazione|otturazion[ei]|coron[ae]|impiant[oi]|estrazione|controllo|analisi|esam[ei]|ticket|tass[ae]|prestazion[ei] sanitari[ae]|consulenza|occhial[ei]|lent[ei]|iscrizione|retta|mensa|abbonamento|corso|canone|locazione|interessi|mutuo|lezion[ei]|psicoterapia|fisioterapia|logopedia)\b.*)/i;
const thing=L=>{const fix=s=>s.replace(/\s*\(?\d{1,2}[/.]\d{1,2}[/.]\d{2,4}\)?.*$/,'').replace(/\s+[-–]\s.*$/,'').replace(/\s+\d+([.,]\d+)?(\s.*)?$/,'').replace(/[^\p{L}\d)]+$/u,'').replace(/(\s(di|del|della|e|a|per|con))+$/i,'').slice(0,45).trim();
 for(const l of L)for(const c of cells(l)){const m=c.match(THING);if(m&&!/sensi|esent|dati personali|soggett|sono |n°|\bn\.|laborator/i.test(m[1])&&m[1].split(' ').length<9){const s=fix(m[1]);if(s.length>5)return title(s)}}
 const h=L.findIndex(l=>/\bdescrizione\b/i.test(l)&&/quantit|q\.?\s?t|prezzo|importo/i.test(l));
 if(h>=0)for(const l of L.slice(h+1,h+3)){const c=cells(l).map(c=>c.replace(/^\d{5,}\s+/,'')).filter(c=>/\p{L}{4}/u.test(c)&&!/totale|imponibile/i.test(c)).sort((a,b)=>b.length-a.length)[0];if(c){const s=title(c.replace(/\s+[-–]\s.*$/,'').slice(0,45).trim());if(good(s.replace(/\d/g,''))) return s}}
 return''};

/* Genere di spesa: vince quello con più indizi */
const KIND={ass:[/\bpolizza\b/,/assicura(zion|tiv)/,/\bcontraente\b/,/premio (annu|lord|total|di)|\bpremi lordi\b/,/massimale|garanzie/],
 istr:[/universit/,/tass[ae] (di iscrizione|universitari|scolastic)|contribut[oi] (scolastic|universitari)/,/\bscuola\b|scolastic|istituto comprensivo|\bliceo\b/,/mensa|\basilo\b|\bnido\b|doposcuola/,/anno accademico|studente|alunn[oa]|\bateneo\b/],
 trasp:[/abbonamento (annuale|mensile|autobus|treno|bus|ferroviari)/,/trenitalia|autolinee|tramvi|trasporto pubblico|trasporti/,/titolo di viaggio|tratta|\bcorsa\b/],
 sport:[/\ba\.?\s?s\.?\s?d\.?\b|sportiv/,/palestra|piscina|\bnuoto\b|\bcalcio\b|\bdanza\b|\bbasket\b|pallavolo|\btennis\b/,/quota (associativa|di iscrizione)|tesseramento/],
 mutuo:[/\bmutuo\b/,/interessi passivi/,/quota capitale|rata/],
 lav:[/ristrutturazion|manutenzione straordinaria/,/16-?bis|recupero del patrimonio|riqualificazione energetica|ecobonus|bonus (casa|mobili)/,/\binfissi\b|caldaia|impianto (elettrico|idraulico)/]};
self.genereDaTesto=(text,med=0)=>{const t=text.toLowerCase();let b='',s=0;for(const k in KIND){const n=KIND[k].filter(r=>r.test(t)).length;if(n>s){b=k;s=n}}return med&&s<=med?'med':s>(text.length>400?1:0)?b:''};

self.datiDaTesto=text=>{const L=text.split('\n').filter(l=>l.trim()),t=L.join('\n'),n=number(t),o={};
 const till=/documento\s+commerciale|\bcassa\b.*\d|scontrino/i.test(t);
 if(n){o.no=n.no;o.nk=n.nk}
 const lab=(re,k=2)=>{for(let i=0;i<L.length;i++){const m=L[i].match(re);if(!m)continue;const d=dates(L[i].slice(m.index))[0]||L.slice(i+1,i+k).map(l=>dates(l)[0]).find(Boolean);if(d)return d.v}return''};
 const timed=()=>{for(const l of L)for(const d of dates(l))if(/^\D{0,8}\d{1,2}[:.]\d{2}/.test(l.slice(d.e)))return d.v;return''};
 o.dp=lab(/data\s+(e ora\s+)?(di\s+|del\s+)?pagamento/i)||lab(/data e ora/i)||timed();
 o.dt=n?.dt||lab(/data\s+(fattura|documento|ricevuta|emissione)/i)||'';
 if(!o.dt&&!o.dp)for(const l of L)if(!/nascita|nat[oa] |d\.?\s?m\.?\s|d\.?p\.?r|legge|autorizz|scaden|decreto|sensi/i.test(l)){const d=dates(l)[0];if(d){o.dt=d.v;break}}
 if(till&&!o.dp)o.dp=o.dt;
 /* Il timbro di una marca da bollo ha data e ora proprie, precedenti al documento */
 if(o.dt&&o.dp&&o.dp<o.dt&&!/data\s+(e ora\s+)?(di\s+|del\s+)?pagamento/i.test(t))o.dp='';
 o.pm=pay(L);if(!(o.pm==='Bonifico'&&!/data\s+(di\s+)?pagamento/i.test(t))){}else o.dp='';
 const pol=genereDaTesto(t)==='ass',h=pol&&holder(L);if(h)o.owl=1;o.ow=h||owner(L,t);o.is=issuer(L);if(pol){const g=t.match(/\btarga\b[^\n]{0,20}?\b([A-Z]{2}\s?\d{3}\s?[A-Z]{2}|[A-Z]{2}\s?\d{5})\b/i);if(g)o.ob=(/motocicl|ciclomotor/i.test(t)?'Moto ':/autovettur/i.test(t)?'Auto ':'Veicolo ')+g[1].toUpperCase().replace(/\s/g,'');
  /* Polizze auto e moto: per il 730 può contare solo la garanzia infortuni del conducente */
  if(g){const l=L.find(l=>/infortuni\s+(del\s+)?conducente/i.test(l)&&/\d,\d{2}(?!\d)/.test(l)),a=l?.match(/\d{1,3}(?:\.\d{3})*,\d{2}(?!\d)/g)?.at(-1);o.ded=a?+a.replace(/\./g,'').replace(',','.'):0}}
 else if(!till)o.ob=thing(L);
 const iuv=t.match(/\bIUV\b\D{0,40}(\d{15,18})\b/),av=t.match(/(?<!\d)3((?:\s?\d){17})(?!\s?\d)/);if(iuv||/codice avviso|pagopa/i.test(t)&&av)o.iuv=iuv?iuv[1]:av[1].replace(/\s/g,'');
 if(n?.nk==='fatt.'||/^\W*(fattura|ricevuta)\b/im.test(t)&&!till)o.fat=1;
 for(const k in o)if(!o[k]&&k!=='ded')delete o[k];return o};
}
