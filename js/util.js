/* Pallino Prenota · util.js — Funzioni di servizio e orari nel fuso di Roma */

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
/* nomi di persona uniformi: iniziali maiuscole, resto minuscolo (anche dopo apostrofo e trattino: D'Amico, Rossi-Bianchi) */
const nomeProprio = t => String(t ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase("it")
  .replace(/(^|[\s'’\-.])(\p{L})/gu, (m, prima, lettera) => prima + lettera.toLocaleUpperCase("it"));
/* nomi nelle prenotazioni già salvate: mostrati comunque uniformi (le scritte vecchie potevano essere in maiuscolo) */
const nomiUniformi = p => { if(p && typeof p === "object"){ if(p.titolareNome) p.titolareNome = nomeProprio(p.titolareNome); if(p.avversarioNome) p.avversarioNome = nomeProprio(p.avversarioNome); } return p; };
const giornataUniforme = g => { Object.values(g || {}).forEach(nomiUniformi); return g || {}; };
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* ================= stato dell'app (condiviso dagli altri file) ================= */
const S = {
  uid: null, io: null,      /* utente collegato e sua scheda */
  ospite: false,            /* entrato come ospite (senza registrazione) */
  soci: {},                 /* uid → scheda socio */
  pren: {},                 /* data → {id → prenotazione} (da oggi ai giorni prenotabili; solo soci) */
  slot: {},                 /* data → {tavolo → {HHMM → id}} (ospiti: occupazione senza nomi) */
  mie: {},                  /* ospiti: id → propria prenotazione */
  mieChiuse: {},            /* ospiti: id → propria prenotazione annullata da una chiusura */
  chiusure: {},             /* data → {da, a, motivo?}: chiusure decise dal gestore (js/chiusure.js) */
  oggi: null, domani: null,
  giorni: [],               /* giorni mostrati: oggi e i successivi già prenotabili */
  giorno: null,             /* giorno mostrato nella griglia */
  gruppo: null,             /* scheda della griglia (specialità e pagina di biliardi), es. "pool-0" */
  sel: null,                /* selezione in corso: {data, tavolo, min, durata, id?} */
  scadendo: new Set()
};
const ATTIVE = ["aperta", "confermata", "da_confermare"];
const isAdmin = () => !!(S.io && S.io.ruolo === "admin" && S.io.stato === "attivo");
const nomeDi = uid => (S.soci[uid] && S.soci[uid].nome) || "Socio";
const nuovoSocio = uid => { const s = S.soci[uid]; return !!(s && s.nuovoFinoAl && s.nuovoFinoAl >= S.oggi); };
const badgeNuovo = uid => nuovoSocio(uid) ? ` <span class="badge">${P().nuovo}</span>` : "";

/* messaggio breve in basso */
let toastT = null;
function toast(msg){
  const t = $("#toast");
  /* con una finestra aperta il messaggio va dentro la finestra, altrimenti resterebbe nascosto dietro */
  const dlg = document.querySelector("dialog[open]");
  const dove = dlg || document.body;
  if(t.parentNode !== dove) dove.appendChild(t);
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 4000);
}

/* finestra di conferma grande e leggibile (al posto di confirm) */
function chiedi(testo, si = "Sì", no = "No"){
  return new Promise(res => {
    const d = $("#dlg-chiedi");
    $("#chiedi-testo").textContent = testo;
    $("#chiedi-si").textContent = si; $("#chiedi-no").textContent = no;
    const fine = v => { d.close(); $("#chiedi-si").onclick = $("#chiedi-no").onclick = null; res(v); };
    $("#chiedi-si").onclick = () => fine(true);
    $("#chiedi-no").onclick = () => fine(false);
    d.showModal();
  });
}

/* ================= orari (sempre ora di Roma, qualunque sia il fuso del telefono) ================= */
const TZ = "Europe/Rome";
const FMT = new Intl.DateTimeFormat("en-GB", {timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23"});
function partiRoma(ms){
  const p = Object.fromEntries(FMT.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return {y: +p.year, m: +p.month, d: +p.day, h: +p.hour, min: +p.minute};
}
const minuti = hhmm => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const hhmm = min => String(Math.floor(min / 60)).padStart(2, "0") + ":" + String(min % 60).padStart(2, "0");
/* data e minuti attuali a Roma */
function adesso(){
  const p = partiRoma(Date.now());
  return {data: p.y + "-" + String(p.m).padStart(2, "0") + "-" + String(p.d).padStart(2, "0"), min: p.h * 60 + p.min};
}
/* istante (ms) di una data "AAAA-MM-GG" a un certo minuto, ora di Roma (gestisce il cambio d'ora) */
function msRoma(data, min){
  const [y, m, d] = data.split("-").map(Number);
  const voluto = Date.UTC(y, m - 1, d, 0, min);
  let t = voluto;
  for(let i = 0; i < 2; i++){ const p = partiRoma(t); t += voluto - Date.UTC(p.y, p.m - 1, p.d, p.h, p.min); }
  return t;
}
function piuGiorni(data, n){
  const [y, m, d] = data.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
const dataLunga = d => new Date(d + "T12:00:00Z").toLocaleDateString("it-IT", {weekday: "long", day: "numeric", month: "long", timeZone: "UTC"});
const dataBreve = d => new Date(d + "T12:00:00Z").toLocaleDateString("it-IT", {weekday: "short", day: "numeric", month: "short", timeZone: "UTC"});
const durataDi = p => p.durata || SALA.durata;
const fascia = (min, durata = SALA.durata) => hhmm(min) + "–" + hhmm(min + durata);
const testoDurata = d => { const h = Math.floor(d / 60), m = d % 60;
  return (h ? (h === 1 ? "1 ora" : h + " ore") : "") + (h && m ? " e " : "") + (m ? m + " minuti" : ""); };
const nomeGiorno = d => d === S.oggi ? "oggi" : d === S.domani ? "domani" : dataLunga(d);
const NomeGiorno = d => { const n = nomeGiorno(d); return n.charAt(0).toUpperCase() + n.slice(1); };

/* ================= configurazione del circolo (nodo `config`, decisa dall'amministratore) ================= */
let CFG = JSON.parse(JSON.stringify(CONFIG_PROPOSTA));
let CFG_SALVATA = false;      /* false: nel database non c'è ancora una configurazione (si usano i valori proposti) */
const GIORNI_LUNGHI = ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"];
/* giorno della settimana di una data "AAAA-MM-GG": 0 = lunedì … 6 = domenica */
const giornoSett = d => (new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7;
/* Firebase restituisce come elenco gli oggetti con chiavi 0, 1, 2…: qui tutto torna oggetto */
const comeOggetto = v => Array.isArray(v) ? Object.fromEntries(v.map((x, i) => [i, x]).filter(([, x]) => x != null)) : (v || {});
function normalizzaConfig(c){
  const n = JSON.parse(JSON.stringify(CONFIG_PROPOSTA));
  if(!c || typeof c !== "object") return n;
  if(typeof c.nome === "string") n.nome = c.nome;
  if(typeof c.colore === "string") n.colore = c.colore;
  if(c.tavoli) n.tavoli = +c.tavoli;
  if(c.giorniAvanti) n.giorniAvanti = +c.giorniAvanti;
  if(c.biliardi && typeof c.biliardi === "object") n.biliardi = c.biliardi;
  if(["soci", "aperto", "banco"].includes(c.modo)) n.modo = c.modo;
  if(["subito", "gestore"].includes(c.conferma)) n.conferma = c.conferma;
  if(["gestore", "pubblico"].includes(c.statistiche)) n.statistiche = c.statistiche;
  if(c.annulla && typeof c.annulla === "object" && c.annulla.entro >= 0 && c.annulla.prima >= 0) n.annulla = {entro: +c.annulla.entro, prima: +c.annulla.prima};
  if(c.settimana){
    const sett = comeOggetto(c.settimana);
    n.settimana = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(g => [g, comeOggetto(sett[g])]));
  }
  return n;
}
/* biliardi: specialità e nome di ciascuno (nodo config/biliardi, chiavi t1…t12); senza indicazioni tutti a birilli, «Biliardo N» */
function infoTavolo(t){
  const b = (CFG.biliardi || {})["t" + t] || {};
  return {sp: SPECIALITA[b.sp] ? b.sp : "birilli", nome: String(b.nome || "").trim()};
}
/* parole che cambiano con il tipo di locale: circolo con soci e direttivo, oppure locale con clienti e gestore */
const P = () => CFG.modo === "soci"
  ? {socio: "socio", soci: "soci", Soci: "Soci", direttivo: "direttivo", nuovo: "nuovo socio", nuovi: "nuovi soci"}
  : {socio: "cliente", soci: "clienti", Soci: "Clienti", direttivo: "gestore", nuovo: "nuovo cliente", nuovi: "nuovi clienti"};
/* regole per annullare e modificare (Impostazioni → Chi prenota): si fa da soli entro «entro» minuti dalla prenotazione
   oppure fino a «prima» minuti dall'inizio; fuori da questi tempi si chiede al gestore. Le richieste «Cerco avversario» sono libere. */
function annulloLibero(p){
  const r = CFG.annulla, ora = Date.now();
  if(!r || p.stato === "aperta") return true;
  return (p.creata > 0 && ora - p.creata <= r.entro * 60000) || p.inizio - ora >= r.prima * 60000;
}
function testoRegoleAnnullo(){
  const r = CFG.annulla;
  if(!r) return "";
  const parti = [];
  if(r.entro) parti.push(`entro ${testoDurata(r.entro)} dalla prenotazione`);
  parti.push(r.prima ? `fino a ${testoDurata(r.prima)} prima dell'inizio` : "fino all'inizio");
  return parti.join(" oppure ");
}
/* lo stesso giocatore (per nome) ha già una partita in quell'orario? Serve per i nomi scritti a mano e per gli ospiti */
function giocaGiaNome(lista, nomi, da, a, escludi){
  const cerca = nomi.filter(Boolean).map(n => n.toLowerCase());
  return lista.find(p => p.id !== escludi && p.min < a && da < p.min + durataDi(p) &&
    [p.titolareNome, p.avversarioNome].some(n => n && cerca.includes(n.toLowerCase())));
}
/* per gli ospiti: anche le proprie prenotazioni del giorno ricordate sul dispositivo (l'occupazione può arrivare in ritardo) */
function conMie(lista, data){
  if(!S.ospite) return lista;
  const da = msRoma(data, 0), a = msRoma(data, 1440), ci = new Set(lista.map(p => p.id));
  return lista.concat(Object.entries(S.mie || {}).filter(([id, p]) => !ci.has(id) && p.inizio >= da && p.inizio < a).map(([id, p]) => ({id, ...p})));
}
const chiGiocaGia = (lista, nomi, da, a, escludi) => { const p = giocaGiaNome(conMie(lista, S.sel ? S.sel.data : S.giorno), nomi, da, a, escludi); if(!p) return null;
  const l = nomi.filter(Boolean).map(n => n.toLowerCase()); return [p.titolareNome, p.avversarioNome].find(n => n && l.includes(n.toLowerCase())); };
/* chi può prenotare adesso: con «solo dal banco» soltanto gli amministratori */
const puoPrenotare = () => CFG.modo !== "banco" || isAdmin();
const nomeTavolo = t => infoTavolo(t).nome || "Biliardo " + t;
const tuttiTavoli = () => Array.from({length: CFG.tavoli}, (_, i) => i + 1);
const tavoliDi = sp => tuttiTavoli().filter(t => infoTavolo(t).sp === sp);
const specialitaPresenti = () => Object.keys(SPECIALITA).filter(sp => tavoliDi(sp).length);
/* gruppi della griglia: una scheda per specialità (se ce n'è più d'una), divisa in pagine da PER_PAGINA biliardi */
function gruppiTavoli(){
  const sps = specialitaPresenti(), g = [];
  sps.forEach(sp => {
    const ts = tavoliDi(sp);
    for(let i = 0; i < ts.length; i += PER_PAGINA){
      const pag = ts.slice(i, i + PER_PAGINA);
      g.push({id: sp + "-" + i / PER_PAGINA, sp, tavoli: pag,
        etichetta: (sps.length > 1 ? SPECIALITA[sp] : "Biliardi") + (ts.length > PER_PAGINA ? " " + (pag.length > 1 ? `${i + 1}–${i + pag.length}` : i + 1) : "")});
    }
  });
  return g;
}
/* fasce di un giorno della settimana, in ordine di orario: [{id: "f0", da, al, fine, apTipo, apOra, apGiorni}] */
const fasceSett = g => Object.entries(CFG.settimana[g] || {}).map(([id, f]) => ({id, ...f})).sort((a, b) => a.da - b.da);
const fasceDi = data => fasceSett(giornoSett(data));
/* fascia in cui può iniziare una partita alle "min" del giorno "data" (null: a quell'ora non si inizia) */
const fasciaDi = (data, min) => fasceDi(data).find(f => min >= f.da && min <= f.al) || null;
/* chiusura decisa dal gestore per quel giorno (o null), e se tocca l'orario da–a */
const chiusuraDi = data => S.chiusure[data] || null;
const chiusoAlle = (data, da, a) => { const c = chiusuraDi(data); return !!c && da < c.a && c.da < a; };
/* quando si apre la prenotazione di una partita che inizia alle "min" del giorno "data" (Infinity: mai) */
function apreAlle(data, min, f = fasciaDi(data, min)){
  if(!f) return Infinity;
  if(f.apTipo === "sempre") return msRoma(piuGiorni(data, -CFG.giorniAvanti), 0);
  if(f.apTipo === "mezzanotte") return msRoma(data, 0);
  return msRoma(piuGiorni(data, -(f.apGiorni || 0)), f.apOra || 0);
}
/* regola di apertura detta a parole */
function testoApertura(f){
  if(f.apTipo === "sempre") return `fino a ${CFG.giorniAvanti === 1 ? "1 giorno" : CFG.giorniAvanti + " giorni"} prima`;
  if(f.apTipo === "mezzanotte") return "dalla mezzanotte del giorno stesso";
  const g = f.apGiorni || 0, o = hhmm(f.apOra || 0);
  return g === 0 ? `dalle ${o} del giorno stesso` : g === 1 ? `dalle ${o} del giorno prima` : `dalle ${o} di ${g} giorni prima`;
}
/* quanti giorni dopo oggi possono già essere prenotabili (per i giorni da mostrare) */
function giorniInAvanti(){
  let n = 0;
  Object.values(CFG.settimana).forEach(fs => Object.values(fs || {}).forEach(f => {
    n = Math.max(n, f.apTipo === "sempre" ? CFG.giorniAvanti : f.apTipo === "mezzanotte" ? 0 : (f.apGiorni || 0));
  }));
  return Math.min(n, MAX_GIORNI_AVANTI);
}
/* minuti di apertura di un giorno (unione degli intervalli dalle `da` alla `fine`, meno la chiusura), per le statistiche */
function minutiAperti(data){
  let tot = 0, fino = -1;
  const c = chiusuraDi(data) || {da: 0, a: 0};
  fasceDi(data).map(f => [f.da, f.fine]).sort((a, b) => a[0] - b[0]).forEach(([a, b]) => {
    if(b <= fino) return;
    const i = Math.max(a, fino);
    tot += b - i - Math.max(0, Math.min(b, c.a) - Math.max(i, c.da)); fino = b;
  });
  return tot;
}
