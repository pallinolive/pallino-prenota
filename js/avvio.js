/* Pallino Prenota · avvio.js — Accesso, registrazione, schede e avvio dell'app */

function mostra(id){ ["accesso", "completa", "attesa", "app"].forEach(s => $("#" + s).hidden = s !== id); $("#apri-info").hidden = id !== "app"; }

/* ================= accesso e registrazione ================= */
$$(".scegli-accesso button").forEach(b => b.addEventListener("click", () => {
  $$(".scegli-accesso button").forEach(x => x.classList.toggle("attivo", x === b));
  $("#form-accedi").hidden = b.dataset.vai !== "accedi";
  $("#form-registrati").hidden = b.dataset.vai !== "registrati";
}));

$("#form-accedi").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target;
  try{ await accedi(f.email.value.trim(), f.pw.value); avvia(); }
  catch(err){ toast(msgErrore(err)); }
});
$("#pw-dimenticata").addEventListener("click", async () => {
  const email = $("#form-accedi").email.value.trim();
  if(!email) return toast("Scrivi prima la tua email, poi tocca di nuovo «Password dimenticata»");
  try{ await inviaReset(email); toast("Se l'email è registrata, ti arriva un messaggio per scegliere una nuova password"); }
  catch(err){ toast(msgErrore(err)); }
});

$("#form-registrati").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target;
  if(f.pw.value !== f.pw2.value) return toast("Le due password non sono uguali");
  if(f.nome.value.trim().split(/\s+/).length < 2) return toast("Scrivi nome e cognome");
  try{
    await registrati(f.email.value.trim(), f.pw.value);
    await creaScheda(f.nome.value, f.livello.value);
  }catch(err){ toast(msgErrore(err)); }
});
/* utenza già esistente (es. creata dalla console) ma senza scheda socio */
$("#form-completa").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target;
  if(f.nome.value.trim().split(/\s+/).length < 2) return toast("Scrivi nome e cognome");
  try{ await creaScheda(f.nome.value, f.livello.value); }catch(err){ toast(msgErrore(err)); }
});
async function creaScheda(nome, livello){
  nome = nomeProprio(nome).slice(0, 60);
  await dbWrite({
    ["soci/" + session.uid]: {nome, livello, stato: CFG.modo === "aperto" ? "attivo" : "attesa", ruolo: "socio", creato: ORA_SERVER},
    ["privati/" + session.uid]: {email: session.email}
  });
  avvia();
}
$("#entra-ospite").addEventListener("click", async () => {
  try{ await entraOspite(); avvia(); }
  catch(err){ toast(err.code === "ADMIN_ONLY_OPERATION" || err.code === "OPERATION_NOT_ALLOWED" ? "L'accesso come ospite non è attivo" : msgErrore(err)); }
});
$$(".esci").forEach(b => b.addEventListener("click", esci));
$("#ricontrolla").addEventListener("click", () => avvia());

/* ================= schede dell'app ================= */
$$("nav button").forEach(b => b.addEventListener("click", () => {
  $$("nav button").forEach(x => x.classList.toggle("attivo", x === b));
  $$(".tab").forEach(t => t.hidden = t.id !== b.dataset.tab);
  if(b.dataset.tab === "tab-soci") caricaEmail();
  if(b.dataset.tab === "tab-stat") apriStatistiche();
  if(b.dataset.tab === "tab-impostazioni") apriImpostazioni();
  window.scrollTo(0, 0);
}));

function disegnaTutto(){
  if(!S.io) return;
  liberaScadute();
  disegnaGriglia();
  disegnaBacheca();
  if(!S.ospite) disegnaSoci();
}

/* ================= nome in alto a destra con la tendina ================= */
function mostraUtente(nome){
  const b = $("#utente");
  b.textContent = nome; b.hidden = !nome;
  chiudiTendina();
}
function chiudiTendina(){ $("#tendina-utente").hidden = true; $("#utente").setAttribute("aria-expanded", "false"); }
$("#utente").addEventListener("click", e => {
  e.stopPropagation();
  const t = $("#tendina-utente"), apri = t.hidden;
  /* ospite: «Login / Registrati»; socio: «Esci» */
  t.querySelector("[data-voce=accedi]").hidden = !S.ospite;
  t.querySelector("[data-voce=esci]").hidden = S.ospite;
  t.hidden = !apri; $("#utente").setAttribute("aria-expanded", String(apri));
  if(apri) t.querySelector("button:not([hidden])").focus();
});
/* l'ospite esce dalla sessione anonima e torna alla schermata di accesso, dove può entrare o registrarsi;
   le sue prenotazioni restano ricordate sul dispositivo */
$("#tendina-utente").addEventListener("click", e => { if(e.target.closest("[data-voce]")) esci(); });
document.addEventListener("click", e => { if(!e.target.closest(".menu-utente")) chiudiTendina(); });
document.addEventListener("keydown", e => { if(e.key === "Escape") chiudiTendina(); });

/* ================= avvio ================= */
async function avvia(){
  chiudiAscolti();
  S.sel = null;
  mostraUtente("");
  if(!session){ mostra("accesso"); return; }
  if(session.ospite){ avviaOspite(); return; }
  let io;
  try{ io = await dbGet("soci/" + session.uid); }
  catch(err){
    if(err.code === "rete"){ toast(msgErrore(err)); mostra("accesso"); return; }
    session = null; salvaSessione(); mostra("accesso"); return;
  }
  if(!io){ $("#form-completa").livello.innerHTML = LIVELLI.map(l => `<option>${l}</option>`).join(""); mostra("completa"); return; }
  if(io.stato === "attesa"){ $("#attesa-nome").textContent = io.nome; mostra("attesa"); return; }
  if(io.stato !== "attivo"){ toast(`Utenza sospesa: contatta il ${P().direttivo}`); session = null; salvaSessione(); mostra("accesso"); return; }

  S.uid = session.uid; S.io = io; S.ospite = false;
  mostraUtente(io.nome);
  document.body.classList.remove("ospite");
  mostra("app");
  disegnaProfilo();
  ascoltaTutto();
  /* amministratore: aggiorna il riassunto pubblico delle statistiche (se il gestore lo vuole) */
  if(isAdmin()) setTimeout(() => pubblicaStatistiche(false), 5000);
  /* vecchio indirizzo statistiche.html → scheda Statistiche */
  if(location.hash === "#statistiche"){ history.replaceState(null, "", location.pathname); $("nav button[data-tab=tab-stat]").click(); }
}
function avviaOspite(){
  S.uid = session.uid; S.io = {nome: "Ospite", ruolo: "ospite", stato: "attivo"}; S.ospite = true;
  mostraUtente("Ospite");
  document.body.classList.add("ospite");
  mostra("app");
  disegnaProfilo();
  ascoltaTutto();
}

/* giorni mostrati: oggi e i successivi che le fasce rendono prenotabili (almeno oggi e domani) */
function giorni(){
  S.oggi = adesso().data;
  S.domani = piuGiorni(S.oggi, 1);
  S.giorni = Array.from({length: Math.max(1, giorniInAvanti()) + 1}, (_, i) => piuGiorni(S.oggi, i));
  if(!S.giorni.includes(S.giorno)) S.giorno = S.oggi;
  $("#oggi").textContent = dataLunga(S.oggi);
}
/* Una sola connessione in tempo reale per scheda (prenotazioni, o caselle per gli ospiti, da oggi ai giorni prenotabili):
   il browser ne concede poche verso lo stesso indirizzo e oltre quel numero le prenotazioni restavano in coda.
   I soci cambiano di rado: si rileggono ogni 30 secondi e subito dopo ogni scrittura.
   Se la connessione in tempo reale non parte entro 12 secondi, anche le prenotazioni si rileggono (ogni 15 s). */
/* soci: le giornate da oggi in poi; ospiti: le ultime giornate (le regole ne permettono al massimo 15) */
const DA_OGGI = () => `&orderBy="$key"&startAt="${S.oggi}"`;
const ULTIME = () => `&orderBy="$key"&limitToLast=${S.giorni.length}`;
const soloGiorni = (v, f = x => x || {}) => Object.fromEntries(S.giorni.map(d => [d, f((v || {})[d])]));
function ascoltaTutto(){
  giorni();
  /* i dati già mostrati restano finché arrivano quelli nuovi: niente griglia vuota quando la finestra torna in vista */
  /* chiusure del gestore (nodo piccolo: si leggono tutte, servono anche alle statistiche) */
  rileggi("chiusure", "chiusure", "", v => { S.chiusure = v || {}; disegnaTutto(); }, 30000);
  if(S.ospite){
    ascoltaORileggi("slot", "slot", ULTIME(), v => { S.slot = soloGiorni(v); disegnaTutto(); });
    caricaMie();
    return;
  }
  rileggi("soci", "soci", "", v => {
    S.soci = v || {};
    const io = S.soci[S.uid];
    if(!io || io.stato !== "attivo"){ esci(); return; }
    S.io = io; disegnaProfilo(); disegnaTutto();
  }, 30000);
  ascoltaORileggi("pren", "prenotazioni", DA_OGGI(), v => { S.pren = soloGiorni(v, giornataUniforme); disegnaTutto(); });
}

/* Una scheda non in primo piano chiude i suoi ascolti: il browser permette poche connessioni
   contemporanee verso lo stesso indirizzo e con più schede aperte le prenotazioni restavano in coda. */
document.addEventListener("visibilitychange", () => {
  if(!S.io) return;
  if(document.hidden) chiudiAscolti();
  else ascoltaTutto();
});

/* ogni 30 secondi: cambio di giorno, aperture, scadenze; ogni minuto la configurazione del circolo */
let giri = 0;
setInterval(() => {
  if(++giri % 2 === 0) caricaConfig();
  if(!S.io) return;
  if(adesso().data !== S.oggi){ chiudiAscolti(); ascoltaTutto(); return; }
  if(S.ospite && giri % 4 === 0) caricaMie();
  disegnaTutto();
}, 30000);

$("#form-registrati").livello.innerHTML = LIVELLI.map(l => `<option>${l}</option>`).join("");
caricaLogo();
caricaConfig().finally(avvia);
