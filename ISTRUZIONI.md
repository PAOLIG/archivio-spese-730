# Collegare l'app al tuo Google Drive

Serve l'indirizzo web dell'app, per esempio `https://paolig.github.io`. Nei passaggi sotto è indicato come INDIRIZZO (senza niente dopo il dominio).
I nomi dei menu di Google possono cambiare leggermente.

1. **Progetto.** Apri https://console.cloud.google.com con l'account Google che contiene la cartella "Denuncia dei Redditi" e crea un nuovo progetto, per esempio "Archivio 730".
2. **API.** In "API e servizi" > "Libreria" attiva **Google Drive API** e **Google Picker API**.
3. **Schermata di consenso** (Google Auth Platform). Tipo di utenti: Esterno. Aggiungi il solo permesso `https://www.googleapis.com/auth/drive.file`. In "Pubblico" pubblica l'app ("In produzione"): in "Test" l'autorizzazione scade dopo 7 giorni. Se "Pubblica app" è disattivato, compila in "Branding" home page, `privacy.html`, `termini.html` e il dominio autorizzato.
4. **ID client.** In "Credenziali" crea un "ID client OAuth" di tipo **Applicazione web**. In "Origini JavaScript autorizzate" scrivi INDIRIZZO. Non servono URI di reindirizzamento.
5. **Chiave API.** In "Credenziali" crea una "Chiave API" e limitala:
   - siti web: `INDIRIZZO/*` e `https://docs.google.com/*`
   - API: Google Picker API e Google Drive API
6. **Codici.** Copia ID client e chiave API nel file `config.js`. Il "client secret" non serve: non inserirlo e non inviarlo a nessuno.

## Primo accesso
Apri l'app in Chrome, tocca **Accedi con Google**, poi scegli la cartella "Denuncia dei Redditi". Quando l'app chiede se la cartella dell'anno o del tipo di spesa esiste già, sceglila: l'app non vede le cartelle che non ha creato, quindi senza la tua scelta creerebbe un doppione.

## Prove prima dell'uso reale
Prima ricarica l'app su tutti i dispositivi. Poi in Elenchi > Archivio di prova tocca **Passa alle prove** e scegli o crea una cartella diversa da quella reale. Una fascia gialla "PROVA" ricorda dove sei. Documenti, cartella e foglio di stampa restano separati; familiari, tipi di spesa e codici fiscali sono in comune.
Se hai già inserito delle prove nell'archivio reale, tocca invece **Quello inserito finora è di prova**.
Alla fine: **Passa all'archivio reale**. **Elimina le prove** mette nel cestino di Drive i soli file di prova.

## Dati letti dai documenti
Da foto e PDF l'app ricava, se ci sono: chi ha emesso il documento, intestatario, numero, date, oggetto, importo e tipo di pagamento. Compone la descrizione e il nome del file. Ogni campo si può correggere. In Archivio il campo **Cerca** guarda tutti gli anni. Per i documenti già inseriti: apri il documento e tocca **Leggi i dati dal documento**.
La lettura avviene sul dispositivo; i dati ricavati vengono salvati, non cifrati, nei file dati su Drive.

## Importo detraibile
Se per il 730 conta solo una parte della cifra pagata, scrivila in **Importo detraibile**; vuoto significa tutto l'importo. In Archivio il totale "Per il 730" usa questa cifra, "Pagato in tutto" quella intera. Per le polizze auto e moto l'app propone la sola garanzia infortuni del conducente, o zero: è una proposta da verificare con il CAF.

## Scanner Epson
Una pagina web non può comandare uno scanner in rete. Le scansioni arrivano così:
- **Dal telefono**: scansiona con l'app Epson, tocca Condividi e scegli **Spese 730**. Serve l'app installata da Chrome su Android. Funziona anche per foto e PDF di altre app, per esempio gli allegati della posta.
- **Dallo scanner**: se il modello ha Epson Connect "Scan to Cloud", invia a una cartella di Google Drive e nell'app usa **Prendi da Drive**.

## Altri dispositivi
Apri lo stesso indirizzo e accedi con lo stesso account Google: elenchi e documenti compaiono da soli. I dati condivisi stanno nella cartella dell'archivio, nei file "Archivio spese 730 - dati": non eliminarli.
I codici fiscali vanno su Drive solo cifrati, con una password che scegli in Elenchi. Va inserita una volta per dispositivo e non si può recuperare: se la dimentichi, ne imposti una nuova.
Per installare l'app: Elenchi > Installa l'app.

## Cosa può fare l'app
- Crea, rinomina, sposta e mette nel cestino i file che ha creato lei.
- Non vede gli altri file del tuo Drive e non legge Gmail.
- L'accesso dura circa un'ora e non viene memorizzato: poi si tocca di nuovo **Accedi con Google**.
- Per togliere il permesso: https://myaccount.google.com/connections
