/* Pallino Prenota · config.js — Collegamento a Firebase e valori fissi dell'app
   I file js/ si caricano in ordine da index.html e condividono le stesse variabili (script classici, non moduli).
   L'ordine conta: config, util, dati, impostazioni, griglia, prenotazione, bacheca, soci, statistiche, avvio.
   Nome, logo, colore, biliardi e orari NON sono qui: li decide l'amministratore nella scheda Impostazioni
   (nodi `config` e `logo` del database). Qui sotto ci sono solo i valori proposti finché non li salva. */

/* ================= Firebase (una copia per circolo: questo è il progetto b2p-prenota) ================= */
const FIREBASE = {
  apiKey: "AIzaSyA71deNYIychc_P8tPWLQnHl4V-h-_H7Ds",
  authDomain: "b2p-prenota.firebaseapp.com",
  databaseURL: "https://b2p-prenota-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "b2p-prenota",
  storageBucket: "b2p-prenota.firebasestorage.app",
  messagingSenderId: "139847805500",
  appId: "1:139847805500:web:246b398e3d590d59e0f139"
};

const PRODOTTO = "Pallino Prenota";

/* ================= valori fissi =================
   ATTENZIONE: durata minima e massima (30 min – 4 h), passo (30 min) e anticipo della scadenza di «Cerco avversario» (3 h)
   sono scritti anche in regole_database.json: se cambiano, vanno aggiornati in entrambi. */
const SALA = {
  durata: 120,                  /* durata proposta con un tocco (minuti) */
  durataMin: 30,                /* durata minima */
  durataMax: 240,               /* durata massima */
  passo: 30,                    /* orari e durate a passi di 30 minuti */
  scadenzaOre: 3,               /* "Cerco avversario" scade 3 ore prima dell'inizio */
  conservaMesi: 24              /* proposta per «Togli i nomi»: prenotazioni con i nomi conservate 24 mesi (vedi informativa) */
};
const LIVELLI = ["principiante", "intermedio", "esperto"];
const MAX_TAVOLI = 12, MAX_FASCE = 4, MAX_GIORNI_AVANTI = 14;

/* configurazione proposta finché l'amministratore non salva la sua (nodo `config`):
   settimana: 0 = lunedì … 6 = domenica; ogni giorno ha le sue fasce (f0, f1, …).
   Fascia: inizio partite dalle `da` alle `al`, fine entro `fine` (minuti dalla mezzanotte);
   apertura delle prenotazioni `apTipo`: "sempre" (fino a giorniAvanti giorni prima), "mezzanotte" (dalle 0 del giorno stesso)
   oppure "ora" (dalle `apOra` di `apGiorni` giorni prima). */
const FASCE_PROPOSTE = {
  f0: {da: 480, al: 750, fine: 1440, apTipo: "ora", apOra: 1260, apGiorni: 1},   /* 8:00–12:30, dalle 21 della sera prima */
  f1: {da: 780, al: 1320, fine: 1440, apTipo: "ora", apOra: 540, apGiorni: 0}    /* 13:00–22:00, dalle 9 del giorno stesso */
};
const CONFIG_PROPOSTA = {
  nome: "",
  colore: "#3cc8ff",
  tavoli: 4,
  giorniAvanti: 7,
  settimana: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(g => [g, JSON.parse(JSON.stringify(FASCE_PROPOSTE))]))
};

/* prefisso delle chiavi salvate nel browser (scelto quando l'app stava sul dominio di Pallino Live; non cambiarlo: i soci dovrebbero rientrare) */
const KEY = "b2pp_";
