# Pallino Prenota · LEGGIMI

App web per prenotare i biliardi di un circolo, della famiglia **Pallino** (nata per l'ASD Biliardo Seconda Passione, prima copia).
Nome, logo, colore, numero di biliardi, orari e aperture si decidono nella scheda **Impostazioni** (solo admin).
Indirizzo: **https://prenota.pallino.org/<circolo>/**, una cartella per circolo (dal 18/12/2026; la radice è solo una pagina
iniziale, senza elenco dei circoli) — dominio personalizzato di GitHub Pages — repository `pallinolive/pallino-prenota`
(storia: `biliardo2p/prenota`, `biliardo2p/b2p-prenota`, `pallinolive/pallino-prenota`, `Pallino-Prenota/pallino-prenota.github.io`)
— copia sul PC in `OneDrive\Biliardo\Pallino\Pallino Prenota\`.

È un applicativo **separato** dal Tabellone Live e dal Gestionale ASD: progetto Firebase, repository e cartella propri.
Ha in comune con loro solo lo stack (sito statico, JavaScript classico, Firebase via REST).

## Firebase

| Voce | Valore |
|---|---|
| Progetto | **uno per circolo** (elenco in `circoli.json`); quello di prova è `pallino-prenota` (cartella `pallino/`, dal 14/12/2026) — piano gratuito Spark, account privato di Enrico |
| Database | Realtime Database `https://pallino-prenota-default-rtdb.europe-west1.firebasedatabase.app` |
| Accesso | Authentication email/password, registrazione aperta **con approvazione**; provider **Anonimo** per gli ospiti |
| Domini autorizzati | `prenota.pallino.org` (oltre ai tre predefiniti di Firebase); tutti gli indirizzi `*.github.io` usati in passato si tolgono |
| Regole | `regole_database.json`: dal 18/12/2026 si pubblicano con `strumenti/pubblica_regole.ps1` su tutti i circoli (vedi «Un progetto Firebase per circolo»); a mano nella console solo in emergenza, dopo una copia `.bak` |

## File

```
index.html               pagina iniziale di prenota.pallino.org (NON è l'app): «apri l'indirizzo del tuo circolo», demo, manuale
app.html                 MODELLO dell'app, da non aprire direttamente (senza circolo rimanda alla pagina iniziale)
circoli.json             elenco dei circoli: cartella → nome e dati Firebase (pubblici per natura); da qui nascono le cartelle
<circolo>/               cartella del circolo (es. pallino/), GENERATA da strumenti/crea_circoli.py: index.html (l'app, con
                         window.CIRCOLO e <base href="../">), manuale.html, privacy.html, manifest.webmanifest (app a sé)
manuale.html             guida per i soci (anche il capitolo «Impostazioni del circolo» per il direttivo) (indice, colori della griglia, domande frequenti, novità); si apre dal pulsante «?» in alto a destra e da «Come si usa» nel Profilo
privacy.html             informativa privacy (artt. 13-14 GDPR); titolare = nome del circolo dalle Impostazioni; le parti evidenziate «da-completare» (indirizzo, codice fiscale, email) vanno ancora scritte a mano per ogni circolo
css/prenota.css          colori e caratteri (come Pallino Live); --home = colore principale del circolo, --on-home = testo sopra
css/statistiche.css      stile della scheda Statistiche
js/config.js             Firebase, valori fissi (durate, passo, scadenza) e configurazione proposta finché l'admin non salva la sua
js/util.js               utilità, stato condiviso, orari nel fuso di Roma, fasce e aperture (fasciaDi, apreAlle, testoApertura)
js/dati.js               login, lettura/scrittura e ascolto in tempo reale via REST
js/impostazioni.js       lettura pubblica di config e logo, aspetto (nome, logo, colore), scheda Impostazioni
js/pagine.js             nome, logo e colore del circolo in manuale.html e privacy.html
js/griglia.js            griglia (oggi/domani), selezione, trascinamento
js/prenotazione.js       nuova prenotazione, modifica, dettaglio, "Gioco io", annulla, scadenze, prenotazioni degli ospiti
js/chiusure.js           pulsante «Chiudi» del gestore: chiusure, annullamenti, avviso a chi aveva prenotato, riapertura
js/bacheca.js            chi cerca un avversario
js/soci.js               profilo e gestione soci (admin)
js/avvio.js              accesso, registrazione, schede, avvio
js/statistiche.js        scheda Statistiche: calcolo e grafici, esportazione CSV (apriStatistiche() all'apertura della scheda)
regole_database.json     regole di sicurezza del database
firebase.json            per la Firebase CLI: dice che le regole del database sono in regole_database.json
.gitignore               tiene fuori dal repository regole_pubblicate/, i .bak e i log della Firebase CLI
strumenti/crea_circoli.py  rigenera le cartelle dei circoli da circoli.json e dai modelli app.html, manuale.html, privacy.html
strumenti/pubblica_regole.ps1  pubblica le regole su tutti i circoli (o su quelli indicati), con copia di sicurezza e registro
img/                     logo predefinito pallino-prenota.svg (bilia di Pallino in un calendario) e icone dell'app
demo/index.html          DEMO con un circolo inventato (generata da strumenti/crea_demo.py: non modificarla a mano)
demo/aurora.png          logo del circolo inventato «Circolo Biliardo Aurora» (lo stesso della demo di Pallino Live)
js/demo.js               solo per la demo: Firebase finto nel browser, soci e prenotazioni inventati, striscia «Demo»
```

Gli script sono classici (non moduli) e si caricano in ordine; ogni link a js/css ha `?v=AAAAMMGGNN`,
da aumentare a ogni modifica. Le chiavi salvate nel browser hanno prefisso `pprenota_<circolo>_` (dal 18/12/2026: tutti i circoli stanno sullo stesso
indirizzo, così chi gioca in due circoli resta collegato a entrambi; prima `pprenota_` e `b2pp_`; Pallino Live usa `pallino_`).
Nel browser resta solo la sessione (gettone e gettone di rinnovo), **mai la password**.

Connessioni: il Realtime Database via REST usa connessioni HTTP/1.1 e il browser ne permette circa 6 contemporanee verso
lo stesso indirizzo, sommando tutte le schede e finestre. Per questo ogni scheda tiene aperto **un solo ascolto**:
le prenotazioni (per gli ospiti le caselle `slot`) delle ultime due giornate, con la query
`orderBy="$key"&limitToLast=2` (le regole permettono la lettura di `prenotazioni` e `slot` solo con questa query, oltre
all'amministratore). I soci cambiano di rado: si rileggono ogni 30 secondi e subito dopo ogni scrittura.
Una scheda non in primo piano chiude tutto e riapre quando torna visibile; ogni richiesta ha un tempo massimo
(20 s per le scritture, 40 s per le letture) oltre il quale l'app mostra un messaggio invece di restare bloccata, chiude
la finestra e ricarica la situazione. Un ascolto muto per più di 70 secondi viene riaperto da solo.
Se l'ascolto in tempo reale non riceve nulla entro 12 secondi (connessioni occupate da altre schede o finestre dello
stesso browser), la scheda passa a rileggere le prenotazioni ogni 15 secondi (`ascoltaORileggi` in `js/dati.js`).

## Struttura dei dati

| Nodo | Contenuto |
|---|---|
| `config` | configurazione del circolo, **leggibile da tutti** (serve già nella pagina di accesso), scritta solo da un admin: `nome` (facoltativo), `colore` (#rrggbb), `tavoli` (1–12), `giorniAvanti` (1–14, per «sempre»), `settimana/<g>/<f>`, `modo` (soci, aperto, banco), `conferma` (gestore, subito), `annulla` (`entro`, `prima` in minuti), `biliardi/t<N>` (`sp` = birilli, pool, boccette; `nome` facoltativo, al massimo 24 caratteri) |
| `config/settimana/<g>/<f>` | `g` = giorno della settimana, **0 = lunedì … 6 = domenica** (un giorno senza fasce è chiuso); `f` = `f0`…`f3`. Campi: `da`, `al` (primo e ultimo inizio), `fine` (si deve finire entro), in minuti dalla mezzanotte a passi di 30; `apTipo` = `sempre` (dalla mezzanotte di `giorniAvanti` giorni prima), `mezzanotte` (dalle 0 del giorno stesso), `ora` (dalle `apOra` di `apGiorni` giorni prima) |
| `logo` | logo del circolo come testo `data:image/…` (al massimo ~300 kB, ridotto a 256 px nel browser); leggibile da tutti, scritto solo da un admin. Senza: `img/pallino-prenota.svg` |
| `soci/<uid>` | `nome`, `livello` (principiante, intermedio, esperto), `stato` (attesa, attivo, sospeso), `ruolo` (socio, admin), `nuovoFinoAl` (AAAA-MM-GG, badge "nuovo socio"), `padrino` (vero/falso), `creato` |
| `privati/<uid>` | `email` (la vedono solo il socio e gli amministratori) |
| `prenotazioni/<AAAA-MM-GG>/<id>` | `tavolo`, `min` (minuti dalla mezzanotte), `durata` (minuti), `inizio`/`fine`/`apertura` (ms), `titolare`, `titolareNome`, `avversario` (uid, se socio), `avversarioNome` (anche scritto a mano), `ospite` (vero se l'avversario non è socio), `g` e `f` (giorno della settimana e fascia, dal 13/12/2026: le regole li usano per controllare orari e apertura), `daOspite` (vero se prenotata da un'utenza ospite), `perConto` (vero se l'ha fatta un amministratore per un cliente: il nome del cliente è in `titolareNome`), `richiestaAnnullo` (ora della richiesta di annullamento fuori tempo), `stato` (aperta, confermata, da_confermare, annullata, scaduta), `livello`, `nota`, `scade` (ms), `partita`, `creata` |
| `chiusure/<AAAA-MM-GG>` | chiusura decisa dal gestore: `da`, `a` (minuti, a passi di 30; tutto il giorno = 0–1440), `motivo` facoltativo (max 60, visibile a tutti). Una per giorno; la leggono tutti gli utenti collegati (anche ospiti), la scrive solo un admin |
| `contatti/<AAAA-MM-GG>/<id>` | `tel`: telefono di chi ha prenotato senza registrarsi (obbligatorio nei locali aperti) o dato al banco; lo scrive solo chi ha fatto la prenotazione (o un amministratore), lo leggono solo gli amministratori |
| `slot/<AAAA-MM-GG>/<tavolo>/<HHMM>` | id della prenotazione che occupa quella mezz'ora: le regole permettono di scriverlo solo se è vuoto, così due prenotazioni non possono sovrapporsi |

## Regole di funzionamento

- **Orari e aperture** vengono dalla scheda Impostazioni (nodo `config`): per ogni giorno della settimana una o più fasce
  con primo e ultimo inizio, fine entro, e da quando si prenota. Sopra la griglia l'app scrive le fasce del giorno scelto.
  I giorni mostrati sono oggi e i successivi che qualche fascia rende già prenotabili (almeno oggi e domani, al massimo 15).
- Le regole del database controllano ogni prenotazione nuova o spostata: `g` deve essere il giorno della settimana di `inizio`
  e `min` l'ora di `inizio` (ora di Roma, solare o legale), la fascia `config/settimana/<g>/<f>` deve esistere, `min` tra `da`
  e `al`, `min + durata` entro `fine`, `tavolo` ≤ `config/tavoli`, e `apertura` deve essere quella della regola della fascia
  (con un'ora di tolleranza per il cambio d'ora) e già passata (`now >= apertura`).
- Senza nodo `config` (prima messa in funzione o database nuovo) l'app mostra i valori proposti e un avviso, ma le regole
  rifiutano le prenotazioni finché un admin non salva le Impostazioni.
- Si può prenotare anche un orario **già passato di oggi** (partita iniziata o giocata senza prenotare): le caselle sono
  più scure con un filo verde. Le regole accettano una prenotazione fino a 16 ore dopo il suo inizio (`now < inizio + 16 h`).
- Durata: un tocco propone **2 ore** (o meno, se prima della prenotazione successiva c'è meno spazio); si può allungare,
  accorciare e spostare (anche su un altro biliardo) trascinando il riquadro o con i pulsanti, da **30 minuti a 4 ore**.
  Il titolare può modificare la prenotazione finché non è iniziata.
- Modalità: con un'altra persona (nome scritto a mano, con suggerimenti dai soci; se coincide con un socio si collega
  alla sua scheda), da solo, **Cerco avversario**.
- **Ospiti**: "Entra come ospite" crea un'utenza anonima che resta sul dispositivo (tablet della sala o telefono).
  L'ospite vede i biliardi occupati senza nomi (per invogliare a registrarsi), prenota scrivendo i due nomi; la prenotazione occupa il biliardo
  ma resta **da confermare** finché un amministratore non la conferma (scheda Admin). Per spegnere gli accessi da ospite
  basta disattivare il provider Anonimo nella console.
- "Cerco avversario": max una richiesta aperta per socio; **scade 3 ore prima** dell'inizio e il biliardo si libera.
  Senza server, la richiesta scaduta la libera il primo socio che ha l'app aperta (le regole lo permettono solo dopo la scadenza).
- Badge "nuovo socio": solo l'admin lo assegna, con la data `nuovoFinoAl` nella scheda del socio (l'approvazione non lo
  imposta più).
- (Dal 19/12/2026 niente più avviso per i padrini: basta il numero sulla scheda Avversari. Il campo `padrino` resta nei dati ma non si usa.)
- Niente partite programmate per i giorni successivi (tolte il 24/11/2026 per semplicità): si usa solo «Cerco un avversario».
- Le regole del database controllano: socio abilitato oppure ospite, aperture e fasce della configurazione, orario (fino a 16 ore dopo l'inizio), durata e fine,
  scadenza, nomi coerenti con la scheda socio, chi può fare cosa (titolare, altro socio, ospite, amministratore).
- **Statistiche** (scheda dell'app `tab-stat`, per tutti i soci abilitati, non per gli ospiti; si ricarica a ogni apertura):
  settimana, mese o anno con frecce per scorrere i periodi; due viste:
  - **Circolo** — nessun nome: ore prenotate e occupazione (biliardi × ore di apertura di ciascun giorno secondo le Impostazioni attuali, giorni fino a domani),
    prenotazioni, giocatori diversi (solo il numero), annullate; andamento; ore per biliardo; tipo di partita;
    mappa giorni × ore; CSV senza nomi.
  - **Le mie** — solo le partite del socio collegato (titolare o avversario): ore, partite,
    biliardi, quando gioca, avversari (soci per scheda, non soci per nome), sue richieste «Cerco avversario»; CSV con i nomi.
  I soci leggono il nodo `prenotazioni` per intervallo di date (`orderBy="$key"`): regola `.read: A` (prima potevano
  già leggere una giornata alla volta).
- **Conservazione dei dati** (scheda Admin, in fondo):
  - «Togli i nomi dalle prenotazioni vecchie» (12/24/36 mesi; proposta `SALA.conservaMesi` = 24): titolare e avversario
    diventano `anonimo` / `Anonimo`, la nota sparisce; biliardo, orari, stato e tipo restano per le statistiche (che
    escludono `anonimo` da giocatori e soci più attivi).
  - «Cancella» nella scheda di un socio: prenotazioni future annullate (caselle liberate), nome tolto da tutte le sue
    prenotazioni (come titolare o avversario), poi `soci/<uid>` e `privati/<uid>`
    eliminati. L'utenza di accesso resta in Firebase Authentication: **va eliminata a mano dalla console** (l'app lo ricorda).
  - Regole: l'admin può solo sostituire nomi con `anonimo`/`Anonimo`, togliere la nota e annullare, senza toccare
    biliardo e orari; può cancellare `privati/<uid>`.
- Controllati solo dall'app (non dalle regole): una sola richiesta aperta per socio, niente due partite dello stesso socio
  nello stesso orario.

## Passaggio alla versione con le Impostazioni (13/12/2026, database già in uso)

1. Console Firebase → Realtime Database → Regole: copia le regole attuali in `regole_database.json.bak`, poi incolla e pubblica
   il nuovo `regole_database.json`.
2. Subito dopo, apri l'app come admin → scheda **Impostazioni**: controlla i valori proposti (sono quelli di prima: 4 biliardi,
   8:00–12:30 dalle 21 della sera prima, 13:00–22:00 dalle 9, fine entro le 24, tutti i giorni), scrivi il nome del circolo e tocca **Salva**.
   Fra il punto 1 e il punto 2 le prenotazioni nuove vengono rifiutate.
3. Carica il logo del circolo («Carica il logo del circolo») e, se serve, cambia il colore.

## Prima messa in funzione (database nuovo)

1. Pubblica `regole_database.json` nella console (Realtime Database → Regole).
   Per gli ospiti: Authentication → Metodo di accesso → aggiungi **Anonimo** e abilitalo.
2. Apri l'app e accedi con l'utenza creata nella console: compare "Completa la registrazione"; scrivi nome e cognome.
3. Nella console, Realtime Database → Dati → `soci` → il tuo UID: cambia `stato` in `attivo` e `ruolo` in `admin`.
4. Ricarica l'app: compaiono le schede **Admin** (da cui approvi gli altri) e **Impostazioni**: salva la configurazione del circolo.

## Un progetto Firebase per circolo (decisione del 18/12/2026)

Ogni circolo cliente ha il **suo** progetto Firebase, di **proprietà del circolo** (account Google intestato al locale, con
telefono e mail di recupero del gestore; credenziali consegnate al gestore, mai tenute da Enrico). Enrico resta
**collaboratore** (ruolo Editor, o almeno «Firebase Realtime Database Admin») per pubblicare le regole e dare assistenza.
Enrico è responsabile del trattamento (art. 28 GDPR): accordo scritto con ogni circolo, compreso cosa succede ai dati e
all'accesso di Enrico se il rapporto finisce. Il progetto si può creare sull'account di Enrico e poi passare al circolo
(aggiungere il circolo come Proprietario, poi togliersi o scendere a Editor): i dati non si spostano.

- **Codice**: uno solo per tutti (GitHub Pages); una nuova versione arriva a tutti i circoli insieme.
  **Una cartella per circolo** (scelta del 18/12/2026, al posto di parametro o sottodominio): `prenota.pallino.org/<circolo>/`.
  La pagina del circolo definisce `window.CIRCOLO = {id, nome, firebase}` e `js/config.js` ne prende `FIREBASE` e il prefisso
  delle chiavi. Ogni cartella ha il suo manifest (`id`/`scope` = la cartella), quindi si installa come app a sé, con il nome
  del circolo; la radice non ha manifest, così non si sovrappone a nessuna. I rimandi tra le pagine del circolo (anche
  `#…` del manuale) nominano la cartella, per via di `<base href="../">`.
- **Nuovo circolo**: aggiungi una voce a `circoli.json` (chiave = cartella: minuscole, cifre, trattini; `nome`; facoltativo
  `breve` per l'icona; `firebase` copiato dalla console, Impostazioni progetto → App web), lancia
  `python3 strumenti/crea_circoli.py`, prova, commit e push. Nel progetto Firebase del circolo: dominio autorizzato
  `prenota.pallino.org`, poi le regole con lo script qui sotto.
- **Regole**: un solo file, pubblicato su tutti i progetti con la Firebase CLI dal PC:
  1. una volta sola: `npm install -g firebase-tools`, poi `firebase login` con l'account di Enrico;
  2. i circoli e i loro progetti li legge da `circoli.json` (non serve `.firebaserc`);
  3. dalla cartella dell'app: `powershell -ExecutionPolicy Bypass -File strumenti\pubblica_regole.ps1`
     (`-Circoli a,b` per sceglierne alcuni, `-Prova` per fare solo i controlli e le copie). Per ogni circolo lo script salva
     le regole già pubblicate in `regole_pubblicate\<circolo>\<data>_prima.json` (se non ci riesce salta il circolo),
     pubblica e scrive l'esito in `regole_pubblicate\registro.csv` (con l'md5 delle regole: è l'inventario delle versioni).
- **Ordine dei rilasci**: se una versione dell'app ha bisogno di regole nuove, prima le regole su tutti i circoli, poi il codice.
  Regole e dati sempre **compatibili all'indietro** (campi nuovi facoltativi); le migrazioni di dati vanno fatte circolo per
  circolo, quindi si evitano.
- **Una volta per circolo, a mano** (checklist dell'attivazione): Realtime Database in europe-west1, accesso Email/password
  e Anonimo, dominio autorizzato, nome del progetto e mittente delle email, prima utenza admin (vedi «Prima messa in funzione»).
- Se un circolo toglie l'accesso a Enrico, le sue regole restano indietro e le versioni nuove dell'app potrebbero non funzionare:
  va scritto nell'accordo.

## Prove

Le regole non si possono provare con l'emulatore di Firebase da qui (download bloccato): dal 13/12/2026 si provano valutando
le stesse espressioni di `regole_database.json` in Node contro prenotazioni costruite con le funzioni dell'app (aperture,
fasce, giorni chiusi, cambio d'ora, biliardi in più, tentativi di falsare apertura o giorno), e nella prova Playwright ogni
scrittura del Firebase finto passa per quelle espressioni.
Strumenti in `strumenti/` (non usati dall'app): `node strumenti/prova_regole.js .` (regole);
`node strumenti/prova_app.js . <cartella schermate>` (app con Firebase finto, serve `npm i playwright-core` e Chromium);
  la prova dell'app usa un **orologio fisso** (domenica 13/12/2026 alle 10:00, poi scorre), quindi dà lo stesso esito
  qualunque giorno la si lanci;
`node strumenti/prova_demo.js . <cartella schermate>` (la demo: utenti, prenotazione, statistiche, ospite, admin, e controllo
  che nessuna richiesta vada a Firebase); `strumenti/logo_prenota.py` rifà logo e icone (cairosvg);
`python3 strumenti/crea_demo.py` rigenera `demo/index.html`; `python3 strumenti/crea_circoli.py` le cartelle dei circoli.
La prova dell'app gira sulla cartella `pallino/` (rigenerarla prima).

Sempre con **dati finti**: lo script Playwright intercetta tutte le chiamate a Firebase (login, lettura, ascolto,
scritture), quindi non tocca mai il database vero. Le regole non si possono provare senza l'emulatore di Firebase.

## Demo (dal 17/12/2026)

**https://prenota.pallino.org/demo/** — da mostrare sul sito pallino.org ai circoli interessati, come la demo di Pallino Live.
- **Circolo Biliardo Aurora** (Borgoneve, inventato, stesso logo della demo di Live), **6 biliardi**, colore oro, orari di esempio:
  lunedì 15–24; da martedì a venerdì mattina 9–14 (si prenota dalle 21 del giorno prima) e pomeriggio/sera 14:30–24 (fino a 7 giorni prima);
  sabato 9–24; domenica 9–13. Una trentina di soci inventati (2 nuovi soci, 2 richieste di iscrizione, 1 sospeso).
- **Stesso codice dell'app vera**: `demo/index.html` è il modello `app.html` con `<base href="../">` e `window.DEMO = true` in testa, senza manifest (non si installa)
  e con `js/demo.js` caricato per primo. `js/demo.js` sostituisce `fetch` ed `EventSource` per tutti gli indirizzi Firebase
  (login, letture, scritture, ascolti): **nessuna richiesta esce dal browser**, nessun progetto Firebase serve.
  Le scritture su caselle già occupate vengono rifiutate come farebbero le regole vere.
- Dati: la storia (440 giorni, per le Statistiche) si ricrea sempre uguale da un generatore con seme fisso; da oggi in avanti
  le prenotazioni si generano ogni giorno e si salvano nel browser (`pprenota_demo_db`), così chi prova ritrova quello che ha fatto.
  Il giorno dopo la demo riparte da capo. In `js/config.js` le chiavi del browser hanno prefisso `pprenota_demo_` quando
  `window.DEMO` è vero: la demo non tocca la sessione dell'app vera (stesso indirizzo).
- Il circolo inventato è un **locale aperto** con conferma immediata, 4 biliardi a birilli e 2 da pool («Pool 1», «Pool 2»).
  Alla prima visita si entra come **Marco Rossi** (cliente registrato e padrino). La striscia gialla «DEMO» in alto ha
  **Cambia utente o locale**: Marco Rossi, Tommaso Riva (nuovo), Andrea Ferri (amministratore: schede Admin e Impostazioni),
  Ospite; il **tipo di locale** (locale aperto, circolo con soci, solo dal banco); e **Ricomincia da capo**. Funzionano anche registrazione (finisce tra le richieste da approvare) e accesso con le email
  `nome.cognome@esempio.it` e qualunque password.
- `?video` nell'indirizzo nasconde la striscia (riprese per il filmato).
- **Dopo ogni modifica ad `app.html`** rilanciare `python3 strumenti/crea_demo.py` e `python3 strumenti/crea_circoli.py`.
- Filmato di presentazione (17/12/2026, 47 s), fatto con fotografie della demo: in `OneDrive\Biliardo\Pallino\Sito pallino.org\`
  (versione alta qualità) e `sito\prenota\` (`pallino-prenota.mp4`, `pallino-prenota-720.mp4`, `poster.jpg`).

## Limiti noti

- Le date sono chiavi testuali: le regole non possono verificare che la data della prenotazione coincida con l'orario,
  né che le mezz'ore occupate in `slot` corrispondano esattamente alla prenotazione (lo garantisce l'app).
- Gli ospiti sono anonimi: chiunque abbia il link può prenotare (da confermare). Gli abusi si gestiscono annullando
  dalla scheda Admin o disattivando il provider Anonimo.
- Nei giorni del cambio d'ora le aperture possono slittare di un'ora.
- Un socio che ha detto "Gioco io" non può ritirarsi da solo: annulla il titolare o un amministratore.
- Niente notifiche: i soci vedono le novità aprendo l'app.

## Storia delle versioni

- **2026-12-24** — **Pulsante «Chiudi»** per il gestore (`js/chiusure.js`, `?v=2026122401`), accanto a «Occupa adesso»: giorno o periodo
  (max 92 giorni), tutto il giorno o dalle… alle…, motivo. Nella stessa scrittura crea `chiusure/<data>` e annulla le prenotazioni
  non ancora finite in quelle ore (`stato: annullata`, `chiusura: true`, caselle liberate), dopo averle elencate con i recapiti.
  La griglia mostra «Chiuso» e il motivo; chi aveva prenotato trova un avviso; le statistiche tolgono le ore chiuse da quelle disponibili.
  **Regole cambiate** (da pubblicare PRIMA del codice): nodo `chiusure`, campo `chiusura` nelle prenotazioni, prenotazioni nuove o
  spostate rifiutate nelle ore chiuse (anche per il gestore). Con le regole vecchie l'app funziona come prima, ma «Chiudi» dà errore.
- **2026-12-23** — **Telefono: tolto «Liberi alle…»** (`?v=2026122301`): sotto i 1000 px `#apri-liberi` è nascosto dal CSS e
  `.barra-griglia` si vede solo se c'è «Occupa adesso» (amministratori). Sul PC non cambia niente. Dati e regole invariati.
  `prova_app.js`: «Liberi alle…» si prova alla larghezza del PC, più i controlli sul telefono.
- **2026-12-19 (3)** — Schede dei biliardi (`#scelta-tavoli`, con il titolo) **in cima**, sul telefono e sul PC, nascoste quando
  `gruppiTavoli()` ha un solo gruppo (un solo tipo di biliardo e non più di 6). `.barra-griglia` contiene ora solo
  Liberi alle… e Occupa adesso. `?v=2026121903`.
- **2026-12-19 (2)** — **Prenota sul PC** (`?v=2026121902`): da 1000 px la scheda Prenota diventa a due colonne
  (`.prenota` = griglia CSS 232 px + resto): a sinistra `.pren-lato` (giorni in elenco verticale, schede dei biliardi, Liberi alle…,
  Occupa adesso, legenda; fissa con `position:sticky` e scorrevole se lo schermo è basso), a destra `.pren-centro` (avvisi e griglia).
  La `.wrap` si allarga a 1480 px solo quando è aperta la scheda Prenota (`:has`). Sul telefono i due contenitori sono
  `display:contents` e l'ordine (giorni, avvisi, schede, griglia, legenda) lo dà `order`. Nessun cambiamento ai dati e alle regole.
- **2026-12-19** — Tolti il riquadro `#avviso-padrini` sopra la griglia e la spunta «Padrino» in Admin (`soci.js`): il
  numero sulla scheda **Avversari** basta. Campo `padrino` e regole del database invariati (dati compatibili). `?v=2026121901`.
  `prova_demo.js`: la prenotazione di prova cerca una casella in cui l'utente della demo è libero (prima falliva in certi giorni).
- **2026-12-18 (8)** — **Schermata Prenota ripulita** (`?v=2026121803`). Tolti dalla schermata gli orari del giorno
  (`#regole-giorno`): ora stanno nella finestra **«i»** in testata (`#apri-info` → `#dlg-info`, `apriInfo()` in `griglia.js`), con
  tutta la settimana e i giorni consecutivi uguali raggruppati («Martedì – Venerdì»). Il suggerimento «Tocca uno spazio verde»
  (`#avviso-tocca`) si chiude con la × e sparisce da solo al primo tocco su uno spazio libero; resta chiuso grazie alla chiave del
  browser `<KEY>suggerimento_visto`. **Liberi alle…** (prima «Chi è libero alle…», stesso `#apri-liberi`) e **Occupa adesso** sono in
  `.barra-griglia` accanto alle schede dei biliardi; la **legenda** è sotto la griglia. Nei giorni di chiusura si vede solo l'avviso.
  Regole del database **invariate**. `prova_app.js`: controlli nuovi e un solo `now` per scrittura nel Firebase finto (prima un
  millisecondo di scarto tra segnaposto e regola poteva far fallire `richiestaAnnullo == now`).
- **2026-12-18 (7)** — **Una cartella per circolo**: `prenota.pallino.org/<circolo>/` con `window.CIRCOLO` (dati Firebase del
  circolo), manifest proprio e manuale e informativa del circolo, generati da `strumenti/crea_circoli.py` a partire da
  `circoli.json` e dai modelli. `index.html` → `app.html` (modello); nuova pagina iniziale `index.html`; tolti
  `manifest.webmanifest` della radice, `statistiche.html` e `.firebaserc.esempio`. Chiavi del browser `pprenota_<circolo>_`.
  `pubblica_regole.ps1` legge i circoli da `circoli.json`. Primo circolo: `pallino/` (progetto `pallino-prenota`).
  Regole del database invariate. `?v=2026121802`.
- **2026-12-18 (6)** — **Un progetto Firebase per circolo**: aggiunti `firebase.json`, `.firebaserc.esempio`, `.gitignore` e
  `strumenti/pubblica_regole.ps1` per pubblicare le regole su tutti i circoli con la Firebase CLI (copia di sicurezza e registro).
  App, regole e `?v=` invariati.
- **2026-12-18 (5)** — **Prenotazioni al telefono e al banco**. **Rubrica**: nodo `rubrica/<chiave>` = `{nome, tel?, ultima, volte}`
  (chiave = nome in minuscolo con trattini), scritta a ogni prenotazione «per un cliente» o «Occupa adesso»; `<datalist>` sul nome
  del cliente, il telefono si compila da solo; «Togli i nomi» toglie anche i clienti con `ultima` più vecchia. **Occupa adesso**
  (pulsante solo per amministratori accanto a «Liberi alle…»): prenotazione confermata da adesso (arrotondato alla mezz'ora in
  corso), `perConto: true`, `inSala: true` (campo scrivibile solo da amministratori). **Libera adesso** (dettaglio di una partita in
  corso, amministratore o titolare): accorcia `durata`/`fine` e libera gli slot seguenti. **Elenco del giorno** in cima alla scheda
  Admin, con ricerca per nome o telefono e stampa (`@media print`). **Statistiche**: `config/statistiche` = `gestore` (predefinito:
  scheda solo per gli amministratori) o `pubblico`; con `pubblico` l'amministratore scrive in `pubblico/stat/<AAAA-MM>` un riassunto
  senza nomi (righe `gg,tavolo,min,durata,stato,tipo,g1,g2`, giocatori come codici anonimi) e `pubblico/agg`; chi non è registrato
  legge solo quello. Il riassunto si aggiorna all'avvio dell'app di un amministratore (al massimo ogni 6 ore) e al salvataggio
  delle Impostazioni; tornando a `gestore` il nodo `pubblico` si cancella. **Regole del database cambiate** (prenotazioni: «Libera
  adesso» e `inSala`; nuovi nodi `rubrica` e `pubblico`; `config/statistiche`): da pubblicare. Demo: statistiche `pubblico`
  (`VERSIONE = 6`). `?v=2026121801`.

- **2026-12-17 (4)** — **Regole per annullare e spostare**: `config/annulla = {entro, prima}` (minuti; 0–1440 e 0–10080).
  Il titolare annulla o sposta da solo se `now - creata <= entro` **oppure** `inizio - now >= prima` (le richieste «Cerco avversario»
  sono sempre libere); altrimenti «Chiedi di annullarla» scrive `richiestaAnnullo` (ora del server) e il biliardo resta occupato.
  Le richieste compaiono in cima alla scheda Admin (e nel contatore); l'amministratore annulla o rifiuta (toglie il campo).
  In griglia «annullo chiesto». **Un giocatore, un biliardo alla volta**: oltre al controllo per utenza (già c'era), ora anche per
  nome (`giocaGiaNome`/`chiGiocaGia` in util.js) per ospiti, nomi scritti a mano e prenotazioni dal banco; per gli ospiti contano
  anche le proprie prenotazioni ricordate sul dispositivo. Il controllo dei doppioni è nell'app, non nelle regole (le regole non
  possono confrontare tra loro prenotazioni diverse senza un indice in più). **Regole del database cambiate** (prenotazioni:
  tempi per annullare/spostare e `richiestaAnnullo`; `config/annulla`): da pubblicare. Demo: 15 minuti / 2 ore, con una richiesta
  già pronta per l'amministratore. `?v=2026121710`.

- **2026-12-17 (3)** — **Chi prenota** (punto 1 della lista per i locali pubblici). In `config`: `modo` = `soci` (come prima,
  predefinito), `aperto` (prenota chiunque con nome e **telefono**; l'iscrizione è attiva subito, senza approvazione; le parole
  diventano «clienti» e «gestore», funzione `P()` e attributi `data-p`), `banco` (i clienti guardano, prenotano solo gli
  amministratori); `conferma` = `gestore` (predefinito: prenotazioni di chi non è registrato da confermare) o `subito`.
  Gli amministratori prenotano **per un cliente** (`perConto: true`, nome del cliente in `titolareNome`, telefono facoltativo).
  Il telefono sta nel nuovo nodo **`contatti/<data>/<id>/tel`**, leggibile solo dagli amministratori; «Togli i nomi» cancella
  anche i telefoni. Statistiche: tipi «Dal banco» e «Senza registrazione (app)». Manuale e informativa aggiornati.
  **Regole del database cambiate** (prenotazioni, soci, config, nuovo nodo contatti): da pubblicare. Con le regole vecchie l'app
  continua a funzionare come circolo con soci, ma il salvataggio delle Impostazioni viene rifiutato.
  Demo: locale aperto, con la scelta del tipo di locale. `?v=2026121707`.

- **2026-12-17 (2)** — **Specialità e pagine** (punti 2 e 3 della lista per i locali pubblici): nodo facoltativo `config/biliardi`
  (`t1`…`t12` → `{sp: birilli|pool|boccette, nome?}`), scritto dalla scheda Impostazioni; senza, tutti a birilli e «Biliardo N».
  Griglia a schede (`#scegli-tavoli`): una per specialità se ce n'è più d'una, pagine da `PER_PAGINA` = 6 biliardi
  (`gruppiTavoli()` in util.js, `S.gruppo`). Nomi dei biliardi ovunque con `nomeTavolo()`. **«Chi è libero alle…»** (punto 5):
  finestra con l'ora e l'elenco dei biliardi liberi fino a quando, tocco = selezione già pronta (`liberiAlle()` in griglia.js).
  **Regole del database cambiate** (solo `config/biliardi`): da pubblicare, altrimenti il salvataggio delle Impostazioni viene
  rifiutato (le prenotazioni funzionano comunque). Demo: 4 biliardi a birilli e 2 da pool. `?v=2026121704`.

- **2026-12-17** — **Demo** con il circolo inventato «Circolo Biliardo Aurora» (6 biliardi) in `demo/` (vedi «Demo»):
  `js/demo.js`, `strumenti/crea_demo.py`, `strumenti/prova_demo.js`; in `js/config.js` prefisso delle chiavi `pprenota_demo_`
  solo nella demo. Due correzioni trovate preparando la demo: **griglia con 5 o più biliardi sul telefono** (le colonne
  uscivano dallo schermo: ora `minmax(0, 1fr)` e testi più piccoli sotto i 560 px); **Statistiche a periodo in corso**:
  occupazione, percentuale per biliardo e «Quando si gioca» contano solo i giorni fino a domani (prima le prenotazioni dei
  giorni successivi potevano portare l'occupazione oltre il 100%). Regole del database **invariate**. `?v=2026121703`.

- **2026-12-14 (4)** — Nome dell'app installata «Pallino Prenota» (prima «Prenota»): `short_name` nel manifest,
  `apple-mobile-web-app-title` e `<title>` in `index.html`. Chi l'ha già installata la rimuove e la reinstalla.
- **2026-12-14 (3)** — `strumenti/prova_app.js` con orologio fisso: prima l'esito dipendeva dal giorno in cui girava
  (falliva il lunedì). Nessuna modifica all'app.
- **2026-12-14 (2)** — Nuovo progetto Firebase **`pallino-prenota`** (database vuoto, si riparte da zero; il vecchio `b2p-prenota`
  compariva nelle email di accesso e nel link di cambio password). Prefisso delle chiavi del browser `pprenota_`.
  Indirizzo definitivo **https://prenota.pallino.org/**: dominio `pallino.org` di Enrico (registrato presso
  Tophost), un sottodominio per ogni app della famiglia (ogni sottodominio è un'origine separata, quindi niente conflitti fra
  app installabili). Repository riportato in `pallinolive/pallino-prenota`. App non ancora in uso: nessuna migrazione per gli utenti;
  manuale ripartito da zero (Novità con la sola prima versione).
- **2026-12-14** — Spostata su un'**origine propria**: organizzazione GitHub `Pallino-Prenota`, repository
  `pallino-prenota.github.io`, indirizzo **https://pallino-prenota.github.io/**. Motivo: su Android un'app installabile annidata
  nell'ambito di un'altra (qui Pallino Live, scope `/`) sostituisce quella già installata se viene installata dopo (prova del
  13/12/2026). Il vecchio indirizzo non funziona più; chi ha installato l'app la reinstalla e rientra una volta (spazio del
  browser nuovo). Da fare nella console Firebase: dominio autorizzato `pallino-prenota.github.io`. Codice e regole invariati.
- **2026-12-13 (4)** — Annullato il (3): manifest di nuovo collegato, per una prova sul telefono (installare prima Prenota,
  poi Pallino Live). Regia (`/regia/`) convive con Live pur essendo annidata come Prenota, quindi la causa probabile è l'ordine
  di installazione su Android. Decisione: Prenota andrà comunque su un'organizzazione GitHub sua (origine separata).
- **2026-12-13 (2)** — **Configurazione del circolo** nella nuova scheda **Impostazioni** (solo admin): nome, logo (predefinito:
  bilia di Pallino in un calendario), colore principale, numero di biliardi (1–12), fasce orarie per ogni giorno della settimana
  con apertura «sempre» (fino a N giorni prima), «dalla mezzanotte» o «dalle ore X di Y giorni prima». Griglia con i giorni già
  prenotabili (non più solo oggi/domani), giorni chiusi, celle «chiuse» fra le fasce; manuale e informativa con nome e logo
  del circolo; app installabile «Pallino Prenota» con icone nuove; tolte le immagini del circolo B2P dal repository.
  Nuovi nodi `config` e `logo`, nuovi campi `g` e `f` nelle prenotazioni. **Regole cambiate** (vedi «Passaggio» sopra).
- **2026-12-13** — Repository trasferito da `biliardo2p/b2p-prenota` a `pallinolive/pallino-prenota` (passando da
  `enricogalli76`): nuovo indirizzo **https://pallinolive.github.io/pallino-prenota/**; il vecchio non funziona più.
  Da fare nella console Firebase: dominio autorizzato `pallinolive.github.io`. Lo sviluppo prosegue nel progetto Pallino.
  Codice e regole invariati.
- **2026-12-03** — Pulsante **«?»** in alto a destra (`a.aiuto` in `index.html`, stile in `css/prenota.css`), sempre visibile
  anche nella pagina di accesso e per gli ospiti: apre `manuale.html`. Guida riscritta: indice, com'è fatta l'app,
  colori della griglia, spostare/annullare, Statistiche per tutti, domande frequenti. Regole invariate.
- **2026-11-25 (3)** — Icona per Android (maskable) ingrandita: il logo occupa quasi tutto il cerchio come nelle altre app
  del circolo; icone richiamate con `?v=3`.
- **2026-11-25 (2)** — Corretta la finestra di prenotazione sul telefono: lo stile delle statistiche (classe `.colonna`)
  la deformava; ora `css/statistiche.css` vale solo dentro `#tab-stat`. Finestre e intestazione più compatte sui telefoni.
- **2026-11-25** — Nome in alto a destra con tendina: «Esci» per i soci, «Login / Registrati» per gli ospiti (esce
  dalla sessione anonima e torna all'accesso; le prenotazioni da ospite restano ricordate sul dispositivo). Regole invariate.
- **2026-11-24 (8)** — Nomi nelle prenotazioni già salvate mostrati uniformi (`nomiUniformi`, anche nelle statistiche).
  Badge "nuovo socio" solo su decisione dell'admin (tolto `SALA.giorniNuovo`). Regole invariate.
- **2026-11-24 (7)** — Nomi di persona uniformati con le iniziali maiuscole (`nomeProprio` in `js/util.js`): registrazione,
  nomi dell'ospite e avversari scritti a mano. I nomi dei soci già registrati si sistemano da soli quando un admin apre
  la scheda Admin. Regole invariate.
- **2026-11-24 (6)** — Statistiche come scheda dell'app («Statistiche», tra Avversari e Profilo); `statistiche.html` ora
  rimanda alla scheda. Barra delle schede più compatta sui telefoni. Regole invariate.
- **2026-11-24 (5)** — **Tolte le partite programmate** (scheda Partite, `js/partite.js`, ascolto e regole del nodo
  `partite`). **Regole cambiate**: il nodo `partite` non è più leggibile né scrivibile; i dati rimasti si possono cancellare
  dalla console. Resta il campo `partita` nelle prenotazioni vecchie (ignorato).
- **2026-11-24 (4)** — Partite programmate: richieste aperte nascoste agli altri quando l'orario è prenotabile,
  "Prenota e cerca avversario" per il proponente, avviso di prenotazione già presente, orari passati nascosti. Regole invariate.
- **2026-11-24 (3)** — Statistiche per tutti i soci: vista «Circolo» senza nomi (tolti «Soci più attivi» e «Cerco
  avversario» complessivo) e vista personale «Le mie». **Regole cambiate** (`prenotazioni/.read` = socio abilitato).
- **2026-11-24 (2)** — Scheda Admin: «Togli i nomi» dalle prenotazioni vecchie e «Cancella» socio. **Regole cambiate**
  (anonimizzazione da parte dell'admin, cancellazione di `privati` e `partite`).
- **2026-11-24** — Informativa privacy (`privacy.html`, linkata dall'accesso, dall'ospite e dal Profilo). Prenotazione
  di orari già passati di oggi, evidenziati a parte. Nuova icona dell'app (logo con calendario; file `img/icona-*`,
  richiamati con `?v=2` per forzare l'aggiornamento). **Regole cambiate** (`inizio > now` → `now < inizio + 16 h`).
- **2026-11-23 (5)** — Lettura immediata delle prenotazioni all'apertura, in parallelo all'ascolto: la griglia compare
  subito anche quando l'ascolto tarda a partire.
- **2026-11-23 (4)** — Alla riapertura degli ascolti (finestra di nuovo in vista) la griglia mantiene i dati già mostrati
  invece di svuotarsi. Nota: Chrome su Windows considera «nascosta» anche una finestra coperta da altre.
- **2026-11-23 (3)** — Riserva: se la connessione in tempo reale non parte entro 12 s, le prenotazioni si rileggono ogni
  15 s (prima la griglia restava vuota). Regole invariate.
- **2026-11-23 (2)** — Un solo ascolto in tempo reale per scheda (prima 4): con due schede o finestre aperte le connessioni
  finivano e le prenotazioni non partivano. Soci e partite si rileggono ogni 30 s. **Regole cambiate** (lettura di
  `prenotazioni` e `slot` con `limitToLast=2`).
- **2026-11-23** — Corretto il blocco delle prenotazioni con l'app aperta in più schede (pulsante «Prenota» che restava
  disattivato e griglia non aggiornata): ascolti chiusi nelle schede in secondo piano, tempo massimo sulle richieste
  con ricaricamento della situazione, riapertura automatica degli ascolti muti.
- **2026-11-21 (4)** — Pagina **statistiche** per gli admin (settimana/mese/anno, grafici, CSV). Nuovo campo `daOspite`;
  gli admin possono leggere tutte le prenotazioni. Regole da ripubblicare.
- **2026-11-21 (3)** — Corretta la regola del campo `ospite` ("Non è socio"), che rifiutava le prenotazioni con la spunta.
  Gli ospiti continuano a vedere i biliardi occupati senza nomi.
- **2026-11-21 (2)** — Tolta la specialità di gioco da "Cerco avversario" (il campo `specialita` resta ammesso dalle regole per i dati già salvati).
- **2026-11-21** — Repository rinominato in `biliardo2p/b2p-prenota`: nuovo indirizzo `biliardo2p.github.io/b2p-prenota/`.
- **2026-11-19 (2)** — Orari 8–22 con aperture alle 21 della sera prima (mattino) e alle 9 (pomeriggio); vista oggi/domani;
  durata variabile 30 min – 4 h con trascinamento e pulsanti; modifica dal titolare; avversario a testo libero;
  accesso da ospite con prenotazioni da confermare.
- **2026-11-19** — Prima versione: griglia di oggi, prenotazione con socio/ospite/da solo/Cerco avversario, bacheca,
  partite programmate, registrazione con approvazione, gestione soci, regole del database.
