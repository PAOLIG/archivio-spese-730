# Scontrini da Gmail a Drive

Lo script gira nel tuo account Google: ogni ora copia su Drive gli allegati PDF e foto delle mail con l'etichetta scelta. Non modifica la posta. Quando copia nuovi allegati manda un avviso via mail a te stesso.

1. **Etichetta.** In Gmail crea l'etichetta `730` e mettila sulle mail con scontrini e fatture. Con un filtro puoi farlo in automatico, per esempio per mittente.
2. **Progetto.** Apri https://script.google.com con lo stesso account e tocca **Nuovo progetto**. Dagli un nome, per esempio "Scontrini 730".
3. **Codice.** Cancella quello che c'è in `Codice.gs` e incolla il contenuto di [Codice.gs](Codice.gs). Se la tua etichetta ha un altro nome, cambialo nella riga `ETICHETTA`.
4. **Permessi.** In **Impostazioni progetto** (ingranaggio) attiva **Mostra il file manifest "appsscript.json" nell'editor**. Torna all'editor, apri `appsscript.json` e sostituisci tutto con il contenuto di [appsscript.json](appsscript.json). Salva.
5. **Avvio.** Apri `Codice.gs`, scegli la funzione **attiva** in alto e tocca **Esegui**. Google chiede l'autorizzazione e può avvisare che l'app non è verificata: è il tuo script, quindi apri **Avanzate** e prosegui.
6. **Controllo.** In basso devono comparire le mail trovate con l'etichetta e "Allegati copiati ora: ...". Se una mail non ha PDF o foto, il registro lo dice. Su Drive trovi la cartella **Scontrini da Gmail**, che puoi spostare.

Nell'app: **Aggiungi** > **Prendi da Drive**, poi scegli i file.

## Permessi richiesti
- Leggere la posta: Google non permette di limitarlo a un'etichetta. Il codice legge solo le mail con l'etichetta indicata.
- Creare file su Drive e gestire solo quelli creati dallo script.
- Attivare il controllo a orario.
- Inviare mail a tuo nome: serve solo per l'avviso, che va al tuo stesso indirizzo. Per non riceverlo metti `AVVISO = false`.

## Da sapere
- Non copia fatture `.xml` o `.p7m`, né le piccole immagini dentro il testo della mail. Se la mail contiene solo un link alla fattura, scaricala tu.
- I file non entrano da soli nell'app: si scelgono con **Prendi da Drive**.
- Una mail etichettata adesso può essere copiata fino a un'ora dopo. Per non aspettare, esegui **copiaAllegati**.
- I file restano in "Scontrini da Gmail" anche dopo l'archiviazione: l'app ne salva una copia nella cartella giusta.
- Per fermarlo esegui la funzione **spegni**.
