// Prova delle regole di Pallino Prenota: valuta le espressioni di regole_database.json (stesso testo, sintassi JS)
// contro prenotazioni costruite con le funzioni dell'app (util.js). Dati finti, nessun database vero.
const fs = require("fs"), vm = require("vm"), path = require("path");
const REPO = process.argv[2];
const ctx = {console, Intl, Date, Math, JSON, Object, Array, String, Number, Set, Infinity, document: {querySelector(){}, querySelectorAll(){ return []; }}};
vm.createContext(ctx);
for(const f of ["js/config.js", "js/util.js"]) vm.runInContext(fs.readFileSync(path.join(REPO, f), "utf8").replace(/^const /gm, "var ").replace(/^let /gm, "var "), ctx);

String.prototype.matches = function(r){ return r.test(String(this)); };
String.prototype.beginsWith = function(p){ return String(this).startsWith(p); };
class Snap{
  constructor(v, padre){ this.v = v === undefined ? null : v; this.padre = padre || null; }
  child(p){ let s = this; for(const k of String(p).split("/").filter(Boolean)) s = new Snap(s.v && typeof s.v === "object" ? s.v[k] : undefined, s); return s; }
  parent(){ return this.padre || new Snap(null); }
  val(){ return this.v === undefined ? null : this.v; }
  exists(){ return this.v !== null && this.v !== undefined; }
  hasChildren(ks){ return this.exists() && typeof this.v === "object" && ks.every(k => this.v[k] !== undefined && this.v[k] !== null); }
  isNumber(){ return typeof this.v === "number"; } isString(){ return typeof this.v === "string"; } isBoolean(){ return typeof this.v === "boolean"; }
}
const regole = JSON.parse(fs.readFileSync(path.join(REPO, "regole_database.json"), "utf8")).rules;
const WRITE = regole.prenotazioni.$data.$id[".write"];
const valuta = (expr, env) => Function("root", "newData", "data", "auth", "now", "$g", "$f", "$t", "$data", "$id", "return (" + expr + ");")(env.root, env.newData, env.data, env.auth, env.now, env.$g, env.$f, env.$t, env.$data, env.$id);

// configurazione finta: lun–dom come B2P (mattino 21 sera prima, pomeriggio 9 stesso giorno),
// sabato invece "sempre" (7 giorni) e "mezzanotte"; domenica chiuso
const cfg = JSON.parse(JSON.stringify(ctx.CONFIG_PROPOSTA));
cfg.tavoli = 6; cfg.giorniAvanti = 7;
cfg.settimana[5] = {f0: {da: 540, al: 720, fine: 780, apTipo: "sempre"}, f1: {da: 900, al: 1320, fine: 1440, apTipo: "mezzanotte"}};
delete cfg.settimana[6];
ctx.CFG = ctx.normalizzaConfig(cfg);
const UID = "socio1";
const db = {config: cfg, soci: {[UID]: {nome: "Mario Rossi", stato: "attivo", ruolo: "socio"}}};

function prenota(data, min, durata, tavolo, extra = {}){
  const inizio = ctx.msRoma(data, min), f = ctx.fasciaDi(data, min);
  return {tavolo, min, durata, inizio, fine: inizio + durata * 60000, apertura: ctx.apreAlle(data, min, f), g: ctx.giornoSett(data), f: f ? f.id : "f0",
    titolare: UID, titolareNome: "Mario Rossi", stato: "confermata", ...extra};
}
/* opz: auth (chi scrive), cfg (campi da aggiungere alla configurazione), tel (telefono nel nodo contatti) */
function prova(nome, p, now, atteso, opz = {}){
  const data = new Date(p.inizio + 7200000).toISOString().slice(0, 10), id = "p1";
  const radice = {...db, config: {...db.config, ...(opz.cfg || {})}};
  const nuova = {...radice, prenotazioni: {[data]: {[id]: p}}, contatti: opz.tel ? {[data]: {[id]: {tel: opz.tel}}} : {}};
  const ok = !!valuta(WRITE, {root: new Snap(radice), newData: new Snap(nuova).child(`prenotazioni/${data}/${id}`), data: new Snap(null),
    auth: opz.auth || {uid: UID, provider: "password"}, now, $data: data, $id: id});
  const app = now >= p.apertura && !!ctx.fasciaDi(new Date(p.inizio + 7200000).toISOString().slice(0, 10), p.min);
  console.log((ok === atteso ? "OK   " : "ERR  ") + nome + " → regole " + (ok ? "accettano" : "rifiutano"));
  return ok === atteso;
}
const ms = ctx.msRoma;
let tutto = true;
const T = (...a) => { tutto = prova(...a) && tutto; };
// 2026-12-15 martedì (inverno)
T("mar mattino 9:00, alle 21:00 del giorno prima", prenota("2026-12-15", 540, 120, 1), ms("2026-12-14", 1260), true);
T("mar mattino 9:00, alle 20:59 del giorno prima (troppo presto)", prenota("2026-12-15", 540, 120, 1), ms("2026-12-14", 1259), false);
T("mar pomeriggio 15:00, alle 9:00 stesso giorno", prenota("2026-12-15", 900, 120, 2), ms("2026-12-15", 540), true);
T("mar pomeriggio 15:00, alle 8:30 (troppo presto)", prenota("2026-12-15", 900, 120, 2), ms("2026-12-15", 510), false);
T("mar 12:30 per 4 ore (fine 16:30 entro le 24)", prenota("2026-12-15", 750, 240, 3), ms("2026-12-15", 600), true);
T("mar 22:00 per 2 ore (fine 24:00)", prenota("2026-12-15", 1320, 120, 1), ms("2026-12-15", 600), true);
T("mar 22:30 (dopo l'ultimo inizio)", {...prenota("2026-12-15", 1320, 60, 1), min: 1350, inizio: ms("2026-12-15", 1350), fine: ms("2026-12-15", 1410)}, ms("2026-12-15", 600), false);
T("mar 7:30 (prima del primo inizio)", {...prenota("2026-12-15", 480, 60, 1), min: 450, inizio: ms("2026-12-15", 450), fine: ms("2026-12-15", 510)}, ms("2026-12-15", 0), false);
T("biliardo 6 su 6", prenota("2026-12-15", 900, 60, 6), ms("2026-12-15", 600), true);
T("biliardo 7 su 6", prenota("2026-12-15", 900, 60, 7), ms("2026-12-15", 600), false);
T("giorno della settimana falso (g=5)", {...prenota("2026-12-15", 900, 60, 1), g: 5}, ms("2026-12-15", 600), false);
T("min non coerente con inizio", {...prenota("2026-12-15", 900, 60, 1), min: 930}, ms("2026-12-15", 600), false);
T("apertura anticipata di 1 giorno (truffa)", {...prenota("2026-12-15", 900, 60, 1), apertura: ms("2026-12-14", 540)}, ms("2026-12-14", 600), false);
T("prenotazione vecchia senza g/f", (() => { const p = prenota("2026-12-15", 900, 60, 1); delete p.g; delete p.f; return p; })(), ms("2026-12-15", 600), false);
// sabato 2026-12-19: "sempre" (7 giorni prima, da mezzanotte) e "mezzanotte"
T("sab 10:00 «sempre», 7 giorni prima", prenota("2026-12-19", 600, 120, 1), ms("2026-12-12", 0), true);
T("sab 10:00 «sempre», 8 giorni prima", prenota("2026-12-19", 600, 120, 1), ms("2026-12-11", 1439), false);
T("sab 11:30 per 2 ore oltre la fine della fascia (13:00)", prenota("2026-12-19", 690, 120, 1), ms("2026-12-15", 0), false);
T("sab 11:30 per 1,5 ore (fine 13:00)", prenota("2026-12-19", 690, 90, 1), ms("2026-12-15", 0), true);
T("sab 13:30 (fra le due fasce)", {...prenota("2026-12-19", 690, 30, 1), min: 810, inizio: ms("2026-12-19", 810), fine: ms("2026-12-19", 840)}, ms("2026-12-19", 0), false);
T("sab 16:00 «mezzanotte», alle 0:00", prenota("2026-12-19", 960, 120, 1), ms("2026-12-19", 0), true);
T("sab 16:00 «mezzanotte», la sera prima", prenota("2026-12-19", 960, 120, 1), ms("2026-12-18", 1430), false);
// domenica chiusa
T("dom 2026-12-20 (chiuso)", {...prenota("2026-12-15", 900, 60, 1), g: 6, f: "f0", min: 900, inizio: ms("2026-12-20", 900), fine: ms("2026-12-20", 960), apertura: ms("2026-12-20", 540)}, ms("2026-12-20", 600), false);
// cambio d'ora: 2027-03-28 domenica → usare lunedì 2027-03-29 mattino (apertura la sera del 28, dopo il cambio)
// e la notte del cambio: martedì 2026-10-27 dopo il ritorno all'ora solare (25 ottobre)
T("estate: mer 2027-07-14 mattino 9:00 dalle 21 del 13", prenota("2027-07-14", 540, 120, 1), ms("2027-07-13", 1260), true);
T("estate: mer 2027-07-14 pomeriggio 15:00 dalle 9", prenota("2027-07-14", 900, 120, 1), ms("2027-07-14", 540), true);
T("lun 2027-03-29 mattino (giorno dopo il cambio d'ora)", prenota("2027-03-29", 540, 120, 1), ms("2027-03-28", 1260), true);
T("lun 2026-10-26 mattino (giorno dopo il ritorno all'ora solare)", prenota("2026-10-26", 540, 120, 1), ms("2026-10-25", 1260), true);
T("sab 2027-04-03 «sempre» 7 giorni prima, a cavallo del cambio d'ora", prenota("2027-04-03", 600, 60, 1), ms("2027-03-27", 0), true);
// cerco avversario: scadenza 3 ore prima
T("cerco avversario, scade 3 h prima", prenota("2026-12-15", 1200, 120, 1, {stato: "aperta", scade: ms("2026-12-15", 1020), livello: "intermedio"}), ms("2026-12-15", 600), true);
// chi prenota: modo del locale (soci / aperto / banco), conferma delle prenotazioni senza registrazione, prenotazioni dal banco
const ANON = {uid: "anon1", provider: "anonymous"}, ADM = {uid: "admin1", provider: "password"};
db.soci.admin1 = {nome: "Anna Admin", stato: "attivo", ruolo: "admin"};
const quando = ms("2026-12-15", 600);
const ospite = (extra = {}) => prenota("2026-12-15", 900, 60, 1, {titolare: "anon1", titolareNome: "Luigi Verdi", stato: "da_confermare", daOspite: true, ...extra});
T("ospite, circolo di soci: da confermare", ospite(), quando, true, {auth: ANON});
T("ospite, circolo di soci: confermata da solo (no)", ospite({stato: "confermata"}), quando, false, {auth: ANON});
T("ospite, conferma «subito»: confermata", ospite({stato: "confermata"}), quando, true, {auth: ANON, cfg: {conferma: "subito"}});
T("ospite, conferma «subito»: da confermare (no)", ospite(), quando, false, {auth: ANON, cfg: {conferma: "subito"}});
T("locale aperto, senza telefono (no)", ospite(), quando, false, {auth: ANON, cfg: {modo: "aperto"}});
T("locale aperto, con telefono", ospite(), quando, true, {auth: ANON, cfg: {modo: "aperto"}, tel: "333 1234567"});
T("solo banco: ospite (no)", ospite(), quando, false, {auth: ANON, cfg: {modo: "banco"}, tel: "333 1234567"});
T("solo banco: socio registrato (no)", prenota("2026-12-15", 900, 60, 1), quando, false, {cfg: {modo: "banco"}});
const banco = (extra = {}) => prenota("2026-12-15", 900, 60, 1, {titolare: "admin1", titolareNome: "Carlo Bianchi", perConto: true, ...extra});
T("solo banco: il gestore per un cliente", banco(), quando, true, {auth: ADM, cfg: {modo: "banco"}});
T("solo banco: il gestore per sé", banco({titolareNome: "Anna Admin", perConto: undefined}), quando, true, {auth: ADM, cfg: {modo: "banco"}});
T("circolo di soci: il gestore per un cliente", banco(), quando, true, {auth: ADM});
T("un socio «per conto» di un altro (no)", prenota("2026-12-15", 900, 60, 1, {titolareNome: "Carlo Bianchi", perConto: true}), quando, false);
T("il gestore con un nome diverso senza «per conto» (no)", banco({perConto: undefined}), quando, false, {auth: ADM});
// iscrizione: attiva subito solo nei locali aperti
const SW = regole.soci.$uid[".write"];
const iscr = (n, stato, modo, atteso) => {
  const ok = !!Function("root", "newData", "data", "auth", "$uid", "return (" + SW + ");")(new Snap({...db, config: {...db.config, modo}}),
    new Snap({nome: "Nuovo Cliente", stato, ruolo: "socio"}), new Snap(null), {uid: "nuovo1", provider: "password"}, "nuovo1");
  console.log((ok === atteso ? "OK   " : "ERR  ") + n + " → " + (ok ? "accettata" : "rifiutata")); tutto = tutto && ok === atteso;
};
iscr("iscrizione in attesa (circolo di soci)", "attesa", undefined, true);
iscr("iscrizione già attiva (circolo di soci, no)", "attivo", undefined, false);
iscr("iscrizione già attiva (locale aperto)", "attivo", "aperto", true);
// telefono: solo chi ha fatto la prenotazione (o un amministratore)
const CW = regole.contatti.$data.$id;
const tel = (n, auth, titolare, valore, atteso) => {
  const nuova = {prenotazioni: {"2026-12-15": {p1: {titolare}}}, contatti: {"2026-12-15": {p1: {tel: valore}}}};
  const nd = new Snap(nuova).child("contatti/2026-12-15/p1");
  const ok = !!valuta(CW[".write"], {root: new Snap(db), newData: nd, data: new Snap(null), auth, $data: "2026-12-15", $id: "p1"})
    && !!valuta(CW.tel[".validate"], {newData: nd.child("tel")});
  console.log((ok === atteso ? "OK   " : "ERR  ") + n + " → " + (ok ? "accettato" : "rifiutato")); tutto = tutto && ok === atteso;
};
tel("telefono di chi prenota", ANON, "anon1", "+39 333 123 4567", true);
tel("telefono su una prenotazione altrui (no)", ANON, "anon2", "333 1234567", false);
tel("telefono con lettere (no)", ANON, "anon1", "chiamami", false);
tel("telefono scritto dal gestore", ADM, "admin1", "051 123456", true);

// annullare e spostare: libero entro X minuti dalla prenotazione oppure fino a Y minuti prima; fuori tempo si chiede al gestore
{
  const PW = regole.prenotazioni.$data.$id[".write"];
  const base = prenota("2026-12-15", 900, 60, 1, {creata: ms("2026-12-15", 540)});      /* fatta alle 9:00 per le 15:00 */
  const caso = (n, now, nuovo, atteso, opz = {}) => {
    const radice = {...db, config: {...db.config, ...(opz.cfg || {})}};
    const vecchio = {...base, ...(opz.vecchio || {})};
    const ok = !!valuta(PW, {root: new Snap(radice), newData: new Snap({prenotazioni: {"2026-12-15": {p1: nuovo}}}).child("prenotazioni/2026-12-15/p1"),
      data: new Snap(vecchio), auth: opz.auth || {uid: UID, provider: "password"}, now, $data: "2026-12-15", $id: "p1"});
    console.log((ok === atteso ? "OK   " : "ERR  ") + n + " → " + (ok ? "accettata" : "rifiutata")); tutto = tutto && ok === atteso;
  };
  const regola = {annulla: {entro: 15, prima: 120}}, annullata = {...base, stato: "annullata"};
  caso("annullo senza regole, a 30 minuti dall'inizio", ms("2026-12-15", 870), annullata, true);
  caso("annullo con regole, 3 ore prima", ms("2026-12-15", 720), annullata, true, {cfg: regola});
  caso("annullo con regole, 10 minuti dopo averla fatta", ms("2026-12-15", 550), annullata, true, {cfg: regola});
  caso("annullo con regole, 1 ora prima (no)", ms("2026-12-15", 840), annullata, false, {cfg: regola});
  caso("spostare con regole, 1 ora prima (no)", ms("2026-12-15", 840), {...base, tavolo: 2}, false, {cfg: regola});
  caso("spostare con regole, 3 ore prima", ms("2026-12-15", 720), {...base, tavolo: 2}, true, {cfg: regola});
  caso("chiedere di annullare, 1 ora prima", ms("2026-12-15", 840), {...base, richiestaAnnullo: ms("2026-12-15", 840)}, true, {cfg: regola});
  caso("chiedere di annullare la prenotazione di un altro (no)", ms("2026-12-15", 840), {...base, richiestaAnnullo: ms("2026-12-15", 840)}, false, {cfg: regola, vecchio: {titolare: "altro1"}});
  caso("chiedere e intanto cambiare l'avversario (no)", ms("2026-12-15", 840), {...base, richiestaAnnullo: ms("2026-12-15", 840), avversarioNome: "Pinco"}, false, {cfg: regola});
  caso("il gestore annulla, 1 ora prima", ms("2026-12-15", 840), {...annullata, richiestaAnnullo: 1}, true, {cfg: regola, auth: {uid: "admin1", provider: "password"}, vecchio: {richiestaAnnullo: 1}});
  caso("il gestore rifiuta la richiesta", ms("2026-12-15", 840), base, true, {cfg: regola, auth: {uid: "admin1", provider: "password"}, vecchio: {richiestaAnnullo: 1}});
  caso("«Cerco avversario» si ritira sempre", ms("2026-12-15", 840), {...base, stato: "annullata", scade: base.inizio - 10800000}, true,
    {cfg: regola, vecchio: {stato: "aperta", scade: base.inizio - 10800000}});
}

// chiusure del gestore: nessuna prenotazione nuova o spostata nelle ore chiuse; le scrive solo un amministratore
{
  const PW = regole.prenotazioni.$data.$id[".write"], G = "2026-12-15", ora = ms(G, 600);
  const caso = (n, p, chiusura, atteso, vecchio = null, auth = {uid: UID, provider: "password"}) => {
    const radice = {...db, chiusure: chiusura ? {[G]: chiusura} : {}};
    const ok = !!valuta(PW, {root: new Snap(radice), newData: new Snap({...radice, prenotazioni: {[G]: {p1: p}}}).child("prenotazioni/" + G + "/p1"),
      data: new Snap(vecchio), auth, now: ora, $data: G, $id: "p1"});
    console.log((ok === atteso ? "OK   " : "ERR  ") + n + " → " + (ok ? "accettata" : "rifiutata")); tutto = tutto && ok === atteso;
  };
  const giorno = {da: 0, a: 1440, motivo: "Ferie"}, ore = {da: 900, a: 1080, motivo: "Gara"};
  const p = (min, d, extra = {}) => prenota(G, min, d, 1, extra);
  caso("chiusura tutto il giorno: prenotare (no)", p(900, 60), giorno, false);
  caso("chiusura 15–18: dalle 15 (no)", p(900, 60), ore, false);
  caso("chiusura 15–18: 14–16, a cavallo dell'inizio (no)", p(840, 120), ore, false);
  caso("chiusura 15–18: 17:30–19, a cavallo della fine (no)", p(1050, 90), ore, false);
  caso("chiusura 15–18: 13–17 … 14–18 che la contiene (no)", p(840, 240), ore, false);
  caso("chiusura 15–18: 14–15", p(840, 60), ore, true);
  caso("chiusura 15–18: 18–20", p(1080, 120), ore, true);
  caso("chiusura 15–18: anche il gestore (no)", p(900, 60, {titolare: "admin1", titolareNome: "Carlo Bianchi", perConto: true}), ore, false, null, ADM);
  caso("chiusura 15–18: spostare dentro (no)", p(900, 60), ore, false, p(1140, 60));
  caso("chiusura 15–18: spostare fuori", p(1140, 60), ore, true, p(1080, 60));
  caso("chiusura: il gestore annulla la prenotazione di un altro", {...p(900, 60), stato: "annullata", chiusura: true}, null, true, p(900, 60), ADM);
  const R = regole.chiusure.$data;
  const scrive = (n, auth, c, atteso, $data = G) => {
    const ok = !!valuta(R[".write"], {root: new Snap(db), auth}) && !!valuta(R[".validate"], {newData: new Snap(c), $data})
      && Object.entries(c).every(([k, v]) => R[k] && valuta(R[k][".validate"], {newData: new Snap(v)}));
    console.log((ok === atteso ? "OK   " : "ERR  ") + n + " → " + (ok ? "accettata" : "rifiutata")); tutto = tutto && ok === atteso;
  };
  scrive("chiusura scritta dal gestore", ADM, ore, true);
  scrive("chiusura senza motivo", ADM, {da: 0, a: 1440}, true);
  scrive("chiusura scritta da un socio (no)", {uid: UID, provider: "password"}, ore, false);
  scrive("chiusura scritta da un ospite (no)", ANON, ore, false);
  scrive("chiusura con fine prima dell'inizio (no)", ADM, {da: 900, a: 840}, false);
  scrive("chiusura non a mezz'ora (no)", ADM, {da: 910, a: 960}, false);
  scrive("chiusura con motivo troppo lungo (no)", ADM, {...ore, motivo: "x".repeat(61)}, false);
  scrive("chiusura con un campo sconosciuto (no)", ADM, {...ore, chi: "Anna"}, false);
  scrive("chiusura con una data sbagliata (no)", ADM, ore, false, "domani");
  const V = regole.prenotazioni.$data.$id.chiusura[".validate"];
  for(const [n, stato, atteso] of [["campo chiusura su una prenotazione annullata", "annullata", true], ["campo chiusura su una confermata (no)", "confermata", false]]){
    const ok = !!valuta(V, {newData: new Snap({stato, chiusura: true}).child("chiusura")});
    console.log((ok === atteso ? "OK   " : "ERR  ") + n + " → " + (ok ? "accettato" : "rifiutato")); tutto = tutto && ok === atteso;
  }
  // statistiche: le ore chiuse non contano come ore disponibili
  const prima = ctx.minutiAperti(G); ctx.S.chiusure = {[G]: ore};
  const dopo = ctx.minutiAperti(G); ctx.S.chiusure = {[G]: giorno};
  const zero = ctx.minutiAperti(G); ctx.S.chiusure = {};
  const ok = prima - dopo === 180 && zero === 0;
  console.log((ok ? "OK   " : "ERR  ") + `minuti aperti: ${prima}, con chiusura 15–18 ${dopo}, tutto il giorno ${zero}`); tutto = tutto && ok;
}

// regole della configurazione
const C = regole.config;
const vcfg = c => {
  let ok = valuta(C[".validate"], {newData: new Snap(c)});
  for(const [k, v] of Object.entries(c)){
    const r = C[k] || C.$altro;
    if(k === "settimana"){
      for(const [g, fsx] of Object.entries(v)){ ok = ok && valuta(r.$g[".validate"], {newData: new Snap(fsx), $g: g});
        for(const [fid, fx] of Object.entries(fsx)){ ok = ok && valuta(r.$g.$f[".validate"], {newData: new Snap(fx), $f: fid});
          for(const [kk, vv] of Object.entries(fx)) ok = ok && valuta((r.$g.$f[kk] || r.$g.$f.$altro)[".validate"] + "", {newData: new Snap(vv)}); } }
    }else if(k === "biliardi"){
      for(const [t, b] of Object.entries(v)){ ok = ok && valuta(r.$t[".validate"], {newData: new Snap(b), $t: t});
        for(const [kk, vv] of Object.entries(b)) ok = ok && valuta((r.$t[kk] || r.$t.$altro)[".validate"] + "", {newData: new Snap(vv)}); }
    }else if(k === "annulla"){
      ok = ok && valuta(r[".validate"], {newData: new Snap(v)});
      for(const [kk, vv] of Object.entries(v)) ok = ok && valuta((r[kk] || r.$altro)[".validate"] + "", {newData: new Snap(vv)});
    }else ok = ok && (r[".validate"] === false ? false : valuta(r[".validate"], {newData: new Snap(v)}));
  }
  return !!ok;
};
const t2 = (n, c, a) => { const ok = vcfg(c); console.log((ok === a ? "OK   " : "ERR  ") + n + " → " + (ok ? "valida" : "rifiutata")); tutto = tutto && ok === a; };
t2("configurazione di prova", cfg, true);
t2("configurazione proposta (nome vuoto)", JSON.parse(JSON.stringify(ctx.CONFIG_PROPOSTA)), true);
t2("configurazione proposta senza nome vuoto", (() => { const c = JSON.parse(JSON.stringify(ctx.CONFIG_PROPOSTA)); delete c.nome; return c; })(), true);
t2("13 biliardi", {...cfg, tavoli: 13}, false);
t2("colore non valido", {...cfg, colore: "blu"}, false);
t2("fascia con fine prima dell'ultimo inizio", {...cfg, settimana: {0: {f0: {da: 600, al: 900, fine: 900, apTipo: "mezzanotte"}}}}, false);
t2("ora non a mezz'ora", {...cfg, settimana: {0: {f0: {da: 610, al: 900, fine: 1440, apTipo: "mezzanotte"}}}}, false);
t2("campo sconosciuto", {...cfg, extra: 1}, false);
t2("locale aperto, conferma subito", {...cfg, modo: "aperto", conferma: "subito"}, true);
t2("regole per annullare", {...cfg, annulla: {entro: 15, prima: 120}}, true);
t2("regole per annullare incomplete", {...cfg, annulla: {prima: 120}}, false);
t2("regole per annullare fuori misura", {...cfg, annulla: {entro: 15, prima: 20000}}, false);
t2("modo sconosciuto", {...cfg, modo: "tutti"}, false);
t2("biliardi con specialità e nome", {...cfg, biliardi: {t1: {sp: "birilli"}, t2: {sp: "pool", nome: "Pool 1"}}}, true);
t2("specialità sconosciuta", {...cfg, biliardi: {t1: {sp: "carambola"}}}, false);
t2("biliardo 13", {...cfg, biliardi: {t13: {sp: "pool"}}}, false);
t2("nome del biliardo troppo lungo", {...cfg, biliardi: {t1: {sp: "pool", nome: "x".repeat(25)}}}, false);
// banco: «Occupa adesso» (inSala) e «Libera adesso»
T("occupa adesso: il gestore", banco({inSala: true}), quando, true, {auth: ADM});
{ /* il campo inSala lo può scrivere solo un amministratore (regola sul campo) */
  const V = regole.prenotazioni.$data.$id.inSala[".validate"];
  for(const [n, auth, atteso] of [["occupa adesso: campo inSala del gestore", ADM, true], ["occupa adesso: campo inSala di un socio (no)", {uid: UID, provider: "password"}, false]]){
    const ok = !!valuta(V, {root: new Snap(db), newData: new Snap(true), auth});
    console.log((ok === atteso ? "OK   " : "ERR  ") + n + " → " + (ok ? "accettato" : "rifiutato")); tutto = tutto && ok === atteso;
  }
}
{
  const PW = regole.prenotazioni.$data.$id[".write"], vecchio = banco({inSala: true, durata: 120, fine: ms("2026-12-15", 1020)});
  const lib = (n, auth, now, durata, atteso) => {
    const nuovo = {...vecchio, durata, fine: vecchio.inizio + durata * 60000};
    const ok = !!valuta(PW, {root: new Snap(db), newData: new Snap({prenotazioni: {"2026-12-15": {p1: nuovo}}}).child("prenotazioni/2026-12-15/p1"),
      data: new Snap(vecchio), auth, now, $data: "2026-12-15", $id: "p1"});
    console.log((ok === atteso ? "OK   " : "ERR  ") + n + " → " + (ok ? "accettata" : "rifiutata")); tutto = tutto && ok === atteso;
  };
  lib("libera adesso: il gestore accorcia la partita in corso", ADM, ms("2026-12-15", 930), 30, true);
  lib("libera adesso: un altro giocatore (no)", ANON, ms("2026-12-15", 930), 30, false);
}
// rubrica: solo il gestore; statistiche pubbliche: le legge chiunque solo se il gestore lo decide
{
  const lettura = (n, nodo, auth, cfg, atteso) => {
    const ok = !!valuta(regole[nodo][".read"], {root: new Snap({...db, config: {...db.config, ...cfg}}), auth});
    console.log((ok === atteso ? "OK   " : "ERR  ") + n + " → " + (ok ? "si legge" : "non si legge")); tutto = tutto && ok === atteso;
  };
  lettura("rubrica: il gestore", "rubrica", ADM, {}, true);
  lettura("rubrica: un socio (no)", "rubrica", {uid: UID, provider: "password"}, {}, false);
  lettura("statistiche pubbliche, impostazione «gestore»: ospite (no)", "pubblico", null, {statistiche: "gestore"}, false);
  lettura("statistiche pubbliche, impostazione «pubblico»: ospite", "pubblico", null, {statistiche: "pubblico"}, true);
}
console.log(tutto ? "\nTUTTE LE PROVE SUPERATE" : "\nCI SONO ERRORI");
process.exit(tutto ? 0 : 1);
