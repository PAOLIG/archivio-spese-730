/* Copia su Drive gli allegati (PDF e foto) delle mail con una certa etichetta.
   Gira solo nel tuo account Google. Legge la posta senza modificarla e non invia nulla. */
const ETICHETTA = '730';                  // nome esatto dell'etichetta in Gmail; per una sottoetichetta: Casa/730
const CARTELLA = 'Scontrini da Gmail';    // creata in Il mio Drive; puoi spostarla o rinominarla
const OGNI_ORE = 1;                       // valori ammessi: 1, 2, 4, 6, 8, 12

/* Da eseguire una volta sola: fa la prima copia e attiva il controllo automatico */
function attiva() {
  etichetta_();
  spegni();
  ScriptApp.newTrigger('copiaAllegati').timeBased().everyHours(OGNI_ORE).create();
  copiaAllegati();
}

/* Ferma il controllo automatico; i file già copiati restano */
function spegni() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
}

function copiaAllegati() {
  const fine = Date.now() + 4.5 * 60 * 1000, label = etichetta_(), memo = PropertiesService.getScriptProperties(), fatti = memo.getProperties();
  let copiati = 0, errori = 0, trovate = 0, pagina;
  do {
    const filtro = { labelIds: [label], maxResults: 100 };
    if (pagina) filtro.pageToken = pagina;
    const r = Gmail.Users.Messages.list('me', filtro);
    for (const { id } of r.messages || []) {
      trovate++;
      if (fatti['v' + id]) continue;
      if (Date.now() > fine) { console.log('Tempo finito: continuo al prossimo giro. Copiati: ' + copiati); return; }
      try {
        const m = Gmail.Users.Messages.get('me', id, { format: 'full' });
        const L = allegati_(m.payload), chi = testata_(m.payload, 'From').split('<')[0].replace(/"/g, '').trim();
        const altri = scartati_(m.payload, L);
        console.log('Mail di ' + chi + ' del ' + giorno_(m) + ': ' + (L.length ? L.length + ' allegati da copiare' : 'nessun PDF o foto allegati') + (altri.length ? '. Ignorati: ' + altri.join(', ') : ''));
        for (const p of L) {
          const chiave = 'a' + id + '.' + p.partId;
          if (fatti[chiave]) continue;
          const dati = p.body.attachmentId ? Gmail.Users.Messages.Attachments.get('me', id, p.body.attachmentId).data : p.body.data;
          const nome = nome_(m, p), tipo = tipo_(p);
          Drive.Files.create({ name: nome, mimeType: tipo, parents: [cartella_(memo)] }, Utilities.newBlob(byte_(dati), tipo, nome), { fields: 'id' });
          memo.setProperty(chiave, '1');
          copiati++;
        }
        memo.setProperty('v' + id, '1');
      } catch (e) {
        errori++;
        console.error('Mail ' + id + ' non copiata, riprovo al prossimo giro: ' + e.message);
      }
    }
    pagina = r.nextPageToken;
  } while (pagina);
  console.log('Mail con etichetta "' + ETICHETTA + '": ' + trovate + '. Allegati copiati ora: ' + copiati + (errori ? '. Mail con errori: ' + errori : ''));
}

function etichetta_() {
  const tutte = (Gmail.Users.Labels.list('me').labels || []).filter(x => x.type !== 'system'), cerca = ETICHETTA.trim().toLowerCase();
  /* Va bene anche una sottoetichetta, per esempio Casa/730, se è l'unica con quel nome */
  const sotto = tutte.filter(x => x.name.toLowerCase().split('/').pop().trim() === cerca);
  const l = tutte.find(x => x.name.trim().toLowerCase() === cerca) || (sotto.length === 1 ? sotto[0] : null);
  if (!l) throw new Error('Etichetta "' + ETICHETTA + '" non trovata in Gmail. Etichette presenti: ' + tutte.map(x => x.name).join(', '));
  return l.id;
}

function cartella_(memo) {
  const id = memo.getProperty('cartella');
  if (id) {
    let f = null;
    try { f = Drive.Files.get(id, { fields: 'trashed' }); } catch (e) { if (!/not found|404/i.test(e.message)) throw e; }
    if (f && !f.trashed) return id;
  }
  const n = Drive.Files.create({ name: CARTELLA, mimeType: 'application/vnd.google-apps.folder', parents: ['root'] }, null, { fields: 'id' });
  memo.setProperty('cartella', n.id);
  return n.id;
}

/* PDF e foto allegati. Le immagini dentro il testo della mail contano solo se grandi: le piccole sono loghi e firme */
function allegati_(p) {
  const out = [];
  (function giro(x) {
    if (!x) return;
    const inline = /^inline/i.test(testata_(x, 'Content-Disposition')) || !!testata_(x, 'Content-ID') && !/^attachment/i.test(testata_(x, 'Content-Disposition'));
    if (x.filename && x.body && tipo_(x) && !(inline && tipo_(x) !== 'application/pdf' && (x.body.size || 0) < 150000)) out.push(x);
    (x.parts || []).forEach(giro);
  })(p);
  return out;
}

/* Nomi degli allegati non copiati, per capire dal registro perché manca qualcosa */
function scartati_(p, presi) {
  const out = [];
  (function giro(x) {
    if (!x) return;
    if (x.filename && !presi.includes(x)) out.push(x.filename);
    (x.parts || []).forEach(giro);
  })(p);
  return out;
}

function giorno_(m) {
  return Utilities.formatDate(new Date(Number(m.internalDate)), 'Europe/Rome', 'yyyy-MM-dd');
}

function tipo_(p) {
  if (/^(application\/pdf|image\/(jpe?g|png|webp|heic|heif))$/i.test(p.mimeType)) return p.mimeType.toLowerCase();
  const x = (p.filename.match(/\.(\w+)$/) || [])[1];
  return { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic' }[(x || '').toLowerCase()] || '';
}

/* "2026-12-10 Mittente - allegato.pdf": l'app ricava da qui data e descrizione */
function nome_(m, p) {
  const da = testata_(m.payload, 'From'), chi = (da.split('<')[0].replace(/"/g, '').trim() || da.replace(/[<>]/g, '').trim() || 'Mail');
  const pulito = s => s.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  return giorno_(m) + ' ' + pulito(chi).replace(/ - /g, ' ').slice(0, 60) + ' - ' + pulito(p.filename);
}

function testata_(p, n) {
  const h = (p.headers || []).find(x => x.name.toLowerCase() === n.toLowerCase());
  return h ? h.value : '';
}

/* Il servizio Gmail può restituire i dati già decodificati oppure in base64 */
function byte_(d) {
  return typeof d === 'string' ? Utilities.base64DecodeWebSafe(d) : d;
}
